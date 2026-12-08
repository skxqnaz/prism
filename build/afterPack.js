// Sans wine on ne peut pas utiliser rcedit : on pose l'icône et les infos de version avec resedit (pur JS)
const path = require('path');
const fs = require('fs');
exports.default = async function (ctx) {
  if (ctx.electronPlatformName !== 'win32') return;
  const ResEdit = require('resedit');
  const exe = path.join(ctx.appOutDir, `${ctx.packager.appInfo.productFilename}.exe`);
  const data = fs.readFileSync(exe);
  const pe = ResEdit.NtExecutable.from(data, { ignoreCert: true });
  const res = ResEdit.NtExecutableResource.from(pe);
  const ico = ResEdit.Data.IconFile.from(fs.readFileSync(path.join(__dirname, 'icon.ico')));
  const groups = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries);
  const groupId = groups.length ? groups[0].id : 1;
  const lang = groups.length ? groups[0].lang : 1033;
  ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, groupId, lang, ico.icons.map(i => i.data));
  const vis = ResEdit.Resource.VersionInfo.fromEntries(res.entries);
  const ver = ctx.packager.appInfo.version.split('.').map(Number);
  for (const vi of vis) {
    vi.setFileVersion(ver[0], ver[1], ver[2], 0);
    vi.setProductVersion(ver[0], ver[1], ver[2], 0);
    for (const l of vi.getAllLanguagesForStringValues()) {
      vi.setStringValues(l, {
        FileDescription: 'PRISM — lecteur vidéo', ProductName: 'PRISM', CompanyName: 'Nova Web Design',
        OriginalFilename: 'PRISM.exe', InternalName: 'PRISM', LegalCopyright: 'PRISM',
        FileVersion: ctx.packager.appInfo.version, ProductVersion: ctx.packager.appInfo.version,
      });
    }
    vi.outputToResourceEntries(res.entries);
  }
  res.outputResource(pe);
  fs.writeFileSync(exe, Buffer.from(pe.generate()));
  console.log('  • icône + version appliquées à', path.basename(exe));
};
