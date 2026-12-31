/* ============================================================
   广东麻将 — 拟真麻将音效（Web Audio）+ 粤语/普通话人声报牌引擎
   ============================================================ */

(function (global) {
  "use strict";

  class GDMJAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.noiseBuffer = null;
      this.soundEnabled = true;
      this.hapticEnabled = true;
      this.voiceLang = "yue"; // "yue" 粤语 | "zh" 普通话 | "off" 关闭人声
      this._idleTimer = null;
      this._voiceCache = new Map();
      this._voicePending = new Map();
      this._currentVoiceSource = null;
      this._currentHtmlAudio = null;
    }

    unlock() {
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.setValueAtTime(-16, this.ctx.currentTime);
        comp.knee.setValueAtTime(14, this.ctx.currentTime);
        comp.ratio.setValueAtTime(5, this.ctx.currentTime);
        comp.attack.setValueAtTime(0.003, this.ctx.currentTime);
        comp.release.setValueAtTime(0.14, this.ctx.currentTime);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.9, this.ctx.currentTime);
        gain.connect(comp);
        comp.connect(this.ctx.destination);
        this.master = gain;
        this._buildNoiseBuffer();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      this._scheduleIdleSuspend();
    }

    _scheduleIdleSuspend() {
      if (this._idleTimer) clearTimeout(this._idleTimer);
      this._idleTimer = setTimeout(() => {
        if (this.ctx && this.ctx.state === "running") {
          this.ctx.suspend().catch(() => {});
        }
      }, 9000);
    }

    _buildNoiseBuffer() {
      if (!this.ctx) return;
      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * 0.5);
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }

    vibrate(pattern) {
      if (!this.hapticEnabled) return;
      if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
        try {
          navigator.vibrate(pattern);
        } catch (_) {}
      }
    }

    _ready() {
      if (!this.soundEnabled) return false;
      this.unlock();
      return Boolean(this.ctx && this.master);
    }

    _tone(freq, dur, opts) {
      if (!this._ready()) return;
      const o = opts || {};
      const now = this.ctx.currentTime + (o.delay || 0);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = o.type || "triangle";
      osc.frequency.setValueAtTime(freq, now);
      if (o.endFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.endFreq), now + dur);
      }
      const peak = o.gain != null ? o.gain : 0.16;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + (o.attack || 0.008));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }

    _noise(dur, opts) {
      if (!this._ready() || !this.noiseBuffer) return;
      const o = opts || {};
      const now = this.ctx.currentTime + (o.delay || 0);
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = o.filterType || "bandpass";
      filter.frequency.setValueAtTime(o.freq || 1800, now);
      filter.Q.setValueAtTime(o.q || 1.8, now);

      const gain = this.ctx.createGain();
      const peak = o.gain != null ? o.gain : 0.18;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      src.start(now);
      src.stop(now + dur + 0.02);
    }

    /* ---------- 麻将牌物理拟真音效 ---------- */
    playClick() {
      this._tone(680, 0.055, { type: "sine", gain: 0.09, endFreq: 520 });
    }

    playSelect() {
      this._noise(0.032, { freq: 3400, q: 3.2, gain: 0.13 });
      this._tone(1320, 0.035, { type: "triangle", gain: 0.07, endFreq: 980 });
      this.vibrate(8);
    }

    playDraw() {
      this._noise(0.05, { freq: 2100, q: 1.5, gain: 0.11 });
      this._tone(520, 0.05, { type: "sine", gain: 0.05, delay: 0.02, endFreq: 420 });
    }

    playDiscard() {
      // 清脆瓷牌落桌「啪」声
      this._noise(0.048, { freq: 2600, q: 2.4, gain: 0.28 });
      this._noise(0.038, { freq: 880, q: 1.2, gain: 0.22 });
      this._tone(1850, 0.036, { type: "triangle", gain: 0.12, endFreq: 680 });
      this._tone(320, 0.06, { type: "sine", gain: 0.14, endFreq: 130 });
      this.vibrate(12);
    }

    playShuffle() {
      for (let i = 0; i < 9; i++) {
        const d = i * 0.048;
        this._noise(0.036, {
          delay: d,
          freq: 2200 + (i % 3) * 480,
          q: 2.5,
          gain: 0.14,
        });
        this._tone(1400 + (i % 4) * 180, 0.03, {
          delay: d,
          type: "triangle",
          gain: 0.055,
          endFreq: 900,
        });
      }
    }

    playChi() {
      this.playDiscard();
      this._tone(523.25, 0.11, { type: "triangle", gain: 0.14, delay: 0.03 });
      this._tone(659.25, 0.14, { type: "triangle", gain: 0.15, delay: 0.11 });
      this.vibrate([16, 20, 16]);
    }

    playPeng() {
      this.playDiscard();
      this._noise(0.055, { delay: 0.05, freq: 2800, q: 2.6, gain: 0.24 });
      this._tone(587.33, 0.12, { type: "triangle", gain: 0.17, delay: 0.03 });
      this._tone(783.99, 0.16, { type: "triangle", gain: 0.18, delay: 0.1 });
      this.vibrate([22, 24, 22]);
    }

    playGang() {
      this.playDiscard();
      this._noise(0.06, { delay: 0.05, freq: 2400, q: 2.2, gain: 0.26 });
      this._noise(0.06, { delay: 0.11, freq: 3100, q: 2.8, gain: 0.26 });
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        this._tone(n, 0.18, { type: "triangle", gain: 0.17, delay: idx * 0.06 });
      });
      this.vibrate([28, 30, 42]);
    }

    playHu(isBig) {
      // 岭南五声喜庆铜锣 + 礼乐和弦
      this._tone(165, 0.55, { type: "sawtooth", gain: 0.16, endFreq: 112 });
      this._noise(0.24, { freq: 1400, q: 0.9, gain: 0.2 });
      const scale = isBig
        ? [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1318.5]
        : [523.25, 659.25, 783.99, 1046.5];
      scale.forEach((n, idx) => {
        this._tone(n, 0.34, {
          type: idx === scale.length - 1 ? "sine" : "triangle",
          gain: isBig ? 0.18 : 0.16,
          delay: 0.05 + idx * 0.065,
        });
      });
      this.vibrate(isBig ? [45, 35, 55, 35, 75] : [35, 30, 50]);
    }

    playHorseFlip(isHit) {
      this._noise(0.036, { freq: 2900, q: 2.5, gain: 0.16 });
      if (isHit) {
        this._tone(880, 0.14, { type: "sine", gain: 0.17, delay: 0.03 });
        this._tone(1318.5, 0.24, { type: "triangle", gain: 0.18, delay: 0.09 });
        this.vibrate([18, 22, 28]);
      } else {
        this._tone(420, 0.09, { type: "sine", gain: 0.08, delay: 0.02, endFreq: 340 });
      }
    }

    playCoins() {
      for (let i = 0; i < 6; i++) {
        this._tone(1760 + i * 165, 0.11, {
          type: "sine",
          gain: 0.1,
          delay: i * 0.048,
        });
      }
    }

    playTick() {
      this._tone(920, 0.045, { type: "sine", gain: 0.08, endFreq: 760 });
    }

    /* ---------- 粤语 / 普通话真人感报牌与动作语音 ---------- */
    _voiceUrl(lang, key) {
      return `sfx/${lang}/${key}.mp3?v=1.0`;
    }

    preloadCommon() {
      if (this.voiceLang === "off") return;
      const keys = ["peng", "gang", "hu", "zimo", "chi", "kaima"];
      keys.forEach((k) => this._loadVoiceBuffer(this.voiceLang, k));
    }

    _loadVoiceBuffer(lang, key) {
      const cacheKey = `${lang}:${key}`;
      if (this._voiceCache.has(cacheKey)) {
        return Promise.resolve(this._voiceCache.get(cacheKey));
      }
      if (this._voicePending.has(cacheKey)) {
        return this._voicePending.get(cacheKey);
      }
      const url = this._voiceUrl(lang, key);
      const p = fetch(url)
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.arrayBuffer();
        })
        .then((buf) => {
          if (!this.ctx) this.unlock();
          if (!this.ctx) return null;
          return this.ctx.decodeAudioData(buf.slice(0));
        })
        .then((decoded) => {
          if (decoded) this._voiceCache.set(cacheKey, decoded);
          this._voicePending.delete(cacheKey);
          return decoded;
        })
        .catch(() => {
          this._voicePending.delete(cacheKey);
          return null;
        });
      this._voicePending.set(cacheKey, p);
      return p;
    }

    playVoice(key, opts) {
      if (!this.soundEnabled || this.voiceLang === "off" || !key) return;
      const o = opts || {};
      const lang = o.lang || this.voiceLang;
      const rate = o.rate || 1.0;
      const vol = o.volume != null ? o.volume : 1.0;
      this.unlock();

      const cacheKey = `${lang}:${key}`;
      const playDecoded = (buffer) => {
        if (!buffer || !this.ctx || !this.master || !this.soundEnabled) return;
        try {
          if (o.interrupt && this._currentVoiceSource) {
            try {
              this._currentVoiceSource.stop();
            } catch (_) {}
          }
          const src = this.ctx.createBufferSource();
          src.buffer = buffer;
          src.playbackRate.setValueAtTime(rate, this.ctx.currentTime);
          const g = this.ctx.createGain();
          g.gain.setValueAtTime(vol, this.ctx.currentTime);
          src.connect(g);
          g.connect(this.master);
          src.start(0);
          this._currentVoiceSource = src;
          this._scheduleIdleSuspend();
        } catch (_) {}
      };

      if (this._voiceCache.has(cacheKey)) {
        playDecoded(this._voiceCache.get(cacheKey));
        return;
      }

      this._loadVoiceBuffer(lang, key).then((decoded) => {
        if (decoded) {
          playDecoded(decoded);
        } else if (typeof Audio !== "undefined") {
          // Fallback to HTMLAudioElement (e.g. file:// local preview)
          try {
            if (o.interrupt && this._currentHtmlAudio) {
              this._currentHtmlAudio.pause();
            }
            const a = new Audio(this._voiceUrl(lang, key));
            a.volume = Math.min(1, vol);
            a.playbackRate = rate;
            a.play().catch(() => {});
            this._currentHtmlAudio = a;
          } catch (_) {}
        }
      });
    }

    playTileVoice(tileCode, seatIndex) {
      // Slight pitch/rate variation by seat so 4 players sound distinct!
      const rates = [1.02, 0.94, 1.07, 0.97];
      this.playVoice(tileCode, {
        rate: rates[(seatIndex || 0) % 4],
        volume: 0.96,
        interrupt: true,
      });
    }

    playActionVoice(actionKey, seatIndex) {
      const rates = [1.0, 0.95, 1.05, 0.98];
      this.playVoice(actionKey, {
        rate: rates[(seatIndex || 0) % 4],
        volume: 1.0,
        interrupt: true,
      });
    }
  }

  global.GDMJAudio = GDMJAudio;
})(typeof window !== "undefined" ? window : globalThis);
