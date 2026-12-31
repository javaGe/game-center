/* ============================================================
   欢乐斗地主 — Web Audio 合成音效与触觉震动引擎（零外部音频依赖）
   ============================================================ */

(function (global) {
  "use strict";

  class DDZAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.noiseBuffer = null;
      this.soundEnabled = true;
      this.hapticEnabled = true;
      this._idleTimer = null;
    }

    unlock() {
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.setValueAtTime(-16, this.ctx.currentTime);
        comp.knee.setValueAtTime(16, this.ctx.currentTime);
        comp.ratio.setValueAtTime(6, this.ctx.currentTime);
        comp.attack.setValueAtTime(0.004, this.ctx.currentTime);
        comp.release.setValueAtTime(0.16, this.ctx.currentTime);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.86, this.ctx.currentTime);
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
      }, 5000);
    }

    _buildNoiseBuffer() {
      if (!this.ctx) return;
      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * 0.7);
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }

    vibrate(pattern) {
      if (!this.hapticEnabled) return;
      if (navigator && typeof navigator.vibrate === "function") {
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
      const g = this.ctx.createGain();
      osc.type = o.type || "triangle";
      osc.frequency.setValueAtTime(freq, now);
      if (o.endFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.endFreq), now + dur);
      }
      const peak = o.gain || 0.16;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(peak, now + (o.attack || 0.008));
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(g);
      g.connect(this.master);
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
      filter.frequency.setValueAtTime(o.freq || 1600, now);
      if (o.endFreq) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(80, o.endFreq), now + dur);
      }
      filter.Q.setValueAtTime(o.q || 1.2, now);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(o.gain || 0.14, now + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.master);
      src.start(now);
      src.stop(now + dur + 0.02);
    }

    click() {
      this._tone(620, 0.055, { type: "sine", endFreq: 420, gain: 0.1 });
      this.vibrate(8);
    }

    selectCard(selected) {
      this._tone(selected ? 760 : 510, 0.045, {
        type: "triangle",
        endFreq: selected ? 920 : 410,
        gain: 0.09,
      });
      this.vibrate(6);
    }

    dealBurst() {
      for (let i = 0; i < 6; i++) {
        this._noise(0.045, { delay: i * 0.048, freq: 2100 + i * 160, gain: 0.08 });
      }
    }

    bid(accepted) {
      if (accepted) {
        this._tone(523.25, 0.11, { type: "triangle", gain: 0.16 });
        this._tone(659.25, 0.14, { type: "triangle", delay: 0.08, gain: 0.18 });
        this.vibrate(18);
      } else {
        this._tone(340, 0.1, { type: "sine", endFreq: 260, gain: 0.1 });
      }
    }

    doubleUp(mult) {
      const notes = mult >= 4 ? [523.25, 659.25, 783.99, 1046.5] : [523.25, 659.25, 783.99];
      notes.forEach((f, idx) => {
        this._tone(f, 0.14, { delay: idx * 0.055, type: "triangle", gain: 0.16 });
      });
      this.vibrate([14, 24, 18]);
    }

    pass() {
      this._tone(270, 0.11, { type: "sine", endFreq: 195, gain: 0.1 });
    }

    playHand(handType) {
      // 落牌纸面清脆声
      this._noise(0.06, { freq: 1900, endFreq: 900, gain: 0.13 });
      if (handType === "ROCKET") {
        this._noise(0.55, { filterType: "lowpass", freq: 1100, endFreq: 120, gain: 0.34 });
        this._tone(160, 0.52, { type: "sawtooth", endFreq: 42, gain: 0.28 });
        [587.33, 880, 1174.66].forEach((f, i) => {
          this._tone(f, 0.2, { delay: 0.04 + i * 0.06, type: "triangle", gain: 0.16 });
        });
        this.vibrate([45, 30, 80]);
        return;
      }
      if (handType === "BOMB") {
        this._noise(0.42, { filterType: "lowpass", freq: 860, endFreq: 110, gain: 0.3 });
        this._tone(130, 0.38, { type: "sawtooth", endFreq: 38, gain: 0.24 });
        this.vibrate([35, 25, 55]);
        return;
      }
      if (
        handType === "AIRPLANE" ||
        handType === "AIRPLANE_SINGLE" ||
        handType === "AIRPLANE_PAIR"
      ) {
        this._noise(0.45, { filterType: "bandpass", freq: 520, endFreq: 2400, q: 2.2, gain: 0.18 });
        this._tone(320, 0.36, { type: "sawtooth", endFreq: 760, gain: 0.11 });
        this.vibrate([20, 20, 30]);
        return;
      }
      if (handType === "STRAIGHT" || handType === "DOUBLE_STRAIGHT") {
        [440, 523.25, 659.25, 783.99, 987.77].forEach((f, i) => {
          this._tone(f, 0.09, { delay: i * 0.045, type: "triangle", gain: 0.13 });
        });
        this.vibrate(22);
        return;
      }
      // 普通牌型：清脆拍桌
      this._tone(390, 0.075, { type: "triangle", endFreq: 240, gain: 0.14 });
      this.vibrate(12);
    }

    alarm() {
      this._tone(880, 0.09, { type: "square", gain: 0.07 });
      this._tone(1046.5, 0.11, { delay: 0.1, type: "square", gain: 0.07 });
    }

    clockTick(urgent) {
      this._tone(urgent ? 1080 : 860, 0.032, { type: "triangle", endFreq: 520, gain: urgent ? 0.1 : 0.06 });
    }

    flipKitty() {
      for (let i = 0; i < 3; i++) {
        this._noise(0.05, { delay: i * 0.065, freq: 2200 + i * 240, gain: 0.09 });
        this._tone(540 + i * 110, 0.06, { delay: i * 0.065, type: "triangle", gain: 0.07 });
      }
    }

    win() {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        this._tone(f, 0.24, { delay: i * 0.08, type: "triangle", gain: 0.17 });
      });
      this.vibrate([25, 35, 35, 35, 60]);
    }

    lose() {
      [440, 392, 349.23, 293.66].forEach((f, i) => {
        this._tone(f, 0.24, { delay: i * 0.11, type: "sine", gain: 0.14 });
      });
      this.vibrate([40, 40, 60]);
    }
  }

  global.DDZAudio = DDZAudio;
})(typeof window !== "undefined" ? window : globalThis);
