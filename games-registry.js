(function (root) {
  const HUB_PREFS_KEY = "dayu_game_center_prefs_v1";

  const CATEGORIES = [
    {
      id: "puzzle",
      label: "益智解压",
      caption: "竖屏单手 · 轻松上头",
    },
    {
      id: "card",
      label: "经典棋牌",
      caption: "横屏畅玩 · 持续扩充",
    },
    {
      id: "arcade",
      label: "轻街机",
      caption: "快节奏 · 刷新纪录",
    },
  ];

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
    let rankName = "短工";
    for (const entry of ladder) {
      const minExp = entry[0];
      const label = entry[1];
      if ((exp || 0) >= minExp) {
        rankName = label;
      }
    }
    return rankName;
  }

  function getMjRankName(exp) {
    const ladder = [
      [0, "雀童"],
      [120, "茶客"],
      [300, "雀士"],
      [580, "雀师"],
      [980, "雀豪"],
      [1550, "雀圣"],
      [2300, "雀王"],
      [3400, "岭南雀神"],
    ];
    let rankName = "雀童";
    for (const entry of ladder) {
      if ((exp || 0) >= entry[0]) {
        rankName = entry[1];
      }
    }
    return rankName;
  }

  const GAMES = [
    {
      id: "tetris",
      title: "俄罗斯方块消消乐",
      shortDesc: "8×8 经典方块 · 闯关连消",
      category: "puzzle",
      featured: true,
      status: "live",
      badge: "已上线",
      href: "/games/tetris/",
      ctaLabel: "立即开玩",
      recordActionLabel: "继续玩",
      saveKey: "tetris_block_blast_save_v1",
      syncPrefsPatch: {
        soundKey: "soundEnabled",
        hapticKey: "hapticEnabled",
      },
      quickLinks: [
        {
          label: "★ 直达第6关复刻版",
          href: "/games/tetris/?level=6",
        },
      ],
      artworkClass: "tetris-art-svg",
      artworkSvg: `
        <svg viewBox="0 0 180 176" class="tetris-art-svg" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <filter id="art-tetris-glow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="5" result="blur"/>
              <feMerge>
                <feMergeNode in="blur"/>
                <feMergeNode in="SourceGraphic"/>
              </feMerge>
            </filter>
            <linearGradient id="art-tetris-cyan" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#9cf2ff"/>
              <stop offset="50%" stop-color="#27a9ff"/>
              <stop offset="100%" stop-color="#0b67e6"/>
            </linearGradient>
            <linearGradient id="art-tetris-gold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#fff199"/>
              <stop offset="55%" stop-color="#ffbe33"/>
              <stop offset="100%" stop-color="#e37c0e"/>
            </linearGradient>
            <linearGradient id="art-tetris-pink" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#ff99cc"/>
              <stop offset="52%" stop-color="#ff3d85"/>
              <stop offset="100%" stop-color="#c4145b"/>
            </linearGradient>
            <linearGradient id="art-tetris-green" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#8fffbc"/>
              <stop offset="52%" stop-color="#1fd677"/>
              <stop offset="100%" stop-color="#0a9952"/>
            </linearGradient>
            <linearGradient id="art-tetris-purple" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#e4b3ff"/>
              <stop offset="50%" stop-color="#9f54ff"/>
              <stop offset="100%" stop-color="#6022cc"/>
            </linearGradient>
            <linearGradient id="art-tetris-shine" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#ffffff" stop-opacity="0.72"/>
              <stop offset="48%" stop-color="#ffffff" stop-opacity="0.14"/>
              <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
            </linearGradient>
          </defs>
          <ellipse cx="90" cy="162" rx="74" ry="10" fill="#5ce8ff" opacity="0.28" filter="url(#art-tetris-glow)"/>
          <g class="float-piece" filter="url(#art-tetris-glow)">
            <g transform="translate(88, 8)">
              <rect width="32" height="32" rx="7" fill="url(#art-tetris-purple)" stroke="rgba(255,255,255,0.75)" stroke-width="1.4"/>
              <rect x="3" y="2.5" width="26" height="12" rx="4.5" fill="url(#art-tetris-shine)"/>
            </g>
            <g transform="translate(88, 42)">
              <rect width="32" height="32" rx="7" fill="url(#art-tetris-purple)" stroke="rgba(255,255,255,0.75)" stroke-width="1.4"/>
              <rect x="3" y="2.5" width="26" height="12" rx="4.5" fill="url(#art-tetris-shine)"/>
            </g>
            <g transform="translate(54, 42)">
              <rect width="32" height="32" rx="7" fill="url(#art-tetris-purple)" stroke="rgba(255,255,255,0.75)" stroke-width="1.4"/>
              <rect x="3" y="2.5" width="26" height="12" rx="4.5" fill="url(#art-tetris-shine)"/>
            </g>
          </g>
          <g transform="translate(10, 56)">
            <rect width="32" height="32" rx="7" fill="url(#art-tetris-cyan)" stroke="rgba(255,255,255,0.72)" stroke-width="1.4"/>
            <rect x="3" y="2.5" width="26" height="12" rx="4.5" fill="url(#art-tetris-shine)"/>
          </g>
          <g transform="translate(10, 90)">
            <rect width="32" height="32" rx="7" fill="url(#art-tetris-cyan)" stroke="rgba(255,255,255,0.72)" stroke-width="1.4"/>
            <rect x="3" y="2.5" width="26" height="12" rx="4.5" fill="url(#art-tetris-shine)"/>
          </g>
          <g transform="translate(10, 124)">
            <rect width="32" height="32" rx="7" fill="url(#art-tetris-cyan)" stroke="rgba(255,255,255,0.72)" stroke-width="1.4"/>
            <rect x="3" y="2.5" width="26" height="12" rx="4.5" fill="url(#art-tetris-shine)"/>
          </g>
          <g transform="translate(44, 90)">
            <rect width="32" height="32" rx="7" fill="url(#art-tetris-gold)" stroke="rgba(255,255,255,0.72)" stroke-width="1.4"/>
            <rect x="3" y="2.5" width="26" height="12" rx="4.5" fill="url(#art-tetris-shine)"/>
          </g>
          <g transform="translate(44, 124)">
            <rect width="32" height="32" rx="7" fill="url(#art-tetris-gold)" stroke="rgba(255,255,255,0.72)" stroke-width="1.4"/>
            <rect x="3" y="2.5" width="26" height="12" rx="4.5" fill="url(#art-tetris-shine)"/>
          </g>
          <g transform="translate(78, 124)">
            <rect width="32" height="32" rx="7" fill="url(#art-tetris-pink)" stroke="rgba(255,255,255,0.72)" stroke-width="1.4"/>
            <rect x="3" y="2.5" width="26" height="12" rx="4.5" fill="url(#art-tetris-shine)"/>
          </g>
          <g transform="translate(112, 124)">
            <rect width="32" height="32" rx="7" fill="url(#art-tetris-pink)" stroke="rgba(255,255,255,0.72)" stroke-width="1.4"/>
            <rect x="3" y="2.5" width="26" height="12" rx="4.5" fill="url(#art-tetris-shine)"/>
          </g>
          <g transform="translate(112, 90)">
            <rect width="32" height="32" rx="7" fill="url(#art-tetris-pink)" stroke="rgba(255,255,255,0.72)" stroke-width="1.4"/>
            <rect x="3" y="2.5" width="26" height="12" rx="4.5" fill="url(#art-tetris-shine)"/>
          </g>
          <g transform="translate(146, 124)">
            <rect width="32" height="32" rx="7" fill="url(#art-tetris-green)" stroke="rgba(255,255,255,0.72)" stroke-width="1.4"/>
            <rect x="3" y="2.5" width="26" height="12" rx="4.5" fill="url(#art-tetris-shine)"/>
          </g>
          <g transform="translate(146, 90)">
            <rect width="32" height="32" rx="7" fill="url(#art-tetris-green)" stroke="rgba(255,255,255,0.72)" stroke-width="1.4"/>
            <rect x="3" y="2.5" width="26" height="12" rx="4.5" fill="url(#art-tetris-shine)"/>
          </g>
          <g transform="translate(146, 56)">
            <rect width="32" height="32" rx="7" fill="url(#art-tetris-green)" stroke="rgba(255,255,255,0.72)" stroke-width="1.4"/>
            <rect x="3" y="2.5" width="26" height="12" rx="4.5" fill="url(#art-tetris-shine)"/>
          </g>
        </svg>
      `,
      getSummary(save) {
        const level = save && save.level ? save.level : 1;
        const highestLevel = save && save.highestLevel ? save.highestLevel : 1;
        const levelScore = save && typeof save.levelScore === "number" ? save.levelScore : 0;
        const targetScore = save && save.targetScore ? save.targetScore : 100;
        const bestScore = save && typeof save.bestScore === "number" ? save.bestScore : 0;
        const endlessBest = save && typeof save.endlessBest === "number" ? save.endlessBest : 0;
        const totalScore = save && typeof save.totalScore === "number" ? save.totalScore : 0;
        const maxCombo = save && save.maxComboInLevel ? Math.max(1, save.maxComboInLevel) : 1;
        const totalStars = save && typeof save.totalStars === "number" ? save.totalStars : 0;
        const achCount = save && Array.isArray(save.achievements) ? save.achievements.length : 0;
        const played = Boolean(save && (bestScore > 0 || level > 1 || levelScore > 0 || totalStars > 0));

        let lobbyMeta = "闯关 / 无尽 / 每日挑战 · 含智能提示";
        if (played) {
          const starText = totalStars > 0 ? ` · ${totalStars}★` : "";
          const endlessText = endlessBest > 0 ? ` · 无尽 ${endlessBest}` : "";
          lobbyMeta = `第 ${level} 关${starText}${endlessText}`;
        }

        return {
          played,
          lobbyMeta,
          recordSub: `第 ${level} 关（${levelScore} / ${targetScore}）· 收集 ${totalStars}★ · 成就 ${achCount}/8`,
          progressPercent: Math.min(100, Math.round((levelScore / targetScore) * 100)),
          metrics: [
            { label: "累计总分", value: String(totalScore) },
            { label: "本关最高连击", value: `×${maxCombo}` },
          ],
          highestLevel,
          highlightScore: Math.max(bestScore, endlessBest),
        };
      },
    },
    {
      id: "arrow-escape",
      title: "箭头逃脱",
      shortDesc: "高密异形阵 · 炸弹拆解",
      category: "puzzle",
      featured: false,
      status: "live",
      badge: "已上线",
      href: "/games/arrow-escape/",
      ctaLabel: "立即开玩",
      recordActionLabel: "继续闯关",
      saveKey: "arrow_escape_save_v1",
      syncPrefsPatch: {
        soundKey: "soundEnabled",
        hapticKey: "hapticEnabled",
      },
      quickLinks: [
        {
          label: "⚡ 箭头逃脱每日挑战",
          href: "/games/arrow-escape/?mode=daily",
        },
      ],
      artworkSvg: `
        <svg viewBox="0 0 150 112" class="mini-art-svg" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="art-arrow-cyan" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#a8fbff"/>
              <stop offset="50%" stop-color="#2ee8ff"/>
              <stop offset="100%" stop-color="#0b77cc"/>
            </linearGradient>
            <linearGradient id="art-arrow-pink" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#ffaad0"/>
              <stop offset="55%" stop-color="#ff4992"/>
              <stop offset="100%" stop-color="#b5145a"/>
            </linearGradient>
            <linearGradient id="art-arrow-mint" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#a4ffcf"/>
              <stop offset="55%" stop-color="#2be38a"/>
              <stop offset="100%" stop-color="#0a8a4f"/>
            </linearGradient>
            <linearGradient id="art-arrow-gold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#fff0a6"/>
              <stop offset="55%" stop-color="#ffc138"/>
              <stop offset="100%" stop-color="#d4720a"/>
            </linearGradient>
            <filter id="art-arrow-glow" x="-25%" y="-25%" width="150%" height="160%">
              <feDropShadow dx="0" dy="5" stdDeviation="4.5" flood-color="#041534" flood-opacity="0.5"/>
            </filter>
          </defs>
          <ellipse cx="75" cy="100" rx="54" ry="7" fill="#5ceeff" opacity="0.24"/>
          <!-- Board backdrop tiles -->
          <g opacity="0.22" fill="#bfe9ff">
            <rect x="26" y="16" width="22" height="22" rx="6"/>
            <rect x="52" y="16" width="22" height="22" rx="6"/>
            <rect x="78" y="16" width="22" height="22" rx="6"/>
            <rect x="104" y="16" width="22" height="22" rx="6"/>
            <rect x="26" y="42" width="22" height="22" rx="6"/>
            <rect x="52" y="42" width="22" height="22" rx="6"/>
            <rect x="78" y="42" width="22" height="22" rx="6"/>
            <rect x="104" y="42" width="22" height="22" rx="6"/>
            <rect x="26" y="68" width="22" height="22" rx="6"/>
            <rect x="52" y="68" width="22" height="22" rx="6"/>
            <rect x="78" y="68" width="22" height="22" rx="6"/>
            <rect x="104" y="68" width="22" height="22" rx="6"/>
          </g>
          <!-- Top Cyan L-arrow pointing right -->
          <g filter="url(#art-arrow-glow)">
            <path d="M37 52 L37 27 L106 27" fill="none" stroke="url(#art-arrow-cyan)" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M37 49 L37 25 L103 25" fill="none" stroke="rgba(255,255,255,0.42)" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
            <polygon points="124,27 102,15 107,27 102,39" fill="#d8fcff" stroke="#ffffff" stroke-width="1.4"/>
          </g>
          <!-- Middle Pink arrow pointing up -->
          <g filter="url(#art-arrow-glow)">
            <path d="M63 79 L63 54" fill="none" stroke="url(#art-arrow-pink)" stroke-width="13" stroke-linecap="round"/>
            <polygon points="63,37 51,57 63,52 75,57" fill="#ffd2e7" stroke="#ffffff" stroke-width="1.4"/>
          </g>
          <!-- Right Mint L-arrow pointing down -->
          <g filter="url(#art-arrow-glow)">
            <path d="M115 53 L89 53 L89 78" fill="none" stroke="url(#art-arrow-mint)" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>
            <polygon points="89,96 77,76 89,81 101,76" fill="#ccffe6" stroke="#ffffff" stroke-width="1.4"/>
          </g>
          <!-- Bottom-left Gold Spark -->
          <circle cx="37" cy="79" r="9" fill="url(#art-arrow-gold)" stroke="#ffffff" stroke-width="1.4" filter="url(#art-arrow-glow)"/>
          <text x="37" y="83" text-anchor="middle" font-size="11" font-weight="900" fill="#ffffff">✦</text>
        </svg>
      `,
      getSummary(save) {
        const level = save && save.level ? save.level : 1;
        const highestLevel = save && save.highestLevel ? save.highestLevel : 1;
        const bestScore = save && typeof save.bestScore === "number" ? save.bestScore : 0;
        const totalCleared = save && typeof save.totalClearedArrows === "number" ? save.totalClearedArrows : 0;
        const totalStars = save && typeof save.totalStars === "number" ? save.totalStars : 0;
        const maxCombo = save && save.maxCombo ? Math.max(1, save.maxCombo) : 1;
        const dailyCount =
          save && save.dailyRecords && typeof save.dailyRecords === "object"
            ? Object.values(save.dailyRecords).filter((rec) => rec && rec.cleared).length
            : 0;
        const played = Boolean(save && (totalCleared > 0 || bestScore > 0 || highestLevel > 1));

        let lobbyMeta = "高密闯关 / 每日 / 深思";
        if (played) {
          const starStr = totalStars > 0 ? ` · ${totalStars}★` : "";
          lobbyMeta = `第 ${level} 关${starStr}`;
        }

        const chapterProgress = Math.min(100, Math.round(((highestLevel - 1) / 30) * 100));

        return {
          played,
          lobbyMeta,
          recordSub: `当前第 ${level} 关 · 收集 ${totalStars}★ · 每日通关 ${dailyCount} 次`,
          progressPercent: played ? Math.max(8, chapterProgress) : 0,
          metrics: [
            { label: "累计脱困", value: `${totalCleared} 条` },
            { label: "最高连击", value: `×${maxCombo}` },
          ],
          highestLevel,
          highlightScore: bestScore,
        };
      },
    },
    {
      id: "water-sort",
      title: "琉璃倒水排序",
      shortDesc: "盲盒水层 · 封印解锁",
      category: "puzzle",
      featured: false,
      status: "live",
      badge: "已上线",
      href: "/games/water-sort/",
      ctaLabel: "立即开玩",
      recordActionLabel: "继续调配",
      saveKey: "water_sort_save_v1",
      syncPrefsPatch: {
        soundKey: "soundEnabled",
        hapticKey: "hapticEnabled",
      },
      quickLinks: [
        {
          label: "🧪 倒水每日秘药",
          href: "/games/water-sort/?mode=daily",
        },
      ],
      artworkSvg: `
        <svg viewBox="0 0 150 112" class="mini-art-svg" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="art-ws-cyan" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#67e8f9"/>
              <stop offset="100%" stop-color="#0891b2"/>
            </linearGradient>
            <linearGradient id="art-ws-rose" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#fda4af"/>
              <stop offset="100%" stop-color="#e11d48"/>
            </linearGradient>
            <linearGradient id="art-ws-gold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#fde68a"/>
              <stop offset="100%" stop-color="#d97706"/>
            </linearGradient>
            <linearGradient id="art-ws-mint" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#6ee7b7"/>
              <stop offset="100%" stop-color="#059669"/>
            </linearGradient>
            <linearGradient id="art-ws-cork" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stop-color="#b45309"/>
              <stop offset="50%" stop-color="#fbbf24"/>
              <stop offset="100%" stop-color="#92400e"/>
            </linearGradient>
          </defs>
          <ellipse cx="75" cy="99" rx="52" ry="6" fill="#38bdf8" opacity="0.22"/>
          <!-- Left Completed Corked Bottle (Cyan) -->
          <g transform="translate(27,20)">
            <polygon points="7,0 19,0 17,9 9,9" fill="url(#art-ws-cork)" stroke="#fef3c7" stroke-width="1"/>
            <rect x="2" y="9" width="22" height="68" rx="11" fill="url(#art-ws-cyan)"/>
            <rect x="2" y="9" width="22" height="68" rx="11" fill="none" stroke="#fbbf24" stroke-width="2"/>
            <rect x="0" y="7" width="26" height="5" rx="2.5" fill="rgba(226,240,255,0.35)" stroke="#fef3c7" stroke-width="1"/>
            <rect x="6" y="15" width="4" height="50" rx="2" fill="rgba(255,255,255,0.32)"/>
          </g>
          <!-- Tilted Pouring Bottle -->
          <g transform="translate(76,30) rotate(36)">
            <rect x="-11" y="-12" width="22" height="56" rx="11" fill="rgba(18,30,58,0.75)" stroke="#a5f3fc" stroke-width="1.8"/>
            <rect x="-9" y="16" width="18" height="26" rx="8" fill="url(#art-ws-rose)"/>
            <rect x="-13" y="-14" width="26" height="5" rx="2.5" fill="rgba(226,240,255,0.35)" stroke="#a5f3fc" stroke-width="1"/>
          </g>
          <!-- Pour Stream -->
          <path d="M88,24 Q109,28 109,62" fill="none" stroke="#fb7185" stroke-width="4.5" stroke-linecap="round"/>
          <path d="M88,24 Q108,28 109,60" fill="none" stroke="#fecdd3" stroke-width="1.5" stroke-linecap="round"/>
          <!-- Right Receiving Layered Bottle -->
          <g transform="translate(96,26)">
            <rect x="2" y="8" width="22" height="64" rx="11" fill="rgba(18,30,58,0.7)" stroke="#bae6fd" stroke-width="1.8"/>
            <rect x="4" y="54" width="18" height="16" rx="7" fill="url(#art-ws-gold)"/>
            <rect x="4" y="38" width="18" height="17" fill="url(#art-ws-mint)"/>
            <rect x="4" y="24" width="18" height="15" fill="url(#art-ws-rose)"/>
            <rect x="0" y="6" width="26" height="5" rx="2.5" fill="rgba(226,240,255,0.35)" stroke="#bae6fd" stroke-width="1"/>
            <rect x="6" y="14" width="3.5" height="46" rx="1.8" fill="rgba(255,255,255,0.28)"/>
          </g>
        </svg>
      `,
      getSummary(save) {
        const level = save && save.level ? save.level : 1;
        const highestLevel = save && save.highestLevel ? save.highestLevel : 1;
        const bestScore = save && typeof save.bestScore === "number" ? save.bestScore : 0;
        const totalSealed = save && typeof save.totalSealedBottles === "number" ? save.totalSealedBottles : 0;
        const totalStars = save && typeof save.totalStars === "number" ? save.totalStars : 0;
        const maxStreak = save && save.maxStreak ? Math.max(1, save.maxStreak) : 1;
        const dailyCount =
          save && save.dailyRecords && typeof save.dailyRecords === "object"
            ? Object.values(save.dailyRecords).filter((rec) => rec && rec.cleared).length
            : 0;
        const played = Boolean(save && (totalSealed > 0 || bestScore > 0 || highestLevel > 1));

        let lobbyMeta = "闯关 / 每日 / 禅意";
        if (played) {
          const starStr = totalStars > 0 ? ` · ${totalStars}★` : "";
          lobbyMeta = `第 ${level} 关${starStr}`;
        }

        const chapterProgress = Math.min(100, Math.round(((highestLevel - 1) / 30) * 100));

        return {
          played,
          lobbyMeta,
          recordSub: `当前第 ${level} 关 · 收集 ${totalStars}★ · 每日通关 ${dailyCount} 次`,
          progressPercent: played ? Math.max(8, chapterProgress) : 0,
          metrics: [
            { label: "累计封瓶", value: `${totalSealed} 瓶` },
            { label: "最高连封", value: `×${maxStreak}` },
          ],
          highestLevel,
          highlightScore: bestScore,
        };
      },
    },
    {
      id: "doudizhu",
      title: "欢乐斗地主",
      shortDesc: "经典 / 不洗牌 / 残局",
      category: "card",
      featured: false,
      status: "live",
      badge: "已上线",
      href: "/games/doudizhu/",
      ctaLabel: "立即开玩",
      recordActionLabel: "去开局",
      saveKey: "doudizhu_save_v1",
      artworkSvg: `
        <svg viewBox="0 0 150 112" class="mini-art-svg" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="art-ddz-face" x1="0" y1="0" x2="0.8" y2="1">
              <stop offset="0%" stop-color="#ffffff"/>
              <stop offset="60%" stop-color="#eef5ff"/>
              <stop offset="100%" stop-color="#d2e4fa"/>
            </linearGradient>
            <filter id="art-ddz-shadow" x="-25%" y="-25%" width="150%" height="160%">
              <feDropShadow dx="0" dy="6" stdDeviation="5" flood-color="#051330" flood-opacity="0.45"/>
            </filter>
          </defs>
          <ellipse cx="75" cy="100" rx="52" ry="7" fill="#7be5ff" opacity="0.24"/>
          <g transform="translate(22, 16) rotate(-14 26 42)" filter="url(#art-ddz-shadow)">
            <rect width="50" height="72" rx="9" fill="url(#art-ddz-face)" stroke="rgba(255,255,255,0.9)" stroke-width="1.3"/>
            <text x="8" y="20" font-size="15" font-weight="800" fill="#de2b4c" font-family="-apple-system,sans-serif">A</text>
            <path d="M13 27c-2-2.8-6-1.2-6 1.8 0 2.6 3.2 4.8 6 7 2.8-2.2 6-4.4 6-7 0-3-4-4.6-6-1.8Z" fill="#de2b4c"/>
          </g>
          <g transform="translate(78, 18) rotate(14 25 40)" filter="url(#art-ddz-shadow)">
            <rect width="50" height="72" rx="9" fill="url(#art-ddz-face)" stroke="rgba(255,255,255,0.9)" stroke-width="1.3"/>
            <text x="8" y="20" font-size="15" font-weight="800" fill="#de2b4c" font-family="-apple-system,sans-serif">A</text>
            <polygon points="27,32 37,46 27,60 17,46" fill="#de2b4c"/>
          </g>
          <g transform="translate(47, 8)" filter="url(#art-ddz-shadow)">
            <rect width="56" height="80" rx="10" fill="url(#art-ddz-face)" stroke="#ffffff" stroke-width="1.6"/>
            <text x="8" y="21" font-size="17" font-weight="900" fill="#182742" font-family="-apple-system,sans-serif">A</text>
            <path d="M28 28c-6 8-14 14-14 21 0 5.5 4.2 9 8.8 9 2.6 0 4.3-1.2 5.2-2.6.9 1.4 2.6 2.6 5.2 2.6 4.6 0 8.8-3.5 8.8-9 0-7-8-13-14-21Z" fill="#182742"/>
            <path d="M28 53l-4.5 11h9L28 53Z" fill="#182742"/>
          </g>
        </svg>
      `,
      getSummary(save) {
        const beans = save && typeof save.beans === "number" ? save.beans : 10000;
        const gamesPlayed = save && typeof save.gamesPlayed === "number" ? save.gamesPlayed : 0;
        const wins = save && typeof save.wins === "number" ? save.wins : 0;
        const winRate = gamesPlayed > 0 ? Math.round((wins / gamesPlayed) * 100) : 0;
        const maxMultiplier = save && save.maxMultiplier ? save.maxMultiplier : 1;
        const clearedEndgames = save && Array.isArray(save.clearedEndgames) ? save.clearedEndgames.length : 0;
        const rankName = getDdzRankName(save ? save.exp : 0);
        const played = Boolean(save && (gamesPlayed > 0 || clearedEndgames > 0));

        return {
          played,
          lobbyMeta: played ? `${rankName} · 🪙 ${beans.toLocaleString("zh-CN")}` : "经典 / 不洗牌 / 残局",
          recordSub: `段位：${rankName} · 🪙 ${beans.toLocaleString("zh-CN")} · 残局 ${clearedEndgames}/12`,
          progressPercent: Math.min(100, Math.round((clearedEndgames / 12) * 100)),
          metrics: [
            { label: "胜率", value: `${winRate}% (${wins}/${gamesPlayed})` },
            { label: "最高倍数", value: `×${maxMultiplier}` },
          ],
          highlightScore: 0,
        };
      },
    },
    {
      id: "mahjong",
      title: "广东麻将",
      shortDesc: "推倒胡 / 鸡平胡 / 100张",
      category: "card",
      featured: false,
      status: "live",
      badge: "已上线",
      href: "/games/mahjong/",
      ctaLabel: "立即开胡",
      recordActionLabel: "去开局",
      saveKey: "gdmj_save_v1",
      syncPrefsPatch: {
        soundKey: "soundEnabled",
        hapticKey: "hapticEnabled",
      },
      artworkSvg: `
        <svg viewBox="0 0 150 112" class="mini-art-svg" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="art-mj-ivory" x1="0" y1="0" x2="0.4" y2="1">
              <stop offset="0%" stop-color="#ffffff"/>
              <stop offset="65%" stop-color="#f7f4e8"/>
              <stop offset="100%" stop-color="#ddd6be"/>
            </linearGradient>
            <linearGradient id="art-mj-jade" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#47e097"/>
              <stop offset="100%" stop-color="#0a8a4b"/>
            </linearGradient>
            <filter id="art-mj-shadow" x="-25%" y="-25%" width="150%" height="160%">
              <feDropShadow dx="0" dy="6" stdDeviation="5" flood-color="#041528" flood-opacity="0.48"/>
            </filter>
          </defs>
          <ellipse cx="75" cy="100" rx="54" ry="7" fill="#4bffc3" opacity="0.24"/>
          <g transform="translate(15, 24) rotate(-8 22 30)" filter="url(#art-mj-shadow)">
            <rect x="4" y="2" width="44" height="58" rx="9" fill="url(#art-mj-jade)"/>
            <rect x="0" y="0" width="44" height="58" rx="9" fill="url(#art-mj-ivory)" stroke="#ffffff" stroke-width="1.2"/>
            <text x="22" y="39" text-anchor="middle" font-size="27" font-weight="900" fill="#cf2c3a" font-family="PingFang SC,serif">中</text>
          </g>
          <g transform="translate(91, 24) rotate(8 22 30)" filter="url(#art-mj-shadow)">
            <rect x="4" y="2" width="44" height="58" rx="9" fill="url(#art-mj-jade)"/>
            <rect x="0" y="0" width="44" height="58" rx="9" fill="url(#art-mj-ivory)" stroke="#ffffff" stroke-width="1.2"/>
            <g fill="#168a4d">
              <rect x="11" y="12" width="6" height="15" rx="3"/>
              <rect x="27" y="12" width="6" height="15" rx="3"/>
              <rect x="11" y="31" width="6" height="15" rx="3"/>
              <rect x="27" y="31" width="6" height="15" rx="3"/>
            </g>
          </g>
          <g transform="translate(43, 10)" filter="url(#art-mj-shadow)">
            <rect x="6" y="3" width="58" height="78" rx="12" fill="url(#art-mj-jade)"/>
            <rect x="0" y="0" width="58" height="78" rx="12" fill="url(#art-mj-ivory)" stroke="#ffffff" stroke-width="1.6"/>
            <text x="29" y="52" text-anchor="middle" font-size="37" font-weight="900" fill="#0f7c43" font-family="PingFang SC,KaiTi,serif">發</text>
          </g>
        </svg>
      `,
      getSummary(save) {
        const beans = save && typeof save.beans === "number" ? save.beans : 10000;
        const gamesPlayed = save && typeof save.gamesPlayed === "number" ? save.gamesPlayed : 0;
        const wins = save && typeof save.wins === "number" ? save.wins : 0;
        const winRate = gamesPlayed > 0 ? Math.round((wins / gamesPlayed) * 100) : 0;
        const maxMultiplier = save && save.maxMultiplier ? save.maxMultiplier : 1;
        const maxHorses = save && save.maxHorses ? save.maxHorses : 0;
        const rankName = getMjRankName(save ? save.exp : 0);
        const played = Boolean(save && gamesPlayed > 0);

        return {
          played,
          lobbyMeta: played ? `${rankName} · 🪙 ${beans.toLocaleString("zh-CN")}` : "推倒胡 / 鸡平胡 / 100张",
          recordSub: `段位：${rankName} · 🪙 ${beans.toLocaleString("zh-CN")} · 最高中${maxHorses}马`,
          progressPercent: Math.min(100, Math.round(((save && save.exp) || 0) / 34)),
          metrics: [
            { label: "胡牌率", value: `${winRate}% (${wins}/${gamesPlayed})` },
            { label: "最高倍数", value: `×${maxMultiplier}` },
          ],
          highlightScore: 0,
        };
      },
    },
  ];

  function safeGetStorage(storage) {
    if (storage) return storage;
    try {
      return root.localStorage;
    } catch (_) {
      return null;
    }
  }

  function readJson(key, storage) {
    const store = safeGetStorage(storage);
    if (!store || !key) return null;
    try {
      const raw = store.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function writeJson(key, value, storage) {
    const store = safeGetStorage(storage);
    if (!store || !key) return;
    try {
      store.setItem(key, JSON.stringify(value));
    } catch (_) {}
  }

  function loadPrefs(storage) {
    const parsed = readJson(HUB_PREFS_KEY, storage) || {};
    const nickname =
      typeof parsed.nickname === "string" && parsed.nickname.trim()
        ? parsed.nickname.trim()
        : "大鱼";
    return {
      nickname,
      reserved: parsed.reserved && typeof parsed.reserved === "object" ? parsed.reserved : {},
      soundEnabled: typeof parsed.soundEnabled === "boolean" ? parsed.soundEnabled : null,
      hapticEnabled: typeof parsed.hapticEnabled === "boolean" ? parsed.hapticEnabled : null,
    };
  }

  function savePrefs(prefs, storage) {
    writeJson(HUB_PREFS_KEY, prefs, storage);
  }

  function readGameSave(game, storage) {
    if (!game || !game.saveKey) return null;
    return readJson(game.saveKey, storage);
  }

  function resolveEffectiveAudioPrefs(prefs, storage) {
    let soundEnabled = prefs.soundEnabled;
    let hapticEnabled = prefs.hapticEnabled;

    if (soundEnabled === null || hapticEnabled === null) {
      for (const game of GAMES) {
        if (!game.syncPrefsPatch || !game.saveKey) continue;
        const save = readGameSave(game, storage);
        if (!save) continue;
        if (soundEnabled === null && game.syncPrefsPatch.soundKey in save) {
          soundEnabled = save[game.syncPrefsPatch.soundKey] !== false;
        }
        if (hapticEnabled === null && game.syncPrefsPatch.hapticKey in save) {
          hapticEnabled = save[game.syncPrefsPatch.hapticKey] !== false;
        }
      }
    }

    return {
      soundEnabled: soundEnabled !== null ? soundEnabled : true,
      hapticEnabled: hapticEnabled !== null ? hapticEnabled : true,
    };
  }

  function syncPrefsToGames(patch, storage) {
    for (const game of GAMES) {
      if (!game.syncPrefsPatch || !game.saveKey) continue;
      const savePatch = {};
      if (typeof patch.soundEnabled === "boolean" && game.syncPrefsPatch.soundKey) {
        savePatch[game.syncPrefsPatch.soundKey] = patch.soundEnabled;
      }
      if (typeof patch.hapticEnabled === "boolean" && game.syncPrefsPatch.hapticKey) {
        savePatch[game.syncPrefsPatch.hapticKey] = patch.hapticEnabled;
      }
      if (Object.keys(savePatch).length === 0) continue;
      const current = readGameSave(game, storage) || {};
      writeJson(game.saveKey, Object.assign({}, current, savePatch), storage);
    }
  }

  function clearAllGameSaves(storage) {
    const store = safeGetStorage(storage);
    if (!store) return [];
    const removedKeys = [];
    for (const game of GAMES) {
      const keys = [];
      if (game.saveKey) keys.push(game.saveKey);
      if (Array.isArray(game.extraSaveKeys)) {
        for (const extraKey of game.extraSaveKeys) {
          if (extraKey) keys.push(extraKey);
        }
      }
      for (const key of keys) {
        try {
          store.removeItem(key);
          removedKeys.push(key);
        } catch (_) {}
      }
    }
    return removedKeys;
  }

  function getGameById(gameId) {
    return GAMES.find((game) => game.id === gameId) || null;
  }

  function getLiveGames() {
    return GAMES.filter((game) => game.status === "live");
  }

  function getUpcomingGames() {
    return GAMES.filter((game) => game.status === "upcoming");
  }

  function getFeaturedGames() {
    return GAMES.filter((game) => game.featured && game.status === "live");
  }

  function getGridCategories() {
    const gridGames = GAMES.filter((game) => !game.featured);
    return CATEGORIES.map((category) => ({
      id: category.id,
      label: category.label,
      caption: category.caption,
      games: gridGames.filter((game) => game.category === category.id),
    })).filter((category) => category.games.length > 0);
  }

  function collectQuickLinks() {
    const links = [];
    for (const game of getLiveGames()) {
      if (!Array.isArray(game.quickLinks)) continue;
      for (const item of game.quickLinks) {
        links.push({
          gameId: game.id,
          label: item.label,
          href: item.href,
        });
      }
    }
    return links;
  }

  function evaluateSummaries(storage) {
    return GAMES.map((game) => {
      const save = readGameSave(game, storage);
      const summary =
        game.status === "live" && typeof game.getSummary === "function"
          ? game.getSummary(save)
          : null;
      return { game, save, summary };
    });
  }

  function buildOverviewKpis(entries) {
    const liveEntries = entries.filter((entry) => entry.game.status === "live");
    const playedCount = liveEntries.filter((entry) => entry.summary && entry.summary.played).length;

    let highestLevel = 1;
    let bestScore = 0;
    for (const entry of liveEntries) {
      if (!entry.summary) continue;
      if (typeof entry.summary.highestLevel === "number" && entry.summary.highestLevel > highestLevel) {
        highestLevel = entry.summary.highestLevel;
      }
      if (typeof entry.summary.highlightScore === "number" && entry.summary.highlightScore > bestScore) {
        bestScore = entry.summary.highlightScore;
      }
    }

    return [
      {
        id: "stat-games-count",
        label: "已畅玩游戏",
        value: `${playedCount} / ${liveEntries.length}`,
      },
      {
        id: "stat-highest-level",
        label: "最高闯关",
        value: `第 ${highestLevel} 关`,
      },
      {
        id: "stat-best-score",
        label: "历史最高分",
        value: String(bestScore),
      },
    ];
  }

  const api = {
    HUB_PREFS_KEY,
    CATEGORIES,
    GAMES,
    loadPrefs,
    savePrefs,
    readGameSave,
    resolveEffectiveAudioPrefs,
    syncPrefsToGames,
    clearAllGameSaves,
    getGameById,
    getLiveGames,
    getUpcomingGames,
    getFeaturedGames,
    getGridCategories,
    collectQuickLinks,
    evaluateSummaries,
    buildOverviewKpis,
  };

  root.DayuGameRegistry = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
