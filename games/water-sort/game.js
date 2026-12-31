(function () {
  "use strict";

  const Engine = window.WaterSortEngine;
  const AudioClass = window.WaterAudio;
  const SAVE_KEY = "water_sort_save_v1";

  const UNDO_ENERGY_COST = 25;
  const HINT_ENERGY_COST = 50;
  const ADD_TUBE_ENERGY_COST = 100;
  const POUR_DURATION_MS = 540;

  function loadSave() {
    const defaults = {
      level: 1,
      highestLevel: 1,
      bestScore: 0,
      totalSealedBottles: 0,
      totalStars: 0,
      maxStreak: 1,
      zenStage: 1,
      levelStars: {},
      levelBestMoves: {},
      dailyRecords: {},
      symbolAssist: false,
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
        levelBestMoves: parsed.levelBestMoves && typeof parsed.levelBestMoves === "object" ? parsed.levelBestMoves : {},
        dailyRecords: parsed.dailyRecords && typeof parsed.dailyRecords === "object" ? parsed.dailyRecords : {},
      };
    } catch (_) {
      return defaults;
    }
  }

  function persistSave(save) {
    try {
      const starSum = Object.values(save.levelStars || {}).reduce((acc, v) => acc + (Number(v) || 0), 0);
      save.totalStars = Math.max(starSum, Number(save.totalStars) || 0);
      localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    } catch (_) {}
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  class WaterSortGame {
    constructor() {
      this.save = loadSave();
      this.audio = new AudioClass();
      this.audio.initFromPrefs(this.save);

      this.dom = {
        levelChip: document.getElementById("level-chip"),
        levelSubtitle: document.getElementById("level-subtitle"),
        btnLevels: document.getElementById("btn-levels"),
        btnSymbols: document.getElementById("btn-symbols"),
        btnHelp: document.getElementById("btn-help"),
        btnSound: document.getElementById("btn-sound"),
        modeTabs: Array.from(document.querySelectorAll(".mode-tab")),
        hudMoves: document.getElementById("hud-moves"),
        hudPar: document.getElementById("hud-par"),
        hudSealed: document.getElementById("hud-sealed"),
        streakPill: document.getElementById("streak-pill"),
        hudStreak: document.getElementById("hud-streak"),
        hudScore: document.getElementById("hud-score"),
        boardShell: document.getElementById("board-shell"),
        canvas: document.getElementById("game-canvas"),
        deadlockBanner: document.getElementById("deadlock-banner"),
        deadlockText: document.getElementById("deadlock-text"),
        btnDeadlockUndo: document.getElementById("btn-deadlock-undo"),
        btnDeadlockRetry: document.getElementById("btn-deadlock-retry"),
        boardToast: document.getElementById("board-toast"),
        energyPct: document.getElementById("energy-pct"),
        energyFill: document.getElementById("energy-fill"),
        btnUndo: document.getElementById("btn-undo"),
        costUndo: document.getElementById("cost-undo"),
        btnHint: document.getElementById("btn-hint"),
        btnAddTube: document.getElementById("btn-add-tube"),
        labelAddTube: document.getElementById("label-add-tube"),
        costAddTube: document.getElementById("cost-add-tube"),
        btnRetry: document.getElementById("btn-retry"),
        modalWin: document.getElementById("modal-win"),
        winBadge: document.getElementById("win-badge"),
        winTitle: document.getElementById("win-title"),
        winStars: Array.from(document.querySelectorAll("#win-stars .star")),
        winParNote: document.getElementById("win-par-note"),
        winScore: document.getElementById("win-score"),
        winMoves: document.getElementById("win-moves"),
        winBestMoves: document.getElementById("win-best-moves"),
        winAssist: document.getElementById("win-assist"),
        btnWinReplay: document.getElementById("btn-win-replay"),
        btnWinNext: document.getElementById("btn-win-next"),
        modalLevels: document.getElementById("modal-levels"),
        btnCloseLevels: document.getElementById("btn-close-levels"),
        levelsMeta: document.getElementById("levels-meta"),
        levelsGrid: document.getElementById("levels-grid"),
        modalHelp: document.getElementById("modal-help"),
        btnCloseHelp: document.getElementById("btn-close-help"),
        btnHelpOk: document.getElementById("btn-help-ok"),
      };

      this.ctx = this.dom.canvas.getContext("2d", { alpha: true });
      this.canvasW = 360;
      this.canvasH = 420;
      // Cap DPR at 2 to prevent 3x GPU fill-rate heat on high-density mobile screens
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.mode = "level";
      this.currentLevel = this.save.level || 1;
      this.zenStage = this.save.zenStage || 1;
      this.puzzle = null;
      this.state = null;
      this.status = "playing"; // playing | won

      this.selectedIdx = -1;
      this.freeUndosLeft = 3;
      this.energy = 0;
      this.score = 0;
      this.sealStreak = 0;
      this.runMaxStreak = 0;
      this.hintsUsed = 0;
      this.extraTubesUsed = 0;
      this.deadlockState = { stuck: false, hardDeadlock: false };
      this.symbolAssist = Boolean(this.save.symbolAssist);

      // Layout cache & on-demand animation state (0 FPS when idle!)
      this.tubeRects = [];
      this.liftProgress = []; // 0..1 per tube
      this.shakeTimers = new Map(); // tubeIdx -> { start, dur }
      this.corkAnims = new Map(); // tubeIdx -> { start, dur }
      this.revealAnims = []; // { tubeIdx, layerIdx, start, dur }
      this.hintAnim = null; // { from, to, start, dur }
      this.activePour = null;
      this.particles = [];
      this.floatingTexts = [];
      this.toastTimer = null;

      this.rafId = null;
      this.lastTs = 0;
      this.framesRendered = 0;

      this.bindEvents();
      this.syncToolbarButtons();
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
    }

    bindEvents() {
      window.addEventListener("resize", () => this.resizeCanvas());
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
          this.stopLoop();
        } else {
          this.requestRender();
        }
      });

      this.dom.btnSound.addEventListener("click", () => {
        this.audio.soundEnabled = !this.audio.soundEnabled;
        this.save.soundEnabled = this.audio.soundEnabled;
        this.audio.persistToHubPrefs();
        persistSave(this.save);
        this.syncToolbarButtons();
        if (this.audio.soundEnabled) this.audio.playClick();
      });

      this.dom.btnSymbols.addEventListener("click", () => {
        this.symbolAssist = !this.symbolAssist;
        this.save.symbolAssist = this.symbolAssist;
        persistSave(this.save);
        this.audio.playClick();
        this.syncToolbarButtons();
        this.showToast(this.symbolAssist ? "◈ 已开启色盲符号辅助" : "已关闭符号辅助", "normal");
        this.requestRender();
      });

      this.dom.modeTabs.forEach((tab) => {
        tab.addEventListener("click", () => {
          const nextMode = tab.dataset.mode;
          if (!nextMode) return;
          this.audio.playClick();
          if (nextMode === "level") this.startMode("level", this.currentLevel);
          else if (nextMode === "daily") this.startMode("daily");
          else if (nextMode === "zen") this.startMode("zen", this.zenStage);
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

      [this.dom.modalLevels, this.dom.modalHelp].forEach((backdrop) => {
        backdrop.addEventListener("click", (e) => {
          if (e.target === backdrop) this.closeAllModals();
        });
      });

      this.dom.btnUndo.addEventListener("click", () => this.handleUndo());
      this.dom.btnDeadlockUndo.addEventListener("click", () => this.handleUndo());
      this.dom.btnHint.addEventListener("click", () => this.handleHint());
      this.dom.btnAddTube.addEventListener("click", () => this.handleAddExtraTube());
      this.dom.btnRetry.addEventListener("click", () => {
        this.audio.playClick();
        this.instantRetry();
      });
      this.dom.btnDeadlockRetry.addEventListener("click", () => {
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

      window.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
          this.selectedIdx = -1;
          this.closeAllModals();
          this.requestRender();
        } else if ((e.key === "z" || e.key === "Z") && (e.ctrlKey || e.metaKey || !e.shiftKey)) {
          if (this.dom.modalWin.classList.contains("hidden")) this.handleUndo();
        } else if (e.key === "r" || e.key === "R") {
          if (this.dom.modalLevels.classList.contains("hidden") && this.dom.modalHelp.classList.contains("hidden")) {
            this.closeAllModals();
            this.instantRetry();
          }
        }
      });

      this.dom.canvas.addEventListener("pointerdown", (e) => {
        if (e.button !== undefined && e.button !== 0) return;
        const rect = this.dom.canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        this.handleCanvasTap(x, y);
      });
    }

    syncToolbarButtons() {
      this.dom.btnSound.textContent = this.audio.soundEnabled ? "🔊" : "🔇";
      this.dom.btnSound.classList.toggle("muted", !this.audio.soundEnabled);
      this.dom.btnSymbols.classList.toggle("active", this.symbolAssist);
    }

    closeAllModals() {
      this.dom.modalWin.classList.add("hidden");
      this.dom.modalLevels.classList.add("hidden");
      this.dom.modalHelp.classList.add("hidden");
    }

    resizeCanvas() {
      const rect = this.dom.boardShell.getBoundingClientRect();
      this.canvasW = Math.max(240, Math.floor(rect.width));
      this.canvasH = Math.max(240, Math.floor(rect.height));
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.dom.canvas.width = Math.round(this.canvasW * this.dpr);
      this.dom.canvas.height = Math.round(this.canvasH * this.dpr);
      this.computeTubeLayout();
      this.requestRender();
    }

    computeTubeLayout() {
      if (!this.state) return;
      const tubes = this.state.tubes;
      const total = tubes.length;
      const rowsCount = total <= 5 ? 1 : 2;
      const topRowCount = rowsCount === 1 ? total : Math.ceil(total / 2);
      const botRowCount = total - topRowCount;
      const maxPerRow = Math.max(topRowCount, botRowCount);

      const padX = 16;
      const padTop = rowsCount === 1 ? 44 : 36;
      const padBottom = 26;
      const availW = this.canvasW - padX * 2;
      const availH = this.canvasH - padTop - padBottom;

      const gapX = maxPerRow >= 7 ? 8 : maxPerRow >= 6 ? 11 : 16;
      const maxWByCol = (availW - gapX * (maxPerRow - 1)) / maxPerRow;
      const rowGapY = rowsCount === 2 ? Math.max(30, Math.min(50, availH * 0.13)) : 0;
      const maxHByRow = rowsCount === 1 ? Math.min(230, availH * 0.72) : (availH - rowGapY) / 2;

      let tubeW = clamp(Math.floor(Math.min(maxWByCol, maxHByRow * 0.34, 58)), 30, 58);
      let tubeH = Math.min(Math.floor(maxHByRow), Math.round(tubeW * 3.18));
      if (tubeH < 104 && rowsCount === 2) {
        tubeH = Math.min(Math.floor(maxHByRow), 120);
        tubeW = Math.min(tubeW, Math.floor(tubeH * 0.36));
      }

      const rects = [];
      const rowCounts = rowsCount === 1 ? [topRowCount] : [topRowCount, botRowCount];
      const totalStackH = rowsCount * tubeH + (rowsCount - 1) * rowGapY;
      const startY = Math.round(padTop + Math.max(0, (availH - totalStackH) / 2));

      let idx = 0;
      for (let r = 0; r < rowCounts.length; r += 1) {
        const count = rowCounts[r];
        const rowW = count * tubeW + (count - 1) * gapX;
        const startX = Math.round((this.canvasW - rowW) / 2);
        const baseY = startY + r * (tubeH + rowGapY);

        for (let c = 0; c < count; c += 1) {
          const tube = tubes[idx];
          const isMini = tube && tube.capacity < Engine.STANDARD_CAPACITY;
          const h = isMini ? Math.round(tubeH * 0.58) : tubeH;
          const y = baseY + (tubeH - h);
          rects.push({
            idx,
            x: startX + c * (tubeW + gapX),
            y,
            w: tubeW,
            h,
            fullH: tubeH,
            cx: startX + c * (tubeW + gapX) + tubeW / 2,
            row: r,
          });
          idx += 1;
        }
      }

      this.tubeRects = rects;
      while (this.liftProgress.length < total) this.liftProgress.push(0);
      if (this.liftProgress.length > total) this.liftProgress.length = total;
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
      this.showToast("已秒速重置本关", "normal");
    }

    resetRunState() {
      this.state = Engine.createRuntimeState(this.puzzle);
      this.status = "playing";
      this.selectedIdx = -1;
      this.freeUndosLeft = this.puzzle.freeUndos || 3;
      this.energy = this.puzzle.initialEnergy || 0;
      this.score = 0;
      this.sealStreak = 0;
      this.runMaxStreak = 0;
      this.hintsUsed = 0;
      this.extraTubesUsed = 0;
      this.deadlockState = { stuck: false, hardDeadlock: false };

      this.activePour = null;
      this.particles = [];
      this.floatingTexts = [];
      this.shakeTimers.clear();
      this.corkAnims.clear();
      this.revealAnims = [];
      this.hintAnim = null;
      this.liftProgress = Array(this.state.tubes.length).fill(0);

      clearTimeout(this.toastTimer);
      this.dom.boardToast.classList.remove("show", "gold", "danger");
      this.dom.deadlockBanner.classList.add("hidden");

      this.computeTubeLayout();
      this.updateHeaderMeta();
      this.updateHud();
      this.requestRender();
    }

    updateHeaderMeta() {
      const p = this.puzzle;
      if (!p) return;
      if (this.mode === "level") {
        if (p.isBoss) {
          this.dom.levelChip.textContent = `第 ${p.level} 关 · BOSS`;
        } else {
          this.dom.levelChip.textContent = `第 ${p.level} 关 · ${p.badge}`;
        }
      } else if (this.mode === "daily") {
        this.dom.levelChip.textContent = `每日 ${p.dateKey.slice(5)}`;
      } else {
        this.dom.levelChip.textContent = `禅意 #${p.level}`;
      }
      this.dom.levelChip.classList.toggle("boss", Boolean(p.isBoss));

      const parts = [`${p.colors} 色`];
      if (p.sealedEmpty > 0) parts.push(`${p.empty}空+${p.sealedEmpty}封印`);
      else parts.push(`${p.empty} 空瓶`);
      if (p.mysteryCount > 0) parts.push(`❓×${p.mysteryCount}`);
      if (p.mysteryCount === 0 && p.sealedEmpty === 0) {
        parts.push(`目标 ≤ ${p.parMoves} 步`);
      }
      this.dom.levelSubtitle.textContent = parts.join(" · ");
    }

    updateHud() {
      if (!this.state) return;
      this.dom.hudMoves.textContent = String(this.state.moves);
      this.dom.hudPar.textContent = `/ ${this.puzzle.parMoves}`;
      this.dom.hudPar.classList.toggle("over", this.state.moves > this.puzzle.parMoves);
      this.dom.hudSealed.textContent = `${this.state.sealedCount}/${this.puzzle.colors}`;
      this.dom.hudStreak.textContent = `×${this.sealStreak}`;
      this.dom.streakPill.classList.toggle("hot", this.sealStreak >= 2);
      this.dom.hudScore.textContent = String(this.score);

      const pct = Math.round(clamp(this.energy, 0, 100));
      this.dom.energyPct.textContent = `${pct}%`;
      this.dom.energyFill.style.width = `${pct}%`;
      this.dom.energyFill.classList.toggle("full", pct >= 100);

      const canPlay = this.status === "playing";
      const hasHistory = this.state.history.length > 0;
      const undoFree = this.freeUndosLeft > 0;
      const canUndo = canPlay && hasHistory && (undoFree || pct >= UNDO_ENERGY_COST);
      this.dom.btnUndo.disabled = !canUndo;
      this.dom.btnUndo.classList.toggle("ready", canUndo && !undoFree);
      this.dom.costUndo.textContent = undoFree ? `免费 ${this.freeUndosLeft}` : `${UNDO_ENERGY_COST}%`;

      const canHint = canPlay && pct >= HINT_ENERGY_COST;
      this.dom.btnHint.disabled = !canHint;
      this.dom.btnHint.classList.toggle("ready", canHint);

      const slotsRemaining = Engine.MAX_EXTRA_SLOTS - this.state.extraSlotsAdded;
      const canAddTube = canPlay && slotsRemaining > 0 && pct >= ADD_TUBE_ENERGY_COST;
      this.dom.btnAddTube.disabled = !canAddTube;
      this.dom.btnAddTube.classList.toggle("ready-gold", canAddTube);
      if (slotsRemaining <= 0) {
        this.dom.labelAddTube.textContent = "已满额";
        this.dom.costAddTube.textContent = "MAX";
      } else if (this.state.extraSlotsAdded > 0) {
        this.dom.labelAddTube.textContent = "扩满瓶";
        this.dom.costAddTube.textContent = `${ADD_TUBE_ENERGY_COST}%`;
      } else {
        this.dom.labelAddTube.textContent = "加半瓶";
        this.dom.costAddTube.textContent = `${ADD_TUBE_ENERGY_COST}%`;
      }

      this.dom.deadlockBanner.classList.toggle("hidden", !this.deadlockState.stuck || this.status !== "playing");
      if (this.deadlockState.stuck) {
        this.dom.deadlockText.textContent = this.deadlockState.hardDeadlock
          ? "⚠ 已无任何可倒步数，建议撤回或重来"
          : "⚠ 当前局势已进入死局，建议撤回一步";
      }
    }

    showToast(text, kind) {
      const el = this.dom.boardToast;
      el.textContent = text;
      el.classList.remove("gold", "danger", "show");
      if (kind === "gold") el.classList.add("gold");
      else if (kind === "danger") el.classList.add("danger");
      void el.offsetWidth;
      el.classList.add("show");
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => {
        el.classList.remove("show");
      }, 1800);
    }

    hitTestTube(x, y) {
      const padX = 7;
      const padTop = 26;
      const padBot = 10;
      for (let i = 0; i < this.tubeRects.length; i += 1) {
        const r = this.tubeRects[i];
        if (x >= r.x - padX && x <= r.x + r.w + padX && y >= r.y - padTop && y <= r.y + r.h + padBot) {
          return i;
        }
      }
      return -1;
    }

    handleCanvasTap(x, y) {
      if (this.status !== "playing") return;
      const idx = this.hitTestTube(x, y);
      if (idx === -1) {
        if (this.selectedIdx !== -1) {
          this.selectedIdx = -1;
          this.audio.playDeselect();
          this.requestRender();
        }
        return;
      }
      this.tapTubeByIndex(idx);
    }

    tapTubeByIndex(idx) {
      if (this.status !== "playing") return;
      // If pour is in final return phase (>=76%), snap-finish immediately for snappy rapid play
      if (this.activePour) {
        const elapsed = performance.now() - this.activePour.start;
        if (elapsed / this.activePour.duration < 0.74) return;
        this.finishActivePour(performance.now());
      }

      const tube = this.state.tubes[idx];
      if (!tube) return;

      if (!tube.unlocked) {
        this.audio.playInvalid();
        this.shakeTimers.set(idx, { start: performance.now(), dur: 280 });
        const left = Math.max(1, tube.unlockAt - this.state.sealedCount);
        this.showToast(`🔒 再封纯 ${left} 瓶颜色即可解锁该空瓶`, "gold");
        this.requestRender();
        return;
      }

      if (tube.completed) {
        if (this.selectedIdx !== -1) {
          this.selectedIdx = -1;
          this.audio.playDeselect();
          this.requestRender();
        }
        return;
      }

      // Case 1: Nothing selected yet
      if (this.selectedIdx === -1) {
        if (tube.layers.length === 0) {
          this.audio.playInvalid();
          this.shakeTimers.set(idx, { start: performance.now(), dur: 220 });
          this.requestRender();
          return;
        }
        this.selectedIdx = idx;
        this.audio.playLift();
        this.requestRender();
        return;
      }

      // Case 2: Tapped same tube -> deselect
      if (this.selectedIdx === idx) {
        this.selectedIdx = -1;
        this.audio.playDeselect();
        this.requestRender();
        return;
      }

      // Case 3: Attempt pour from selectedIdx -> idx
      const check = Engine.canPour(this.state, this.selectedIdx, idx);
      if (check.ok) {
        this.startPour(this.selectedIdx, idx);
        return;
      }

      // Smooth hit-game UX: tapping an incompatible non-empty bottle switches selection cleanly in 1 tap!
      if (tube.layers.length > 0 && !tube.completed) {
        this.selectedIdx = idx;
        this.audio.playLift();
        this.requestRender();
        return;
      }

      this.audio.playInvalid();
      this.shakeTimers.set(idx, { start: performance.now(), dur: 260 });
      this.requestRender();
    }

    startPour(fromIdx, toIdx) {
      const res = Engine.applyPour(this.state, fromIdx, toIdx);
      if (!res.ok) return false;

      const now = performance.now();
      this.selectedIdx = -1;
      this.hintAnim = null;
      this.deadlockState = { stuck: false, hardDeadlock: false };

      const dstTube = this.state.tubes[toIdx];
      this.audio.playPour(res.amount, res.endDstCount / dstTube.capacity);

      const srcRect = this.tubeRects[fromIdx];
      const dstRect = this.tubeRects[toIdx];
      // Choose pour side (prefer side closer to source, but avoid clipping screen edges)
      let pourFromLeft = srcRect.cx <= dstRect.cx;
      if (pourFromLeft && dstRect.x < srcRect.w * 1.15) pourFromLeft = false;
      if (!pourFromLeft && this.canvasW - (dstRect.x + dstRect.w) < srcRect.w * 1.15) pourFromLeft = true;

      this.activePour = {
        fromIdx,
        toIdx,
        color: res.color,
        amount: res.amount,
        startSrcCount: res.startSrcCount,
        endSrcCount: res.endSrcCount,
        startDstCount: res.startDstCount,
        endDstCount: res.endDstCount,
        pourFromLeft,
        start: now,
        duration: POUR_DURATION_MS + (res.amount - 1) * 55,
        effectsApplied: false,
        res,
      };

      // Base move score + small alchemy energy charge
      this.score += 15 * res.amount;
      this.energy = Math.min(100, this.energy + 5);
      if (!res.newlySealed) {
        // Keep streak alive across normal setup pours; only reset on undo
      }

      this.updateHud();
      this.requestRender();
      return true;
    }

    applyPourEffects(pour, now) {
      if (pour.effectsApplied) return;
      pour.effectsApplied = true;
      const res = pour.res;

      if (res.revealedIndices && res.revealedIndices.length > 0) {
        this.audio.playReveal();
        res.revealedIndices.forEach((layerIdx) => {
          this.revealAnims.push({ tubeIdx: pour.fromIdx, layerIdx, start: now, dur: 420 });
        });
      }

      if (res.newlySealed) {
        this.sealStreak += 1;
        if (this.sealStreak > this.runMaxStreak) this.runMaxStreak = this.sealStreak;
        if (this.runMaxStreak > this.save.maxStreak) this.save.maxStreak = this.runMaxStreak;
        const bonus = 150 + this.sealStreak * 40;
        this.score += bonus;
        this.energy = Math.min(100, this.energy + 40);
        this.save.totalSealedBottles += 1;
        if (this.score > this.save.bestScore) this.save.bestScore = this.score;
        persistSave(this.save);

        this.audio.playSeal(this.sealStreak);
        this.corkAnims.set(pour.toIdx, { start: now, dur: 380 });
        const r = this.tubeRects[pour.toIdx];
        const col = Engine.LIQUID_COLORS[pour.color] || Engine.LIQUID_COLORS[0];
        this.spawnParticles(r.cx, r.y + 8, col.top, 14);
        this.spawnFloatingText(r.cx, r.y - 10, `🍾 归纯 +${bonus}`, col.top);
      }

      if (res.unlockedTubeIndices && res.unlockedTubeIndices.length > 0) {
        this.audio.playUnlock();
        res.unlockedTubeIndices.forEach((uIdx) => {
          const r = this.tubeRects[uIdx];
          if (r) {
            this.spawnParticles(r.cx, r.y + r.h * 0.45, "#fde68a", 16);
            this.spawnFloatingText(r.cx, r.y - 8, "🔓 封印解锁!", "#fde68a");
          }
        });
        this.showToast("🔓 封印空瓶已解锁！", "gold");
      }

      if (res.won) {
        this.updateHud();
        setTimeout(() => this.handleWin(), 340);
      } else {
        this.deadlockState = Engine.checkQuickDeadlock(this.state);
        if (this.deadlockState.stuck) {
          this.audio.playDeadlock();
        }
        this.updateHud();
      }
    }

    finishActivePour(now) {
      if (!this.activePour) return;
      this.applyPourEffects(this.activePour, now);
      this.activePour = null;
    }

    handleUndo() {
      if (this.status !== "playing" || !this.state || this.state.history.length === 0) return;
      if (this.activePour) this.finishActivePour(performance.now());

      const useFree = this.freeUndosLeft > 0;
      if (!useFree && this.energy < UNDO_ENERGY_COST) return;

      const res = Engine.undoMove(this.state);
      if (!res.ok) return;

      if (useFree) this.freeUndosLeft -= 1;
      else this.energy = Math.max(0, this.energy - UNDO_ENERGY_COST);

      this.sealStreak = 0;
      this.selectedIdx = -1;
      this.hintAnim = null;
      this.deadlockState = { stuck: false, hardDeadlock: false };
      this.audio.playUndo();
      this.computeTubeLayout();
      this.updateHud();
      this.requestRender();
    }

    handleHint() {
      if (this.status !== "playing" || this.energy < HINT_ENERGY_COST) return;
      if (this.activePour) this.finishActivePour(performance.now());

      const hint = Engine.findHintMove(this.state);
      if (!hint.solvable || !hint.move) {
        this.deadlockState = { stuck: true, hardDeadlock: !Engine.hasAnyLegalMove(this.state) };
        this.audio.playDeadlock();
        this.showToast("⚠ 当前局势已无解，请先撤回或加半瓶", "danger");
        this.updateHud();
        return;
      }

      this.energy = Math.max(0, this.energy - HINT_ENERGY_COST);
      this.hintsUsed += 1;
      this.selectedIdx = hint.move.from;
      this.hintAnim = {
        from: hint.move.from,
        to: hint.move.to,
        start: performance.now(),
        dur: 2600,
      };
      this.audio.playHint();
      this.showToast(`💡 最优路径已标出（距通关约 ${hint.remainingSteps} 步）`, "gold");
      this.updateHud();
      this.requestRender();
    }

    handleAddExtraTube() {
      if (this.status !== "playing" || this.energy < ADD_TUBE_ENERGY_COST) return;
      if (this.activePour) this.finishActivePour(performance.now());

      const res = Engine.addExtraMiniTube(this.state);
      if (!res.ok) return;

      this.energy = Math.max(0, this.energy - ADD_TUBE_ENERGY_COST);
      this.extraTubesUsed += 1;
      this.selectedIdx = -1;
      this.deadlockState = { stuck: false, hardDeadlock: false };
      this.audio.playAddTube();
      this.computeTubeLayout();
      const rect = this.tubeRects[res.tubeIndex];
      if (rect) {
        this.spawnParticles(rect.cx, rect.y + rect.h * 0.5, "#67e8f9", 16);
        this.spawnFloatingText(rect.cx, rect.y - 8, res.upgraded ? "🧪 扩容至 4 格!" : "🧪 新增 2 格半瓶!", "#67e8f9");
      }
      this.showToast(res.upgraded ? "🧪 临时试瓶已扩充为完整 4 格！" : "🧪 已生成 2 格水晶半瓶！", "gold");
      this.updateHud();
      this.requestRender();
    }

    handleWin() {
      if (this.status !== "playing") return;
      this.status = "won";
      this.selectedIdx = -1;
      this.deadlockState = { stuck: false, hardDeadlock: false };
      this.audio.playWin();

      const moves = this.state.moves;
      const par = this.puzzle.parMoves;
      let stars = 1;
      if (moves <= par && this.extraTubesUsed === 0) stars = 3;
      else if (moves <= par + 5) stars = 2;

      const parBonus = moves <= par ? (par - moves + 2) * 35 : 0;
      const cleanBonus = this.extraTubesUsed === 0 ? 200 : 0;
      this.score += parBonus + cleanBonus;
      if (this.score > this.save.bestScore) this.save.bestScore = this.score;

      const recordKey = this.mode === "level" ? `lv-${this.currentLevel}` : this.mode === "daily" ? `daily-${this.puzzle.dateKey}` : `zen-${this.zenStage}`;
      const prevBestMoves = Number(this.save.levelBestMoves[recordKey]) || 0;
      const bestMoves = prevBestMoves > 0 ? Math.min(prevBestMoves, moves) : moves;
      this.save.levelBestMoves[recordKey] = bestMoves;

      if (this.mode === "level") {
        const prevStars = Number(this.save.levelStars[this.currentLevel]) || 0;
        if (stars > prevStars) this.save.levelStars[this.currentLevel] = stars;
        if (this.currentLevel + 1 > this.save.highestLevel) {
          this.save.highestLevel = this.currentLevel + 1;
        }
        this.dom.winBadge.textContent = `第 ${this.currentLevel} 关 · ${this.puzzle.title}`;
        this.dom.btnWinNext.textContent = `第 ${this.currentLevel + 1} 关 →`;
      } else if (this.mode === "daily") {
        this.save.dailyRecords[this.puzzle.dateKey] = { cleared: true, moves, stars, score: this.score };
        this.dom.winBadge.textContent = `每日秘药 ${this.puzzle.dateKey}`;
        this.dom.btnWinNext.textContent = "回到闯关 →";
      } else {
        this.dom.winBadge.textContent = `禅意调配 #${this.zenStage}`;
        this.dom.btnWinNext.textContent = "下一盘 →";
      }

      persistSave(this.save);
      this.updateHud();

      this.dom.winTitle.textContent = stars === 3 ? "大师级完美调配！" : "琉璃全部归纯！";
      this.dom.winStars.forEach((s, i) => s.classList.toggle("lit", i < stars));
      this.dom.winParNote.textContent =
        moves <= par
          ? `步数 ${moves} / 目标 ${par} · 达成三星精准解法！`
          : `步数 ${moves} / 目标 ${par} · 精简 ${moves - par} 步可拿三星`;
      this.dom.winScore.textContent = String(this.score);
      this.dom.winMoves.textContent = `${moves} 步`;
      this.dom.winBestMoves.textContent = `${bestMoves} 步`;
      this.dom.winAssist.textContent = `${this.state.undosUsed} / ${this.extraTubesUsed}`;
      this.dom.modalWin.classList.remove("hidden");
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
          <span class="level-tag">${cfg.badge}</span>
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

    spawnParticles(x, y, color, count) {
      const n = Math.min(18, count || 12);
      for (let i = 0; i < n; i += 1) {
        const angle = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.4;
        const speed = 50 + Math.random() * 115;
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 35,
          r: 1.8 + Math.random() * 2.2,
          color,
          life: 0,
          maxLife: 0.36 + Math.random() * 0.18,
        });
      }
    }

    spawnFloatingText(x, y, text, color) {
      this.floatingTexts.push({
        x,
        y,
        text,
        color: color || "#ffffff",
        life: 0,
        maxLife: 0.85,
      });
    }

    // =========================================================================
    // Event-Driven Zero-Idle-Heat Loop (0 FPS when nothing is animating!)
    // =========================================================================
    requestRender() {
      if (this.rafId !== null) return;
      this.lastTs = performance.now();
      this.rafId = requestAnimationFrame((ts) => this.tick(ts));
    }

    stopLoop() {
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    tick(now) {
      this.rafId = null;
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
      this.lastTs = now;

      const keepGoing = this.updateAnimations(dt, now);
      this.render(now);
      this.framesRendered += 1;

      if (keepGoing && !document.hidden) {
        this.rafId = requestAnimationFrame((ts) => this.tick(ts));
      }
    }

    updateAnimations(dt, now) {
      let active = false;

      // 1. Bottle selection lift tweens
      for (let i = 0; i < this.liftProgress.length; i += 1) {
        const target = i === this.selectedIdx ? 1 : 0;
        const cur = this.liftProgress[i];
        if (Math.abs(target - cur) > 0.008) {
          const step = dt * 8.5;
          this.liftProgress[i] = target > cur ? Math.min(1, cur + step) : Math.max(0, cur - step);
          active = true;
        } else {
          this.liftProgress[i] = target;
        }
      }

      // 2. Active pour animation
      if (this.activePour) {
        const p = (now - this.activePour.start) / this.activePour.duration;
        if (p >= 0.76 && !this.activePour.effectsApplied) {
          this.applyPourEffects(this.activePour, now);
        }
        if (p >= 1) {
          this.finishActivePour(now);
        } else {
          active = true;
        }
      }

      // 3. Timed effects
      this.shakeTimers.forEach((v, k) => {
        if (now - v.start >= v.dur) this.shakeTimers.delete(k);
        else active = true;
      });
      this.corkAnims.forEach((v, k) => {
        if (now - v.start >= v.dur) this.corkAnims.delete(k);
        else active = true;
      });
      for (let i = this.revealAnims.length - 1; i >= 0; i -= 1) {
        if (now - this.revealAnims[i].start >= this.revealAnims[i].dur) this.revealAnims.splice(i, 1);
        else active = true;
      }
      if (this.hintAnim) {
        if (now - this.hintAnim.start >= this.hintAnim.dur) this.hintAnim = null;
        else active = true;
      }

      // 4. Particles
      for (let i = this.particles.length - 1; i >= 0; i -= 1) {
        const pt = this.particles[i];
        pt.life += dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 260 * dt;
        if (pt.life >= pt.maxLife) this.particles.splice(i, 1);
        else active = true;
      }

      // 5. Floating texts
      for (let i = this.floatingTexts.length - 1; i >= 0; i -= 1) {
        const ft = this.floatingTexts[i];
        ft.life += dt;
        ft.y -= 32 * dt;
        if (ft.life >= ft.maxLife) this.floatingTexts.splice(i, 1);
        else active = true;
      }

      return active;
    }

    // =========================================================================
    // Crystal Glass & Liquid Renderer (Zero shadowBlur, Crisp Specular Layers)
    // =========================================================================
    render(now) {
      const ctx = this.ctx;
      ctx.save();
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.clearRect(0, 0, this.canvasW, this.canvasH);

      if (!this.state) {
        ctx.restore();
        return;
      }

      // Subtle shelf lines beneath each row
      const rowBottoms = new Set();
      for (let i = 0; i < this.tubeRects.length; i += 1) {
        rowBottoms.add(this.tubeRects[i].y + this.tubeRects[i].h);
      }
      rowBottoms.forEach((by) => {
        const grad = ctx.createLinearGradient(20, by + 6, this.canvasW - 20, by + 6);
        grad.addColorStop(0, "rgba(56, 189, 248, 0)");
        grad.addColorStop(0.5, "rgba(125, 211, 252, 0.2)");
        grad.addColorStop(1, "rgba(56, 189, 248, 0)");
        ctx.fillStyle = grad;
        ctx.fillRect(20, by + 6, this.canvasW - 40, 2);
      });

      // Compute pour stream geometry if pouring
      let pourVisual = null;
      if (this.activePour) {
        pourVisual = this.computePourPose(this.activePour, now);
      }

      // Draw all non-pouring tubes first (so the flying pouring bottle always draws on top!)
      for (let i = 0; i < this.state.tubes.length; i += 1) {
        if (this.activePour && i === this.activePour.fromIdx) continue;
        this.drawStaticTube(ctx, i, now, pourVisual);
      }

      // Draw liquid pour stream + flying tilted source bottle on top
      if (this.activePour && pourVisual) {
        if (pourVisual.streamAlpha > 0.02) {
          this.drawPourStream(ctx, pourVisual, this.activePour.color);
        }
        this.drawFlyingSourceTube(ctx, this.activePour, pourVisual, now);
      }

      // Draw hint arc if active
      if (this.hintAnim) {
        this.drawHintArc(ctx, this.hintAnim, now);
      }

      // Particles
      for (let i = 0; i < this.particles.length; i += 1) {
        const pt = this.particles[i];
        const alpha = clamp(1 - pt.life / pt.maxLife, 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Floating feedback text
      for (let i = 0; i < this.floatingTexts.length; i += 1) {
        const ft = this.floatingTexts[i];
        const alpha = clamp(1 - ft.life / ft.maxLife, 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = "800 13px -apple-system, BlinkMacSystemFont, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "rgba(5, 10, 22, 0.85)";
        ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }

      ctx.restore();
    }

    computePourPose(pour, now) {
      const p = clamp((now - pour.start) / pour.duration, 0, 1);
      const srcR = this.tubeRects[pour.fromIdx];
      const dstR = this.tubeRects[pour.toIdx];
      const dirSign = pour.pourFromLeft ? 1 : -1; // +1 means tilted clockwise (mouth points right)

      // Hover target coordinates where source mouth aligns cleanly above destination mouth
      const hoverCx = dstR.cx - dirSign * (srcR.w * 0.92 + 6);
      const hoverCy = Math.max(srcR.h * 0.42 + 12, dstR.y - srcR.h * 0.14);
      const homeCx = srcR.cx;
      const homeCy = srcR.y + srcR.h * 0.5;

      let cx = homeCx;
      let cy = homeCy;
      let angle = 0;
      let pourFrac = 0;
      let streamAlpha = 0;

      if (p < 0.26) {
        const t = easeOutCubic(p / 0.26);
        cx = homeCx + (hoverCx - homeCx) * t;
        cy = homeCy + (hoverCy - homeCy) * t - Math.sin(t * Math.PI) * 26;
        angle = dirSign * 0.22 * t;
      } else if (p < 0.76) {
        const t = (p - 0.26) / 0.5;
        const tiltIn = easeOutCubic(Math.min(1, t / 0.18));
        cx = hoverCx;
        cy = hoverCy;
        angle = dirSign * (0.22 + 0.88 * tiltIn); // ~63 degrees
        pourFrac = easeInOutCubic(t);
        streamAlpha = t < 0.08 ? t / 0.08 : t > 0.9 ? (1 - t) / 0.1 : 1;
      } else {
        const t = easeInOutCubic((p - 0.76) / 0.24);
        cx = hoverCx + (homeCx - hoverCx) * t;
        cy = hoverCy + (homeCy - hoverCy) * t - Math.sin(t * Math.PI) * 18;
        angle = dirSign * 1.1 * (1 - t);
        pourFrac = 1;
      }

      // Calculate source spout lip position in world space
      const localSpoutX = dirSign * (srcR.w * 0.42);
      const localSpoutY = -srcR.h * 0.49;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const spoutX = cx + localSpoutX * cosA - localSpoutY * sinA;
      const spoutY = cy + localSpoutX * sinA + localSpoutY * cosA;

      const dstTube = this.state.tubes[pour.toIdx];
      const visualDstUnits = pour.startDstCount + pour.amount * pourFrac;
      const dstInnerBottom = dstR.y + dstR.h - 4;
      const dstHeadroom = Math.max(15, Math.round(dstR.h * 0.13));
      const dstInnerH = dstR.h - dstHeadroom - 4;
      const dstSurfaceY = dstInnerBottom - (visualDstUnits / dstTube.capacity) * dstInnerH;

      return {
        p,
        cx,
        cy,
        angle,
        pourFrac,
        streamAlpha,
        spoutX,
        spoutY,
        targetX: dstR.cx,
        targetY: dstSurfaceY,
      };
    }

    drawPourStream(ctx, pose, colorId) {
      const col = Engine.LIQUID_COLORS[colorId] || Engine.LIQUID_COLORS[0];
      ctx.save();
      ctx.globalAlpha = pose.streamAlpha * 0.94;
      ctx.lineCap = "round";

      const midX = (pose.spoutX + pose.targetX) * 0.5;
      const ctrlX = pose.targetX;
      const ctrlY = Math.min(pose.spoutY + 12, (pose.spoutY + pose.targetY) * 0.45);

      // Outer liquid stream
      ctx.strokeStyle = col.main;
      ctx.lineWidth = 6.2;
      ctx.beginPath();
      ctx.moveTo(pose.spoutX, pose.spoutY);
      ctx.quadraticCurveTo(ctrlX, ctrlY, pose.targetX, pose.targetY + 3);
      ctx.stroke();

      // Specular inner sheen on stream
      ctx.strokeStyle = col.top;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(pose.spoutX, pose.spoutY);
      ctx.quadraticCurveTo((midX + ctrlX) * 0.5, ctrlY, pose.targetX, pose.targetY + 2);
      ctx.stroke();

      // Small splash ripple ring on destination surface
      ctx.strokeStyle = col.top;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(pose.targetX, pose.targetY, 7 + Math.sin(pose.p * 26) * 2.5, 2.4, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    drawStaticTube(ctx, idx, now, pourVisual) {
      const tube = this.state.tubes[idx];
      const r = this.tubeRects[idx];
      if (!tube || !r) return;

      const lift = easeOutCubic(this.liftProgress[idx] || 0);
      let shakeX = 0;
      const shake = this.shakeTimers.get(idx);
      if (shake) {
        const st = clamp((now - shake.start) / shake.dur, 0, 1);
        shakeX = Math.sin(st * Math.PI * 5) * (1 - st) * 6;
      }

      const isValidTarget =
        this.selectedIdx !== -1 &&
        this.selectedIdx !== idx &&
        !this.activePour &&
        Engine.canPour(this.state, this.selectedIdx, idx).ok;

      // Soft pedestal halo under valid targets or selected bottle
      if (lift > 0.05 || isValidTarget) {
        ctx.save();
        ctx.fillStyle = lift > 0.05 ? "rgba(56, 189, 248, 0.24)" : "rgba(52, 211, 153, 0.22)";
        ctx.beginPath();
        ctx.ellipse(r.cx, r.y + r.h + 5, r.w * 0.56, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // If this tube is the destination of an active pour, render interpolated liquid height
      let overrideLayers = null;
      let overrideHidden = null;
      let partialTop = null;
      if (this.activePour && idx === this.activePour.toIdx && pourVisual) {
        const baseCount = this.activePour.startDstCount;
        overrideLayers = tube.layers.slice(0, baseCount);
        overrideHidden = tube.hidden.slice(0, baseCount);
        const addedUnits = this.activePour.amount * pourVisual.pourFrac;
        if (addedUnits > 0.005) {
          partialTop = { color: this.activePour.color, heightUnits: addedUnits, ripple: pourVisual.streamAlpha };
        }
      }

      const drawY = r.y - lift * 18;
      ctx.save();
      ctx.translate(r.cx + shakeX, drawY + r.h * 0.5);
      this.drawBottleShape(
        ctx,
        r.w,
        r.h,
        tube,
        idx,
        now,
        overrideLayers || tube.layers,
        overrideHidden || tube.hidden,
        partialTop,
        lift > 0.5,
        isValidTarget
      );
      ctx.restore();
    }

    drawFlyingSourceTube(ctx, pour, pose, now) {
      const tube = this.state.tubes[pour.fromIdx];
      const r = this.tubeRects[pour.fromIdx];
      // Reconstruct source pre-pour layers minus drained amount
      const remainingFloat = pour.startSrcCount - pour.amount * pose.pourFrac;
      const solidBaseCount = pour.endSrcCount;
      const baseLayers = tube.layers.slice(0, solidBaseCount);
      const baseHidden = tube.hidden.slice(0, solidBaseCount);
      const drainingUnits = Math.max(0, remainingFloat - solidBaseCount);
      const partialTop = drainingUnits > 0.01 ? { color: pour.color, heightUnits: drainingUnits, ripple: 0 } : null;

      ctx.save();
      ctx.translate(pose.cx, pose.cy);
      ctx.rotate(pose.angle);
      this.drawBottleShape(ctx, r.w, r.h, tube, pour.fromIdx, now, baseLayers, baseHidden, partialTop, true, false);
      ctx.restore();
    }

    traceBottleInnerPath(ctx, w, h) {
      const hw = w * 0.5 - 3;
      const topY = -h * 0.5 + 8;
      const botY = h * 0.5 - 3;
      const radius = hw;
      ctx.beginPath();
      ctx.moveTo(-hw, topY);
      ctx.lineTo(-hw, botY - radius);
      ctx.arc(0, botY - radius, radius, Math.PI, 0, true);
      ctx.lineTo(hw, topY);
      ctx.closePath();
    }

    drawBottleShape(ctx, w, h, tube, tubeIdx, now, layers, hiddenFlags, partialTop, isSelected, isValidTarget) {
      const hw = w * 0.5;
      const topY = -h * 0.5;
      const botY = h * 0.5;
      const headroom = Math.max(15, Math.round(h * 0.13));
      const innerTopY = topY + headroom;
      const innerBotY = botY - 3;
      const innerH = innerBotY - innerTopY;
      const unitH = innerH / tube.capacity;

      // 1. Subtle interior glass fill
      this.traceBottleInnerPath(ctx, w, h);
      ctx.fillStyle = tube.unlocked ? "rgba(18, 30, 58, 0.52)" : "rgba(15, 23, 42, 0.72)";
      ctx.fill();

      // 2. Clipped liquid layers
      ctx.save();
      this.traceBottleInnerPath(ctx, w, h);
      ctx.clip();

      let curY = innerBotY;
      const totalUnitsDrawn = layers.length + (partialTop ? partialTop.heightUnits : 0);

      for (let i = 0; i < layers.length; i += 1) {
        const segTop = curY - unitH;
        const isHidden = Boolean(hiddenFlags && hiddenFlags[i]);
        this.drawLiquidSegment(ctx, -hw, segTop, w, unitH + 0.8, layers[i], isHidden, i === layers.length - 1 && !partialTop, 0);

        // Brief reveal shimmer on newly unveiled mystery layer
        for (let ri = 0; ri < this.revealAnims.length; ri += 1) {
          const ra = this.revealAnims[ri];
          if (ra.tubeIdx === tubeIdx && ra.layerIdx === i) {
            const t = clamp((now - ra.start) / ra.dur, 0, 1);
            ctx.fillStyle = `rgba(255, 255, 255, ${(1 - t) * 0.65})`;
            ctx.fillRect(-hw, segTop, w, unitH);
          }
        }
        curY = segTop;
      }

      if (partialTop && partialTop.heightUnits > 0.01) {
        const ph = partialTop.heightUnits * unitH;
        const segTop = curY - ph;
        this.drawLiquidSegment(ctx, -hw, segTop, w, ph + 0.8, partialTop.color, false, true, partialTop.ripple);
      }

      // Top liquid surface meniscus highlight
      if (totalUnitsDrawn > 0.05) {
        const surfaceY = innerBotY - totalUnitsDrawn * unitH;
        const topColorId = partialTop ? partialTop.color : layers[layers.length - 1];
        const col = Engine.LIQUID_COLORS[topColorId] || Engine.LIQUID_COLORS[0];
        ctx.fillStyle = col.top;
        ctx.globalAlpha = 0.78;
        ctx.beginPath();
        ctx.ellipse(0, surfaceY + 0.5, hw - 3.5, Math.min(4.2, w * 0.085), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      // Vertical crystal specular sheen inside glass
      const sheenGrad = ctx.createLinearGradient(-hw + 4, 0, -hw + w * 0.34, 0);
      sheenGrad.addColorStop(0, "rgba(255, 255, 255, 0.28)");
      sheenGrad.addColorStop(0.55, "rgba(255, 255, 255, 0.07)");
      sheenGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = sheenGrad;
      ctx.fillRect(-hw + 4, topY + 6, w * 0.26, h - 14);

      ctx.restore();

      // 3. Outer glass tube outline + flared lip rim
      const outerR = hw;
      const rimW = hw + 3.2;
      ctx.beginPath();
      ctx.moveTo(-hw, topY + 7);
      ctx.lineTo(-hw, botY - outerR);
      ctx.arc(0, botY - outerR, outerR, Math.PI, 0, true);
      ctx.lineTo(hw, topY + 7);
      ctx.strokeStyle = isSelected
        ? "#67e8f9"
        : isValidTarget
          ? "#6ee7b7"
          : tube.completed
            ? "#fbbf24"
            : tube.isExtra
              ? "#7dd3fc"
              : "rgba(203, 224, 255, 0.48)";
      ctx.lineWidth = isSelected || isValidTarget || tube.completed ? 2.2 : 1.65;
      ctx.stroke();

      // Flared glass mouth rim
      ctx.beginPath();
      ctx.roundRect(-rimW, topY + 1, rimW * 2, 6.5, 3.2);
      ctx.fillStyle = isSelected ? "rgba(103, 232, 249, 0.32)" : "rgba(226, 240, 255, 0.2)";
      ctx.fill();
      ctx.strokeStyle = isSelected ? "#a5f3fc" : "rgba(226, 240, 255, 0.56)";
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Capacity tag for 2-slot mini extra vial
      if (tube.isExtra && tube.capacity < Engine.STANDARD_CAPACITY) {
        ctx.fillStyle = "rgba(14, 165, 233, 0.88)";
        ctx.beginPath();
        ctx.roundRect(-14, botY - 15, 28, 13, 6);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.font = "800 9px -apple-system, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("半瓶", 0, botY - 8.2);
      }

      // 4. Sealed empty bottle lock overlay
      if (!tube.unlocked) {
        ctx.save();
        // Diagonal golden crystal seals
        ctx.strokeStyle = "rgba(251, 191, 36, 0.45)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-hw + 3, -16);
        ctx.lineTo(hw - 3, 16);
        ctx.moveTo(hw - 3, -16);
        ctx.lineTo(-hw + 3, 16);
        ctx.stroke();

        // Lock medallion
        ctx.fillStyle = "#1e293b";
        ctx.beginPath();
        ctx.arc(0, 0, Math.min(14, hw * 0.65), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#fbbf24";
        ctx.lineWidth = 1.8;
        ctx.stroke();

        ctx.fillStyle = "#fde68a";
        ctx.font = "700 12px -apple-system, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("🔒", 0, 0.5);

        const need = Math.max(1, tube.unlockAt - this.state.sealedCount);
        ctx.fillStyle = "#fde68a";
        ctx.font = "700 9.5px -apple-system, sans-serif";
        ctx.fillText(`封${need}瓶开`, 0, 22);
        ctx.restore();
      }

      // 5. Cork stopper on completed 4/4 bottle
      if (tube.completed) {
        const anim = this.corkAnims.get(tubeIdx);
        let dropOffset = 0;
        if (anim) {
          const t = clamp((now - anim.start) / anim.dur, 0, 1);
          dropOffset = -(1 - easeOutCubic(t)) * 24;
        }
        ctx.save();
        ctx.translate(0, topY - 4 + dropOffset);
        // Tapered wooden/gold cork
        const corkW = Math.min(18, w * 0.42);
        ctx.beginPath();
        ctx.moveTo(-corkW * 0.62, -6);
        ctx.lineTo(corkW * 0.62, -6);
        ctx.lineTo(corkW * 0.48, 8);
        ctx.lineTo(-corkW * 0.48, 8);
        ctx.closePath();
        const corkGrad = ctx.createLinearGradient(-corkW * 0.6, 0, corkW * 0.6, 0);
        corkGrad.addColorStop(0, "#b45309");
        corkGrad.addColorStop(0.45, "#fbbf24");
        corkGrad.addColorStop(1, "#92400e");
        ctx.fillStyle = corkGrad;
        ctx.fill();
        ctx.strokeStyle = "#fef3c7";
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.restore();
      }
    }

    drawLiquidSegment(ctx, x, y, w, h, colorId, isHidden, isTop, rippleAlpha) {
      if (isHidden) {
        // Frosted mystery veil
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = "rgba(148, 163, 184, 0.16)";
        ctx.fillRect(x, y, w, 2);
        ctx.fillStyle = "#94a3b8";
        ctx.font = `800 ${Math.max(11, Math.round(Math.min(w * 0.34, h * 0.56)))}px ui-monospace, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("?", x + w * 0.5, y + h * 0.52);
        return;
      }

      const col = Engine.LIQUID_COLORS[colorId] || Engine.LIQUID_COLORS[0];
      const grad = ctx.createLinearGradient(x, y, x + w, y + h);
      grad.addColorStop(0, col.top);
      grad.addColorStop(0.35, col.main);
      grad.addColorStop(1, col.dark);
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, w, h);

      // Subtle band separator line for crisp layer count readability
      if (!isTop) {
        ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
        ctx.fillRect(x, y, w, 1);
      } else if (rippleAlpha > 0.05) {
        ctx.fillStyle = "rgba(255, 255, 255, 0.25)";
        ctx.fillRect(x, y, w, 2.5);
      }

      // Colorblind symbol assist
      if (this.symbolAssist && h >= 14) {
        ctx.fillStyle = colorId === 9 ? "rgba(15, 23, 42, 0.78)" : "rgba(255, 255, 255, 0.82)";
        ctx.font = `700 ${Math.max(10, Math.round(Math.min(w * 0.3, h * 0.48)))}px -apple-system, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(col.symbol, x + w * 0.5, y + h * 0.52);
      }
    }

    drawHintArc(ctx, hint, now) {
      const fromR = this.tubeRects[hint.from];
      const toR = this.tubeRects[hint.to];
      if (!fromR || !toR) return;
      const t = clamp((now - hint.start) / hint.dur, 0, 1);
      const alpha = t < 0.12 ? t / 0.12 : t > 0.82 ? (1 - t) / 0.18 : 1;

      const x1 = fromR.cx;
      const y1 = fromR.y - 16;
      const x2 = toR.cx;
      const y2 = toR.y - 12;
      const midX = (x1 + x2) * 0.5;
      const midY = Math.min(y1, y2) - 34;

      ctx.save();
      ctx.globalAlpha = alpha * 0.92;
      ctx.strokeStyle = "#fde68a";
      ctx.lineWidth = 2.6;
      ctx.setLineDash([6, 5]);
      ctx.lineDashOffset = -(now * 0.045);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(midX, midY, x2, y2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Target arrow head
      ctx.fillStyle = "#fde68a";
      ctx.beginPath();
      ctx.moveTo(x2, y2 + 5);
      ctx.lineTo(x2 - 6, y2 - 5);
      ctx.lineTo(x2 + 6, y2 - 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    exposeDebug() {
      window.__waterSortDebug = {
        getSnapshot: () => ({
          mode: this.mode,
          level: this.currentLevel,
          colors: this.puzzle ? this.puzzle.colors : 0,
          tubeCount: this.state ? this.state.tubes.length : 0,
          moves: this.state ? this.state.moves : 0,
          parMoves: this.puzzle ? this.puzzle.parMoves : 0,
          sealedCount: this.state ? this.state.sealedCount : 0,
          score: this.score,
          energy: this.energy,
          freeUndosLeft: this.freeUndosLeft,
          status: this.status,
          selectedIdx: this.selectedIdx,
          rafActive: this.rafId !== null,
          framesRendered: this.framesRendered,
          deadlock: this.deadlockState,
          symbolAssist: this.symbolAssist,
        }),
        loadLevel: (lv) => this.startMode("level", lv),
        loadDaily: (key) => {
          this.mode = "daily";
          this.puzzle = Engine.generatePuzzle(Engine.getDailyConfig(key));
          this.resetRunState();
        },
        findHint: () => Engine.findHintMove(this.state),
        tapTube: (idx) => this.tapTubeByIndex(idx),
        pourMove: (from, to) => this.startPour(from, to),
        finishPourNow: () => this.finishActivePour(performance.now()),
      };
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    new WaterSortGame();
  });
})();
