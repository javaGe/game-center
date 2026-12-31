/* ============================================================
   欢乐斗地主 — 智能 AI 引擎与残局博弈求解器
   包含：手牌拆解估值、叫抢/加倍决策、农地协同出牌、残局 Minimax 求解
   ============================================================ */

(function (global) {
  "use strict";

  const R = global.DDZ_RULES || (typeof require === "function" ? require("./rules.js") : null);

  function removeCards(hand, played) {
    const ids = new Set(played.map((c) => c.id));
    return hand.filter((c) => !ids.has(c.id));
  }

  /**
   * 贪心拆牌估值：计算剩余最少出牌手数 turns 和控制力得分 score
   */
  function evaluateHand(cards) {
    if (!cards || cards.length === 0) {
      return { turns: 0, score: 100, bombs: 0, hasRocket: false };
    }
    const byRank = new Map();
    for (const c of cards) {
      byRank.set(c.rank, (byRank.get(c.rank) || 0) + 1);
    }

    let score = 0;
    let bombs = 0;
    let hasRocket = false;

    // 1. 王炸
    if (byRank.has(16) && byRank.has(17)) {
      hasRocket = true;
      byRank.delete(16);
      byRank.delete(17);
      score += 18;
    } else {
      if (byRank.has(17)) score += 9;
      if (byRank.has(16)) score += 7;
    }

    // 2. 炸弹
    for (const [r, cnt] of Array.from(byRank.entries())) {
      if (cnt === 4) {
        bombs += 1;
        score += 12 + (r - 3) * 0.35;
        byRank.delete(r);
      }
    }

    // 高牌加分（2、A）
    const cnt2 = byRank.get(15) || 0;
    score += cnt2 * 4.2;
    const cntA = byRank.get(14) || 0;
    score += cntA * 2.0;
    const cntK = byRank.get(13) || 0;
    score += cntK * 1.1;

    let turns = 0;

    // 3. 提取顺子（仅从 <= 14 的牌里提取）
    let extractedStraight = true;
    while (extractedStraight) {
      extractedStraight = false;
      let run = [];
      for (let r = 3; r <= 14; r++) {
        if ((byRank.get(r) || 0) >= 1) {
          run.push(r);
        } else {
          if (run.length >= 5) break;
          run = [];
        }
      }
      if (run.length >= 5) {
        for (const r of run) {
          const nv = byRank.get(r) - 1;
          if (nv <= 0) byRank.delete(r);
          else byRank.set(r, nv);
        }
        turns += 1;
        score += 2.2;
        extractedStraight = true;
      }
    }

    // 4. 提取连对（>=3对）
    let extractedDouble = true;
    while (extractedDouble) {
      extractedDouble = false;
      let run = [];
      for (let r = 3; r <= 14; r++) {
        if ((byRank.get(r) || 0) >= 2) {
          run.push(r);
        } else {
          if (run.length >= 3) break;
          run = [];
        }
      }
      if (run.length >= 3) {
        for (const r of run) {
          const nv = byRank.get(r) - 2;
          if (nv <= 0) byRank.delete(r);
          else byRank.set(r, nv);
        }
        turns += 1;
        score += 2.4;
        extractedDouble = true;
      }
    }

    // 5. 统计剩余三张、对子、单张
    let triples = 0;
    let pairs = 0;
    let singles = 0;
    let lowGarbagePenalty = 0;

    for (const [r, cnt] of byRank.entries()) {
      if (cnt === 3) {
        triples += 1;
      } else if (cnt === 2) {
        pairs += 1;
        if (r <= 8) lowGarbagePenalty += 0.6;
      } else if (cnt === 1) {
        singles += 1;
        if (r <= 9) lowGarbagePenalty += 1.0;
      }
    }

    // 三张可吸收单张或对子
    let absorbable = triples;
    while (absorbable > 0) {
      if (singles > 0) {
        singles -= 1;
      } else if (pairs > 0) {
        pairs -= 1;
      }
      absorbable -= 1;
    }

    turns += triples + pairs + singles;
    // 炸弹/王炸可作为强控手数，但在手数压力上权重减半
    const effectiveTurns = turns + bombs * 0.4 + (hasRocket ? 0.3 : 0);
    const finalScore = score - effectiveTurns * 2.1 - lowGarbagePenalty;

    return {
      turns: Math.max(1, Math.ceil(turns + bombs + (hasRocket ? 1 : 0))),
      effectiveTurns,
      score: finalScore,
      bombs,
      hasRocket,
    };
  }

  /**
   * 叫地主 / 抢地主决策
   */
  function decideBid(handCards, isRobPhase, robCount, mode) {
    const ev = evaluateHand(handCards);
    // 统计王、2、炸弹数量
    let jokers = 0;
    let twos = 0;
    for (const c of handCards) {
      if (c.rank >= 16) jokers++;
      else if (c.rank === 15) twos++;
    }
    const strength = ev.score + jokers * 2.5 + twos * 1.8 + ev.bombs * 5 + (ev.hasRocket ? 8 : 0);
    const jitter = (Math.random() - 0.5) * 3.5;

    if (mode === "no_shuffle") {
      const threshold = isRobPhase ? 8 + robCount * 3.5 : 3;
      return strength + jitter >= threshold;
    }
    const threshold = isRobPhase ? 5 + robCount * 3.2 : 0.5;
    return strength + jitter >= threshold;
  }

  /**
   * 加倍 / 超级加倍决策（返回 1 / 2 / 4）
   */
  function decideDouble(handCards, isLandlord, mode) {
    const ev = evaluateHand(handCards);
    const bonus = ev.bombs * 4 + (ev.hasRocket ? 7 : 0);
    const total = ev.score + bonus;
    if (mode === "no_shuffle") {
      if (total >= 16 || ev.bombs >= 2) return 4;
      if (total >= 6 || ev.bombs >= 1) return 2;
      return 1;
    }
    if (total >= 13 || (isLandlord && ev.turns <= 5)) return 4;
    if (total >= 4 || (ev.hasRocket && ev.turns <= 7)) return 2;
    return 1;
  }

  /**
   * 智能出牌决策（3人标准与不洗牌模式）
   * ctx: {
   *   seat, landlordSeat, handsCount: [n0, n1, n2],
   *   myCards, targetHand, lastPlaySeat,
   * }
   * 返回: cards[] 或 null (不出)
   */
  function decidePlay(ctx) {
    const { seat, landlordSeat, handsCount, myCards, targetHand, lastPlaySeat } = ctx;
    const isLandlord = seat === landlordSeat;
    const isLead = !targetHand || lastPlaySeat === seat;
    const isLastByTeammate =
      !isLead && !isLandlord && lastPlaySeat !== landlordSeat && lastPlaySeat !== seat;

    const enemyMinCards = isLandlord
      ? Math.min(handsCount[(seat + 1) % 3], handsCount[(seat + 2) % 3])
      : handsCount[landlordSeat];
    const teammateSeat = !isLandlord
      ? [0, 1, 2].find((s) => s !== seat && s !== landlordSeat)
      : -1;
    const teammateCards = teammateSeat >= 0 ? handsCount[teammateSeat] : 99;

    // 1. 必胜检查：如果整手牌合法且能出，直接清空获胜！
    const whole = R.identifyHand(myCards);
    if (whole && (isLead || R.canBeat(whole, targetHand))) {
      return whole.cards;
    }

    // 2. 主动出牌
    if (isLead) {
      return chooseLeadPlay(myCards, isLandlord, enemyMinCards, teammateCards);
    }

    // 3. 跟牌：寻找所有能压过的牌
    const candidates = R.findBeatingPlays(myCards, targetHand);
    if (candidates.length === 0) return null;

    // 3a. 是否有两步必胜（例如先出炸弹，剩下整手一把走完）
    for (const cand of candidates) {
      const rem = removeCards(myCards, cand.cards);
      if (rem.length === 0) return cand.cards;
      if (
        (cand.type === R.HAND_TYPE.BOMB || cand.type === R.HAND_TYPE.ROCKET) &&
        R.identifyHand(rem)
      ) {
        return cand.cards;
      }
    }

    // 3b. 队友配合逻辑：如果上家是农民队友
    if (isLastByTeammate) {
      // 队友只剩 <= 2 张，放队友走
      if (teammateCards <= 2) return null;
      // 队友已经出了大单(>=K)、大对(>=J)、三带(>=10)、顺子/飞机/炸弹，不要压队友！
      const strongTeammatePlay =
        targetHand.type === R.HAND_TYPE.BOMB ||
        targetHand.type === R.HAND_TYPE.ROCKET ||
        targetHand.type === R.HAND_TYPE.STRAIGHT ||
        targetHand.type === R.HAND_TYPE.DOUBLE_STRAIGHT ||
        targetHand.type === R.HAND_TYPE.AIRPLANE ||
        targetHand.type === R.HAND_TYPE.AIRPLANE_SINGLE ||
        targetHand.type === R.HAND_TYPE.AIRPLANE_PAIR ||
        (targetHand.type === R.HAND_TYPE.SINGLE && targetHand.mainRank >= 13) ||
        (targetHand.type === R.HAND_TYPE.PAIR && targetHand.mainRank >= 11) ||
        ((targetHand.type === R.HAND_TYPE.TRIPLE ||
          targetHand.type === R.HAND_TYPE.TRIPLE_ONE ||
          targetHand.type === R.HAND_TYPE.TRIPLE_PAIR) &&
          targetHand.mainRank >= 10);

      if (strongTeammatePlay) return null;

      // 如果能用普通非炸弹牌顺手压并明显减少手数，可以接过牌权；否则过
      const nonBomb = candidates.filter(
        (c) => c.type !== R.HAND_TYPE.BOMB && c.type !== R.HAND_TYPE.ROCKET && c.mainRank <= 14
      );
      if (nonBomb.length === 0) return null;
      const baseEv = evaluateHand(myCards);
      let best = null;
      let bestVal = -999;
      for (const c of nonBomb) {
        const remEv = evaluateHand(removeCards(myCards, c.cards));
        const gain = baseEv.effectiveTurns - remEv.effectiveTurns;
        if (gain >= 0.8 && remEv.score > bestVal) {
          bestVal = remEv.score;
          best = c;
        }
      }
      return best ? best.cards : null;
    }

    // 3c. 对手出牌：按残余手牌评估选择最优压牌或战术不出
    const baseEv = evaluateHand(myCards);
    const urgentDanger = enemyMinCards <= 2;
    const mediumDanger = enemyMinCards <= 5;

    let bestCand = null;
    let bestScore = -1e9;

    for (const cand of candidates) {
      const isBomb = cand.type === R.HAND_TYPE.BOMB || cand.type === R.HAND_TYPE.ROCKET;
      const rem = removeCards(myCards, cand.cards);
      const remEv = evaluateHand(rem);

      let score = (baseEv.effectiveTurns - remEv.effectiveTurns) * 8 + remEv.score * 0.6;
      // 优先出小牌压制，节省大牌控制力
      score -= (cand.mainRank - 3) * 0.45;

      if (isBomb) {
        // 非危急时刻不要轻易交炸弹
        if (urgentDanger) {
          score += 14;
        } else if (mediumDanger && targetHand.length >= 4) {
          score += 4;
        } else if (remEv.turns <= 2) {
          score += 10;
        } else {
          score -= 16;
        }
      } else if (urgentDanger && targetHand.type === R.HAND_TYPE.SINGLE) {
        // 对手报单时，尽量出大单张顶住！
        score += (cand.mainRank - 10) * 0.9;
      }

      if (score > bestScore) {
        bestScore = score;
        bestCand = cand;
      }
    }

    if (!bestCand) return null;
    const bestIsBomb =
      bestCand.type === R.HAND_TYPE.BOMB || bestCand.type === R.HAND_TYPE.ROCKET;
    // 若不危急且压牌代价太大（拆坏牌型或被迫交炸弹），选择战术过牌
    if (!urgentDanger) {
      if (bestIsBomb && bestScore < 2) return null;
      if (!bestIsBomb && bestScore < -4.5 && myCards.length > 6) return null;
    }
    return bestCand.cards;
  }

  function chooseLeadPlay(myCards, isLandlord, enemyMinCards, teammateCards) {
    const suggestions = R.generateLeadSuggestions(myCards);
    if (suggestions.length === 0) return [myCards[myCards.length - 1]];

    // 如果自己是农民且队友报单，优先送出最小单张！
    if (!isLandlord && teammateCards === 1) {
      const sorted = R.sortCards(myCards);
      return [sorted[sorted.length - 1]];
    }
    // 如果队友报双，优先送最小对子
    if (!isLandlord && teammateCards === 2) {
      const lowPair = suggestions.find((s) => s.type === R.HAND_TYPE.PAIR && s.mainRank <= 13);
      if (lowPair) return lowPair.cards;
    }

    let best = suggestions[0];
    let bestScore = -1e9;

    for (const cand of suggestions) {
      const isBomb = cand.type === R.HAND_TYPE.BOMB || cand.type === R.HAND_TYPE.ROCKET;
      const rem = removeCards(myCards, cand.cards);
      const remEv = evaluateHand(rem);

      let score = -remEv.effectiveTurns * 7.5 + remEv.score * 0.5;
      // 鼓励主动走长牌（飞机、顺子、连对、三带）
      if (
        cand.type === R.HAND_TYPE.AIRPLANE ||
        cand.type === R.HAND_TYPE.AIRPLANE_SINGLE ||
        cand.type === R.HAND_TYPE.AIRPLANE_PAIR
      ) {
        score += 7.5;
      } else if (cand.type === R.HAND_TYPE.STRAIGHT || cand.type === R.HAND_TYPE.DOUBLE_STRAIGHT) {
        score += 6.0;
      } else if (
        cand.type === R.HAND_TYPE.TRIPLE_ONE ||
        cand.type === R.HAND_TYPE.TRIPLE_PAIR ||
        cand.type === R.HAND_TYPE.TRIPLE
      ) {
        score += 4.2;
      } else if (cand.type === R.HAND_TYPE.PAIR) {
        score += 1.6;
      }

      // 小牌先出，大牌留控
      score -= (cand.mainRank - 3) * 0.55;

      // 避免开局主动交炸弹（除非出完炸弹剩下 1 手直接赢）
      if (isBomb) {
        if (rem.length === 0 || R.identifyHand(rem)) score += 20;
        else score -= 24;
      }

      // 若对手报单，绝不轻易发小单张！
      if (enemyMinCards === 1 && cand.type === R.HAND_TYPE.SINGLE) {
        if (cand.mainRank < 14) score -= 18;
        else score += 2; // 必须走单时先走大单
      }
      // 若对手报双，慎发小对子
      if (enemyMinCards === 2 && cand.type === R.HAND_TYPE.PAIR && cand.mainRank < 13) {
        score -= 10;
      }

      if (score > bestScore) {
        bestScore = score;
        best = cand;
      }
    }

    return best.cards;
  }

  /* ============================================================
     残局闯关 1v1 精确极小化极大求解器（带置换表剪枝）
     ============================================================ */

  function generateAllLegalEndgameMoves(handCards, targetHand) {
    if (targetHand) {
      const beats = R.findBeatingPlays(handCards, targetHand);
      // 去重（按点数签名，残局花色无关）
      const seen = new Set();
      const uniq = [];
      for (const b of beats) {
        const sig = b.cards.map((c) => c.rank).join(",");
        if (!seen.has(sig)) {
          seen.add(sig);
          uniq.push(b);
        }
      }
      return uniq;
    }

    // 主动出牌：枚举所有有代表性的合法牌型（单/对/三/三带一/三带二/顺子/连对/飞机/炸弹/王炸）
    const sorted = R.sortCards(handCards);
    const byRank = R.countByRank(sorted);
    const ranksAsc = Array.from(byRank.keys()).sort((a, b) => a - b);
    const moves = [];
    const seen = new Set();

    const pushMove = (cards) => {
      const info = R.identifyHand(cards);
      if (!info) return;
      const sig = info.cards.map((c) => c.rank).join(",");
      if (seen.has(sig)) return;
      seen.add(sig);
      moves.push(info);
    };

    // 整手直接走完优先
    const whole = R.identifyHand(sorted);
    if (whole) pushMove(sorted);

    // 单张、对子、三张、炸弹
    for (const r of ranksAsc) {
      const list = byRank.get(r);
      pushMove([list[0]]);
      if (list.length >= 2) pushMove(list.slice(0, 2));
      if (list.length >= 3) {
        pushMove(list.slice(0, 3));
        // 三带一（枚举不同点数的单张）
        for (const kr of ranksAsc) {
          if (kr === r) continue;
          pushMove(list.slice(0, 3).concat([byRank.get(kr)[0]]));
          if (byRank.get(kr).length >= 2) {
            pushMove(list.slice(0, 3).concat(byRank.get(kr).slice(0, 2)));
          }
        }
      }
      if (list.length === 4) {
        pushMove(list.slice(0, 4));
      }
    }

    // 王炸
    if (byRank.has(16) && byRank.has(17)) {
      pushMove([byRank.get(16)[0], byRank.get(17)[0]]);
    }

    // 顺子（长度 5..12）
    const singleRanks = ranksAsc.filter((r) => r <= 14);
    for (let i = 0; i < singleRanks.length; i++) {
      const run = [singleRanks[i]];
      for (let j = i + 1; j < singleRanks.length; j++) {
        if (singleRanks[j] === run[run.length - 1] + 1) {
          run.push(singleRanks[j]);
          if (run.length >= 5) {
            pushMove(run.map((r) => byRank.get(r)[0]));
          }
        } else {
          break;
        }
      }
    }

    // 连对（>= 3对）
    const pairRanks = ranksAsc.filter((r) => r <= 14 && byRank.get(r).length >= 2);
    for (let i = 0; i < pairRanks.length; i++) {
      const run = [pairRanks[i]];
      for (let j = i + 1; j < pairRanks.length; j++) {
        if (pairRanks[j] === run[run.length - 1] + 1) {
          run.push(pairRanks[j]);
          if (run.length >= 3) {
            pushMove(run.flatMap((r) => byRank.get(r).slice(0, 2)));
          }
        } else {
          break;
        }
      }
    }

    // 按牌张数降序（更容易快速剪枝）
    moves.sort((a, b) => b.length - a.length || a.mainRank - b.mainRank);
    return moves;
  }

  function encodeEndgameState(turn, pCards, oCards, targetHand) {
    const pKey = pCards.map((c) => c.rank).join(",");
    const oKey = oCards.map((c) => c.rank).join(",");
    const tKey = targetHand ? `${targetHand.type}:${targetHand.mainRank}:${targetHand.length}` : "-";
    return `${turn}|${pKey}|${oKey}|${tKey}`;
  }

  /**
   * 求解 1v1 残局：
   * turn: 0 = 玩家回合, 1 = AI 对手回合
   * 返回: { canWin: boolean, bestMove: HandInfo | null, exhausted: boolean }
   */
  function solveEndgame(turn, playerCards, oppCards, targetHand, maxNodes) {
    const limit = maxNodes || 35000;
    const memo = new Map();
    const moveMemo = new Map();
    let nodes = 0;
    let exhausted = false;

    function getMoves(cards, target) {
      const key = JSON.stringify([cards.map((card) => card.id), target ? [target.type, target.mainRank, target.length, target.chainLen] : null]);
      if (moveMemo.has(key)) return moveMemo.get(key);
      const moves = generateAllLegalEndgameMoves(cards, target);
      if (moveMemo.size < 2000) moveMemo.set(key, moves);
      return moves;
    }

    function dfs(curTurn, pCards, oCards, curTarget) {
      if (pCards.length === 0) return curTurn === 0 ? 1 : -1;
      if (oCards.length === 0) return curTurn === 1 ? 1 : -1;
      if (nodes >= limit) {
        exhausted = true;
        return 0;
      }
      nodes++;

      const key = encodeEndgameState(curTurn, pCards, oCards, curTarget);
      if (memo.has(key)) return memo.get(key);

      const activeCards = curTurn === 0 ? pCards : oCards;
      const moves = getMoves(activeCards, curTarget);

      // 尝试出牌
      for (const m of moves) {
        const nextActive = removeCards(activeCards, m.cards);
        if (nextActive.length === 0) {
          memo.set(key, 1);
          return 1;
        }
        const nextP = curTurn === 0 ? nextActive : pCards;
        const nextO = curTurn === 1 ? nextActive : oCards;
        const oppRes = dfs(1 - curTurn, nextP, nextO, m);
        if (oppRes === -1) {
          memo.set(key, 1);
          return 1;
        }
      }

      // 若处于跟牌状态，尝试「不出」
      if (curTarget) {
        const oppRes = dfs(1 - curTurn, pCards, oCards, null);
        if (oppRes === -1) {
          memo.set(key, 1);
          return 1;
        }
      }

      const result = exhausted ? 0 : -1;
      if (!exhausted) memo.set(key, result);
      return result;
    }

    const activeCards = turn === 0 ? playerCards : oppCards;
    const moves = getMoves(activeCards, targetHand);
    let winningMove = null;

    for (const m of moves) {
      const nextActive = removeCards(activeCards, m.cards);
      if (nextActive.length === 0) {
        return { canWin: true, bestMove: m, exhausted: false };
      }
      const nextP = turn === 0 ? nextActive : playerCards;
      const nextO = turn === 1 ? nextActive : oppCards;
      const oppRes = dfs(1 - turn, nextP, nextO, m);
      if (oppRes === -1) {
        winningMove = m;
        break;
      }
    }

    if (!winningMove && targetHand) {
      const oppRes = dfs(1 - turn, playerCards, oppCards, null);
      if (oppRes === -1) {
        return { canWin: true, bestMove: null, exhausted };
      }
    }

    if (winningMove) {
      return { canWin: true, bestMove: winningMove, exhausted };
    }

    // 无必胜解时，回退到启发式出牌，保证 AI 依然顽强抵抗
    const fallback = decidePlay({
      seat: turn,
      landlordSeat: 0,
      handsCount: [playerCards.length, oppCards.length, 99],
      myCards: activeCards,
      targetHand,
      lastPlaySeat: targetHand ? 1 - turn : turn,
    });
    return {
      canWin: false,
      bestMove: fallback ? R.identifyHand(fallback) : null,
      exhausted,
    };
  }

  const api = {
    evaluateHand,
    decideBid,
    decideDouble,
    decidePlay,
    solveEndgame,
  };

  global.DDZ_AI = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
