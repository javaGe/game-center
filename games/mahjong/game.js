/* ============================================================
   广东麻将 — 主引擎、2.5D 牌桌渲染、手势出牌、实时查听、买马演出与结算
   ============================================================ */

(function () {
  "use strict";

  const R = window.GDMJ_RULES;
  const T = window.GDMJ_TILES;
  const AI = window.GDMJ_AI;
  const sfx = new window.GDMJAudio();
  const transport = window.GDMJTransport.createDefault();

  const SAVE_KEY = "gdmj_save_v1";
  const HUB_PREFS_KEY = "dayu_game_center_prefs_v1";

  const SEAT_PROFILES = [
    { name: "大鱼", avatar: "🐟" },
    { name: "珠江强叔", avatar: "🐯" },
    { name: "西关明哥", avatar: "🐼" },
    { name: "荔湾阿芬", avatar: "🦊" },
  ];

  const dom = {
    stage: document.getElementById("table-stage"),
    fxCanvas: document.getElementById("fx-canvas"),
    fxBanner: document.getElementById("fx-banner"),
    fxBannerTitle: document.getElementById("fx-banner-title"),
    fxBannerSub: document.getElementById("fx-banner-sub"),
    wmModeSub: document.getElementById("wm-mode-sub"),
    modeBtns: Array.from(document.querySelectorAll(".mode-btn")),
    btnRoomSelect: document.getElementById("btn-room-select"),
    roomDot: document.getElementById("room-dot"),
    roomLabel: document.getElementById("room-label"),
    btnRulesDrawer: document.getElementById("btn-rules-drawer"),
    ghostPlaque: document.getElementById("ghost-plaque"),
    ghostPlaqueLabel: document.getElementById("ghost-plaque-label"),
    ghostTileSlot: document.getElementById("ghost-tile-slot"),
    hudHorseChip: document.getElementById("hud-horse-chip"),
    btnVoiceToggle: document.getElementById("btn-voice-toggle"),
    voiceLangLabel: document.getElementById("voice-lang-label"),
    btnAutoPlay: document.getElementById("btn-auto-play"),
    btnStats: document.getElementById("btn-stats"),
    btnSkin: document.getElementById("btn-skin"),
    btnHelp: document.getElementById("btn-help"),
    btnSettings: document.getElementById("btn-settings"),
    chips: [
      document.querySelector(".self-profile"),
      document.getElementById("chip-1"),
      document.getElementById("chip-2"),
      document.getElementById("chip-3"),
    ],
    winds: [0, 1, 2, 3].map((i) => document.getElementById(`wind-${i}`)),
    names: [0, 1, 2, 3].map((i) => document.getElementById(`name-${i}`)),
    dealers: [0, 1, 2, 3].map((i) => document.getElementById(`dealer-${i}`)),
    beans: [0, 1, 2, 3].map((i) => document.getElementById(`beans-${i}`)),
    callouts: [0, 1, 2, 3].map((i) => document.getElementById(`callout-${i}`)),
    hands: [0, 1, 2, 3].map((i) => document.getElementById(`hand-${i}`)),
    melds: [0, 1, 2, 3].map((i) => document.getElementById(`melds-${i}`)),
    rivers: [0, 1, 2, 3].map((i) => document.getElementById(`river-${i}`)),
    cdirs: [0, 1, 2, 3].map((i) => document.getElementById(`cdir-${i}`)),
    compassClock: document.getElementById("compass-clock"),
    wallCount: document.getElementById("wall-count"),
    roundBadge: document.getElementById("round-badge"),
    selfAvatarLetter: document.getElementById("self-avatar-letter"),
    selfRank: document.getElementById("self-rank"),
    btnBeans: document.getElementById("btn-beans"),
    btnTingPeek: document.getElementById("btn-ting-peek"),
    tingPanel: document.getElementById("ting-panel"),
    tingTitle: document.getElementById("ting-title"),
    tingTotal: document.getElementById("ting-total"),
    tingList: document.getElementById("ting-list"),
    actIdle: document.getElementById("act-idle"),
    idleModeTitle: document.getElementById("idle-mode-title"),
    idleModeDesc: document.getElementById("idle-mode-desc"),
    btnStartRound: document.getElementById("btn-start-round"),
    btnIdleRules: document.getElementById("btn-idle-rules"),
    actClaim: document.getElementById("act-claim"),
    claimSubpicker: document.getElementById("claim-subpicker"),
    claimButtons: document.getElementById("claim-buttons"),
    autoBanner: document.getElementById("auto-banner"),
    btnCancelAuto: document.getElementById("btn-cancel-auto"),
    modalBackdrop: document.getElementById("modal-backdrop"),
    modals: {
      horse: document.getElementById("modal-horse"),
      result: document.getElementById("modal-result"),
      rules: document.getElementById("modal-rules"),
      rooms: document.getElementById("modal-rooms"),
      stats: document.getElementById("modal-stats"),
      skin: document.getElementById("modal-skin"),
      help: document.getElementById("modal-help"),
      settings: document.getElementById("modal-settings"),
    },
    horseModalTitle: document.getElementById("horse-modal-title"),
    horseModalSub: document.getElementById("horse-modal-sub"),
    horseCardsRow: document.getElementById("horse-cards-row"),
    horseSummary: document.getElementById("horse-summary"),
    resultBadge: document.getElementById("result-badge"),
    resultTitle: document.getElementById("result-title"),
    resultTags: document.getElementById("result-tags"),
    resultWinHand: document.getElementById("result-win-hand"),
    resultHorsesStrip: document.getElementById("result-horses-strip"),
    resultTbody: document.getElementById("result-tbody"),
    resultLines: document.getElementById("result-lines"),
    resultExpChip: document.getElementById("result-exp-chip"),
    btnResultRooms: document.getElementById("btn-result-rooms"),
    btnResultNext: document.getElementById("btn-result-next"),
    rulesModalTitle: document.getElementById("rules-modal-title"),
    btnRulesReset: document.getElementById("btn-rules-reset"),
    btnRulesApply: document.getElementById("btn-rules-apply"),
    roomsGrid: document.getElementById("rooms-grid"),
    statsRankIcon: document.getElementById("stats-rank-icon"),
    statsRankName: document.getElementById("stats-rank-name"),
    statsRankExp: document.getElementById("stats-rank-exp"),
    statsRankBar: document.getElementById("stats-rank-bar"),
    stGames: document.getElementById("st-games"),
    stWinrate: document.getElementById("st-winrate"),
    stZimo: document.getElementById("st-zimo"),
    stMaxmult: document.getElementById("st-maxmult"),
    stBeans: document.getElementById("st-beans"),
    stMaxhorse: document.getElementById("st-maxhorse"),
    achGrid: document.getElementById("ach-grid"),
    skinGrid: document.getElementById("skin-grid"),
    setSound: document.getElementById("set-sound"),
    setHaptic: document.getElementById("set-haptic"),
    setAutorotate: document.getElementById("set-autorotate"),
    setFast: document.getElementById("set-fast"),
    btnClaimRelief: document.getElementById("btn-claim-relief"),
    btnResetMj: document.getElementById("btn-reset-mj"),
    glassToast: document.getElementById("glass-toast"),
  };

  /* ==================== 持久化存档与大厅同步 ==================== */
  function defaultSave() {
    return {
      beans: 10000,
      exp: 0,
      gamesPlayed: 0,
      wins: 0,
      zimoWins: 0,
      maxMultiplier: 1,
      maxHorses: 0,
      achievements: [],
      mode: "tuidaohu",
      roomId: "novice",
      skin: "jade",
      voiceLang: "yue",
      autoRotate: true,
      fastPace: false,
      soundEnabled: true,
      hapticEnabled: true,
      lastReliefDate: "",
      customRules: {
        tuidaohu: R.getDefaultRules("tuidaohu"),
        jipinghu: R.getDefaultRules("jipinghu"),
        hundred: R.getDefaultRules("hundred"),
      },
    };
  }

  function loadHubPrefs() {
    try {
      const raw = localStorage.getItem(HUB_PREFS_KEY);
      const p = raw ? JSON.parse(raw) : {};
      return {
        nickname: typeof p.nickname === "string" && p.nickname.trim() ? p.nickname.trim() : "大鱼",
        soundEnabled: typeof p.soundEnabled === "boolean" ? p.soundEnabled : true,
        hapticEnabled: typeof p.hapticEnabled === "boolean" ? p.hapticEnabled : true,
      };
    } catch (_) {
      return { nickname: "大鱼", soundEnabled: true, hapticEnabled: true };
    }
  }

  function syncHubAudioPrefs(soundEnabled, hapticEnabled) {
    try {
      const raw = localStorage.getItem(HUB_PREFS_KEY);
      const p = raw ? JSON.parse(raw) : {};
      localStorage.setItem(HUB_PREFS_KEY, JSON.stringify({ ...p, soundEnabled, hapticEnabled }));
    } catch (_) {}
  }

  function loadSave() {
    const def = defaultSave();
    const hub = loadHubPrefs();
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      const merged = { ...def, ...parsed };
      merged.soundEnabled = hub.soundEnabled;
      merged.hapticEnabled = hub.hapticEnabled;
      merged.customRules = {
        tuidaohu: { ...R.getDefaultRules("tuidaohu"), ...(parsed.customRules && parsed.customRules.tuidaohu) },
        jipinghu: { ...R.getDefaultRules("jipinghu"), ...(parsed.customRules && parsed.customRules.jipinghu) },
        hundred: { ...R.getDefaultRules("hundred"), ...(parsed.customRules && parsed.customRules.hundred) },
      };
      if (!R.SKINS.some((s) => s.id === merged.skin)) merged.skin = "jade";
      if (!["yue", "zh", "off"].includes(merged.voiceLang)) merged.voiceLang = "yue";
      return merged;
    } catch (_) {
      def.soundEnabled = hub.soundEnabled;
      def.hapticEnabled = hub.hapticEnabled;
      return def;
    }
  }

  let save = loadSave();
  let hubPrefs = loadHubPrefs();

  function persistSave() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    } catch (_) {}
  }

  function getActiveRules() {
    const mode = save.mode || "tuidaohu";
    const cfg = (save.customRules && save.customRules[mode]) || R.getDefaultRules(mode);
    return { ...R.getDefaultRules(mode), ...cfg, mode, deckType: mode === "hundred" ? "100" : "136" };
  }

  function getCurrentRoom() {
    return R.ROOMS.find((r) => r.id === save.roomId) || R.ROOMS[0];
  }

  /* ==================== 对局运行时状态 ==================== */
  const state = {
    phase: "idle",
    roundToken: 0,
    roundNumber: 0,
    dealer: 0,
    lianZhuangCount: 0,
    rules: getActiveRules(),
    wall: [],
    ghostId: -1,
    flippedTile: null,
    hands: [[], [], [], []],
    melds: [[], [], [], []],
    rivers: [[], [], [], []],
    oppBeans: [10000, 18400, 12800, 15600],
    turn: 0,
    justDrawnUid: null,
    lastDiscard: null,
    selectedUid: null,
    discardTingMap: new Map(),
    currentWaits: [],
    tingPeekOpen: false,
    autoPlay: false,
    firstTurnFlags: [true, true, true, true],
    genZhuang: { active: false, tileId: -1, count: 0 },
    gangEvents: [],
    genZhuangEvents: [],
    lastGangCtx: null,
    pendingHumanAction: null,
    revealAllHands: false,
    clockSec: 15,
    clockInterval: null,
    stageW: 844,
    stageH: 390,
    fxParticles: [],
    fxRaf: null,
    toastTimer: null,
    bannerTimer: null,
  };

  /* ==================== 自适应横屏与 FX 粒子系统 ==================== */
  function applyStageLayout() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const isPortrait = vw < vh;

    dom.stage.classList.remove("force-landscape", "desktop-frame", "compact-h");

    let stageW = vw;
    let stageH = vh;
    if (isPortrait && save.autoRotate !== false) {
      dom.stage.classList.add("force-landscape");
      stageW = vh;
      stageH = vw;
    } else if (vw >= 980 && vh >= 580) {
      dom.stage.classList.add("desktop-frame");
      stageW = Math.min(1140, vw - 28);
      stageH = Math.min(670, vh - 24);
    }

    dom.stage.style.width = `${stageW}px`;
    dom.stage.style.height = `${stageH}px`;
    if (stageH <= 460) {
      dom.stage.classList.add("compact-h");
    }

    state.stageW = stageW;
    state.stageH = stageH;
    updateDynamicTileSizes();
    resizeFxCanvas();
  }

  function updateDynamicTileSizes() {
    const isCompact = state.stageH <= 460;
    const melds = state.melds[0] || [];
    const meldTiles = melds.reduce((count, meld) => count + meld.tiles.length, 0);
    const handCount = Math.max(state.hands[0].length, 14 - melds.length * 3);
    const reserved = 28 + melds.length * 7 + (state.justDrawnUid != null ? 8 : 0);
    const handW = Math.max(12, Math.min(72, Math.floor((state.stageW - reserved) / Math.max(14, handCount + meldTiles * 0.72))));
    const handH = Math.round(Math.min(handW * 1.4, state.stageH * 0.25));
    dom.stage.style.setProperty("--hand-w", `${handW}px`);
    dom.stage.style.setProperty("--hand-h", `${handH}px`);
    dom.stage.style.setProperty("--meld-w", `${Math.floor(handW * 0.7)}px`);
    dom.stage.style.setProperty("--meld-h", `${Math.floor(handH * 0.72)}px`);

    const riverW = Math.max(20, Math.min(isCompact ? 24 : 31, Math.floor((state.stageW - 320) / 17.5)));
    const riverH = Math.round(riverW * 1.34);
    dom.stage.style.setProperty("--river-w", `${riverW}px`);
    dom.stage.style.setProperty("--river-h", `${riverH}px`);
  }

  function resizeFxCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    dom.fxCanvas.width = Math.round(state.stageW * dpr);
    dom.fxCanvas.height = Math.round(state.stageH * dpr);
  }

  function spawnBurst(kind) {
    const count = kind === "hu" ? 56 : 26;
    const cx = state.stageW * 0.5;
    const cy = state.stageH * 0.44;
    const palette =
      kind === "hu"
        ? ["#ffe570", "#ff6b6b", "#54f0a8", "#ffffff", "#ffae2b"]
        : ["#ffe270", "#4ef0b0", "#68c7ff"];
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = 2.2 + Math.random() * (kind === "hu" ? 6.5 : 4.2);
      state.fxParticles.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1.4,
        r: 2.5 + Math.random() * 4.5,
        color: palette[i % palette.length],
        life: 1,
        decay: 0.016 + Math.random() * 0.014,
      });
    }
    if (!state.fxRaf) runFxLoop();
  }

  function runFxLoop() {
    const ctx = dom.fxCanvas.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, state.stageW, state.stageH);

    const next = [];
    for (const p of state.fxParticles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.14;
      p.life -= p.decay;
      if (p.life > 0) {
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        next.push(p);
      }
    }
    ctx.globalAlpha = 1;
    state.fxParticles = next;
    if (next.length > 0) {
      state.fxRaf = requestAnimationFrame(runFxLoop);
    } else {
      state.fxRaf = null;
    }
  }

  function showBanner(title, sub, tone, durationMs) {
    if (state.bannerTimer) clearTimeout(state.bannerTimer);
    dom.fxBanner.classList.remove("hidden", "tone-action", "tone-draw");
    if (tone === "action") dom.fxBanner.classList.add("tone-action");
    if (tone === "draw") dom.fxBanner.classList.add("tone-draw");
    dom.fxBannerTitle.textContent = title;
    dom.fxBannerSub.textContent = sub || "";
    dom.fxBannerSub.classList.toggle("hidden", !sub);
    state.bannerTimer = setTimeout(() => {
      dom.fxBanner.classList.add("hidden");
    }, durationMs || 1400);
  }

  function triggerShake() {
    dom.stage.classList.remove("shake-boom");
    void dom.stage.offsetWidth;
    dom.stage.classList.add("shake-boom");
  }

  function showToast(msg) {
    if (state.toastTimer) clearTimeout(state.toastTimer);
    dom.glassToast.textContent = msg;
    dom.glassToast.classList.add("show");
    state.toastTimer = setTimeout(() => {
      dom.glassToast.classList.remove("show");
    }, 2200);
  }

  function showSeatCallout(seat, text) {
    const el = dom.callouts[seat];
    if (!el) return;
    el.textContent = text;
    el.classList.remove("hidden");
    clearTimeout(el._timer);
    el._timer = setTimeout(() => {
      el.classList.add("hidden");
    }, 1150);
  }

  /* ==================== 计时器与辅助工具 ==================== */
  function stopClock() {
    if (state.clockInterval) {
      clearInterval(state.clockInterval);
      state.clockInterval = null;
    }
    dom.compassClock.classList.remove("urgent");
  }

  function startClock(seconds, onTimeout) {
    stopClock();
    state.clockSec = seconds;
    dom.compassClock.textContent = String(seconds);
    const tok = state.roundToken;
    state.clockInterval = setInterval(() => {
      if (tok !== state.roundToken) {
        stopClock();
        return;
      }
      state.clockSec--;
      dom.compassClock.textContent = String(Math.max(0, state.clockSec));
      if (state.clockSec <= 5 && state.clockSec > 0) {
        dom.compassClock.classList.add("urgent");
        sfx.playTick();
      }
      if (state.clockSec <= 0) {
        stopClock();
        if (typeof onTimeout === "function") onTimeout();
      }
    }, 1000);
  }

  function paceDelay(baseMs) {
    return save.fastPace ? Math.max(120, Math.round(baseMs * 0.48)) : baseMs;
  }

  function computeVisibleCounts(viewerSeat) {
    const counts = new Uint8Array(34);
    if (state.flippedTile) counts[state.flippedTile.id]++;
    for (let s = 0; s < 4; s++) {
      for (const t of state.rivers[s]) counts[t.id]++;
      for (const m of state.melds[s]) {
        for (const id of m.tiles) counts[id]++;
      }
    }
    if (viewerSeat != null && viewerSeat >= 0) {
      for (const t of state.hands[viewerSeat]) counts[t.id]++;
    }
    return counts;
  }

  function computeRiverCounts() {
    const counts = new Uint8Array(34);
    for (let s = 0; s < 4; s++) {
      for (const t of state.rivers[s]) counts[t.id]++;
    }
    return counts;
  }

  function formatRuleSummary(rules) {
    const parts = [];
    if (rules.ghostMode === "zhong") parts.push("红中鬼");
    else if (rules.ghostMode === "flip") parts.push("翻鬼");
    else parts.push("无鬼");

    parts.push(rules.allowDianpao ? "可点炮" : "仅自摸/抢杠");
    if (rules.allowChi) parts.push("可吃");
    if (rules.capFan > 0) parts.push(`${rules.capFan}番封顶`);
    if (rules.qiangGangBao) parts.push("抢杠包三家");
    if (rules.horseCount === -1) parts.push("一码全中");
    else if (rules.horseCount > 0) parts.push(`买${rules.horseCount}马`);
    else parts.push("不买马");
    return parts.join(" · ");
  }

  /* ==================== HUD & 牌桌全量渲染 ==================== */
  function renderHud() {
    const modeObj = R.MODES.find((m) => m.id === save.mode) || R.MODES[0];
    const rules = state.phase === "idle" ? getActiveRules() : state.rules;
    const room = getCurrentRoom();
    const rank = R.getRankForExp(save.exp);

    document.body.dataset.skin = save.skin;

    dom.modeBtns.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.mode === save.mode);
    });

    dom.roomDot.style.background = room.color;
    dom.roomDot.style.boxShadow = `0 0 8px ${room.color}`;
    dom.roomLabel.textContent = `${room.name} · ${room.baseStake}`;

    dom.wmModeSub.textContent = `${modeObj.name} · ${formatRuleSummary(rules)}`;
    dom.idleModeTitle.textContent = modeObj.fullName;
    dom.idleModeDesc.textContent = formatRuleSummary(rules);

    dom.ghostTileSlot.innerHTML = "";
    if (rules.ghostMode === "none") {
      dom.ghostPlaqueLabel.textContent = "无鬼模式";
    } else {
      const showId = state.ghostId >= 0 ? state.ghostId : rules.ghostMode === "zhong" ? R.RED_DRAGON_ID : -1;
      dom.ghostPlaqueLabel.textContent = rules.ghostMode === "zhong" ? "红中鬼" : "翻鬼";
      if (showId >= 0) {
        dom.ghostTileSlot.appendChild(T.createTileEl(showId, { size: "hud", isGhost: true }));
      } else {
        dom.ghostTileSlot.innerHTML = `<span style="font-size:11px;color:#ffe699">开局翻定</span>`;
      }
    }
    dom.hudHorseChip.textContent =
      rules.horseCount === -1 ? "一码全中" : rules.horseCount > 0 ? `买${rules.horseCount}马` : "不买马";

    const vLabels = { yue: "粤", zh: "普", off: "静" };
    dom.voiceLangLabel.textContent = vLabels[save.voiceLang] || "粤";
    dom.btnVoiceToggle.classList.toggle("active", save.voiceLang !== "off");
    dom.btnAutoPlay.classList.toggle("active", state.autoPlay);
    dom.autoBanner.classList.toggle("hidden", !state.autoPlay || state.phase === "idle");

    dom.names[0].textContent = hubPrefs.nickname;
    dom.selfAvatarLetter.textContent = hubPrefs.nickname.slice(0, 1);
    dom.selfRank.textContent = rank.name;
    dom.beans[0].textContent = save.beans.toLocaleString("zh-CN");

    for (let s = 1; s < 4; s++) {
      dom.names[s].textContent = SEAT_PROFILES[s].name;
      dom.beans[s].textContent = `🪙 ${state.oppBeans[s].toLocaleString("zh-CN")}`;
    }

    for (let s = 0; s < 4; s++) {
      const windIdx = (s - state.dealer + 4) % 4;
      const wLabel = R.WIND_LABELS[windIdx];
      dom.winds[s].textContent = wLabel;
      dom.cdirs[s].textContent = wLabel;
      dom.cdirs[s].classList.toggle("active", state.phase !== "idle" && state.turn === s);
      dom.dealers[s].classList.toggle("hidden", s !== state.dealer);
      dom.chips[s].classList.toggle("is-turn", state.phase !== "idle" && state.turn === s);
    }

    dom.wallCount.textContent = String(state.wall.length);
    dom.roundBadge.textContent =
      state.lianZhuangCount > 0
        ? `第${Math.max(1, state.roundNumber)}局·连${state.lianZhuangCount}`
        : `第${Math.max(1, state.roundNumber)}局`;
  }

  function renderMeldsForSeat(seat) {
    const container = dom.melds[seat];
    container.innerHTML = "";
    const isSide = seat === 1 || seat === 3;
    const tileSize = isSide ? "mini" : seat === 2 ? "mini" : "meld";

    for (const m of state.melds[seat]) {
      const grp = document.createElement("div");
      grp.className = "meld-group";
      m.tiles.forEach((tid, idx) => {
        const showBack = m.type === "an_gang" && idx < 3 && !state.revealAllHands;
        const el = T.createTileEl(tid, {
          size: tileSize,
          back: showBack,
          isGhost: !showBack && R.isGhostTile(tid, state.ghostId),
        });
        grp.appendChild(el);
      });
      container.appendChild(grp);
    }
  }

  function renderOpponentHands() {
    for (let s = 1; s < 4; s++) {
      const rack = dom.hands[s];
      rack.innerHTML = "";
      const hand = state.hands[s];
      const isTop = s === 2;
      for (let i = 0; i < hand.length; i++) {
        const tile = hand[i];
        if (state.revealAllHands) {
          rack.appendChild(
            T.createTileEl(tile.id, {
              size: isTop ? "opp-top" : "mini",
              isGhost: R.isGhostTile(tile.id, state.ghostId),
            })
          );
        } else {
          rack.appendChild(
            T.createTileEl(-1, {
              size: isTop ? "opp-top" : "opp-side",
              back: true,
            })
          );
        }
      }
      renderMeldsForSeat(s);
    }
  }

  function renderRivers() {
    for (let s = 0; s < 4; s++) {
      const riverEl = dom.rivers[s];
      riverEl.innerHTML = "";
      const list = state.rivers[s];
      for (let i = 0; i < list.length; i++) {
        const t = list[i];
        const isLatest =
          state.lastDiscard &&
          state.lastDiscard.seat === s &&
          state.lastDiscard.tile.uid === t.uid &&
          i === list.length - 1;
        const el = T.createTileEl(t.id, {
          size: "river",
          isGhost: R.isGhostTile(t.id, state.ghostId),
          latest: Boolean(isLatest),
        });
        riverEl.appendChild(el);
      }
    }
    applySameTileHighlight();
  }

  function renderSelfHand() {
    updateDynamicTileSizes();
    renderMeldsForSeat(0);
    const container = dom.hands[0];
    container.innerHTML = "";
    const hand = state.hands[0];
    const canDiscardNow = state.phase === "playing" && state.turn === 0 && !state.autoPlay;

    const ordered = hand.slice();
    let drawnTile = null;
    if (state.justDrawnUid != null) {
      const idx = ordered.findIndex((t) => t.uid === state.justDrawnUid);
      if (idx >= 0) {
        drawnTile = ordered.splice(idx, 1)[0];
        ordered.push(drawnTile);
      }
    }

    for (const tile of ordered) {
      const isGhost = R.isGhostTile(tile.id, state.ghostId);
      const isTing = canDiscardNow && state.discardTingMap.has(tile.id);
      const isSelected = state.selectedUid === tile.uid;
      const isDrawn = drawnTile && tile.uid === drawnTile.uid;
      const el = T.createTileEl(tile.id, {
        size: "hand",
        clickable: true,
        uid: tile.uid,
        isGhost,
        isTing,
        selected: isSelected,
        justDrawn: Boolean(isDrawn),
      });
      bindHandTileGestures(el, tile);
      container.appendChild(el);
    }

    const showPeek = state.phase !== "idle" && state.currentWaits.length > 0 && state.turn !== 0;
    dom.btnTingPeek.classList.toggle("hidden", !showPeek);
    if (!showPeek && !isShowingSelectedTing()) {
      dom.tingPanel.classList.add("hidden");
    }

    applySameTileHighlight();
  }

  function isShowingSelectedTing() {
    if (state.selectedUid == null || state.turn !== 0) return false;
    const t = state.hands[0].find((x) => x.uid === state.selectedUid);
    return Boolean(t && state.discardTingMap.has(t.id));
  }

  function applySameTileHighlight() {
    const prev = dom.stage.querySelectorAll(".mj-tile.same-hl");
    prev.forEach((el) => el.classList.remove("same-hl"));
    if (state.selectedUid == null) return;
    const sel = state.hands[0].find((t) => t.uid === state.selectedUid);
    if (!sel) return;
    const matches = dom.stage.querySelectorAll(
      `.river .mj-tile[data-tile-id="${sel.id}"], .meld-group .mj-tile[data-tile-id="${sel.id}"]`
    );
    matches.forEach((el) => el.classList.add("same-hl"));
  }

  function renderTingPanel(waits, heading) {
    if (!waits || waits.length === 0) {
      dom.tingPanel.classList.add("hidden");
      return;
    }
    const totalRem = waits.reduce((acc, w) => acc + w.remaining, 0);
    dom.tingTitle.textContent = heading || "听牌提示";
    dom.tingTotal.textContent = `胡 ${waits.length} 种 · 剩 ${totalRem} 张`;
    dom.tingList.innerHTML = "";
    for (const w of waits.slice(0, 10)) {
      const item = document.createElement("div");
      item.className = "ting-item";
      item.appendChild(
        T.createTileEl(w.tileId, {
          size: "mini",
          isGhost: R.isGhostTile(w.tileId, state.ghostId),
        })
      );
      const meta = document.createElement("div");
      meta.className = "ting-item-meta";
      meta.innerHTML = `<strong>×${w.multiplier}</strong><span>剩${w.remaining}张</span>`;
      item.appendChild(meta);
      dom.tingList.appendChild(item);
    }
    dom.tingPanel.classList.remove("hidden");
  }

  function renderAll() {
    renderHud();
    renderOpponentHands();
    renderRivers();
    renderSelfHand();
  }

  /* ==================== 手牌点击 & 向上轻滑出牌手势 ==================== */
  function bindHandTileGestures(el, tile) {
    let startX = 0;
    let startY = 0;
    let swiped = false;

    el.addEventListener("pointerdown", (evt) => {
      if (evt.button && evt.button !== 0) return;
      startX = evt.clientX;
      startY = evt.clientY;
      swiped = false;
    });

    el.addEventListener("pointermove", (evt) => {
      if (swiped || (!startX && !startY)) return;
      const rotated = dom.stage.classList.contains("force-landscape");
      const upwardDist = rotated ? evt.clientX - startX : startY - evt.clientY;
      if (upwardDist > 34) {
        swiped = true;
        if (state.phase === "playing" && state.turn === 0 && !state.autoPlay) {
          handleHumanDiscard(tile);
        }
      }
    });

    el.addEventListener("click", () => {
      if (swiped) return;
      sfx.unlock();
      if (state.phase !== "playing" || state.autoPlay) return;

      if (state.turn === 0) {
        if (state.selectedUid === tile.uid) {
          handleHumanDiscard(tile);
        } else {
          state.selectedUid = tile.uid;
          sfx.playSelect();
          renderSelfHand();
          const waits = state.discardTingMap.get(tile.id);
          if (waits && waits.length > 0) {
            renderTingPanel(waits, `打 ${R.TILES[tile.id].short} 后听牌`);
          } else {
            dom.tingPanel.classList.add("hidden");
          }
        }
      } else {
        state.selectedUid = state.selectedUid === tile.uid ? null : tile.uid;
        sfx.playSelect();
        renderSelfHand();
      }
    });
  }

  function handleHumanDiscard(tile) {
    if (state.phase !== "playing" || state.turn !== 0) return;
    if (state.pendingHumanAction && state.pendingHumanAction.kind === "self") {
      hideClaimDock();
      state.pendingHumanAction = null;
    }
    if (R.isGhostTile(tile.id, state.ghostId)) {
      showToast("鬼牌是万能牌，建议保留在手哦！");
    }
    state.selectedUid = null;
    dom.tingPanel.classList.add("hidden");
    stopClock();
    performDiscard(0, tile);
  }

  /* ==================== 开局发牌与核心状态机 ==================== */
  function startNewRound() {
    sfx.unlock();
    sfx.preloadCommon();
    closeAllModals();

    const room = getCurrentRoom();
    if (save.beans < room.baseStake * 2) {
      showToast("欢乐豆不足，已为你自动发放 5,000 救济金！");
      save.beans += 5000;
      persistSave();
    }

    state.roundToken++;
    const tok = state.roundToken;
    stopClock();

    state.phase = "playing";
    state.roundNumber++;
    state.rules = getActiveRules();
    state.revealAllHands = false;
    state.selectedUid = null;
    state.justDrawnUid = null;
    state.lastDiscard = null;
    state.discardTingMap = new Map();
    state.currentWaits = [];
    state.tingPeekOpen = false;
    state.pendingHumanAction = null;
    state.gangEvents = [];
    state.genZhuangEvents = [];
    state.lastGangCtx = null;
    state.firstTurnFlags = [true, true, true, true];
    state.genZhuang = { active: Boolean(state.rules.genZhuang), tileId: -1, count: 0 };

    for (let s = 1; s < 4; s++) {
      if (state.oppBeans[s] < room.baseStake * 20) {
        state.oppBeans[s] = room.baseStake * 120 + Math.floor(Math.random() * room.baseStake * 80);
      }
    }

    const deck = R.createDeck(state.rules.deckType);
    state.flippedTile = null;
    if (state.rules.ghostMode === "zhong") {
      state.ghostId = R.RED_DRAGON_ID;
    } else if (state.rules.ghostMode === "flip") {
      state.flippedTile = deck.pop();
      state.ghostId = R.getNextGhostId(state.flippedTile.id);
    } else {
      state.ghostId = -1;
    }

    state.hands = [[], [], [], []];
    state.melds = [[], [], [], []];
    state.rivers = [[], [], [], []];
    for (let s = 0; s < 4; s++) {
      const seat = (state.dealer + s) % 4;
      for (let k = 0; k < 13; k++) {
        state.hands[seat].push(deck.pop());
      }
      state.hands[seat] = R.sortHand(state.hands[seat], state.ghostId);
    }
    const firstDraw = deck.pop();
    state.hands[state.dealer].push(firstDraw);
    state.justDrawnUid = firstDraw.uid;
    state.wall = deck;
    state.turn = state.dealer;

    dom.actIdle.classList.add("hidden");
    hideClaimDock();
    sfx.playShuffle();
    renderAll();

    if (state.rules.ghostMode === "flip" && state.flippedTile) {
      showToast(`翻出 ${R.TILES[state.flippedTile.id].name}，本局鬼牌为【${R.TILES[state.ghostId].name}】`);
    }

    setTimeout(() => {
      if (tok !== state.roundToken) return;
      beginTurn(state.dealer, true, null);
    }, paceDelay(420));
  }

  function drawTileForSeat(seat, fromTail, gangCtx) {
    const tok = state.roundToken;
    if (state.wall.length === 0) {
      handleDrawRound();
      return;
    }
    const tile = fromTail ? state.wall.shift() : state.wall.pop();
    state.hands[seat].push(tile);
    state.justDrawnUid = tile.uid;
    state.turn = seat;
    state.lastGangCtx = gangCtx || null;
    sfx.playDraw();
    renderAll();

    setTimeout(() => {
      if (tok !== state.roundToken) return;
      beginTurn(seat, true, gangCtx || null);
    }, paceDelay(160));
  }

  function beginTurn(seat, isFromDraw, gangCtx) {
    const tok = state.roundToken;
    if (state.phase !== "playing") return;
    state.turn = seat;
    state.lastGangCtx = gangCtx || null;
    renderHud();

    const hand = state.hands[seat];
    const ids = hand.map((t) => t.id);
    const melds = state.melds[seat];
    const canZimo = isFromDraw && R.canHu(ids, melds, state.ghostId, state.rules);
    const selfGangs =
      isFromDraw && state.wall.length > 0 ? R.getAvailableSelfGangs(hand, melds, state.ghostId) : [];

    if (seat === 0) {
      const vis = computeVisibleCounts(0);
      state.discardTingMap = R.analyzeDiscardTings(ids, melds, state.ghostId, state.rules, vis);
      renderSelfHand();

      if (state.autoPlay) {
        setTimeout(() => {
          if (tok !== state.roundToken || state.phase !== "playing") return;
          if (canZimo) {
            executeSelfHu(0, gangCtx);
            return;
          }
          const chosenGang = AI.chooseSelfGang(hand, melds, state.ghostId, state.rules, selfGangs);
          if (chosenGang) {
            executeSelfGang(0, chosenGang);
            return;
          }
          const d = AI.chooseDiscard(hand, melds, state.ghostId, state.rules, vis, {
            dangerLevel: state.wall.length < 36 ? 1.5 : 0.4,
            riverCounts: computeRiverCounts(),
          });
          performDiscard(0, d || hand[hand.length - 1]);
        }, paceDelay(360));
        return;
      }

      if (canZimo || selfGangs.length > 0) {
        showSelfActionButtons(canZimo, selfGangs, gangCtx);
      } else {
        hideClaimDock();
      }

      startClock(15, () => {
        if (tok !== state.roundToken || state.phase !== "playing" || state.turn !== 0) return;
        if (canZimo) {
          executeSelfHu(0, gangCtx);
          return;
        }
        const fallback =
          hand.find((t) => t.uid === state.justDrawnUid && !R.isGhostTile(t.id, state.ghostId)) ||
          hand.slice().reverse().find((t) => !R.isGhostTile(t.id, state.ghostId)) ||
          hand[hand.length - 1];
        handleHumanDiscard(fallback);
      });
    } else {
      hideClaimDock();
      startClock(10, null);
      setTimeout(() => {
        if (tok !== state.roundToken || state.phase !== "playing") return;
        stopClock();
        if (canZimo) {
          executeSelfHu(seat, gangCtx);
          return;
        }
        const chosenGang = AI.chooseSelfGang(hand, melds, state.ghostId, state.rules, selfGangs);
        if (chosenGang) {
          executeSelfGang(seat, chosenGang);
          return;
        }
        const vis = computeVisibleCounts(seat);
        const d = AI.chooseDiscard(hand, melds, state.ghostId, state.rules, vis, {
          dangerLevel: state.wall.length < 34 ? 1.6 : 0.4,
          riverCounts: computeRiverCounts(),
        });
        performDiscard(seat, d || hand[hand.length - 1]);
      }, paceDelay(560));
    }
  }

  /* ==================== 自摸 / 暗杠 / 补杠（含抢杠拦截） ==================== */
  function executeSelfHu(seat, gangCtx) {
    stopClock();
    hideClaimDock();
    const isTianHu = seat === state.dealer && state.firstTurnFlags[seat] && state.melds[seat].length === 0;
    const isDiHu =
      seat !== state.dealer &&
      state.firstTurnFlags[seat] &&
      state.melds[seat].length === 0 &&
      state.rivers[state.dealer].length === 1;
    const isGangKai = Boolean(gangCtx);
    const isHaidi = state.wall.length === 0;
    const ids = state.hands[seat].map((t) => t.id);
    const huEval = R.evaluateHu(ids, state.melds[seat], state.ghostId, state.rules, {
      isZimo: true,
      isGangKai,
      isHaidi,
      isTianHu,
      isDiHu,
      lianZhuangCount: seat === state.dealer ? state.lianZhuangCount : 0,
    });

    let baoSeat = -1;
    if (isGangKai && gangCtx.type === "ming_gang" && state.rules.dianGangHuaBao && gangCtx.fromSeat >= 0) {
      baoSeat = gangCtx.fromSeat;
    }

    const winTile =
      state.hands[seat].find((t) => t.uid === state.justDrawnUid) ||
      state.hands[seat][state.hands[seat].length - 1];
    finishWithWinners(
      [
        {
          seat,
          huEval,
          isZimo: true,
          isQiangGang: false,
          isGangKai,
          fromSeat: -1,
          baoSeat,
          winTileId: winTile ? winTile.id : -1,
        },
      ],
      isGangKai ? "gangkai" : isHaidi ? "haidi" : "zimo"
    );
  }

  function executeSelfGang(seat, gangOpt) {
    stopClock();
    hideClaimDock();
    state.firstTurnFlags[seat] = false;
    state.genZhuang.active = false;

    if (gangOpt.type === "an_gang") {
      let removed = 0;
      state.hands[seat] = state.hands[seat].filter((t) => {
        if (t.id === gangOpt.tileId && removed < 4) {
          removed++;
          return false;
        }
        return true;
      });
      state.hands[seat] = R.sortHand(state.hands[seat], state.ghostId);
      state.melds[seat].push({
        type: "an_gang",
        tiles: [gangOpt.tileId, gangOpt.tileId, gangOpt.tileId, gangOpt.tileId],
      });
      state.gangEvents.push({
        type: "an_gang",
        actor: seat,
        target: -1,
        tileId: gangOpt.tileId,
        invalidated: false,
      });
      sfx.playGang();
      sfx.playActionVoice("angang", seat);
      showSeatCallout(seat, "暗杠！");
      showBanner("暗 杠", `${SEAT_PROFILES[seat].name} · 三家各付×2`, "action", 1000);
      spawnBurst("action");
      renderAll();
      const tok = state.roundToken;
      setTimeout(() => {
        if (tok !== state.roundToken) return;
        drawTileForSeat(seat, true, { type: "an_gang", fromSeat: -1 });
      }, paceDelay(620));
      return;
    }

    const tid = gangOpt.tileId;
    const qiangCandidates = [];
    for (let offset = 1; offset <= 3; offset++) {
      const other = (seat + offset) % 4;
      const testIds = state.hands[other].map((t) => t.id).concat(tid);
      if (R.canHu(testIds, state.melds[other], state.ghostId, state.rules)) {
        qiangCandidates.push(other);
      }
    }

    const commitBuGang = () => {
      const idx = state.hands[seat].findIndex((t) => t.id === tid);
      if (idx >= 0) state.hands[seat].splice(idx, 1);
      state.hands[seat] = R.sortHand(state.hands[seat], state.ghostId);
      const meld = state.melds[seat][gangOpt.meldIndex];
      if (meld) {
        meld.type = "bu_gang";
        meld.tiles.push(tid);
      }
      state.gangEvents.push({
        type: "bu_gang",
        actor: seat,
        target: -1,
        tileId: tid,
        invalidated: false,
      });
      sfx.playGang();
      sfx.playActionVoice("gang", seat);
      showSeatCallout(seat, "补杠！");
      showBanner("补 杠", `${SEAT_PROFILES[seat].name} · 三家各付×1`, "action", 950);
      spawnBurst("action");
      renderAll();
      const tok = state.roundToken;
      setTimeout(() => {
        if (tok !== state.roundToken) return;
        drawTileForSeat(seat, true, { type: "bu_gang", fromSeat: -1 });
      }, paceDelay(600));
    };

    if (qiangCandidates.length === 0) {
      commitBuGang();
      return;
    }

    const triggerQiangGangWinners = (winnerSeats) => {
      const winners = winnerSeats.map((ws) => {
        state.hands[ws].push({ uid: 90000 + ws, id: tid });
        const ids = state.hands[ws].map((t) => t.id);
        const huEval = R.evaluateHu(ids, state.melds[ws], state.ghostId, state.rules, {
          isZimo: false,
          isQiangGang: true,
          lianZhuangCount: ws === state.dealer ? state.lianZhuangCount : 0,
        });
        return {
          seat: ws,
          huEval,
          isZimo: false,
          isQiangGang: true,
          isGangKai: false,
          fromSeat: seat,
          baoSeat: state.rules.qiangGangBao ? seat : -1,
          winTileId: tid,
        };
      });
      finishWithWinners(winners, "qianggang");
    };

    if (qiangCandidates.includes(0) && !state.autoPlay) {
      state.phase = "waiting_claim";
      showQiangGangButtons(seat, tid, (takeHu) => {
        state.phase = "playing";
        const finalWinners = qiangCandidates.filter((s) => (s === 0 ? takeHu : true));
        if (finalWinners.length > 0) {
          triggerQiangGangWinners(finalWinners);
        } else {
          commitBuGang();
        }
      });
    } else {
      triggerQiangGangWinners(qiangCandidates);
    }
  }

  /* ==================== 出牌与四家吃碰杠胡优先权仲裁 ==================== */
  function performDiscard(seat, tile) {
    const idx = state.hands[seat].findIndex((t) => t.uid === tile.uid);
    if (idx < 0) return;
    state.hands[seat].splice(idx, 1);
    state.hands[seat] = R.sortHand(state.hands[seat], state.ghostId);
    state.rivers[seat].push(tile);
    state.lastDiscard = { seat, tile };
    state.justDrawnUid = null;
    state.lastGangCtx = null;
    state.firstTurnFlags[seat] = false;

    sfx.playDiscard();
    sfx.playTileVoice(R.TILES[tile.id].code, seat);

    if (state.genZhuang.active) {
      if (seat === state.dealer && state.genZhuang.count === 0) {
        state.genZhuang.tileId = tile.id;
        state.genZhuang.count = 1;
      } else if (state.genZhuang.count > 0 && tile.id === state.genZhuang.tileId) {
        state.genZhuang.count++;
        if (state.genZhuang.count === 4) {
          state.genZhuangEvents.push({ dealer: state.dealer, tileId: tile.id });
          state.genZhuang.active = false;
          showToast(`跟庄成功（${R.TILES[tile.id].name}）！庄家赔三家各 1 底分`);
        }
      } else {
        state.genZhuang.active = false;
      }
    }

    if (seat === 0) {
      const vis = computeVisibleCounts(0);
      state.currentWaits = R.analyzeTenpai(
        state.hands[0].map((t) => t.id),
        state.melds[0],
        state.ghostId,
        state.rules,
        vis
      );
      state.discardTingMap = new Map();
    }

    renderAll();

    const nextSeat = (seat + 1) % 4;
    const seatOptions = {};
    for (let offset = 1; offset <= 3; offset++) {
      const s = (seat + offset) % 4;
      const hand = state.hands[s];
      const ids = hand.map((t) => t.id);
      const canHuDiscard =
        state.rules.allowDianpao && R.canHu(ids.concat(tile.id), state.melds[s], state.ghostId, state.rules);
      const canMingGang = state.wall.length > 0 && R.canMingGang(hand, tile.id, state.ghostId);
      const canPeng = R.canPeng(hand, tile.id, state.ghostId);
      const chis = s === nextSeat ? R.getAvailableChis(hand, tile.id, state.ghostId, state.rules) : [];
      if (canHuDiscard || canMingGang || canPeng || chis.length > 0) {
        seatOptions[s] = { canHu: canHuDiscard, canMingGang, canPeng, chis };
      }
    }

    const aiDecisions = {};
    for (const sStr of Object.keys(seatOptions)) {
      const s = Number(sStr);
      if (s === 0 && !state.autoPlay) continue;
      const opt = seatOptions[s];
      if (opt.canHu) {
        aiDecisions[s] = { action: "hu" };
      } else {
        aiDecisions[s] = AI.decideClaim(state.hands[s], state.melds[s], tile.id, state.ghostId, state.rules, opt);
      }
    }

    const humanOpt = seatOptions[0];
    const tok = state.roundToken;

    if (humanOpt && !state.autoPlay) {
      state.phase = "waiting_claim";
      showDiscardClaimButtons(seat, tile, humanOpt, (humanDecision) => {
        if (tok !== state.roundToken) return;
        state.phase = "playing";
        const allDecisions = { ...aiDecisions, 0: humanDecision };
        resolveClaimArbitration(seat, tile, allDecisions);
      });
    } else {
      setTimeout(() => {
        if (tok !== state.roundToken || state.phase !== "playing") return;
        resolveClaimArbitration(seat, tile, aiDecisions);
      }, paceDelay(340));
    }
  }

  function resolveClaimArbitration(discardSeat, tile, decisions) {
    const huSeats = [];
    for (let offset = 1; offset <= 3; offset++) {
      const s = (discardSeat + offset) % 4;
      if (decisions[s] && decisions[s].action === "hu") {
        huSeats.push(s);
      }
    }
    if (huSeats.length > 0) {
      const winners = huSeats.map((ws) => {
        state.hands[ws].push({ uid: 80000 + ws, id: tile.id });
        const ids = state.hands[ws].map((t) => t.id);
        const huEval = R.evaluateHu(ids, state.melds[ws], state.ghostId, state.rules, {
          isZimo: false,
          isQiangGang: false,
          isHaidi: state.wall.length === 0,
          lianZhuangCount: ws === state.dealer ? state.lianZhuangCount : 0,
        });
        return {
          seat: ws,
          huEval,
          isZimo: false,
          isQiangGang: false,
          isGangKai: false,
          fromSeat: discardSeat,
          baoSeat: -1,
          winTileId: tile.id,
        };
      });
      finishWithWinners(winners, "hu");
      return;
    }

    for (let offset = 1; offset <= 3; offset++) {
      const s = (discardSeat + offset) % 4;
      const dec = decisions[s];
      if (!dec) continue;
      if (dec.action === "ming_gang") {
        executeClaimMingGang(s, discardSeat, tile);
        return;
      }
      if (dec.action === "peng") {
        executeClaimPeng(s, discardSeat, tile);
        return;
      }
    }

    const nextSeat = (discardSeat + 1) % 4;
    if (decisions[nextSeat] && decisions[nextSeat].action === "chi" && decisions[nextSeat].chi) {
      executeClaimChi(nextSeat, discardSeat, tile, decisions[nextSeat].chi);
      return;
    }

    drawTileForSeat(nextSeat, false, null);
  }

  function popLastRiverTile(seat) {
    state.rivers[seat].pop();
    state.lastDiscard = null;
  }

  function executeClaimMingGang(actor, fromSeat, tile) {
    popLastRiverTile(fromSeat);
    state.genZhuang.active = false;
    let removed = 0;
    state.hands[actor] = state.hands[actor].filter((t) => {
      if (t.id === tile.id && removed < 3) {
        removed++;
        return false;
      }
      return true;
    });
    state.hands[actor] = R.sortHand(state.hands[actor], state.ghostId);
    state.melds[actor].push({
      type: "ming_gang",
      tiles: [tile.id, tile.id, tile.id, tile.id],
      fromSeat,
    });
    state.gangEvents.push({
      type: "ming_gang",
      actor,
      target: fromSeat,
      tileId: tile.id,
      invalidated: false,
    });
    sfx.playGang();
    sfx.playActionVoice("gang", actor);
    showSeatCallout(actor, "明杠！");
    showBanner("明 杠", `${SEAT_PROFILES[actor].name} · 点杠者付×3`, "action", 950);
    spawnBurst("action");
    renderAll();

    const tok = state.roundToken;
    setTimeout(() => {
      if (tok !== state.roundToken) return;
      drawTileForSeat(actor, true, { type: "ming_gang", fromSeat });
    }, paceDelay(580));
  }

  function executeClaimPeng(actor, fromSeat, tile) {
    popLastRiverTile(fromSeat);
    state.genZhuang.active = false;
    let removed = 0;
    state.hands[actor] = state.hands[actor].filter((t) => {
      if (t.id === tile.id && removed < 2) {
        removed++;
        return false;
      }
      return true;
    });
    state.hands[actor] = R.sortHand(state.hands[actor], state.ghostId);
    state.melds[actor].push({
      type: "peng",
      tiles: [tile.id, tile.id, tile.id],
      fromSeat,
    });
    sfx.playPeng();
    sfx.playActionVoice("peng", actor);
    showSeatCallout(actor, "碰！");
    renderAll();
    beginTurn(actor, false, null);
  }

  function executeClaimChi(actor, fromSeat, tile, chiCombo) {
    popLastRiverTile(fromSeat);
    state.genZhuang.active = false;
    for (const cid of chiCombo.consume) {
      const idx = state.hands[actor].findIndex((t) => t.id === cid);
      if (idx >= 0) state.hands[actor].splice(idx, 1);
    }
    state.hands[actor] = R.sortHand(state.hands[actor], state.ghostId);
    state.melds[actor].push({
      type: "chi",
      tiles: chiCombo.tiles.slice(),
      fromSeat,
    });
    sfx.playChi();
    sfx.playActionVoice("chi", actor);
    showSeatCallout(actor, "吃！");
    renderAll();
    beginTurn(actor, false, null);
  }

  /* ==================== 操作动作条（吃 / 碰 / 杠 / 胡 / 过） ==================== */
  function hideClaimDock() {
    dom.actClaim.classList.add("hidden");
    dom.claimSubpicker.classList.add("hidden");
    dom.claimSubpicker.innerHTML = "";
    dom.claimButtons.innerHTML = "";
  }

  function makeClaimBtn(label, cls, onClick) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `claim-btn ${cls}`;
    btn.textContent = label;
    btn.addEventListener("click", onClick);
    return btn;
  }

  function showSelfActionButtons(canZimo, selfGangs, gangCtx) {
    hideClaimDock();
    dom.actClaim.classList.remove("hidden");
    state.pendingHumanAction = { kind: "self" };

    if (canZimo) {
      dom.claimButtons.appendChild(
        makeClaimBtn("自摸", "claim-hu", () => {
          state.pendingHumanAction = null;
          executeSelfHu(0, gangCtx);
        })
      );
    }

    if (selfGangs.length === 1) {
      dom.claimButtons.appendChild(
        makeClaimBtn("杠", "claim-gang", () => {
          state.pendingHumanAction = null;
          executeSelfGang(0, selfGangs[0]);
        })
      );
    } else if (selfGangs.length > 1) {
      dom.claimButtons.appendChild(
        makeClaimBtn("杠", "claim-gang", () => {
          dom.claimSubpicker.innerHTML = "";
          for (const g of selfGangs) {
            const opt = document.createElement("button");
            opt.type = "button";
            opt.className = "subpick-opt";
            opt.appendChild(T.createTileEl(g.tileId, { size: "mini" }));
            const sp = document.createElement("span");
            sp.style.fontSize = "11px";
            sp.style.color = "#ffe89e";
            sp.textContent = g.type === "an_gang" ? "暗杠" : "补杠";
            opt.appendChild(sp);
            opt.addEventListener("click", () => {
              state.pendingHumanAction = null;
              executeSelfGang(0, g);
            });
            dom.claimSubpicker.appendChild(opt);
          }
          dom.claimSubpicker.classList.remove("hidden");
        })
      );
    }

    dom.claimButtons.appendChild(
      makeClaimBtn("过", "claim-pass", () => {
        state.pendingHumanAction = null;
        hideClaimDock();
      })
    );
  }

  function showQiangGangButtons(actorSeat, tileId, onDecide) {
    hideClaimDock();
    dom.actClaim.classList.remove("hidden");
    let settled = false;
    const finish = (take) => {
      if (settled) return;
      settled = true;
      stopClock();
      hideClaimDock();
      onDecide(take);
    };

    dom.claimButtons.appendChild(makeClaimBtn("抢杠", "claim-hu", () => finish(true)));
    dom.claimButtons.appendChild(makeClaimBtn("过", "claim-pass", () => finish(false)));
    showToast(`${SEAT_PROFILES[actorSeat].name} 补杠 ${R.TILES[tileId].name}，可抢杠胡！`);
    startClock(12, () => finish(true));
  }

  function showDiscardClaimButtons(fromSeat, tile, opt, onDecide) {
    hideClaimDock();
    dom.actClaim.classList.remove("hidden");
    let settled = false;
    const finish = (dec) => {
      if (settled) return;
      settled = true;
      stopClock();
      hideClaimDock();
      onDecide(dec);
    };

    if (opt.canHu) {
      dom.claimButtons.appendChild(makeClaimBtn("胡", "claim-hu", () => finish({ action: "hu" })));
    }
    if (opt.canMingGang) {
      dom.claimButtons.appendChild(makeClaimBtn("杠", "claim-gang", () => finish({ action: "ming_gang" })));
    }
    if (opt.canPeng) {
      dom.claimButtons.appendChild(makeClaimBtn("碰", "claim-peng", () => finish({ action: "peng" })));
    }
    if (opt.chis && opt.chis.length === 1) {
      dom.claimButtons.appendChild(makeClaimBtn("吃", "claim-chi", () => finish({ action: "chi", chi: opt.chis[0] })));
    } else if (opt.chis && opt.chis.length > 1) {
      dom.claimButtons.appendChild(
        makeClaimBtn("吃", "claim-chi", () => {
          dom.claimSubpicker.innerHTML = "";
          for (const combo of opt.chis) {
            const b = document.createElement("button");
            b.type = "button";
            b.className = "subpick-opt";
            for (const tid of combo.tiles) {
              b.appendChild(T.createTileEl(tid, { size: "mini" }));
            }
            b.addEventListener("click", () => finish({ action: "chi", chi: combo }));
            dom.claimSubpicker.appendChild(b);
          }
          dom.claimSubpicker.classList.remove("hidden");
        })
      );
    }
    dom.claimButtons.appendChild(makeClaimBtn("过", "claim-pass", () => finish({ action: "pass" })));

    startClock(12, () => {
      finish(opt.canHu ? { action: "hu" } : { action: "pass" });
    });
  }

  /* ==================== 胡牌演出、买马翻牌与详细结算 ==================== */
  function handleDrawRound() {
    stopClock();
    hideClaimDock();
    state.phase = "settling";
    state.revealAllHands = true;
    renderAll();

    sfx.playActionVoice("liuju", 0);
    showBanner("荒庄流局", state.rules.huangZhuangNoGang ? "本局流局 · 杠分不计" : "本局流局 · 结算杠分", "draw", 1500);

    const tok = state.roundToken;
    setTimeout(() => {
      if (tok !== state.roundToken) return;
      const settlement = R.settleRound({
        baseStake: getCurrentRoom().baseStake,
        rules: state.rules,
        isDraw: true,
        winners: [],
        horseResult: null,
        gangEvents: state.gangEvents,
        genZhuangEvents: state.genZhuangEvents,
      });
      applySettlementAndShowModal(true, [], null, settlement);
    }, 1350);
  }

  function finishWithWinners(winners, voiceKey) {
    stopClock();
    hideClaimDock();
    dom.tingPanel.classList.add("hidden");
    state.phase = "settling";
    state.revealAllHands = true;
    renderAll();

    const primary = winners[0];
    const anyBig = winners.some((w) => w.huEval.isBig);
    sfx.playHu(anyBig);
    sfx.playActionVoice(voiceKey || (primary.isZimo ? "zimo" : "hu"), primary.seat);
    spawnBurst("hu");
    if (anyBig) triggerShake();

    const bannerTitle =
      winners.length > 1
        ? "一炮多响！"
        : primary.isQiangGang
        ? "抢杠胡！"
        : primary.isGangKai
        ? "杠上开花！"
        : primary.isZimo
        ? "自摸胡牌！"
        : "食糊胡牌！";
    const bannerSub = `${SEAT_PROFILES[primary.seat].name} · ${primary.huEval.mainName} ×${primary.huEval.multiplier}`;
    showBanner(bannerTitle, bannerSub, "hu", 1500);

    const horseResult = R.resolveHorses(state.wall, state.rules);
    const settlement = R.settleRound({
      baseStake: getCurrentRoom().baseStake,
      rules: state.rules,
      isDraw: false,
      winners,
      horseResult,
      gangEvents: state.gangEvents,
      genZhuangEvents: state.genZhuangEvents,
    });

    const tok = state.roundToken;
    setTimeout(() => {
      if (tok !== state.roundToken) return;
      if (horseResult && horseResult.horses.length > 0) {
        runHorseFlipShowcase(horseResult, () => {
          if (tok !== state.roundToken) return;
          applySettlementAndShowModal(false, winners, horseResult, settlement);
        });
      } else {
        applySettlementAndShowModal(false, winners, horseResult, settlement);
      }
    }, 1150);
  }

  function runHorseFlipShowcase(horseResult, onDone) {
    const tok = state.roundToken;
    openModal("horse");
    sfx.playActionVoice("kaima", 0);

    const isAllInOne = horseResult.mode === "all_in_one";
    dom.horseModalTitle.textContent = isAllInOne ? "一码全中 · 翻开马牌" : `翻开 ${horseResult.horses.length} 匹马`;
    dom.horseModalSub.textContent = isAllInOne
      ? "数牌几点即中几马，字牌直中 10 马！"
      : "1/5/9、东风、红中为中马，每中 1 马加 1 倍！";
    dom.horseSummary.textContent = "正在逐张开马...";
    dom.horseCardsRow.innerHTML = "";

    const slots = horseResult.horses.map((h) => {
      const slot = document.createElement("div");
      slot.className = "horse-slot";
      slot.appendChild(T.createTileEl(-1, { size: "horse", back: true }));
      const tag = document.createElement("span");
      tag.className = "horse-tag";
      tag.textContent = "待开";
      slot.appendChild(tag);
      dom.horseCardsRow.appendChild(slot);
      return { slot, tag, data: h };
    });

    let idx = 0;
    const flipNext = () => {
      if (tok !== state.roundToken) return;
      if (idx >= slots.length) {
        dom.horseSummary.textContent =
          horseResult.hitCount > 0
            ? `🎉 共中 ${horseResult.hitCount} 匹马！胡牌收益翻倍暴涨！`
            : "本次未中马，下把再冲！";
        if (horseResult.hitCount > 0) {
          sfx.playActionVoice("zhongma", 0);
          spawnBurst("hu");
        }
        setTimeout(() => {
          if (tok !== state.roundToken) return;
          onDone();
        }, paceDelay(1050));
        return;
      }

      const cur = slots[idx++];
      cur.slot.innerHTML = "";
      cur.slot.appendChild(
        T.createTileEl(cur.data.tile.id, {
          size: "horse",
          isGhost: R.isGhostTile(cur.data.tile.id, state.ghostId),
        })
      );
      const tag = document.createElement("span");
      tag.className = "horse-tag";
      tag.textContent = cur.data.label;
      cur.slot.appendChild(tag);
      cur.slot.classList.add("revealed");
      if (cur.data.hit) cur.slot.classList.add("is-hit");
      sfx.playHorseFlip(cur.data.hit);

      setTimeout(flipNext, paceDelay(380));
    };

    setTimeout(flipNext, paceDelay(340));
  }

  function applySettlementAndShowModal(isDraw, winners, horseResult, settlement) {
    save.beans = Math.max(0, save.beans + settlement.deltas[0]);
    for (let s = 1; s < 4; s++) {
      state.oppBeans[s] = Math.max(0, state.oppBeans[s] + settlement.deltas[s]);
    }

    save.gamesPlayed++;
    const selfWin = winners.find((w) => w.seat === 0);
    let expGain = isDraw ? 12 : 15;
    if (selfWin) {
      save.wins++;
      if (selfWin.isZimo) save.zimoWins++;
      if (selfWin.huEval.multiplier > save.maxMultiplier) {
        save.maxMultiplier = selfWin.huEval.multiplier;
      }
      if (horseResult && horseResult.hitCount > save.maxHorses) {
        save.maxHorses = horseResult.hitCount;
      }
      expGain = 35 + Math.min(60, selfWin.huEval.multiplier * 4);
      unlockAchievement("first_hu");
      if (save.zimoWins >= 5) unlockAchievement("zimo_5");
      if (selfWin.huEval.isQingYiSe) unlockAchievement("qingyise");
      if (horseResult && horseResult.hitCount >= 3) unlockAchievement("full_horse");
      if (selfWin.isQiangGang) unlockAchievement("qianggang");
      if (selfWin.isGangKai) unlockAchievement("gangkai");
      if (selfWin.huEval.isSevenPairs) unlockAchievement("seven_pairs");
      if (state.rules.mode === "hundred") unlockAchievement("hundred_win");
    }
    save.exp += expGain;
    persistSave();

    const dealerWon = winners.some((w) => w.seat === state.dealer);
    if (isDraw || dealerWon) {
      state.lianZhuangCount++;
    } else {
      state.dealer = (state.dealer + 1) % 4;
      state.lianZhuangCount = 0;
    }

    renderHud();
    if (settlement.deltas[0] > 0) sfx.playCoins();

    openModal("result");
    if (isDraw) {
      dom.resultBadge.textContent = "荒庄流局";
      dom.resultTitle.textContent = "本局流局 · 庄家连庄";
      dom.resultTags.innerHTML = "";
      dom.resultWinHand.innerHTML = `<span style="font-size:12px;color:#bde8d3">牌墙已摸完，本局无人胡牌。</span>`;
    } else {
      const mainW = selfWin || winners[0];
      dom.resultBadge.textContent =
        winners.length > 1
          ? "一炮多响"
          : mainW.isQiangGang
          ? "抢杠胡"
          : mainW.isGangKai
          ? "杠上开花"
          : mainW.isZimo
          ? "自摸胡牌"
          : "点炮胡牌";
      dom.resultTitle.textContent = `${
        mainW.seat === 0 ? hubPrefs.nickname : SEAT_PROFILES[mainW.seat].name
      } · ${mainW.huEval.mainName}（×${mainW.huEval.multiplier}）`;

      dom.resultTags.innerHTML = "";
      for (const t of mainW.huEval.tags) {
        const sp = document.createElement("span");
        sp.className = "fan-tag";
        sp.textContent = `${t.name} ${t.badge}`;
        dom.resultTags.appendChild(sp);
      }

      dom.resultWinHand.innerHTML = "";
      for (const m of state.melds[mainW.seat]) {
        const g = document.createElement("div");
        g.className = "meld-group";
        for (const tid of m.tiles) {
          g.appendChild(T.createTileEl(tid, { size: "mini", isGhost: R.isGhostTile(tid, state.ghostId) }));
        }
        dom.resultWinHand.appendChild(g);
      }
      const wHand = R.sortHand(state.hands[mainW.seat], state.ghostId);
      let markedWin = false;
      for (const tile of wHand) {
        const isWin = !markedWin && tile.id === mainW.winTileId;
        if (isWin) markedWin = true;
        dom.resultWinHand.appendChild(
          T.createTileEl(tile.id, {
            size: "mini",
            isGhost: R.isGhostTile(tile.id, state.ghostId),
            winTile: isWin,
          })
        );
      }
    }

    if (!isDraw && horseResult && horseResult.horses.length > 0) {
      dom.resultHorsesStrip.classList.remove("hidden");
      dom.resultHorsesStrip.innerHTML = `<strong>买马（中 ${horseResult.hitCount} 马）：</strong>`;
      for (const h of horseResult.horses) {
        const tEl = T.createTileEl(h.tile.id, { size: "hud", isGhost: R.isGhostTile(h.tile.id, state.ghostId) });
        if (h.hit) tEl.style.boxShadow = "0 0 0 2px #ffd854, 0 0 10px rgba(255,216,84,0.8)";
        dom.resultHorsesStrip.appendChild(tEl);
      }
    } else {
      dom.resultHorsesStrip.classList.add("hidden");
    }

    const fmtDelta = (val) => {
      const cls = val > 0 ? "delta-pos" : val < 0 ? "delta-neg" : "delta-zero";
      const txt = val > 0 ? `+${val.toLocaleString("zh-CN")}` : val.toLocaleString("zh-CN");
      return `<span class="${cls}">${txt}</span>`;
    };
    dom.resultTbody.innerHTML = "";
    for (let s = 0; s < 4; s++) {
      const tr = document.createElement("tr");
      const pname = s === 0 ? `${hubPrefs.nickname} (我)` : SEAT_PROFILES[s].name;
      const isWinner = winners.some((w) => w.seat === s);
      tr.innerHTML = `
        <td>${pname}${isWinner ? " 🏆" : ""}</td>
        <td>${fmtDelta(settlement.huDeltas[s])}</td>
        <td>${fmtDelta(settlement.horseDeltas[s])}</td>
        <td>${fmtDelta(settlement.gangDeltas[s] + settlement.extraDeltas[s])}</td>
        <td>${fmtDelta(settlement.deltas[s])}</td>
      `;
      dom.resultTbody.appendChild(tr);
    }

    dom.resultLines.innerHTML = "";
    for (const line of settlement.lines) {
      const chip = document.createElement("span");
      chip.className = "result-line-chip";
      chip.textContent = `${line.title} · ${line.detail}`;
      dom.resultLines.appendChild(chip);
    }
    dom.resultExpChip.textContent = `+${expGain} EXP · ${R.getRankForExp(save.exp).name}`;
  }

  function unlockAchievement(id) {
    if (!save.achievements.includes(id)) {
      save.achievements.push(id);
      const ach = R.ACHIEVEMENTS.find((a) => a.id === id);
      if (ach) showToast(`🏅 解锁成就：${ach.name}`);
    }
  }

  /* ==================== 弹窗管理（规则抽屉 / 场次 / 战绩 / 皮肤 / 设置） ==================== */
  function openModal(name) {
    dom.modalBackdrop.classList.remove("hidden");
    Object.entries(dom.modals).forEach(([k, el]) => {
      el.classList.toggle("hidden", k !== name);
    });
  }

  function closeAllModals() {
    dom.modalBackdrop.classList.add("hidden");
    Object.values(dom.modals).forEach((el) => el.classList.add("hidden"));
  }

  function setSegValue(containerId, val) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.querySelectorAll(".seg-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.val === String(val));
    });
  }

  function getSegValue(containerId) {
    const active = document.querySelector(`#${containerId} .seg-btn.active`);
    return active ? active.dataset.val : null;
  }

  function openRulesDrawer() {
    const modeObj = R.MODES.find((m) => m.id === save.mode) || R.MODES[0];
    const r = getActiveRules();
    dom.rulesModalTitle.textContent = `规则配置 · ${modeObj.fullName}`;
    setSegValue("seg-ghostMode", r.ghostMode);
    setSegValue("seg-horseCount", r.horseCount);
    setSegValue("seg-horseMode", r.horseMode);
    setSegValue("seg-capFan", r.capFan);

    const toggles = [
      "allowDianpao",
      "allowChi",
      "noGhostDouble",
      "fourGhostHu",
      "qiangGangBao",
      "dianGangHuaBao",
      "genZhuang",
      "jieJieGao",
      "huangZhuangNoGang",
    ];
    for (const key of toggles) {
      const input = document.getElementById(`r-${key}`);
      if (input) input.checked = Boolean(r[key]);
    }
    openModal("rules");
  }

  function applyRulesFromDrawer() {
    const mode = save.mode || "tuidaohu";
    const next = {
      ...getActiveRules(),
      ghostMode: getSegValue("seg-ghostMode") || "zhong",
      horseCount: Number(getSegValue("seg-horseCount")),
      horseMode: getSegValue("seg-horseMode") || "base",
      capFan: Number(getSegValue("seg-capFan")) || 0,
      allowDianpao: document.getElementById("r-allowDianpao").checked,
      allowChi: document.getElementById("r-allowChi").checked,
      noGhostDouble: document.getElementById("r-noGhostDouble").checked,
      fourGhostHu: document.getElementById("r-fourGhostHu").checked,
      qiangGangBao: document.getElementById("r-qiangGangBao").checked,
      dianGangHuaBao: document.getElementById("r-dianGangHuaBao").checked,
      genZhuang: document.getElementById("r-genZhuang").checked,
      jieJieGao: document.getElementById("r-jieJieGao").checked,
      huangZhuangNoGang: document.getElementById("r-huangZhuangNoGang").checked,
    };
    save.customRules[mode] = next;
    persistSave();
    if (state.phase === "idle") {
      state.rules = getActiveRules();
    }
    renderHud();
    closeAllModals();
    showToast(state.phase === "idle" ? "规则配置已生效！" : "规则已保存，将于下一局生效");
  }

  function renderRoomsModal() {
    dom.roomsGrid.innerHTML = "";
    for (const room of R.ROOMS) {
      const locked = save.beans < room.minBeans;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `room-card${save.roomId === room.id ? " active" : ""}${locked ? " locked" : ""}`;
      btn.innerHTML = `
        <div class="room-card-top">
          <strong>${room.name}</strong>
          <span class="room-badge" style="background:${room.color}">${room.badge}</span>
        </div>
        <div class="room-card-meta">底分 ${room.baseStake} · 准入 ${room.minBeans.toLocaleString("zh-CN")} 豆</div>
      `;
      btn.addEventListener("click", () => {
        if (locked) {
          showToast(`需要至少 ${room.minBeans.toLocaleString("zh-CN")} 欢乐豆才能进入 ${room.name}`);
          return;
        }
        save.roomId = room.id;
        persistSave();
        renderHud();
        closeAllModals();
        showToast(`已切换至 ${room.name}（底分 ${room.baseStake}）`);
      });
      dom.roomsGrid.appendChild(btn);
    }
  }

  function renderStatsModal() {
    const rank = R.getRankForExp(save.exp);
    const next = R.getNextRank(save.exp);
    dom.statsRankIcon.textContent = rank.icon;
    dom.statsRankName.textContent = rank.name;
    if (next) {
      const pct = Math.min(100, Math.round(((save.exp - rank.minExp) / Math.max(1, next.minExp - rank.minExp)) * 100));
      dom.statsRankExp.textContent = `${save.exp} / ${next.minExp} EXP`;
      dom.statsRankBar.style.width = `${pct}%`;
    } else {
      dom.statsRankExp.textContent = `${save.exp} EXP · 已满级`;
      dom.statsRankBar.style.width = "100%";
    }

    const winRate = save.gamesPlayed > 0 ? Math.round((save.wins / save.gamesPlayed) * 100) : 0;
    dom.stGames.textContent = String(save.gamesPlayed);
    dom.stWinrate.textContent = `${winRate}%`;
    dom.stZimo.textContent = String(save.zimoWins);
    dom.stMaxmult.textContent = `×${save.maxMultiplier}`;
    dom.stBeans.textContent = save.beans.toLocaleString("zh-CN");
    dom.stMaxhorse.textContent = `${save.maxHorses} 匹`;

    dom.achGrid.innerHTML = "";
    for (const a of R.ACHIEVEMENTS) {
      const unlocked = save.achievements.includes(a.id);
      const div = document.createElement("div");
      div.className = `ach-card${unlocked ? " unlocked" : ""}`;
      div.innerHTML = `<span style="font-size:18px">${a.icon}</span><div><strong>${a.name}</strong><div style="opacity:.78">${a.desc}</div></div>`;
      dom.achGrid.appendChild(div);
    }
  }

  function renderSkinsModal() {
    dom.skinGrid.innerHTML = "";
    for (const sk of R.SKINS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `skin-card${save.skin === sk.id ? " active" : ""}`;
      btn.innerHTML = `
        <div class="skin-swatch" style="background:${sk.preview}"></div>
        <strong>${sk.name}</strong>
        <div class="room-card-meta">${sk.desc}</div>
      `;
      btn.addEventListener("click", () => {
        save.skin = sk.id;
        persistSave();
        renderHud();
        renderSkinsModal();
      });
      dom.skinGrid.appendChild(btn);
    }
  }

  function syncSettingsUI() {
    dom.setSound.checked = save.soundEnabled !== false;
    dom.setHaptic.checked = save.hapticEnabled !== false;
    dom.setAutorotate.checked = save.autoRotate !== false;
    dom.setFast.checked = Boolean(save.fastPace);
    setSegValue("seg-voiceLang", save.voiceLang);
  }

  function applyAudioSettings() {
    sfx.soundEnabled = save.soundEnabled !== false;
    sfx.hapticEnabled = save.hapticEnabled !== false;
    sfx.voiceLang = save.voiceLang || "yue";
  }

  /* ==================== 事件绑定与初始化 ==================== */
  function bindEvents() {
    document.querySelectorAll(".seg-group").forEach((grp) => {
      grp.addEventListener("click", (evt) => {
        const btn = evt.target.closest(".seg-btn");
        if (!btn) return;
        sfx.playClick();
        grp.querySelectorAll(".seg-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        if (grp.id === "seg-voiceLang") {
          save.voiceLang = btn.dataset.val;
          applyAudioSettings();
          persistSave();
          renderHud();
          if (save.voiceLang !== "off") {
            sfx.playActionVoice("peng", 0);
          }
        }
      });
    });

    dom.modeBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextMode = btn.dataset.mode;
        if (nextMode === save.mode) return;
        sfx.playClick();
        save.mode = nextMode;
        persistSave();
        state.roundToken++;
        stopClock();
        state.phase = "idle";
        state.rules = getActiveRules();
        state.ghostId = state.rules.ghostMode === "zhong" ? R.RED_DRAGON_ID : -1;
        state.hands = [[], [], [], []];
        state.melds = [[], [], [], []];
        state.rivers = [[], [], [], []];
        state.wall = [];
        state.lianZhuangCount = 0;
        dom.actIdle.classList.remove("hidden");
        hideClaimDock();
        dom.tingPanel.classList.add("hidden");
        renderAll();
        showToast(`已切换至 ${R.MODES.find((m) => m.id === nextMode).fullName}`);
      });
    });

    dom.btnStartRound.addEventListener("click", startNewRound);
    dom.btnIdleRules.addEventListener("click", openRulesDrawer);
    dom.btnRulesDrawer.addEventListener("click", openRulesDrawer);
    dom.ghostPlaque.addEventListener("click", openRulesDrawer);

    dom.btnRulesApply.addEventListener("click", applyRulesFromDrawer);
    dom.btnRulesReset.addEventListener("click", () => {
      save.customRules[save.mode] = R.getDefaultRules(save.mode);
      persistSave();
      openRulesDrawer();
      showToast("已恢复本模式默认广东规则");
    });

    dom.btnVoiceToggle.addEventListener("click", () => {
      const order = ["yue", "zh", "off"];
      const next = order[(order.indexOf(save.voiceLang) + 1) % order.length];
      save.voiceLang = next;
      applyAudioSettings();
      persistSave();
      renderHud();
      const names = { yue: "粤语报牌", zh: "普通话报牌", off: "已静音人声" };
      showToast(names[next]);
      if (next !== "off") sfx.playActionVoice("peng", 0);
    });

    const toggleAuto = (val) => {
      state.autoPlay = val;
      renderHud();
      if (val) {
        if (state.phase === "waiting_claim") {
          const huBtn = dom.claimButtons.querySelector(".claim-hu");
          const passBtn = dom.claimButtons.querySelector(".claim-pass");
          if (huBtn) huBtn.click();
          else if (passBtn) passBtn.click();
        } else if (state.phase === "playing" && state.turn === 0) {
          beginTurn(0, state.justDrawnUid != null, state.lastGangCtx);
        }
      }
    };
    dom.btnAutoPlay.addEventListener("click", () => toggleAuto(!state.autoPlay));
    dom.btnCancelAuto.addEventListener("click", () => toggleAuto(false));

    dom.btnTingPeek.addEventListener("click", () => {
      state.tingPeekOpen = !state.tingPeekOpen;
      if (state.tingPeekOpen && state.currentWaits.length > 0) {
        renderTingPanel(state.currentWaits, "当前已听牌");
      } else {
        dom.tingPanel.classList.add("hidden");
      }
    });

    dom.btnRoomSelect.addEventListener("click", () => {
      renderRoomsModal();
      openModal("rooms");
    });
    dom.btnResultRooms.addEventListener("click", () => {
      renderRoomsModal();
      openModal("rooms");
    });
    dom.btnResultNext.addEventListener("click", startNewRound);

    dom.btnStats.addEventListener("click", () => {
      renderStatsModal();
      openModal("stats");
    });
    dom.btnBeans.addEventListener("click", () => {
      renderStatsModal();
      openModal("stats");
    });
    dom.btnSkin.addEventListener("click", () => {
      renderSkinsModal();
      openModal("skin");
    });
    dom.btnHelp.addEventListener("click", () => openModal("help"));
    dom.btnSettings.addEventListener("click", () => {
      syncSettingsUI();
      openModal("settings");
    });

    dom.setSound.addEventListener("change", () => {
      save.soundEnabled = dom.setSound.checked;
      applyAudioSettings();
      persistSave();
      syncHubAudioPrefs(save.soundEnabled, save.hapticEnabled);
    });
    dom.setHaptic.addEventListener("change", () => {
      save.hapticEnabled = dom.setHaptic.checked;
      applyAudioSettings();
      persistSave();
      syncHubAudioPrefs(save.soundEnabled, save.hapticEnabled);
    });
    dom.setAutorotate.addEventListener("change", () => {
      save.autoRotate = dom.setAutorotate.checked;
      persistSave();
      applyStageLayout();
    });
    dom.setFast.addEventListener("change", () => {
      save.fastPace = dom.setFast.checked;
      persistSave();
    });

    dom.btnClaimRelief.addEventListener("click", () => {
      const today = new Date().toISOString().slice(0, 10);
      if (save.beans >= 3000) {
        showToast("欢乐豆充足（≥3,000），无需救济金");
        return;
      }
      if (save.lastReliefDate === today) {
        showToast("今日救济金已领取，明天再来或去新手场练手吧");
        return;
      }
      save.beans += 5000;
      save.lastReliefDate = today;
      persistSave();
      renderHud();
      sfx.playCoins();
      showToast("成功领取 5,000 欢乐豆救济金！");
    });

    dom.btnResetMj.addEventListener("click", () => {
      save = defaultSave();
      persistSave();
      applyAudioSettings();
      renderAll();
      closeAllModals();
      showToast("广东麻将存档已重置");
    });

    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", closeAllModals);
    });

    dom.modalBackdrop.addEventListener("click", (evt) => {
      if (
        evt.target === dom.modalBackdrop &&
        dom.modals.horse.classList.contains("hidden") &&
        dom.modals.result.classList.contains("hidden")
      ) {
        closeAllModals();
      }
    });

    window.addEventListener("resize", applyStageLayout);
    window.addEventListener("orientationchange", () => setTimeout(applyStageLayout, 140));

    transport.on("server:sync", () => renderAll());
  }

  function init() {
    applyAudioSettings();
    applyStageLayout();
    bindEvents();
    state.rules = getActiveRules();
    state.ghostId = state.rules.ghostMode === "zhong" ? R.RED_DRAGON_ID : -1;
    renderAll();
  }

  init();
})();
