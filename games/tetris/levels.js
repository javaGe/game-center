/* ============================================================
   关卡配置、模式生成、皮肤色板、成就定义 & 方块形状库
   ============================================================ */

(function (global) {
  const SKINS = [
    {
      id: "ocean",
      name: "深海秘境",
      tag: "默认经典",
      particleStyle: "bubble",
      swatchBg: "linear-gradient(135deg, #2773e3, #5ad0c8)",
      boardBg: "#1f2b5e",
      cellBg: "#223067",
      cellInner: "#1a2554",
      gridLine: "#162049",
      palette: {
        r: { base: "#c84038", top: "#e56a5d", left: "#d75247", right: "#a92f28", bottom: "#8a221c" },
        o: { base: "#e6852a", top: "#faa953", left: "#f1963c", right: "#ca6c19", bottom: "#a6540d" },
        y: { base: "#e4be47", top: "#f9df7b", left: "#efd061", right: "#c8a02e", bottom: "#a6801c" },
        g: { base: "#67aa44", top: "#8fd168", left: "#7bbd55", right: "#4f8d30", bottom: "#3c7122" },
        c: { base: "#57a6e0", top: "#87ccf8", left: "#6fb8ee", right: "#3f89c4", bottom: "#2d6ea4" },
        b: { base: "#5263d8", top: "#7c8df7", left: "#6677e8", right: "#3e4db8", bottom: "#2e3b99" },
        p: { base: "#9c57d8", top: "#c284f5", left: "#ae6ce8", right: "#7d3db8", bottom: "#612a94" },
      },
    },
    {
      id: "starry",
      name: "梦幻星空",
      tag: "霓虹晶石",
      particleStyle: "star",
      swatchBg: "linear-gradient(135deg, #1b1647, #6d3fd4)",
      boardBg: "#18133c",
      cellBg: "#211b4f",
      cellInner: "#17123b",
      gridLine: "#120e30",
      palette: {
        r: { base: "#e8487a", top: "#ff7ba5", left: "#f55f8e", right: "#c42d5e", bottom: "#9c1e47" },
        o: { base: "#f59242", top: "#ffb873", left: "#fca559", right: "#d47328", bottom: "#ad5617" },
        y: { base: "#f2cf46", top: "#ffea82", left: "#fadc61", right: "#d1ac28", bottom: "#aa8717" },
        g: { base: "#38c991", top: "#6ef0bc", left: "#52dfa7", right: "#24a673", bottom: "#18855a" },
        c: { base: "#3ebef5", top: "#7ae0ff", left: "#58cef9", right: "#259bd4", bottom: "#187cb0" },
        b: { base: "#666eff", top: "#959cff", left: "#7d84ff", right: "#4c54db", bottom: "#3940b5" },
        p: { base: "#b85cff", top: "#da94ff", left: "#c976ff", right: "#963ee0", bottom: "#772bb8" },
      },
    },
    {
      id: "wood",
      name: "暖木工坊",
      tag: "治愈原木",
      particleStyle: "spark",
      swatchBg: "linear-gradient(135deg, #8e5932, #d49b66)",
      boardBg: "#4a2c18",
      cellBg: "#57351e",
      cellInner: "#442815",
      gridLine: "#382010",
      palette: {
        r: { base: "#c75442", top: "#e37b68", left: "#d56754", right: "#a63d2d", bottom: "#852d1f" },
        o: { base: "#df8b3c", top: "#f5b067", left: "#eb9e52", right: "#bf6f24", bottom: "#9c5616" },
        y: { base: "#dfb953", top: "#f5da84", left: "#ebc96b", right: "#bf9938", bottom: "#9c7923" },
        g: { base: "#6d9e52", top: "#95c478", left: "#81b164", right: "#55823c", bottom: "#41682b" },
        c: { base: "#579cb0", top: "#82c3d6", left: "#6cb0c4", right: "#407e91", bottom: "#306475" },
        b: { base: "#5871b3", top: "#8199d9", left: "#6c85c7", right: "#425894", bottom: "#314478" },
        p: { base: "#9a66a8", top: "#be8ecb", left: "#ac7ab9", right: "#7e4d8c", bottom: "#633970" },
      },
    },
    {
      id: "sakura",
      name: "樱花物语",
      tag: "温柔粉彩",
      particleStyle: "petal",
      swatchBg: "linear-gradient(135deg, #6978df, #f5a6cc)",
      boardBg: "#332757",
      cellBg: "#3d3066",
      cellInner: "#2f2452",
      gridLine: "#251c42",
      palette: {
        r: { base: "#ea658c", top: "#ff94b3", left: "#f47ca0", right: "#c94970", bottom: "#a33557" },
        o: { base: "#f4986c", top: "#ffbe9c", left: "#faab84", right: "#d4794e", bottom: "#b05d36" },
        y: { base: "#f0cb65", top: "#ffe799", left: "#f7d97e", right: "#cfab48", bottom: "#ab8a31" },
        g: { base: "#63c79e", top: "#92e8c4", left: "#7ad9b1", right: "#48a680", bottom: "#358766" },
        c: { base: "#63b7f2", top: "#94d4ff", left: "#7ac6f8", right: "#4798d1", bottom: "#347bb0" },
        b: { base: "#7983eb", top: "#a6afff", left: "#8f99f5", right: "#5d67cc", bottom: "#4851ab" },
        p: { base: "#bd7ae8", top: "#dca8ff", left: "#cc91f4", right: "#9e5cc9", bottom: "#7f44a8" },
      },
    },
  ];

  const ACHIEVEMENTS = [
    { id: "first_win", icon: "🌊", title: "初入深海", desc: "首次通关任意冒险关卡" },
    { id: "combo_5", icon: "🔥", title: "连击大师", desc: "单局达成 5 连击及以上" },
    { id: "multi_3", icon: "⚡", title: "一击三消", desc: "单次落子同时消除 3 行/列以上" },
    { id: "all_clear", icon: "✨", title: "完美全消", desc: "清空整个 8×8 棋盘" },
    { id: "color_master", icon: "🎨", title: "同色大师", desc: "触发 1 次整行/列同色暴击" },
    { id: "pearl_hunter", icon: "🫧", title: "珍珠猎人", desc: "累计收集 10 颗深海珍珠" },
    { id: "endless_1000", icon: "🏆", title: "无尽破千", desc: "经典无尽模式单局突破 1000 分" },
    { id: "daily_clear", icon: "📅", title: "每日打卡", desc: "完成 1 次每日挑战" },
  ];

  const COLOR_KEYS = ["r", "o", "y", "g", "c", "b", "p"];

  // Classic Block Blast / 俄罗斯方块消消乐 piece catalog
  const PIECE_TEMPLATES = [
    // Small / helper pieces
    { id: "dot1", weight: 2, cells: [[1]] },
    { id: "h2", weight: 5, cells: [[1, 1]] },
    { id: "v2", weight: 5, cells: [[1], [1]] },
    { id: "h3", weight: 7, cells: [[1, 1, 1]] },
    { id: "v3", weight: 7, cells: [[1], [1], [1]] },
    { id: "h4", weight: 6, cells: [[1, 1, 1, 1]] },
    { id: "v4", weight: 6, cells: [[1], [1], [1], [1]] },
    { id: "h5", weight: 3, cells: [[1, 1, 1, 1, 1]] },
    { id: "v5", weight: 3, cells: [[1], [1], [1], [1], [1]] },

    // Squares & rectangles
    { id: "sq2", weight: 8, cells: [[1, 1], [1, 1]] },
    { id: "rect2x3", weight: 5, cells: [[1, 1], [1, 1], [1, 1]] },
    { id: "rect3x2", weight: 5, cells: [[1, 1, 1], [1, 1, 1]] },
    { id: "sq3", weight: 3, cells: [[1, 1, 1], [1, 1, 1], [1, 1, 1]] },

    // Small corners (3 cells)
    { id: "c3_a", weight: 5, cells: [[1, 0], [1, 1]] },
    { id: "c3_b", weight: 5, cells: [[0, 1], [1, 1]] },
    { id: "c3_c", weight: 5, cells: [[1, 1], [1, 0]] },
    { id: "c3_d", weight: 5, cells: [[1, 1], [0, 1]] },

    // Tetromino T (4 rotations)
    { id: "t_up", weight: 6, cells: [[0, 1, 0], [1, 1, 1]] },
    { id: "t_down", weight: 5, cells: [[1, 1, 1], [0, 1, 0]] },
    { id: "t_left", weight: 4, cells: [[0, 1], [1, 1], [0, 1]] },
    { id: "t_right", weight: 4, cells: [[1, 0], [1, 1], [1, 0]] },

    // Tetromino L & J
    { id: "l_a", weight: 5, cells: [[1, 0], [1, 0], [1, 1]] },
    { id: "l_b", weight: 5, cells: [[0, 1], [0, 1], [1, 1]] },
    { id: "l_c", weight: 5, cells: [[1, 1, 1], [1, 0, 0]] },
    { id: "l_d", weight: 5, cells: [[1, 1, 1], [0, 0, 1]] },
    { id: "l_e", weight: 4, cells: [[1, 1], [1, 0], [1, 0]] },
    { id: "l_f", weight: 4, cells: [[1, 1], [0, 1], [0, 1]] },

    // Big L (5 cells)
    { id: "bigL_a", weight: 3, cells: [[1, 0, 0], [1, 0, 0], [1, 1, 1]] },
    { id: "bigL_b", weight: 3, cells: [[0, 0, 1], [0, 0, 1], [1, 1, 1]] },
    { id: "bigL_c", weight: 3, cells: [[1, 1, 1], [1, 0, 0], [1, 0, 0]] },
    { id: "bigL_d", weight: 3, cells: [[1, 1, 1], [0, 0, 1], [0, 0, 1]] },

    // S & Z tetrominoes
    { id: "s_h", weight: 4, cells: [[0, 1, 1], [1, 1, 0]] },
    { id: "z_h", weight: 4, cells: [[1, 1, 0], [0, 1, 1]] },
    { id: "s_v", weight: 3, cells: [[1, 0], [1, 1], [0, 1]] },
    { id: "z_v", weight: 3, cells: [[0, 1], [1, 1], [1, 0]] },
  ];

  // Handcrafted levels 1..15 (varied pacing: score / pearl collection / ice breaking)
  const HANDCRAFTED_LEVELS = [
    {
      level: 1,
      goalType: "score",
      target: 100,
      name: "初入深海",
      grid: [
        "........",
        "........",
        "..cc....",
        "..cc..yy",
        "yy..cc..",
        "....cc..",
        "........",
        "........",
      ],
    },
    {
      level: 2,
      goalType: "score",
      target: 130,
      name: "珊瑚双塔",
      grid: [
        "........",
        ".gg..gg.",
        ".gg..gg.",
        ".oo..oo.",
        ".oo..oo.",
        ".bb..bb.",
        "........",
        "........",
      ],
    },
    {
      level: 3,
      goalType: "pearl",
      target: 150,
      goalTarget: 4,
      name: "海星采珠",
      pearls: [
        [1, 3],
        [3, 1],
        [3, 5],
        [5, 4],
      ],
      grid: [
        "........",
        "...yy...",
        "..yoo...",
        ".yoooy..",
        "..oooy..",
        "...yy...",
        "........",
        "........",
      ],
    },
    {
      level: 4,
      goalType: "score",
      target: 170,
      name: "潮汐波浪",
      grid: [
        "cc......",
        ".cc.....",
        "..cc..bb",
        "...ccbb.",
        "....bb..",
        "gg......",
        ".gg.....",
        "........",
      ],
    },
    {
      level: 5,
      goalType: "ice",
      target: 185,
      goalTarget: 4,
      name: "极地宝库",
      iceCells: [
        [3, 3],
        [3, 4],
        [4, 3],
        [4, 4],
      ],
      grid: [
        "rr....yy",
        "r......y",
        "........",
        "...cc...",
        "...cc...",
        "........",
        "g......o",
        "gg....oo",
      ],
    },
    {
      level: 6,
      goalType: "pearl",
      target: 200,
      goalTarget: 5,
      name: "红心采珠",
      pearls: [
        [1, 3],
        [2, 5],
        [3, 2],
        [4, 4],
        [6, 3],
      ],
      grid: [
        "g.yyy...",
        "g.ryrr..",
        "r.orrrr.",
        "r.rrror.",
        "..rror..",
        "..rrr...",
        "...r....",
        "o.......",
      ],
    },
    {
      level: 7,
      goalType: "score",
      target: 220,
      name: "棋盘星阵",
      grid: [
        "........",
        ".b.c.b..",
        "..c.c...",
        ".b.y.b..",
        "..c.c...",
        ".b.c.b..",
        "........",
        "........",
      ],
    },
    {
      level: 8,
      goalType: "ice",
      target: 245,
      goalTarget: 6,
      name: "冰封城堡",
      iceCells: [
        [2, 3],
        [2, 4],
        [3, 1],
        [3, 6],
        [5, 2],
        [5, 5],
      ],
      grid: [
        "........",
        ".y....y.",
        ".y.rr.y.",
        ".bb..bb.",
        ".b....b.",
        ".cc..cc.",
        "........",
        "........",
      ],
    },
    {
      level: 9,
      goalType: "pearl",
      target: 270,
      goalTarget: 5,
      name: "双翼采珠",
      pearls: [
        [1, 1],
        [1, 6],
        [3, 2],
        [3, 5],
        [4, 3],
      ],
      grid: [
        "g......g",
        "gg....gg",
        ".go..og.",
        "..oooo..",
        "...yy...",
        "........",
        "..c..c..",
        "........",
      ],
    },
    {
      level: 10,
      goalType: "pearl",
      target: 300,
      goalTarget: 6,
      name: "珍珠王冠",
      pearls: [
        [1, 1],
        [1, 3],
        [1, 6],
        [3, 2],
        [3, 5],
        [5, 3],
      ],
      grid: [
        "........",
        ".y.oo.y.",
        ".yyooyy.",
        ".yr..ry.",
        ".rrrrrr.",
        "..bbbb..",
        "........",
        "........",
      ],
    },
    {
      level: 11,
      goalType: "ice",
      target: 330,
      goalTarget: 6,
      name: "冰晶迷宫",
      iceCells: [
        [1, 2],
        [1, 5],
        [3, 3],
        [3, 4],
        [4, 3],
        [5, 1],
      ],
      grid: [
        "........",
        ".cccccc.",
        ".c....c.",
        ".c.yy.c.",
        ".c.y..c.",
        ".c....c.",
        "........",
        "........",
      ],
    },
    {
      level: 12,
      goalType: "score",
      target: 360,
      name: "深海之巅",
      grid: [
        "...bb...",
        "..bccb..",
        ".bcggcb.",
        ".cg..gc.",
        "..g..g..",
        ".oo..oo.",
        "..r..r..",
        "........",
      ],
    },
    {
      level: 13,
      goalType: "pearl",
      target: 390,
      goalTarget: 6,
      name: "珊瑚珠链",
      pearls: [
        [1, 2],
        [2, 5],
        [3, 3],
        [4, 4],
        [5, 2],
        [6, 5],
      ],
      grid: [
        "........",
        "..cc....",
        "..c..pp.",
        "...pp...",
        "...yy...",
        "..yy..g.",
        ".....gg.",
        "........",
      ],
    },
    {
      level: 14,
      goalType: "ice",
      target: 420,
      goalTarget: 8,
      name: "极地十字",
      iceCells: [
        [1, 3],
        [1, 4],
        [3, 1],
        [3, 6],
        [4, 1],
        [4, 6],
        [6, 3],
        [6, 4],
      ],
      grid: [
        "........",
        "...cc...",
        "...bb...",
        ".cb..bc.",
        ".cb..bc.",
        "...bb...",
        "...cc...",
        "........",
      ],
    },
    {
      level: 15,
      goalType: "score",
      target: 460,
      name: "潮汐殿堂",
      grid: [
        ".rr..rr.",
        "r..oo..r",
        "..o..o..",
        ".y.cc.y.",
        ".y.cc.y.",
        "..g..g..",
        "p..bb..p",
        ".pp..pp.",
      ],
    },
  ];

  function parseGrid(rows, pearls = [], iceCells = []) {
    const pearlSet = new Set(pearls.map(([r, c]) => `${r},${c}`));
    const iceSet = new Set(iceCells.map(([r, c]) => `${r},${c}`));
    const grid = [];
    for (let r = 0; r < 8; r++) {
      const row = [];
      const str = rows[r] || "........";
      for (let c = 0; c < 8; c++) {
        const ch = str[c];
        if (ch && ch !== ".") {
          const cell = { color: ch };
          if (pearlSet.has(`${r},${c}`)) cell.pearl = true;
          if (iceSet.has(`${r},${c}`)) cell.ice = 1;
          row.push(cell);
        } else {
          row.push(null);
        }
      }
      grid.push(row);
    }
    return grid;
  }

  // Deterministic seeded pseudo-random generator for endless levels 13+
  function seededRand(seed) {
    let state = seed >>> 0;
    return function () {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }

  function hasFullLine(grid) {
    for (let r = 0; r < 8; r++) {
      if (grid[r].every((v) => v !== null)) return true;
    }
    for (let c = 0; c < 8; c++) {
      let full = true;
      for (let r = 0; r < 8; r++) {
        if (grid[r][c] === null) {
          full = false;
          break;
        }
      }
      if (full) return true;
    }
    return false;
  }

  function buildProceduralGrid(rng, targetPairs, goalType, specialCount) {
    const grid = Array.from({ length: 8 }, () => Array(8).fill(null));
    const colors = [
      COLOR_KEYS[Math.floor(rng() * COLOR_KEYS.length)],
      COLOR_KEYS[Math.floor(rng() * COLOR_KEYS.length)],
      COLOR_KEYS[Math.floor(rng() * COLOR_KEYS.length)],
    ];
    const occupiedCoords = [];
    let placed = 0;
    let attempts = 0;
    while (placed < targetPairs && attempts < 180) {
      attempts++;
      const r = 1 + Math.floor(rng() * 6);
      const c = Math.floor(rng() * 4);
      const mirrorC = 7 - c;
      if (!grid[r][c] && !grid[r][mirrorC]) {
        const col = colors[Math.floor(rng() * colors.length)];
        grid[r][c] = { color: col };
        grid[r][mirrorC] = { color: col };
        if (hasFullLine(grid)) {
          grid[r][c] = null;
          grid[r][mirrorC] = null;
        } else {
          occupiedCoords.push([r, c], [r, mirrorC]);
          placed++;
        }
      }
    }

    if ((goalType === "pearl" || goalType === "ice") && occupiedCoords.length > 0) {
      for (let i = occupiedCoords.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [occupiedCoords[i], occupiedCoords[j]] = [occupiedCoords[j], occupiedCoords[i]];
      }
      const count = Math.min(specialCount, occupiedCoords.length);
      for (let i = 0; i < count; i++) {
        const [r, c] = occupiedCoords[i];
        if (goalType === "pearl") grid[r][c].pearl = true;
        if (goalType === "ice") grid[r][c].ice = 1;
      }
      return { grid, actualSpecial: count };
    }
    return { grid, actualSpecial: 0 };
  }

  function getLevelConfig(levelNum) {
    const num = Math.max(1, Math.floor(levelNum));
    const preset = HANDCRAFTED_LEVELS.find((l) => l.level === num);
    if (preset) {
      return {
        level: preset.level,
        goalType: preset.goalType || "score",
        target: preset.target,
        goalTarget: preset.goalTarget || preset.target,
        name: preset.name,
        grid: parseGrid(preset.grid, preset.pearls || [], preset.iceCells || []),
        initialTray: preset.initialTray || null,
      };
    }

    // Endless procedural symmetric levels for level 16+
    const cycle = num % 3;
    const goalType = cycle === 1 ? "pearl" : cycle === 2 ? "ice" : "score";
    const target = 460 + (num - 15) * 40;
    const specialCount =
      goalType === "pearl"
        ? Math.min(10, 6 + Math.floor((num - 15) / 3))
        : Math.min(10, 6 + Math.floor((num - 15) / 2));
    const rng = seededRand(num * 7919 + 1337);
    const pairs = 8 + (num % 5);
    const { grid, actualSpecial } = buildProceduralGrid(rng, pairs, goalType, specialCount);

    const prefix = goalType === "pearl" ? "珠光海域" : goalType === "ice" ? "极地海域" : "无尽海域";
    return {
      level: num,
      goalType,
      target,
      goalTarget: goalType === "score" ? target : actualSpecial,
      name: `${prefix} ${num}`,
      grid,
      initialTray: null,
    };
  }

  function getTodayKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function getDailyChallengeConfig(dateKey = getTodayKey()) {
    const digits = Number(dateKey.replace(/-/g, "")) || 20261203;
    const rng = seededRand(digits * 2654435761 + 97);
    const isIce = digits % 2 === 0;
    const goalType = isIce ? "ice" : "pearl";
    const { grid, actualSpecial } = buildProceduralGrid(rng, 10, goalType, 6);
    return {
      dateKey,
      level: 0,
      goalType,
      target: 280,
      goalTarget: actualSpecial,
      name: isIce ? "今日破冰挑战" : "今日采珠挑战",
      grid,
      initialTray: null,
      seed: digits * 131 + 17,
    };
  }

  function getEndlessConfig() {
    return {
      level: 0,
      goalType: "endless",
      target: 0,
      goalTarget: 0,
      name: "经典无尽",
      grid: Array.from({ length: 8 }, () => Array(8).fill(null)),
      initialTray: null,
    };
  }

  global.GAME_DATA = {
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
  };
})(window);
