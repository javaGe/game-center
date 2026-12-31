/* ============================================================
   广东麻将 — 纯函数核心规则引擎
   支持三大模式：广东推倒胡 / 广东鸡平胡 / 广东100张
   内置：带0~4鬼牌微秒级DP判胡与查听、全套广东番型算分、
         买马/一码全中、抢杠/点杠花包三家、跟庄、节节高、杠分独立结算
   无 DOM 依赖，可直接在浏览器与 Node 单测环境复用
   ============================================================ */

(function (global) {
  "use strict";

  /* ==================== 牌面常量（0..33） ==================== */
  const SUITS = ["m", "p", "s", "z"];
  const SUIT_LABEL = { m: "万", p: "筒", s: "条", z: "字" };
  const CN_NUM = ["", "一", "二", "三", "四", "五", "六", "七", "八", "九"];
  const HONOR_NAMES = ["东风", "南风", "西风", "北风", "红中", "发财", "白板"];
  const HONOR_SHORT = ["东", "南", "西", "北", "中", "发", "白"];
  const WIND_LABELS = ["东", "南", "西", "北"];

  const TILES = [];
  for (let id = 0; id < 34; id++) {
    if (id < 9) {
      const rank = id + 1;
      TILES.push({
        id,
        suit: "m",
        rank,
        code: `m${rank}`,
        name: `${CN_NUM[rank]}万`,
        yueName: `${CN_NUM[rank]}萬`,
        short: `${rank}万`,
        isTerminal: rank === 1 || rank === 9,
        isHonor: false,
      });
    } else if (id < 18) {
      const rank = id - 8;
      TILES.push({
        id,
        suit: "p",
        rank,
        code: `p${rank}`,
        name: `${CN_NUM[rank]}筒`,
        yueName: `${CN_NUM[rank]}筒`,
        short: `${rank}筒`,
        isTerminal: rank === 1 || rank === 9,
        isHonor: false,
      });
    } else if (id < 27) {
      const rank = id - 17;
      TILES.push({
        id,
        suit: "s",
        rank,
        code: `s${rank}`,
        name: `${CN_NUM[rank]}条`,
        yueName: `${CN_NUM[rank]}索`,
        short: `${rank}条`,
        isTerminal: rank === 1 || rank === 9,
        isHonor: false,
      });
    } else {
      const rank = id - 26; // 1..7
      TILES.push({
        id,
        suit: "z",
        rank,
        code: `z${rank}`,
        name: HONOR_NAMES[rank - 1],
        yueName: HONOR_NAMES[rank - 1],
        short: HONOR_SHORT[rank - 1],
        isTerminal: false,
        isHonor: true,
      });
    }
  }

  const ORPHAN_IDS = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
  const ORPHAN_SET = new Set(ORPHAN_IDS);
  const RED_DRAGON_ID = 31;

  /* ==================== 三大模式、场次、段位与皮肤 ==================== */
  const MODES = [
    {
      id: "tuidaohu",
      name: "推倒胡",
      fullName: "广东推倒胡",
      subtitle: "红中做鬼 · 买马爆豆 · 不可吃",
      deckType: "136",
    },
    {
      id: "jipinghu",
      name: "鸡平胡",
      fullName: "广东鸡平胡",
      subtitle: "正宗广式番型 · 爆胡封顶 · 可吃",
      deckType: "136",
    },
    {
      id: "hundred",
      name: "100张",
      fullName: "广东100张",
      subtitle: "去万字快节奏 · 高频清一色买6马",
      deckType: "100",
    },
  ];

  const DEFAULT_RULES = {
    tuidaohu: {
      mode: "tuidaohu",
      deckType: "136",
      ghostMode: "zhong", // "none" | "zhong" | "flip"
      allowDianpao: false, // 默认仅自摸 + 抢杠胡
      allowChi: false,
      noGhostDouble: true, // 无鬼加倍 ×2
      fourGhostHu: true, // 四鬼直接胡
      horseCount: 4, // 0 | 2 | 4 | 6 | 8 | -1(一码全中)
      horseMode: "base", // "base" 马跟底 | "gang" 马跟杠
      qiangGangBao: true, // 抢杠胡包三家
      dianGangHuaBao: true, // 点杠杠上开花包三家
      genZhuang: true, // 跟庄
      jieJieGao: true, // 节节高（连庄底分递增）
      huangZhuangNoGang: true, // 流局不结杠分
      capFan: 0, // 0 = 不封顶
    },
    jipinghu: {
      mode: "jipinghu",
      deckType: "136",
      ghostMode: "none",
      allowDianpao: true,
      allowChi: true,
      noGhostDouble: false,
      fourGhostHu: false,
      horseCount: 4,
      horseMode: "base",
      qiangGangBao: true,
      dianGangHuaBao: true,
      genZhuang: false,
      jieJieGao: false,
      huangZhuangNoGang: true,
      capFan: 3, // 3番爆胡封顶（大牌破顶）
    },
    hundred: {
      mode: "hundred",
      deckType: "100",
      ghostMode: "zhong",
      allowDianpao: false,
      allowChi: false,
      noGhostDouble: true,
      fourGhostHu: true,
      horseCount: 6,
      horseMode: "base",
      qiangGangBao: true,
      dianGangHuaBao: true,
      genZhuang: true,
      jieJieGao: true,
      huangZhuangNoGang: true,
      capFan: 0,
    },
  };

  const ROOMS = [
    { id: "novice", name: "新手茶楼", baseStake: 100, minBeans: 0, badge: "轻松练手", color: "#2dd88c" },
    { id: "advanced", name: "荔湾雀馆", baseStake: 500, minBeans: 3000, badge: "人气推荐", color: "#39b6ff" },
    { id: "master", name: "珠江尊享", baseStake: 2000, minBeans: 15000, badge: "高倍买马", color: "#ffbd38" },
    { id: "legend", name: "岭南雀神", baseStake: 5000, minBeans: 50000, badge: "一局翻身", color: "#ff5c7c" },
  ];

  const RANKS_LADDER = [
    { id: 0, name: "雀童", minExp: 0, icon: "🀄" },
    { id: 1, name: "茶客", minExp: 120, icon: "🍵" },
    { id: 2, name: "雀士", minExp: 300, icon: "🎋" },
    { id: 3, name: "雀师", minExp: 580, icon: "🏮" },
    { id: 4, name: "雀豪", minExp: 980, icon: "💎" },
    { id: 5, name: "雀圣", minExp: 1550, icon: "🏆" },
    { id: 6, name: "雀王", minExp: 2300, icon: "👑" },
    { id: 7, name: "岭南雀神", minExp: 3400, icon: "🐉" },
  ];

  const SKINS = [
    {
      id: "jade",
      name: "欢乐翠玉绿",
      desc: "腾讯欢乐麻将经典翠绿绒桌",
      preview: "linear-gradient(135deg, #1b9b68, #0a5136)",
    },
    {
      id: "royal",
      name: "岭南红木金",
      desc: "喜庆广府茶楼红木镶金牌桌",
      preview: "linear-gradient(135deg, #982c36, #491018)",
    },
    {
      id: "azure",
      name: "青花玉石蓝",
      desc: "雅致青花瓷蓝玉牌桌",
      preview: "linear-gradient(135deg, #1a6db5, #0a2d5c)",
    },
  ];

  const ACHIEVEMENTS = [
    { id: "first_hu", name: "首胡开张", icon: "🀄", desc: "赢得第一局广东麻将" },
    { id: "zimo_5", name: "自摸达人", icon: "✨", desc: "累计完成 5 次自摸胡牌" },
    { id: "qingyise", name: "清一色大师", icon: "💎", desc: "胡出清一色或字一色大牌" },
    { id: "full_horse", name: "马到成功", icon: "🐎", desc: "单局买马命中 3 匹及以上" },
    { id: "qianggang", name: "截胡神手", icon: "⚡", desc: "成功打出一次抢杠胡" },
    { id: "gangkai", name: "杠上开花", icon: "🌸", desc: "开杠补牌直接自摸胡牌" },
    { id: "seven_pairs", name: "七星报喜", icon: "🌟", desc: "胡出七对或豪华七对" },
    { id: "hundred_win", name: "百张快枪", icon: "🔥", desc: "在广东100张模式中胡牌" },
  ];

  function getDefaultRules(mode) {
    const base = DEFAULT_RULES[mode] || DEFAULT_RULES.tuidaohu;
    return { ...base };
  }

  function getActiveTileIds(deckType) {
    if (deckType === "100") {
      const ids = [];
      for (let i = 9; i < 34; i++) ids.push(i);
      return ids;
    }
    const ids = [];
    for (let i = 0; i < 34; i++) ids.push(i);
    return ids;
  }

  function getRankForExp(exp) {
    let current = RANKS_LADDER[0];
    for (const r of RANKS_LADDER) {
      if ((exp || 0) >= r.minExp) current = r;
    }
    return current;
  }

  function getNextRank(exp) {
    for (const r of RANKS_LADDER) {
      if ((exp || 0) < r.minExp) return r;
    }
    return null;
  }

  /* ==================== 洗牌与鬼牌计算 ==================== */
  function createDeck(deckType) {
    const ids = getActiveTileIds(deckType);
    const deck = [];
    let uid = 1;
    for (const id of ids) {
      for (let copy = 0; copy < 4; copy++) {
        deck.push({ uid: uid++, id });
      }
    }
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = deck[i];
      deck[i] = deck[j];
      deck[j] = tmp;
    }
    return deck;
  }

  function getNextGhostId(flippedId) {
    if (flippedId == null || flippedId < 0 || flippedId > 33) return -1;
    if (flippedId < 9) return (flippedId + 1) % 9;
    if (flippedId < 18) return 9 + ((flippedId - 9 + 1) % 9);
    if (flippedId < 27) return 18 + ((flippedId - 18 + 1) % 9);
    if (flippedId < 31) return 27 + ((flippedId - 27 + 1) % 4);
    return 31 + ((flippedId - 31 + 1) % 3);
  }

  function isGhostTile(tileId, ghostId) {
    return ghostId != null && ghostId >= 0 && tileId === ghostId;
  }

  function sortHand(hand, ghostId) {
    return hand.slice().sort((a, b) => {
      const ag = isGhostTile(a.id, ghostId) ? 0 : 1;
      const bg = isGhostTile(b.id, ghostId) ? 0 : 1;
      if (ag !== bg) return ag - bg; // 鬼牌固定排在最左侧，醒目直观
      if (a.id !== b.id) return a.id - b.id;
      return a.uid - b.uid;
    });
  }

  /* ==================== 带鬼牌微秒级记忆化 DP 判胡核心 ==================== */
  const suitMemo = new Map();
  const seqOnlyMemo = new Map();
  const SUIT_MEMO_LIMIT = 50000;

  function encodeSuit9(arr) {
    let key = 0;
    for (let i = 0; i < 9; i++) {
      key = key * 5 + arr[i];
    }
    return key;
  }

  /**
   * 计算单一花色（9个点数）组成若干面子（顺子/刻子）+ 可选1将牌所需的最少鬼牌数
   */
  function minGhostsSuit(arr, needPair) {
    if (suitMemo.size >= SUIT_MEMO_LIMIT) suitMemo.clear();
    const key = encodeSuit9(arr) * 2 + (needPair ? 1 : 0);
    const cached = suitMemo.get(key);
    if (cached !== undefined) return cached;

    let i = 0;
    while (i < 9 && arr[i] === 0) i++;
    if (i === 9) {
      const res = needPair ? 2 : 0;
      suitMemo.set(key, res);
      return res;
    }

    let best = 99;
    const c = arr[i];

    // 1. 组刻子（消耗 min(c, 3) 张，补 3 - take 张鬼）
    const takeTriplet = c >= 3 ? 3 : c;
    arr[i] -= takeTriplet;
    const costTriplet = 3 - takeTriplet + minGhostsSuit(arr, needPair);
    arr[i] += takeTriplet;
    if (costTriplet < best) best = costTriplet;

    // 2. 若需要将牌，组将牌（消耗 min(c, 2) 张，补 2 - take 张鬼）
    if (needPair) {
      const takePair = c >= 2 ? 2 : c;
      arr[i] -= takePair;
      const costPair = 2 - takePair + minGhostsSuit(arr, false);
      arr[i] += takePair;
      if (costPair < best) best = costPair;
    }

    // 3. 组顺子 [i, i+1, i+2]
    if (i <= 6) {
      const has1 = arr[i + 1] > 0 ? 1 : 0;
      const has2 = arr[i + 2] > 0 ? 1 : 0;
      const gCost = (1 - has1) + (1 - has2);
      if (gCost < best) {
        arr[i] -= 1;
        arr[i + 1] -= has1;
        arr[i + 2] -= has2;
        const costSeq = gCost + minGhostsSuit(arr, needPair);
        arr[i] += 1;
        arr[i + 1] += has1;
        arr[i + 2] += has2;
        if (costSeq < best) best = costSeq;
      }
    }

    // 4. 补左端鬼牌组顺子 [i-1, i, i+1]（仅当 i+1 存在牌时才有意义，否则等价于单张凑刻子）
    if (i >= 1 && i <= 7 && arr[i + 1] > 0) {
      arr[i] -= 1;
      arr[i + 1] -= 1;
      const costLeftSeq = 1 + minGhostsSuit(arr, needPair);
      arr[i] += 1;
      arr[i + 1] += 1;
      if (costLeftSeq < best) best = costLeftSeq;
    }

    suitMemo.set(key, best);
    return best;
  }

  /**
   * 计算单一花色仅用顺子（+可选1将牌）所需的最少鬼牌数，用于判定正宗广式平胡
   */
  function minGhostsSuitSeqOnly(arr, needPair) {
    if (seqOnlyMemo.size >= SUIT_MEMO_LIMIT) seqOnlyMemo.clear();
    const key = encodeSuit9(arr) * 2 + (needPair ? 1 : 0);
    const cached = seqOnlyMemo.get(key);
    if (cached !== undefined) return cached;

    let i = 0;
    while (i < 9 && arr[i] === 0) i++;
    if (i === 9) {
      const res = needPair ? 2 : 0;
      seqOnlyMemo.set(key, res);
      return res;
    }

    let best = 99;
    const c = arr[i];

    if (needPair) {
      const takePair = c >= 2 ? 2 : c;
      arr[i] -= takePair;
      const costPair = 2 - takePair + minGhostsSuitSeqOnly(arr, false);
      arr[i] += takePair;
      if (costPair < best) best = costPair;
    }

    // [i, i+1, i+2]
    if (i <= 6) {
      const has1 = arr[i + 1] > 0 ? 1 : 0;
      const has2 = arr[i + 2] > 0 ? 1 : 0;
      const gCost = (1 - has1) + (1 - has2);
      arr[i] -= 1;
      arr[i + 1] -= has1;
      arr[i + 2] -= has2;
      const cost = gCost + minGhostsSuitSeqOnly(arr, needPair);
      arr[i] += 1;
      arr[i + 1] += has1;
      arr[i + 2] += has2;
      if (cost < best) best = cost;
    }

    // [i-1, i, i+1]
    if (i >= 1 && i <= 7) {
      const has1 = arr[i + 1] > 0 ? 1 : 0;
      const gCost = 1 + (1 - has1);
      arr[i] -= 1;
      arr[i + 1] -= has1;
      const cost = gCost + minGhostsSuitSeqOnly(arr, needPair);
      arr[i] += 1;
      arr[i + 1] += has1;
      if (cost < best) best = cost;
    }

    // [i-2, i-1, i]
    if (i >= 2) {
      arr[i] -= 1;
      const cost = 2 + minGhostsSuitSeqOnly(arr, needPair);
      arr[i] += 1;
      if (cost < best) best = cost;
    }

    seqOnlyMemo.set(key, best);
    return best;
  }

  function honorTripletCost(c) {
    if (c === 0) return 0;
    if (c <= 3) return 3 - c;
    return 2; // 4 张同牌无顺子 -> 1刻(3) + 1单张(需2鬼)
  }

  function minGhostsNoSeqGroup(counts, start, len, needPair) {
    let baseCost = 0;
    for (let i = start; i < start + len; i++) {
      baseCost += honorTripletCost(counts[i]);
    }
    if (!needPair) return baseCost;

    let best = baseCost + 2; // 纯鬼作将
    for (let i = start; i < start + len; i++) {
      const c = counts[i];
      if (c === 0) continue;
      const oldCost = honorTripletCost(c);
      let pairAndRemCost;
      if (c === 1) pairAndRemCost = 1;
      else if (c === 2) pairAndRemCost = 0;
      else if (c === 3) pairAndRemCost = 2; // 2作将 + 1单张需2鬼
      else pairAndRemCost = 1; // 4张 -> 2作将 + 2张凑刻需1鬼
      const total = baseCost - oldCost + pairAndRemCost;
      if (total < best) best = total;
    }
    return best;
  }

  function buildCountsAndGhosts(handTileIds, ghostId) {
    const counts = new Uint8Array(34);
    let ghosts = 0;
    for (let i = 0; i < handTileIds.length; i++) {
      const id = handTileIds[i];
      if (ghostId >= 0 && id === ghostId) {
        ghosts++;
      } else {
        counts[id]++;
      }
    }
    return { counts, ghosts };
  }

  /**
   * 标准 4面子 + 1将 所需最少鬼牌数
   */
  function minGhostsStandard(counts) {
    const mArr = Array.from(counts.subarray(0, 9));
    const pArr = Array.from(counts.subarray(9, 18));
    const sArr = Array.from(counts.subarray(18, 27));

    const m0 = minGhostsSuit(mArr, false);
    const p0 = minGhostsSuit(pArr, false);
    const s0 = minGhostsSuit(sArr, false);
    const z0 = minGhostsNoSeqGroup(counts, 27, 7, false);

    const m1 = minGhostsSuit(mArr, true);
    const p1 = minGhostsSuit(pArr, true);
    const s1 = minGhostsSuit(sArr, true);
    const z1 = minGhostsNoSeqGroup(counts, 27, 7, true);

    return Math.min(
      m1 + p0 + s0 + z0,
      m0 + p1 + s0 + z0,
      m0 + p0 + s1 + z0,
      m0 + p0 + s0 + z1
    );
  }

  function minGhostsAllPungs(counts) {
    return minGhostsNoSeqGroup(counts, 0, 34, true);
  }

  function minGhostsAllSequences(counts) {
    // 字牌只能做将牌（最多1种字牌<=2张，其余字牌必须为0）
    let honorTotal = 0;
    let honorDistinct = 0;
    let maxHonor = 0;
    for (let i = 27; i < 34; i++) {
      if (counts[i] > 0) {
        honorTotal += counts[i];
        honorDistinct++;
        if (counts[i] > maxHonor) maxHonor = counts[i];
      }
    }
    if (honorDistinct > 1 || maxHonor > 2) return 99;

    const mArr = Array.from(counts.subarray(0, 9));
    const pArr = Array.from(counts.subarray(9, 18));
    const sArr = Array.from(counts.subarray(18, 27));

    const m0 = minGhostsSuitSeqOnly(mArr, false);
    const p0 = minGhostsSuitSeqOnly(pArr, false);
    const s0 = minGhostsSuitSeqOnly(sArr, false);

    if (honorDistinct === 1) {
      return m0 + p0 + s0 + (2 - honorTotal);
    }
    const m1 = minGhostsSuitSeqOnly(mArr, true);
    const p1 = minGhostsSuitSeqOnly(pArr, true);
    const s1 = minGhostsSuitSeqOnly(sArr, true);
    return Math.min(m1 + p0 + s0, m0 + p1 + s0, m0 + p0 + s1, m0 + p0 + s0 + 2);
  }

  /**
   * 判定七对（返回 { ok, luxCount }，luxCount 为豪华四张组数）
   */
  function checkSevenPairs(counts, ghosts, meldCount) {
    if (meldCount > 0) return { ok: false, luxCount: 0 };
    let total = ghosts;
    let odd = 0;
    let quads = 0;
    let triples = 0;
    let pairs = 0;
    for (let i = 0; i < 34; i++) {
      const c = counts[i];
      total += c;
      if (c === 1) odd++;
      else if (c === 2) pairs++;
      else if (c === 3) {
        odd++;
        triples++;
      } else if (c === 4) {
        quads++;
      }
    }
    if (total !== 14) return { ok: false, luxCount: 0 };
    if (odd > ghosts || (ghosts - odd) % 2 !== 0) {
      return { ok: false, luxCount: 0 };
    }
    let remGhosts = ghosts - odd;
    // 原生3张补1鬼即成豪华四张；剩余成对鬼牌可贴到已有对子上成豪华
    let luxCount = quads + triples;
    const extraPairsFromGhosts = Math.floor(remGhosts / 2);
    luxCount += Math.min(pairs, extraPairsFromGhosts);
    if (extraPairsFromGhosts > pairs) {
      luxCount += Math.floor((extraPairsFromGhosts - pairs) / 2);
    }
    return { ok: true, luxCount };
  }

  /**
   * 判定十三幺（含鬼牌）
   */
  function checkThirteenOrphans(counts, ghosts, meldCount) {
    if (meldCount > 0) return false;
    let total = ghosts;
    let distinct = 0;
    let hasPair = false;
    for (let i = 0; i < 34; i++) {
      const c = counts[i];
      if (c === 0) continue;
      total += c;
      if (!ORPHAN_SET.has(i)) return false;
      if (c > 2) return false;
      distinct++;
      if (c === 2) {
        if (hasPair) return false;
        hasPair = true;
      }
    }
    if (total !== 14) return false;
    const missing = 13 - distinct;
    const needPairGhost = hasPair ? 0 : 1;
    return missing + needPairGhost <= ghosts;
  }

  /**
   * 快速判定给定 14 - 3*melds 张手牌能否胡牌
   */
  function canHu(handTileIds, melds, ghostId, rules) {
    const meldCount = melds ? melds.length : 0;
    const expected = 14 - meldCount * 3;
    if (handTileIds.length !== expected) return false;

    const { counts, ghosts } = buildCountsAndGhosts(handTileIds, ghostId);

    if (rules && rules.fourGhostHu && ghosts >= 4) {
      return true;
    }
    if (meldCount === 0) {
      if ((!rules || rules.deckType !== "100") && checkThirteenOrphans(counts, ghosts, 0)) return true;
      if (checkSevenPairs(counts, ghosts, 0).ok) return true;
    }
    return minGhostsStandard(counts) <= ghosts;
  }

  /* ==================== 完整广东番型识别与倍数算分 ==================== */
  function analyzeSuits(counts, melds) {
    const suitsUsed = new Set();
    let hasNonTerminal = false;
    let hasHonor = false;
    let hasChiMeld = false;
    let gangCount = 0;
    let openMeldCount = 0;

    for (let i = 0; i < 34; i++) {
      if (counts[i] > 0) {
        const t = TILES[i];
        suitsUsed.add(t.suit);
        if (t.isHonor) hasHonor = true;
        else if (!t.isTerminal) hasNonTerminal = true;
      }
    }
    for (const m of melds || []) {
      if (m.type === "chi") hasChiMeld = true;
      if (m.type === "an_gang" || m.type === "ming_gang" || m.type === "bu_gang") gangCount++;
      if (m.type !== "an_gang") openMeldCount++;
      for (const tid of m.tiles) {
        const t = TILES[tid];
        suitsUsed.add(t.suit);
        if (t.isHonor) hasHonor = true;
        else if (!t.isTerminal) hasNonTerminal = true;
      }
    }

    const numSuits = ["m", "p", "s"].filter((s) => suitsUsed.has(s));
    return {
      isZiYiSe: numSuits.length === 0 && hasHonor,
      isQingYiSe: numSuits.length === 1 && !hasHonor,
      isHunYiSe: numSuits.length === 1 && hasHonor,
      isAllTerminalsOrHonors: !hasNonTerminal,
      hasHonor,
      hasChiMeld,
      gangCount,
      openMeldCount,
    };
  }

  function checkDragonsAndWinds(counts, melds, ghosts) {
    // 统计中发白（31,32,33）和东南西北（27..30）在副露与手牌中的刻子/将牌构成
    const dragonMelds = [0, 0, 0];
    const windMelds = [0, 0, 0, 0];
    for (const m of melds || []) {
      if (m.type === "chi") continue;
      const tid = m.tiles[0];
      if (tid >= 31 && tid <= 33) dragonMelds[tid - 31] = 3;
      if (tid >= 27 && tid <= 30) windMelds[tid - 27] = 3;
    }
    // 加上手牌中的中发白/风牌数量
    const dCounts = [31, 32, 33].map((id, idx) => (dragonMelds[idx] ? 3 : counts[id]));
    const wCounts = [27, 28, 29, 30].map((id, idx) => (windMelds[idx] ? 3 : counts[id]));

    // 大三元: 三箭牌皆 >=3 (允许1鬼补足当剩余鬼够)
    const dNeedTriplets = dCounts.reduce((acc, c) => acc + Math.max(0, 3 - c), 0);
    const isDaSanYuan = dNeedTriplets === 0 || (dNeedTriplets <= ghosts && dCounts.filter((c) => c >= 2).length === 3);
    let isXiaoSanYuan = false;
    if (!isDaSanYuan) {
      const tri = dCounts.filter((c) => c >= 3).length;
      const pair = dCounts.filter((c) => c === 2).length;
      if (tri === 2 && pair === 1) isXiaoSanYuan = true;
    }

    // 大四喜 / 小四喜
    const wNeedTriplets = wCounts.reduce((acc, c) => acc + Math.max(0, 3 - c), 0);
    const isDaSiXi = wNeedTriplets === 0;
    let isXiaoSiXi = false;
    if (!isDaSiXi) {
      const tri = wCounts.filter((c) => c >= 3).length;
      const pair = wCounts.filter((c) => c === 2).length;
      if (tri === 3 && pair === 1) isXiaoSiXi = true;
    }

    return { isDaSanYuan, isXiaoSanYuan, isDaSiXi, isXiaoSiXi };
  }

  /**
   * 完整胡牌评估：返回 { valid, mainName, tags, fan, multiplier, isBig, isBreakCap }
   * ctx: { isZimo, isQiangGang, isGangKai, isHaidi, isTianHu, isDiHu, lianZhuangCount }
   */
  function evaluateHu(handTileIds, melds, ghostId, rules, ctx) {
    const c = ctx || {};
    const r = rules || getDefaultRules("tuidaohu");
    const meldList = melds || [];

    if (!canHu(handTileIds, meldList, ghostId, r)) {
      return { valid: false, mainName: "", tags: [], fan: 0, multiplier: 0, isBig: false, isBreakCap: false };
    }

    return evaluateValidHu(handTileIds, meldList, ghostId, r, c);
  }

  function evaluateValidHu(handTileIds, meldList, ghostId, r, c) {
    const meldCount = meldList.length;

    const { counts, ghosts } = buildCountsAndGhosts(handTileIds, ghostId);
    const suitInfo = analyzeSuits(counts, meldList);
    const isFourGhost = Boolean(r.fourGhostHu && ghosts >= 4);
    const isThirteen = r.deckType !== "100" && checkThirteenOrphans(counts, ghosts, meldCount);
    const sevenInfo = checkSevenPairs(counts, ghosts, meldCount);
    const isStandard = minGhostsStandard(counts) <= ghosts;
    const isAllPungs = !suitInfo.hasChiMeld && isStandard && minGhostsAllPungs(counts) <= ghosts;
    const isAllSeq = suitInfo.gangCount === 0 && meldList.every((m) => m.type === "chi") && isStandard && minGhostsAllSequences(counts) <= ghosts;
    const isShiBaLuoHan = suitInfo.gangCount === 4 && isStandard;
    const dw = isStandard ? checkDragonsAndWinds(counts, meldList, ghosts) : {
      isDaSanYuan: false,
      isXiaoSanYuan: false,
      isDaSiXi: false,
      isXiaoSiXi: false,
    };
    const isQingYaoJiu = isAllPungs && suitInfo.isAllTerminalsOrHonors && !suitInfo.hasHonor;
    const isHunYaoJiu = isAllPungs && suitInfo.isAllTerminalsOrHonors && suitInfo.hasHonor && !suitInfo.isZiYiSe;

    const tags = [];
    let mainName = "";
    let fan = 0;
    let mult = 1;
    let isBreakCap = false;

    if (r.mode === "jipinghu") {
      /* ===== 广东鸡平胡（正宗番数体系 + 爆胡封顶 + 大牌破顶） ===== */
      if (isThirteen) {
        mainName = "十三幺";
        tags.push({ name: "十三幺", badge: "破顶 6番" });
        fan += 6;
        isBreakCap = true;
      } else if (isShiBaLuoHan) {
        mainName = "十八罗汉";
        tags.push({ name: "十八罗汉", badge: "破顶 6番" });
        fan += 6;
        isBreakCap = true;
      } else if (dw.isDaSiXi) {
        mainName = "大四喜";
        tags.push({ name: "大四喜", badge: "破顶 5番" });
        fan += 5;
        isBreakCap = true;
      } else if (dw.isDaSanYuan) {
        mainName = "大三元";
        tags.push({ name: "大三元", badge: "破顶 4番" });
        fan += 4;
        isBreakCap = true;
      } else if (suitInfo.isZiYiSe) {
        mainName = "字一色";
        tags.push({ name: "字一色", badge: "破顶 5番" });
        fan += 5;
        isBreakCap = true;
      } else if (isQingYaoJiu) {
        mainName = "清幺九";
        tags.push({ name: "清幺九", badge: "破顶 5番" });
        fan += 5;
        isBreakCap = true;
      } else if (isFourGhost) {
        mainName = "四鬼胡";
        tags.push({ name: "四鬼胡", badge: "3番" });
        fan += 3;
      } else {
        if (sevenInfo.ok) {
          if (sevenInfo.luxCount >= 2) {
            mainName = "双豪华七对";
            tags.push({ name: "双豪华七对", badge: "破顶 4番" });
            fan += 4;
            isBreakCap = true;
          } else if (sevenInfo.luxCount === 1) {
            mainName = "豪华七对";
            tags.push({ name: "豪华七对", badge: "3番" });
            fan += 3;
          } else {
            mainName = "七对";
            tags.push({ name: "七对", badge: "3番" });
            fan += 3;
          }
        }
        if (suitInfo.isQingYiSe) {
          if (!mainName) mainName = "清一色";
          tags.push({ name: "清一色", badge: "+3番" });
          fan += 3;
        } else if (suitInfo.isHunYiSe) {
          if (!mainName) mainName = "混一色";
          tags.push({ name: "混一色", badge: "+2番" });
          fan += 2;
        }
        if (isHunYaoJiu) {
          mainName = "混幺九";
          tags.push({ name: "混幺九", badge: "+3番" });
          fan += 3;
        } else if (isAllPungs && !sevenInfo.ok) {
          if (!mainName) mainName = "碰碰胡";
          tags.push({ name: "碰碰胡", badge: "+2番" });
          fan += 2;
        }
        if (dw.isXiaoSiXi) {
          mainName = "小四喜";
          tags.push({ name: "小四喜", badge: "+3番" });
          fan += 3;
        } else if (dw.isXiaoSanYuan) {
          mainName = "小三元";
          tags.push({ name: "小三元", badge: "+3番" });
          fan += 3;
        }
        if (tags.length === 0) {
          if (isAllSeq) {
            mainName = "平胡";
            tags.push({ name: "平胡", badge: "1番" });
            fan += 1;
          } else {
            mainName = "鸡胡";
            tags.push({ name: "鸡胡", badge: "0番" });
          }
        }
      }

      // 附加番
      if (c.isTianHu) {
        mainName = "天胡";
        tags.push({ name: "天胡", badge: "破顶 +4番" });
        fan += 4;
        isBreakCap = true;
      } else if (c.isDiHu) {
        mainName = "地胡";
        tags.push({ name: "地胡", badge: "破顶 +4番" });
        fan += 4;
        isBreakCap = true;
      }
      if (c.isZimo) {
        tags.push({ name: "自摸", badge: "+1番" });
        fan += 1;
      }
      if (c.isGangKai) {
        tags.push({ name: "杠上开花", badge: "+1番" });
        fan += 1;
      }
      if (c.isQiangGang) {
        tags.push({ name: "抢杠胡", badge: "+1番" });
        fan += 1;
      }
      if (c.isHaidi) {
        tags.push({ name: "海底捞月", badge: "+1番" });
        fan += 1;
      }
      if (suitInfo.openMeldCount === 0 && meldCount === 0 && !sevenInfo.ok && !isThirteen && !c.isZimo) {
        tags.push({ name: "门前清", badge: "+1番" });
        fan += 1;
      }
      if (r.ghostMode !== "none" && r.noGhostDouble && ghosts === 0) {
        tags.push({ name: "无鬼加倍", badge: "+1番" });
        fan += 1;
      }

      let effectiveFan = fan;
      if (r.capFan > 0 && !isBreakCap && effectiveFan > r.capFan) {
        effectiveFan = r.capFan;
        tags.push({ name: `爆胡${r.capFan}番封顶`, badge: `${Math.pow(2, r.capFan)}倍` });
      }
      mult = Math.pow(2, Math.min(effectiveFan, 8));
      fan = effectiveFan;
    } else {
      /* ===== 广东推倒胡 & 广东100张（腾讯欢乐麻将经典翻倍制） ===== */
      // 基础：自摸/抢杠胡底倍 2，点炮底倍 1
      mult = c.isZimo || c.isQiangGang ? 2 : 1;
      fan = mult >= 2 ? 1 : 0;

      if (isFourGhost) {
        mainName = "四鬼胡";
        tags.push({ name: "四鬼直接胡", badge: "×4" });
        mult *= 4;
        fan += 2;
      } else if (isThirteen) {
        mainName = "十三幺";
        tags.push({ name: "十三幺", badge: "×8" });
        mult *= 8;
        fan += 3;
      } else if (isShiBaLuoHan) {
        mainName = "十八罗汉";
        tags.push({ name: "十八罗汉", badge: "×8" });
        mult *= 8;
        fan += 3;
      } else {
        if (sevenInfo.ok) {
          if (sevenInfo.luxCount >= 2) {
            mainName = "双豪华七对";
            tags.push({ name: "双豪华七对", badge: "×6" });
            mult *= 6;
            fan += 3;
          } else if (sevenInfo.luxCount === 1) {
            mainName = "豪华七对";
            tags.push({ name: "豪华七对", badge: "×4" });
            mult *= 4;
            fan += 2;
          } else {
            mainName = "七对";
            tags.push({ name: "七对", badge: "×2" });
            mult *= 2;
            fan += 1;
          }
        }

        if (suitInfo.isZiYiSe) {
          mainName = "字一色";
          tags.push({ name: "字一色", badge: "×8" });
          mult *= 8;
          fan += 3;
        } else if (suitInfo.isQingYiSe) {
          mainName = mainName ? `清一色${mainName}` : "清一色";
          tags.push({ name: "清一色", badge: "×4" });
          mult *= 4;
          fan += 2;
        } else if (suitInfo.isHunYiSe) {
          mainName = mainName ? `混一色${mainName}` : "混一色";
          tags.push({ name: "混一色", badge: "×2" });
          mult *= 2;
          fan += 1;
        }

        if (isQingYaoJiu) {
          mainName = "清幺九";
          tags.push({ name: "清幺九", badge: "×6" });
          mult *= 6;
          fan += 3;
        } else if (isHunYaoJiu) {
          mainName = "混幺九";
          tags.push({ name: "混幺九", badge: "×4" });
          mult *= 4;
          fan += 2;
        } else if (isAllPungs && !sevenInfo.ok) {
          mainName = mainName ? `${mainName}碰碰胡` : "碰碰胡";
          tags.push({ name: "碰碰胡", badge: "×2" });
          mult *= 2;
          fan += 1;
        }

        if (dw.isDaSiXi) {
          mainName = "大四喜";
          tags.push({ name: "大四喜", badge: "×8" });
          mult *= 8;
          fan += 3;
        } else if (dw.isDaSanYuan) {
          mainName = "大三元";
          tags.push({ name: "大三元", badge: "×6" });
          mult *= 6;
          fan += 3;
        } else if (dw.isXiaoSiXi) {
          mainName = "小四喜";
          tags.push({ name: "小四喜", badge: "×4" });
          mult *= 4;
          fan += 2;
        } else if (dw.isXiaoSanYuan) {
          mainName = "小三元";
          tags.push({ name: "小三元", badge: "×4" });
          mult *= 4;
          fan += 2;
        }

        if (!mainName) {
          mainName = c.isZimo ? "自摸推倒胡" : "推倒胡";
          tags.push({ name: c.isZimo ? "自摸底倍" : "平胡底倍", badge: `×${mult}` });
        }
      }

      if (c.isTianHu) {
        mainName = "天胡";
        tags.push({ name: "天胡", badge: "×4" });
        mult *= 4;
        fan += 2;
      } else if (c.isDiHu) {
        mainName = "地胡";
        tags.push({ name: "地胡", badge: "×4" });
        mult *= 4;
        fan += 2;
      }
      if (c.isGangKai) {
        tags.push({ name: "杠上开花", badge: "×2" });
        mult *= 2;
        fan += 1;
      }
      if (c.isQiangGang) {
        tags.push({ name: "抢杠胡", badge: "×2" });
        mult *= 2;
        fan += 1;
      }
      if (c.isHaidi) {
        tags.push({ name: "海底捞月", badge: "×2" });
        mult *= 2;
        fan += 1;
      }
      if (r.ghostMode !== "none" && r.noGhostDouble && ghosts === 0) {
        tags.push({ name: "无鬼加倍", badge: "×2" });
        mult *= 2;
        fan += 1;
      }
      if (r.jieJieGao && (c.lianZhuangCount || 0) > 0) {
        const bonus = Math.min(4, c.lianZhuangCount);
        tags.push({ name: `节节高连庄×${bonus}`, badge: `+${bonus}底` });
        mult += bonus;
      }
    }

    const isBig = mult >= 8 || fan >= 3 || isBreakCap;
    return {
      valid: true,
      mainName,
      tags,
      fan,
      multiplier: mult,
      isBig,
      isBreakCap,
      isQingYiSe: suitInfo.isQingYiSe || suitInfo.isZiYiSe,
      isSevenPairs: sevenInfo.ok,
      isThirteen,
    };
  }

  /* ==================== 实时查听引擎 ==================== */
  /**
   * 计算 13 - 3*melds 张手牌听哪些牌
   * visibleCounts: Uint8Array(34) 牌桌所有已亮明（牌河+副露+自己手牌+翻鬼牌）的计数
   */
  function analyzeTenpai(handTileIds, melds, ghostId, rules, visibleCounts) {
    const r = rules || getDefaultRules("tuidaohu");
    const activeIds = getActiveTileIds(r.deckType);
    const waits = [];
    const baseIds = handTileIds.slice();

    for (let i = 0; i < activeIds.length; i++) {
      const tid = activeIds[i];
      baseIds.push(tid);
      if (canHu(baseIds, melds, ghostId, r)) {
        const ev = evaluateValidHu(baseIds, melds || [], ghostId, r, { isZimo: true });
        const used = visibleCounts ? visibleCounts[tid] || 0 : 0;
        const remaining = Math.max(0, 4 - used);
        waits.push({
          tileId: tid,
          remaining,
          multiplier: ev.multiplier,
          fan: ev.fan,
          mainName: ev.mainName,
        });
      }
      baseIds.pop();
    }

    waits.sort((a, b) => b.multiplier - a.multiplier || b.remaining - a.remaining || a.tileId - b.tileId);
    return waits;
  }

  /**
   * 轮到自己出牌（14 - 3*melds 张）时，找出打出哪张牌可以听牌
   * 返回 Map<tileId, waits[]>
   */
  function analyzeDiscardTings(handTileIds, melds, ghostId, rules, visibleCounts) {
    const result = new Map();
    const seen = new Set();
    for (let i = 0; i < handTileIds.length; i++) {
      const tid = handTileIds[i];
      if (seen.has(tid)) continue;
      seen.add(tid);
      // 移除一张 tid 后测听
      const sub = handTileIds.slice(0, i).concat(handTileIds.slice(i + 1));
      const waits = analyzeTenpai(sub, melds, ghostId, rules, visibleCounts);
      if (waits.length > 0) {
        result.set(tid, waits);
      }
    }
    return result;
  }

  /* ==================== 吃 / 碰 / 杠 动作合法性检测 ==================== */
  function getAvailableSelfGangs(hand, melds, ghostId) {
    const results = [];
    const byId = new Map();
    for (const t of hand) {
      if (isGhostTile(t.id, ghostId)) continue; // 鬼牌不可开杠
      if (!byId.has(t.id)) byId.set(t.id, []);
      byId.get(t.id).push(t);
    }

    // 1. 暗杠（手牌4张相同）
    for (const [tid, list] of byId.entries()) {
      if (list.length === 4) {
        results.push({ type: "an_gang", tileId: tid, label: `暗杠 ${TILES[tid].short}` });
      }
    }

    // 2. 补杠（已有碰，手上摸到第4张）
    for (let idx = 0; idx < melds.length; idx++) {
      const m = melds[idx];
      if (m.type === "peng") {
        const tid = m.tiles[0];
        if (byId.has(tid) && byId.get(tid).length >= 1) {
          results.push({ type: "bu_gang", tileId: tid, meldIndex: idx, label: `补杠 ${TILES[tid].short}` });
        }
      }
    }
    return results;
  }

  function canPeng(hand, discardTileId, ghostId) {
    if (isGhostTile(discardTileId, ghostId)) return false;
    let cnt = 0;
    for (const t of hand) {
      if (t.id === discardTileId) cnt++;
    }
    return cnt >= 2;
  }

  function canMingGang(hand, discardTileId, ghostId) {
    if (isGhostTile(discardTileId, ghostId)) return false;
    let cnt = 0;
    for (const t of hand) {
      if (t.id === discardTileId) cnt++;
    }
    return cnt >= 3;
  }

  function getAvailableChis(hand, discardTileId, ghostId, rules) {
    if (!rules || !rules.allowChi) return [];
    if (isGhostTile(discardTileId, ghostId)) return [];
    if (discardTileId >= 27) return []; // 字牌不可吃

    const suitStart = Math.floor(discardTileId / 9) * 9;
    const offset = discardTileId - suitStart; // 0..8
    const hasId = (id) => !isGhostTile(id, ghostId) && hand.some((t) => t.id === id);

    const combos = [];
    // [d-2, d-1, d]
    if (offset >= 2 && hasId(discardTileId - 2) && hasId(discardTileId - 1)) {
      combos.push({
        consume: [discardTileId - 2, discardTileId - 1],
        tiles: [discardTileId - 2, discardTileId - 1, discardTileId],
      });
    }
    // [d-1, d, d+1]
    if (offset >= 1 && offset <= 7 && hasId(discardTileId - 1) && hasId(discardTileId + 1)) {
      combos.push({
        consume: [discardTileId - 1, discardTileId + 1],
        tiles: [discardTileId - 1, discardTileId, discardTileId + 1],
      });
    }
    // [d, d+1, d+2]
    if (offset <= 6 && hasId(discardTileId + 1) && hasId(discardTileId + 2)) {
      combos.push({
        consume: [discardTileId + 1, discardTileId + 2],
        tiles: [discardTileId, discardTileId + 1, discardTileId + 2],
      });
    }
    return combos;
  }

  /* ==================== 广东买马（2/4/6/8马 & 一码全中） ==================== */
  /**
   * 计算一张马牌对应的中马方位（0=赢家/庄家位，1=下家，2=对家，3=上家）
   * 广东标准口径：
   *   1/5/9、东风、红中 -> 0 (中马！)
   *   2/6、南风、发财   -> 1
   *   3/7、西风、白板   -> 2
   *   4/8、北风         -> 3
   */
  function getHorseTargetOffset(tileId) {
    const t = TILES[tileId];
    if (!t.isHonor) {
      return (t.rank - 1) % 4;
    }
    if (tileId === 27 || tileId === 31) return 0; // 东 / 红中
    if (tileId === 28 || tileId === 32) return 1; // 南 / 发财
    if (tileId === 29 || tileId === 33) return 2; // 西 / 白板
    return 3; // 北
  }

  /**
   * 抽取并判定买马结果
   * wall: 剩余牌墙数组（不修改原数组，返回抽取出的马牌结果）
   */
  function resolveHorses(wall, rules) {
    const r = rules || getDefaultRules("tuidaohu");
    const hc = r.horseCount || 0;
    if (hc === 0 || !wall || wall.length === 0) {
      return { mode: "none", horses: [], hitCount: 0, extraBonus: 0 };
    }

    if (hc === -1) {
      // 一码全中：翻1张，数牌几就中几马，字牌中10马！
      const tile = wall[0];
      const info = TILES[tile.id];
      const hitCount = info.isHonor ? 10 : info.rank;
      return {
        mode: "all_in_one",
        horses: [
          {
            tile,
            hit: true,
            value: hitCount,
            label: `一码全中 +${hitCount}马`,
          },
        ],
        hitCount,
        extraBonus: hitCount,
      };
    }

    const drawN = Math.min(hc, wall.length);
    const horses = [];
    let hitCount = 0;
    for (let i = 0; i < drawN; i++) {
      const tile = wall[i];
      const offset = getHorseTargetOffset(tile.id);
      const hit = offset === 0;
      if (hit) hitCount++;
      horses.push({
        tile,
        hit,
        offset,
        label: hit ? "中马!" : "空马",
      });
    }
    return {
      mode: "standard",
      horses,
      hitCount,
      extraBonus: hitCount,
    };
  }

  /* ==================== 完整对局分项结算引擎（零和精确记账） ==================== */
  /**
   * 计算本局四家豆子变动及逐项明细
   * params: {
   *   baseStake,
   *   rules,
   *   isDraw (流局),
   *   winners: [{ seat, huEval, isZimo, isQiangGang, isGangKai, fromSeat, baoSeat }],
   *   horseResult,
   *   gangEvents: [{ type: 'an'|'ming'|'bu', actor, target, tileId, invalidated }],
   *   genZhuangEvents: [{ dealer, count }]
   * }
   */
  function settleRound(params) {
    const p = params || {};
    const base = p.baseStake || 100;
    const r = p.rules || getDefaultRules("tuidaohu");
    const deltas = [0, 0, 0, 0];
    const huDeltas = [0, 0, 0, 0];
    const horseDeltas = [0, 0, 0, 0];
    const gangDeltas = [0, 0, 0, 0];
    const extraDeltas = [0, 0, 0, 0];
    const lines = [];

    // 1. 跟庄分（首圈四家同牌，庄家各付闲家 1 倍底分）
    for (const gz of p.genZhuangEvents || []) {
      const each = base;
      for (let s = 0; s < 4; s++) {
        if (s === gz.dealer) continue;
        extraDeltas[gz.dealer] -= each;
        extraDeltas[s] += each;
        deltas[gz.dealer] -= each;
        deltas[s] += each;
      }
      lines.push({ kind: "genzhuang", title: `跟庄 (${TILES[gz.tileId].name})`, detail: `庄家赔三家各 ${each}` });
    }

    // 2. 杠分结算（流局且开启“荒庄不计杠分”则跳过）
    const settleGangs = !(p.isDraw && r.huangZhuangNoGang);
    const horseHit = p.horseResult ? p.horseResult.hitCount || 0 : 0;
    const gangHorseFactor = !p.isDraw && r.horseMode === "gang" ? 1 + horseHit : 1;

    if (settleGangs) {
      for (const g of p.gangEvents || []) {
        if (g.invalidated) continue;
        if (g.type === "an_gang") {
          // 暗杠：每家给 2 倍底分
          const each = base * 2 * gangHorseFactor;
          for (let s = 0; s < 4; s++) {
            if (s === g.actor) continue;
            gangDeltas[s] -= each;
            gangDeltas[g.actor] += each;
            deltas[s] -= each;
            deltas[g.actor] += each;
          }
          lines.push({
            kind: "gang",
            actor: g.actor,
            title: `暗杠 (${TILES[g.tileId].short})`,
            detail: `三家各付 ${each}${gangHorseFactor > 1 ? ` (含马×${gangHorseFactor})` : ""}`,
          });
        } else if (g.type === "bu_gang") {
          // 补杠：每家给 1 倍底分
          const each = base * 1 * gangHorseFactor;
          for (let s = 0; s < 4; s++) {
            if (s === g.actor) continue;
            gangDeltas[s] -= each;
            gangDeltas[g.actor] += each;
            deltas[s] -= each;
            deltas[g.actor] += each;
          }
          lines.push({
            kind: "gang",
            actor: g.actor,
            title: `补杠 (${TILES[g.tileId].short})`,
            detail: `三家各付 ${each}${gangHorseFactor > 1 ? ` (含马×${gangHorseFactor})` : ""}`,
          });
        } else if (g.type === "ming_gang") {
          // 明杠/直杠：放杠者独付 3 倍底分
          const pay = base * 3 * gangHorseFactor;
          gangDeltas[g.target] -= pay;
          gangDeltas[g.actor] += pay;
          deltas[g.target] -= pay;
          deltas[g.actor] += pay;
          lines.push({
            kind: "gang",
            actor: g.actor,
            title: `明杠 (${TILES[g.tileId].short})`,
            detail: `点杠者付 ${pay}${gangHorseFactor > 1 ? ` (含马×${gangHorseFactor})` : ""}`,
          });
        }
      }
    }

    // 3. 胡牌分 + 买马分（支持自摸、点炮、一炮多响、抢杠包三家、点杠花包三家）
    if (!p.isDraw && Array.isArray(p.winners) && p.winners.length > 0) {
      for (const w of p.winners) {
        const huUnit = base * w.huEval.multiplier;
        // 马跟底：每中 1 马，额外 +1 倍胡牌分（或固定底分×番数）
        const horsePerPayer = horseHit > 0 ? huUnit * horseHit : 0;

        if (w.baoSeat != null && w.baoSeat >= 0) {
          // 包三家（抢杠包三家 / 点杠杠上开花包三家）
          const huTotal = huUnit * 3;
          const horseTotal = horsePerPayer * 3;
          huDeltas[w.baoSeat] -= huTotal;
          huDeltas[w.seat] += huTotal;
          deltas[w.baoSeat] -= huTotal;
          deltas[w.seat] += huTotal;

          if (horseTotal > 0) {
            horseDeltas[w.baoSeat] -= horseTotal;
            horseDeltas[w.seat] += horseTotal;
            deltas[w.baoSeat] -= horseTotal;
            deltas[w.seat] += horseTotal;
          }
          lines.push({
            kind: "hu",
            actor: w.seat,
            title: `${w.huEval.mainName} · 包三家`,
            detail: `胡牌 +${huTotal}${horseTotal > 0 ? `，中${horseHit}马 +${horseTotal}` : ""}`,
          });
        } else if (w.isZimo) {
          // 自摸：三家各付
          for (let s = 0; s < 4; s++) {
            if (s === w.seat) continue;
            huDeltas[s] -= huUnit;
            huDeltas[w.seat] += huUnit;
            deltas[s] -= huUnit;
            deltas[w.seat] += huUnit;
            if (horsePerPayer > 0) {
              horseDeltas[s] -= horsePerPayer;
              horseDeltas[w.seat] += horsePerPayer;
              deltas[s] -= horsePerPayer;
              deltas[w.seat] += horsePerPayer;
            }
          }
          lines.push({
            kind: "hu",
            actor: w.seat,
            title: `${w.huEval.mainName} (×${w.huEval.multiplier})`,
            detail: `三家各付 ${huUnit}${horsePerPayer > 0 ? `，中${horseHit}马各付 ${horsePerPayer}` : ""}`,
          });
        } else {
          // 点炮胡：放炮者独付（按2倍单家或标准单家，广式点炮放炮者付全额，此处按 huUnit * 2 体现点炮全赔或 huUnit）
          const dianpaoHu = r.mode === "jipinghu" ? huUnit * 2 : huUnit;
          const dianpaoHorse = horseHit > 0 ? dianpaoHu * horseHit : 0;
          huDeltas[w.fromSeat] -= dianpaoHu;
          huDeltas[w.seat] += dianpaoHu;
          deltas[w.fromSeat] -= dianpaoHu;
          deltas[w.seat] += dianpaoHu;
          if (dianpaoHorse > 0) {
            horseDeltas[w.fromSeat] -= dianpaoHorse;
            horseDeltas[w.seat] += dianpaoHorse;
            deltas[w.fromSeat] -= dianpaoHorse;
            deltas[w.seat] += dianpaoHorse;
          }
          lines.push({
            kind: "hu",
            actor: w.seat,
            title: `${w.huEval.mainName} (点炮 ×${w.huEval.multiplier})`,
            detail: `放炮者付 ${dianpaoHu}${dianpaoHorse > 0 ? `，中${horseHit}马 +${dianpaoHorse}` : ""}`,
          });
        }
      }
    }

    return {
      deltas,
      huDeltas,
      horseDeltas,
      gangDeltas,
      extraDeltas,
      lines,
      horseHit,
    };
  }

  const api = {
    SUITS,
    SUIT_LABEL,
    WIND_LABELS,
    TILES,
    ORPHAN_IDS,
    RED_DRAGON_ID,
    MODES,
    DEFAULT_RULES,
    ROOMS,
    RANKS_LADDER,
    SKINS,
    ACHIEVEMENTS,
    getDefaultRules,
    getActiveTileIds,
    getRankForExp,
    getNextRank,
    createDeck,
    getNextGhostId,
    isGhostTile,
    sortHand,
    buildCountsAndGhosts,
    minGhostsStandard,
    minGhostsAllPungs,
    minGhostsAllSequences,
    checkSevenPairs,
    checkThirteenOrphans,
    canHu,
    evaluateHu,
    analyzeTenpai,
    analyzeDiscardTings,
    getAvailableSelfGangs,
    canPeng,
    canMingGang,
    getAvailableChis,
    getHorseTargetOffset,
    resolveHorses,
    settleRound,
  };

  global.GDMJ_RULES = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
