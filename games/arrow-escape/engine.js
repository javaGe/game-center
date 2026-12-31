(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.ArrowEscapeEngine = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

  const DIRS = Object.freeze({ UP: 0, RIGHT: 1, DOWN: 2, LEFT: 3 });
  const DIR_LIST = Object.freeze([0, 1, 2, 3]);
  const DR = Object.freeze([-1, 0, 1, 0]);
  const DC = Object.freeze([0, 1, 0, -1]);
  const PALETTE_SIZE = 8;

  const SHAPES = Object.freeze({
    rounded: { id: "rounded", name: "曜石圆阵", badge: "矩阵" },
    diamond: { id: "diamond", name: "菱晶星阵", badge: "菱形" },
    hourglass: { id: "hourglass", name: "时砂沙漏", badge: "沙漏" },
    heart: { id: "heart", name: "绯红之心", badge: "心形" },
    whale: { id: "whale", name: "深海巨鲸", badge: "BOSS" },
    cross: { id: "cross", name: "星芒十字", badge: "十字" },
    butterfly: { id: "butterfly", name: "霓虹蝶翼", badge: "蝶翼" },
    fortress: { id: "fortress", name: "棱镜要塞", badge: "要塞" },
    crown: { id: "crown", name: "极光王冠", badge: "王冠" },
    full: { id: "full", name: "极限全阵", badge: "全阵" },
  });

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

  function buildShapeMask(rows, cols, shapeId) {
    const mask = Array.from({ length: rows }, () => Array(cols).fill(true));
    const cr = (rows - 1) / 2;
    const cc = (cols - 1) / 2;
    const shape = shapeId || "rounded";

    if (shape === "full") {
      return mask;
    }

    if (shape === "rounded") {
      const cut = rows >= 12 ? 2 : 1;
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          const dr = Math.min(r, rows - 1 - r);
          const dc = Math.min(c, cols - 1 - c);
          if (dr + dc < cut) mask[r][c] = false;
        }
      }
      return mask;
    }

    if (shape === "diamond") {
      const radius = Math.floor((rows + cols) * 0.37);
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          const dist = Math.abs(r - cr) + Math.abs(c - cc);
          mask[r][c] = dist <= radius + 0.7;
        }
      }
      return mask;
    }

    if (shape === "hourglass") {
      for (let r = 0; r < rows; r += 1) {
        const ny = Math.abs(r - cr) / Math.max(1, cr);
        const halfW = cc * (0.48 + 0.52 * Math.pow(ny, 0.8));
        for (let c = 0; c < cols; c += 1) {
          mask[r][c] = Math.abs(c - cc) <= halfW + 0.45;
        }
      }
      return mask;
    }

    if (shape === "heart") {
      for (let r = 0; r < rows; r += 1) {
        const y = 1.14 - (r / Math.max(1, rows - 1)) * 2.26;
        for (let c = 0; c < cols; c += 1) {
          const x = ((c / Math.max(1, cols - 1)) * 2 - 1) * 1.18;
          const a = x * x + y * y - 1.08;
          const eq = a * a * a - x * x * y * y * y;
          mask[r][c] = eq <= 0.24;
        }
      }
      return mask;
    }

    if (shape === "whale") {
      for (let r = 0; r < rows; r += 1) {
        const ny = r / Math.max(1, rows - 1);
        for (let c = 0; c < cols; c += 1) {
          const nx = c / Math.max(1, cols - 1);
          const bodyDx = (nx - 0.38) / 0.41;
          const bodyDy = (ny - 0.56) / 0.37;
          const inBody = bodyDx * bodyDx + bodyDy * bodyDy <= 1.0;
          const inBelly = nx >= 0.05 && nx <= 0.76 && ny >= 0.46 && ny <= 0.88;
          const inTailStem = nx >= 0.66 && nx <= 0.88 && Math.abs(ny - 0.56) <= 0.16;
          const inTailTop = nx >= 0.76 && nx <= 0.99 && ny >= 0.18 && ny <= 0.58 && (ny - 0.58) >= -(nx - 0.68) * 1.65;
          const inTailBot = nx >= 0.76 && nx <= 0.99 && ny >= 0.54 && ny <= 0.88 && (ny - 0.54) <= (nx - 0.68) * 1.55;
          const inSpout = nx >= 0.28 && nx <= 0.48 && ny >= 0.08 && ny <= 0.26;
          const inSpoutSplash = ny >= 0.04 && ny <= 0.19 && ((nx >= 0.14 && nx <= 0.34) || (nx >= 0.42 && nx <= 0.62));
          mask[r][c] = Boolean(inBody || inBelly || inTailStem || inTailTop || inTailBot || inSpout || inSpoutSplash);
        }
      }
      return mask;
    }

    if (shape === "cross") {
      const armR = Math.max(1.8, rows * 0.24);
      const armC = Math.max(1.8, cols * 0.24);
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          mask[r][c] = Math.abs(r - cr) <= armR || Math.abs(c - cc) <= armC;
        }
      }
      return mask;
    }

    if (shape === "butterfly") {
      for (let r = 0; r < rows; r += 1) {
        const ny = (r - cr) / Math.max(1, cr);
        for (let c = 0; c < cols; c += 1) {
          const nx = Math.abs(c - cc) / Math.max(1, cc);
          const wingTop = Math.pow((nx - 0.56) / 0.5, 2) + Math.pow((ny + 0.34) / 0.62, 2) <= 1.12;
          const wingBot = Math.pow((nx - 0.48) / 0.46, 2) + Math.pow((ny - 0.42) / 0.56, 2) <= 1.12;
          const centerBody = nx <= 0.28 && Math.abs(ny) <= 0.78;
          mask[r][c] = Boolean(wingTop || wingBot || centerBody);
        }
      }
      return mask;
    }

    if (shape === "fortress") {
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          if (r <= 1) {
            mask[r][c] = c % 3 !== 1;
          } else if (r === rows - 1 && Math.abs(c - cc) <= 1.2) {
            mask[r][c] = false;
          } else if (r >= Math.floor(rows * 0.42) && r <= Math.floor(rows * 0.56) && Math.abs(c - cc) <= 0.8) {
            mask[r][c] = false;
          } else {
            mask[r][c] = true;
          }
        }
      }
      return mask;
    }

    if (shape === "crown") {
      for (let r = 0; r < rows; r += 1) {
        const ny = r / Math.max(1, rows - 1);
        for (let c = 0; c < cols; c += 1) {
          const nx = c / Math.max(1, cols - 1);
          if (ny >= 0.48 && ny <= 0.92 && nx >= 0.08 && nx <= 0.92) {
            mask[r][c] = true;
          } else if (ny < 0.48) {
            const p1 = Math.abs(nx - 0.16) <= 0.13 * (ny / 0.48 + 0.35);
            const p2 = Math.abs(nx - 0.5) <= 0.16 * (ny / 0.48 + 0.35);
            const p3 = Math.abs(nx - 0.84) <= 0.13 * (ny / 0.48 + 0.35);
            mask[r][c] = Boolean((p1 || p2 || p3) && ny >= 0.08);
          } else {
            mask[r][c] = false;
          }
        }
      }
      return mask;
    }

    return mask;
  }

  function countMaskCells(mask) {
    let count = 0;
    for (let r = 0; r < mask.length; r += 1) {
      for (let c = 0; c < mask[r].length; c += 1) {
        if (mask[r][c]) count += 1;
      }
    }
    return count;
  }

  const LEVEL_PRESETS = [
    null,
    { rows: 9, cols: 9, shape: "rounded", minArrows: 24, maxLen: 4, bombs: 0, bombSlack: 3, ice: 0, locks: 0, timeSec: 65, title: "暗流初醒" },
    { rows: 11, cols: 11, shape: "diamond", minArrows: 28, maxLen: 4, bombs: 0, bombSlack: 3, ice: 3, locks: 0, timeSec: 78, title: "寒晶折射" },
    { rows: 11, cols: 11, shape: "hourglass", minArrows: 30, maxLen: 4, bombs: 2, bombSlack: 3, ice: 2, locks: 0, timeSec: 88, title: "倒计时危机" },
    { rows: 12, cols: 12, shape: "heart", minArrows: 32, maxLen: 4, bombs: 2, bombSlack: 3, ice: 2, locks: 1, timeSec: 96, title: "锁钥共振" },
    { rows: 14, cols: 14, shape: "whale", minArrows: 40, maxLen: 4, bombs: 3, bombSlack: 2, ice: 3, locks: 1, timeSec: 122, title: "深海巨鲸 BOSS", isBoss: true },
    { rows: 13, cols: 13, shape: "cross", minArrows: 38, maxLen: 4, bombs: 2, bombSlack: 3, ice: 3, locks: 1, timeSec: 112, title: "星芒交汇" },
    { rows: 13, cols: 13, shape: "butterfly", minArrows: 38, maxLen: 4, bombs: 3, bombSlack: 2, ice: 3, locks: 1, timeSec: 116, title: "蝶翼迷城" },
    { rows: 13, cols: 13, shape: "fortress", minArrows: 46, maxLen: 4, bombs: 3, bombSlack: 2, ice: 4, locks: 2, timeSec: 130, title: "棱镜要塞" },
    { rows: 14, cols: 14, shape: "crown", minArrows: 44, maxLen: 4, bombs: 3, bombSlack: 2, ice: 4, locks: 2, timeSec: 132, title: "极光王冠" },
    { rows: 14, cols: 14, shape: "rounded", minArrows: 54, maxLen: 5, bombs: 4, bombSlack: 2, ice: 4, locks: 2, timeSec: 145, title: "霓虹深渊 BOSS", isBoss: true },
  ];

  const LATE_SHAPES = ["diamond", "hourglass", "fortress", "heart", "whale", "butterfly", "crown", "cross", "rounded", "full"];

  function getLevelConfig(levelInput) {
    const level = Math.max(1, Math.floor(Number(levelInput) || 1));
    if (level < LEVEL_PRESETS.length) {
      const p = LEVEL_PRESETS[level];
      return {
        mode: "level",
        level,
        rows: p.rows,
        cols: p.cols,
        shape: p.shape,
        shapeName: SHAPES[p.shape].name,
        title: p.title,
        minArrows: p.minArrows,
        maxLen: p.maxLen,
        bombs: p.bombs,
        bombSlack: p.bombSlack,
        ice: p.ice,
        locks: p.locks,
        timeSec: p.timeSec,
        isBoss: Boolean(p.isBoss),
        hearts: 3,
        initialEnergy: level === 1 ? 20 : 0,
        seed: `arrow-escape-v2-lv-${level}`,
      };
    }

    const isBoss = level % 5 === 0;
    const tier = Math.min(4, Math.floor((level - 11) / 6));
    const size = isBoss ? Math.min(16, 14 + Math.floor(tier / 2)) : Math.min(16, 13 + Math.floor((tier + 1) / 2));
    const shape = isBoss
      ? ["whale", "crown", "fortress", "full"][Math.floor(level / 5) % 4]
      : LATE_SHAPES[(level - 11) % LATE_SHAPES.length];
    const bombs = isBoss ? Math.min(5, 4 + Math.floor(tier / 2)) : Math.min(4, 3 + Math.floor(tier / 2));
    const ice = Math.min(6, 3 + Math.floor(tier / 1.5));
    const locks = Math.min(3, 1 + Math.floor((tier + 1) / 2));
    const minArrows = Math.round(size * size * (shape === "full" || shape === "rounded" ? 0.25 : 0.2));
    const timeSec = Math.min(210, Math.round(size * 9.5 + (isBoss ? 18 : 6) - Math.min(18, tier * 3)));

    return {
      mode: "level",
      level,
      rows: size,
      cols: size,
      shape,
      shapeName: SHAPES[shape].name,
      title: isBoss ? `${SHAPES[shape].name} BOSS` : SHAPES[shape].name,
      minArrows,
      maxLen: size >= 15 ? 6 : 5,
      bombs,
      bombSlack: 2,
      ice,
      locks,
      timeSec,
      isBoss,
      hearts: 3,
      initialEnergy: 0,
      seed: `arrow-escape-v2-lv-${level}`,
    };
  }

  function getDailyConfig(dateKeyInput) {
    const dateKey = dateKeyInput || getTodayKey();
    const rng = createRng(`arrow-escape-v2-daily-cfg-${dateKey}`);
    const dailyShapes = ["whale", "heart", "hourglass", "fortress", "crown", "butterfly", "diamond", "rounded"];
    const shape = dailyShapes[Math.floor(rng() * dailyShapes.length)];
    return {
      mode: "daily",
      dateKey,
      level: 0,
      rows: 14,
      cols: 14,
      shape,
      shapeName: SHAPES[shape].name,
      title: `每日挑战 · ${SHAPES[shape].name}`,
      minArrows: 46,
      maxLen: 5,
      bombs: 4,
      bombSlack: 2,
      ice: 4,
      locks: 2,
      timeSec: 150,
      isBoss: true,
      hearts: 3,
      initialEnergy: 0,
      seed: `arrow-escape-v2-daily-${dateKey}`,
    };
  }

  function getZenConfig(stageInput) {
    const stage = Math.max(1, Math.floor(Number(stageInput) || 1));
    const shapes = ["rounded", "diamond", "hourglass", "heart", "butterfly", "cross", "crown", "fortress"];
    const shape = shapes[(stage - 1) % shapes.length];
    const size = Math.min(14, 11 + Math.floor((stage - 1) / 3));
    return {
      mode: "zen",
      level: stage,
      rows: size,
      cols: size,
      shape,
      shapeName: SHAPES[shape].name,
      title: `深思无限时 · ${SHAPES[shape].name}`,
      minArrows: Math.round(size * size * 0.22),
      maxLen: 5,
      bombs: Math.min(3, 1 + Math.floor((stage - 1) / 2)),
      bombSlack: 3,
      ice: Math.min(4, 2 + Math.floor(stage / 3)),
      locks: stage >= 2 ? 1 : 0,
      timeSec: 0,
      isBoss: false,
      hearts: 3,
      initialEnergy: 0,
      seed: `arrow-escape-v2-zen-${stage}-${Date.now() % 1000000}`,
    };
  }

  function getEscapeRayCells(rows, cols, arrow) {
    const head = arrow.cells[arrow.cells.length - 1];
    const dr = DR[arrow.dir];
    const dc = DC[arrow.dir];
    const cells = [];
    let r = head.r + dr;
    let c = head.c + dc;
    while (r >= 0 && r < rows && c >= 0 && c < cols) {
      cells.push({ r, c });
      r += dr;
      c += dc;
    }
    return cells;
  }

  function isOnForwardRay(r, c, hr, hc, dir) {
    if (dir === DIRS.UP) return c === hc && r < hr;
    if (dir === DIRS.DOWN) return c === hc && r > hr;
    if (dir === DIRS.LEFT) return r === hr && c < hc;
    return r === hr && c > hc;
  }

  function computeRayClearAndPlayable(rows, cols, mask, occ, hr, hc, dir) {
    const dr = DR[dir];
    const dc = DC[dir];
    let r = hr + dr;
    let c = hc + dc;
    let playableAhead = 0;
    while (r >= 0 && r < rows && c >= 0 && c < cols) {
      if (occ[r][c] !== -1) {
        return { clear: false, playableAhead: 0 };
      }
      if (mask[r][c]) playableAhead += 1;
      r += dr;
      c += dc;
    }
    return { clear: true, playableAhead };
  }

  function growArrowCandidate(rows, cols, mask, occ, hr, hc, dir, targetLen, rng, rayOwners, blockerCount) {
    const nr = hr - DR[dir];
    const nc = hc - DC[dir];
    if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) return null;
    if (!mask[nr][nc] || occ[nr][nc] !== -1) return null;

    const tailFirst = [{ r: hr, c: hc }, { r: nr, c: nc }];
    const used = new Set([hr * cols + hc, nr * cols + nc]);
    let curR = nr;
    let curC = nc;
    let prevDr = nr - hr;
    let prevDc = nc - hc;
    let bends = 0;

    for (let step = 2; step < targetLen; step += 1) {
      const bestOpts = [];
      for (let d = 0; d < 4; d += 1) {
        const tr = curR + DR[d];
        const tc = curC + DC[d];
        if (tr < 0 || tr >= rows || tc < 0 || tc >= cols) continue;
        if (!mask[tr][tc] || occ[tr][tc] !== -1) continue;
        const key = tr * cols + tc;
        if (used.has(key)) continue;
        if (isOnForwardRay(tr, tc, hr, hc, dir)) continue;

        const isBend = DR[d] !== prevDr || DC[d] !== prevDc;
        if (isBend && bends >= 2) continue;

        let w = 10 + rng() * 6;
        const owners = rayOwners[tr][tc];
        for (let k = 0; k < owners.length; k += 1) {
          w += blockerCount[owners[k]] === 0 ? 34 : 7;
        }
        if (isBend) w += bends === 0 ? 9 : 4;
        bestOpts.push({ tr, tc, dr: DR[d], dc: DC[d], isBend, w });
      }
      if (bestOpts.length === 0) break;
      bestOpts.sort((a, b) => b.w - a.w);
      const pickIdx = bestOpts.length > 1 && rng() < 0.28 ? 1 : 0;
      const chosen = bestOpts[pickIdx];
      tailFirst.push({ r: chosen.tr, c: chosen.tc });
      used.add(chosen.tr * cols + chosen.tc);
      if (chosen.isBend) bends += 1;
      prevDr = chosen.dr;
      prevDc = chosen.dc;
      curR = chosen.tr;
      curC = chosen.tc;
    }

    tailFirst.reverse();
    return { cells: tailFirst, dir, bends };
  }

  function scoreCandidate(cand, playableAhead, rayOwners, blockerCount, rows, cols, placedCount, rng) {
    const newlyBlocked = new Set();
    const alreadyBlocked = new Set();

    for (let i = 0; i < cand.cells.length; i += 1) {
      const { r, c } = cand.cells[i];
      const owners = rayOwners[r][c];
      for (let j = 0; j < owners.length; j += 1) {
        const owner = owners[j];
        if (blockerCount[owner] === 0) {
          newlyBlocked.add(owner);
        } else {
          alreadyBlocked.add(owner);
        }
      }
    }

    let score = 0;
    if (placedCount > 0) {
      score += newlyBlocked.size * 115;
      if (newlyBlocked.size >= 2) score += 45;
      score += Math.min(4, alreadyBlocked.size) * 18;
      if (newlyBlocked.size === 0 && alreadyBlocked.size === 0) score -= 42;
    }

    if (playableAhead === 0) {
      score -= newlyBlocked.size >= 1 ? 52 : 128;
    } else if (playableAhead === 1) {
      score += 8;
    } else if (playableAhead >= 2 && playableAhead <= 5) {
      score += 26;
    } else {
      score += 18;
    }

    score += cand.bends === 1 ? 16 : cand.bends === 2 ? 18 : 4;
    score += cand.cells.length === 2 ? 8 : cand.cells.length === 3 ? 12 : 6;

    const head = cand.cells[cand.cells.length - 1];
    const distCenter = Math.abs(head.r - (rows - 1) / 2) + Math.abs(head.c - (cols - 1) / 2);
    if (placedCount < 4) {
      score -= distCenter * 2.5;
    }

    score += rng() * 8;
    return score;
  }

  function generateSingleLayout(rows, cols, mask, maxLen, rng) {
    const occ = Array.from({ length: rows }, () => Array(cols).fill(-1));
    const rayOwners = Array.from({ length: rows }, () => Array.from({ length: cols }, () => []));
    const blockerCount = [];
    const arrows = [];
    const playableCoords = [];
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        if (mask[r][c]) playableCoords.push({ r, c });
      }
    }

    function commitArrow(cand) {
      const idx = arrows.length;
      const blockedSet = new Set();
      for (let i = 0; i < cand.cells.length; i += 1) {
        const { r, c } = cand.cells[i];
        occ[r][c] = idx;
        const owners = rayOwners[r][c];
        for (let j = 0; j < owners.length; j += 1) {
          blockedSet.add(owners[j]);
        }
      }
      blockedSet.forEach((ownerIdx) => {
        blockerCount[ownerIdx] += 1;
      });

      const arrowObj = {
        id: idx,
        cells: cand.cells,
        dir: cand.dir,
        colorIndex: 0,
        bomb: 0,
        frozen: 0,
        isKey: false,
        lockPairId: null,
        lockedByKeyId: null,
      };
      arrows.push(arrowObj);
      blockerCount.push(0);

      const head = cand.cells[cand.cells.length - 1];
      let rr = head.r + DR[cand.dir];
      let cc = head.c + DC[cand.dir];
      while (rr >= 0 && rr < rows && cc >= 0 && cc < cols) {
        rayOwners[rr][cc].push(idx);
        rr += DR[cand.dir];
        cc += DC[cand.dir];
      }
    }

    const targetCellBudget = playableCoords.length;
    let occupiedCells = 0;
    const maxAttempts = targetCellBudget + 40;

    for (let step = 0; step < maxAttempts; step += 1) {
      if (occupiedCells >= targetCellBudget - 1) break;

      let bestCand = null;
      let bestScore = -1e9;

      const unblockedHotCells = [];
      if (arrows.length > 0) {
        for (let i = 0; i < playableCoords.length; i += 1) {
          const { r, c } = playableCoords[i];
          if (occ[r][c] !== -1) continue;
          const owners = rayOwners[r][c];
          for (let j = 0; j < owners.length; j += 1) {
            if (blockerCount[owners[j]] === 0) {
              unblockedHotCells.push({ r, c });
              break;
            }
          }
        }
      }

      const sampleCount = arrows.length < 30 ? 44 : 34;
      for (let s = 0; s < sampleCount; s += 1) {
        let anchor = null;
        if (unblockedHotCells.length > 0 && s < Math.floor(sampleCount * 0.62)) {
          anchor = unblockedHotCells[Math.floor(rng() * unblockedHotCells.length)];
          if (rng() < 0.45) {
            const dShift = Math.floor(rng() * 4);
            const sr = anchor.r + DR[dShift];
            const sc = anchor.c + DC[dShift];
            if (sr >= 0 && sr < rows && sc >= 0 && sc < cols && mask[sr][sc] && occ[sr][sc] === -1) {
              anchor = { r: sr, c: sc };
            }
          }
        } else {
          anchor = playableCoords[Math.floor(rng() * playableCoords.length)];
          if (occ[anchor.r][anchor.c] !== -1) continue;
        }

        const dirStart = Math.floor(rng() * 4);
        for (let di = 0; di < 4; di += 1) {
          const dir = (dirStart + di) % 4;
          const rayInfo = computeRayClearAndPlayable(rows, cols, mask, occ, anchor.r, anchor.c, dir);
          if (!rayInfo.clear) continue;

          const lenRoll = rng();
          let targetLen = 2;
          if (lenRoll < 0.42) targetLen = 2;
          else if (lenRoll < 0.8) targetLen = 3;
          else if (lenRoll < 0.95) targetLen = Math.min(maxLen, 4);
          else targetLen = Math.min(maxLen, 5);

          const cand = growArrowCandidate(rows, cols, mask, occ, anchor.r, anchor.c, dir, targetLen, rng, rayOwners, blockerCount);
          if (!cand) continue;

          const sc = scoreCandidate(cand, rayInfo.playableAhead, rayOwners, blockerCount, rows, cols, arrows.length, rng);
          if (sc > bestScore) {
            bestScore = sc;
            bestCand = cand;
          }
          break;
        }
      }

      if (!bestCand) {
        let foundFallback = null;
        let fallbackScore = -1e9;
        let curOpen = 0;
        for (let b = 0; b < blockerCount.length; b += 1) {
          if (blockerCount[b] === 0) curOpen += 1;
        }
        for (let i = 0; i < playableCoords.length; i += 1) {
          const { r, c } = playableCoords[i];
          if (occ[r][c] !== -1) continue;
          for (let d = 0; d < 4; d += 1) {
            const rayInfo = computeRayClearAndPlayable(rows, cols, mask, occ, r, c, d);
            if (!rayInfo.clear) continue;
            const cand = growArrowCandidate(rows, cols, mask, occ, r, c, d, 2, rng, rayOwners, blockerCount);
            if (!cand) continue;
            let blocksUnblocked = false;
            for (let ci = 0; ci < cand.cells.length; ci += 1) {
              const owners = rayOwners[cand.cells[ci].r][cand.cells[ci].c];
              for (let oi = 0; oi < owners.length; oi += 1) {
                if (blockerCount[owners[oi]] === 0) {
                  blocksUnblocked = true;
                  break;
                }
              }
              if (blocksUnblocked) break;
            }
            if (rayInfo.playableAhead === 0 && !blocksUnblocked && curOpen >= 4) {
              continue;
            }
            const sc = scoreCandidate(cand, rayInfo.playableAhead, rayOwners, blockerCount, rows, cols, arrows.length, rng);
            if (sc > fallbackScore) {
              fallbackScore = sc;
              foundFallback = cand;
            }
          }
        }
        if (!foundFallback) break;
        bestCand = foundFallback;
      }

      commitArrow(bestCand);
      occupiedCells += bestCand.cells.length;
    }

    return { arrows, occupiedCells, playableCount: playableCoords.length };
  }

  function assignGraphColors(rows, cols, arrows, rng) {
    const cellOwner = Array.from({ length: rows }, () => Array(cols).fill(-1));
    for (let i = 0; i < arrows.length; i += 1) {
      const arrow = arrows[i];
      for (let j = 0; j < arrow.cells.length; j += 1) {
        cellOwner[arrow.cells[j].r][arrow.cells[j].c] = arrow.id;
      }
    }

    const adj = new Map();
    for (let i = 0; i < arrows.length; i += 1) {
      adj.set(arrows[i].id, new Set());
    }

    for (let i = 0; i < arrows.length; i += 1) {
      const arrow = arrows[i];
      const neighbors = adj.get(arrow.id);
      for (let j = 0; j < arrow.cells.length; j += 1) {
        const { r, c } = arrow.cells[j];
        for (let d = 0; d < 4; d += 1) {
          const nr = r + DR[d];
          const nc = c + DC[d];
          if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
          const other = cellOwner[nr][nc];
          if (other !== -1 && other !== arrow.id) {
            neighbors.add(other);
          }
        }
      }
    }

    const order = arrows.slice().sort((a, b) => adj.get(b.id).size - adj.get(a.id).size);
    const colorUsage = Array(PALETTE_SIZE).fill(0);
    const assigned = new Map();
    const offset = Math.floor(rng() * PALETTE_SIZE);

    for (let i = 0; i < order.length; i += 1) {
      const arrow = order[i];
      const conflictCount = Array(PALETTE_SIZE).fill(0);
      adj.get(arrow.id).forEach((nid) => {
        if (assigned.has(nid)) {
          conflictCount[assigned.get(nid)] += 1;
        }
      });

      let bestColor = 0;
      let bestMetric = 1e9;
      for (let ci = 0; ci < PALETTE_SIZE; ci += 1) {
        const color = (ci + offset) % PALETTE_SIZE;
        const metric = conflictCount[color] * 1000 + colorUsage[color] * 3 + rng();
        if (metric < bestMetric) {
          bestMetric = metric;
          bestColor = color;
        }
      }
      assigned.set(arrow.id, bestColor);
      arrow.colorIndex = bestColor;
      colorUsage[bestColor] += 1;
    }
  }

  function buildOccupancyMap(rows, cols, arrows, escapedSet) {
    const occ = Array.from({ length: rows }, () => Array(cols).fill(-1));
    for (let i = 0; i < arrows.length; i += 1) {
      const arrow = arrows[i];
      if (escapedSet && escapedSet.has(arrow.id)) continue;
      for (let j = 0; j < arrow.cells.length; j += 1) {
        occ[arrow.cells[j].r][arrow.cells[j].c] = arrow.id;
      }
    }
    return occ;
  }

  function computeDependencyGraph(stateOrPuzzle) {
    const rows = stateOrPuzzle.rows;
    const cols = stateOrPuzzle.cols;
    const arrows = stateOrPuzzle.arrows;
    const escaped = stateOrPuzzle.escapedIds || new Set();
    const unlockedKeys = stateOrPuzzle.unlockedKeyIds || new Set();

    const byId = new Map();
    const activeIds = [];
    for (let i = 0; i < arrows.length; i += 1) {
      const a = arrows[i];
      byId.set(a.id, a);
      if (!escaped.has(a.id)) activeIds.push(a.id);
    }

    const occ = buildOccupancyMap(rows, cols, arrows, escaped);
    const directBlockers = new Map();
    for (let i = 0; i < activeIds.length; i += 1) {
      const id = activeIds[i];
      const arrow = byId.get(id);
      const blockers = new Set();
      const head = arrow.cells[arrow.cells.length - 1];
      let r = head.r + DR[arrow.dir];
      let c = head.c + DC[arrow.dir];
      while (r >= 0 && r < rows && c >= 0 && c < cols) {
        const occId = occ[r][c];
        if (occId !== -1 && occId !== id) {
          blockers.add(occId);
        }
        r += DR[arrow.dir];
        c += DC[arrow.dir];
      }
      if (arrow.lockedByKeyId !== null && arrow.lockedByKeyId !== undefined) {
        if (!escaped.has(arrow.lockedByKeyId) && !unlockedKeys.has(arrow.lockedByKeyId)) {
          blockers.add(arrow.lockedByKeyId);
        }
      }
      directBlockers.set(id, blockers);
    }

    const prereqSets = new Map();
    const depthMap = new Map();
    const visiting = new Set();

    function dfs(id) {
      if (prereqSets.has(id)) return prereqSets.get(id);
      if (visiting.has(id)) return new Set();
      visiting.add(id);
      const full = new Set();
      let maxChildDepth = -1;
      const direct = directBlockers.get(id) || new Set();
      direct.forEach((depId) => {
        full.add(depId);
        const sub = dfs(depId);
        sub.forEach((x) => full.add(x));
        const d = depthMap.get(depId) || 0;
        if (d > maxChildDepth) maxChildDepth = d;
      });
      visiting.delete(id);
      prereqSets.set(id, full);
      depthMap.set(id, maxChildDepth + 1);
      return full;
    }

    let maxDepth = 0;
    const openIds = [];
    for (let i = 0; i < activeIds.length; i += 1) {
      const id = activeIds[i];
      dfs(id);
      const d = depthMap.get(id) || 0;
      if (d > maxDepth) maxDepth = d;
      const arrow = byId.get(id);
      const frozenVal = stateOrPuzzle.frozenMap ? stateOrPuzzle.frozenMap.get(id) || 0 : arrow.frozen || 0;
      if ((directBlockers.get(id) || new Set()).size === 0 && frozenVal <= 0) {
        openIds.push(id);
      }
    }

    return { directBlockers, prereqSets, depthMap, maxDepth, openIds };
  }

  function placeMechanics(puzzle, config, rng) {
    const arrows = puzzle.arrows;
    const byId = new Map(arrows.map((a) => [a.id, a]));

    let graph = computeDependencyGraph(puzzle);

    const lockCount = Math.min(config.locks || 0, Math.floor(arrows.length / 10));
    const usedSpecialIds = new Set();
    for (let pair = 0; pair < lockCount; pair += 1) {
      const candidates = [];
      for (let i = 0; i < arrows.length; i += 1) {
        const lockArrow = arrows[i];
        if (usedSpecialIds.has(lockArrow.id)) continue;
        const lockDepth = graph.depthMap.get(lockArrow.id) || 0;
        if (lockDepth < 1) continue;
        for (let j = 0; j < arrows.length; j += 1) {
          const keyArrow = arrows[j];
          if (keyArrow.id === lockArrow.id || usedSpecialIds.has(keyArrow.id)) continue;
          const keyPrereqs = graph.prereqSets.get(keyArrow.id) || new Set();
          const lockPrereqs = graph.prereqSets.get(lockArrow.id) || new Set();
          if (keyPrereqs.has(lockArrow.id) || lockPrereqs.has(keyArrow.id)) continue;
          const keyDepth = graph.depthMap.get(keyArrow.id) || 0;
          if (keyDepth > 2) continue;
          candidates.push({
            keyArrow,
            lockArrow,
            score: (keyDepth === 0 ? 18 : 12) + Math.min(4, lockDepth) * 6 + rng() * 5,
          });
        }
      }
      if (candidates.length === 0) break;
      candidates.sort((a, b) => b.score - a.score);
      const pick = candidates[0];
      pick.keyArrow.isKey = true;
      pick.keyArrow.lockPairId = pair + 1;
      pick.lockArrow.lockedByKeyId = pick.keyArrow.id;
      pick.lockArrow.lockPairId = pair + 1;
      usedSpecialIds.add(pick.keyArrow.id);
      usedSpecialIds.add(pick.lockArrow.id);
      graph = computeDependencyGraph(puzzle);
    }

    const bombCount = Math.min(config.bombs || 0, Math.floor(arrows.length / 7));
    const bombSlack = Math.max(1, config.bombSlack || 2);
    const bombProtectedIds = new Set();
    const chosenBombs = [];

    if (bombCount > 0) {
      const eligible = arrows.filter((a) => {
        if (usedSpecialIds.has(a.id)) return false;
        const prereqs = graph.prereqSets.get(a.id);
        return prereqs && prereqs.size >= 1 && prereqs.size <= Math.max(9, Math.floor(arrows.length * 0.34));
      });

      eligible.sort((a, b) => {
        const pa = graph.prereqSets.get(a.id).size;
        const pb = graph.prereqSets.get(b.id).size;
        return pa - pb || rng() - 0.5;
      });

      const bucketStep = Math.max(1, Math.floor(eligible.length / Math.max(1, bombCount)));
      for (let bi = 0; bi < bombCount && eligible.length > 0; bi += 1) {
        const idx = Math.min(eligible.length - 1, bi * bucketStep + Math.floor(rng() * Math.min(3, bucketStep)));
        const bombArrow = eligible.splice(idx, 1)[0];
        if (!bombArrow) break;
        chosenBombs.push(bombArrow);
        usedSpecialIds.add(bombArrow.id);
        bombProtectedIds.add(bombArrow.id);
        graph.prereqSets.get(bombArrow.id).forEach((pid) => bombProtectedIds.add(pid));
      }

      chosenBombs.sort((a, b) => graph.prereqSets.get(a.id).size - graph.prereqSets.get(b.id).size);
      const cumulativePrereqs = new Set();
      for (let bi = 0; bi < chosenBombs.length; bi += 1) {
        const bombArrow = chosenBombs[bi];
        const pset = graph.prereqSets.get(bombArrow.id);
        pset.forEach((pid) => cumulativePrereqs.add(pid));
        const minStepsNeeded = cumulativePrereqs.size + bi;
        const ownPrereqFloor = pset.size + bombSlack;
        bombArrow.bomb = Math.max(ownPrereqFloor, minStepsNeeded + bombSlack + (bi > 0 ? 1 : 0));
        cumulativePrereqs.add(bombArrow.id);
      }
    }

    const iceTarget = Math.min(config.ice || 0, Math.floor(arrows.length / 6));
    if (iceTarget > 0) {
      const iceCandidates = arrows.filter((a) => !usedSpecialIds.has(a.id) && !bombProtectedIds.has(a.id));
      for (let i = iceCandidates.length - 1; i > 0; i -= 1) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = iceCandidates[i];
        iceCandidates[i] = iceCandidates[j];
        iceCandidates[j] = tmp;
      }
      const safeMin = Math.max(2, Math.min(4, Math.floor(arrows.length * 0.12)));
      for (let i = 0; i < Math.min(iceTarget, iceCandidates.length); i += 1) {
        const a = iceCandidates[i];
        const meltSteps = Math.min(6, safeMin + (i % 3));
        if (meltSteps < arrows.length - 2) {
          a.frozen = meltSteps;
          usedSpecialIds.add(a.id);
        }
      }
    }

    if (chosenBombs.length > 0) {
      for (let adjust = 0; adjust < 4; adjust += 1) {
        const check = validatePuzzle(puzzle);
        if (check.valid && check.explosions === 0) break;
        for (let i = 0; i < chosenBombs.length; i += 1) {
          const b = byId.get(chosenBombs[i].id);
          if (b) b.bomb += 2;
        }
      }
    }
  }

  function generatePuzzle(config) {
    const rows = config.rows || 10;
    const cols = config.cols || 10;
    const shape = config.shape || "rounded";
    const mask = buildShapeMask(rows, cols, shape);
    const playableCells = countMaskCells(mask);
    const maxLen = config.maxLen || 5;
    const baseSeed = config.seed || `arrow-${rows}x${cols}-${shape}`;
    const candidateRuns = rows >= 14 ? 5 : 7;

    let bestCandidate = null;
    let bestQuality = -1e9;

    for (let run = 0; run < candidateRuns; run += 1) {
      const rng = createRng(`${baseSeed}-try-${run}`);
      const layout = generateSingleLayout(rows, cols, mask, maxLen, rng);
      const tempPuzzle = {
        rows,
        cols,
        shape,
        mask,
        arrows: layout.arrows,
      };
      const graph = computeDependencyGraph(tempPuzzle);
      const count = layout.arrows.length;
      const open0 = graph.openIds.length;
      const fillRatio = layout.occupiedCells / Math.max(1, playableCells);
      const bottleneckRatio = count > 0 ? 1 - open0 / count : 0;

      const openPenalty = open0 <= 3 ? open0 * 4 : open0 * 24;
      const quality =
        count * 5.2 +
        graph.maxDepth * 18 +
        fillRatio * 75 +
        bottleneckRatio * 120 -
        openPenalty;

      if (quality > bestQuality) {
        bestQuality = quality;
        bestCandidate = {
          arrows: layout.arrows,
          occupiedCells: layout.occupiedCells,
          open0,
          maxDepth: graph.maxDepth,
          run,
        };
      }
    }

    const finalRng = createRng(`${baseSeed}-finish-${bestCandidate.run}`);
    assignGraphColors(rows, cols, bestCandidate.arrows, finalRng);

    const puzzle = {
      version: 2,
      mode: config.mode || "level",
      level: config.level || 1,
      dateKey: config.dateKey || null,
      title: config.title || SHAPES[shape].name,
      shape,
      shapeName: SHAPES[shape] ? SHAPES[shape].name : shape,
      isBoss: Boolean(config.isBoss),
      rows,
      cols,
      mask,
      playableCells,
      timeSec: config.timeSec || 0,
      hearts: config.hearts || 3,
      initialEnergy: config.initialEnergy || 0,
      arrows: bestCandidate.arrows,
    };

    placeMechanics(puzzle, config, finalRng);

    const validation = validatePuzzle(puzzle);
    puzzle.meta = {
      arrowCount: puzzle.arrows.length,
      fillRatio: Number((bestCandidate.occupiedCells / Math.max(1, playableCells)).toFixed(2)),
      open0: validation.open0,
      maxDepth: validation.maxDepth,
      bombCount: puzzle.arrows.filter((a) => a.bomb > 0).length,
      iceCount: puzzle.arrows.filter((a) => a.frozen > 0).length,
      lockCount: puzzle.arrows.filter((a) => a.lockedByKeyId !== null).length,
      valid: validation.valid,
    };

    return puzzle;
  }

  function createRuntimeState(puzzle) {
    const byId = new Map();
    const frozenMap = new Map();
    const bombMap = new Map();

    for (let i = 0; i < puzzle.arrows.length; i += 1) {
      const a = puzzle.arrows[i];
      byId.set(a.id, a);
      if (a.frozen > 0) frozenMap.set(a.id, a.frozen);
      if (a.bomb > 0) bombMap.set(a.id, a.bomb);
    }

    return {
      puzzle,
      rows: puzzle.rows,
      cols: puzzle.cols,
      arrows: puzzle.arrows,
      byId,
      escapedIds: new Set(),
      unlockedKeyIds: new Set(),
      frozenMap,
      bombMap,
      steps: 0,
      clearedCount: 0,
      explodedCount: 0,
    };
  }

  function getArrowBlockingInfo(state, arrowId) {
    const arrow = state.byId.get(arrowId);
    if (!arrow || state.escapedIds.has(arrowId)) {
      return { canEscape: false, reason: "escaped", blockerIds: [], blockerArrows: [], keyArrowId: null };
    }

    const frozenLeft = state.frozenMap.get(arrowId) || 0;
    if (frozenLeft > 0) {
      return {
        canEscape: false,
        reason: "frozen",
        frozenLeft,
        blockerIds: [],
        blockerArrows: [],
        keyArrowId: null,
      };
    }

    if (arrow.lockedByKeyId !== null && arrow.lockedByKeyId !== undefined) {
      if (!state.escapedIds.has(arrow.lockedByKeyId) && !state.unlockedKeyIds.has(arrow.lockedByKeyId)) {
        return {
          canEscape: false,
          reason: "locked",
          blockerIds: [arrow.lockedByKeyId],
          blockerArrows: [state.byId.get(arrow.lockedByKeyId)].filter(Boolean),
          keyArrowId: arrow.lockedByKeyId,
        };
      }
    }

    const occ = buildOccupancyMap(state.rows, state.cols, state.arrows, state.escapedIds);
    const head = arrow.cells[arrow.cells.length - 1];
    const blockerIds = [];
    const seen = new Set();
    let r = head.r + DR[arrow.dir];
    let c = head.c + DC[arrow.dir];
    while (r >= 0 && r < state.rows && c >= 0 && c < state.cols) {
      const hitId = occ[r][c];
      if (hitId !== -1 && hitId !== arrowId && !seen.has(hitId)) {
        seen.add(hitId);
        blockerIds.push(hitId);
      }
      r += DR[arrow.dir];
      c += DC[arrow.dir];
    }

    if (blockerIds.length > 0) {
      return {
        canEscape: false,
        reason: "blocked",
        blockerIds,
        blockerArrows: blockerIds.map((id) => state.byId.get(id)).filter(Boolean),
        keyArrowId: null,
      };
    }

    return { canEscape: true, reason: "clear", blockerIds: [], blockerArrows: [], keyArrowId: null };
  }

  function applyArrowEscape(state, arrowId, options) {
    const opts = options || {};
    const arrow = state.byId.get(arrowId);
    if (!arrow || state.escapedIds.has(arrowId)) {
      return { ok: false, reason: "escaped", blockerIds: [] };
    }

    if (!opts.forceDestroy) {
      const info = getArrowBlockingInfo(state, arrowId);
      if (!info.canEscape) {
        return { ok: false, ...info };
      }
    }

    const wasBomb = (state.bombMap.get(arrowId) || 0) > 0;
    const bombStepsLeft = state.bombMap.get(arrowId) || 0;
    state.escapedIds.add(arrowId);
    state.bombMap.delete(arrowId);
    state.frozenMap.delete(arrowId);
    state.steps += 1;
    state.clearedCount += 1;

    const unlockedIds = [];
    if (arrow.isKey) {
      state.unlockedKeyIds.add(arrow.id);
      for (let i = 0; i < state.arrows.length; i += 1) {
        const other = state.arrows[i];
        if (other.lockedByKeyId === arrow.id && !state.escapedIds.has(other.id)) {
          unlockedIds.push(other.id);
        }
      }
    }

    const meltedIds = [];
    const shatteredIds = [];
    state.frozenMap.forEach((val, fid) => {
      if (state.escapedIds.has(fid)) return;
      const next = Math.max(0, val - 1);
      if (next === 0) {
        state.frozenMap.delete(fid);
        shatteredIds.push(fid);
      } else {
        state.frozenMap.set(fid, next);
        meltedIds.push(fid);
      }
    });

    const tickedBombs = [];
    const explodedBombs = [];
    if (!opts.skipBombTick) {
      const activeBombIds = Array.from(state.bombMap.keys());
      for (let i = 0; i < activeBombIds.length; i += 1) {
        const bid = activeBombIds[i];
        if (state.escapedIds.has(bid)) continue;
        const cur = state.bombMap.get(bid) || 0;
        const next = cur - 1;
        if (next <= 0) {
          state.bombMap.delete(bid);
          state.escapedIds.add(bid);
          state.explodedCount += 1;
          const bombArrow = state.byId.get(bid);
          if (bombArrow && bombArrow.isKey) {
            state.unlockedKeyIds.add(bid);
          }
          explodedBombs.push(bid);
        } else {
          state.bombMap.set(bid, next);
          tickedBombs.push({ id: bid, left: next });
        }
      }
    }

    const remainingCount = state.arrows.length - state.escapedIds.size;
    return {
      ok: true,
      reason: opts.forceDestroy ? "shattered" : "escaped",
      arrow,
      defusedBomb: wasBomb,
      bombStepsLeft,
      unlockedIds,
      meltedIds,
      shatteredIds,
      tickedBombs,
      explodedBombs,
      remainingCount,
      won: remainingCount === 0,
    };
  }

  function pickSmartHintArrow(state) {
    const graph = computeDependencyGraph(state);
    const openIds = graph.openIds;
    if (openIds.length === 0) {
      return { arrowId: null, reason: "none", targetBombId: null };
    }
    const openSet = new Set(openIds);

    let urgentOpenBomb = null;
    let urgentOpenBombLeft = Infinity;
    state.bombMap.forEach((left, bid) => {
      if (openSet.has(bid) && left < urgentOpenBombLeft) {
        urgentOpenBombLeft = left;
        urgentOpenBomb = bid;
      }
    });
    if (urgentOpenBomb !== null) {
      return { arrowId: urgentOpenBomb, reason: "defuse-bomb", targetBombId: urgentOpenBomb };
    }

    let tightBomb = null;
    let minSlack = Infinity;
    let minLeft = Infinity;
    state.bombMap.forEach((left, bid) => {
      const prereqs = graph.prereqSets.get(bid) || new Set();
      const slack = left - prereqs.size;
      if (slack < minSlack || (slack === minSlack && left < minLeft)) {
        minSlack = slack;
        minLeft = left;
        tightBomb = bid;
      }
    });

    if (tightBomb !== null) {
      const prereqs = graph.prereqSets.get(tightBomb) || new Set();
      const openPrereqs = [];
      prereqs.forEach((pid) => {
        if (openSet.has(pid)) openPrereqs.push(pid);
      });
      if (openPrereqs.length > 0) {
        openPrereqs.sort((a, b) => {
          const aa = state.byId.get(a);
          const ab = state.byId.get(b);
          const keyDiff = (ab && ab.isKey ? 1 : 0) - (aa && aa.isKey ? 1 : 0);
          if (keyDiff !== 0) return keyDiff;
          return a - b;
        });
        return { arrowId: openPrereqs[0], reason: "bomb-prereq", targetBombId: tightBomb };
      }
    }

    const dependentCounts = new Map();
    graph.directBlockers.forEach((bset) => {
      bset.forEach((bid) => {
        dependentCounts.set(bid, (dependentCounts.get(bid) || 0) + 1);
      });
    });

    const sorted = openIds.slice().sort((a, b) => {
      const aa = state.byId.get(a);
      const ab = state.byId.get(b);
      const keyScore = (ab && ab.isKey ? 10 : 0) - (aa && aa.isKey ? 10 : 0);
      if (keyScore !== 0) return keyScore;
      const depDiff = (dependentCounts.get(b) || 0) - (dependentCounts.get(a) || 0);
      if (depDiff !== 0) return depDiff;
      return a - b;
    });

    return { arrowId: sorted[0], reason: "unlock", targetBombId: null };
  }

  function validatePuzzle(puzzle) {
    const sim = createRuntimeState(puzzle);
    const initialGraph = computeDependencyGraph(sim);
    const solveOrder = [];
    let explosions = 0;

    for (let i = 0; i < puzzle.arrows.length; i += 1) {
      const a = puzzle.arrows[i];
      if (!a.cells || a.cells.length < 2) {
        return { valid: false, reason: "short-arrow", solvedCount: 0, totalCount: puzzle.arrows.length, open0: 0, maxDepth: 0, explosions: 0, solveOrder: [] };
      }
      const head = a.cells[a.cells.length - 1];
      const neck = a.cells[a.cells.length - 2];
      if (head.r - neck.r !== DR[a.dir] || head.c - neck.c !== DC[a.dir]) {
        return { valid: false, reason: "non-collinear-head", solvedCount: 0, totalCount: puzzle.arrows.length, open0: 0, maxDepth: 0, explosions: 0, solveOrder: [] };
      }
    }

    const maxSteps = puzzle.arrows.length + 5;
    for (let s = 0; s < maxSteps; s += 1) {
      if (sim.escapedIds.size === puzzle.arrows.length) break;
      const hint = pickSmartHintArrow(sim);
      if (hint.arrowId === null) {
        return {
          valid: false,
          reason: "deadlock",
          solvedCount: sim.escapedIds.size,
          totalCount: puzzle.arrows.length,
          open0: initialGraph.openIds.length,
          maxDepth: initialGraph.maxDepth,
          explosions,
          solveOrder,
        };
      }
      const res = applyArrowEscape(sim, hint.arrowId);
      if (!res.ok) {
        return {
          valid: false,
          reason: "escape-failed",
          solvedCount: sim.escapedIds.size,
          totalCount: puzzle.arrows.length,
          open0: initialGraph.openIds.length,
          maxDepth: initialGraph.maxDepth,
          explosions,
          solveOrder,
        };
      }
      solveOrder.push(hint.arrowId);
      explosions += res.explodedBombs.length;
    }

    const solvedAll = sim.escapedIds.size === puzzle.arrows.length;
    return {
      valid: solvedAll && explosions === 0,
      reason: !solvedAll ? "incomplete" : explosions > 0 ? "bomb-exploded" : "ok",
      solvedCount: sim.escapedIds.size,
      totalCount: puzzle.arrows.length,
      open0: initialGraph.openIds.length,
      maxDepth: initialGraph.maxDepth,
      explosions,
      solveOrder,
    };
  }

  return {
    DIRS,
    DIR_LIST,
    DR,
    DC,
    PALETTE_SIZE,
    SHAPES,
    getTodayKey,
    createRng,
    buildShapeMask,
    getLevelConfig,
    getDailyConfig,
    getZenConfig,
    generatePuzzle,
    createRuntimeState,
    getArrowBlockingInfo,
    computeDependencyGraph,
    applyArrowEscape,
    pickSmartHintArrow,
    validatePuzzle,
    getEscapeRayCells,
  };
});
