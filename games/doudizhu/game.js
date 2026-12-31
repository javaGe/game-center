/* ============================================================
   欢乐斗地主 — 主引擎、横屏自适应布局、手势选牌、特效与存档联动
   ============================================================ */

(function () {
  "use strict";

  const R = window.DDZ_RULES;
  const AI = window.DDZ_AI;
  const sfx = new window.DDZAudio();
  const transport = window.DDZTransport.createDefault();

  const SAVE_KEY = "doudizhu_save_v1";
  const HUB_PREFS_KEY = "dayu_game_center_prefs_v1";
  const TETRIS_SAVE_KEY = "tetris_block_blast_save_v1";

  const AI_PROFILES = [
    { name: "大鱼", emoji: "🐟" },
    { name: "老王", emoji: "🐼" },
    { name: "阿狐", emoji: "🦊" },
  ];

  const dom = {
    stage: document.getElementById("table-stage"),
    fxCanvas: document.getElementById("fx-canvas"),
    fxBanner: document.getElementById("fx-banner"),
    fxBannerIcon: document.getElementById("fx-banner-icon"),
    fxBannerTitle: document.getElementById("fx-banner-title"),
    fxBannerSub: document.getElementById("fx-banner-sub"),
    modeBtns: Array.from(document.querySelectorAll(".mode-btn")),
    btnRoomSelect: document.getElementById("btn-room-select"),
    roomDot: document.getElementById("room-dot"),
    roomLabel: document.getElementById("room-label"),
    kittyTray: document.getElementById("kitty-tray"),
    kittyCards: document.getElementById("kitty-cards"),
    kittyTag: document.getElementById("kitty-tag"),
    endgameHudPill: document.getElementById("endgame-hud-pill"),
    endgameHudTitle: document.getElementById("endgame-hud-title"),
    endgameHudDiff: document.getElementById("endgame-hud-diff"),
    stakePill: document.getElementById("stake-pill"),
    hudStake: document.getElementById("hud-stake"),
    multPill: document.getElementById("mult-pill"),
    hudMult: document.getElementById("hud-mult"),
    btnBeans: document.getElementById("btn-beans"),
    hudBeans: document.getElementById("hud-beans"),
    btnToggleCounter: document.getElementById("btn-toggle-counter"),
    btnAutoPlay: document.getElementById("btn-auto-play"),
    btnStats: document.getElementById("btn-stats"),
    btnSkin: document.getElementById("btn-skin"),
    btnHelp: document.getElementById("btn-help"),
    btnSettings: document.getElementById("btn-settings"),
    cardCounterBar: document.getElementById("card-counter-bar"),
    counterGrid: document.getElementById("counter-grid"),
    seats: [null, document.getElementById("seat-1"), document.getElementById("seat-2")],
    avatars: [
      document.getElementById("avatar-0"),
      document.getElementById("avatar-1"),
      document.getElementById("avatar-2"),
    ],
    hats: [
      document.getElementById("hat-0"),
      document.getElementById("hat-1"),
      document.getElementById("hat-2"),
    ],
    roles: [
      document.getElementById("role-0"),
      document.getElementById("role-1"),
      document.getElementById("role-2"),
    ],
    names: [
      document.getElementById("name-0"),
      document.getElementById("name-1"),
      document.getElementById("name-2"),
    ],
    doubles: [
      document.getElementById("double-0"),
      document.getElementById("double-1"),
      document.getElementById("double-2"),
    ],
    open0: document.getElementById("open-0"),
    selfAvatarLetter: document.getElementById("self-avatar-letter"),
    selfRank: document.getElementById("self-rank"),
    counts: [null, document.getElementById("count-1"), document.getElementById("count-2")],
    countPills: [
      null,
      document.getElementById("count-pill-1"),
      document.getElementById("count-pill-2"),
    ],
    sirens: [
      null,
      document.getElementById("siren-1"),
      document.getElementById("siren-2"),
    ],
    clocks: [null, document.getElementById("clock-1"), document.getElementById("clock-2")],
    bubbles: [
      document.getElementById("bubble-0"),
      document.getElementById("bubble-1"),
      document.getElementById("bubble-2"),
    ],
    played: [
      document.getElementById("played-0"),
      document.getElementById("played-1"),
      document.getElementById("played-2"),
    ],
    endgameOppPanel: document.getElementById("endgame-opp-panel"),
    endgameOppTip: document.getElementById("endgame-opp-tip"),
    endgameOppCards: document.getElementById("endgame-opp-cards"),
    playedEndgameOpp: document.getElementById("played-endgame-opp"),
    centerToast: document.getElementById("center-toast"),
    actIdle: document.getElementById("act-idle"),
    actBid: document.getElementById("act-bid"),
    actDouble: document.getElementById("act-double"),
    actPlay: document.getElementById("act-play"),
    autoBanner: document.getElementById("auto-banner"),
    btnStartMatch: document.getElementById("btn-start-match"),
    btnOpenStart: document.getElementById("btn-open-start"),
    btnBidNo: document.getElementById("btn-bid-no"),
    btnBidYes: document.getElementById("btn-bid-yes"),
    clock0Bid: document.getElementById("clock-0-bid"),
    btnDouble1: document.getElementById("btn-double-1"),
    btnDouble2: document.getElementById("btn-double-2"),
    btnDouble4: document.getElementById("btn-double-4"),
    clock0Double: document.getElementById("clock-0-double"),
    selectionBadge: document.getElementById("selection-badge"),
    btnPass: document.getElementById("btn-pass"),
    btnClearSel: document.getElementById("btn-clear-sel"),
    btnHint: document.getElementById("btn-hint"),
    clock0Play: document.getElementById("clock-0-play"),
    btnPlayCards: document.getElementById("btn-play-cards"),
    btnEndgameRestart: document.getElementById("btn-endgame-restart"),
    btnCancelAuto: document.getElementById("btn-cancel-auto"),
    handStage: document.getElementById("hand-stage"),
    handRow: document.getElementById("hand-row"),
    modalBackdrop: document.getElementById("modal-backdrop"),
    modals: {
      result: document.getElementById("modal-result"),
      rooms: document.getElementById("modal-rooms"),
      stats: document.getElementById("modal-stats"),
      skin: document.getElementById("modal-skin"),
      help: document.getElementById("modal-help"),
      settings: document.getElementById("modal-settings"),
    },
    resultHeader: document.getElementById("result-header"),
    resultIcon: document.getElementById("result-icon"),
    resultTitle: document.getElementById("result-title"),
    resultSub: document.getElementById("result-sub"),
    resultBadges: document.getElementById("result-badges"),
    resultPlayers: document.getElementById("result-players"),
    resultLedger: document.getElementById("result-ledger"),
    resultBeansDelta: document.getElementById("result-beans-delta"),
    resultExpDelta: document.getElementById("result-exp-delta"),
    btnResultClose: document.getElementById("btn-result-close"),
    btnResultSecondary: document.getElementById("btn-result-secondary"),
    btnResultPrimary: document.getElementById("btn-result-primary"),
    modalRoomsTitle: document.getElementById("modal-rooms-title"),
    modalRoomsSub: document.getElementById("modal-rooms-sub"),
    roomsGrid: document.getElementById("rooms-grid"),
    endgameGrid: document.getElementById("endgame-grid"),
    statsRankIcon: document.getElementById("stats-rank-icon"),
    statsRankName: document.getElementById("stats-rank-name"),
    statsRankExp: document.getElementById("stats-rank-exp"),
    statsRankBar: document.getElementById("stats-rank-bar"),
    stGames: document.getElementById("st-games"),
    stWinrate: document.getElementById("st-winrate"),
    stStreak: document.getElementById("st-streak"),
    stMaxmult: document.getElementById("st-maxmult"),
    stBeans: document.getElementById("st-beans"),
    stEndgame: document.getElementById("st-endgame"),
    achGrid: document.getElementById("ach-grid"),
    skinGrid: document.getElementById("skin-grid"),
    setSound: document.getElementById("set-sound"),
    setHaptic: document.getElementById("set-haptic"),
    setAutorotate: document.getElementById("set-autorotate"),
    setFast: document.getElementById("set-fast"),
    setShake: document.getElementById("set-shake"),
    btnClaimRelief: document.getElementById("btn-claim-relief"),
    btnResetDdz: document.getElementById("btn-reset-ddz"),
    toast: document.getElementById("glass-toast"),
  };

  /* ============================================================
     持久化存档与大厅同步
     ============================================================ */
  function defaultSave() {
    return {
      uiVersion: 2,
      beans: 10000,
      exp: 0,
      gamesPlayed: 0,
      wins: 0,
      winStreak: 0,
      bestStreak: 0,
      maxMultiplier: 1,
      clearedEndgames: [],
      achievements: [],
      mode: "classic",
      roomId: "novice",
      endgameLevel: 1,
      skin: "happy",
      showCounter: true,
      autoRotate: true,
      fastPace: false,
      shakeEnabled: true,
      lastReliefDate: "",
    };
  }

  function loadHubPrefs() {
    try {
      const raw = localStorage.getItem(HUB_PREFS_KEY);
      const p = raw ? JSON.parse(raw) : {};
      let sound = typeof p.soundEnabled === "boolean" ? p.soundEnabled : null;
      let haptic = typeof p.hapticEnabled === "boolean" ? p.hapticEnabled : null;
      if (sound === null || haptic === null) {
        const tRaw = localStorage.getItem(TETRIS_SAVE_KEY);
        const t = tRaw ? JSON.parse(tRaw) : null;
        if (sound === null) sound = t ? t.soundEnabled !== false : true;
        if (haptic === null) haptic = t ? t.hapticEnabled !== false : true;
      }
      return {
        nickname: typeof p.nickname === "string" && p.nickname.trim() ? p.nickname.trim() : "大鱼",
        reserved: p.reserved && typeof p.reserved === "object" ? p.reserved : {},
        soundEnabled: sound,
        hapticEnabled: haptic,
      };
    } catch (_) {
      return { nickname: "大鱼", reserved: {}, soundEnabled: true, hapticEnabled: true };
    }
  }

  function saveHubAudioPrefs(soundEnabled, hapticEnabled) {
    try {
      const raw = localStorage.getItem(HUB_PREFS_KEY);
      const p = raw ? JSON.parse(raw) : {};
      localStorage.setItem(
        HUB_PREFS_KEY,
        JSON.stringify({ ...p, soundEnabled, hapticEnabled })
      );
      const tRaw = localStorage.getItem(TETRIS_SAVE_KEY);
      if (tRaw) {
        const t = JSON.parse(tRaw);
        localStorage.setItem(
          TETRIS_SAVE_KEY,
          JSON.stringify({ ...t, soundEnabled, hapticEnabled })
        );
      }
    } catch (_) {}
  }

  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return defaultSave();
      const parsed = JSON.parse(raw);
      const merged = { ...defaultSave(), ...parsed };
      if (!parsed.uiVersion || parsed.uiVersion < 2) {
        merged.skin = "happy";
        merged.uiVersion = 2;
      }
      if (!R.SKINS.some((sk) => sk.id === merged.skin)) {
        merged.skin = "happy";
      }
      return merged;
    } catch (_) {
      return defaultSave();
    }
  }

  function persistSave() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    } catch (_) {}
  }

  let save = loadSave();
  let hubPrefs = loadHubPrefs();

  /* ============================================================
     运行时游戏状态
     ============================================================ */
  const state = {
    phase: "idle", // idle | bid | double | play | over
    mode: save.mode || "classic", // classic | no_shuffle | endgame
    roomId: save.roomId || "novice",
    endgameLevel: save.endgameLevel || 1,
    hands: [[], [], []],
    kitty: [],
    kittyEval: { multiplier: 1, label: "" },
    landlordSeat: -1,
    currentSeat: 0,
    // Bid state
    bidStarter: 0,
    bidStep: 0,
    callerSeat: -1,
    lastRobSeat: -1,
    robQueue: [],
    redealCount: 0,
    // Multipliers
    robMult: 1,
    openMult: 1,
    kittyMult: 1,
    bombMult: 1,
    springMult: 1,
    doubles: [1, 1, 1],
    playerBombsPlayed: 0,
    playerRocketPlayed: false,
    // Play state
    lastPlaySeat: -1,
    lastPlayHand: null,
    passStreak: 0,
    playCounts: [0, 0, 0],
    seenCards: [],
    // UI interaction
    selectedIds: new Set(),
    hintCache: [],
    hintIndex: 0,
    endgameHintCache: null,
    autoPlay: false,
    turnTimer: null,
    turnSeconds: 0,
    aiTimer: null,
    matchToken: 0,
    stageW: 844,
    stageH: 390,
  };

  /* ============================================================
     微信《欢乐斗地主》矢量图标库（扑克花色 / JQK宫廷 / 大小王 / 地主帽 / 双耳闹钟）
     ============================================================ */
  const CLOCK_SVG =
    '<svg viewBox="0 0 46 48" class="clock-svg" aria-hidden="true">' +
    '<path d="M13 40 9 45M33 40l4 5" stroke="#b85a00" stroke-width="3.2" stroke-linecap="round"/>' +
    '<ellipse cx="10.5" cy="11.5" rx="7" ry="5" transform="rotate(-34 10.5 11.5)" fill="#ffba24" stroke="#9e4700" stroke-width="1.8"/>' +
    '<ellipse cx="35.5" cy="11.5" rx="7" ry="5" transform="rotate(34 35.5 11.5)" fill="#ffba24" stroke="#9e4700" stroke-width="1.8"/>' +
    '<path d="M23 5v5M19 5h8" stroke="#c96500" stroke-width="2.4" stroke-linecap="round"/>' +
    '<circle cx="23" cy="26" r="17.5" fill="#ffb820" stroke="#9e4700" stroke-width="2"/>' +
    '<circle cx="23" cy="26" r="14" fill="#fffdf5" stroke="#ffd873" stroke-width="1.5"/>' +
    '<path d="M13 18a11 11 0 0 1 16-2" fill="none" stroke="rgba(255,255,255,0.85)" stroke-width="2" stroke-linecap="round"/>' +
    "</svg>";

  const LANDLORD_HAT_SVG =
    '<svg viewBox="0 0 64 40" width="100%" height="100%" aria-hidden="true">' +
    '<path d="M10 31c0-14 10-23 22-23s22 9 22 23Z" fill="#2c1d18" stroke="#f7c43b" stroke-width="2.4"/>' +
    '<path d="M10 29c8-4 36-4 44 0v5c-10-4-34-4-44 0Z" fill="#d92228" stroke="#ffe178" stroke-width="2"/>' +
    '<circle cx="32" cy="7.5" r="4.5" fill="#e62229" stroke="#ffe68a" stroke-width="1.8"/>' +
    '<ellipse cx="32" cy="22" rx="6.5" ry="4.5" fill="#ffe066" stroke="#8f4a00" stroke-width="1.4"/>' +
    '<ellipse cx="32" cy="22" rx="3.8" ry="2.6" fill="#24d17c"/>' +
    "</svg>";

  const FARMER_HAT_SVG =
    '<svg viewBox="0 0 64 38" width="100%" height="100%" aria-hidden="true">' +
    '<ellipse cx="32" cy="28" rx="28" ry="7.5" fill="#f7c954" stroke="#9e620c" stroke-width="2"/>' +
    '<path d="M15 26c3-13 10-19 17-19s14 6 17 19Z" fill="#ffd970" stroke="#9e620c" stroke-width="2"/>' +
    '<path d="M16 24c8 2.8 24 2.8 32 0" fill="none" stroke="#e03232" stroke-width="3.6" stroke-linecap="round"/>' +
    "</svg>";

  const CROWN_SVG =
    '<svg viewBox="0 0 32 28" width="26" height="24" aria-hidden="true">' +
    '<path d="M4 22 2 8l8 6 6-10 6 10 8-6-2 14Z" fill="#fff294" stroke="#9e4500" stroke-width="2" stroke-linejoin="round"/>' +
    '<rect x="4" y="21" width="24" height="4" rx="2" fill="#ffd036" stroke="#9e4500" stroke-width="1.6"/>' +
    "</svg>";

  const LOSE_ICON_SVG =
    '<svg viewBox="0 0 32 28" width="24" height="22" aria-hidden="true">' +
    '<path d="M9 20h15a5 5 0 0 0 1-9.9A7 7 0 0 0 11.4 8 5.5 5.5 0 0 0 9 20Z" fill="#e6f4ff" stroke="#36628f" stroke-width="2"/>' +
    '<path d="M12 23l-1.5 3M17 23l-1.5 3M22 23l-1.5 3" stroke="#d4ecff" stroke-width="2" stroke-linecap="round"/>' +
    "</svg>";

  const SUIT_SVG = {
    S: '<svg viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" d="M16 2C12.3 8.4 4.2 13.2 4.2 19.6c0 3.7 2.8 6.2 6.1 6.2 2.1 0 3.8-1 4.8-2.5-.2 2.6-1.3 4.8-3.5 6.4h8.8c-2.2-1.6-3.3-3.8-3.5-6.4 1 1.5 2.7 2.5 4.8 2.5 3.3 0 6.1-2.5 6.1-6.2C27.8 13.2 19.7 8.4 16 2Z"/></svg>',
    H: '<svg viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" d="M16 29.2C11.6 25.3 3.2 18.8 3.2 11.4 3.2 6.7 6.8 3.4 10.9 3.4c2.4 0 4.3 1.2 5.1 3.2.8-2 2.7-3.2 5.1-3.2 4.1 0 7.7 3.3 7.7 8 0 7.4-8.4 13.9-12.8 17.8Z"/></svg>',
    C: '<svg viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" d="M16 3a5.7 5.7 0 0 0-3.5 10.2A5.8 5.8 0 0 0 3.8 18.8a5.8 5.8 0 0 0 10.1 4c-.3 2.5-1.3 4.7-3.1 6.3h10.4c-1.8-1.6-2.8-3.8-3.1-6.3a5.8 5.8 0 0 0 10.1-4 5.8 5.8 0 0 0-8.7-5.6A5.7 5.7 0 0 0 16 3Z"/></svg>',
    D: '<svg viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" d="M16 2.2 26.8 16 16 29.8 5.2 16 16 2.2Z"/></svg>',
  };

  function buildJokerSvg(isBig) {
    const primary = isBig ? "#c41e24" : "#1e2030";
    const gold = isBig ? "#f2a922" : "#5f7494";
    const soft = isBig ? "#fde9d9" : "#e7edf5";
    return (
      `<svg viewBox="0 0 48 60" aria-hidden="true">` +
      `<path d="M9 28C5 15 12 8 21 17c2-9 12-11 14-1 5-4 10 4 3 12Z" fill="${primary}"/>` +
      `<path d="M16 28c1.5-7 5.5-10 8-10s6.5 3 8 10Z" fill="${gold}"/>` +
      `<circle cx="8.5" cy="13" r="2.8" fill="${gold}"/>` +
      `<circle cx="26.5" cy="8" r="3" fill="${gold}"/>` +
      `<circle cx="40.5" cy="16.5" r="2.8" fill="${gold}"/>` +
      `<circle cx="24" cy="36" r="9.5" fill="${soft}" stroke="${primary}" stroke-width="1.8"/>` +
      `<circle cx="20.8" cy="34.5" r="1.5" fill="${primary}"/>` +
      `<circle cx="27.2" cy="34.5" r="1.5" fill="${primary}"/>` +
      `<path d="M20 39.2c2 2 6 2 8 0" fill="none" stroke="${primary}" stroke-width="1.8" stroke-linecap="round"/>` +
      `<path d="M12 46l5 8 7-5 7 5 5-8c-3.5 1.8-7.5 2.6-12 2.6s-8.5-.8-12-2.6Z" fill="${primary}"/>` +
      `</svg>`
    );
  }

  function hydrateClockSvgs() {
    document.querySelectorAll(".turn-clock").forEach((el) => {
      if (!el.querySelector(".clock-svg")) {
        el.insertAdjacentHTML("afterbegin", CLOCK_SVG);
      }
    });
  }

  function setClockValue(clockEl, val) {
    if (!clockEl) return;
    const num = clockEl.querySelector(".clock-num");
    if (num) num.textContent = String(val);
    else clockEl.textContent = String(val);
  }

  /* ============================================================
     专属牌型 Canvas 动画（王炸火箭 / 炸弹冲击波 / 飞机航迹 / 顺子流光 / 春天花瓣）
     ============================================================ */
  const particles = [];
  const activeActors = [];
  let fxRaf = null;
  let bannerTimer = null;
  let toastTimer = null;

  function resizeFxCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    dom.fxCanvas.width = Math.round(state.stageW * dpr);
    dom.fxCanvas.height = Math.round(state.stageH * dpr);
    const ctx = dom.fxCanvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function spawnParticles(kind) {
    const cx = state.stageW * 0.5;
    const cy = state.stageH * 0.44;
    const count = kind === "rocket" ? 72 : kind === "bomb" ? 56 : kind === "spring" ? 60 : 38;
    const palettes = {
      rocket: ["#fff4b8", "#ffcb3b", "#ff5468", "#74e8ff"],
      bomb: ["#ffe985", "#ff962e", "#ff4757", "#ffffff"],
      airplane: ["#ffffff", "#c4f0ff", "#78d2ff", "#ffe891"],
      straight: ["#fff49e", "#6effd0", "#68d8ff", "#ffffff"],
      spring: ["#ffb3cf", "#ff85b3", "#ffd6e8", "#ffe985", "#ffffff"],
    };
    const colors = palettes[kind] || palettes.straight;

    if (kind === "rocket") {
      activeActors.push({ type: "rocket", t: 0, dur: 46, x: cx, y: state.stageH + 30 });
      activeActors.push({ type: "ring", t: 0, dur: 32, x: cx, y: cy, maxR: 170, color: "#ffe169" });
    } else if (kind === "bomb") {
      activeActors.push({ type: "bomb", t: 0, dur: 42, x: cx, y: cy });
      activeActors.push({ type: "ring", t: 0, dur: 34, x: cx, y: cy, maxR: 160, color: "#ff7a33" });
    } else if (kind === "airplane") {
      activeActors.push({ type: "airplane", t: 0, dur: 52, y: cy });
    } else if (kind === "straight") {
      activeActors.push({ type: "ribbon", t: 0, dur: 38, y: cy });
    }

    for (let i = 0; i < count; i++) {
      const angle =
        kind === "airplane"
          ? Math.PI + (Math.random() - 0.5) * 0.5
          : kind === "straight"
            ? (Math.random() - 0.5) * 0.35
            : Math.random() * Math.PI * 2;
      const speed =
        kind === "airplane"
          ? 5 + Math.random() * 8
          : kind === "spring"
            ? 1.2 + Math.random() * 3.5
            : 2.4 + Math.random() * (kind === "rocket" ? 10 : 7.5);
      particles.push({
        kind,
        x:
          kind === "spring"
            ? Math.random() * state.stageW
            : kind === "straight"
              ? state.stageW * 0.14 + Math.random() * state.stageW * 0.18
              : kind === "airplane"
                ? state.stageW * 0.85
                : cx + (Math.random() - 0.5) * 44,
        y:
          kind === "spring"
            ? -10 - Math.random() * 80
            : cy + (Math.random() - 0.5) * 32,
        vx: kind === "spring" ? (Math.random() - 0.5) * 2.2 : Math.cos(angle) * speed,
        vy: kind === "spring" ? 1.8 + Math.random() * 2.4 : Math.sin(angle) * speed - 0.8,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.16,
        size: kind === "spring" ? 5.5 + Math.random() * 4.5 : 3 + Math.random() * 5.5,
        color: colors[i % colors.length],
        life: 1,
        decay: kind === "spring" ? 0.009 + Math.random() * 0.008 : 0.015 + Math.random() * 0.018,
        gravity: kind === "spring" ? 0.025 : 0.09,
      });
    }
    if (!fxRaf) tickFx();
  }

  function drawActor(ctx, a) {
    const p = Math.min(1, a.t / a.dur);
    ctx.save();
    if (a.type === "ring") {
      const r = 18 + a.maxR * Math.pow(p, 0.72);
      ctx.globalAlpha = Math.max(0, 1 - p);
      ctx.strokeStyle = a.color;
      ctx.lineWidth = Math.max(1.5, 10 * (1 - p));
      ctx.beginPath();
      ctx.arc(a.x, a.y, r, 0, Math.PI * 2);
      ctx.stroke();
    } else if (a.type === "rocket") {
      const y = state.stageH + 30 - (state.stageH + 140) * Math.pow(p, 1.35);
      ctx.translate(a.x, y);
      const flameH = 44 + Math.sin(a.t * 1.4) * 14;
      const grad = ctx.createLinearGradient(0, 20, 0, 20 + flameH);
      grad.addColorStop(0, "#fffbe0");
      grad.addColorStop(0.45, "#ffb21a");
      grad.addColorStop(1, "rgba(255, 58, 30, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-13, 22);
      ctx.quadraticCurveTo(0, 24 + flameH, 13, 22);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#e02424";
      ctx.beginPath();
      ctx.moveTo(-14, 6); ctx.lineTo(-28, 24); ctx.lineTo(-12, 22); ctx.closePath();
      ctx.moveTo(14, 6); ctx.lineTo(28, 24); ctx.lineTo(12, 22); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#fff8eb";
      ctx.strokeStyle = "#9c2614";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, -40);
      ctx.quadraticCurveTo(18, -14, 15, 22);
      ctx.lineTo(-15, 22);
      ctx.quadraticCurveTo(-18, -14, 0, -40);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#e62429";
      ctx.beginPath();
      ctx.moveTo(0, -40); ctx.quadraticCurveTo(11, -24, 12, -14); ctx.lineTo(-12, -14); ctx.quadraticCurveTo(-11, -24, 0, -40);
      ctx.fill();
      ctx.fillStyle = "#3ac8ff";
      ctx.strokeStyle = "#ffcb36";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (a.type === "bomb") {
      const flash = p < 0.35 ? p / 0.35 : Math.max(0, 1 - (p - 0.35) / 0.65);
      ctx.translate(a.x, a.y);
      ctx.globalAlpha = flash * 0.92;
      const spikes = 12;
      const rOut = 28 + 95 * Math.pow(p, 0.65);
      const rIn = rOut * 0.56;
      const g = ctx.createRadialGradient(0, 0, 6, 0, 0, rOut);
      g.addColorStop(0, "#fffbe0");
      g.addColorStop(0.5, "#ffae19");
      g.addColorStop(1, "rgba(235, 42, 24, 0.15)");
      ctx.fillStyle = g;
      ctx.beginPath();
      for (let i = 0; i < spikes * 2; i++) {
        const ang = (i * Math.PI) / spikes;
        const r = i % 2 === 0 ? rOut : rIn;
        if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
        else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
      }
      ctx.closePath();
      ctx.fill();
    } else if (a.type === "airplane") {
      const x = state.stageW + 70 - (state.stageW + 160) * p;
      const y = a.y + Math.sin(p * Math.PI * 2) * 16;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.62)";
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x + 26, y - 16);
      ctx.lineTo(x + 150, y - 16);
      ctx.moveTo(x + 26, y + 16);
      ctx.lineTo(x + 150, y + 16);
      ctx.stroke();
      ctx.translate(x, y);
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#145ca8";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-40, 0);
      ctx.quadraticCurveTo(-24, -10, 26, -7);
      ctx.lineTo(36, -18);
      ctx.lineTo(42, -18);
      ctx.lineTo(36, -2);
      ctx.lineTo(36, 7);
      ctx.quadraticCurveTo(-24, 10, -40, 0);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#36b0ff";
      ctx.beginPath();
      ctx.moveTo(-10, -5); ctx.lineTo(14, -34); ctx.lineTo(24, -34); ctx.lineTo(12, -5); ctx.closePath();
      ctx.moveTo(-10, 5); ctx.lineTo(14, 34); ctx.lineTo(24, 34); ctx.lineTo(12, 5); ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (a.type === "ribbon") {
      const x = -80 + (state.stageW + 160) * p;
      ctx.globalAlpha = Math.sin(p * Math.PI) * 0.85;
      const grad = ctx.createLinearGradient(x - 160, a.y, x + 60, a.y);
      grad.addColorStop(0, "rgba(255, 240, 140, 0)");
      grad.addColorStop(0.55, "rgba(255, 224, 92, 0.85)");
      grad.addColorStop(0.85, "rgba(116, 238, 255, 0.92)");
      grad.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(x - 40, a.y, 130, 18, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function tickFx() {
    const ctx = dom.fxCanvas.getContext("2d");
    ctx.clearRect(0, 0, state.stageW, state.stageH);
    for (let i = activeActors.length - 1; i >= 0; i--) {
      const a = activeActors[i];
      a.t += 1;
      drawActor(ctx, a);
      if (a.t >= a.dur) activeActors.splice(i, 1);
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity;
      p.rot += p.vrot;
      p.life -= p.decay;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      if (p.kind === "spring") {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    if (particles.length > 0 || activeActors.length > 0) {
      fxRaf = requestAnimationFrame(tickFx);
    } else {
      fxRaf = null;
    }
  }

  function showFxBanner(icon, title, sub, kind, shouldShake) {
    dom.fxBannerIcon.innerHTML = icon || "";
    dom.fxBannerTitle.textContent = title;
    dom.fxBannerSub.textContent = sub || "";
    dom.fxBannerSub.classList.toggle("hidden", !sub);
    dom.fxBanner.classList.remove(
      "kind-rocket",
      "kind-bomb",
      "kind-airplane",
      "kind-straight",
      "kind-spring",
      "kind-kitty"
    );
    if (kind) dom.fxBanner.classList.add(`kind-${kind}`);
    dom.fxBanner.classList.remove("hidden");
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => {
      dom.fxBanner.classList.add("hidden");
    }, 1280);

    if (kind) spawnParticles(kind);
    if (shouldShake && save.shakeEnabled !== false) {
      dom.stage.classList.remove("shake-boom");
      void dom.stage.offsetWidth;
      dom.stage.classList.add("shake-boom");
    }
  }

  function getSpecialHandFx(handInfo) {
    if (!handInfo) return null;
    const type = handInfo.type;
    const label = R.HAND_TYPE_LABEL;

    if (type === R.HAND_TYPE.ROCKET) {
      return { title: label.ROCKET, sub: "总倍数 ×2", kind: "rocket", shake: true };
    }
    if (type === R.HAND_TYPE.BOMB) {
      return { title: label.BOMB, sub: "总倍数 ×2", kind: "bomb", shake: true };
    }
    if (
      type === R.HAND_TYPE.AIRPLANE ||
      type === R.HAND_TYPE.AIRPLANE_SINGLE ||
      type === R.HAND_TYPE.AIRPLANE_PAIR
    ) {
      const title =
        type === R.HAND_TYPE.AIRPLANE
          ? label.AIRPLANE
          : type === R.HAND_TYPE.AIRPLANE_SINGLE
            ? label.AIRPLANE_SINGLE
            : label.AIRPLANE_PAIR;
      return { title, sub: "", kind: "airplane", shake: false };
    }
    if (type === R.HAND_TYPE.STRAIGHT) {
      const sub = handInfo.label ? handInfo.label.replace(/^顺子\s*·\s*/, "") : "";
      return { title: label.STRAIGHT, sub, kind: "straight", shake: false };
    }
    if (type === R.HAND_TYPE.DOUBLE_STRAIGHT) {
      const sub = handInfo.label ? handInfo.label.replace(/^连对\s*·\s*/, "") : "";
      return { title: label.DOUBLE_STRAIGHT, sub, kind: "straight", shake: false };
    }
    return null;
  }

  function showToast(msg) {
    dom.toast.textContent = msg;
    dom.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      dom.toast.classList.remove("show");
    }, 2000);
  }

  /* ============================================================
     横屏自适应布局计算（原生横屏 / 桌面宽屏 / 竖屏自动旋转 90°）
     ============================================================ */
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
    } else if (vw >= 960 && vh >= 560) {
      dom.stage.classList.add("desktop-frame");
      stageW = Math.min(1120, vw - 32);
      stageH = Math.min(660, vh - 28);
    }

    dom.stage.style.width = `${stageW}px`;
    dom.stage.style.height = `${stageH}px`;

    if (stageH <= 440) {
      dom.stage.classList.add("compact-h");
    }

    state.stageW = stageW;
    state.stageH = stageH;
    resizeFxCanvas();
    updateHandCardOverlap();
  }

  function updateHandCardOverlap() {
    const count = state.hands[0].length;
    if (count <= 1) return;
    const isCompact = state.stageH <= 440;
    const cardW = isCompact ? 64 : 78;
    const availW = Math.max(260, state.stageW - (isCompact ? 116 : 148));
    const idealStep = Math.floor((availW - cardW) / Math.max(1, count - 1));
    const step = Math.max(24, Math.min(isCompact ? 38 : 48, idealStep));
    const overlap = step - cardW;
    dom.stage.style.setProperty("--card-overlap", `${overlap}px`);
  }

  /* ============================================================
     扑克牌 DOM 构建
     ============================================================ */
  function createCardEl(card, opts) {
    const o = opts || {};
    const el = document.createElement("div");
    let cls = "poker-card";
    if (card.isRed) cls += " red";
    if (card.rank === 17) cls += " joker";
    else if (card.rank === 16) cls += " joker joker-small";
    if (o.mini) cls += " mini";
    if (o.selected) cls += " selected";
    if (o.dealDelay !== undefined) {
      cls += " deal-in";
      el.style.animationDelay = `${o.dealDelay}ms`;
    }
    el.className = cls;

    if (card.rank >= 16) {
      const isBig = card.rank === 17;
      el.innerHTML =
        `<div class="joker-col"><span class="jk-cn">${isBig ? "大" : "小"}</span><span class="jk-cn">王</span><span class="jk-en">JOKER</span></div>` +
        `<div class="joker-art">${buildJokerSvg(isBig)}</div>`;
    } else {
      const suitSvg = SUIT_SVG[card.suit] || "";
      const rankCls = card.rank === 10 ? "card-rank rank-10" : "card-rank";
      el.innerHTML =
        `<div class="card-corner"><span class="${rankCls}">${card.label}</span><span class="card-suit-sm">${suitSvg}</span></div>` +
        `<div class="card-suit-lg">${suitSvg}</div>`;
    }

    if (o.isLandlordRibbon) {
      const rib = document.createElement("span");
      rib.className = "landlord-ribbon";
      rib.textContent = "地主";
      el.appendChild(rib);
    }
    if (o.idx !== undefined) {
      el.dataset.idx = String(o.idx);
      el.dataset.cardId = card.id;
    }
    return el;
  }

  /* ============================================================
     UI 刷新函数
     ============================================================ */
  function formatNum(n) {
    return Number(n || 0).toLocaleString("zh-CN");
  }

  function getCurrentRoom() {
    return R.ROOMS.find((r) => r.id === state.roomId) || R.ROOMS[0];
  }

  function getCurrentPuzzle() {
    return R.ENDGAME_PUZZLES.find((p) => p.id === state.endgameLevel) || R.ENDGAME_PUZZLES[0];
  }

  function getTableBaseMultiplier() {
    return state.robMult * state.openMult * state.kittyMult * state.bombMult * state.springMult;
  }

  function getDisplayedMultiplier() {
    const base = getTableBaseMultiplier();
    if (state.mode === "endgame") return 1;
    return base * (state.doubles[0] || 1);
  }

  function bumpMultiplierUI() {
    dom.hudMult.textContent = `×${getDisplayedMultiplier()}`;
    dom.multPill.classList.remove("bump");
    void dom.multPill.offsetWidth;
    dom.multPill.classList.add("bump");
  }

  function syncProfileAndHud() {
    hubPrefs = loadHubPrefs();
    sfx.soundEnabled = hubPrefs.soundEnabled;
    sfx.hapticEnabled = hubPrefs.hapticEnabled;

    const nick = hubPrefs.nickname || "大鱼";
    dom.names[0].textContent = nick;
    dom.selfAvatarLetter.textContent = nick.slice(0, 1);

    const rankInfo = R.getRankInfo(save.exp);
    dom.selfRank.textContent = `${rankInfo.current.name}`;
    dom.hudBeans.textContent = formatNum(save.beans);
    dom.hudMult.textContent = `×${getDisplayedMultiplier()}`;

    dom.modeBtns.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.mode === state.mode);
    });

    const isEndgame = state.mode === "endgame";
    dom.kittyTray.classList.toggle("hidden", isEndgame);
    dom.endgameHudPill.classList.toggle("hidden", !isEndgame);
    dom.multPill.classList.toggle("hidden", isEndgame);
    if (dom.stakePill) dom.stakePill.classList.toggle("hidden", isEndgame);
    dom.seats[1].classList.toggle("hidden", isEndgame);
    dom.seats[2].classList.toggle("hidden", isEndgame);
    dom.endgameOppPanel.classList.toggle("hidden", !isEndgame || state.phase === "idle");
    dom.btnEndgameRestart.classList.toggle("hidden", !isEndgame);
    dom.btnOpenStart.classList.toggle("hidden", isEndgame);
    dom.btnAutoPlay.classList.toggle("hidden", isEndgame);

    if (isEndgame) {
      const p = getCurrentPuzzle();
      dom.roomDot.style.background = "#ffd65c";
      dom.roomDot.style.boxShadow = "0 0 8px #ffd65c";
      dom.roomLabel.textContent = `选关 (${save.clearedEndgames.length}/${R.ENDGAME_PUZZLES.length})`;
      dom.endgameHudTitle.textContent = `残局第 ${p.id} 关 · ${p.title}`;
      dom.endgameHudDiff.textContent = p.difficulty;
      dom.cardCounterBar.classList.add("hidden");
    } else {
      const room = getCurrentRoom();
      dom.roomDot.style.background = room.color;
      dom.roomDot.style.boxShadow = `0 0 8px ${room.color}`;
      dom.roomLabel.textContent = `${room.name} · ${room.baseStake}`;
      if (dom.hudStake) dom.hudStake.textContent = formatNum(room.baseStake);
      dom.cardCounterBar.classList.toggle("hidden", !save.showCounter || state.phase === "idle");
    }

    dom.btnToggleCounter.classList.toggle("active", Boolean(save.showCounter));
    dom.btnAutoPlay.classList.toggle("active", state.autoPlay);

    document.body.dataset.skin = save.skin || "happy";
    const themeColors = { happy: "#1469ad", emerald: "#0d5c3e", mahogany: "#5e141f" };
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute("content", themeColors[save.skin] || "#1469ad");

    dom.setSound.checked = hubPrefs.soundEnabled;
    dom.setHaptic.checked = hubPrefs.hapticEnabled;
    dom.setAutorotate.checked = save.autoRotate !== false;
    dom.setFast.checked = Boolean(save.fastPace);
    dom.setShake.checked = save.shakeEnabled !== false;
  }

  function renderKitty(revealed) {
    dom.kittyCards.innerHTML = "";
    if (!revealed || state.kitty.length !== 3) {
      for (let i = 0; i < 3; i++) {
        const b = document.createElement("div");
        b.className = "mini-card-back";
        dom.kittyCards.appendChild(b);
      }
      dom.kittyTag.classList.add("hidden");
      return;
    }
    for (const c of state.kitty) {
      const div = document.createElement("div");
      div.className = `kitty-card-face${c.isRed ? " red" : ""}`;
      if (c.rank >= 16) {
        div.innerHTML = `<span class="k-joker">${c.rank === 17 ? "大" : "小"}</span><span class="k-joker">王</span>`;
      } else {
        const rankCls = c.rank === 10 ? "k-rank rank-10" : "k-rank";
        div.innerHTML = `<span class="${rankCls}">${c.label}</span><span class="k-suit">${SUIT_SVG[c.suit] || ""}</span>`;
      }
      dom.kittyCards.appendChild(div);
    }
    if (state.kittyMult > 1) {
      dom.kittyTag.textContent = state.kittyEval.label;
      dom.kittyTag.classList.remove("hidden");
    } else {
      dom.kittyTag.classList.add("hidden");
    }
  }

  function renderCardCounter() {
    if (state.mode === "endgame" || !save.showCounter || state.phase === "idle") {
      dom.cardCounterBar.classList.add("hidden");
      return;
    }
    dom.cardCounterBar.classList.remove("hidden");
    const remain = new Map();
    for (const r of R.COUNTER_RANKS) {
      remain.set(r, r >= 16 ? 1 : 4);
    }
    for (const c of state.hands[0]) {
      remain.set(c.rank, Math.max(0, (remain.get(c.rank) || 0) - 1));
    }
    for (const c of state.seenCards) {
      remain.set(c.rank, Math.max(0, (remain.get(c.rank) || 0) - 1));
    }

    dom.counterGrid.innerHTML = "";
    for (const r of R.COUNTER_RANKS) {
      const n = remain.get(r) || 0;
      const cell = document.createElement("div");
      cell.className =
        "counter-cell" +
        (r === 17 ? " joker-big" : r === 16 ? " joker-small" : "") +
        (n === 0 ? " zero" : n === 4 ? " hot" : "");
      const lbl = r === 17 ? "大" : r === 16 ? "小" : R.RANK_LABEL[r];
      cell.innerHTML = `<span class="c-rank">${lbl}</span><span class="c-num">${n}</span>`;
      dom.counterGrid.appendChild(cell);
    }
  }

  function renderSeats() {
    for (let s = 0; s < 3; s++) {
      const isLandlord = state.landlordSeat === s;
      dom.avatars[s].classList.toggle("is-landlord", isLandlord);
      dom.avatars[s].classList.toggle(
        "active-turn",
        (state.phase === "play" || state.phase === "bid") && state.currentSeat === s
      );
      if (state.landlordSeat >= 0 && state.mode !== "endgame") {
        dom.roles[s].classList.remove("hidden");
        dom.roles[s].textContent = isLandlord ? "地主" : "农民";
        dom.roles[s].classList.toggle("farmer", !isLandlord);
        if (dom.hats[s]) {
          const hatType = isLandlord ? "landlord" : "farmer";
          if (dom.hats[s].dataset.hat !== hatType || dom.hats[s].classList.contains("hidden")) {
            dom.hats[s].dataset.hat = hatType;
            dom.hats[s].innerHTML = isLandlord ? LANDLORD_HAT_SVG : FARMER_HAT_SVG;
            dom.hats[s].classList.remove("hidden");
          }
        }
      } else {
        dom.roles[s].classList.add("hidden");
        if (dom.hats[s]) {
          dom.hats[s].classList.add("hidden");
          dom.hats[s].dataset.hat = "";
        }
      }
      if (state.doubles[s] > 1 && state.mode !== "endgame") {
        dom.doubles[s].textContent = state.doubles[s] >= 4 ? "超级×4" : "加倍×2";
        dom.doubles[s].classList.remove("hidden");
      } else {
        dom.doubles[s].classList.add("hidden");
      }
      if (s > 0 && dom.counts[s]) {
        const cnt = state.hands[s].length;
        const hideCount = state.phase === "idle" || state.mode === "endgame";
        dom.countPills[s].classList.toggle("hidden", hideCount);
        const isAlarm = !hideCount && state.phase === "play" && cnt > 0 && cnt <= 2;
        dom.counts[s].textContent = String(cnt);
        dom.countPills[s].classList.toggle("alarm", isAlarm);
        if (dom.sirens[s]) dom.sirens[s].classList.toggle("hidden", !isAlarm);
      }
    }
    dom.open0.classList.toggle("hidden", state.openMult <= 1);

    if (state.mode === "endgame" && state.phase !== "idle") {
      renderEndgameOpponent();
    }
  }

  function renderEndgameOpponent() {
    const p = getCurrentPuzzle();
    dom.endgameOppTip.textContent = p.tip;
    dom.endgameOppCards.innerHTML = "";
    for (const c of state.hands[1]) {
      dom.endgameOppCards.appendChild(createCardEl(c, { mini: true }));
    }
  }

  function renderHand(animateDeal) {
    dom.handRow.innerHTML = "";
    const cards = state.hands[0];
    const isLandlord = state.landlordSeat === 0 && state.mode !== "endgame";
    cards.forEach((c, idx) => {
      const el = createCardEl(c, {
        idx,
        selected: state.selectedIds.has(c.id),
        isLandlordRibbon: isLandlord && idx === cards.length - 1,
        dealDelay: animateDeal ? idx * 18 : undefined,
      });
      dom.handRow.appendChild(el);
    });
    updateHandCardOverlap();
    updatePlaySelectionState();
  }

  function renderPlayedZone(seat, cards, isPass) {
    const targetEl =
      state.mode === "endgame" && seat === 1 ? dom.playedEndgameOpp : dom.played[seat];
    if (!targetEl) return;
    targetEl.innerHTML = "";
    if (isPass) {
      const stamp = document.createElement("div");
      stamp.className = "pass-stamp";
      stamp.textContent = "不出";
      targetEl.appendChild(stamp);
      return;
    }
    if (!cards || cards.length === 0) return;
    const isLd = state.mode !== "endgame" && seat === state.landlordSeat;
    cards.forEach((c, idx) => {
      targetEl.appendChild(
        createCardEl(c, {
          mini: true,
          isLandlordRibbon: isLd && idx === cards.length - 1,
        })
      );
    });
  }

  function clearAllPlayedZones() {
    dom.played[0].innerHTML = "";
    dom.played[1].innerHTML = "";
    dom.played[2].innerHTML = "";
    dom.playedEndgameOpp.innerHTML = "";
  }

  function showBubble(seat, text, accent) {
    if (state.mode === "endgame") return;
    const el = dom.bubbles[seat];
    if (!el) return;
    el.textContent = text;
    el.classList.toggle("accent", Boolean(accent));
    el.classList.remove("hidden");
  }

  function hideAllBubbles() {
    [0, 1, 2].forEach((s) => dom.bubbles[s] && dom.bubbles[s].classList.add("hidden"));
  }

  function updateActionDock() {
    dom.actIdle.classList.add("hidden");
    dom.actBid.classList.add("hidden");
    dom.actDouble.classList.add("hidden");
    dom.actPlay.classList.add("hidden");
    dom.autoBanner.classList.add("hidden");

    if (state.phase === "idle") {
      dom.actIdle.classList.remove("hidden");
      dom.btnStartMatch.textContent =
        state.mode === "endgame" ? `挑战第 ${state.endgameLevel} 关` : "开始游戏";
      return;
    }
    if (state.phase === "over") return;

    if (state.autoPlay && state.mode !== "endgame") {
      dom.autoBanner.classList.remove("hidden");
      return;
    }

    if (state.phase === "bid" && state.currentSeat === 0) {
      const isRob = state.callerSeat >= 0;
      dom.btnBidNo.textContent = isRob ? "不抢" : "不叫";
      dom.btnBidYes.textContent = isRob ? "抢地主 ×2" : "叫地主";
      dom.actBid.classList.remove("hidden");
      return;
    }

    if (state.phase === "double") {
      dom.actDouble.classList.remove("hidden");
      return;
    }

    if (state.phase === "play" && state.currentSeat === 0) {
      const isLead = !state.lastPlayHand || state.lastPlaySeat === 0;
      dom.btnPass.disabled = isLead;
      dom.actPlay.classList.remove("hidden");
      dom.clock0Play.classList.toggle("hidden", state.mode === "endgame");
      updatePlaySelectionState();
    }
  }

  function getActiveTargetHand() {
    if (!state.lastPlayHand || state.lastPlaySeat === state.currentSeat) return null;
    return state.lastPlayHand;
  }

  function updatePlaySelectionState() {
    if (state.phase !== "play" || state.currentSeat !== 0) {
      dom.selectionBadge.classList.add("hidden");
      return;
    }
    const selectedCards = state.hands[0].filter((c) => state.selectedIds.has(c.id));
    if (selectedCards.length === 0) {
      dom.btnPlayCards.disabled = true;
      dom.selectionBadge.classList.add("hidden");
      return;
    }
    const handInfo = R.identifyHand(selectedCards);
    const target = getActiveTargetHand();
    if (!handInfo) {
      dom.btnPlayCards.disabled = true;
      dom.selectionBadge.textContent = "牌型不合法";
      dom.selectionBadge.classList.add("invalid");
      dom.selectionBadge.classList.remove("hidden");
      return;
    }
    if (target && !R.canBeat(handInfo, target)) {
      dom.btnPlayCards.disabled = true;
      dom.selectionBadge.textContent = `${handInfo.label} · 压不过上家`;
      dom.selectionBadge.classList.add("invalid");
      dom.selectionBadge.classList.remove("hidden");
      return;
    }
    dom.btnPlayCards.disabled = false;
    dom.selectionBadge.textContent = `${handInfo.label} ✓`;
    dom.selectionBadge.classList.remove("invalid");
    dom.selectionBadge.classList.remove("hidden");
  }

  /* ============================================================
     计时器与节奏控制
     ============================================================ */
  function clearTimers() {
    clearInterval(state.turnTimer);
    clearTimeout(state.aiTimer);
    state.turnTimer = null;
    state.aiTimer = null;
    [1, 2].forEach((s) => dom.clocks[s] && dom.clocks[s].classList.add("hidden"));
  }

  function aiDelay(baseMs) {
    return save.fastPace ? Math.round(baseMs * 0.52) : baseMs;
  }

  function startTurnClock(seat, seconds, clockEl, onTimeout) {
    clearInterval(state.turnTimer);
    state.turnSeconds = seconds;
    [1, 2].forEach((s) => dom.clocks[s] && dom.clocks[s].classList.add("hidden"));

    const activeClock = clockEl || dom.clocks[seat];
    if (activeClock) {
      setClockValue(activeClock, seconds);
      activeClock.classList.remove("hidden", "urgent");
    }

    const tok = state.matchToken;
    state.turnTimer = setInterval(() => {
      if (tok !== state.matchToken) {
        clearInterval(state.turnTimer);
        return;
      }
      state.turnSeconds -= 1;
      if (activeClock) {
        setClockValue(activeClock, Math.max(0, state.turnSeconds));
        activeClock.classList.toggle("urgent", state.turnSeconds <= 5);
      }
      if (state.turnSeconds > 0 && state.turnSeconds <= 5) {
        sfx.clockTick(state.turnSeconds <= 3);
      }
      if (state.turnSeconds <= 0) {
        clearInterval(state.turnTimer);
        if (onTimeout) onTimeout();
      }
    }, 1000);
  }

  /* ============================================================
     开局流程：经典 / 不洗牌 / 残局闯关
     ============================================================ */
  function checkReliefIfBroke() {
    if (state.mode === "endgame") return true;
    const room = getCurrentRoom();
    if (save.beans < 1000) {
      const today = new Date().toISOString().slice(0, 10);
      save.beans += 5000;
      save.lastReliefDate = today;
      persistSave();
      syncProfileAndHud();
      showToast("🎁 欢乐豆不足，已免费发放 5,000 救济豆！");
      return true;
    }
    if (save.beans < room.minBeans) {
      showToast(`${room.name}需至少 ${formatNum(room.minBeans)} 豆，已自动切换合适场次`);
      state.roomId = save.beans >= 3000 ? "advanced" : "novice";
      save.roomId = state.roomId;
      persistSave();
      syncProfileAndHud();
    }
    return true;
  }

  function startMatch(opts) {
    const o = opts || {};
    sfx.unlock();
    clearTimers();
    closeModal();
    state.matchToken += 1;
    state.selectedIds.clear();
    state.hintCache = [];
    state.hintIndex = 0;
    state.autoPlay = false;
    state.lastPlaySeat = -1;
    state.lastPlayHand = null;
    state.passStreak = 0;
    state.playCounts = [0, 0, 0];
    state.seenCards = [];
    state.landlordSeat = -1;
    state.robMult = 1;
    state.openMult = o.openStart ? 5 : 1;
    state.kittyMult = 1;
    state.bombMult = 1;
    state.springMult = 1;
    state.doubles = [1, 1, 1];
    state.playerBombsPlayed = 0;
    state.playerRocketPlayed = false;
    if (!o.isRedeal) state.redealCount = 0;

    clearAllPlayedZones();
    hideAllBubbles();
    dom.centerToast.classList.add("hidden");

    if (state.mode === "endgame") {
      startEndgameLevel(state.endgameLevel);
      return;
    }

    checkReliefIfBroke();

    const dealt = state.mode === "no_shuffle" ? R.dealNoShuffle() : R.dealClassic();
    state.hands = dealt.hands;
    state.kitty = dealt.kitty;
    state.kittyEval = R.evaluateKitty(state.kitty);

    sfx.dealBurst();
    renderKitty(false);
    state.phase = "bid";
    state.bidStarter = Math.floor(Math.random() * 3);
    state.currentSeat = state.bidStarter;
    state.bidStep = 0;
    state.callerSeat = -1;
    state.lastRobSeat = -1;
    state.robQueue = [];

    syncProfileAndHud();
    renderSeats();
    renderHand(true);
    renderCardCounter();

    if (o.openStart) {
      showToast("明牌开局！总倍数 ×5");
      bumpMultiplierUI();
    }

    processBidTurn();
  }

  function startEndgameLevel(levelId) {
    state.endgameLevel = levelId;
    save.endgameLevel = levelId;
    persistSave();
    const puzzle = getCurrentPuzzle();
    const built = R.buildEndgameHands(puzzle);
    state.hands = [built.player, built.opponent, []];
    state.kitty = [];
    state.landlordSeat = 0;
    state.phase = "play";
    state.currentSeat = 0;

    sfx.dealBurst();
    syncProfileAndHud();
    renderSeats();
    renderHand(true);
    updateActionDock();
    showToast(`残局第 ${puzzle.id} 关：${puzzle.title}（你先手）`);
  }

  /* ============================================================
     叫地主 / 抢地主状态机
     ============================================================ */
  function processBidTurn() {
    const seat = state.currentSeat;
    renderSeats();
    updateActionDock();
    const tok = state.matchToken;

    if (seat === 0) {
      startTurnClock(0, 15, dom.clock0Bid, () => {
        handleBidDecision(0, false);
      });
    } else {
      startTurnClock(seat, 15, dom.clocks[seat], null);
      state.aiTimer = setTimeout(() => {
        if (tok !== state.matchToken) return;
        const isRob = state.callerSeat >= 0;
        const robCount = Math.round(Math.log2(state.robMult));
        const yes = AI.decideBid(state.hands[seat], isRob, robCount, state.mode);
        handleBidDecision(seat, yes);
      }, aiDelay(780));
    }
  }

  function handleBidDecision(seat, accepted) {
    if (state.phase !== "bid" || state.currentSeat !== seat) return;
    clearTimers();
    sfx.bid(accepted);

    const isRobPhase = state.callerSeat >= 0;
    if (!isRobPhase) {
      showBubble(seat, accepted ? "叫地主！" : "不叫", accepted);

      if (accepted) {
        state.callerSeat = seat;
        state.lastRobSeat = seat;
        state.robQueue = [(seat + 1) % 3, (seat + 2) % 3];
        state.currentSeat = state.robQueue.shift();
        processBidTurn();
        return;
      }

      state.bidStep += 1;
      if (state.bidStep >= 3) {
        if (state.redealCount < 2) {
          state.redealCount += 1;
          showToast("无人叫地主，重新发牌！");
          const tok = state.matchToken;
          state.aiTimer = setTimeout(() => {
            if (tok === state.matchToken) startMatch({ isRedeal: true, openStart: state.openMult > 1 });
          }, 950);
          return;
        }
        finalizeLandlord(state.bidStarter);
        return;
      }
      state.currentSeat = (seat + 1) % 3;
      processBidTurn();
      return;
    }

    showBubble(seat, accepted ? "抢地主！×2" : "不抢", accepted);

    if (accepted) {
      state.robMult *= 2;
      state.lastRobSeat = seat;
      bumpMultiplierUI();
    }

    if (state.robQueue.length > 0) {
      state.currentSeat = state.robQueue.shift();
      processBidTurn();
      return;
    }

    if (seat !== state.callerSeat && state.lastRobSeat !== state.callerSeat) {
      state.currentSeat = state.callerSeat;
      processBidTurn();
      return;
    }

    finalizeLandlord(state.lastRobSeat);
  }

  function finalizeLandlord(seat) {
    clearTimers();
    state.landlordSeat = seat;
    state.hands[seat] = R.sortCards(state.hands[seat].concat(state.kitty));
    state.kittyMult = state.kittyEval.multiplier;
    sfx.flipKitty();
    renderKitty(true);
    bumpMultiplierUI();
    renderSeats();
    renderHand();
    renderCardCounter();

    const who = seat === 0 ? "你" : AI_PROFILES[seat].name;
    if (state.kittyMult > 1) {
      showFxBanner("", state.kittyEval.label, `${who}成为地主！`, "kitty", false);
    } else {
      showToast(`${who}成为地主！`);
    }

    state.phase = "double";
    hideAllBubbles();
    updateActionDock();

    const tok = state.matchToken;
    [1, 2].forEach((aiSeat, idx) => {
      setTimeout(() => {
        if (tok !== state.matchToken || state.phase !== "double") return;
        const m = AI.decideDouble(state.hands[aiSeat], aiSeat === state.landlordSeat, state.mode);
        state.doubles[aiSeat] = m;
        showBubble(aiSeat, m >= 4 ? "超级加倍 ×4！" : m === 2 ? "加倍 ×2！" : "不加倍", m > 1);
        renderSeats();
      }, aiDelay(320 + idx * 240));
    });

    startTurnClock(0, 10, dom.clock0Double, () => {
      handlePlayerDouble(1);
    });
  }

  function handlePlayerDouble(mult) {
    if (state.phase !== "double") return;
    clearTimers();
    state.doubles[0] = mult;
    if (mult > 1) {
      sfx.doubleUp(mult);
      showBubble(0, mult >= 4 ? "超级加倍！" : "加倍！", true);
    } else {
      sfx.click();
      showBubble(0, "不加倍", false);
    }
    [1, 2].forEach((aiSeat) => {
      if (state.doubles[aiSeat] === 1) {
        state.doubles[aiSeat] = AI.decideDouble(
          state.hands[aiSeat],
          aiSeat === state.landlordSeat,
          state.mode
        );
      }
    });
    bumpMultiplierUI();
    renderSeats();

    state.phase = "play";
    state.currentSeat = state.landlordSeat;
    state.lastPlaySeat = state.landlordSeat;
    state.lastPlayHand = null;
    state.passStreak = 0;

    const tok = state.matchToken;
    state.aiTimer = setTimeout(() => {
      if (tok !== state.matchToken) return;
      hideAllBubbles();
      processPlayTurn();
    }, aiDelay(520));
  }

  /* ============================================================
     出牌循环
     ============================================================ */
  function processPlayTurn() {
    if (state.phase !== "play") return;
    const seat = state.currentSeat;
    const isLead = !state.lastPlayHand || state.lastPlaySeat === seat;

    if (isLead) {
      state.lastPlayHand = null;
      clearAllPlayedZones();
    } else {
      renderPlayedZone(seat, null, false);
    }

    state.hintCache = [];
    state.hintIndex = 0;
    renderSeats();
    updateActionDock();

    const tok = state.matchToken;

    if (seat === 0) {
      if (state.autoPlay && state.mode !== "endgame") {
        state.aiTimer = setTimeout(() => {
          if (tok !== state.matchToken) return;
          executeAutoPlayForPlayer();
        }, aiDelay(500));
        return;
      }

      if (!isLead) {
        const beats = R.findBeatingPlays(state.hands[0], state.lastPlayHand);
        if (beats.length === 0) {
          dom.centerToast.textContent = "没有牌大过上家";
          dom.centerToast.classList.remove("hidden");
          dom.btnPass.textContent = "要不起";
        } else {
          dom.centerToast.classList.add("hidden");
          dom.btnPass.textContent = "不出";
        }
      } else {
        dom.centerToast.classList.add("hidden");
        dom.btnPass.textContent = "不出";
      }

      if (state.mode !== "endgame") {
        startTurnClock(0, 20, dom.clock0Play, () => {
          state.autoPlay = true;
          syncProfileAndHud();
          updateActionDock();
          executeAutoPlayForPlayer();
        });
      } else {
        dom.clock0Play.classList.add("hidden");
      }
      return;
    }

    if (state.mode !== "endgame") {
      startTurnClock(seat, 15, dom.clocks[seat], null);
    }
    state.aiTimer = setTimeout(() => {
      if (tok !== state.matchToken) return;
      if (state.mode === "endgame") {
        const target = isLead ? null : state.lastPlayHand;
        const res = AI.solveEndgame(1, state.hands[0], state.hands[1], target, 90000);
        if (res.bestMove) {
          commitPlay(1, res.bestMove.cards, res.bestMove);
        } else {
          commitPass(1);
        }
      } else {
        const chosen = AI.decidePlay({
          seat,
          landlordSeat: state.landlordSeat,
          handsCount: [state.hands[0].length, state.hands[1].length, state.hands[2].length],
          myCards: state.hands[seat],
          targetHand: isLead ? null : state.lastPlayHand,
          lastPlaySeat: state.lastPlaySeat,
        });
        if (chosen && chosen.length > 0) {
          const info = R.identifyHand(chosen);
          if (info && (isLead || R.canBeat(info, state.lastPlayHand))) {
            commitPlay(seat, info.cards, info);
            return;
          }
        }
        commitPass(seat);
      }
    }, aiDelay(state.mode === "endgame" ? 620 : 840));
  }

  function executeAutoPlayForPlayer() {
    const isLead = !state.lastPlayHand || state.lastPlaySeat === 0;
    const chosen = AI.decidePlay({
      seat: 0,
      landlordSeat: state.landlordSeat,
      handsCount: [state.hands[0].length, state.hands[1].length, state.hands[2].length],
      myCards: state.hands[0],
      targetHand: isLead ? null : state.lastPlayHand,
      lastPlaySeat: state.lastPlaySeat,
    });
    if (chosen && chosen.length > 0) {
      const info = R.identifyHand(chosen);
      if (info && (isLead || R.canBeat(info, state.lastPlayHand))) {
        commitPlay(0, info.cards, info);
        return;
      }
    }
    if (!isLead) {
      commitPass(0);
    } else {
      const last = state.hands[0][state.hands[0].length - 1];
      commitPlay(0, [last], R.identifyHand([last]));
    }
  }

  function commitPlay(seat, cards, handInfo) {
    clearTimers();
    dom.centerToast.classList.add("hidden");
    const playedIds = new Set(cards.map((c) => c.id));
    state.hands[seat] = state.hands[seat].filter((c) => !playedIds.has(c.id));
    state.seenCards.push(...cards);
    state.playCounts[seat] += 1;
    state.lastPlaySeat = seat;
    state.lastPlayHand = handInfo;
    state.passStreak = 0;

    if (seat === 0) {
      state.selectedIds.clear();
    }

    renderPlayedZone(seat, handInfo.cards, false);
    sfx.playHand(handInfo.type);

    if (handInfo.type === R.HAND_TYPE.ROCKET) {
      state.bombMult *= 2;
      if (seat === 0) {
        state.playerBombsPlayed += 1;
        state.playerRocketPlayed = true;
      }
      bumpMultiplierUI();
    } else if (handInfo.type === R.HAND_TYPE.BOMB) {
      state.bombMult *= 2;
      if (seat === 0) state.playerBombsPlayed += 1;
      bumpMultiplierUI();
    }

    const specialFx = getSpecialHandFx(handInfo);
    if (specialFx) {
      showFxBanner("", specialFx.title, specialFx.sub, specialFx.kind, specialFx.shake);
    }

    const remCount = state.hands[seat].length;
    if (remCount === 1 || remCount === 2) {
      sfx.alarm();
      if (seat > 0 && state.mode !== "endgame") {
        showBubble(seat, remCount === 1 ? "我就剩1张牌啦！" : "只剩2张牌了！", true);
      }
    }

    renderSeats();
    renderHand();
    renderCardCounter();

    if (remCount === 0) {
      finishMatch(seat);
      return;
    }

    state.currentSeat = state.mode === "endgame" ? 1 - seat : (seat + 1) % 3;
    processPlayTurn();
  }

  function commitPass(seat) {
    clearTimers();
    dom.centerToast.classList.add("hidden");
    sfx.pass();
    if (seat === 0) state.selectedIds.clear();
    renderPlayedZone(seat, null, true);
    renderHand();

    if (state.mode === "endgame") {
      state.lastPlayHand = null;
      state.lastPlaySeat = 1 - seat;
      state.currentSeat = 1 - seat;
      processPlayTurn();
      return;
    }

    state.passStreak += 1;
    if (state.passStreak >= 2) {
      state.lastPlayHand = null;
      state.passStreak = 0;
    }
    state.currentSeat = (seat + 1) % 3;
    processPlayTurn();
  }

  /* ============================================================
     结算、春天/反春、成就与存档更新
     ============================================================ */
  function finishMatch(winnerSeat) {
    clearTimers();
    state.phase = "over";
    updateActionDock();

    if (state.mode === "endgame") {
      const playerWon = winnerSeat === 0;
      const puzzle = getCurrentPuzzle();
      let beansDelta = 0;
      let expDelta = 0;
      const newlyUnlocked = [];

      if (playerWon) {
        sfx.win();
        spawnParticles("spring");
        const firstClear = !save.clearedEndgames.includes(puzzle.id);
        if (firstClear) {
          save.clearedEndgames.push(puzzle.id);
          beansDelta = 500;
          expDelta = 40;
          save.beans += beansDelta;
          save.exp += expDelta;
        } else {
          beansDelta = 100;
          expDelta = 10;
          save.beans += beansDelta;
          save.exp += expDelta;
        }
        if (save.clearedEndgames.length >= 5) {
          unlockAchievement("endgame_clear_5", newlyUnlocked);
        }
        persistSave();
      } else {
        sfx.lose();
      }

      syncProfileAndHud();
      renderEndgameResultModal(playerWon, puzzle, beansDelta, expDelta, newlyUnlocked);
      return;
    }

    const landlordWon = winnerSeat === state.landlordSeat;
    const playerIsLandlord = state.landlordSeat === 0;
    const playerWon = landlordWon === playerIsLandlord;

    let springType = "";
    const farmers = [0, 1, 2].filter((s) => s !== state.landlordSeat);
    if (landlordWon && state.playCounts[farmers[0]] === 0 && state.playCounts[farmers[1]] === 0) {
      state.springMult = 2;
      springType = "春天";
    } else if (!landlordWon && state.playCounts[state.landlordSeat] <= 1) {
      state.springMult = 2;
      springType = "反春";
    }

    if (springType) {
      bumpMultiplierUI();
      showFxBanner("", `${springType}！`, "总倍数 ×2", "spring", false);
    }

    const room = getCurrentRoom();
    const baseMult = getTableBaseMultiplier();
    const ldDouble = state.doubles[state.landlordSeat];
    let beansDelta = 0;

    if (playerIsLandlord) {
      const fDoubleSum = state.doubles[farmers[0]] + state.doubles[farmers[1]];
      const gross = room.baseStake * baseMult * ldDouble * fDoubleSum;
      beansDelta = playerWon ? gross : -gross;
    } else {
      const gross = room.baseStake * baseMult * ldDouble * state.doubles[0];
      beansDelta = playerWon ? gross : -gross;
    }

    if (beansDelta < 0 && save.beans + beansDelta < 0) {
      beansDelta = -save.beans;
    }

    const totalPlayerMult = baseMult * state.doubles[0];
    const expDelta = playerWon ? 25 + Math.min(35, Math.floor(Math.log2(totalPlayerMult + 1) * 6)) : 8;

    save.beans = Math.max(0, save.beans + beansDelta);
    save.exp += expDelta;
    save.gamesPlayed += 1;
    if (playerWon) {
      save.wins += 1;
      save.winStreak += 1;
      save.bestStreak = Math.max(save.bestStreak, save.winStreak);
    } else {
      save.winStreak = 0;
    }
    save.maxMultiplier = Math.max(save.maxMultiplier, totalPlayerMult);

    const newlyUnlocked = [];
    if (playerWon) unlockAchievement("first_win", newlyUnlocked);
    if (state.playerBombsPlayed >= 2) unlockAchievement("bomb_master", newlyUnlocked);
    if (state.playerRocketPlayed) unlockAchievement("rocket_boom", newlyUnlocked);
    if (springType && playerWon) unlockAchievement("spring_king", newlyUnlocked);
    if (totalPlayerMult >= 32) unlockAchievement("high_mult", newlyUnlocked);
    if (save.bestStreak >= 3) unlockAchievement("win_streak_3", newlyUnlocked);
    if (playerWon && state.mode === "no_shuffle") unlockAchievement("no_shuffle_win", newlyUnlocked);

    persistSave();
    syncProfileAndHud();

    if (playerWon) {
      sfx.win();
      spawnParticles("spring");
    } else {
      sfx.lose();
    }

    const tok = state.matchToken;
    setTimeout(() => {
      if (tok !== state.matchToken) return;
      renderClassicResultModal({
        playerWon,
        landlordWon,
        playerIsLandlord,
        springType,
        room,
        baseMult,
        totalPlayerMult,
        beansDelta,
        expDelta,
        newlyUnlocked,
      });
    }, springType ? 1200 : 650);
  }

  function unlockAchievement(id, collector) {
    if (!save.achievements.includes(id)) {
      save.achievements.push(id);
      const meta = R.ACHIEVEMENTS.find((a) => a.id === id);
      if (meta && collector) collector.push(meta);
    }
  }

  function renderClassicResultModal(info) {
    dom.modals.result.classList.remove("endgame-result");
    dom.resultHeader.classList.toggle("lose", !info.playerWon);
    dom.resultIcon.innerHTML = info.playerWon ? CROWN_SVG : LOSE_ICON_SVG;
    dom.resultTitle.textContent = info.playerWon ? "大获全胜" : "惜败一局";
    dom.resultSub.textContent = `${info.landlordWon ? "地主方" : "农民方"}获胜 · ${info.room.name}`;

    const badges = [];
    if (info.springType) badges.push(`${info.springType} ×2`);
    if (state.bombMult > 1) badges.push(`炸弹翻倍 ×${state.bombMult}`);
    if (state.kittyMult > 1) badges.push(`${state.kittyEval.label}`);
    if (state.openMult > 1) badges.push(`明牌 ×${state.openMult}`);
    for (const ach of info.newlyUnlocked) {
      badges.push(`解锁成就：${ach.title}`);
    }
    dom.resultBadges.innerHTML = badges.map((b) => `<span class="res-badge">${b}</span>`).join("");

    if (dom.resultPlayers) {
      const ldSeat = state.landlordSeat;
      const ldDouble = state.doubles[ldSeat] || 1;
      const farmers = [0, 1, 2].filter((s) => s !== ldSeat);
      const seatOrder = [ldSeat, ...farmers];
      const fDoubleSum = (state.doubles[farmers[0]] || 1) + (state.doubles[farmers[1]] || 1);
      dom.resultPlayers.innerHTML = seatOrder
        .map((s) => {
          const isLd = s === ldSeat;
          const sMult = isLd
            ? info.baseMult * ldDouble * fDoubleSum
            : info.baseMult * ldDouble * (state.doubles[s] || 1);
          const rawDelta = info.room.baseStake * sMult;
          const seatWon = isLd ? info.landlordWon : !info.landlordWon;
          const sDelta = s === 0 ? info.beansDelta : seatWon ? rawDelta : -rawDelta;
          const displayName = s === 0 ? `${hubPrefs.nickname || "大鱼"} (我)` : AI_PROFILES[s].name;
          return (
            `<div class="rp-row${s === 0 ? " is-self" : ""}">` +
            `<span class="rp-role${isLd ? "" : " farmer"}">${isLd ? "地主" : "农民"}</span>` +
            `<span class="rp-name">${displayName}</span>` +
            `<span class="rp-mult">×${sMult}</span>` +
            `<span class="rp-delta${sDelta < 0 ? " neg" : ""}">${sDelta >= 0 ? "+" : ""}${formatNum(sDelta)}</span>` +
            `</div>`
          );
        })
        .join("");
    }

    dom.resultLedger.innerHTML = [
      ["场次底分", formatNum(info.room.baseStake)],
      ["叫抢倍数", `×${state.robMult}`],
      ["底牌/明牌", `×${state.kittyMult * state.openMult}`],
      ["炸弹/春天", `×${state.bombMult * state.springMult}`],
      ["你的加倍", `×${state.doubles[0]}`],
      ["结算总倍数", `×${info.totalPlayerMult}`],
    ]
      .map(([k, v]) => `<div class="ledger-item"><span>${k}</span><strong>${v}</strong></div>`)
      .join("");

    dom.resultBeansDelta.textContent = `${info.beansDelta >= 0 ? "+" : ""}${formatNum(info.beansDelta)}`;
    dom.resultBeansDelta.classList.toggle("neg", info.beansDelta < 0);
    dom.resultExpDelta.textContent = `+${info.expDelta} EXP`;
    dom.btnResultSecondary.textContent = "换场次";
    dom.btnResultPrimary.textContent = "再来一局";
    openModal("result");
  }

  function renderEndgameResultModal(playerWon, puzzle, beansDelta, expDelta, newlyUnlocked) {
    dom.modals.result.classList.add("endgame-result");
    dom.resultHeader.classList.toggle("lose", !playerWon);
    dom.resultIcon.innerHTML = playerWon ? CROWN_SVG : LOSE_ICON_SVG;
    dom.resultTitle.textContent = playerWon ? `第 ${puzzle.id} 关破局成功！` : "差一点就破局了";
    dom.resultSub.textContent = `${puzzle.title} · ${puzzle.difficulty}`;
    if (dom.resultPlayers) dom.resultPlayers.innerHTML = "";

    const badges = newlyUnlocked.map((a) => `解锁成就：${a.title}`);
    if (playerWon) badges.unshift(`✓ 已通关 ${save.clearedEndgames.length}/${R.ENDGAME_PUZZLES.length} 关`);
    dom.resultBadges.innerHTML = badges.map((b) => `<span class="res-badge">${b}</span>`).join("");

    dom.resultLedger.innerHTML = `
      <div class="ledger-item"><span>破局锦囊</span><strong>${puzzle.difficulty}</strong></div>
      <div class="ledger-item"><span>总通关数</span><strong>${save.clearedEndgames.length} / ${R.ENDGAME_PUZZLES.length}</strong></div>
    `;
    dom.resultBeansDelta.textContent = beansDelta > 0 ? `+${formatNum(beansDelta)}` : "0";
    dom.resultBeansDelta.classList.remove("neg");
    dom.resultExpDelta.textContent = expDelta > 0 ? `+${expDelta} EXP` : "0 EXP";
    dom.btnResultSecondary.textContent = "选残局";
    const hasNext = puzzle.id < R.ENDGAME_PUZZLES.length;
    dom.btnResultPrimary.textContent = playerWon && hasNext ? "下一关" : "再试一次";
    openModal("result");
  }

  /* ============================================================
     滑动选牌 + 智能补全顺子/连对交互
     ============================================================ */
  const sweep = {
    active: false,
    pointerId: null,
    startIdx: -1,
    lastIdx: -1,
    moved: false,
  };

  function getCardIdxFromPoint(clientX, clientY) {
    const el = document.elementFromPoint(clientX, clientY);
    if (!el) return -1;
    const cardEl = el.closest(".poker-card[data-idx]");
    if (!cardEl || !dom.handRow.contains(cardEl)) return -1;
    return Number(cardEl.dataset.idx);
  }

  function clearSweepPreview() {
    dom.handRow.querySelectorAll(".sweep-preview").forEach((el) => el.classList.remove("sweep-preview"));
  }

  function markSweepPreview(a, b) {
    clearSweepPreview();
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    const children = dom.handRow.children;
    for (let i = lo; i <= hi; i++) {
      if (children[i]) children[i].classList.add("sweep-preview");
    }
  }

  dom.handRow.addEventListener("pointerdown", (e) => {
    const idx = getCardIdxFromPoint(e.clientX, e.clientY);
    if (idx < 0) return;
    sfx.unlock();
    sweep.active = true;
    sweep.pointerId = e.pointerId;
    sweep.startIdx = idx;
    sweep.lastIdx = idx;
    sweep.moved = false;
    markSweepPreview(idx, idx);
    if (dom.handRow.setPointerCapture) {
      try {
        dom.handRow.setPointerCapture(e.pointerId);
      } catch (_) {}
    }
  });

  dom.handRow.addEventListener("pointermove", (e) => {
    if (!sweep.active) return;
    const idx = getCardIdxFromPoint(e.clientX, e.clientY);
    if (idx < 0 || idx === sweep.lastIdx) return;
    sweep.lastIdx = idx;
    sweep.moved = true;
    markSweepPreview(sweep.startIdx, sweep.lastIdx);
  });

  function finishSweep() {
    if (!sweep.active) return;
    const lo = Math.min(sweep.startIdx, sweep.lastIdx);
    const hi = Math.max(sweep.startIdx, sweep.lastIdx);
    const wasMoved = sweep.moved && hi > lo;
    sweep.active = false;
    clearSweepPreview();

    const cards = state.hands[0];
    const rangeCards = cards.slice(lo, hi + 1);
    if (rangeCards.length === 0) return;

    if (wasMoved && rangeCards.length >= 5) {
      const allAlreadySelected = rangeCards.every((c) => state.selectedIds.has(c.id));
      if (!allAlreadySelected) {
        const target = state.phase === "play" && state.currentSeat === 0 ? getActiveTargetHand() : null;
        const smartIds = R.smartPickFromSweep(rangeCards, target);
        if (smartIds && smartIds.length > 0) {
          state.selectedIds = new Set(smartIds);
          sfx.selectCard(true);
          renderHand();
          const info = R.identifyHand(cards.filter((c) => state.selectedIds.has(c.id)));
          if (info) showToast(`✨ 智能选牌：${info.label}`);
          return;
        }
      }
    }

    let anySelected = false;
    for (const c of rangeCards) {
      if (state.selectedIds.has(c.id)) {
        state.selectedIds.delete(c.id);
      } else {
        state.selectedIds.add(c.id);
        anySelected = true;
      }
    }
    sfx.selectCard(anySelected);
    renderHand();
  }

  dom.handRow.addEventListener("pointerup", finishSweep);
  dom.handRow.addEventListener("pointercancel", finishSweep);

  /* ============================================================
     弹窗管理
     ============================================================ */
  function openModal(name) {
    Object.entries(dom.modals).forEach(([k, el]) => {
      el.classList.toggle("hidden", k !== name);
    });
    dom.modalBackdrop.classList.remove("hidden");
  }

  function closeModal() {
    dom.modalBackdrop.classList.add("hidden");
  }

  function openRoomsOrEndgameModal() {
    const isEndgame = state.mode === "endgame";
    dom.roomsGrid.classList.toggle("hidden", isEndgame);
    dom.endgameGrid.classList.toggle("hidden", !isEndgame);

    if (isEndgame) {
      dom.modalRoomsTitle.textContent = "残局闯关 · 12 关精选";
      dom.modalRoomsSub.textContent = "双方明牌，由你先手；每关均经博弈求解确保存在必胜路线";
      dom.endgameGrid.innerHTML = "";
      for (const p of R.ENDGAME_PUZZLES) {
        const cleared = save.clearedEndgames.includes(p.id);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `eg-card${cleared ? " cleared" : ""}${p.id === state.endgameLevel ? " current" : ""}`;
        btn.innerHTML = `<span class="eg-num">第 ${p.id} 关 ${cleared ? "✓" : ""}</span><span class="eg-title">${p.title}</span><span class="eg-diff">${p.difficulty}</span>`;
        btn.addEventListener("click", () => {
          sfx.click();
          state.endgameLevel = p.id;
          save.endgameLevel = p.id;
          persistSave();
          closeModal();
          startMatch();
        });
        dom.endgameGrid.appendChild(btn);
      }
    } else {
      dom.modalRoomsTitle.textContent = "选择对局场次";
      dom.modalRoomsSub.textContent = "底分越高翻倍越爽，欢乐豆低于 1,000 时免费发放救济金";
      dom.roomsGrid.innerHTML = "";
      for (const room of R.ROOMS) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `room-card${room.id === state.roomId ? " active" : ""}`;
        btn.innerHTML =
          `<span class="rc-badge" style="background:${room.color}">${room.badge}</span>` +
          `<span class="rc-name">${room.name}</span>` +
          `<span class="rc-stake">底分 ${formatNum(room.baseStake)}</span>` +
          `<span class="rc-min">${room.minBeans > 0 ? `准入 ${formatNum(room.minBeans)} 豆` : "无门槛"}</span>`;
        btn.addEventListener("click", () => {
          sfx.click();
          if (save.beans < room.minBeans) {
            showToast(`需要至少 ${formatNum(room.minBeans)} 豆才能进入${room.name}`);
            return;
          }
          state.roomId = room.id;
          save.roomId = room.id;
          persistSave();
          syncProfileAndHud();
          closeModal();
          if (state.phase === "idle" || state.phase === "over") {
            startMatch();
          } else {
            showToast(`已切换为${room.name}，下一局生效`);
          }
        });
        dom.roomsGrid.appendChild(btn);
      }
    }
    openModal("rooms");
  }

  function openStatsModal() {
    const rankInfo = R.getRankInfo(save.exp);
    dom.statsRankIcon.textContent = rankInfo.current.icon;
    dom.statsRankName.textContent = rankInfo.current.name;
    dom.statsRankExp.textContent = rankInfo.next
      ? `${rankInfo.exp} / ${rankInfo.next.minExp} EXP`
      : `${rankInfo.exp} EXP · 已满级`;
    dom.statsRankBar.style.width = `${Math.round(rankInfo.progress * 100)}%`;

    const rate = save.gamesPlayed > 0 ? Math.round((save.wins / save.gamesPlayed) * 100) : 0;
    dom.stGames.textContent = String(save.gamesPlayed);
    dom.stWinrate.textContent = `${rate}%`;
    dom.stStreak.textContent = String(save.bestStreak);
    dom.stMaxmult.textContent = `×${save.maxMultiplier}`;
    dom.stBeans.textContent = formatNum(save.beans);
    dom.stEndgame.textContent = `${save.clearedEndgames.length}/${R.ENDGAME_PUZZLES.length}`;

    dom.achGrid.innerHTML = "";
    for (const a of R.ACHIEVEMENTS) {
      const ok = save.achievements.includes(a.id);
      const div = document.createElement("div");
      div.className = `ach-item${ok ? " unlocked" : ""}`;
      div.innerHTML = `<span class="ach-icon">${a.icon}</span><div class="ach-text"><strong>${a.title}${ok ? " ✓" : ""}</strong><span>${a.desc}</span></div>`;
      dom.achGrid.appendChild(div);
    }
    openModal("stats");
  }

  function openSkinModal() {
    dom.skinGrid.innerHTML = "";
    for (const sk of R.SKINS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `skin-card${sk.id === save.skin ? " active" : ""}`;
      btn.innerHTML =
        `<div class="skin-swatch" style="background:${sk.preview}"></div>` +
        `<strong>${sk.name}</strong><span>${sk.desc}</span>`;
      btn.addEventListener("click", () => {
        sfx.click();
        save.skin = sk.id;
        persistSave();
        syncProfileAndHud();
        openSkinModal();
      });
      dom.skinGrid.appendChild(btn);
    }
    openModal("skin");
  }

  /* ============================================================
     按钮事件绑定
     ============================================================ */
  function bindEvents() {
    dom.modeBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextMode = btn.dataset.mode;
        if (nextMode === state.mode) return;
        sfx.click();
        clearTimers();
        state.matchToken += 1;
        state.mode = nextMode;
        save.mode = nextMode;
        persistSave();
        state.phase = "idle";
        state.hands = [[], [], []];
        state.selectedIds.clear();
        clearAllPlayedZones();
        hideAllBubbles();
        renderKitty(false);
        syncProfileAndHud();
        renderSeats();
        renderHand();
        updateActionDock();
        const modeLabel =
          nextMode === "no_shuffle" ? "不洗牌连炸模式" : nextMode === "endgame" ? "残局闯关模式" : "经典斗地主模式";
        showToast(`已切换至${modeLabel}`);
      });
    });

    dom.btnRoomSelect.addEventListener("click", () => {
      sfx.click();
      openRoomsOrEndgameModal();
    });

    dom.btnBeans.addEventListener("click", () => {
      sfx.click();
      if (save.beans < 1000) {
        save.beans += 5000;
        persistSave();
        syncProfileAndHud();
        showToast("🎁 已免费领取 5,000 救济豆！");
      } else {
        openStatsModal();
      }
    });

    dom.btnToggleCounter.addEventListener("click", () => {
      sfx.click();
      save.showCounter = !save.showCounter;
      persistSave();
      syncProfileAndHud();
      renderCardCounter();
      showToast(save.showCounter ? "已开启免费记牌器" : "已隐藏记牌器");
    });

    dom.btnAutoPlay.addEventListener("click", () => {
      if (state.phase !== "play" || state.mode === "endgame") {
        showToast("出牌阶段才可开启托管");
        return;
      }
      sfx.click();
      state.autoPlay = !state.autoPlay;
      syncProfileAndHud();
      updateActionDock();
      if (state.autoPlay && state.currentSeat === 0) {
        executeAutoPlayForPlayer();
      }
    });

    dom.btnCancelAuto.addEventListener("click", () => {
      sfx.click();
      state.autoPlay = false;
      syncProfileAndHud();
      updateActionDock();
    });

    dom.btnStats.addEventListener("click", () => {
      sfx.click();
      openStatsModal();
    });
    dom.btnSkin.addEventListener("click", () => {
      sfx.click();
      openSkinModal();
    });
    dom.btnHelp.addEventListener("click", () => {
      sfx.click();
      openModal("help");
    });
    dom.btnSettings.addEventListener("click", () => {
      sfx.click();
      syncProfileAndHud();
      openModal("settings");
    });

    dom.btnStartMatch.addEventListener("click", () => startMatch({ openStart: false }));
    dom.btnOpenStart.addEventListener("click", () => startMatch({ openStart: true }));

    dom.btnBidNo.addEventListener("click", () => handleBidDecision(0, false));
    dom.btnBidYes.addEventListener("click", () => handleBidDecision(0, true));

    dom.btnDouble1.addEventListener("click", () => handlePlayerDouble(1));
    dom.btnDouble2.addEventListener("click", () => handlePlayerDouble(2));
    dom.btnDouble4.addEventListener("click", () => handlePlayerDouble(4));

    dom.btnPass.addEventListener("click", () => {
      if (state.phase !== "play" || state.currentSeat !== 0) return;
      const isLead = !state.lastPlayHand || state.lastPlaySeat === 0;
      if (isLead) return;
      commitPass(0);
    });

    dom.btnClearSel.addEventListener("click", () => {
      sfx.click();
      state.selectedIds.clear();
      renderHand();
    });

    dom.btnHint.addEventListener("click", () => {
      if (state.phase !== "play" || state.currentSeat !== 0) return;
      sfx.click();
      const target = getActiveTargetHand();

      if (state.mode === "endgame") {
        const hintKey = JSON.stringify([state.matchToken, state.hands[0].map((card) => card.id), state.hands[1].map((card) => card.id), target]);
        if (!state.endgameHintCache || state.endgameHintCache.key !== hintKey) {
          state.endgameHintCache = { key: hintKey, result: AI.solveEndgame(0, state.hands[0], state.hands[1], target, 90000) };
        }
        const res = state.endgameHintCache.result;
        if (res.canWin && res.bestMove) {
          state.selectedIds = new Set(res.bestMove.cards.map((c) => c.id));
          renderHand();
          showToast(`💡 必胜提示：${res.bestMove.label}`);
        } else if (res.canWin && !res.bestMove) {
          state.selectedIds.clear();
          renderHand();
          showToast("💡 必胜提示：选择「不出」更有利！");
        } else {
          showToast("当前局面已难破局，建议点「重玩本关」重试！");
        }
        return;
      }

      if (state.hintCache.length === 0) {
        state.hintCache = R.findBeatingPlays(state.hands[0], target);
        state.hintIndex = 0;
      }
      if (state.hintCache.length === 0) {
        showToast("没有可压过的牌，请点「不出」");
        return;
      }
      const pick = state.hintCache[state.hintIndex % state.hintCache.length];
      state.hintIndex += 1;
      state.selectedIds = new Set(pick.cards.map((c) => c.id));
      renderHand();
    });

    dom.btnPlayCards.addEventListener("click", () => {
      if (state.phase !== "play" || state.currentSeat !== 0) return;
      const selectedCards = state.hands[0].filter((c) => state.selectedIds.has(c.id));
      const info = R.identifyHand(selectedCards);
      const target = getActiveTargetHand();
      if (!info) {
        showToast("所选牌型不合法");
        return;
      }
      if (target && !R.canBeat(info, target)) {
        showToast("压不过上家的牌");
        return;
      }
      commitPlay(0, info.cards, info);
    });

    dom.btnEndgameRestart.addEventListener("click", () => {
      sfx.click();
      startMatch();
    });

    dom.btnResultPrimary.addEventListener("click", () => {
      sfx.click();
      if (state.mode === "endgame" && dom.btnResultPrimary.textContent === "下一关") {
        state.endgameLevel = Math.min(R.ENDGAME_PUZZLES.length, state.endgameLevel + 1);
        save.endgameLevel = state.endgameLevel;
        persistSave();
      }
      startMatch();
    });

    dom.btnResultSecondary.addEventListener("click", () => {
      sfx.click();
      openRoomsOrEndgameModal();
    });

    if (dom.btnResultClose) {
      dom.btnResultClose.addEventListener("click", () => {
        sfx.click();
        clearTimers();
        state.phase = "idle";
        state.selectedIds.clear();
        clearAllPlayedZones();
        hideAllBubbles();
        renderKitty(false);
        syncProfileAndHud();
        renderSeats();
        renderHand();
        updateActionDock();
        closeModal();
      });
    }

    dom.setSound.addEventListener("change", () => {
      sfx.soundEnabled = dom.setSound.checked;
      saveHubAudioPrefs(dom.setSound.checked, dom.setHaptic.checked);
      showToast(dom.setSound.checked ? "已开启游戏音效" : "已关闭游戏音效");
    });

    dom.setHaptic.addEventListener("change", () => {
      sfx.hapticEnabled = dom.setHaptic.checked;
      saveHubAudioPrefs(dom.setSound.checked, dom.setHaptic.checked);
      showToast(dom.setHaptic.checked ? "已开启震动反馈" : "已关闭震动反馈");
    });

    dom.setAutorotate.addEventListener("change", () => {
      save.autoRotate = dom.setAutorotate.checked;
      persistSave();
      applyStageLayout();
      showToast(save.autoRotate ? "已开启竖屏自动横屏" : "已关闭自动旋转");
    });

    dom.setFast.addEventListener("change", () => {
      save.fastPace = dom.setFast.checked;
      persistSave();
      showToast(save.fastPace ? "已切换为极速节奏" : "已切换为标准节奏");
    });

    dom.setShake.addEventListener("change", () => {
      save.shakeEnabled = dom.setShake.checked;
      persistSave();
    });

    dom.btnClaimRelief.addEventListener("click", () => {
      sfx.click();
      if (save.beans >= 2000) {
        showToast("当前欢乐豆充足（低于 2,000 才可领取救济金）");
        return;
      }
      save.beans += 5000;
      persistSave();
      syncProfileAndHud();
      showToast("🎁 已免费领取 5,000 救济豆！");
    });

    dom.btnResetDdz.addEventListener("click", () => {
      sfx.click();
      localStorage.removeItem(SAVE_KEY);
      save = defaultSave();
      state.mode = "classic";
      state.roomId = "novice";
      state.endgameLevel = 1;
      state.phase = "idle";
      clearTimers();
      clearAllPlayedZones();
      renderKitty(false);
      syncProfileAndHud();
      renderSeats();
      renderHand();
      updateActionDock();
      closeModal();
      showToast("已重置欢乐斗地主本地存档");
    });

    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        sfx.click();
        closeModal();
      });
    });
    dom.modalBackdrop.addEventListener("click", (e) => {
      if (e.target === dom.modalBackdrop && state.phase !== "over") {
        closeModal();
      }
    });

    window.addEventListener("resize", applyStageLayout);
    window.addEventListener("orientationchange", () => setTimeout(applyStageLayout, 120));
    window.addEventListener("pageshow", () => {
      syncProfileAndHud();
      applyStageLayout();
    });
  }

  /* ============================================================
     初始化
     ============================================================ */
  function init() {
    transport.on("noop", () => {});
    hydrateClockSvgs();
    bindEvents();
    syncProfileAndHud();
    renderKitty(false);
    renderSeats();
    updateActionDock();
    applyStageLayout();
  }

  init();
})();
