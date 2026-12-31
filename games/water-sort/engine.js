(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.WaterSortEngine = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

  const STANDARD_CAPACITY = 4;
  const MINI_CAPACITY = 2;
  const MAX_EXTRA_SLOTS = 4;

  // 12 high-contrast jewel-tone alchemy liquids + distinct symbols for colorblind clarity
  const LIQUID_COLORS = Object.freeze([
    { id: 0, name: "极光青", main: "#06b6d4", top: "#67e8f9", dark: "#0e7490", symbol: "●" },
    { id: 1, name: "绯红莓", main: "#f43f5e", top: "#fda4af", dark: "#be123c", symbol: "▲" },
    { id: 2, name: "琥珀金", main: "#f59e0b", top: "#fde68a", dark: "#b45309", symbol: "◆" },
    { id: 3, name: "翡翠绿", main: "#10b981", top: "#6ee7b7", dark: "#047857", symbol: "★" },
    { id: 4, name: "星云紫", main: "#8b5cf6", top: "#c4b5fd", dark: "#5b21b6", symbol: "✚" },
    { id: 5, name: "深海蓝", main: "#3b82f6", top: "#93c5fd", dark: "#1d4ed8", symbol: "■" },
    { id: 6, name: "烈焰橙", main: "#f97316", top: "#fdba74", dark: "#c2410c", symbol: "▼" },
    { id: 7, name: "樱花粉", main: "#ec4899", top: "#f9a8d4", dark: "#9d174d", symbol: "♥" },
    { id: 8, name: "青柠露", main: "#84cc16", top: "#bef264", dark: "#4d7c0f", symbol: "✦" },
    { id: 9, name: "冰晶白", main: "#cbd5e1", top: "#f8fafc", dark: "#64748b", symbol: "○" },
    { id: 10, name: "可可棕", main: "#a16207", top: "#eab308", dark: "#713f12", symbol: "◈" },
    { id: 11, name: "碧玉青", main: "#14b8a6", top: "#5eead4", dark: "#0f766e", symbol: "◇" },
  ]);

  function hashString(str) {
    let h = 2166136261 >>> 0;
    const text = String(str || "");
    for (let i = 0; i < text.length; i += 1) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function createRng(seed) {
    let state = (typeof seed === "number" ? seed : hashString(seed)) >>> 0;
    if (state === 0) state = 0x9e3779b9;
    return function next() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function getTodayKey() {
    const now = new Date();
    const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
    const cn = new Date(utcMs + 8 * 3600000);
    const y = cn.getFullYear();
    const m = String(cn.getMonth() + 1).padStart(2, "0");
    const d = String(cn.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  const LEVEL_PRESETS = [
    null,
    { colors: 4, empty: 2, sealedEmpty: 0, mystery: 0, title: "初试调配", badge: "入门" },
    { colors: 5, empty: 2, sealedEmpty: 0, mystery: 0, title: "五彩流光", badge: "经典" },
    { colors: 6, empty: 2, sealedEmpty: 0, mystery: 5, title: "迷雾盲盒", badge: "盲盒" },
    { colors: 6, empty: 1, sealedEmpty: 1, mystery: 4, title: "封印解锁", badge: "封印" },
    { colors: 7, empty: 1, sealedEmpty: 1, mystery: 8, title: "深海炼金 BOSS", badge: "BOSS", isBoss: true },
    { colors: 7, empty: 2, sealedEmpty: 0, mystery: 6, title: "七色舒缓", badge: "经典" },
    { colors: 8, empty: 1, sealedEmpty: 1, mystery: 8, title: "狭路腾挪", badge: "高难" },
    { colors: 8, empty: 2, sealedEmpty: 0, mystery: 10, title: "双盲迷阵", badge: "盲盒" },
    { colors: 9, empty: 1, sealedEmpty: 1, mystery: 10, title: "九重棱镜", badge: "高难" },
    { colors: 10, empty: 1, sealedEmpty: 1, mystery: 13, title: "极光圣杯 BOSS", badge: "BOSS", isBoss: true },
    { colors: 9, empty: 2, sealedEmpty: 0, mystery: 9, title: "流云回响", badge: "经典" },
    { colors: 10, empty: 1, sealedEmpty: 1, mystery: 14, title: "秘境试炼", badge: "高难" },
  ];

  const LATE_TITLES = [
    "星辉琉璃",
    "潮汐秘药",
    "晶核调和",
    "霓虹蒸馏",
    "深渊魔药",
    "极光萃取",
    "幻海分馏",
    "棱镜共鸣",
  ];

  function getLevelConfig(levelInput) {
    const level = Math.max(1, Math.floor(Number(levelInput) || 1));
    if (level < LEVEL_PRESETS.length) {
      const p = LEVEL_PRESETS[level];
      return {
        mode: "level",
        level,
        colors: p.colors,
        empty: p.empty,
        sealedEmpty: p.sealedEmpty,
        mystery: p.mystery,
        title: p.title,
        badge: p.badge,
        isBoss: Boolean(p.isBoss),
        freeUndos: 3,
        initialEnergy: level === 1 ? 25 : 0,
        seed: `water-sort-v1-lv-${level}`,
      };
    }

    const isBoss = level % 5 === 0;
    const isBreather = level % 5 === 1;
    const tier = Math.min(4, Math.floor((level - 13) / 6));
    const colors = isBoss
      ? Math.min(12, 10 + Math.floor((tier + 1) / 2))
      : isBreather
        ? Math.min(11, 9 + Math.floor(tier / 2))
        : Math.min(12, 9 + Math.floor((tier + 2) / 2));
    const sealedEmpty = isBreather ? 0 : 1;
    const empty = sealedEmpty === 1 ? 1 : 2;
    const mystery = isBoss
      ? Math.min(colors * 2, 12 + tier * 2)
      : isBreather
        ? Math.max(4, Math.floor(colors * 0.8))
        : Math.min(colors * 2 - 2, 9 + tier * 2);
    const baseTitle = LATE_TITLES[(level - 13) % LATE_TITLES.length];

    return {
      mode: "level",
      level,
      colors,
      empty,
      sealedEmpty,
      mystery,
      title: isBoss ? `${baseTitle} BOSS` : baseTitle,
      badge: isBoss ? "BOSS" : sealedEmpty ? "封印" : "盲盒",
      isBoss,
      freeUndos: 3,
      initialEnergy: 0,
      seed: `water-sort-v1-lv-${level}`,
    };
  }

  function getDailyConfig(dateKeyInput) {
    const dateKey = dateKeyInput || getTodayKey();
    const rng = createRng(`water-sort-v1-daily-cfg-${dateKey}`);
    const colors = 9 + Math.floor(rng() * 3); // 9..11 colors
    return {
      mode: "daily",
      dateKey,
      level: 0,
      colors,
      empty: 1,
      sealedEmpty: 1,
      mystery: colors + 2,
      title: `每日秘药 · ${colors}色`,
      badge: "每日",
      isBoss: true,
      freeUndos: 3,
      initialEnergy: 0,
      seed: `water-sort-v1-daily-${dateKey}`,
    };
  }

  function getZenConfig(stageInput) {
    const stage = Math.max(1, Math.floor(Number(stageInput) || 1));
    const colors = Math.min(10, 6 + Math.floor((stage - 1) / 2));
    return {
      mode: "zen",
      level: stage,
      colors,
      empty: 2,
      sealedEmpty: 0,
      mystery: stage >= 3 ? Math.min(colors, 4 + Math.floor(stage / 2)) : 0,
      title: `禅意调配 #${stage}`,
      badge: "禅意",
      isBoss: false,
      freeUndos: 5,
      initialEnergy: 25,
      seed: `water-sort-v1-zen-${stage}-${Date.now() % 1000000}`,
    };
  }

  function isTubeSolved(tube) {
    if (!tube || tube.capacity !== STANDARD_CAPACITY) return false;
    if (tube.layers.length !== STANDARD_CAPACITY) return false;
    const first = tube.layers[0];
    for (let i = 1; i < STANDARD_CAPACITY; i += 1) {
      if (tube.layers[i] !== first) return false;
    }
    return true;
  }

  function isTubeMonochrome(layers) {
    if (layers.length === 0) return true;
    const first = layers[0];
    for (let i = 1; i < layers.length; i += 1) {
      if (layers[i] !== first) return false;
    }
    return true;
  }

  function getTopRun(layers) {
    if (!layers || layers.length === 0) return { color: -1, count: 0 };
    const color = layers[layers.length - 1];
    let count = 1;
    for (let i = layers.length - 2; i >= 0; i -= 1) {
      if (layers[i] === color) count += 1;
      else break;
    }
    return { color, count };
  }

  function countCompletedColors(tubes) {
    let count = 0;
    for (let i = 0; i < tubes.length; i += 1) {
      if (tubes[i].completed || isTubeSolved(tubes[i])) count += 1;
    }
    return count;
  }

  function cloneTubes(tubes) {
    return tubes.map((t) => ({
      id: t.id,
      capacity: t.capacity,
      layers: t.layers.slice(),
      hidden: t.hidden.slice(),
      unlockAt: t.unlockAt,
      unlocked: t.unlocked,
      completed: t.completed,
      isExtra: Boolean(t.isExtra),
    }));
  }

  // Fast canonical solver (Best-First / Weighted A*) respecting sealedEmpty unlock rules
  function solveTubes(initialTubes, options) {
    const opts = options || {};
    const maxNodes = opts.maxNodes || 7000;
    const startTubes = initialTubes.map((t) => ({
      cap: t.capacity,
      layers: t.layers.slice(),
      unlockAt: t.unlockAt || 0,
      unlocked: t.unlocked !== undefined ? Boolean(t.unlocked) : (t.unlockAt || 0) === 0,
    }));

    function countSolvedRaw(tubes) {
      let s = 0;
      for (let i = 0; i < tubes.length; i += 1) {
        const t = tubes[i];
        if (t.cap === STANDARD_CAPACITY && t.layers.length === STANDARD_CAPACITY && isTubeMonochrome(t.layers)) {
          s += 1;
        }
      }
      return s;
    }

    function isWonRaw(tubes) {
      for (let i = 0; i < tubes.length; i += 1) {
        const t = tubes[i];
        if (t.layers.length === 0) continue;
        if (t.cap !== STANDARD_CAPACITY || t.layers.length !== STANDARD_CAPACITY || !isTubeMonochrome(t.layers)) {
          return false;
        }
      }
      return true;
    }

    function canonicalKey(tubes) {
      const sigs = new Array(tubes.length);
      for (let i = 0; i < tubes.length; i += 1) {
        const t = tubes[i];
        const lockMark = t.unlocked ? "" : `L${t.unlockAt}`;
        const capMark = t.cap === STANDARD_CAPACITY ? "" : `C${t.cap}`;
        sigs[i] = `${capMark}${lockMark}:${t.layers.join(",")}`;
      }
      sigs.sort();
      return sigs.join("|");
    }

    function heuristic(tubes) {
      let score = 0;
      let emptyOpen = 0;
      let solved = 0;
      for (let i = 0; i < tubes.length; i += 1) {
        const t = tubes[i];
        if (!t.unlocked) continue;
        const len = t.layers.length;
        if (len === 0) {
          emptyOpen += 1;
          continue;
        }
        let transitions = 0;
        for (let j = 1; j < len; j += 1) {
          if (t.layers[j] !== t.layers[j - 1]) transitions += 1;
        }
        if (transitions === 0) {
          if (len === STANDARD_CAPACITY && t.cap === STANDARD_CAPACITY) {
            solved += 1;
            score -= 14;
          } else {
            score -= len * 2.2;
          }
        } else {
          score += transitions * 7;
        }
      }
      score -= emptyOpen * 5;
      score -= solved * 6;
      return score;
    }

    if (isWonRaw(startTubes)) {
      return { solvable: true, moves: [], nodes: 1 };
    }

    // Binary min-heap for fast Best-First Search
    const heap = [];
    function heapPush(item) {
      heap.push(item);
      let idx = heap.length - 1;
      while (idx > 0) {
        const parent = (idx - 1) >> 1;
        if (heap[parent].pri <= heap[idx].pri) break;
        const tmp = heap[parent];
        heap[parent] = heap[idx];
        heap[idx] = tmp;
        idx = parent;
      }
    }
    function heapPop() {
      if (heap.length === 0) return null;
      const top = heap[0];
      const last = heap.pop();
      if (heap.length > 0) {
        heap[0] = last;
        let idx = 0;
        const n = heap.length;
        while (true) {
          const left = idx * 2 + 1;
          const right = left + 1;
          let smallest = idx;
          if (left < n && heap[left].pri < heap[smallest].pri) smallest = left;
          if (right < n && heap[right].pri < heap[smallest].pri) smallest = right;
          if (smallest === idx) break;
          const tmp = heap[idx];
          heap[idx] = heap[smallest];
          heap[smallest] = tmp;
          idx = smallest;
        }
      }
      return top;
    }

    const visited = new Set();
    const startKey = canonicalKey(startTubes);
    visited.add(startKey);

    const nodes = [{ tubes: startTubes, parent: -1, from: -1, to: -1, depth: 0 }];
    heapPush({ nodeIdx: 0, pri: heuristic(startTubes) });

    let expanded = 0;
    while (heap.length > 0 && expanded < maxNodes) {
      const cur = heapPop();
      const node = nodes[cur.nodeIdx];
      const tubes = node.tubes;
      expanded += 1;

      const n = tubes.length;
      for (let i = 0; i < n; i += 1) {
        const src = tubes[i];
        if (!src.unlocked || src.layers.length === 0) continue;
        const srcMono = isTubeMonochrome(src.layers);
        if (srcMono && src.layers.length === STANDARD_CAPACITY && src.cap === STANDARD_CAPACITY) continue;

        const { color, count } = getTopRun(src.layers);
        let usedEmptyCap = 0;

        for (let j = 0; j < n; j += 1) {
          if (i === j) continue;
          const dst = tubes[j];
          if (!dst.unlocked) continue;
          const space = dst.cap - dst.layers.length;
          if (space <= 0) continue;

          if (dst.layers.length === 0) {
            // Never move a pure monochrome tube into an empty tube of equal-or-smaller capacity
            if (srcMono && dst.cap <= src.cap) continue;
            // Deduplicate identical empty target capacities
            if (usedEmptyCap === dst.cap) continue;
            usedEmptyCap = dst.cap;
          } else {
            if (dst.layers[dst.layers.length - 1] !== color) continue;
          }

          const moveAmt = Math.min(count, space);
          // Avoid pointless partial split into a non-empty tube if it leaves same color behind unless completing dst
          if (
            dst.layers.length > 0 &&
            moveAmt < count &&
            !(dst.cap === STANDARD_CAPACITY && dst.layers.length + moveAmt === STANDARD_CAPACITY && isTubeMonochrome(dst.layers))
          ) {
            continue;
          }

          const nextTubes = tubes.map((t, idx) => {
            if (idx !== i && idx !== j) return t;
            return {
              cap: t.cap,
              layers: t.layers.slice(),
              unlockAt: t.unlockAt,
              unlocked: t.unlocked,
            };
          });

          for (let k = 0; k < moveAmt; k += 1) {
            nextTubes[j].layers.push(nextTubes[i].layers.pop());
          }

          // Unlock any sealed tubes whose threshold is met
          const solvedNow = countSolvedRaw(nextTubes);
          for (let u = 0; u < n; u += 1) {
            if (!nextTubes[u].unlocked && nextTubes[u].unlockAt <= solvedNow) {
              nextTubes[u] = {
                cap: nextTubes[u].cap,
                layers: nextTubes[u].layers,
                unlockAt: nextTubes[u].unlockAt,
                unlocked: true,
              };
            }
          }

          if (isWonRaw(nextTubes)) {
            const path = [{ from: i, to: j }];
            let walk = cur.nodeIdx;
            while (walk > 0) {
              path.push({ from: nodes[walk].from, to: nodes[walk].to });
              walk = nodes[walk].parent;
            }
            path.reverse();
            return { solvable: true, moves: path, nodes: expanded };
          }

          const key = canonicalKey(nextTubes);
          if (visited.has(key)) continue;
          visited.add(key);

          const nextDepth = node.depth + 1;
          const nextIdx = nodes.length;
          nodes.push({
            tubes: nextTubes,
            parent: cur.nodeIdx,
            from: i,
            to: j,
            depth: nextDepth,
          });
          heapPush({ nodeIdx: nextIdx, pri: heuristic(nextTubes) + nextDepth * 1.35 });
        }
      }
    }

    return { solvable: false, moves: [], nodes: expanded };
  }

  function buildMixedCandidate(colors, empty, sealedEmpty, rng) {
    const pool = [];
    for (let c = 0; c < colors; c += 1) {
      for (let k = 0; k < STANDARD_CAPACITY; k += 1) {
        pool.push(c);
      }
    }

    // Fisher-Yates shuffle
    for (let i = pool.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }

    const tubes = [];
    for (let t = 0; t < colors; t += 1) {
      const layers = pool.slice(t * STANDARD_CAPACITY, (t + 1) * STANDARD_CAPACITY);
      tubes.push({
        id: t,
        capacity: STANDARD_CAPACITY,
        layers,
        hidden: [false, false, false, false],
        unlockAt: 0,
        unlocked: true,
        completed: false,
        isExtra: false,
      });
    }

    // Ensure no bottle starts already solved (4 identical) or too clustered
    for (let i = 0; i < colors; i += 1) {
      if (isTubeMonochrome(tubes[i].layers)) {
        const swapWith = (i + 1 + Math.floor(rng() * (colors - 1))) % colors;
        const tmp = tubes[i].layers[3];
        tubes[i].layers[3] = tubes[swapWith].layers[0];
        tubes[swapWith].layers[0] = tmp;
      }
    }

    // Break up excessive 3-in-a-row runs so boards require real thinking
    for (let i = 0; i < colors; i += 1) {
      const l = tubes[i].layers;
      if ((l[0] === l[1] && l[1] === l[2]) || (l[1] === l[2] && l[2] === l[3])) {
        const other = (i + 1 + Math.floor(rng() * (colors - 1))) % colors;
        const idxA = l[0] === l[1] && l[1] === l[2] ? 1 : 2;
        const idxB = Math.floor(rng() * STANDARD_CAPACITY);
        if (tubes[other].layers[idxB] !== l[idxA]) {
          const tmp = l[idxA];
          l[idxA] = tubes[other].layers[idxB];
          tubes[other].layers[idxB] = tmp;
        }
      }
    }

    for (let e = 0; e < empty; e += 1) {
      tubes.push({
        id: tubes.length,
        capacity: STANDARD_CAPACITY,
        layers: [],
        hidden: [],
        unlockAt: 0,
        unlocked: true,
        completed: false,
        isExtra: false,
      });
    }

    for (let s = 0; s < sealedEmpty; s += 1) {
      tubes.push({
        id: tubes.length,
        capacity: STANDARD_CAPACITY,
        layers: [],
        hidden: [],
        unlockAt: s + 1,
        unlocked: false,
        completed: false,
        isExtra: false,
      });
    }

    return tubes;
  }

  function scoreInitialLayout(tubes, solutionLen, colors) {
    let colorTransitions = 0;
    let sameTopPairs = 0;
    const topCounts = new Map();

    for (let i = 0; i < colors; i += 1) {
      const l = tubes[i].layers;
      for (let k = 1; k < l.length; k += 1) {
        if (l[k] !== l[k - 1]) colorTransitions += 1;
      }
      const top = l[l.length - 1];
      topCounts.set(top, (topCounts.get(top) || 0) + 1);
    }
    topCounts.forEach((cnt) => {
      if (cnt >= 2) sameTopPairs += 1;
    });

    // Prefer high mixing (transitions near 2.4-3 per bottle) and healthy solution length
    const idealLen = Math.round(colors * 3.1 + 3);
    const lenScore = 40 - Math.abs(solutionLen - idealLen) * 1.4;
    return colorTransitions * 5 + Math.min(3, sameTopPairs) * 4 + lenScore;
  }

  function applyMysteryLayers(tubes, mysteryCount, rng) {
    if (!mysteryCount || mysteryCount <= 0) return 0;
    // Build bottom-up contiguous hidden slots per tube so a visible layer is NEVER trapped under a '?' layer
    const tubeBudgets = [];
    for (let i = 0; i < tubes.length; i += 1) {
      const t = tubes[i];
      if (t.layers.length < 2) continue;
      // Never hide the top contiguous run so player always sees the actionable surface color
      const topRun = getTopRun(t.layers).count;
      const maxHideIdx = t.layers.length - topRun - 1;
      if (maxHideIdx >= 0) {
        tubeBudgets.push({ tubeIdx: i, nextIdx: 0, maxIdx: maxHideIdx });
      }
    }
    let placed = 0;
    while (placed < mysteryCount && tubeBudgets.length > 0) {
      const pickPos = Math.floor(rng() * tubeBudgets.length);
      const entry = tubeBudgets[pickPos];
      tubes[entry.tubeIdx].hidden[entry.nextIdx] = true;
      entry.nextIdx += 1;
      placed += 1;
      if (entry.nextIdx > entry.maxIdx) {
        tubeBudgets.splice(pickPos, 1);
      }
    }
    return placed;
  }

  function generatePuzzle(config) {
    const colors = Math.max(3, Math.min(LIQUID_COLORS.length, config.colors || 5));
    const empty = Math.max(1, config.empty || 2);
    const sealedEmpty = Math.max(0, config.sealedEmpty || 0);
    const baseSeed = config.seed || `ws-${colors}-${empty}-${sealedEmpty}`;

    let best = null;
    let bestScore = -1e9;
    const maxTries = sealedEmpty > 0 ? 28 : 14;
    const solverBudget = colors >= 10 ? 6500 : 4500;

    for (let attempt = 0; attempt < maxTries; attempt += 1) {
      const rng = createRng(`${baseSeed}-cand-${attempt}`);
      const tubes = buildMixedCandidate(colors, empty, sealedEmpty, rng);
      const res = solveTubes(tubes, { maxNodes: solverBudget });
      if (!res.solvable) continue;
      const sc = scoreInitialLayout(tubes, res.moves.length, colors);
      if (sc > bestScore) {
        bestScore = sc;
        best = { tubes, solution: res.moves, attempt };
      }
      if (best && attempt >= 4 && bestScore > colors * 13) break;
    }

    // Guaranteed fallback: if sealedEmpty=1 was tight across random samples, retry with higher budget or 2 open empties
    if (!best) {
      for (let attempt = 0; attempt < 20; attempt += 1) {
        const rng = createRng(`${baseSeed}-fb-${attempt}`);
        const tubes = buildMixedCandidate(colors, Math.max(2, empty + sealedEmpty), 0, rng);
        const res = solveTubes(tubes, { maxNodes: 8000 });
        if (res.solvable) {
          best = { tubes, solution: res.moves, attempt: 100 + attempt };
          break;
        }
      }
    }

    // Select distinct palette subset deterministically so colors feel fresh each level
    const colorRng = createRng(`${baseSeed}-palette-${best.attempt}`);
    const paletteIndices = LIQUID_COLORS.map((c) => c.id);
    // Keep first 4 iconic colors on Lv1-2, shuffle freely from Lv3+
    if (config.level !== 1 && config.level !== 2) {
      for (let i = paletteIndices.length - 1; i > 0; i -= 1) {
        const j = Math.floor(colorRng() * (i + 1));
        const tmp = paletteIndices[i];
        paletteIndices[i] = paletteIndices[j];
        paletteIndices[j] = tmp;
      }
    }
    const colorMap = paletteIndices.slice(0, colors);
    for (let i = 0; i < best.tubes.length; i += 1) {
      best.tubes[i].layers = best.tubes[i].layers.map((c) => colorMap[c]);
    }

    const mysteryRng = createRng(`${baseSeed}-mystery-${best.attempt}`);
    const placedMystery = applyMysteryLayers(best.tubes, config.mystery || 0, mysteryRng);

    const optimalMoves = best.solution.length;
    const mysteryAllowance = Math.ceil(placedMystery * 0.35);
    const parMoves = Math.max(colors * 2, optimalMoves + mysteryAllowance + 2);

    return {
      version: 1,
      mode: config.mode || "level",
      level: config.level || 1,
      dateKey: config.dateKey || null,
      title: config.title || "炼金调配",
      badge: config.badge || "经典",
      isBoss: Boolean(config.isBoss),
      colors,
      empty,
      sealedEmpty: best.tubes.filter((t) => !t.unlocked).length,
      mysteryCount: placedMystery,
      freeUndos: config.freeUndos || 3,
      initialEnergy: config.initialEnergy || 0,
      optimalMoves,
      parMoves,
      tubes: best.tubes,
    };
  }

  function createRuntimeState(puzzle) {
    return {
      puzzle,
      tubes: cloneTubes(puzzle.tubes),
      history: [],
      moves: 0,
      undosUsed: 0,
      extraSlotsAdded: 0,
      sealedCount: countCompletedColors(puzzle.tubes),
    };
  }

  function canPour(state, fromIdx, toIdx) {
    if (fromIdx === toIdx) return { ok: false, reason: "same" };
    const src = state.tubes[fromIdx];
    const dst = state.tubes[toIdx];
    if (!src || !dst) return { ok: false, reason: "bounds" };
    if (!src.unlocked) return { ok: false, reason: "source-locked" };
    if (!dst.unlocked) return { ok: false, reason: "target-locked" };
    if (src.completed) return { ok: false, reason: "source-sealed" };
    if (dst.completed) return { ok: false, reason: "target-sealed" };
    if (src.layers.length === 0) return { ok: false, reason: "empty" };
    const space = dst.capacity - dst.layers.length;
    if (space <= 0) return { ok: false, reason: "full" };

    const topRun = getTopRun(src.layers);
    // Only count visible consecutive top segments for pouring!
    let visibleRunCount = 0;
    for (let i = src.layers.length - 1; i >= 0; i -= 1) {
      if (src.layers[i] === topRun.color && !src.hidden[i]) visibleRunCount += 1;
      else break;
    }
    const pourableCount = Math.max(1, visibleRunCount);

    if (dst.layers.length > 0) {
      const dstTop = dst.layers[dst.layers.length - 1];
      if (dstTop !== topRun.color) return { ok: false, reason: "mismatch" };
    }

    const amount = Math.min(pourableCount, space);
    return { ok: true, reason: "ok", color: topRun.color, amount };
  }

  function revealExposedMystery(tube) {
    const revealedIndices = [];
    if (tube.layers.length === 0) return revealedIndices;
    const topColor = tube.layers[tube.layers.length - 1];
    // Reveal the newly exposed top layer, plus any immediately contiguous hidden layer of the same color
    let idx = tube.layers.length - 1;
    if (tube.hidden[idx]) {
      tube.hidden[idx] = false;
      revealedIndices.push(idx);
    }
    idx -= 1;
    while (idx >= 0 && tube.layers[idx] === topColor && tube.hidden[idx]) {
      tube.hidden[idx] = false;
      revealedIndices.push(idx);
      idx -= 1;
    }
    return revealedIndices;
  }

  function isWon(state) {
    for (let i = 0; i < state.tubes.length; i += 1) {
      const t = state.tubes[i];
      if (t.layers.length === 0) continue;
      if (!isTubeSolved(t)) return false;
    }
    return true;
  }

  function hasAnyLegalMove(state) {
    const n = state.tubes.length;
    for (let i = 0; i < n; i += 1) {
      const src = state.tubes[i];
      if (!src.unlocked || src.completed || src.layers.length === 0) continue;
      const srcMono = isTubeMonochrome(src.layers);
      for (let j = 0; j < n; j += 1) {
        if (i === j) continue;
        const check = canPour(state, i, j);
        if (!check.ok) continue;
        const dst = state.tubes[j];
        if (dst.layers.length === 0 && srcMono && dst.capacity <= src.capacity) continue;
        return true;
      }
    }
    return false;
  }

  function applyPour(state, fromIdx, toIdx) {
    const check = canPour(state, fromIdx, toIdx);
    if (!check.ok) {
      return { ok: false, reason: check.reason };
    }

    // Save lightweight snapshot for exact undo
    state.history.push({
      tubes: cloneTubes(state.tubes),
      moves: state.moves,
      sealedCount: state.sealedCount,
    });

    const src = state.tubes[fromIdx];
    const dst = state.tubes[toIdx];
    const startSrcCount = src.layers.length;
    const startDstCount = dst.layers.length;

    for (let k = 0; k < check.amount; k += 1) {
      dst.layers.push(src.layers.pop());
      src.hidden.pop();
      dst.hidden.push(false);
    }

    state.moves += 1;

    // Reveal newly exposed mystery layer(s) on source bottle
    const revealedIndices = revealExposedMystery(src);

    // Check if destination bottle just completed 4/4 monochrome (and all visible)
    let newlySealed = false;
    if (!dst.completed && isTubeSolved(dst)) {
      let anyHidden = false;
      for (let h = 0; h < dst.hidden.length; h += 1) {
        if (dst.hidden[h]) {
          dst.hidden[h] = false;
          anyHidden = true;
        }
      }
      dst.completed = true;
      newlySealed = true;
      state.sealedCount = countCompletedColors(state.tubes);
      if (anyHidden) {
        // Ensures no hidden marker remains on a completed bottle
      }
    }

    // Check if any sealed empty bottle now unlocks
    const unlockedTubeIndices = [];
    for (let i = 0; i < state.tubes.length; i += 1) {
      const t = state.tubes[i];
      if (!t.unlocked && t.unlockAt <= state.sealedCount) {
        t.unlocked = true;
        unlockedTubeIndices.push(i);
      }
    }

    const won = isWon(state);
    const noLegalMoves = !won && !hasAnyLegalMove(state);

    return {
      ok: true,
      fromIdx,
      toIdx,
      color: check.color,
      amount: check.amount,
      startSrcCount,
      startDstCount,
      endSrcCount: src.layers.length,
      endDstCount: dst.layers.length,
      revealedIndices,
      newlySealed,
      unlockedTubeIndices,
      won,
      noLegalMoves,
    };
  }

  function undoMove(state) {
    if (!state.history || state.history.length === 0) {
      return { ok: false, reason: "no-history" };
    }
    const snap = state.history.pop();
    state.tubes = snap.tubes;
    state.moves = snap.moves;
    state.sealedCount = snap.sealedCount;
    state.undosUsed += 1;
    return { ok: true };
  }

  function addExtraMiniTube(state) {
    if (state.extraSlotsAdded >= MAX_EXTRA_SLOTS) {
      return { ok: false, reason: "max-extra" };
    }
    // First use adds a 2-slot mini-flask; second use expands it to a full 4-slot flask!
    const existingExtra = state.tubes.find((t) => t.isExtra && t.capacity < STANDARD_CAPACITY);
    if (existingExtra) {
      existingExtra.capacity = Math.min(STANDARD_CAPACITY, existingExtra.capacity + MINI_CAPACITY);
      state.extraSlotsAdded += MINI_CAPACITY;
      return { ok: true, upgraded: true, tubeIndex: state.tubes.indexOf(existingExtra) };
    }
    const newTube = {
      id: state.tubes.length,
      capacity: MINI_CAPACITY,
      layers: [],
      hidden: [],
      unlockAt: 0,
      unlocked: true,
      completed: false,
      isExtra: true,
    };
    state.tubes.push(newTube);
    state.extraSlotsAdded += MINI_CAPACITY;
    return { ok: true, upgraded: false, tubeIndex: state.tubes.length - 1 };
  }

  function findHintMove(state) {
    if (isWon(state)) return { solvable: true, move: null };
    const res = solveTubes(state.tubes, { maxNodes: 8000 });
    if (res.solvable && res.moves.length > 0) {
      return { solvable: true, move: res.moves[0], remainingSteps: res.moves.length };
    }
    return { solvable: false, move: null, remainingSteps: 0 };
  }

  function checkQuickDeadlock(state) {
    if (isWon(state)) return { stuck: false, hardDeadlock: false };
    if (!hasAnyLegalMove(state)) {
      return { stuck: true, hardDeadlock: true };
    }
    // Run a very cheap bounded check only when all empty open tubes are full (high deadlock risk)
    const hasEmptyOpen = state.tubes.some((t) => t.unlocked && t.layers.length === 0);
    if (hasEmptyOpen) return { stuck: false, hardDeadlock: false };
    const res = solveTubes(state.tubes, { maxNodes: 1200 });
    // If solver exhausted budget, don't falsely alarm; only flag if search tree completely exhausted with 0 solutions
    const exhaustedWithoutSolution = !res.solvable && res.nodes < 1200;
    return { stuck: exhaustedWithoutSolution, hardDeadlock: false };
  }

  function validatePuzzle(puzzle) {
    const sim = createRuntimeState(puzzle);
    const res = solveTubes(sim.tubes, { maxNodes: 10000 });
    if (!res.solvable) {
      return { valid: false, reason: "unsolvable", steps: 0 };
    }
    for (let i = 0; i < res.moves.length; i += 1) {
      const mv = res.moves[i];
      const step = applyPour(sim, mv.from, mv.to);
      if (!step.ok) {
        return { valid: false, reason: `invalid-step-${i}-${step.reason}`, steps: i };
      }
    }
    return { valid: isWon(sim), reason: isWon(sim) ? "ok" : "incomplete", steps: res.moves.length };
  }

  return {
    STANDARD_CAPACITY,
    MINI_CAPACITY,
    MAX_EXTRA_SLOTS,
    LIQUID_COLORS,
    getTodayKey,
    createRng,
    getLevelConfig,
    getDailyConfig,
    getZenConfig,
    generatePuzzle,
    createRuntimeState,
    canPour,
    applyPour,
    undoMove,
    addExtraMiniTube,
    findHintMove,
    hasAnyLegalMove,
    checkQuickDeadlock,
    isWon,
    isTubeSolved,
    getTopRun,
    validatePuzzle,
  };
});
