const { contextBridge, ipcRenderer, webUtils } = require('electron');

const inv = (ch, a) => ipcRenderer.invoke(ch, a);

contextBridge.exposeInMainWorld('prism', {
  init: () => inv('app:init'),
  caps: c => ipcRenderer.send('caps', c),
  open: (path, opts) => inv('media:open', { path, opts }),
  seekStream: (path, ss, opts) => inv('media:seekStream', { path, ss, opts }),
  lastError: id => inv('media:lastError', id),
  stop: () => inv('media:stop'),
  thumbUrl: (path, ss, w) => inv('media:thumbUrl', { path, ss, w }),
  coverUrl: path => inv('media:coverUrl', path),
  encoder: () => inv('media:encoder'),
  subEmbedded: (path, index) => inv('subs:embedded', { path, index }),
  subExternal: path => inv('subs:external', path),
  subSidecar: path => inv('subs:sidecar', path),
  folder: path => inv('folder:list', path),
  folderDir: dir => inv('folder:listDir', dir),
  openFile: () => inv('dialog:openFile'),
  openFolder: () => inv('dialog:openFolder'),
  openSub: () => inv('dialog:openSub'),
  kind: p => inv('fs:kind', p),
  touch: (path, info) => inv('recent:touch', { path, info }),
  pos: (path, pos, duration) => ipcRenderer.send('recent:pos', { path, pos, duration }),
  removeRecent: p => inv('recent:remove', p),
  recents: () => inv('recent:list'),
  clearRecents: () => inv('recent:clear'),
  setSettings: s => ipcRenderer.send('settings:set', s),
  setLang: l => ipcRenderer.send('lang', l),
  meta: (path, patch) => ipcRenderer.send('recent:meta', { path, patch }),
  saveShot: (dataUrl, name) => inv('shot:save', { dataUrl, name }),
  showItem: p => ipcRenderer.send('shell:show', p),
  win: (cmd, arg) => ipcRenderer.send('win', cmd, arg),
  awake: on => ipcRenderer.send('awake', on),
  thumbarIcons: icons => ipcRenderer.send('thumbar:icons', icons),
  thumbar: s => ipcRenderer.send('thumbar', s),
  updateCheck: () => inv('update:check'),
  updateDownload: () => inv('update:download'),
  updateInstall: () => inv('update:install'),
  pathFor: file => { try { return webUtils.getPathForFile(file); } catch (_) { return file.path || ''; } },
  on: (ch, fn) => {
    const ok = ['open-file', 'win:state', 'remote', 'update:progress'];
    if (!ok.includes(ch)) return;
    ipcRenderer.on(ch, (_e, ...a) => fn(...a));
  },
});
