// Lecture des flux convertis par ffmpeg via Media Source Extensions.
// La timeline du <video> = le temps réel du fichier (timestampOffset), le seek hors buffer relance ffmpeg.
(function () {
  const AHEAD = 75;        // secondes gardées en avance
  const BEHIND = 25;       // secondes gardées derrière

  class MseStream {
    constructor(video, { mime, duration, restart, onError, onState }) {
      this.v = video;
      this.mime = mime;
      this.duration = duration;
      this.restart = restart;    // async (t) => { url, offset }
      this.onError = onError || (() => { });
      this.onState = onState || (() => { });
      this.ms = new MediaSource();
      this.sb = null;
      this.ctrl = null;
      this.gen = 0;
      this.closed = false;
      this.seekTimer = null;
      this.eof = false;
      this.segStart = 0;
      this._onSeeking = () => this.handleSeeking();
    }

    static supported(mime) { return !!(window.MediaSource && MediaSource.isTypeSupported(mime)); }

    attach(url, offset, startAt) {
      return new Promise((resolve, reject) => {
        this.ms.addEventListener('sourceopen', () => {
          try {
            this.sb = this.ms.addSourceBuffer(this.mime);
            this.sb.mode = 'segments';
            if (this.duration > 0) this.ms.duration = this.duration;
          } catch (e) { reject(e); return; }
          this.v.addEventListener('seeking', this._onSeeking);
          this.feed(url, offset);
          if (startAt > 0) this.v.currentTime = startAt;
          resolve();
        }, { once: true });
        this.v.src = URL.createObjectURL(this.ms);
      });
    }

    inBuffer(t) {
      const b = this.v.buffered;
      for (let i = 0; i < b.length; i++) if (t >= b.start(i) - 0.05 && t <= b.end(i) - 0.25) return true;
      return false;
    }

    handleSeeking() {
      if (this.closed) return;
      const t = this.v.currentTime;
      if (this.inBuffer(t)) return;
      // les données arrivent déjà depuis ce segment : inutile de relancer ffmpeg
      const b = this.v.buffered;
      const lastEnd = b.length ? b.end(b.length - 1) : this.segStart;
      if (!this.eof && t >= this.segStart - 0.05 && t <= Math.max(lastEnd, this.segStart) + 30) return;
      clearTimeout(this.seekTimer);
      this.seekTimer = setTimeout(() => this.jump(this.v.currentTime), 140);
    }

    async jump(t) {
      if (this.closed) return;
      const gen = ++this.gen;
      if (this.ctrl) this.ctrl.abort();
      this.onState('loading');
      let r;
      try { r = await this.restart(t); } catch (e) { return this.onError(e); }
      if (gen !== this.gen || this.closed) return;
      if (!r || !r.url) return this.onError(new Error('flux indisponible'));
      await this.idle();
      try {
        if (this.ms.readyState === 'open') this.sb.abort();
        const b = this.v.buffered;
        if (b.length) { this.sb.remove(0, Infinity); await this.idle(); }
      } catch (_) { }
      if (gen !== this.gen || this.closed) return;
      this.feed(r.url, r.offset, gen);
    }

    idle() {
      return new Promise(res => {
        if (!this.sb || !this.sb.updating) return res();
        this.sb.addEventListener('updateend', () => res(), { once: true });
      });
    }

    async append(chunk, gen) {
      for (let tries = 0; tries < 400; tries++) {
        if (gen !== this.gen || this.closed) return false;
        await this.idle();
        try {
          this.sb.appendBuffer(chunk);
          await this.idle();
          return true;
        } catch (e) {
          if (e.name !== 'QuotaExceededError') throw e;
          const ct = this.v.currentTime;
          const b = this.v.buffered;
          if (b.length && b.start(0) < ct - 6) {
            try { this.sb.remove(0, ct - 5); await this.idle(); } catch (_) { }
          } else {
            await new Promise(r => setTimeout(r, 400));
          }
        }
      }
      return false;
    }

    async feed(url, offset, gen = ++this.gen) {
      this.eof = false;
      this.segStart = offset || 0;
      const ctrl = new AbortController();
      this.ctrl = ctrl;
      await this.idle();
      try { this.sb.timestampOffset = offset || 0; } catch (_) { }
      let resp;
      try { resp = await fetch(url, { signal: ctrl.signal, cache: 'no-store' }); }
      catch (e) { if (gen === this.gen && !this.closed && e.name !== 'AbortError') this.onError(e); return; }
      if (!resp.ok || !resp.body) { if (gen === this.gen) this.onError(new Error('HTTP ' + resp.status)); return; }
      const reader = resp.body.getReader();
      let pending = [];
      let pendingSize = 0;
      let total = 0;
      try {
        for (; ;) {
          // contre-pression : on arrête de lire si on a assez d'avance (ffmpeg se met en pause tout seul)
          while (!this.closed && gen === this.gen) {
            const b = this.v.buffered;
            const ct = this.v.currentTime;
            let end = 0;
            for (let i = 0; i < b.length; i++) if (ct >= b.start(i) - 1 && ct <= b.end(i) + 1) end = b.end(i);
            if (end - ct < AHEAD) break;
            if (b.length && b.start(0) < ct - BEHIND - 10) { try { await this.idle(); this.sb.remove(0, ct - BEHIND); await this.idle(); } catch (_) { } }
            await new Promise(r => setTimeout(r, 500));
          }
          if (gen !== this.gen || this.closed) { ctrl.abort(); return; }
          const { done, value } = await reader.read();
          if (done) break;
          pending.push(value); pendingSize += value.length; total += value.length;
          // on regroupe les petits morceaux pour limiter les appendBuffer
          if (pendingSize >= 256 * 1024 || total < 2 * 1024 * 1024) {
            const buf = concat(pending, pendingSize); pending = []; pendingSize = 0;
            if (!(await this.append(buf, gen))) return;
          }
        }
        if (pendingSize) { if (!(await this.append(concat(pending, pendingSize), gen))) return; }
        if (gen !== this.gen || this.closed) return;
        if (total === 0) { this.onError(new Error('ffmpeg n\'a rien produit')); return; }
        this.eof = true;
        await this.idle();
        // fin du fichier atteinte : on ferme le flux pour que 'ended' se déclenche
        if (this.ms.readyState === 'open') { try { this.ms.endOfStream(); } catch (_) { } }
      } catch (e) {
        if (e.name === 'AbortError' || gen !== this.gen || this.closed) return;
        this.onError(e);
      }
    }

    destroy() {
      this.closed = true;
      this.gen++;
      clearTimeout(this.seekTimer);
      if (this.ctrl) this.ctrl.abort();
      this.v.removeEventListener('seeking', this._onSeeking);
      try { if (this.ms.readyState === 'open') this.ms.endOfStream(); } catch (_) { }
    }
  }

  function concat(list, size) {
    if (list.length === 1) return list[0];
    const out = new Uint8Array(size);
    let o = 0;
    for (const c of list) { out.set(c, o); o += c.length; }
    return out;
  }

  window.MseStream = MseStream;
})();
