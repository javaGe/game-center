/* ============================================================
   广东麻将 — 高精度矢量麻将牌面（SVG）与 3D 立体 DOM 渲染器
   全套 34 张（一万~九万、一筒~九筒、一条~九条、东南西北中发白）
   ============================================================ */

(function (global) {
  "use strict";

  const CN_NUM = ["", "一", "二", "三", "四", "五", "六", "七", "八", "九"];
  const HONOR_CHAR = ["東", "南", "西", "北", "中", "發", "白"];

  const SVG_CACHE = new Array(34);

  function dotSvg(cx, cy, r, color) {
    const ring = color === "red" ? "#d92638" : color === "blue" ? "#1b4f9c" : "#12804a";
    const inner = color === "red" ? "#ff9b9b" : color === "blue" ? "#8ac0ff" : "#7be6b1";
    return `
      <g>
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="${ring}"/>
        <circle cx="${cx}" cy="${cy}" r="${(r * 0.66).toFixed(2)}" fill="#fffdf7"/>
        <circle cx="${cx}" cy="${cy}" r="${(r * 0.44).toFixed(2)}" fill="${ring}"/>
        <circle cx="${(cx - r * 0.16).toFixed(2)}" cy="${(cy - r * 0.16).toFixed(2)}" r="${(r * 0.16).toFixed(2)}" fill="${inner}"/>
      </g>
    `;
  }

  function bambooSvg(x, y, h, color, angle) {
    const fill = color === "red" ? "#d62839" : color === "blue" ? "#1c539e" : "#13854c";
    const hi = color === "red" ? "#ff9ea8" : color === "blue" ? "#9bc7ff" : "#8ef0be";
    const w = 8.4;
    const rx = x - w / 2;
    const midY = y + h / 2;
    const transform = angle ? ` transform="rotate(${angle} ${x} ${midY})"` : "";
    return `
      <g${transform}>
        <rect x="${rx}" y="${y}" width="${w}" height="${h}" rx="4" fill="${fill}"/>
        <rect x="${rx + 1.4}" y="${y + 2}" width="2.1" height="${h - 4}" rx="1" fill="${hi}" opacity="0.65"/>
        <line x1="${rx - 0.6}" y1="${midY}" x2="${rx + w + 0.6}" y2="${midY}" stroke="#fffdf7" stroke-width="1.8"/>
        <circle cx="${x}" cy="${y + 3.2}" r="1.4" fill="#fffdf7" opacity="0.85"/>
        <circle cx="${x}" cy="${y + h - 3.2}" r="1.4" fill="#fffdf7" opacity="0.85"/>
      </g>
    `;
  }

  function buildWanSvg(rank) {
    const topColor = "#1d2a44";
    const botColor = "#cc2031";
    return `<svg viewBox="0 0 60 80" class="mj-svg" aria-hidden="true">
      <text x="30" y="33" text-anchor="middle" font-size="27" font-weight="900" fill="${topColor}" font-family="'Kaiti SC','STKaiti','KaiTi','Songti SC','SimSun',serif">${CN_NUM[rank]}</text>
      <text x="30" y="67" text-anchor="middle" font-size="30" font-weight="900" fill="${botColor}" font-family="'Kaiti SC','STKaiti','KaiTi','Songti SC','SimSun',serif">萬</text>
    </svg>`;
  }

  function buildTongSvg(rank) {
    if (rank === 1) {
      let petals = "";
      for (let i = 0; i < 8; i++) {
        const rad = (i * Math.PI) / 4;
        const px = 30 + Math.cos(rad) * 14.5;
        const py = 40 + Math.sin(rad) * 14.5;
        petals += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="3.4" fill="${i % 2 === 0 ? "#14824b" : "#1b4f9c"}"/>`;
      }
      return `<svg viewBox="0 0 60 80" class="mj-svg" aria-hidden="true">
        <circle cx="30" cy="40" r="22" fill="#14824b"/>
        <circle cx="30" cy="40" r="19" fill="#fffdf7"/>
        ${petals}
        <circle cx="30" cy="40" r="10.5" fill="#d92638"/>
        <circle cx="30" cy="40" r="6.2" fill="#fffdf7"/>
        <circle cx="30" cy="40" r="3.6" fill="#d92638"/>
      </svg>`;
    }

    const layouts = {
      2: [[30, 23, 10.2, "green"], [30, 57, 10.2, "blue"]],
      3: [[17, 18, 8.6, "blue"], [30, 40, 8.6, "red"], [43, 62, 8.6, "green"]],
      4: [[18, 22, 9.2, "blue"], [42, 22, 9.2, "green"], [18, 58, 9.2, "green"], [42, 58, 9.2, "blue"]],
      5: [[17, 19, 8.2, "blue"], [43, 19, 8.2, "green"], [30, 40, 8.4, "red"], [17, 61, 8.2, "green"], [43, 61, 8.2, "blue"]],
      6: [
        [19, 17, 7.6, "green"], [41, 17, 7.6, "green"],
        [19, 43, 7.6, "red"], [41, 43, 7.6, "red"],
        [19, 62, 7.6, "red"], [41, 62, 7.6, "red"],
      ],
      7: [
        [14, 16, 6.6, "green"], [30, 21, 6.6, "green"], [46, 26, 6.6, "green"],
        [19, 45, 7.3, "red"], [41, 45, 7.3, "red"],
        [19, 63, 7.3, "red"], [41, 63, 7.3, "red"],
      ],
      8: [
        [19, 14, 6.9, "blue"], [41, 14, 6.9, "blue"],
        [19, 31.5, 6.9, "blue"], [41, 31.5, 6.9, "blue"],
        [19, 49, 6.9, "blue"], [41, 49, 6.9, "blue"],
        [19, 66.5, 6.9, "blue"], [41, 66.5, 6.9, "blue"],
      ],
      9: [
        [14, 17, 6.7, "blue"], [30, 17, 6.7, "blue"], [46, 17, 6.7, "blue"],
        [14, 40, 6.7, "red"], [30, 40, 6.7, "red"], [46, 40, 6.7, "red"],
        [14, 63, 6.7, "green"], [30, 63, 6.7, "green"], [46, 63, 6.7, "green"],
      ],
    };
    const dots = (layouts[rank] || []).map(([x, y, r, c]) => dotSvg(x, y, r, c)).join("");
    return `<svg viewBox="0 0 60 80" class="mj-svg" aria-hidden="true">${dots}</svg>`;
  }

  function buildTiaoSvg(rank) {
    if (rank === 1) {
      return `<svg viewBox="0 0 60 80" class="mj-svg" aria-hidden="true">
        <path d="M31 12c4 0 8 4 7 9-1 4-4 6-3 10 2 5 11 7 12 16 1 9-6 17-16 19-10 1-17-5-17-14 0-6 4-10 8-14 3-3 3-8 1-12-2-4 2-14 8-14Z" fill="#12824b"/>
        <path d="M29 14c3-5 9-4 10 0-3 1-5 2-7 4Z" fill="#d92638"/>
        <circle cx="33" cy="21" r="2.2" fill="#fffdf7"/>
        <circle cx="33.6" cy="21" r="1.1" fill="#142038"/>
        <polygon points="39,22 47,24 39,27" fill="#f09c1f"/>
        <path d="M22 44c5-4 12-4 17 0-2 7-7 12-13 13-3-3-5-8-4-13Z" fill="#d92638"/>
        <path d="M16 58c4 4 10 7 16 7 6 0 11-3 14-7" fill="none" stroke="#1b4f9c" stroke-width="3" stroke-linecap="round"/>
        <path d="M26 65l-3 7M35 65l3 7" stroke="#c97b12" stroke-width="2.6" stroke-linecap="round"/>
      </svg>`;
    }

    let sticks = "";
    if (rank === 2) {
      sticks = bambooSvg(30, 12, 24, "blue") + bambooSvg(30, 44, 24, "green");
    } else if (rank === 3) {
      sticks = bambooSvg(30, 12, 24, "blue") + bambooSvg(18, 44, 24, "green") + bambooSvg(42, 44, 24, "green");
    } else if (rank === 4) {
      sticks =
        bambooSvg(19, 12, 24, "blue") + bambooSvg(41, 12, 24, "green") +
        bambooSvg(19, 44, 24, "green") + bambooSvg(41, 44, 24, "blue");
    } else if (rank === 5) {
      sticks =
        bambooSvg(15, 12, 23, "green") + bambooSvg(45, 12, 23, "blue") +
        bambooSvg(30, 28, 24, "red") +
        bambooSvg(15, 45, 23, "blue") + bambooSvg(45, 45, 23, "green");
    } else if (rank === 6) {
      sticks =
        bambooSvg(15, 12, 24, "green") + bambooSvg(30, 12, 24, "green") + bambooSvg(45, 12, 24, "green") +
        bambooSvg(15, 44, 24, "blue") + bambooSvg(30, 44, 24, "blue") + bambooSvg(45, 44, 24, "blue");
    } else if (rank === 7) {
      sticks =
        bambooSvg(30, 8, 19, "red") +
        bambooSvg(15, 31, 19, "green") + bambooSvg(30, 31, 19, "blue") + bambooSvg(45, 31, 19, "green") +
        bambooSvg(15, 54, 19, "green") + bambooSvg(30, 54, 19, "blue") + bambooSvg(45, 54, 19, "green");
    } else if (rank === 8) {
      sticks =
        bambooSvg(14, 10, 24, "green") + bambooSvg(46, 10, 24, "green") +
        bambooSvg(24, 13, 21, "green", -24) + bambooSvg(36, 13, 21, "green", 24) +
        bambooSvg(14, 46, 24, "blue") + bambooSvg(46, 46, 24, "blue") +
        bambooSvg(24, 46, 21, "blue", 24) + bambooSvg(36, 46, 21, "blue", -24);
    } else if (rank === 9) {
      sticks =
        bambooSvg(14, 9, 18, "red") + bambooSvg(30, 9, 18, "blue") + bambooSvg(46, 9, 18, "green") +
        bambooSvg(14, 31, 18, "red") + bambooSvg(30, 31, 18, "blue") + bambooSvg(46, 31, 18, "green") +
        bambooSvg(14, 53, 18, "red") + bambooSvg(30, 53, 18, "blue") + bambooSvg(46, 53, 18, "green");
    }
    return `<svg viewBox="0 0 60 80" class="mj-svg" aria-hidden="true">${sticks}</svg>`;
  }

  function buildHonorSvg(idx) {
    if (idx === 6) {
      return `<svg viewBox="0 0 60 80" class="mj-svg" aria-hidden="true">
        <rect x="10" y="11" width="40" height="58" rx="5" fill="none" stroke="#1d55a6" stroke-width="4"/>
        <rect x="16" y="17" width="28" height="46" rx="2.5" fill="none" stroke="#1d55a6" stroke-width="1.8" stroke-dasharray="5 2.5"/>
        <rect x="21" y="23" width="18" height="34" rx="2" fill="rgba(29,85,166,0.06)"/>
      </svg>`;
    }
    const ch = HONOR_CHAR[idx];
    const color = idx === 4 ? "#d41e30" : idx === 5 ? "#0f8246" : "#1b2a46";
    const size = idx === 4 || idx === 5 ? 42 : 40;
    return `<svg viewBox="0 0 60 80" class="mj-svg" aria-hidden="true">
      <text x="30" y="54" text-anchor="middle" font-size="${size}" font-weight="900" fill="${color}" font-family="'Kaiti SC','STKaiti','KaiTi','Songti SC','SimSun',serif">${ch}</text>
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
      badges += `<span class="mj-latest-arrow" aria-hidden="true">▼</span>`;
    }
    el.innerHTML = `<span class="mj-face">${getTileSvg(tileId)}</span>${badges}`;
    return el;
  }

  global.GDMJ_TILES = {
    getTileSvg,
    createTileEl,
  };
})(typeof window !== "undefined" ? window : globalThis);
