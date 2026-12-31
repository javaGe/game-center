/* ============================================================
   广东麻将 — 高精度矢量麻将牌面（SVG）与 3D 立体 DOM 渲染器
   参考腾讯《欢乐麻将》大牌面高对比度风格（全套 34 张）
   ============================================================ */

(function (global) {
  "use strict";

  const CN_NUM = ["", "一", "二", "三", "四", "五", "六", "七", "八", "九"];
  const HONOR_CHAR = ["東", "南", "西", "北", "中", "發", "白"];

  const SVG_CACHE = new Array(34);

  function dotSvg(cx, cy, r, color) {
    const outer = color === "red" ? "#b91c24" : color === "blue" ? "#13293d" : "#135e2d";
    const mid = color === "red" ? "#dc2626" : color === "blue" ? "#1b4d7e" : "#1c803b";
    const core = color === "red" ? "#b91c24" : color === "blue" ? "#13293d" : "#135e2d";
    return `
      <g>
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="${outer}"/>
        <circle cx="${cx}" cy="${cy}" r="${(r * 0.77).toFixed(2)}" fill="#ffffff"/>
        <circle cx="${cx}" cy="${cy}" r="${(r * 0.62).toFixed(2)}" fill="${mid}"/>
        <circle cx="${cx}" cy="${cy}" r="${(r * 0.36).toFixed(2)}" fill="#ffffff"/>
        <circle cx="${cx}" cy="${cy}" r="${(r * 0.21).toFixed(2)}" fill="${core}"/>
      </g>
    `;
  }

  function bambooSvg(x, y, h, color, angle) {
    const fill = color === "red" ? "#c42026" : color === "blue" ? "#184b85" : "#1b782c";
    const stroke = color === "red" ? "#7e1217" : color === "blue" ? "#0e2d52" : "#0e4b1a";
    const hi = color === "red" ? "#ff9a9e" : color === "blue" ? "#9bc8ff" : "#96e8a6";
    const hw = 4.6;
    const waist = 3.1;
    const cy = y + h / 2;
    const topY = y;
    const botY = y + h;
    const d = [
      `M ${(x - hw * 0.75).toFixed(1)} ${(topY + 1).toFixed(1)}`,
      `Q ${x.toFixed(1)} ${(topY - 1.2).toFixed(1)} ${(x + hw * 0.75).toFixed(1)} ${(topY + 1).toFixed(1)}`,
      `Q ${(x + hw).toFixed(1)} ${(topY + h * 0.18).toFixed(1)} ${(x + waist).toFixed(1)} ${cy.toFixed(1)}`,
      `Q ${(x + hw).toFixed(1)} ${(botY - h * 0.18).toFixed(1)} ${(x + hw * 0.75).toFixed(1)} ${(botY - 1).toFixed(1)}`,
      `Q ${x.toFixed(1)} ${(botY + 1.2).toFixed(1)} ${(x - hw * 0.75).toFixed(1)} ${(botY - 1).toFixed(1)}`,
      `Q ${(x - hw).toFixed(1)} ${(botY - h * 0.18).toFixed(1)} ${(x - waist).toFixed(1)} ${cy.toFixed(1)}`,
      `Q ${(x - hw).toFixed(1)} ${(topY + h * 0.18).toFixed(1)} ${(x - hw * 0.75).toFixed(1)} ${(topY + 1).toFixed(1)} Z`,
    ].join(" ");
    const transform = angle ? ` transform="rotate(${angle} ${x} ${cy})"` : "";
    return `
      <g${transform}>
        <path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="0.9"/>
        <line x1="${x.toFixed(1)}" y1="${(topY + 3.2).toFixed(1)}" x2="${x.toFixed(1)}" y2="${(cy - 2.2).toFixed(1)}" stroke="${hi}" stroke-width="1.6" stroke-linecap="round" opacity="0.85"/>
        <line x1="${x.toFixed(1)}" y1="${(cy + 2.2).toFixed(1)}" x2="${x.toFixed(1)}" y2="${(botY - 3.2).toFixed(1)}" stroke="${hi}" stroke-width="1.6" stroke-linecap="round" opacity="0.85"/>
        <line x1="${(x - hw * 0.85).toFixed(1)}" y1="${(cy - 1.1).toFixed(1)}" x2="${(x + hw * 0.85).toFixed(1)}" y2="${(cy - 1.1).toFixed(1)}" stroke="#ffffff" stroke-width="1.5"/>
        <line x1="${(x - hw * 0.85).toFixed(1)}" y1="${(cy + 1.1).toFixed(1)}" x2="${(x + hw * 0.85).toFixed(1)}" y2="${(cy + 1.1).toFixed(1)}" stroke="#ffffff" stroke-width="1.2" opacity="0.85"/>
      </g>
    `;
  }

  function buildWanSvg(rank) {
    const topColor = "#152030";
    const botColor = "#c81c28";
    return `<svg viewBox="0 0 60 80" class="mj-svg" aria-hidden="true">
      <text x="30" y="32" text-anchor="middle" font-size="31" font-weight="900" fill="${topColor}" font-family="'Kaiti SC','STKaiti','KaiTi','Songti SC','SimSun',serif">${CN_NUM[rank]}</text>
      <text x="30" y="71" text-anchor="middle" font-size="35" font-weight="900" fill="${botColor}" font-family="'Kaiti SC','STKaiti','KaiTi','Songti SC','SimSun',serif">萬</text>
    </svg>`;
  }

  function buildTongSvg(rank) {
    if (rank === 1) {
      let petals = "";
      for (let i = 0; i < 8; i++) {
        const rad = (i * Math.PI) / 4;
        const px = 30 + Math.cos(rad) * 16.5;
        const py = 40 + Math.sin(rad) * 16.5;
        petals += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.1" fill="${i % 2 === 0 ? "#167a36" : "#163f6b"}"/>`;
      }
      return `<svg viewBox="0 0 60 80" class="mj-svg" aria-hidden="true">
        <circle cx="30" cy="40" r="25" fill="#145c2b"/>
        <circle cx="30" cy="40" r="22" fill="#ffffff"/>
        <circle cx="30" cy="40" r="20.4" fill="none" stroke="#1b7d3b" stroke-width="1.4" stroke-dasharray="3.2 2.2"/>
        ${petals}
        <circle cx="30" cy="40" r="11.5" fill="#c92026"/>
        <circle cx="30" cy="40" r="7.2" fill="#ffffff"/>
        <circle cx="30" cy="40" r="4.4" fill="#c92026"/>
      </svg>`;
    }

    const layouts = {
      2: [[30, 22, 12.2, "green"], [30, 58, 12.2, "blue"]],
      3: [[16, 17, 9.8, "green"], [30, 40, 9.8, "red"], [44, 63, 9.8, "blue"]],
      4: [[17.5, 22, 10.4, "blue"], [42.5, 22, 10.4, "green"], [17.5, 58, 10.4, "green"], [42.5, 58, 10.4, "blue"]],
      5: [[16, 18, 9.2, "blue"], [44, 18, 9.2, "green"], [30, 40, 9.6, "red"], [16, 62, 9.2, "green"], [44, 62, 9.2, "blue"]],
      6: [
        [18, 16, 8.8, "green"], [42, 16, 8.8, "green"],
        [18, 43, 8.8, "red"], [42, 43, 8.8, "red"],
        [18, 64, 8.8, "red"], [42, 64, 8.8, "red"],
      ],
      7: [
        [13.5, 14.5, 7.6, "green"], [30, 21, 7.6, "green"], [46.5, 27.5, 7.6, "green"],
        [18.5, 46, 8.4, "red"], [41.5, 46, 8.4, "red"],
        [18.5, 65, 8.4, "red"], [41.5, 65, 8.4, "red"],
      ],
      8: [
        [18.5, 13, 7.9, "blue"], [41.5, 13, 7.9, "blue"],
        [18.5, 31, 7.9, "blue"], [41.5, 31, 7.9, "blue"],
        [18.5, 49, 7.9, "blue"], [41.5, 49, 7.9, "blue"],
        [18.5, 67, 7.9, "blue"], [41.5, 67, 7.9, "blue"],
      ],
      9: [
        [12.5, 16, 7.7, "blue"], [30, 16, 7.7, "blue"], [47.5, 16, 7.7, "blue"],
        [12.5, 40, 7.7, "red"], [30, 40, 7.7, "red"], [47.5, 40, 7.7, "red"],
        [12.5, 64, 7.7, "green"], [30, 64, 7.7, "green"], [47.5, 64, 7.7, "green"],
      ],
    };
    const dots = (layouts[rank] || []).map(([x, y, r, c]) => dotSvg(x, y, r, c)).join("");
    return `<svg viewBox="0 0 60 80" class="mj-svg" aria-hidden="true">${dots}</svg>`;
  }

  function buildTiaoSvg(rank) {
    if (rank === 1) {
      return `<svg viewBox="0 0 60 80" class="mj-svg" aria-hidden="true">
        <path d="M31 9c5 0 9 5 8 10-1 4-4 7-3 11 2 5 12 8 13 18 1 10-7 18-18 20-11 1-19-5-19-15 0-7 5-11 9-15 3-3 3-9 1-13-2-5 2-16 9-16Z" fill="#197b32" stroke="#0d4a1d" stroke-width="1.2"/>
        <path d="M28 11c4-6 11-4 12 0-4 1-6 2-8 5Z" fill="#c9222b"/>
        <circle cx="34" cy="19" r="2.6" fill="#ffffff"/>
        <circle cx="34.7" cy="19" r="1.3" fill="#142038"/>
        <polygon points="40,20 50,23 40,26" fill="#eb8f14"/>
        <path d="M20 44c6-5 14-5 20 0-2 8-8 14-15 15-4-4-6-9-5-15Z" fill="#c9222b"/>
        <path d="M14 60c5 5 11 8 18 8 7 0 12-3 16-8" fill="none" stroke="#184b85" stroke-width="3.4" stroke-linecap="round"/>
        <path d="M25 67l-4 8M36 67l4 8" stroke="#c97b12" stroke-width="3" stroke-linecap="round"/>
      </svg>`;
    }

    if (rank === 8) {
      return `<svg viewBox="0 0 60 80" class="mj-svg" aria-hidden="true">
        <path d="M12 12 L12 36 M12 14 L30 34 L48 14 M48 12 L48 36" fill="none" stroke="#1b782c" stroke-width="6.8" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M12 12 L12 36 M12 14 L30 34 L48 14 M48 12 L48 36" fill="none" stroke="#a6f0b8" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" opacity="0.75"/>
        <path d="M12 68 L12 44 M12 66 L30 46 L48 66 M48 68 L48 44" fill="none" stroke="#1b782c" stroke-width="6.8" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M12 68 L12 44 M12 66 L30 46 L48 66 M48 68 L48 44" fill="none" stroke="#a6f0b8" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" opacity="0.75"/>
      </svg>`;
    }

    let sticks = "";
    if (rank === 2) {
      sticks = bambooSvg(30, 9, 28, "green") + bambooSvg(30, 43, 28, "green");
    } else if (rank === 3) {
      sticks = bambooSvg(30, 9, 28, "green") + bambooSvg(16, 43, 28, "green") + bambooSvg(44, 43, 28, "green");
    } else if (rank === 4) {
      sticks =
        bambooSvg(17, 9, 28, "green") + bambooSvg(43, 9, 28, "green") +
        bambooSvg(17, 43, 28, "green") + bambooSvg(43, 43, 28, "green");
    } else if (rank === 5) {
      sticks =
        bambooSvg(14, 9, 27, "green") + bambooSvg(46, 9, 27, "green") +
        bambooSvg(30, 26, 28, "red") +
        bambooSvg(14, 44, 27, "green") + bambooSvg(46, 44, 27, "green");
    } else if (rank === 6) {
      sticks =
        bambooSvg(14, 9, 28, "green") + bambooSvg(30, 9, 28, "green") + bambooSvg(46, 9, 28, "green") +
        bambooSvg(14, 43, 28, "green") + bambooSvg(30, 43, 28, "green") + bambooSvg(46, 43, 28, "green");
    } else if (rank === 7) {
      sticks =
        bambooSvg(30, 6, 21, "red") +
        bambooSvg(14, 30, 21, "green") + bambooSvg(30, 30, 21, "green") + bambooSvg(46, 30, 21, "green") +
        bambooSvg(14, 54, 21, "green") + bambooSvg(30, 54, 21, "green") + bambooSvg(46, 54, 21, "green");
    } else if (rank === 9) {
      sticks =
        bambooSvg(14, 6, 21, "green") + bambooSvg(30, 6, 21, "red") + bambooSvg(46, 6, 21, "green") +
        bambooSvg(14, 30, 21, "green") + bambooSvg(30, 30, 21, "red") + bambooSvg(46, 30, 21, "green") +
        bambooSvg(14, 54, 21, "green") + bambooSvg(30, 54, 21, "red") + bambooSvg(46, 54, 21, "green");
    }
    return `<svg viewBox="0 0 60 80" class="mj-svg" aria-hidden="true">${sticks}</svg>`;
  }

  function buildHonorSvg(idx) {
    if (idx === 6) {
      return `<svg viewBox="0 0 60 80" class="mj-svg" aria-hidden="true">
        <rect x="8" y="9" width="44" height="62" rx="5" fill="none" stroke="#194e96" stroke-width="4.4"/>
        <rect x="15" y="16" width="30" height="48" rx="2.5" fill="none" stroke="#194e96" stroke-width="2" stroke-dasharray="6 2.5"/>
        <rect x="20" y="22" width="20" height="36" rx="2" fill="rgba(25,78,150,0.07)"/>
      </svg>`;
    }
    const ch = HONOR_CHAR[idx];
    const color = idx === 4 ? "#cc1b26" : idx === 5 ? "#137a36" : "#141e2b";
    const size = idx === 4 || idx === 5 ? 48 : 46;
    return `<svg viewBox="0 0 60 80" class="mj-svg" aria-hidden="true">
      <text x="30" y="57" text-anchor="middle" font-size="${size}" font-weight="900" fill="${color}" font-family="'Kaiti SC','STKaiti','KaiTi','Songti SC','SimSun',serif">${ch}</text>
    </svg>`;
  }

  function getTileSvg(tileId) {
    if (tileId < 0 || tileId > 33) return "";
    if (SVG_CACHE[tileId]) return SVG_CACHE[tileId];
    let svg = "";
    if (tileId < 9) svg = buildWanSvg(tileId + 1);
    else if (tileId < 18) svg = buildTongSvg(tileId - 8);
    else if (tileId < 27) svg = buildTiaoSvg(tileId - 17);
    else svg = buildHonorSvg(tileId - 27);
    SVG_CACHE[tileId] = svg;
    return svg;
  }

  function createTileEl(tileId, opts) {
    const o = opts || {};
    const el = document.createElement(o.clickable ? "button" : "div");
    if (o.clickable) el.type = "button";
    let cls = "mj-tile";
    if (o.size) cls += ` mj-${o.size}`;
    if (o.back) cls += " is-back";
    if (o.isGhost) cls += " is-ghost";
    if (o.selected) cls += " is-selected";
    if (o.justDrawn) cls += " is-drawn";
    if (o.latest) cls += " is-latest";
    if (o.disabled) cls += " is-disabled";
    if (o.winTile) cls += " is-win-tile";
    el.className = cls;
    if (tileId != null && tileId >= 0) el.dataset.tileId = String(tileId);
    if (o.uid != null) el.dataset.uid = String(o.uid);

    if (o.back) {
      el.innerHTML = `<span class="mj-back-shell"></span>`;
      return el;
    }

    let badges = "";
    if (o.isGhost) {
      badges += `<span class="mj-ghost-tag">鬼</span>`;
    }
    if (o.isTing) {
      badges += `<span class="mj-ting-dot" title="打出此牌可听牌">听</span>`;
    }
    if (o.latest) {
      badges += `<span class="mj-latest-arrow" aria-hidden="true"><svg viewBox="0 0 24 28" class="latest-pin-svg"><path d="M12 27 4 12a8 8 0 1 1 16 0Z" fill="#ff7b1c" stroke="#fff3c4" stroke-width="2"/><circle cx="12" cy="10" r="3" fill="#fff4cc"/></svg></span>`;
    }
    el.innerHTML = `<span class="mj-face">${getTileSvg(tileId)}</span>${badges}`;
    return el;
  }

  global.GDMJ_TILES = {
    getTileSvg,
    createTileEl,
  };
})(typeof window !== "undefined" ? window : globalThis);
