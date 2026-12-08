// PRISM 2 — accueil : carte « reprendre » + bibliothèque des récents (survol = aperçu du film)
(() => {
  'use strict';
  const P = window.PA, api = P.api, H = P.h;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  L.add({
    fr: { 'home.recent': 'Récents', 'home.last': 'Dernière lecture', 'home.again': 'Déjà vu', 'home.find': 'Rechercher' },
    en: { 'home.recent': 'Recent', 'home.last': 'Last played', 'home.again': 'Watched', 'home.find': 'Search' },
    es: { 'home.recent': 'Recientes', 'home.last': 'Última reproducción', 'home.again': 'Ya visto', 'home.find': 'Buscar' },
  });

  let items = [];
  const byPath = p => items.find(r => r.path === p);

  function tags(r) {
    const t = [];
    if (r.audioOnly) return t;
    const h = r.h || 0, w = r.w || 0;
    if (w >= 3800 || h >= 2000) t.push('4K');
    else if (w >= 2500 || h >= 1400) t.push('1440p');
    else if (w >= 1900 || h >= 1000) t.push('1080p');
    else if (w >= 1260 || h >= 700) t.push('720p');
    if (r.hdr) t.push('HDR');
    return t;
  }
  function metaText(r) {
    if (r.watched) return tr('home.watched');
    if (r.pos > 12 && r.duration) return tr('home.left', H.human(r.duration - r.pos));
    return r.duration ? H.human(r.duration) : '';
  }
  const pct = r => (r.duration && !r.watched ? H.clamp(r.pos / r.duration, 0, 1) * 100 : 0);

  function render(list) {
    items = list || [];
    const home = $('#home'), lib = $('#lib');
    const has = items.length > 0;
    home.classList.toggle('has-lib', has);
    lib.hidden = !has;
    const bd = $('#bd-img');
    const first = items.find(r => r.thumbUrl);
    if (first) { if (bd.getAttribute('src') !== first.thumbUrl) { bd.src = first.thumbUrl; bd.onload = () => bd.classList.add('on'); } }
    else bd.classList.remove('on');
    if (!has) return;

    // ---- carte principale
    const f = items[0];
    const feat = $('#feat');
    feat.dataset.path = f.path;
    const resume = f.pos > 12 && !f.watched;
    $('.ft-kicker span', feat).textContent = resume ? tr('home.resume') : f.watched ? tr('home.again') : tr('home.last');
    feat.classList.toggle('resume', resume);
    $('.ft-title', feat).textContent = H.stripExt(f.name || H.baseName(f.path));
    $('.ft-title', feat).title = f.path;
    const m = [...tags(f).map(t => `<span class="tg">${t}</span>`)];
    if (f.duration) m.push(`<span>${H.esc(H.human(f.duration))}</span>`);
    if (resume) m.push(`<span class="hi">${H.esc(tr('home.left', H.human(f.duration - f.pos)))}</span>`);
    $('.ft-meta', feat).innerHTML = m.join('');
    $('.ft-bar', feat).hidden = !resume;
    $('.ft-bar i', feat).style.width = pct(f) + '%';
    $('.ft-play-l', feat).textContent = resume ? tr('home.resume') : tr('t.play');
    $('#ft-restart').hidden = !resume;
    const bg = $('.ft-bg', feat), shot = $('.ft-shot', feat), img = $('img', shot);
    shot.classList.toggle('noimg', !f.thumbUrl);
    if (f.thumbUrl) { bg.src = f.thumbUrl; img.src = f.thumbUrl; bg.hidden = false; } else { bg.hidden = true; img.removeAttribute('src'); }
    shot.dataset.path = f.path;
    $('.ph', shot).innerHTML = f.audioOnly ? I.music : I.film;

    // ---- grille
    const rest = items.slice(1);
    $('.lib-head h2').style.visibility = rest.length ? '' : 'hidden';
    $('#lib-grid').innerHTML = rest.map((r, i) => {
      const p = pct(r), tg = tags(r);
      return `<div class="lc" data-path="${H.esc(r.path)}" role="button" tabindex="0" title="${H.esc(r.path)}" style="--i:${Math.min(i, 14)}">
        <div class="lc-thumb${r.thumbUrl ? '' : ' noimg'}">
          ${r.thumbUrl ? `<img src="${H.esc(r.thumbUrl)}" alt="" loading="lazy">` : '<img alt="">'}
          <div class="ph">${r.audioOnly ? I.music : I.film}</div>
          <div class="lc-glare"></div>
          <div class="rc-play">${I.play}</div>
          ${tg.length ? `<div class="lc-tags">${tg.map(t => `<span>${t}</span>`).join('')}</div>` : ''}
          <span class="rc-time mono"></span>
          <div class="rc-scrub"><i></i></div>
          ${p > 0.5 ? `<div class="rc-bar"><i style="width:${p}%"></i></div>` : ''}
          <button class="rc-x" data-x="${H.esc(r.path)}" title="${H.esc(tr('home.remove'))}">${I.x}</button>
        </div>
        <div class="lc-name">${H.esc(H.stripExt(r.name || H.baseName(r.path)))}</div>
        <div class="lc-meta${r.watched ? ' watched' : ''}">${H.esc(metaText(r))}</div>
      </div>`;
    }).join('');
  }

  // ---------------------------------------------------------------- aperçu au survol (images tirées du fichier)
  const STEPS = 16;
  const cache = new Map();
  let busy = false, pending = null;
  function ask(job) {
    if (busy) { pending = job; return; }
    busy = true;
    api.thumbUrl(job.path, job.t, 400).then(url => {
      const im = new Image();
      const done = ok => {
        busy = false;
        if (ok) { cache.set(job.key, url); if (job.el._want === job.key) job.img.src = url; }
        const n = pending; pending = null;
        if (n && n.el._want === n.key) ask(n);
      };
      im.onload = () => done(true); im.onerror = () => done(false);
      im.src = url;
    }).catch(() => { busy = false; });
  }
  function scrub(el, e) {
    const r = byPath(el.dataset.path);
    if (!r || r.audioOnly || !r.duration) return;
    const box = el.getBoundingClientRect();
    const f = H.clamp((e.clientX - box.left) / box.width, 0, 1);
    const k = Math.min(STEPS - 1, Math.floor(f * STEPS));
    const t = (k + .5) / STEPS * r.duration;
    const img = $('img', el);
    $('.rc-scrub i', el).style.width = f * 100 + '%';
    $('.rc-time', el).textContent = H.fmt(f * r.duration, r.duration >= 3600);
    el.classList.add('scrub');
    const key = r.path + '|' + k;
    if (el._want === key) return;
    el._want = key;
    if (cache.has(key)) { img.src = cache.get(key); return; }
    ask({ key, path: r.path, t, el, img });
  }
  function unscrub(el) {
    clearTimeout(el._t); el._armed = false; el._want = null;
    el.classList.remove('scrub');
    const r = byPath(el.dataset.path);
    const img = $('img', el);
    if (r && r.thumbUrl) img.src = r.thumbUrl;
  }
  function tilt(card, e) {
    const b = card.getBoundingClientRect();
    const x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height;
    card.style.setProperty('--ry', ((x - .5) * 9).toFixed(2) + 'deg');
    card.style.setProperty('--rx', ((.5 - y) * 7).toFixed(2) + 'deg');
    card.style.setProperty('--gx', (x * 100).toFixed(1) + '%');
    card.style.setProperty('--gy', (y * 100).toFixed(1) + '%');
  }
  function hover(thumb, card, e) {
    tilt(card, e);
    if (thumb._armed) { scrub(thumb, e); return; }
    if (!thumb._t) thumb._t = setTimeout(() => { thumb._t = null; thumb._armed = true; }, 260);
  }
  function leave(thumb, card) {
    clearTimeout(thumb._t); thumb._t = null;
    unscrub(thumb);
    card.style.setProperty('--rx', '0deg'); card.style.setProperty('--ry', '0deg');
  }

  const grid = $('#lib-grid');
  grid.addEventListener('mousemove', e => {
    const c = e.target.closest('.lc'); if (!c) return;
    const th = $('.lc-thumb', c); th.dataset.path = c.dataset.path;
    hover(th, c, e);
  });
  grid.addEventListener('mouseout', e => {
    const c = e.target.closest('.lc'); if (!c || c.contains(e.relatedTarget)) return;
    leave($('.lc-thumb', c), c);
  });
  grid.addEventListener('click', async e => {
    const x = e.target.closest('[data-x]');
    if (x) { e.stopPropagation(); const c = x.closest('.lc'); c.classList.add('gone'); setTimeout(async () => render(await api.removeRecent(x.dataset.x)), 240); return; }
    const c = e.target.closest('.lc'); if (c) P.openFiles([c.dataset.path]);
  });
  grid.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.classList.contains('lc')) { e.stopPropagation(); P.openFiles([e.target.dataset.path]); } });

  const feat = $('#feat'), shot = $('.ft-shot');
  shot.addEventListener('mousemove', e => hover(shot, shot, e));
  shot.addEventListener('mouseleave', () => leave(shot, shot));
  shot.addEventListener('click', () => P.openFiles([feat.dataset.path]));
  $('#ft-play').addEventListener('click', () => P.openFiles([feat.dataset.path]));
  $('#ft-restart').addEventListener('click', () => {
    const r = byPath(feat.dataset.path);
    api.pos(feat.dataset.path, 0, r ? r.duration : 0);
    P.openFiles([feat.dataset.path]);
  });
  $('#lib-open').addEventListener('click', () => $('#btn-open').click());
  $('#lib-folder').addEventListener('click', () => $('#btn-folder').click());
  $('#lib-find').addEventListener('click', () => window.Plus && Plus.palette());

  $('#ft-play .ico').innerHTML = I.play;
  $('.ft-shot .rc-play').innerHTML = I.play;
  $('#lib-open .ico').innerHTML = I.file;
  $('#lib-folder .ico').innerHTML = I.folder;

  window.Home = { render, items: () => items, tags };
})();
