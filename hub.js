/* ============================================================
   大鱼专属游戏中心 — 大厅逻辑、战绩汇总与可扩展游戏注册表
   ============================================================ */

(function () {
  const TETRIS_SAVE_KEY = "tetris_block_blast_save_v1";
  const DDZ_SAVE_KEY = "doudizhu_save_v1";
  const HUB_PREFS_KEY = "dayu_game_center_prefs_v1";

  const UPCOMING_GAMES = {
    mahjong: {
      id: "mahjong",
      badge: "敬请期待",
      title: "广东麻将",
      desc: "地道广式推倒胡与鸡平胡体验，清脆碰杠手感，还原牌桌氛围。",
      features: [
        "🀄 推倒胡 / 鸡平胡 / 买马番型自由配置",
        "✨ 自动听牌提示 & 一键胡牌结算明细",
        "👥 规划支持局域网与公网好友建房约局",
      ],
    },
  };

  const dom = {
    tabs: Array.from(document.querySelectorAll(".tab-item")),
    views: Array.from(document.querySelectorAll(".tab-view")),
    tabbarPill: document.getElementById("tabbar-pill"),
    btnProfile: document.getElementById("btn-profile"),
    heroTetrisMeta: document.getElementById("hero-tetris-meta"),
    cardDdzMeta: document.getElementById("card-ddz-meta"),
    statsAvatar: document.getElementById("stats-avatar"),
    statsPlayerName: document.getElementById("stats-player-name"),
    statGamesCount: document.getElementById("stat-games-count"),
    statHighestLevel: document.getElementById("stat-highest-level"),
    statBestScore: document.getElementById("stat-best-score"),
    recordTetrisProgress: document.getElementById("record-tetris-progress"),
    recordTetrisBar: document.getElementById("record-tetris-bar"),
    recordTetrisTotal: document.getElementById("record-tetris-total"),
    recordTetrisCombo: document.getElementById("record-tetris-combo"),
    recordDdzProgress: document.getElementById("record-ddz-progress"),
    recordDdzBar: document.getElementById("record-ddz-bar"),
    recordDdzWinrate: document.getElementById("record-ddz-winrate"),
    recordDdzMult: document.getElementById("record-ddz-mult"),
    inputNickname: document.getElementById("input-nickname"),
    btnSaveNick: document.getElementById("btn-save-nick"),
    toggleSound: document.getElementById("hub-toggle-sound"),
    toggleHaptic: document.getElementById("hub-toggle-haptic"),
    btnPwaTip: document.getElementById("btn-pwa-tip"),
    btnClearAll: document.getElementById("btn-clear-all-data"),
    sheetBackdrop: document.getElementById("sheet-backdrop"),
    sheetClose: document.getElementById("sheet-close"),
    sheetBadge: document.getElementById("sheet-badge"),
    sheetTitle: document.getElementById("sheet-title"),
    sheetDesc: document.getElementById("sheet-desc"),
    sheetFeatures: document.getElementById("sheet-features"),
    sheetActionBtn: document.getElementById("sheet-action-btn"),
    toast: document.getElementById("glass-toast"),
  };

  let toastTimer = null;
  let activeSheetKey = null;

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(HUB_PREFS_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return {
        nickname: typeof parsed.nickname === "string" && parsed.nickname.trim() ? parsed.nickname.trim() : "大鱼",
        reserved: parsed.reserved && typeof parsed.reserved === "object" ? parsed.reserved : {},
        soundEnabled: typeof parsed.soundEnabled === "boolean" ? parsed.soundEnabled : null,
        hapticEnabled: typeof parsed.hapticEnabled === "boolean" ? parsed.hapticEnabled : null,
      };
    } catch (_) {
      return { nickname: "大鱼", reserved: {}, soundEnabled: null, hapticEnabled: null };
    }
  }

  function savePrefs(prefs) {
    try {
      localStorage.setItem(HUB_PREFS_KEY, JSON.stringify(prefs));
    } catch (_) {}
  }

  function loadTetrisSave() {
    try {
      const raw = localStorage.getItem(TETRIS_SAVE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function loadDdzSave() {
    try {
      const raw = localStorage.getItem(DDZ_SAVE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function getDdzRankName(exp) {
    const ladder = [
      [0, "短工"],
      [100, "佃户"],
      [260, "贫农"],
      [500, "富农"],
      [850, "小地主"],
      [1350, "大财主"],
      [2000, "牌王"],
      [3000, "斗神"],
    ];
    let name = "短工";
    for (const [minExp, label] of ladder) {
      if ((exp || 0) >= minExp) name = label;
    }
    return name;
  }

  function saveTetrisPatch(patch) {
    try {
      const current = loadTetrisSave() || {};
      localStorage.setItem(TETRIS_SAVE_KEY, JSON.stringify({ ...current, ...patch }));
    } catch (_) {}
  }

  function showToast(msg) {
    dom.toast.textContent = msg;
    dom.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      dom.toast.classList.remove("show");
    }, 2200);
  }

  function switchTab(tabName) {
    const idx = Math.max(
      0,
      dom.tabs.findIndex((t) => t.dataset.tab === tabName)
    );
    dom.tabs.forEach((btn, i) => {
      btn.classList.toggle("active", i === idx);
    });
    dom.views.forEach((view) => {
      view.classList.toggle("active", view.dataset.view === tabName);
    });
    dom.tabbarPill.style.transform = `translateX(${idx * 100}%)`;
    syncDataToUI();
  }

  function syncDataToUI() {
    const prefs = loadPrefs();
    const tetris = loadTetrisSave();
    const ddz = loadDdzSave();

    const nick = prefs.nickname || "大鱼";
    dom.inputNickname.value = nick;
    dom.statsPlayerName.textContent = nick;
    dom.statsAvatar.textContent = nick.slice(0, 1);

    const lv = tetris && tetris.level ? tetris.level : 1;
    const highLv = tetris && tetris.highestLevel ? tetris.highestLevel : 1;
    const lvScore = tetris && typeof tetris.levelScore === "number" ? tetris.levelScore : 0;
    const target = tetris && tetris.targetScore ? tetris.targetScore : 100;
    const best = tetris && typeof tetris.bestScore === "number" ? tetris.bestScore : 0;
    const endlessBest = tetris && typeof tetris.endlessBest === "number" ? tetris.endlessBest : 0;
    const total = tetris && typeof tetris.totalScore === "number" ? tetris.totalScore : 0;
    const maxCombo = tetris && tetris.maxComboInLevel ? Math.max(1, tetris.maxComboInLevel) : 1;
    const totalStars = tetris && typeof tetris.totalStars === "number" ? tetris.totalStars : 0;
    const achCount = tetris && Array.isArray(tetris.achievements) ? tetris.achievements.length : 0;

    if (tetris && (best > 0 || lv > 1 || lvScore > 0 || totalStars > 0)) {
      const starStr = totalStars > 0 ? ` · ${totalStars}★` : "";
      const endlessStr = endlessBest > 0 ? ` · 无尽 ${endlessBest}` : "";
      dom.heroTetrisMeta.textContent = `第 ${lv} 关${starStr}${endlessStr}`;
    } else {
      dom.heroTetrisMeta.textContent = "闯关 / 无尽 / 每日挑战 · 含智能提示";
    }

    dom.statHighestLevel.textContent = `第 ${highLv} 关`;
    dom.statBestScore.textContent = String(best);
    dom.recordTetrisProgress.textContent = `第 ${lv} 关（${lvScore} / ${target}）· 收集 ${totalStars}★ · 成就 ${achCount}/8`;
    dom.recordTetrisBar.style.width = `${Math.min(100, Math.round((lvScore / target) * 100))}%`;
    dom.recordTetrisTotal.textContent = String(total);
    dom.recordTetrisCombo.textContent = `×${maxCombo}`;

    // 欢乐斗地主战绩汇总
    const ddzBeans = ddz && typeof ddz.beans === "number" ? ddz.beans : 10000;
    const ddzGames = ddz && typeof ddz.gamesPlayed === "number" ? ddz.gamesPlayed : 0;
    const ddzWins = ddz && typeof ddz.wins === "number" ? ddz.wins : 0;
    const ddzWinRate = ddzGames > 0 ? Math.round((ddzWins / ddzGames) * 100) : 0;
    const ddzMaxMult = ddz && ddz.maxMultiplier ? ddz.maxMultiplier : 1;
    const ddzCleared = ddz && Array.isArray(ddz.clearedEndgames) ? ddz.clearedEndgames.length : 0;
    const ddzRank = getDdzRankName(ddz ? ddz.exp : 0);

    if (dom.cardDdzMeta) {
      dom.cardDdzMeta.textContent =
        ddzGames > 0 || ddzCleared > 0
          ? `${ddzRank} · 🪙 ${ddzBeans.toLocaleString("zh-CN")}`
          : "经典 / 不洗牌 / 残局";
    }
    if (dom.recordDdzProgress) {
      dom.recordDdzProgress.textContent = `段位：${ddzRank} · 🪙 ${ddzBeans.toLocaleString("zh-CN")} · 残局 ${ddzCleared}/12`;
      dom.recordDdzBar.style.width = `${Math.min(100, Math.round((ddzCleared / 12) * 100))}%`;
      dom.recordDdzWinrate.textContent = `${ddzWinRate}% (${ddzWins}/${ddzGames})`;
      dom.recordDdzMult.textContent = `×${ddzMaxMult}`;
    }
    if (dom.statGamesCount) {
      let playedGames = 0;
      if (tetris && (best > 0 || lv > 1 || lvScore > 0)) playedGames++;
      if (ddz && (ddzGames > 0 || ddzCleared > 0)) playedGames++;
      dom.statGamesCount.textContent = String(Math.max(1, playedGames));
    }

    const soundOn = prefs.soundEnabled !== null ? prefs.soundEnabled : (tetris ? tetris.soundEnabled !== false : true);
    const hapticOn = prefs.hapticEnabled !== null ? prefs.hapticEnabled : (tetris ? tetris.hapticEnabled !== false : true);
    dom.toggleSound.checked = soundOn;
    dom.toggleHaptic.checked = hapticOn;

    // Update upcoming reservation badges
    ["mahjong"].forEach((key) => {
      const badge = document.getElementById(`badge-${key}`);
      if (!badge) return;
      if (prefs.reserved[key]) {
        badge.textContent = "已预约 ✓";
      } else {
        badge.textContent = UPCOMING_GAMES[key].badge;
      }
    });
  }

  function openUpcomingSheet(gameKey) {
    const info = UPCOMING_GAMES[gameKey];
    if (!info) return;
    const prefs = loadPrefs();
    const isReserved = Boolean(prefs.reserved[gameKey]);
    activeSheetKey = gameKey;

    dom.sheetBadge.textContent = isReserved ? "已预约 ✓" : info.badge;
    dom.sheetTitle.textContent = info.title;
    dom.sheetDesc.textContent = info.desc;
    dom.sheetFeatures.innerHTML = info.features.map((f) => `<li>${f}</li>`).join("");
    dom.sheetActionBtn.textContent = isReserved ? "已预约上线提醒 ✓" : "预约上线提醒";
    dom.sheetBackdrop.classList.remove("hidden");
  }

  function openPwaSheet() {
    activeSheetKey = "pwa";
    dom.sheetBadge.textContent = "iPhone 14 专属体验";
    dom.sheetTitle.textContent = "添加到主屏幕全屏玩";
    dom.sheetDesc.textContent = "在 iPhone Safari 添加到主屏幕后，打开「大鱼游戏」即可隐藏浏览器地址栏，像原生 App 一样流畅游玩。";
    dom.sheetFeatures.innerHTML = [
      "1. 用 iPhone Safari 打开 game.xiaogedev.com",
      "2. 点击底部工具栏中间的「分享」图标（方框带向上箭头）",
      "3. 向下滑动选择「添加到主屏幕」，点击右上角「添加」即可",
    ]
      .map((s) => `<li>${s}</li>`)
      .join("");
    dom.sheetActionBtn.textContent = "我知道了";
    dom.sheetBackdrop.classList.remove("hidden");
  }

  function closeSheet() {
    dom.sheetBackdrop.classList.add("hidden");
    activeSheetKey = null;
  }

  function bindEvents() {
    dom.tabs.forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    dom.btnProfile.addEventListener("click", () => {
      switchTab("settings");
    });

    document.querySelectorAll("[data-upcoming]").forEach((card) => {
      card.addEventListener("click", () => {
        openUpcomingSheet(card.dataset.upcoming);
      });
    });

    dom.sheetClose.addEventListener("click", closeSheet);
    dom.sheetBackdrop.addEventListener("click", (e) => {
      if (e.target === dom.sheetBackdrop) closeSheet();
    });

    dom.sheetActionBtn.addEventListener("click", () => {
      if (activeSheetKey && UPCOMING_GAMES[activeSheetKey]) {
        const prefs = loadPrefs();
        prefs.reserved[activeSheetKey] = !prefs.reserved[activeSheetKey];
        savePrefs(prefs);
        syncDataToUI();
        showToast(
          prefs.reserved[activeSheetKey]
            ? `已预约「${UPCOMING_GAMES[activeSheetKey].title}」上线提醒`
            : "已取消预约"
        );
      }
      closeSheet();
    });

    dom.btnSaveNick.addEventListener("click", () => {
      const val = dom.inputNickname.value.trim() || "大鱼";
      const prefs = loadPrefs();
      prefs.nickname = val;
      savePrefs(prefs);
      syncDataToUI();
      showToast(`昵称已更新为「${val}」`);
    });

    dom.toggleSound.addEventListener("change", () => {
      const prefs = loadPrefs();
      prefs.soundEnabled = dom.toggleSound.checked;
      savePrefs(prefs);
      saveTetrisPatch({ soundEnabled: dom.toggleSound.checked });
      showToast(dom.toggleSound.checked ? "已开启游戏音效" : "已关闭游戏音效");
    });

    dom.toggleHaptic.addEventListener("change", () => {
      const prefs = loadPrefs();
      prefs.hapticEnabled = dom.toggleHaptic.checked;
      savePrefs(prefs);
      saveTetrisPatch({ hapticEnabled: dom.toggleHaptic.checked });
      showToast(dom.toggleHaptic.checked ? "已开启震动反馈" : "已关闭震动反馈");
    });

    dom.btnPwaTip.addEventListener("click", openPwaSheet);

    dom.btnClearAll.addEventListener("click", () => {
      localStorage.removeItem(TETRIS_SAVE_KEY);
      localStorage.removeItem(DDZ_SAVE_KEY);
      syncDataToUI();
      showToast("已重置全部本地游戏存档");
    });

    window.addEventListener("pageshow", syncDataToUI);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) syncDataToUI();
    });
  }

  bindEvents();
  syncDataToUI();
})();
