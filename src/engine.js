// PRISM — moteur de lecture universel
// Analyse avec ffprobe, puis : lecture directe (Chromium) / remux / transcodage GPU
// servis par un mini serveur HTTP local (127.0.0.1 + jeton aléatoire).

const { spawn, execFile } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { URL } = require('url');

const isWin = process.platform === 'win32';

let FFMPEG = 'ffmpeg';
let FFPROBE = 'ffprobe';
function setBinDir(dir) {
  if (!dir) return;
  const ff = path.join(dir, isWin ? 'ffmpeg.exe' : 'ffmpeg');
  const fp = path.join(dir, isWin ? 'ffprobe.exe' : 'ffprobe');
  if (fs.existsSync(ff)) FFMPEG = ff;
  if (fs.existsSync(fp)) FFPROBE = fp;
}

const SPAWN_OPTS = { windowsHide: true };

// ---------------------------------------------------------------- utils
function run(bin, args, { timeout = 30000, maxBuffer = 64 * 1024 * 1024, encoding = 'utf8' } = {}) {
  return new Promise((resolve, reject) => {
    execFile(bin, args, { ...SPAWN_OPTS, timeout, maxBuffer, encoding }, (err, stdout, stderr) => {
      if (err) { err.stderr = stderr; return reject(err); }
      resolve(stdout);
    });
  });
}

const num = (v, d = 0) => { const n = parseFloat(v); return Number.isFinite(n) ? n : d; };

function fps(rate) {
  if (!rate || rate === '0/0') return 0;
  const [a, b] = String(rate).split('/').map(Number);
  return b ? a / b : a;
}

// ---------------------------------------------------------------- encoder detection
let encoderPromise = null;
function detectEncoder() {
  if (encoderPromise) return encoderPromise;
  const candidates = ['h264_amf', 'h264_nvenc', 'h264_qsv'];
  encoderPromise = (async () => {
    for (const enc of candidates) {
      try {
        await run(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=c=black:s=640x360:r=30',
          '-frames:v', '4', '-c:v', enc, '-f', 'null', '-'], { timeout: 12000 });
        return enc;
      } catch (_) { /* pas dispo */ }
    }
    return 'libx264';
  })();
  return encoderPromise;
}

const ENCODER_LABEL = {
  h264_amf: 'GPU AMD', h264_nvenc: 'GPU NVIDIA', h264_qsv: 'GPU Intel', libx264: 'CPU'
};

// ---------------------------------------------------------------- probe
const probeCache = new Map();

async function probe(file) {
  const st = fs.statSync(file);
  const key = file + '|' + st.size + '|' + st.mtimeMs;
  if (probeCache.has(key)) return probeCache.get(key);

  const out = await run(FFPROBE, ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', '-show_chapters', file], { timeout: 45000 });
  const j = JSON.parse(out);
  const fmt = j.format || {};
  const streams = j.streams || [];

  const video = [];
  const audio = [];
  const subs = [];
  let cover = null;

  for (const s of streams) {
    const tags = s.tags || {};
    const disp = s.disposition || {};
    const base = {
      index: s.index,
      codec: s.codec_name || 'inconnu',
      lang: (tags.language || tags.LANGUAGE || '').toLowerCase(),
      title: tags.title || tags.TITLE || tags.handler_name && !/handler/i.test(tags.handler_name) && tags.handler_name || '',
      default: !!disp.default,
      forced: !!disp.forced,
    };
    if (s.codec_type === 'video') {
      if (disp.attached_pic || ['mjpeg', 'png', 'bmp', 'gif'].includes(s.codec_name) && (fmt.format_name || '').match(/mp3|flac|ogg|wav|matroska|mov/) && num(s.nb_frames, 2) <= 1) {
        cover = cover || { ...base };
        continue;
      }
      video.push({
        ...base,
        profile: s.profile || '',
        width: s.width || 0,
        height: s.height || 0,
        pix: s.pix_fmt || '',
        fps: fps(s.avg_frame_rate) || fps(s.r_frame_rate),
        bitrate: num(s.bit_rate),
        transfer: s.color_transfer || '',
        primaries: s.color_primaries || '',
        hdr: /smpte2084|arib-std-b67/.test(s.color_transfer || ''),
        dovi: (s.side_data_list || []).some(d => /DOVI|Dolby Vision/i.test(d.side_data_type || '')),
        bitDepth: /10|12/.test(s.pix_fmt || '') ? (/12/.test(s.pix_fmt) ? 12 : 10) : 8,
        rotation: (s.side_data_list || []).reduce((r, d) => d.rotation != null ? num(d.rotation) : r, 0),
      });
    } else if (s.codec_type === 'audio') {
      audio.push({
        ...base,
        profile: s.profile || '',
        channels: s.channels || 2,
        layout: s.channel_layout || '',
        rate: num(s.sample_rate),
        bitrate: num(s.bit_rate),
      });
    } else if (s.codec_type === 'subtitle') {
      const image = ['hdmv_pgs_subtitle', 'dvd_subtitle', 'dvb_subtitle', 'xsub', 'dvb_teletext'].includes(s.codec_name);
      subs.push({ ...base, image });
    }
  }

  const tags = fmt.tags || {};
  const info = {
    path: file,
    name: path.basename(file),
    size: st.size,
    format: fmt.format_name || '',
    formatLong: fmt.format_long_name || '',
    duration: num(fmt.duration) || Math.max(0, ...streams.map(s => num(s.duration))),
    start: num(fmt.start_time),
    bitrate: num(fmt.bit_rate),
    title: tags.title || tags.TITLE || '',
    artist: tags.artist || tags.ARTIST || tags.album_artist || '',
    album: tags.album || tags.ALBUM || '',
    video, audio, subs, cover,
    chapters: (j.chapters || []).map(c => ({
      start: num(c.start_time), end: num(c.end_time), title: (c.tags && (c.tags.title || c.tags.TITLE)) || ''
    })),
  };
  info.audioOnly = info.video.length === 0;
  probeCache.set(key, info);
  return info;
}

// ---------------------------------------------------------------- plan
// caps = ce que Chromium sait décoder sur la machine (envoyé par le renderer)
const DIRECT_AUDIO = new Set(['aac', 'mp3', 'opus', 'vorbis', 'flac', 'pcm_s16le', 'pcm_s24le', 'pcm_f32le', 'pcm_u8']);
const COPY_AUDIO_MP4 = new Set(['aac', 'mp3']);

function videoDirectOk(v, caps) {
  if (!v) return true;
  const c = v.codec;
  if (v.rotation) return false; // on laisse ffmpeg redresser
  if (c === 'h264') return /^(yuv420p|yuvj420p)$/.test(v.pix) && !/4:4:4|4:2:2|High 10/i.test(v.profile);
  if (c === 'vp8') return true;
  if (c === 'vp9') return /^yuv420p(10le)?$/.test(v.pix);
  if (c === 'av1') return caps.av1 && /^yuv420p(10le)?$/.test(v.pix);
  if (c === 'hevc') {
    if (v.dovi && !v.hdr) return false;
    if (v.pix === 'yuv420p') return !!caps.hevc;
    if (v.pix === 'yuv420p10le') return !!caps.hevc10;
    return false;
  }
  return false;
}

function containerDirectOk(info) {
  const f = info.format;
  if (info.audioOnly) return /mp3|flac|wav|ogg|mov|mp4|m4a|webm|matroska/.test(f);
  return /mov|mp4|m4a|matroska|webm/.test(f);
}

function defaultAudio(info) {
  if (!info.audio.length) return -1;
  const d = info.audio.find(a => a.default) || info.audio[0];
  return d.index;
}

/**
 * opts: { audio: streamIndex|-1, burn: streamIndex|null, forceEncode: bool, forceStream: bool }
 * return { mode: 'direct'|'stream', vcodec: 'copy'|'enc'|null, acodec: 'copy'|'aac'|null, reason }
 */
function makePlan(info, caps, opts = {}) {
  const v = info.video[0] || null;
  let aIdx = opts.audio != null ? opts.audio : defaultAudio(info);
  if (aIdx !== -1 && !info.audio.some(x => x.index === aIdx)) aIdx = defaultAudio(info);
  const a = info.audio.find(x => x.index === aIdx) || null;
  const firstAudio = info.audio[0] ? info.audio[0].index : -1;
  const burn = opts.burn != null ? info.subs.find(s => s.index === opts.burn) : null;

  const vOk = videoDirectOk(v, caps);
  const aOk = !a || DIRECT_AUDIO.has(a.codec);
  const cOk = containerDirectOk(info);

  if (!opts.forceStream && !opts.forceEncode && !burn && vOk && aOk && cOk && (aIdx === firstAudio || aIdx === -1)) {
    return { mode: 'direct', vcodec: null, acodec: null, audio: aIdx, burn: null, reason: 'Lecture directe', reasonKey: 'direct' };
  }

  let vcodec = null;
  if (v) vcodec = (vOk && !burn && !opts.forceEncode && v.codec !== 'vp8') ? 'copy' : 'enc';
  let acodec = null;
  if (a) acodec = COPY_AUDIO_MP4.has(a.codec) ? 'copy' : 'aac';

  let reason, reasonKey;
  if (vcodec === 'enc') { reason = burn ? 'Sous-titres incrustés' : 'Vidéo convertie'; reasonKey = burn ? 'burn' : 'venc'; }
  else if (acodec === 'aac') { reason = 'Audio converti'; reasonKey = 'aconv'; }
  else { reason = 'Remux'; reasonKey = 'remux'; }

  // chaîne de codecs pour Media Source Extensions
  const codecs = [];
  if (v) {
    if (vcodec === 'enc' || v.codec === 'h264') codecs.push('avc1.640033');
    else if (v.codec === 'hevc') codecs.push(v.bitDepth > 8 ? 'hvc1.2.4.L153.B0' : 'hvc1.1.6.L153.B0');
    else if (v.codec === 'vp9') codecs.push(v.bitDepth > 8 ? 'vp09.02.51.10' : 'vp09.00.51.08');
    else if (v.codec === 'av1') codecs.push(v.bitDepth > 8 ? 'av01.0.15M.10' : 'av01.0.15M.08');
  }
  if (a) codecs.push(acodec === 'copy' && a.codec === 'mp3' ? 'mp4a.6B' : 'mp4a.40.2');
  const mime = `${v ? 'video' : 'audio'}/mp4; codecs="${codecs.join(',')}"`;
  return { mode: 'stream', vcodec, acodec, audio: aIdx, burn: burn ? burn.index : null, reason, reasonKey, mime };
}

// ---------------------------------------------------------------- keyframe lookup (pour remux exact)
async function keyframeBefore(info, t) {
  const v = info.video[0];
  if (!v || t <= 0.5) return 0;
  const abs = t + (info.start || 0);
  try {
    const out = await run(FFPROBE, ['-v', 'error', '-select_streams', String(v.index === undefined ? 'v:0' : v.index),
      '-read_intervals', `${Math.max(0, abs - 12).toFixed(3)}%${(abs + 0.05).toFixed(3)}`,
      '-show_entries', 'packet=pts_time,dts_time,flags', '-of', 'csv=p=0', info.path], { timeout: 8000 });
    let best = -1;
    for (const line of out.split(/\r?\n/)) {
      const [pts, dts, flags] = line.split(',');
      if (!flags || flags[0] !== 'K') continue;
      const tt = num(pts !== 'N/A' ? pts : dts, NaN);
      if (Number.isFinite(tt) && tt <= abs + 0.001 && tt > best) best = tt;
    }
    if (best >= 0) return Math.max(0, best - (info.start || 0));
  } catch (_) { }
  return t;
}

// ---------------------------------------------------------------- ffmpeg args
function hdrFilter() {
  return 'zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p';
}

function encoderArgs(enc) {
  switch (enc) {
    case 'h264_amf': return ['-c:v', 'h264_amf', '-quality', 'balanced', '-rc', 'cqp', '-qp_i', '18', '-qp_p', '20', '-qp_b', '22'];
    case 'h264_nvenc': return ['-c:v', 'h264_nvenc', '-preset', 'p4', '-rc', 'vbr', '-cq', '19', '-b:v', '0'];
    case 'h264_qsv': return ['-c:v', 'h264_qsv', '-preset', 'faster', '-global_quality', '20'];
    default: return ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19'];
  }
}

function buildStreamArgs(info, plan, ss, enc, hw = true) {
  const v = info.video[0] || null;
  const args = ['-hide_banner', '-loglevel', 'error', '-nostdin'];
  if (plan.vcodec === 'enc' && hw) args.push('-hwaccel', 'auto');
  if (ss > 0) args.push('-ss', ss.toFixed(3));
  args.push('-fflags', '+genpts+discardcorrupt', '-i', info.path);

  const filters = [];
  if (plan.vcodec === 'enc' && v) {
    if (v.hdr) filters.push(hdrFilter());
    if (enc === 'libx264' && v.height > 1080) filters.push('scale=-2:1080:flags=bicubic');
    filters.push('format=yuv420p');
  }

  if (v) {
    if (plan.burn != null) {
      const vf = filters.length ? ',' + filters.join(',') : '';
      // sous-titres image (PGS/VobSub) mis à l'échelle de la vidéo puis centrés
      args.push('-filter_complex', `[0:${plan.burn}]scale=${v.width}:${v.height}:force_original_aspect_ratio=decrease[sb];[0:${v.index}][sb]overlay=(W-w)/2:(H-h)/2:eof_action=pass:repeatlast=0${vf}[vout]`, '-map', '[vout]');
    } else {
      args.push('-map', `0:${v.index}`);
      if (filters.length) args.push('-vf', filters.join(','));
    }
    if (plan.vcodec === 'copy') {
      args.push('-c:v', 'copy');
      if (v.codec === 'hevc') args.push('-tag:v', 'hvc1');
    } else {
      args.push(...encoderArgs(enc), '-g', String(Math.round((v.fps || 30) * 2)), '-bf', '0');
    }
  }
  if (plan.audio != null && plan.audio >= 0) {
    args.push('-map', `0:${plan.audio}`);
    if (plan.acodec === 'copy') args.push('-c:a', 'copy');
    else args.push('-c:a', 'aac', '-b:a', '256k', '-ac', '2');
  }
  args.push('-sn', '-dn', '-map_metadata', '-1', '-map_chapters', '-1', '-max_muxing_queue_size', '4096',
    '-avoid_negative_ts', 'make_zero');
  if (v) args.push('-movflags', 'frag_keyframe+empty_moov+default_base_moof');
  else args.push('-movflags', 'empty_moov+default_base_moof', '-frag_duration', '1000000');
  args.push('-f', 'mp4', 'pipe:1');
  return args;
}

// ---------------------------------------------------------------- subtitles
const subCache = new Map();

async function extractSubtitle(file, streamIndex) {
  const key = file + '#' + streamIndex;
  if (subCache.has(key)) return subCache.get(key);
  const args = ['-hide_banner', '-loglevel', 'error', '-nostdin'];
  args.push('-i', file);
  if (streamIndex != null) args.push('-map', `0:${streamIndex}`);
  args.push('-c:s', 'webvtt', '-f', 'webvtt', 'pipe:1');
  const out = await run(FFMPEG, args, { timeout: 10 * 60 * 1000 });
  subCache.set(key, out);
  return out;
}

async function loadExternalSubtitle(file) {
  const ext = path.extname(file).toLowerCase();
  if (ext === '.vtt') return fs.readFileSync(file, 'utf8');
  // srt/ass/ssa/sub… -> webvtt via ffmpeg (gère l'encodage)
  try {
    return await extractSubtitle(file, null);
  } catch (e) {
    // srt en latin-1 : on retente en précisant l'encodage
    if (ext === '.srt') {
      const out = await run(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-sub_charenc', 'CP1252', '-i', file, '-c:s', 'webvtt', '-f', 'webvtt', 'pipe:1']);
      return out;
    }
    throw e;
  }
}

// ---------------------------------------------------------------- server
const MIME = {
  '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.mov': 'video/mp4', '.webm': 'video/webm', '.mkv': 'video/webm',
  '.mp3': 'audio/mpeg', '.flac': 'audio/flac', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.opus': 'audio/ogg',
  '.m4a': 'audio/mp4', '.oga': 'audio/ogg', '.mka': 'audio/webm',
};

class Engine {
  constructor() {
    this.token = crypto.randomBytes(18).toString('hex');
    this.port = 0;
    this.streams = new Map(); // id -> proc
    this.caps = { hevc: false, hevc10: false, av1: true };
    this.thumbProc = null;
  }

  start() {
    return new Promise(resolve => {
      this.server = http.createServer((req, res) => this.handle(req, res));
      this.server.keepAliveTimeout = 2000;
      this.server.listen(0, '127.0.0.1', () => {
        this.port = this.server.address().port;
        resolve(this.port);
      });
    });
  }

  url(route, params) {
    const u = new URL(`http://127.0.0.1:${this.port}/${route}`);
    u.searchParams.set('t', this.token);
    for (const [k, v] of Object.entries(params)) if (v != null) u.searchParams.set(k, String(v));
    return u.toString();
  }

  handle(req, res) {
    let u;
    try { u = new URL(req.url, 'http://127.0.0.1'); } catch (_) { res.writeHead(400); return res.end(); }
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'Range');
    res.setHeader('Access-Control-Expose-Headers', 'Content-Length, Content-Range');
    if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
    if (u.searchParams.get('t') !== this.token) { res.writeHead(403); return res.end(); }
    const p = u.searchParams.get('p');
    try {
      if (u.pathname === '/file') return this.serveFile(req, res, p);
      if (u.pathname === '/stream') return this.serveStream(req, res, u.searchParams);
      if (u.pathname === '/thumb') return this.serveThumb(req, res, p, num(u.searchParams.get('ss')), num(u.searchParams.get('w'), 320), u.searchParams.get('cover') === '1');
    } catch (e) {
      res.writeHead(500); return res.end(String(e));
    }
    res.writeHead(404); res.end();
  }

  serveFile(req, res, p) {
    let st;
    try { st = fs.statSync(p); } catch (_) { res.writeHead(404); return res.end(); }
    const size = st.size;
    const type = MIME[path.extname(p).toLowerCase()] || 'application/octet-stream';
    const range = req.headers.range;
    if (range) {
      const m = /bytes=(\d*)-(\d*)/.exec(range);
      let start = m && m[1] ? parseInt(m[1], 10) : 0;
      let end = m && m[2] ? parseInt(m[2], 10) : size - 1;
      if (!m || !m[1] && m[2]) { start = size - parseInt(m[2], 10); end = size - 1; }
      if (start >= size || start > end) { res.writeHead(416, { 'Content-Range': `bytes */${size}` }); return res.end(); }
      end = Math.min(end, size - 1);
      res.writeHead(206, {
        'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1,
        'Content-Range': `bytes ${start}-${end}/${size}`,
      });
      if (req.method === 'HEAD') return res.end();
      const rs = fs.createReadStream(p, { start, end, highWaterMark: 1024 * 1024 });
      rs.pipe(res);
      res.on('close', () => rs.destroy());
    } else {
      res.writeHead(200, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Length': size });
      if (req.method === 'HEAD') return res.end();
      const rs = fs.createReadStream(p, { highWaterMark: 1024 * 1024 });
      rs.pipe(res);
      res.on('close', () => rs.destroy());
    }
  }

  async serveStream(req, res, q) {
    const id = q.get('id');
    const job = this.jobs && this.jobs.get(id);
    if (!job) { res.writeHead(404); return res.end(); }
    // Chromium peut rouvrir la même URL : on coupe l'ancien process
    if (job.proc) { try { job.proc.kill('SIGKILL'); } catch (_) { } }
    const enc = job.plan.vcodec === 'enc' ? (job.encoder || await detectEncoder()) : 'libx264';
    // tentatives successives : GPU complet -> sans décodage matériel -> tout CPU
    const attempts = [];
    if (job.plan.vcodec === 'enc') {
      if (!job.noHw) attempts.push({ hw: true, enc });
      attempts.push({ hw: false, enc });
      if (enc !== 'libx264') attempts.push({ hw: false, enc: 'libx264' });
    } else attempts.push({ hw: false, enc });

    res.writeHead(200, { 'Content-Type': 'video/mp4', 'Cache-Control': 'no-store', 'Connection': 'close' });
    let closed = false;
    const onClose = () => { closed = true; if (job.proc) { try { job.proc.kill('SIGKILL'); } catch (_) { } } };
    res.on('close', onClose);
    req.on('close', () => { if (!res.writableEnded) onClose(); });

    const tryOne = (i) => {
      if (closed) return;
      const a = attempts[i];
      const args = buildStreamArgs(job.info, job.plan, job.ss, a.enc, a.hw);
      const proc = spawn(FFMPEG, args, { ...SPAWN_OPTS, stdio: ['ignore', 'pipe', 'pipe'] });
      job.proc = proc;
      let err = '';
      let sent = false;
      proc.stderr.on('data', d => { err += d; if (err.length > 8000) err = err.slice(-8000); });
      proc.stdout.on('data', chunk => {
        sent = true;
        if (!res.write(chunk)) { proc.stdout.pause(); res.once('drain', () => proc.stdout.resume()); }
      });
      proc.on('error', e => { err += String(e); });
      proc.on('close', code => {
        if (closed) return;
        if (!sent && code !== 0 && i + 1 < attempts.length) {
          // on retient ce qui ne marche pas pour les prochains seeks
          if (a.hw) job.noHw = true;
          if (a.enc !== attempts[i + 1].enc) { job.encoder = attempts[i + 1].enc; encoderPromise = Promise.resolve(job.encoder); }
          return tryOne(i + 1);
        }
        job.lastError = !sent && code ? err.trim() : '';
        res.end();
      });
    };
    tryOne(0);
  }

  serveThumb(req, res, p, ss, w, cover) {
    const args = ['-hide_banner', '-loglevel', 'error', '-nostdin'];
    if (!cover) {
      args.push('-skip_frame', 'nokey', '-noaccurate_seek');
      if (ss > 0) args.push('-ss', ss.toFixed(2));
    }
    args.push('-i', p, '-map', '0:v:0', '-frames:v', '1', '-an', '-sn',
      '-vf', `scale=${Math.round(w)}:-2:flags=fast_bilinear`, '-f', 'image2pipe', '-c:v', 'mjpeg', '-q:v', '5', 'pipe:1');
    const proc = spawn(FFMPEG, args, { ...SPAWN_OPTS, stdio: ['ignore', 'pipe', 'ignore'] });
    const chunks = [];
    proc.stdout.on('data', c => chunks.push(c));
    const kill = () => { try { proc.kill('SIGKILL'); } catch (_) { } };
    req.on('close', () => { if (!res.writableEnded) kill(); });
    const timer = setTimeout(kill, 15000);
    proc.on('close', () => {
      clearTimeout(timer);
      if (res.writableEnded || res.destroyed) return;
      const buf = Buffer.concat(chunks);
      if (!buf.length) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Content-Length': buf.length, 'Cache-Control': 'max-age=3600' });
      res.end(buf);
    });
  }

  // Prépare une session de lecture et renvoie l'URL que le <video> doit charger
  async open(file, opts = {}) {
    const info = await probe(file);
    const plan = makePlan(info, this.caps, opts);
    return this.prepare(info, plan, opts.ss || 0);
  }

  async prepare(info, plan, ss) {
    this.stopAll();
    if (plan.mode === 'direct') {
      return { info, plan, offset: 0, seekable: true, url: this.url('file', { p: info.path }) };
    }
    let offset = Math.max(0, Math.min(ss, Math.max(0, info.duration - 1)));
    if (plan.vcodec === 'copy' && offset > 0) {
      const kf = await keyframeBefore(info, offset);
      offset = kf;
    }
    // copie : ffmpeg recule le seek de ~0,13 s (heuristique B-frames) -> on vise juste après l'image clé
    const ssArg = plan.vcodec === 'copy' && offset > 0 ? offset + 0.15 : offset;
    const id = crypto.randomBytes(6).toString('hex');
    this.jobs = this.jobs || new Map();
    this.jobs.set(id, { info, plan, ss: ssArg, proc: null });
    const enc = plan.vcodec === 'enc' ? await detectEncoder() : null;
    return {
      info, plan, offset, seekable: false, id,
      encoder: enc, encoderLabel: enc ? ENCODER_LABEL[enc] || enc : null,
      url: this.url('stream', { id }),
    };
  }

  lastError(id) {
    const j = this.jobs && this.jobs.get(id);
    return j ? j.lastError || '' : '';
  }

  stopAll() {
    if (!this.jobs) return;
    for (const [, j] of this.jobs) { if (j.proc) { try { j.proc.kill('SIGKILL'); } catch (_) { } } }
    this.jobs.clear();
  }

  thumbUrl(file, ss, w = 320) { return this.url('thumb', { p: file, ss: ss.toFixed(2), w }); }

  async saveThumb(file, dest, info) {
    try {
      const args = ['-hide_banner', '-loglevel', 'error', '-nostdin'];
      if (info && !info.audioOnly) {
        const at = info.duration > 0 ? Math.min(info.duration * 0.12, 240) : 5;
        args.push('-skip_frame', 'nokey', '-noaccurate_seek', '-ss', at.toFixed(2));
      } else if (!info || !info.cover) return false;
      args.push('-i', file, '-map', '0:v:0', '-frames:v', '1', '-vf', 'scale=480:-2', '-q:v', '4', '-y', dest);
      await run(FFMPEG, args, { timeout: 20000 });
      return fs.existsSync(dest);
    } catch (_) { return false; }
  }

  shutdown() {
    this.stopAll();
    try { this.server && this.server.close(); } catch (_) { }
  }
}

module.exports = { Engine, probe, makePlan, buildStreamArgs, keyframeBefore, extractSubtitle, loadExternalSubtitle, detectEncoder, setBinDir, ENCODER_LABEL };
