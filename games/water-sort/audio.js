(function (root) {
  "use strict";

  const HUB_PREFS_KEY = "dayu_game_center_prefs_v1";
  const PENTATONIC_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
  const IDLE_SUSPEND_MS = 3000;

  class WaterAudio {
    constructor() {
      this.ctx = null;
      this.noiseBuffer = null;
      this.suspendTimer = null;
      this.soundEnabled = true;
      this.hapticEnabled = true;

      if (typeof document !== "undefined") {
        document.addEventListener("visibilitychange", () => {
          if (document.hidden && this.ctx && this.ctx.state === "running") {
            this.ctx.suspend().catch(() => {});
          }
        });
      }
    }

    initFromPrefs(save) {
      try {
        const raw = localStorage.getItem(HUB_PREFS_KEY);
        const prefs = raw ? JSON.parse(raw) : {};
        if (typeof prefs.soundEnabled === "boolean") {
          this.soundEnabled = prefs.soundEnabled;
        } else if (save && typeof save.soundEnabled === "boolean") {
          this.soundEnabled = save.soundEnabled;
        }
        if (typeof prefs.hapticEnabled === "boolean") {
          this.hapticEnabled = prefs.hapticEnabled;
        } else if (save && typeof save.hapticEnabled === "boolean") {
          this.hapticEnabled = save.hapticEnabled;
        }
      } catch (_) {}
    }

    persistToHubPrefs() {
      try {
        const raw = localStorage.getItem(HUB_PREFS_KEY);
        const prefs = raw ? JSON.parse(raw) : {};
        localStorage.setItem(
          HUB_PREFS_KEY,
          JSON.stringify({
            ...prefs,
            soundEnabled: this.soundEnabled,
            hapticEnabled: this.hapticEnabled,
          })
        );
      } catch (_) {}
    }

    scheduleAutoSuspend() {
      clearTimeout(this.suspendTimer);
      this.suspendTimer = setTimeout(() => {
        if (this.ctx && this.ctx.state === "running") {
          this.ctx.suspend().catch(() => {});
        }
      }, IDLE_SUSPEND_MS);
    }

    ensureContext() {
      if (!this.soundEnabled) return null;
      const AudioCtx = root.AudioContext || root.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      this.scheduleAutoSuspend();
      return this.ctx;
    }

    getNoiseBuffer(ctx) {
      if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
        return this.noiseBuffer;
      }
      const length = Math.floor(ctx.sampleRate * 0.6);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < length; i += 1) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.06 * white) / 1.06;
        data[i] = last * 2.4;
      }
      this.noiseBuffer = buffer;
      return buffer;
    }

    vibrate(pattern) {
      if (!this.hapticEnabled) return;
      try {
        if (navigator && navigator.userActivation && !navigator.userActivation.hasBeenActive) {
          return;
        }
        if (navigator && typeof navigator.vibrate === "function") {
          navigator.vibrate(pattern);
        }
      } catch (_) {}
    }

    playTone(freq, duration, options) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const opts = options || {};
      const startTime = ctx.currentTime + (opts.delay || 0);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = opts.type || "sine";
      osc.frequency.setValueAtTime(freq, startTime);
      if (opts.slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(50, opts.slideTo), startTime + duration);
      }

      const peak = opts.gain || 0.1;
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(peak, startTime + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + duration + 0.02);
    }

    playLift() {
      this.playTone(1080, 0.065, { type: "sine", gain: 0.075, slideTo: 1320 });
      this.playTone(2160, 0.045, { type: "triangle", gain: 0.03, delay: 0.01 });
      this.vibrate(8);
    }

    playDeselect() {
      this.playTone(760, 0.05, { type: "sine", gain: 0.05, slideTo: 620 });
    }

    playPour(amount, fillRatioAfter) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const dur = 0.24 + Math.min(3, amount || 1) * 0.065;
      const now = ctx.currentTime;

      const src = ctx.createBufferSource();
      src.buffer = this.getNoiseBuffer(ctx);
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      const startHz = 520 + (fillRatioAfter || 0.25) * 320;
      const endHz = Math.min(1850, startHz + 520);
      filter.frequency.setValueAtTime(startHz, now);
      filter.frequency.exponentialRampToValueAtTime(endHz, now + dur);
      filter.Q.value = 3.2;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.035);
      gain.gain.setValueAtTime(0.095, now + dur * 0.72);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
      src.stop(now + dur + 0.02);

      const drops = Math.min(4, Math.max(2, (amount || 1) + 1));
      for (let i = 0; i < drops; i += 1) {
        const dDelay = (i / drops) * (dur * 0.78);
        const f0 = 360 + i * 95 + (fillRatioAfter || 0) * 180;
        this.playTone(f0, 0.06, {
          type: "sine",
          gain: 0.048,
          delay: dDelay,
          slideTo: f0 * 1.42,
        });
      }
      this.vibrate(10);
    }

    playSeal(streak) {
      const idx = Math.max(0, Math.min(PENTATONIC_HZ.length - 3, (streak || 1) - 1));
      const rootHz = PENTATONIC_HZ[idx];
      this.playTone(210, 0.075, { type: "triangle", gain: 0.14, slideTo: 520 });
      this.playTone(rootHz, 0.22, { type: "sine", gain: 0.11, delay: 0.045 });
      this.playTone(rootHz * 1.25, 0.24, { type: "triangle", gain: 0.09, delay: 0.095 });
      this.playTone(rootHz * 1.5, 0.28, { type: "sine", gain: 0.1, delay: 0.145 });
      this.vibrate([12, 18, 16]);
    }

    playUnlock() {
      this.playTone(783.99, 0.11, { type: "triangle", gain: 0.11 });
      this.playTone(1046.5, 0.16, { type: "sine", gain: 0.11, delay: 0.055 });
      this.playTone(1567.98, 0.24, { type: "sine", gain: 0.09, delay: 0.11 });
      this.vibrate([14, 16, 18]);
    }

    playReveal() {
      this.playTone(987.77, 0.1, { type: "sine", gain: 0.07, slideTo: 1318.51 });
    }

    playInvalid() {
      this.playTone(220, 0.085, { type: "triangle", gain: 0.08, slideTo: 145 });
      this.vibrate(14);
    }

    playUndo() {
      this.playTone(540, 0.08, { type: "sine", gain: 0.075, slideTo: 390 });
      this.vibrate(8);
    }

    playHint() {
      this.playTone(740, 0.11, { type: "sine", gain: 0.085 });
      this.playTone(1108.73, 0.16, { type: "sine", gain: 0.08, delay: 0.065 });
      this.vibrate(10);
    }

    playAddTube() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        this.playTone(f, 0.18, { type: "triangle", gain: 0.095, delay: idx * 0.045 });
      });
      this.vibrate([12, 16, 16]);
    }

    playDeadlock() {
      this.playTone(311.13, 0.16, { type: "triangle", gain: 0.09, slideTo: 246.94 });
      this.playTone(233.08, 0.22, { type: "triangle", gain: 0.08, delay: 0.12, slideTo: 185 });
      this.vibrate([22, 24, 22]);
    }

    playWin() {
      const chord = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
      chord.forEach((f, idx) => {
        this.playTone(f, 0.34, { type: "triangle", gain: 0.11, delay: idx * 0.065 });
      });
      this.vibrate([16, 22, 18, 22, 28]);
    }

    playClick() {
      this.playTone(640, 0.042, { type: "sine", gain: 0.055, slideTo: 780 });
      this.vibrate(6);
    }
  }

  root.WaterAudio = WaterAudio;
})(typeof window !== "undefined" ? window : globalThis);
