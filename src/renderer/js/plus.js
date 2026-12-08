// PRISM 2 — palette de commandes, mini-lecteur, signets, chapitres, boucle A-B, vitesse maintenue,
// carte « épisode suivant », écran de pause, effets audio, minuterie, couleur d'accent, zoom.
(() => {
  'use strict';
  const P = window.PA, S = P.S, v = P.v, api = P.api, H = P.h;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const body = document.body;
  const st = () => P.settings();

  // ---------------------------------------------------------------- icônes
  const s = inner => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
  Object.assign(I, {
    search: s('<circle cx="10.5" cy="10.5" r="6"/><path d="M15.2 15.2L20 20"/>'),
    mini: s('<path d="M20.5 9.5V7a2.5 2.5 0 0 0-2.5-2.5H6A2.5 2.5 0 0 0 3.5 7v9A2.5 2.5 0 0 0 6 18.5h3"/><rect x="12" y="12.5" width="8.5" height="6.5" rx="1.8" fill="currentColor" stroke="none"/><path d="M7 8l3 3M10 8.2V11H7.2"/>'),
    mark: s('<path d="M7.5 4.5h9a1 1 0 0 1 1 1V20l-5.5-3.8L6.5 20V5.5a1 1 0 0 1 1-1z"/>'),
    ab: s('<path d="M5 7v10M19 7v10"/><path d="M8.5 12h7M13 9.5l2.5 2.5-2.5 2.5"/>'),
    moon: s('<path d="M19.5 14.2A8 8 0 0 1 9.8 4.5a8 8 0 1 0 9.7 9.7z"/>'),
    voice: s('<rect x="9" y="3.5" width="6" height="10.5" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5"/>'),
    timer: s('<circle cx="12" cy="13.5" r="7"/><path d="M12 10v3.5l2.3 1.6M9.8 3.5h4.4"/>'),
    zoom: s('<circle cx="10.5" cy="10.5" r="6"/><path d="M15.2 15.2L20 20M8 10.5h5M10.5 8v5"/>'),
    chap: s('<path d="M4.5 6.5h15M4.5 12h9M4.5 17.5h12"/>'),
    home: s('<path d="M4.5 11l7.5-6.5 7.5 6.5v7.5a1.5 1.5 0 0 1-1.5 1.5H6a1.5 1.5 0 0 1-1.5-1.5z"/>'),
    color: s('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3" fill="currentColor"/>'),
    globe: s('<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.6 2.6 14.4 0 17M12 3.5c-2.6 2.6-2.6 14.4 0 17"/>'),
  });

  // ---------------------------------------------------------------- textes
  L.add({
    fr: {
      'tb.mini': 'Mini-lecteur (W)', 'q.chapters': 'Chapitres', 'q.marks': 'Signets',
      'x.palette': 'Rechercher une action, un fichier…', 'x.none': 'Aucun résultat', 'x.nav': 'naviguer', 'x.run': 'lancer',
      'x.g.play': 'Lecture', 'x.g.tracks': 'Pistes', 'x.g.tools': 'Outils', 'x.g.app': 'Application', 'x.g.recent': 'Récents', 'x.g.queue': 'File d\'attente', 'x.g.chap': 'Chapitres',
      'x.mini': 'Mini-lecteur', 'x.miniOff': 'Quitter le mini-lecteur', 'x.mark': 'Ajouter un signet', 'x.marked': 'Signet ajouté à {0}', 'x.markRm': 'Signet retiré',
      'x.noMarks': 'Aucun signet. Appuie sur <kbd>B</kbd> pour marquer un moment.', 'x.noChaps': 'Ce fichier n\'a pas de chapitres.',
      'x.ab': 'Boucle A-B', 'x.abA': 'Boucle : début à {0}', 'x.abB': 'Boucle {0} → {1}', 'x.abOff': 'Boucle désactivée',
      'x.night': 'Mode nuit (son égalisé)', 'x.voice': 'Voix plus claires', 'x.zoom': 'Zoom', 'x.accent': 'Couleur',
      'x.sleep': 'Minuterie de veille', 'x.sleepOff': 'Désactivée', 'x.sleepEnd': 'Fin de la vidéo', 'x.sleepMin': '{0} min', 'x.sleepSet': 'Pause dans {0} min', 'x.sleepDone': 'Minuterie : lecture en pause',
      'x.speed': 'Vitesse {0}×', 'x.subOff': 'Sous-titres : désactiver', 'x.sub': 'Sous-titres : {0}', 'x.audio': 'Audio : {0}', 'x.lang': 'Langue : {0}',
      'x.next': 'À suivre', 'x.nextIn': 'Lecture dans {0} s', 'x.ends': 'fin à {0}', 'x.left': 'reste {0}', 'x.paused': 'En pause',
      'x.full': 'Plein écran', 'x.homeGo': 'Retour à l\'accueil', 'x.accentSet': 'Couleur : {0}',
      'c.violet': 'Violet', 'c.blue': 'Bleu', 'c.cyan': 'Cyan', 'c.green': 'Vert', 'c.amber': 'Ambre', 'c.rose': 'Rose',
      keys: [['Palette de commandes', 'Ctrl+K'], ['Mini-lecteur', 'W'], ['Ajouter un signet', 'B'], ['Boucle A-B', 'R'], ['Zoom', 'Z'], ['Vitesse 2× tant que tu appuies', 'clic long']],
    },
    en: {
      'tb.mini': 'Mini player (W)', 'q.chapters': 'Chapters', 'q.marks': 'Bookmarks',
      'x.palette': 'Search an action, a file…', 'x.none': 'No results', 'x.nav': 'navigate', 'x.run': 'run',
      'x.g.play': 'Playback', 'x.g.tracks': 'Tracks', 'x.g.tools': 'Tools', 'x.g.app': 'App', 'x.g.recent': 'Recent', 'x.g.queue': 'Queue', 'x.g.chap': 'Chapters',
      'x.mini': 'Mini player', 'x.miniOff': 'Leave mini player', 'x.mark': 'Add a bookmark', 'x.marked': 'Bookmark added at {0}', 'x.markRm': 'Bookmark removed',
      'x.noMarks': 'No bookmarks yet. Press <kbd>B</kbd> to mark a moment.', 'x.noChaps': 'This file has no chapters.',
      'x.ab': 'A-B loop', 'x.abA': 'Loop: start at {0}', 'x.abB': 'Loop {0} → {1}', 'x.abOff': 'Loop off',
      'x.night': 'Night mode (evens out loudness)', 'x.voice': 'Clearer voices', 'x.zoom': 'Zoom', 'x.accent': 'Color',
      'x.sleep': 'Sleep timer', 'x.sleepOff': 'Off', 'x.sleepEnd': 'End of video', 'x.sleepMin': '{0} min', 'x.sleepSet': 'Pausing in {0} min', 'x.sleepDone': 'Sleep timer: playback paused',
      'x.speed': 'Speed {0}×', 'x.subOff': 'Subtitles: off', 'x.sub': 'Subtitles: {0}', 'x.audio': 'Audio: {0}', 'x.lang': 'Language: {0}',
      'x.next': 'Up next', 'x.nextIn': 'Playing in {0} s', 'x.ends': 'ends at {0}', 'x.left': '{0} left', 'x.paused': 'Paused',
      'x.full': 'Fullscreen', 'x.homeGo': 'Back to home', 'x.accentSet': 'Color: {0}',
      'c.violet': 'Violet', 'c.blue': 'Blue', 'c.cyan': 'Cyan', 'c.green': 'Green', 'c.amber': 'Amber', 'c.rose': 'Rose',
      keys: [['Command palette', 'Ctrl+K'], ['Mini player', 'W'], ['Add a bookmark', 'B'], ['A-B loop', 'R'], ['Zoom', 'Z'], ['2× speed while held', 'long click']],
    },
    es: {
      'tb.mini': 'Mini reproductor (W)', 'q.chapters': 'Capítulos', 'q.marks': 'Marcadores',
      'x.palette': 'Buscar una acción, un archivo…', 'x.none': 'Sin resultados', 'x.nav': 'navegar', 'x.run': 'ejecutar',
      'x.g.play': 'Reproducción', 'x.g.tracks': 'Pistas', 'x.g.tools': 'Herramientas', 'x.g.app': 'Aplicación', 'x.g.recent': 'Recientes', 'x.g.queue': 'Cola', 'x.g.chap': 'Capítulos',
      'x.mini': 'Mini reproductor', 'x.miniOff': 'Salir del mini reproductor', 'x.mark': 'Añadir un marcador', 'x.marked': 'Marcador añadido en {0}', 'x.markRm': 'Marcador eliminado',
      'x.noMarks': 'Sin marcadores. Pulsa <kbd>B</kbd> para marcar un momento.', 'x.noChaps': 'Este archivo no tiene capítulos.',
      'x.ab': 'Bucle A-B', 'x.abA': 'Bucle: inicio en {0}', 'x.abB': 'Bucle {0} → {1}', 'x.abOff': 'Bucle desactivado',
      'x.night': 'Modo noche (volumen uniforme)', 'x.voice': 'Voces más claras', 'x.zoom': 'Zoom', 'x.accent': 'Color',
      'x.sleep': 'Temporizador de apagado', 'x.sleepOff': 'Desactivado', 'x.sleepEnd': 'Fin del vídeo', 'x.sleepMin': '{0} min', 'x.sleepSet': 'Pausa en {0} min', 'x.sleepDone': 'Temporizador: reproducción en pausa',
      'x.speed': 'Velocidad {0}×', 'x.subOff': 'Subtítulos: desactivar', 'x.sub': 'Subtítulos: {0}', 'x.audio': 'Audio: {0}', 'x.lang': 'Idioma: {0}',
      'x.next': 'A continuación', 'x.nextIn': 'Se reproduce en {0} s', 'x.ends': 'termina a las {0}', 'x.left': 'quedan {0}', 'x.paused': 'En pausa',
      'x.full': 'Pantalla completa', 'x.homeGo': 'Volver al inicio', 'x.accentSet': 'Color: {0}',
      'c.violet': 'Violeta', 'c.blue': 'Azul', 'c.cyan': 'Cian', 'c.green': 'Verde', 'c.amber': 'Ámbar', 'c.rose': 'Rosa',
      keys: [['Paleta de comandos', 'Ctrl+K'], ['Mini reproductor', 'W'], ['Añadir un marcador', 'B'], ['Bucle A-B', 'R'], ['Zoom', 'Z'], ['Velocidad 2× mientras pulsas', 'clic largo']],
    },
  });

  // ---------------------------------------------------------------- couleur d'accent
  const ACCENTS = {
    violet: ['139 92 246', '180 156 255', '109 63 224', '154 112 255'],
    blue: ['59 130 246', '150 192 255', '37 99 215', '86 150 255'],
    cyan: ['14 165 180', '120 226 234', '10 128 142', '32 188 204'],
    green: ['34 180 94', '134 236 170', '22 140 70', '52 200 112'],
    amber: ['230 140 16', '252 208 120', '190 110 8', '244 160 40'],
    rose: ['236 64 122', '255 164 194', '196 40 96', '246 92 144'],
  };
  function applyAccent() {
    const a = ACCENTS[st().accent] || ACCENTS.violet;
    const r = document.documentElement.style;
    r.setProperty('--acc', a[0]); r.setProperty('--acc-hi', a[1]); r.setProperty('--acc-lo', a[2]); r.setProperty('--acc-hov', a[3]);
    S.accentHi = `rgb(${a[1].replace(/ /g, ',')})`;
  }

  // ---------------------------------------------------------------- effets audio
  let fxNodes = [];
  function applyFx() {
    const a = S.audio; if (!a) return;
    try { a.fxIn.disconnect(); } catch (_) { }
    for (const n of fxNodes) { try { n.disconnect(); } catch (_) { } }
    fxNodes = [];
    let cur = a.fxIn;
    const link = n => { cur.connect(n); cur = n; fxNodes.push(n); };
    try {
      if (st().voice) {
        const lo = a.actx.createBiquadFilter(); lo.type = 'lowshelf'; lo.frequency.value = 170; lo.gain.value = -4;
        const pk = a.actx.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 2600; pk.Q.value = .8; pk.gain.value = 6;
        link(lo); link(pk);
      }
      if (st().night) {
        const c = a.actx.createDynamicsCompressor();
        c.threshold.value = -34; c.knee.value = 22; c.ratio.value = 9; c.attack.value = .004; c.release.value = .28;
        const mk = a.actx.createGain(); mk.gain.value = 1.7;
        link(c); link(mk);
      }
    } catch (_) { }
    cur.connect(a.fxOut);
  }

  // ---------------------------------------------------------------- pastilles (définition, HDR, codec, états)
  function resTag(vt) {
    const w = vt.width || 0, h = vt.height || 0;
    if (w >= 3800 || h >= 2000) return '4K';
    if (w >= 2500 || h >= 1400) return '1440p';
    if (w >= 1900 || h >= 1000) return '1080p';
    if (w >= 1260 || h >= 700) return '720p';
    return h ? h + 'p' : '';
  }
  function badges() {
    const el = $('#badges'), i = S.info;
    if (!i || !S.file) { el.innerHTML = ''; return; }
    const out = [];
    const vt = i.video[0];
    if (vt && !i.audioOnly) {
      const r = resTag(vt); if (r) out.push([r]);
      if (vt.dovi) out.push(['Dolby Vision']); else if (vt.hdr) out.push(['HDR']);
      out.push([H.codecName(vt.codec)]);
    }
    const a = i.audio.find(x => S.plan && x.index === S.plan.audio) || i.audio[0];
    if (a) out.push([`${H.codecName(a.codec)} ${H.chLabel(a.channels)}`]);
    if (S.ab && S.ab.b != null) out.push(['A–B', 1]);
    if (S.zoom && S.zoom !== 1) out.push([Math.round(S.zoom * 100) + '%', 1]);
    if (st().night) out.push([tr('x.night').split(' (')[0], 1]);
    if (sleep.mode !== 'off') out.push([sleep.mode === 'end' ? tr('x.sleepEnd') : H.fmt(Math.max(0, (sleep.at - Date.now()) / 1000)), 1, 'sleep']);
    el.innerHTML = out.map(([t, on, id]) => `<span class="${on ? 'on' : ''}"${id ? ` data-b="${id}"` : ''}>${H.esc(t)}</span>`).join('');
  }

  // ---------------------------------------------------------------- minuterie de veille
  const sleep = { mode: 'off', at: 0 };
  function setSleep(m) {
    if (m === 'off' || m === 'end') { sleep.mode = m; sleep.at = 0; }
    else { sleep.mode = 'min'; sleep.at = Date.now() + (+m) * 60000; P.toast(tr('x.sleepSet', +m), { duration: 1800, key: 'sleep' }); }
    badges();
  }
  function sleepFire() {
    sleep.mode = 'off';
    if (S.file && !v.paused) v.pause();
    P.toast(tr('x.sleepDone'), { duration: 5000, key: 'sleep' });
    badges();
  }
  const sleepLabel = () => sleep.mode === 'off' ? tr('x.sleepOff') : sleep.mode === 'end' ? tr('x.sleepEnd') : H.fmt(Math.max(0, (sleep.at - Date.now()) / 1000));

  // ---------------------------------------------------------------- signets, boucle A-B, marqueurs de la timeline
  const marks = () => (S.meta && Array.isArray(S.meta.marks) ? S.meta.marks : []);
  function renderExtra() {
    const d = P.duration(), el = $('.tl-extra');
    if (!d || !S.file) { el.innerHTML = ''; return; }
    let h = marks().map(t => `<i class="mk" style="left:${t / d * 100}%"></i>`).join('');
    if (S.ab) {
      if (S.ab.b != null) h += `<b class="ab" style="left:${S.ab.a / d * 100}%;width:${(S.ab.b - S.ab.a) / d * 100}%"></b>`;
      else h += `<b class="ab open" style="left:${S.ab.a / d * 100}%"></b>`;
    }
    el.innerHTML = h;
  }
  function addMark() {
    if (!S.file) return;
    const t = Math.round(v.currentTime * 10) / 10;
    const m = marks().filter(x => Math.abs(x - t) > 1.5).concat(t).sort((a, b) => a - b);
    P.saveMeta({ marks: m });
    P.toast(tr('x.marked', H.fmt(t, P.duration() >= 3600)), { duration: 1800, key: 'mark' });
    renderExtra(); if (tab === 'marks') renderMarks();
    const k = $('.tl-knob'); k.classList.remove('ping'); void k.offsetWidth; k.classList.add('ping');
  }
  function removeMark(t) {
    P.saveMeta({ marks: marks().filter(x => x !== t) });
    renderExtra(); renderMarks();
  }
  function cycleAB() {
    if (!S.file) return;
    const t = v.currentTime, big = P.duration() >= 3600;
    if (!S.ab) { S.ab = { a: t, b: null }; P.osdText(tr('x.abA', H.fmt(t, big))); }
    else if (S.ab.b == null && t > S.ab.a + .5) { S.ab.b = t; P.osdText(tr('x.abB', H.fmt(S.ab.a, big), H.fmt(t, big))); P.seekTo(S.ab.a); }
    else { S.ab = null; P.osdText(tr('x.abOff')); }
    renderExtra(); badges();
  }
  setInterval(() => {
    if (S.ab && S.ab.b != null && S.file && !S.dragging && v.currentTime >= S.ab.b) P.seekTo(S.ab.a);
  }, 80);

  // ---------------------------------------------------------------- zoom
  const ZOOMS = [1, 1.15, 1.33, 1.5];
  function setZoom(z, osd) {
    S.zoom = z;
    v.style.transform = z !== 1 ? `scale(${z})` : '';
    if (osd) P.osdText(Math.round(z * 100) + ' %');
    badges();
  }

  // ---------------------------------------------------------------- tiroir : file / chapitres / signets
  let tab = 'queue';
  function setTab(t) {
    tab = t;
    $$('.dr-tabs button').forEach(b => b.classList.toggle('sel', b.dataset.tab === t));
    $('#dr-list').hidden = t !== 'queue';
    $('#dr-chapters').hidden = t !== 'chapters';
    $('#dr-marks').hidden = t !== 'marks';
    $('.dr-sub').classList.toggle('off', t !== 'queue');
    if (t === 'chapters') renderChapters();
    if (t === 'marks') renderMarks();
  }
  function renderChapters() {
    const box = $('#dr-chapters'), ch = (S.info && S.info.chapters) || [];
    if (!ch.length) { box.innerHTML = `<div class="dr-empty"><span class="de-ico">${I.chap}</span>${tr('x.noChaps')}</div>`; return; }
    const big = P.duration() >= 3600;
    box.innerHTML = ch.map((c, i) => `<div class="chp" data-t="${c.start}" role="button"><span class="n mono">${H.fmt(c.start, big)}</span><span class="nm">${H.esc(c.title || '#' + (i + 1))}</span></div>`).join('');
    curChapter();
  }
  function curChapter() {
    const ch = (S.info && S.info.chapters) || []; if (!ch.length) return;
    let k = -1; ch.forEach((c, i) => { if (c.start <= v.currentTime + .05) k = i; });
    $$('#dr-chapters .chp').forEach((el, i) => el.classList.toggle('cur', i === k));
  }
  let markJob = 0;
  function renderMarks() {
    const box = $('#dr-marks'), m = marks();
    if (!m.length) { box.innerHTML = `<div class="dr-empty"><span class="de-ico">${I.mark}</span><span>${tr('x.noMarks')}</span></div>`; return; }
    const big = P.duration() >= 3600, vid = S.info && !S.info.audioOnly;
    box.innerHTML = m.map(t => `<div class="mkr" data-t="${t}" role="button">
      <span class="mk-th">${vid ? '<img alt="">' : I.music}</span>
      <span class="mk-b"><span class="mono">${H.fmt(t, big)}</span><span class="mk-c">${H.esc(P.chapterAt(t) || '')}</span></span>
      <button class="rm" data-rm="${t}">${I.x}</button></div>`).join('');
    if (!vid) return;
    const job = ++markJob, file = S.file;
    (async () => {
      for (const el of $$('.mkr', box)) {
        if (job !== markJob || file !== S.file) return;
        const url = await api.thumbUrl(file, +el.dataset.t, 200);
        await new Promise(res => { const im = $('img', el); if (!im) return res(); im.onload = () => { im.classList.add('ok'); res(); }; im.onerror = res; im.src = url; });
      }
    })();
  }
  $('.dr-tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) setTab(b.dataset.tab); });
  $('#dr-chapters').addEventListener('click', e => { const c = e.target.closest('.chp'); if (c) { P.seekTo(+c.dataset.t + .05); curChapter(); } });
  $('#dr-marks').addEventListener('click', e => {
    const rm = e.target.closest('[data-rm]');
    if (rm) { removeMark(+rm.dataset.rm); return; }
    const c = e.target.closest('.mkr'); if (c) P.seekTo(+c.dataset.t);
  });

  // ---------------------------------------------------------------- écran de pause
  const dim = document.createElement('div'); dim.id = 'dim'; v.after(dim);
  const pc = document.createElement('div'); pc.id = 'pausecard';
  pc.innerHTML = '<div class="pc-k mono"><i></i><span></span></div><div class="pc-t"></div><div class="pc-m mono"></div>';
  $('#stage').appendChild(pc);
  let pauseT = null;
  function pauseCard(on) {
    clearTimeout(pauseT);
    if (!on) { body.classList.remove('paused-ui'); return; }
    pauseT = setTimeout(() => {
      if (!S.file || !S.info || !v.paused || v.ended || S.info.audioOnly || !$('#spinner').hidden || !$('#errorbox').hidden || body.classList.contains('mini')) return;
      const d = P.duration(), t = v.currentTime;
      $('.pc-k span', pc).textContent = tr('x.paused');
      $('.pc-t', pc).textContent = H.stripExt(H.baseName(S.file));
      const bits = [];
      const c = P.chapterAt(t); if (c) bits.push(H.esc(c));
      if (d > 0) {
        bits.push(H.esc(tr('x.left', H.human(Math.max(0, d - t)))));
        const end = new Date(Date.now() + (d - t) / (S.speed || 1) * 1000);
        bits.push(H.esc(tr('x.ends', end.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))));
      }
      $('.pc-m', pc).innerHTML = bits.join('<i></i>');
      body.classList.add('paused-ui');
    }, 650);
  }
  v.addEventListener('pause', () => pauseCard(true));
  v.addEventListener('play', () => pauseCard(false));
  v.addEventListener('seeking', () => { if (body.classList.contains('paused-ui')) pauseCard(true); });

  // ---------------------------------------------------------------- vitesse 2× tant qu'on maintient le clic
  let holdT = null, holding = false, eatClick = false;
  $('#stage').addEventListener('pointerdown', e => {
    if (e.button !== 0 || !S.file || v.paused || e.target.closest('#errorbox')) return;
    clearTimeout(holdT);
    holdT = setTimeout(() => {
      holding = true; eatClick = true;
      const r = S.speed >= 2 ? Math.min(4, S.speed + 1) : 2;
      v.playbackRate = r;
      const h = $('#hold'); $('span', h).textContent = r + '×'; h.hidden = false;
    }, 420);
  });
  const holdEnd = () => {
    clearTimeout(holdT);
    if (!holding) return;
    holding = false; v.playbackRate = S.speed; $('#hold').hidden = true;
    setTimeout(() => { eatClick = false; }, 60);
  };
  window.addEventListener('pointerup', holdEnd);
  window.addEventListener('pointercancel', holdEnd);
  window.addEventListener('blur', holdEnd);
  document.addEventListener('click', e => { if (eatClick && e.target.closest('#stage')) { e.stopPropagation(); eatClick = false; } }, true);

  // ---------------------------------------------------------------- carte « à suivre »
  const nc = $('#nextcard');
  function nextCard(i) {
    if (sleep.mode === 'end') { sleepFire(); return true; }
    const file = S.playlist[i]; if (!file) return false;
    const SEC = 8;
    let left = SEC, done = false;
    $('.nc-k', nc).textContent = tr('x.next');
    $('.nc-n', nc).textContent = H.stripExt(H.baseName(file));
    $('[data-n="go"]', nc).textContent = tr('t.play');
    $('[data-n="cancel"]', nc).textContent = tr('t.cancel');
    const num = $('.nc-ring span', nc), img = $('.nc-thumb img', nc), ring = $('.nc-ring circle', nc);
    num.textContent = left;
    img.classList.remove('ok'); img.removeAttribute('src');
    api.thumbUrl(file, 5, 320).then(u => { if (!done) { img.onload = () => img.classList.add('ok'); img.src = u; } });
    nc.hidden = false; nc.classList.remove('out');
    const anim = ring.animate([{ strokeDashoffset: 0 }, { strokeDashoffset: 100.6 }], { duration: SEC * 1000, easing: 'linear', fill: 'forwards' });
    const iv = setInterval(() => { left--; num.textContent = Math.max(0, left); if (left <= 0) go(); }, 1000);
    const close = () => {
      if (done) return; done = true;
      clearInterval(iv); anim.cancel();
      nc.classList.add('out'); setTimeout(() => { if (done) nc.hidden = true; }, 260);
      nc.onclick = null;
    };
    const go = () => { const ok = !!S.file; close(); S.nextTimer = null; if (ok) { S.idx = i; P.loadFile(S.playlist[i]); } };
    nc.onclick = e => { const b = e.target.closest('[data-n]'); if (!b) { go(); return; } if (b.dataset.n === 'go') go(); else { close(); S.nextTimer = null; } };
    S.nextTimer = { close };
    return true;
  }

  // ---------------------------------------------------------------- mini-lecteur
  function toggleMini() {
    if (!S.file) return;
    const r = v.videoWidth && v.videoHeight ? v.videoWidth / v.videoHeight : 16 / 9;
    P.toggleDrawer(false); P.closePop();
    api.win('mini', { ratio: r });
  }
  $('#btn-mini').addEventListener('click', toggleMini);

  // ---------------------------------------------------------------- menus : ajouts aux réglages existants
  const B = P.BUILDERS;
  const baseSettings = B.settings, baseAudio = B.audio, baseCtx = B.ctx;
  B.settings = () => {
    const h = baseSettings();
    const cut = h.lastIndexOf(H.sep);
    const mine = H.sep
      + `<div class="row"><span class="lbl">${tr('x.zoom')}</span></div><div style="padding:0 12px 6px">${H.seg('x-zoom', ZOOMS.map(z => [z, Math.round(z * 100) + '%']), S.zoom || 1)}</div>`
      + `<div class="row"><span class="lbl">${tr('x.accent')}</span></div><div class="swatches">${Object.keys(ACCENTS).map(k => `<button data-p="x-acc" data-v="${k}" title="${tr('c.' + k)}" class="${(st().accent || 'violet') === k ? 'sel' : ''}" style="--c:${ACCENTS[k][0]}"></button>`).join('')}</div>`
      + H.item('sub:sleep', tr('x.sleep'), { ic: 'timer', go: true, meta: sleepLabel() });
    return h.slice(0, cut) + mine + h.slice(cut);
  };
  B.audio = () => baseAudio() + H.sep + H.tog('night', !!st().night, tr('x.night')) + H.tog('voice', !!st().voice, tr('x.voice'));
  B.sleep = () => H.head(tr('x.sleep'), 'settings')
    + H.item('x-sleep', tr('x.sleepOff'), { sel: sleep.mode === 'off', attrs: 'data-v="off"' })
    + [15, 30, 45, 60, 90].map(m => H.item('x-sleep', tr('x.sleepMin', m), { attrs: `data-v="${m}"` })).join('')
    + H.item('x-sleep', tr('x.sleepEnd'), { sel: sleep.mode === 'end', attrs: 'data-v="end"' });
  B.ctx = () => baseCtx().replace(H.sep, H.item('x-mark', tr('x.mark'), { ic: 'mark', meta: 'B' }) + H.item('x-ab', tr('x.ab'), { ic: 'ab', meta: 'R' }) + H.item('x-mini', tr('x.mini'), { ic: 'mini', meta: 'W' }) + H.sep);
  $('#pop').addEventListener('click', e => {
    const b = e.target.closest('[data-p]'); if (!b) return;
    const p = b.dataset.p, val = b.dataset.v;
    if (p === 'seg' && b.dataset.k === 'x-zoom') { setZoom(+val, true); P.refreshPop(); }
    else if (p === 'x-acc') { st().accent = val; P.saveSettings(); applyAccent(); P.refreshPop(); }
    else if (p === 'x-sleep') { setSleep(val); S.popName = 'settings'; P.refreshPop(); }
    else if (p === 'tog' && (b.dataset.k === 'night' || b.dataset.k === 'voice')) { applyFx(); badges(); }
    else if (p === 'x-mark') { P.closePop(); addMark(); }
    else if (p === 'x-ab') { P.closePop(); cycleAB(); }
    else if (p === 'x-mini') { P.closePop(); toggleMini(); }
  });

  // ---------------------------------------------------------------- palette de commandes (Ctrl+K)
  const pal = $('#palette'), pq = $('#pl-q'), plist = $('.pl-list', pal);
  let pItems = [], pSel = 0;
  const norm = x => String(x).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  function commands() {
    const out = [];
    const add = (g, ic, label, run, hint, kw) => out.push({ g, ic, label, run, hint: hint || '', kw: kw || '' });
    const playing = !!S.file && !!S.info;
    if (playing) {
      const big = P.duration() >= 3600;
      add('x.g.play', v.paused ? 'play' : 'pause', v.paused ? tr('c.play') : tr('c.pause'), () => P.toggle(), tr('k.space'));
      add('x.g.play', 'next', tr('ctl.next').replace(/\s*\(.*/, ''), () => P.go(1), 'N');
      add('x.g.play', 'prev', tr('ctl.prev').replace(/\s*\(.*/, ''), () => P.go(-1), 'P');
      add('x.g.play', 'full', tr('x.full'), () => api.win('full'), 'F');
      add('x.g.play', 'mini', body.classList.contains('mini') ? tr('x.miniOff') : tr('x.mini'), toggleMini, 'W', 'pip mini');
      for (const sp of [0.5, 0.75, 1, 1.25, 1.5, 2]) add('x.g.play', 'speed', tr('x.speed', sp), () => P.setSpeed(sp), S.speed === sp ? '●' : '', 'speed vitesse velocidad');
      for (const a of S.info.audio) add('x.g.tracks', 'audio', tr('x.audio', P.audioLabel(a)), () => P.selectAudio(a), `${H.codecName(a.codec)} ${H.chLabel(a.channels)}`, 'audio');
      if (S.info.subs.length || S.subs.ext.length) add('x.g.tracks', 'cc', tr('x.subOff'), () => P.subsOff(), '', 'subtitles sous-titres subtitulos');
      for (const sb of S.info.subs) add('x.g.tracks', 'cc', tr('x.sub', P.subLabel(sb)), () => P.selectEmbeddedSub(sb), H.codecName(sb.codec), 'subtitles sous-titres subtitulos');
      add('x.g.tools', 'mark', tr('x.mark'), addMark, 'B', 'bookmark signet marcador');
      add('x.g.tools', 'ab', tr('x.ab'), cycleAB, 'R', 'loop boucle bucle');
      add('x.g.tools', 'shot', tr('c.shot'), () => P.screenshot(), 'S', 'screenshot capture captura');
      add('x.g.tools', 'moon', tr('x.night'), () => { st().night = !st().night; P.saveSettings(); applyFx(); badges(); }, st().night ? '●' : '', 'night nuit noche');
      add('x.g.tools', 'voice', tr('x.voice'), () => { st().voice = !st().voice; P.saveSettings(); applyFx(); }, st().voice ? '●' : '', 'voice voix voz dialogue');
      for (const m of ['off', 15, 30, 60, 'end']) add('x.g.tools', 'timer', `${tr('x.sleep')} · ${m === 'off' ? tr('x.sleepOff') : m === 'end' ? tr('x.sleepEnd') : tr('x.sleepMin', m)}`, () => setSleep(String(m)), '', 'sleep veille minuterie timer');
      add('x.g.tools', 'zoom', tr('x.zoom'), () => setZoom(ZOOMS[(ZOOMS.indexOf(S.zoom || 1) + 1) % ZOOMS.length], true), 'Z');
      add('x.g.tools', 'info', tr('p.stats'), () => P.toggleStats(), 'I', 'stats infos');
      add('x.g.tools', 'folder', tr('c.show'), () => api.showItem(S.file), '', 'explorer explorateur');
      (S.info.chapters || []).forEach((c, k) => add('x.g.chap', 'chap', c.title || '#' + (k + 1), () => P.seekTo(c.start + .05), H.fmt(c.start, big), 'chapter chapitre capitulo'));
      marks().forEach(t => add('x.g.chap', 'mark', `${tr('q.marks')} · ${H.fmt(t, big)}`, () => P.seekTo(t), P.chapterAt(t) || '', 'bookmark signet marcador'));
      S.playlist.forEach((p, k) => { if (k !== S.idx) add('x.g.queue', 'film', H.stripExt(H.baseName(p)), () => { S.idx = k; P.loadFile(p); }, String(k + 1)); });
    }
    add('x.g.app', 'file', tr('c.open'), () => $('#btn-open').click(), 'Ctrl+O', 'open ouvrir abrir');
    add('x.g.app', 'folder', tr('home.folder'), () => $('#btn-folder').click(), '', 'open folder dossier carpeta');
    if (playing) add('x.g.app', 'home', tr('x.homeGo'), () => P.goHome(), 'Ctrl+W', 'home accueil close fermer');
    add('x.g.app', 'keyboard', tr('p.keys'), () => P.showKeys(), '?', 'shortcuts raccourcis atajos');
    for (const k of Object.keys(ACCENTS)) add('x.g.app', 'color', tr('x.accentSet', tr('c.' + k)), () => { st().accent = k; P.saveSettings(); applyAccent(); }, (st().accent || 'violet') === k ? '●' : '', 'color couleur theme accent');
    for (const [k, n] of [['auto', 'Auto'], ['fr', 'Français'], ['en', 'English'], ['es', 'Español']]) add('x.g.app', 'globe', tr('x.lang', n), () => { st().lang = k; P.saveSettings(); P.applyLang(); }, '', 'language langue idioma');
    const rec = (window.Home ? Home.items() : []).filter(r => r.path !== S.file);
    for (const r of rec) add('x.g.recent', r.audioOnly ? 'music' : 'film', H.stripExt(r.name || H.baseName(r.path)), () => P.openFiles([r.path]), r.watched ? tr('home.watched') : r.duration ? H.human(r.duration) : '', r.path);
    return out;
  }
  function pRender() {
    const q = norm(pq.value.trim());
    let list = commands();
    if (q) {
      const toks = q.split(/\s+/);
      list = list.map(c => {
        const lab = norm(c.label), all = lab + ' ' + norm(c.kw) + ' ' + norm(tr(c.g));
        if (!toks.every(t => all.includes(t))) return null;
        const i = lab.indexOf(toks[0]);
        return { c, sc: i === 0 ? 0 : i > 0 ? 1 + i / 100 : 3 };
      }).filter(Boolean).sort((a, b) => a.sc - b.sc).map(x => x.c).slice(0, 60);
    } else {
      const max = { 'x.g.recent': 8, 'x.g.queue': 8, 'x.g.chap': 12 }, n = {};
      list = list.filter(c => { n[c.g] = (n[c.g] || 0) + 1; return !max[c.g] || n[c.g] <= max[c.g]; });
    }
    pItems = list; pSel = Math.min(pSel, Math.max(0, list.length - 1));
    let h = '', g = null;
    list.forEach((c, i) => {
      if (!q && c.g !== g) { g = c.g; h += `<div class="pl-g">${H.esc(tr(g))}</div>`; }
      h += `<button class="pl-i${i === pSel ? ' sel' : ''}" data-i="${i}"><span class="ic">${I[c.ic] || ''}</span><span class="lbl">${H.esc(c.label)}</span>${c.hint ? `<span class="hint mono">${H.esc(c.hint)}</span>` : ''}</button>`;
    });
    plist.innerHTML = h || `<div class="pl-none">${H.esc(tr('x.none'))}</div>`;
    $('.pl-n', pal).textContent = list.length ? String(list.length) : '';
  }
  function pMove(d) {
    if (!pItems.length) return;
    pSel = (pSel + d + pItems.length) % pItems.length;
    $$('.pl-i', plist).forEach((el, i) => el.classList.toggle('sel', i === pSel));
    const el = $('.pl-i.sel', plist); if (el) el.scrollIntoView({ block: 'nearest' });
  }
  function pOpen() {
    if (!pal.hidden) return;
    P.closePop();
    pq.value = ''; pq.placeholder = tr('x.palette');
    const f = $$('.pl-foot span', pal);
    f[0].innerHTML = `<kbd>↑</kbd><kbd>↓</kbd> ${H.esc(tr('x.nav'))}`; f[1].innerHTML = `<kbd>⏎</kbd> ${H.esc(tr('x.run'))}`;
    pSel = 0; pal.hidden = false; S.modal = true;
    pRender(); plist.scrollTop = 0;
    P.poke(true);
    setTimeout(() => pq.focus(), 0);
  }
  function pClose() { if (pal.hidden) return; pal.hidden = true; S.modal = false; pq.blur(); P.poke(); }
  function pRun(i) { const c = pItems[i]; pClose(); if (c) { try { c.run(); } catch (e) { console.error(e); } } }
  pq.addEventListener('input', () => { pSel = 0; pRender(); plist.scrollTop = 0; });
  pq.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); pMove(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); pMove(-1); }
    else if (e.key === 'Enter') { e.preventDefault(); pRun(pSel); }
    else if (e.key === 'Escape') { e.preventDefault(); pClose(); }
    e.stopPropagation();
  });
  plist.addEventListener('mousemove', e => { const b = e.target.closest('.pl-i'); if (b && +b.dataset.i !== pSel) { pSel = +b.dataset.i; $$('.pl-i', plist).forEach((el, i) => el.classList.toggle('sel', i === pSel)); } });
  plist.addEventListener('click', e => { const b = e.target.closest('.pl-i'); if (b) pRun(+b.dataset.i); });
  pal.addEventListener('pointerdown', e => { if (e.target === pal) pClose(); });
  $('.pl-ico', pal).innerHTML = I.search;

  // ---------------------------------------------------------------- raccourcis (avant ceux de app.js)
  window.addEventListener('keydown', e => {
    const k = e.key;
    if ((e.ctrlKey || e.metaKey) && (k === 'k' || k === 'K')) { e.preventDefault(); e.stopImmediatePropagation(); pal.hidden ? pOpen() : pClose(); return; }
    if (e.target.tagName === 'INPUT' || S.modal || e.ctrlKey || e.metaKey || e.altKey) return;
    if (k === 'Escape' && body.classList.contains('mini')) { e.stopImmediatePropagation(); api.win('mini', false); return; }
    if (!S.file) return;
    let hit = true;
    if (k === 'w' || k === 'W') toggleMini();
    else if (k === 'b' || k === 'B') addMark();
    else if (k === 'r' || k === 'R') cycleAB();
    else if (k === 'z' || k === 'Z') setZoom(ZOOMS[(ZOOMS.indexOf(S.zoom || 1) + 1) % ZOOMS.length], true);
    else hit = false;
    if (hit) { e.stopImmediatePropagation(); P.poke(); }
  }, true);

  // ---------------------------------------------------------------- cycle de vie
  document.addEventListener('prism:loaded', e => {
    if (!e.detail.same) { S.ab = null; setZoom(1); }
    badges(); renderExtra();
    if (tab === 'chapters') renderChapters();
    if (tab === 'marks') renderMarks();
    $('#btn-mini').classList.toggle('dim', !!(S.info && S.info.audioOnly));
  });
  document.addEventListener('prism:home', () => {
    pauseCard(false); S.ab = null; $('#badges').innerHTML = ''; $('#mode-chip').hidden = true; $('.tl-extra').innerHTML = '';
    if (!nc.hidden) nc.hidden = true;
    if (body.classList.contains('mini')) api.win('mini', false);
    if (sleep.mode === 'end') sleep.mode = 'off';
  });
  document.addEventListener('prism:lang', () => {
    applyAccent(); applyFx();
    $('#btn-mini').innerHTML = I.mini;
    const lf = $('#lib-find .ico'); if (lf) lf.innerHTML = I.search;
    badges();
    if (tab !== 'queue') setTab(tab);
    const sp = $('#splash'); if (sp && !sp.classList.contains('out')) setTimeout(() => { sp.classList.add('out'); setTimeout(() => sp.remove(), 700); }, 520);
  });
  setInterval(() => {
    if (sleep.mode === 'min') { if (Date.now() >= sleep.at) sleepFire(); else { const el = $('#badges [data-b="sleep"]'); if (el) el.textContent = H.fmt((sleep.at - Date.now()) / 1000); } }
    if (tab === 'chapters' && body.classList.contains('drawer-open')) curChapter();
  }, 500);

  window.Plus = {
    audioReady: applyFx,
    afterLayout() { if (S.zoom && S.zoom !== 1) v.style.transform = `scale(${S.zoom})`; },
    nextCard,
    palette: pOpen,
  };
  if (S.audio) applyFx();
})();
