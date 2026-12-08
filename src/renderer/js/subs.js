// Sous-titres : parse WebVTT (tout est converti en VTT par ffmpeg) et rendu maison.
(function () {
  function parseTime(s) {
    const m = /(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})/.exec(s);
    if (!m) return NaN;
    return (+(m[1] || 0)) * 3600 + (+m[2]) * 60 + (+m[3]) + (+m[4].padEnd(3, '0')) / 1000;
  }

  function esc(t) { return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  function cleanText(raw) {
    let t = raw
      .replace(/\{\\[^}]*\}/g, '')          // balises ASS {\an8}
      .replace(/\\N/gi, '\n')
      .replace(/<\/?(c|v|lang|ruby|rt)[^>]*>/gi, '')
      .replace(/<(\d{1,2}:)?\d{2}:\d{2}[.,]\d{3}>/g, ''); // karaoké
    t = esc(t)
      .replace(/&lt;(\/?)(i|b|u)&gt;/gi, '<$1$2>')
      .replace(/&lt;font[^&]*&gt;|&lt;\/font&gt;/gi, '')
      .replace(/\n/g, '<br>');
    return t.trim();
  }

  function parseVTT(text, shift = 0) {
    const cues = [];
    const blocks = text.replace(/\r/g, '').split(/\n\n+/);
    for (const b of blocks) {
      const lines = b.split('\n');
      let i = lines.findIndex(l => l.includes('-->'));
      if (i < 0) continue;
      const [a, z] = lines[i].split('-->');
      const start = parseTime(a), end = parseTime(z);
      if (!Number.isFinite(start) || !Number.isFinite(end)) continue;
      const top = /line:\s*(\d|[0-3]\d)%/.test(z) || /\{\\an[789]\}/.test(b);
      const html = cleanText(lines.slice(i + 1).join('\n'));
      if (!html) continue;
      cues.push({ start: start + shift, end: end + shift, html, top });
    }
    cues.sort((x, y) => x.start - y.start);
    return cues;
  }

  class SubRenderer {
    constructor(el) {
      this.el = el;
      this.cues = null;
      this.delay = 0;
      this.last = '';
      this.idx = 0;
    }
    set(cues) { this.cues = cues; this.idx = 0; this.render(-1, true); }
    clear() { this.cues = null; this.el.innerHTML = ''; this.last = ''; }
    render(t, force) {
      if (!this.cues) { if (this.last) { this.el.innerHTML = ''; this.last = ''; } return; }
      t -= this.delay;
      const c = this.cues;
      // recherche binaire du dernier cue qui commence avant t
      let lo = 0, hi = c.length - 1, k = -1;
      while (lo <= hi) { const m = (lo + hi) >> 1; if (c[m].start <= t) { k = m; lo = m + 1; } else hi = m - 1; }
      const active = [];
      for (let j = k; j >= 0 && j > k - 12; j--) if (c[j].end > t) active.unshift(c[j]);
      const bottom = active.filter(x => !x.top).map(x => `<span class="cue">${x.html}</span>`).join('');
      const top = active.filter(x => x.top).map(x => `<span class="cue">${x.html}</span>`).join('');
      const html = (top ? `<div class="cues top">${top}</div>` : '') + (bottom ? `<div class="cues">${bottom}</div>` : '');
      if (html !== this.last || force) { this.el.innerHTML = html; this.last = html; }
    }
  }

  window.Subs = { parseVTT, SubRenderer };
})();
