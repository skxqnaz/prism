// Verre liquide : réfraction réelle des bords via une carte de déplacement SVG appliquée en backdrop-filter.
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  let defs = null;
  let counter = 0;
  let enabled = true;
  const items = new Set();

  function ensureDefs() {
    if (defs) return defs;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('width', '0'); svg.setAttribute('height', '0');
    svg.style.position = 'absolute';
    svg.setAttribute('aria-hidden', 'true');
    defs = document.createElementNS(NS, 'defs');
    svg.appendChild(defs);
    document.body.appendChild(svg);
    return defs;
  }

  function radiusOf(el, h) {
    const r = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
    return Math.min(r, h / 2);
  }

  function buildMap(w, h, r, bezel) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(w, h);
    const d = img.data;
    const cx = w / 2, cy = h / 2;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const px = x + 0.5 - cx, py = y + 0.5 - cy;
        const qx = Math.abs(px) - (cx - r), qy = Math.abs(py) - (cy - r);
        const ox = Math.max(qx, 0), oy = Math.max(qy, 0);
        const outside = Math.hypot(ox, oy);
        const inside = Math.min(Math.max(qx, qy), 0);
        const dist = r - (outside + inside); // distance au bord (positive dedans)
        let dx = 0, dy = 0;
        if (dist < bezel && dist > -1) {
          const t = Math.max(0, 1 - dist / bezel);
          const k = t * t * (3 - 2 * t) * t; // profil de lentille, fort sur le bord
          let nx, ny;
          if (qx > 0 && qy > 0) { const l = Math.hypot(qx, qy) || 1; nx = qx / l * Math.sign(px); ny = qy / l * Math.sign(py); }
          else if (qx > qy) { nx = Math.sign(px); ny = 0; }
          else { nx = 0; ny = Math.sign(py); }
          dx = -nx * k; dy = -ny * k;
        }
        const i = (y * w + x) * 4;
        d[i] = 128 + dx * 127; d[i + 1] = 128 + dy * 127; d[i + 2] = 128; d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return c.toDataURL();
  }

  function apply(item) {
    const { el, opts } = item;
    if (!enabled) { el.style.backdropFilter = ''; return; }
    const w = el.offsetWidth, h = el.offsetHeight;
    if (w < 8 || h < 8) return;
    if (item.w === w && item.h === h && item.id) { el.style.backdropFilter = item.css; return; }
    item.w = w; item.h = h;
    const r = radiusOf(el, h);
    const bezel = Math.min(opts.bezel || 18, h / 2, w / 2);
    const map = buildMap(w, h, r, bezel);
    ensureDefs();
    if (!item.id) {
      item.id = 'lg' + (++counter);
      const f = document.createElementNS(NS, 'filter');
      f.setAttribute('id', item.id);
      f.setAttribute('color-interpolation-filters', 'sRGB');
      f.setAttribute('filterUnits', 'userSpaceOnUse');
      f.setAttribute('primitiveUnits', 'userSpaceOnUse');
      const blur = document.createElementNS(NS, 'feGaussianBlur');
      blur.setAttribute('in', 'SourceGraphic');
      blur.setAttribute('result', 'b');
      const im = document.createElementNS(NS, 'feImage');
      im.setAttribute('result', 'map');
      im.setAttribute('preserveAspectRatio', 'none');
      const dm = document.createElementNS(NS, 'feDisplacementMap');
      dm.setAttribute('in', 'b'); dm.setAttribute('in2', 'map');
      dm.setAttribute('xChannelSelector', 'R'); dm.setAttribute('yChannelSelector', 'G');
      f.append(blur, im, dm);
      defs.appendChild(f);
      item.f = f; item.blur = blur; item.im = im; item.dm = dm;
    }
    const { f, blur, im, dm } = item;
    for (const [k, v] of Object.entries({ x: 0, y: 0, width: w, height: h })) { f.setAttribute(k, v); im.setAttribute(k, v); }
    im.setAttribute('href', map);
    blur.setAttribute('stdDeviation', opts.blur != null ? opts.blur : 14);
    dm.setAttribute('scale', opts.scale != null ? opts.scale : 38);
    item.css = `url(#${item.id}) saturate(${opts.sat || 1.7}) brightness(${opts.bright || 1.04})`;
    el.style.backdropFilter = item.css;
  }

  const ro = new ResizeObserver(entries => {
    for (const e of entries) {
      const it = [...items].find(i => i.el === e.target);
      if (it) { clearTimeout(it.t); it.t = setTimeout(() => apply(it), 60); }
    }
  });

  function liquify(el, opts = {}) {
    if (!el) return;
    const item = { el, opts };
    items.add(item);
    ro.observe(el);
    requestAnimationFrame(() => apply(item));
  }

  function setEnabled(on) {
    enabled = !!on;
    document.documentElement.classList.toggle('no-refract', !enabled);
    for (const it of items) { it.w = 0; apply(it); }
  }

  function refresh() { for (const it of items) { it.w = 0; apply(it); } }

  window.Glass = { liquify, setEnabled, refresh };
})();
