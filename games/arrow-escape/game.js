(function () {
  "use strict";

  const Engine = window.ArrowEscapeEngine;
  const AudioClass = window.ArrowAudio;
  const SAVE_KEY = "arrow_escape_save_v1";
  const MIS_TAP_TIME_PENALTY = 8;
  const MIS_TAP_ENERGY_PENALTY = 20;
  const HINT_COST = 50;
  const SHATTER_COST = 100;
  const HEAL_COST = 100;
  const HEAL_TIME_BONUS = 20;

  const NEON_PALETTE = [
    { core: "#22d3ee", spine: "#cffafe", glow: "rgba(34, 211, 238, 0.42)", head: "#67e8f9" },
    { core: "#fb7185", spine: "#ffe4e6", glow: "rgba(251, 113, 133, 0.42)", head: "#fda4af" },
    { core: "#34d399", spine: "#d1fae5", glow: "rgba(52, 211, 153, 0.42)", head: "#6ee7b7" },
    { core: "#fbbf24", spine: "#fef3c7", glow: "rgba(251, 191, 36, 0.42)", head: "#fde68a" },
    { core: "#a78bfa", spine: "#ede9fe", glow: "rgba(167, 139, 250, 0.42)", head: "#c4b5fd" },
    { core: "#60a5fa", spine: "#dbeafe", glow: "rgba(96, 165, 250, 0.42)", head: "#93c5fd" },
    { core: "#fb923c", spine: "#ffedd5", glow: "rgba(251, 146, 60, 0.42)", head: "#fdba74" },
    { core: "#a3e635", spine: "#ecfccb", glow: "rgba(163, 230, 53, 0.42)", head: "#bef264" },
  ];

  function loadSave() {
    const defaults = {
      level: 1,
      highestLevel: 1,
      bestScore: 0,
      totalClearedArrows: 0,
      totalStars: 0,
      maxCombo: 1,
      zenStage: 1,
      levelStars: {},
      levelBestProgress: {},
      dailyRecords: {},
      soundEnabled: true,
      hapticEnabled: true,
    };
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      return {
        ...defaults,
        ...parsed,
        levelStars: parsed.levelStars && typeof parsed.levelStars === "object" ? parsed.levelStars : {},
        levelBestProgress: parsed.levelBestProgress && typeof parsed.levelBestProgress === "object" ? parsed.levelBestProgress : {},
        dailyRecords: parsed.dailyRecords && typeof parsed.dailyRecords === "object" ? parsed.dailyRecords : {},
      };
    } catch (_) {
      return defaults;
    }
  }

  function persistSave(save) {
    try {
      const starSum = Object.values(save.levelStars || {}).reduce((acc, s) => acc + (Number(s) || 0), 0);
      save.totalStars = Math.max(starSum, Number(save.totalStars) || 0);
      localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    } catch (_) {}
  }

  function formatClock(seconds) {
    const s = Math.max(0, Math.ceil(seconds));
    const mm = Math.floor(s / 60);
    const ss = s % 60;
    return `${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
  }

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  class ArrowEscapeGame {
    constructor() {
      this.save = loadSave();
      this.audio = new AudioClass();
      this.audio.initFromPrefs(this.save);

      this.dom = {
        shapeChip: document.getElementById("shape-chip"),
        levelSubtitle: document.getElementById("level-subtitle"),
        btnLevels: document.getElementById("btn-levels"),
        btnHelp: document.getElementById("btn-help"),
        btnSound: document.getElementById("btn-sound"),
        btnHaptic: document.getElementById("btn-haptic"),
        modeTabs: Array.from(document.querySelectorAll(".mode-tab")),
        heartsBox: document.getElementById("hearts-box"),
        heartSpans: Array.from(document.querySelectorAll("#hearts-box .heart")),
        timerBox: document.getElementById("timer-box"),
        timerVal: document.getElementById("timer-val"),
        remainVal: document.getElementById("remain-val"),
        comboBox: document.getElementById("combo-box"),
        comboVal: document.getElementById("combo-val"),
        scoreVal: document.getElementById("score-val"),
        boardShell: document.getElementById("board-shell"),
        canvas: document.getElementById("game-canvas"),
        shatterBanner: document.getElementById("shatter-banner"),
        btnCancelShatter: document.getElementById("btn-cancel-shatter"),
        boardToast: document.getElementById("board-toast"),
        btnZoomOut: document.getElementById("btn-zoom-out"),
        btnZoomIn: document.getElementById("btn-zoom-in"),
        btnZoomReset: document.getElementById("btn-zoom-reset"),
        zoomReadout: document.getElementById("zoom-readout"),
        energyPct: document.getElementById("energy-pct"),
        energyFill: document.getElementById("energy-fill"),
        btnHint: document.getElementById("btn-hint"),
        btnShatter: document.getElementById("btn-shatter"),
        btnHeal: document.getElementById("btn-heal"),
        healLabel: document.getElementById("heal-label"),
        btnRetry: document.getElementById("btn-retry"),
        modalWin: document.getElementById("modal-win"),
        winBadge: document.getElementById("win-badge"),
        winTitle: document.getElementById("win-title"),
        winStars: Array.from(document.querySelectorAll("#win-stars .star")),
        winScore: document.getElementById("win-score"),
        winTime: document.getElementById("win-time"),
        winCombo: document.getElementById("win-combo"),
        winMistakes: document.getElementById("win-mistakes"),
        btnWinReplay: document.getElementById("btn-win-replay"),
        btnWinNext: document.getElementById("btn-win-next"),
        modalLose: document.getElementById("modal-lose"),
        loseReasonBadge: document.getElementById("lose-reason-badge"),
        loseTitle: document.getElementById("lose-title"),
        loseSummary: document.getElementById("lose-summary"),
        losePct: document.getElementById("lose-pct"),
        loseBestPct: document.getElementById("lose-best-pct"),
        loseFill: document.getElementById("lose-fill"),
        loseBestPin: document.getElementById("lose-best-pin"),
        btnLoseLevels: document.getElementById("btn-lose-levels"),
        btnLoseRetry: document.getElementById("btn-lose-retry"),
        modalLevels: document.getElementById("modal-levels"),
        btnCloseLevels: document.getElementById("btn-close-levels"),
        levelsMeta: document.getElementById("levels-meta"),
        levelsGrid: document.getElementById("levels-grid"),
        modalHelp: document.getElementById("modal-help"),
        btnCloseHelp: document.getElementById("btn-close-help"),
        btnHelpOk: document.getElementById("btn-help-ok"),
      };

      this.ctx = this.dom.canvas.getContext("2d");
      this.mode = "level";
      this.currentLevel = this.save.level || 1;
      this.zenStage = this.save.zenStage || 1;
      this.puzzle = null;
      this.state = null;
      this.status = "playing"; // playing | won | lost

      this.hearts = 3;
      this.maxHearts = 3;
      this.timeLeft = 0;
      this.timerStarted = false;
      this.lastUrgentSec = -1;
      this.score = 0;
      this.combo = 0;
      this.runMaxCombo = 1;
      this.mistakes = 0;
      this.defusedBombs = 0;
      this.energy = 0;
      this.shatterMode = false;
      this.hintInfo = null; // { arrowId, targetBombId, until }

      // Visual layout & viewport pan/zoom
      this.canvasW = 360;
      this.canvasH = 360;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      this.layout = { cell: 30, originX: 20, originY: 20, boardW: 320, boardH: 320 };
      this.view = { scale: 1, minScale: 1, maxScale: 2.6, tx: 0, ty: 0 };

      // Pointer gesture state
      this.activePointers = new Map();
      this.pressedArrowId = null;
      this.pointerStart = null;
      this.isPanning = false;
      this.didDrag = false;
      this.pinchStartDist = 0;
      this.pinchStartScale = 1;
      this.pinchMidBoard = null;

      // Animation pools
      this.flyingArrows = [];
      this.particles = [];
      this.floatingTexts = [];
      this.recoilEffects = new Map();
      this.blockerFlashes = new Map();
      this.shockwaves = [];
      this.toastTimer = null;
      this.hurtClearTimer = null;
      this.penaltyClearTimer = null;
      this.lastFrameTime = performance.now();

      this.bindEvents();
      this.syncAudioButtons();
      this.resizeCanvas();
      const urlMode = new URLSearchParams(window.location.search).get("mode");
      if (urlMode === "daily") {
        this.startMode("daily");
      } else if (urlMode === "zen") {
        this.startMode("zen", this.zenStage);
      } else {
        this.startMode("level", this.currentLevel);
      }
      this.exposeDebug();
      requestAnimationFrame((ts) => this.loop(ts));
    }

    bindEvents() {
      window.addEventListener("resize", () => this.resizeCanvas());

      this.dom.btnSound.addEventListener("click", () => {
        this.audio.soundEnabled = !this.audio.soundEnabled;
        this.save.soundEnabled = this.audio.soundEnabled;
        this.audio.persistToHubPrefs();
        persistSave(this.save);
        this.syncAudioButtons();
        if (this.audio.soundEnabled) this.audio.playClick();
      });

      this.dom.btnHaptic.addEventListener("click", () => {
        this.audio.hapticEnabled = !this.audio.hapticEnabled;
        this.save.hapticEnabled = this.audio.hapticEnabled;
        this.audio.persistToHubPrefs();
        persistSave(this.save);
        this.syncAudioButtons();
        if (this.audio.hapticEnabled) this.audio.vibrate(12);
      });

      this.dom.modeTabs.forEach((tab) => {
        tab.addEventListener("click", () => {
          const nextMode = tab.dataset.mode;
          if (!nextMode) return;
          this.audio.playClick();
          if (nextMode === "level") {
            this.startMode("level", this.currentLevel);
          } else if (nextMode === "daily") {
            this.startMode("daily");
          } else if (nextMode === "zen") {
            this.startMode("zen", this.zenStage);
          }
        });
      });

      this.dom.btnLevels.addEventListener("click", () => {
        this.audio.playClick();
        this.openLevelsModal();
      });
      this.dom.btnCloseLevels.addEventListener("click", () => this.closeAllModals());
      this.dom.btnHelp.addEventListener("click", () => {
        this.audio.playClick();
        this.closeAllModals();
        this.dom.modalHelp.classList.remove("hidden");
      });
      this.dom.btnCloseHelp.addEventListener("click", () => this.closeAllModals());
      this.dom.btnHelpOk.addEventListener("click", () => this.closeAllModals());

      this.dom.btnHint.addEventListener("click", () => this.useHintSkill());
      this.dom.btnShatter.addEventListener("click", () => this.toggleShatterMode());
      this.dom.btnCancelShatter.addEventListener("click", () => this.setShatterMode(false));
      this.dom.btnHeal.addEventListener("click", () => this.useHealSkill());
      this.dom.btnRetry.addEventListener("click", () => {
        this.audio.playClick();
        this.instantRetry();
      });

      this.dom.btnWinReplay.addEventListener("click", () => {
        this.audio.playClick();
        this.closeAllModals();
        this.instantRetry();
      });
      this.dom.btnWinNext.addEventListener("click", () => {
        this.audio.playClick();
        this.closeAllModals();
        if (this.mode === "level") {
          this.startMode("level", this.currentLevel + 1);
        } else if (this.mode === "zen") {
          this.zenStage += 1;
          this.save.zenStage = this.zenStage;
          persistSave(this.save);
          this.startMode("zen", this.zenStage);
        } else {
          this.startMode("level", this.currentLevel);
        }
      });

      this.dom.btnLoseRetry.addEventListener("click", () => {
        this.audio.playClick();
        this.closeAllModals();
        this.instantRetry();
      });
      this.dom.btnLoseLevels.addEventListener("click", () => {
        this.audio.playClick();
        this.openLevelsModal();
      });

      this.dom.btnZoomIn.addEventListener("click", () => this.stepZoom(0.35));
      this.dom.btnZoomOut.addEventListener("click", () => this.stepZoom(-0.35));
      this.dom.btnZoomReset.addEventListener("click", () => this.resetView());

      // Backdrop click closes informational modals
      [this.dom.modalLevels, this.dom.modalHelp].forEach((backdrop) => {
        backdrop.addEventListener("click", (e) => {
          if (e.target === backdrop) this.closeAllModals();
        });
      });

      // Keyboard shortcuts on desktop
      window.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
          if (this.shatterMode) this.setShatterMode(false);
          else this.closeAllModals();
        } else if (e.key === "r" || e.key === "R") {
          if (this.dom.modalLevels.classList.contains("hidden") && this.dom.modalHelp.classList.contains("hidden")) {
            this.closeAllModals();
            this.instantRetry();
          }
        }
      });

      // Canvas pointer & wheel interactions
      const canvas = this.dom.canvas;
      canvas.addEventListener("pointerdown", (e) => this.onPointerDown(e));
      canvas.addEventListener("pointermove", (e) => this.onPointerMove(e));
      canvas.addEventListener("pointerup", (e) => this.onPointerUp(e));
      canvas.addEventListener("pointercancel", (e) => this.onPointerCancel(e));
      canvas.addEventListener(
        "wheel",
        (e) => {
          e.preventDefault();
          const rect = canvas.getBoundingClientRect();
          const px = e.clientX - rect.left;
          const py = e.clientY - rect.top;
          const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
          this.zoomAt(px, py, this.view.scale * factor);
        },
        { passive: false }
      );
    }

    syncAudioButtons() {
      this.dom.btnSound.textContent = this.audio.soundEnabled ? "🔊" : "🔇";
      this.dom.btnSound.classList.toggle("muted", !this.audio.soundEnabled);
      this.dom.btnHaptic.classList.toggle("muted", !this.audio.hapticEnabled);
    }

    closeAllModals() {
      this.dom.modalWin.classList.add("hidden");
      this.dom.modalLose.classList.add("hidden");
      this.dom.modalLevels.classList.add("hidden");
      this.dom.modalHelp.classList.add("hidden");
    }

    resizeCanvas() {
      const rect = this.dom.boardShell.getBoundingClientRect();
      this.canvasW = Math.max(240, Math.floor(rect.width));
      this.canvasH = Math.max(240, Math.floor(rect.height));
      this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      this.dom.canvas.width = Math.round(this.canvasW * this.dpr);
      this.dom.canvas.height = Math.round(this.canvasH * this.dpr);
      this.computeBoardLayout();
      this.clampView();
    }

    computeBoardLayout() {
      if (!this.puzzle) return;
      const padX = 16;
      const padTop = 18;
      const padBottom = 36; // leaves breathing room for zoom dock
      const availW = Math.max(160, this.canvasW - padX * 2);
      const availH = Math.max(160, this.canvasH - padTop - padBottom);
      const cell = Math.floor(Math.min(availW / this.puzzle.cols, availH / this.puzzle.rows));
      const safeCell = Math.max(14, cell);
      const boardW = safeCell * this.puzzle.cols;
      const boardH = safeCell * this.puzzle.rows;
      this.layout = {
        cell: safeCell,
        boardW,
        boardH,
        originX: Math.round((this.canvasW - boardW) / 2),
        originY: Math.round(padTop + (availH - boardH) / 2),
      };
    }

    resetView() {
      this.view.scale = 1;
      this.view.tx = 0;
      this.view.ty = 0;
      this.updateZoomReadout();
    }

    stepZoom(delta) {
      this.zoomAt(this.canvasW / 2, this.canvasH / 2, this.view.scale + delta);
    }

    zoomAt(screenX, screenY, nextScaleInput) {
      const oldScale = this.view.scale;
      const nextScale = clamp(nextScaleInput, this.view.minScale, this.view.maxScale);
      if (Math.abs(nextScale - oldScale) < 0.001) return;
      const worldX = (screenX - this.view.tx) / oldScale;
      const worldY = (screenY - this.view.ty) / oldScale;
      this.view.scale = nextScale;
      this.view.tx = screenX - worldX * nextScale;
      this.view.ty = screenY - worldY * nextScale;
      this.clampView();
      this.updateZoomReadout();
    }

    clampView() {
      if (this.view.scale <= 1.01) {
        this.view.scale = 1;
        this.view.tx = 0;
        this.view.ty = 0;
        return;
      }
      const scaledW = this.canvasW * this.view.scale;
      const scaledH = this.canvasH * this.view.scale;
      const margin = 48;
      const minTx = this.canvasW - scaledW - margin;
      const maxTx = margin;
      const minTy = this.canvasH - scaledH - margin;
      const maxTy = margin;
      this.view.tx = clamp(this.view.tx, minTx, maxTx);
      this.view.ty = clamp(this.view.ty, minTy, maxTy);
    }

    updateZoomReadout() {
      this.dom.zoomReadout.textContent = `${this.view.scale.toFixed(1)}×`;
    }

    screenToWorld(sx, sy) {
      return {
        x: (sx - this.view.tx) / this.view.scale,
        y: (sy - this.view.ty) / this.view.scale,
      };
    }

    cellCenter(r, c) {
      return {
        x: this.layout.originX + (c + 0.5) * this.layout.cell,
        y: this.layout.originY + (r + 0.5) * this.layout.cell,
      };
    }

    hitTestArrow(worldX, worldY) {
      if (!this.state) return null;
      const { cell, originX, originY } = this.layout;
      const col = Math.floor((worldX - originX) / cell);
      const row = Math.floor((worldY - originY) / cell);

      // Fast exact cell lookup first
      if (row >= 0 && row < this.state.rows && col >= 0 && col < this.state.cols) {
        for (let i = 0; i < this.state.arrows.length; i += 1) {
          const arrow = this.state.arrows[i];
          if (this.state.escapedIds.has(arrow.id)) continue;
          for (let j = 0; j < arrow.cells.length; j += 1) {
            if (arrow.cells[j].r === row && arrow.cells[j].c === col) {
              return arrow.id;
            }
          }
        }
      }

      // Fallback nearest-cell tolerance for sleek thin strokes
      let bestId = null;
      let bestDist = cell * 0.56;
      for (let i = 0; i < this.state.arrows.length; i += 1) {
        const arrow = this.state.arrows[i];
        if (this.state.escapedIds.has(arrow.id)) continue;
        for (let j = 0; j < arrow.cells.length; j += 1) {
          const pt = this.cellCenter(arrow.cells[j].r, arrow.cells[j].c);
          const d = Math.hypot(worldX - pt.x, worldY - pt.y);
          if (d < bestDist) {
            bestDist = d;
            bestId = arrow.id;
          }
        }
      }
      return bestId;
    }

    startMode(mode, levelOrStage) {
      this.mode = mode;
      this.closeAllModals();
      this.dom.modeTabs.forEach((tab) => {
        const active = tab.dataset.mode === mode;
        tab.classList.toggle("active", active);
        tab.setAttribute("aria-selected", active ? "true" : "false");
      });

      let cfg;
      if (mode === "level") {
        this.currentLevel = Math.max(1, levelOrStage || this.currentLevel || 1);
        this.save.level = this.currentLevel;
        persistSave(this.save);
        cfg = Engine.getLevelConfig(this.currentLevel);
      } else if (mode === "daily") {
        cfg = Engine.getDailyConfig(Engine.getTodayKey());
      } else {
        this.zenStage = Math.max(1, levelOrStage || this.zenStage || 1);
        cfg = Engine.getZenConfig(this.zenStage);
      }

      this.puzzle = Engine.generatePuzzle(cfg);
      this.resetRunState();
    }

    instantRetry() {
      if (!this.puzzle) return;
      this.resetRunState();
      this.showToast("已秒速重置棋盘", "normal");
    }

    resetRunState() {
      this.state = Engine.createRuntimeState(this.puzzle);
      this.status = "playing";
      this.maxHearts = this.puzzle.hearts || 3;
      this.hearts = this.maxHearts;
      this.timeLeft = this.puzzle.timeSec || 0;
      this.timerStarted = false;
      this.lastUrgentSec = -1;
      this.score = 0;
      this.combo = 0;
      this.runMaxCombo = 1;
      this.mistakes = 0;
      this.defusedBombs = 0;
      this.energy = this.puzzle.initialEnergy || 0;
      this.hintInfo = null;
      this.pressedArrowId = null;
      this.setShatterMode(false);

      this.flyingArrows = [];
      this.particles = [];
      this.floatingTexts = [];
      this.recoilEffects.clear();
      this.blockerFlashes.clear();
      this.shockwaves = [];
      clearTimeout(this.toastTimer);
      clearTimeout(this.hurtClearTimer);
      clearTimeout(this.penaltyClearTimer);
      this.dom.boardToast.classList.remove("show", "danger", "gold");
      this.dom.heartsBox.classList.remove("hurt");
      this.dom.timerBox.classList.remove("penalty");

      this.computeBoardLayout();
      this.resetView();
      this.updateHeaderMeta();
      this.updateHud();
    }

    updateHeaderMeta() {
      const p = this.puzzle;
      if (!p) return;
      if (this.mode === "level") {
        const prefix = p.isBoss ? `BOSS 第 ${p.level} 关` : `第 ${p.level} 关`;
        this.dom.shapeChip.textContent = `${prefix} · ${p.shapeName}`;
      } else if (this.mode === "daily") {
        this.dom.shapeChip.textContent = `每日 ${p.dateKey.slice(5)} · ${p.shapeName}`;
      } else {
        this.dom.shapeChip.textContent = `深思 #${p.level} · ${p.shapeName}`;
      }
      this.dom.shapeChip.classList.toggle("boss", Boolean(p.isBoss));

      const tags = [`${p.meta.arrowCount} 箭`, `深度 ${p.meta.maxDepth}`];
      if (p.meta.bombCount > 0) tags.push(`💣×${p.meta.bombCount}`);
      if (p.meta.iceCount > 0) tags.push(`❄×${p.meta.iceCount}`);
      if (p.meta.lockCount > 0) tags.push(`🔒×${p.meta.lockCount}`);
      this.dom.levelSubtitle.textContent = tags.join(" · ");
    }

    updateHud() {
      if (!this.state) return;
      const total = this.state.arrows.length;
      const remain = total - this.state.escapedIds.size;

      this.dom.heartSpans.forEach((span, idx) => {
        span.classList.toggle("lost", idx >= this.hearts);
      });

      if (this.puzzle.timeSec > 0) {
        this.dom.timerVal.textContent = formatClock(this.timeLeft);
        const isUrgent = this.timeLeft <= 15 && this.status === "playing";
        this.dom.timerBox.classList.toggle("urgent", isUrgent);
      } else {
        this.dom.timerVal.textContent = "∞ 深思";
        this.dom.timerBox.classList.remove("urgent");
      }

      this.dom.remainVal.textContent = `${remain}/${total}`;
      const displayCombo = Math.max(1, this.combo);
      this.dom.comboVal.textContent = `×${displayCombo}`;
      this.dom.comboBox.classList.toggle("hot", this.combo >= 4);
      this.dom.scoreVal.textContent = String(this.score);

      // Danger border pulse when bomb <= 2 or time <= 15s
      let minBomb = Infinity;
      this.state.bombMap.forEach((left) => {
        if (left < minBomb) minBomb = left;
      });
      const dangerActive =
        this.status === "playing" &&
        !this.shatterMode &&
        (minBomb <= 2 || (this.puzzle.timeSec > 0 && this.timeLeft <= 15));
      this.dom.boardShell.classList.toggle("danger-pulse", dangerActive);

      // Tactical Energy & #8 One Resource Two Uses
      const pct = Math.round(clamp(this.energy, 0, 100));
      this.dom.energyPct.textContent = `${pct}%`;
      this.dom.energyFill.style.width = `${pct}%`;
      this.dom.energyFill.classList.toggle("full", pct >= 100);

      const canAct = this.status === "playing" && remain > 0;
      const hintReady = canAct && pct >= HINT_COST;
      const shatterReady = canAct && pct >= SHATTER_COST;
      const canHealHeart = this.hearts < this.maxHearts;
      const canHealTime = !canHealHeart && this.puzzle.timeSec > 0;
      const healReady = canAct && pct >= HEAL_COST && (canHealHeart || canHealTime);

      this.dom.btnHint.disabled = !hintReady;
      this.dom.btnHint.classList.toggle("ready", hintReady);

      this.dom.btnShatter.disabled = !shatterReady && !this.shatterMode;
      this.dom.btnShatter.classList.toggle("ready-gold", shatterReady);
      this.dom.btnShatter.classList.toggle("active", this.shatterMode);

      this.dom.btnHeal.disabled = !healReady;
      this.dom.btnHeal.classList.toggle("ready-gold", healReady);
      this.dom.healLabel.textContent = canHealHeart ? "修复❤" : canHealTime ? "加时+20s" : "满血";
    }

    setShatterMode(enabled) {
      this.shatterMode = Boolean(enabled);
      this.dom.boardShell.classList.toggle("shatter-mode", this.shatterMode);
      this.dom.shatterBanner.classList.toggle("hidden", !this.shatterMode);
      this.updateHud();
    }

    toggleShatterMode() {
      if (this.status !== "playing") return;
      if (this.shatterMode) {
        this.audio.playClick();
        this.setShatterMode(false);
        return;
      }
      if (this.energy < SHATTER_COST) return;
      this.audio.playClick();
      this.setShatterMode(true);
    }

    useHintSkill() {
      if (this.status !== "playing" || this.energy < HINT_COST) return;
      const hint = Engine.pickSmartHintArrow(this.state);
      if (hint.arrowId === null) return;
      this.energy = Math.max(0, this.energy - HINT_COST);
      this.hintInfo = {
        arrowId: hint.arrowId,
        targetBombId: hint.targetBombId,
        reason: hint.reason,
        until: performance.now() + 7000,
      };
      this.audio.playHint();
      if (hint.reason === "defuse-bomb") {
        this.showToast("💡 优先引出该炸弹箭！", "gold");
      } else if (hint.reason === "bomb-prereq") {
        this.showToast("💡 拆弹关键前置已标出", "gold");
      } else {
        this.showToast("💡 已标出最优突破口", "normal");
      }
      this.updateHud();
    }

    useHealSkill() {
      if (this.status !== "playing" || this.energy < HEAL_COST) return;
      if (this.hearts < this.maxHearts) {
        this.energy = Math.max(0, this.energy - HEAL_COST);
        this.hearts = Math.min(this.maxHearts, this.hearts + 1);
        this.audio.playHeal();
        this.showToast("❤ 极光修复成功！生命 +1", "gold");
        this.updateHud();
      } else if (this.puzzle.timeSec > 0) {
        this.energy = Math.max(0, this.energy - HEAL_COST);
        this.timeLeft += HEAL_TIME_BONUS;
        this.audio.playHeal();
        this.showToast(`⏱ 极光延展！时间 +${HEAL_TIME_BONUS}秒`, "gold");
        this.updateHud();
      }
    }

    showToast(text, kind) {
      const el = this.dom.boardToast;
      el.textContent = text;
      el.classList.remove("danger", "gold", "show");
      if (kind === "danger") el.classList.add("danger");
      else if (kind === "gold") el.classList.add("gold");
      void el.offsetWidth;
      el.classList.add("show");
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => {
        el.classList.remove("show");
      }, 1750);
    }

    triggerBoardShake() {
      const el = this.dom.boardShell;
      el.classList.remove("shake");
      void el.offsetWidth;
      el.classList.add("shake");
    }

    triggerHeartHurt() {
      const el = this.dom.heartsBox;
      el.classList.remove("hurt");
      void el.offsetWidth;
      el.classList.add("hurt");
      clearTimeout(this.hurtClearTimer);
      this.hurtClearTimer = setTimeout(() => {
        el.classList.remove("hurt");
      }, 420);
    }

    spawnFloatingText(worldX, worldY, text, color) {
      this.floatingTexts.push({
        x: worldX,
        y: worldY,
        text,
        color: color || "#ffffff",
        life: 0,
        maxLife: 0.9,
      });
    }

    spawnBurstParticles(worldX, worldY, color, count, speedMul) {
      const n = count || 12;
      const mul = speedMul || 1;
      for (let i = 0; i < n; i += 1) {
        const angle = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.45;
        const speed = (60 + Math.random() * 145) * mul;
        this.particles.push({
          x: worldX,
          y: worldY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          r: 1.8 + Math.random() * 2.4,
          color,
          life: 0,
          maxLife: 0.36 + Math.random() * 0.28,
        });
      }
    }

    handleArrowTap(arrowId) {
      if (this.status !== "playing" || arrowId === null || arrowId === undefined) return;
      if (!this.state || this.state.escapedIds.has(arrowId)) return;

      if (!this.timerStarted && this.puzzle.timeSec > 0) {
        this.timerStarted = true;
      }

      const arrow = this.state.byId.get(arrowId);
      const headPt = this.cellCenter(arrow.cells[arrow.cells.length - 1].r, arrow.cells[arrow.cells.length - 1].c);

      // Shatter skill overrides blocks, ice, lock, and bombs safely
      if (this.shatterMode) {
        if (this.energy < SHATTER_COST) {
          this.setShatterMode(false);
          return;
        }
        this.energy = Math.max(0, this.energy - SHATTER_COST);
        this.setShatterMode(false);
        const res = Engine.applyArrowEscape(this.state, arrowId, { forceDestroy: true, skipBombTick: true });
        if (res.ok) {
          this.audio.playShatter();
          for (let i = 0; i < arrow.cells.length; i += 1) {
            const pt = this.cellCenter(arrow.cells[i].r, arrow.cells[i].c);
            this.spawnBurstParticles(pt.x, pt.y, "#fde68a", 8, 1.15);
          }
          this.shockwaves.push({ x: headPt.x, y: headPt.y, color: "#fbbf24", life: 0, maxLife: 0.42, maxR: this.layout.cell * 2.4 });
          this.spawnFloatingText(headPt.x, headPt.y, "⚡ 击碎!", "#fde68a");
          if (this.hintInfo && this.hintInfo.arrowId === arrowId) this.hintInfo = null;
          this.save.totalClearedArrows += 1;
          persistSave(this.save);
          this.updateHud();
          if (res.won) {
            setTimeout(() => this.handleWin(), 240);
          }
        }
        return;
      }

      const res = Engine.applyArrowEscape(this.state, arrowId);
      if (!res.ok) {
        this.handleBlockedTap(arrow, res, headPt);
        return;
      }

      this.handleValidEscape(arrow, res, headPt);
    }

    handleBlockedTap(arrow, res, headPt) {
      this.mistakes += 1;
      this.combo = 0;
      this.hearts = Math.max(0, this.hearts - 1);
      this.energy = Math.max(0, this.energy - MIS_TAP_ENERGY_PENALTY);
      if (this.puzzle.timeSec > 0) {
        this.timeLeft = Math.max(0, this.timeLeft - MIS_TAP_TIME_PENALTY);
        this.dom.timerBox.classList.remove("penalty");
        void this.dom.timerBox.offsetWidth;
        this.dom.timerBox.classList.add("penalty");
        clearTimeout(this.penaltyClearTimer);
        this.penaltyClearTimer = setTimeout(() => {
          this.dom.timerBox.classList.remove("penalty");
        }, 420);
      }

      this.audio.playBlocked();
      this.triggerBoardShake();
      this.triggerHeartHurt();
      this.recoilEffects.set(arrow.id, { start: performance.now(), duration: 320 });

      const flashIds = res.blockerIds && res.blockerIds.length > 0 ? res.blockerIds : [];
      flashIds.forEach((bid) => {
        this.blockerFlashes.set(bid, { start: performance.now(), duration: 680 });
      });

      let reasonText = "前方有阻挡";
      if (res.reason === "frozen") reasonText = `冰封还需解冻 ${res.frozenLeft} 步`;
      else if (res.reason === "locked") reasonText = "请先放走 🔑 钥匙箭";

      const penLabel = this.puzzle.timeSec > 0 ? `-1❤ -${MIS_TAP_TIME_PENALTY}s` : "-1❤";
      this.spawnFloatingText(headPt.x, headPt.y, penLabel, "#fb7185");
      this.spawnBurstParticles(headPt.x, headPt.y, "#f43f5e", 10, 0.85);
      this.showToast(`${penLabel} · ${reasonText}`, "danger");
      this.updateHud();

      if (this.hearts <= 0) {
        this.handleLose("hearts");
      } else if (this.puzzle.timeSec > 0 && this.timeLeft <= 0) {
        this.handleLose("time");
      }
    }

    handleValidEscape(arrow, res, headPt) {
      this.combo += 1;
      if (this.combo > this.runMaxCombo) this.runMaxCombo = this.combo;
      if (this.runMaxCombo > this.save.maxCombo) this.save.maxCombo = this.runMaxCombo;

      const basePoints = 100 + Math.min(this.combo, 12) * 20;
      const bombBonus = res.defusedBomb ? 180 : 0;
      const gainedScore = basePoints + bombBonus;
      this.score += gainedScore;

      const energyGain = 8 + Math.min(6, Math.floor(this.combo / 2)) + (res.defusedBomb ? 15 : 0);
      this.energy = Math.min(100, this.energy + energyGain);

      if (this.hintInfo && this.hintInfo.arrowId === arrow.id) {
        this.hintInfo = null;
      }

      // Launch sleek flying arrow animation
      const palette = NEON_PALETTE[arrow.colorIndex % NEON_PALETTE.length];
      this.flyingArrows.push({
        arrow,
        palette,
        progress: 0,
        speed: 4.8 + Math.min(2.2, this.combo * 0.18),
        travelDist: Math.max(this.layout.boardW, this.layout.boardH) + this.layout.cell * 2.5,
      });

      this.spawnBurstParticles(headPt.x, headPt.y, palette.core, res.defusedBomb ? 18 : 9, res.defusedBomb ? 1.25 : 0.9);

      if (res.defusedBomb) {
        this.defusedBombs += 1;
        this.audio.playBombDefuse();
        this.shockwaves.push({ x: headPt.x, y: headPt.y, color: "#34d399", life: 0, maxLife: 0.4, maxR: this.layout.cell * 2.2 });
        this.spawnFloatingText(headPt.x, headPt.y, `💣 拆弹 +${gainedScore}`, "#6ee7b7");
        this.showToast("💣 拆弹成功！极光能量 +15%", "gold");
      } else {
        this.audio.playEscape(this.combo, this.combo >= 5);
        this.spawnFloatingText(headPt.x, headPt.y, `+${gainedScore}`, palette.head);
      }

      if (res.unlockedIds.length > 0) {
        this.audio.playUnlock();
        this.showToast("🔑 金钥解锁成功！", "gold");
        res.unlockedIds.forEach((uid) => {
          const uArrow = this.state.byId.get(uid);
          if (!uArrow) return;
          const pt = this.cellCenter(uArrow.cells[0].r, uArrow.cells[0].c);
          this.spawnBurstParticles(pt.x, pt.y, "#fbbf24", 12, 1.0);
        });
      } else if (res.shatteredIds.length > 0) {
        this.audio.playIceCrack(true);
        res.shatteredIds.forEach((sid) => {
          const sArrow = this.state.byId.get(sid);
          if (!sArrow) return;
          const pt = this.cellCenter(sArrow.cells[0].r, sArrow.cells[0].c);
          this.spawnBurstParticles(pt.x, pt.y, "#bae6fd", 10, 0.95);
        });
      } else if (res.meltedIds.length > 0) {
        this.audio.playIceCrack(false);
      }

      // Handle Bomb Explosions (-2 Hearts!)
      if (res.explodedBombs.length > 0) {
        this.audio.playBombExplode();
        this.triggerBoardShake();
        this.triggerHeartHurt();
        this.combo = 0;
        const totalDamage = res.explodedBombs.length * 2;
        this.hearts = Math.max(0, this.hearts - totalDamage);
        res.explodedBombs.forEach((bid) => {
          const bArrow = this.state.byId.get(bid);
          if (!bArrow) return;
          const mid = bArrow.cells[Math.floor(bArrow.cells.length / 2)];
          const pt = this.cellCenter(mid.r, mid.c);
          this.spawnBurstParticles(pt.x, pt.y, "#ef4444", 26, 1.5);
          this.shockwaves.push({ x: pt.x, y: pt.y, color: "#ef4444", life: 0, maxLife: 0.55, maxR: this.layout.cell * 3.4 });
          this.spawnFloatingText(pt.x, pt.y, "💥 引爆 -2❤", "#fda4af");
        });
        this.showToast(`💥 炸弹引爆！扣除 −${totalDamage}❤`, "danger");
      } else if (res.tickedBombs.length > 0) {
        const minLeft = res.tickedBombs.reduce((m, b) => Math.min(m, b.left), Infinity);
        if (minLeft <= 2) {
          this.audio.playBombTick(minLeft);
          this.showToast(`⚠ 警报：炸弹仅剩 ${minLeft} 步引爆！`, "danger");
        }
      }

      this.save.totalClearedArrows += 1;
      if (this.score > this.save.bestScore) this.save.bestScore = this.score;
      persistSave(this.save);
      this.updateHud();

      if (this.hearts <= 0) {
        setTimeout(() => this.handleLose("bomb"), 300);
        return;
      }

      if (res.won) {
        setTimeout(() => this.handleWin(), 280);
      }
    }

    recordBestProgress(pct) {
      const key = this.mode === "level" ? `lv-${this.currentLevel}` : this.mode === "daily" ? `daily-${this.puzzle.dateKey}` : `zen-${this.zenStage}`;
      const prev = Number(this.save.levelBestProgress[key]) || 0;
      const next = Math.max(prev, pct);
      this.save.levelBestProgress[key] = next;
      persistSave(this.save);
      return next;
    }

    handleWin() {
      if (this.status !== "playing") return;
      this.status = "won";
      this.audio.playWin();

      const timeBonus = this.puzzle.timeSec > 0 ? Math.round(this.timeLeft * 15) : 0;
      const heartBonus = this.hearts * 150;
      this.score += timeBonus + heartBonus;
      if (this.score > this.save.bestScore) this.save.bestScore = this.score;

      let stars = 1;
      if (this.mistakes === 0 && this.hearts === this.maxHearts) stars = 3;
      else if (this.hearts >= 2) stars = 2;

      this.recordBestProgress(100);

      if (this.mode === "level") {
        const prevStars = Number(this.save.levelStars[this.currentLevel]) || 0;
        if (stars > prevStars) this.save.levelStars[this.currentLevel] = stars;
        if (this.currentLevel + 1 > this.save.highestLevel) {
          this.save.highestLevel = this.currentLevel + 1;
        }
        this.dom.winBadge.textContent = `第 ${this.currentLevel} 关 · ${this.puzzle.shapeName}`;
        this.dom.btnWinNext.textContent = `第 ${this.currentLevel + 1} 关 →`;
      } else if (this.mode === "daily") {
        this.save.dailyRecords[this.puzzle.dateKey] = {
          cleared: true,
          score: this.score,
          stars,
        };
        this.dom.winBadge.textContent = `每日挑战 ${this.puzzle.dateKey}`;
        this.dom.btnWinNext.textContent = "回到闯关 →";
      } else {
        this.dom.winBadge.textContent = `深思模式 #${this.zenStage}`;
        this.dom.btnWinNext.textContent = "下一盘 →";
      }

      persistSave(this.save);
      this.updateHud();

      this.dom.winTitle.textContent = stars === 3 ? "零失误完美脱困！" : "矩阵成功清空！";
      this.dom.winStars.forEach((s, idx) => s.classList.toggle("lit", idx < stars));
      this.dom.winScore.textContent = String(this.score);
      this.dom.winTime.textContent = this.puzzle.timeSec > 0 ? formatClock(this.timeLeft) : "∞";
      this.dom.winCombo.textContent = `×${this.runMaxCombo}`;
      this.dom.winMistakes.textContent = `${this.mistakes} / ${this.defusedBombs}`;
      this.dom.modalWin.classList.remove("hidden");
    }

    handleLose(cause) {
      if (this.status !== "playing") return;
      this.status = "lost";
      this.setShatterMode(false);
      this.audio.playLose();

      const total = this.state.arrows.length;
      const cleared = this.state.escapedIds.size;
      const remain = total - cleared;
      const pct = Math.round((cleared / Math.max(1, total)) * 100);
      const bestPct = this.recordBestProgress(pct);

      if (cause === "time") {
        this.dom.loseReasonBadge.textContent = "⏱ 倒计时归零";
      } else if (cause === "bomb") {
        this.dom.loseReasonBadge.textContent = "💥 炸弹引爆重创";
      } else {
        this.dom.loseReasonBadge.textContent = "💔 生命值耗尽";
      }

      this.dom.loseTitle.textContent = pct >= 70 ? `就差 ${remain} 条了！` : "阵型反噬，再来一局！";
      this.dom.loseSummary.textContent = `本局已脱困 ${cleared} / ${total} 条箭头（距离通关仅差 ${remain} 条）`;
      this.dom.losePct.textContent = `${pct}%`;
      this.dom.loseBestPct.textContent = `${bestPct}%`;
      this.dom.loseFill.style.width = `${pct}%`;
      this.dom.loseBestPin.style.left = `${bestPct}%`;
      this.dom.modalLose.classList.remove("hidden");
      this.updateHud();
    }

    openLevelsModal() {
      this.closeAllModals();
      const maxUnlocked = Math.max(1, this.save.highestLevel || 1);
      const displayCount = Math.max(20, maxUnlocked + 4);
      const totalStars = Object.values(this.save.levelStars || {}).reduce((a, b) => a + (Number(b) || 0), 0);
      this.dom.levelsMeta.textContent = `累计星级 ${totalStars}★ · 已解锁至第 ${maxUnlocked} 关`;
      this.dom.levelsGrid.innerHTML = "";

      for (let lv = 1; lv <= displayCount; lv += 1) {
        const cfg = Engine.getLevelConfig(lv);
        const unlocked = lv <= maxUnlocked;
        const stars = Number(this.save.levelStars[lv]) || 0;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "level-card";
        if (cfg.isBoss) btn.classList.add("boss");
        if (lv === this.currentLevel && this.mode === "level") btn.classList.add("current");
        if (!unlocked) btn.classList.add("locked");

        const starText = stars > 0 ? "★".repeat(stars) + "☆".repeat(3 - stars) : unlocked ? "☆☆☆" : "🔒";
        btn.innerHTML = `
          <span class="level-num mono">${lv}</span>
          <span class="level-tag">${cfg.isBoss ? "BOSS" : Engine.SHAPES[cfg.shape].badge}</span>
          <span class="level-stars">${starText}</span>
        `;
        if (unlocked) {
          btn.addEventListener("click", () => {
            this.audio.playClick();
            this.startMode("level", lv);
          });
        }
        this.dom.levelsGrid.appendChild(btn);
      }
      this.dom.modalLevels.classList.remove("hidden");
    }

    // Pointer / Pinch / Pan gestures
    getCanvasLocalPoint(e) {
      const rect = this.dom.canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    onPointerDown(e) {
      if (this.status !== "playing") return;
      this.dom.canvas.setPointerCapture(e.pointerId);
      const pt = this.getCanvasLocalPoint(e);
      this.activePointers.set(e.pointerId, pt);

      if (this.activePointers.size === 2) {
        // Begin pinch zoom
        const pts = Array.from(this.activePointers.values());
        this.pinchStartDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        this.pinchStartScale = this.view.scale;
        const midX = (pts[0].x + pts[1].x) / 2;
        const midY = (pts[0].y + pts[1].y) / 2;
        this.pinchMidBoard = this.screenToWorld(midX, midY);
        this.pressedArrowId = null;
        this.didDrag = true;
        return;
      }

      if (this.activePointers.size === 1) {
        this.pointerStart = { x: pt.x, y: pt.y, tx: this.view.tx, ty: this.view.ty };
        this.isPanning = false;
        this.didDrag = false;
        const world = this.screenToWorld(pt.x, pt.y);
        this.pressedArrowId = this.hitTestArrow(world.x, world.y);
      }
    }

    onPointerMove(e) {
      if (!this.activePointers.has(e.pointerId)) return;
      const pt = this.getCanvasLocalPoint(e);
      this.activePointers.set(e.pointerId, pt);

      if (this.activePointers.size === 2 && this.pinchStartDist > 0 && this.pinchMidBoard) {
        const pts = Array.from(this.activePointers.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        const nextScale = clamp(this.pinchStartScale * (dist / this.pinchStartDist), this.view.minScale, this.view.maxScale);
        const midX = (pts[0].x + pts[1].x) / 2;
        const midY = (pts[0].y + pts[1].y) / 2;
        this.view.scale = nextScale;
        this.view.tx = midX - this.pinchMidBoard.x * nextScale;
        this.view.ty = midY - this.pinchMidBoard.y * nextScale;
        this.clampView();
        this.updateZoomReadout();
        return;
      }

      if (this.activePointers.size === 1 && this.pointerStart) {
        const dx = pt.x - this.pointerStart.x;
        const dy = pt.y - this.pointerStart.y;
        if (Math.hypot(dx, dy) > 10) {
          this.didDrag = true;
          this.pressedArrowId = null;
          if (this.view.scale > 1.01) {
            this.isPanning = true;
            this.view.tx = this.pointerStart.tx + dx;
            this.view.ty = this.pointerStart.ty + dy;
            this.clampView();
          }
        }
      }
    }

    onPointerUp(e) {
      const pt = this.getCanvasLocalPoint(e);
      this.activePointers.delete(e.pointerId);
      try {
        this.dom.canvas.releasePointerCapture(e.pointerId);
      } catch (_) {}

      if (this.activePointers.size === 0) {
        if (!this.didDrag && this.pressedArrowId !== null) {
          const world = this.screenToWorld(pt.x, pt.y);
          const releaseHit = this.hitTestArrow(world.x, world.y);
          if (releaseHit === this.pressedArrowId || releaseHit === null) {
            this.handleArrowTap(this.pressedArrowId);
          }
        }
        this.pressedArrowId = null;
        this.pointerStart = null;
        this.isPanning = false;
        this.didDrag = false;
        this.pinchStartDist = 0;
      }
    }

    onPointerCancel(e) {
      this.activePointers.delete(e.pointerId);
      this.pressedArrowId = null;
      this.pointerStart = null;
      this.isPanning = false;
      this.didDrag = false;
    }

    // Main simulation & rendering loop
    loop(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
      this.lastFrameTime = now;

      this.update(dt, now);
      this.render(now);

      requestAnimationFrame((ts) => this.loop(ts));
    }

    update(dt, now) {
      if (this.status === "playing" && this.timerStarted && this.puzzle && this.puzzle.timeSec > 0) {
        this.timeLeft = Math.max(0, this.timeLeft - dt);
        const secInt = Math.ceil(this.timeLeft);
        if (secInt <= 10 && secInt > 0 && secInt !== this.lastUrgentSec) {
          this.lastUrgentSec = secInt;
          this.audio.playTimerUrgent();
        }
        this.dom.timerVal.textContent = formatClock(this.timeLeft);
        if (this.timeLeft <= 15) {
          this.dom.timerBox.classList.add("urgent");
          if (!this.shatterMode) this.dom.boardShell.classList.add("danger-pulse");
        }
        if (this.timeLeft <= 0) {
          this.handleLose("time");
        }
      }

      if (this.hintInfo && now > this.hintInfo.until) {
        this.hintInfo = null;
      }

      // Update flying arrows
      for (let i = this.flyingArrows.length - 1; i >= 0; i -= 1) {
        const f = this.flyingArrows[i];
        f.progress += dt * f.speed;
        if (f.progress >= 1.25) {
          this.flyingArrows.splice(i, 1);
        }
      }

      // Update particles
      for (let i = this.particles.length - 1; i >= 0; i -= 1) {
        const p = this.particles[i];
        p.life += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
        if (p.life >= p.maxLife) this.particles.splice(i, 1);
      }

      // Update shockwaves
      for (let i = this.shockwaves.length - 1; i >= 0; i -= 1) {
        const s = this.shockwaves[i];
        s.life += dt;
        if (s.life >= s.maxLife) this.shockwaves.splice(i, 1);
      }

      // Update floating texts
      for (let i = this.floatingTexts.length - 1; i >= 0; i -= 1) {
        const t = this.floatingTexts[i];
        t.life += dt;
        t.y -= 34 * dt;
        if (t.life >= t.maxLife) this.floatingTexts.splice(i, 1);
      }

      // Clean expired recoils & flashes
      this.recoilEffects.forEach((v, k) => {
        if (now - v.start > v.duration) this.recoilEffects.delete(k);
      });
      this.blockerFlashes.forEach((v, k) => {
        if (now - v.start > v.duration) this.blockerFlashes.delete(k);
      });
    }

    render(now) {
      const ctx = this.ctx;
      ctx.save();
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.clearRect(0, 0, this.canvasW, this.canvasH);

      if (!this.puzzle || !this.state) {
        ctx.restore();
        return;
      }

      ctx.translate(this.view.tx, this.view.ty);
      ctx.scale(this.view.scale, this.view.scale);

      this.drawDotMatrixBoard(ctx);

      // Press-to-preview subtle sightline (never leaks blocked status, purely geometric alignment aid)
      if (this.pressedArrowId !== null && !this.state.escapedIds.has(this.pressedArrowId)) {
        const pArrow = this.state.byId.get(this.pressedArrowId);
        if (pArrow) this.drawSightline(ctx, pArrow, "rgba(226, 232, 240, 0.34)", false);
      }

      // Smart Hint sightline + bomb target link
      if (this.hintInfo && !this.state.escapedIds.has(this.hintInfo.arrowId)) {
        const hArrow = this.state.byId.get(this.hintInfo.arrowId);
        if (hArrow) {
          this.drawSightline(ctx, hArrow, "rgba(56, 189, 248, 0.72)", true);
          if (this.hintInfo.targetBombId !== null && this.hintInfo.targetBombId !== hArrow.id && !this.state.escapedIds.has(this.hintInfo.targetBombId)) {
            const bArrow = this.state.byId.get(this.hintInfo.targetBombId);
            if (bArrow) this.drawHintLink(ctx, hArrow, bArrow, now);
          }
        }
      }

      // Draw active arrows
      for (let i = 0; i < this.state.arrows.length; i += 1) {
        const arrow = this.state.arrows[i];
        if (this.state.escapedIds.has(arrow.id)) continue;
        this.drawArrow(ctx, arrow, now, 0, 0, 1);
      }

      // Draw flying escaped arrows
      for (let i = 0; i < this.flyingArrows.length; i += 1) {
        const f = this.flyingArrows[i];
        const eased = Math.min(1.4, f.progress * f.progress * 1.35 + f.progress * 0.25);
        const dx = Engine.DC[f.arrow.dir] * f.travelDist * eased;
        const dy = Engine.DR[f.arrow.dir] * f.travelDist * eased;
        const alpha = clamp(1 - Math.max(0, f.progress - 0.35) * 1.25, 0, 1);
        this.drawArrow(ctx, f.arrow, now, dx, dy, alpha, true);
      }

      // Shockwaves
      for (let i = 0; i < this.shockwaves.length; i += 1) {
        const s = this.shockwaves[i];
        const t = s.life / s.maxLife;
        ctx.save();
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.maxR * (0.2 + 0.8 * t), 0, Math.PI * 2);
        ctx.strokeStyle = s.color;
        ctx.globalAlpha = Math.max(0, 1 - t);
        ctx.lineWidth = 3 * (1 - t * 0.6);
        ctx.stroke();
        ctx.restore();
      }

      // Particles
      for (let i = 0; i < this.particles.length; i += 1) {
        const p = this.particles[i];
        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Floating score/penalty popups
      for (let i = 0; i < this.floatingTexts.length; i += 1) {
        const ft = this.floatingTexts[i];
        const alpha = clamp(1 - ft.life / ft.maxLife, 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = `800 ${Math.max(12, Math.round(this.layout.cell * 0.42))}px -apple-system, BlinkMacSystemFont, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.shadowColor = "rgba(0,0,0,0.85)";
        ctx.shadowBlur = 6;
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }

      ctx.restore();
    }

    drawDotMatrixBoard(ctx) {
      const { rows, cols, mask } = this.puzzle;
      const { cell, originX, originY } = this.layout;
      const dotR = Math.max(1.25, cell * 0.055);

      // Dark-glass playable tiles + dot-matrix nodes
      ctx.fillStyle = "rgba(25, 42, 78, 0.34)";
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          if (!mask[r][c]) continue;
          const x = originX + c * cell;
          const y = originY + r * cell;
          ctx.fillRect(x + 0.5, y + 0.5, cell - 1, cell - 1);
        }
      }

      // Subtle dot-matrix grid points
      ctx.fillStyle = "rgba(148, 184, 255, 0.24)";
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          if (!mask[r][c]) continue;
          const cx = originX + (c + 0.5) * cell;
          const cy = originY + (r + 0.5) * cell;
          ctx.beginPath();
          ctx.arc(cx, cy, dotR, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Luminous outer silhouette contour of the shaped board
      ctx.save();
      ctx.strokeStyle = this.puzzle.isBoss ? "rgba(251, 113, 133, 0.52)" : "rgba(56, 189, 248, 0.42)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          if (!mask[r][c]) continue;
          const x = originX + c * cell;
          const y = originY + r * cell;
          if (r === 0 || !mask[r - 1][c]) {
            ctx.moveTo(x, y);
            ctx.lineTo(x + cell, y);
          }
          if (r === rows - 1 || !mask[r + 1][c]) {
            ctx.moveTo(x, y + cell);
            ctx.lineTo(x + cell, y + cell);
          }
          if (c === 0 || !mask[r][c - 1]) {
            ctx.moveTo(x, y);
            ctx.lineTo(x, y + cell);
          }
          if (c === cols - 1 || !mask[r][c + 1]) {
            ctx.moveTo(x + cell, y);
            ctx.lineTo(x + cell, y + cell);
          }
        }
      }
      ctx.stroke();
      ctx.restore();
    }

    drawSightline(ctx, arrow, color, animated) {
      const head = arrow.cells[arrow.cells.length - 1];
      const start = this.cellCenter(head.r, head.c);
      const dr = Engine.DR[arrow.dir];
      const dc = Engine.DC[arrow.dir];
      const dist = Math.max(this.layout.boardW, this.layout.boardH) + this.layout.cell;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1.6, this.layout.cell * 0.08);
      ctx.setLineDash([5, 5]);
      if (animated) ctx.lineDashOffset = -(performance.now() * 0.04);
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      ctx.lineTo(start.x + dc * dist, start.y + dr * dist);
      ctx.stroke();
      ctx.restore();
    }

    drawHintLink(ctx, fromArrow, toArrow, now) {
      const a = this.cellCenter(fromArrow.cells[0].r, fromArrow.cells[0].c);
      const b = this.cellCenter(toArrow.cells[0].r, toArrow.cells[0].c);
      ctx.save();
      ctx.strokeStyle = "rgba(251, 191, 36, 0.55)";
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 4]);
      ctx.lineDashOffset = -(now * 0.03);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.restore();
    }

    traceRoundedPolyline(ctx, pts, radius) {
      if (pts.length < 2) return;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      if (pts.length === 2) {
        ctx.lineTo(pts[1].x, pts[1].y);
        return;
      }
      for (let i = 1; i < pts.length - 1; i += 1) {
        const prev = pts[i - 1];
        const cur = pts[i];
        const next = pts[i + 1];
        const v1x = cur.x - prev.x;
        const v1y = cur.y - prev.y;
        const v2x = next.x - cur.x;
        const v2y = next.y - cur.y;
        const len1 = Math.hypot(v1x, v1y);
        const len2 = Math.hypot(v2x, v2y);
        const r = Math.min(radius, len1 * 0.45, len2 * 0.45);
        const p1x = cur.x - (v1x / Math.max(1e-4, len1)) * r;
        const p1y = cur.y - (v1y / Math.max(1e-4, len1)) * r;
        const p2x = cur.x + (v2x / Math.max(1e-4, len2)) * r;
        const p2y = cur.y + (v2y / Math.max(1e-4, len2)) * r;
        ctx.lineTo(p1x, p1y);
        ctx.quadraticCurveTo(cur.x, cur.y, p2x, p2y);
      }
      ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
    }

    drawArrow(ctx, arrow, now, offsetX, offsetY, alpha, isFlying) {
      const { cell } = this.layout;
      const palette = NEON_PALETTE[arrow.colorIndex % NEON_PALETTE.length];
      const bombLeft = isFlying ? 0 : this.state.bombMap.get(arrow.id) || 0;
      const frozenLeft = isFlying ? 0 : this.state.frozenMap.get(arrow.id) || 0;
      const isLocked =
        !isFlying &&
        arrow.lockedByKeyId !== null &&
        arrow.lockedByKeyId !== undefined &&
        !this.state.escapedIds.has(arrow.lockedByKeyId) &&
        !this.state.unlockedKeyIds.has(arrow.lockedByKeyId);
      const isHinted = !isFlying && this.hintInfo && this.hintInfo.arrowId === arrow.id;
      const isPressed = !isFlying && this.pressedArrowId === arrow.id;

      let recoilDx = 0;
      let recoilDy = 0;
      let recoilTint = 0;
      const recoil = !isFlying ? this.recoilEffects.get(arrow.id) : null;
      if (recoil) {
        const t = clamp((now - recoil.start) / recoil.duration, 0, 1);
        const bump = Math.sin(t * Math.PI * 2) * (1 - t) * cell * 0.24;
        recoilDx = Engine.DC[arrow.dir] * bump;
        recoilDy = Engine.DR[arrow.dir] * bump;
        recoilTint = 1 - t;
      }

      const blockerFlash = !isFlying ? this.blockerFlashes.get(arrow.id) : null;
      const flashAmp = blockerFlash ? Math.sin(clamp((now - blockerFlash.start) / blockerFlash.duration, 0, 1) * Math.PI * 3) : 0;

      const pts = arrow.cells.map((c) => {
        const pt = this.cellCenter(c.r, c.c);
        return { x: pt.x + offsetX + recoilDx, y: pt.y + offsetY + recoilDy };
      });

      const headPt = pts[pts.length - 1];
      const dr = Engine.DR[arrow.dir];
      const dc = Engine.DC[arrow.dir];

      // Pull stem endpoint slightly back so the sharp arrowhead sits crisply on the tip
      const stemPts = pts.slice();
      stemPts[stemPts.length - 1] = {
        x: headPt.x - dc * cell * 0.14,
        y: headPt.y - dr * cell * 0.14,
      };

      const strokeW = Math.max(3.2, cell * 0.21);
      const cornerR = cell * 0.34;

      let coreColor = palette.core;
      let spineColor = palette.spine;
      let glowColor = palette.glow;
      let headColor = palette.head;

      if (recoilTint > 0.15 || flashAmp > 0.2) {
        coreColor = "#ef4444";
        spineColor = "#fecdd3";
        glowColor = "rgba(239, 68, 68, 0.72)";
        headColor = "#fda4af";
      } else if (bombLeft > 0) {
        const urgent = bombLeft <= 2;
        const pulse = 0.5 + 0.5 * Math.sin(now * (urgent ? 0.015 : 0.007));
        glowColor = urgent ? `rgba(239, 68, 68, ${0.42 + pulse * 0.4})` : `rgba(249, 115, 22, ${0.32 + pulse * 0.25})`;
      } else if (frozenLeft > 0) {
        coreColor = "#7dd3fc";
        spineColor = "#f0f9ff";
        glowColor = "rgba(186, 230, 253, 0.45)";
        headColor = "#e0f2fe";
      } else if (isLocked) {
        coreColor = "#64748b";
        spineColor = "#cbd5e1";
        glowColor = "rgba(148, 163, 184, 0.25)";
        headColor = "#94a3b8";
      }

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // 1. Soft neon bloom / special highlight halo
      this.traceRoundedPolyline(ctx, stemPts, cornerR);
      ctx.strokeStyle = isHinted
        ? "rgba(56, 189, 248, 0.75)"
        : isPressed
          ? "rgba(255, 255, 255, 0.5)"
          : this.shatterMode && !isFlying
            ? "rgba(251, 191, 36, 0.32)"
            : glowColor;
      ctx.lineWidth = strokeW * (isHinted || bombLeft <= 2 && bombLeft > 0 ? 2.4 : 1.9);
      ctx.stroke();

      // 2. Crisp slender neon core
      this.traceRoundedPolyline(ctx, stemPts, cornerR);
      ctx.strokeStyle = coreColor;
      ctx.lineWidth = strokeW;
      ctx.stroke();

      // 3. Razor-thin specular inner spine (fiber-optic feel)
      this.traceRoundedPolyline(ctx, stemPts, cornerR);
      ctx.strokeStyle = spineColor;
      ctx.globalAlpha = alpha * (isLocked ? 0.45 : 0.82);
      ctx.lineWidth = Math.max(1.1, strokeW * 0.3);
      ctx.stroke();
      ctx.globalAlpha = alpha;

      // Frost sheath dash for frozen arrows
      if (frozenLeft > 0) {
        this.traceRoundedPolyline(ctx, stemPts, cornerR);
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = Math.max(1.5, strokeW * 0.42);
        ctx.setLineDash([3, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Tiny crisp tail end-node
      ctx.fillStyle = spineColor;
      ctx.beginPath();
      ctx.arc(pts[0].x, pts[0].y, Math.max(1.6, strokeW * 0.34), 0, Math.PI * 2);
      ctx.fill();

      // 4. Sharp collinear vector arrowhead
      const tipX = headPt.x + dc * cell * 0.36;
      const tipY = headPt.y + dr * cell * 0.36;
      const baseX = headPt.x - dc * cell * 0.16;
      const baseY = headPt.y - dr * cell * 0.16;
      const notchX = headPt.x - dc * cell * 0.05;
      const notchY = headPt.y - dr * cell * 0.05;
      const perpX = -dr;
      const perpY = dc;
      const halfW = Math.max(4.4, cell * 0.24);

      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(baseX + perpX * halfW, baseY + perpY * halfW);
      ctx.lineTo(notchX, notchY);
      ctx.lineTo(baseX - perpX * halfW, baseY - perpY * halfW);
      ctx.closePath();
      ctx.fillStyle = headColor;
      ctx.fill();
      ctx.strokeStyle = spineColor;
      ctx.lineWidth = 1;
      ctx.stroke();

      // 5. Compact tactical badge at tail cell (never occludes arrowhead!)
      if (!isFlying) {
        const badgeAnchor = pts[0];
        if (bombLeft > 0) {
          this.drawBadge(
            ctx,
            badgeAnchor.x,
            badgeAnchor.y,
            String(bombLeft),
            bombLeft <= 2 ? "#dc2626" : "#ea580c",
            bombLeft <= 2 ? "#fecaca" : "#fed7aa",
            true,
            now,
            bombLeft <= 2
          );
        } else if (frozenLeft > 0) {
          this.drawBadge(ctx, badgeAnchor.x, badgeAnchor.y, `❄${frozenLeft}`, "#0369a1", "#e0f2fe", false, now, false);
        } else if (arrow.isKey) {
          this.drawBadge(ctx, badgeAnchor.x, badgeAnchor.y, "🔑", "#a16207", "#fef08a", false, now, false);
        } else if (isLocked) {
          this.drawBadge(ctx, badgeAnchor.x, badgeAnchor.y, "🔒", "#334155", "#e2e8f0", false, now, false);
        }
      }

      ctx.restore();
    }

    drawBadge(ctx, x, y, text, bg, border, isBomb, now, isUrgent) {
      const r = Math.max(7.5, Math.min(11.5, this.layout.cell * 0.34));
      const pulseScale = isUrgent ? 1 + 0.14 * Math.sin(now * 0.018) : 1;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(pulseScale, pulseScale);

      if (isBomb) {
        // Tiny fuse cap + curved burning fuse + flickering spark for instant bomb recognition
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(-r * 0.24, -r - 2.4, r * 0.48, 3.2);
        ctx.strokeStyle = "#fde68a";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, -r - 2);
        ctx.quadraticCurveTo(r * 0.42, -r - 6.2, r * 0.72, -r - 3.6);
        ctx.stroke();
        const sparkR = 1.8 + 0.9 * Math.sin(now * 0.025);
        ctx.fillStyle = isUrgent ? "#ffffff" : "#fef08a";
        ctx.beginPath();
        ctx.arc(r * 0.74, -r - 3.6, sparkR, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.strokeStyle = border;
      ctx.lineWidth = isBomb ? 1.8 : 1.3;
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.font = `800 ${Math.max(9, Math.round(r * (text.length > 1 ? 0.96 : 1.25)))}px ui-monospace, SFMono-Regular, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, 0, 0.5);
      ctx.restore();
    }

    exposeDebug() {
      window.__arrowEscapeDebug = {
        getSnapshot: () => ({
          mode: this.mode,
          level: this.currentLevel,
          shape: this.puzzle ? this.puzzle.shape : null,
          rows: this.puzzle ? this.puzzle.rows : 0,
          cols: this.puzzle ? this.puzzle.cols : 0,
          totalArrows: this.state ? this.state.arrows.length : 0,
          remaining: this.state ? this.state.arrows.length - this.state.escapedIds.size : 0,
          hearts: this.hearts,
          timeLeft: Number(this.timeLeft.toFixed(2)),
          score: this.score,
          combo: this.combo,
          energy: this.energy,
          status: this.status,
          shatterMode: this.shatterMode,
          zoom: this.view.scale,
          bombs: this.state ? Array.from(this.state.bombMap.entries()) : [],
          openIds: this.state ? Engine.computeDependencyGraph(this.state).openIds : [],
        }),
        loadLevel: (lv) => this.startMode("level", lv),
        loadDaily: (key) => {
          this.mode = "daily";
          this.puzzle = Engine.generatePuzzle(Engine.getDailyConfig(key));
          this.resetRunState();
        },
        tapArrowById: (id) => this.handleArrowTap(id),
        getFirstBlockedId: () => {
          if (!this.state) return null;
          for (let i = 0; i < this.state.arrows.length; i += 1) {
            const a = this.state.arrows[i];
            if (this.state.escapedIds.has(a.id)) continue;
            if (!Engine.getArrowBlockingInfo(this.state, a.id).canEscape) return a.id;
          }
          return null;
        },
        getSmartHintId: () => (this.state ? Engine.pickSmartHintArrow(this.state).arrowId : null),
      };
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    new ArrowEscapeGame();
  });
})();
