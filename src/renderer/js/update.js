// PRISM — fenêtre « mise à jour disponible »
(() => {
  const api = window.prism;
  const box = document.getElementById('update');
  if (!api || !api.updateCheck || !box) return;
  const $ = s => box.querySelector(s);
  let info = null;

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const mb = b => (b / 1048576).toFixed(0);

  // notes de version (markdown simple) -> liste
  function notes(md) {
    const items = md.split(/\r?\n/).map(l => l.trim())
      .filter(l => /^[-*•]\s+/.test(l))
      .map(l => l.replace(/^[-*•]\s+/, '').replace(/\*\*|__|`/g, ''))
      .slice(0, 6);
    if (!items.length) {
      const plain = md.replace(/^#+\s*.*$/gm, '').replace(/\*\*|__|`/g, '').trim();
      return plain ? `<b>${tr('up.news')}</b>${esc(plain.slice(0, 300))}` : '';
    }
    return `<b>${tr('up.news')}</b><ul>${items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>`;
  }

  function render() {
    $('.up-ico').innerHTML = I.logo;
    $('.up-title').textContent = tr('up.title');
    $('.up-text').textContent = tr('up.text', info.version, info.current);
    $('.up-ver').textContent = 'v' + info.version;
    $('.up-notes').innerHTML = notes(info.notes || '');
    $('.up-go').textContent = tr('up.now');
    $('.up-later').textContent = tr('up.later');
    $('.up-skip').textContent = tr('up.skip');
  }

  function close() {
    box.classList.add('out');
    setTimeout(() => { box.hidden = true; box.classList.remove('out'); }, 300);
  }

  async function start() {
    box.classList.add('busy');
    $('.up-prog').hidden = false;
    $('.up-pt').textContent = tr('up.dl', '0 %');
    const r = await api.updateDownload();
    if (!r.ok) {
      box.classList.remove('busy');
      $('.up-prog').hidden = true;
      $('.up-text').textContent = tr('up.fail') + ' (' + r.error + ')';
      $('.up-go').textContent = tr('up.retry');
      return;
    }
    $('.up-bar i').style.width = '100%';
    $('.up-pt').textContent = tr('up.installing');
    setTimeout(() => api.updateInstall(), 700);
  }

  api.on('update:progress', p => {
    const pct = p.total ? Math.min(100, p.got / p.total * 100) : 0;
    $('.up-bar i').style.width = pct.toFixed(1) + '%';
    $('.up-pt').textContent = tr('up.dl', `${Math.round(pct)} % · ${mb(p.got)} / ${mb(p.total)} MB`);
  });

  $('.up-go').addEventListener('click', start);
  $('.up-later').addEventListener('click', close);
  $('.up-skip').addEventListener('click', () => {
    api.setSettings({ skipVersion: info.version });
    close();
  });
  document.addEventListener('prism:lang', () => { if (info && !box.hidden && !box.classList.contains('busy')) render(); });

  setTimeout(async () => {
    const r = await api.updateCheck();
    if (!r.ok || !r.available) return;
    const init = await api.init().catch(() => ({ settings: {} }));
    if (init.settings && init.settings.skipVersion === r.version) return;
    info = r;
    render();
    box.hidden = false;
    if (window.Glass) { Glass.liquify(box, { bezel: 20, scale: 30, blur: 18 }); }
  }, 2500);
})();
