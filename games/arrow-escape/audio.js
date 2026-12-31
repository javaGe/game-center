(function (root) {
  const HUB_PREFS_KEY = "dayu_game_center_prefs_v1";
  const PENTATONIC_HZ = [392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

  class ArrowAudio {
    constructor() {
      this.ctx = null;
      this.soundEnabled = true;
      this.hapticEnabled = true;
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
      return this.ctx;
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
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, opts.slideTo), startTime + duration);
      }

      const peak = opts.gain || 0.14;
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(peak, startTime + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + duration + 0.02);
    }

    playEscape(comboStep, feverActive) {
      const idx = Math.max(0, Math.min(PENTATONIC_HZ.length - 1, (comboStep || 1) - 1));
      const baseFreq = PENTATONIC_HZ[idx] * (feverActive ? 1.12 : 1.0);
      this.playTone(baseFreq, 0.17, { type: "triangle", gain: 0.15, slideTo: baseFreq * 1.24 });
      this.playTone(baseFreq * 1.5, 0.14, { type: "sine", gain: 0.08, delay: 0.03 });
      this.vibrate(12);
    }

    playBombDefuse() {
      this.playTone(587.33, 0.12, { type: "triangle", gain: 0.14 });
      this.playTone(880, 0.15, { type: "sine", gain: 0.13, delay: 0.05 });
      this.playTone(1318.51, 0.22, { type: "sine", gain: 0.11, delay: 0.1, slideTo: 1567.98 });
      this.vibrate([14, 16, 20]);
    }

    playBombTick(stepsLeft) {
      const urgent = stepsLeft <= 1;
      const freq = urgent ? 1046.5 : 830;
      this.playTone(freq, 0.08, { type: "square", gain: urgent ? 0.07 : 0.045, slideTo: freq * 0.82 });
      if (urgent) {
        this.playTone(freq * 1.25, 0.08, { type: "square", gain: 0.06, delay: 0.09 });
      }
    }

    playBombExplode() {
      const ctx = this.ensureContext();
      if (ctx) {
        const duration = 0.36;
        const bufferSize = Math.floor(ctx.sampleRate * duration);
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i += 1) {
          data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.8);
        }
        const noise = ctx.createBufferSource();
        noise.buffer = buffer;
        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(680, ctx.currentTime);
        filter.frequency.exponentialRampToValueAtTime(90, ctx.currentTime + duration);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.24, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
        noise.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        noise.start();
      }
      this.playTone(130, 0.34, { type: "sawtooth", gain: 0.18, slideTo: 42 });
      this.vibrate([40, 28, 65]);
    }

    playShatter() {
      this.playTone(980, 0.11, { type: "sawtooth", gain: 0.12, slideTo: 320 });
      this.playTone(1480, 0.16, { type: "triangle", gain: 0.11, delay: 0.04, slideTo: 2100 });
      this.vibrate([18, 16, 26]);
    }

    playHeal() {
      [440, 554.37, 659.25, 880].forEach((freq, idx) => {
        this.playTone(freq, 0.2, { type: "sine", gain: 0.11, delay: idx * 0.05 });
      });
      this.vibrate([12, 18, 14]);
    }

    playTimerUrgent() {
      this.playTone(698.46, 0.055, { type: "triangle", gain: 0.05 });
    }

    playClick() {
      this.playTone(620, 0.045, { type: "sine", gain: 0.06, slideTo: 760 });
      this.vibrate(8);
    }

    playBlocked() {
      this.playTone(175, 0.14, { type: "sawtooth", gain: 0.11, slideTo: 92 });
      this.playTone(125, 0.12, { type: "triangle", gain: 0.1, delay: 0.035, slideTo: 78 });
      this.vibrate([22, 24, 18]);
    }

    playIceCrack(shattered) {
      if (shattered) {
        this.playTone(1280, 0.12, { type: "sine", gain: 0.11, slideTo: 1840 });
        this.playTone(1680, 0.16, { type: "triangle", gain: 0.09, delay: 0.045, slideTo: 2240 });
        this.vibrate([10, 14, 10]);
      } else {
        this.playTone(960, 0.08, { type: "triangle", gain: 0.07, slideTo: 740 });
      }
    }

    playUnlock() {
      this.playTone(659.25, 0.12, { type: "triangle", gain: 0.13 });
      this.playTone(987.77, 0.18, { type: "sine", gain: 0.12, delay: 0.065 });
      this.playTone(1318.51, 0.22, { type: "sine", gain: 0.1, delay: 0.12 });
      this.vibrate([12, 16, 16]);
    }

    playFeverStart() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        this.playTone(freq, 0.26, { type: "triangle", gain: 0.12, delay: idx * 0.055 });
      });
      this.vibrate([16, 20, 24]);
    }

    playHint() {
      this.playTone(740, 0.12, { type: "sine", gain: 0.09 });
      this.playTone(988, 0.16, { type: "sine", gain: 0.08, delay: 0.07 });
      this.vibrate(10);
    }

    playWin() {
      const chord = [523.25, 659.25, 783.99, 1046.5, 1318.51];
      chord.forEach((freq, idx) => {
        this.playTone(freq, 0.34, { type: "triangle", gain: 0.13, delay: idx * 0.07 });
      });
      this.vibrate([18, 25, 22, 25, 34]);
    }

    playLose() {
      this.playTone(330, 0.18, { type: "triangle", gain: 0.12, slideTo: 245 });
      this.playTone(233, 0.28, { type: "sawtooth", gain: 0.08, delay: 0.12, slideTo: 155 });
      this.vibrate([35, 30, 45]);
    }
  }

  root.ArrowAudio = ArrowAudio;
})(typeof window !== "undefined" ? window : globalThis);
