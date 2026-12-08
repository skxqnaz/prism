// PRISM — traductions de l'interface (français, anglais, espagnol)
(function () {
  const D = {
    fr: {
      'up.title': 'Mise à jour disponible', 'up.text': 'PRISM {0} est sortie. Tu as la {1}.', 'up.now': 'Mettre à jour', 'up.later': 'Plus tard', 'up.skip': 'Ignorer cette version', 'up.dl': 'Téléchargement… {0}', 'up.installing': 'Installation… PRISM va redémarrer', 'up.fail': 'La mise à jour a échoué', 'up.retry': 'Réessayer', 'up.news': 'Nouveautés',
      'home.title': 'Dépose une vidéo', 'home.sub': 'MKV, MP4, AVI, HEVC, AV1, DTS… tout passe.',
      'home.open': 'Ouvrir un fichier', 'home.folder': 'Ouvrir un dossier',
      'home.hint': '<kbd>Ctrl</kbd><kbd>O</kbd> pour ouvrir · <kbd>?</kbd> raccourcis',
      'home.resume': 'Reprendre', 'home.clear': 'Tout effacer', 'home.watched': 'Vu', 'home.left': 'Reste {0}', 'home.remove': 'Retirer',
      'tb.home': 'Accueil', 'tb.top': 'Toujours au premier plan (T)', 'tb.min': 'Réduire', 'tb.max': 'Agrandir', 'tb.close': 'Fermer',
      'ctl.prev': 'Précédent (P)', 'ctl.back': '−10 s (J)', 'ctl.play': 'Lecture / pause (Espace)', 'ctl.fwd': '+10 s (L)', 'ctl.next': 'Suivant (N)', 'ctl.mute': 'Muet (M)',
      'ctl.speed': 'Vitesse ([ et ])', 'ctl.audio': 'Pistes audio (A)', 'ctl.subs': 'Sous-titres (C)', 'ctl.settings': 'Image et réglages',
      'ctl.queue': 'File d\'attente (Q)', 'ctl.shot': 'Capture d\'écran (S)', 'ctl.pip': 'Image dans l\'image', 'ctl.full': 'Plein écran (F)', 'ctl.dur': 'Afficher le temps restant / total',
      'err.title': 'Lecture impossible', 'err.force': 'Forcer la conversion', 'err.back': 'Retour',
      'q.title': 'File d\'attente', 'q.shuffle': 'Aléatoire', 'q.repeat': 'Répéter', 'q.add': 'Ajouter des fichiers', 'q.close': 'Fermer',
      'keys.title': 'Raccourcis', 'drop.play': 'Lâche pour lire', 'drop.playsub': 'Lâche pour lire (ou ajouter des sous-titres)',
      'vol.mute': 'muet',
      'mode.direct': 'Direct', 'mode.conv': 'Conversion', 'mode.audio': 'Audio → AAC', 'mode.remux': 'Remux', 'mode.enc': 'encodage',
      'reason.direct': 'Lecture directe', 'reason.burn': 'Sous-titres incrustés', 'reason.venc': 'Vidéo convertie', 'reason.aconv': 'Audio converti', 'reason.remux': 'Remux',
      't.added': 'Ajouté : {0}', 't.addedN': '{0} fichiers ajoutés à la file', 't.resume': 'Reprise à {0}', 't.restart': 'Recommencer',
      't.qEnd': 'Fin de la file d\'attente', 't.qStart': 'Début de la file d\'attente', 't.next': 'À suivre : {0}', 't.play': 'Lire', 't.cancel': 'Annuler',
      't.noPip': 'Image dans l\'image indisponible ici', 't.noVideo': 'Aucune vidéo dans ce dossier', 't.top': 'Toujours au premier plan', 't.untop': 'Premier plan désactivé',
      't.burning': 'Incrustation des sous-titres…', 't.subBad': 'Sous-titres illisibles', 't.subFileBad': 'Fichier de sous-titres illisible', 't.subs': 'Sous-titres : {0}',
      't.subsOff': 'Sous-titres désactivés', 't.oneAudio': 'Une seule piste audio', 't.forced': ' (forcés)', 't.track': 'Piste {0}',
      't.compatOff': 'Retour à la lecture normale', 't.compatOn': 'Conversion complète activée', 't.shuffleOn': 'Lecture aléatoire', 't.shuffleOff': 'Lecture dans l\'ordre',
      't.rep.off': 'Répétition désactivée', 't.rep.all': 'Répéter la file', 't.rep.one': 'Répéter cette vidéo', 't.shot': 'Capture enregistrée', 't.show': 'Afficher',
      't.subDelay': 'Sous-titres {0} s', 't.aspAuto': 'Format auto', 't.fill': 'Remplir', 't.stretch': 'Étirer',
      'p.speed': 'Vitesse', 'p.normal': 'Normale', 'p.audio': 'Audio', 'p.noAudio': 'Aucune piste audio', 'p.volume': 'Volume',
      'p.subs': 'Sous-titres', 'p.off': 'Désactivés', 'p.extract': 'extraction…', 'p.burned': 'incrusté', 'p.file': 'fichier', 'p.load': 'Charger un fichier…',
      'p.size': 'Taille', 'p.style': 'Style', 'p.outline': 'Contour', 'p.glass': 'Verre', 'p.yellow': 'Jaune', 'p.delay': 'Décalage',
      'p.image': 'Image', 'p.reset': 'Réinitialiser l\'image', 'p.ambient': 'Ambiance lumineuse', 'p.refract': 'Verre liquide (réfraction)', 'p.autonext': 'Enchaîner la suite',
      'p.compat': 'Mode compatibilité', 'p.stats': 'Infos techniques', 'p.keys': 'Raccourcis clavier', 'p.lang': 'Langue',
      'c.play': 'Lecture', 'c.pause': 'Pause', 'c.shot': 'Capture d\'écran', 'c.settings': 'Image et réglages', 'c.top': 'Toujours au premier plan',
      'c.show': 'Afficher dans l\'explorateur', 'c.open': 'Ouvrir un fichier…', 'c.close': 'Fermer la vidéo', 'k.space': 'Espace',
      's.file': 'Fichier', 's.name': 'Nom', 's.size': 'Taille', 's.container': 'Conteneur', 's.duration': 'Durée', 's.bitrate': 'Débit', 's.video': 'Vidéo', 's.res': 'Définition',
      's.fps': 'Images/s', 's.color': 'Couleur', 's.bits': 'bits', 's.dropped': 'Images perdues', 's.audio': 'Audio', 's.channels': 'Canaux', 's.rate': 'Échantillonnage', 's.lang': 'Langue',
      's.play': 'Lecture', 's.mode': 'Mode', 's.vcopy': 'copie vidéo', 's.acopy': 'copie audio', 's.native': 'Chromium natif', 's.buffer': 'Avance tampon', 's.speed': 'Vitesse',
      'ch.stereo': 'Stéréo', 'ch.n': '{0} canaux', 'sz.gb': 'Go', 'sz.mb': 'Mo', 'codec.text': 'Texte',
      'err.notDecoded': 'vidéo non décodée',
      keys: [['Lecture / pause', 'Espace · K'], ['Reculer / avancer 5 s', '← →'], ['Reculer / avancer 10 s', 'J L'], ['Reculer / avancer 30 s', 'Ctrl ← →'],
        ['Volume', '↑ ↓ · molette'], ['Muet', 'M'], ['Plein écran', 'F · double-clic'], ['Quitter le plein écran', 'Échap'],
        ['Précédent / suivant', 'P N'], ['Vitesse − / + / normale', '[ ] ⌫'], ['Image par image', ', .'], ['Aller à 0–90 %', '0 … 9'],
        ['Sous-titres suivants', 'C'], ['Décalage sous-titres', 'G H'], ['Piste audio suivante', 'A'], ['Capture d\'écran', 'S'],
        ['File d\'attente', 'Q'], ['Infos techniques', 'I'], ['Toujours au premier plan', 'T'], ['Ouvrir / fermer', 'Ctrl+O · Ctrl+W']],
    },
    en: {
      'up.title': 'Update available', 'up.text': 'PRISM {0} is out. You have {1}.', 'up.now': 'Update now', 'up.later': 'Later', 'up.skip': 'Skip this version', 'up.dl': 'Downloading… {0}', 'up.installing': 'Installing… PRISM will restart', 'up.fail': 'The update failed', 'up.retry': 'Retry', 'up.news': 'What\'s new',
      'home.title': 'Drop a video', 'home.sub': 'MKV, MP4, AVI, HEVC, AV1, DTS… it all plays.',
      'home.open': 'Open a file', 'home.folder': 'Open a folder',
      'home.hint': '<kbd>Ctrl</kbd><kbd>O</kbd> to open · <kbd>?</kbd> shortcuts',
      'home.resume': 'Continue watching', 'home.clear': 'Clear all', 'home.watched': 'Watched', 'home.left': '{0} left', 'home.remove': 'Remove',
      'tb.home': 'Home', 'tb.top': 'Always on top (T)', 'tb.min': 'Minimize', 'tb.max': 'Maximize', 'tb.close': 'Close',
      'ctl.prev': 'Previous (P)', 'ctl.back': '−10 s (J)', 'ctl.play': 'Play / pause (Space)', 'ctl.fwd': '+10 s (L)', 'ctl.next': 'Next (N)', 'ctl.mute': 'Mute (M)',
      'ctl.speed': 'Speed ([ and ])', 'ctl.audio': 'Audio tracks (A)', 'ctl.subs': 'Subtitles (C)', 'ctl.settings': 'Picture & settings',
      'ctl.queue': 'Queue (Q)', 'ctl.shot': 'Screenshot (S)', 'ctl.pip': 'Picture-in-picture', 'ctl.full': 'Fullscreen (F)', 'ctl.dur': 'Show remaining / total time',
      'err.title': 'Can\'t play this file', 'err.force': 'Force conversion', 'err.back': 'Back',
      'q.title': 'Queue', 'q.shuffle': 'Shuffle', 'q.repeat': 'Repeat', 'q.add': 'Add files', 'q.close': 'Close',
      'keys.title': 'Shortcuts', 'drop.play': 'Drop to play', 'drop.playsub': 'Drop to play (or add subtitles)',
      'vol.mute': 'muted',
      'mode.direct': 'Direct', 'mode.conv': 'Converting', 'mode.audio': 'Audio → AAC', 'mode.remux': 'Remux', 'mode.enc': 'encoding',
      'reason.direct': 'Direct playback', 'reason.burn': 'Burned-in subtitles', 'reason.venc': 'Video converted', 'reason.aconv': 'Audio converted', 'reason.remux': 'Remux',
      't.added': 'Added: {0}', 't.addedN': '{0} files added to the queue', 't.resume': 'Resumed at {0}', 't.restart': 'Start over',
      't.qEnd': 'End of the queue', 't.qStart': 'Start of the queue', 't.next': 'Up next: {0}', 't.play': 'Play', 't.cancel': 'Cancel',
      't.noPip': 'Picture-in-picture isn\'t available here', 't.noVideo': 'No videos in this folder', 't.top': 'Always on top', 't.untop': 'Always on top off',
      't.burning': 'Burning in subtitles…', 't.subBad': 'Couldn\'t read subtitles', 't.subFileBad': 'Couldn\'t read subtitle file', 't.subs': 'Subtitles: {0}',
      't.subsOff': 'Subtitles off', 't.oneAudio': 'Only one audio track', 't.forced': ' (forced)', 't.track': 'Track {0}',
      't.compatOff': 'Back to normal playback', 't.compatOn': 'Full conversion on', 't.shuffleOn': 'Shuffle on', 't.shuffleOff': 'Playing in order',
      't.rep.off': 'Repeat off', 't.rep.all': 'Repeat queue', 't.rep.one': 'Repeat this video', 't.shot': 'Screenshot saved', 't.show': 'Show',
      't.subDelay': 'Subtitles {0} s', 't.aspAuto': 'Auto aspect', 't.fill': 'Fill', 't.stretch': 'Stretch',
      'p.speed': 'Speed', 'p.normal': 'Normal', 'p.audio': 'Audio', 'p.noAudio': 'No audio track', 'p.volume': 'Volume',
      'p.subs': 'Subtitles', 'p.off': 'Off', 'p.extract': 'extracting…', 'p.burned': 'burned in', 'p.file': 'file', 'p.load': 'Load a file…',
      'p.size': 'Size', 'p.style': 'Style', 'p.outline': 'Outline', 'p.glass': 'Glass', 'p.yellow': 'Yellow', 'p.delay': 'Delay',
      'p.image': 'Picture', 'p.reset': 'Reset picture', 'p.ambient': 'Ambient light', 'p.refract': 'Liquid glass (refraction)', 'p.autonext': 'Autoplay next',
      'p.compat': 'Compatibility mode', 'p.stats': 'Tech info', 'p.keys': 'Keyboard shortcuts', 'p.lang': 'Language',
      'c.play': 'Play', 'c.pause': 'Pause', 'c.shot': 'Screenshot', 'c.settings': 'Picture & settings', 'c.top': 'Always on top',
      'c.show': 'Show in Explorer', 'c.open': 'Open a file…', 'c.close': 'Close video', 'k.space': 'Space',
      's.file': 'File', 's.name': 'Name', 's.size': 'Size', 's.container': 'Container', 's.duration': 'Duration', 's.bitrate': 'Bitrate', 's.video': 'Video', 's.res': 'Resolution',
      's.fps': 'Frames/s', 's.color': 'Color', 's.bits': 'bit', 's.dropped': 'Dropped frames', 's.audio': 'Audio', 's.channels': 'Channels', 's.rate': 'Sample rate', 's.lang': 'Language',
      's.play': 'Playback', 's.mode': 'Mode', 's.vcopy': 'video copy', 's.acopy': 'audio copy', 's.native': 'Native Chromium', 's.buffer': 'Buffer ahead', 's.speed': 'Speed',
      'ch.stereo': 'Stereo', 'ch.n': '{0} channels', 'sz.gb': 'GB', 'sz.mb': 'MB', 'codec.text': 'Text',
      'err.notDecoded': 'video not decoded',
      keys: [['Play / pause', 'Space · K'], ['Back / forward 5 s', '← →'], ['Back / forward 10 s', 'J L'], ['Back / forward 30 s', 'Ctrl ← →'],
        ['Volume', '↑ ↓ · wheel'], ['Mute', 'M'], ['Fullscreen', 'F · double-click'], ['Exit fullscreen', 'Esc'],
        ['Previous / next', 'P N'], ['Speed − / + / normal', '[ ] ⌫'], ['Frame by frame', ', .'], ['Jump to 0–90%', '0 … 9'],
        ['Next subtitles', 'C'], ['Subtitle delay', 'G H'], ['Next audio track', 'A'], ['Screenshot', 'S'],
        ['Queue', 'Q'], ['Tech info', 'I'], ['Always on top', 'T'], ['Open / close', 'Ctrl+O · Ctrl+W']],
    },
    es: {
      'up.title': 'Actualización disponible', 'up.text': 'Ya salió PRISM {0}. Tienes la {1}.', 'up.now': 'Actualizar', 'up.later': 'Más tarde', 'up.skip': 'Omitir esta versión', 'up.dl': 'Descargando… {0}', 'up.installing': 'Instalando… PRISM se reiniciará', 'up.fail': 'La actualización falló', 'up.retry': 'Reintentar', 'up.news': 'Novedades',
      'home.title': 'Suelta un vídeo', 'home.sub': 'MKV, MP4, AVI, HEVC, AV1, DTS… todo se reproduce.',
      'home.open': 'Abrir un archivo', 'home.folder': 'Abrir una carpeta',
      'home.hint': '<kbd>Ctrl</kbd><kbd>O</kbd> para abrir · <kbd>?</kbd> atajos',
      'home.resume': 'Seguir viendo', 'home.clear': 'Borrar todo', 'home.watched': 'Visto', 'home.left': 'Quedan {0}', 'home.remove': 'Quitar',
      'tb.home': 'Inicio', 'tb.top': 'Siempre visible (T)', 'tb.min': 'Minimizar', 'tb.max': 'Maximizar', 'tb.close': 'Cerrar',
      'ctl.prev': 'Anterior (P)', 'ctl.back': '−10 s (J)', 'ctl.play': 'Reproducir / pausa (Espacio)', 'ctl.fwd': '+10 s (L)', 'ctl.next': 'Siguiente (N)', 'ctl.mute': 'Silenciar (M)',
      'ctl.speed': 'Velocidad ([ y ])', 'ctl.audio': 'Pistas de audio (A)', 'ctl.subs': 'Subtítulos (C)', 'ctl.settings': 'Imagen y ajustes',
      'ctl.queue': 'Cola (Q)', 'ctl.shot': 'Captura (S)', 'ctl.pip': 'Imagen en imagen', 'ctl.full': 'Pantalla completa (F)', 'ctl.dur': 'Mostrar tiempo restante / total',
      'err.title': 'No se puede reproducir', 'err.force': 'Forzar la conversión', 'err.back': 'Volver',
      'q.title': 'Cola', 'q.shuffle': 'Aleatorio', 'q.repeat': 'Repetir', 'q.add': 'Añadir archivos', 'q.close': 'Cerrar',
      'keys.title': 'Atajos', 'drop.play': 'Suelta para reproducir', 'drop.playsub': 'Suelta para reproducir (o añadir subtítulos)',
      'vol.mute': 'silencio',
      'mode.direct': 'Directo', 'mode.conv': 'Conversión', 'mode.audio': 'Audio → AAC', 'mode.remux': 'Remux', 'mode.enc': 'codificación',
      'reason.direct': 'Reproducción directa', 'reason.burn': 'Subtítulos incrustados', 'reason.venc': 'Vídeo convertido', 'reason.aconv': 'Audio convertido', 'reason.remux': 'Remux',
      't.added': 'Añadido: {0}', 't.addedN': '{0} archivos añadidos a la cola', 't.resume': 'Reanudado en {0}', 't.restart': 'Empezar de nuevo',
      't.qEnd': 'Fin de la cola', 't.qStart': 'Inicio de la cola', 't.next': 'A continuación: {0}', 't.play': 'Reproducir', 't.cancel': 'Cancelar',
      't.noPip': 'Imagen en imagen no disponible aquí', 't.noVideo': 'No hay vídeos en esta carpeta', 't.top': 'Siempre visible', 't.untop': 'Siempre visible desactivado',
      't.burning': 'Incrustando subtítulos…', 't.subBad': 'Subtítulos ilegibles', 't.subFileBad': 'Archivo de subtítulos ilegible', 't.subs': 'Subtítulos: {0}',
      't.subsOff': 'Subtítulos desactivados', 't.oneAudio': 'Solo hay una pista de audio', 't.forced': ' (forzados)', 't.track': 'Pista {0}',
      't.compatOff': 'Vuelta a la reproducción normal', 't.compatOn': 'Conversión completa activada', 't.shuffleOn': 'Reproducción aleatoria', 't.shuffleOff': 'Reproducción en orden',
      't.rep.off': 'Repetición desactivada', 't.rep.all': 'Repetir la cola', 't.rep.one': 'Repetir este vídeo', 't.shot': 'Captura guardada', 't.show': 'Mostrar',
      't.subDelay': 'Subtítulos {0} s', 't.aspAuto': 'Formato automático', 't.fill': 'Rellenar', 't.stretch': 'Estirar',
      'p.speed': 'Velocidad', 'p.normal': 'Normal', 'p.audio': 'Audio', 'p.noAudio': 'Ninguna pista de audio', 'p.volume': 'Volumen',
      'p.subs': 'Subtítulos', 'p.off': 'Desactivados', 'p.extract': 'extrayendo…', 'p.burned': 'incrustado', 'p.file': 'archivo', 'p.load': 'Cargar un archivo…',
      'p.size': 'Tamaño', 'p.style': 'Estilo', 'p.outline': 'Contorno', 'p.glass': 'Cristal', 'p.yellow': 'Amarillo', 'p.delay': 'Desfase',
      'p.image': 'Imagen', 'p.reset': 'Restablecer imagen', 'p.ambient': 'Luz ambiental', 'p.refract': 'Cristal líquido (refracción)', 'p.autonext': 'Reproducir el siguiente',
      'p.compat': 'Modo compatibilidad', 'p.stats': 'Info técnica', 'p.keys': 'Atajos de teclado', 'p.lang': 'Idioma',
      'c.play': 'Reproducir', 'c.pause': 'Pausa', 'c.shot': 'Captura', 'c.settings': 'Imagen y ajustes', 'c.top': 'Siempre visible',
      'c.show': 'Mostrar en el Explorador', 'c.open': 'Abrir un archivo…', 'c.close': 'Cerrar el vídeo', 'k.space': 'Espacio',
      's.file': 'Archivo', 's.name': 'Nombre', 's.size': 'Tamaño', 's.container': 'Contenedor', 's.duration': 'Duración', 's.bitrate': 'Tasa de bits', 's.video': 'Vídeo', 's.res': 'Resolución',
      's.fps': 'Fotogramas/s', 's.color': 'Color', 's.bits': 'bits', 's.dropped': 'Fotogramas perdidos', 's.audio': 'Audio', 's.channels': 'Canales', 's.rate': 'Muestreo', 's.lang': 'Idioma',
      's.play': 'Reproducción', 's.mode': 'Modo', 's.vcopy': 'copia de vídeo', 's.acopy': 'copia de audio', 's.native': 'Chromium nativo', 's.buffer': 'Búfer adelantado', 's.speed': 'Velocidad',
      'ch.stereo': 'Estéreo', 'ch.n': '{0} canales', 'sz.gb': 'GB', 'sz.mb': 'MB', 'codec.text': 'Texto',
      'err.notDecoded': 'vídeo no decodificado',
      keys: [['Reproducir / pausa', 'Espacio · K'], ['Atrás / adelante 5 s', '← →'], ['Atrás / adelante 10 s', 'J L'], ['Atrás / adelante 30 s', 'Ctrl ← →'],
        ['Volumen', '↑ ↓ · rueda'], ['Silenciar', 'M'], ['Pantalla completa', 'F · doble clic'], ['Salir de pantalla completa', 'Esc'],
        ['Anterior / siguiente', 'P N'], ['Velocidad − / + / normal', '[ ] ⌫'], ['Fotograma a fotograma', ', .'], ['Ir al 0–90 %', '0 … 9'],
        ['Siguientes subtítulos', 'C'], ['Desfase de subtítulos', 'G H'], ['Siguiente pista de audio', 'A'], ['Captura', 'S'],
        ['Cola', 'Q'], ['Info técnica', 'I'], ['Siempre visible', 'T'], ['Abrir / cerrar', 'Ctrl+O · Ctrl+W']],
    },
  };

  // codes ISO 639-2 des pistes -> codes courts pour Intl.DisplayNames
  const ISO = { fre: 'fr', fra: 'fr', eng: 'en', spa: 'es', ger: 'de', deu: 'de', ita: 'it', jpn: 'ja', kor: 'ko', chi: 'zh', zho: 'zh', por: 'pt', rus: 'ru', ara: 'ar', dut: 'nl', nld: 'nl', pol: 'pl', tur: 'tr', hin: 'hi', swe: 'sv', nor: 'no', nob: 'nb', dan: 'da', fin: 'fi', gre: 'el', ell: 'el', heb: 'he', tha: 'th', vie: 'vi', ukr: 'uk', cze: 'cs', ces: 'cs', hun: 'hu', rum: 'ro', ron: 'ro', ind: 'id', may: 'ms', msa: 'ms', cat: 'ca', hrv: 'hr', srp: 'sr', bul: 'bg', slo: 'sk', slk: 'sk', slv: 'sl', est: 'et', lav: 'lv', lit: 'lt', per: 'fa', fas: 'fa', ice: 'is', isl: 'is', tam: 'ta', tel: 'te', ben: 'bn', urd: 'ur', fil: 'fil', tgl: 'tl' };

  let lang = 'fr';
  let names = null;

  function resolve(pref) {
    if (pref && pref !== 'auto' && D[pref]) return pref;
    const n = (navigator.language || 'en').slice(0, 2).toLowerCase();
    return D[n] ? n : 'en';
  }

  function set(pref) {
    lang = resolve(pref);
    try { names = new Intl.DisplayNames([lang], { type: 'language' }); } catch (_) { names = null; }
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-i18n]').forEach(el => { el.innerHTML = t(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-title]').forEach(el => { el.title = t(el.dataset.i18nTitle); });
    document.dispatchEvent(new CustomEvent('prism:lang', { detail: lang }));
    return lang;
  }

  function t(key, ...args) {
    let s = (D[lang] && D[lang][key]) ?? D.en[key] ?? key;
    if (typeof s === 'string' && args.length) s = s.replace(/\{(\d)\}/g, (_, i) => args[+i] ?? '');
    return s;
  }

  function langName(code) {
    if (!code || code === 'und') return '';
    const c = ISO[code] || code;
    try {
      const n = names && names.of(c);
      if (n && n.toLowerCase() !== c.toLowerCase()) return n.charAt(0).toUpperCase() + n.slice(1);
    } catch (_) { }
    return code.toUpperCase();
  }

  // ajout de traductions par les modules (les tableaux sont concaténés)
  function add(pack) {
    for (const l of Object.keys(pack)) {
      D[l] = D[l] || {};
      for (const k of Object.keys(pack[l])) D[l][k] = Array.isArray(D[l][k]) ? D[l][k].concat(pack[l][k]) : pack[l][k];
    }
  }
  window.L = { set, t, add, langName, get lang() { return lang; } };
  window.tr = t;
})();
