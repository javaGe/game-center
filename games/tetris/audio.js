/* ============================================================
   Web Audio 乐器化音乐音效 & 纯英文真人喝彩语音引擎（iOS 低功耗优化版）
   - 温暖马林巴木琴 / 水晶钢片琴 / 深海水滴 / 轻混响空间总线
   - 10 条专业真人配音纯英文阶梯喝彩（Web Audio Buffer 零延迟混音）
   - Voice lines by Aimee Smith (www.aimeesmithva.com), CC-BY 4.0
   - 自动空闲挂起 AudioContext，兼顾愉悦听感与手机低发热
   ============================================================ */

(function (global) {
  const VOICE_VERSION = "2.3";
  const VOICE_MANIFEST = {
    clear: `sfx/clear.mp3?v=${VOICE_VERSION}`,
    ace: `sfx/ace.mp3?v=${VOICE_VERSION}`,
    strike: `sfx/strike.mp3?v=${VOICE_VERSION}`,
    level_up: `sfx/level_up.mp3?v=${VOICE_VERSION}`,
    perfect: `sfx/perfect.mp3?v=${VOICE_VERSION}`,
    new_record: `sfx/new_record.mp3?v=${VOICE_VERSION}`,
    new_high_score: `sfx/new_high_score.mp3?v=${VOICE_VERSION}`,
    you_win: `sfx/you_win.mp3?v=${VOICE_VERSION}`,
    congratulations: `sfx/congratulations.mp3?v=${VOICE_VERSION}`,
    try_again: `sfx/try_again.mp3?v=${VOICE_VERSION}`,
  };

  class SoundFX {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.echoSend = null;
      this.voiceBus = null;
      this.noiseBuffer = null;
      this.soundEnabled = true;
      this.voiceEnabled = true;
      this.hapticEnabled = true;
      this._lastSnapAt = 0;
      this._idleTimer = null;
      this._busyUntil = 0;

      this._voiceBuffers = new Map();
      this._voicePromises = new Map();
      this._preloadStarted = false;
      this._activeVoice = null;
      this._lastVoiceAt = 0;
      this._cheerAlt = 0;
    }

    unlock() {
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.ctx) {
        this.ctx = new AudioCtx();

        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.setValueAtTime(-15, this.ctx.currentTime);
        comp.knee.setValueAtTime(16, this.ctx.currentTime);
        comp.ratio.setValueAtTime(5, this.ctx.currentTime);
        comp.attack.setValueAtTime(0.004, this.ctx.currentTime);
        comp.release.setValueAtTime(0.18, this.ctx.currentTime);

        const master = this.ctx.createGain();
        master.gain.setValueAtTime(0.92, this.ctx.currentTime);
        master.connect(comp);
        comp.connect(this.ctx.destination);
        this.master = master;

        // Lightweight warm studio echo bus (low CPU, silky tail)
        const echoSend = this.ctx.createGain();
        echoSend.gain.setValueAtTime(0.22, this.ctx.currentTime);
        const delay = this.ctx.createDelay(0.4);
        delay.delayTime.setValueAtTime(0.115, this.ctx.currentTime);
        const echoFilter = this.ctx.createBiquadFilter();
        echoFilter.type = "lowpass";
        echoFilter.frequency.setValueAtTime(2400, this.ctx.currentTime);
        const feedback = this.ctx.createGain();
        feedback.gain.setValueAtTime(0.24, this.ctx.currentTime);

        echoSend.connect(delay);
        delay.connect(echoFilter);
        echoFilter.connect(feedback);
        feedback.connect(delay);
        echoFilter.connect(master);
        this.echoSend = echoSend;

        // Dedicated studio voice bus (natural warmth + crisp air above musical chimes)
        const voiceHp = this.ctx.createBiquadFilter();
        voiceHp.type = "highpass";
        voiceHp.frequency.setValueAtTime(95, this.ctx.currentTime);

        const voiceAir = this.ctx.createBiquadFilter();
        voiceAir.type = "highshelf";
        voiceAir.frequency.setValueAtTime(4800, this.ctx.currentTime);
        voiceAir.gain.setValueAtTime(1.8, this.ctx.currentTime);

        const voiceGain = this.ctx.createGain();
        voiceGain.gain.setValueAtTime(0.98, this.ctx.currentTime);

        const voiceEchoTap = this.ctx.createGain();
        voiceEchoTap.gain.setValueAtTime(0.14, this.ctx.currentTime);

        voiceHp.connect(voiceAir);
        voiceAir.connect(voiceGain);
        voiceGain.connect(master);
        voiceGain.connect(voiceEchoTap);
        voiceEchoTap.connect(echoSend);
        this.voiceBus = voiceHp;

        this._buildNoiseBuffer();
      }

      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      this._scheduleIdleSuspend(4200);

      if (!this._preloadStarted && this.voiceEnabled) {
        this._preloadStarted = true;
        this.preloadVoices();
      }
    }

    _scheduleIdleSuspend(minDelayMs = 4200) {
      const nowMs = Date.now();
      const targetMs = nowMs + Math.max(4200, minDelayMs);
      if (targetMs > this._busyUntil) {
        this._busyUntil = targetMs;
      }
      if (this._idleTimer) clearTimeout(this._idleTimer);
      const waitMs = Math.max(4200, this._busyUntil - nowMs);
      this._idleTimer = setTimeout(() => {
        if (this.ctx && this.ctx.state === "running") {
          this.ctx.suspend().catch(() => {});
        }
      }, waitMs);
    }

    suspendNow() {
      if (this._idleTimer) {
        clearTimeout(this._idleTimer);
        this._idleTimer = null;
      }
      this._busyUntil = 0;
      this._stopActiveVoice(0.02);
      if (this.ctx && this.ctx.state === "running") {
        this.ctx.suspend().catch(() => {});
      }
    }

    _buildNoiseBuffer() {
      if (!this.ctx) return;
      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * 0.6);
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }

    preloadVoices() {
      Object.keys(VOICE_MANIFEST).forEach((key) => {
        this._loadVoice(key);
      });
    }

    _loadVoice(key) {
      if (!VOICE_MANIFEST[key] || !this.ctx) return Promise.resolve(null);
      if (this._voiceBuffers.has(key)) {
        return Promise.resolve(this._voiceBuffers.get(key));
      }
      if (this._voicePromises.has(key)) {
        return this._voicePromises.get(key);
      }
      const url = VOICE_MANIFEST[key];
      const promise = fetch(url)
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .then((buf) => {
          if (!buf || !this.ctx) return null;
          return new Promise((resolve) => {
            this.ctx.decodeAudioData(
              buf.slice(0),
              (decoded) => {
                this._voiceBuffers.set(key, decoded);
                resolve(decoded);
              },
              () => resolve(null)
            );
          });
        })
        .catch(() => null);
      this._voicePromises.set(key, promise);
      return promise;
    }

    _stopActiveVoice(fadeSec = 0.04) {
      const active = this._activeVoice;
      if (!active || !this.ctx) return;
      try {
        const now = this.ctx.currentTime;
        active.gain.gain.cancelScheduledValues(now);
        active.gain.gain.setValueAtTime(Math.max(0.0001, active.gain.gain.value), now);
        active.gain.gain.exponentialRampToValueAtTime(0.0001, now + fadeSec);
        active.source.stop(now + fadeSec + 0.015);
      } catch (_) {}
      this._activeVoice = null;
    }

    playVoice(key, priority = 2, { delay = 0, force = false, volume = 0.88, rate = 1.0 } = {}) {
      if (!this.soundEnabled || !this.voiceEnabled) return;
      if (!VOICE_MANIFEST[key]) return;
      this.unlock();
      if (!this.ctx || !this.voiceBus) return;

      const nowMs = performance.now();
      const active = this._activeVoice;
      if (!force) {
        if (active && nowMs < active.endsAt) {
          if (priority <= active.priority) return;
        } else if (nowMs - this._lastVoiceAt < 650 && priority < 3) {
          return;
        }
      }

      const requestedAt = performance.now();
      const startPlayback = (buffer) => {
        if (!buffer || !this.ctx || !this.voiceBus || !this.soundEnabled || !this.voiceEnabled) return;
        // Skip stale voice if network decode took too long
        if (performance.now() - requestedAt > 420 && !force) return;

        if (this._activeVoice && performance.now() < this._activeVoice.endsAt) {
          if (!force && priority <= this._activeVoice.priority) return;
          this._stopActiveVoice(0.035);
        }

        const startAt = this.ctx.currentTime + Math.max(0, delay);
        const src = this.ctx.createBufferSource();
        src.buffer = buffer;
        src.playbackRate.setValueAtTime(rate, startAt);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.0001, startAt);
        gain.gain.linearRampToValueAtTime(volume, startAt + 0.012);

        src.connect(gain);
        gain.connect(this.voiceBus);

        const durMs = (buffer.duration / rate) * 1000 + delay * 1000;
        const voiceEntry = {
          source: src,
          gain,
          priority,
          endsAt: performance.now() + durMs,
        };
        this._activeVoice = voiceEntry;
        this._lastVoiceAt = performance.now();

        src.onended = () => {
          if (this._activeVoice === voiceEntry) {
            this._activeVoice = null;
          }
        };

        src.start(startAt);
        this._scheduleIdleSuspend(durMs + 3500);
      };

      const cached = this._voiceBuffers.get(key);
      if (cached) {
        startPlayback(cached);
      } else {
        this._loadVoice(key).then(startPlayback);
      }
    }

    vibrate(pattern) {
      if (!this.hapticEnabled) return;
      if (navigator && typeof navigator.vibrate === "function") {
        try {
          navigator.vibrate(pattern);
        } catch (_) {}
      }
    }

    // ==================== Musical Synthesis Primitives ====================
    tone(freq, duration, type = "sine", volume = 0.14, delay = 0, freqEnd = null, attack = 0.008, wet = 0) {
      if (!this.soundEnabled) return;
      this.unlock();
      if (!this.ctx || !this.master) return;

      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (freqEnd !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(36, freqEnd), now + duration);
      }

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + Math.min(attack, duration * 0.35));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(this.master);
      if (wet > 0 && this.echoSend) {
        const wetGain = this.ctx.createGain();
        wetGain.gain.setValueAtTime(wet, now);
        gain.connect(wetGain);
        wetGain.connect(this.echoSend);
      }

      osc.start(now);
      osc.stop(now + duration + 0.03);
      this._scheduleIdleSuspend((delay + duration) * 1000 + 3800);
    }

    // Warm wooden marimba / kalimba pluck
    marimba(freq, duration = 0.24, volume = 0.16, delay = 0, wet = 0.32) {
      this.tone(freq, duration, "sine", volume, delay, freq * 1.004, 0.004, wet);
      this.tone(freq * 2, Math.min(0.09, duration * 0.38), "triangle", volume * 0.32, delay, null, 0.003, wet * 0.4);
      this.tone(freq * 3.98, 0.026, "sine", volume * 0.16, delay, null, 0.002, 0);
    }

    // Sparkling crystal bell / ocean celesta
    crystalBell(freq, duration = 0.36, volume = 0.12, delay = 0, wet = 0.55) {
      this.tone(freq, duration, "sine", volume, delay, null, 0.005, wet);
      this.tone(freq * 2, duration * 0.72, "sine", volume * 0.42, delay + 0.004, null, 0.004, wet * 0.7);
      this.tone(freq * 3.01, duration * 0.36, "triangle", volume * 0.14, delay + 0.008, null, 0.003, wet * 0.5);
    }

    // Smooth bubbly water-drop pitch glide
    waterDrop(startFreq, endFreq, duration = 0.095, volume = 0.12, delay = 0) {
      this.tone(startFreq, duration, "sine", volume, delay, endFreq, 0.005, 0.25);
      this.tone(startFreq * 1.5, duration * 0.65, "sine", volume * 0.3, delay + 0.008, endFreq * 1.5, 0.004, 0.15);
    }

    // Soft warm harmonic pad swell for big moments
    warmPad(freqs, duration = 0.55, volume = 0.06, delay = 0) {
      freqs.forEach((f, idx) => {
        this.tone(f, duration, "triangle", volume / Math.sqrt(freqs.length), delay + idx * 0.015, null, 0.055, 0.45);
      });
    }

    noise(duration, filterType = "bandpass", freq = 1800, q = 1.6, volume = 0.08, delay = 0, freqEnd = null) {
      if (!this.soundEnabled) return;
      this.unlock();
      if (!this.ctx || !this.master || !this.noiseBuffer) return;

      const now = this.ctx.currentTime + delay;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(freq, now);
      if (freqEnd !== null) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(80, freqEnd), now + duration);
      }
      filter.Q.setValueAtTime(q, now);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);

      src.start(now);
      src.stop(now + duration + 0.03);
    }

    // ==================== Tactile Gameplay Sound Events ====================
    pickup() {
      this.waterDrop(420, 690, 0.085, 0.12, 0);
      this.vibrate(9);
    }

    snapTick() {
      const nowMs = performance.now();
      if (nowMs - this._lastSnapAt < 48) return;
      this._lastSnapAt = nowMs;
      this.marimba(880, 0.045, 0.045, 0, 0.08);
    }

    place() {
      // Tactile wooden marimba thock + soft warm low body
      this.tone(185, 0.1, "sine", 0.2, 0, 92, 0.004, 0.08);
      this.marimba(392, 0.12, 0.13, 0.004, 0.18);
      this.noise(0.026, "bandpass", 1700, 1.5, 0.026, 0);
      this.vibrate(14);
    }

    invalid() {
      // Gentle polite double wood tap (never harsh)
      this.marimba(246.94, 0.095, 0.11, 0, 0.12);
      this.marimba(196.0, 0.12, 0.1, 0.075, 0.12);
      this.vibrate([12, 22, 12]);
    }

    click() {
      this.waterDrop(560, 780, 0.055, 0.085, 0);
    }

    rotate() {
      this.crystalBell(587.33, 0.12, 0.09, 0, 0.25);
      this.crystalBell(880.0, 0.15, 0.095, 0.042, 0.35);
      this.vibrate(10);
    }

    undo() {
      this.marimba(659.25, 0.12, 0.11, 0, 0.25);
      this.marimba(493.88, 0.15, 0.1, 0.055, 0.3);
      this.vibrate(12);
    }

    refresh() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, i) => {
        this.crystalBell(f, 0.16, 0.085, i * 0.038, 0.4);
      });
      this.noise(0.11, "highpass", 2800, 0.9, 0.025, 0.02, 5200);
      this.vibrate([10, 18, 12]);
    }

    hint() {
      // Magical fairy celesta chord
      const notes = [659.25, 830.61, 987.77, 1318.51];
      notes.forEach((f, i) => {
        this.crystalBell(f, 0.28, 0.09, i * 0.052, 0.55);
      });
      this.vibrate(12);
    }

    iceCrack() {
      // Crisp crystalline shatter
      this.noise(0.11, "bandpass", 3800, 2.8, 0.095, 0, 1900);
      this.crystalBell(1760, 0.14, 0.09, 0.008, 0.45);
      this.crystalBell(2349.32, 0.16, 0.065, 0.032, 0.5);
      this.vibrate(16);
    }

    pearlCollect() {
      // Glistening underwater harp glissando
      this.waterDrop(680, 1180, 0.08, 0.08, 0);
      const notes = [880.0, 1108.73, 1318.51, 1760.0];
      notes.forEach((f, i) => {
        this.crystalBell(f, 0.26, 0.08, i * 0.042, 0.6);
      });
    }

    hammerSmash() {
      // Crisp tactile crystal-wood smash for the hammer tool
      this.tone(180, 0.16, "sine", 0.22, 0, 68, 0.004, 0.12);
      this.noise(0.11, "bandpass", 2800, 1.8, 0.09, 0.005, 1200);
      this.crystalBell(1046.5, 0.2, 0.09, 0.02, 0.45);
      this.crystalBell(1567.98, 0.18, 0.065, 0.055, 0.5);
      this.vibrate([20, 18, 28]);
    }

    clear(linesCount, combo, isColorBonus = false, isAllClearComing = false) {
      // Bright Lydian / Major 9th ascending ladder
      const scale = [
        523.25, 587.33, 659.25, 783.99, 880.0,
        987.77, 1046.5, 1174.66, 1318.51, 1567.98, 1760.0,
      ];
      const baseIdx = Math.min(scale.length - 5, Math.max(0, combo - 1));
      const notes = Math.min(5, linesCount + 2);

      if (linesCount >= 2) {
        this.tone(165, 0.2, "sine", 0.18, 0, 68, 0.005, 0.1);
        this.noise(0.16, "bandpass", 2600, 1.1, 0.055, 0.01, 5400);
        this.warmPad(
          [scale[baseIdx] * 0.5, scale[baseIdx + 2] * 0.5, scale[baseIdx + 3] * 0.5],
          0.42,
          0.075,
          0.02
        );
      } else {
        this.noise(0.09, "highpass", 2800, 0.9, 0.03, 0, 4800);
      }

      for (let i = 0; i < notes; i++) {
        const freq = scale[Math.min(scale.length - 1, baseIdx + i)];
        const delay = i * 0.044;
        this.marimba(freq, 0.26, 0.14, delay, 0.36);
        this.crystalBell(freq * 2, 0.24, 0.055, delay + 0.012, 0.55);
      }

      if (isColorBonus) {
        [1318.51, 1567.98, 2093.0].forEach((f, i) => {
          this.crystalBell(f, 0.24, 0.075, notes * 0.04 + i * 0.036, 0.65);
        });
      }

      // Escalating encouraging cheer voice (skip if All Clear is about to trigger its own grand cheer)
      if (!isAllClearComing) {
        this._triggerClearCheer(linesCount, combo, isColorBonus);
      }

      if (linesCount >= 3) {
        this.vibrate([22, 20, 32, 20, 45]);
      } else if (linesCount === 2) {
        this.vibrate([20, 22, 34]);
      } else {
        this.vibrate(22);
      }
    }

    _triggerClearCheer(linesCount, combo, isColorBonus) {
      this._cheerAlt = (this._cheerAlt + 1) % 2;

      if (linesCount >= 4 || combo >= 6) {
        const clip = this._cheerAlt === 0 ? "new_record" : "perfect";
        this.playVoice(clip, 4, { delay: 0.14, volume: 0.96 });
      } else if (combo === 5 || (linesCount === 3 && combo >= 3)) {
        this.playVoice("perfect", 3, { delay: 0.13, volume: 0.94 });
      } else if (combo === 4) {
        this.playVoice("level_up", 3, { delay: 0.12, volume: 0.92 });
      } else if (linesCount === 3 || combo === 3) {
        const clip = this._cheerAlt === 0 ? "strike" : "level_up";
        this.playVoice(clip, 2, { delay: 0.11, volume: 0.9 });
      } else if (linesCount === 2 || combo === 2 || isColorBonus) {
        const clip = this._cheerAlt === 0 ? "clear" : "ace";
        this.playVoice(clip, 1, { delay: 0.1, volume: 0.88 });
      }
    }

    allClear() {
      // Radiant 2-octave sparkling harp glissando + major-9th fanfare
      const notes = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51, 1567.98, 2093.0];
      notes.forEach((f, idx) => {
        this.marimba(f * 0.5, 0.34, 0.1, idx * 0.042, 0.4);
        this.crystalBell(f, 0.42, 0.1, idx * 0.042 + 0.01, 0.7);
      });
      this.warmPad([523.25, 659.25, 783.99, 1174.66], 0.75, 0.11, 0.06);
      this.noise(0.24, "highpass", 3200, 0.9, 0.055, 0.05, 6500);
      const clip = this._cheerAlt % 2 === 0 ? "perfect" : "congratulations";
      this._cheerAlt++;
      this.playVoice(clip, 4, { delay: 0.16, force: true, volume: 0.96 });
      this.vibrate([25, 30, 25, 30, 55]);
    }

    achievement() {
      const notes = [783.99, 987.77, 1174.66, 1567.98];
      notes.forEach((f, i) => {
        this.crystalBell(f, 0.32, 0.095, i * 0.055, 0.65);
      });
    }

    milestone() {
      const notes = [659.25, 783.99, 1046.5, 1318.51];
      notes.forEach((f, i) => {
        this.marimba(f, 0.24, 0.11, i * 0.05, 0.4);
        this.crystalBell(f * 2, 0.22, 0.05, i * 0.05 + 0.01, 0.55);
      });
      this.playVoice("level_up", 3, { delay: 0.14, volume: 0.92 });
    }

    newHighScore() {
      const notes = [587.33, 783.99, 987.77, 1174.66, 1567.98];
      notes.forEach((f, i) => {
        this.marimba(f * 0.5, 0.26, 0.1, i * 0.048, 0.4);
        this.crystalBell(f, 0.34, 0.09, i * 0.048 + 0.01, 0.65);
      });
      this.playVoice("new_high_score", 4, { delay: 0.14, force: true, volume: 0.95 });
    }

    starPop(starIdx) {
      const chords = [
        [659.25, 987.77],
        [783.99, 1174.66],
        [1046.5, 1318.51, 1567.98],
      ];
      const chord = chords[Math.min(chords.length - 1, starIdx)];
      chord.forEach((f, i) => {
        this.crystalBell(f, 0.32, 0.11, i * 0.025, 0.6);
      });
      this.vibrate(16);
    }

    levelWin(stars = 3) {
      // Uplifting joyful victory melody + warm chord bed + celebration voice
      const melody = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.51];
      const timings = [0, 0.085, 0.17, 0.26, 0.39, 0.48, 0.58];
      melody.forEach((f, idx) => {
        const isLast = idx === melody.length - 1;
        this.marimba(f, isLast ? 0.55 : 0.24, 0.14, timings[idx], 0.45);
        this.crystalBell(f * 2, isLast ? 0.6 : 0.22, 0.055, timings[idx] + 0.012, 0.65);
      });
      this.warmPad([261.63, 392.0, 523.25, 659.25], 0.85, 0.11, 0.25);
      this.noise(0.22, "highpass", 3400, 0.8, 0.045, 0.55, 6800);

      this.playVoice(stars === 3 ? "congratulations" : "you_win", 4, { delay: 0.2, force: true, volume: 0.96 });
      this.vibrate([30, 40, 30, 40, 70]);
    }

    gameOver() {
      // Warm comforting kalimba cadence + encouraging voice
      const notes = [440.0, 392.0, 349.23, 329.63];
      notes.forEach((f, idx) => {
        this.marimba(f, 0.28, 0.12, idx * 0.125, 0.35);
      });
      this.playVoice("try_again", 4, { delay: 0.36, force: true, volume: 0.92 });
      this.vibrate([35, 35, 65]);
    }
  }

  global.SoundFX = SoundFX;
})(window);
