# PRISM — code source (v2.0.0)

Lecteur vidéo pour Windows (Electron + FFmpeg).

## Lancer et compiler

Il faut [Node.js](https://nodejs.org) (version 18 ou plus récente).

```
npm install        # une seule fois, installe Electron et les outils de build
npm start          # lance PRISM directement depuis le code
npm run dist       # fabrique l'installeur : dist/PRISM-Setup.exe
```

FFmpeg est déjà inclus dans `vendor/ffmpeg`, il n'y a rien d'autre à télécharger.

## Où est quoi

| Dossier / fichier | Rôle |
|---|---|
| `src/main.js` | Processus principal : fenêtre, mini-lecteur, récents, réglages, dialogues |
| `src/engine.js` | Moteur de lecture : analyse FFprobe, choix direct / remux / conversion GPU, sous-titres |
| `src/updater.js` | Mises à jour automatiques via les releases GitHub (`skxqnaz/prism`) |
| `src/preload.js` | Pont sécurisé entre l'interface et le processus principal (`window.prism`) |
| `src/renderer/index.html` | L'interface |
| `src/renderer/style.css`, `v2.css` | Styles (le verre liquide, l'accueil 2.0, la palette…) |
| `src/renderer/js/app.js` | Lecteur, commandes, menus, raccourcis |
| `src/renderer/js/home.js` | Accueil : carte « Reprendre » et grille des récents |
| `src/renderer/js/plus.js` | 2.0 : palette Ctrl+K, mini-lecteur, signets, boucle A-B, minuterie, couleurs… |
| `src/renderer/js/i18n.js` | Traductions FR / EN / ES |
| `src/renderer/js/mse.js`, `subs.js` | Lecture en flux (MSE) et rendu des sous-titres |
| `build/` | Icônes et `afterPack.js` (icône et version dans l'exe) |
| `vendor/ffmpeg/` | FFmpeg et FFprobe pour Windows (licence GPL, voir `LICENSE.txt`) |

## Publier une mise à jour

1. Change `"version"` dans `package.json` (par exemple `2.0.1`).
2. `npm run dist`.
3. Sur GitHub, crée une release avec le tag `2.0.1` et ajoute `dist/PRISM-Setup.exe`.
   Les utilisateurs verront la fenêtre de mise à jour au prochain lancement.
