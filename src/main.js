const { app, BrowserWindow, ipcMain, dialog, shell, nativeImage, powerSaveBlocker, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { pathToFileURL } = require('url');
const engineMod = require('./engine');
const updater = require('./updater');
const { Engine, probe, makePlan, extractSubtitle, loadExternalSubtitle, detectEncoder, ENCODER_LABEL } = engineMod;

const isWin = process.platform === 'win32';

// ffmpeg embarqué (Windows ET Linux : setBinDir ne garde le chemin que si le binaire existe)
const ffDir = app.isPackaged
  ? path.join(process.resourcesPath, 'ffmpeg')
  : path.join(__dirname, '..', 'vendor', 'ffmpeg');
engineMod.setBinDir(ffDir);

// Décodage matériel au max
app.commandLine.appendSwitch('enable-features', 'PlatformHEVCDecoderSupport,PlatformHEVCEncoderSupport');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('ignore-gpu-blocklist');
if (isWin) app.setAppUserModelId('com.ronnie.prism');

Menu.setApplicationMenu(null);

const VIDEO_EXT = ['mkv', 'mp4', 'm4v', 'mov', 'avi', 'wmv', 'flv', 'f4v', 'webm', 'ts', 'm2ts', 'mts', 'm2t', 'mpg', 'mpeg', 'mpe', 'm2v', 'vob', 'ogv', 'ogm', '3gp', '3g2', 'asf', 'rm', 'rmvb', 'divx', 'xvid', 'dv', 'mxf', 'nut', 'mk3d', 'hevc', 'h264', 'h265', '264', '265', 'y4m', 'amv', 'evo', 'trp', 'tp', 'wtv', 'dvr-ms', 'bik', 'gifv', 'qt', 'mod', 'tod'];
const AUDIO_EXT = ['mp3', 'flac', 'wav', 'm4a', 'aac', 'ogg', 'oga', 'opus', 'wma', 'ac3', 'eac3', 'dts', 'mka', 'alac', 'aiff', 'aif', 'ape', 'wv', 'tta', 'mpc', 'amr', 'thd', 'mlp'];
const SUB_EXT = ['srt', 'ass', 'ssa', 'vtt', 'sub', 'sbv', 'smi', 'sami', 'lrc', 'ttml', 'dfxp'];
const MEDIA_EXT = new Set([...VIDEO_EXT, ...AUDIO_EXT]);

const engine = new Engine();

// textes du processus principal (dialogues Windows, barre des tâches)
const MT = {
  fr: { open: 'Ouvrir une vidéo', media: 'Vidéos et audio', all: 'Tous les fichiers', folder: 'Ouvrir un dossier', sub: 'Charger des sous-titres', subs: 'Sous-titres', prev: 'Précédent', play: 'Lecture', pause: 'Pause', next: 'Suivant' },
  en: { open: 'Open a video', media: 'Video and audio', all: 'All files', folder: 'Open a folder', sub: 'Load subtitles', subs: 'Subtitles', prev: 'Previous', play: 'Play', pause: 'Pause', next: 'Next' },
  es: { open: 'Abrir un vídeo', media: 'Vídeo y audio', all: 'Todos los archivos', folder: 'Abrir una carpeta', sub: 'Cargar subtítulos', subs: 'Subtítulos', prev: 'Anterior', play: 'Reproducir', pause: 'Pausa', next: 'Siguiente' },
};
let uiLang = null;
const mt = k => { const l = uiLang || (app.getLocale() || 'en').slice(0, 2); return (MT[l] || MT.en)[k]; };
ipcMain.on('lang', (_e, l) => { uiLang = MT[l] ? l : 'en'; });
let win = null;
let pendingFile = null;
let psbId = null;

// ---------------------------------------------------------------- stockage
const dataFile = () => path.join(app.getPath('userData'), 'prism-data.json');
const thumbDir = () => path.join(app.getPath('userData'), 'thumbs');
let store = { recents: [], settings: {} };
function loadStore() {
  try { store = Object.assign({ recents: [], settings: {} }, JSON.parse(fs.readFileSync(dataFile(), 'utf8'))); } catch (_) { }
}
let saveTimer = null;
function saveStore() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { fs.mkdirSync(path.dirname(dataFile()), { recursive: true }); fs.writeFileSync(dataFile(), JSON.stringify(store)); } catch (_) { }
  }, 400);
}
const hash = s => crypto.createHash('sha1').update(s.toLowerCase()).digest('hex').slice(0, 16);

function recentsForUi() {
  return store.recents
    .filter(r => fs.existsSync(r.path))
    .slice(0, 24)
    .map(r => ({ ...r, thumbUrl: r.thumb && fs.existsSync(r.thumb) ? pathToFileURL(r.thumb).toString() + '?v=' + (r.thumbV || 0) : null }));
}

// ---------------------------------------------------------------- fichiers
function fileFromArgv(argv) {
  const args = argv.slice(app.isPackaged ? 1 : 2);
  for (const a of args) {
    if (!a || a.startsWith('-')) continue;
    try {
      const p = path.resolve(a);
      if (fs.existsSync(p) && fs.statSync(p).isFile()) return p;
    } catch (_) { }
  }
  return null;
}

const collator = new Intl.Collator('fr', { numeric: true, sensitivity: 'base' });
function listFolder(dir) {
  try {
    return fs.readdirSync(dir, { withFileTypes: true })
      .filter(d => d.isFile() && MEDIA_EXT.has(path.extname(d.name).slice(1).toLowerCase()))
      .map(d => path.join(dir, d.name))
      .sort((a, b) => collator.compare(path.basename(a), path.basename(b)));
  } catch (_) { return []; }
}

function findSidecarSubs(file) {
  const dir = path.dirname(file);
  const base = path.basename(file, path.extname(file)).toLowerCase();
  try {
    return fs.readdirSync(dir)
      .filter(n => SUB_EXT.includes(path.extname(n).slice(1).toLowerCase()) && n.toLowerCase().startsWith(base))
      .map(n => path.join(dir, n));
  } catch (_) { return []; }
}

// ---------------------------------------------------------------- mini-lecteur
let miniPrev = null;
const winState = () => ({ max: win.isMaximized(), full: win.isFullScreen(), top: win.isAlwaysOnTop(), mini: !!miniPrev });
function setMini(on, ratio) {
  if (!win) return;
  const apply = () => {
    if (on && !miniPrev) {
      if (win.isMaximized()) win.unmaximize();
      miniPrev = { bounds: win.getBounds(), top: win.isAlwaysOnTop() };
      const { screen } = require('electron');
      const wa = screen.getDisplayMatching(win.getBounds()).workArea;
      const w = 480, h = Math.max(200, Math.min(360, Math.round(w / (ratio || 16 / 9))));
      win.setMinimumSize(320, 180);
      win.setBounds({ x: wa.x + wa.width - w - 24, y: wa.y + wa.height - h - 24, width: w, height: h }, true);
      win.setAlwaysOnTop(true, 'floating');
    } else if (!on && miniPrev) {
      win.setMinimumSize(560, 340);
      win.setBounds(miniPrev.bounds, true);
      win.setAlwaysOnTop(miniPrev.top, 'floating');
      miniPrev = null;
    }
    win.webContents.send('win:state', winState());
  };
  if (on && win.isFullScreen()) { win.setFullScreen(false); setTimeout(apply, 250); } else apply();
}

// ---------------------------------------------------------------- fenêtre
function createWindow() {
  win = new BrowserWindow({
    width: 1280, height: 760, minWidth: 560, minHeight: 340,
    frame: false,
    backgroundColor: '#060509',
    show: false,
    title: 'PRISM',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
      spellcheck: false,
    },
  });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.once('ready-to-show', () => { win.show(); });
  // outils de test (désactivés par défaut)
  if (process.env.PRISM_DEBUG_STEPS) {
    const steps = JSON.parse(fs.readFileSync(process.env.PRISM_DEBUG_STEPS, 'utf8'));
    win.webContents.on('console-message', (_e, _l, msg) => console.log('[renderer]', msg));
    win.webContents.once('did-finish-load', async () => {
      for (const st of steps) {
        await new Promise(r => setTimeout(r, st.wait || 500));
        if (st.js) { try { const r = await win.webContents.executeJavaScript(st.js); if (r !== undefined) console.log('[js]', JSON.stringify(r)); } catch (e) { console.log('[js-err]', e.message); } }
        if (st.shot) { const img = await win.webContents.capturePage(); fs.writeFileSync(st.shot, img.toPNG()); console.log('[shot]', st.shot); }
      }
      app.quit();
    });
  }
  const sendState = () => win && win.webContents.send('win:state', winState());
  ['maximize', 'unmaximize', 'enter-full-screen', 'leave-full-screen'].forEach(e => win.on(e, sendState));
  win.on('closed', () => { win = null; });
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', (_e, argv) => {
    const f = fileFromArgv(argv);
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
      if (f) win.webContents.send('open-file', f);
    }
  });

  updater.register(() => win);
  app.whenReady().then(async () => {
    loadStore();
    await engine.start();
    detectEncoder();
    pendingFile = fileFromArgv(process.argv);
    createWindow();
  });
}

app.on('window-all-closed', () => { engine.shutdown(); app.quit(); });
app.on('before-quit', () => engine.shutdown());

// ---------------------------------------------------------------- IPC
ipcMain.handle('app:init', () => ({
  pendingFile: (() => { const f = pendingFile; pendingFile = null; return f; })(),
  recents: recentsForUi(),
  settings: store.settings || {},
  platform: process.platform,
  version: app.getVersion(),
}));

ipcMain.on('caps', (_e, caps) => { engine.caps = Object.assign(engine.caps, caps); });

ipcMain.handle('media:open', async (_e, { path: file, opts }) => {
  try {
    const session = await engine.open(file, opts || {});
    return { ok: true, ...session };
  } catch (e) {
    return { ok: false, error: (e.stderr || e.message || String(e)).toString().slice(0, 600) };
  }
});

ipcMain.handle('media:seekStream', async (_e, { path: file, ss, opts }) => {
  try {
    const info = await probe(file);
    const plan = makePlan(info, engine.caps, Object.assign({ forceStream: true }, opts || {}));
    const session = await engine.prepare(info, plan, ss);
    return { ok: true, ...session };
  } catch (e) {
    return { ok: false, error: String(e.message || e) };
  }
});

ipcMain.handle('media:lastError', (_e, id) => engine.lastError(id));
ipcMain.handle('media:stop', () => { engine.stopAll(); });
ipcMain.handle('media:thumbUrl', (_e, { path: file, ss, w }) => engine.thumbUrl(file, ss, w));
ipcMain.handle('media:coverUrl', (_e, file) => engine.url('thumb', { p: file, cover: 1, w: 600 }));
ipcMain.handle('media:encoder', async () => { const e = await detectEncoder(); return { id: e, label: ENCODER_LABEL[e] || e }; });

ipcMain.handle('subs:embedded', async (_e, { path: file, index }) => {
  try { return { ok: true, vtt: await extractSubtitle(file, index) }; }
  catch (e) { return { ok: false, error: String(e.message || e).slice(0, 300) }; }
});
ipcMain.handle('subs:external', async (_e, file) => {
  try { return { ok: true, vtt: await loadExternalSubtitle(file), name: path.basename(file) }; }
  catch (e) { return { ok: false, error: String(e.message || e).slice(0, 300) }; }
});
ipcMain.handle('subs:sidecar', (_e, file) => findSidecarSubs(file));

ipcMain.handle('folder:list', (_e, file) => listFolder(path.dirname(file)));
ipcMain.handle('folder:listDir', (_e, dir) => listFolder(dir));

ipcMain.handle('dialog:openFile', async () => {
  const r = await dialog.showOpenDialog(win, {
    title: mt('open'),
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: mt('media'), extensions: [...VIDEO_EXT, ...AUDIO_EXT] },
      { name: mt('all'), extensions: ['*'] },
    ],
  });
  return r.canceled ? [] : r.filePaths;
});
ipcMain.handle('dialog:openFolder', async () => {
  const r = await dialog.showOpenDialog(win, { title: mt('folder'), properties: ['openDirectory'] });
  if (r.canceled || !r.filePaths[0]) return [];
  return listFolder(r.filePaths[0]);
});
ipcMain.handle('dialog:openSub', async () => {
  const r = await dialog.showOpenDialog(win, {
    title: mt('sub'), properties: ['openFile'],
    filters: [{ name: mt('subs'), extensions: SUB_EXT }, { name: mt('all'), extensions: ['*'] }],
  });
  return r.canceled ? null : r.filePaths[0];
});

ipcMain.handle('fs:kind', (_e, file) => {
  try {
    const st = fs.statSync(file);
    if (st.isDirectory()) return { kind: 'dir', files: listFolder(file) };
  } catch (_) { return { kind: 'none' }; }
  const ext = path.extname(file).slice(1).toLowerCase();
  if (SUB_EXT.includes(ext)) return { kind: 'sub' };
  return { kind: 'media' };
});

ipcMain.handle('recent:touch', async (_e, { path: file, info }) => {
  let r = store.recents.find(x => x.path.toLowerCase() === file.toLowerCase());
  if (!r) { r = { path: file, pos: 0 }; }
  store.recents = [r, ...store.recents.filter(x => x !== r)].slice(0, 60);
  r.name = info && (info.title && info.audioOnly ? info.title : null) || path.basename(file);
  r.duration = info ? info.duration : r.duration || 0;
  r.audioOnly = info ? info.audioOnly : false;
  if (info && info.video[0]) { r.h = info.video[0].height; r.w = info.video[0].width; r.hdr = !!info.video[0].hdr; r.codec = info.video[0].codec; }
  r.last = Date.now();
  saveStore();
  if (info && (!r.thumb || !fs.existsSync(r.thumb))) {
    fs.mkdirSync(thumbDir(), { recursive: true });
    const dest = path.join(thumbDir(), hash(file) + '.jpg');
    engine.saveThumb(file, dest, info).then(ok => { if (ok) { r.thumb = dest; r.thumbV = Date.now(); saveStore(); } });
  }
  return { pos: r.pos || 0, watched: !!r.watched, meta: r.meta || {} };
});
ipcMain.on('recent:meta', (_e, { path: file, patch }) => {
  const r = store.recents.find(x => x.path.toLowerCase() === String(file).toLowerCase());
  if (!r) return;
  r.meta = Object.assign(r.meta || {}, patch);
  saveStore();
});
ipcMain.on('recent:pos', (_e, { path: file, pos, duration }) => {
  const r = store.recents.find(x => x.path.toLowerCase() === file.toLowerCase());
  if (!r) return;
  if (duration) r.duration = duration;
  const d = r.duration || 0;
  if (d && pos > d * 0.95) { r.pos = 0; r.watched = true; } else { r.pos = pos; if (pos > 30) r.watched = false; }
  saveStore();
});
ipcMain.handle('recent:remove', (_e, file) => {
  store.recents = store.recents.filter(x => x.path.toLowerCase() !== file.toLowerCase());
  saveStore();
  return recentsForUi();
});
ipcMain.handle('recent:list', () => recentsForUi());
ipcMain.handle('recent:clear', () => { store.recents = []; saveStore(); return []; });

ipcMain.on('settings:set', (_e, s) => { store.settings = Object.assign(store.settings || {}, s); saveStore(); });

ipcMain.handle('shot:save', async (_e, { dataUrl, name }) => {
  const dir = path.join(app.getPath('pictures'), 'PRISM');
  fs.mkdirSync(dir, { recursive: true });
  const safe = String(name || 'capture').replace(/[\\/:*?"<>|]+/g, '_').slice(0, 80);
  const file = path.join(dir, `${safe}.png`);
  fs.writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64'));
  return file;
});
ipcMain.on('shell:show', (_e, file) => shell.showItemInFolder(file));

ipcMain.on('win', (_e, cmd, arg) => {
  if (!win) return;
  switch (cmd) {
    case 'min': win.minimize(); break;
    case 'max': win.isMaximized() ? win.unmaximize() : win.maximize(); break;
    case 'close': win.close(); break;
    case 'full': if (miniPrev) { setMini(false); break; } win.setFullScreen(arg != null ? !!arg : !win.isFullScreen()); break;
    case 'top': win.setAlwaysOnTop(!win.isAlwaysOnTop(), 'floating'); break;
    case 'title': win.setTitle(arg ? `${arg} — PRISM` : 'PRISM'); break;
    case 'mini': setMini(arg === false ? false : !miniPrev, arg && arg.ratio); break;
    case 'aspect': {
      // Redimensionne la fenêtre au format de la vidéo (double-clic sur la barre du haut)
      if (win.isMaximized() || win.isFullScreen() || !arg) break;
      const [w] = win.getSize();
      win.setSize(w, Math.round(w / arg));
      break;
    }
  }
  win.webContents.send('win:state', winState());
});

ipcMain.on('awake', (_e, on) => {
  if (on && psbId == null) psbId = powerSaveBlocker.start('prevent-display-sleep');
  if (!on && psbId != null) { powerSaveBlocker.stop(psbId); psbId = null; }
});

// Boutons de la miniature dans la barre des tâches Windows
let thumbIcons = null;
ipcMain.on('thumbar:icons', (_e, icons) => {
  thumbIcons = {};
  for (const k of Object.keys(icons)) thumbIcons[k] = nativeImage.createFromDataURL(icons[k]);
});
ipcMain.on('thumbar', (_e, { playing, enabled }) => {
  if (!win || !isWin || !thumbIcons) return;
  if (!enabled) { win.setThumbarButtons([]); return; }
  win.setThumbarButtons([
    { tooltip: mt('prev'), icon: thumbIcons.prev, click: () => win.webContents.send('remote', 'prev') },
    { tooltip: playing ? mt('pause') : mt('play'), icon: playing ? thumbIcons.pause : thumbIcons.play, click: () => win.webContents.send('remote', 'toggle') },
    { tooltip: mt('next'), icon: thumbIcons.next, click: () => win.webContents.send('remote', 'next') },
  ]);
});
