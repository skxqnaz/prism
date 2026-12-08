(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const api = window.prism;
  const v = $('#v');
  const body = document.body;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  // ================================================================ état
  const S = {
    file: null, info: null, sess: null, plan: null, opts: {}, mse: null, token: 0,
    playlist: [], idx: -1, speed: 1,
    subs: { sel: null, ext: [], cues: null, loading: null },
    aspect: 'auto', adj: { brightness: 1, contrast: 1, saturate: 1 },
    triedStream: false, healthDone: false, dragging: false, dragT: 0,
    thumbBase: null, thumbCache: new Map(), thumbBusy: false, thumbWant: null,
    hoverDock: false, popName: null, nextTimer: null, lastPosSave: 0,
  };
  let settings = {
    volume: 1, muted: false, ambient: true, refract: true, subScale: 1, subStyle: 'outline',
    remaining: false, repeat: 'off', shuffle: false, autoNext: true,
  };
  const saveSettings = () => api.setSettings(settings);

  const subR = new Subs.SubRenderer($('#subs'));

  // ================================================================ utils
  function fmt(t, withH) {
    if (!Number.isFinite(t) || t < 0) t = 0;
    t = Math.floor(t);
    const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = t % 60;
    return (h || withH) ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
  }
  function human(t) {
    t = Math.round(t / 60);
    if (t < 60) return `${Math.max(1, t)} min`;
    return `${Math.floor(t / 60)} h ${String(t % 60).padStart(2, '0')}`;
  }
  const size = b => b > 1e9 ? (b / 1e9).toFixed(2) + ' ' + tr('sz.gb') : (b / 1e6).toFixed(1) + ' ' + tr('sz.mb');
  const baseName = p => (p || '').split(/[\\/]/).pop();
  const stripExt = n => n.replace(/\.[^.]+$/, '');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const langName = l => L.langName(l);
  const CODEC = {
    h264: 'H.264', hevc: 'HEVC', av1: 'AV1', vp9: 'VP9', vp8: 'VP8', mpeg4: 'MPEG-4', mpeg2video: 'MPEG-2', mpeg1video: 'MPEG-1', wmv3: 'WMV9', wmv2: 'WMV8', wmv1: 'WMV7', vc1: 'VC-1', msmpeg4v3: 'DivX 3', theora: 'Theora', prores: 'ProRes', dnxhd: 'DNxHD', mjpeg: 'MJPEG', flv1: 'FLV', rv40: 'RealVideo', h263: 'H.263',
    aac: 'AAC', mp3: 'MP3', ac3: 'Dolby Digital', eac3: 'Dolby Digital+', truehd: 'Dolby TrueHD', dts: 'DTS', opus: 'Opus', vorbis: 'Vorbis', flac: 'FLAC', alac: 'ALAC', wmav2: 'WMA', wmapro: 'WMA Pro', mp2: 'MP2', pcm_s16le: 'PCM', pcm_s24le: 'PCM 24', amr_nb: 'AMR',
    subrip: 'SRT', ass: 'ASS', ssa: 'SSA', webvtt: 'VTT', mov_text: 'Text', hdmv_pgs_subtitle: 'PGS', dvd_subtitle: 'VobSub', dvb_subtitle: 'DVB',
  };
  const codecName = c => CODEC[c] || (c || '').toUpperCase();
  const chLabel = n => ({ 1: 'Mono', 2: tr('ch.stereo'), 6: '5.1', 7: '6.1', 8: '7.1' }[n] || tr('ch.n', n));

  function icon(el, name) { if (el) el.innerHTML = I[name] || ''; }

  // ================================================================ capacités Chromium
  function detectCaps() {
    const t = m => (window.MediaSource && MediaSource.isTypeSupported(m)) || v.canPlayType(m) !== '';
    const caps = {
      hevc: t('video/mp4; codecs="hvc1.1.6.L153.B0"'),
      hevc10: t('video/mp4; codecs="hvc1.2.4.L153.B0"'),
      av1: t('video/mp4; codecs="av01.0.15M.08"'),
      vp9: t('video/mp4; codecs="vp09.00.51.08"'),
    };
    api.caps(caps);
    return caps;
  }

  // ================================================================ audio (gain jusqu'à 200 %, visualiseur)
  let actx = null, gain = null, analyser = null;
  function ensureAudio() {
    if (actx) { if (actx.state === 'suspended') actx.resume(); return; }
    try {
      actx = new AudioContext({ latencyHint: 'playback' });
      const src = actx.createMediaElementSource(v);
      gain = actx.createGain();
      analyser = actx.createAnalyser();
      analyser.fftSize = 256; analyser.smoothingTimeConstant = .78;
      const fxIn = actx.createGain(), fxOut = actx.createGain();
      src.connect(fxIn); fxIn.connect(fxOut); fxOut.connect(gain); gain.connect(analyser); analyser.connect(actx.destination);
      S.audio = { actx, fxIn, fxOut };
      if (window.Plus) Plus.audioReady();
      v.volume = 1;
      applyVolume();
    } catch (e) { actx = null; }
  }
  function applyVolume() {
    const val = settings.muted ? 0 : settings.volume;
    if (gain) gain.gain.setTargetAtTime(val, actx.currentTime, .015);
    else v.volume = clamp(val, 0, 1);
    const pct = Math.round(settings.volume * 100);
    $('.vs-fill').style.width = (settings.volume / 2 * 100) + '%';
    $('.vs-fill').classList.toggle('boost', settings.volume > 1);
    $('.vs-knob').style.left = (settings.volume / 2 * 100) + '%';
    $('.vol-num').textContent = settings.muted ? tr('vol.mute') : pct + '%';
    const name = settings.muted || settings.volume === 0 ? 'vol0' : settings.volume < .5 ? 'vol1' : settings.volume <= 1 ? 'vol2' : 'vol3';
    icon($('[data-a="mute"]'), name);
  }
  let volHudT = null;
  function setVolume(x, hud = true) {
    settings.volume = Math.round(clamp(x, 0, 2) * 100) / 100;
    if (settings.volume > 0) settings.muted = false;
    applyVolume(); saveSettings();
    if (hud) {
      const h = $('#volhud');
      h.classList.add('show'); h.classList.toggle('boost', settings.volume > 1);
      $('.vh-fill', h).style.height = (settings.volume / 2 * 100) + '%';
      $('.vh-num', h).textContent = settings.muted ? '0' : Math.round(settings.volume * 100);
      clearTimeout(volHudT); volHudT = setTimeout(() => h.classList.remove('show'), 900);
    }
  }
  function toggleMute() { settings.muted = !settings.muted; applyVolume(); saveSettings(); osdIcon(settings.muted ? 'vol0' : 'vol2'); }

  // ================================================================ OSD / toasts
  function osdIcon(name) {
    const o = $('#osd');
    o.className = 'lg-chip'; o.innerHTML = I[name] || '';
    void o.offsetWidth; o.classList.add('show');
  }
  function osdText(txt) {
    const o = $('#osd');
    o.className = 'lg-chip text'; o.textContent = txt;
    void o.offsetWidth; o.classList.add('show');
  }
  function ripple(side, txt) {
    const r = $(side < 0 ? '#seek-l' : '#seek-r');
    $('span', r).textContent = txt;
    r.classList.remove('show'); void r.offsetWidth; r.classList.add('show');
  }
  function toast(text, { actions = [], duration = 3200, bar = false, key } = {}) {
    const box = $('#toasts');
    if (key) $$(`.toast[data-key="${key}"]`, box).forEach(t => t.remove());
    const t = document.createElement('div');
    t.className = 'toast lg' + (actions.length ? '' : ' solo');
    if (key) t.dataset.key = key;
    t.innerHTML = `<span class="tx">${esc(text)}</span>` + actions.map((a, i) => `<button class="tb ${a.primary ? 'p' : ''}" data-i="${i}">${esc(a.label)}</button>`).join('') + (bar ? '<div class="bar"><i></i></div>' : '');
    const close = () => { if (!t.isConnected) return; t.classList.add('out'); setTimeout(() => t.remove(), 260); };
    t.addEventListener('click', e => {
      const b = e.target.closest('.tb'); if (!b) return;
      const a = actions[+b.dataset.i]; close(); a.fn && a.fn();
    });
    box.appendChild(t);
    if (bar) $('.bar i', t).animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration, easing: 'linear', fill: 'forwards' });
    if (duration) setTimeout(close, duration);
    return { close, el: t };
  }

  // ================================================================ modes
  function enterPlayer() {
    body.classList.remove('home-mode');
    body.classList.add('player-mode');
    $('#errorbox').hidden = true;
  }
  async function goHome() {
    savePos();
    teardown(false);
    api.stop();
    S.file = null; S.info = null;
    body.classList.remove('player-mode', 'audio-mode', 'idle', 'drawer-open', 'is-playing');
    body.classList.add('home-mode');
    $('#stats').hidden = true;
    closePop();
    api.win('title', null);
    api.thumbar({ enabled: false });
    api.awake(false);
    if (document.pictureInPictureElement) document.exitPictureInPicture().catch(() => { });
    renderRecents(await api.recents());
    requestAnimationFrame(alignBeam);
    document.dispatchEvent(new CustomEvent('prism:home'));
  }

  // ================================================================ ouverture
  async function openFiles(paths, { append = false } = {}) {
    const media = [];
    for (const p of paths) {
      const k = await api.kind(p);
      if (k.kind === 'dir') media.push(...k.files);
      else if (k.kind === 'sub') { if (S.file) await loadExternalSub(p, true); }
      else if (k.kind === 'media') media.push(p);
    }
    if (!media.length) return;
    if (append && S.file) {
      for (const m of media) if (!S.playlist.includes(m)) S.playlist.push(m);
      renderPlaylist();
      toast(media.length > 1 ? tr('t.addedN', media.length) : tr('t.added', stripExt(baseName(media[0]))));
      return;
    }
    if (media.length === 1) {
      const sib = await api.folder(media[0]);
      if (sib.some(x => x.toLowerCase() === media[0].toLowerCase())) {
        S.playlist = sib; S.idx = sib.findIndex(x => x.toLowerCase() === media[0].toLowerCase());
      } else { S.playlist = media; S.idx = 0; }
    } else { S.playlist = media; S.idx = 0; }
    renderPlaylist();
    loadFile(S.playlist[S.idx]);
  }

  function teardown(keepSubs) {
    clearNext();
    if (S.mse) { S.mse.destroy(); S.mse = null; }
    v.pause();
    v.removeAttribute('src');
    try { v.load(); } catch (_) { }
    if (!keepSubs) {
      S.subs = { sel: null, ext: [], cues: null, loading: null };
      subR.clear();
    }
    $('#ambient').classList.remove('live');
  }

  async function loadFile(file, { at = null, opts = {}, keepSubs = false, silent = false } = {}) {
    const token = ++S.token;
    if (S.file && S.file !== file) savePos();
    const sameFile = S.file === file;
    teardown(keepSubs && sameFile);
    S.file = file;
    S.opts = opts;
    if (!sameFile) { S.triedStream = false; S.thumbCache.clear(); S.thumbBase = null; S.speed = S.speed || 1; }
    S.healthDone = false;
    enterPlayer();
    spinner(true);
    const name = stripExt(baseName(file));
    $('#tb-title').textContent = name;
    $('#dock-title').textContent = name;
    api.win('title', name);
    renderPlaylist();

    let start = at;
    let resumed = false;
    if (start == null) {
      const rec = await api.touch(file, null);
      S.meta = (rec && rec.meta) || {};
      if (S.meta.audio != null && opts.audio == null) { opts = Object.assign({}, opts, { audio: S.meta.audio }); S.opts = opts; }
      if (rec && rec.pos > 12) { start = rec.pos; resumed = true; } else start = 0;
    }
    const r = await api.open(file, Object.assign({}, opts, { ss: start }));
    if (token !== S.token) return;
    if (!r.ok) return showError(r.error);
    S.info = r.info; S.plan = r.plan; S.sess = r;
    if (start >= r.info.duration - 3) start = 0;
    if (!sameFile || !silent) api.touch(file, r.info);

    setupView();
    try { await startSession(r, start, token); }
    catch (e) { return mediaError(e); }

    if (!sameFile || !keepSubs) autoSubs();
    else if (S.subs.cues) subR.set(S.subs.cues);

    if (resumed && !silent) {
      toast(tr('t.resume', fmt(start)), { actions: [{ label: tr('t.restart'), fn: () => seekTo(0) }], duration: 5200, key: 'resume' });
    }
    S.thumbBase = r.info.audioOnly ? null : await api.thumbUrl(file, 0, 320);
    if (token === S.token) document.dispatchEvent(new CustomEvent('prism:loaded', { detail: { same: sameFile } }));
  }

  async function startSession(r, startAt, token) {
    ensureAudio();
    const plan = r.plan;
    if (plan.mode === 'direct') {
      v.src = r.url;
      await new Promise((res, rej) => {
        const ok = () => { cleanup(); res(); };
        const ko = () => { cleanup(); rej(new Error('direct')); };
        const cleanup = () => { v.removeEventListener('loadedmetadata', ok); v.removeEventListener('error', ko); };
        v.addEventListener('loadedmetadata', ok); v.addEventListener('error', ko);
      });
      if (token !== S.token) return;
      if (startAt > 0) v.currentTime = startAt;
    } else {
      if (!MseStream.supported(plan.mime)) throw new Error('mse:' + plan.mime);
      S.mse = new MseStream(v, {
        mime: plan.mime,
        duration: r.info.duration,
        restart: async t => {
          const x = await api.seekStream(S.file, t, S.opts);
          if (!x.ok) throw new Error(x.error);
          S.sess = Object.assign({}, S.sess, { id: x.id, encoderLabel: x.encoderLabel || S.sess.encoderLabel });
          return { url: x.url, offset: x.offset };
        },
        onError: e => mediaError(e),
        onState: st => { if (st === 'loading') spinner(true); },
      });
      await S.mse.attach(r.url, r.offset, startAt);
    }
    v.playbackRate = S.speed;
    v.defaultPlaybackRate = S.speed;
    play();
    updateModeChip();
  }

  // Erreurs : direct -> flux remuxé -> conversion complète -> message
  let recovering = false;
  async function mediaError(e) {
    if (recovering || !S.file) return;
    const msg = (e && e.message) || (v.error && v.error.message) || 'erreur';
    const at = v.currentTime || 0;
    recovering = true;
    try {
      if (S.plan && S.plan.mode === 'direct' && !S.triedStream) {
        S.triedStream = true;
        await loadFile(S.file, { at, opts: Object.assign({}, S.opts, { forceStream: true }), keepSubs: true, silent: true });
        return;
      }
      if (S.plan && S.plan.vcodec === 'copy' && !S.opts.forceEncode) {
        await loadFile(S.file, { at, opts: Object.assign({}, S.opts, { forceEncode: true }), keepSubs: true, silent: true });
        return;
      }
      let detail = '';
      if (S.sess && S.sess.id) detail = await api.lastError(S.sess.id);
      showError((detail || msg).slice(0, 500));
    } finally { setTimeout(() => { recovering = false; }, 300); }
  }

  function showError(msg) {
    spinner(false);
    const eb = $('#errorbox');
    icon($('.eb-ico', eb), 'warn');
    $('.eb-msg', eb).textContent = msg || '';
    eb.hidden = false;
    Glass.refresh();
  }

  function reloadWith(extra, label) {
    if (!S.file) return;
    const at = v.currentTime || 0;
    const wasPaused = v.paused;
    S.opts = Object.assign({}, S.opts, extra);
    S.triedStream = !!S.opts.forceStream || S.triedStream;
    loadFile(S.file, { at, opts: S.opts, keepSubs: true, silent: true }).then(() => { if (wasPaused) v.pause(); });
    if (label) toast(label, { duration: 1800, key: 'reload' });
  }

  // ================================================================ affichage
  function setupView() {
    const info = S.info;
    body.classList.toggle('audio-mode', info.audioOnly);
    $('#audioview').hidden = !info.audioOnly;
    if (info.audioOnly) {
      $('#av-title').textContent = info.title || stripExt(info.name);
      $('#av-sub').textContent = [info.artist, info.album].filter(Boolean).join(' · ') || codecName(info.audio[0] && info.audio[0].codec);
      const img = $('#av-img');
      icon($('.av-fallback'), 'music');
      img.hidden = true;
      if (info.cover) api.coverUrl(info.path).then(u => { img.src = u; img.onload = () => { img.hidden = false; }; });
    }
    // chapitres
    const ch = $('.tl-chaps');
    ch.innerHTML = info.duration > 0 ? info.chapters.filter(c => c.start > 1).map(c => `<i style="left:${c.start / info.duration * 100}%"></i>`).join('') : '';
    $('.tl-buf').style.width = '0';
    layout();
    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: info.title || stripExt(info.name), artist: info.artist || 'PRISM', album: info.album || '' });
    }
  }

  function updateModeChip() {
    const c = $('#mode-chip');
    const p = S.plan;
    if (!p) { c.hidden = true; return; }
    c.hidden = false;
    c.classList.toggle('direct', p.mode === 'direct');
    let txt;
    if (p.mode === 'direct') txt = tr('mode.direct');
    else if (p.vcodec === 'enc') txt = S.sess.encoderLabel || tr('mode.conv');
    else if (p.acodec === 'aac') txt = tr('mode.audio');
    else txt = tr('mode.remux');
    c.textContent = txt;
    c.title = tr('reason.' + p.reasonKey) + (p.mode === 'stream' && p.vcodec === 'enc' ? ' (' + tr('mode.enc') + ' ' + (S.sess.encoderLabel || '') + ')' : '');
  }

  function spinner(on) { $('#spinner').hidden = !on; }

  function duration() {
    if (S.info && S.info.duration > 0) return S.info.duration;
    return Number.isFinite(v.duration) ? v.duration : 0;
  }

  // ================================================================ lecture
  function play() {
    ensureAudio();
    const p = v.play();
    if (p && p.catch) p.catch(() => { });
  }
  function toggle() {
    if (!S.file) return;
    if (v.ended) { seekTo(0); play(); osdIcon('play'); return; }
    if (v.paused) { play(); osdIcon('play'); } else { v.pause(); osdIcon('pause'); }
  }
  function seekTo(t, rel) {
    if (!S.file) return;
    const d = duration();
    t = clamp(t, 0, d ? d - 0.25 : t);
    v.currentTime = t;
    if (rel) ripple(rel, (rel > 0 ? '+' : '−') + Math.abs(Math.round(rel)) + ' s');
    poke();
  }
  function seekBy(dt) { seekTo((S.dragging ? S.dragT : v.currentTime) + dt, dt); }

  function nextIndex(dir) {
    if (!S.playlist.length) return -1;
    if (settings.shuffle && S.playlist.length > 1 && dir > 0) {
      let i; do { i = Math.floor(Math.random() * S.playlist.length); } while (i === S.idx); return i;
    }
    let i = S.idx + dir;
    if (i >= S.playlist.length) i = settings.repeat === 'all' ? 0 : -1;
    if (i < 0) i = dir < 0 ? (settings.repeat === 'all' ? S.playlist.length - 1 : -1) : i;
    return i;
  }
  function go(dir) {
    if (dir < 0 && v.currentTime > 4) { seekTo(0); return; }
    const i = nextIndex(dir);
    if (i < 0) { toast(dir > 0 ? tr('t.qEnd') : tr('t.qStart'), { duration: 1500, key: 'edge' }); return; }
    S.idx = i; loadFile(S.playlist[i]);
  }
  function clearNext() { if (S.nextTimer) { S.nextTimer.close(); S.nextTimer = null; } }

  v.addEventListener('play', () => { body.classList.add('playing', 'is-playing'); $('#btn-play').classList.add('playing'); api.awake(true); thumbar(); poke(); });
  v.addEventListener('pause', () => { body.classList.remove('playing', 'is-playing'); $('#btn-play').classList.remove('playing'); api.awake(false); thumbar(); poke(true); savePos(); });
  v.addEventListener('waiting', () => spinner(true));
  v.addEventListener('seeking', () => { if (!S.mse || !S.mse.inBuffer(v.currentTime)) spinner(true); });
  v.addEventListener('canplay', () => spinner(false));
  v.addEventListener('playing', () => {
    spinner(false);
    $('#errorbox').hidden = true;
    if (!S.healthDone) {
      S.healthDone = true;
      const tok = S.token;
      setTimeout(() => healthCheck(tok), 2200);
    }
  });
  v.addEventListener('seeked', () => spinner(false));
  v.addEventListener('loadedmetadata', layout);
  v.addEventListener('resize', layout);
  v.addEventListener('error', () => { if (S.file && v.getAttribute('src')) mediaError(new Error(v.error ? v.error.message || ('code ' + v.error.code) : 'erreur')); });
  v.addEventListener('ended', onEnded);

  // vérifie que l'image et le son sont vraiment décodés (sinon on bascule automatiquement)
  function healthCheck(tok) {
    if (tok !== S.token || !S.info || v.paused) return;
    const hasV = S.info.video.length > 0;
    const hasA = S.info.audio.length > 0;
    const q = v.getVideoPlaybackQuality ? v.getVideoPlaybackQuality() : { totalVideoFrames: 1 };
    if (hasV && (v.videoWidth === 0 || q.totalVideoFrames === 0)) {
      mediaError(new Error(tr('err.notDecoded')));
    } else if (hasA && S.plan.mode === 'direct' && v.webkitAudioDecodedByteCount === 0 && v.currentTime > 1) {
      S.triedStream = true;
      reloadWith({ forceStream: true });
    }
  }

  function onEnded() {
    savePos(true);
    if (settings.repeat === 'one') { seekTo(0); play(); return; }
    const i = nextIndex(1);
    if (i < 0 || !settings.autoNext) { osdIcon('play'); poke(true); return; }
    const nm = stripExt(baseName(S.playlist[i]));
    clearNext();
    if (window.Plus && Plus.nextCard(i)) return;
    const tt = toast(tr('t.next', nm), {
      bar: true, duration: 6000,
      actions: [{ label: tr('t.play'), primary: true, fn: () => { clearTimeout(timer); S.idx = i; loadFile(S.playlist[i]); } }, { label: tr('t.cancel'), fn: () => clearTimeout(timer) }],
    });
    const timer = setTimeout(() => { if (S.file && v.ended) { S.idx = i; loadFile(S.playlist[i]); } }, 6000);
    S.nextTimer = { close: () => { clearTimeout(timer); tt.close(); } };
  }

  function savePos(ended) {
    if (!S.file || !S.info) return;
    const d = duration();
    api.pos(S.file, ended ? d : v.currentTime, d);
  }
  setInterval(() => { if (S.file && !v.paused) savePos(); }, 5000);
  window.addEventListener('beforeunload', () => savePos());

  // ================================================================ mise en page vidéo (format, sous-titres)
  const ASPECTS = { auto: null, '16:9': 16 / 9, '4:3': 4 / 3, '21:9': 21 / 9, '1:1': 1, fill: 'fill', stretch: 'stretch' };
  function layout() {
    const W = window.innerWidth, H = window.innerHeight;
    const vw = v.videoWidth || 16, vh = v.videoHeight || 9;
    const mode = ASPECTS[S.aspect];
    let box;
    if (mode === 'fill' || mode === 'stretch') {
      Object.assign(v.style, { left: '0px', top: '0px', width: W + 'px', height: H + 'px', objectFit: mode === 'fill' ? 'cover' : 'fill' });
      box = { x: 0, y: 0, w: W, h: H };
    } else {
      const ar = mode || vw / vh;
      let w = W, h = W / ar;
      if (h > H) { h = H; w = H * ar; }
      box = { x: (W - w) / 2, y: (H - h) / 2, w, h };
      Object.assign(v.style, { left: box.x + 'px', top: box.y + 'px', width: box.w + 'px', height: box.h + 'px', objectFit: mode ? 'fill' : 'contain' });
    }
    const sb = $('#subs');
    Object.assign(sb.style, { left: Math.max(0, box.x) + 'px', top: Math.max(0, box.y) + 'px', width: Math.min(W, box.w) + 'px', height: Math.min(H, box.h) + 'px' });
    sb.style.setProperty('--vh-px', Math.min(H, box.h, W / 1.4) + 'px');
    S.box = box;
    if (window.Plus) Plus.afterLayout(box);
    subLift();
  }
  function subLift() {
    const sb = $('#subs');
    if (!S.box) return;
    const visibleDock = body.classList.contains('player-mode') && !body.classList.contains('idle');
    const boxBottom = Math.min(window.innerHeight, S.box.y + S.box.h);
    const dockTop = window.innerHeight - ($('#dock').offsetHeight + 16 + 14);
    const need = visibleDock ? Math.max(0, boxBottom - dockTop) : 0;
    const base = Math.min(window.innerHeight, S.box.h) * .07;
    sb.style.setProperty('--sub-bottom', Math.max(base, need + 8) + 'px');
  }
  window.addEventListener('resize', () => { layout(); closePop(); alignBeam(); });

  // le faisceau de l'accueil traverse toujours le centre de la carte en verre
  function alignBeam() {
    const card = $('#dropcard'); if (!card || !card.offsetWidth || body.classList.contains('player-mode')) return;
    const W = window.innerWidth, H = window.innerHeight;
    const sc = Math.max(W / 1600, H / 900);
    const ox = (W - 1600 * sc) / 2, oy = (H - 900 * sc) / 2;
    const r = card.getBoundingClientRect();
    const cx = (r.left + r.width / 2 - ox) / sc, cy = (r.top + r.height / 2 - oy) / sc;
    $('#beam-g').setAttribute('transform', `translate(${(cx - 800).toFixed(1)} ${(cy - 458).toFixed(1)})`);
  }

  function applyAdj() {
    const a = S.adj;
    const f = `brightness(${a.brightness}) contrast(${a.contrast}) saturate(${a.saturate})`;
    v.style.filter = f === 'brightness(1) contrast(1) saturate(1)' ? '' : f;
  }

  // ================================================================ boucle d'affichage
  const actxCanvas = $('#ambient').getContext('2d', { willReadFrequently: false });
  const viz = $('#viz'), vizCtx = viz.getContext('2d');
  let lastAmb = 0, lastCur = '', lastDur = '', vizData = null;
  function tick(now) {
    requestAnimationFrame(tick);
    if (!S.file || !S.info) return;
    const d = duration();
    const t = S.dragging ? S.dragT : v.currentTime;
    const cur = fmt(t, d >= 3600);
    if (cur !== lastCur) { $('#t-cur').textContent = cur; lastCur = cur; }
    const dl = settings.remaining ? '−' + fmt(d - t, d >= 3600) : fmt(d, d >= 3600);
    if (dl !== lastDur) { $('#t-dur').textContent = dl; lastDur = dl; }
    const pct = d ? clamp(t / d, 0, 1) * 100 : 0;
    $('.tl-prog').style.width = pct + '%';
    $('.tl-knob').style.left = pct + '%';
    // buffer
    const b = v.buffered;
    let be = 0;
    for (let i = 0; i < b.length; i++) if (v.currentTime >= b.start(i) - .5 && v.currentTime <= b.end(i) + .5) be = b.end(i);
    $('.tl-buf').style.width = (d ? clamp(be / d, 0, 1) * 100 : 0) + '%';
    subR.render(v.currentTime);
    // ambiance
    if (settings.ambient && S.info.video.length && v.readyState >= 2 && now - lastAmb > 110) {
      lastAmb = now;
      try { actxCanvas.drawImage(v, 0, 0, 64, 36); $('#ambient').classList.add('live'); } catch (_) { }
    }
    // visualiseur audio
    if (S.info.audioOnly && analyser) {
      if (!vizData) vizData = new Uint8Array(analyser.frequencyBinCount);
      analyser.getByteFrequencyData(vizData);
      const W = viz.width, H = viz.height, n = 56, gap = 6, bw = (W - gap * (n - 1)) / n;
      vizCtx.clearRect(0, 0, W, H);
      for (let i = 0; i < n; i++) {
        const bin = Math.min(vizData.length - 1, Math.floor(Math.pow(vizData.length * .82, i / (n - 1))) + 1);
        const val = vizData[bin] / 255;
        const h = Math.max(4, val * val * H);
        vizCtx.fillStyle = i % 7 === 3 ? (S.accentHi || '#b49cff') : 'rgba(245,242,255,.78)';
        const x = i * (bw + gap), y = (H - h) / 2;
        vizCtx.beginPath(); vizCtx.roundRect(x, y, bw, h, bw / 2); vizCtx.fill();
      }
    }
    if (!$('#stats').hidden && now - (S.lastStats || 0) > 900) { S.lastStats = now; renderStats(); }
  }
  requestAnimationFrame(tick);

  // ================================================================ masquage automatique
  let idleT = null;
  function poke(stay) {
    body.classList.remove('idle');
    subLift();
    clearTimeout(idleT);
    if (stay || v.paused || S.hoverDock || S.popName || S.dragging || S.modal || (S.info && S.info.audioOnly)) return;
    idleT = setTimeout(() => {
      if (!v.paused && !S.hoverDock && !S.popName && !S.dragging && body.classList.contains('player-mode')) { body.classList.add('idle'); subLift(); }
    }, 2600);
  }
  let lastMove = 0;
  window.addEventListener('mousemove', e => {
    if (Math.abs(e.movementX) + Math.abs(e.movementY) < 1) return;
    const n = performance.now(); if (n - lastMove < 60) return; lastMove = n;
    poke();
  });
  $('#dock').addEventListener('mouseenter', () => { S.hoverDock = true; poke(); });
  $('#dock').addEventListener('mouseleave', () => { S.hoverDock = false; poke(); });
  document.addEventListener('mouseleave', () => { if (!v.paused && !S.popName) { clearTimeout(idleT); idleT = setTimeout(() => body.classList.add('idle'), 600); } });

  // ================================================================ timeline + aperçu
  const tl = $('#tl');
  const prev = $('#tl-preview');
  const prevImg = $('img', prev);
  function tlFrac(e) { const r = tl.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1); }
  function chapterAt(t) {
    const ch = S.info && S.info.chapters; if (!ch || !ch.length) return '';
    let c = null; for (const x of ch) if (x.start <= t) c = x; return c ? c.title : '';
  }
  function showPreview(e) {
    if (!S.info) return;
    const d = duration(); const f = tlFrac(e); const t = f * d;
    $('.tl-hover').style.width = f * 100 + '%';
    const wrap = $('#dock-wrap').getBoundingClientRect();
    prev.classList.toggle('noimg', !S.thumbBase);
    const pw = prev.offsetWidth || 212;
    const x = clamp(e.clientX - wrap.left - pw / 2, 0, wrap.width - pw);
    prev.style.left = x + 'px';
    $('.tp-time', prev).textContent = fmt(t, d >= 3600);
    $('.tp-chap', prev).textContent = chapterAt(t);
    prev.classList.add('show');
    if (S.thumbBase) wantThumb(t);
  }
  function thumbKey(t) { const d = duration(); const step = clamp(d / 300, 2, 20); return Math.round(t / step) * step; }
  function thumbUrlFor(k) { const u = new URL(S.thumbBase); u.searchParams.set('ss', k.toFixed(2)); return u.toString(); }
  function wantThumb(t) {
    const k = thumbKey(t);
    S.thumbWant = k;
    if (S.thumbCache.has(k)) { prevImg.src = S.thumbCache.get(k); prevImg.classList.remove('stale'); return; }
    prevImg.classList.add('stale');
    if (!S.thumbBusy) loadThumb(k);
  }
  function loadThumb(k) {
    S.thumbBusy = true;
    const url = thumbUrlFor(k);
    const im = new Image();
    const done = ok => {
      S.thumbBusy = false;
      if (ok) {
        S.thumbCache.set(k, url);
        if (S.thumbWant === k) { prevImg.src = url; prevImg.classList.remove('stale'); }
      }
      if (S.thumbWant != null && S.thumbWant !== k && !S.thumbCache.has(S.thumbWant) && prev.classList.contains('show')) loadThumb(S.thumbWant);
    };
    im.onload = () => done(true); im.onerror = () => done(false);
    im.src = url;
  }
  tl.addEventListener('pointermove', e => { showPreview(e); if (S.dragging) { S.dragT = tlFrac(e) * duration(); } });
  tl.addEventListener('pointerleave', () => { if (!S.dragging) prev.classList.remove('show'); });
  tl.addEventListener('pointerdown', e => {
    if (!S.info || e.button !== 0) return;
    S.dragging = true; tl.classList.add('drag'); tl.setPointerCapture(e.pointerId);
    S.dragT = tlFrac(e) * duration(); showPreview(e);
  });
  const endDrag = e => {
    if (!S.dragging) return;
    S.dragging = false; tl.classList.remove('drag');
    seekTo(S.dragT);
    if (!tl.matches(':hover')) prev.classList.remove('show');
  };
  tl.addEventListener('pointerup', endDrag);
  tl.addEventListener('pointercancel', endDrag);
  tl.addEventListener('wheel', e => { e.preventDefault(); seekBy(e.deltaY > 0 ? -5 : 5); }, { passive: false });
  $('#t-dur').addEventListener('click', () => { settings.remaining = !settings.remaining; saveSettings(); lastDur = ''; });

  // volume slider
  const vs = $('.vol-slider');
  const volFrac = e => { const r = $('.vs-track').getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1); };
  vs.addEventListener('pointerdown', e => {
    vs.setPointerCapture(e.pointerId); $('#vol').classList.add('drag');
    let f = volFrac(e) * 2; if (Math.abs(f - 1) < .05) f = 1; setVolume(f, false);
    const mv = ev => { let x = volFrac(ev) * 2; if (Math.abs(x - 1) < .05) x = 1; setVolume(x, false); };
    const up = () => { vs.removeEventListener('pointermove', mv); vs.removeEventListener('pointerup', up); $('#vol').classList.remove('drag'); };
    vs.addEventListener('pointermove', mv); vs.addEventListener('pointerup', up);
  });
  $('#vol').addEventListener('wheel', e => { e.preventDefault(); setVolume(settings.volume + (e.deltaY < 0 ? .05 : -.05), false); }, { passive: false });

  // ================================================================ clics sur la vidéo
  let clickT = null;
  $('#stage').addEventListener('click', e => {
    if (e.target.closest('#errorbox')) return;
    if (S.popName) { closePop(); return; }
    clearTimeout(clickT);
    clickT = setTimeout(() => toggle(), 210);
  });
  $('#stage').addEventListener('dblclick', e => {
    if (e.target.closest('#errorbox')) return;
    clearTimeout(clickT);
    api.win('full');
  });
  $('#stage').addEventListener('wheel', e => { if (!S.file) return; setVolume(settings.volume + (e.deltaY < 0 ? .05 : -.05)); }, { passive: true });
  $('#errorbox').addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    if (b.dataset.act === 'home') goHome();
    if (b.dataset.act === 'retry-enc') { $('#errorbox').hidden = true; S.triedStream = true; reloadWith({ forceStream: true, forceEncode: true }); }
  });

  // ================================================================ boutons
  const ACTIONS = {
    toggle, prev: () => go(-1), next: () => go(1), back: () => seekBy(-10), fwd: () => seekBy(10), mute: toggleMute,
    playlist: () => toggleDrawer(), shot: screenshot, full: () => api.win('full'),
    pip: async () => {
      try { if (document.pictureInPictureElement) await document.exitPictureInPicture(); else if (S.info && S.info.video.length) await v.requestPictureInPicture(); } catch (_) { toast(tr('t.noPip')); }
    },
  };
  $('#dock').addEventListener('click', e => {
    const b = e.target.closest('[data-a],[data-pop]'); if (!b) return;
    if (b.dataset.a && ACTIONS[b.dataset.a]) ACTIONS[b.dataset.a]();
    if (b.dataset.pop) togglePop(b.dataset.pop, b);
  });
  $$('[data-win]').forEach(b => b.addEventListener('click', () => api.win(b.dataset.win)));
  $('#tb-home').addEventListener('click', () => { if (S.file) goHome(); });
  $('#btn-open').addEventListener('click', async () => { const f = await api.openFile(); if (f.length) openFiles(f); });
  $('#btn-folder').addEventListener('click', async () => { const f = await api.openFolder(); if (f.length) openFiles(f); else toast(tr('t.noVideo')); });
  $('#btn-clear').addEventListener('click', async () => renderRecents(await api.clearRecents()));

  api.on('win:state', st => {
    body.classList.toggle('mini', !!st.mini);
    body.classList.toggle('fullscreen', st.full);
    icon($('[data-win="max"]'), st.max ? 'restore' : 'max');
    icon($('[data-a="full"]'), st.full ? 'unfull' : 'full');
    $('[data-win="top"]').classList.toggle('on', st.top);
    if (S.lastTop !== undefined && S.lastTop !== st.top && !st.mini && !S.wasMini) toast(st.top ? tr('t.top') : tr('t.untop'), { duration: 1400, key: 'top' });
    S.lastTop = st.top; S.wasMini = !!st.mini;
    setTimeout(layout, 50);
  });
  api.on('open-file', f => openFiles([f]));
  api.on('remote', cmd => { if (cmd === 'toggle') toggle(); if (cmd === 'next') go(1); if (cmd === 'prev') go(-1); });

  if ('mediaSession' in navigator) {
    const ms = navigator.mediaSession;
    ms.setActionHandler('play', () => play());
    ms.setActionHandler('pause', () => v.pause());
    ms.setActionHandler('previoustrack', () => go(-1));
    ms.setActionHandler('nexttrack', () => go(1));
    ms.setActionHandler('seekbackward', () => seekBy(-10));
    ms.setActionHandler('seekforward', () => seekBy(10));
  }

  // ================================================================ sous-titres
  function subLabel(s) {
    const parts = [langName(s.lang), s.title].filter(Boolean);
    let l = parts.join(' — ') || tr('t.track', s.index);
    if (s.forced) l += tr('t.forced');
    return l;
  }
  async function selectEmbeddedSub(s, auto) {
    if (!auto) saveMeta({ sub: { type: 'emb', index: s.index } });
    if (s.image) {
      S.subs.sel = { type: 'burn', index: s.index }; S.subs.cues = null; subR.clear();
      reloadWith({ burn: s.index }, tr('t.burning'));
      return;
    }
    if (S.opts.burn != null) reloadWith({ burn: null });
    S.subs.sel = { type: 'emb', index: s.index };
    S.subs.loading = s.index;
    refreshPop();
    const r = await api.subEmbedded(S.file, s.index);
    if (S.subs.loading !== s.index) return;
    S.subs.loading = null;
    if (!r.ok) { toast(tr('t.subBad')); S.subs.sel = null; refreshPop(); return; }
    S.subs.cues = Subs.parseVTT(r.vtt, -(S.info.start || 0));
    subR.set(S.subs.cues);
    refreshPop();
  }
  async function loadExternalSub(path, announce) {
    const r = await api.subExternal(path);
    if (!r.ok) { toast(tr('t.subFileBad')); return; }
    let e = S.subs.ext.find(x => x.path === path);
    if (!e) { e = { path, name: r.name, cues: Subs.parseVTT(r.vtt, 0) }; S.subs.ext.push(e); }
    if (S.opts.burn != null) reloadWith({ burn: null });
    S.subs.sel = { type: 'ext', path };
    if (announce !== false) saveMeta({ sub: { type: 'ext', path } });
    S.subs.cues = e.cues; subR.set(e.cues);
    if (announce) toast(tr('t.subs', r.name), { duration: 1800 });
    refreshPop();
  }
  function subsOff() {
    saveMeta({ sub: 'off' });
    S.subs.sel = null; S.subs.cues = null; S.subs.loading = null; subR.clear();
    if (S.opts.burn != null) reloadWith({ burn: null });
    refreshPop();
  }
  const saveMeta = patch => { if (!S.file) return; S.meta = Object.assign(S.meta || {}, patch); api.meta(S.file, patch); };
  async function autoSubs() {
    const info = S.info;
    const m = S.meta && S.meta.sub;
    if (m === 'off') return;
    if (m && m.type === 'emb') { const s = info.subs.find(x => x.index === m.index); if (s && !s.image) { selectEmbeddedSub(s, true); return; } }
    if (m && m.type === 'ext') { const k = await api.kind(m.path); if (k.kind === 'sub') { await loadExternalSub(m.path, false); return; } }
    const side = await api.subSidecar(S.file);
    if (side.length) {
      const fr = side.find(p => /\.(fr|fre|fra|french)\./i.test(p)) || side[0];
      await loadExternalSub(fr, false);
      for (const p of side) if (p !== fr) { const r = await api.subExternal(p); if (r.ok) S.subs.ext.push({ path: p, name: r.name, cues: Subs.parseVTT(r.vtt, 0) }); }
      return;
    }
    const text = info.subs.filter(s => !s.image);
    const pick = text.find(s => s.forced) || text.find(s => s.default);
    if (pick) selectEmbeddedSub(pick);
  }
  function cycleSubs() {
    if (!S.info) return;
    const opts = [null, ...S.info.subs.filter(s => !s.image).map(s => ({ type: 'emb', s })), ...S.subs.ext.map(e => ({ type: 'ext', e }))];
    const curI = opts.findIndex(o => o === null ? !S.subs.sel : (o.type === 'emb' ? S.subs.sel && S.subs.sel.index === o.s.index : S.subs.sel && S.subs.sel.path === o.e.path));
    const n = opts[(curI + 1) % opts.length];
    if (!n) { subsOff(); osdText(tr('t.subsOff')); }
    else if (n.type === 'emb') { selectEmbeddedSub(n.s); osdText(subLabel(n.s)); }
    else { loadExternalSub(n.e.path); osdText(n.e.name); }
  }
  function cycleAudio() {
    if (!S.info || S.info.audio.length < 2) { osdText(tr('t.oneAudio')); return; }
    const cur = S.plan.audio;
    const i = S.info.audio.findIndex(a => a.index === cur);
    const n = S.info.audio[(i + 1) % S.info.audio.length];
    selectAudio(n);
  }
  function audioLabel(a) {
    return [langName(a.lang), a.title].filter(Boolean).join(' — ') || tr('t.track', S.info.audio.indexOf(a) + 1);
  }
  function selectAudio(a) {
    if (S.plan && S.plan.audio === a.index) return;
    osdText(audioLabel(a));
    saveMeta({ audio: a.index });
    reloadWith({ audio: a.index });
  }

  // ================================================================ popovers
  const pop = $('#pop');
  function closePop() {
    if (!S.popName) return;
    S.popName = null;
    pop.classList.add('out');
    $$('[data-pop]').forEach(b => b.classList.remove('on'));
    setTimeout(() => { if (!S.popName) { pop.hidden = true; pop.classList.remove('out'); } }, 180);
    poke();
  }
  function togglePop(name, anchor) { if (S.popName === name) closePop(); else openPop(name, anchor); }
  function openPop(name, anchor, at) {
    if (!S.info) return;
    S.popName = name; S.popAnchor = anchor; S.popAt = at;
    $$('[data-pop]').forEach(b => b.classList.toggle('on', b.dataset.pop === name));
    pop.hidden = false; pop.classList.remove('out');
    pop.style.animation = 'none'; void pop.offsetWidth; pop.style.animation = '';
    refreshPop(true);
    poke(true);
  }
  function positionPop() {
    const pw = pop.offsetWidth, ph = pop.offsetHeight;
    let x, y, ox = '50%', oy = '100%';
    if (S.popAt) {
      x = clamp(S.popAt.x, 8, window.innerWidth - pw - 8);
      y = clamp(S.popAt.y, 52, window.innerHeight - ph - 8);
      ox = '0%'; oy = '0%';
    } else if (S.popAnchor) {
      const r = S.popAnchor.getBoundingClientRect();
      const dock = $('#dock').getBoundingClientRect();
      x = clamp(r.left + r.width / 2 - pw / 2, 8, window.innerWidth - pw - 8);
      y = dock.top - ph - 10;
      ox = (r.left + r.width / 2 - x) + 'px';
    }
    pop.style.left = x + 'px'; pop.style.top = Math.max(52, y) + 'px';
    pop.style.setProperty('--ox', ox); pop.style.setProperty('--oy', oy);
  }
  function refreshPop(first) {
    if (!S.popName) return;
    const b = BUILDERS[S.popName];
    if (!b) return;
    pop.innerHTML = b();
    if (first) Glass.refresh();
    positionPop();
  }
  const ck = `<span class="ck">${I.check}</span>`;
  const item = (act, label, { sel, meta, attrs = '', ic, go, dis } = {}) =>
    `<button class="item${sel ? ' sel' : ''}${dis ? ' dis' : ''}" data-p="${act}" ${attrs}>${ic ? `<span class="ic">${I[ic]}</span>` : ck}<span class="lbl">${esc(label)}</span>${meta ? `<span class="meta">${esc(meta)}</span>` : ''}${go ? `<span class="go">${I.chev}</span>` : ''}</button>`;
  const head = (t, back) => `<div class="pop-h"><span>${t}</span>${back ? `<button class="back" data-p="back" data-to="${back}">${I.back2}</button>` : ''}</div>`;
  const sep = '<div class="pop-sep"></div>';
  const seg = (k, opts, cur) => `<div class="seg">${opts.map(([val, lab]) => `<button data-p="seg" data-k="${k}" data-v="${val}" class="${String(cur) === String(val) ? 'sel' : ''}">${lab}</button>`).join('')}</div>`;
  const tog = (k, on, label) => `<button class="item" data-p="tog" data-k="${k}"><span class="lbl">${label}</span><span class="toggle ${on ? 'on' : ''}"></span></button>`;
  const range = (k, val, min, max, ic) => {
    const f = (val - min) / (max - min) * 100;
    return `<div class="adj"><span class="ic">${I[ic]}</span><div class="range" data-k="${k}" data-min="${min}" data-max="${max}"><div class="rt"><div class="mid"></div><div class="rf" style="width:${f}%"></div><div class="rk" style="left:${f}%"></div></div></div><span class="val">${Math.round(val * 100)}%</span></div>`;
  };

  const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3];
  const BUILDERS = {
    speed: () => head(tr('p.speed')) + SPEEDS.map(s => item('speed', s === 1 ? tr('p.normal') : s + '×', { sel: S.speed === s, attrs: `data-v="${s}"` })).join(''),
    audio: () => {
      const tracks = S.info.audio;
      let h = head(tr('p.audio'));
      if (!tracks.length) h += '<div class="row"><span class="lbl">' + tr('p.noAudio') + '</span></div>';
      h += tracks.map(a => item('audio', audioLabel(a), { sel: S.plan.audio === a.index, meta: `${codecName(a.codec)} ${chLabel(a.channels)}`, attrs: `data-v="${a.index}"` })).join('');
      h += sep + `<div class="row"><span class="lbl">${tr('p.volume')}</span><div class="stepper"><button data-p="vol" data-v="-0.1">−</button><span class="val">${Math.round(settings.volume * 100)}%</span><button data-p="vol" data-v="0.1">+</button></div></div>`;
      return h;
    },
    subs: () => {
      const sel = S.subs.sel;
      let h = head(tr('p.subs'));
      h += item('suboff', tr('p.off'), { sel: !sel });
      for (const s of S.info.subs) {
        const loading = S.subs.loading === s.index;
        const isSel = sel && (sel.type === 'emb' || sel.type === 'burn') && sel.index === s.index;
        h += item('subemb', subLabel(s), { sel: isSel, meta: loading ? tr('p.extract') : codecName(s.codec) + (s.image ? ' · ' + tr('p.burned') : ''), attrs: `data-v="${s.index}"` });
      }
      for (const e of S.subs.ext) h += item('subext', e.name, { sel: sel && sel.type === 'ext' && sel.path === e.path, meta: tr('p.file'), attrs: `data-v="${esc(e.path)}"` });
      h += item('subload', tr('p.load'), { ic: 'file' });
      h += sep;
      h += `<div class="row"><span class="lbl">${tr('p.size')}</span></div><div style="padding:0 12px 6px">${seg('subScale', [[0.75, 'S'], [1, 'M'], [1.3, 'L'], [1.65, 'XL']], settings.subScale)}</div>`;
      h += `<div class="row"><span class="lbl">${tr('p.style')}</span></div><div style="padding:0 12px 6px">${seg('subStyle', [['outline', tr('p.outline')], ['glass', tr('p.glass')], ['yellow', tr('p.yellow')]], settings.subStyle)}</div>`;
      h += `<div class="row"><span class="lbl">${tr('p.delay')}</span><div class="stepper"><button data-p="subdelay" data-v="-0.1">−</button><span class="val">${(subR.delay >= 0 ? '+' : '') + subR.delay.toFixed(1)} s</span><button data-p="subdelay" data-v="0.1">+</button></div></div>`;
      return h;
    },
    settings: () => {
      let h = head(tr('p.image'));
      h += `<div style="padding:2px 12px 8px">${seg('aspect', [['auto', 'Auto'], ['16:9', '16:9'], ['4:3', '4:3'], ['21:9', '21:9'], ['fill', tr('t.fill')], ['stretch', tr('t.stretch')]], S.aspect)}</div>`;
      h += range('brightness', S.adj.brightness, .5, 1.5, 'sun') + range('contrast', S.adj.contrast, .5, 1.5, 'ratio') + range('saturate', S.adj.saturate, 0, 2, 'eye');
      h += item('adjreset', tr('p.reset'), { ic: 'repeat' });
      h += sep;
      h += tog('ambient', settings.ambient, tr('p.ambient'));
      h += tog('refract', settings.refract, tr('p.refract'));
      h += tog('autoNext', settings.autoNext, tr('p.autonext'));
      h += tog('compat', !!S.opts.forceEncode, tr('p.compat'));
      h += `<div class="row"><span class="lbl">${tr('p.lang')}</span></div><div style="padding:0 12px 6px">${seg('lang', [['auto', 'Auto'], ['fr', 'FR'], ['en', 'EN'], ['es', 'ES']], settings.lang || 'auto')}</div>`;
      h += sep;
      h += item('stats', tr('p.stats'), { ic: 'info', meta: 'I' });
      h += item('keys', tr('p.keys'), { ic: 'keyboard', meta: '?' });
      return h;
    },
    ctx: () => {
      let h = '';
      h += item('ctoggle', v.paused ? tr('c.play') : tr('c.pause'), { ic: v.paused ? 'play' : 'pause', meta: tr('k.space') });
      h += item('cshot', tr('c.shot'), { ic: 'shot', meta: 'S' });
      h += sep;
      h += item('sub:audio', tr('p.audio'), { ic: 'audio', go: true });
      h += item('sub:subs', tr('p.subs'), { ic: 'cc', go: true });
      h += item('sub:speed', tr('p.speed'), { ic: 'speed', go: true, meta: S.speed + '×' });
      h += item('sub:settings', tr('c.settings'), { ic: 'gear', go: true });
      h += sep;
      h += item('ctop', tr('c.top'), { ic: 'pin', meta: 'T' });
      h += item('cshow', tr('c.show'), { ic: 'folder' });
      h += item('copen', tr('c.open'), { ic: 'file', meta: 'Ctrl+O' });
      h += item('chome', tr('c.close'), { ic: 'close', meta: 'Ctrl+W' });
      return h;
    },
  };

  pop.addEventListener('click', async e => {
    const b = e.target.closest('[data-p]'); if (!b) return;
    const p = b.dataset.p, val = b.dataset.v;
    switch (p) {
      case 'speed': setSpeed(+val); break;
      case 'audio': { const a = S.info.audio.find(x => x.index === +val); if (a) selectAudio(a); closePop(); return; }
      case 'vol': setVolume(settings.volume + +val, false); break;
      case 'suboff': subsOff(); break;
      case 'subemb': { const s = S.info.subs.find(x => x.index === +val); if (s) { if (s.image) closePop(); selectEmbeddedSub(s); } break; }
      case 'subext': loadExternalSub(val); break;
      case 'subload': { closePop(); const f = await api.openSub(); if (f) loadExternalSub(f, true); return; }
      case 'subdelay': subR.delay = Math.round((subR.delay + +val) * 10) / 10; subR.render(v.currentTime, true); break;
      case 'seg': {
        const k = b.dataset.k;
        if (k === 'subScale') { settings.subScale = +val; applySubStyle(); saveSettings(); }
        if (k === 'subStyle') { settings.subStyle = val; applySubStyle(); saveSettings(); }
        if (k === 'aspect') { S.aspect = val; layout(); osdText(val === 'auto' ? tr('t.aspAuto') : val === 'fill' ? tr('t.fill') : val === 'stretch' ? tr('t.stretch') : val); }
        if (k === 'lang') { settings.lang = val; saveSettings(); applyLang(); }
        break;
      }
      case 'tog': {
        const k = b.dataset.k;
        if (k === 'compat') { reloadWith({ forceStream: true, forceEncode: !S.opts.forceEncode }, S.opts.forceEncode ? tr('t.compatOff') : tr('t.compatOn')); closePop(); return; }
        settings[k] = !settings[k]; saveSettings();
        if (k === 'ambient') body.classList.toggle('ambient-on', settings.ambient);
        if (k === 'refract') Glass.setEnabled(settings.refract);
        break;
      }
      case 'adjreset': S.adj = { brightness: 1, contrast: 1, saturate: 1 }; applyAdj(); break;
      case 'stats': closePop(); toggleStats(); return;
      case 'keys': closePop(); showKeys(); return;
      case 'back': S.popName = b.dataset.to; break;
      case 'ctoggle': closePop(); toggle(); return;
      case 'cshot': closePop(); screenshot(); return;
      case 'ctop': closePop(); api.win('top'); return;
      case 'cshow': closePop(); api.showItem(S.file); return;
      case 'copen': { closePop(); const f = await api.openFile(); if (f.length) openFiles(f); return; }
      case 'chome': closePop(); goHome(); return;
      default:
        if (p.startsWith('sub:')) { S.popName = p.slice(4); refreshPop(); return; }
    }
    refreshPop();
  });
  // curseurs de réglage d'image
  pop.addEventListener('pointerdown', e => {
    const r = e.target.closest('.range'); if (!r) return;
    const k = r.dataset.k, min = +r.dataset.min, max = +r.dataset.max;
    r.setPointerCapture(e.pointerId);
    const upd = ev => {
      const rr = $('.rt', r).getBoundingClientRect();
      let f = clamp((ev.clientX - rr.left) / rr.width, 0, 1);
      let val = min + f * (max - min);
      if (Math.abs(val - 1) < .04) val = 1;
      S.adj[k] = Math.round(val * 100) / 100;
      f = (S.adj[k] - min) / (max - min) * 100;
      $('.rf', r).style.width = f + '%'; $('.rk', r).style.left = f + '%';
      r.parentElement.querySelector('.val').textContent = Math.round(S.adj[k] * 100) + '%';
      applyAdj();
    };
    upd(e);
    const up = () => { r.removeEventListener('pointermove', upd); r.removeEventListener('pointerup', up); };
    r.addEventListener('pointermove', upd); r.addEventListener('pointerup', up);
  });
  document.addEventListener('pointerdown', e => {
    if (!S.popName) return;
    if (e.target.closest('#pop') || e.target.closest('[data-pop]')) return;
    closePop();
  }, true);

  $('#stage').addEventListener('contextmenu', e => {
    if (!S.file) return;
    e.preventDefault();
    openPop('ctx', null, { x: e.clientX, y: e.clientY });
  });

  function setSpeed(s) {
    S.speed = clamp(Math.round(s * 100) / 100, 0.25, 4);
    v.playbackRate = S.speed; v.defaultPlaybackRate = S.speed;
    const b = $('#btn-speed');
    b.textContent = S.speed + '×';
    b.classList.toggle('on', S.speed !== 1);
    osdText(S.speed + '×');
  }
  function applySubStyle() {
    document.documentElement.style.setProperty('--sub-scale', settings.subScale);
    body.classList.toggle('sub-glass', settings.subStyle === 'glass');
    body.classList.toggle('sub-yellow', settings.subStyle === 'yellow');
  }

  // ================================================================ file d'attente
  function toggleDrawer(force) {
    const on = force != null ? force : !body.classList.contains('drawer-open');
    body.classList.toggle('drawer-open', on);
    $('[data-a="playlist"]').classList.toggle('on', on);
    if (on) { renderPlaylist(); const c = $('.pl.cur'); if (c) c.scrollIntoView({ block: 'center' }); }
  }
  function renderPlaylist() {
    const list = $('#dr-list');
    $('.dr-count').textContent = S.playlist.length ? `${S.idx + 1} / ${S.playlist.length}` : '';
    if (!body.classList.contains('drawer-open') && list.childElementCount === S.playlist.length) {
      $$('.pl', list).forEach((el, i) => el.classList.toggle('cur', i === S.idx));
      return;
    }
    list.innerHTML = S.playlist.map((p, i) => `<div class="pl${i === S.idx ? ' cur' : ''}" data-i="${i}" role="button">
      ${i === S.idx ? '<span class="eq"><i></i><i></i><i></i></span>' : `<span class="n">${i + 1}</span>`}
      <span class="nm" title="${esc(baseName(p))}">${esc(stripExt(baseName(p)))}</span>
      <button class="rm" data-rm="${i}" title="${tr('home.remove')}">${I.x}</button></div>`).join('');
    icon($('[data-d="shuffle"]'), 'shuffle');
    icon($('[data-d="repeat"]'), settings.repeat === 'one' ? 'repeat1' : 'repeat');
    $('[data-d="shuffle"]').classList.toggle('on', settings.shuffle);
    $('[data-d="repeat"]').classList.toggle('on', settings.repeat !== 'off');
  }
  $('#dr-list').addEventListener('click', e => {
    const rm = e.target.closest('[data-rm]');
    if (rm) {
      const i = +rm.dataset.rm;
      if (i === S.idx) return;
      S.playlist.splice(i, 1); if (i < S.idx) S.idx--;
      renderPlaylist(); return;
    }
    const el = e.target.closest('.pl'); if (!el) return;
    const i = +el.dataset.i; if (i === S.idx) return;
    S.idx = i; loadFile(S.playlist[i]);
  });
  $('#drawer').addEventListener('click', async e => {
    const b = e.target.closest('[data-d]'); if (!b) return;
    const d = b.dataset.d;
    if (d === 'close') toggleDrawer(false);
    if (d === 'shuffle') { settings.shuffle = !settings.shuffle; saveSettings(); toast(settings.shuffle ? tr('t.shuffleOn') : tr('t.shuffleOff'), { duration: 1300, key: 'mode' }); }
    if (d === 'repeat') {
      settings.repeat = settings.repeat === 'off' ? 'all' : settings.repeat === 'all' ? 'one' : 'off'; saveSettings();
      toast(tr('t.rep.' + settings.repeat), { duration: 1300, key: 'mode' });
    }
    if (d === 'add') { const f = await api.openFile(); if (f.length) openFiles(f, { append: true }); }
    renderPlaylist();
  });
  $('#drawer').addEventListener('mouseenter', () => { S.hoverDock = true; poke(); });
  $('#drawer').addEventListener('mouseleave', () => { S.hoverDock = false; poke(); });

  // ================================================================ infos techniques
  function toggleStats() { const s = $('#stats'); s.hidden = !s.hidden; if (!s.hidden) renderStats(); }
  function renderStats() {
    const i = S.info; if (!i) return;
    const vt = i.video[0], a = i.audio.find(x => x.index === S.plan.audio);
    const q = v.getVideoPlaybackQuality ? v.getVideoPlaybackQuality() : null;
    const b = v.buffered; let ahead = 0;
    for (let k = 0; k < b.length; k++) if (v.currentTime >= b.start(k) - .5 && v.currentTime <= b.end(k)) ahead = b.end(k) - v.currentTime;
    const kv = (k, val) => `<div class="kv"><span>${k}</span><span title="${esc(val)}">${esc(val)}</span></div>`;
    const T = tr;
    let h = `<div class="sh">${T('s.file')}</div>`;
    h += kv(T('s.name'), i.name) + kv(T('s.size'), size(i.size)) + kv(T('s.container'), i.formatLong.split(/[/,]/)[0] || i.format) + kv(T('s.duration'), fmt(i.duration, true)) + (i.bitrate ? kv(T('s.bitrate'), (i.bitrate / 1e6).toFixed(1) + ' Mb/s') : '');
    if (vt) {
      h += `<div class="sh">${T('s.video')}</div>`;
      h += kv('Codec', `${codecName(vt.codec)}${vt.profile ? ' ' + vt.profile : ''}`) + kv(T('s.res'), `${vt.width}×${vt.height}`) + kv(T('s.fps'), vt.fps ? vt.fps.toFixed(3).replace(/\.?0+$/, '') : '—') + kv(T('s.color'), `${vt.bitDepth} ${T('s.bits')}${vt.hdr ? ' · HDR' : ''}${vt.dovi ? ' · Dolby Vision' : ''}`);
      if (q) h += kv(T('s.dropped'), `${q.droppedVideoFrames} / ${q.totalVideoFrames}`);
    }
    if (a) h += `<div class="sh">${T('s.audio')}</div>` + kv('Codec', codecName(a.codec) + (a.profile ? ' ' + a.profile : '')) + kv(T('s.channels'), chLabel(a.channels)) + (a.rate ? kv(T('s.rate'), (a.rate / 1000) + ' kHz') : '') + kv(T('s.lang'), langName(a.lang) || '—');
    h += `<div class="sh">${T('s.play')}</div>`;
    h += kv(T('s.mode'), T('reason.' + S.plan.reasonKey)) + (S.plan.mode === 'stream' ? kv('Pipeline', `ffmpeg → ${S.plan.vcodec === 'enc' ? 'H.264 (' + (S.sess.encoderLabel || '') + ')' : S.plan.vcodec === 'copy' ? T('s.vcopy') : '—'} · ${S.plan.acodec === 'aac' ? 'AAC' : S.plan.acodec === 'copy' ? T('s.acopy') : '—'}`) : kv('Pipeline', T('s.native')));
    h += kv(T('s.buffer'), ahead.toFixed(1) + ' s') + kv(T('s.speed'), S.speed + '×');
    $('#stats').innerHTML = h;
  }

  // ================================================================ raccourcis
  function showKeys() {
    const m = $('#keys');
    $('.kc-grid', m).innerHTML = tr('keys').map(([a, k]) => `<div class="k"><span>${a}</span><span>${k.split(' ').map(x => x === '·' ? '<span style="opacity:.4">·</span>' : `<kbd>${esc(x)}</kbd>`).join(' ')}</span></div>`).join('');
    icon($('[data-close]', m), 'close');
    m.hidden = false;
    Glass.refresh();
  }
  $('#keys').addEventListener('click', e => { if (e.target.id === 'keys' || e.target.closest('[data-close]')) $('#keys').hidden = true; });

  window.addEventListener('keydown', async e => {
    if (e.target.tagName === 'INPUT' || S.modal) return;
    const k = e.key;
    if ((e.ctrlKey || e.metaKey) && (k === 'k' || k === 'K')) return; // palette de commandes (plus.js)
    if (k === 'Escape') {
      if (!$('#keys').hidden) { $('#keys').hidden = true; return; }
      if (S.popName) { closePop(); return; }
      if (body.classList.contains('fullscreen')) { api.win('full', false); return; }
      if (body.classList.contains('drawer-open')) { toggleDrawer(false); return; }
      return;
    }
    if (e.ctrlKey && (k === 'o' || k === 'O')) { e.preventDefault(); const f = await api.openFile(); if (f.length) openFiles(f); return; }
    if (k === '?' || (k === '/' && e.shiftKey)) { showKeys(); return; }
    if (!S.file) return;
    if (e.ctrlKey && (k === 'w' || k === 'W')) { e.preventDefault(); goHome(); return; }
    const d = duration();
    switch (k) {
      case ' ': case 'k': case 'K': case 'MediaPlayPause': e.preventDefault(); toggle(); break;
      case 'ArrowLeft': e.preventDefault(); seekBy(e.ctrlKey ? -30 : e.shiftKey ? -1 : -5); break;
      case 'ArrowRight': e.preventDefault(); seekBy(e.ctrlKey ? 30 : e.shiftKey ? 1 : 5); break;
      case 'j': case 'J': seekBy(-10); break;
      case 'l': case 'L': seekBy(10); break;
      case 'ArrowUp': e.preventDefault(); setVolume(settings.volume + .05); break;
      case 'ArrowDown': e.preventDefault(); setVolume(settings.volume - .05); break;
      case 'm': case 'M': toggleMute(); break;
      case 'f': case 'F': case 'F11': case 'Enter': e.preventDefault(); api.win('full'); break;
      case 'n': case 'N': case 'PageDown': case 'MediaTrackNext': go(1); break;
      case 'p': case 'P': case 'PageUp': case 'MediaTrackPrevious': go(-1); break;
      case '[': setSpeed(SPEEDS[Math.max(0, SPEEDS.findIndex(s => s >= S.speed) - 1)] || .25); break;
      case ']': setSpeed(SPEEDS[Math.min(SPEEDS.length - 1, SPEEDS.findIndex(s => s > S.speed))] || 3); break;
      case 'Backspace': setSpeed(1); break;
      case ',': case '.': {
        if (!v.paused) v.pause();
        const fps = (S.info.video[0] && S.info.video[0].fps) || 25;
        v.currentTime = clamp(v.currentTime + (k === '.' ? 1 : -1) / fps, 0, d);
        break;
      }
      case 'c': case 'C': cycleSubs(); break;
      case 'g': case 'G': subR.delay = Math.round((subR.delay - .1) * 10) / 10; osdText(tr('t.subDelay', (subR.delay >= 0 ? '+' : '') + subR.delay.toFixed(1))); refreshPop(); break;
      case 'h': case 'H': subR.delay = Math.round((subR.delay + .1) * 10) / 10; osdText(tr('t.subDelay', (subR.delay >= 0 ? '+' : '') + subR.delay.toFixed(1))); refreshPop(); break;
      case 'a': case 'A': cycleAudio(); break;
      case 's': case 'S': screenshot(); break;
      case 'q': case 'Q': case 'Tab': e.preventDefault(); toggleDrawer(); break;
      case 'i': case 'I': toggleStats(); break;
      case 't': case 'T': api.win('top'); break;
      case 'Home': seekTo(0); break;
      case 'End': seekTo(d - 1); break;
      default:
        if (/^[0-9]$/.test(k) && !e.ctrlKey) { seekTo(d * (+k) / 10); osdText(`${k}0 %`); }
    }
    poke();
  });

  // ================================================================ capture
  async function screenshot() {
    if (!S.info || !S.info.video.length || !v.videoWidth) return;
    const c = document.createElement('canvas');
    c.width = v.videoWidth; c.height = v.videoHeight;
    const g = c.getContext('2d');
    if (v.style.filter) g.filter = v.style.filter;
    g.drawImage(v, 0, 0);
    const t = fmt(v.currentTime, true).replace(/:/g, '-');
    const file = await api.saveShot(c.toDataURL('image/png'), `${stripExt(S.info.name)}_${t}`);
    const flash = document.createElement('div');
    flash.style.cssText = 'position:fixed;inset:0;background:#fff;z-index:95;pointer-events:none';
    document.body.appendChild(flash);
    flash.animate([{ opacity: .35 }, { opacity: 0 }], { duration: 380, easing: 'ease-out' }).onfinish = () => flash.remove();
    toast(tr('t.shot'), { actions: [{ label: tr('t.show'), fn: () => api.showItem(file) }], duration: 3500, key: 'shot' });
  }

  // ================================================================ barre des tâches Windows
  function thumbarIcons() {
    const mk = draw => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); g.fillStyle = '#fff'; draw(g); return c.toDataURL(); };
    api.thumbarIcons({
      play: mk(g => { g.beginPath(); g.moveTo(10, 7); g.lineTo(25, 16); g.lineTo(10, 25); g.closePath(); g.fill(); }),
      pause: mk(g => { g.fillRect(8, 7, 6, 18); g.fillRect(18, 7, 6, 18); }),
      prev: mk(g => { g.fillRect(7, 8, 3, 16); g.beginPath(); g.moveTo(25, 8); g.lineTo(12, 16); g.lineTo(25, 24); g.closePath(); g.fill(); }),
      next: mk(g => { g.fillRect(22, 8, 3, 16); g.beginPath(); g.moveTo(7, 8); g.lineTo(20, 16); g.lineTo(7, 24); g.closePath(); g.fill(); }),
    });
  }
  function thumbar() { api.thumbar({ enabled: !!S.file, playing: !v.paused }); }

  // ================================================================ accueil
  function renderRecents(list) {
    if (window.Home) return Home.render(list);
    const wrap = $('#recents-wrap');
    const box = $('#recents');
    wrap.hidden = !list.length;
    box.innerHTML = list.map(r => {
      const pct = r.duration ? clamp(r.pos / r.duration, 0, 1) * 100 : 0;
      const meta = r.watched ? tr('home.watched') : r.pos > 12 && r.duration ? tr('home.left', human(r.duration - r.pos)) : r.duration ? human(r.duration) : '';
      return `<div class="rc" data-path="${esc(r.path)}" role="button" tabindex="0" title="${esc(r.path)}">
        <div class="rc-thumb">${r.thumbUrl ? `<img src="${esc(r.thumbUrl)}" alt="" loading="lazy">` : `<div class="ph">${r.audioOnly ? I.music : I.film}</div>`}
          <div class="rc-play">${I.play}</div>
          ${pct > 0.5 && !r.watched ? `<div class="rc-bar"><i style="width:${pct}%"></i></div>` : ''}
          <button class="rc-x" data-x="${esc(r.path)}" title="${tr('home.remove')}">${I.x}</button>
        </div>
        <div class="rc-name">${esc(stripExt(r.name || baseName(r.path)))}</div>
        <div class="rc-meta${r.watched ? ' watched' : ''}">${esc(meta)}</div>
      </div>`;
    }).join('');
    const bd = $('#bd-img');
    const first = list.find(r => r.thumbUrl);
    if (first) { bd.src = first.thumbUrl; bd.onload = () => bd.classList.add('on'); }
    else bd.classList.remove('on');
  }
  $('#recents').addEventListener('click', async e => {
    const x = e.target.closest('[data-x]');
    if (x) { e.stopPropagation(); renderRecents(await api.removeRecent(x.dataset.x)); return; }
    const c = e.target.closest('.rc'); if (c) openFiles([c.dataset.path]);
  });
  $('#recents').addEventListener('wheel', e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.currentTarget.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });

  // ================================================================ glisser-déposer
  let dragDepth = 0;
  const dz = $('#dropzone');
  window.addEventListener('dragenter', e => {
    if (![...(e.dataTransfer.types || [])].includes('Files')) return;
    e.preventDefault(); dragDepth++;
    $('.dz-text', dz).textContent = S.file ? tr('drop.playsub') : tr('drop.play');
    dz.hidden = false; $('#dropcard').classList.add('over');
  });
  window.addEventListener('dragover', e => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
  window.addEventListener('dragleave', () => { dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) { dz.hidden = true; $('#dropcard').classList.remove('over'); } });
  window.addEventListener('drop', e => {
    e.preventDefault(); dragDepth = 0; dz.hidden = true; $('#dropcard').classList.remove('over');
    const paths = [...e.dataTransfer.files].map(f => api.pathFor(f)).filter(Boolean);
    if (paths.length) openFiles(paths, { append: e.shiftKey && !!S.file });
  });

  // ================================================================ langue
  function applyLang() {
    L.set(settings.lang || 'auto');
    api.setLang && api.setLang(L.lang);
    applyVolume();
    updateModeChip();
    renderPlaylist();
    api.recents().then(renderRecents);
    if (!$('#stats').hidden) renderStats();
    if (!$('#keys').hidden) showKeys();
    refreshPop();
  }

  // ================================================================ init
  async function init() {
    icon($('.logo-ico'), 'logo');
    icon($('.dc-glyph'), 'logo');
    icon($('#btn-open .ico'), 'file');
    icon($('#btn-folder .ico'), 'folder');
    icon($('[data-win="top"]'), 'pin'); icon($('[data-win="min"]'), 'min'); icon($('[data-win="max"]'), 'max'); icon($('[data-win="close"]'), 'close');
    icon($('#btn-play'), 'playpause');
    const map = { prev: 'prev', next: 'next', back: 'back', fwd: 'fwd', playlist: 'list', shot: 'shot', pip: 'pip', full: 'full' };
    for (const [a, n] of Object.entries(map)) icon($(`[data-a="${a}"]`), n);
    icon($('[data-pop="audio"]'), 'audio'); icon($('[data-pop="subs"]'), 'cc'); icon($('[data-pop="settings"]'), 'gear');
    icon($('[data-d="add"]'), 'plus'); icon($('[data-d="close"]'), 'close');
    icon($('.dz-ico'), 'drop');
    $('#formats').innerHTML = ['MKV', 'MP4', 'AVI', 'MOV', 'WEBM', 'TS', 'M2TS', 'WMV', 'FLV', 'MPG', 'VOB', '3GP', 'HEVC', 'AV1', 'VP9', 'DTS', 'TrueHD', 'AC3', 'FLAC', 'SRT', 'ASS', 'PGS'].map(f => `<span>${f}</span>`).join('');

    detectCaps();
    thumbarIcons();
    const r = await api.init();
    settings = Object.assign(settings, r.settings || {});
    L.set(settings.lang || 'auto');
    api.setLang && api.setLang(L.lang);
    body.classList.toggle('ambient-on', settings.ambient);
    applyVolume();
    applySubStyle();
    renderRecents(r.recents);
    requestAnimationFrame(alignBeam);

    Glass.liquify($('#dropcard'), { bezel: 26, scale: 46, blur: 16 });
    Glass.liquify($('#dock'), { bezel: 18, scale: 34, blur: 18 });
    Glass.liquify($('#drawer'), { bezel: 20, scale: 30, blur: 20 });
    Glass.liquify(pop, { bezel: 16, scale: 26, blur: 20 });
    Glass.liquify($('#tl-preview'), { bezel: 12, scale: 20, blur: 14 });
    Glass.liquify($('#volhud'), { bezel: 14, scale: 22, blur: 14 });
    Glass.setEnabled(settings.refract);

    if (r.pendingFile) openFiles([r.pendingFile]);
  }
  window.PA = {
    S, v, api, settings: () => settings, saveSettings, saveMeta, BUILDERS, ACTIONS, SPEEDS,
    openFiles, loadFile, goHome, toast, osdText, osdIcon, seekTo, seekBy, toggle, play, go, setSpeed, setVolume, toggleMute, screenshot,
    toggleDrawer, toggleStats, showKeys, selectAudio, selectEmbeddedSub, subsOff, cycleSubs, cycleAudio, reloadWith, duration, layout, poke,
    closePop, openPop, refreshPop, renderPlaylist, applyLang, ensureAudio, audioLabel, subLabel, chapterAt, applyAdj, clearNext, nextIndex,
    h: { fmt, human, stripExt, baseName, esc, langName, codecName, chLabel, clamp, item, head, sep, seg, tog },
  };
  // les modules (home.js, plus.js) doivent être chargés avant le démarrage
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
