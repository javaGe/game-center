/* ============================================================
   俄罗斯方块消消乐 v2.0 — 核心引擎、智能提示 AI、道具与全特效管线
   ============================================================ */

(function () {
  const GRID_SIZE = 8;
  const STORAGE_KEY = "tetris_block_blast_save_v1";
  const COMBO_GRACE_MOVES = 3;
  const {
    SKINS,
    ACHIEVEMENTS,
    COLOR_KEYS,
    PIECE_TEMPLATES,
    HANDCRAFTED_LEVELS,
    seededRand,
    getTodayKey,
    getLevelConfig,
    getDailyChallengeConfig,
    getEndlessConfig,
  } = window.GAME_DATA;

  const sfx = new window.SoundFX();

  const dom = {
    shell: document.getElementById("game-shell"),
    bubblesLayer: document.getElementById("bubbles-layer"),
    hud: document.querySelector(".hud"),
    modeSwitcher: document.getElementById("mode-switcher"),
    modePills: Array.from(document.querySelectorAll(".mode-pill")),
    dailyDot: document.getElementById("daily-dot"),
    levelTitle: document.getElementById("level-title"),
    goalTag: document.getElementById("goal-tag"),
    comboPill: document.getElementById("combo-pill"),
    comboText: document.getElementById("combo-text"),
    comboPips: Array.from(document.querySelectorAll("#combo-pips .pip")),
    badgeCurrent: document.getElementById("badge-current"),
    badgeTarget: document.getElementById("badge-target"),
    currentScore: document.getElementById("current-score"),
    targetScore: document.getElementById("target-score"),
    progressFill: document.getElementById("progress-fill"),
    progressCaption: document.getElementById("progress-caption"),
    boardFrame: document.getElementById("board-frame"),
    boardCanvas: document.getElementById("board-canvas"),
    fxCanvas: document.getElementById("fx-canvas"),
    floatingTexts: document.getElementById("floating-texts"),
    toolModeBanner: document.getElementById("tool-mode-banner"),
    toolModeText: document.getElementById("tool-mode-text"),
    btnCancelTool: document.getElementById("btn-cancel-tool"),
    pieceTray: document.getElementById("piece-tray"),
    slots: [0, 1, 2].map((i) => ({
      el: document.getElementById(`slot-${i}`),
      canvas: document.getElementById(`tray-canvas-${i}`),
      badge: document.getElementById(`slot-badge-${i}`),
    })),
    toolDock: document.getElementById("tool-dock"),
    toolBtns: {
      hint: document.getElementById("tool-hint"),
      undo: document.getElementById("tool-undo"),
      rotate: document.getElementById("tool-rotate"),
      refresh: document.getElementById("tool-refresh"),
      hammer: document.getElementById("tool-hammer"),
    },
    toolCounts: {
      hint: document.getElementById("count-hint"),
      undo: document.getElementById("count-undo"),
      rotate: document.getElementById("count-rotate"),
      refresh: document.getElementById("count-refresh"),
      hammer: document.getElementById("count-hammer"),
    },
    bottomBar: document.querySelector(".bottom-bar"),
    dragCanvas: document.getElementById("drag-canvas"),
    modalOverlay: document.getElementById("modal-overlay"),
    modals: {
      win: document.getElementById("modal-win"),
      gameover: document.getElementById("modal-gameover"),
      help: document.getElementById("modal-help"),
      rank: document.getElementById("modal-rank"),
      skin: document.getElementById("modal-skin"),
      settings: document.getElementById("modal-settings"),
    },
    winStars: Array.from(document.querySelectorAll("#win-stars .star")),
    winTitle: document.getElementById("win-title"),
    winSubtitle: document.getElementById("win-subtitle"),
    winRewardPill: document.getElementById("win-reward-pill"),
    winScore: document.getElementById("win-score"),
    winCombo: document.getElementById("win-combo"),
    winTotal: document.getElementById("win-total"),
    btnNextLevel: document.getElementById("btn-next-level"),
    gameoverSubtitle: document.getElementById("gameover-subtitle"),
    gameoverScore: document.getElementById("gameover-score"),
    gameoverTarget: document.getElementById("gameover-target"),
    btnRescue: document.getElementById("btn-rescue"),
    btnRetryLevel: document.getElementById("btn-retry-level"),
    rankTabs: Array.from(document.querySelectorAll("[data-rank-tab]")),
    rankMyLevel: document.getElementById("rank-my-level"),
    rankMyEndless: document.getElementById("rank-my-endless"),
    rankMyStars: document.getElementById("rank-my-stars"),
    rankList: document.getElementById("rank-list"),
    achList: document.getElementById("ach-list"),
    skinGrid: document.getElementById("skin-grid"),
    toggleSound: document.getElementById("toggle-sound"),
    toggleVoice: document.getElementById("toggle-voice"),
    toggleHaptic: document.getElementById("toggle-haptic"),
    toggleShake: document.getElementById("toggle-shake"),
    levelPickerGrid: document.getElementById("level-picker-grid"),
    btnRestartCurrent: document.getElementById("btn-restart-current"),
    btnResetAll: document.getElementById("btn-reset-all"),
    btnHelp: document.getElementById("btn-help"),
    btnRank: document.getElementById("btn-rank"),
    btnSkin: document.getElementById("btn-skin"),
    btnSettings: document.getElementById("btn-settings"),
  };

  const boardCtx = dom.boardCanvas.getContext("2d");
  const fxCtx = dom.fxCanvas.getContext("2d");
  const dragCtx = dom.dragCanvas.getContext("2d");

  const metrics = {
    dpr: Math.min(window.devicePixelRatio || 1, 2),
    cellSize: 42,
    boardPixelSize: 336,
    trayCellSize: 20,
    boardRect: { left: 0, top: 0, width: 336, height: 336 },
  };

  const DEFAULT_TOOLS = () => ({ undo: 2, rotate: 2, refresh: 1, hammer: 1 });

  const state = {
    mode: "adventure", // "adventure" | "endless" | "daily"
    level: 1,
    highestLevel: 1,
    goalType: "score", // "score" | "pearl" | "ice" | "endless"
    goalProgress: 0,
    goalTarget: 100,
    levelName: "初入深海",
    dailyDateKey: getTodayKey(),
    levelScore: 0,
    targetScore: 100,
    totalScore: 0,
    bestScore: 0,
    endlessBest: 0,
    endlessMilestone: 500,
    combo: 0,
    comboWindow: 0,
    maxComboInLevel: 1,
    movesCount: 0,
    toolsUsedInLevel: 0,
    tools: DEFAULT_TOOLS(),
    rescueLeft: 1,
    grid: Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(null)),
    tray: [null, null, null],
    skinId: "ocean",
    soundEnabled: true,
    voiceEnabled: true,
    hapticEnabled: true,
    shakeEnabled: true,
    status: "playing", // "playing" | "won" | "gameover"
    levelStars: {},
    achievements: [],
    totalPearls: 0,
    dailyCompleted: [],
    dailyStreak: 0,
    modeSnapshots: {},
  };

  // Runtime interaction & animation state
  let activeToolMode = null; // null | "hammer" | "rotate"
  let hintState = null; // { slotIdx, row, col, rows, cols, evalScore, startTime }
  let undoStack = [];
  let dailyRng = null;
  let dragState = null;
  let lastHoverKey = "";
  let animFrameId = null;
  let hitStopUntil = 0;
  let activeRankTab = "board";
  let endlessNewBestAnnounced = false;
  let dragLayerActive = false;
  let fxLayerActive = false;
  let lastHintRenderAt = 0;

  const renderCache = {
    boardBgCanvas: null,
    boardBgKey: "",
    blockSprites: new Map(),
  };

  function invalidateRenderCache() {
    renderCache.boardBgCanvas = null;
    renderCache.boardBgKey = "";
    renderCache.blockSprites.clear();
  }

  function setDragLayerActive(active) {
    if (dragLayerActive === active) return;
    dragLayerActive = active;
    dom.dragCanvas.style.display = active ? "block" : "none";
  }

  function setFxLayerActive(active) {
    if (fxLayerActive === active) return;
    fxLayerActive = active;
    dom.fxCanvas.style.visibility = active ? "visible" : "hidden";
  }

  const particles = [];
  const clearAnims = [];
  const placeAnims = [];
  const beamAnims = [];
  const ringAnims = [];
  const flyingOrbs = [];
  const returnAnims = [];

  // ==================== Cell & Matrix Helpers ====================
  function normalizeCell(cell) {
    if (!cell) return null;
    if (typeof cell === "string") return { color: cell };
    if (typeof cell === "object" && cell.color) {
      const out = { color: cell.color };
      if (cell.pearl) out.pearl = true;
      if (cell.ice && cell.ice > 0) out.ice = cell.ice;
      return out;
    }
    return null;
  }

  function cloneGrid(grid) {
    return grid.map((row) =>
      row.map((cell) => {
        const norm = normalizeCell(cell);
        return norm ? { ...norm } : null;
      })
    );
  }

  function clonePiece(piece) {
    if (!piece) return null;
    // Sanitize legacy saves that contained a removed bomb piece
    if (piece.special === "bomb") {
      return {
        id: "dot1",
        cells: [[1]],
        rows: 1,
        cols: 1,
        color: piece.color || "o",
        special: null,
      };
    }
    return {
      ...piece,
      cells: piece.cells.map((r) => r.slice()),
    };
  }

  function rotateMatrixCW(cells) {
    const rows = cells.length;
    const cols = cells[0].length;
    const out = Array.from({ length: cols }, () => Array(rows).fill(0));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        out[c][rows - 1 - r] = cells[r][c];
      }
    }
    return out;
  }

  function matricesEqual(a, b) {
    if (a.length !== b.length || a[0].length !== b[0].length) return false;
    for (let r = 0; r < a.length; r++) {
      for (let c = 0; c < a[0].length; c++) {
        if (a[r][c] !== b[r][c]) return false;
      }
    }
    return true;
  }

  function isPieceRotatable(piece) {
    if (!piece) return false;
    return !matricesEqual(piece.cells, rotateMatrixCW(piece.cells));
  }

  function countBoardOccupancy(grid = state.grid) {
    let count = 0;
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        if (grid[r][c]) count++;
      }
    }
    return count;
  }

  function countRemainingSpecials(grid = state.grid) {
    let pearls = 0;
    let ice = 0;
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const cell = grid[r][c];
        if (!cell) continue;
        if (cell.pearl) pearls++;
        if (cell.ice && cell.ice > 0) ice++;
      }
    }
    return { pearls, ice };
  }

  function getCurrentSkin() {
    return SKINS.find((s) => s.id === state.skinId) || SKINS[0];
  }

  function getTotalStars() {
    return Object.values(state.levelStars || {}).reduce((acc, v) => acc + (Number(v) || 0), 0);
  }

  function isTodayDailyDone() {
    return state.dailyCompleted.includes(getTodayKey());
  }

  // ==================== Persistence & Mode Snapshots ====================
  function captureCurrentModeSnapshot() {
    return {
      level: state.level,
      goalType: state.goalType,
      goalProgress: state.goalProgress,
      goalTarget: state.goalTarget,
      levelName: state.levelName,
      dailyDateKey: state.dailyDateKey,
      levelScore: state.levelScore,
      targetScore: state.targetScore,
      endlessMilestone: state.endlessMilestone,
      combo: state.combo,
      comboWindow: state.comboWindow,
      maxComboInLevel: state.maxComboInLevel,
      movesCount: state.movesCount,
      toolsUsedInLevel: state.toolsUsedInLevel,
      tools: { ...state.tools },
      rescueLeft: state.rescueLeft,
      grid: cloneGrid(state.grid),
      tray: state.tray.map(clonePiece),
      status: state.status,
    };
  }

  function restoreModeSnapshot(snap) {
    if (!snap || !Array.isArray(snap.grid) || snap.grid.length !== GRID_SIZE) return false;
    state.level = snap.level || 1;
    state.goalType = snap.goalType || "score";
    state.goalProgress = Number(snap.goalProgress) || 0;
    state.goalTarget = Number(snap.goalTarget) || snap.targetScore || 100;
    state.levelName = snap.levelName || `第 ${state.level} 关`;
    state.dailyDateKey = snap.dailyDateKey || getTodayKey();
    state.levelScore = Number(snap.levelScore) || 0;
    state.targetScore = Number(snap.targetScore) || 100;
    state.endlessMilestone = Number(snap.endlessMilestone) || 500;
    state.combo = Number(snap.combo) || 0;
    state.comboWindow = Number(snap.comboWindow) || 0;
    state.maxComboInLevel = Number(snap.maxComboInLevel) || 1;
    state.movesCount = Number(snap.movesCount) || 0;
    state.toolsUsedInLevel = Number(snap.toolsUsedInLevel) || 0;
    state.tools = snap.tools ? { ...DEFAULT_TOOLS(), ...snap.tools } : DEFAULT_TOOLS();
    state.rescueLeft = typeof snap.rescueLeft === "number" ? snap.rescueLeft : 1;
    state.grid = cloneGrid(snap.grid);
    state.tray = Array.isArray(snap.tray) ? snap.tray.map(clonePiece) : dealThreePieces();
    state.status = snap.status || "playing";
    undoStack = [];
    clearHint();
    cancelToolMode();
    return true;
  }

  function saveGame() {
    try {
      state.modeSnapshots[state.mode] = captureCurrentModeSnapshot();
      const payload = {
        mode: state.mode,
        level: state.mode === "adventure" ? state.level : (state.modeSnapshots.adventure?.level || state.level),
        highestLevel: state.highestLevel,
        levelScore: state.mode === "adventure" ? state.levelScore : (state.modeSnapshots.adventure?.levelScore || 0),
        targetScore: state.mode === "adventure" ? state.targetScore : (state.modeSnapshots.adventure?.targetScore || 100),
        totalScore: state.totalScore,
        bestScore: Math.max(state.bestScore, state.totalScore, state.endlessBest),
        endlessBest: state.endlessBest,
        combo: state.combo,
        comboWindow: state.comboWindow,
        maxComboInLevel: state.maxComboInLevel,
        tools: state.tools,
        rescueLeft: state.rescueLeft,
        grid: state.grid,
        tray: state.tray,
        skinId: state.skinId,
        soundEnabled: state.soundEnabled,
        voiceEnabled: state.voiceEnabled,
        hapticEnabled: state.hapticEnabled,
        shakeEnabled: state.shakeEnabled,
        levelStars: state.levelStars,
        totalStars: getTotalStars(),
        achievements: state.achievements,
        totalPearls: state.totalPearls,
        dailyCompleted: state.dailyCompleted,
        dailyStreak: state.dailyStreak,
        modeSnapshots: state.modeSnapshots,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (_) {}
  }

  function loadSavedGame() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (!data || typeof data !== "object") return null;
      return data;
    } catch (_) {
      return null;
    }
  }

  function unlockAchievement(achId) {
    if (state.achievements.includes(achId)) return;
    const def = ACHIEVEMENTS.find((a) => a.id === achId);
    if (!def) return;
    state.achievements.push(achId);
    saveGame();
    setTimeout(() => {
      sfx.achievement();
      spawnFloatingText(`🎖️ 解锁成就：${def.title}`, "praise", 50, 22);
    }, 260);
  }

  // ==================== Ambient Bubbles ====================
  function initBubbles() {
    dom.bubblesLayer.innerHTML = "";
    const count = 6;
    for (let i = 0; i < count; i++) {
      const b = document.createElement("span");
      b.className = "bubble";
      const size = 6 + Math.random() * 14;
      b.style.width = `${size}px`;
      b.style.height = `${size}px`;
      b.style.left = `${4 + Math.random() * 92}%`;
      b.style.animationDuration = `${9 + Math.random() * 9}s`;
      b.style.animationDelay = `${-Math.random() * 12}s`;
      dom.bubblesLayer.appendChild(b);
    }
  }

  // ==================== Responsive Sizing ====================
  function updateLayoutMetrics() {
    metrics.dpr = Math.min(window.devicePixelRatio || 1, 2);

    const shellW = dom.shell.clientWidth;
    const shellH = dom.shell.clientHeight;
    const hudH = dom.hud.offsetHeight || 122;
    const toolH = dom.toolDock ? dom.toolDock.offsetHeight : 42;
    const bottomH = dom.bottomBar.offsetHeight || 46;

    const style = getComputedStyle(dom.shell.querySelector(".game-layout"));
    const padTop = parseFloat(style.paddingTop) || 10;
    const padBot = parseFloat(style.paddingBottom) || 10;
    const padLeft = parseFloat(style.paddingLeft) || 10;
    const padRight = parseFloat(style.paddingRight) || 10;

    const minTrayH = shellH < 730 ? 82 : 100;
    const gaps = shellH < 730 ? 22 : 30;

    const maxByWidth = shellW - padLeft - padRight - 4;
    const maxByHeight = shellH - padTop - padBot - hudH - toolH - bottomH - minTrayH - gaps;

    const frameExtra = 15;
    const rawInner = Math.max(208, Math.min(maxByWidth - frameExtra, maxByHeight - frameExtra, 416));
    const cellSize = Math.floor(rawInner / GRID_SIZE);
    const boardPixelSize = cellSize * GRID_SIZE;
    const frameSize = boardPixelSize + frameExtra;

    document.documentElement.style.setProperty("--board-size", `${frameSize}px`);

    metrics.cellSize = cellSize;
    metrics.boardPixelSize = boardPixelSize;
    metrics.trayCellSize = Math.max(14, Math.min(23, Math.floor(cellSize * 0.52)));

    [dom.boardCanvas, dom.fxCanvas].forEach((canvas) => {
      canvas.width = Math.round(boardPixelSize * metrics.dpr);
      canvas.height = Math.round(boardPixelSize * metrics.dpr);
      canvas.style.width = `${boardPixelSize}px`;
      canvas.style.height = `${boardPixelSize}px`;
    });
    boardCtx.setTransform(metrics.dpr, 0, 0, metrics.dpr, 0, 0);
    fxCtx.setTransform(metrics.dpr, 0, 0, metrics.dpr, 0, 0);

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    dom.dragCanvas.width = Math.round(vw * metrics.dpr);
    dom.dragCanvas.height = Math.round(vh * metrics.dpr);
    dragCtx.setTransform(metrics.dpr, 0, 0, metrics.dpr, 0, 0);

    invalidateRenderCache();
    refreshBoardRect();
    renderAllTrayPieces();
    renderBoard();
  }

  function refreshBoardRect() {
    const rect = dom.boardCanvas.getBoundingClientRect();
    metrics.boardRect = {
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
    };
  }

  // ==================== Core Board & Simulation Logic ====================
  function makePieceFromTemplate(tpl, forcedColor, special = null) {
    const color = forcedColor || COLOR_KEYS[Math.floor(Math.random() * COLOR_KEYS.length)];
    return {
      id: tpl.id,
      cells: tpl.cells.map((row) => row.slice()),
      rows: tpl.cells.length,
      cols: tpl.cells[0].length,
      color,
      special,
    };
  }

  function countPieceCells(piece) {
    let n = 0;
    for (let r = 0; r < piece.rows; r++) {
      for (let c = 0; c < piece.cols; c++) {
        if (piece.cells[r][c]) n++;
      }
    }
    return n;
  }

  function canPlacePiece(piece, startRow, startCol, grid = state.grid) {
    if (!piece) return false;
    if (startRow < 0 || startCol < 0) return false;
    if (startRow + piece.rows > GRID_SIZE || startCol + piece.cols > GRID_SIZE) return false;
    for (let r = 0; r < piece.rows; r++) {
      for (let c = 0; c < piece.cols; c++) {
        if (piece.cells[r][c] && grid[startRow + r][startCol + c] !== null) {
          return false;
        }
      }
    }
    return true;
  }

  function hasAnyValidPlacement(piece, grid = state.grid) {
    if (!piece) return false;
    for (let r = 0; r <= GRID_SIZE - piece.rows; r++) {
      for (let c = 0; c <= GRID_SIZE - piece.cols; c++) {
        if (canPlacePiece(piece, r, c, grid)) return true;
      }
    }
    return false;
  }

  function getLinesCompletedIfPlaced(piece, startRow, startCol, grid = state.grid) {
    if (!piece) {
      return { rows: [], cols: [] };
    }
    const rows = [];
    const cols = [];
    for (let r = 0; r < GRID_SIZE; r++) {
      let full = true;
      for (let c = 0; c < GRID_SIZE; c++) {
        const occupied =
          grid[r][c] !== null ||
          (r >= startRow &&
            r < startRow + piece.rows &&
            c >= startCol &&
            c < startCol + piece.cols &&
            piece.cells[r - startRow][c - startCol] === 1);
        if (!occupied) {
          full = false;
          break;
        }
      }
      if (full) rows.push(r);
    }
    for (let c = 0; c < GRID_SIZE; c++) {
      let full = true;
      for (let r = 0; r < GRID_SIZE; r++) {
        const occupied =
          grid[r][c] !== null ||
          (r >= startRow &&
            r < startRow + piece.rows &&
            c >= startCol &&
            c < startCol + piece.cols &&
            piece.cells[r - startRow][c - startCol] === 1);
        if (!occupied) {
          full = false;
          break;
        }
      }
      if (full) cols.push(c);
    }
    return { rows, cols };
  }

  function simulatePlacement(grid, piece, startRow, startCol) {
    const next = cloneGrid(grid);
    let linesCleared = 0;
    let pearlsHit = 0;
    let iceHit = 0;
    let colorBonus = 0;

    for (let r = 0; r < piece.rows; r++) {
      for (let c = 0; c < piece.cols; c++) {
        if (piece.cells[r][c]) {
          next[startRow + r][startCol + c] = { color: piece.color };
        }
      }
    }

    const fullRows = [];
    const fullCols = [];
    for (let r = 0; r < GRID_SIZE; r++) {
      if (next[r].every((v) => v !== null)) fullRows.push(r);
    }
    for (let c = 0; c < GRID_SIZE; c++) {
      let full = true;
      for (let r = 0; r < GRID_SIZE; r++) {
        if (next[r][c] === null) {
          full = false;
          break;
        }
      }
      if (full) fullCols.push(c);
    }

    linesCleared = fullRows.length + fullCols.length;
    if (linesCleared > 0) {
      const hitCount = new Map();
      fullRows.forEach((r) => {
        const freq = {};
        for (let c = 0; c < GRID_SIZE; c++) {
          const key = `${r},${c}`;
          hitCount.set(key, (hitCount.get(key) || 0) + 1);
          if (next[r][c]) freq[next[r][c].color] = (freq[next[r][c].color] || 0) + 1;
        }
        const maxSame = Math.max(0, ...Object.values(freq));
        if (maxSame === GRID_SIZE) colorBonus += 60;
        else if (maxSame >= 5) colorBonus += 25;
      });
      fullCols.forEach((c) => {
        const freq = {};
        for (let r = 0; r < GRID_SIZE; r++) {
          const key = `${r},${c}`;
          hitCount.set(key, (hitCount.get(key) || 0) + 1);
          if (next[r][c]) freq[next[r][c].color] = (freq[next[r][c].color] || 0) + 1;
        }
        const maxSame = Math.max(0, ...Object.values(freq));
        if (maxSame === GRID_SIZE) colorBonus += 60;
        else if (maxSame >= 5) colorBonus += 25;
      });

      hitCount.forEach((hits, key) => {
        const [r, c] = key.split(",").map(Number);
        const cell = next[r][c];
        if (!cell) return;
        if (cell.ice && cell.ice > 0) {
          iceHit++;
          if (hits >= 2) {
            if (cell.pearl) pearlsHit++;
            next[r][c] = null;
          } else {
            next[r][c] = { ...cell, ice: 0 };
          }
        } else {
          if (cell.pearl) pearlsHit++;
          next[r][c] = null;
        }
      });
    }

    return { nextGrid: next, linesCleared, pearlsHit, iceHit, colorBonus };
  }

  // ==================== Smart Dealing AI (3-Piece Solvability + Clutch Fit) ====================
  function getRand() {
    if (state.mode === "daily" && dailyRng) return dailyRng();
    return Math.random();
  }

  function pickWeightedTemplate(pool) {
    const total = pool.reduce((acc, p) => acc + p.weight, 0);
    let roll = getRand() * total;
    for (const tpl of pool) {
      roll -= tpl.weight;
      if (roll <= 0) return tpl;
    }
    return pool[0];
  }

  function findBestQuickPlacements(grid, piece, limit = 5) {
    const list = [];
    for (let r = 0; r <= GRID_SIZE - piece.rows; r++) {
      for (let c = 0; c <= GRID_SIZE - piece.cols; c++) {
        if (!canPlacePiece(piece, r, c, grid)) continue;
        const { rows, cols } = getLinesCompletedIfPlaced(piece, r, c, grid);
        const score = (rows.length + cols.length) * 100 - (Math.abs(r - 3.5) + Math.abs(c - 3.5));
        list.push({ r, c, score });
      }
    }
    list.sort((a, b) => b.score - a.score);
    return list.slice(0, limit);
  }

  function canSolveSequence(grid, pieces) {
    if (pieces.length === 0) return true;
    for (let i = 0; i < pieces.length; i++) {
      const piece = pieces[i];
      const rest = pieces.filter((_, idx) => idx !== i);
      const candidates = findBestQuickPlacements(grid, piece, pieces.length === 3 ? 4 : 6);
      for (const pos of candidates) {
        const sim = simulatePlacement(grid, piece, pos.r, pos.c);
        if (canSolveSequence(sim.nextGrid, rest)) return true;
      }
    }
    return false;
  }

  function dealThreePieces(slotCount = 3) {
    const occupancy = countBoardOccupancy();
    const tightBoard = occupancy >= 34;

    const placeable = [];
    const clutch = [];
    for (const tpl of PIECE_TEMPLATES) {
      const mock = makePieceFromTemplate(tpl, "c");
      let fits = false;
      let clearsLine = false;
      for (let r = 0; r <= GRID_SIZE - mock.rows; r++) {
        for (let c = 0; c <= GRID_SIZE - mock.cols; c++) {
          if (canPlacePiece(mock, r, c)) {
            fits = true;
            const { rows, cols } = getLinesCompletedIfPlaced(mock, r, c);
            if (rows.length + cols.length > 0) {
              clearsLine = true;
              break;
            }
          }
        }
        if (clearsLine) break;
      }
      if (fits) placeable.push(tpl);
      if (clearsLine) clutch.push(tpl);
    }

    function buildCandidateDeal() {
      const chosen = [];
      const usedIds = new Set();
      const usedColors = new Set();

      while (chosen.length < slotCount) {
        const idx = chosen.length;
        let pool = PIECE_TEMPLATES;
        if (tightBoard && idx === 0 && clutch.length > 0 && getRand() < 0.78) {
          pool = clutch;
        } else if (placeable.length > 0 && (idx === 0 || (idx === 1 && getRand() < 0.78))) {
          pool = placeable;
        }
        const distinct = pool.filter((t) => !usedIds.has(t.id));
        const tpl = pickWeightedTemplate(distinct.length > 0 ? distinct : pool);
        usedIds.add(tpl.id);

        const availColors = COLOR_KEYS.filter((c) => !usedColors.has(c));
        const color =
          availColors.length > 0
            ? availColors[Math.floor(getRand() * availColors.length)]
            : COLOR_KEYS[Math.floor(getRand() * COLOR_KEYS.length)];
        usedColors.add(color);
        chosen.push(makePieceFromTemplate(tpl, color));
      }
      return chosen;
    }

    let bestDeal = null;
    const maxTries = slotCount === 3 ? 16 : 10;
    for (let attempt = 0; attempt < maxTries; attempt++) {
      const candidate = buildCandidateDeal();
      if (!bestDeal) bestDeal = candidate;
      if (canSolveSequence(state.grid, candidate)) {
        bestDeal = candidate;
        break;
      }
    }

    for (let i = bestDeal.length - 1; i > 0; i--) {
      const j = Math.floor(getRand() * (i + 1));
      [bestDeal[i], bestDeal[j]] = [bestDeal[j], bestDeal[i]];
    }
    return bestDeal;
  }

  // ==================== Smart Hint AI Solver ====================
  function evaluateBoardHealth(grid) {
    let holes = 0;
    let transitions = 0;
    let emptyLines = 0;

    for (let r = 0; r < GRID_SIZE; r++) {
      let rowEmpty = true;
      for (let c = 0; c < GRID_SIZE; c++) {
        const occ = grid[r][c] !== null;
        if (occ) rowEmpty = false;
        if (c > 0 && (grid[r][c - 1] !== null) !== occ) transitions++;
        if (r > 0 && (grid[r - 1][c] !== null) !== occ) transitions++;
        if (!occ) {
          let blockedNeighbors = 0;
          if (r === 0 || grid[r - 1][c] !== null) blockedNeighbors++;
          if (r === GRID_SIZE - 1 || grid[r + 1][c] !== null) blockedNeighbors++;
          if (c === 0 || grid[r][c - 1] !== null) blockedNeighbors++;
          if (c === GRID_SIZE - 1 || grid[r][c + 1] !== null) blockedNeighbors++;
          if (blockedNeighbors === 4) holes++;
        }
      }
      if (rowEmpty) emptyLines++;
    }
    for (let c = 0; c < GRID_SIZE; c++) {
      let colEmpty = true;
      for (let r = 0; r < GRID_SIZE; r++) {
        if (grid[r][c] !== null) {
          colEmpty = false;
          break;
        }
      }
      if (colEmpty) emptyLines++;
    }
    return emptyLines * 10 - holes * 22 - transitions * 1.4;
  }

  function computeBestHint() {
    let best = null;
    for (let slotIdx = 0; slotIdx < 3; slotIdx++) {
      const piece = state.tray[slotIdx];
      if (!piece) continue;
      const otherPieces = state.tray.filter((p, idx) => p !== null && idx !== slotIdx);

      for (let r = 0; r <= GRID_SIZE - piece.rows; r++) {
        for (let c = 0; c <= GRID_SIZE - piece.cols; c++) {
          if (!canPlacePiece(piece, r, c)) continue;
          const sim = simulatePlacement(state.grid, piece, r, c);

          let score = 0;
          score += sim.linesCleared * 340 + Math.max(0, sim.linesCleared - 1) * 210;
          if (state.goalType === "pearl") score += sim.pearlsHit * 320;
          else score += sim.pearlsHit * 100;
          if (state.goalType === "ice") score += sim.iceHit * 290;
          else score += sim.iceHit * 90;
          if (state.combo > 0 && state.comboWindow === 1 && sim.linesCleared > 0) {
            score += 240;
          }
          score += sim.colorBonus * 1.8;
          score += evaluateBoardHealth(sim.nextGrid);
          if (otherPieces.length > 0) {
            let playableOthers = 0;
            for (const op of otherPieces) {
              if (hasAnyValidPlacement(op, sim.nextGrid)) playableOthers++;
            }
            score += playableOthers === otherPieces.length ? 160 : -180 * (otherPieces.length - playableOthers);
          }

          if (!best || score > best.evalScore) {
            const { rows, cols } = getLinesCompletedIfPlaced(piece, r, c);
            best = {
              slotIdx,
              row: r,
              col: c,
              rows,
              cols,
              evalScore: score,
              startTime: performance.now(),
            };
          }
        }
      }
    }
    return best;
  }

  function triggerHint() {
    if (state.status !== "playing") return;
    cancelToolMode();
    if (hintState) {
      clearHint();
      sfx.click();
      return;
    }
    const best = computeBestHint();
    if (!best) {
      sfx.invalid();
      spawnFloatingText("暂无直接落点，试试 🔄旋转 或 🔨敲除！", "praise", 50, 44);
      return;
    }
    hintState = best;
    sfx.hint();
    dom.toolBtns.hint.classList.add("active");
    lastHintRenderAt = 0;
    renderAllTrayPieces(false);
    renderBoard();
    ensureAnimLoop();
  }

  function clearHint() {
    if (!hintState) return;
    hintState = null;
    dom.toolBtns.hint.classList.remove("active");
    renderAllTrayPieces(false);
    renderBoard();
  }

  // ==================== Pre-rendered Board & Block Sprite Cache ====================
  function getBoardBgCanvas() {
    const skin = getCurrentSkin();
    const size = metrics.boardPixelSize;
    const cs = metrics.cellSize;
    const dpr = metrics.dpr;
    const key = `${skin.id}|${size}|${dpr}`;
    if (renderCache.boardBgCanvas && renderCache.boardBgKey === key) {
      return renderCache.boardBgCanvas;
    }
    const c = document.createElement("canvas");
    c.width = Math.round(size * dpr);
    c.height = Math.round(size * dpr);
    const ctx = c.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = skin.boardBg;
    ctx.fillRect(0, 0, size, size);
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let col = 0; col < GRID_SIZE; col++) {
        const x = col * cs;
        const y = r * cs;
        ctx.fillStyle = skin.cellBg;
        ctx.fillRect(x + 1, y + 1, cs - 2, cs - 2);
        ctx.fillStyle = skin.cellInner;
        ctx.fillRect(x + 3, y + 3, cs - 6, cs - 6);
      }
    }
    renderCache.boardBgCanvas = c;
    renderCache.boardBgKey = key;
    return c;
  }

  function buildBlockSprite(size, colorKey, { glow = false, ghost = false, pearl = false, ice = 0 }) {
    const skin = getCurrentSkin();
    const pal = skin.palette[colorKey] || skin.palette.r;
    const dpr = metrics.dpr;
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(size * dpr));
    canvas.height = Math.max(1, Math.round(size * dpr));
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = size / 2;
    const cy = size / 2;
    const pad = Math.max(1, size * 0.032);
    const bx = pad;
    const by = pad;
    const bs = size - pad * 2;
    const bevel = Math.max(3, bs * 0.17);

    ctx.fillStyle = pal.base;
    ctx.fillRect(bx, by, bs, bs);

    ctx.fillStyle = pal.top;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + bs, by);
    ctx.lineTo(bx + bs - bevel, by + bevel);
    ctx.lineTo(bx + bevel, by + bevel);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = pal.left;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + bevel, by + bevel);
    ctx.lineTo(bx + bevel, by + bs - bevel);
    ctx.lineTo(bx, by + bs);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = pal.right;
    ctx.beginPath();
    ctx.moveTo(bx + bs, by);
    ctx.lineTo(bx + bs, by + bs);
    ctx.lineTo(bx + bs - bevel, by + bs - bevel);
    ctx.lineTo(bx + bs - bevel, by + bevel);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = pal.bottom;
    ctx.beginPath();
    ctx.moveTo(bx, by + bs);
    ctx.lineTo(bx + bevel, by + bs - bevel);
    ctx.lineTo(bx + bs - bevel, by + bs - bevel);
    ctx.lineTo(bx + bs, by + bs);
    ctx.closePath();
    ctx.fill();

    const innerGrad = ctx.createLinearGradient(bx + bevel, by + bevel, bx + bs - bevel, by + bs - bevel);
    innerGrad.addColorStop(0, pal.left);
    innerGrad.addColorStop(0.55, pal.base);
    innerGrad.addColorStop(1, pal.right);
    ctx.fillStyle = innerGrad;
    ctx.fillRect(bx + bevel, by + bevel, bs - bevel * 2, bs - bevel * 2);

    ctx.fillStyle = ghost ? "rgba(255,255,255,0.22)" : "rgba(255,255,255,0.34)";
    ctx.fillRect(bx + bevel * 0.7, by + bevel * 0.45, bs - bevel * 1.4, Math.max(1.5, bevel * 0.34));

    if (glow) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.2)";
      ctx.fillRect(bx, by, bs, bs);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.88)";
      ctx.lineWidth = 2;
      ctx.strokeRect(bx + 1, by + 1, bs - 2, bs - 2);
    } else {
      ctx.strokeStyle = ghost ? "rgba(255,255,255,0.45)" : "rgba(10,18,45,0.26)";
      ctx.lineWidth = 1;
      ctx.strokeRect(bx + 0.5, by + 0.5, bs - 1, bs - 1);
    }

    if (pearl) {
      const pr = bs * 0.31;
      const aura = ctx.createRadialGradient(cx, cy, pr * 0.65, cx, cy, pr * 1.48);
      aura.addColorStop(0, "rgba(195, 255, 255, 0.75)");
      aura.addColorStop(1, "rgba(180, 255, 255, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, cy, pr * 1.48, 0, Math.PI * 2);
      ctx.fill();

      const pGrad = ctx.createRadialGradient(cx - pr * 0.32, cy - pr * 0.32, pr * 0.1, cx, cy, pr);
      pGrad.addColorStop(0, "#ffffff");
      pGrad.addColorStop(0.45, "#d8f8ff");
      pGrad.addColorStop(0.85, "#87d6f5");
      pGrad.addColorStop(1, "#4e8bc9");
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, pr, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "rgba(255, 255, 255, 0.94)";
      ctx.beginPath();
      ctx.arc(cx - pr * 0.3, cy - pr * 0.32, pr * 0.24, 0, Math.PI * 2);
      ctx.fill();
    }

    if (ice > 0) {
      const iceGrad = ctx.createLinearGradient(bx, by, bx + bs, by + bs);
      iceGrad.addColorStop(0, "rgba(225, 250, 255, 0.68)");
      iceGrad.addColorStop(0.5, "rgba(148, 224, 255, 0.38)");
      iceGrad.addColorStop(1, "rgba(196, 242, 255, 0.62)");
      ctx.fillStyle = iceGrad;
      ctx.fillRect(bx, by, bs, bs);

      ctx.strokeStyle = "rgba(235, 252, 255, 0.92)";
      ctx.lineWidth = Math.max(1.8, bs * 0.065);
      ctx.strokeRect(bx + 1, by + 1, bs - 2, bs - 2);

      ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(bx + bs * 0.18, by + bs * 0.72);
      ctx.lineTo(bx + bs * 0.72, by + bs * 0.18);
      ctx.moveTo(bx + bs * 0.35, by + bs * 0.82);
      ctx.lineTo(bx + bs * 0.82, by + bs * 0.35);
      ctx.stroke();
    }

    return canvas;
  }

  function getBlockSprite(colorKey, flags) {
    const baseSize = metrics.cellSize;
    const key = `${state.skinId}|${baseSize}|${metrics.dpr}|${colorKey}|${flags.glow ? 1 : 0}|${flags.ghost ? 1 : 0}|${flags.pearl ? 1 : 0}|${flags.ice ? 1 : 0}`;
    let sprite = renderCache.blockSprites.get(key);
    if (!sprite) {
      sprite = buildBlockSprite(baseSize, colorKey, flags);
      renderCache.blockSprites.set(key, sprite);
    }
    return sprite;
  }

  // ==================== Beveled 3D Jewel Block & Special Tile Renderer ====================
  function drawBeveledBlock(ctx, x, y, size, colorKey, options = {}) {
    const {
      alpha = 1,
      scale = 1,
      glow = false,
      ghost = false,
      pearl = false,
      ice = 0,
    } = options;

    const sprite = getBlockSprite(colorKey, { glow, ghost, pearl, ice });
    if (scale === 1 && alpha === 1) {
      ctx.drawImage(sprite, x, y, size, size);
      return;
    }

    ctx.save();
    if (alpha !== 1) ctx.globalAlpha = alpha;
    if (scale !== 1) {
      const cx = x + size / 2;
      const cy = y + size / 2;
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);
      ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
    } else {
      ctx.drawImage(sprite, x, y, size, size);
    }
    ctx.restore();
  }

  // ==================== Board Rendering ====================
  function renderBoard(now = performance.now()) {
    const size = metrics.boardPixelSize;
    const cs = metrics.cellSize;

    boardCtx.drawImage(getBoardBgCanvas(), 0, 0, size, size);

    const previewRows = new Set();
    const previewCols = new Set();
    let previewColor = null;

    if (dragState && dragState.snap && dragState.snap.valid) {
      const { rows, cols } = getLinesCompletedIfPlaced(
        dragState.piece,
        dragState.snap.row,
        dragState.snap.col
      );
      rows.forEach((r) => previewRows.add(r));
      cols.forEach((c) => previewCols.add(c));
      previewColor = dragState.piece.color;
    }

    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const cell = state.grid[r][c];
        if (!cell) continue;

        let scale = 1;
        const anim = placeAnims.find((a) => a.r === r && a.c === c);
        if (anim) {
          const t = Math.min(1, (now - anim.start) / anim.duration);
          scale = t < 0.65 ? 0.7 + (t / 0.65) * 0.38 : 1.08 - ((t - 0.65) / 0.35) * 0.08;
        }

        const willClear = previewRows.has(r) || previewCols.has(c);
        drawBeveledBlock(
          boardCtx,
          c * cs,
          r * cs,
          cs,
          willClear && previewColor ? previewColor : cell.color,
          { scale, glow: willClear, pearl: Boolean(cell.pearl), ice: cell.ice || 0, now }
        );
      }
    }

    if (hintState && !dragState) {
      const hPiece = state.tray[hintState.slotIdx];
      if (hPiece) {
        const pulse = 0.5 + 0.5 * Math.sin((now - hintState.startTime) * 0.0075);
        if (hintState.rows.length > 0 || hintState.cols.length > 0) {
          boardCtx.save();
          boardCtx.fillStyle = `rgba(255, 228, 106, ${0.12 + pulse * 0.16})`;
          hintState.rows.forEach((r) => boardCtx.fillRect(0, r * cs, size, cs));
          hintState.cols.forEach((c) => boardCtx.fillRect(c * cs, 0, cs, size));
          boardCtx.restore();
        }
        for (let r = 0; r < hPiece.rows; r++) {
          for (let c = 0; c < hPiece.cols; c++) {
            if (!hPiece.cells[r][c]) continue;
            const gx = (hintState.col + c) * cs;
            const gy = (hintState.row + r) * cs;
            drawBeveledBlock(boardCtx, gx, gy, cs, hPiece.color, {
              alpha: 0.42 + pulse * 0.34,
              ghost: true,
              glow: true,
              now,
            });
            boardCtx.save();
            boardCtx.strokeStyle = `rgba(255, 236, 128, ${0.65 + pulse * 0.35})`;
            boardCtx.lineWidth = 2.4;
            boardCtx.setLineDash([5, 3]);
            boardCtx.strokeRect(gx + 2, gy + 2, cs - 4, cs - 4);
            boardCtx.restore();
          }
        }
      }
    }

    if (dragState && dragState.snap && dragState.snap.valid) {
      const { piece, snap } = dragState;
      const willClearAny = previewRows.size > 0 || previewCols.size > 0;
      for (let r = 0; r < piece.rows; r++) {
        for (let c = 0; c < piece.cols; c++) {
          if (!piece.cells[r][c]) continue;
          drawBeveledBlock(boardCtx, (snap.col + c) * cs, (snap.row + r) * cs, cs, piece.color, {
            alpha: willClearAny ? 0.62 : 0.44,
            ghost: true,
            glow: willClearAny,
            now,
          });
        }
      }
    }

    for (let i = clearAnims.length - 1; i >= 0; i--) {
      const a = clearAnims[i];
      const elapsed = now - a.start - a.delay;
      if (elapsed < 0) {
        drawBeveledBlock(boardCtx, a.c * cs, a.r * cs, cs, a.color, { glow: true, now });
        continue;
      }
      const t = elapsed / a.duration;
      if (t >= 1) {
        clearAnims.splice(i, 1);
        continue;
      }
      const scale = t < 0.25 ? 1 + t * 0.56 : Math.max(0.01, (1 - t) * 1.4);
      const alpha = Math.max(0, 1 - t * 1.05);
      drawBeveledBlock(boardCtx, a.c * cs, a.r * cs, cs, a.color, { scale, alpha, glow: true, now });
    }

    for (let i = placeAnims.length - 1; i >= 0; i--) {
      if (now - placeAnims[i].start >= placeAnims[i].duration) {
        placeAnims.splice(i, 1);
      }
    }
  }

  // ==================== Tray Rendering ====================
  function renderTraySlot(slotIdx, animatePop = false) {
    const slot = dom.slots[slotIdx];
    const piece = state.tray[slotIdx];
    const ctx = slot.canvas.getContext("2d");

    slot.el.classList.remove("spawn-pop", "hint-target", "rotate-target");
    slot.badge.classList.add("hidden");
    slot.badge.classList.remove("badge-rotate");

    if (!piece) {
      slot.el.classList.add("empty");
      slot.el.classList.remove("unplaceable");
      slot.canvas.width = 1;
      slot.canvas.height = 1;
      slot.canvas.style.width = "0px";
      slot.canvas.style.height = "0px";
      return;
    }

    slot.el.classList.remove("empty");
    const playable = hasAnyValidPlacement(piece);
    slot.el.classList.toggle("unplaceable", !playable);

    if (hintState && hintState.slotIdx === slotIdx) {
      slot.el.classList.add("hint-target");
      slot.badge.textContent = "推荐";
      slot.badge.classList.remove("hidden");
    } else if (activeToolMode === "rotate" && isPieceRotatable(piece)) {
      slot.el.classList.add("rotate-target");
      slot.badge.textContent = "点我旋转";
      slot.badge.classList.add("badge-rotate");
      slot.badge.classList.remove("hidden");
    }

    const maxDim = Math.max(piece.rows, piece.cols);
    const cs = maxDim >= 4 ? Math.min(metrics.trayCellSize, 18) : metrics.trayCellSize;
    const w = piece.cols * cs + 8;
    const h = piece.rows * cs + 8;

    slot.canvas.width = Math.round(w * metrics.dpr);
    slot.canvas.height = Math.round(h * metrics.dpr);
    slot.canvas.style.width = `${w}px`;
    slot.canvas.style.height = `${h}px`;
    ctx.setTransform(metrics.dpr, 0, 0, metrics.dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    for (let r = 0; r < piece.rows; r++) {
      for (let c = 0; c < piece.cols; c++) {
        if (!piece.cells[r][c]) continue;
        drawBeveledBlock(ctx, 4 + c * cs, 4 + r * cs, cs, piece.color);
      }
    }

    if (animatePop) {
      void slot.el.offsetWidth;
      slot.el.classList.add("spawn-pop");
    }
  }

  function renderAllTrayPieces(animatePop = false) {
    for (let i = 0; i < 3; i++) {
      renderTraySlot(i, animatePop);
    }
  }

  // ==================== Drag Overlay, Return Spring & Hover Preview Bubble ====================
  function renderDragOverlay(now) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    dragCtx.clearRect(0, 0, vw, vh);

    for (let i = returnAnims.length - 1; i >= 0; i--) {
      const ra = returnAnims[i];
      const t = Math.min(1, (now - ra.startTime) / ra.duration);
      const ease = 1 - Math.pow(1 - t, 3);
      const cx = ra.fromX + (ra.toX - ra.fromX) * ease;
      const cy = ra.fromY + (ra.toY - ra.fromY) * ease;
      const cs = ra.fromCs + (ra.toCs - ra.fromCs) * ease;
      const pw = ra.piece.cols * cs;
      const ph = ra.piece.rows * cs;
      const left = cx - pw / 2;
      const top = cy - ph / 2;

      for (let r = 0; r < ra.piece.rows; r++) {
        for (let c = 0; c < ra.piece.cols; c++) {
          if (!ra.piece.cells[r][c]) continue;
          drawBeveledBlock(dragCtx, left + c * cs, top + r * cs, cs, ra.piece.color, {
            now,
          });
        }
      }

      if (t >= 1) {
        dom.slots[ra.slotIdx].el.classList.remove("dragging");
        returnAnims.splice(i, 1);
      }
    }

    if (!dragState) return;

    const { piece, currentX, currentY, startTime, snap } = dragState;
    const popProgress = Math.min(1, (now - startTime) / 110);
    const cs = metrics.trayCellSize + (metrics.cellSize - metrics.trayCellSize) * popProgress;
    const pw = piece.cols * cs;
    const ph = piece.rows * cs;

    const drawX = currentX - pw / 2;
    const drawY = currentY - ph / 2;

    dragCtx.fillStyle = "rgba(6, 18, 52, 0.32)";
    for (let r = 0; r < piece.rows; r++) {
      for (let c = 0; c < piece.cols; c++) {
        if (!piece.cells[r][c]) continue;
        dragCtx.fillRect(drawX + c * cs + 2, drawY + r * cs + 9, cs - 4, cs - 4);
      }
    }

    for (let r = 0; r < piece.rows; r++) {
      for (let c = 0; c < piece.cols; c++) {
        if (!piece.cells[r][c]) continue;
        drawBeveledBlock(dragCtx, drawX + c * cs, drawY + r * cs, cs, piece.color, {
          glow: Boolean(snap && snap.valid),
          now,
        });
      }
    }

    if (snap && snap.valid && snap.previewLabel) {
      const bx = currentX;
      const by = drawY - 18;
      dragCtx.save();
      dragCtx.font = "900 13px 'PingFang SC', sans-serif";
      const textW = dragCtx.measureText(snap.previewLabel).width;
      const pillW = textW + 20;
      const pillH = 24;
      const px = bx - pillW / 2;
      const py = by - pillH / 2;

      const grad = dragCtx.createLinearGradient(px, py, px, py + pillH);
      grad.addColorStop(0, "#fff096");
      grad.addColorStop(1, "#ff9e2c");
      dragCtx.fillStyle = grad;
      dragCtx.beginPath();
      if (typeof dragCtx.roundRect === "function") {
        dragCtx.roundRect(px, py, pillW, pillH, 12);
      } else {
        dragCtx.rect(px, py, pillW, pillH);
      }
      dragCtx.fill();
      dragCtx.strokeStyle = "#ffffff";
      dragCtx.lineWidth = 1.6;
      dragCtx.stroke();

      dragCtx.fillStyle = "#531f00";
      dragCtx.textAlign = "center";
      dragCtx.textBaseline = "middle";
      dragCtx.fillText(snap.previewLabel, bx, by + 0.5);
      dragCtx.restore();
    }
  }

  // ==================== Upgraded FX: Beams, Shockwaves, Flying Pearls & Skin Particles ====================
  function spawnCellBurst(r, c, colorKey, overrideStyle = null) {
    if (particles.length >= 90) return;
    const skin = getCurrentSkin();
    const pal = skin.palette[colorKey] || skin.palette.y;
    const style = overrideStyle || skin.particleStyle || "bubble";
    const cs = metrics.cellSize;
    const cx = c * cs + cs / 2;
    const cy = r * cs + cs / 2;
    const now = performance.now();

    const count = 6;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.55;
      const speed = 1.5 + Math.random() * 4.2;
      particles.push({
        x: cx + (Math.random() - 0.5) * cs * 0.35,
        y: cy + (Math.random() - 0.5) * cs * 0.35,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (style === "bubble" ? 1.8 : 1.1),
        size: 3.5 + Math.random() * 5.2,
        color: i % 3 === 0 ? "#ffffff" : i % 2 === 0 ? pal.top : pal.base,
        style,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.25,
        start: now,
        life: 440 + Math.random() * 280,
      });
    }
  }

  function spawnLineBeam(isRow, index, colorHex) {
    beamAnims.push({
      isRow,
      index,
      color: colorHex || "#8ae8ff",
      start: performance.now(),
      duration: 310,
    });
  }

  function spawnShockwave(cx, cy, maxRadius, colorHex = "#ffe680") {
    ringAnims.push({
      cx,
      cy,
      maxRadius,
      color: colorHex,
      start: performance.now(),
      duration: 420,
    });
  }

  function spawnFlyingPearl(r, c) {
    const cs = metrics.cellSize;
    flyingOrbs.push({
      fromX: c * cs + cs / 2,
      fromY: r * cs + cs / 2,
      toX: metrics.boardPixelSize * 0.5,
      toY: -22,
      start: performance.now(),
      duration: 520,
    });
  }

  function spawnCelebrationConfetti() {
    const now = performance.now();
    const w = metrics.boardPixelSize;
    const colors = ["#ffdf59", "#69e2ff", "#ff77a8", "#8ef07a", "#c994ff", "#ffffff"];
    for (let i = 0; i < 32; i++) {
      if (particles.length >= 96) break;
      particles.push({
        x: w * 0.5 + (Math.random() - 0.5) * w * 0.65,
        y: w * 0.4 + (Math.random() - 0.5) * w * 0.25,
        vx: (Math.random() - 0.5) * 6.5,
        vy: -3.2 - Math.random() * 4.5,
        size: 4.5 + Math.random() * 5,
        color: colors[i % colors.length],
        style: i % 2 === 0 ? "star" : "petal",
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.3,
        start: now,
        life: 820 + Math.random() * 460,
      });
    }
    ensureAnimLoop();
  }

  function spawnFloatingText(text, variant = "", xPercent = 50, yPercent = 48) {
    const el = document.createElement("div");
    el.className = `float-text ${variant}`;
    el.textContent = text;
    el.style.left = `${xPercent}%`;
    el.style.top = `${yPercent}%`;
    if (!variant) el.style.fontSize = "22px";
    dom.floatingTexts.appendChild(el);
    setTimeout(() => el.remove(), 1050);
  }

  function triggerShake(level = "sm") {
    if (!state.shakeEnabled) return;
    const cls = level === "lg" ? "shake-lg" : "shake-sm";
    dom.boardFrame.classList.remove("shake-sm", "shake-lg");
    void dom.boardFrame.offsetWidth;
    dom.boardFrame.classList.add(cls);
    setTimeout(() => dom.boardFrame.classList.remove(cls), 360);
  }

  function drawFourPointStar(ctx, size) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? size : size * 0.36;
      const ang = (Math.PI / 4) * i;
      if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
      else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
    }
    ctx.closePath();
    ctx.fill();
  }

  function renderFx(now) {
    const size = metrics.boardPixelSize;
    const cs = metrics.cellSize;
    fxCtx.clearRect(0, 0, size, size);

    for (let i = beamAnims.length - 1; i >= 0; i--) {
      const b = beamAnims[i];
      const t = (now - b.start) / b.duration;
      if (t >= 1) {
        beamAnims.splice(i, 1);
        continue;
      }
      const alpha = Math.sin(t * Math.PI) * 0.92;
      fxCtx.save();
      fxCtx.globalCompositeOperation = "lighter";
      fxCtx.globalAlpha = alpha;
      if (b.isRow) {
        const y = b.index * cs;
        const grad = fxCtx.createLinearGradient(0, y, 0, y + cs);
        grad.addColorStop(0, "rgba(255,255,255,0)");
        grad.addColorStop(0.5, b.color);
        grad.addColorStop(1, "rgba(255,255,255,0)");
        fxCtx.fillStyle = grad;
        fxCtx.fillRect(0, y, size * Math.min(1, t * 1.6), cs);
        fxCtx.fillStyle = "#ffffff";
        fxCtx.fillRect(0, y + cs * 0.42, size * Math.min(1, t * 1.8), cs * 0.16);
      } else {
        const x = b.index * cs;
        const grad = fxCtx.createLinearGradient(x, 0, x + cs, 0);
        grad.addColorStop(0, "rgba(255,255,255,0)");
        grad.addColorStop(0.5, b.color);
        grad.addColorStop(1, "rgba(255,255,255,0)");
        fxCtx.fillStyle = grad;
        fxCtx.fillRect(x, 0, cs, size * Math.min(1, t * 1.6));
        fxCtx.fillStyle = "#ffffff";
        fxCtx.fillRect(x + cs * 0.42, 0, cs * 0.16, size * Math.min(1, t * 1.8));
      }
      fxCtx.restore();
    }

    for (let i = ringAnims.length - 1; i >= 0; i--) {
      const r = ringAnims[i];
      const t = (now - r.start) / r.duration;
      if (t >= 1) {
        ringAnims.splice(i, 1);
        continue;
      }
      const ease = 1 - Math.pow(1 - t, 3);
      const radius = 10 + r.maxRadius * ease;
      fxCtx.save();
      fxCtx.globalCompositeOperation = "lighter";
      fxCtx.globalAlpha = Math.max(0, (1 - t) * 0.9);
      fxCtx.strokeStyle = r.color;
      fxCtx.lineWidth = Math.max(1.5, 7 * (1 - t));
      fxCtx.beginPath();
      fxCtx.arc(r.cx, r.cy, radius, 0, Math.PI * 2);
      fxCtx.stroke();
      fxCtx.restore();
    }

    for (let i = flyingOrbs.length - 1; i >= 0; i--) {
      const orb = flyingOrbs[i];
      const t = (now - orb.start) / orb.duration;
      if (t >= 1) {
        flyingOrbs.splice(i, 1);
        continue;
      }
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const x = orb.fromX + (orb.toX - orb.fromX) * ease + Math.sin(t * Math.PI) * 24;
      const y = orb.fromY + (orb.toY - orb.fromY) * ease;
      fxCtx.save();
      fxCtx.fillStyle = "rgba(155, 248, 255, 0.38)";
      fxCtx.beginPath();
      fxCtx.arc(x, y, 12 * (1 - t * 0.3), 0, Math.PI * 2);
      fxCtx.fill();
      fxCtx.fillStyle = "#ffffff";
      fxCtx.beginPath();
      fxCtx.arc(x, y, 7 * (1 - t * 0.35), 0, Math.PI * 2);
      fxCtx.fill();
      fxCtx.restore();
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      const elapsed = now - p.start;
      if (elapsed >= p.life) {
        particles.splice(i, 1);
        continue;
      }
      const t = elapsed / p.life;
      const gravity = p.style === "bubble" ? -0.05 : p.style === "petal" ? 0.06 : 0.14;
      p.x += p.vx;
      p.y += p.vy;
      p.vy += gravity;
      p.vx *= 0.985;
      p.rot += p.vRot;

      fxCtx.save();
      fxCtx.globalAlpha = Math.max(0, 1 - t);
      fxCtx.translate(p.x, p.y);
      fxCtx.rotate(p.rot);

      if (p.style === "bubble") {
        fxCtx.fillStyle = p.color;
        fxCtx.beginPath();
        fxCtx.arc(0, 0, p.size * 0.62, 0, Math.PI * 2);
        fxCtx.fill();
        fxCtx.strokeStyle = "rgba(255,255,255,0.85)";
        fxCtx.lineWidth = 1;
        fxCtx.stroke();
        fxCtx.fillStyle = "#ffffff";
        fxCtx.beginPath();
        fxCtx.arc(-p.size * 0.2, -p.size * 0.2, p.size * 0.18, 0, Math.PI * 2);
        fxCtx.fill();
      } else if (p.style === "star") {
        fxCtx.fillStyle = p.color;
        drawFourPointStar(fxCtx, p.size * 0.85);
      } else if (p.style === "petal") {
        fxCtx.fillStyle = p.color;
        fxCtx.beginPath();
        fxCtx.ellipse(0, 0, p.size * 0.72, p.size * 0.36, 0, 0, Math.PI * 2);
        fxCtx.fill();
      } else if (p.style === "ice") {
        fxCtx.fillStyle = "#e4fbff";
        fxCtx.beginPath();
        fxCtx.moveTo(0, -p.size * 0.8);
        fxCtx.lineTo(p.size * 0.55, 0);
        fxCtx.lineTo(0, p.size * 0.8);
        fxCtx.lineTo(-p.size * 0.55, 0);
        fxCtx.closePath();
        fxCtx.fill();
      } else {
        fxCtx.fillStyle = p.color;
        fxCtx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
      }
      fxCtx.restore();
    }
  }

  function ensureAnimLoop() {
    if (document.hidden) return;
    if (animFrameId !== null) return;
    const tick = (now) => {
      if (document.hidden) {
        animFrameId = null;
        return;
      }
      if (now < hitStopUntil) {
        animFrameId = requestAnimationFrame(tick);
        return;
      }

      const hasDrag = dragState !== null || returnAnims.length > 0;
      const hasFx =
        particles.length > 0 ||
        beamAnims.length > 0 ||
        ringAnims.length > 0 ||
        flyingOrbs.length > 0;
      const hasBoardAnim = clearAnims.length > 0 || placeAnims.length > 0;
      const onlyHintIdle = hintState !== null && !hasDrag && !hasFx && !hasBoardAnim;

      if (onlyHintIdle) {
        if (fxLayerActive) {
          fxCtx.clearRect(0, 0, metrics.boardPixelSize, metrics.boardPixelSize);
          setFxLayerActive(false);
        }
        if (dragLayerActive) {
          dragCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
          setDragLayerActive(false);
        }
        if (now - lastHintRenderAt >= 85) {
          lastHintRenderAt = now;
          renderBoard(now);
        }
        animFrameId = requestAnimationFrame(tick);
        return;
      }

      renderBoard(now);

      if (hasFx) {
        setFxLayerActive(true);
        renderFx(now);
      } else if (fxLayerActive) {
        fxCtx.clearRect(0, 0, metrics.boardPixelSize, metrics.boardPixelSize);
        setFxLayerActive(false);
      }

      if (hasDrag) {
        setDragLayerActive(true);
        renderDragOverlay(now);
      } else if (dragLayerActive) {
        dragCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        setDragLayerActive(false);
      }

      const stillHasDrag = dragState !== null || returnAnims.length > 0;
      const stillHasFx =
        particles.length > 0 ||
        beamAnims.length > 0 ||
        ringAnims.length > 0 ||
        flyingOrbs.length > 0;
      const stillActive =
        stillHasDrag ||
        stillHasFx ||
        hintState !== null ||
        clearAnims.length > 0 ||
        placeAnims.length > 0;

      if (!stillHasFx && fxLayerActive) {
        fxCtx.clearRect(0, 0, metrics.boardPixelSize, metrics.boardPixelSize);
        setFxLayerActive(false);
      }
      if (!stillHasDrag && dragLayerActive) {
        dragCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        setDragLayerActive(false);
      }

      if (stillActive) {
        animFrameId = requestAnimationFrame(tick);
      } else {
        animFrameId = null;
      }
    };
    animFrameId = requestAnimationFrame(tick);
  }

  // ==================== HUD & Tool Dock Updates ====================
  function updateToolDockUI() {
    const canUndo = undoStack.length > 0 && state.tools.undo > 0 && state.status === "playing";
    const canRotate = state.tools.rotate > 0 && state.tray.some((p) => isPieceRotatable(p)) && state.status === "playing";
    const canRefresh = state.tools.refresh > 0 && state.tray.some((p) => p !== null) && state.status === "playing";
    const canHammer = state.tools.hammer > 0 && countBoardOccupancy() > 0 && state.status === "playing";

    dom.toolBtns.hint.disabled = state.status !== "playing";
    dom.toolBtns.undo.disabled = !canUndo;
    dom.toolBtns.rotate.disabled = !canRotate;
    dom.toolBtns.refresh.disabled = !canRefresh;
    dom.toolBtns.hammer.disabled = !canHammer;

    ["undo", "rotate", "refresh", "hammer"].forEach((key) => {
      const cnt = state.tools[key] || 0;
      dom.toolCounts[key].textContent = String(cnt);
      dom.toolCounts[key].classList.toggle("zero", cnt <= 0);
    });

    dom.toolBtns.rotate.classList.toggle("active", activeToolMode === "rotate");
    dom.toolBtns.hammer.classList.toggle("active", activeToolMode === "hammer");
  }

  function updateHud(animateScore = true) {
    dom.modePills.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.mode === state.mode);
    });
    dom.dailyDot.classList.toggle("done", isTodayDailyDone());

    if (state.mode === "adventure") {
      dom.levelTitle.textContent = `第 ${state.level} 关`;
    } else if (state.mode === "endless") {
      dom.levelTitle.textContent = "经典无尽";
    } else {
      dom.levelTitle.textContent = "每日挑战";
    }

    if (state.goalType === "pearl") {
      dom.goalTag.textContent = `🫧 采珠 ${state.goalProgress}/${state.goalTarget}`;
      dom.goalTag.classList.remove("hidden");
    } else if (state.goalType === "ice") {
      dom.goalTag.textContent = `❄️ 破冰 ${state.goalProgress}/${state.goalTarget}`;
      dom.goalTag.classList.remove("hidden");
    } else if (state.mode === "endless") {
      dom.goalTag.textContent = `🏆 最高 ${state.endlessBest}`;
      dom.goalTag.classList.remove("hidden");
    } else {
      dom.goalTag.classList.add("hidden");
    }

    if (state.goalType === "pearl" || state.goalType === "ice") {
      dom.currentScore.textContent = String(state.goalProgress);
      dom.targetScore.textContent = String(state.goalTarget);
      const pct = Math.min(100, Math.round((state.goalProgress / Math.max(1, state.goalTarget)) * 100));
      dom.progressFill.style.width = `${pct}%`;
      dom.progressCaption.textContent =
        state.goalType === "pearl"
          ? `🫧 ${state.goalProgress} / ${state.goalTarget} · ${state.levelScore}分`
          : `❄️ ${state.goalProgress} / ${state.goalTarget} · ${state.levelScore}分`;
    } else if (state.mode === "endless") {
      dom.currentScore.textContent = String(state.levelScore);
      dom.targetScore.textContent = String(Math.max(state.endlessMilestone, state.endlessBest || 500));
      const base = state.endlessMilestone - 500;
      const pct = Math.min(100, Math.max(0, Math.round(((state.levelScore - base) / 500) * 100)));
      dom.progressFill.style.width = `${pct}%`;
      dom.progressCaption.textContent = `下个道具补给：${state.endlessMilestone}分`;
    } else {
      dom.currentScore.textContent = String(state.levelScore);
      dom.targetScore.textContent = String(state.targetScore);
      const pct = Math.min(100, Math.round((state.levelScore / Math.max(1, state.targetScore)) * 100));
      dom.progressFill.style.width = `${pct}%`;
      dom.progressCaption.textContent = `${state.levelName}`;
    }

    if (state.combo >= 1 && state.comboWindow > 0) {
      dom.comboText.textContent = `🔥 ×${state.combo}`;
      dom.comboPips.forEach((pip, idx) => {
        pip.classList.toggle("active", idx < state.comboWindow);
      });
      dom.comboPill.classList.add("visible");
    } else {
      dom.comboPill.classList.remove("visible");
    }

    if (animateScore) {
      dom.badgeCurrent.classList.remove("bump");
      void dom.badgeCurrent.offsetWidth;
      dom.badgeCurrent.classList.add("bump");
    }

    updateToolDockUI();
  }

  // ==================== Mode & Level Lifecycle ====================
  function startLevel(levelNum, options = {}) {
    const { resetTotal = false, animateTitle = true } = options;
    const cfg = getLevelConfig(levelNum);
    state.mode = "adventure";
    state.level = cfg.level;
    state.goalType = cfg.goalType || "score";
    state.goalProgress = 0;
    state.goalTarget = cfg.goalTarget || cfg.target;
    state.levelName = cfg.name;
    state.targetScore = cfg.target;
    state.levelScore = 0;
    if (resetTotal) state.totalScore = 0;
    state.combo = 0;
    state.comboWindow = 0;
    state.maxComboInLevel = 1;
    state.movesCount = 0;
    state.toolsUsedInLevel = 0;
    state.tools = DEFAULT_TOOLS();
    state.rescueLeft = 1;
    state.status = "playing";
    state.grid = cloneGrid(cfg.grid);
    undoStack = [];
    clearHint();
    cancelToolMode();

    if (cfg.initialTray && cfg.initialTray.length === 3) {
      state.tray = cfg.initialTray.map((item) => {
        const tpl = PIECE_TEMPLATES.find((t) => t.id === item.templateId) || PIECE_TEMPLATES[0];
        return makePieceFromTemplate(tpl, item.color);
      });
    } else {
      state.tray = dealThreePieces();
    }

    finishStartRender(animateTitle);
  }

  function startEndless(fresh = true) {
    state.mode = "endless";
    if (!fresh && state.modeSnapshots.endless && state.modeSnapshots.endless.status === "playing") {
      restoreModeSnapshot(state.modeSnapshots.endless);
      finishStartRender(true);
      return;
    }
    const cfg = getEndlessConfig();
    state.level = 0;
    state.goalType = "endless";
    state.goalProgress = 0;
    state.goalTarget = 0;
    state.levelName = cfg.name;
    state.targetScore = 0;
    state.levelScore = 0;
    state.endlessMilestone = 500;
    endlessNewBestAnnounced = state.endlessBest === 0;
    state.combo = 0;
    state.comboWindow = 0;
    state.maxComboInLevel = 1;
    state.movesCount = 0;
    state.toolsUsedInLevel = 0;
    state.tools = DEFAULT_TOOLS();
    state.rescueLeft = 1;
    state.status = "playing";
    state.grid = cloneGrid(cfg.grid);
    undoStack = [];
    clearHint();
    cancelToolMode();
    state.tray = dealThreePieces();
    finishStartRender(true);
  }

  function startDaily(fresh = false) {
    const today = getTodayKey();
    state.mode = "daily";
    if (
      !fresh &&
      state.modeSnapshots.daily &&
      state.modeSnapshots.daily.dailyDateKey === today &&
      state.modeSnapshots.daily.status === "playing"
    ) {
      const cfg = getDailyChallengeConfig(today);
      dailyRng = seededRand(cfg.seed + (state.modeSnapshots.daily.movesCount || 0) * 19);
      restoreModeSnapshot(state.modeSnapshots.daily);
      finishStartRender(true);
      return;
    }
    const cfg = getDailyChallengeConfig(today);
    dailyRng = seededRand(cfg.seed);
    state.dailyDateKey = today;
    state.level = 0;
    state.goalType = cfg.goalType;
    state.goalProgress = 0;
    state.goalTarget = cfg.goalTarget;
    state.levelName = cfg.name;
    state.targetScore = cfg.target;
    state.levelScore = 0;
    state.combo = 0;
    state.comboWindow = 0;
    state.maxComboInLevel = 1;
    state.movesCount = 0;
    state.toolsUsedInLevel = 0;
    state.tools = DEFAULT_TOOLS();
    state.rescueLeft = 1;
    state.status = "playing";
    state.grid = cloneGrid(cfg.grid);
    undoStack = [];
    clearHint();
    cancelToolMode();
    state.tray = dealThreePieces();
    finishStartRender(true);
  }

  function switchMode(targetMode) {
    if (targetMode === state.mode) return;
    sfx.click();
    state.modeSnapshots[state.mode] = captureCurrentModeSnapshot();
    saveGame();

    if (targetMode === "adventure") {
      state.mode = "adventure";
      if (state.modeSnapshots.adventure && state.modeSnapshots.adventure.status === "playing") {
        restoreModeSnapshot(state.modeSnapshots.adventure);
        finishStartRender(true);
      } else {
        startLevel(state.highestLevel || 1);
      }
    } else if (targetMode === "endless") {
      startEndless(false);
    } else if (targetMode === "daily") {
      startDaily(false);
    }
  }

  function finishStartRender(animateTitle) {
    clearAnims.length = 0;
    placeAnims.length = 0;
    beamAnims.length = 0;
    ringAnims.length = 0;
    flyingOrbs.length = 0;
    updateHud(false);
    renderAllTrayPieces(true);
    renderBoard();
    ensureAnimLoop();
    saveGame();

    if (animateTitle) {
      dom.levelTitle.classList.remove("pop");
      void dom.levelTitle.offsetWidth;
      dom.levelTitle.classList.add("pop");
      setTimeout(() => dom.levelTitle.classList.remove("pop"), 280);
    }
  }

  // ==================== Placement, Combo & Win Flow ====================
  function pushUndoSnapshot() {
    undoStack.push(captureCurrentModeSnapshot());
    if (undoStack.length > 5) undoStack.shift();
  }

  function checkGoalReached() {
    if (state.mode === "endless") return false;
    if (state.goalType === "pearl" || state.goalType === "ice") {
      return state.goalProgress >= state.goalTarget;
    }
    return state.levelScore >= state.targetScore;
  }

  function computeEarnedStars() {
    let stars = 1;
    if (state.maxComboInLevel >= 2 || state.levelScore >= Math.round(state.targetScore * 1.15)) {
      stars = 2;
    }
    if (
      state.maxComboInLevel >= 3 ||
      (state.levelScore >= Math.round(state.targetScore * 1.35) && state.toolsUsedInLevel <= 1)
    ) {
      stars = 3;
    }
    return stars;
  }

  function handleWinTransition(delayMs) {
    state.status = "won";
    const stars = computeEarnedStars();
    let rewardMsg = "";

    if (state.mode === "adventure") {
      const prevStars = state.levelStars[state.level] || 0;
      if (stars > prevStars) state.levelStars[state.level] = stars;
      state.highestLevel = Math.max(state.highestLevel, state.level + 1);
      unlockAchievement("first_win");
      rewardMsg = stars === 3 ? "🌟 三星完美通关！道具已全部补满" : "✨ 过关成功！下关道具已补满";
    } else if (state.mode === "daily") {
      const today = getTodayKey();
      if (!state.dailyCompleted.includes(today)) {
        state.dailyCompleted.push(today);
        state.dailyStreak += 1;
        rewardMsg = `📅 今日打卡成功！已累计连胜 ${state.dailyStreak} 天`;
      } else {
        rewardMsg = "📅 今日挑战再次达成！";
      }
      unlockAchievement("daily_clear");
    }
    saveGame();

    setTimeout(() => {
      sfx.levelWin(stars);
      spawnCelebrationConfetti();
      openWinModal(stars, rewardMsg);
    }, delayMs);
  }

  function placePieceAt(slotIdx, startRow, startCol) {
    const piece = state.tray[slotIdx];
    if (!piece || !canPlacePiece(piece, startRow, startCol)) return false;

    pushUndoSnapshot();
    clearHint();
    cancelToolMode();

    const now = performance.now();
    const cs = metrics.cellSize;
    state.movesCount += 1;
    state.tray[slotIdx] = null;
    dom.slots[slotIdx].el.classList.remove("dragging");

    let gainedPoints = 0;
    let totalLines = 0;
    let pearlsHit = 0;
    let iceCracked = 0;

    const placedCells = countPieceCells(piece);
    gainedPoints = placedCells;

    for (let r = 0; r < piece.rows; r++) {
      for (let c = 0; c < piece.cols; c++) {
        if (!piece.cells[r][c]) continue;
        const gr = startRow + r;
        const gc = startCol + c;
        state.grid[gr][gc] = { color: piece.color };
        placeAnims.push({ r: gr, c: gc, start: now, duration: 190 });
      }
    }
    sfx.place();

      const fullRows = [];
      const fullCols = [];
      for (let r = 0; r < GRID_SIZE; r++) {
        if (state.grid[r].every((v) => v !== null)) fullRows.push(r);
      }
      for (let c = 0; c < GRID_SIZE; c++) {
        let full = true;
        for (let r = 0; r < GRID_SIZE; r++) {
          if (state.grid[r][c] === null) {
            full = false;
            break;
          }
        }
        if (full) fullCols.push(c);
      }

      totalLines = fullRows.length + fullCols.length;

      if (totalLines > 0) {
        state.combo += 1;
        state.comboWindow = COMBO_GRACE_MOVES;
        state.maxComboInLevel = Math.max(state.maxComboInLevel, state.combo);
        if (state.combo >= 5) unlockAchievement("combo_5");
        if (totalLines >= 3) unlockAchievement("multi_3");

        const skin = getCurrentSkin();
        const beamColor = (skin.palette[piece.color] || skin.palette.c).top;

        let colorBonus = 0;
        let pureColor = false;
        const hitMap = new Map();

        fullRows.forEach((r) => {
          spawnLineBeam(true, r, beamColor);
          const freq = {};
          for (let c = 0; c < GRID_SIZE; c++) {
            const key = `${r},${c}`;
            hitMap.set(key, (hitMap.get(key) || 0) + 1);
            const col = state.grid[r][c].color;
            freq[col] = (freq[col] || 0) + 1;
          }
          const bestSame = Math.max(...Object.values(freq));
          if (bestSame === GRID_SIZE) {
            colorBonus += 60;
            pureColor = true;
          } else if (bestSame >= 5) {
            colorBonus += 25;
          }
        });

        fullCols.forEach((c) => {
          spawnLineBeam(false, c, beamColor);
          const freq = {};
          for (let r = 0; r < GRID_SIZE; r++) {
            const key = `${r},${c}`;
            hitMap.set(key, (hitMap.get(key) || 0) + 1);
            const col = state.grid[r][c].color;
            freq[col] = (freq[col] || 0) + 1;
          }
          const bestSame = Math.max(...Object.values(freq));
          if (bestSame === GRID_SIZE) {
            colorBonus += 60;
            pureColor = true;
          } else if (bestSame >= 5) {
            colorBonus += 25;
          }
        });

        fullRows.forEach((r) => {
          fullCols.forEach((c) => {
            spawnShockwave((c + 0.5) * cs, (r + 0.5) * cs, cs * 2.1, "#fff099");
          });
        });

        let sumR = 0;
        let sumC = 0;
        let cellCounter = 0;
        hitMap.forEach((hits, key) => {
          const [r, c] = key.split(",").map(Number);
          const cell = state.grid[r][c];
          if (!cell) return;
          sumR += r;
          sumC += c;
          cellCounter++;
          const waveDelay = (r + c) * 16;

          if (cell.ice && cell.ice > 0) {
            iceCracked++;
            spawnCellBurst(r, c, cell.color, "ice");
            if (hits >= 2) {
              if (cell.pearl) {
                pearlsHit++;
                spawnFlyingPearl(r, c);
              }
              clearAnims.push({ r, c, color: cell.color, start: now, delay: waveDelay, duration: 260 });
              spawnCellBurst(r, c, cell.color);
              state.grid[r][c] = null;
            } else {
              state.grid[r][c] = { ...cell, ice: 0 };
              placeAnims.push({ r, c, start: now, duration: 160 });
            }
          } else {
            if (cell.pearl) {
              pearlsHit++;
              spawnFlyingPearl(r, c);
            }
            clearAnims.push({ r, c, color: cell.color, start: now, delay: waveDelay, duration: 260 });
            spawnCellBurst(r, c, cell.color);
            state.grid[r][c] = null;
          }
        });

        if (state.goalType === "pearl") state.goalProgress += pearlsHit;
        if (state.goalType === "ice") state.goalProgress += iceCracked;
        state.totalPearls += pearlsHit;
        if (state.totalPearls >= 10) unlockAchievement("pearl_hunter");

        const lineBase = totalLines * 14 + (totalLines > 1 ? (totalLines - 1) * 16 : 0);
        const comboBonus = state.combo > 1 ? (state.combo - 1) * 10 : 0;
        const specialBonus = pearlsHit * 20 + iceCracked * 12;
        gainedPoints += lineBase + comboBonus + colorBonus + specialBonus;
        if (colorBonus > 0) unlockAchievement("color_master");

        const isAllClear = countBoardOccupancy() === 0;
        sfx.clear(totalLines, state.combo, colorBonus > 0, isAllClear);
        if (iceCracked > 0) setTimeout(() => sfx.iceCrack(), 60);
        if (pearlsHit > 0) setTimeout(() => sfx.pearlCollect(), 85);

        if (totalLines >= 2 || state.combo >= 3) {
          triggerShake(totalLines >= 3 ? "lg" : "sm");
          hitStopUntil = now + (totalLines >= 3 ? 42 : 28);
        }

        const centerX = ((sumC / Math.max(1, cellCounter) + 0.5) / GRID_SIZE) * 100;
        const centerY = ((sumR / Math.max(1, cellCounter) + 0.5) / GRID_SIZE) * 100;
        spawnFloatingText(`+${gainedPoints}`, "", centerX, centerY);

        if (totalLines >= 4) {
          setTimeout(() => spawnFloatingText("⚡ Perfect! 传奇四消!", "all-clear", 50, Math.max(20, centerY - 12)), 90);
        } else if (totalLines === 3) {
          setTimeout(() => spawnFloatingText("✨ Strike! 惊艳三消!", "praise", 50, Math.max(20, centerY - 12)), 90);
        } else if (totalLines === 2) {
          setTimeout(() => spawnFloatingText("✨ Clear! 双消漂亮!", "praise", 50, Math.max(22, centerY - 10)), 90);
        }

        if (colorBonus > 0) {
          setTimeout(
            () =>
              spawnFloatingText(
                pureColor ? `🌈 纯色完美 +${colorBonus}` : `🎨 同色暴击 +${colorBonus}`,
                "color-bonus",
                50,
                Math.min(78, centerY + 11)
              ),
            150
          );
        }

        if (state.combo >= 2) {
          setTimeout(() => {
            spawnFloatingText(`🔥 连击 ×${state.combo}`, "combo", 50, Math.max(16, centerY - 18));
          }, 125);
        }

        if (isAllClear) {
          gainedPoints += 80;
          unlockAchievement("all_clear");
          spawnShockwave(metrics.boardPixelSize / 2, metrics.boardPixelSize / 2, metrics.boardPixelSize * 0.68, "#79ffda");
          setTimeout(() => {
            sfx.allClear();
            triggerShake("lg");
            spawnFloatingText("✨ 完美全消 +80!", "all-clear", 50, 42);
          }, 160);
        }
      } else {
        if (state.comboWindow > 0) {
          state.comboWindow -= 1;
          if (state.comboWindow === 0) {
            state.combo = 0;
          }
        }
      }

    state.levelScore += gainedPoints;
    state.totalScore += gainedPoints;
    if (state.mode === "endless") {
      const prevEndlessBest = state.endlessBest;
      state.endlessBest = Math.max(state.endlessBest, state.levelScore);
      if (!endlessNewBestAnnounced && prevEndlessBest > 0 && state.levelScore > prevEndlessBest) {
        endlessNewBestAnnounced = true;
        sfx.newHighScore();
        spawnFloatingText("🏆 New High Score!", "all-clear", 50, 24);
      }
      if (state.levelScore >= 1000) unlockAchievement("endless_1000");
      while (state.levelScore >= state.endlessMilestone) {
        state.endlessMilestone += 500;
        state.tools.rotate = Math.min(5, state.tools.rotate + 1);
        state.tools.undo = Math.min(5, state.tools.undo + 1);
        if (state.endlessMilestone % 1000 === 0) {
          state.tools.hammer = Math.min(3, state.tools.hammer + 1);
          state.tools.refresh = Math.min(3, state.tools.refresh + 1);
        }
        sfx.milestone();
        spawnFloatingText("🎁 突破里程碑！战术道具 +1", "praise", 50, 30);
      }
    }
    state.bestScore = Math.max(state.bestScore, state.totalScore, state.endlessBest);
    updateHud(true);

    const goalReached = checkGoalReached();
    const allUsed = state.tray.every((p) => p === null);
    if (allUsed && !goalReached) {
      state.tray = dealThreePieces(3);
      renderAllTrayPieces(true);
    } else {
      renderAllTrayPieces(false);
    }

    ensureAnimLoop();
    saveGame();

    if (goalReached) {
      handleWinTransition(totalLines > 0 ? 440 : 240);
      return true;
    }

    checkGameOverState();
    return true;
  }

  function checkGameOverState() {
    if (state.status !== "playing") return;
    const anyPlayable = state.tray.some((p) => p !== null && hasAnyValidPlacement(p));
    if (!anyPlayable) {
      const canRotateOut =
        state.tools.rotate > 0 &&
        state.tray.some((p) => {
          if (!isPieceRotatable(p)) return false;
          let mat = p.cells;
          for (let k = 0; k < 3; k++) {
            mat = rotateMatrixCW(mat);
            if (hasAnyValidPlacement({ ...p, cells: mat, rows: mat.length, cols: mat[0].length })) {
              return true;
            }
          }
          return false;
        });
      if (canRotateOut || state.tools.refresh > 0 || state.tools.hammer > 0) {
        spawnFloatingText("⚡ 暂无落点！可用下方道具翻盘", "praise", 50, 46);
        updateToolDockUI();
        return;
      }

      state.status = "gameover";
      saveGame();
      setTimeout(() => {
        sfx.gameOver();
        openGameOverModal();
      }, 360);
    }
  }

  function useRescueClear() {
    if (state.rescueLeft <= 0) return;
    state.rescueLeft -= 1;
    state.status = "playing";
    const now = performance.now();
    const targetRows = [3, 4];
    targetRows.forEach((r) => {
      spawnLineBeam(true, r, "#8ae8ff");
      for (let c = 0; c < GRID_SIZE; c++) {
        const cell = state.grid[r][c];
        if (cell) {
          if (cell.pearl && state.goalType === "pearl") {
            state.goalProgress++;
            spawnFlyingPearl(r, c);
          }
          if (cell.ice && cell.ice > 0 && state.goalType === "ice") {
            state.goalProgress++;
          }
          state.grid[r][c] = null;
          clearAnims.push({ r, c, color: cell.color, start: now, delay: c * 22, duration: 240 });
          spawnCellBurst(r, c, cell.color);
        }
      }
    });
    sfx.clear(2, 2);
    triggerShake("sm");
    closeAllModals();
    updateHud(false);
    renderAllTrayPieces(false);
    ensureAnimLoop();
    saveGame();
    if (checkGoalReached()) {
      handleWinTransition(400);
    }
  }

  // ==================== Tactical Tools: Undo, Rotate, Refresh, Hammer ====================
  function cancelToolMode() {
    if (!activeToolMode) return;
    activeToolMode = null;
    dom.boardFrame.classList.remove("hammer-mode");
    dom.toolModeBanner.classList.add("hidden");
    renderAllTrayPieces(false);
    updateToolDockUI();
  }

  function useUndoTool() {
    if (state.status !== "playing" || state.tools.undo <= 0 || undoStack.length === 0) return;
    const snap = undoStack.pop();
    const remainingUndo = state.tools.undo - 1;
    const prevToolsUsed = state.toolsUsedInLevel + 1;
    restoreModeSnapshot(snap);
    state.tools.undo = remainingUndo;
    state.toolsUsedInLevel = prevToolsUsed;
    sfx.undo();
    spawnFloatingText("↩️ 已撤销上一步", "praise", 50, 42);
    updateHud(false);
    renderAllTrayPieces(false);
    renderBoard();
    saveGame();
  }

  function rotateTraySlot(slotIdx) {
    const piece = state.tray[slotIdx];
    if (!piece || !isPieceRotatable(piece) || state.tools.rotate <= 0) return;
    const nextCells = rotateMatrixCW(piece.cells);
    piece.cells = nextCells;
    piece.rows = nextCells.length;
    piece.cols = nextCells[0].length;
    state.tools.rotate -= 1;
    state.toolsUsedInLevel += 1;
    clearHint();
    cancelToolMode();
    sfx.rotate();
    renderTraySlot(slotIdx, true);
    updateToolDockUI();
    saveGame();
  }

  function triggerRotateTool() {
    if (state.status !== "playing" || state.tools.rotate <= 0) return;
    if (activeToolMode === "rotate") {
      cancelToolMode();
      sfx.click();
      return;
    }
    clearHint();
    cancelToolMode();
    const rotatableIndices = [];
    for (let i = 0; i < 3; i++) {
      if (isPieceRotatable(state.tray[i])) rotatableIndices.push(i);
    }
    if (rotatableIndices.length === 0) {
      sfx.invalid();
      spawnFloatingText("当前方块无需旋转", "praise", 50, 48);
      return;
    }
    if (rotatableIndices.length === 1) {
      rotateTraySlot(rotatableIndices[0]);
      return;
    }
    activeToolMode = "rotate";
    sfx.click();
    dom.toolModeText.textContent = "点击下方要旋转 90° 的方块";
    dom.toolModeBanner.classList.remove("hidden");
    renderAllTrayPieces(false);
    updateToolDockUI();
  }

  function useRefreshTool() {
    if (state.status !== "playing" || state.tools.refresh <= 0) return;
    const activeSlots = [0, 1, 2].filter((i) => state.tray[i] !== null);
    if (activeSlots.length === 0) return;
    clearHint();
    cancelToolMode();
    pushUndoSnapshot();
    state.tools.refresh -= 1;
    state.toolsUsedInLevel += 1;
    const fresh = dealThreePieces(activeSlots.length);
    activeSlots.forEach((slotIdx, idx) => {
      state.tray[slotIdx] = fresh[idx];
    });
    sfx.refresh();
    spawnFloatingText("🎲 已换一批新方块", "praise", 50, 44);
    renderAllTrayPieces(true);
    updateToolDockUI();
    saveGame();
    checkGameOverState();
  }

  function triggerHammerTool() {
    if (state.status !== "playing" || state.tools.hammer <= 0 || countBoardOccupancy() === 0) return;
    if (activeToolMode === "hammer") {
      cancelToolMode();
      sfx.click();
      return;
    }
    clearHint();
    cancelToolMode();
    activeToolMode = "hammer";
    sfx.click();
    dom.boardFrame.classList.add("hammer-mode");
    dom.toolModeText.textContent = "点击棋盘任意方块将其敲碎";
    dom.toolModeBanner.classList.remove("hidden");
    updateToolDockUI();
  }

  function handleBoardHammerClick(clientX, clientY) {
    if (activeToolMode !== "hammer" || state.status !== "playing") return;
    refreshBoardRect();
    const rect = metrics.boardRect;
    const cs = rect.width / GRID_SIZE;
    const col = Math.floor((clientX - rect.left) / cs);
    const row = Math.floor((clientY - rect.top) / cs);
    if (row < 0 || row >= GRID_SIZE || col < 0 || col >= GRID_SIZE) return;
    const cell = state.grid[row][col];
    if (!cell) {
      sfx.invalid();
      return;
    }

    pushUndoSnapshot();
    state.tools.hammer -= 1;
    state.toolsUsedInLevel += 1;
    const now = performance.now();

    if (cell.pearl) {
      if (state.goalType === "pearl") state.goalProgress++;
      state.totalPearls++;
      if (state.totalPearls >= 10) unlockAchievement("pearl_hunter");
      spawnFlyingPearl(row, col);
    }
    if (cell.ice && cell.ice > 0) {
      if (state.goalType === "ice") state.goalProgress++;
      spawnCellBurst(row, col, cell.color, "ice");
    }
    state.grid[row][col] = null;
    clearAnims.push({ r: row, c: col, color: cell.color, start: now, delay: 0, duration: 220 });
    spawnCellBurst(row, col, cell.color);
    spawnShockwave((col + 0.5) * metrics.cellSize, (row + 0.5) * metrics.cellSize, metrics.cellSize * 1.4, "#ffe26b");
    sfx.hammerSmash();
    triggerShake("sm");
    cancelToolMode();
    updateHud(false);
    renderAllTrayPieces(false);
    ensureAnimLoop();
    saveGame();

    if (checkGoalReached()) {
      handleWinTransition(320);
    }
  }

  // ==================== Touch & Mouse Drag Handling ====================
  function computeSnap(piece, centerX, centerY) {
    const rect = metrics.boardRect;
    const cs = rect.width / GRID_SIZE;
    const pw = piece.cols * cs;
    const ph = piece.rows * cs;

    const topLeftX = centerX - pw / 2;
    const topLeftY = centerY - ph / 2;

    const floatCol = (topLeftX - rect.left) / cs;
    const floatRow = (topLeftY - rect.top) / cs;

    if (
      floatCol < -1.1 ||
      floatRow < -1.1 ||
      floatCol > GRID_SIZE - piece.cols + 1.1 ||
      floatRow > GRID_SIZE - piece.rows + 1.1
    ) {
      return null;
    }

    const baseRow = Math.round(floatRow);
    const baseCol = Math.round(floatCol);
    let chosen = null;
    if (canPlacePiece(piece, baseRow, baseCol)) {
      chosen = { row: baseRow, col: baseCol, valid: true };
    } else {
      const candidates = [
        [baseRow - 1, baseCol],
        [baseRow + 1, baseCol],
        [baseRow, baseCol - 1],
        [baseRow, baseCol + 1],
      ];
      let bestDist = 0.64;
      for (const [r, c] of candidates) {
        if (!canPlacePiece(piece, r, c)) continue;
        const dist = Math.hypot(r - floatRow, c - floatCol);
        if (dist < bestDist) {
          bestDist = dist;
          chosen = { row: r, col: c, valid: true };
        }
      }
    }

    if (chosen) {
      const { rows, cols } = getLinesCompletedIfPlaced(piece, chosen.row, chosen.col);
      const totalLines = rows.length + cols.length;
      if (totalLines > 0) {
        const linePts =
          countPieceCells(piece) +
          totalLines * 14 +
          (totalLines > 1 ? (totalLines - 1) * 16 : 0) +
          state.combo * 10;
        chosen.previewLabel = totalLines >= 2 ? `+${linePts} · ${totalLines}消!` : `+${linePts}`;
      }
    }

    return chosen;
  }

  function startDrag(slotIdx, clientX, clientY, pointerId, isTouch) {
    if (state.status !== "playing") return;
    const piece = state.tray[slotIdx];
    if (!piece) return;

    if (activeToolMode === "rotate") {
      if (isPieceRotatable(piece)) {
        rotateTraySlot(slotIdx);
      } else {
        sfx.invalid();
      }
      return;
    }
    if (activeToolMode === "hammer") {
      cancelToolMode();
    }

    sfx.unlock();
    sfx.pickup();
    refreshBoardRect();

    const slotRect = dom.slots[slotIdx].el.getBoundingClientRect();
    const offsetY = isTouch ? Math.max(76, metrics.cellSize * 2.15) : 0;

    dragState = {
      slotIdx,
      piece,
      pointerId,
      isTouch,
      offsetY,
      startTime: performance.now(),
      originX: slotRect.left + slotRect.width / 2,
      originY: slotRect.top + slotRect.height / 2,
      currentX: clientX,
      currentY: clientY - offsetY,
      snap: null,
    };
    dragState.snap = computeSnap(piece, dragState.currentX, dragState.currentY);
    lastHoverKey = dragState.snap ? `${dragState.snap.row},${dragState.snap.col}` : "";

    dom.slots[slotIdx].el.classList.add("dragging");
    ensureAnimLoop();
  }

  function moveDrag(clientX, clientY) {
    if (!dragState) return;
    dragState.currentX = clientX;
    dragState.currentY = clientY - dragState.offsetY;
    dragState.snap = computeSnap(dragState.piece, dragState.currentX, dragState.currentY);

    const hoverKey = dragState.snap ? `${dragState.snap.row},${dragState.snap.col}` : "";
    if (hoverKey !== lastHoverKey) {
      lastHoverKey = hoverKey;
      if (hoverKey) {
        sfx.snapTick();
        sfx.vibrate(4);
      }
    }
    ensureAnimLoop();
  }

  function endDrag(cancelled = false) {
    if (!dragState) return;
    const active = dragState;
    dragState = null;
    lastHoverKey = "";

    if (!cancelled && active.snap && active.snap.valid) {
      placePieceAt(active.slotIdx, active.snap.row, active.snap.col);
    } else {
      const rect = metrics.boardRect;
      const overBoard =
        active.currentX >= rect.left &&
        active.currentX <= rect.left + rect.width &&
        active.currentY >= rect.top &&
        active.currentY <= rect.top + rect.height;
      if (!cancelled && overBoard) {
        sfx.invalid();
      }
      returnAnims.push({
        slotIdx: active.slotIdx,
        piece: active.piece,
        fromX: active.currentX,
        fromY: active.currentY,
        toX: active.originX,
        toY: active.originY,
        fromCs: metrics.cellSize,
        toCs: metrics.trayCellSize,
        startTime: performance.now(),
        duration: 210,
      });
    }
    ensureAnimLoop();
  }

  function bindDragEvents() {
    dom.slots.forEach((slot, idx) => {
      slot.el.addEventListener(
        "pointerdown",
        (e) => {
          if (e.button !== 0 && e.pointerType === "mouse") return;
          e.preventDefault();
          startDrag(idx, e.clientX, e.clientY, e.pointerId, e.pointerType === "touch");
        },
        { passive: false }
      );
    });

    window.addEventListener(
      "pointermove",
      (e) => {
        if (!dragState || e.pointerId !== dragState.pointerId) return;
        e.preventDefault();
        moveDrag(e.clientX, e.clientY);
      },
      { passive: false }
    );

    window.addEventListener("pointerup", (e) => {
      if (!dragState || e.pointerId !== dragState.pointerId) return;
      endDrag(false);
    });

    window.addEventListener("pointercancel", (e) => {
      if (!dragState || e.pointerId !== dragState.pointerId) return;
      endDrag(true);
    });

    dom.boardCanvas.addEventListener("pointerdown", (e) => {
      if (activeToolMode === "hammer") {
        e.preventDefault();
        handleBoardHammerClick(e.clientX, e.clientY);
      }
    });
  }

  // ==================== Modals & UI Bindings ====================
  function closeAllModals() {
    dom.modalOverlay.classList.add("hidden");
    Object.values(dom.modals).forEach((m) => m.classList.add("hidden"));
  }

  function openModal(key) {
    Object.values(dom.modals).forEach((m) => m.classList.add("hidden"));
    dom.modals[key].classList.remove("hidden");
    dom.modalOverlay.classList.remove("hidden");
  }

  function openWinModal(stars = 3, rewardMsg = "") {
    dom.winTitle.textContent = state.mode === "daily" ? "今日挑战达成！" : "恭喜过关！";
    dom.winSubtitle.textContent =
      state.mode === "daily"
        ? `${state.dailyDateKey} · ${state.levelName}`
        : `第 ${state.level} 关「${state.levelName}」挑战成功`;

    if (rewardMsg) {
      dom.winRewardPill.textContent = rewardMsg;
      dom.winRewardPill.classList.remove("hidden");
    } else {
      dom.winRewardPill.classList.add("hidden");
    }

    dom.winScore.textContent = String(state.levelScore);
    dom.winCombo.textContent = `×${state.maxComboInLevel}`;
    dom.winTotal.textContent = String(state.totalScore);
    dom.btnNextLevel.textContent = state.mode === "daily" ? "去玩闯关模式" : `进入第 ${state.level + 1} 关`;

    dom.winStars.forEach((el, idx) => {
      el.classList.remove("dim", "pop-in");
      if (idx + 1 > stars) {
        el.classList.add("dim");
      } else {
        el.style.animationDelay = `${idx * 170}ms`;
        void el.offsetWidth;
        el.classList.add("pop-in");
        setTimeout(() => sfx.starPop(idx), 120 + idx * 170);
      }
    });

    openModal("win");
  }

  function openGameOverModal() {
    if (state.mode === "endless") {
      dom.gameoverSubtitle.textContent = `经典无尽本次获得 ${state.levelScore} 分（历史最高 ${state.endlessBest}）`;
      dom.gameoverTarget.textContent = String(state.endlessBest);
      dom.btnRetryLevel.textContent = "再来一局无尽";
    } else if (state.mode === "daily") {
      dom.gameoverSubtitle.textContent = "差一点就完成今日挑战啦！";
      dom.gameoverTarget.textContent = String(state.goalTarget);
      dom.btnRetryLevel.textContent = "重新挑战今日关卡";
    } else {
      dom.gameoverSubtitle.textContent = `差一点就通过第 ${state.level} 关啦！`;
      dom.gameoverTarget.textContent = String(state.goalType === "score" ? state.targetScore : state.goalTarget);
      dom.btnRetryLevel.textContent = "重新挑战本关";
    }
    dom.gameoverScore.textContent = String(
      state.goalType === "pearl" || state.goalType === "ice" ? state.goalProgress : state.levelScore
    );
    if (state.rescueLeft > 0) {
      dom.btnRescue.classList.remove("hidden");
      dom.btnRescue.textContent = `✨ 清除中央两行继续（本局剩余 ${state.rescueLeft} 次）`;
    } else {
      dom.btnRescue.classList.add("hidden");
    }
    openModal("gameover");
  }

  function renderLeaderboardAndAchievements() {
    dom.rankMyLevel.textContent = `第 ${state.highestLevel} 关`;
    dom.rankMyEndless.textContent = String(state.endlessBest);
    dom.rankMyStars.textContent = `${getTotalStars()}★`;

    dom.rankTabs.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.rankTab === activeRankTab);
    });
    dom.rankList.classList.toggle("hidden", activeRankTab !== "board");
    dom.achList.classList.toggle("hidden", activeRankTab !== "ach");

    const bots = [
      { name: "深海鲸灵", level: 18, score: 4280 },
      { name: "珊瑚泡泡", level: 14, score: 2960 },
      { name: "蓝海星辰", level: 11, score: 2150 },
      { name: "潮汐大师", level: 8, score: 1380 },
      { name: "快乐小丑鱼", level: 5, score: 740 },
    ];
    const me = {
      name: "我（当前设备）",
      level: state.highestLevel,
      score: Math.max(state.bestScore, state.totalScore, state.endlessBest),
      isMe: true,
    };
    const entries = [...bots, me].sort((a, b) => b.score - a.score || b.level - a.level);

    dom.rankList.innerHTML = entries
      .map((item, idx) => {
        const medal = idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `${idx + 1}`;
        return `
          <div class="rank-item ${item.isMe ? "me" : ""}">
            <div class="rank-pos">${medal}</div>
            <div class="rank-info">
              <div class="rank-name">${item.name}</div>
              <div class="rank-meta">最高第 ${item.level} 关</div>
            </div>
            <div class="rank-score">${item.score} 分</div>
          </div>
        `;
      })
      .join("");

    dom.achList.innerHTML = ACHIEVEMENTS.map((ach) => {
      const unlocked = state.achievements.includes(ach.id);
      return `
        <div class="ach-card ${unlocked ? "unlocked" : ""}">
          <div class="ach-head"><span>${ach.icon}</span><span>${ach.title}</span></div>
          <div class="ach-desc">${ach.desc}</div>
        </div>
      `;
    }).join("");
  }

  function applySkin(skinId, shouldSave = true) {
    state.skinId = SKINS.some((s) => s.id === skinId) ? skinId : "ocean";
    document.body.dataset.skin = state.skinId;
    invalidateRenderCache();
    renderBoard();
    renderAllTrayPieces(false);
    if (shouldSave) saveGame();
  }

  function renderSkinsModal() {
    dom.skinGrid.innerHTML = SKINS.map((skin) => {
      const active = skin.id === state.skinId;
      const particleLabel =
        skin.particleStyle === "bubble"
          ? "🫧 气泡特效"
          : skin.particleStyle === "star"
            ? "✦ 星屑特效"
            : skin.particleStyle === "petal"
              ? "🌸 花瓣特效"
              : "✨ 光点特效";
      return `
        <button type="button" class="skin-card ${active ? "active" : ""}" data-skin-id="${skin.id}">
          <div class="skin-swatch" style="background: ${skin.swatchBg}"></div>
          <div class="skin-name">${skin.name}</div>
          <div class="skin-tag">${skin.tag} · ${particleLabel}</div>
        </button>
      `;
    }).join("");

    dom.skinGrid.querySelectorAll(".skin-card").forEach((btn) => {
      btn.addEventListener("click", () => {
        sfx.click();
        applySkin(btn.dataset.skinId, true);
        renderSkinsModal();
      });
    });
  }

  function renderSettingsModal() {
    dom.toggleSound.checked = state.soundEnabled;
    if (dom.toggleVoice) dom.toggleVoice.checked = state.voiceEnabled;
    dom.toggleHaptic.checked = state.hapticEnabled;
    dom.toggleShake.checked = state.shakeEnabled;

    const maxPick = Math.max(15, state.highestLevel);
    let html = "";
    for (let lv = 1; lv <= maxPick; lv++) {
      const isCurrent = state.mode === "adventure" && lv === state.level;
      const preset = HANDCRAFTED_LEVELS.find((l) => l.level === lv);
      const icon =
        preset?.goalType === "pearl" ? "🫧" : preset?.goalType === "ice" ? "❄️" : "";
      const earned = state.levelStars[lv] || 0;
      const starsStr = earned > 0 ? "★".repeat(earned) + "☆".repeat(3 - earned) : "☆☆☆";
      html += `
        <button type="button" class="level-chip ${isCurrent ? "current" : ""}" data-pick-level="${lv}">
          <span>第${lv}关${icon}</span>
          <span class="level-chip-stars">${starsStr}</span>
        </button>
      `;
    }
    dom.levelPickerGrid.innerHTML = html;
    dom.levelPickerGrid.querySelectorAll("[data-pick-level]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const lv = Number(btn.dataset.pickLevel);
        sfx.click();
        closeAllModals();
        startLevel(lv, { animateTitle: true });
      });
    });
  }

  function bindUIEvents() {
    dom.modePills.forEach((btn) => {
      btn.addEventListener("click", () => switchMode(btn.dataset.mode));
    });

    dom.toolBtns.hint.addEventListener("click", triggerHint);
    dom.toolBtns.undo.addEventListener("click", useUndoTool);
    dom.toolBtns.rotate.addEventListener("click", triggerRotateTool);
    dom.toolBtns.refresh.addEventListener("click", useRefreshTool);
    dom.toolBtns.hammer.addEventListener("click", triggerHammerTool);
    dom.btnCancelTool.addEventListener("click", () => {
      sfx.click();
      cancelToolMode();
    });

    dom.btnHelp.addEventListener("click", () => {
      sfx.click();
      openModal("help");
    });

    dom.btnRank.addEventListener("click", () => {
      sfx.click();
      renderLeaderboardAndAchievements();
      openModal("rank");
    });

    dom.rankTabs.forEach((btn) => {
      btn.addEventListener("click", () => {
        sfx.click();
        activeRankTab = btn.dataset.rankTab;
        renderLeaderboardAndAchievements();
      });
    });

    dom.btnSkin.addEventListener("click", () => {
      sfx.click();
      renderSkinsModal();
      openModal("skin");
    });

    dom.btnSettings.addEventListener("click", () => {
      sfx.click();
      renderSettingsModal();
      openModal("settings");
    });

    dom.btnNextLevel.addEventListener("click", () => {
      sfx.click();
      closeAllModals();
      if (state.mode === "daily") {
        switchMode("adventure");
      } else {
        startLevel(state.level + 1, { animateTitle: true });
      }
    });

    dom.btnRescue.addEventListener("click", () => useRescueClear());

    dom.btnRetryLevel.addEventListener("click", () => {
      sfx.click();
      closeAllModals();
      if (state.mode === "endless") startEndless(true);
      else if (state.mode === "daily") startDaily(true);
      else startLevel(state.level, { animateTitle: true });
    });

    dom.toggleSound.addEventListener("change", () => {
      state.soundEnabled = dom.toggleSound.checked;
      sfx.soundEnabled = state.soundEnabled;
      if (state.soundEnabled) sfx.click();
      saveGame();
    });

    if (dom.toggleVoice) {
      dom.toggleVoice.addEventListener("change", () => {
        state.voiceEnabled = dom.toggleVoice.checked;
        sfx.voiceEnabled = state.voiceEnabled;
        if (state.voiceEnabled && state.soundEnabled) {
          sfx.playVoice("perfect", 4, { force: true, volume: 0.92 });
        }
        saveGame();
      });
    }

    dom.toggleHaptic.addEventListener("change", () => {
      state.hapticEnabled = dom.toggleHaptic.checked;
      sfx.hapticEnabled = state.hapticEnabled;
      if (state.hapticEnabled) sfx.vibrate(18);
      saveGame();
    });

    dom.toggleShake.addEventListener("change", () => {
      state.shakeEnabled = dom.toggleShake.checked;
      saveGame();
    });

    dom.btnRestartCurrent.addEventListener("click", () => {
      sfx.click();
      closeAllModals();
      if (state.mode === "endless") startEndless(true);
      else if (state.mode === "daily") startDaily(true);
      else startLevel(state.level, { animateTitle: true });
    });

    dom.btnResetAll.addEventListener("click", () => {
      sfx.click();
      localStorage.removeItem(STORAGE_KEY);
      state.highestLevel = 1;
      state.totalScore = 0;
      state.bestScore = 0;
      state.endlessBest = 0;
      state.levelStars = {};
      state.achievements = [];
      state.totalPearls = 0;
      state.dailyCompleted = [];
      state.dailyStreak = 0;
      state.modeSnapshots = {};
      closeAllModals();
      startLevel(1, { resetTotal: true, animateTitle: true });
    });

    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        sfx.click();
        closeAllModals();
      });
    });

    dom.modalOverlay.addEventListener("click", (e) => {
      if (e.target === dom.modalOverlay && state.status === "playing") {
        closeAllModals();
      }
    });

    let lastTap = 0;
    document.addEventListener(
      "touchend",
      (e) => {
        const now = Date.now();
        if (now - lastTap <= 280) {
          e.preventDefault();
        }
        lastTap = now;
      },
      { passive: false }
    );

    window.addEventListener("resize", () => {
      updateLayoutMetrics();
    });
    window.addEventListener("orientationchange", () => {
      setTimeout(updateLayoutMetrics, 160);
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        document.body.classList.add("page-paused");
        if (animFrameId !== null) {
          cancelAnimationFrame(animFrameId);
          animFrameId = null;
        }
        sfx.suspendNow();
      } else {
        document.body.classList.remove("page-paused");
        renderBoard();
        if (
          hintState !== null ||
          dragState !== null ||
          particles.length > 0 ||
          clearAnims.length > 0 ||
          placeAnims.length > 0 ||
          beamAnims.length > 0 ||
          ringAnims.length > 0 ||
          flyingOrbs.length > 0 ||
          returnAnims.length > 0
        ) {
          ensureAnimLoop();
        }
      }
    });
  }

  // ==================== Boot ====================
  function init() {
    initBubbles();
    bindDragEvents();
    bindUIEvents();

    const saved = loadSavedGame();
    const params = new URLSearchParams(window.location.search);
    const urlLevel = Number(params.get("level"));
    const urlMode = params.get("mode");

    if (saved) {
      state.highestLevel = Math.max(1, saved.highestLevel || saved.level || 1);
      state.totalScore = saved.totalScore || 0;
      state.bestScore = saved.bestScore || 0;
      state.endlessBest = saved.endlessBest || 0;
      state.skinId = saved.skinId || "ocean";
      state.soundEnabled = saved.soundEnabled !== false;
      state.voiceEnabled = saved.voiceEnabled !== false;
      state.hapticEnabled = saved.hapticEnabled !== false;
      state.shakeEnabled = saved.shakeEnabled !== false;
      state.levelStars = saved.levelStars && typeof saved.levelStars === "object" ? saved.levelStars : {};
      state.achievements = Array.isArray(saved.achievements) ? saved.achievements : [];
      state.totalPearls = Number(saved.totalPearls) || 0;
      state.dailyCompleted = Array.isArray(saved.dailyCompleted) ? saved.dailyCompleted : [];
      state.dailyStreak = Number(saved.dailyStreak) || 0;
      state.modeSnapshots = saved.modeSnapshots && typeof saved.modeSnapshots === "object" ? saved.modeSnapshots : {};
      sfx.soundEnabled = state.soundEnabled;
      sfx.voiceEnabled = state.voiceEnabled;
      sfx.hapticEnabled = state.hapticEnabled;
    }

    applySkin(state.skinId, false);
    updateLayoutMetrics();

    if (urlMode === "endless") {
      startEndless(false);
    } else if (urlMode === "daily") {
      startDaily(false);
    } else if (Number.isFinite(urlLevel) && urlLevel >= 1) {
      startLevel(Math.floor(urlLevel), { animateTitle: false });
    } else if (saved && saved.mode && saved.modeSnapshots && saved.modeSnapshots[saved.mode]) {
      state.mode = saved.mode;
      if (state.mode === "daily") {
        startDaily(false);
      } else if (state.mode === "endless") {
        startEndless(false);
      } else if (saved.modeSnapshots.adventure.status === "playing") {
        restoreModeSnapshot(saved.modeSnapshots.adventure);
        finishStartRender(false);
      } else {
        startLevel(state.highestLevel, { animateTitle: false });
      }
    } else if (saved && Array.isArray(saved.grid) && saved.grid.length === GRID_SIZE) {
      const cfg = getLevelConfig(saved.level || 1);
      state.mode = "adventure";
      state.level = cfg.level;
      state.goalType = cfg.goalType || "score";
      state.goalProgress = 0;
      state.goalTarget = cfg.goalTarget || cfg.target;
      state.levelName = cfg.name;
      state.levelScore = saved.levelScore || 0;
      state.targetScore = saved.targetScore || cfg.target;
      state.combo = saved.combo || 0;
      state.comboWindow = saved.combo > 0 ? COMBO_GRACE_MOVES : 0;
      state.maxComboInLevel = saved.maxComboInLevel || 1;
      state.rescueLeft = typeof saved.rescueLeft === "number" ? saved.rescueLeft : 1;
      state.grid = cloneGrid(saved.grid);
      state.tray =
        Array.isArray(saved.tray) && saved.tray.length === 3
          ? saved.tray.map(clonePiece)
          : dealThreePieces();
      state.status = "playing";
      finishStartRender(false);
    } else {
      startLevel(1, { animateTitle: false });
    }
  }

  init();
})();
