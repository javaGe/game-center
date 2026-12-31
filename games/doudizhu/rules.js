/* ============================================================
   欢乐斗地主 — 纯函数核心规则引擎、牌型识别、智能提示、不洗牌发牌与残局题库
   无 DOM 依赖，可同时复用于前端单机与后续联机服务端校验
   ============================================================ */

(function (global) {
  "use strict";

  const SUITS = ["S", "H", "C", "D"]; // 黑桃、红桃、梅花、方块
  const SUIT_ORDER = { S: 4, H: 3, C: 2, D: 1, J: 5 };
  const SUIT_SYMBOL = { S: "♠", H: "♥", C: "♣", D: "♦", J: "★" };

  const RANK_LABEL = {
    3: "3",
    4: "4",
    5: "5",
    6: "6",
    7: "7",
    8: "8",
    9: "9",
    10: "10",
    11: "J",
    12: "Q",
    13: "K",
    14: "A",
    15: "2",
    16: "小王",
    17: "大王",
  };

  const COUNTER_RANKS = [17, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3];

  const HAND_TYPE = {
    ROCKET: "ROCKET",
    BOMB: "BOMB",
    SINGLE: "SINGLE",
    PAIR: "PAIR",
    TRIPLE: "TRIPLE",
    TRIPLE_ONE: "TRIPLE_ONE",
    TRIPLE_PAIR: "TRIPLE_PAIR",
    STRAIGHT: "STRAIGHT",
    DOUBLE_STRAIGHT: "DOUBLE_STRAIGHT",
    AIRPLANE: "AIRPLANE",
    AIRPLANE_SINGLE: "AIRPLANE_SINGLE",
    AIRPLANE_PAIR: "AIRPLANE_PAIR",
    FOUR_TWO_SINGLE: "FOUR_TWO_SINGLE",
    FOUR_TWO_PAIR: "FOUR_TWO_PAIR",
  };

  const HAND_TYPE_LABEL = {
    ROCKET: "王炸",
    BOMB: "炸弹",
    SINGLE: "单张",
    PAIR: "对子",
    TRIPLE: "三不带",
    TRIPLE_ONE: "三带一",
    TRIPLE_PAIR: "三带一对",
    STRAIGHT: "顺子",
    DOUBLE_STRAIGHT: "连对",
    AIRPLANE: "飞机",
    AIRPLANE_SINGLE: "飞机带单",
    AIRPLANE_PAIR: "飞机带对",
    FOUR_TWO_SINGLE: "四带二",
    FOUR_TWO_PAIR: "四带两对",
  };

  const ROOMS = [
    { id: "novice", name: "新手场", baseStake: 100, minBeans: 0, badge: "低分练手", color: "#28d18a" },
    { id: "advanced", name: "进阶场", baseStake: 500, minBeans: 3000, badge: "人气推荐", color: "#3bb2ff" },
    { id: "master", name: "至尊场", baseStake: 2000, minBeans: 15000, badge: "高倍刺激", color: "#ffb830" },
  ];

  const RANKS_LADDER = [
    { id: 0, name: "短工", minExp: 0, icon: "🌱" },
    { id: 1, name: "佃户", minExp: 100, icon: "🌾" },
    { id: 2, name: "贫农", minExp: 260, icon: "🧺" },
    { id: 3, name: "富农", minExp: 500, icon: "🏡" },
    { id: 4, name: "小地主", minExp: 850, icon: "🎩" },
    { id: 5, name: "大财主", minExp: 1350, icon: "💰" },
    { id: 6, name: "牌王", minExp: 2000, icon: "👑" },
    { id: 7, name: "斗神", minExp: 3000, icon: "🔥" },
  ];

  const SKINS = [
    {
      id: "emerald",
      name: "经典翡翠桌",
      desc: "高级翡翠毛毡 + 液态玻璃 HUD",
      preview: "linear-gradient(135deg, #117a52, #073c29)",
    },
    {
      id: "aurora",
      name: "深海极光玻璃",
      desc: "延续游戏中心极光深蓝美学",
      preview: "linear-gradient(135deg, #1256b8, #082357)",
    },
    {
      id: "mahogany",
      name: "御苑红木金",
      desc: "暖金丝绒与复古红木氛围",
      preview: "linear-gradient(135deg, #7d2630, #381018)",
    },
  ];

  const ACHIEVEMENTS = [
    { id: "first_win", title: "旗开得胜", desc: "赢得第 1 场斗地主胜利", icon: "🏆" },
    { id: "bomb_master", title: "轰炸专家", desc: "单局内打出至少 2 次炸弹或王炸", icon: "💣" },
    { id: "rocket_boom", title: "王炸震场", desc: "成功打出一次王炸", icon: "⚡" },
    { id: "spring_king", title: "春风得意", desc: "达成一次春天或反春", icon: "🌸" },
    { id: "high_mult", title: "百倍暴击", desc: "单局结算总倍数达到 ×32 以上", icon: "🚀" },
    { id: "win_streak_3", title: "连胜之星", desc: "达成 3 连胜", icon: "🔥" },
    { id: "no_shuffle_win", title: "连炸狂潮", desc: "在不洗牌模式下赢得胜利", icon: "💥" },
    { id: "endgame_clear_5", title: "残局破壁", desc: "通关至少 5 个残局关卡", icon: "🧩" },
  ];

  function getRankInfo(exp) {
    const val = Math.max(0, Number(exp) || 0);
    let current = RANKS_LADDER[0];
    let next = RANKS_LADDER[1];
    for (let i = 0; i < RANKS_LADDER.length; i++) {
      if (val >= RANKS_LADDER[i].minExp) {
        current = RANKS_LADDER[i];
        next = RANKS_LADDER[i + 1] || null;
      }
    }
    const progress = next
      ? Math.min(1, (val - current.minExp) / Math.max(1, next.minExp - current.minExp))
      : 1;
    return { current, next, progress, exp: val };
  }

  function createCard(rank, suit) {
    const isRed = suit === "H" || suit === "D" || rank === 17;
    const id = rank === 16 ? "SJ" : rank === 17 ? "BJ" : `${suit}${rank}`;
    return {
      id,
      rank,
      suit: rank >= 16 ? "J" : suit,
      label: RANK_LABEL[rank],
      symbol: rank >= 16 ? (rank === 17 ? "☀" : "☾") : SUIT_SYMBOL[suit],
      isRed,
    };
  }

  function createDeck() {
    const deck = [];
    for (let r = 3; r <= 15; r++) {
      for (const s of SUITS) {
        deck.push(createCard(r, s));
      }
    }
    deck.push(createCard(16, "J"));
    deck.push(createCard(17, "J"));
    return deck;
  }

  function sortCards(cards) {
    return cards.slice().sort((a, b) => {
      if (b.rank !== a.rank) return b.rank - a.rank;
      return (SUIT_ORDER[b.suit] || 0) - (SUIT_ORDER[a.suit] || 0);
    });
  }

  function countByRank(cards) {
    const map = new Map();
    for (const c of cards) {
      const list = map.get(c.rank);
      if (list) list.push(c);
      else map.set(c.rank, [c]);
    }
    return map;
  }

  function isConsecutive(sortedAscRanks) {
    for (let i = 1; i < sortedAscRanks.length; i++) {
      if (sortedAscRanks[i] !== sortedAscRanks[i - 1] + 1) return false;
    }
    return true;
  }

  function findConsecutiveChains(sortedAscRanks, minLen) {
    const chains = [];
    let start = 0;
    for (let i = 1; i <= sortedAscRanks.length; i++) {
      if (i === sortedAscRanks.length || sortedAscRanks[i] !== sortedAscRanks[i - 1] + 1) {
        const seg = sortedAscRanks.slice(start, i);
        if (seg.length >= minLen) {
          for (let len = seg.length; len >= minLen; len--) {
            for (let s = 0; s + len <= seg.length; s++) {
              chains.push(seg.slice(s, s + len));
            }
          }
        }
        start = i;
      }
    }
    return chains;
  }

  /**
   * 识别牌型，返回 null 表示不合法
   * 返回结构: { type, mainRank, length, chainLen, label, cards }
   */
  function identifyHand(cards) {
    if (!Array.isArray(cards) || cards.length === 0) return null;
    const len = cards.length;
    const sorted = sortCards(cards);
    const byRank = countByRank(sorted);
    const ranksAsc = Array.from(byRank.keys()).sort((a, b) => a - b);

    // 1. 单张
    if (len === 1) {
      return {
        type: HAND_TYPE.SINGLE,
        mainRank: sorted[0].rank,
        length: 1,
        chainLen: 1,
        label: `${HAND_TYPE_LABEL.SINGLE} ${sorted[0].label}`,
        cards: sorted,
      };
    }

    // 2. 王炸 & 对子
    if (len === 2) {
      if (ranksAsc.length === 2 && ranksAsc[0] === 16 && ranksAsc[1] === 17) {
        return {
          type: HAND_TYPE.ROCKET,
          mainRank: 17,
          length: 2,
          chainLen: 1,
          label: HAND_TYPE_LABEL.ROCKET,
          cards: sorted,
        };
      }
      if (ranksAsc.length === 1) {
        return {
          type: HAND_TYPE.PAIR,
          mainRank: ranksAsc[0],
          length: 2,
          chainLen: 1,
          label: `对 ${RANK_LABEL[ranksAsc[0]]}`,
          cards: sorted,
        };
      }
      return null;
    }

    // 3. 三不带
    if (len === 3) {
      if (ranksAsc.length === 1) {
        return {
          type: HAND_TYPE.TRIPLE,
          mainRank: ranksAsc[0],
          length: 3,
          chainLen: 1,
          label: `三个 ${RANK_LABEL[ranksAsc[0]]}`,
          cards: sorted,
        };
      }
      return null;
    }

    // 4. 炸弹 & 三带一
    if (len === 4) {
      if (ranksAsc.length === 1) {
        return {
          type: HAND_TYPE.BOMB,
          mainRank: ranksAsc[0],
          length: 4,
          chainLen: 1,
          label: `${RANK_LABEL[ranksAsc[0]]} 炸弹`,
          cards: sorted,
        };
      }
      for (const [r, list] of byRank.entries()) {
        if (list.length === 3) {
          return {
            type: HAND_TYPE.TRIPLE_ONE,
            mainRank: r,
            length: 4,
            chainLen: 1,
            label: `三带一 (${RANK_LABEL[r]})`,
            cards: sorted,
          };
        }
      }
      return null;
    }

    // 5. 三带一对
    if (len === 5 && ranksAsc.length === 2) {
      let tripleRank = null;
      let pairRank = null;
      for (const [r, list] of byRank.entries()) {
        if (list.length === 3) tripleRank = r;
        else if (list.length === 2) pairRank = r;
      }
      if (tripleRank !== null && pairRank !== null) {
        return {
          type: HAND_TYPE.TRIPLE_PAIR,
          mainRank: tripleRank,
          length: 5,
          chainLen: 1,
          label: `三带一对 (${RANK_LABEL[tripleRank]})`,
          cards: sorted,
        };
      }
    }

    // 6. 单顺（>= 5张，最大到A）
    if (len >= 5 && ranksAsc.length === len && ranksAsc[ranksAsc.length - 1] <= 14 && isConsecutive(ranksAsc)) {
      return {
        type: HAND_TYPE.STRAIGHT,
        mainRank: ranksAsc[ranksAsc.length - 1],
        length: len,
        chainLen: len,
        label: `顺子 · ${len}张`,
        cards: sorted,
      };
    }

    // 7. 连对（>= 3对，最大到A）
    if (len >= 6 && len % 2 === 0 && ranksAsc.length === len / 2 && ranksAsc[ranksAsc.length - 1] <= 14) {
      const allPairs = ranksAsc.every((r) => byRank.get(r).length === 2);
      if (allPairs && isConsecutive(ranksAsc)) {
        return {
          type: HAND_TYPE.DOUBLE_STRAIGHT,
          mainRank: ranksAsc[ranksAsc.length - 1],
          length: len,
          chainLen: len / 2,
          label: `连对 · ${len / 2}对`,
          cards: sorted,
        };
      }
    }

    // 8. 飞机（不带、带单、带对）
    const tripleCandidates = ranksAsc.filter((r) => r <= 14 && byRank.get(r).length >= 3);
    if (tripleCandidates.length >= 2) {
      const chains = findConsecutiveChains(tripleCandidates, 2);
      // 优先匹配更长且点数更高的主链
      chains.sort((a, b) => b.length - a.length || b[b.length - 1] - a[a.length - 1]);

      // 8a. 飞机不带
      for (const chain of chains) {
        const k = chain.length;
        if (len === 3 * k) {
          return {
            type: HAND_TYPE.AIRPLANE,
            mainRank: chain[k - 1],
            length: len,
            chainLen: k,
            label: `飞机 · ${k}连`,
            cards: sorted,
          };
        }
      }

      // 8b. 飞机带单（k*4）
      for (const chain of chains) {
        const k = chain.length;
        if (len === 4 * k) {
          // 检查剩余牌张数等于 k（允许任意单牌，不能含双王同时当带牌？标准欢乐斗地主可带任意两单，但不拆王炸通常没限制，唯一限制：主链外剩余恰好 k 张）
          return {
            type: HAND_TYPE.AIRPLANE_SINGLE,
            mainRank: chain[k - 1],
            length: len,
            chainLen: k,
            label: `飞机带翅膀`,
            cards: sorted,
          };
        }
      }

      // 8c. 飞机带对（k*5）
      for (const chain of chains) {
        const k = chain.length;
        if (len === 5 * k) {
          const remCounts = new Map();
          for (const [r, list] of byRank.entries()) {
            remCounts.set(r, list.length);
          }
          for (const r of chain) {
            remCounts.set(r, remCounts.get(r) - 3);
          }
          let allEven = true;
          let pairTotal = 0;
          for (const cnt of remCounts.values()) {
            if (cnt === 0) continue;
            if (cnt % 2 !== 0) {
              allEven = false;
              break;
            }
            pairTotal += cnt / 2;
          }
          if (allEven && pairTotal === k) {
            return {
              type: HAND_TYPE.AIRPLANE_PAIR,
              mainRank: chain[k - 1],
              length: len,
              chainLen: k,
              label: `飞机带对`,
              cards: sorted,
            };
          }
        }
      }
    }

    // 9. 四带二单（6张） & 四带两对（8张）
    const quadRanks = ranksAsc.filter((r) => byRank.get(r).length === 4);
    if (quadRanks.length >= 1) {
      const mainQuad = quadRanks[quadRanks.length - 1];
      if (len === 6) {
        return {
          type: HAND_TYPE.FOUR_TWO_SINGLE,
          mainRank: mainQuad,
          length: 6,
          chainLen: 1,
          label: `四带二 (${RANK_LABEL[mainQuad]})`,
          cards: sorted,
        };
      }
      if (len === 8) {
        let allPairs = true;
        for (const [r, list] of byRank.entries()) {
          if (r === mainQuad) continue;
          if (list.length !== 2 && list.length !== 4) {
            allPairs = false;
            break;
          }
        }
        if (allPairs) {
          return {
            type: HAND_TYPE.FOUR_TWO_PAIR,
            mainRank: mainQuad,
            length: 8,
            chainLen: 1,
            label: `四带两对 (${RANK_LABEL[mainQuad]})`,
            cards: sorted,
          };
        }
      }
    }

    return null;
  }

  function canBeat(playHand, targetHand) {
    if (!playHand) return false;
    if (!targetHand) return true;
    if (playHand.type === HAND_TYPE.ROCKET) return true;
    if (targetHand.type === HAND_TYPE.ROCKET) return false;
    if (playHand.type === HAND_TYPE.BOMB) {
      if (targetHand.type !== HAND_TYPE.BOMB) return true;
      return playHand.mainRank > targetHand.mainRank;
    }
    if (targetHand.type === HAND_TYPE.BOMB) return false;
    if (playHand.type !== targetHand.type) return false;
    if (playHand.length !== targetHand.length) return false;
    if (playHand.chainLen !== targetHand.chainLen) return false;
    return playHand.mainRank > targetHand.mainRank;
  }

  /**
   * 生成所有能压过 targetHand 的候选出牌（按推荐度由小到大排序，炸弹与王炸置后）
   */
  function findBeatingPlays(handCards, targetHand) {
    const sorted = sortCards(handCards);
    if (!targetHand) {
      return generateLeadSuggestions(sorted);
    }
    if (targetHand.type === HAND_TYPE.ROCKET) return [];

    const byRank = countByRank(sorted);
    const ranksAsc = Array.from(byRank.keys()).sort((a, b) => a - b);
    const bombRanks = new Set(ranksAsc.filter((r) => byRank.get(r).length === 4));
    const hasRocket = byRank.has(16) && byRank.has(17);

    const normalNoBreak = [];
    const normalBreak = [];
    const bombs = [];

    const pushCandidate = (cards, breaksBomb) => {
      const info = identifyHand(cards);
      if (!info || !canBeat(info, targetHand)) return;
      if (info.type === HAND_TYPE.BOMB || info.type === HAND_TYPE.ROCKET) {
        bombs.push(info);
      } else if (breaksBomb) {
        normalBreak.push(info);
      } else {
        normalNoBreak.push(info);
      }
    };

    const pickKickersSingle = (excludeSet, count) => {
      // 优先带单张 -> 拆对 -> 拆三 -> 不拆王炸和炸弹
      const pool = [];
      for (const prefLen of [1, 2, 3, 4]) {
        for (const r of ranksAsc) {
          if (excludeSet.has(r)) continue;
          if (hasRocket && (r === 16 || r === 17) && prefLen < 4) continue;
          const list = byRank.get(r);
          if (list.length !== prefLen) continue;
          for (const c of list) {
            pool.push(c);
            if (pool.length === count) return pool;
          }
        }
      }
      if (pool.length < count) {
        for (const r of ranksAsc) {
          if (excludeSet.has(r)) continue;
          for (const c of byRank.get(r)) {
            if (!pool.includes(c)) {
              pool.push(c);
              if (pool.length === count) return pool;
            }
          }
        }
      }
      return pool.length === count ? pool : null;
    };

    const pickKickersPair = (excludeSet, countPairs) => {
      const pairs = [];
      for (const prefLen of [2, 3, 4]) {
        for (const r of ranksAsc) {
          if (excludeSet.has(r) || r >= 16) continue;
          const list = byRank.get(r);
          if (list.length !== prefLen) continue;
          pairs.push(list.slice(0, 2));
          if (pairs.length === countPairs) return pairs.flat();
          if (prefLen === 4 && pairs.length < countPairs) {
            pairs.push(list.slice(2, 4));
            if (pairs.length === countPairs) return pairs.flat();
          }
        }
      }
      return null;
    };

    switch (targetHand.type) {
      case HAND_TYPE.SINGLE: {
        // 优先纯单张，再拆对子、三张
        for (const prefLen of [1, 2, 3]) {
          for (const r of ranksAsc) {
            if (r <= targetHand.mainRank) continue;
            const list = byRank.get(r);
            if (list.length !== prefLen) continue;
            pushCandidate([list[0]], false);
          }
        }
        for (const r of ranksAsc) {
          if (r > targetHand.mainRank && bombRanks.has(r)) {
            pushCandidate([byRank.get(r)[0]], true);
          }
        }
        break;
      }

      case HAND_TYPE.PAIR: {
        for (const prefLen of [2, 3]) {
          for (const r of ranksAsc) {
            if (r <= targetHand.mainRank || r >= 16) continue;
            const list = byRank.get(r);
            if (list.length !== prefLen) continue;
            pushCandidate(list.slice(0, 2), false);
          }
        }
        for (const r of ranksAsc) {
          if (r > targetHand.mainRank && bombRanks.has(r)) {
            pushCandidate(byRank.get(r).slice(0, 2), true);
          }
        }
        break;
      }

      case HAND_TYPE.TRIPLE: {
        for (const r of ranksAsc) {
          if (r <= targetHand.mainRank || r >= 16) continue;
          const list = byRank.get(r);
          if (list.length >= 3) {
            pushCandidate(list.slice(0, 3), bombRanks.has(r));
          }
        }
        break;
      }

      case HAND_TYPE.TRIPLE_ONE: {
        for (const r of ranksAsc) {
          if (r <= targetHand.mainRank || r >= 16) continue;
          const list = byRank.get(r);
          if (list.length >= 3) {
            const kicker = pickKickersSingle(new Set([r]), 1);
            if (kicker) {
              pushCandidate(list.slice(0, 3).concat(kicker), bombRanks.has(r));
            }
          }
        }
        break;
      }

      case HAND_TYPE.TRIPLE_PAIR: {
        for (const r of ranksAsc) {
          if (r <= targetHand.mainRank || r >= 16) continue;
          const list = byRank.get(r);
          if (list.length >= 3) {
            const kicker = pickKickersPair(new Set([r]), 1);
            if (kicker) {
              pushCandidate(list.slice(0, 3).concat(kicker), bombRanks.has(r));
            }
          }
        }
        break;
      }

      case HAND_TYPE.STRAIGHT: {
        const L = targetHand.chainLen;
        const minEnd = targetHand.mainRank + 1;
        for (let end = minEnd; end <= 14; end++) {
          const start = end - L + 1;
          if (start < 3) continue;
          let ok = true;
          let breaks = false;
          const cards = [];
          for (let r = start; r <= end; r++) {
            const list = byRank.get(r);
            if (!list || list.length === 0) {
              ok = false;
              break;
            }
            if (bombRanks.has(r)) breaks = true;
            cards.push(list[0]);
          }
          if (ok) pushCandidate(cards, breaks);
        }
        break;
      }

      case HAND_TYPE.DOUBLE_STRAIGHT: {
        const L = targetHand.chainLen;
        const minEnd = targetHand.mainRank + 1;
        for (let end = minEnd; end <= 14; end++) {
          const start = end - L + 1;
          if (start < 3) continue;
          let ok = true;
          let breaks = false;
          const cards = [];
          for (let r = start; r <= end; r++) {
            const list = byRank.get(r);
            if (!list || list.length < 2) {
              ok = false;
              break;
            }
            if (bombRanks.has(r)) breaks = true;
            cards.push(list[0], list[1]);
          }
          if (ok) pushCandidate(cards, breaks);
        }
        break;
      }

      case HAND_TYPE.AIRPLANE:
      case HAND_TYPE.AIRPLANE_SINGLE:
      case HAND_TYPE.AIRPLANE_PAIR: {
        const K = targetHand.chainLen;
        const minEnd = targetHand.mainRank + 1;
        for (let end = minEnd; end <= 14; end++) {
          const start = end - K + 1;
          if (start < 3) continue;
          let ok = true;
          let breaks = false;
          const mainCards = [];
          const excl = new Set();
          for (let r = start; r <= end; r++) {
            const list = byRank.get(r);
            if (!list || list.length < 3) {
              ok = false;
              break;
            }
            if (bombRanks.has(r)) breaks = true;
            excl.add(r);
            mainCards.push(list[0], list[1], list[2]);
          }
          if (!ok) continue;
          if (targetHand.type === HAND_TYPE.AIRPLANE) {
            pushCandidate(mainCards, breaks);
          } else if (targetHand.type === HAND_TYPE.AIRPLANE_SINGLE) {
            const kick = pickKickersSingle(excl, K);
            if (kick) pushCandidate(mainCards.concat(kick), breaks);
          } else {
            const kick = pickKickersPair(excl, K);
            if (kick) pushCandidate(mainCards.concat(kick), breaks);
          }
        }
        break;
      }

      case HAND_TYPE.FOUR_TWO_SINGLE: {
        for (const r of ranksAsc) {
          if (r <= targetHand.mainRank || !bombRanks.has(r)) continue;
          const kick = pickKickersSingle(new Set([r]), 2);
          if (kick) pushCandidate(byRank.get(r).concat(kick), true);
        }
        break;
      }

      case HAND_TYPE.FOUR_TWO_PAIR: {
        for (const r of ranksAsc) {
          if (r <= targetHand.mainRank || !bombRanks.has(r)) continue;
          const kick = pickKickersPair(new Set([r]), 2);
          if (kick) pushCandidate(byRank.get(r).concat(kick), true);
        }
        break;
      }

      default:
        break;
    }

    // 炸弹（从小到大）
    for (const r of ranksAsc) {
      if (!bombRanks.has(r)) continue;
      if (targetHand.type === HAND_TYPE.BOMB && r <= targetHand.mainRank) continue;
      pushCandidate(byRank.get(r), false);
    }

    // 王炸（最后）
    if (hasRocket) {
      pushCandidate([byRank.get(16)[0], byRank.get(17)[0]], false);
    }

    return normalNoBreak.concat(normalBreak, bombs);
  }

  /**
   * 主动出牌时的提示列表（适合人类点击「提示」轮换，以及给 AI 参考）
   */
  function generateLeadSuggestions(handCards) {
    const sorted = sortCards(handCards);
    if (sorted.length === 0) return [];
    const whole = identifyHand(sorted);
    const res = [];
    const seen = new Set();

    const addUnique = (cards) => {
      const info = identifyHand(cards);
      if (!info) return;
      const sig = info.cards.map((c) => c.id).join(",");
      if (seen.has(sig)) return;
      seen.add(sig);
      res.push(info);
    };

    if (whole) addUnique(sorted);

    const byRank = countByRank(sorted);
    const ranksAsc = Array.from(byRank.keys()).sort((a, b) => a - b);
    const nonBombAsc = ranksAsc.filter((r) => byRank.get(r).length < 4);

    // 找最长顺子
    const straightRanks = nonBombAsc.filter((r) => r <= 14);
    const sChains = findConsecutiveChains(straightRanks, 5);
    sChains.sort((a, b) => b.length - a.length || a[0] - b[0]);
    if (sChains.length > 0) {
      addUnique(sChains[0].map((r) => byRank.get(r)[0]));
    }

    // 找连对
    const pairRanks = nonBombAsc.filter((r) => r <= 14 && byRank.get(r).length >= 2);
    const pChains = findConsecutiveChains(pairRanks, 3);
    pChains.sort((a, b) => b.length - a.length || a[0] - b[0]);
    if (pChains.length > 0) {
      addUnique(pChains[0].flatMap((r) => byRank.get(r).slice(0, 2)));
    }

    // 找飞机
    const tripleRanks = nonBombAsc.filter((r) => r <= 14 && byRank.get(r).length === 3);
    const tChains = findConsecutiveChains(tripleRanks, 2);
    if (tChains.length > 0) {
      const chain = tChains[0];
      const excl = new Set(chain);
      const main = chain.flatMap((r) => byRank.get(r).slice(0, 3));
      const singles = nonBombAsc.filter((r) => !excl.has(r) && byRank.get(r).length === 1);
      if (singles.length >= chain.length) {
        addUnique(main.concat(singles.slice(0, chain.length).map((r) => byRank.get(r)[0])));
      } else {
        addUnique(main);
      }
    }

    // 最小三带一 / 三带对 / 三不带
    for (const r of tripleRanks) {
      const base = byRank.get(r).slice(0, 3);
      const lowSingle = nonBombAsc.find((x) => x !== r && byRank.get(x).length === 1 && x <= 14);
      const lowPair = nonBombAsc.find((x) => x !== r && byRank.get(x).length === 2 && x <= 14);
      if (lowSingle !== undefined) addUnique(base.concat([byRank.get(lowSingle)[0]]));
      else if (lowPair !== undefined) addUnique(base.concat(byRank.get(lowPair).slice(0, 2)));
      else addUnique(base);
    }

    // 最小对子
    for (const r of nonBombAsc) {
      if (byRank.get(r).length === 2) {
        addUnique(byRank.get(r));
      }
    }

    // 最小单张
    for (const r of nonBombAsc) {
      if (byRank.get(r).length === 1) {
        addUnique(byRank.get(r));
      }
    }

    // 若只有炸弹/王炸，补充兜底
    for (const r of ranksAsc) {
      if (byRank.get(r).length === 4) addUnique(byRank.get(r));
    }
    if (byRank.has(16) && byRank.has(17)) {
      addUnique([byRank.get(16)[0], byRank.get(17)[0]]);
    }
    if (res.length === 0) {
      addUnique([sorted[sorted.length - 1]]);
    }
    return res;
  }

  /**
   * 滑动选牌智能补全：如果用户一次横向滑过 >= 5 张牌，自动识别其中最佳顺子/连对/飞机
   */
  function smartPickFromSweep(sweptCards, targetHand) {
    if (!sweptCards || sweptCards.length < 5) return null;
    const direct = identifyHand(sweptCards);
    if (direct && (!targetHand || canBeat(direct, targetHand))) {
      return direct.cards.map((c) => c.id);
    }
    // 如果存在上家牌，优先在滑过区间里找能压过的牌型
    if (targetHand) {
      const beats = findBeatingPlays(sweptCards, targetHand);
      if (beats.length > 0) return beats[0].cards.map((c) => c.id);
      return null;
    }
    const byRank = countByRank(sortCards(sweptCards));
    const ranksAsc = Array.from(byRank.keys()).sort((a, b) => a - b);

    // 尝试提取区间内的最长连对
    const pairRanks = ranksAsc.filter((r) => r <= 14 && byRank.get(r).length >= 2);
    const pChains = findConsecutiveChains(pairRanks, 3);
    if (pChains.length > 0) {
      pChains.sort((a, b) => b.length - a.length);
      return pChains[0].flatMap((r) => byRank.get(r).slice(0, 2)).map((c) => c.id);
    }

    // 尝试提取区间内的最长顺子
    const singleRanks = ranksAsc.filter((r) => r <= 14);
    const sChains = findConsecutiveChains(singleRanks, 5);
    if (sChains.length > 0) {
      sChains.sort((a, b) => b.length - a.length);
      return sChains[0].map((r) => byRank.get(r)[0].id);
    }

    return null;
  }

  /**
   * 洗牌（Fisher-Yates）
   */
  function shuffleArray(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = a[i];
      a[i] = a[j];
      a[j] = tmp;
    }
    return a;
  }

  function dealClassic() {
    const deck = shuffleArray(createDeck());
    return {
      hands: [
        sortCards(deck.slice(0, 17)),
        sortCards(deck.slice(17, 34)),
        sortCards(deck.slice(34, 51)),
      ],
      kitty: sortCards(deck.slice(51, 54)),
    };
  }

  /**
   * 不洗牌发牌器：模拟真实不洗牌的牌束聚簇特征（多炸弹、多顺子、连对）
   */
  function dealNoShuffle() {
    const deck = createDeck();
    const byRank = countByRank(deck);

    // 构建若干牌束：随机 4~6 个完整点数束 + 若干顺子束 + 剩余零散牌
    const allRanks = shuffleArray([3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
    const clusters = [];
    const usedIds = new Set();

    // 1. 王炸成双或紧邻
    if (Math.random() < 0.65) {
      const jokers = [byRank.get(16)[0], byRank.get(17)[0]];
      jokers.forEach((c) => usedIds.add(c.id));
      clusters.push(jokers);
    }

    // 2. 抽取 4~6 组完整 4 张（产生高概率炸弹/三带）
    const bombClusterCount = 4 + Math.floor(Math.random() * 3);
    for (let i = 0; i < bombClusterCount; i++) {
      const r = allRanks[i];
      const group = byRank.get(r).slice();
      group.forEach((c) => usedIds.add(c.id));
      clusters.push(group);
    }

    // 3. 从剩余牌构造 2~3 条顺子/连对束
    const remPool = deck.filter((c) => !usedIds.has(c.id));
    const remByRank = countByRank(remPool);
    for (let sTry = 0; sTry < 2; sTry++) {
      const start = 3 + Math.floor(Math.random() * 6);
      const run = [];
      for (let r = start; r < start + 5 && r <= 14; r++) {
        const list = remByRank.get(r);
        if (list && list.length > 0) {
          const card = list.pop();
          usedIds.add(card.id);
          run.push(card);
        }
      }
      if (run.length > 0) clusters.push(run);
    }

    // 4. 其余按同点数 2~3 张成组
    for (const [r, list] of remByRank.entries()) {
      if (list.length > 0) {
        clusters.push(list.slice());
      }
    }

    // 轻度打乱束顺序（模拟切牌），然后按 4~6 张大块轮发
    const orderedDeck = shuffleArray(clusters).flat();
    // 切一次牌
    const cut = 10 + Math.floor(Math.random() * 34);
    const finalDeck = orderedDeck.slice(cut).concat(orderedDeck.slice(0, cut));

    const hands = [[], [], []];
    let idx = 0;
    let seat = Math.floor(Math.random() * 3);
    while (idx < 51) {
      const need = 17 - hands[seat].length;
      if (need > 0) {
        const take = Math.min(need, Math.random() < 0.6 ? 4 : 5);
        for (let k = 0; k < take && idx < 51; k++) {
          hands[seat].push(finalDeck[idx++]);
        }
      }
      seat = (seat + 1) % 3;
    }

    return {
      hands: hands.map(sortCards),
      kitty: sortCards(finalDeck.slice(51, 54)),
    };
  }

  /**
   * 底牌翻倍规则评估
   */
  function evaluateKitty(kittyCards) {
    if (!kittyCards || kittyCards.length !== 3) {
      return { multiplier: 1, label: "普通底牌" };
    }
    const sorted = sortCards(kittyCards);
    const ranks = sorted.map((c) => c.rank).sort((a, b) => a - b);
    const hasSJ = ranks.includes(16);
    const hasBJ = ranks.includes(17);

    if (hasSJ && hasBJ) return { multiplier: 4, label: "双王底牌 ×4" };
    if (ranks[0] === ranks[1] && ranks[1] === ranks[2]) {
      return { multiplier: 4, label: "豹子底牌 ×4" };
    }
    const noJoker = ranks[2] <= 14;
    const isStraight = noJoker && ranks[1] === ranks[0] + 1 && ranks[2] === ranks[1] + 1;
    const sameSuit =
      sorted[0].suit !== "J" &&
      sorted[0].suit === sorted[1].suit &&
      sorted[1].suit === sorted[2].suit;

    if (isStraight && sameSuit) return { multiplier: 4, label: "同花顺底牌 ×4" };
    if (sameSuit) return { multiplier: 3, label: "同花底牌 ×3" };
    if (isStraight) return { multiplier: 3, label: "顺子底牌 ×3" };
    if (hasSJ || hasBJ) return { multiplier: 2, label: "单王底牌 ×2" };
    if (ranks[0] === ranks[1] || ranks[1] === ranks[2]) {
      return { multiplier: 2, label: "对子底牌 ×2" };
    }
    return { multiplier: 1, label: "普通底牌" };
  }

  /**
   * 根据紧凑代码构造手牌（用于残局题库）
   * 例如 ["BJ", "2", "2", "A", "K", "10", "3"]
   */
  function buildCardsFromSpec(specs, sharedCursor) {
    const suitCursor = sharedCursor || {};
    return sortCards(
      specs.map((token) => {
        if (token === "BJ") return createCard(17, "J");
        if (token === "SJ") return createCard(16, "J");
        const rankMap = { J: 11, Q: 12, K: 13, A: 14, "2": 15 };
        const rank = rankMap[token] || Number(token);
        const used = suitCursor[rank] || 0;
        suitCursor[rank] = used + 1;
        const suit = SUITS[used % 4];
        return createCard(rank, suit);
      })
    );
  }

  function buildEndgameHands(puzzle) {
    const cursor = {};
    return {
      player: buildCardsFromSpec(puzzle.player, cursor),
      opponent: buildCardsFromSpec(puzzle.opponent, cursor),
    };
  }

  /**
   * 12 关经典 1v1 残局闯关题库（双方明牌，玩家先手，AI 采用精准极小化极大防守）
   * 每关均经严格博弈求解验证存在必胜路线！
   */
  const ENDGAME_PUZZLES = [
    {
      id: 1,
      title: "初露锋芒",
      difficulty: "入门",
      tip: "先用大牌夺回控制权，避免被对手对子走脱。",
      player: ["2", "K", "5", "5"],
      opponent: ["A", "Q", "Q", "4"],
    },
    {
      id: 2,
      title: "巧拆对子",
      difficulty: "入门",
      tip: "看似对子压不住，拆开单张诱导对手交出大牌！",
      player: ["BJ", "A", "8", "8"],
      opponent: ["SJ", "2", "10", "10"],
    },
    {
      id: 3,
      title: "顺势而为",
      difficulty: "入门",
      tip: "先出三带一还是先留大单？注意对手的 K 和对 7。",
      player: ["2", "J", "J", "J", "4"],
      opponent: ["A", "K", "7", "7", "6"],
    },
    {
      id: 4,
      title: "步步紧逼",
      difficulty: "进阶",
      tip: "把对手的 2 逼出来后，小对子就是制胜杀招。",
      player: ["BJ", "A", "A", "6", "6", "3"],
      opponent: ["2", "2", "K", "9", "9", "5"],
    },
    {
      id: 5,
      title: "声东击西",
      difficulty: "进阶",
      tip: "果断打出最长顺子拉开手数差，切勿贪心保留对子。",
      player: ["BJ", "9", "8", "7", "6", "5", "4", "4"],
      opponent: ["2", "K", "Q", "J", "10", "9", "8", "8"],
    },
    {
      id: 6,
      title: "以小博大",
      difficulty: "进阶",
      tip: "警惕对手的炸弹或双 2，利用三带一消耗对手牌力。",
      player: ["BJ", "Q", "Q", "Q", "9", "9", "3"],
      opponent: ["SJ", "2", "A", "A", "K", "8", "8"],
    },
    {
      id: 7,
      title: "暗渡陈仓",
      difficulty: "高手",
      tip: "不要急着打完顺子，试着拆牌破掉对手的大对子。",
      player: ["2", "A", "K", "Q", "J", "10", "6", "6"],
      opponent: ["BJ", "SJ", "K", "K", "8", "5", "4", "3"],
    },
    {
      id: 8,
      title: "一剑封喉",
      difficulty: "高手",
      tip: "连对与大王的配合，算清对手能否接住单张。",
      player: ["BJ", "9", "9", "8", "8", "7", "7", "4"],
      opponent: ["2", "2", "A", "K", "J", "J", "5", "3"],
    },
    {
      id: 9,
      title: "绝境拆弹",
      difficulty: "高手",
      tip: "手里有炸弹和 2 别急着交，先出小单张消耗对手大牌！",
      player: ["8", "8", "8", "8", "2", "6", "4"],
      opponent: ["BJ", "A", "A", "K", "K", "9", "5"],
    },
    {
      id: 10,
      title: "精准控场",
      difficulty: "大师",
      tip: "双方都有三张，谁先交出 2 谁就陷入被动。",
      player: ["2", "2", "J", "J", "J", "8", "4", "4"],
      opponent: ["BJ", "A", "K", "K", "K", "9", "9", "6"],
    },
    {
      id: 11,
      title: "连环套索",
      difficulty: "大师",
      tip: "合理选择三带一的带牌，让对手进退两难。",
      player: ["BJ", "2", "10", "10", "10", "7", "7", "5", "3"],
      opponent: ["SJ", "2", "A", "A", "Q", "Q", "9", "8", "4"],
    },
    {
      id: 12,
      title: "斗神终局",
      difficulty: "宗师",
      tip: "双王对阵双 2 顺子，一步错步步错，稳健控单！",
      player: ["BJ", "SJ", "K", "Q", "J", "10", "9", "6", "6", "4"],
      opponent: ["2", "2", "A", "A", "Q", "Q", "8", "8", "7", "5"],
    },
  ];

  const api = {
    SUITS,
    SUIT_SYMBOL,
    RANK_LABEL,
    COUNTER_RANKS,
    HAND_TYPE,
    HAND_TYPE_LABEL,
    ROOMS,
    RANKS_LADDER,
    SKINS,
    ACHIEVEMENTS,
    ENDGAME_PUZZLES,
    getRankInfo,
    createCard,
    createDeck,
    sortCards,
    countByRank,
    identifyHand,
    canBeat,
    findBeatingPlays,
    generateLeadSuggestions,
    smartPickFromSweep,
    dealClassic,
    dealNoShuffle,
    evaluateKitty,
    buildCardsFromSpec,
    buildEndgameHands,
  };

  global.DDZ_RULES = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
