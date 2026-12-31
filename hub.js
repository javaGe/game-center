/* ============================================================
   大鱼专属游戏中心 — 大厅逻辑、战绩汇总与可扩展游戏注册表
   ============================================================ */

(function () {
  const registry = window.DayuGameRegistry;
  if (!registry) return;

  const dom = {
    tabs: Array.from(document.querySelectorAll(".tab-item")),
    views: Array.from(document.querySelectorAll(".tab-view")),
    tabbarPill: document.getElementById("tabbar-pill"),
    btnProfile: document.getElementById("btn-profile"),
    lobbyHeroSlot: document.getElementById("lobby-hero-slot"),
    lobbyFilterBar: document.getElementById("lobby-filter-bar"),
    lobbySectionsSlot: document.getElementById("lobby-sections-slot"),
    statsAvatar: document.getElementById("stats-avatar"),
    statsPlayerName: document.getElementById("stats-player-name"),
    statsKpiGrid: document.getElementById("stats-kpi-grid"),
    statsRecordsSlot: document.getElementById("stats-records-slot"),
    inputNickname: document.getElementById("input-nickname"),
    btnSaveNick: document.getElementById("btn-save-nick"),
    toggleSound: document.getElementById("hub-toggle-sound"),
    toggleHaptic: document.getElementById("hub-toggle-haptic"),
    settingsQuickLinks: document.getElementById("settings-quick-links"),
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
  let activeSheet = null;
  let activeCategory = "all";

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(message) {
    dom.toast.textContent = message;
    dom.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      dom.toast.classList.remove("show");
    }, 2200);
  }

  function switchTab(tabName) {
    const idx = Math.max(
      0,
      dom.tabs.findIndex((tabBtn) => tabBtn.dataset.tab === tabName)
    );
    dom.tabs.forEach((btn, index) => {
      btn.classList.toggle("active", index === idx);
    });
    dom.views.forEach((view) => {
      view.classList.toggle("active", view.dataset.view === tabName);
    });
    dom.tabbarPill.style.transform = `translateX(${idx * 100}%)`;
    syncDataToUI();
  }

  function renderHeroCard(entry) {
    const game = entry.game;
    const metaText = entry.summary ? entry.summary.lobbyMeta : game.shortDesc;
    return `
      <article class="liquid-card hero-card" id="card-${escapeHtml(game.id)}" role="region" aria-label="${escapeHtml(game.title)}">
        <div class="glass-specular-rim" aria-hidden="true"></div>
        <div class="hero-grid">
          <div class="hero-artwork" aria-hidden="true">
            ${game.artworkSvg || ""}
          </div>
          <div class="hero-info">
            <span class="status-pill status-live">
              <span class="pulse-dot"></span>
              ${escapeHtml(game.badge || "已上线")}
            </span>
            <h2 class="hero-title">${escapeHtml(game.title)}</h2>
            <p class="hero-desc">${escapeHtml(game.shortDesc)}</p>
            <p class="hero-meta" id="hero-${escapeHtml(game.id)}-meta">${escapeHtml(metaText)}</p>
            <a href="${escapeHtml(game.href)}" class="liquid-cta-btn" id="btn-play-${escapeHtml(game.id)}">
              <span>${escapeHtml(game.ctaLabel || "立即开玩")}</span>
              <svg viewBox="0 0 20 20" class="cta-arrow" aria-hidden="true">
                <path d="M7.5 4.5 13 10l-5.5 5.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </a>
          </div>
        </div>
      </article>
    `;
  }

  function renderMiniCard(entry, prefs) {
    const game = entry.game;
    if (game.status === "live") {
      const metaText = entry.summary ? entry.summary.lobbyMeta : game.shortDesc;
      return `
        <a href="${escapeHtml(game.href)}" class="liquid-card mini-card" id="card-${escapeHtml(game.id)}" data-game-id="${escapeHtml(game.id)}">
          <div class="glass-specular-rim" aria-hidden="true"></div>
          <div class="mini-artwork" aria-hidden="true">
            ${game.artworkSvg || ""}
          </div>
          <h4 class="mini-title">${escapeHtml(game.title)}</h4>
          <p class="mini-meta" id="card-${escapeHtml(game.id)}-meta">${escapeHtml(metaText)}</p>
          <span class="status-pill status-live" id="badge-${escapeHtml(game.id)}">
            <span class="pulse-dot"></span>
            ${escapeHtml(game.badge || "已上线")}
          </span>
        </a>
      `;
    }

    const isReserved = Boolean(prefs.reserved[game.id]);
    const badgeLabel = isReserved ? "已预约 ✓" : (game.badge || "敬请期待");
    return `
      <button type="button" class="liquid-card mini-card" data-upcoming="${escapeHtml(game.id)}">
        <div class="glass-specular-rim" aria-hidden="true"></div>
        <div class="mini-artwork" aria-hidden="true">
          ${game.artworkSvg || ""}
        </div>
        <h4 class="mini-title">${escapeHtml(game.title)}</h4>
        <span class="status-pill status-soon" id="badge-${escapeHtml(game.id)}">${escapeHtml(badgeLabel)}</span>
      </button>
    `;
  }

  function renderLobby(entries, prefs) {
    const entryMap = new Map(entries.map((entry) => [entry.game.id, entry]));
    const featuredGames = registry.getFeaturedGames();
    dom.lobbyHeroSlot.innerHTML = featuredGames
      .map((game) => renderHeroCard(entryMap.get(game.id)))
      .join("");

    const gridCategories = registry.getGridCategories();
    const showFilters = gridCategories.length > 1;
    if (showFilters) {
      const validIds = new Set(["all"].concat(gridCategories.map((cat) => cat.id)));
      if (!validIds.has(activeCategory)) {
        activeCategory = "all";
      }
      const pills = [{ id: "all", label: "全部" }].concat(
        gridCategories.map((cat) => ({ id: cat.id, label: cat.label }))
      );
      dom.lobbyFilterBar.classList.remove("hidden");
      dom.lobbyFilterBar.innerHTML = pills
        .map(
          (pill) => `
            <button
              type="button"
              class="filter-pill${activeCategory === pill.id ? " active" : ""}"
              data-category="${escapeHtml(pill.id)}"
              role="tab"
              aria-selected="${activeCategory === pill.id ? "true" : "false"}"
            >${escapeHtml(pill.label)}</button>
          `
        )
        .join("");
    } else {
      activeCategory = "all";
      dom.lobbyFilterBar.classList.add("hidden");
      dom.lobbyFilterBar.innerHTML = "";
    }

    const visibleCategories =
      activeCategory === "all"
        ? gridCategories
        : gridCategories.filter((cat) => cat.id === activeCategory);

    dom.lobbySectionsSlot.innerHTML = visibleCategories
      .map((category) => {
        const cardsHtml = category.games
          .map((game) => renderMiniCard(entryMap.get(game.id), prefs))
          .join("");
        return `
          <div class="category-section" data-category-section="${escapeHtml(category.id)}">
            <div class="section-header">
              <h3 class="section-title">${escapeHtml(category.label)}</h3>
              <span class="section-caption">${escapeHtml(category.caption)}</span>
            </div>
            <div class="upcoming-grid games-grid">
              ${cardsHtml}
            </div>
          </div>
        `;
      })
      .join("");
  }

  function renderStats(entries, prefs) {
    const kpis = registry.buildOverviewKpis(entries);
    dom.statsKpiGrid.innerHTML = kpis
      .map(
        (kpi) => `
          <div class="kpi-item">
            <span class="kpi-label">${escapeHtml(kpi.label)}</span>
            <span class="kpi-value" id="${escapeHtml(kpi.id)}">${escapeHtml(kpi.value)}</span>
          </div>
        `
      )
      .join("");

    dom.statsRecordsSlot.innerHTML = entries
      .map((entry) => {
        const game = entry.game;
        if (game.status === "live" && entry.summary) {
          const metricsHtml = (entry.summary.metrics || [])
            .map(
              (metric) =>
                `<span>${escapeHtml(metric.label)}：<strong>${escapeHtml(metric.value)}</strong></span>`
            )
            .join("");
          return `
            <div class="liquid-card record-card" data-record-game="${escapeHtml(game.id)}">
              <div class="glass-specular-rim" aria-hidden="true"></div>
              <div class="record-top">
                <div>
                  <div class="record-title">${escapeHtml(game.title)}</div>
                  <div class="record-sub">${escapeHtml(entry.summary.recordSub)}</div>
                </div>
                <a href="${escapeHtml(game.href)}" class="record-go-btn">${escapeHtml(game.recordActionLabel || "继续玩")}</a>
              </div>
              <div class="record-bar-track">
                <div class="record-bar-fill" style="width: ${Math.max(0, Math.min(100, entry.summary.progressPercent || 0))}%"></div>
              </div>
              <div class="record-metrics">
                ${metricsHtml}
              </div>
            </div>
          `;
        }

        const isReserved = Boolean(prefs.reserved[game.id]);
        const badgeLabel = isReserved ? "已预约 ✓" : (game.badge || "敬请期待");
        const recordSub = (game.upcoming && game.upcoming.recordSub) || game.shortDesc;
        return `
          <button type="button" class="liquid-card record-card muted-card record-card-clickable" data-upcoming="${escapeHtml(game.id)}">
            <div class="glass-specular-rim" aria-hidden="true"></div>
            <div class="record-top">
              <div>
                <div class="record-title">${escapeHtml(game.title)}</div>
                <div class="record-sub">${escapeHtml(recordSub)}</div>
              </div>
              <span class="status-pill status-soon">${escapeHtml(badgeLabel)}</span>
            </div>
          </button>
        `;
      })
      .join("");
  }

  function renderQuickLinks() {
    const links = registry.collectQuickLinks();
    const chipsHtml = links
      .map(
        (item) =>
          `<a href="${escapeHtml(item.href)}" class="quick-link-chip">${escapeHtml(item.label)}</a>`
      )
      .join("");
    dom.settingsQuickLinks.innerHTML =
      chipsHtml +
      `<button type="button" class="quick-link-chip" id="btn-pwa-tip" data-action="pwa-tip">📱 iPhone 全屏教程</button>`;
  }

  function syncDataToUI() {
    const prefs = registry.loadPrefs();
    const entries = registry.evaluateSummaries();

    const nick = prefs.nickname || "大鱼";
    dom.inputNickname.value = nick;
    dom.statsPlayerName.textContent = nick;
    dom.statsAvatar.textContent = nick.slice(0, 1);

    const audioPrefs = registry.resolveEffectiveAudioPrefs(prefs);
    dom.toggleSound.checked = audioPrefs.soundEnabled;
    dom.toggleHaptic.checked = audioPrefs.hapticEnabled;

    renderLobby(entries, prefs);
    renderStats(entries, prefs);
    renderQuickLinks();
  }

  function openUpcomingSheet(gameKey) {
    const game = registry.getGameById(gameKey);
    if (!game || !game.upcoming) return;
    const prefs = registry.loadPrefs();
    const isReserved = Boolean(prefs.reserved[gameKey]);
    activeSheet = { type: "upcoming", gameId: gameKey };

    dom.sheetBadge.textContent = isReserved ? "已预约 ✓" : (game.badge || "敬请期待");
    dom.sheetTitle.textContent = game.title;
    dom.sheetDesc.textContent = game.upcoming.desc;
    dom.sheetFeatures.innerHTML = (game.upcoming.features || [])
      .map((feature) => `<li>${escapeHtml(feature)}</li>`)
      .join("");
    dom.sheetActionBtn.classList.remove("danger-action");
    dom.sheetActionBtn.textContent = isReserved ? "已预约上线提醒 ✓" : "预约上线提醒";
    dom.sheetBackdrop.classList.remove("hidden");
  }

  function openPwaSheet() {
    activeSheet = { type: "pwa" };
    dom.sheetBadge.textContent = "iPhone 14 专属体验";
    dom.sheetTitle.textContent = "添加到主屏幕全屏玩";
    dom.sheetDesc.textContent = "在 iPhone Safari 添加到主屏幕后，打开「大鱼游戏」即可隐藏浏览器地址栏，像原生 App 一样流畅游玩。";
    dom.sheetFeatures.innerHTML = [
      "1. 用 iPhone Safari 打开 game.xiaogedev.com",
      "2. 点击底部工具栏中间的「分享」图标（方框带向上箭头）",
      "3. 向下滑动选择「添加到主屏幕」，点击右上角「添加」即可",
    ]
      .map((step) => `<li>${escapeHtml(step)}</li>`)
      .join("");
    dom.sheetActionBtn.classList.remove("danger-action");
    dom.sheetActionBtn.textContent = "我知道了";
    dom.sheetBackdrop.classList.remove("hidden");
  }

  function openClearConfirmSheet() {
    const liveGames = registry.getLiveGames();
    activeSheet = { type: "clear-all" };
    dom.sheetBadge.textContent = "危险操作确认";
    dom.sheetTitle.textContent = "确认重置全部游戏存档？";
    dom.sheetDesc.textContent = "此操作将清除当前设备上已上线游戏的本地关卡、最高分与战绩数据，但会保留你的昵称和音效偏好。";
    dom.sheetFeatures.innerHTML = liveGames
      .map((game) => `<li>将清空：${escapeHtml(game.title)} 本地存档</li>`)
      .join("");
    dom.sheetActionBtn.classList.add("danger-action");
    dom.sheetActionBtn.textContent = "确认清空全部存档";
    dom.sheetBackdrop.classList.remove("hidden");
  }

  function closeSheet() {
    dom.sheetBackdrop.classList.add("hidden");
    dom.sheetActionBtn.classList.remove("danger-action");
    activeSheet = null;
  }

  function bindEvents() {
    dom.tabs.forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    dom.btnProfile.addEventListener("click", () => {
      switchTab("settings");
    });

    document.addEventListener("click", (event) => {
      const filterBtn = event.target.closest("[data-category]");
      if (filterBtn && dom.lobbyFilterBar.contains(filterBtn)) {
        activeCategory = filterBtn.dataset.category || "all";
        syncDataToUI();
        return;
      }

      const upcomingTrigger = event.target.closest("[data-upcoming]");
      if (upcomingTrigger) {
        openUpcomingSheet(upcomingTrigger.dataset.upcoming);
        return;
      }

      const pwaTrigger = event.target.closest("[data-action='pwa-tip']");
      if (pwaTrigger) {
        openPwaSheet();
      }
    });

    dom.sheetClose.addEventListener("click", closeSheet);
    dom.sheetBackdrop.addEventListener("click", (event) => {
      if (event.target === dom.sheetBackdrop) closeSheet();
    });

    dom.sheetActionBtn.addEventListener("click", () => {
      if (!activeSheet) {
        closeSheet();
        return;
      }

      if (activeSheet.type === "upcoming") {
        const game = registry.getGameById(activeSheet.gameId);
        if (game) {
          const prefs = registry.loadPrefs();
          prefs.reserved[game.id] = !prefs.reserved[game.id];
          registry.savePrefs(prefs);
          syncDataToUI();
          showToast(
            prefs.reserved[game.id]
              ? `已预约「${game.title}」上线提醒`
              : "已取消预约"
          );
        }
      } else if (activeSheet.type === "clear-all") {
        registry.clearAllGameSaves();
        syncDataToUI();
        showToast("已重置全部本地游戏存档");
      }

      closeSheet();
    });

    dom.btnSaveNick.addEventListener("click", () => {
      const val = dom.inputNickname.value.trim() || "大鱼";
      const prefs = registry.loadPrefs();
      prefs.nickname = val;
      registry.savePrefs(prefs);
      syncDataToUI();
      showToast(`昵称已更新为「${val}」`);
    });

    dom.toggleSound.addEventListener("change", () => {
      const prefs = registry.loadPrefs();
      prefs.soundEnabled = dom.toggleSound.checked;
      registry.savePrefs(prefs);
      registry.syncPrefsToGames({ soundEnabled: dom.toggleSound.checked });
      showToast(dom.toggleSound.checked ? "已开启游戏音效" : "已关闭游戏音效");
    });

    dom.toggleHaptic.addEventListener("change", () => {
      const prefs = registry.loadPrefs();
      prefs.hapticEnabled = dom.toggleHaptic.checked;
      registry.savePrefs(prefs);
      registry.syncPrefsToGames({ hapticEnabled: dom.toggleHaptic.checked });
      showToast(dom.toggleHaptic.checked ? "已开启震动反馈" : "已关闭震动反馈");
    });

    dom.btnClearAll.addEventListener("click", openClearConfirmSheet);

    window.addEventListener("pageshow", syncDataToUI);
    window.addEventListener("storage", syncDataToUI);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) syncDataToUI();
    });
  }

  bindEvents();
  syncDataToUI();
})();
