/* ============================================================
   广东麻将 — 智能向听数（Shanten）+ 进张效率 + 防守 AI 引擎
   支持鬼牌保留、碰杠收益评估、清一色/七对倾向与牌河熟张防守
   ============================================================ */

(function (global) {
  "use strict";

  const R = global.GDMJ_RULES || (typeof require === "function" ? require("./rules.js") : null);

  /**
   * 计算当前手牌距离胡牌的近似向听数（0 = 听牌，-1 = 已胡）
   * 直接利用 rules.js 的精确鬼牌 DP 计算“还差几张万能牌即可胡”，
   * 在麻将数学中 minGhostsRequired - ghosts - 1 即为精准有效向听上界！
   */
  function estimateShanten(handTileIds, melds, ghostId, rules) {
    if (R.canHu(handTileIds, melds, ghostId, rules)) return -1;
    const { counts, ghosts } = R.buildCountsAndGhosts(handTileIds, ghostId);
    const meldCount = melds ? melds.length : 0;

    // 1. 标准牌型向听
    const needStd = R.minGhostsStandard(counts);
    let best = Math.max(0, needStd - ghosts - 1);

    // 2. 七对向听（无副露）
    if (meldCount === 0) {
      let pairs = 0;
      let distinct = 0;
      for (let i = 0; i < 34; i++) {
        if (counts[i] >= 2) pairs++;
        if (counts[i] >= 4) pairs++; // 4张算两对
        if (counts[i] > 0) distinct++;
      }
      const shanten7 = Math.max(0, 6 - pairs - ghosts);
      if (shanten7 < best) best = shanten7;
    }

    // 3. 十三幺向听（仅当已有 >= 8 张幺九字牌时评估）
    if (meldCount === 0) {
      let orphanDistinct = 0;
      let hasPair = false;
      for (const oid of R.ORPHAN_IDS) {
        if (counts[oid] >= 1) orphanDistinct++;
        if (counts[oid] >= 2) hasPair = true;
      }
      if (orphanDistinct >= 8) {
        const shanten13 = Math.max(0, 13 - orphanDistinct - (hasPair ? 1 : 0) - ghosts);
        if (shanten13 < best) best = shanten13;
      }
    }

    return best;
  }

  /**
   * 计算打出某张牌后的综合得分（分数越高越推荐打出）
   */
  function scoreDiscardCandidate(subIds, discardId, melds, ghostId, rules, visibleCounts, tableCtx) {
    // 绝不轻易打鬼牌
    if (R.isGhostTile(discardId, ghostId)) return -99999;

    const shanten = estimateShanten(subIds, melds, ghostId, rules);
    let score = -shanten * 1000;

    // 若打出后直接听牌（shanten === 0），精确算有效进张总数 & 番数加权！
    if (shanten === 0) {
      const waits = R.analyzeTenpai(subIds, melds, ghostId, rules, visibleCounts);
      let totalRemaining = 0;
      let maxMult = 1;
      for (const w of waits) {
        totalRemaining += w.remaining;
        if (w.multiplier > maxMult) maxMult = w.multiplier;
      }
      if (totalRemaining > 0) {
        score += 350 + totalRemaining * 38 + Math.min(200, maxMult * 18);
      } else {
        score -= 120; // 死听降权
      }
    } else {
      // 估算单步有效进张（测试能降向听的牌的剩余枚数）
      const activeIds = R.getActiveTileIds(rules.deckType);
      let ukeire = 0;
      const testArr = subIds.slice();
      for (let i = 0; i < activeIds.length; i++) {
        const tid = activeIds[i];
        const rem = Math.max(0, 4 - (visibleCounts ? visibleCounts[tid] || 0 : 0));
        if (rem === 0) continue;
        testArr.push(tid);
        const nextSh = estimateShanten(testArr, melds, ghostId, rules);
        testArr.pop();
        if (nextSh < shanten) {
          ukeire += rem;
        }
      }
      score += ukeire * 6.5;
    }

    // 牌张孤立度偏好：优先打孤张风/箭，其次老头牌，保留中张(3~7)连接性
    const t = R.TILES[discardId];
    if (t.isHonor) {
      score += 18;
    } else if (t.rank === 1 || t.rank === 9) {
      score += 10;
    } else if (t.rank === 2 || t.rank === 8) {
      score += 4;
    } else {
      score -= 5;
    }

    // 花色集中度（推倒胡/100张容易做清一色/混一色）
    const suitCounts = { m: 0, p: 0, s: 0, z: 0 };
    for (const id of subIds) {
      if (!R.isGhostTile(id, ghostId)) suitCounts[R.TILES[id].suit]++;
    }
    for (const m of melds || []) {
      suitCounts[R.TILES[m.tiles[0]].suit] += 3;
    }
    const maxNumSuit = Math.max(suitCounts.m, suitCounts.p, suitCounts.s);
    if (maxNumSuit >= 9 && t.suit !== "z" && suitCounts[t.suit] <= 2) {
      score += 36; // 清理杂色奔混一色/清一色
    }

    // 防守安全度：牌河中出现过的熟张更安全（尤其牌局中后期或对手副露>=2时）
    const dangerLevel = tableCtx && tableCtx.dangerLevel ? tableCtx.dangerLevel : 0;
    const riverCount = tableCtx && tableCtx.riverCounts ? tableCtx.riverCounts[discardId] || 0 : 0;
    if (dangerLevel > 0) {
      score += riverCount * (12 + dangerLevel * 14);
      if (riverCount === 0 && !t.isHonor && t.rank >= 3 && t.rank <= 7) {
        score -= dangerLevel * 16; // 后期避打生张中张
      }
    }

    return score;
  }

  function chooseDiscard(hand, melds, ghostId, rules, visibleCounts, tableCtx) {
    if (!hand || hand.length === 0) return null;
    const ids = hand.map((t) => t.id);
    const seen = new Set();
    let bestTile = hand[hand.length - 1];
    let bestScore = -Infinity;

    for (let i = 0; i < hand.length; i++) {
      const tile = hand[i];
      if (seen.has(tile.id)) continue;
      seen.add(tile.id);

      const subIds = ids.slice(0, i).concat(ids.slice(i + 1));
      const s = scoreDiscardCandidate(
        subIds,
        tile.id,
        melds,
        ghostId,
        rules,
        visibleCounts,
        tableCtx
      );
      // 轻微随机扰动避免完全机械
      const jitter = (Math.random() - 0.5) * 1.6;
      if (s + jitter > bestScore) {
        bestScore = s + jitter;
        bestTile = tile;
      }
    }
    return bestTile;
  }

  /**
   * 决策是否执行自摸后的暗杠/补杠
   */
  function chooseSelfGang(hand, melds, ghostId, rules, selfGangs) {
    if (!selfGangs || selfGangs.length === 0) return null;
    const ids = hand.map((t) => t.id);
    const curSh = estimateShanten(ids, melds, ghostId, rules);

    for (const g of selfGangs) {
      if (g.type === "bu_gang") {
        // 补杠不拆搭子，若不会破坏听牌且风险可控则补杠
        return g;
      }
      // 暗杠检查是否破坏听牌
      const afterIds = ids.filter((id) => id !== g.tileId);
      const afterMelds = melds.concat([{ type: "an_gang", tiles: [g.tileId, g.tileId, g.tileId, g.tileId] }]);
      // 暗杠后还少摸1张补牌，补牌前向听允许不变或更好
      const afterSh = estimateShanten(afterIds, afterMelds, ghostId, rules);
      if (afterSh <= curSh + 1) {
        return g;
      }
    }
    return null;
  }

  /**
   * 决策对他人打出的牌是否 碰 / 明杠 / 吃
   */
  function decideClaim(hand, melds, discardTileId, ghostId, rules, options) {
    const opt = options || {};
    const ids = hand.map((t) => t.id);
    const curSh = estimateShanten(ids, melds, ghostId, rules);

    // 1. 明杠（有明确杠分收益，不显著恶化向听就杠）
    if (opt.canMingGang) {
      const afterIds = ids.filter((id) => id !== discardTileId);
      const afterMelds = melds.concat([{ type: "ming_gang", tiles: [discardTileId, discardTileId, discardTileId, discardTileId] }]);
      const afterSh = estimateShanten(afterIds, afterMelds, ghostId, rules);
      if (afterSh <= curSh + 1) {
        return { action: "ming_gang" };
      }
    }

    // 2. 碰牌：若碰后打一张牌能降低向听数（或听牌 / 强化碰碰胡或字牌）则碰
    if (opt.canPeng) {
      let removed = 0;
      const afterIds = [];
      for (const id of ids) {
        if (id === discardTileId && removed < 2) {
          removed++;
        } else {
          afterIds.push(id);
        }
      }
      const afterMelds = melds.concat([{ type: "peng", tiles: [discardTileId, discardTileId, discardTileId] }]);
      let bestAfterSh = 99;
      const tried = new Set();
      for (let i = 0; i < afterIds.length; i++) {
        const d = afterIds[i];
        if (tried.has(d) || R.isGhostTile(d, ghostId)) continue;
        tried.add(d);
        const sh = estimateShanten(afterIds.slice(0, i).concat(afterIds.slice(i + 1)), afterMelds, ghostId, rules);
        if (sh < bestAfterSh) bestAfterSh = sh;
      }
      const isHonor = R.TILES[discardTileId].isHonor;
      if (bestAfterSh < curSh || (bestAfterSh === curSh && (isHonor || curSh <= 1))) {
        return { action: "peng" };
      }
    }

    // 3. 吃牌（仅鸡平胡允许吃时）：严格要求能降低向听数才吃
    if (opt.chis && opt.chis.length > 0 && curSh >= 1) {
      let bestChi = null;
      let bestSh = curSh;
      for (const chi of opt.chis) {
        const afterIds = ids.slice();
        for (const cid of chi.consume) {
          const idx = afterIds.indexOf(cid);
          if (idx >= 0) afterIds.splice(idx, 1);
        }
        const afterMelds = melds.concat([{ type: "chi", tiles: chi.tiles }]);
        const tried = new Set();
        for (let i = 0; i < afterIds.length; i++) {
          const d = afterIds[i];
          if (tried.has(d) || R.isGhostTile(d, ghostId)) continue;
          tried.add(d);
          const sh = estimateShanten(afterIds.slice(0, i).concat(afterIds.slice(i + 1)), afterMelds, ghostId, rules);
          if (sh < bestSh) {
            bestSh = sh;
            bestChi = chi;
          }
        }
      }
      if (bestChi) {
        return { action: "chi", chi: bestChi };
      }
    }

    return { action: "pass" };
  }

  const api = {
    estimateShanten,
    chooseDiscard,
    chooseSelfGang,
    decideClaim,
  };

  global.GDMJ_AI = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
