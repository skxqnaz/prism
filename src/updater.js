// PRISM — mises à jour automatiques via les releases GitHub
const { app, net, ipcMain } = require('electron');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const REPO = 'skxqnaz/prism';
const API = process.env.PRISM_UPDATE_URL || `https://api.github.com/repos/${REPO}/releases/latest`;

const currentVersion = () => process.env.PRISM_FAKE_VERSION || app.getVersion();

function parse(v) {
  const m = String(v || '').trim().replace(/^v/i, '').match(/^(\d+)(?:\.(\d+))?(?:\.(\d+))?/);
  return m ? [+m[1], +(m[2] || 0), +(m[3] || 0)] : null;
}
function newer(a, b) {
  const x = parse(a), y = parse(b);
  if (!x || !y) return false;
  for (let i = 0; i < 3; i++) { if (x[i] > y[i]) return true; if (x[i] < y[i]) return false; }
  return false;
}

let latest = null;
let downloaded = null;

async function check() {
  const r = await net.fetch(API, { headers: { 'Accept': 'application/vnd.github+json', 'User-Agent': 'PRISM-updater' }, cache: 'no-store' });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const rel = await r.json();
  const assets = rel.assets || [];
  const asset = assets.find(a => /^PRISM-Setup.*\.exe$/i.test(a.name)) || assets.find(a => /\.exe$/i.test(a.name));
  const version = String(rel.tag_name || rel.name || '').replace(/^v/i, '');
  latest = {
    version,
    current: currentVersion(),
    notes: String(rel.body || '').slice(0, 4000),
    url: asset ? asset.browser_download_url : null,
    size: asset ? asset.size : 0,
    page: rel.html_url,
  };
  latest.available = !!(asset && newer(version, latest.current));
  return latest;
}

async function download(onProgress) {
  if (!latest || !latest.url) throw new Error('aucune mise à jour');
  const dir = path.join(app.getPath('temp'), 'prism-update');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `PRISM-Setup-${latest.version}.exe`);
  const tmp = file + '.part';
  const r = await net.fetch(latest.url, { headers: { 'User-Agent': 'PRISM-updater' } });
  if (!r.ok || !r.body) throw new Error('HTTP ' + r.status);
  const total = Number(r.headers.get('content-length')) || latest.size || 0;
  const out = fs.createWriteStream(tmp);
  const reader = r.body.getReader();
  let got = 0, lastSent = 0;
  for (; ;) {
    const { done, value } = await reader.read();
    if (done) break;
    got += value.length;
    if (!out.write(Buffer.from(value))) await new Promise(res => out.once('drain', res));
    const now = Date.now();
    if (now - lastSent > 120) { lastSent = now; onProgress({ got, total }); }
  }
  await new Promise((res, rej) => out.end(err => err ? rej(err) : res()));
  if (total && got < total * 0.98) throw new Error('téléchargement incomplet');
  fs.renameSync(tmp, file);
  onProgress({ got, total: total || got, done: true });
  downloaded = file;
  return file;
}

function install() {
  if (!downloaded || !fs.existsSync(downloaded)) throw new Error('fichier absent');
  // installation silencieuse puis relance automatique de PRISM
  if (process.env.PRISM_NO_INSTALL) { console.log('[update] install skipped (test):', downloaded); return; }
  const child = spawn(downloaded, ['/S', '--updated', '--force-run'], { detached: true, stdio: 'ignore', windowsHide: false });
  child.on('error', e => console.error('[update]', e));
  child.unref();
  setTimeout(() => app.quit(), 400);
}

function register(getWin) {
  ipcMain.handle('update:check', async () => {
    try { return { ok: true, ...(await check()) }; }
    catch (e) { return { ok: false, error: String(e.message || e) }; }
  });
  ipcMain.handle('update:download', async () => {
    try {
      const file = await download(p => { const w = getWin(); if (w) w.webContents.send('update:progress', p); });
      return { ok: true, file };
    } catch (e) { return { ok: false, error: String(e.message || e) }; }
  });
  ipcMain.handle('update:install', () => {
    try { install(); return { ok: true }; }
    catch (e) { return { ok: false, error: String(e.message || e) }; }
  });
}

module.exports = { register, newer, parse };
