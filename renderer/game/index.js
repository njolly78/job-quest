/*!
 * Job Quest game engine (window.JQGame)
 * GENERATED FILE - edit renderer/game/src/*.js and run `node renderer/game/build.js`.
 * Parts: 00-core.js, 01-font.js, 10-audio.js, 20-heroes.js, 21-monsters.js, 22-props.js, 23-sprites2.js, 30-biomes.js, 31-layers.js, 40-plan.js, 41-maps.js, 50-entities.js, 55-bosses.js, 56-hazards.js, 57-gear.js, 58-economy.js, 60-world.js, 62-death.js, 63-training.js, 65-map.js, 66-town.js, 70-render.js, 75-results.js, 76-settings.js, 77-scene.js, 78-window.js, 80-api.js
 */
(function () {
'use strict';

// ---------------------------------------------------------------- 00-core.js
/* ==========================================================================
 * 00-core.js \u2014 constants, seeded RNG, hashing, canvas helpers
 * ======================================================================== */

const W = 320, H = 180;          // internal resolution
const TILE = 16;                 // tile size in px
// the world's height in tiles: 14, or as tall as the level's map is drawn (41-maps.js; user 2026-12-23: "We can add more
// verticality to make it more of a platformer too"). Set as a level is entered (setWorldRows).
const BASE_ROWS = 14;
let ROWS = BASE_ROWS;
let WORLD_H = ROWS * TILE;       // 224 px
function setWorldRows(n) { ROWS = n || BASE_ROWS; WORLD_H = ROWS * TILE; }
const STEP_MS = 1000 / 60;       // fixed update step

const CLASS_IDS = ['knight', 'ranger', 'rogue', 'wizard', 'monk'];
const BIOME_IDS = ['forest', 'caves', 'desert', 'snow', 'swamp', 'sky', 'autumn'];
const MODIFIER_IDS = ['night', 'rain', 'wind', 'movers', 'lowgrav'];
const MILESTONES = ['applied', 'response', 'interview', 'offer', 'rejected'];
const BOSS_BY_ROUND = ['imp', 'hydra', 'golem', 'dragon', 'lich'];

/* --- physics (px per frame at 60 updates/s) ---------------------------------
 * Jump apex with g=0.3, v0=5.9 (semi-implicit Euler) is ~55 px (3.4 tiles).
 * Slowest class (knight, 1.4 px/f) covers ~55 px horizontally on a flat jump
 * and ~46 px when landing one tile higher. A 2-tile pit needs only
 * 32 - hitbox(10) = 22 px of air travel, so every pit is clearable, even
 * against a wind gust (-0.35 px/f => ~38 px). See verifyJumpPhysics().
 * lowGrav is the Reorg Warlock's gravity spell (SPEC 7.8): ~1.4x jump height.
 * Level reachability never relies on it.                                    */
const PHYS = {
  g: 0.3, maxFall: 5.5, jumpV: 5.9, dblJumpV: 5.3,
  accel: 0.4, airAccel: 0.3, friction: 0.35,
  coyote: 6, buffer: 7, lowGrav: 0.72, lowFall: 0.85, windPush: 0.35,
  dropFrames: 12,
};

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashStr(str) {
  let h = 2166136261 >>> 0;
  str = String(str == null ? '' : str);
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return h >>> 0;
}

function makeRng(seed) {
  const r = mulberry32(seed >>> 0);
  return {
    next: r,
    range(a, b) { return a + (b - a) * r(); },
    int(a, b) { return a + Math.floor(r() * (b - a + 1)); },
    pick(arr) { return arr[Math.floor(r() * arr.length)]; },
    chance(p) { return r() < p; },
    weighted(entries) { // [[value, weight], ...]
      let tot = 0; for (const e of entries) tot += e[1];
      let x = r() * tot;
      for (const e of entries) { x -= e[1]; if (x <= 0) return e[0]; }
      return entries[entries.length - 1][0];
    },
  };
}

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const sign = (v) => (v < 0 ? -1 : v > 0 ? 1 : 0);
const rectsOverlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0);
  return c;
}

function ctx2d(c) {
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  return g;
}

function hexToRgb(hex) {
  hex = hex.replace('#', '');
  if (hex.length === 3) hex = hex.split('').map((c) => c + c).join('');
  const n = parseInt(hex, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHex(r, g, b) {
  return '#' + [r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
}
/** Lighten (amt > 0) or darken (amt < 0) a hex colour. amt in -1..1 */
function shade(hex, amt) {
  const [r, g, b] = hexToRgb(hex);
  if (amt >= 0) return rgbToHex(r + (255 - r) * amt, g + (255 - g) * amt, b + (255 - b) * amt);
  return rgbToHex(r * (1 + amt), g * (1 + amt), b * (1 + amt));
}
function mix(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return rgbToHex(lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t));
}
function hsl(h, s, l) {
  s /= 100; l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return rgbToHex(255 * f(0), 255 * f(8), 255 * f(4));
}

/** Adds a 1px outline (4-neighbour) around opaque pixels. Returns the same canvas. */
function outlineCanvas(c, color) {
  const g = c.getContext('2d');
  const w = c.width, h = c.height;
  const img = g.getImageData(0, 0, w, h);
  const d = img.data;
  const [or, og, ob] = hexToRgb(color || '#140c1c');
  const solid = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) solid[i] = d[i * 4 + 3] > 40 ? 1 : 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (solid[i]) continue;
      if ((x > 0 && solid[i - 1]) || (x < w - 1 && solid[i + 1]) || (y > 0 && solid[i - w]) || (y < h - 1 && solid[i + w])) {
        d[i * 4] = or; d[i * 4 + 1] = og; d[i * 4 + 2] = ob; d[i * 4 + 3] = 255;
      }
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

function flipCanvas(src) {
  const c = makeCanvas(src.width, src.height);
  const g = ctx2d(c);
  g.translate(src.width, 0); g.scale(-1, 1);
  g.drawImage(src, 0, 0);
  return c;
}

/** Tint copy: every opaque pixel becomes `color` (used for hit flashes). */
function silhouette(src, color) {
  const c = makeCanvas(src.width, src.height);
  const g = ctx2d(c);
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
  return c;
}

/** Pixel painter bound to a 2D context \u2014 used by all code-drawn sprites. */
function painter(g) {
  return {
    g,
    r(x, y, w, h, c) { g.fillStyle = c; g.fillRect(x | 0, y | 0, w | 0, h | 0); },
    p(x, y, c) { g.fillStyle = c; g.fillRect(x | 0, y | 0, 1, 1); },
    disk(cx, cy, rad, c) {
      g.fillStyle = c;
      for (let dy = -rad; dy <= rad; dy++) {
        const w = Math.floor(Math.sqrt(rad * rad - dy * dy) + 0.5);
        g.fillRect((cx - w) | 0, (cy + dy) | 0, w * 2 + 1, 1);
      }
    },
    ellipse(cx, cy, rx, ry, c) {
      g.fillStyle = c;
      for (let dy = -ry; dy <= ry; dy++) {
        const w = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry))) + 0.5);
        g.fillRect((cx - w) | 0, (cy + dy) | 0, w * 2 + 1, 1);
      }
    },
    line(x0, y0, x1, y1, c) {
      g.fillStyle = c;
      x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0;
      const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
      const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
      let err = dx + dy;
      for (let n = 0; n < 400; n++) {
        g.fillRect(x0, y0, 1, 1);
        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * err;
        if (e2 >= dy) { err += dy; x0 += sx; }
        if (e2 <= dx) { err += dx; y0 += sy; }
      }
    },
    tri(x0, y0, x1, y1, x2, y2, c) { // filled triangle via scanlines
      g.fillStyle = c;
      const ys = [y0, y1, y2], minY = Math.floor(Math.min(...ys)), maxY = Math.ceil(Math.max(...ys));
      const edges = [[x0, y0, x1, y1], [x1, y1, x2, y2], [x2, y2, x0, y0]];
      for (let y = minY; y <= maxY; y++) {
        let lo = Infinity, hi = -Infinity;
        for (const [ax, ay, bx, by] of edges) {
          if ((y >= ay && y <= by) || (y >= by && y <= ay)) {
            if (ay === by) { lo = Math.min(lo, ax, bx); hi = Math.max(hi, ax, bx); }
            else { const x = ax + ((y - ay) * (bx - ax)) / (by - ay); lo = Math.min(lo, x); hi = Math.max(hi, x); }
          }
        }
        if (lo <= hi) g.fillRect(Math.round(lo), y, Math.round(hi) - Math.round(lo) + 1, 1);
      }
    },
  };
}

/** 4x4 Bayer matrix for ordered dithering */
const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** Builds a vertically dithered gradient canvas from colour stops [[pos0..1, hex], ...] */
function ditherGradient(w, h, stops) {
  const c = makeCanvas(w, h);
  const g = ctx2d(c);
  const img = g.createImageData(w, h);
  const d = img.data;
  const cols = stops.map((s) => hexToRgb(s[1]));
  // quantise the gradient into the stop colours only, dithering between neighbours
  for (let y = 0; y < h; y++) {
    const t = y / (h - 1);
    let i = 0;
    while (i < stops.length - 2 && t > stops[i + 1][0]) i++;
    const a = stops[i][0], b = stops[i + 1][0];
    const f = clamp((t - a) / Math.max(0.0001, b - a), 0, 1);
    for (let x = 0; x < w; x++) {
      const th = (BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
      const col = f > th ? cols[i + 1] : cols[i];
      const k = (y * w + x) * 4;
      d[k] = col[0]; d[k + 1] = col[1]; d[k + 2] = col[2]; d[k + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

/** Banner colour for a company (stable hash \u2192 curated palette). */
const BANNER_COLORS = ['#d83a3a', '#e8792a', '#e8c02a', '#4caf50', '#2aa889', '#2a8ad8', '#3a5ad8', '#7a4ad8', '#b84ac8', '#d84a8a', '#8a5a3a', '#3a9aa8'];
function bannerColor(company) {
  return BANNER_COLORS[hashStr(String(company || '').toLowerCase().trim()) % BANNER_COLORS.length];
}

function fmtTime(sec) {
  sec = Math.max(0, Math.floor(sec));
  return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
}

// ---------------------------------------------------------------- 01-font.js
/* ==========================================================================
 * 01-font.js \u2014 two bitmap fonts (5x7 "big" and 3x5 "small"), cached text
 * ======================================================================== */

const FONT_BIG = { h: 7, w: 5, space: 3, glyphs: {
  A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14],
  D: [28, 18, 17, 17, 17, 18, 28], E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16],
  G: [14, 17, 16, 23, 17, 17, 15], H: [17, 17, 17, 31, 17, 17, 17], I: [14, 4, 4, 4, 4, 4, 14],
  J: [7, 2, 2, 2, 2, 18, 12], K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17], N: [17, 17, 25, 21, 19, 17, 17], O: [14, 17, 17, 17, 17, 17, 14],
  P: [30, 17, 17, 30, 16, 16, 16], Q: [14, 17, 17, 17, 21, 18, 13], R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4], U: [17, 17, 17, 17, 17, 17, 14],
  V: [17, 17, 17, 17, 17, 10, 4], W: [17, 17, 17, 21, 21, 21, 10], X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 17, 10, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31],
  0: [14, 17, 19, 21, 25, 17, 14], 1: [4, 12, 4, 4, 4, 4, 14], 2: [14, 17, 1, 2, 4, 8, 31],
  3: [31, 2, 4, 2, 1, 17, 14], 4: [2, 6, 10, 18, 31, 2, 2], 5: [31, 16, 30, 1, 1, 17, 14],
  6: [6, 8, 16, 30, 17, 17, 14], 7: [31, 1, 2, 4, 8, 8, 8], 8: [14, 17, 17, 14, 17, 17, 14],
  9: [14, 17, 17, 15, 1, 2, 12],
  '.': [0, 0, 0, 0, 0, 0, 4], ',': [0, 0, 0, 0, 0, 4, 8], '!': [4, 4, 4, 4, 4, 0, 4],
  '?': [14, 17, 1, 2, 4, 0, 4], ':': [0, 0, 4, 0, 0, 4, 0], '-': [0, 0, 0, 14, 0, 0, 0],
  "'": [4, 4, 8, 0, 0, 0, 0], '/': [1, 1, 2, 4, 8, 16, 16], '&': [12, 18, 20, 8, 21, 18, 13],
  '(': [2, 4, 8, 8, 8, 4, 2], ')': [8, 4, 2, 2, 2, 4, 8], '+': [0, 4, 4, 31, 4, 4, 0],
  '%': [24, 25, 2, 4, 8, 19, 3], '$': [4, 15, 20, 14, 5, 30, 4], '#': [10, 10, 31, 10, 31, 10, 10],
  '"': [10, 10, 0, 0, 0, 0, 0], '*': [0, 4, 21, 14, 21, 4, 0], '=': [0, 0, 31, 0, 31, 0, 0],
  '<': [2, 4, 8, 16, 8, 4, 2], '>': [8, 4, 2, 1, 2, 4, 8], '_': [0, 0, 0, 0, 0, 0, 31],
  '[': [14, 8, 8, 8, 8, 8, 14], ']': [14, 2, 2, 2, 2, 2, 14], '|': [4, 4, 4, 4, 4, 4, 4],
  '\u2713': [0, 0, 1, 2, 20, 8, 0], '\u2717': [0, 17, 10, 4, 10, 17, 0], '\u2665': [0, 10, 31, 31, 14, 4, 0],
  '\u00a2': [0, 14, 17, 21, 17, 14, 0], '\u2190': [0, 4, 8, 31, 8, 4, 0], '\u2192': [0, 4, 2, 31, 2, 4, 0],
  '\u2191': [4, 14, 21, 4, 4, 4, 0], '\u2193': [0, 4, 4, 4, 21, 14, 4], '\u2605': [4, 4, 31, 14, 10, 17, 0],
  '\u2026': [0, 0, 0, 0, 0, 0, 21], '\u00b7': [0, 0, 0, 4, 0, 0, 0], '\u2014': [0, 0, 0, 31, 0, 0, 0],
} };

const FONT_SMALL = { h: 5, w: 3, space: 2, glyphs: {
  A: [2, 5, 7, 5, 5], B: [6, 5, 6, 5, 6], C: [3, 4, 4, 4, 3], D: [6, 5, 5, 5, 6], E: [7, 4, 6, 4, 7],
  F: [7, 4, 6, 4, 4], G: [3, 4, 5, 5, 3], H: [5, 5, 7, 5, 5], I: [7, 2, 2, 2, 7], J: [1, 1, 1, 5, 2],
  K: [5, 5, 6, 5, 5], L: [4, 4, 4, 4, 7], M: [5, 7, 7, 5, 5], N: [6, 5, 5, 5, 5], O: [2, 5, 5, 5, 2],
  P: [6, 5, 6, 4, 4], Q: [2, 5, 5, 6, 3], R: [6, 5, 6, 5, 5], S: [3, 4, 2, 1, 6], T: [7, 2, 2, 2, 2],
  U: [5, 5, 5, 5, 7], V: [5, 5, 5, 5, 2], W: [5, 5, 7, 7, 5], X: [5, 5, 2, 5, 5], Y: [5, 5, 2, 2, 2],
  Z: [7, 1, 2, 4, 7],
  0: [7, 5, 5, 5, 7], 1: [2, 6, 2, 2, 7], 2: [6, 1, 2, 4, 7], 3: [6, 1, 2, 1, 6], 4: [5, 5, 7, 1, 1],
  5: [7, 4, 6, 1, 6], 6: [3, 4, 7, 5, 7], 7: [7, 1, 2, 2, 2], 8: [7, 5, 7, 5, 7], 9: [7, 5, 7, 1, 6],
  '.': [0, 0, 0, 0, 2], ',': [0, 0, 0, 2, 4], '!': [2, 2, 2, 0, 2], '?': [6, 1, 2, 0, 2],
  ':': [0, 2, 0, 2, 0], '-': [0, 0, 7, 0, 0], '+': [0, 2, 7, 2, 0], '/': [1, 1, 2, 4, 4],
  "'": [2, 2, 0, 0, 0], '(': [1, 2, 2, 2, 1], ')': [4, 2, 2, 2, 4], '%': [5, 1, 2, 4, 5],
  '$': [3, 6, 2, 3, 6], '&': [2, 5, 2, 5, 3], '#': [5, 7, 5, 7, 5], '*': [0, 5, 2, 5, 0],
  '=': [0, 7, 0, 7, 0], '"': [5, 5, 0, 0, 0], '<': [1, 2, 4, 2, 1], '>': [4, 2, 1, 2, 4],
  '_': [0, 0, 0, 0, 7], '[': [3, 2, 2, 2, 3], ']': [6, 2, 2, 2, 6], '|': [2, 2, 2, 2, 2],
  '\u2713': [0, 1, 5, 2, 0], '\u2717': [0, 5, 2, 5, 0], '\u2665': [0, 5, 7, 7, 2], '\u00a2': [0, 2, 5, 2, 0],
  '\u2190': [2, 4, 7, 4, 2], '\u2192': [2, 1, 7, 1, 2], '\u2191': [2, 7, 2, 2, 2], '\u2193': [2, 2, 2, 7, 2],
  '\u2605': [0, 2, 7, 2, 5], '\u2026': [0, 0, 0, 0, 5], '\u00b7': [0, 0, 2, 0, 0], '\u2014': [0, 0, 7, 0, 0],
} };

/** Normalise text to the glyphs we have (uppercase, accents stripped). */
function normText(str) {
  let s = String(str == null ? '' : str);
  try { s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); } catch (e) { /* old engines */ }
  s = s.replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/\u2013/g, '-');
  return s.toUpperCase();
}

function glyphInfo(font, ch) {
  if (ch === ' ') return null;
  const rows = font.glyphs[ch] || font.glyphs['?'];
  let minC = font.w, maxC = -1;
  for (const row of rows) {
    for (let c = 0; c < font.w; c++) {
      if (row & (1 << (font.w - 1 - c))) { if (c < minC) minC = c; if (c > maxC) maxC = c; }
    }
  }
  if (maxC < 0) return { rows, x0: 0, w: 1 };
  // keep letters/digits at full width so text reads evenly; trim punctuation
  const full = /[A-Z0-9]/.test(ch) && ch !== 'I' && ch !== '1';
  return full ? { rows, x0: 0, w: font.w } : { rows, x0: minC, w: maxC - minC + 1 };
}

function textWidth(str, fontName) {
  const font = fontName === 'big' ? FONT_BIG : FONT_SMALL;
  const s = normText(str);
  let w = 0;
  for (let i = 0; i < s.length; i++) {
    const gi = glyphInfo(font, s[i]);
    w += (gi ? gi.w : font.space) + 1;
  }
  return Math.max(0, w - 1);
}

const textCache = new Map();
function textCanvas(str, fontName, color, outline) {
  const key = fontName + '|' + color + '|' + (outline || '') + '|' + str;
  let c = textCache.get(key);
  if (c) return c;
  const font = fontName === 'big' ? FONT_BIG : FONT_SMALL;
  const s = normText(str);
  const pad = outline ? 1 : 0;
  const tw = textWidth(s, fontName);
  c = makeCanvas(tw + pad * 2, font.h + pad * 2);
  const g = ctx2d(c);
  g.fillStyle = color;
  let x = pad;
  for (let i = 0; i < s.length; i++) {
    const gi = glyphInfo(font, s[i]);
    if (!gi) { x += font.space + 1; continue; }
    for (let r = 0; r < font.h; r++) {
      const row = gi.rows[r];
      for (let cc = 0; cc < gi.w; cc++) {
        if (row & (1 << (font.w - 1 - (cc + gi.x0)))) g.fillRect(x + cc, pad + r, 1, 1);
      }
    }
    x += gi.w + 1;
  }
  if (outline) {
    // 8-neighbour outline for readability over busy backgrounds
    const img = g.getImageData(0, 0, c.width, c.height), d = img.data, w = c.width, h = c.height;
    const on = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) on[i] = d[i * 4 + 3] > 0 ? 1 : 0;
    const [or, og, ob] = hexToRgb(outline);
    for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) {
      const i = y * w + xx; if (on[i]) continue;
      let near = false;
      for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = xx + dx, ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < w && ny < h && on[ny * w + nx]) { near = true; break; }
      }
      if (near) { d[i * 4] = or; d[i * 4 + 1] = og; d[i * 4 + 2] = ob; d[i * 4 + 3] = 255; }
    }
    g.putImageData(img, 0, 0);
  }
  if (textCache.size > 600) textCache.clear();
  textCache.set(key, c);
  return c;
}

/**
 * drawText(g, str, x, y, color, opts)
 * opts: { font:'small'|'big', align:'left'|'center'|'right', outline:'#hex', shadow:'#hex', scale:int }
 * Returns drawn width.
 */
function drawText(g, str, x, y, color, opts) {
  opts = opts || {};
  const font = opts.font || 'small';
  const scale = opts.scale || 1;
  const c = textCanvas(str, font, color || '#ffffff', opts.outline || null);
  const pad = opts.outline ? 1 : 0;
  let dx = x - pad * scale;
  const w = c.width * scale;
  if (opts.align === 'center') dx = Math.round(x - w / 2);
  else if (opts.align === 'right') dx = x - w + pad * scale;
  const dy = y - pad * scale;
  if (opts.shadow) {
    const sc = textCanvas(str, font, opts.shadow, null);
    g.drawImage(sc, (dx + scale + pad * scale) | 0, (dy + scale + pad * scale) | 0, sc.width * scale, sc.height * scale);
  }
  g.drawImage(c, dx | 0, dy | 0, w, c.height * scale);
  return w;
}

/** Word-wrap to a max pixel width; returns lines. */
function wrapText(str, maxW, fontName) {
  const words = String(str).split(/\s+/);
  const lines = [];
  let cur = '';
  for (const wd of words) {
    const t = cur ? cur + ' ' + wd : wd;
    if (textWidth(t, fontName) > maxW && cur) { lines.push(cur); cur = wd; }
    else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}

/** Truncate with an ellipsis to fit maxW. */
function fitText(str, maxW, fontName) {
  str = String(str);
  if (textWidth(str, fontName) <= maxW) return str;
  while (str.length > 1 && textWidth(str + '\u2026', fontName) > maxW) str = str.slice(0, -1);
  return str.trim() + '\u2026';
}

// ---------------------------------------------------------------- 10-audio.js
/* ==========================================================================
 * 10-audio.js \u2014 WebAudio chiptune: pulse/triangle/noise channels,
 * a tiny step sequencer with procedurally composed themes, and SFX.
 * Audio is created only after the first key press / click (unlock()).
 * ======================================================================== */

const Sound = (function () {
  let ac = null, master = null, musicBus = null, sfxBus = null, noiseBuf = null, duck = null, warpF = null, warp = 1;
  const waves = {};
  const st = { muted: false, music: 0.5, sfx: 0.7 };
  let song = null, songId = null, pos = 0, nextT = 0, wanted = null, resumeAfter = null;
  const songCache = {};

  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const warned = new Set();
  function warnOnce(key, err) { if (warned.has(key)) return; warned.add(key); console.warn('[JQGame] audio problem in ' + key, err); }

  function init() {
    if (ac) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try { ac = new AC(); } catch (e) { ac = null; return false; }
    master = ac.createGain();
    master.connect(ac.destination);
    duck = ac.createGain(); duck.connect(master);
    warpF = ac.createBiquadFilter(); warpF.type = 'lowpass'; warpF.frequency.value = 20000; warpF.connect(duck);
    musicBus = ac.createGain(); musicBus.connect(warpF);
    sfxBus = ac.createGain(); sfxBus.connect(master);
    // white noise buffer (1 s)
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // pulse waves with NES-like duty cycles
    for (const [name, duty] of [['p12', 0.125], ['p25', 0.25], ['p50', 0.5]]) {
      const n = 48, re = new Float32Array(n), im = new Float32Array(n);
      for (let k = 1; k < n; k++) {
        re[k] = Math.sin(2 * Math.PI * k * duty) / (k * Math.PI);
        im[k] = (1 - Math.cos(2 * Math.PI * k * duty)) / (k * Math.PI);
      }
      waves[name] = ac.createPeriodicWave(re, im);
    }
    applyVolumes();
    return true;
  }

  function applyVolumes() {
    if (!ac) return;
    const now = ac.currentTime;
    master.gain.setTargetAtTime(st.muted ? 0 : 1, now, 0.02);
    musicBus.gain.setTargetAtTime(clamp(st.music, 0, 1) * 0.55, now, 0.05);
    sfxBus.gain.setTargetAtTime(clamp(st.sfx, 0, 1) * 0.7, now, 0.02);
  }

  function unlock() {
    if (!init()) return;
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    if (wanted && wanted !== songId) startSong(wanted);
  }

  function osc(wave, freq, t, dur, vol, bus, o) {
    o = o || {};
    const n = ac.createOscillator();
    if (waves[wave]) n.setPeriodicWave(waves[wave]); else n.type = wave;
    n.frequency.setValueAtTime(freq, t);
    if (o.slide) n.frequency.exponentialRampToValueAtTime(Math.max(20, o.slide), t + (o.slideT || dur));
    if (o.vib) {
      const l = ac.createOscillator(), lg = ac.createGain();
      l.frequency.value = o.vibRate || 7; lg.gain.value = freq * o.vib;
      l.connect(lg).connect(n.frequency); l.start(t); l.stop(t + dur + 0.05);
    }
    const gn = ac.createGain();
    const a = o.attack != null ? o.attack : 0.004;
    gn.gain.setValueAtTime(0.0001, t);
    gn.gain.linearRampToValueAtTime(vol, t + a);
    if (o.sustain) gn.gain.setValueAtTime(vol * o.sustain, t + dur * 0.5);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(gn).connect(bus);
    n.start(t); n.stop(t + dur + 0.03);
  }

  function noise(t, dur, vol, bus, o) {
    o = o || {};
    const s = ac.createBufferSource();
    s.buffer = noiseBuf; s.loop = true;
    s.playbackRate.value = o.rate || 1;
    let node = s;
    if (o.filter) {
      const f = ac.createBiquadFilter();
      f.type = o.filter; f.frequency.setValueAtTime(o.freq || 1000, t);
      if (o.sweep) f.frequency.exponentialRampToValueAtTime(o.sweep, t + dur);
      f.Q.value = o.q || 1;
      node.connect(f); node = f;
    }
    const gn = ac.createGain();
    gn.gain.setValueAtTime(vol, t);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    node.connect(gn).connect(bus);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.03);
  }

  /* ---------------- SFX ---------------- */
  const SFX = {
    jump(t, b) { osc('p25', 280, t, 0.14, 0.22, b, { slide: 620, slideT: 0.1 }); },
    djump(t, b) { osc('p25', 420, t, 0.12, 0.2, b, { slide: 980, slideT: 0.08 }); noise(t, 0.08, 0.08, b, { filter: 'highpass', freq: 3000 }); },
    land(t, b) { noise(t, 0.07, 0.18, b, { filter: 'lowpass', freq: 500 }); },
    coin(t, b) { osc('p50', 988, t, 0.07, 0.16, b); osc('p50', 1319, t + 0.06, 0.22, 0.16, b); },
    hit(t, b) { noise(t, 0.09, 0.3, b, { filter: 'bandpass', freq: 1400, q: 0.8 }); osc('p50', 260, t, 0.08, 0.16, b, { slide: 110 }); },
    hurt(t, b) { osc('p50', 620, t, 0.34, 0.2, b, { slide: 140, vib: 0.06, vibRate: 22 }); },
    kill(t, b) { noise(t, 0.25, 0.25, b, { filter: 'lowpass', freq: 3000, sweep: 300 }); osc('p25', 520, t, 0.2, 0.14, b, { slide: 70 }); },
    sword(t, b) { noise(t, 0.16, 0.3, b, { filter: 'bandpass', freq: 600, sweep: 4200, q: 1.4 }); osc('p12', 300, t, 0.08, 0.08, b, { slide: 900 }); },
    arrow(t, b) { osc('triangle', 1400, t, 0.09, 0.22, b, { slide: 500 }); noise(t, 0.05, 0.1, b, { filter: 'highpass', freq: 4000 }); },
    volley(t, b) { for (let i = 0; i < 3; i++) SFX.arrow(t + i * 0.045, b); },
    dagger(t, b) { osc('p12', 1700, t, 0.05, 0.16, b, { slide: 1100 }); noise(t, 0.05, 0.1, b, { filter: 'highpass', freq: 5000 }); },
    throw(t, b) { osc('p12', 1000, t, 0.12, 0.14, b, { slide: 450 }); noise(t, 0.1, 0.08, b, { filter: 'bandpass', freq: 2500, sweep: 900 }); },
    fireball(t, b) { noise(t, 0.3, 0.25, b, { filter: 'lowpass', freq: 1800, sweep: 200 }); osc('sawtooth', 220, t, 0.22, 0.08, b, { slide: 70 }); },
    punch(t, b) { noise(t, 0.06, 0.25, b, { filter: 'lowpass', freq: 900 }); osc('sine', 140, t, 0.09, 0.3, b, { slide: 55 }); },
    block(t, b) { osc('square', 1250, t, 0.16, 0.08, b); osc('square', 1720, t, 0.12, 0.06, b); noise(t, 0.05, 0.15, b, { filter: 'highpass', freq: 5000 }); },
    blink(t, b) { osc('p25', 300, t, 0.2, 0.16, b, { slide: 1800, vib: 0.03, vibRate: 30 }); },
    dash(t, b) { noise(t, 0.22, 0.25, b, { filter: 'bandpass', freq: 400, sweep: 3000, q: 1.2 }); },
    stamp(t, b) { osc('square', 180, t, 0.06, 0.18, b, { slide: 90 }); noise(t, 0.06, 0.2, b, { filter: 'lowpass', freq: 700 }); },
    spit(t, b) { osc('p25', 700, t, 0.1, 0.12, b, { slide: 300 }); },
    coinThrow(t, b) { osc('p50', 1200, t, 0.05, 0.1, b); osc('p50', 900, t + 0.04, 0.05, 0.1, b); },
    checkpoint(t, b) { [72, 76, 79, 84].forEach((m, i) => osc('p25', mtof(m), t + i * 0.06, 0.12, 0.15, b)); },
    waystone(t, b) { [67, 71, 74, 79, 83, 86].forEach((m, i) => osc('triangle', mtof(m), t + i * 0.04, 0.25, 0.2, b)); },
    warp(t, b) { osc('p25', 180, t, 0.45, 0.14, b, { slide: 2200, vib: 0.04, vibRate: 18 }); noise(t, 0.45, 0.08, b, { filter: 'bandpass', freq: 500, sweep: 6000 }); },
    levelup(t, b) { [72, 76, 79, 84, 88, 91, 96].forEach((m, i) => osc('p50', mtof(m), t + i * 0.055, 0.16, 0.14, b)); },
    loot(t, b) { [84, 88, 91, 96].forEach((m, i) => osc('triangle', mtof(m), t + i * 0.07, 0.35, 0.18, b)); noise(t, 0.3, 0.04, b, { filter: 'highpass', freq: 8000 }); },
    clear(t, b) {
      [[72, 0], [76, 0.1], [79, 0.2], [84, 0.3]].forEach(([m, d]) => { osc('p25', mtof(m), t + d, 0.18, 0.15, b); osc('p50', mtof(m - 12), t + d, 0.18, 0.06, b); });
      osc('p25', mtof(88), t + 0.42, 0.5, 0.16, b, { vib: 0.01 }); osc('triangle', mtof(60), t + 0.42, 0.5, 0.25, b);
    },
    menuMove(t, b) { osc('p50', 880, t, 0.035, 0.08, b); },
    menuSelect(t, b) { osc('p50', 660, t, 0.09, 0.12, b, { slide: 1320 }); },
    pause(t, b) { osc('p50', 988, t, 0.06, 0.1, b); osc('p50', 659, t + 0.07, 0.09, 0.1, b); },
    gate(t, b) { osc('square', 90, t, 0.25, 0.18, b, { slide: 55 }); noise(t, 0.2, 0.18, b, { filter: 'lowpass', freq: 400 }); },
    forge(t, b) { osc('square', 1900, t, 0.22, 0.06, b); osc('triangle', 2550, t, 0.3, 0.12, b); noise(t, 0.08, 0.25, b, { filter: 'highpass', freq: 3000 }); },
    shock(t, b) { noise(t, 0.45, 0.35, b, { filter: 'lowpass', freq: 400, sweep: 80 }); osc('sine', 70, t, 0.35, 0.4, b, { slide: 35 }); },
    roar(t, b) { osc('sawtooth', 95, t, 0.9, 0.16, b, { slide: 55, vib: 0.08, vibRate: 11 }); osc('square', 62, t, 0.9, 0.08, b, { slide: 40 }); noise(t, 0.9, 0.12, b, { filter: 'lowpass', freq: 900, sweep: 200 }); },
    bossHit(t, b) { noise(t, 0.14, 0.32, b, { filter: 'bandpass', freq: 900 }); osc('square', 140, t, 0.12, 0.14, b, { slide: 70 }); },
    clink(t, b) { osc('triangle', 2400, t, 0.08, 0.12, b); osc('square', 3100, t, 0.04, 0.04, b); },
    bossDie(t, b) {
      for (let i = 0; i < 6; i++) noise(t + i * 0.12, 0.35, 0.3 - i * 0.03, b, { filter: 'lowpass', freq: 2400 - i * 300, sweep: 120 });
      osc('sawtooth', 400, t, 1.2, 0.12, b, { slide: 40 });
    },
    ring(t, b) { for (let i = 0; i < 6; i++) osc('p50', i % 2 ? 1480 : 1760, t + i * 0.045, 0.045, 0.08, b); },
    boo(t, b) { osc('triangle', 520, t, 0.6, 0.2, b, { slide: 300, vib: 0.05, vibRate: 6 }); },
    thunder(t, b) { noise(t, 1.4, 0.35, b, { filter: 'lowpass', freq: 600, sweep: 60 }); },
    portcullis(t, b) { for (let i = 0; i < 8; i++) noise(t + i * 0.05, 0.04, 0.15, b, { filter: 'bandpass', freq: 1800 }); osc('square', 70, t + 0.4, 0.2, 0.15, b); },
    rest(t, b) { [60, 64, 67, 72].forEach((m, i) => osc('triangle', mtof(m), t + i * 0.12, 0.6, 0.18, b)); },
    dummy(t, b) { noise(t, 0.07, 0.22, b, { filter: 'lowpass', freq: 1200 }); osc('triangle', 300, t, 0.06, 0.12, b, { slide: 200 }); },
    wind(t, b) { noise(t, 1.2, 0.08, b, { filter: 'bandpass', freq: 500, sweep: 1400, q: 2 }); },
    summon(t, b) { osc('p25', 200, t, 0.5, 0.12, b, { slide: 800, vib: 0.1, vibRate: 14 }); },
    /* ---- Revision 2 ---- */
    fwip(t, b) { noise(t, 0.12, 0.16, b, { filter: 'bandpass', freq: 2400, sweep: 500, q: 1.5 }); osc('p12', 700, t, 0.08, 0.06, b, { slide: 260 }); },
    shadowflip(t, b) { noise(t, 0.2, 0.18, b, { filter: 'bandpass', freq: 600, sweep: 3200, q: 2 }); osc('p25', 520, t, 0.12, 0.12, b, { slide: 1300 }); },
    backflip(t, b) { noise(t, 0.18, 0.18, b, { filter: 'bandpass', freq: 3000, sweep: 700, q: 1.4 }); osc('p25', 900, t, 0.14, 0.12, b, { slide: 400 }); },
    sand(t, b) { noise(t, 0.4, 0.14, b, { filter: 'lowpass', freq: 900, sweep: 200 }); },
    crack(t, b) { osc('square', 1500, t, 0.08, 0.08, b); noise(t, 0.09, 0.22, b, { filter: 'highpass', freq: 2500 }); osc('square', 900, t + 0.03, 0.06, 0.06, b, { slide: 600 }); },
    guardBreak(t, b) {
      noise(t, 0.35, 0.35, b, { filter: 'bandpass', freq: 1800, sweep: 300, q: 0.7 });
      osc('square', 1300, t, 0.1, 0.12, b, { slide: 400 }); osc('sawtooth', 220, t + 0.04, 0.4, 0.12, b, { slide: 60 });
      [0.12, 0.2, 0.28].forEach((d, i) => osc('triangle', 2200 - i * 400, t + d, 0.06, 0.06, b));
    },
    web(t, b) { noise(t, 0.2, 0.12, b, { filter: 'bandpass', freq: 1200, sweep: 600, q: 3 }); osc('triangle', 300, t, 0.15, 0.08, b, { slide: 180 }); },
    tally(t, b) { osc('p50', 1568, t, 0.03, 0.07, b); },
    starStamp(t, b) { osc('sine', 120, t, 0.12, 0.35, b, { slide: 50 }); noise(t, 0.08, 0.25, b, { filter: 'lowpass', freq: 1200 }); [84, 91].forEach((m, i) => osc('p25', mtof(m), t + 0.05 + i * 0.06, 0.2, 0.12, b)); },
    whoosh(t, b) { noise(t, 0.45, 0.25, b, { filter: 'bandpass', freq: 300, sweep: 4000, q: 1.1 }); osc('p25', 160, t, 0.3, 0.1, b, { slide: 900 }); },
    chant(t, b) { for (let i = 0; i < 4; i++) osc('triangle', 196 * Math.pow(1.122, i), t + i * 0.22, 0.3, 0.1, b, { vib: 0.04, vibRate: 5, attack: 0.05 }); osc('p12', 98, t, 1, 0.05, b, { slide: 150, attack: 0.2 }); },
    ripple(t, b) { osc('sine', 600, t, 0.7, 0.2, b, { slide: 120, vib: 0.08, vibRate: 9 }); osc('p12', 300, t, 0.7, 0.06, b, { slide: 80 }); },
    rumble(t, b) { noise(t, 0.6, 0.18, b, { filter: 'lowpass', freq: 220, sweep: 120 }); },
    shatter(t, b) { noise(t, 0.22, 0.22, b, { filter: 'highpass', freq: 2200, sweep: 6000 }); osc('triangle', 1900, t, 0.06, 0.06, b, { slide: 1200 }); },
    sizzle(t, b) { noise(t, 0.3, 0.12, b, { filter: 'highpass', freq: 4500 }); },
    zap(t, b) { noise(t, 0.5, 0.35, b, { filter: 'lowpass', freq: 5000, sweep: 200 }); osc('sawtooth', 1200, t, 0.12, 0.12, b, { slide: 90 }); },
    crackle(t, b) { for (let i = 0; i < 5; i++) noise(t + i * 0.08, 0.03, 0.08, b, { filter: 'highpass', freq: 5000 }); },
    hiss(t, b) { noise(t, 0.6, 0.06, b, { filter: 'highpass', freq: 3500, sweep: 6000 }); },
    gas(t, b) { noise(t, 0.6, 0.18, b, { filter: 'bandpass', freq: 700, sweep: 1600, q: 0.8 }); },
    click(t, b) { osc('square', 1800, t, 0.025, 0.06, b); },
    spikes(t, b) { noise(t, 0.08, 0.2, b, { filter: 'highpass', freq: 3000 }); osc('square', 600, t, 0.06, 0.08, b, { slide: 1200 }); },
    flame(t, b) { noise(t, 0.55, 0.22, b, { filter: 'lowpass', freq: 1400, sweep: 500 }); },
    swoosh(t, b) { noise(t, 0.2, 0.1, b, { filter: 'bandpass', freq: 900, sweep: 300, q: 2 }); },
    crumble(t, b) { for (let i = 0; i < 4; i++) noise(t + i * 0.07, 0.06, 0.12, b, { filter: 'lowpass', freq: 800 }); },
    blub(t, b) { osc('sine', 260, t, 0.1, 0.15, b, { slide: 520 }); osc('sine', 300, t + 0.12, 0.08, 0.1, b, { slide: 600 }); },
    bite(t, b) { osc('square', 300, t, 0.05, 0.16, b, { slide: 120 }); noise(t, 0.05, 0.25, b, { filter: 'lowpass', freq: 1500 }); },
    // the Buzzword Bat's wind-up before a swoop (2026-12-19): two short rising squeaks
    screech(t, b) { osc('square', 1400, t, 0.06, 0.07, b, { slide: 2100 }); osc('square', 1600, t + 0.09, 0.08, 0.07, b, { slide: 2600 }); },
    rattle(t, b) { for (let i = 0; i < 6; i++) osc('square', i % 2 ? 260 : 220, t + i * 0.04, 0.03, 0.08, b); },
    skitter(t, b) { for (let i = 0; i < 6; i++) noise(t + i * 0.035, 0.02, 0.08, b, { filter: 'highpass', freq: 3500 }); },
    envelope(t, b) { for (let i = 0; i < 3; i++) osc('p25', 880 + i * 220, t + i * 0.05, 0.05, 0.08, b, { slide: 600 }); },
    rune(t, b) { osc('triangle', 440, t, 0.3, 0.1, b, { slide: 660, vib: 0.05, vibRate: 10 }); },
    boom(t, b) { noise(t, 0.3, 0.3, b, { filter: 'lowpass', freq: 1200, sweep: 120 }); osc('sine', 110, t, 0.2, 0.25, b, { slide: 40 }); },
    unlock(t, b) { [67, 72, 76, 79, 84].forEach((m, i) => osc('p25', mtof(m), t + i * 0.07, 0.2, 0.14, b)); osc('triangle', mtof(48), t + 0.3, 0.5, 0.2, b); },
    mapStep(t, b) { osc('p50', 520, t, 0.03, 0.06, b); },
    // a charge attack is ready (2026-12-22): a bright two-note ping
    chargeReady(t, b) { osc('p25', 1320, t, 0.05, 0.1, b); osc('triangle', 1980, t + 0.05, 0.14, 0.14, b); },
    regain(t, b) { osc('p25', 200, t, 0.8, 0.1, b, { slide: 600 }); noise(t, 0.6, 0.06, b, { filter: 'bandpass', freq: 400, sweep: 1500 }); },
  };

  function sfx(name) {
    if (!ac || st.muted || ac.state !== 'running') return;
    const f = SFX[name];
    if (f) { try { f(ac.currentTime + 0.005, sfxBus); } catch (e) { warnOnce('sfx ' + name, e); } }
  }

  /* ---------------- music composition ---------------- */
  const SCALES = {
    major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10],
    lydian: [0, 2, 4, 6, 7, 9, 11], phrygdom: [0, 1, 4, 5, 7, 8, 10], harmonic: [0, 2, 3, 5, 7, 8, 11],
    mixo: [0, 2, 4, 5, 7, 9, 10],
  };
  const RHYTHMS = [
    [4, 0, 0, 0, 4, 0, 0, 0, 4, 0, 0, 0, 4, 0, 0, 0],
    [2, 0, 2, 0, 4, 0, 0, 0, 2, 0, 2, 0, 4, 0, 0, 0],
    [3, 0, 0, 1, 4, 0, 0, 0, 3, 0, 0, 1, 4, 0, 0, 0],
    [2, 0, 2, 0, 2, 0, 2, 0, 6, 0, 0, 0, 0, 0, 2, 0],
    [6, 0, 0, 0, 0, 0, 2, 0, 4, 0, 0, 0, 4, 0, 0, 0],
    [2, 0, 1, 1, 2, 0, 2, 0, 4, 0, 0, 0, 2, 0, 2, 0],
    [3, 0, 0, 3, 0, 0, 2, 0, 4, 0, 0, 0, 4, 0, 0, 0],
    [1, 1, 2, 0, 2, 0, 2, 0, 8, 0, 0, 0, 0, 0, 0, 0],
  ];
  const SONG_DEFS = {
    title: { seed: 11, bpm: 116, root: 60, scale: 'major', prog: [0, 5, 3, 4, 0, 5, 3, 4], lead: 'p25', bass: 'eighths', drums: 'march', arp: true },
    forest: { seed: 21, bpm: 122, root: 60, scale: 'major', prog: [0, 4, 5, 3, 0, 4, 3, 4], lead: 'p25', bass: 'eighths', drums: 'march' },
    caves: { seed: 33, bpm: 92, root: 57, scale: 'minor', prog: [0, 5, 6, 0, 0, 5, 3, 4], lead: 'p12', bass: 'pulse', drums: 'soft', arp: true, echo: true },
    desert: { seed: 47, bpm: 104, root: 62, scale: 'phrygdom', prog: [0, 0, 1, 0, 0, 6, 1, 0], lead: 'p50', bass: 'pulse', drums: 'shuffle', swing: 0.1 },
    snow: { seed: 52, bpm: 96, root: 64, scale: 'lydian', prog: [0, 1, 0, 1, 3, 4, 0, 0], lead: 'triangle', bass: 'pulse', drums: 'soft', arp: true, echo: true },
    swamp: { seed: 68, bpm: 98, root: 55, scale: 'dorian', prog: [0, 3, 0, 3, 6, 3, 4, 0], lead: 'p12', bass: 'walk', drums: 'shuffle', swing: 0.22 },
    sky: { seed: 75, bpm: 132, root: 65, scale: 'lydian', prog: [0, 1, 4, 0, 3, 4, 5, 4], lead: 'p25', bass: 'eighths', drums: 'rock', arp: true },
    // Unemployment Hell (the standalone campaign): slow, low and a little ominous, with an office-muzak echo
    hell: { seed: 141, bpm: 86, root: 52, scale: 'harmonic', prog: [0, 6, 5, 4, 0, 6, 3, 4], lead: 'p12', bass: 'pulse', drums: 'soft', echo: true },
    autumn: { seed: 89, bpm: 108, root: 59, scale: 'minor', prog: [0, 5, 2, 6, 0, 5, 3, 4], lead: 'p50', bass: 'walk', drums: 'march' },
    boss: { seed: 97, bpm: 152, root: 57, scale: 'harmonic', prog: [0, 0, 5, 4, 0, 0, 5, 4], lead: 'p50', bass: 'boss', drums: 'boss', arp: true },
    finale: { seed: 105, bpm: 126, root: 60, scale: 'major', prog: [0, 3, 4, 0, 5, 3, 4, 0], lead: 'p25', bass: 'eighths', drums: 'march', arp: true, harmony: true },
    map: { seed: 127, bpm: 110, root: 62, scale: 'mixo', prog: [0, 3, 4, 0, 5, 3, 6, 4], lead: 'p25', bass: 'walk', drums: 'march', arp: true },
    forge: { seed: 113, bpm: 100, root: 57, scale: 'mixo', prog: [0, 6, 3, 0, 0, 6, 4, 0], lead: 'p50', bass: 'pulse', drums: 'anvil' },
  };

  function compose(def) {
    const rng = makeRng(def.seed * 7919 + 1);
    const sc = SCALES[def.scale];
    const deg2m = (d) => def.root + 12 * Math.floor(d / 7) + sc[((d % 7) + 7) % 7];
    const bars = def.prog.length, total = bars * 16;
    const ev = Array.from({ length: total }, () => []);
    const add = (step, e) => { if (step >= 0 && step < total) ev[step].push(e); };

    // --- melody: phrase structure A A' B C A A' B' End
    const rA = RHYTHMS[rng.int(0, RHYTHMS.length - 1)];
    let rB = RHYTHMS[rng.int(0, RHYTHMS.length - 1)];
    if (rB === rA) rB = RHYTHMS[(RHYTHMS.indexOf(rA) + 3) % RHYTHMS.length];
    const plan = ['A', 'A2', 'B', 'C', 'A', 'A2', 'B2', 'E'];
    const memo = {};
    let prev = 9;
    const genBar = (barIdx, rhythm, endOnTonic) => {
      const chordRoot = def.prog[barIdx];
      const tones = [chordRoot, chordRoot + 2, chordRoot + 4];
      const notes = [];
      for (let s = 0; s < 16; s++) {
        const d = rhythm[s]; if (!d) continue;
        let deg;
        if (s % 8 === 0) {
          // strong beat: nearest chord tone (octave-shifted) to prev
          let best = 9, bd = 99;
          for (const tn of tones) for (const o of [0, 7, 14]) {
            const c = tn + o, dist = Math.abs(c - prev) + rng.next() * 2.5;
            if (c >= 6 && c <= 16 && dist < bd) { bd = dist; best = c; }
          }
          deg = best;
        } else {
          const r = rng.next();
          deg = prev + (r < 0.36 ? 1 : r < 0.72 ? -1 : r < 0.86 ? 2 : r < 0.95 ? -2 : 0);
        }
        deg = clamp(deg, 6, 16);
        notes.push([s, deg, d]);
        prev = deg;
      }
      if (endOnTonic && notes.length) { const last = notes[notes.length - 1]; last[1] = prev > 10 ? 14 : 7; }
      return notes;
    };
    plan.forEach((p, bar) => {
      let notes;
      if (p === 'A' && memo.A) notes = memo.A;
      else if (p === 'A2' && memo.A2) notes = memo.A2;
      else if (p === 'A') notes = memo.A = genBar(bar, rA, false);
      else if (p === 'A2') { notes = memo.A.map((n) => n.slice()); const tail = genBar(bar, rA, false); for (let i = Math.max(0, notes.length - 2); i < notes.length; i++) if (tail[i]) notes[i][1] = tail[i][1]; memo.A2 = notes; }
      else if (p === 'B') notes = memo.B = genBar(bar, rB, false);
      else if (p === 'B2') { notes = memo.B.map((n) => [n[0], n[1] + 1, n[2]]); }
      else if (p === 'C') notes = genBar(bar, RHYTHMS[(RHYTHMS.indexOf(rB) + 1) % RHYTHMS.length], false);
      else notes = [[0, 9, 4], [4, 8, 4], [8, 7, 8]];
      for (const [s, deg, d] of notes) {
        const m = deg2m(deg);
        add(bar * 16 + s, { ch: 'lead', m, d, v: 0.13 });
        if (def.harmony) add(bar * 16 + s, { ch: 'harm', m: deg2m(deg - 2), d, v: 0.06 });
        if (def.echo) add(bar * 16 + s + 3, { ch: 'echo', m, d: Math.min(d, 2), v: 0.045 });
      }
    });

    // --- bass, arps, drums per bar
    for (let bar = 0; bar < bars; bar++) {
      const cr = def.prog[bar];
      const rootM = deg2m(cr) - 24, fifthM = deg2m(cr + 4) - 24, thirdM = deg2m(cr + 2) - 24;
      const b0 = bar * 16;
      if (def.bass === 'eighths') for (let s = 0; s < 16; s += 2) add(b0 + s, { ch: 'bass', m: s % 4 === 2 ? rootM + 12 : rootM, d: 2, v: 0.2 });
      else if (def.bass === 'pulse') for (let s = 0; s < 16; s += 4) add(b0 + s, { ch: 'bass', m: s === 8 ? fifthM : rootM, d: 3, v: 0.22 });
      else if (def.bass === 'walk') [rootM, thirdM, fifthM, rootM + 11].forEach((m, i) => add(b0 + i * 4, { ch: 'bass', m, d: 3, v: 0.22 }));
      else if (def.bass === 'boss') for (let s = 0; s < 16; s++) add(b0 + s, { ch: 'bass', m: s % 8 === 6 ? rootM + 12 : rootM, d: 1, v: 0.2 });

      if (def.arp) {
        const arp = [deg2m(cr), deg2m(cr + 2), deg2m(cr + 4), deg2m(cr + 7)];
        for (let s = 0; s < 16; s++) add(b0 + s, { ch: 'arp', m: arp[s % 4] + (def.bass === 'boss' ? 0 : 12), d: 1, v: 0.035 });
      } else {
        add(b0, { ch: 'pad', m: deg2m(cr), d: 8, v: 0.03 }); add(b0, { ch: 'pad', m: deg2m(cr + 2), d: 8, v: 0.03 });
        add(b0 + 8, { ch: 'pad', m: deg2m(cr), d: 8, v: 0.03 }); add(b0 + 8, { ch: 'pad', m: deg2m(cr + 4), d: 8, v: 0.03 });
      }

      const D = (s, k) => add(b0 + s, { ch: k });
      switch (def.drums) {
        case 'march': [0, 8].forEach((s) => D(s, 'kick')); [4, 12].forEach((s) => D(s, 'snare')); for (let s = 2; s < 16; s += 4) D(s, 'hat'); if (bar % 4 === 3) { D(14, 'snare'); D(15, 'snare'); } break;
        case 'soft': D(0, 'kick'); D(10, 'kick'); [4, 12].forEach((s) => D(s, 'hat')); break;
        case 'rock': [0, 6, 8].forEach((s) => D(s, 'kick')); [4, 12].forEach((s) => D(s, 'snare')); for (let s = 0; s < 16; s += 2) D(s, 'hat'); break;
        case 'shuffle': [0, 10].forEach((s) => D(s, 'kick')); [4, 12].forEach((s) => D(s, 'snare')); [0, 3, 6, 8, 11, 14].forEach((s) => D(s, 'hat')); break;
        case 'boss': [0, 4, 8, 10, 12].forEach((s) => D(s, 'kick')); [4, 12].forEach((s) => D(s, 'snare')); for (let s = 0; s < 16; s++) D(s, 'hat'); if (bar % 2) { D(14, 'snare'); D(15, 'snare'); } break;
        case 'anvil': D(0, 'kick'); D(8, 'kick'); D(4, 'anvil'); D(12, 'anvil'); D(14, 'hat'); break;
        default: break;
      }
    }
    return { bpm: def.bpm, swing: def.swing || 0, total, ev, lead: def.lead, loop: true };
  }

  function fanfare() {
    // hand-written "ta-ta-ta TAAA" victory jingle (one shot)
    const total = 48, ev = Array.from({ length: total }, () => []);
    const L = [[0, 67, 1], [1, 67, 1], [2, 67, 1], [3, 72, 5], [8, 70, 3], [11, 72, 2], [13, 74, 2], [15, 76, 3], [18, 74, 2], [20, 76, 3], [23, 79, 2], [25, 84, 16]];
    const B = [[0, 48, 3], [3, 48, 5], [8, 46, 5], [13, 50, 5], [18, 52, 5], [23, 55, 2], [25, 48, 16]];
    L.forEach(([s, m, d]) => { ev[s].push({ ch: 'lead', m, d, v: 0.15 }); ev[s].push({ ch: 'harm', m: m - 4, d, v: 0.06 }); });
    B.forEach(([s, m, d]) => ev[s].push({ ch: 'bass', m, d, v: 0.24 }));
    [0, 3, 8, 13, 18, 25].forEach((s) => ev[s].push({ ch: 'snare' }));
    ev[25].push({ ch: 'kick' });
    return { bpm: 150, swing: 0, total, ev, lead: 'p25', loop: false };
  }

  function getSong(id) {
    if (songCache[id]) return songCache[id];
    let s = null;
    if (id === 'fanfare') s = fanfare();
    else if (SONG_DEFS[id]) s = compose(SONG_DEFS[id]);
    if (s) songCache[id] = s;
    return s;
  }

  function playEvent(e, t, stepDur, s) {
    const b = musicBus;
    if (warp !== 1 && e.m) e = Object.assign({}, e, { m: e.m + 12 * Math.log2(warp) });
    switch (e.ch) {
      case 'lead': osc(s.lead, mtof(e.m), t, e.d * stepDur * 0.95, e.v, b, { vib: e.d >= 4 ? 0.008 : 0, vibRate: 6, sustain: 0.7 }); break;
      case 'harm': osc('p50', mtof(e.m), t, e.d * stepDur * 0.9, e.v, b, { sustain: 0.7 }); break;
      case 'echo': osc(s.lead, mtof(e.m), t, e.d * stepDur * 0.9, e.v, b); break;
      case 'bass': osc('triangle', mtof(e.m), t, e.d * stepDur * 0.92, e.v * 1.4, b, { sustain: 0.85 }); break;
      case 'arp': osc('p12', mtof(e.m), t, stepDur * 0.9, e.v, b); break;
      case 'pad': osc('p12', mtof(e.m), t, e.d * stepDur * 0.95, e.v, b, { attack: 0.03, sustain: 0.6 }); break;
      case 'kick': osc('sine', 150, t, 0.13, 0.42, b, { slide: 42, slideT: 0.1 }); break;
      case 'snare': noise(t, 0.12, 0.16, b, { filter: 'bandpass', freq: 1800, q: 0.7 }); osc('triangle', 190, t, 0.06, 0.1, b, { slide: 120 }); break;
      case 'hat': noise(t, 0.03, 0.05, b, { filter: 'highpass', freq: 7000 }); break;
      case 'anvil': osc('triangle', 2400, t, 0.18, 0.05, b); osc('square', 1800, t, 0.06, 0.02, b); break;
      default: break;
    }
  }

  function startSong(id) {
    const s = getSong(id);
    if (!s) return;
    song = s; songId = id; pos = 0;
    nextT = ac.currentTime + 0.06;
  }

  /** Request a song. If it's a one-shot (fanfare), resumes `wanted` afterwards. */
  function music(id) {
    if (id === 'fanfare') {
      resumeAfter = wanted && wanted !== 'fanfare' ? wanted : resumeAfter;
      wanted = 'fanfare';
      if (ac && ac.state === 'running') startSong('fanfare');
      return;
    }
    if (wanted === 'fanfare' && songId === 'fanfare' && song && pos < song.total) { resumeAfter = id; return; }
    if (wanted === id && songId === id) return;
    wanted = id;
    if (ac && ac.state === 'running') startSong(id);
  }

  function tick() {
    if (!ac || ac.state !== 'running') return;
    if (wanted && wanted !== songId) startSong(wanted);
    if (!song) return;
    const now = ac.currentTime;
    if (nextT < now - 0.25) nextT = now + 0.05; // tab was hidden; don't burst-schedule
    const stepDur = 60 / song.bpm / 4;
    while (nextT < now + 0.16) {
      if (pos >= song.total) {
        if (song.loop) pos = 0;
        else { const back = resumeAfter || 'title'; resumeAfter = null; wanted = back; startSong(back); return; }
      }
      const swingOff = pos % 2 === 1 ? song.swing * stepDur : 0;
      if (!st.muted) for (const e of song.ev[pos]) { try { playEvent(e, nextT + swingOff, stepDur, song); } catch (err) { warnOnce('song ' + songId, err); } }
      pos++;
      nextT += stepDur;
    }
  }

  /** Reorg Warlock gravity spell: muffle and slightly flatten the music. */
  function setWarp(on) {
    warp = on ? 0.94 : 1;
    if (!ac || !warpF) return;
    warpF.frequency.setTargetAtTime(on ? 900 : 20000, ac.currentTime, on ? 0.15 : 0.05);
  }

  function setDuck(on) {
    if (!ac) return;
    duck.gain.setTargetAtTime(on ? 0.35 : 1, ac.currentTime, 0.08);
  }

  function set(o) {
    if (!o) return;
    if (typeof o.muted === 'boolean') st.muted = o.muted;
    if (typeof o.musicVolume === 'number' && isFinite(o.musicVolume)) st.music = clamp(o.musicVolume, 0, 1);
    if (typeof o.sfxVolume === 'number' && isFinite(o.sfxVolume)) st.sfx = clamp(o.sfxVolume, 0, 1);
    applyVolumes();
  }

  function toggleMute() { st.muted = !st.muted; applyVolumes(); return st.muted; }

  function destroy() {
    if (ac) { try { ac.close(); } catch (e) { /* ignore */ } }
    ac = null; warpF = null; warp = 1; song = null; songId = null; wanted = null; resumeAfter = null; pos = 0; nextT = 0;
  }

  return { unlock, sfx, music, tick, set, toggleMute, setDuck, setWarp, destroy, get muted() { return st.muted; }, get volumes() { return { muted: st.muted, musicVolume: st.music, sfxVolume: st.sfx }; }, get ready() { return !!ac && ac.state === 'running'; }, get song() { return songId; } };
})();

// ---------------------------------------------------------------- 20-heroes.js
/* ==========================================================================
 * 20-heroes.js \u2014 the five hero classes, drawn in code as a pixel paper doll
 * (legs, torso, head, arms + class gear), then auto-outlined and mirrored.
 * Drawn in a 32x32 frame, facing right, feet on row 30, body centred on x=16; the built sprite is 48x48 with that frame
 * in its middle, so poses may reach 8 px past it on every side (HERO_PAD).
 * ======================================================================== */

const HERO_PAL = {
  knight: { skin: '#f2c28e', main: '#3a5ad8', mainD: '#263c98', mainL: '#6a8af0', metal: '#c8d0e0', metalD: '#7a84a0', metalL: '#ffffff', metalDD: '#525c78', metalM: '#dfe5f0', mainDD: '#182868', boot: '#4a3848', bootD: '#2e2230', bootL: '#6e5668', accent: '#e03a3a', accentD: '#a02828', accentL: '#ff7a6a', gold: '#f0c040', goldD: '#b08020', goldL: '#fff0a0', pants: '#8a94b0' },
  ranger: { skin: '#f2c28e', skinD: '#c88a5c', mainDD: '#1c461a', mainM: '#5cb048', hoodL: '#48a052', leatherL: '#b47e46', bootL: '#926238', bowD: '#7a4e20', stringD: '#a8a08c', main: '#4a9a3a', mainD: '#2e6a28', mainL: '#7ac85a', hood: '#2e7a3a', hoodD: '#1e5228', leather: '#8a5a2a', leatherD: '#5e3a1a', boot: '#6a4422', bootD: '#442a14', pants: '#7a6a4a', hair: '#8a4a2a', bow: '#b07a3a', string: '#f0e8d0', accent: '#e8e0c0' },
  rogue: { skin: '#e8b080', skinD: '#b87c50', mainDD: '#26163f', mainM: '#6e4aa4', maskL: '#443a5c', scarfL: '#f0707c', bootL: '#443848', beltL: '#a88256', main: '#5a3a8a', mainD: '#3a2460', mainL: '#8060b8', mask: '#2a2238', scarf: '#d83a4a', scarfD: '#982838', boot: '#2a2230', bootD: '#16121c', pants: '#3a3448', metal: '#e0e8f8', metalD: '#8a94b0', belt: '#7a5a3a', eye: '#f8f0a0' },
  wizard: { skin: '#f2c28e', skinD: '#c88a5c', main: '#3a4ac8', mainD: '#262e88', mainDD: '#1a1f60', mainM: '#4c5edc', mainL: '#6a7af0', gold: '#f0c040', goldD: '#b08020', goldL: '#fff0a0', beard: '#f4f4f8', beardD: '#b8b8c8', beardDD: '#8c8ca4', staff: '#8a5a2a', staffD: '#5a3a1a', staffL: '#b8844a', gem: '#5af0f8', gemD: '#2aa0c8', boot: '#6a3a2a', bootL: '#94583e', bootD: '#46241a' },
  monk: { skin: '#f0b47e', skinD: '#c48450', skinL: '#fcd4a4', skinDD: '#8a5426', mainDD: '#7c2c0c', mainM: '#f07c34', sashL: '#48485e', wrapDD: '#988c70', main: '#e2621c', mainD: '#a84212', mainL: '#ff9a4c', sash: '#2a2a3a', band: '#e03a3a', bandD: '#a02828', wrap: '#f4ecd8', wrapD: '#c8bca0', boot: '#e8a46a' },
};

/* The heroes' look: 'classic' (the job tool) or 'office' (the standalone campaign, 2026-12-19: one office worker in
 * a white shirt, black tie and slacks, with each class's gear on top). Set with JQGame.setHeroLook, before or after
 * mount; changing it rebuilds the hero sprites. */
let heroLook = 'classic';
const OFFICE_PAL = {
  skin: '#f2c28e', skinD: '#d8a070', hair: '#4a3020',
  shirt: '#f4f4f8', shirtD: '#c4c8d8', tie: '#1a1a24', tieL: '#3a3a4c', belt: '#2a2028',
  slacks: '#4a4a5c', slacksD: '#363646', slacksDD: '#262632', shoe: '#1e1a20', shoeD: '#0e0a10',
};
function setHeroLook(look) {
  const next = look === 'office' ? 'office' : 'classic';
  if (next === heroLook) return;
  heroLook = next;
  for (const k of Object.keys(HeroSprites)) delete HeroSprites[k];
  for (const k of Object.keys(HeroFlash)) delete HeroFlash[k];
}

/* Gear drawn on the office worker (the standalone campaign's RPG growth, 57-gear.js): HERO_GEAR[cls] is the path
 * chosen for each slot (0 body, 1 hands, 2 legs, 3 the class's item, 4 the back), or null; only earned slots are
 * drawn. The path sets the piece's colours. Every class's pieces are drawn (2026-12-19). */
const HERO_GEAR = {};
let heroGearPreview = null; // { cls, paths }: drawHeroFrame draws these instead (the gear picker's previews)
function heroGearOf(cls) { return heroGearPreview && heroGearPreview.cls === cls ? heroGearPreview.paths : HERO_GEAR[cls] || []; }
function setHeroGearPaths(byClass) {
  let changed = false;
  for (const cls of Object.keys(HERO_PAL)) {
    const next = (byClass && byClass[cls]) || [];
    if (JSON.stringify(next) !== JSON.stringify(HERO_GEAR[cls] || [])) { HERO_GEAR[cls] = next.slice(); changed = true; delete HeroSprites[cls]; delete HeroFlash[cls]; }
  }
  return changed;
}
// user request 2026-12-19: the blues (swift sky blue, the knight's royal-blue signature) were dull. Swift is a vivid
// windrunner teal; the knight's signature is gold, with an emerald dragon-scale shield.
const GEAR_STEEL = { m: '#a8b0c4', d: '#6a7488', l: '#e8ecf4' }, GEAR_SWIFT = { m: '#1ed4a4', d: '#0a8a68', l: '#c0fff0' };
// each class's Signature colour, distinct from steel, teal and one another: knight gold, ranger leaf green, rogue
// violet, wizard arcane magenta, monk saffron
const GEAR_SIG_TINT = {
  knight: { m: '#f4b428', d: '#a8640c', l: '#fff4b0' },
  ranger: { m: '#5ac83a', d: '#2a7a1e', l: '#d8ff9a' },
  rogue: { m: '#9a5af0', d: '#55289a', l: '#e0c8ff' },
  wizard: { m: '#e84ac8', d: '#8a1e78', l: '#ffc8f4' },
  monk: { m: '#ff8a1e', d: '#b0480a', l: '#ffe0a8' },
};
/** The colours of a gear piece: steel (sturdy), teal (swift), the class's own (signature; the knight's
 *  signature shield is dragon-scale emerald). */
function gearTint(cls, slot, path) {
  if (path === 'sturdy') return GEAR_STEEL;
  if (path === 'swift') return GEAR_SWIFT;
  if (cls === 'knight' && slot === 3) return { m: '#22b45a', d: '#0e6a32', l: '#f4c430' };
  return GEAR_SIG_TINT[cls] || { m: '#f0c040', d: '#b08020', l: '#ffffff' };
}

/* pose table: by = body y offset; lb/lf = [dx, lift] for back/front leg;
 * ab/af = arm pose names; w = weapon pose; extra flags for class art */
const HERO_POSES = {
  idle0: { by: 0, lb: [0, 0], lf: [0, 0], ab: 'down', af: 'down', w: 'rest' },
  idle1: { by: 1, lb: [0, 0], lf: [0, 0], ab: 'down', af: 'down', w: 'rest' },
  idle2: { by: 0, lb: [0, 0], lf: [0, 0], ab: 'down', af: 'down', w: 'rest' },
  idle3: { by: 0, lb: [0, 0], lf: [0, 0], ab: 'down', af: 'down', w: 'rest', blink: true },
  // (run0..run7, the walk: added below from RUN_LEG)
  jump: { by: -1, lb: [-2, 3], lf: [2, 1], ab: 'up', af: 'fwd', w: 'run' },
  fall: { by: 0, lb: [-3, 1], lf: [3, 0], ab: 'out', af: 'out', w: 'run' },
  atk0: { by: 0, lb: [-2, 0], lf: [2, 0], ab: 'down', af: 'upback', w: 'windup' },
  atk1: { by: 0, lb: [-3, 0], lf: [3, 0], ab: 'back', af: 'out', w: 'strike', pl: -1 },
  sp0: { by: 0, lb: [-2, 0], lf: [2, 0], ab: 'out', af: 'out', w: 'special' },
  sp1: { by: 0, lb: [-3, 0], lf: [3, 0], ab: 'back', af: 'up', w: 'special2' },
  hurt: { by: 0, lb: [-2, 1], lf: [2, 0], ab: 'upback', af: 'up', w: 'drop', hurt: true },
  glide: { by: -1, lb: [-1, 2], lf: [1, 2], ab: 'out', af: 'out', w: 'glide' },
  kick: { by: 0, lb: [-2, 0], lf: [0, 0], ab: 'back', af: 'fwd', w: 'run', kick: true },
  punch2: { by: 0, lb: [-2, 0], lf: [2, 0], ab: 'out', af: 'back', w: 'strike' },
  upper: { by: -2, lb: [-1, 1], lf: [2, 2], ab: 'down', af: 'up', w: 'strike' },
  flip0: { by: -1, lb: [-1, 3], lf: [1, 3], ab: 'up', af: 'up', w: 'run' },
  // downward strike in mid-air: knees tucked, front arm straight down, weapon pointing at the ground
  thrust: { by: -2, lb: [-1, 4], lf: [1, 4], ab: 'upback', af: 'down', w: 'down' },
  // upward strike: front arm raised overhead in front of the face, weapon pointing at the sky
  uatk: { by: 0, lb: [-2, 0], lf: [2, 1], ab: 'down', af: 'high', w: 'up' },
  // the monk's dive: body high, front leg driven straight down, back knee tucked
  stomp: { by: -3, lb: [-2, 6], lf: [0, 0], ab: 'up', af: 'fwd', w: 'run', stomp: true },
  // duck (hold Down on the ground): the body drops 5 px onto spread feet, weapon held low
  duck: { by: 5, lb: [-3, 0], lf: [3, 0], ab: 'down', af: 'fwd', w: 'rest', duck: true },
  // the take-off and landing squat (user request 2026-12-22: "jumps should have a few frames to crouch and jump ...
  // same with landing"; the user chose the look only, no delay): knees bent, arms out for balance
  squat: { by: 3, lb: [-3, 0], lf: [3, 0], ab: 'out', af: 'fwd', w: 'rest', duck: true },
  // charging a charge attack (user request 2026-12-22, "add the pose"): a low, wide stance held until you let go, as
  // Link holds his sword out before a spin attack; each x1 is the half-speed walk's other step (chargePose picks).
  // The knight (and the monk) draws the weapon back low at the hip for a thrust, the free arm out in front:
  charge0: { by: 2, lb: [-4, 0], lf: [4, 0], ab: 'fwd', af: 'back', w: 'windup' },
  charge1: { by: 2, lb: [-2, 0], lf: [3, 1], ab: 'fwd', af: 'back', w: 'windup' },
  // the knight's charged stab (user report 2026-12-22: the hit area "does not seem to make sense" next to the old slash
  // frame): a long lunge, body low, front foot far forward, the sword arm straight out at the hit area's height; the
  // blade past the 32 px frame is drawn on top in 70-render.js (drawHero, cstab), out to KNIGHT_STAB_BLADE
  lunge: { by: 2, lb: [-6, 0], lf: [4, 0], ab: 'back', af: 'out', w: 'strike' },
  // the wizard raises the staff overhead, gem to the sky (the rogue its dagger, to throw):
  wcharge0: { by: 1, lb: [-3, 0], lf: [3, 0], ab: 'out', af: 'high', w: 'up' },
  wcharge1: { by: 1, lb: [-2, 0], lf: [2, 1], ab: 'out', af: 'high', w: 'up' },
  // the ranger at full draw (user report 2026-12-22: the old pose held the bow up behind the head): a low, wide stance,
  // the bow arm straight out in front, the string and the nocked arrow pulled back to the chest by the other hand, the
  // bow's grip on the row the arrow flies from (its shaft is at the hero's hip height, h.y + 12; the grip is ~2 px
  // above it). A shot (plain or charged) leaves on its first frame, so it shows the bow just loosed (rloose).
  rcharge0: { by: 2, lb: [-4, 0], lf: [4, 0], ab: 'out', af: 'aim', w: 'draw' },
  rcharge1: { by: 2, lb: [-2, 0], lf: [4, 1], ab: 'out', af: 'aim', w: 'draw' },
  rloose: { by: 2, lb: [-4, 0], lf: [4, 0], ab: 'back', af: 'aim', w: 'loose' },
  rsnap: { by: 0, lb: [-2, 0], lf: [2, 0], ab: 'fling', af: 'aim', w: 'snap' }, // (these two only the ranger's: RANGER_SHOT)
  rnock: { by: 0, lb: [-2, 0], lf: [2, 0], ab: 'out', af: 'aim', w: 'nock' },
  rsnap2: { by: 0, lb: [-2, 0], lf: [2, 0], ab: 'out', af: 'aim', w: 'nock' },
  rloose2: { by: 0, lb: [-2, 0], lf: [2, 0], ab: 'out', af: 'aim', w: 'nock' },
  rnock2: { by: 0, lb: [-2, 0], lf: [2, 0], ab: 'out', af: 'aim', w: 'nock' },
  rsnap3: { by: 0, lb: [-2, 0], lf: [2, 0], ab: 'out', af: 'aim', w: 'nock' },
  rloose3: { by: 0, lb: [-2, 0], lf: [2, 0], ab: 'out', af: 'aim', w: 'nock' },
  rnock3: { by: 0, lb: [-2, 0], lf: [2, 0], ab: 'out', af: 'aim', w: 'nock' },
  /* The combo strings (user request 2026-12-22: "let's orchestrate combos across the board to improve fluidity. Even if
   * they don't change a ton on the combat side, animations are crucial for visual complexity"). Each hit of a string
   * has its own pose, and each ends where the next one starts (heroPose picks them):
   * the knight: slash (atk0, atk1) follows through low (bhand0); the sweep (user report 2026-12-22: the backhand looked
   * like fencing, "it needs to feel unique though") draws the blade back past the hip, the shield arm forward
   * (hsweep0), then cuts flat across the front at the waist, twisting, the shield arm swung back (hsweep1, held:
   * hsweep1h), and lifts over the shoulder (bhand2), near the chop's overhead start (uatk); the chop ends with the blade
   * at the ground in front (chop1). */
  bhand0: { by: 1, lb: [-2, 0], lf: [3, 0], ab: 'back', af: 'low', w: 'dfwd', pl: 1 },
  hsweep0: { by: 1, lb: [-2, 0], lf: [3, 0], ab: 'fwd', af: 'back', w: 'windup', pl: 0 },
  hsweep1: { by: 2, lb: [-5, 0], lf: [4, 0], ab: 'up', af: 'waist', w: 'strike', pl: -1 },
  hsweep1h: { by: 1, lb: [-4, 0], lf: [4, 0], ab: 'up', af: 'out', w: 'strike', pl: 1 }, // (the sweep carried up to the chest)
  bhand2: { by: -1, lb: [-2, 0], lf: [2, 1], ab: 'down', af: 'upback', w: 'overback' },
  chop1: { by: 2, lb: [-4, 0], lf: [4, 0], ab: 'back', af: 'low', w: 'dfwd', pl: 1 },
  // the knight's smear frames (one each, the frame before the blade lands: the slash's over the top, the chop's down
  // the front) and the strike's held pose, the plume swung forward as the body stops (pl, knightHelmet)
  ksmear1: { by: 0, lb: [-3, 0], lf: [3, 0], ab: 'back', af: 'up', w: 'smearOver', pl: -1 },
  ksmear2: { by: 1, lb: [-3, 0], lf: [4, 0], ab: 'back', af: 'out', w: 'smearDown', pl: -1 },
  katkhold: { by: 0, lb: [-3, 0], lf: [3, 0], ab: 'back', af: 'out', w: 'strike', pl: 1 },
  // the rogue: thrust (atk1); an overhand cut, dagger raised (rcut0) then driven down and out (rcut1); a turning cut
  // (spun: drawHero shows its first frames from behind), ending in a low lunge (rlunge)
  rcut0: { by: -1, lb: [-2, 0], lf: [2, 1], ab: 'back', af: 'high', w: 'up' },
  rcut1: { by: 1, lb: [-3, 0], lf: [4, 0], ab: 'back', af: 'low', w: 'dfwd' },
  rlunge: { by: 2, lb: [-5, 0], lf: [4, 0], ab: 'up', af: 'out', w: 'strike' },
  // the rogue's first cut, drawn back for a moment before it lands (the attack weight pass, 2026-12-23)
  rwind: { by: 1, lb: [-2, 0], lf: [2, 0], ab: 'out', af: 'back', w: 'windup' },
  // the monk: the fist chambered at the hip (mchamber), the jab leaning in (mjab), the cross (punch2), a crouch
  // (squat) and the uppercut (upper)
  mchamber: { by: 1, lb: [-2, 0], lf: [2, 0], ab: 'out', af: 'back', w: 'windup' },
  mjab: { by: 1, lb: [-4, 0], lf: [4, 0], ab: 'back', af: 'out', w: 'strike' },
  // the wizard: a push off the staff (atk0, atk1); a twirl, the staff low (wtwirl), swept up and forward (wsweep);
  // the staff overhead (wcharge0), then both hands thrust out for a burst (wburst)
  wtwirl: { by: 0, lb: [-2, 0], lf: [2, 0], ab: 'out', af: 'low', w: 'dfwd' },
  wsweep: { by: -1, lb: [-3, 0], lf: [3, 1], ab: 'back', af: 'rise', w: 'ufwd' },
  wburst: { by: 1, lb: [-4, 0], lf: [4, 0], ab: 'out', af: 'out', w: 'strike' },
  // calling the lightning: the staff hoisted high in both hands, stretched up tall (wraise), then driven down into the
  // ground in front, the wizard crouched over it (wslam; user request 2026-12-22: "Have the wizard do a gandalf and stab his staff into the ground
  // during that delay")
  wraise: { by: -1, lb: [-3, 0], lf: [2, 0], ab: 'up', af: 'high', w: 'hoist' },
  wslam: { by: 2, lb: [-3, 0], lf: [4, 0], ab: 'fwd', af: 'fwd', w: 'plant' },
  // the ranger between shots: reaching back over the shoulder to the quiver (rreach), then nocking (rcharge1)
  rreach: { by: 1, lb: [-3, 0], lf: [3, 0], ab: 'upback', af: 'fwd', w: 'rest' },
};

/* A class's own version of a shared pose. The monk's (user reports 2026-12-23: "the monk visually looks like he's facing
 * both towards the left and towards the right at the same time", "the issue is more the body positioning"): with no
 * weapon to point the way, standing straight with its arms down said nothing about where it faced. It stands in a guard:
 * feet wide, the far palm reaching out ahead (far), the near fist drawn back at the hip with the elbow behind (chamber),
 * and runs leaning forward. lean: how far the body above the sash is ahead of the legs, px. */
const HERO_CLASS_POSES = {
  knight: {}, ranger: {}, rogue: {}, wizard: {}, // (filled in below: READY and the walk)
  monk: {
    idle0: { by: 0, lb: [-4, 0], lf: [2, 0], near: [3, 4, 0, 0], far: [-3, -5, 0, 0], ab: 'far', af: 'chamber', w: 'rest', lean: 1 },
    idle1: { by: 1, lb: [-4, 0], lf: [2, 0], near: [3, 4, 0, 0], far: [-3, -5, 0, 0], ab: 'far', af: 'chamber', w: 'rest', lean: 1 },
    idle2: { by: 0, lb: [-4, 0], lf: [2, 0], near: [3, 4, 0, 0], far: [-3, -5, 0, 0], ab: 'far', af: 'chamber', w: 'rest', lean: 1 },
    idle3: { by: 0, lb: [-4, 0], lf: [2, 0], near: [3, 4, 0, 0], far: [-3, -5, 0, 0], ab: 'far', af: 'chamber', w: 'rest', lean: 1, blink: true },
  },
};

/* The walk (user report 2026-12-23: "the walking animations are a little awkward too", "it applies to all"): it was four
 * frames of straight legs sliding apart and together. Now eight, each leg going through RUN_LEG half a cycle apart:
 * [knee, foot, lift, tilt], px ahead of the hip; tilt 1 the toe up as the heel lands, -1 the heel up as the toe pushes
 * off. The body dips as the weight comes down on a foot and rises over it, the arms swing against the legs, and the
 * upper body leans into it (tilt, px at the head: buildHeroSprites). heroPose picks the frame from the ground covered. */
const RUN_FRAMES = 8, RUN_STEP_PX = 6;
// (the legs are 4 px wide with 5 px boots, the hips 1 px higher than standing: at 3 px, once they split apart they looked too
// small for the body: user report 2026-12-23, "now the legs and feet seem too small ... We need something in between")
const RUN_LEG = [[2, 5, 0, 1], [2, 2, 0, 0], [1, -1, 0, 0], [0, -4, 0, -1], [-1, -5, 1, -1], [1, -3, 3, -1], [3, 1, 3, 0], [4, 5, 1, 1]];
const RUN_BY = [-1, 0, -1, -2], RUN_NEAR = ['back', 'back', 'down', 'fwd', 'fwd', 'fwd', 'down', 'back'];
for (let i = 0; i < RUN_FRAMES; i++) {
  const near = RUN_LEG[i], far = RUN_LEG[(i + 4) % 8];
  // lb, lf: the feet, as the other poses give them (from 13 and 17; the walk's hips are at 14 and 15, close, so each leg clears the other)
  const p = { by: RUN_BY[i % 4], lb: [far[1] + 1, far[2]], lf: [near[1] - 2, near[2]], ab: RUN_NEAR[(i + 4) % 8], af: RUN_NEAR[i], w: 'run', near, far, tilt: 2 };
  HERO_POSES['run' + i] = p;
  // the monk runs with its fists up: near and far take turns ahead
  HERO_CLASS_POSES.monk['run' + i] = Object.assign({}, p, i < 3 || i === 7 ? { ab: 'far', af: 'chamber' } : { ab: 'back', af: 'fwd' });
  // the wizard walks upright (user report 2026-12-23: "wizard leans too far forward when walking. His legs look disconnected
  // from the body at the hip": the lean slid the robe's top off its skirt)
  HERO_CLASS_POSES.wizard['run' + i] = Object.assign({}, p, { tilt: 0 });
  // the knight runs behind its shield, the sword in the back hand as it stands (knightSword)
  HERO_CLASS_POSES.knight['run' + i] = Object.assign({}, p, { af: 'back', w: 'run', tilt: 1 });
}
/* Ready stances (2026-12-23, after the user's "take a look at shovel knight for inspiration": what reads there is feet
 * planted apart with a gap between them and the weapon held clear of the body, and the standing pose, the one seen most,
 * says who the character is). These stood with feet together and arms down. The legs are the walk's, so standing and
 * walking match. The knight on guard, the ranger square with the bow out, the rogue low with the dagger ahead. */
const READY = {
  knight: { by: 0, near: [1, 2, 0, 0], far: [-1, -3, 0, 0], ab: 'down', af: 'back', w: 'rest' },
  ranger: { by: 0, near: [1, 2, 0, 0], far: [-1, -3, 0, 0], ab: 'back', af: 'fwd', w: 'rest' },
  rogue: { by: 1, near: [3, 3, 0, 0], far: [-2, -4, 0, 0], ab: 'back', af: 'fwd', w: 'rest', tilt: 1 },
};
/* Attack poses with weight (user 2026-12-23: "shovel knight has great attack weight and animations too. If we need to
 * resize a bunch of stuff to get things to read more clearly, we can"). Filmed frame by frame: the monk's cross was drawn
 * wholly behind its body and its fists were 2 px, the rogue's first cut had no wind-up. Strikes now stride out on the
 * walk's legs and lean into the blow (tilt), with a big fist (fist: the near hand's; cross, sky: arm). Looks only: the hit
 * areas, damage and timing are the attacks' own. */
const STRIKES = {
  rogue: {
    rwind: { by: 1, near: [1, 1, 0, 0], far: [-2, -4, 0, 0], ab: 'out', af: 'back', w: 'windup' },
    atk1: { by: 1, near: [3, 5, 0, 0], far: [-3, -6, 0, -1], ab: 'back', af: 'out', w: 'strike', tilt: 2 },
    rcut1: { by: 1, near: [3, 5, 0, 0], far: [-3, -5, 0, -1], ab: 'back', af: 'low', w: 'dfwd', tilt: 2 },
    rlunge: { by: 2, near: [4, 7, 0, 0], far: [-4, -8, 0, -1], ab: 'up', af: 'out', w: 'strike', tilt: 3 },
  },
  monk: {
    mchamber: { by: 1, near: [2, 3, 0, 0], far: [-3, -5, 0, 0], ab: 'far', af: 'chamber', w: 'windup' },
    mjab: { by: 1, near: [3, 5, 0, 0], far: [-3, -6, 0, -1], ab: 'back', af: 'out', w: 'strike', tilt: 2, fist: true },
    punch2: { by: 1, near: [2, 4, 0, 0], far: [-3, -7, 0, -1], ab: 'cross', af: 'chamber', w: 'strike', tilt: 3 },
    upper: { by: -2, near: [2, 2, 0, 0], far: [-1, -3, 0, -1], ab: 'back', af: 'sky', w: 'strike', fist: true },
  },
};
for (const cls of Object.keys(STRIKES)) for (const n of Object.keys(STRIKES[cls])) {
  const p = STRIKES[cls][n];
  HERO_CLASS_POSES[cls][n] = Object.assign({ lb: [p.far[1] + 1, p.far[2]], lf: [p.near[1] - 2, p.near[2]] }, p);
}
// the wizard leans into a thrust and a sweep of the staff
for (const n of ['atk1', 'wsweep']) HERO_CLASS_POSES.wizard[n] = Object.assign({}, HERO_POSES[n], { tilt: 1 });
/* The ranger's shot (user report 2026-12-23: "ranger does not really have smear frames and feels clunky still"). It dropped
 * 2 px and rose again with every shot, and the bow went from aimed to hanging and back with nothing between. Now the bow
 * stays up and one motion runs through the whole recovery: the string snaps forward in a pale smear with the drawing hand
 * flung back (rsnap), follow-through (rloose), the hand to the quiver (rreach), an arrow on the string (rnock). */
const RANGER_SHOT = {
  rsnap: { by: 0, near: [2, 3, 0, 0], far: [-2, -4, 0, 0], ab: 'fling', af: 'aim', w: 'snap' },
  rloose: { by: 0, near: [2, 3, 0, 0], far: [-2, -4, 0, 0], ab: 'fling', af: 'aim', w: 'loose' },
  rreach: { by: 0, near: [1, 2, 0, 0], far: [-1, -3, 0, 0], ab: 'quiver', af: 'aim', w: 'loose' },
  rnock: { by: 0, near: [1, 2, 0, 0], far: [-1, -3, 0, 0], ab: 'out', af: 'aim', w: 'nock' },
  // three shots, each its own (user 2026-12-23: "ranger needs a little more variation on the basic attacks"; they were the
  // same to the pixel): upright; then dropped into a lunge with the bow canted over (2); then leaned back into a full draw
  // and stepped into it (3). The nock after each is the next one's stance, so the string can be read as it comes
  rnock2: { by: 2, near: [3, 5, 0, 0], far: [-3, -5, 0, 0], ab: 'out', af: 'aim', w: 'nockcant', tilt: 1 },
  rsnap2: { by: 3, near: [4, 6, 0, 0], far: [-4, -7, 0, -1], ab: 'fling', af: 'aim', w: 'snapcant', tilt: 2 },
  rloose2: { by: 3, near: [4, 6, 0, 0], far: [-4, -7, 0, -1], ab: 'fling', af: 'aim', w: 'loosecant', tilt: 2 },
  rnock3: { by: 0, near: [2, 3, 0, 0], far: [-3, -5, 0, 0], ab: 'out', af: 'aim', w: 'draw', tilt: -1 },
  rsnap3: { by: 0, near: [4, 6, 0, 0], far: [-3, -6, 0, -1], ab: 'fling', af: 'aim', w: 'snapbig', tilt: 2 },
  rloose3: { by: 0, near: [4, 6, 0, 0], far: [-3, -6, 0, -1], ab: 'fling', af: 'aim', w: 'loose', tilt: 2 },
};
for (const n of Object.keys(RANGER_SHOT)) { const p = RANGER_SHOT[n]; HERO_CLASS_POSES.ranger[n] = Object.assign({ lb: [p.far[1] + 1, 0], lf: [p.near[1] - 2, 0] }, p); }
/* The aimed, charged and special moves, after the strings (user 2026-12-23, "Yes, do those"). Filmed, they shared three
 * frozen poses: the bow still held an arrow it had shot, the throwing arm wound back after the dagger had gone, the staff
 * hung hidden behind the robe. Each now shows its cause on the frame it happens, with one clear extreme held. */
const AIMED = {
  knight: { kup: { by: -1, near: [2, 3, 0, 0], far: [-2, -4, 0, -1], ab: 'back', af: 'up', w: 'ufwd', pl: 1 },
    // the shield rush: driven in behind the shield, off the back foot, the plume streaming
    krush: { by: 2, near: [4, 6, 0, 0], far: [-4, -7, 0, -1], ab: 'out', af: 'out', w: 'special', pl: -1, tilt: 3 } },
  ranger: {
    bup0: { by: 1, near: [2, 3, 0, 0], far: [-2, -4, 0, 0], ab: 'fling', af: 'high', w: 'upsnap' },
    bup1: { by: 0, near: [2, 3, 0, 0], far: [-2, -4, 0, 0], ab: 'fling', af: 'high', w: 'uploose' },
    bdn0: { by: -2, near: [1, -1, 4, -1], far: [-1, -4, 5, -1], ab: 'fling', af: 'down', w: 'downsnap' },
    bdn1: { by: -2, near: [2, 0, 4, -1], far: [-1, -4, 5, -1], ab: 'fling', af: 'down', w: 'downloose' },
  },
  rogue: {
    rfling: { by: 1, near: [3, 5, 0, 0], far: [-3, -6, 0, -1], ab: 'back', af: 'out', w: 'none', tilt: 2 },
    rflung: { by: 1, near: [3, 5, 0, 0], far: [-3, -5, 0, 0], ab: 'back', af: 'low', w: 'none', tilt: 2 },
    rflingu: { by: 0, near: [2, 4, 0, 0], far: [-2, -5, 0, -1], ab: 'back', af: 'rise', w: 'none' },
    rflungu: { by: 0, near: [2, 4, 0, 0], far: [-2, -5, 0, 0], ab: 'back', af: 'out', w: 'none' },
    rup0: { by: 3, near: [3, 2, 0, 0], far: [-3, -4, 0, 0], ab: 'back', af: 'low', w: 'dfwd' },
    rup1: { by: -2, near: [1, 1, 0, -1], far: [-1, -3, 0, -1], ab: 'back', af: 'sky', w: 'up' },
    rdrop: { by: -2, near: [0, -3, 4, -1], far: [-3, -6, 6, -1], ab: 'upback', af: 'down', w: 'down', tilt: 1 },
  },
  wizard: {
    wdip: { by: 3, near: [2, 3, 0, 0], far: [-2, -4, 0, 0], ab: 'fwd', af: 'fwd', w: 'windup' },
    wsky: { by: -1, near: [2, 3, 0, 0], far: [-3, -4, 0, -1], ab: 'up', af: 'high', w: 'hoist' },
    wdown: { by: -2, near: [1, -1, 3, -1], far: [-1, -4, 4, -1], ab: 'upback', af: 'fwd', w: 'plunge' },
    wfire0: { by: 1, near: [4, 6, 0, 0], far: [-4, -7, 0, -1], ab: 'out', af: 'out', w: 'strike', tilt: 1 },
    wfire1: { by: 1, near: [3, 5, 0, 1], far: [-3, -6, 0, 0], ab: 'out', af: 'out', w: 'strike', tilt: -1 },
  },
  monk: {
    mpalm: { by: 2, near: [4, 7, 0, 0], far: [-4, -8, 0, -1], ab: 'back', af: 'out', w: 'strike', tilt: 3, fist: true },
    kick: { by: 0, lb: [-3, 2], lf: [0, 0], ab: 'back', af: 'chamber', w: 'run', kick: true, tilt: -2 },
  },
};
for (const cls of Object.keys(AIMED)) for (const n of Object.keys(AIMED[cls])) {
  const p = AIMED[cls][n];
  HERO_CLASS_POSES[cls][n] = p.near ? Object.assign({ lb: [p.far[1] + 1, p.far[2]], lf: [p.near[1] - 2, p.near[2]] }, p) : p;
}
/* Attacking on the move: the ranger and the wizard keep their full speed as they shoot, and with the attack's own legs they
 * skated. '<pose>_r<frame>' is the attack's upper body on the walk's legs (heroPose picks it while they move). */
const MOVING_SHOTS = { ranger: ['rsnap', 'rloose', 'rreach', 'rnock', 'rsnap2', 'rloose2', 'rnock2', 'rsnap3', 'rloose3', 'rnock3', 'bup0', 'bup1'], wizard: ['wdip', 'wsky', 'wfire0', 'wfire1', 'atk1', 'wtwirl', 'wsweep', 'wraise', 'wslam'] };
for (const cls of Object.keys(MOVING_SHOTS)) for (const n of MOVING_SHOTS[cls]) for (let i = 0; i < RUN_FRAMES; i++) {
  const up = HERO_CLASS_POSES[cls][n] || HERO_POSES[n], run = HERO_POSES['run' + i];
  HERO_CLASS_POSES[cls][n + '_r' + i] = Object.assign({}, run, { ab: up.ab, af: up.af, w: up.w, pl: up.pl, tilt: cls === 'ranger' ? 1 : 0 });
}
/* Holding attack, the knight coils: low behind the shield, the sword drawn back at the hip with its point ahead, ready to
 * drive into the charged stab. (The sword trailing behind was tried, in the run and in this: user 2026-12-23, "trailing
 * sword just looks weird on the knight. Doesn't fit the vibe".) */
Object.assign(HERO_CLASS_POSES.knight, {
  charge0: { by: 2, lb: [-5, 0], lf: [3, 0], near: [3, 5, 0, 0], far: [-3, -6, 0, 0], ab: 'fwd', af: 'coil', w: 'coil' },
  charge1: { by: 2, lb: [-3, 0], lf: [2, 1], near: [3, 4, 1, 0], far: [-2, -4, 0, 0], ab: 'fwd', af: 'coil', w: 'coil' },
});
for (const cls of Object.keys(READY)) for (let i = 0; i < 4; i++) {
  const r = READY[cls];
  HERO_CLASS_POSES[cls]['idle' + i] = Object.assign({ lb: [r.far[1] + 1, 0], lf: [r.near[1] - 2, 0] }, r, { by: r.by + (i === 1 ? 1 : 0), blink: i === 3 });
}

/* The wizard's legs without a robe over them (user 2026-12-23: "wizard's legs are weird again. He doesn't receive his robe
 * immediately, so skipping the fix is showing"). His poses were fixed for the robed look, which draws only his feet; in
 * office clothes the same poses showed the old straight legs, standing apart from the hips, and the walk's full stride
 * under a body that doesn't lean. pose.legs are for that look only (leg, below); the robed look reads near, lb and lf as
 * before. The walk and the wide
 * stances step WIZARD_STEP as far, close to what the robe allows. */
const WIZARD_STEP = 0.7;
const WIZARD_LEGS = {
  idle0: [[1, 2, 0, 0], [-1, -3, 0, 0]], idle1: [[1, 2, 0, 0], [-1, -3, 0, 0]], idle2: [[1, 2, 0, 0], [-1, -3, 0, 0]], idle3: [[1, 2, 0, 0], [-1, -3, 0, 0]],
  jump: [[3, 2, 3, 0], [-1, -3, 1, -1]], fall: [[2, 3, 1, 0], [-1, -3, 3, -1]], glide: [[2, 1, 2, 0], [-1, -4, 4, -1]], hurt: [[2, 4, 0, 1], [-1, -2, 0, 0]], flip0: [[3, 2, 4, 0], [1, -1, 4, 0]],
  atk0: [[1, 2, 0, 0], [-2, -4, 0, 0]], atk1: [[3, 4, 0, 0], [-2, -5, 0, -1]], wtwirl: [[2, 3, 0, 0], [-2, -4, 0, 0]], wsweep: [[3, 4, 0, 0], [-2, -5, 0, -1]],
  wburst: [[3, 4, 0, 0], [-3, -5, 0, 0]], wraise: [[1, 2, 0, 0], [-1, -3, 0, 0]], wslam: [[4, 5, 0, 0], [-3, -5, 0, -1]],
  wcharge0: [[2, 3, 0, 0], [-2, -4, 0, 0]], wcharge1: [[2, 3, 1, 0], [-1, -3, 0, 0]], sp0: [[2, 3, 0, 0], [-2, -4, 0, 0]], sp1: [[2, 4, 0, 0], [-2, -4, 0, -1]], uatk: [[2, 3, 0, 0], [-1, -3, 0, 0]],
};
for (const n of Object.keys(WIZARD_LEGS)) HERO_CLASS_POSES.wizard[n] = Object.assign({}, HERO_CLASS_POSES.wizard[n] || HERO_POSES[n], { legs: { near: WIZARD_LEGS[n][0], far: WIZARD_LEGS[n][1] } });
for (const n of Object.keys(HERO_CLASS_POSES.wizard)) {
  const p = HERO_CLASS_POSES.wizard[n], short = ([k, f, up, tilt]) => [Math.round(k * WIZARD_STEP), Math.round(f * WIZARD_STEP), up, tilt];
  if (p.near) HERO_CLASS_POSES.wizard[n] = Object.assign({}, p, { legs: { near: short(p.near), far: short(p.far) } });
}

/** The office look's legs for a pose that has none from the hip yet (user 2026-12-23, after the wizard's: "Yes, fix them
 *  too"): the poses give only where the feet go (lb, lf), and straight legs stood there apart from the hips, like a
 *  table's. The feet stay where they were, each now on a leg from the hip with a knee. Null: draw the pose as it is (its
 *  own near and far legs, a kick, the dive, a crouch). */
const AIR_LEGS = { jump: WIZARD_LEGS.jump, fall: WIZARD_LEGS.fall, flip0: WIZARD_LEGS.flip0, glide: WIZARD_LEGS.glide };
function officeLegs(poseName, pose) {
  if (pose.legs) return pose.legs;
  if (pose.near || pose.kick || pose.stomp || pose.duck) return null;
  if (AIR_LEGS[poseName]) return { near: AIR_LEGS[poseName][0], far: AIR_LEGS[poseName][1] };
  const far = pose.lb[0] - 1, near = pose.lf[0] + 2; // (from the hips at 14 and 15, not 13 and 17)
  return { near: [Math.round(near * 0.7), near, pose.lf[1], 0], far: [Math.round(far * 0.6), far, pose.lb[1], far <= -5 || pose.lb[1] > 1 ? -1 : 0] };
}

function drawHeroFrame(g, cls, poseName, tick) {
  let P = HERO_PAL[cls] || HERO_PAL.monk; // (the class's item gear recolours it below)
  const pose = (HERO_CLASS_POSES[cls] && HERO_CLASS_POSES[cls][poseName]) || HERO_POSES[poseName] || HERO_POSES.idle0;
  const d = painter(g);
  const jointed = heroLook === 'office' ? officeLegs(poseName, pose) : null;
  const by = pose.by;
  const legTop = 25 + by;
  const tY = 17 + by;          // torso top
  const hY = 8 + by;           // head top
  const wave = tick % 2;       // cloth flutter

  // ---- helpers ------------------------------------------------------------
  const arm = (sx, sy, kind, col, hand) => {
    // returns hand position
    switch (kind) {
      case 'fwd': d.r(sx, sy, 2, 2, col); d.r(sx + 1, sy + 2, 2, 2, col); d.r(sx + 2, sy + 4, 2, 1, hand); return [sx + 3, sy + 4];
      case 'back': d.r(sx, sy, 2, 2, col); d.r(sx - 1, sy + 2, 2, 2, col); d.r(sx - 2, sy + 4, 2, 1, hand); return [sx - 2, sy + 4];
      case 'out': d.r(sx, sy, 5, 2, col); d.r(sx + 5, sy, 2, 2, hand); return [sx + 6, sy];
      case 'up': d.r(sx, sy - 3, 2, 4, col); d.r(sx + 1, sy - 5, 2, 2, hand); return [sx + 2, sy - 5];
      case 'upback': d.r(sx - 1, sy - 3, 2, 4, col); d.r(sx - 2, sy - 5, 2, 2, hand); return [sx - 2, sy - 5];
      case 'high': d.r(sx + 1, sy - 2, 2, 3, col); d.r(sx + 2, sy - 5, 2, 3, col); d.r(sx + 2, sy - 7, 2, 2, hand); return [sx + 3, sy - 7];
      // (the combo strings, 2026-12-22) reaching down and forward, and up and forward
      case 'low': d.r(sx, sy, 2, 2, col); d.r(sx + 2, sy + 2, 2, 2, col); d.r(sx + 4, sy + 4, 2, 2, hand); return [sx + 5, sy + 5];
      case 'rise': d.r(sx, sy - 1, 2, 2, col); d.r(sx + 2, sy - 3, 2, 2, col); d.r(sx + 4, sy - 5, 2, 2, hand); return [sx + 5, sy - 5];
      // reaching forward at the waist (the knight's sweep)
      case 'waist': d.r(sx, sy, 2, 2, col); d.r(sx + 2, sy + 2, 3, 2, col); d.r(sx + 5, sy + 3, 2, 2, hand); return [sx + 6, sy + 3];
      // the ranger's bow arm at full draw: straight out, a little down, so the bow sits where the arrow leaves
      case 'aim': d.r(sx, sy, 3, 2, col); d.r(sx + 3, sy + 1, 2, 2, col); d.r(sx + 5, sy + 2, 2, 2, col); d.r(sx + 6, sy + 3, 2, 2, hand); return [sx + 7, sy + 3];
      // the knight's sword arm drawn right back, the elbow behind (the charged stab's wind-up)
      case 'coil': d.r(sx - 2, sy, 3, 2, col); d.r(sx - 4, sy + 2, 3, 2, col); d.r(sx - 7, sy + 3, 3, 2, hand); return [sx - 6, sy + 4];
      // the monk's guard: the far arm out ahead past the body, palm up; the near one bent, elbow behind, fist at the hip
      case 'far': d.r(sx + 7, sy + 1, 4, 2, col); d.r(sx + 11, sy, 2, 2, col); d.r(sx + 12, sy - 2, 2, 3, hand); return [sx + 13, sy - 1];
      // the ranger's drawing hand: flung back as the string goes, then up to the quiver for an arrow
      case 'fling': d.r(sx - 2, sy, 3, 3, col); d.r(sx - 5, sy + 1, 4, 2, col); d.r(sx - 7, sy + 1, 2, 2, hand); return [sx - 6, sy + 1];
      case 'quiver': d.r(sx - 3, sy - 1, 4, 3, col); d.r(sx - 4, sy - 3, 2, 3, col); d.r(sx - 4, sy - 5, 2, 2, hand); d.r(sx - 4, sy - 7, 1, 3, '#e04040'); d.r(sx - 2, sy - 6, 1, 2, '#e8e0c0'); return [sx - 3, sy - 3];
      // the cross: the far arm driven right out past the body, a big fist on it; the uppercut: straight up ahead of the face
      case 'cross': d.r(sx + 7, sy + 1, 8, 2, col); d.r(sx + 14, sy - 1, 5, 5, hand); d.r(sx + 14, sy + 3, 5, 1, P.wrapDD || hand); d.r(sx + 18, sy, 1, 3, P.wrap || hand); return [sx + 16, sy + 1];
      case 'sky': d.r(sx + 1, sy - 1, 4, 3, col); d.r(sx + 3, sy - 8, 3, 8, col); d.r(sx + 3, sy - 10, 3, 2, hand); return [sx + 4, sy - 11];
      case 'chamber': d.r(sx - 1, sy, 2, 2, col); d.r(sx - 3, sy + 2, 3, 2, col); d.r(sx - 1, sy + 3, 2, 2, col); d.r(sx + 1, sy + 3, 2, 2, hand); return [sx + 2, sy + 4];
      default: d.r(sx, sy, 2, 5, col); d.r(sx, sy + 5, 2, 1, hand); return [sx + 1, sy + 5];
    }
  };
  let legs = 0; // (every class draws the far leg first, then the near)
  const leg = (x, lift, col, colD, boot, bootD, kick, bootL) => { // (bootL: a lit toe and a cuff on the boot)
    const L = jointed || pose, step = L.near ? (legs++ ? L.near : L.far) : null;
    if (step) { // the walk: thigh from the hip to the knee, shin down to the foot (RUN_LEG)
      const [k, f, up, tilt] = step, hip = step === L.far ? 14 : 15, bot = 30 - up, n = Math.max(1, bot - 2 - legTop);
      for (let i = 0; i < n; i++) {
        const u = n > 1 ? i / (n - 1) : 1, off = Math.round(u < 0.5 ? k * u * 2 : k + (f - k) * (u * 2 - 1));
        d.r(hip + off, legTop + i, 4, 1, col); d.r(hip + off, legTop + i, 1, 1, colD);
      }
      const fx = hip + f;
      if (tilt > 0) { // the heel landing, the toe up
        d.r(fx, bot - 2, 4, 3, boot); d.r(fx + 3, bot - 3, 2, 3, boot); d.r(fx, bot, 3, 1, bootD); if (bootL) d.r(fx + 3, bot - 3, 2, 1, bootL);
      } else if (tilt < 0) { // pushing off the toe, the heel up
        d.r(fx - 1, bot - 3, 4, 2, boot); d.r(fx, bot - 1, 5, 1, boot); d.r(fx + 2, bot, 3, 1, bootD); d.r(fx - 1, bot - 2, 1, 1, bootD); if (bootL) d.r(fx + 3, bot - 1, 2, 1, bootL);
      } else { d.r(fx, bot - 2, 4, 1, boot); d.r(fx, bot - 1, 5, 2, boot); d.r(fx, bot, 5, 1, bootD); if (bootL) d.r(fx + 3, bot - 1, 2, 1, bootL); }
      return;
    }
    if (kick) { // horizontal kick
      d.r(x - 1, legTop - 2, 6, 5, col); d.r(x + 4, legTop - 2, 6, 4, col); d.r(x - 1, legTop + 2, 6, 1, colD); d.r(x + 5, legTop + 1, 5, 1, colD);
      d.r(x + 10, legTop - 4, 3, 7, boot); d.r(x + 9, legTop - 2, 2, 4, boot); d.r(x + 12, legTop - 4, 1, 7, bootD);
      return;
    }
    if (pose.duck) {
      // crouched: the thigh juts forward as a knee above the boot
      d.r(x + 1, 27, 4, 2, col); d.r(x + 1, 28, 4, 1, colD);
      d.r(x, 29, 4, 1, boot); d.r(x, 30, 4, 1, bootD);
      return;
    }
    const bot = 30 - lift;
    const h = Math.max(2, bot - legTop + 1);
    d.r(x, legTop, 3, h - 2, col);
    d.r(x, legTop, 1, h - 2, colD);
    d.r(x, bot - 1, 4, 2, boot);
    d.r(x, bot, 4, 1, bootD);
    if (bootL) { if (h > 3) d.r(x, bot - 2, 3, 1, boot); d.r(x + 2, bot - 1, 2, 1, bootL); }
  };
  const eye = (x, y) => { if (pose.blink) d.r(x, y + 1, 2, 1, '#2a1a2a'); else { d.r(x, y, 1, 2, '#ffffff'); d.r(x + 1, y, 1, 2, '#1a1020'); } };

  // ---- class gear, one piece at a time (shared by the classic heroes and the office look) ----------
  // earned gear (the office look only; 57-gear.js): the colours of each slot's piece, or null
  const GP = heroLook === 'office' ? heroGearOf(cls) : [];
  const gt = (slot) => (GP[slot] ? gearTint(cls, slot, GP[slot]) : null);
  { // the item (the 4th slot) recolours the class's own weapon: the bow, the knives' blades, the staff's gem, the hand wraps
    const it = gt(3);
    if (it && cls === 'ranger') P = Object.assign({}, P, { bow: it.m, bowD: it.d, string: it.l, stringD: it.l });
    else if (it && cls === 'rogue') P = Object.assign({}, P, { metal: it.l, metalD: it.m });
    else if (it && cls === 'wizard') P = Object.assign({}, P, { gem: it.m, gemD: it.d, staff: GP[3] === 'sturdy' ? '#6a6e7a' : P.staff });
    else if (it && cls === 'monk') P = Object.assign({}, P, { wrap: it.m, wrapD: it.d });
  }
  const shieldT = gt(3), SH = shieldT ? { a: shieldT.m, ad: shieldT.d, g: shieldT.l } : { a: P.accent, ad: P.accentD, g: P.gold };
  const knightBlocking = cls === 'knight' && (pose.w === 'special' || pose.w === 'special2');
  // the shield on the front arm (user report 2026-12-23: "the shield looks more like a backpack. It should be in the front
  // hand"; it hung on the back). It goes where that arm goes: ahead at rest, swung back behind the body as the sword cuts.
  // It is carried low and smaller than the raised one (knightFrontShield): it only blocks while special is held
  const knightCarriedShield = () => {
    const swung = !carried && (pose.ab === 'back' || pose.ab === 'upback'), x = swung ? 6 : 20, y = tY + (swung ? 0 : pose.duck ? -2 : -1);
    d.r(x, y, 7, 8, SH.g); d.r(x + 1, y + 8, 5, 1, SH.g); d.r(x + 2, y + 9, 3, 1, SH.ad); // the rim, tapering to a point
    d.r(x + 1, y + 1, 5, 7, SH.a); d.r(x + 2, y + 8, 3, 1, SH.a); d.r(x + 5, y + 1, 1, 7, SH.ad);
    d.r(x + 3, y + 2, 1, 5, SH.g); d.r(x + 2, y + 3, 3, 1, SH.g); // a small cross
    if (!shieldT) { d.r(x + 6, y + 1, 1, 7, P.goldD); d.p(x, y, P.goldL); d.r(x + 1, y + 1, 1, 2, P.accentL); }
  };
  const knightHelmet = () => {
    d.r(11, hY + 1, 10, 8, P.metal); d.r(12, hY, 8, 1, P.metal);
    d.r(11, hY + 1, 2, 8, P.metalD); d.r(13, hY + 1, 3, 1, P.metalL); d.r(13, hY + 2, 1, 2, P.metalL);
    d.r(15, hY + 4, 6, 2, '#1a1020'); // visor slit
    if (!pose.blink) d.r(18, hY + 4, 1, 1, '#7af0ff');
    d.r(16, hY + 7, 5, 1, P.metalD); d.r(20, hY + 2, 1, 6, P.metalD);
    // (the detail pass, 2026-12-23: the back plate in shadow, a brow ridge over the visor, breathing holes, rivets)
    d.r(11, hY + 2, 1, 7, P.metalDD); d.r(14, hY + 3, 7, 1, P.metalM); d.r(13, hY + 8, 7, 1, P.metalD);
    d.r(17, hY + 6, 1, 1, P.metalDD); d.r(19, hY + 6, 1, 1, P.metalDD); d.r(16, hY + 7, 5, 1, P.metalD); d.r(18, hY + 1, 1, 1, P.metalM);
    // plume (it lags the body, pose.pl: -1 streams back and low while a swing drives forward, +1 swings forward and up
    // as the body stops on the hold; user request 2026-12-22, after the research: loose parts trail a frame or two)
    const pl = pose.pl || 0, px = pl > 0 ? 2 : pl < 0 ? -2 : 0, py = pl > 0 ? -1 : pl < 0 ? 1 : 0;
    d.r(12, hY - 2, 4, 2, P.accent); d.r(9 - wave + px, hY - 1 + py, 4, 2, P.accent); d.r(7 - wave + px * 2, hY + 1 + py * 2, 3, 2, P.accentD); d.r(13, hY - 2, 2, 1, P.accentL); d.r(10 - wave + px, hY - 1 + py, 2, 1, P.accentL); d.r(9 - wave + px, hY + py, 3, 1, P.accentD);
  };
  // the sword reads bolder (user decision 2026-12-22, over an axe for the knight): a 3 px blade with a bright edge, and
  // a wider crossguard; the diagonal blades (dfwd, ufwd, overback) are the combo string's in-between angles
  const diagBlade = (hx, hy, sx, sy, len, blade, bladeD, edge) => { // a blade from the hand along (sx, sy), 1 px a step
    for (let i = 1; i <= len; i++) { d.r(hx + sx * i, hy + sy * i, 2, 2, blade); d.p(hx + sx * i + (sx > 0 ? 1 : 0), hy + sy * i + 1, bladeD); }
    d.p(hx + sx * (len + 1), hy + sy * (len + 1), edge);
    d.r(hx - 1, hy - 1, 3, 3, P.gold); d.p(hx - sx * 2, hy - sy * 2, '#6a4a2a'); // crossguard, pommel
  };
  // carried (standing, walking, crouching, in the air): the knight grips its sword in the hand furthest from the front, at
  // the back hip, and the blade crosses low past the body (user 2026-12-23: "shovel knight holds his shovel in the hand
  // furthest away from "front" to give space for it"; the front hand holds the shield). It was held up and ahead at one
  // angle, which stuck out and looked like a strike. The blade dips and rises with the step (swayOf)
  const carried = pose.w === 'coil' || pose.w === 'rest' || pose.w === 'run' || pose.w === 'drop' || pose.w === 'glide';
  const swayOf = () => { const r = /^run(\d)/.exec(poseName); if (r) return [1, 2, 1, -1, 1, 2, 1, -1][+r[1]]; return { idle1: 1, idle2: 1, jump: 2, fall: -2, duck: -1, squat: 2, glide: -3 }[poseName] || 0; };
  const slantBlade = (hx, hy, dx, dy, blade, bladeD, edge) => { // a blade from the hand to (dx, dy) away, 3 px thick, any slant
    const flat = Math.abs(dx) >= Math.abs(dy), n = Math.max(Math.abs(dx), Math.abs(dy)), sx = Math.sign(dx), sy = Math.sign(dy) || 1;
    for (let i = 1; i < n; i++) { const x = hx + Math.round((dx * i) / n), y = hy + Math.round((dy * i) / n); if (x >= 11 && x <= 26) { d.p(x, y - 2, '#140c1c'); d.p(x, y + 2, '#140c1c'); } } // (dark round the blade where it crosses the body and the shield)
    for (let i = 1; i <= n; i++) {
      const x = hx + Math.round((dx * i) / n), y = hy + Math.round((dy * i) / n), tip = i > n - 1;
      if (flat) { if (!tip) d.p(x, y - 1, edge); d.p(x, y, tip ? edge : blade); if (i < n - 1) d.p(x, y + 1, bladeD); }
      else { d.p(x, y, blade); if (!tip) d.p(x + sx, y, edge); if (i < n - 1) d.p(x - sx, y, bladeD); }
    }
    if (flat) d.r(hx + sx, hy - 2, 1, 5, P.gold); else d.r(hx - 2, hy + sy, 5, 1, P.gold);
    d.p(hx - sx, hy, '#6a4a2a'); d.r(hx - (sx < 0 ? 0 : 0), hy, 1, 1, P.gold);
  };
  const knightSword = (hx, hy) => {
    const blade = '#e8eef8', bladeD = '#9aa4b8', edge = '#ffffff';
    if (pose.w === 'coil') {
      slantBlade(hx, hy, 17, 1, blade, bladeD, edge);
      d.r(hx - 2, hy - 1, 2, 2, '#6a4a2a'); d.p(hx - 3, hy - 1, P.gold); d.r(hx - 1, hy - 1, 2, 3, P.metalD);
      return;
    }
    if (carried) {
      const dy = Math.min(7 - swayOf(), 29 - hy); // (never into the ground, in a crouch)
      slantBlade(hx, hy, 15, dy, blade, bladeD, edge);
      d.r(hx - 2, hy - 1, 2, 2, '#6a4a2a'); d.p(hx - 3, hy - 1, P.gold); d.r(hx - 1, hy - 1, 2, 3, P.metalD); // the grip, the pommel, the fist
      return;
    }
    if (pose.w === 'windup') {
      d.r(hx - 9, hy - 2, 9, 3, blade); d.r(hx - 9, hy, 9, 1, bladeD); d.r(hx - 8, hy - 2, 8, 1, edge); d.r(hx, hy - 3, 1, 5, P.gold);
    } else if (pose.w === 'smearOver' || pose.w === 'smearDown') {
      // a smear frame (user request 2026-12-22, after the research: one frame of the blade's blur bridges the wind-up
      // and the strike): the blade's path as a pale fan, from behind the shoulder over the top to the front (the
      // slash), or from overhead down to the front (the chop), its bright edge leading
      const [a0, a1] = pose.w === 'smearOver' ? [Math.PI, 0.15] : [-Math.PI / 2, 0.7];
      for (let a = a0; a0 > a1 ? a >= a1 : a <= a1; a += (a1 - a0) / 48) { // (dense: gaps between rays get outlined into stripes)
        const lead = Math.abs(a - a1) < 0.4;
        for (let r = 3; r <= 10; r++) d.p(Math.round(hx + Math.cos(a) * r), Math.round(hy - (pose.w === 'smearOver' ? Math.sin(a) : -Math.sin(a)) * r), lead ? (r > 8 ? edge : blade) : r > 8 ? '#cfe0f4' : '#b8c8e0');
      }
      d.r(hx - 1, hy - 1, 3, 3, P.gold);
    } else if (pose.w === 'ufwd') { // up and forward: the up slash's end
      diagBlade(hx, hy, 1, -1, 9, blade, bladeD, edge);
    } else if (pose.w === 'dfwd') { // down and forward: the slash's follow-through, the chop's end
      diagBlade(hx, hy, 1, 1, 9, blade, bladeD, edge);
    } else if (pose.w === 'overback') { // over the shoulder, point up and back: the sweep's end, the chop's start
      diagBlade(hx, hy, -1, -1, 9, blade, bladeD, edge);
    } else if (pose.w === 'strike') {
      d.r(hx + 1, hy - 1, 11, 3, blade); d.r(hx + 1, hy + 1, 11, 1, bladeD); d.r(hx + 2, hy - 1, 10, 1, edge); d.r(hx + 12, hy, 1, 1, blade); d.r(hx, hy - 2, 1, 5, P.gold);
    } else if (pose.w === 'up') {
      // sword raised straight up: pommel under the fist, crossguard above it, blade to the top of the frame
      d.r(hx - 1, hy + 2, 2, 1, '#6a4a2a'); d.r(hx - 3, hy - 1, 6, 1, P.gold);
      d.r(hx - 2, hy - 9, 3, 8, blade); d.r(hx, hy - 9, 1, 8, bladeD); d.r(hx - 2, hy - 9, 1, 7, edge); d.r(hx - 1, hy - 10, 1, 1, blade);
    } else if (pose.w === 'down') {
      // reverse grip: pommel above the fist, crossguard below it, blade to the bottom of the frame
      d.r(hx - 1, hy - 3, 2, 3, '#6a4a2a'); d.r(hx - 1, hy - 4, 2, 1, P.gold);
      d.r(hx - 3, hy + 1, 6, 1, P.gold);
      d.r(hx - 2, hy + 2, 3, 31 - hy - 2 + 1, blade); d.r(hx, hy + 2, 1, 31 - hy - 2 + 1, bladeD); d.r(hx - 2, hy + 2, 1, 31 - hy - 2, edge);
    }
  };
  const knightFrontShield = () => { // big shield held in front
    d.r(21, tY - 3, 6, 13, SH.a); d.r(21, tY - 3, 6, 1, SH.g); d.r(21, tY + 9, 6, 1, SH.ad); d.r(26, tY - 2, 1, 11, SH.ad);
    d.r(23, tY - 2, 2, 11, SH.g); d.r(21, tY + 2, 6, 2, SH.g); d.r(22, tY - 2, 1, 3, shieldT ? shieldT.l : '#ff8a7a');
    if (GP[3] === 'signature') for (let k = 0; k < 4; k++) d.r(22 + (k % 2) * 2, tY + k * 2 - 1, 1, 1, shieldT.d); // dragon scales
  };
  const rangerQuiver = () => { d.r(10, tY - 1, 3, 8, P.leather); d.r(10, tY, 1, 7, P.leatherD); d.r(10, tY - 1, 3, 1, P.leatherL); d.r(10, tY + 4, 3, 1, P.leatherD); d.r(10, tY - 3, 1, 2, P.accent); d.r(12, tY - 3, 1, 2, '#e04040'); d.r(11, tY - 2, 1, 1, P.accent); };
  const rangerBow = (hx, hy) => {
    if (pose.w === 'upsnap' || pose.w === 'uploose' || pose.w === 'downsnap' || pose.w === 'downloose') {
      // aimed up or down, the arrow gone: the string's path as a pale wedge from full draw, the limbs sprung toward the
      // shot (snap), then the bow at rest across the line of the shot, its string straight (loose)
      const u = pose.w.startsWith('up') ? -1 : 1, snap = pose.w.endsWith('snap'), bx = hx, byy = hy + u * 2;
      if (snap) for (let k = -5; k <= 5; k++) { const n = Math.round(9 * (1 - Math.abs(k) / 6)); d.r(bx + k, u < 0 ? byy : byy - n + 1, 1, n, Math.abs(k) < 2 ? '#ffffff' : '#fff2c8'); }
      else d.r(bx - 6, byy - u, 13, 1, P.string);
      const c = snap ? 1 : 0;
      d.r(bx - 7, byy - u + u * c * 2, 2, 1, P.bow); d.r(bx + 6, byy - u + u * c * 2, 2, 1, P.bow);
      d.r(bx - 5, byy + u * c, 3, 1, P.bow); d.r(bx + 3, byy + u * c, 3, 1, P.bow); d.r(bx - 5, byy + u * (c + 1), 3, 1, P.bow); d.r(bx + 3, byy + u * (c + 1), 3, 1, P.bow);
      d.r(bx - 2, u < 0 ? byy - 2 - c : byy + 1 + c, 5, 2, P.leatherD || P.bowD);
      heroTip = [bx, byy + u * 3];
    } else if (pose.w === 'up' || pose.w === 'down') {
      // bow held flat, arrow nocked and pointing straight up (overhead) or straight down (below the hand)
      const up = pose.w === 'up', bx = hx - 1, s = up ? -1 : 1, byy = up ? hy - 2 : hy + 2;
      d.r(bx - 6, byy - s, 2, 1, P.bow); d.r(bx - 4, byy, 2, 1, P.bow); d.r(bx - 2, byy + s, 5, 1, P.bow);
      d.r(bx + 3, byy, 2, 1, P.bow); d.r(bx + 5, byy - s, 2, 1, P.bow);
      d.line(bx - 6, byy - s, bx + 6, byy - s, P.string);
      if (up) { d.r(bx, byy - 7, 1, 9, '#c8a060'); d.r(bx - 1, byy - 7, 3, 1, '#e0e4ec'); d.r(bx, byy - 8, 1, 1, '#e0e4ec'); heroTip = [bx, byy - 8]; }
      else { d.r(bx, hy - 1, 1, 9, '#c8a060'); d.r(bx - 1, hy + 8, 3, 1, '#e0e4ec'); d.r(bx, hy + 9, 1, 1, '#e0e4ec'); heroTip = [bx, hy + 9]; }
    } else if (pose.w === 'draw') {
      // full draw: the limbs bent back, the string pulled to the nock 8 px behind the grip, the arrow on the rest
      // (its head just past the grip, where the shot leaves), the drawing hand at the nock
      const bx = hx, byy = hy + 1, nock = bx - 8;
      d.r(bx - 1, byy - 6, 1, 2, P.bow); d.r(bx, byy - 4, 1, 2, P.bow); d.r(bx + 1, byy - 2, 1, 5, P.bow); d.r(bx, byy + 3, 1, 2, P.bow); d.r(bx - 1, byy + 5, 1, 2, P.bow);
      d.line(bx - 1, byy - 6, nock, byy, P.string); d.line(nock, byy, bx - 1, byy + 6, P.string);
      d.r(nock, byy, 13, 1, '#c8a060'); d.r(bx + 4, byy - 1, 1, 3, '#e0e4ec'); d.r(bx + 5, byy, 1, 1, '#e0e4ec');
      d.r(nock - 1, byy - 1, 1, 1, '#e04040'); d.r(nock - 1, byy + 1, 1, 1, '#e04040'); // fletching
      d.r(nock - 1, byy - 1 + 1, 2, 2, P.skin || '#e8b090');
      heroTip = [bx + 5, byy]; // (the arrowhead: the glint, drawHero)
    } else if (pose.w === 'snapcant' || pose.w === 'loosecant' || pose.w === 'nockcant') {
      // the bow canted over for the low shot: shorter seen from the side, the top limb back, the lower one ahead
      const bx = hx + 1, byy = hy, at = [-1, 0, 1, 2, 2, 3, 3, 3, 2];
      if (pose.w === 'snapcant') for (let k = -3; k <= 3; k++) { const n = Math.round(11 * (1 - Math.abs(k) / 4)); d.r(bx + 1 - n, byy + k, n, 1, k === 0 ? '#ffffff' : '#fff2c8'); }
      else if (pose.w === 'loosecant') d.line(bx - 1, byy - 4, bx + 2, byy + 4, P.string);
      else { d.line(bx - 1, byy - 4, bx - 4, byy, P.string); d.line(bx - 4, byy, bx + 2, byy + 4, P.string); }
      at.forEach((o, i) => { const mid = i >= 3 && i <= 5; d.r(bx + o, byy + i - 4, 2, 1, mid ? P.leatherD || P.bowD : P.bow); if (!mid) d.r(bx + o, byy + i - 4, 1, 1, P.bowD); });
      if (pose.w === 'nockcant') { d.r(bx - 4, byy, 12, 1, '#c8a060'); d.r(bx + 7, byy - 1, 1, 3, '#e0e4ec'); d.r(bx + 8, byy, 1, 1, '#ffffff'); d.r(bx - 5, byy - 1, 1, 1, '#e04040'); d.r(bx - 5, byy + 1, 1, 1, '#e04040'); d.r(bx - 6, byy - 1, 2, 2, P.skin); }
      heroTip = [bx + 3, byy];
    } else if (pose.w === 'snapbig') {
      // the heavy shot's snap: the wedge from a full draw, longer and taller, the limbs sprung right forward
      const bx = hx + 1, byy = hy;
      for (let k = -6; k <= 6; k++) { const n = Math.round(14 * (1 - Math.abs(k) / 7)); d.r(bx + 1 - n, byy + k, n, 1, Math.abs(k) < 3 ? '#ffffff' : '#fff2c8'); }
      d.r(bx + 1, byy - 8, 2, 2, P.bow); d.r(bx + 2, byy - 6, 2, 3, P.bow); d.r(bx + 3, byy - 3, 2, 7, P.bow); d.r(bx + 2, byy + 4, 2, 3, P.bow); d.r(bx + 1, byy + 7, 2, 2, P.bow); d.r(bx + 4, byy - 1, 1, 3, P.leatherD || P.bowD);
      heroTip = [bx + 4, byy];
    } else if (pose.w === 'snap' || pose.w === 'nock') {
      // snap: a smear, the string's whole path from full draw as one pale wedge, the limbs sprung forward; nock: the next
      // arrow on the string, drawn a little
      const bx = hx + 1, byy = hy;
      if (pose.w === 'snap') {
        for (let k = -5; k <= 5; k++) { const w = Math.round(9 * (1 - Math.abs(k) / 6)); d.r(bx - w, byy + k, w, 1, Math.abs(k) < 2 ? '#ffffff' : '#fff2c8'); }
        d.r(bx + 1, byy - 7, 1, 2, P.bow); d.r(bx + 2, byy - 5, 1, 3, P.bow); d.r(bx + 2, byy - 2, 2, 5, P.bow); d.r(bx + 2, byy + 3, 1, 3, P.bow); d.r(bx + 1, byy + 6, 1, 2, P.bow); d.r(bx + 3, byy - 1, 1, 3, P.leatherD || P.bowD);
      } else {
        d.r(bx, byy - 6, 1, 2, P.bow); d.r(bx + 1, byy - 4, 1, 3, P.bow); d.r(bx + 2, byy - 1, 1, 3, P.leatherD || P.bowD); d.r(bx + 1, byy + 2, 1, 3, P.bow); d.r(bx, byy + 5, 1, 2, P.bow); d.r(bx, byy - 4, 1, 1, P.bowD); d.r(bx, byy + 4, 1, 1, P.bowD);
        d.line(bx, byy - 6, bx - 4, byy, P.string); d.line(bx - 4, byy, bx, byy + 6, P.string);
        d.r(bx - 4, byy, 11, 1, '#c8a060'); d.r(bx + 6, byy - 1, 1, 3, '#e0e4ec'); d.r(bx + 7, byy, 1, 1, '#ffffff'); d.r(bx - 5, byy - 1, 1, 1, '#e04040'); d.r(bx - 5, byy + 1, 1, 1, '#e04040'); d.r(bx - 6, byy - 1, 2, 2, P.skin);
      }
      heroTip = [bx + 2, byy];
    } else if (pose.w === 'strike' || pose.w === 'windup' || pose.w === 'special' || pose.w === 'special2' || pose.w === 'loose') {
      const bx = pose.w === 'windup' ? hx : hx + 1, byy = pose.w === 'special2' ? hy + 1 : hy;
      d.r(bx, byy - 6, 1, 2, P.bow); d.r(bx + 1, byy - 4, 1, 3, P.bow); d.r(bx + 2, byy - 1, 1, 3, P.bow); d.r(bx + 1, byy + 2, 1, 3, P.bow); d.r(bx, byy + 5, 1, 2, P.bow);
      const pull = pose.w === 'windup' ? -3 : 0;
      d.line(bx, byy - 6, bx + pull, byy, P.string); d.line(bx + pull, byy, bx, byy + 6, P.string);
      if (pose.w === 'windup') d.r(bx - 3, byy, 8, 1, '#c8a060');
      heroTip = [bx + 2, byy]; // (the bow's grip: the glint, drawHero)
    } else {
      // at rest: the string dulled (bright, it was all you saw of the bow), the limbs two tones, a wrapped grip in the fist
      d.line(hx, hy - 6, hx, hy + 5, P.stringD);
      d.r(hx, hy - 7, 1, 2, P.bow); d.r(hx + 1, hy - 5, 1, 2, P.bow); d.r(hx + 2, hy - 4, 1, 3, P.bow); d.r(hx + 3, hy - 1, 1, 3, P.leatherD); d.r(hx + 2, hy + 2, 1, 3, P.bow); d.r(hx + 1, hy + 4, 1, 2, P.bow); d.r(hx, hy + 5, 1, 2, P.bow);
      d.r(hx + 1, hy - 4, 1, 2, P.bowD); d.r(hx + 1, hy + 2, 1, 2, P.bowD); d.r(hx + 2, hy - 1, 1, 3, P.bowD);
      heroTip = [hx + 2, hy - 1];
    }
  };
  const rogueHood = (scarf) => { // hood + mask (+ the scarf round the neck)
    d.r(11, hY, 10, 9, P.main); d.r(12, hY - 1, 7, 1, P.main); d.r(11, hY, 2, 9, P.mainD); d.r(14, hY, 4, 1, P.mainL);
    d.r(15, hY + 3, 6, 3, P.skin);                 // eye strip
    d.r(15, hY + 6, 6, 3, P.mask);                 // mask
    if (scarf) { d.r(11, hY + 8, 10, 2, P.scarf); d.r(11, hY + 9, 10, 1, P.scarfD); }
    if (pose.blink) d.r(18, hY + 4, 2, 1, '#1a1020'); else { d.r(18, hY + 4, 2, 1, P.eye); d.r(19, hY + 4, 1, 1, '#1a1020'); }
    d.r(16, hY + 3, 4, 1, P.mainD);               // brow
    // (the detail pass, 2026-12-23: the hood's back in deep shadow, a lit rim round the face, a peak behind, folds in the mask)
    d.r(11, hY + 1, 1, 8, P.mainDD); d.r(14, hY + 2, 1, 7, P.mainM); d.r(15, hY + 2, 6, 1, P.mainDD); d.r(15, hY + 1, 5, 1, P.mainM); d.r(10, hY + 1, 1, 3, P.mainD);
    d.r(15, hY + 4, 1, 2, P.skinD); d.r(16, hY + 6, 4, 1, P.maskL); if (!scarf) d.r(17, hY + 8, 3, 1, '#1a1426'); d.r(20, hY + 5, 1, 1, P.skinD);
    if (scarf) { d.r(14, hY + 8, 5, 1, P.scarfL); d.r(11, hY + 8, 2, 1, P.scarfD); }
  };
  // (heroTip: where the blade's tip is drawn, for the backstab glint: drawHero)
  const rogueDagger = (hx, hy) => {
    if (pose.w === 'none') return; // (thrown)
    if (pose.w === 'strike') { d.r(hx + 1, hy - 1, 7, 1, '#ffffff'); d.r(hx + 1, hy, 9, 1, P.metal); d.r(hx + 1, hy + 1, 7, 1, P.metalD); d.r(hx, hy - 2, 1, 5, '#c8a040'); heroTip = [hx + 9, hy]; }
    else if (pose.w === 'special2' || pose.w === 'windup') { d.r(hx, hy - 4, 1, 4, P.metal); d.r(hx + 1, hy - 3, 1, 3, P.metalD); heroTip = [hx, hy - 4]; }
    else if (pose.w === 'up') { d.r(hx - 2, hy - 1, 3, 1, '#c8a040'); d.r(hx - 1, hy - 6, 1, 5, P.metal); d.r(hx, hy - 5, 1, 4, P.metalD); heroTip = [hx - 1, hy - 6]; }
    else if (pose.w === 'down') { d.r(hx - 1, hy + 1, 3, 1, '#c8a040'); d.r(hx, hy + 2, 1, 6, P.metal); d.r(hx + 1, hy + 2, 1, 5, P.metalD); heroTip = [hx, hy + 7]; }
    else if (pose.w === 'dfwd') { for (let i = 1; i <= 6; i++) { d.p(hx + i + 1, hy + i, '#ffffff'); d.p(hx + i, hy + i, P.metal); d.p(hx + i, hy + i + 1, P.metalD); } d.r(hx - 1, hy, 3, 1, '#c8a040'); d.p(hx + 7, hy + 7, '#ffffff'); heroTip = [hx + 7, hy + 7]; } // the overhand cut, driven down and out
    else if (pose.w === 'ufwd') { for (let i = 1; i <= 5; i++) { d.p(hx + i, hy - i, P.metal); d.p(hx + i, hy - i + 1, P.metalD); } d.r(hx - 1, hy, 2, 1, '#c8a040'); heroTip = [hx + 5, hy - 5]; }
    else if (pose.w !== 'special') { d.r(hx, hy + 1, 1, 4, P.metal); d.r(hx + 1, hy + 1, 1, 3, P.metalD); heroTip = [hx, hy + 4]; }
  };
  const wizardHat = () => { // brim + cone bending back
    d.r(9, hY + 1, 14, 2, P.main); d.r(9, hY + 2, 14, 1, P.mainD);
    d.r(12, hY - 2, 8, 3, P.main); d.r(12, hY - 2, 8, 1, P.gold);
    d.r(12, hY - 5, 6, 3, P.main); d.r(11, hY - 7, 4, 2, P.main); d.r(9 - wave, hY - 8, 3, 2, P.main); d.r(8 - wave, hY - 8, 1, 1, P.mainD);
    d.r(15, hY - 5, 1, 1, P.gold); d.r(13, hY - 4, 1, 1, P.mainL); d.r(12, hY - 2, 1, 3, P.mainD);
    // shading (the detail pass, 2026-12-23): the back in shadow, the front edge lit, a crease where the cone folds, the
    // band's back dulled with a buckle at the front, light along the brim's front
    d.r(12, hY - 5, 1, 3, P.mainD); d.r(13, hY - 5, 1, 1, P.mainD); d.r(11, hY - 6, 2, 1, P.mainD);
    d.r(17, hY - 5, 1, 3, P.mainL); d.r(19, hY - 1, 1, 2, P.mainL); d.r(13, hY - 7, 2, 1, P.mainM);
    d.r(12, hY - 2, 2, 1, P.goldD); d.r(16, hY - 2, 2, 1, P.goldL);
    d.r(9, hY + 1, 3, 1, P.mainD); d.r(17, hY + 1, 5, 1, P.mainM); d.r(20, hY + 1, 2, 1, P.mainL); d.r(9, hY + 2, 5, 1, P.mainDD);
  };
  const wizardStaff = (hx, hy) => {
    if (pose.w === 'up') { // raised overhead, gem to the sky
      d.r(hx - 1, hy - 6, 1, 13, P.staff); d.r(hx - 2, hy - 9, 3, 3, P.gem); d.r(hx - 2, hy - 9, 1, 1, '#ffffff'); d.r(hx, hy - 7, 1, 1, P.gemD);
    } else if (pose.w === 'down') { // pointed at the ground, gem at the bottom
      d.r(hx - 1, hy - 5, 1, 12, P.staff); d.r(hx - 2, hy + 7, 3, 3, P.gem); d.r(hx - 2, hy + 7, 1, 1, '#ffffff'); d.r(hx, hy + 9, 1, 1, P.gemD);
    } else if (pose.w === 'plunge') { // held upright out in front, driven at the ground, the gem below
      d.r(hx, hy - 10, 1, 21, P.staff); d.r(hx, hy - 10, 1, 7, P.staffD); d.r(hx - 1, hy + 11, 3, 3, P.gem); d.r(hx - 1, hy + 11, 1, 1, '#ffffff'); d.r(hx + 1, hy + 13, 1, 1, P.gemD);
    } else if (pose.w === 'dfwd' || pose.w === 'ufwd') { // mid-twirl: the staff slanted through the hand, the gem leading
      const s = pose.w === 'dfwd' ? 1 : -1;
      for (let i = -4; i <= 6; i++) d.p(hx + i, hy + s * i, i < 0 ? P.staffD : P.staff);
      d.r(hx + 6, hy + s * 6 - 1, 3, 3, P.gem); d.p(hx + 7, hy + s * 6 - 1, '#ffffff');
    } else if (pose.w === 'strike' || pose.w === 'special' || pose.w === 'special2') {
      d.r(hx - 4, hy, 10, 1, P.staff); d.r(hx + 6, hy - 1, 2, 3, P.gem); d.r(hx + 7, hy - 1, 1, 1, '#ffffff');
    } else if (pose.w === 'hoist') { // held straight up high over the hat, the gem to the sky (the slam's wind-up; it
      // reaches above the old 32 x 32 frame: HERO_PAD)
      d.r(hx, hy - 13, 1, 19, P.staff); d.r(hx, hy + 1, 1, 5, P.staffD);
      d.r(hx - 1, hy - 16, 3, 3, P.gem); d.r(hx - 1, hy - 16, 1, 1, '#ffffff'); d.r(hx + 1, hy - 14, 1, 1, P.gemD);
    } else if (pose.w === 'plant') { // planted upright, its foot in the ground, the gem at the top
      d.r(hx, hy - 9, 1, 32 - (hy - 9), P.staff); d.r(hx, hy + 2, 1, 30 - (hy + 2), P.staffD);
      d.r(hx - 1, hy - 12, 3, 3, P.gem); d.r(hx - 1, hy - 12, 1, 1, '#ffffff'); d.r(hx + 1, hy - 10, 1, 1, P.gemD);
    } else if (pose.w === 'windup') {
      d.r(hx, hy - 8, 1, 14, P.staff); d.r(hx - 1, hy - 10, 3, 3, P.gem); d.r(hx, hy - 10, 1, 1, '#ffffff');
    } else {
      d.r(hx, hy - 10, 1, 16, P.staff); d.r(hx, hy - 3, 1, 9, P.staffD); d.r(hx - 1, hy - 12, 3, 3, P.gem); d.r(hx - 1, hy - 12, 1, 1, '#ffffff'); d.r(hx + 1, hy - 10, 1, 1, P.gemD);
      d.r(hx, hy - 7, 1, 2, P.staffL); d.r(hx, hy + 2, 1, 1, P.staff); // the grain
      d.r(hx - 1, hy - 9, 1, 1, P.staff); d.r(hx + 1, hy - 9, 1, 1, P.staffD); // the gem's cradle
    }
  };
  // standing or running, the wizard's arm is bent and the staff held in front (hanging or swung back, its gem crossed the
  // face); the ranger holds the bow out the same way, clear of the body
  const heldArm = (kind) => (cls === 'knight' && carried ? (pose.w === 'coil' ? 'coil' : 'back') : (cls === 'wizard' || cls === 'ranger') && (pose.w === 'rest' || pose.w === 'run') && (kind === 'down' || kind === 'back') ? 'fwd' : kind);
  // held in front, the staff stands 1 px past the fist, so its gem clears the nose
  const staffOut = () => (heldArm(pose.af) === 'fwd' && (pose.w === 'rest' || pose.w === 'run' || pose.w === 'plant') ? 1 : 0);
  const shadedArm = (col, shade, hand, handD) => { arm(18, tY + 2, heldArm(pose.af), shade, handD); return arm(19, tY + 1, heldArm(pose.af), col, hand); };
  // the headband's knot and its two tails, hanging down behind the head (stuck straight out, they read as a beak and the
  // monk seemed to face both ways: user report 2026-12-23)
  const monkBandTails = () => {
    d.r(10, hY + 2, 2, 2, P.bandD); d.r(9 - wave, hY + 4, 2, 2, P.band); d.r(8 - wave, hY + 6, 2, 3, P.band); d.r(7 - wave * 2, hY + 9, 2, 1, P.band);
    d.r(10 - wave, hY + 5, 1, 3, P.bandD); d.r(9 - wave, hY + 8, 1, 2, P.bandD);
  };
  const monkHands = (hx, hy, skin, skinL) => {
    if (pose.fist) { const fy = pose.af === 'sky' ? hy - 2 : hy - 1; d.r(hx - 1, fy, 5, 5, P.wrap); d.r(hx - 1, fy + 4, 5, 1, P.wrapDD); d.r(hx - 1, fy + 1, 1, 3, P.wrapD); d.r(hx + 1, fy + 2, 3, 1, P.wrapD); } // a big fist, knuckles forward
    if (pose.af === 'high') { d.r(hx - 2, hy - 2, 2, 2, skin); d.r(hx - 2, hy - 2, 1, 1, skinL); } // open palm, fingers up
    if (pose.stomp) d.r(18 + pose.lf[0], 31, 2, 1, P.wrapD); // toes driven down
  };

  // ---- the office look (the standalone campaign, 2026-12-19) ----------------------------------------
  // The hero woke up in unemployment hell in office clothes, and switching weapon switches class, so every class is
  // the same office worker (white shirt, black tie, slacks, short dark hair) with that class's gear on top.
  if (heroLook === 'office') {
    const O = OFFICE_PAL;
    const gBody = gt(0), gHands = gt(1), gLegs = gt(2), gBack = gt(4);
    const backHand = cls === 'monk' ? P.wrapD : gHands ? gHands.d : O.skin, frontHand = cls === 'monk' ? P.wrap : gHands ? gHands.m : O.skin;
    // the back piece: the rogue's long scarf and the monk's sash stream out behind; the others wear a cape
    const capeBack = gBack && cls !== 'rogue' && cls !== 'monk';
    if (capeBack) { // a cape from the shoulders, long and wide enough to show past the shield on the back
      d.r(8 - wave, tY + 1, 5, 11, gBack.m); d.r(8 - wave, tY + 1, 1, 11, gBack.d);
      d.r(5 - wave * 2, tY + 6, 4, 7, gBack.m); d.r(5 - wave * 2, tY + 12, 4, 1, gBack.d); d.r(9 - wave, tY + 11, 4, 1, gBack.d);
      if (cls === 'ranger' || cls === 'wizard') { d.r(9, tY - 1, 4, 2, gBack.m); d.r(9, tY, 4, 1, gBack.d); } // a hood (ranger) or high collar (wizard) gathered at the neck
    }
    if (gBack && cls === 'rogue') { // the scarf's two broad tails, hanging down the back
      d.r(9 - wave, tY, 4, 3, gBack.m); d.r(8 - wave, tY + 3, 4, 4, gBack.m); d.r(8 - wave, tY + 3, 1, 4, gBack.d);
      d.r(7 - wave * 2, tY + 6, 3, 3, gBack.m); d.r(7 - wave * 2, tY + 9, 3, 1, gBack.d); d.r(11 - wave, tY + 2, 2, 5, gBack.d);
    }
    if (gBack && cls === 'monk') { // the sash's two long ends, hanging from the knot at the back of the waist
      d.r(10 - wave, tY + 6, 3, 2, gBack.m); d.r(9 - wave, tY + 8, 3, 4, gBack.m); d.r(9 - wave, tY + 8, 1, 4, gBack.d);
      d.r(7 - wave * 2, tY + 8, 2, 5, gBack.m); d.r(7 - wave * 2, tY + 13, 2, 1, gBack.d); d.r(9 - wave, tY + 12, 3, 1, gBack.d);
    }
    if (cls === 'knight' && !knightBlocking) knightCarriedShield();
    if (cls === 'ranger') rangerQuiver();
    if (cls === 'monk') monkBandTails();
    arm(12, tY + 1, pose.ab, gHands ? gHands.d : O.shirtD, backHand);
    const shoe = gLegs ? gLegs.m : O.shoe, shoeD = gLegs ? gLegs.d : O.shoeD;
    leg(13 + pose.lb[0], pose.lb[1], O.slacksD, O.slacksDD, shoe, shoeD);
    leg(17 + pose.lf[0], pose.lf[1], O.slacks, O.slacksD, shoe, shoeD, pose.kick);
    if (jointed) { d.r(12, legTop, 7, 1, O.slacksD); d.r(14, legTop, 5, 1, O.slacks); } // the seat, joining the legs to the belt
    if (gLegs && !pose.kick && !pose.duck) { // greaves: plates up the shins
      const L = jointed;
      for (const [lx, lift] of L ? [[14 + L.far[1], L.far[2]], [15 + L.near[1], L.near[2]]] : [[13 + pose.lb[0], pose.lb[1]], [17 + pose.lf[0], pose.lf[1]]]) { const b = 30 - lift; d.r(lx, b - 4, 3, 3, gLegs.m); d.r(lx + 2, b - 4, 1, 3, gLegs.l); }
    }
    // white shirt, black tie, belt
    d.r(12, tY, 8, 8, O.shirt); d.r(12, tY, 2, 8, O.shirtD); d.r(18, tY + 1, 1, 4, '#ffffff');
    d.r(14, tY, 1, 1, O.shirtD); d.r(17, tY, 1, 1, O.shirtD); // collar points
    d.r(15, tY, 2, 1, O.tie); d.r(15, tY + 1, 2, 4, O.tie); d.r(16, tY + 1, 1, 4, O.tieL); d.r(15, tY + 5, 2, 1, O.tie);
    d.r(12, tY + 6, 8, 1, O.belt); d.r(17, tY + 6, 1, 1, '#c8a040'); d.r(12, tY + 7, 8, 1, O.slacks);
    if (gBody) { // each class's body piece over the shirt, the tie still showing
      const b = gBody;
      if (cls === 'knight') { // a breastplate, the knot of the tie at the collar
        d.r(12, tY + 1, 8, 5, b.m); d.r(12, tY + 1, 2, 5, b.d); d.r(14, tY + 1, 5, 1, b.l); d.r(18, tY + 2, 1, 3, b.l);
        d.r(15, tY, 2, 2, O.tie); d.r(16, tY + 3, 1, 2, b.d);
      } else if (cls === 'ranger') { // an open jerkin with studs, and the quiver strap across it
        d.r(12, tY, 3, 7, b.m); d.r(17, tY, 3, 7, b.m); d.r(12, tY, 1, 7, b.d); d.r(19, tY + 1, 1, 5, b.l);
        d.r(13, tY + 2, 1, 1, b.l); d.r(13, tY + 4, 1, 1, b.l); d.r(18, tY + 3, 1, 1, b.d);
        d.line(13, tY, 19, tY + 6, P.leatherD);
      } else if (cls === 'rogue') { // a short fitted jacket with a high collar and a row of buttons
        d.r(12, tY, 3, 7, b.m); d.r(17, tY, 3, 7, b.m); d.r(12, tY, 1, 7, b.d); d.r(14, tY - 1, 1, 2, b.d); d.r(17, tY - 1, 1, 2, b.d);
        d.r(14, tY + 2, 1, 1, b.l); d.r(14, tY + 4, 1, 1, b.l); d.r(19, tY + 1, 1, 4, b.l);
      } else if (cls === 'wizard') { // a robe over the shirt down past the belt, trimmed down the front
        d.r(12, tY + 1, 8, 9, b.m); d.r(12, tY + 1, 2, 9, b.d); d.r(18, tY + 2, 1, 6, b.l);
        d.r(16, tY + 1, 1, 9, b.l); d.r(15, tY, 2, 2, O.tie); d.r(12, tY + 9, 8, 1, b.d);
      } else if (cls === 'monk') { // a wrapped gi, the lapels crossing, tied with a dark sash
        d.r(12, tY + 1, 8, 5, b.m); d.r(12, tY + 1, 2, 5, b.d); d.r(18, tY + 2, 1, 3, b.l);
        d.line(14, tY, 18, tY + 4, b.l); d.r(15, tY, 2, 1, O.tie); d.r(12, tY + 6, 8, 1, P.sash);
      }
    }
    if (capeBack) { d.r(12, tY, 3, 1, gBack.m); d.r(13, tY, 1, 1, gBack.l); } // the cape's clasp on the shoulder
    if (gBack && cls === 'rogue') { d.r(12, tY - 1, 8, 2, gBack.m); d.r(12, tY, 8, 1, gBack.d); d.r(13, tY - 1, 2, 1, gBack.l); } // the scarf round the neck
    if (gBack && cls === 'monk') { d.r(12, tY + 6, 8, 1, gBack.m); d.r(13, tY + 6, 2, 1, gBack.l); } // the sash at the waist
    if (G.gear && G.gear.amulet && heroLook === 'office') { d.r(15, tY + 2, 2, 1, '#f0c040'); d.r(15, tY + 3, 2, 2, '#e04a6a'); } // the Rejection Amulet
    // head: the same face for every class, unless the knight's helmet covers it
    if (cls === 'knight') knightHelmet();
    else {
      d.r(12, hY + 1, 9, 8, O.skin); d.r(12, hY + 1, 1, 7, O.skinD);
      d.r(12, hY, 8, 2, O.hair); d.r(11, hY + 1, 3, 5, O.hair); d.r(15, hY + 2, 4, 1, O.hair); d.r(20, hY + 1, 1, 1, O.hair);
      d.r(14, hY + 5, 1, 2, O.skinD); // ear
      eye(18, hY + 4);
      d.r(20, hY + 6, 1, 1, '#d89a6a'); d.r(17, hY + 7, 2, 1, '#c07a5a');
      if (cls === 'ranger') {
        // a green feathered cap, tipped back
        d.r(11, hY + 1, 10, 1, P.hoodD); d.r(12, hY - 1, 8, 2, P.main); d.r(13, hY - 2, 6, 1, P.main); d.r(14, hY - 2, 3, 1, P.mainL);
        d.r(9, hY, 3, 1, P.main); d.r(8, hY + 1, 2, 1, P.mainD);
        d.r(10 - wave, hY - 3, 1, 1, '#e04040'); d.r(11 - wave, hY - 2, 2, 1, '#e04040'); d.r(13, hY - 1, 1, 1, '#a02828');
      } else if (cls === 'rogue') rogueHood(false);
      else if (cls === 'wizard') wizardHat();
      else if (cls === 'monk') { d.r(12, hY + 2, 9, 1, P.band); d.r(12, hY + 3, 9, 1, P.bandD); }
    }
    const [hx, hy] = arm(19, tY + 1, heldArm(pose.af), gHands ? gHands.m : O.shirt, frontHand);
    if (cls === 'knight') { knightSword(hx, hy); if (knightBlocking) knightFrontShield(); }
    else if (cls === 'ranger') rangerBow(hx, hy);
    else if (cls === 'rogue') rogueDagger(hx, hy);
    else if (cls === 'wizard') wizardStaff(hx + staffOut(), hy);
    else if (cls === 'monk') monkHands(hx, hy, O.skin, '#ffd8b0');
    if (pose.hurt) { d.r(23, hY, 1, 2, '#ffffff'); d.r(25, hY + 3, 1, 1, '#ffffff'); }
    return;
  }

  // ---- class art (the classic heroes) ---------------------------------------------------------------
  // (the detail pass, 2026-12-23: every class lit from the front, its back in shadow, folds in the cloth, faces with a
  // brow, nose and cheek, and the front arm shaded apart from the body)
  if (cls === 'knight') {
    // the shield on the front arm (unless raised)
    if (!knightBlocking) knightCarriedShield();
    arm(12, tY + 1, pose.ab, P.metalD, P.metalDD);
    leg(13 + pose.lb[0], pose.lb[1], P.metalD, P.metalDD, P.boot, P.bootD, false, P.bootL);
    leg(17 + pose.lf[0], pose.lf[1], P.metal, P.metalD, P.boot, P.bootD, pose.kick, P.bootL);
    if (!pose.kick && !pose.duck) d.r(pose.near ? 16 + pose.near[0] : 18 + pose.lf[0], legTop + 1, 2, 1, P.metalL); // the knee plate
    // torso: armour + blue tabard, its skirt hanging below the belt
    d.r(11, tY, 10, 8, P.metal); d.r(11, tY, 2, 8, P.metalD); d.r(11, tY + 1, 1, 7, P.metalDD); d.r(19, tY + 1, 1, 3, P.metalL);
    d.r(13, tY + 1, 6, 7, P.main); d.r(13, tY + 1, 1, 7, P.mainD); d.r(18, tY + 2, 1, 4, P.mainL); d.r(13, tY + 1, 6, 1, P.mainD);
    d.r(15, tY + 2, 2, 4, P.gold); d.r(14, tY + 3, 4, 1, P.gold); d.r(15, tY + 5, 2, 1, P.goldD); d.r(16, tY + 2, 1, 1, P.goldL); // a gold cross
    if (!pose.duck) { d.r(13, tY + 8, 5, 2, P.main); d.r(13, tY + 8, 1, 2, P.mainDD); d.r(15, tY + 8, 1, 2, P.mainD); d.r(13, tY + 10, 5, 1, P.goldD); }
    d.r(11, tY + 6, 10, 1, '#5a4030'); d.r(18, tY + 6, 2, 1, '#7a5a44'); d.r(16, tY + 6, 2, 1, P.gold);
    knightHelmet();
    // front arm + sword, a rounded plate on the shoulder
    const grip = pose.w === 'coil' ? 'coil' : 'back';
    if (carried) arm(18, tY + 2, grip, P.metalDD, P.metalDD);
    const [hx, hy] = carried ? arm(19, tY + 1, grip, P.metal, P.metalD) : shadedArm(P.metal, P.metalDD, P.metalD, P.metalDD);
    d.r(18, tY + 1, 4, 2, P.metalM); d.r(19, tY, 2, 1, P.metalL); d.r(18, tY + 2, 1, 1, P.metalD);
    knightSword(hx, hy);
    if (knightBlocking) knightFrontShield();
  } else if (cls === 'ranger') {
    // cloak behind, longer, with a fold
    d.r(9 - wave, tY + 1, 4, 10, P.hoodD); d.r(10 - wave, tY + 1, 3, 1, P.hood); d.r(10 - wave, tY + 4, 1, 6, P.hood); d.r(8 - wave * 2, tY + 7, 2, 4, P.hoodD); d.r(9 - wave, tY + 10, 3, 1, P.mainDD);
    rangerQuiver();
    const reach = pose.ab === 'fling' || pose.ab === 'quiver'; // (out behind the cloak: a lighter sleeve, or the hand floats)
    arm(12, tY + 1, pose.ab, reach ? P.main : P.mainDD, reach ? P.skin : P.skinD);
    leg(13 + pose.lb[0], pose.lb[1], '#5a4a32', '#40321e', P.boot, P.bootD, false, P.bootL);
    leg(17 + pose.lf[0], pose.lf[1], P.pants, '#5a4a32', P.boot, P.bootD, pose.kick, P.bootL);
    // tunic with a skirt, the quiver's strap across it, a pouch on the belt
    d.r(12, tY, 8, 8, P.main); d.r(12, tY, 2, 8, P.mainD); d.r(12, tY + 1, 1, 7, P.mainDD); d.r(18, tY + 1, 1, 4, P.mainL); d.r(19, tY + 1, 1, 4, P.mainM);
    d.r(12, tY + 6, 8, 2, P.main); d.r(11, tY + 7, 10, 1, P.mainD); d.r(12, tY + 6, 2, 1, P.mainD); d.r(15, tY + 6, 1, 2, P.mainD); d.r(18, tY + 6, 1, 2, P.mainM);
    d.line(14, tY + 1, 18, tY + 4, P.leather); d.r(16, tY + 2, 1, 1, P.leatherL);
    d.r(12, tY + 5, 8, 1, P.leather); d.r(12, tY + 5, 2, 1, P.leatherD); d.r(16, tY + 5, 2, 1, '#f0c040'); d.r(13, tY + 6, 2, 2, P.leather); d.r(13, tY + 6, 2, 1, P.leatherL);
    d.r(14, tY, 5, 1, P.hoodD); d.r(15, tY, 3, 1, P.hood); // the hood gathered at the neck
    // head: face + hood
    d.r(12, hY + 1, 9, 8, P.skin); d.r(15, hY + 3, 1, 5, P.skinD); d.r(15, hY + 8, 5, 1, P.skinD);
    d.r(11, hY, 8, 3, P.hood); d.r(11, hY + 2, 4, 7, P.hood); d.r(12, hY - 1, 6, 1, P.hood); d.r(19, hY + 1, 1, 2, P.hood);
    d.r(8 - wave, hY + 3, 3, 2, P.hood); d.r(7 - wave, hY + 5, 2, 1, P.hoodD); d.r(8 - wave, hY + 4, 3, 1, P.hoodD); // hood tip
    d.r(11, hY + 2, 1, 7, P.hoodD); d.r(12, hY + 6, 1, 3, P.hoodD); d.r(13, hY - 1, 4, 1, P.hoodL); d.r(14, hY + 3, 1, 5, P.hoodL); d.r(17, hY, 2, 1, P.hoodL); // shade, and the lit rim round the face
    d.r(15, hY + 2, 5, 1, P.hair); d.r(15, hY + 3, 2, 1, P.hair); d.r(18, hY + 3, 2, 1, '#6a3418'); d.r(20, hY + 1, 1, 1, P.hood); d.r(20, hY + 2, 1, 1, P.hair); // fringe, brow
    eye(18, hY + 4);
    d.r(21, hY + 5, 1, 1, P.skin); d.r(20, hY + 6, 2, 1, P.skinD); d.r(16, hY + 6, 2, 1, '#eaa47a'); d.r(18, hY + 7, 2, 1, '#a85c44'); // nose, cheek, mouth
    // bow
    const [hx, hy] = shadedArm(P.mainM, P.mainDD, P.skin, P.skinD);
    rangerBow(hx, hy);
  } else if (cls === 'rogue') {
    // scarf tails flowing behind
    d.r(7 - wave, hY + 8, 5, 2, P.scarf); d.r(7 - wave, hY + 9, 5, 1, P.scarfD); d.r(5 - wave * 2, hY + 9 + wave, 3, 2, P.scarfD); d.r(5 - wave * 2, hY + 9 + wave, 2, 1, P.scarf); d.r(4 - wave, hY + 11, 2, 1, P.scarf);
    arm(12, tY + 1, pose.ab, P.mainDD, P.mask);
    leg(13 + pose.lb[0], pose.lb[1], '#2a2438', '#1a1624', P.boot, P.bootD, false, P.bootL);
    leg(17 + pose.lf[0], pose.lf[1], P.pants, '#2a2438', P.boot, P.bootD, pose.kick, P.bootL);
    // a fitted jacket with a short tail, a strap of throwing knives across it, a buckled belt
    d.r(12, tY, 8, 8, P.main); d.r(12, tY, 2, 8, P.mainD); d.r(12, tY + 1, 1, 7, P.mainDD); d.r(18, tY + 1, 1, 4, P.mainL); d.r(19, tY + 1, 1, 4, P.mainM);
    d.r(11, tY + 7, 3, 2, P.mainDD); d.r(16, tY + 6, 1, 2, P.mainD);
    d.line(13, tY + 1, 17, tY + 4, P.belt); d.r(14, tY + 1, 1, 1, P.metal); d.r(16, tY + 2, 1, 1, P.metal);
    d.r(12, tY + 5, 8, 1, P.belt); d.r(17, tY + 5, 3, 1, P.beltL); d.r(16, tY + 5, 1, 1, '#e8c060'); d.r(13, tY + 6, 2, 2, P.belt); d.r(13, tY + 6, 2, 1, P.beltL);
    rogueHood(true);
    const [hx, hy] = shadedArm(P.mainM, P.mainDD, P.mask, '#16121e');
    rogueDagger(hx, hy);
  } else if (cls === 'wizard') {
    // (the detail pass, 2026-12-23: folds and a lit front on the robe, long white hair, a brow and a nose, a layered
    // beard, and a sleeve with its own shadow so the arm reads against the robe)
    arm(12, tY + 1, pose.ab, P.mainDD, P.skinD);
    // robe covers legs: feet peek out according to leg offsets
    const boot = (x, y) => { d.r(x, y, 4, 2, P.boot); d.r(x, y + 1, 4, 1, P.bootD); d.r(x + 2, y, 2, 1, P.bootL); };
    if (pose.near) { // the walk: the feet step half as far, so they stay under the hem
      if (pose.far[2] < 2) boot(13 + Math.round(pose.far[1] / 2), 29); if (pose.near[2] < 2) boot(15 + Math.round(pose.near[1] / 2), 29);
    } else { if (pose.lb[1] < 2) boot(13 + pose.lb[0], 29 - pose.lb[1]); if (pose.lf[1] < 2) boot(17 + pose.lf[0], 29 - pose.lf[1]); }
    const flare = pose.w === 'glide' ? 3 : 0;
    const hemL = pose.near ? 10 : 10 - flare - (pose.lb[0] < 0 ? 1 : 0), hemR = pose.near ? 22 : 22 + flare + (pose.lf[0] > 0 ? 1 : 0), hem = 28 + (!pose.near && pose.lb[1] > 2 ? -2 : 0);
    for (let y = tY; y <= hem; y++) {
      const t = (y - tY) / (28 - tY);
      const x0 = Math.round(lerp(12, hemL, t)), x1 = Math.round(lerp(20, hemR, t)), w = x1 - x0;
      d.r(x0, y, w, 1, P.main); d.r(x0, y, 2, 1, P.mainD); d.r(x1 - 1, y, 1, 1, P.mainL);
      if (y > tY + 6) { // below the belt: folds hanging from it, dark with a lit side, drifting with the walk
        d.r(x0, y, 1, 1, P.mainDD);
        d.r(x0 + Math.round(w * 0.32), y, 1, 1, P.mainD); d.r(x0 + Math.round(w * 0.32) + 1, y, 1, 1, P.mainM);
        d.r(x0 + Math.round(w * 0.74), y, 1, 1, P.mainD);
      }
    }
    d.r(hemL, hem, hemR - hemL, 1, P.gold); d.r(hemL, hem, 4, 1, P.goldD); d.r(hemR - 3, hem, 2, 1, P.goldL);
    d.r(16, tY + 2, 1, Math.min(10, hem - tY - 2), P.gold); d.r(16, tY + 8, 1, Math.min(3, hem - tY - 8), P.goldD); /* (down to the hem, not past it in a crouch) */ d.r(12, tY + 6, 8, 1, P.goldD); d.r(15, tY + 6, 3, 1, P.gold); d.r(16, tY + 6, 1, 1, P.goldL);
    // long hair behind, face under the brim's shadow
    d.r(12, hY + 3, 9, 6, P.skin); d.r(14, hY + 3, 7, 1, P.skinD);
    d.r(11, hY + 3, 3, 7, P.beard); d.r(11, hY + 3, 1, 8, P.beardD); d.r(12, hY + 9, 1, 2, P.beardD); d.r(13, hY + 5, 1, 4, P.beardD);
    if (pose.blink) d.r(18, hY + 5, 2, 1, '#2a1a2a'); else { d.r(18, hY + 4, 1, 2, '#ffffff'); d.r(19, hY + 4, 1, 2, '#1a1020'); }
    d.r(17, hY + 3, 4, 1, P.beard); // brow
    d.r(20, hY + 5, 2, 1, P.skin); d.r(20, hY + 6, 2, 1, P.skinD); d.r(15, hY + 6, 2, 1, '#e8a47c'); // nose, cheek
    // moustache over the beard, the beard in locks down to a point
    d.r(14, hY + 7, 7, 3, P.beard); d.r(15, hY + 10, 6, 1, P.beard); d.r(15, hY + 11, 5, 1, P.beard); d.r(16, hY + 12, 3, 1, P.beard); d.r(17, hY + 13, 2, 1, P.beard); d.r(17, hY + 14, 1, 1, P.beardD);
    d.r(17, hY + 6, 3, 1, P.beard); d.r(16, hY + 7, 6, 1, P.beard); d.r(18, hY + 8, 3, 1, P.beardD);
    d.r(14, hY + 8, 1, 2, P.beardD); d.r(15, hY + 10, 1, 2, P.beardD); d.r(16, hY + 12, 1, 1, P.beardDD); d.r(17, hY + 10, 1, 2, P.beardD); d.r(19, hY + 10, 1, 1, P.beardD);
    wizardHat();
    const [hx, hy] = shadedArm(P.mainM, P.mainDD, P.skin, P.skinD);
    wizardStaff(hx + staffOut(), hy);
  } else if (cls === 'monk') {
    const lean = pose.lean || 0, upper = (on) => { if (lean) g.translate(on ? lean : -lean, 0); }; // (HERO_CLASS_POSES)
    upper(true); monkBandTails(); arm(12, tY + 1, pose.ab, P.skinD, P.wrapD); upper(false);
    leg(13 + pose.lb[0], pose.lb[1], P.mainD, P.mainDD, P.wrap, P.wrapD);
    leg(17 + pose.lf[0], pose.lf[1], P.main, P.mainD, P.wrap, P.wrapD, pose.kick);
    if (!pose.kick && !pose.duck && !pose.near) for (const [lx, lift] of [[13 + pose.lb[0], pose.lb[1]], [17 + pose.lf[0], pose.lf[1]]]) { d.r(lx, 28 - lift, 3, 1, P.wrapDD); d.r(lx, 29 - lift, 1, 1, P.wrapD); } // the ankle wraps' band
    upper(true);
    // the gi: one side folded over the other, the chest bare between, a knotted sash with its end hanging
    d.r(12, tY, 8, 8, P.main); d.r(12, tY, 2, 8, P.mainD); d.r(12, tY + 1, 1, 7, P.mainDD); d.r(18, tY + 1, 1, 4, P.mainL); d.r(19, tY + 2, 1, 3, P.mainM);
    d.r(16, tY, 3, 3, P.skin); d.r(17, tY + 3, 1, 1, P.skin); d.r(16, tY, 3, 1, P.skinD); d.r(17, tY + 2, 1, 1, P.skinD); // V neck
    d.line(15, tY, 17, tY + 4, P.mainL); d.r(14, tY + 2, 1, 3, P.mainD); // the lapel, a fold beside it
    upper(false);
    d.r(12, tY + 5, 8, 2, P.sash); d.r(14, tY + 5, 5, 1, P.sashL); d.r(12, tY + 7, 8, 1, P.main); d.r(12, tY + 7, 2, 1, P.mainDD); d.r(16, tY + 7, 1, 1, P.mainD);
    d.r(10, tY + 5, 2, 2, P.sash); d.r(9 - wave, tY + 7, 2, 4, P.sash); d.r(9 - wave, tY + 7, 1, 3, P.sashL); // the sash's knot and end, behind
    upper(true);
    // the head in profile, so it faces one way: a round skull behind, the jaw forward, the back plain (an ear with a light
    // on it read as a second eye), every feature at the front
    d.r(13, hY, 6, 1, P.skin); d.r(12, hY + 1, 9, 5, P.skin); d.r(14, hY + 6, 7, 3, P.skin); d.r(13, hY + 6, 2, 3, P.skinD);
    d.r(12, hY + 4, 2, 2, P.skinD); d.r(15, hY + 8, 5, 1, P.skinD); d.r(15, hY + 5, 1, 2, P.skinD); // nape, jaw, ear
    d.r(16, hY, 3, 1, P.skinL); d.r(15, hY + 1, 4, 1, P.skinL);
    d.r(12, hY + 2, 9, 1, P.band); d.r(12, hY + 3, 9, 1, P.bandD); d.r(17, hY + 2, 3, 1, '#ff7a6a');
    d.r(17, hY + 4, 4, 1, '#5a2410'); // brow
    eye(18, hY + 5);
    d.r(21, hY + 5, 1, 1, P.skin); d.r(21, hY + 6, 1, 1, P.skin); d.r(20, hY + 7, 1, 1, P.skinD); d.r(18, hY + 7, 2, 1, '#8a4020'); d.r(16, hY + 7, 1, 1, '#f0905c'); // nose, mouth, cheek
    const [hx, hy] = shadedArm(P.skin, P.skinDD, P.wrap, P.wrapD);
    monkHands(hx, hy, P.skin, P.skinL);
    upper(false);
  }

  // hurt: little sweat drops / stars
  if (pose.hurt) { d.r(23, hY, 1, 2, '#ffffff'); d.r(25, hY + 3, 1, 1, '#ffffff'); }
}

const HERO_FRAME_NAMES = Object.keys(HERO_POSES);
/* Hero frames are HERO_FRAME (48) px square: the 32 x 32 hero drawing sits in the middle with HERO_PAD (8) px of room
 * on every side, so a pose can reach past the old edge (the wizard's staff raised over its hat, a wide swing) without
 * being cut off; the body is the same size and in the same place (user choice 2026-12-22, "option 1": a bigger frame,
 * the same body, after the 32 x 32 frame left no room to raise the staff). drawHeroFrame still draws in the 32 x 32
 * frame's coordinates (they may now go from -8 to 39); everything that draws a hero sprite puts it HERO_PAD up and left
 * of where the 32 x 32 frame went. */
const HERO_PAD = 8, HERO_FRAME = 32 + HERO_PAD * 2;
const HeroSprites = {}; // HeroSprites[cls][pose] = [right, left] (2 flutter variants each: index 0/1)
// HeroTips[cls][pose][tick]: the rogue's dagger tip (and the ranger's bow or arrowhead, unused) in that frame, drawn facing right ([x, y] in the 32x32 frame, or null)
const HeroTips = {};
let heroTip = null; // (set by drawHeroFrame: rogueDagger)
const HeroFlash = {};

/** Lean a finished frame forward: the rows above the waist slide ahead, the head pose.tilt px, the chest half that. */
function tiltFrame(c, pose) {
  if (!pose || !pose.tilt) return;
  const src = makeCanvas(HERO_FRAME, HERO_FRAME), g = ctx2d(c), waist = HERO_PAD + 22 + pose.by, neck = HERO_PAD + 17 + pose.by;
  ctx2d(src).drawImage(c, 0, 0);
  g.clearRect(0, 0, HERO_FRAME, waist);
  g.drawImage(src, 0, 0, HERO_FRAME, neck, pose.tilt, 0, HERO_FRAME, neck);
  g.drawImage(src, 0, neck, HERO_FRAME, waist - neck, Math.ceil(pose.tilt / 2), neck, HERO_FRAME, waist - neck);
  if (heroTip) heroTip = [heroTip[0] + (heroTip[1] + HERO_PAD < neck ? pose.tilt : heroTip[1] + HERO_PAD < waist ? Math.ceil(pose.tilt / 2) : 0), heroTip[1]];
}
function buildHeroSprites(cls) {
  if (HeroSprites[cls]) return HeroSprites[cls];
  const set = {}, flash = {}, tips = {};
  for (const name of new Set(HERO_FRAME_NAMES.concat(Object.keys(HERO_CLASS_POSES[cls] || {})))) {
    set[name] = []; flash[name] = []; tips[name] = [];
    for (let tick = 0; tick < 2; tick++) {
      const c = makeCanvas(HERO_FRAME, HERO_FRAME), cg = ctx2d(c);
      heroTip = null;
      cg.translate(HERO_PAD, HERO_PAD); drawHeroFrame(cg, cls, name, tick); cg.setTransform(1, 0, 0, 1, 0, 0);
      tiltFrame(c, (HERO_CLASS_POSES[cls] && HERO_CLASS_POSES[cls][name]) || HERO_POSES[name]);
      tips[name].push(heroTip);
      outlineCanvas(c, '#140c1c');
      const l = flipCanvas(c);
      set[name].push([c, l]);
      flash[name].push([silhouette(c, '#ffffff'), silhouette(l, '#ffffff')]);
    }
  }
  HeroSprites[cls] = set; HeroFlash[cls] = flash; HeroTips[cls] = tips;
  return set;
}

/** Public preview for character creation. t: integer frame counter or ms. */
function drawHeroPreviewImpl(canvas, cls, t) {
  if (!canvas || !canvas.getContext) return;
  if (!HERO_PAL[cls]) cls = 'knight';
  const set = buildHeroSprites(cls);
  // t: an integer is an animation frame counter; a fractional number is time in seconds
  // (the app passes performance.now() / 1000).
  const n = Math.abs(Number(t) || 0);
  const step = Number.isInteger(n) ? n : Math.floor(n * 4);
  const f = step % 4;
  const spr = set['idle' + f][Math.floor(step / 2) % 2][0];
  const g = canvas.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, canvas.width, canvas.height);
  // crop to the drawn area (rows 0..31, cols 4..28) for a tighter fit
  const sx = 2 + HERO_PAD, sy = HERO_PAD, sw = 28, sh = 32;
  const scale = Math.max(1, Math.floor(Math.min(canvas.width / sw, canvas.height / sh)));
  const dw = sw * scale, dh = sh * scale;
  const dx = Math.floor((canvas.width - dw) / 2), dy = Math.floor((canvas.height - dh) / 2);
  // soft ground shadow
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.fillRect(dx + 8 * scale, dy + 30 * scale, 14 * scale, 2 * scale);
  g.drawImage(spr, sx, sy, sw, sh, dx, dy, dw, dh);
}

// ---------------------------------------------------------------- 21-monsters.js
/* ==========================================================================
 * 21-monsters.js \u2014 enemy + boss sprites (code-drawn, outlined, mirrored)
 * All drawn facing RIGHT; [0] = right, [1] = left.
 * ======================================================================== */

/** Build a sprite from a draw function: { r, l, fr, fl, w, h } */
function makeSprite(w, h, draw, outline) {
  const c = makeCanvas(w, h);
  draw(painter(ctx2d(c)));
  if (outline !== false) outlineCanvas(c, outline || '#140c1c');
  const l = flipCanvas(c);
  return { r: c, l, fr: silhouette(c, '#ffffff'), fl: silhouette(l, '#ffffff'), w, h };
}

const Spr = {}; // filled by buildMonsterSprites()/buildPropSprites()

function buildMonsterSprites() {
  if (Spr.slime) return;

  /* ---- ATS Slime: teal jelly with a scanner visor and a swallowed resume (with a red reject mark) inside
   *      (the resume replaced a barcode belly, 2026-12-19: the joke has to show) ---- */
  Spr.slime = [[8, 10, 6, 5], [8, 11, 7, 4], [8, 9, 5, 6]].map(([cx, cy, rx, ry]) => makeSprite(16, 16, (d) => {
    d.ellipse(cx, cy, rx, ry, '#36b89a'); d.r(cx - rx, cy, rx * 2 + 1, 15 - cy, '#36b89a');
    d.r(cx - rx, 14, rx * 2 + 1, 1, '#22806a'); d.r(cx + rx - 1, cy, 1, 15 - cy, '#28927a');
    d.r(cx - rx + 2, cy - ry + 1, 2, 2, '#b4f4e0'); d.r(cx - rx + 1, cy - ry + 3, 1, 1, '#b4f4e0');
    d.r(cx - rx + 1, cy - 2, rx * 2 - 1, 2, '#26304a'); d.r(cx - rx + 1, cy - 2, rx * 2 - 1, 1, '#3a4868');
    const ph = Math.min(4, 14 - (cy + 1)); // the page, seen through the jelly
    d.r(cx - 2, cy + 1, 5, ph, '#dcf6ee'); d.r(cx - 1, cy + 2, 3, 1, '#6aa898'); if (ph > 2) d.r(cx - 1, cy + 3, 2, 1, '#6aa898');
    d.p(cx + 2, cy + 1, '#e03a3a'); d.p(cx + 1, cy + 2, '#e03a3a');
  }));

  /* ---- Ghosting Ghost (small): sheet ghost with blue "read receipt" eyes ---- */
  const ghostDraw = (d, f, s) => {
    const k = s; // scale factor helper for the big version
    d.disk(8 * k, 7 * k, 6 * k, '#f2f2ff'); d.r(2 * k, 7 * k, 13 * k, 6 * k, '#f2f2ff');
    d.r(12 * k, 5 * k, 2 * k, 8 * k, '#c4c4ec'); d.r(2 * k, 12 * k, 13 * k, 1 * k, '#c4c4ec');
    const bumps = f ? [3, 7, 11] : [2, 6, 10, 13];
    for (const b of bumps) d.r(b * k, 13 * k, 2 * k, 2 * k, '#f2f2ff');
    const tick = (x, y, c) => { d.r(x * k, (y + 1) * k, k, k, c); d.r((x + 1) * k, (y + 2) * k, k, k, c); d.r((x + 2) * k, (y + 1) * k, k, k, c); d.r((x + 3) * k, y * k, k, k, c); };
    tick(4, 5, '#3a8af0'); tick(8, 5, '#3a8af0');
    d.r(7 * k, 10 * k, 2 * k, 1 * k, '#6a6aa0');
    d.r(4 * k, 9 * k, 1 * k, 1 * k, '#ffb0c8'); d.r(11 * k, 9 * k, 1 * k, 1 * k, '#ffb0c8');
  };
  Spr.ghost = [0, 1].map((f) => makeSprite(16, 16, (d) => ghostDraw(d, f, 1)));
  Spr.bigGhost = [0, 1].map((f) => makeSprite(32, 32, (d) => ghostDraw(d, f, 2), '#2a2050'));

  /* ---- Auto-Reject Bot: boxy robot with a red NO stamp ---- */
  Spr.bot = [0, 1, 2].map((f) => makeSprite(16, 16, (d) => {
    d.r(7, 0, 2, 2, '#ff3a3a'); d.r(8, 2, 1, 1, '#5a6478');
    const lift = f === 1 ? 1 : 0;
    d.r(4, 12, 3, 3 - lift, '#5a6478'); d.r(9, 12 + lift, 3, 3 - lift, '#5a6478');
    d.r(3, 14, 4, 1, '#3a4050'); d.r(9, 14, 4, 1, '#3a4050');
    d.r(3, 3, 10, 9, '#9aa4b8'); d.r(3, 3, 10, 1, '#d8e0f0'); d.r(3, 3, 1, 9, '#c0c8d8');
    d.r(12, 4, 1, 8, '#5a6478'); d.r(4, 11, 9, 1, '#5a6478');
    d.r(5, 5, 7, 3, '#1a1a2a'); d.r(9, 6, 2, 1, '#ff3a3a'); d.r(6, 6, 1, 1, '#5a1a1a');
    d.r(5, 9, 6, 1, '#5a6478'); d.r(6, 9, 1, 1, '#c0c8d8'); d.r(8, 9, 1, 1, '#c0c8d8');
    if (f === 2) { d.r(12, 6, 3, 2, '#7a84a0'); d.r(14, 3, 2, 7, '#e03030'); d.r(13, 5, 1, 3, '#8a5a3a'); }
    else { d.r(13, 7, 2, 3, '#7a84a0'); d.r(13, 10, 1, 2, '#8a5a3a'); d.r(12, 12, 4, 2, '#e03030'); }
  }));

  /* ---- Buzzword Bat ---- */
  Spr.bat = [0, 1].map((f) => makeSprite(18, 14, (d) => {
    if (f === 0) { d.tri(6, 7, 0, 1, 3, 8, '#b07ae0'); d.tri(11, 7, 17, 1, 14, 8, '#b07ae0'); d.line(6, 7, 0, 1, '#5a2a88'); d.line(11, 7, 17, 1, '#5a2a88'); }
    else { d.tri(6, 7, 0, 12, 4, 7, '#b07ae0'); d.tri(11, 7, 17, 12, 13, 7, '#b07ae0'); d.line(6, 7, 0, 12, '#5a2a88'); d.line(11, 7, 17, 12, '#5a2a88'); }
    d.ellipse(8, 7, 3, 3, '#8a4ac8'); d.r(7, 8, 3, 2, '#b88ae8');
    d.r(6, 3, 1, 2, '#8a4ac8'); d.r(10, 3, 1, 2, '#8a4ac8');
    d.r(7, 6, 1, 1, '#ffe040'); d.r(10, 6, 1, 1, '#ffe040');
    // a corporate necktie on a white collar (2026-12-19)
    d.p(7, 9, '#ffffff'); d.p(10, 9, '#ffffff');
    d.r(8, 9, 2, 1, '#ff4a4a'); d.r(8, 10, 2, 2, '#d02a3a'); d.p(8, 12, '#d02a3a');
  }));

  /* ---- Lowball Goblin ---- */
  Spr.goblin = [0, 1, 2].map((f) => makeSprite(16, 18, (d) => {
    const dy = f === 1 ? 2 : 0;
    // coin sack (behind, left)
    d.r(1, 10 + dy, 4, 5, '#c8a060'); d.r(2, 9 + dy, 2, 1, '#8a6a3a'); d.r(2, 11 + dy, 2, 2, '#f0c040');
    // legs
    if (f === 1) { d.r(5, 15, 3, 2, '#6a4a2a'); d.r(9, 15, 3, 2, '#6a4a2a'); }
    else { d.r(5, 14, 2, 3, '#6a4a2a'); d.r(9, 14, 2, 3, '#6a4a2a'); }
    d.r(4, 16, 4, 1, '#3a2a1a'); d.r(9, 16, 4, 1, '#3a2a1a');
    // body + vest
    d.r(5, 9 + dy, 7, 6 - dy, '#6ab04a'); d.r(5, 9 + dy, 7, 4, '#7a4a2a'); d.r(8, 9 + dy, 1, 4, '#f0c040');
    // head
    d.r(4, 2 + dy, 9, 7, '#6ab04a'); d.r(5, 1 + dy, 7, 1, '#6ab04a'); d.r(4, 2 + dy, 2, 7, '#4a8a32');
    d.r(1, 4 + dy, 3, 2, '#6ab04a'); d.r(0, 3 + dy, 2, 1, '#6ab04a'); d.r(13, 4 + dy, 3, 2, '#6ab04a'); d.r(15, 3 + dy, 1, 1, '#6ab04a');
    d.r(8, 4 + dy, 2, 2, '#ffe040'); d.r(11, 4 + dy, 2, 2, '#ffe040'); d.r(9, 5 + dy, 1, 1, '#1a1020'); d.r(12, 5 + dy, 1, 1, '#1a1020');
    d.r(7, 3 + dy, 3, 1, '#2e5a1e'); d.r(11, 3 + dy, 2, 1, '#2e5a1e');
    d.r(12, 6 + dy, 2, 1, '#4a8a32');
    d.r(8, 7 + dy, 5, 1, '#3a1a1a'); d.r(9, 7 + dy, 1, 1, '#ffffff'); d.r(11, 7 + dy, 1, 1, '#ffffff');
    // arms
    if (f === 2) { d.r(12, 6, 2, 4, '#6ab04a'); d.r(12, 3, 3, 3, '#f0c040'); d.r(13, 4, 1, 1, '#b08020'); }
    else { d.r(12, 8 + dy, 2, 3, '#6ab04a'); d.r(13, 5 + dy, 3, 3, '#c87a3a'); d.p(14, 6 + dy, '#f0a868'); } // holds up one penny: the offer
  }));

  /* ---- Coins (collectible, 4-frame spin) ---- */
  Spr.coin = [0, 1, 2, 3].map((f) => makeSprite(8, 8, (d) => {
    const w = [6, 4, 2, 4][f];
    const x = 4 - w / 2;
    d.r(x, 1, w, 6, '#f0c040'); d.r(x + 1, 0, Math.max(1, w - 2), 8, '#f0c040');
    if (w > 2) { d.r(x + w - 1, 1, 1, 6, '#b08020'); d.r(x + 1, 1, 1, 2, '#fff4b0'); d.r(x + w / 2, 2, 1, 4, '#d09a28'); }
    else d.r(x, 1, 1, 6, '#fff4b0');
  }, '#5a3a10'));

  /* ================= BOSSES ================= */

  /* Phone Screen Imp \u2014 small red imp with a ringing phone */
  Spr.imp = [0, 1, 2, 3].map((f) => makeSprite(26, 26, (d) => {
    const wingUp = f === 0 || f === 3;
    // wings
    if (wingUp) { d.tri(9, 10, 1, 2, 4, 12, '#5a2a6a'); d.line(9, 10, 1, 2, '#3a1a4a'); }
    else { d.tri(9, 11, 0, 16, 5, 11, '#5a2a6a'); d.line(9, 11, 0, 16, '#3a1a4a'); }
    // tail
    d.line(8, 18, 3, 21, '#982828'); d.tri(1, 20, 4, 19, 3, 23, '#982828');
    const lean = f === 2 ? 2 : 0;
    // legs
    d.r(9 + lean, 19, 3, 5, '#b02a2a'); d.r(14 + lean, 19, 3, 5, '#b02a2a'); d.r(9 + lean, 23, 4, 1, '#3a1010'); d.r(14 + lean, 23, 4, 1, '#3a1010');
    // body
    d.ellipse(13 + lean, 15, 5, 5, '#d83a3a'); d.ellipse(14 + lean, 16, 3, 3, '#f08a6a');
    // head
    d.disk(14 + lean, 8, 5, '#d83a3a'); d.r(10 + lean, 9, 2, 3, '#b02a2a');
    d.tri(10 + lean, 4, 8 + lean, 0, 12 + lean, 4, '#f0e0c0'); d.tri(16 + lean, 4, 19 + lean, 0, 18 + lean, 5, '#f0e0c0');
    d.r(15 + lean, 7, 2, 2, '#ffe040'); d.r(17 + lean, 7, 2, 2, '#ffe040'); d.r(16 + lean, 8, 1, 1, '#1a1020'); d.r(18 + lean, 8, 1, 1, '#1a1020');
    d.r(15 + lean, 11, 4, 1, '#3a1010'); d.r(16 + lean, 11, 1, 1, '#ffffff'); d.r(18 + lean, 11, 1, 1, '#ffffff');
    // arm + phone
    if (f === 3) { d.r(17 + lean, 9, 2, 5, '#d83a3a'); d.r(18, 3, 4, 7, '#1a1a2a'); d.r(19, 4, 2, 4, '#5af07a'); }
    else { d.r(17 + lean, 14, 4, 2, '#d83a3a'); d.r(20 + lean, 11, 3, 6, '#1a1a2a'); d.r(21 + lean, 12, 1, 3, '#5af07a'); }
  }));

  /* Panel Hydra \u2014 body + three heads (each a separate sprite) */
  Spr.hydraBody = makeSprite(48, 40, (d) => {
    d.ellipse(26, 26, 20, 13, '#2e8a7a'); d.r(6, 26, 41, 12, '#2e8a7a');
    d.ellipse(22, 30, 13, 7, '#e8dca0'); for (let x = 12; x < 34; x += 4) d.r(x, 25, 1, 11, '#c8b878');
    for (let i = 0; i < 6; i++) d.r(30 + i * 3, 16 + (i % 2) * 2, 2, 2, '#4ab0a0');
    d.r(8, 36, 8, 4, '#1e6a5e'); d.r(32, 36, 8, 4, '#1e6a5e'); d.r(8, 39, 2, 1, '#f0e0c0'); d.r(11, 39, 2, 1, '#f0e0c0'); d.r(32, 39, 2, 1, '#f0e0c0'); d.r(35, 39, 2, 1, '#f0e0c0');
    d.tri(44, 26, 48, 18, 47, 30, '#2e8a7a');
  });
  const hydraHead = (open, dead, col, colD) => makeSprite(22, 16, (d) => {
    d.r(2, 3, 12, 10, col); d.r(1, 5, 2, 6, col); d.r(2, 3, 12, 2, shade(col, 0.25));
    d.tri(4, 3, 2, 0, 7, 3, '#f0e0c0'); d.tri(9, 3, 9, 0, 12, 3, '#f0e0c0');
    if (open) { d.r(12, 4, 9, 4, col); d.r(12, 10, 9, 4, colD); d.r(13, 8, 8, 2, '#5a1020'); d.r(14, 7, 1, 1, '#ffffff'); d.r(17, 7, 1, 1, '#ffffff'); d.r(15, 10, 1, 1, '#ffffff'); }
    else { d.r(12, 5, 9, 7, col); d.r(12, 10, 9, 2, colD); d.r(19, 6, 1, 1, '#1a1020'); d.r(13, 10, 7, 1, '#3a1a1a'); }
    if (dead) { d.r(7, 5, 1, 1, '#1a1020'); d.r(9, 7, 1, 1, '#1a1020'); d.r(9, 5, 1, 1, '#1a1020'); d.r(7, 7, 1, 1, '#1a1020'); d.r(8, 6, 1, 1, '#1a1020'); }
    else { d.r(7, 5, 3, 3, '#ffe040'); d.r(8, 6, 2, 2, '#1a1020'); }
  });
  const hydraCols = [['#3aa86a', '#26784a'], ['#2e8a9a', '#1e5a6a'], ['#8a5ac8', '#5a3a8a']];
  Spr.hydraHead = hydraCols.map(([c, cd]) => [hydraHead(false, false, c, cd), hydraHead(true, false, c, cd), hydraHead(false, true, shade(c, -0.3), shade(cd, -0.3))]);

  /* Technical Golem */
  const golem = (pose) => makeSprite(52, 54, (d) => {
    const crouch = pose === 'pound' ? 4 : 0;
    const by = crouch;
    const stone = '#8a8478', dark = '#5a564e', lite = '#b8b2a4', moss = '#5a9a3a';
    // legs
    d.r(14, 42, 9, 11, dark); d.r(29, 42, 9, 11, dark); d.r(13, 50, 11, 3, '#3e3a34'); d.r(28, 50, 11, 3, '#3e3a34');
    // torso
    d.r(10, 18 + by, 32, 26, stone); d.r(10, 18 + by, 32, 3, lite); d.r(10, 18 + by, 3, 26, lite); d.r(39, 20 + by, 3, 24, dark);
    d.r(12, 30 + by, 28, 1, dark); d.r(25, 21 + by, 1, 9, dark); d.r(18, 31 + by, 1, 12, dark); d.r(33, 31 + by, 1, 12, dark);
    d.r(12, 18 + by, 6, 3, moss); d.r(34, 18 + by, 8, 2, moss); d.r(11, 40 + by, 4, 2, moss);
    // core socket
    d.r(21, 24 + by, 10, 10, '#3e3a34');
    if (pose === 'stun') { d.r(22, 25 + by, 8, 8, '#ff4a6a'); d.r(24, 27 + by, 4, 4, '#ffd0d8'); }
    else { d.r(22, 25 + by, 8, 8, '#2a6a8a'); d.r(24, 27 + by, 4, 4, '#5af0f8'); }
    // head
    d.r(19, 8 + by, 14, 11, stone); d.r(19, 8 + by, 14, 2, lite); d.r(31, 9 + by, 2, 10, dark);
    if (pose === 'stun') { d.r(22, 12 + by, 1, 1, '#1a1020'); d.r(24, 12 + by, 1, 1, '#1a1020'); d.r(23, 13 + by, 1, 1, '#1a1020'); d.r(27, 12 + by, 1, 1, '#1a1020'); d.r(29, 12 + by, 1, 1, '#1a1020'); d.r(28, 13 + by, 1, 1, '#1a1020'); }
    else { d.r(22, 12 + by, 3, 2, '#ffa030'); d.r(27, 12 + by, 3, 2, '#ffa030'); }
    d.r(22, 16 + by, 8, 1, dark);
    // arms
    if (pose === 'raise') {
      d.r(3, 2, 9, 20, stone); d.r(40, 2, 9, 20, stone); d.r(1, 0, 13, 9, dark); d.r(38, 0, 13, 9, dark); d.r(2, 1, 11, 2, lite); d.r(39, 1, 11, 2, lite);
    } else if (pose === 'pound') {
      d.r(2, 22 + by, 9, 18, stone); d.r(41, 22 + by, 9, 18, stone); d.r(0, 42, 13, 11, dark); d.r(39, 42, 13, 11, dark); d.r(1, 42, 11, 2, lite); d.r(40, 42, 11, 2, lite);
    } else {
      const sw = pose === 'idle1' ? 1 : 0;
      d.r(2, 20 + by + sw, 9, 18, stone); d.r(41, 20 + by - sw, 9, 18, stone); d.r(1, 36 + sw, 11, 10, dark); d.r(40, 36 - sw, 11, 10, dark);
      d.r(2, 20 + by + sw, 9, 2, lite); d.r(41, 20 + by - sw, 9, 2, lite);
    }
  }, '#1e1a16');
  Spr.golem = { idle0: golem('idle0'), idle1: golem('idle1'), raise: golem('raise'), pound: golem('pound'), stun: golem('stun') };

  /* Hiring Manager Dragon \u2014 red dragon wearing a blue necktie */
  const dragon = (pose) => makeSprite(66, 46, (d) => {
    const red = '#c83a2a', dark = '#8a2218', belly = '#f0c070', wing = '#e86a4a';
    // wings (behind)
    if (pose === 'fly0') { d.tri(24, 18, 14, 0, 38, 14, wing); d.line(24, 18, 14, 0, dark); d.line(14, 0, 38, 14, dark); d.line(20, 9, 28, 16, dark); }
    else if (pose === 'fly1' || pose === 'breath') { d.tri(24, 18, 10, 40, 36, 22, wing); d.line(24, 18, 10, 40, dark); d.line(17, 30, 30, 22, dark); }
    else { d.tri(22, 14, 18, 4, 34, 16, wing); }
    // tail
    d.tri(2, 24, 18, 20, 18, 28, red); d.tri(0, 20, 5, 22, 2, 27, dark);
    // body
    d.ellipse(28, 26, 12, 9, red); d.ellipse(30, 29, 8, 5, belly);
    for (let x = 24; x < 37; x += 3) d.r(x, 26, 1, 8, '#d8a050');
    // legs
    d.r(22, 33, 5, 8, dark); d.r(32, 33, 5, 8, dark); d.r(21, 40, 7, 2, '#5a1610'); d.r(31, 40, 7, 2, '#5a1610');
    // neck + head
    d.r(36, 14, 8, 12, red); d.r(38, 16, 5, 10, belly);
    d.r(40, 6, 14, 10, red); d.r(40, 6, 14, 2, '#e85a4a');
    d.tri(42, 6, 40, 0, 45, 6, '#f0e0c0'); d.tri(47, 6, 48, 0, 50, 6, '#f0e0c0');
    d.r(48, 8, 3, 3, '#ffe040'); d.r(50, 9, 1, 2, '#1a1020');
    if (pose === 'breath') { d.r(53, 8, 10, 3, red); d.r(53, 13, 10, 3, dark); d.r(53, 11, 10, 2, '#5a1020'); d.r(55, 11, 1, 1, '#ffffff'); d.r(59, 11, 1, 1, '#ffffff'); }
    else { d.r(53, 9, 9, 6, red); d.r(53, 13, 9, 2, dark); d.r(60, 10, 1, 1, '#1a1020'); d.r(55, 14, 5, 1, '#3a1010'); }
    // necktie + collar
    d.r(37, 17, 7, 2, '#ffffff'); d.r(39, 19, 3, 2, '#2a5ad8'); d.r(39, 21, 3, 6, '#2a5ad8'); d.r(40, 27, 1, 1, '#2a5ad8'); d.r(40, 20, 1, 6, '#5a8af8');
    // front wing tip
    if (pose === 'fly0') d.tri(30, 18, 34, 2, 44, 14, shade(wing, 0.15));
  }, '#2a0c08');
  Spr.dragon = { fly0: dragon('fly0'), fly1: dragon('fly1'), breath: dragon('breath'), land: dragon('land') };

  /* Final Round Lich */
  Spr.lich = [0, 1, 2].map((f) => makeSprite(34, 46, (d) => {
    const robe = '#3a2a5a', robeD = '#261a3e', trim = '#8a6ad8';
    // robe (tattered)
    for (let y = 14; y < 42; y++) {
      const t = (y - 14) / 28, x0 = Math.round(lerp(11, 5, t)), x1 = Math.round(lerp(23, 28, t));
      d.r(x0, y, x1 - x0, 1, robe); d.r(x0, y, 2, 1, robeD);
    }
    for (let i = 0; i < 6; i++) d.r(6 + i * 4, 42 + ((i + f) % 2), 3, 2 + ((i + f) % 2), robe);
    d.r(15, 16, 3, 24, trim); d.r(16, 16, 1, 24, '#b8a0f0');
    // hood + skull
    d.disk(17, 10, 7, robeD); d.r(10, 10, 15, 6, robeD);
    d.r(13, 6, 9, 9, '#e8e4d0'); d.r(14, 5, 7, 1, '#e8e4d0'); d.r(13, 12, 9, 3, '#c8c4b0');
    d.r(15, 8, 2, 2, '#1a1020'); d.r(19, 8, 2, 2, '#1a1020'); d.r(15, 8, 1, 1, '#7af07a'); d.r(19, 8, 1, 1, '#7af07a');
    d.r(17, 11, 1, 1, '#1a1020'); for (let x = 14; x < 21; x += 2) d.r(x, 13, 1, 2, '#1a1020');
    // crown
    d.r(13, 3, 9, 2, '#f0c040'); d.r(13, 1, 1, 2, '#f0c040'); d.r(17, 0, 1, 3, '#f0c040'); d.r(21, 1, 1, 2, '#f0c040'); d.r(17, 3, 1, 1, '#e03a3a');
    // arm + staff
    const up = f === 2 ? -6 : f;
    d.r(23, 18, 4, 3, robe); d.r(26, 19 + up * 0.3, 2, 2, '#e8e4d0');
    d.r(28, 4 + up, 1, 38, '#5a3a2a'); d.disk(28, 3 + up, 3, '#7af07a'); d.r(27, 2 + up, 1, 1, '#ffffff');
  }, '#0e0818'));

  // Projectile / effect sprites (small, outlined)
  Spr.arrow = makeSprite(12, 5, (d) => { d.r(2, 2, 8, 1, '#a0682a'); d.r(10, 1, 1, 3, '#e8eef8'); d.r(11, 2, 1, 1, '#e8eef8'); d.r(0, 1, 2, 1, '#ffffff'); d.r(0, 3, 2, 1, '#e04040'); });
  // the rogue's thrown dagger (user request 2026-12-22: "less like a tanto flipping through the air and more like a
  // kunai or actual dagger flying straight"): a kunai pointing right, ring pommel, wrapped grip, leaf blade; it no
  // longer spins and is turned to the way it flies (drawProjectile)
  Spr.kunai = makeSprite(14, 5, (d) => {
    d.r(0, 1, 3, 1, '#b8bcc8'); d.r(0, 3, 3, 1, '#8a8e9a'); d.p(0, 2, '#b8bcc8'); d.p(2, 2, '#8a8e9a'); // ring
    d.r(3, 2, 4, 1, '#3a2a4a'); d.p(4, 2, '#8a6aaa'); d.p(6, 2, '#8a6aaa');                          // wrapped grip
    d.r(7, 1, 1, 3, '#8a8e9a');                                                                    // guard
    d.r(8, 1, 4, 3, '#e0e8f8'); d.r(8, 3, 4, 1, '#9aa4b8'); d.r(9, 1, 2, 1, '#ffffff'); d.r(12, 2, 2, 1, '#e0e8f8'); // blade
  });
  Spr.fireball = [0, 1].map((f) => makeSprite(12, 12, (d) => {
    d.disk(6, 6, 4 + f, '#ff7a1a'); d.disk(7, 6, 3, '#ffc030'); d.disk(7, 6, 1, '#fff8c0');
    d.r(1 - f, 5, 2, 2, '#ff5a1a'); d.r(0, 7, 1, 1, '#ffa030');
  }, '#5a1a08'));
  Spr.stamp = makeSprite(16, 10, (d) => {
    d.r(1, 1, 14, 8, '#e03030'); d.r(1, 1, 14, 1, '#ff6a5a'); d.r(1, 8, 14, 1, '#a01818');
    // "NO"
    const N = [[3, 3], [3, 4], [3, 5], [3, 6], [4, 4], [5, 5], [6, 3], [6, 4], [6, 5], [6, 6]];
    const O = [[9, 3], [10, 3], [11, 3], [8, 4], [12, 4], [8, 5], [12, 5], [9, 6], [10, 6], [11, 6]];
    for (const [x, y] of N.concat(O)) d.p(x, y, '#ffffff');
  }, '#3a0808');
  Spr.badCoin = [0, 1].map((f) => makeSprite(8, 8, (d) => {
    d.disk(4, 4, 3, f ? '#c87a3a' : '#d88a4a'); d.r(2, 4, 5, 1, '#6a2a10'); d.r(3, 2, 1, 1, '#f8c890');
  }, '#3a1408'));
  Spr.ringWave = makeSprite(10, 12, (d) => {
    d.r(1, 2, 1, 8, '#5af0f8'); d.r(2, 1, 1, 1, '#5af0f8'); d.r(2, 10, 1, 1, '#5af0f8');
    d.r(4, 3, 1, 6, '#5af0f8'); d.r(5, 2, 1, 1, '#5af0f8'); d.r(5, 9, 1, 1, '#5af0f8');
    d.r(7, 4, 2, 4, '#c0faff');
  }, '#0a3040');
  Spr.question = makeSprite(10, 12, (d) => {
    d.disk(5, 5, 4, '#f070b0'); d.r(3, 9, 2, 2, '#f070b0');
    d.r(4, 2, 3, 1, '#ffffff'); d.r(6, 3, 1, 2, '#ffffff'); d.r(5, 5, 1, 1, '#ffffff'); d.r(5, 7, 1, 1, '#ffffff');
  }, '#4a0a28');
  Spr.typing = makeSprite(14, 9, (d) => {
    d.r(1, 1, 12, 6, '#f2f2ff'); d.r(2, 0, 10, 8, '#f2f2ff'); d.r(1, 7, 2, 2, '#f2f2ff');
    d.r(3, 3, 2, 2, '#6a6aa0'); d.r(6, 3, 2, 2, '#6a6aa0'); d.r(9, 3, 2, 2, '#6a6aa0');
  }, '#2a2050');
  Spr.skull = makeSprite(10, 10, (d) => {
    d.disk(5, 5, 4, '#7af07a'); d.r(3, 3, 4, 4, '#e8e4d0'); d.r(3, 4, 1, 1, '#1a1020'); d.r(6, 4, 1, 1, '#1a1020'); d.r(4, 6, 2, 1, '#1a1020');
  }, '#0a3010');
  Spr.orb = makeSprite(8, 8, (d) => { d.disk(4, 4, 3, '#b07af0'); d.disk(4, 4, 1, '#f0e0ff'); }, '#2a0a4a');
  Spr.dragonFire = [0, 1].map((f) => makeSprite(12, 12, (d) => {
    d.disk(6, 6, 4, '#e83a1a'); d.disk(6, 5, 2 + f, '#ffa030'); d.r(5, 4, 2, 2, '#fff0a0');
  }, '#4a0a04'));
}

// ---------------------------------------------------------------- 22-props.js
/* ==========================================================================
 * 22-props.js \u2014 world props: waystone, campfire, arch, gate, signposts,
 * training dummy, anvil + forge, crown pedestal, torches, HUD icons.
 * ======================================================================== */

function buildPropSprites() {
  if (Spr.waystone) return;

  Spr.waystone = [false, true].map((lit) => makeSprite(18, 34, (d) => {
    d.r(2, 28, 14, 5, '#6a6478'); d.r(2, 28, 14, 1, '#9a94a8'); d.r(1, 31, 16, 2, '#4a4458');
    d.r(4, 6, 10, 22, '#8a84a0'); d.r(5, 3, 8, 3, '#8a84a0'); d.r(7, 1, 4, 2, '#8a84a0');
    d.r(4, 6, 2, 22, '#aaa4c0'); d.r(12, 6, 2, 22, '#5a5470'); d.r(5, 3, 2, 3, '#aaa4c0');
    const rune = lit ? '#7af8ff' : '#3a6a8a';
    d.r(8, 9, 2, 10, rune); d.r(6, 12, 6, 2, rune); d.r(7, 17, 4, 1, rune); d.r(8, 21, 2, 2, rune);
    if (lit) { d.r(8, 9, 1, 10, '#e0ffff'); }
    d.r(5, 25, 2, 2, '#5a9a3a'); d.r(11, 26, 3, 2, '#5a9a3a');
  }, '#1a1428'));

  Spr.logs = makeSprite(18, 8, (d) => {
    d.r(1, 4, 16, 3, '#7a4a2a'); d.r(1, 4, 16, 1, '#a06a3a'); d.r(3, 2, 12, 3, '#6a3a1a'); d.r(3, 2, 12, 1, '#8a5a2a');
    d.r(1, 4, 2, 3, '#c89a6a'); d.r(15, 4, 2, 3, '#c89a6a');
    d.r(0, 6, 3, 2, '#7a7480'); d.r(15, 6, 3, 2, '#7a7480');
  }, '#1a0c08');

  // exit arch (stone) \u2014 banner drawn at runtime in company colour
  Spr.arch = makeSprite(56, 72, (d) => {
    const s = '#8a8098', sd = '#5a5068', sl = '#b4aac4';
    d.r(2, 16, 12, 56, s); d.r(42, 16, 12, 56, s);
    d.r(2, 16, 3, 56, sl); d.r(42, 16, 3, 56, sl); d.r(11, 18, 3, 54, sd); d.r(51, 18, 3, 54, sd);
    for (let y = 22; y < 72; y += 8) { d.r(2, y, 12, 1, sd); d.r(42, y, 12, 1, sd); }
    // arch top
    for (let x = 2; x < 54; x++) {
      const t = (x - 28) / 26;
      const top = Math.round(4 + 10 * t * t);
      d.r(x, top, 1, 16 - top + 6, s);
    }
    d.r(2, 4, 52, 2, sl);
    for (let x = 14; x < 42; x++) { const t = (x - 28) / 14; const y = Math.round(22 - 8 * (1 - t * t)); d.r(x, y, 1, 3, sd); }
    // keystone
    d.r(24, 2, 8, 10, '#a49ab8'); d.r(24, 2, 8, 2, '#d4cae4'); d.r(27, 5, 2, 4, '#f0c040');
    d.r(0, 68, 16, 4, '#4a4058'); d.r(40, 68, 16, 4, '#4a4058');
  }, '#1a1428');

  // portcullis bars (used on locked exits / arena walls)
  Spr.bars = makeSprite(16, 64, (d) => {
    for (let x = 1; x < 16; x += 4) d.r(x, 0, 2, 62, '#5a5a6a');
    for (let x = 1; x < 16; x += 4) d.r(x, 0, 1, 62, '#8a8a9a');
    for (let y = 6; y < 62; y += 14) d.r(0, y, 16, 2, '#4a4a5a');
    for (let x = 1; x < 16; x += 4) d.r(x, 60, 2, 4, '#8a8a9a');
  }, '#14121c');

  // world-edge gate: stone towers + iron doors + padlock
  Spr.gate = makeSprite(72, 120, (d) => {
    const s = '#6a6478', sd = '#46405a', sl = '#9a94b0';
    for (const tx of [0, 52]) {
      d.r(tx, 14, 20, 106, s); d.r(tx, 14, 3, 106, sl); d.r(tx + 17, 14, 3, 106, sd);
      for (let y = 22; y < 120; y += 10) d.r(tx, y, 20, 1, sd);
      for (let x = 0; x < 20; x += 6) d.r(tx + x, 8, 4, 6, s);
      d.r(tx + 7, 30, 6, 10, '#1a1428'); d.r(tx + 8, 31, 4, 8, '#3a2a1a');
    }
    d.r(20, 28, 32, 92, '#3a3a4a');
    for (let x = 21; x < 52; x += 5) { d.r(x, 28, 3, 92, '#6a6a7a'); d.r(x, 28, 1, 92, '#9a9aaa'); }
    for (let y = 40; y < 120; y += 18) d.r(20, y, 32, 3, '#4a4a5a');
    d.r(20, 24, 32, 6, '#5a4a3a'); d.r(20, 24, 32, 1, '#8a7a5a');
    // padlock
    d.r(30, 60, 12, 12, '#f0c040'); d.r(30, 60, 12, 2, '#fff0a0'); d.r(40, 62, 2, 10, '#b08020');
    d.r(32, 54, 2, 7, '#c0c0d0'); d.r(38, 54, 2, 7, '#c0c0d0'); d.r(32, 53, 8, 2, '#c0c0d0');
    d.r(35, 64, 2, 4, '#3a2a1a');
  }, '#0e0c14');

  // job board signpost
  Spr.jobBoard = makeSprite(34, 34, (d) => {
    d.r(4, 12, 3, 22, '#6a4422'); d.r(27, 12, 3, 22, '#6a4422');
    d.r(1, 4, 32, 18, '#a06a3a'); d.r(1, 4, 32, 2, '#c88a4a'); d.r(1, 20, 32, 2, '#6a4422');
    d.r(3, 7, 8, 10, '#f4ecd8'); d.r(13, 8, 8, 9, '#f8f4e8'); d.r(23, 7, 8, 11, '#f4ecd8');
    for (const [x, y] of [[4, 9], [4, 11], [4, 13], [14, 10], [14, 12], [24, 9], [24, 11], [24, 13], [24, 15]]) d.r(x, y, 6, 1, '#8a8478');
    d.r(6, 6, 2, 2, '#e03a3a'); d.r(16, 7, 2, 2, '#3a8af0'); d.r(26, 6, 2, 2, '#e8c02a');
    d.r(0, 1, 34, 3, '#7a4a2a'); d.r(0, 1, 34, 1, '#a06a3a');
  }, '#1a0c08');

  Spr.sign = makeSprite(20, 22, (d) => {
    d.r(9, 8, 3, 14, '#6a4422'); d.r(1, 2, 18, 9, '#b07a42'); d.r(1, 2, 18, 1, '#d8a060'); d.r(1, 10, 18, 1, '#6a4422');
    d.r(4, 5, 12, 1, '#5a3a1a'); d.r(4, 7, 9, 1, '#5a3a1a');
  }, '#1a0c08');

  // the practice dummy, looking left (its back takes a backstab: makeDummy): a sack head with a peg nose, a straw body in a
  // strapped jacket, a wooden arm out in front, the target on its back; leaning left, upright, leaning right
  Spr.dummy = [-1, 0, 1].map((n) => makeSprite(26, 30, (d) => {
    const a = n, b = n * 2;
    d.r(12, 19, 3, 10, '#8a5a32'); d.r(12, 19, 1, 10, '#b07a42'); d.r(7, 27, 13, 2, '#6a4422'); d.r(7, 27, 13, 1, '#8a5a32'); // the post and foot
    d.r(2 + a, 14, 9, 2, '#b07a42'); d.r(2 + a, 15, 9, 1, '#7a4a2a'); d.r(1 + a, 12, 2, 6, '#8a5a32'); d.r(1 + a, 12, 1, 6, '#b07a42'); // the arm, and its paddle
    d.r(8 + a, 11, 11, 11, '#c8a45c'); d.r(8 + a, 11, 2, 11, '#e4c67e'); d.r(17 + a, 11, 2, 11, '#a07c3e'); d.r(8 + a, 21, 11, 1, '#8a6a3a');
    d.r(8 + a, 17, 6, 1, '#6a4422'); d.r(11 + a, 11, 1, 11, '#6a4422'); d.p(11 + a, 17, '#f0c040'); // straps and a buckle
    for (const x of [9, 13, 16]) d.r(x + a, 22, 1, 2, '#e4c67e'); // straw
    d.disk(18 + a, 16, 4, '#f0e8d0'); d.disk(18 + a, 16, 3, '#e03a3a'); d.disk(18 + a, 16, 1, '#ffffff'); // the target
    d.disk(12 + b, 6, 5, '#e0c880'); d.r(8 + b, 3, 2, 5, '#f4e2a8'); d.r(15 + b, 4, 2, 6, '#b8984a'); d.r(9 + b, 11, 7, 1, '#6a4422');
    d.r(8 + b, 5, 2, 2, '#3a2414'); d.r(12 + b, 5, 2, 2, '#3a2414'); d.r(5 + b, 7, 3, 1, '#b07a42'); d.r(8 + b, 9, 5, 1, '#8a6a3a'); // button eyes, the nose, a stitched mouth
    d.r(16 + b, 2, 1, 3, '#8a6a3a'); d.r(17 + b, 3, 2, 1, '#8a6a3a'); // the sack's knot behind
  }, '#1a0c08'));

  Spr.anvil = makeSprite(28, 16, (d) => {
    d.r(2, 2, 22, 4, '#5a5a6a'); d.r(2, 2, 22, 1, '#9a9aaa'); d.r(22, 3, 5, 2, '#5a5a6a');
    d.r(8, 6, 10, 4, '#4a4a5a'); d.r(5, 10, 16, 4, '#3a3a4a'); d.r(5, 10, 16, 1, '#6a6a7a');
    d.r(4, 14, 18, 2, '#5a3a20');
  }, '#0e0c14');

  Spr.forge = makeSprite(36, 40, (d) => {
    d.r(2, 10, 32, 30, '#6a4a3a'); d.r(2, 10, 32, 2, '#8a6a5a');
    for (let y = 14; y < 40; y += 5) for (let x = 2 + ((y / 5) % 2) * 4; x < 34; x += 8) d.r(x, y, 7, 1, '#4a3024');
    d.r(10, 0, 8, 10, '#5a4a4a'); d.r(10, 0, 8, 2, '#7a6a6a');
    d.r(8, 20, 20, 14, '#1a0c08'); d.r(10, 24, 16, 10, '#e85a1a'); d.r(12, 27, 12, 7, '#ffa030'); d.r(15, 30, 6, 4, '#fff0a0');
  }, '#0e0806');

  Spr.pedestal = makeSprite(28, 26, (d) => {
    d.r(2, 20, 24, 6, '#e8e0f0'); d.r(2, 20, 24, 1, '#ffffff'); d.r(2, 24, 24, 2, '#b8b0c8');
    d.r(7, 8, 14, 12, '#d8d0e8'); d.r(7, 8, 3, 12, '#ffffff'); d.r(18, 8, 3, 12, '#a8a0b8');
    d.r(4, 4, 20, 4, '#e8e0f0'); d.r(4, 4, 20, 1, '#ffffff'); d.r(5, 6, 18, 1, '#c8102e');
  }, '#2a2238');

  Spr.crown = makeSprite(16, 12, (d) => {
    d.r(1, 5, 14, 6, '#f0c040'); d.r(1, 1, 2, 4, '#f0c040'); d.r(7, 0, 2, 5, '#f0c040'); d.r(13, 1, 2, 4, '#f0c040');
    d.r(1, 9, 14, 2, '#b08020'); d.r(2, 6, 12, 1, '#fff4b0');
    d.r(3, 7, 2, 2, '#e03a3a'); d.r(7, 7, 2, 2, '#3a8af0'); d.r(11, 7, 2, 2, '#3ac04a');
  }, '#3a2008');

  Spr.torch = makeSprite(8, 18, (d) => {
    d.r(3, 6, 2, 12, '#6a4422'); d.r(1, 4, 6, 3, '#4a4a5a'); d.r(1, 4, 6, 1, '#7a7a8a');
  }, '#1a0c08');

  // HUD icons
  const HEART = ['.##...##.', '####.####', '#########', '#########', '.#######.', '..#####..', '...###...', '....#....'];
  Spr.heart = ['full', 'half', 'empty'].map((k) => makeSprite(9, 8, (d) => {
    HEART.forEach((row, y) => {
      for (let x = 0; x < 9; x++) {
        if (row[x] !== '#') continue;
        const red = k === 'full' || (k === 'half' && x < 5);
        d.p(x, y, red ? '#e83a4a' : '#4a3048');
      }
    });
    if (k !== 'empty') { d.r(1, 1, 2, 1, '#ffb0b8'); d.r(1, 2, 1, 1, '#ffb0b8'); }
  }, '#140c1c'));

  // class icons for HUD (8x8)
  Spr.classIcon = {};
  const icons = {
    knight: (d) => { d.r(3, 0, 2, 6, '#e8eef8'); d.r(1, 5, 6, 1, '#f0c040'); d.r(3, 6, 2, 2, '#8a5a2a'); },
    ranger: (d) => { d.line(1, 0, 5, 3, '#b07a3a'); d.line(5, 4, 1, 7, '#b07a3a'); d.r(1, 0, 1, 8, '#f0e8d0'); d.r(1, 3, 6, 1, '#c8a060'); },
    rogue: (d) => { d.line(1, 7, 6, 2, '#e0e8f8'); d.line(1, 2, 6, 7, '#e0e8f8'); d.r(0, 6, 2, 2, '#8a5a3a'); d.r(6, 6, 2, 2, '#8a5a3a'); },
    wizard: (d) => { d.r(3, 2, 1, 6, '#8a5a2a'); d.r(2, 0, 3, 3, '#5af0f8'); d.r(5, 1, 1, 1, '#ffffff'); d.r(1, 3, 1, 1, '#ffffff'); },
    monk: (d) => { d.r(1, 2, 6, 5, '#f4ecd8'); d.r(1, 2, 6, 1, '#ffffff'); d.r(2, 4, 1, 3, '#c8bca0'); d.r(4, 4, 1, 3, '#c8bca0'); d.r(0, 4, 1, 2, '#f4ecd8'); },
  };
  for (const k in icons) Spr.classIcon[k] = makeSprite(8, 8, icons[k], '#140c1c');
}

/* ---------- runtime-drawn animated bits ---------- */

function drawFlame(g, x, y, t, scale) {
  // x,y = base centre. scale 1 = campfire, 0.5 = torch
  const s = scale || 1;
  const f = Math.floor(t / 5) % 3;
  const hts = [[10, 7, 4], [9, 8, 5], [11, 6, 4]][f];
  const d = painter(g);
  const w = Math.max(2, Math.round(8 * s));
  d.r(x - w / 2, y - hts[0] * s, w, hts[0] * s, '#e8501a');
  d.r(x - w / 2 + 1, y - hts[1] * s - 2 * s, w - 2, hts[1] * s, '#ff9a2a');
  d.r(x - w / 2 + 2 * s, y - hts[2] * s - 3 * s, Math.max(1, w - 4 * s), hts[2] * s, '#fff0a0');
  d.p(x - 1 + (f - 1), y - hts[0] * s - 3 * s, '#ffcf50');
}

function drawBanner(g, x, y, w, h, color, t, emblem) {
  // hanging cloth banner with a swallow-tail and a simple emblem
  const d = painter(g);
  const sway = Math.round(Math.sin(t * 0.05) * 0.8);
  d.r(x - 1, y - 1, w + 2, 2, '#6a4422');
  d.r(x, y, w, h, '#140c1c');
  d.r(x + 1, y + 1, w - 2, h - 2, color);
  d.r(x + 1, y + 1, 1, h - 2, shade(color, 0.3));
  d.r(x + w - 2, y + 1, 1, h - 2, shade(color, -0.35));
  // swallow tail
  const mid = x + w / 2;
  d.tri(x + 1, y + h - 1, mid, y + h - 6, mid, y + h - 1, '#140c1c');
  d.tri(x + w - 2, y + h - 1, mid, y + h - 6, mid, y + h - 1, '#140c1c');
  d.r(x + 1 + sway, y + h - 1, 2, 3, color); d.r(x + w - 3 + sway, y + h - 1, 2, 3, color);
  if (emblem) {
    d.r(mid - 3, y + 5, 6, 6, '#f8e8b0');
    d.r(mid - 2, y + 6, 4, 4, shade(color, -0.25));
    d.r(mid - 1, y + 7, 2, 2, '#f8e8b0');
  }
}

// ---------------------------------------------------------------- 23-sprites2.js
/* ==========================================================================
 * 23-sprites2.js \u2014 Revision 2 sprites: new enemies (SPEC 7.7/7.8), their
 * projectiles, elite palette swaps, hazard parts, world-map and HUD icons.
 * All drawn facing RIGHT; makeSprite() gives { r, l, fr, fl }.
 * ======================================================================== */

function buildExtraSprites() {
  if (Spr.wisp) return;

  /* ---- Spam Wisp: a floating envelope with a ghostly flame tail ---- */
  Spr.wisp = [0, 1, 2].map((f) => makeSprite(16, 16, (d) => {
    const glow = f === 2;
    // tail (left), flickering
    if (f === 1) { d.tri(0, 9, 4, 5, 4, 12, '#8a7af0'); d.p(1, 9, '#c8c0ff'); }
    else { d.tri(0, 6, 4, 5, 4, 12, '#8a7af0'); d.p(1, 7, '#c8c0ff'); }
    d.r(4, 4, 11, 8, glow ? '#ffffff' : '#f4ecd0');
    d.line(4, 4, 9, 8, '#c8b890'); d.line(14, 4, 9, 8, '#c8b890');
    d.r(4, 11, 11, 1, '#c8b890');
    d.r(7, 7, 1, 2, '#3a2a4a'); d.r(12, 7, 1, 2, '#3a2a4a');
    d.r(9, 9, 2, 2, glow ? '#ff8a3a' : '#e03a3a');
  }));

  /* ---- Gatekeeper: armoured guard behind a tower shield ---- */
  const keeper = (pose) => makeSprite(20, 22, (d) => {
    const lift = pose === 'walk1' ? 1 : 0;
    // legs
    d.r(5, 17, 3, 4 - lift, '#4a4458'); d.r(9, 17 + lift, 3, 4 - lift, '#4a4458');
    d.r(4, 20, 4, 1, '#2a2436'); d.r(9, 20, 4, 1, '#2a2436');
    // body: tabard
    d.r(4, 9, 9, 9, '#8a2a3a'); d.r(4, 9, 9, 1, '#b04a5a'); d.r(8, 10, 1, 7, '#f0c040');
    // helmet with visor slit
    d.r(4, 2, 8, 7, '#a8b0c4'); d.r(5, 1, 6, 1, '#c8d0e0'); d.r(4, 2, 1, 7, '#c8d0e0');
    d.r(7, 5, 5, 1, '#140c1c'); d.r(11, 4, 1, 3, '#6a7488');
    // (its club is drawn live, drawKeeperClub in 50-entities.js: here it was cut off overhead and hidden behind the
    // shield in the strike)
    // tower shield (lowered when recovering)
    const sy = pose === 'recover' ? 12 : 5;
    d.r(13, sy, 6, pose === 'recover' ? 9 : 15, '#8a94a8'); d.r(13, sy, 6, 1, '#c8d0e0'); d.r(18, sy, 1, pose === 'recover' ? 9 : 15, '#5a6478');
    d.line(14, sy + 2, 17, sy + 7, '#e03a3a'); d.line(14, sy + 3, 17, sy + 8, '#e03a3a');
    if (pose === 'recover') { d.r(2, 10, 2, 1, '#8ad0ff'); }
  });
  Spr.keeper = { walk0: keeper('walk0'), walk1: keeper('walk1'), raise: keeper('raise'), strike: keeper('strike'), recover: keeper('recover') };

  /* ---- Unpaid Intern Imp: a red imp in a white collar with a lanyard badge, fetching someone's coffee
   *      (2026-12-19, user request: bigger, to show off its props). 16x16 art over the same 8x8 hitbox: the body is
   *      centred on the hitbox (column 6), the cup sticks out ahead ---- */
  Spr.intern = [0, 1].map((f) => makeSprite(16, 16, (d) => {
    const u = f ? 1 : 0; // a hop lifts everything above the legs
    const red = '#e0503a', redD = '#b8402e';
    d.p(1, 10 - u, redD); d.p(0, 11 - u, redD); d.r(0, 12 - u, 2, 1, redD); // tail
    d.r(2, 8 - u, 8, 5, red); d.r(2, 8 - u, 1, 5, redD); // body
    d.disk(6, 6 - u, 4, red); d.r(2, 5 - u, 1, 3, redD); // head
    d.r(3, 1 - u, 1, 3, '#ffd0a0'); d.p(2, 0 - u, '#ffd0a0'); d.r(9, 1 - u, 1, 3, '#ffd0a0'); d.p(10, 0 - u, '#ffd0a0'); // horns
    d.r(4, 4 - u, 2, 2, '#ffffff'); d.r(7, 4 - u, 2, 2, '#ffffff'); d.p(5, 5 - u, '#1a1020'); d.p(8, 5 - u, '#1a1020'); // eager eyes
    d.r(5, 8 - u, 3, 1, '#6a1a1a'); d.p(5, 8 - u, '#ffffff'); // nervous grin
    d.r(3, 10 - u, 6, 1, '#f4f4f4'); // white collar
    d.p(4, 11 - u, '#3a8af0'); d.p(7, 11 - u, '#3a8af0'); // lanyard
    d.r(4, 12 - u, 4, 2, '#f4f4f4'); d.r(5, 12 - u, 2, 1, '#3a8af0'); // badge
    d.r(10, 9 - u, 2, 2, red); // arm
    d.r(11, 5 - u, 4, 5, '#f0ece0'); d.r(11, 5 - u, 4, 1, '#6a3a1a'); d.r(11, 7 - u, 4, 1, '#c8843a'); d.p(15, 7 - u, '#f0ece0'); // coffee
    if (!f) { d.p(12, 3, '#e8e8f0'); d.p(13, 2, '#e8e8f0'); d.p(12, 1, '#e8e8f0'); } // steam
    if (f) { d.r(3, 13, 3, 2, '#a03a2a'); d.r(7, 13, 3, 2, '#a03a2a'); }
    else { d.r(3, 13, 2, 3, '#a03a2a'); d.r(7, 13, 2, 3, '#a03a2a'); }
  }));

  /* ---- Red Tape Spider: a bundle of paperwork tied with red tape and a wax seal, on spider legs
   *      (was a red body with a tape band; redrawn 2026-12-19 so the joke shows) ---- */
  Spr.spider = [0, 1, 2].map((f) => makeSprite(16, 12, (d) => {
    const lg = f === 1 ? 1 : 0;
    for (const [x0, x1] of [[2, 0], [3, 1], [12, 15], [13, 14]]) { d.line(x0 + 1, 5, x1, 2 + lg, '#3a1a1a'); d.line(x0 + 1, 7, x1, 10 - lg, '#3a1a1a'); }
    // a stack of forms, slightly askew, the top sheet lined with text (a crossed ribbon read as a gift box)
    const paper = f === 2 ? '#fffaf0' : '#f0e8d4';
    d.r(3, 4, 11, 6, '#c8b898'); d.r(4, 3, 10, 6, '#ddd2b8'); d.r(3, 2, 10, 6, paper);
    for (const ly of [3, 5]) d.r(5, ly, 6, 1, '#a89878');
    d.r(4, 8, 10, 1, '#b8a888'); // sheet edges below
    d.r(2, 6, 13, 2, '#d82a2a'); d.r(2, 6, 13, 1, '#ff5a4a'); // the red tape round the bundle
    d.r(7, 5, 3, 3, '#8a1a1a'); d.p(8, 6, '#d84a3a'); // wax seal on the tape
    d.r(10, 3, 1, 1, '#140c1c'); d.r(12, 3, 1, 1, '#140c1c'); // eyes peeking over the top
  }));

  /* ---- Job Scam Mimic: a coin chest with teeth ---- */
  const mimic = (pose) => makeSprite(18, 14, (d) => {
    const open = pose === 'open', tw = pose === 'twitch';
    d.r(1, 6, 16, 8, '#8a5a2a'); d.r(1, 6, 16, 1, '#b07a3a'); d.r(1, 12, 16, 1, '#5a3a1a');
    d.r(1, 9, 16, 1, '#f0c040');
    // a green "$$$" sticker where the lock should be: too good to be true (2026-12-19)
    d.r(7, 7, 5, 6, '#1e5a2e'); d.r(7, 7, 5, 1, '#2e7a3e');
    for (const [px, py] of [[9, 7], [9, 8], [10, 8], [8, 9], [9, 10], [10, 11], [8, 12], [9, 12], [9, 11]]) d.p(px, py, '#8aff8a');
    if (open) {
      d.r(1, 0, 16, 4, '#8a5a2a'); d.r(1, 0, 16, 1, '#b07a3a'); d.r(1, 3, 16, 1, '#f0c040');
      d.r(2, 4, 14, 2, '#5a0a14'); for (let x = 2; x < 16; x += 3) { d.p(x, 4, '#ffffff'); d.p(x + 1, 5, '#ffffff'); }
      d.r(12, 5, 4, 2, '#ff6a8a'); d.r(4, 1, 2, 2, '#fff0a0'); d.p(5, 2, '#140c1c'); d.r(11, 1, 2, 2, '#fff0a0'); d.p(12, 2, '#140c1c');
    } else {
      const lift = tw ? 1 : 0;
      d.r(1, 2 - lift, 16, 5, '#9a6a32'); d.r(1, 2 - lift, 16, 1, '#c08a4a'); d.r(1, 6 - lift, 16, 1, '#f0c040');
      if (tw) { d.r(3, 6, 12, 1, '#5a0a14'); d.p(5, 6, '#ffffff'); d.p(9, 6, '#ffffff'); d.p(13, 6, '#ffffff'); }
      d.r(4, 0 - lift, 2, 2, '#f0c040'); d.r(12, 0 - lift, 2, 2, '#f0c040'); // coins peeking out
    }
  });
  Spr.mimic = { closed: mimic('closed'), twitch: mimic('twitch'), open: mimic('open') };

  /* ---- Reorg Warlock: grey-purple corporate wizard with an org-chart staff ---- */
  Spr.warlock = [0, 1, 2].map((f) => makeSprite(18, 24, (d) => {
    const cast = f === 2;
    // robe
    d.tri(2, 22, 9, 8, 15, 22, '#5a5470'); d.r(5, 12, 8, 10, '#5a5470'); d.r(4, 21, 10, 2, '#3a3448');
    d.r(8, 12, 2, 10, '#8a5ad8'); // purple stole
    // hood + hat
    d.tri(4, 9, 8, 0, 12, 9, '#6a3aa8'); d.r(4, 8, 9, 2, '#6a3aa8'); d.p(8, 0, '#d8b0ff');
    d.r(6, 9, 5, 4, '#2a2238'); d.r(7, 10, 1, 1, cast ? '#ffffff' : '#c8a0ff'); d.r(9, 10, 1, 1, cast ? '#ffffff' : '#c8a0ff');
    // staff with org-chart rune (box with three branches)
    const sy = cast ? 0 : 4 + f;
    d.r(14, sy + 4, 1, 18 - sy, '#8a6a4a');
    d.r(12, sy, 5, 3, cast ? '#ffffff' : '#d8b0ff'); d.p(14, sy + 1, '#6a3aa8');
    d.r(12, sy + 3, 1, 1, '#d8b0ff'); d.r(16, sy + 3, 1, 1, '#d8b0ff');
    // hand
    d.r(12, cast ? 8 : 13, 2, 2, '#c8b8d8');
  }, '#1a1028'));

  /* ---- projectiles ---- */
  Spr.gunk = [0, 1].map((f) => makeSprite(9, 9, (d) => { d.disk(4, 4, 3, '#4ac86a'); d.r(2, 2 + f, 2, 1, '#b4f4c0'); d.p(6, 6 - f, '#2a8a4a'); }, '#0a3a1a'));
  Spr.jargon = makeSprite(10, 10, (d) => { d.disk(5, 4, 4, '#3a2a4a'); d.tri(2, 7, 4, 7, 2, 9, '#3a2a4a'); d.r(3, 3, 1, 2, '#ffe040'); d.r(5, 3, 1, 2, '#ff6a6a'); d.p(5, 6, '#ff6a6a'); d.p(3, 6, '#ffe040'); d.r(7, 3, 1, 1, '#ffffff'); }, '#140c1c');
  Spr.receipt = [0, 1].map((f) => makeSprite(10, 10, (d) => {
    d.disk(5, 5, 4, f ? '#5aa2f5' : '#3a8af0');
    const tick = (x) => { d.p(x, 5, '#ffffff'); d.p(x + 1, 6, '#ffffff'); d.p(x + 2, 5, '#ffffff'); d.p(x + 3, 4, '#ffffff'); };
    tick(1); tick(4);
  }, '#0a2050'));
  Spr.envelope = makeSprite(10, 8, (d) => { d.r(1, 1, 8, 6, '#f4ecd0'); d.line(1, 1, 5, 4, '#a89870'); d.line(8, 1, 5, 4, '#a89870'); d.r(4, 5, 2, 1, '#e03a3a'); }, '#3a2a1a');
  Spr.web = makeSprite(11, 11, (d) => {
    d.line(1, 5, 9, 5, '#f0f0f0'); d.line(5, 1, 5, 9, '#f0f0f0'); d.line(2, 2, 8, 8, '#d8d8e0'); d.line(8, 2, 2, 8, '#d8d8e0');
    d.r(3, 3, 5, 1, '#c8c8d0'); d.r(3, 7, 5, 1, '#c8c8d0'); d.r(3, 3, 1, 5, '#c8c8d0'); d.r(7, 3, 1, 5, '#c8c8d0');
  }, '#3a3a48');
  Spr.rune = [0, 1].map((f) => makeSprite(9, 9, (d) => {
    d.tri(4, 0, 8, 4, 4, 8, f ? '#b07af0' : '#8a5ad8'); d.tri(4, 0, 0, 4, 4, 8, f ? '#b07af0' : '#8a5ad8');
    d.r(3, 3, 3, 1, '#f0e0ff'); d.r(4, 3, 1, 3, '#f0e0ff');
  }, '#2a0a4a'));
  Spr.spark = [0, 1].map((f) => makeSprite(7, 7, (d) => {
    if (f) { d.r(3, 0, 1, 7, '#ff8a3a'); d.r(0, 3, 7, 1, '#ff8a3a'); } else { d.line(1, 1, 5, 5, '#ff8a3a'); d.line(5, 1, 1, 5, '#ff8a3a'); }
    d.r(2, 2, 3, 3, '#fff0a0');
  }, '#5a1a04'));
  Spr.rock = makeSprite(11, 11, (d) => { d.disk(5, 5, 4, '#8a7a6a'); d.r(3, 2, 3, 2, '#b8a890'); d.r(6, 6, 2, 2, '#6a5a4a'); }, '#2a1a10');

  /* ---- hazard parts ---- */
  Spr.stalactite = makeSprite(10, 18, (d) => { d.tri(0, 0, 5, 17, 9, 0, '#6c7a8e'); d.tri(2, 0, 5, 12, 5, 0, '#9aaabe'); }, '#1a1424');
  Spr.icicle = makeSprite(8, 16, (d) => { d.tri(0, 0, 4, 15, 7, 0, '#c8e8ff'); d.tri(1, 0, 3, 10, 3, 0, '#ffffff'); }, '#3a5a7a');
  Spr.rubble = makeSprite(12, 10, (d) => { d.r(1, 1, 10, 8, '#a8988a'); d.r(1, 1, 10, 2, '#c8b8a8'); d.r(7, 5, 3, 3, '#7a6a5a'); d.p(3, 6, '#7a6a5a'); }, '#2a1a10');
  Spr.ember = [0, 1].map((f) => makeSprite(7, 9, (d) => { d.disk(3, 5, 3, '#e8501a'); d.disk(3, 5, 1 + f, '#ffd060'); d.p(3, 1, '#ff9a2a'); d.p(3, 2, '#ff9a2a'); }, '#4a0a04'));
  // thorn bramble (user request 2026-12-18: easier to spot, more menacing): a dark, red-veined bush bristling with
  // long pale spikes that have blood-red tips, outlined in near-black red so it stands out from the scenery bushes
  Spr.thorns = makeSprite(16, 13, (d) => {
    const spike = (bx, by, tx, ty) => { d.line(bx, by, tx, ty, '#e8dcc8'); d.line(bx + 1, by, tx + (tx > bx ? 0 : 1), ty + 1, '#b8a888'); d.p(tx, ty, '#ff2a3a'); };
    spike(3, 8, 0, 4); spike(5, 7, 3, 1); spike(8, 7, 8, 0); spike(10, 7, 12, 1); spike(12, 8, 15, 4); spike(6, 9, 5, 5); spike(10, 9, 11, 5);
    d.ellipse(8, 10, 7, 2, '#1e3a16'); d.ellipse(8, 9, 6, 2, '#2e4a1e');
    d.line(2, 10, 7, 8, '#5a1a2a'); d.line(8, 8, 13, 10, '#5a1a2a'); d.p(5, 10, '#8a1a2a'); d.p(11, 10, '#8a1a2a');
  }, '#2a0610');
  Spr.vent = makeSprite(16, 6, (d) => { d.r(1, 1, 14, 5, '#4a5a3a'); d.r(3, 0, 10, 2, '#6a7a4a'); d.r(5, 1, 6, 1, '#1a2010'); }, '#140c1c');
  Spr.nozzle = makeSprite(6, 10, (d) => { d.r(0, 1, 6, 8, '#5a5468'); d.r(0, 1, 6, 1, '#8a84a0'); d.r(0, 4, 2, 3, '#140c1c'); d.r(4, 0, 2, 10, '#3a3448'); }, '#140c1c');
  Spr.blade = makeSprite(18, 12, (d) => { d.ellipse(9, 6, 8, 5, '#c8d0e0'); d.ellipse(9, 6, 6, 3, '#e8eef8'); d.r(8, 0, 2, 4, '#5a5468'); d.r(2, 6, 14, 1, '#8a94a8'); }, '#140c1c');
  Spr.lily = makeSprite(26, 6, (d) => { d.ellipse(13, 3, 12, 2, '#3a8a4a'); d.ellipse(13, 2, 11, 1, '#5aaa5a'); d.tri(13, 3, 17, 1, 17, 4, '#2a5a2a'); d.r(5, 1, 2, 1, '#f8a8c8'); }, '#0a2010');
  Spr.pipe = makeSprite(12, 10, (d) => { d.r(2, 0, 8, 7, '#5a4a3a'); d.r(0, 6, 12, 4, '#6a5a4a'); d.r(0, 6, 12, 1, '#8a7a6a'); d.r(4, 9, 4, 1, '#ff8a2a'); }, '#140c1c');
  Spr.startPost = makeSprite(12, 26, (d) => {
    d.r(5, 6, 2, 20, '#6a4422'); d.r(1, 2, 10, 6, '#f8e8b0'); d.r(1, 2, 10, 1, '#ffffff'); d.r(1, 7, 10, 1, '#c8b880');
    d.r(3, 4, 6, 1, '#3a8a3a'); d.r(7, 3, 1, 3, '#3a8a3a'); // a little green arrow: GO
  }, '#140c1c');

  /* ---- world map icons ---- */
  Spr.mapFlag = makeSprite(12, 14, (d) => { d.r(2, 1, 1, 13, '#c8c0b0'); d.r(3, 1, 7, 5, '#e03a3a'); d.r(3, 1, 7, 1, '#ff8a8a'); d.r(1, 12, 4, 2, '#6a5a4a'); }, '#140c1c');
  Spr.mapTower = makeSprite(16, 20, (d) => {
    d.r(3, 5, 10, 15, '#8a84a0'); d.r(3, 5, 2, 15, '#b4aec8'); d.r(11, 5, 2, 15, '#5a5470');
    for (let x = 2; x < 14; x += 3) d.r(x, 2, 2, 3, '#8a84a0');
    d.r(5, 7, 6, 6, '#140c1c'); // window: the boss's face goes here
    d.r(6, 15, 4, 5, '#3a2a1a');
  }, '#140c1c');
  Spr.mapCastle = makeSprite(22, 20, (d) => {
    d.r(2, 8, 18, 12, '#f0c848'); d.r(2, 8, 18, 1, '#fff0a0'); d.r(17, 8, 3, 12, '#c89a28');
    d.r(1, 3, 5, 17, '#f0c848'); d.r(16, 3, 5, 17, '#f0c848'); d.r(8, 0, 6, 20, '#f8d860');
    for (const x of [1, 4, 16, 19]) d.r(x, 1, 2, 2, '#f0c848');
    d.r(10, 14, 3, 6, '#7a4a1a'); d.r(10, 4, 2, 3, '#7a4a1a');
    d.r(10, -1, 1, 2, '#e03a3a');
  }, '#3a2008');
  Spr.mapAnvil = makeSprite(14, 10, (d) => { d.r(1, 1, 12, 3, '#7a7a8a'); d.r(1, 1, 12, 1, '#b8b8c8'); d.r(4, 4, 6, 3, '#5a5a6a'); d.r(2, 7, 10, 3, '#4a4a5a'); d.r(0, 1, 2, 2, '#7a7a8a'); d.p(11, 0, '#ffd060'); d.p(12, -0, '#ff8a2a'); }, '#140c1c');
  Spr.mapGate = makeSprite(18, 18, (d) => {
    d.r(0, 3, 4, 15, '#6a6478'); d.r(14, 3, 4, 15, '#6a6478'); d.r(0, 1, 18, 4, '#8a84a0'); d.r(0, 1, 18, 1, '#b4aec8');
    for (let x = 5; x < 14; x += 2) d.r(x, 5, 1, 13, '#3a3448');
    d.r(4, 10, 10, 1, '#3a3448'); d.r(7, 9, 4, 4, '#f0c040'); d.p(8, 11, '#3a2008');
  }, '#140c1c');
  Spr.mapSign = makeSprite(14, 16, (d) => { d.r(6, 6, 2, 10, '#6a4422'); d.r(0, 1, 14, 7, '#c8a060'); d.r(0, 1, 14, 1, '#f0d090'); d.r(2, 3, 10, 1, '#5a3a1a'); d.r(2, 5, 7, 1, '#5a3a1a'); }, '#140c1c');
  const STAR = ['...#...', '...#...', '#######', '.#####.', '..###..', '.##.##.', '#.....#'];
  Spr.star = makeSprite(7, 7, (d) => STAR.forEach((row, y) => { for (let x = 0; x < 7; x++) if (row[x] === '#') d.p(x, y, y < 3 ? '#fff4a0' : '#f0c040'); }), '#5a3a08');
  Spr.starDim = makeSprite(7, 7, (d) => STAR.forEach((row, y) => { for (let x = 0; x < 7; x++) if (row[x] === '#') d.p(x, y, '#4a4060'); }), '#140c1c');
  Spr.medal = makeSprite(9, 9, (d) => { d.disk(4, 4, 3, '#f0c040'); d.r(3, 2, 2, 2, '#fff4b0'); d.r(3, 4, 1, 1, '#b08020'); d.r(4, 5, 1, 1, '#b08020'); d.r(5, 4, 1, 1, '#b08020'); }, '#5a3a08');
  // boss faces for the interview towers (6x6, drawn into the tower window)
  Spr.bossFace = {
    imp: makeSprite(6, 6, (d) => { d.r(0, 0, 6, 6, '#e8503a'); d.p(0, 0, '#ffd0a0'); d.p(5, 0, '#ffd0a0'); d.r(1, 2, 1, 1, '#ffffff'); d.r(4, 2, 1, 1, '#ffffff'); d.r(2, 4, 2, 1, '#5a0a0a'); }, false),
    hydra: makeSprite(6, 6, (d) => { d.r(0, 0, 6, 6, '#3aa86a'); d.r(1, 1, 1, 1, '#ffe040'); d.r(4, 1, 1, 1, '#ffe040'); d.r(1, 4, 4, 1, '#0a3a1a'); }, false),
    golem: makeSprite(6, 6, (d) => { d.r(0, 0, 6, 6, '#8a8a98'); d.r(1, 2, 1, 1, '#5af0f8'); d.r(4, 2, 1, 1, '#5af0f8'); d.r(1, 4, 4, 1, '#4a4a58'); }, false),
    dragon: makeSprite(6, 6, (d) => { d.r(0, 0, 6, 6, '#e8792a'); d.p(0, 0, '#f0c040'); d.p(5, 0, '#f0c040'); d.r(1, 2, 1, 1, '#ffffff'); d.r(4, 2, 1, 1, '#ffffff'); d.r(2, 4, 2, 2, '#ffd060'); }, false),
    lich: makeSprite(6, 6, (d) => { d.r(0, 0, 6, 6, '#e8e4d0'); d.r(1, 2, 1, 2, '#8a3ad8'); d.r(4, 2, 1, 2, '#8a3ad8'); d.r(2, 5, 2, 1, '#8a8478'); }, false),
  };

  /* ---- HUD icons (8x8) ---- */
  const icon = (fn) => makeSprite(8, 8, fn, '#140c1c');
  Spr.modIcon = {
    night: icon((d) => { d.disk(4, 4, 3, '#f8f0c0'); d.disk(5, 3, 3, '#00000000'); d.r(4, 1, 2, 1, '#f8f0c0'); d.r(1, 3, 2, 3, '#f8f0c0'); d.r(2, 6, 3, 1, '#f8f0c0'); d.r(2, 2, 1, 1, '#f8f0c0'); }),
    rain: icon((d) => { d.r(3, 0, 2, 2, '#7ac0ff'); d.r(2, 2, 4, 2, '#7ac0ff'); d.r(1, 4, 6, 3, '#7ac0ff'); d.r(2, 7, 4, 1, '#7ac0ff'); d.p(3, 4, '#e0f0ff'); }),
    wind: icon((d) => { d.r(0, 1, 5, 1, '#e0f0ff'); d.r(5, 0, 2, 1, '#e0f0ff'); d.p(7, 1, '#e0f0ff'); d.r(1, 4, 6, 1, '#e0f0ff'); d.p(7, 3, '#e0f0ff'); d.r(0, 6, 4, 1, '#e0f0ff'); d.r(4, 7, 2, 1, '#e0f0ff'); }),
    movers: icon((d) => { d.r(1, 3, 6, 2, '#f0c040'); d.tri(0, 4, 2, 2, 2, 6, '#f0c040'); d.tri(7, 4, 5, 2, 5, 6, '#f0c040'); d.r(2, 6, 4, 1, '#8a6a3a'); }),
    lowgrav: icon((d) => { d.line(1, 7, 6, 1, '#d8b0ff'); d.r(4, 1, 3, 1, '#d8b0ff'); d.r(3, 2, 3, 1, '#b07af0'); d.r(2, 3, 3, 1, '#b07af0'); d.r(2, 4, 2, 1, '#8a5ad8'); d.p(6, 2, '#ffffff'); }),
  };
  // the moon icon needs a crescent: redraw simply
  Spr.modIcon.night = icon((d) => { d.r(2, 1, 3, 1, '#f8f0c0'); d.r(1, 2, 2, 4, '#f8f0c0'); d.r(2, 6, 3, 1, '#f8f0c0'); d.r(3, 2, 1, 1, '#d8d0a0'); d.r(5, 6, 1, 1, '#d8d0a0'); d.p(6, 1, '#ffffff'); });
  Spr.shieldIcon = [false, true].map((grey) => icon((d) => {
    const c = grey ? '#6a6478' : '#c8d0e0', c2 = grey ? '#4a4458' : '#8a94a8';
    d.r(1, 0, 6, 5, c); d.r(2, 5, 4, 2, c); d.r(3, 7, 2, 1, c); d.r(6, 0, 1, 5, c2); d.r(4, 1, 1, 5, grey ? '#4a4458' : '#e03a3a');
  }));
}

/** Gold-trimmed palette swap for elite enemies (cached on the sprite). Canvas is 2 px bigger. */
function eliteSprite(spr) {
  if (spr.elite) return spr.elite;
  const src = spr.r;
  const c = makeCanvas(src.width + 2, src.height + 2), g = ctx2d(c);
  g.drawImage(src, 1, 1);
  const img = g.getImageData(0, 0, c.width, c.height), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 40) continue;
    const r = d[i], gg = d[i + 1], b = d[i + 2];
    if (r < 40 && gg < 32 && b < 44) continue; // keep the dark outline
    // rotate the channels (classic palette swap), nudged warm
    d[i] = Math.min(255, b * 0.9 + 30); d[i + 1] = Math.min(255, r * 0.85 + 10); d[i + 2] = Math.min(255, gg * 0.9);
  }
  g.putImageData(img, 0, 0);
  outlineCanvas(c, '#f0c040');
  const l = flipCanvas(c);
  spr.elite = { r: c, l, fr: silhouette(c, '#fff4b0'), fl: silhouette(l, '#fff4b0'), w: c.width, h: c.height };
  return spr.elite;
}

// ---------------------------------------------------------------- 30-biomes.js
/* ==========================================================================
 * 30-biomes.js \u2014 7 biomes (plus the campaign's Unemployment Hell): palettes, tiles, zone titles.
 * (Parallax layers live in 31-layers.js.)
 * ======================================================================== */

const BIOMES = {
  forest: {
    nouns: ['Forest', 'Woods', 'Greenwood'],
    sky: [[0, '#3a7ae0'], [0.3, '#5aa8f0'], [0.62, '#9ad8f8'], [1, '#d8f4f0']],
    tile: { top: '#4ab84a', topL: '#9ae86a', topD: '#2e8a3a', fill: '#8a5a33', fillD: '#6a4226', fillL: '#a87148', plat: '#a0703a', platD: '#6a4422', platL: '#c89058' },
    enemies: [['slime', 3], ['bat', 2], ['goblin', 2], ['bot', 1]],
    ambient: 'pollen', deco: ['flower', 'grass', 'bush', 'rock', 'mushroom'], sun: '#fff8c0',
  },
  caves: {
    nouns: ['Caverns', 'Grotto', 'Deeps'],
    sky: [[0, '#0e0818'], [0.45, '#1a1230'], [1, '#2e2042']],
    tile: { top: '#6c7a8e', topL: '#9aaabe', topD: '#4a5468', fill: '#3e3a52', fillD: '#2a2640', fillL: '#54506a', plat: '#5a5a70', platD: '#3a3a50', platL: '#7a7a90' },
    enemies: [['bat', 3], ['slime', 2], ['bot', 2], ['ghost', 1]],
    ambient: 'dust', deco: ['crystal', 'rock', 'mushroomGlow', 'crystal'], dark: true,
  },
  desert: {
    nouns: ['Dunes', 'Wastes', 'Sands'],
    sky: [[0, '#3a7ad8'], [0.38, '#7ab8e8'], [0.72, '#f0d8a0'], [1, '#f8c070']],
    tile: { top: '#f0cc78', topL: '#f8e4a8', topD: '#c8a050', fill: '#d0a058', fillD: '#a87a3a', fillL: '#e0b878', plat: '#b88a58', platD: '#8a6038', platL: '#d8aa78' },
    enemies: [['bot', 3], ['goblin', 3], ['slime', 1]],
    ambient: 'sand', deco: ['cactus', 'rock', 'skull', 'grassDry'], sun: '#fff4d0',
  },
  snow: {
    nouns: ['Peaks', 'Glacier', 'Summit'],
    sky: [[0, '#6a9ad8'], [0.4, '#9ac0e8'], [0.78, '#d8e8f8'], [1, '#f4f8ff']],
    tile: { top: '#f4f8ff', topL: '#ffffff', topD: '#b8d0ec', fill: '#6a86b0', fillD: '#4e6890', fillL: '#8aa4cc', plat: '#a8c8e8', platD: '#6a8ab0', platL: '#e0f0ff' },
    enemies: [['ghost', 3], ['bot', 2], ['bat', 2]],
    ambient: 'snow', deco: ['snowTuft', 'rock', 'pineSmall', 'snowTuft'], sun: '#ffffff',
  },
  swamp: {
    nouns: ['Bog', 'Marsh', 'Mire'],
    sky: [[0, '#2e4a3e'], [0.42, '#4e6e56'], [0.8, '#8aa078'], [1, '#a8b890']],
    tile: { top: '#5a7a2c', topL: '#8aaa4a', topD: '#3e5a1e', fill: '#4a3a24', fillD: '#33281a', fillL: '#62503a', plat: '#5a4a30', platD: '#3a2e1c', platL: '#7a6a48' },
    enemies: [['slime', 3], ['ghost', 2], ['goblin', 2], ['bat', 1]],
    ambient: 'fireflies', deco: ['reed', 'lily', 'mushroom', 'stump'], sun: '#e8f0c8',
  },
  sky: {
    nouns: ['Sky Isles', 'Cloudreach', 'Skyway'],
    sky: [[0, '#2a6ae0'], [0.38, '#5aa0f0'], [0.78, '#a8d8ff'], [1, '#e8f6ff']],
    tile: { top: '#6ad86a', topL: '#b0f890', topD: '#3aa84a', fill: '#c8b098', fillD: '#a08870', fillL: '#e0ccb4', plat: '#f4f8ff', platD: '#c0d0e8', platL: '#ffffff' },
    enemies: [['bat', 3], ['ghost', 2], ['bot', 2]],
    ambient: 'wind', deco: ['flower', 'grass', 'bush', 'flower'], sun: '#ffffff', floating: true,
  },
  autumn: {
    nouns: ['Ruins', 'Hollow', 'Old Halls'],
    sky: [[0, '#4a3a7a'], [0.34, '#9a5a8a'], [0.68, '#e88a5a'], [1, '#f8c878']],
    tile: { top: '#c8902a', topL: '#f0c050', topD: '#9a6420', fill: '#8a7a6a', fillD: '#6a5a4e', fillL: '#a8988a', plat: '#a89888', platD: '#786858', platL: '#c8b8a8' },
    enemies: [['ghost', 2], ['goblin', 3], ['bot', 2], ['slime', 1]],
    ambient: 'leaves', deco: ['leafPile', 'columnStub', 'mushroom', 'rock'], sun: '#ffd890',
  },
  // Unemployment Hell (the standalone campaign's bottom of the climb, 2026-12-19): worn office carpet over red rock,
  // cubicles and filing cabinets in a lava cavern. Not in BIOME_IDS, so the job tool's levels never roll it.
  hell: {
    nouns: ['Cubicle Caverns', 'Pit', 'Depths'],
    sky: [[0, '#12040a'], [0.4, '#2a0a10'], [0.75, '#561812'], [1, '#8a3216']],
    tile: { top: '#5e5a72', topL: '#8a86a0', topD: '#3e3a50', fill: '#4a1e1c', fillD: '#30100f', fillL: '#6a2e26', plat: '#9a9284', platD: '#625c52', platL: '#c4bca8' },
    enemies: [['bot', 3], ['slime', 2], ['goblin', 1], ['bat', 1]],
    ambient: 'embers', deco: ['fileCabinet', 'waterCooler', 'paperStack', 'officeChair', 'deadPlant', 'paperStack'],
    mapLand: { top: '#7a2e22', topL: '#a84a2e', topD: '#4e1a16', fill: '#3a1210', fillD: '#240a08' }, // red rock on the World Map
  },
};
/**
 * How dark an area's levels are (the hero's own light still shows the way). A village starts lit; `fade` is the
 * per-frame target, which (as it always has) lets a village in the caves fade to the caves' gloom.
 */
function biomeGloom(seg, fade) {
  if (!seg || (isTown(seg) && !fade) || seg.milestone === 'offer') return 0;
  return seg.biome === 'caves' ? 0.5 : seg.biome === 'hell' ? 0.3 : 0;
}

const SPECIAL_TILES = {
  castle: { top: '#9a94a8', topL: '#c8c2d8', topD: '#6a6478', fill: '#6a6478', fillD: '#4a4458', fillL: '#8a84a0', plat: '#8a84a0', platD: '#5a5470', platL: '#b4aec8', brick: true },
  gold: { top: '#f0c848', topL: '#fff0a0', topD: '#c89a28', fill: '#d8a838', fillD: '#a87a20', fillL: '#f0c860', plat: '#f0d070', platD: '#b08a30', platL: '#fff4c0', brick: true },
  forge: { top: '#7a6a5a', topL: '#a8988a', topD: '#5a4a3e', fill: '#5a4a40', fillD: '#3e3228', fillL: '#7a6a5e', plat: '#8a5a3a', platD: '#5a3a22', platL: '#b07a4a', brick: true },
};

const TILESETS = {};
// ground the hunt's ghost has drained (user 2026-12-23: "Maybe the grass is dead/poisoned/purple. Fade from green to purple
// in a gradient to show how the ghost has stolen the life from the area around it"): any biome's tiles mixed toward
// these, in BLIGHT_STEPS steps; the grass goes all the way, the earth and platforms partly
const BLIGHT_STEPS = 12;
const BLIGHT_PAL = { top: ['#6e4a8e', 1], topL: ['#ac86cc', 1], topD: ['#46305e', 1], fill: ['#3e2e4e', 0.65], fillD: ['#2a1e38', 0.65], fillL: ['#5c4672', 0.65], plat: ['#5e4a72', 0.6], platD: ['#3a2c4a', 0.6], platL: ['#8e76a6', 0.6] };
function buildTileset(key, blight) {
  const id = blight ? key + '~' + blight : key;
  if (TILESETS[id]) return TILESETS[id];
  let T = (BIOMES[key] && BIOMES[key].tile) || SPECIAL_TILES[key];
  if (blight) { T = Object.assign({}, T); for (const k in BLIGHT_PAL) T[k] = mix(T[k], BLIGHT_PAL[k][0], (BLIGHT_PAL[k][1] * blight) / BLIGHT_STEPS); }
  const rng = makeRng(hashStr('tiles-' + key));
  const ts = { top: [], fill: [], plat: null, under: null, side: T.fillD, pal: T };
  const speckle = (d, n) => { for (let i = 0; i < n; i++) { const x = rng.int(0, 15), y = rng.int(5, 15); d.r(x, y, rng.int(1, 2), 1, rng.chance(0.5) ? T.fillD : T.fillL); } };
  const bricks = (d, y0) => {
    for (let y = y0; y < 16; y += 4) {
      d.r(0, y, 16, 1, T.fillD);
      const off = ((y - y0) / 4) % 2 ? 4 : 12;
      d.r(off, y, 1, 4, T.fillD); d.r((off + 8) % 16, y, 1, 4, T.fillD);
      d.r(off + 1, y + 1, 3, 1, T.fillL);
    }
  };
  for (let v = 0; v < 3; v++) {
    const c = makeCanvas(16, 16), d = painter(ctx2d(c));
    d.r(0, 0, 16, 16, T.fill);
    if (T.brick) bricks(d, 5); else speckle(d, 7);
    d.r(0, 0, 16, 4, T.top); d.r(0, 4, 16, 1, T.topD);
    d.r(0, 0, 16, 1, T.topL);
    if (key === 'snow') { for (let x = 0; x < 16; x += rng.int(3, 6)) d.r(x, 4, rng.int(2, 3), rng.int(1, 3), T.top); }
    else if (key === 'desert') { d.r(rng.int(0, 10), 2, 4, 1, T.topL); }
    else if (key === 'hell') { for (let x = v % 2; x < 16; x += 3) d.r(x, 2, 1, 1, T.topD); d.r(0, 4, 16, 1, '#2a0c0c'); } // carpet weave, no grass
    else if (!T.brick) { for (let x = rng.int(0, 2); x < 16; x += rng.int(2, 4)) d.r(x, 4, 1, rng.int(1, 3), T.topD); for (let i = 0; i < 3; i++) d.r(rng.int(0, 14), rng.int(1, 2), 2, 1, T.topL); }
    if (key === 'autumn') { d.r(rng.int(0, 12), 1, 2, 1, '#e86a2a'); d.r(rng.int(0, 12), 2, 2, 1, '#d84a2a'); }
    ts.top.push(c);
  }
  for (let v = 0; v < 2; v++) {
    const c = makeCanvas(16, 16), d = painter(ctx2d(c));
    d.r(0, 0, 16, 16, T.fill);
    if (T.brick) bricks(d, 0); else speckle(d, 8);
    if (key === 'caves' && v === 1) { d.r(5, 6, 3, 3, '#5af0f8'); d.r(6, 7, 1, 1, '#e0ffff'); }
    if (key === 'hell' && v === 1) { d.r(3, 8, 6, 1, '#a8301a'); d.r(5, 9, 5, 1, '#e8601e'); d.r(7, 8, 1, 1, '#ffc050'); d.r(9, 10, 2, 1, '#a8301a'); } // ember vein
    if (key === 'desert') { d.r(0, 8 + v * 3, 16, 1, T.fillD); }
    if (key === 'forest' && v === 1) { d.r(4, 9, 4, 3, '#9a9aa8'); d.r(4, 9, 4, 1, '#c8c8d0'); }
    ts.fill.push(c);
  }
  {
    const c = makeCanvas(16, 8), d = painter(ctx2d(c));
    d.r(0, 0, 16, 6, T.plat); d.r(0, 0, 16, 1, T.platL); d.r(0, 5, 16, 1, T.platD);
    d.r(0, 0, 1, 6, T.platD); d.r(15, 0, 1, 6, T.platD);
    if (!T.brick && key !== 'sky') { d.r(7, 1, 1, 4, T.platD); d.r(3, 6, 2, 2, T.platD); d.r(11, 6, 2, 2, T.platD); }
    if (key === 'sky') { d.r(0, 5, 16, 1, '#e0e8f8'); d.r(2, 6, 4, 2, '#f4f8ff'); d.r(9, 6, 5, 1, '#f4f8ff'); }
    ts.plat = c;
  }
  if (BIOMES[key] && BIOMES[key].floating) {
    const c = makeCanvas(16, 16), d = painter(ctx2d(c));
    d.r(2, 0, 12, 5, T.fillD); d.r(4, 5, 8, 4, T.fillD); d.r(6, 9, 4, 3, T.fillD); d.r(7, 12, 2, 3, T.fillD);
    d.r(3, 0, 2, 4, T.fill); d.r(5, 5, 2, 3, T.fill);
    d.r(10, 2, 1, 6, T.topD); d.r(10, 8, 1, 2, T.top);
    ts.under = c;
  }
  TILESETS[id] = ts;
  return ts;
}

/** Boss names and name-card flavour lines. */
const BOSS_INFO = {
  imp: { name: 'Phone Screen Imp', sub: 'Fast talker. Faster hang-up.' },
  hydra: { name: 'Panel Hydra', sub: 'Three heads. Three questions at once.' },
  golem: { name: 'Technical Golem', sub: 'A whiteboard carved from stone.' },
  dragon: { name: 'Hiring Manager Dragon', sub: 'Guardian of the headcount.' },
  lich: { name: 'Final Round Lich', sub: 'The last round. Make it count.' },
  ghost: { name: 'Ghosting Ghost', sub: 'Seen 3 days ago. No reply.' },
};

/** Zone title from milestone/biome/boss (deterministic by seed). */
function zoneTitle(milestone, biome, seed, boss) {
  const B = BIOMES[biome] || BIOMES.forest;
  seed = seed >>> 0;
  const noun = B.nouns[(seed >>> 3) % B.nouns.length];
  switch (milestone) {
    case 'response': return ['Haunted ' + noun, noun + ' of Echoes', noun + ' of Whispers'][(seed >>> 5) % 3];
    case 'interview': return 'Keep of the ' + ((BOSS_INFO[boss] || BOSS_INFO.imp).name);
    case 'offer': return 'The Golden Castle';
    case 'rejected': return [noun + ' Forge', 'Training Grounds', noun + ' Smithy'][(seed >>> 5) % 3];
    default: return [noun + ' of Applications', noun + ' of Open Roles', noun + ' of Cover Letters'][(seed >>> 5) % 3];
  }
}

/* ---------------- names + level extras (SPEC 7.7 / 7.8) ---------------- */

/** Modifier names, HUD/intro-card explanations. `lowgrav` now means a Reorg Warlock haunts the level. */
const MOD_INFO = {
  night: { name: 'Night', line: 'Night: it is dark. Torches and your own light show the way.' },
  rain: { name: 'Rain', line: 'Rain: a storm rolls in. The ground is the same, the view is murky.' },
  wind: { name: 'Wind gusts', line: 'Wind: gusts push you sideways. Time your jumps.' },
  movers: { name: 'Moving platforms', line: 'Moving platforms: ride them. Down + Jump drops through.' },
  lowgrav: { name: 'Reorg Warlock', card: 'Reorg Warlock (bends gravity)', line: 'A Reorg Warlock bends gravity here. Defeat it to set things right.' },
};

const ENEMY_INFO = {
  slime: { name: 'ATS Slime', elite: 'Senior' },
  bat: { name: 'Buzzword Bat', elite: 'Executive' },
  ghost: { name: 'Ghosting Ghost', elite: 'Principal' },
  bot: { name: 'Auto-Reject Bot', elite: 'Enterprise' },
  goblin: { name: 'Lowball Goblin', elite: 'Regional' },
  wisp: { name: 'Spam Wisp', elite: 'Bulk' },
  keeper: { name: 'Gatekeeper', elite: 'Head' },
  intern: { name: 'Unpaid Intern Imp', elite: 'Senior' },
  spider: { name: 'Red Tape Spider', elite: 'Senior' },
  mimic: { name: 'Job Scam Mimic', elite: 'Premium' },
  warlock: { name: 'Reorg Warlock', elite: 'Chief' },
};
function enemyTitle(type, elite) { const i = ENEMY_INFO[type] || ENEMY_INFO.slime; return elite ? i.elite + ' ' + i.name : i.name; }

const HAZARD_INFO = {
  stalactite: 'Falling stalactites', crumble: 'Crumbling ledges', logs: 'Rolling logs', thorns: 'Thorn bushes',
  quicksand: 'Quicksand', devil: 'Dust devils', icicle: 'Falling icicles', ice: 'Slippery ice', snowball: 'Rolling snowballs',
  geyser: 'Poison gas geysers', lily: 'Sinking lily pads', lightning: 'Lightning strikes', cloud: 'Crumbling clouds',
  rubble: 'Falling rubble', spikes: 'Spike traps', flamejet: 'Wall flame jets', blade: 'Swinging blades',
  ember: 'Ember drips', lava: 'Lava trough',
};
const HAZARD_IDS = Object.keys(HAZARD_INFO);
const BIOME_HAZARDS = {
  caves: ['stalactite', 'crumble'], forest: ['logs', 'thorns'], desert: ['quicksand', 'devil'],
  snow: ['icicle', 'ice', 'snowball'], swamp: ['geyser', 'lily'], sky: ['lightning', 'cloud'], autumn: ['rubble', 'spikes'],
  hell: ['lava', 'ember', 'crumble'],
};
/** New enemy types by biome (weights) and the first zone seq where each may appear. */
const BIOME_FOES = {
  forest: [['intern', 3], ['wisp', 2], ['mimic', 1]],
  caves: [['spider', 3], ['mimic', 2], ['intern', 1]],
  desert: [['wisp', 2], ['keeper', 2], ['mimic', 1], ['intern', 1]],
  snow: [['wisp', 2], ['keeper', 2], ['intern', 1]],
  swamp: [['intern', 2], ['wisp', 2], ['mimic', 1]],
  sky: [['wisp', 3], ['intern', 1]],
  autumn: [['spider', 2], ['keeper', 2], ['mimic', 1]],
  hell: [['intern', 3], ['spider', 1], ['mimic', 1]],
};
const FOE_MIN_SEQ = { intern: 1, wisp: 2, mimic: 2, spider: 2, keeper: 3 };
const NEW_FOES = ['wisp', 'keeper', 'intern', 'spider', 'mimic'];

/**
 * Hazards, featured new enemies, elite share and warlock count for a level.
 * Deterministic from the seed (its own RNG stream, so the terrain plan is unaffected).
 * `force` (dev only) can pin { hazards, foes, elite, warlocks }.
 */
function planExtras(ms, biome, seed, seq, round, mods, force) {
  const rng = makeRng(((seed >>> 0) ^ 0x4A2F11C3) >>> 0);
  seq = Math.max(0, Math.floor(Number(seq) || 0));
  let pool = ms === 'rejected' ? ['ember', 'lava'] : (BIOME_HAZARDS[biome] || ['thorns']).slice();
  let n = ms === 'rejected' ? 2 : ms === 'offer' ? 1 : clamp(1 + Math.floor(seq / 5), 1, 3);
  let hazards = [];
  while (n-- > 0 && pool.length) hazards.push(pool.splice(Math.floor(rng.next() * pool.length), 1)[0]);
  if (ms === 'interview') { hazards.push('flamejet'); if (round >= 3) hazards.push('blade'); }
  // featured new enemies (none on the first level, in offers or at the forge)
  let foes = [];
  if (ms !== 'offer' && ms !== 'rejected') {
    let fp = (BIOME_FOES[biome] || []).slice();
    if (ms === 'interview') fp.push(['keeper', 2], ['spider', 1]);
    fp = fp.filter(([t]) => seq >= FOE_MIN_SEQ[t]);
    let k = seq < 1 ? 0 : seq < 5 ? 1 : 2;
    while (k-- > 0 && fp.length) {
      const t = rng.weighted(fp);
      foes.push(t); fp = fp.filter((e) => e[0] !== t);
    }
  }
  let elite = ms === 'offer' || ms === 'rejected' || seq < 6 ? 0 : clamp(0.25 + (seq - 6) * 0.02, 0.25, 0.45);
  const has = (m) => (mods instanceof Set ? mods.has(m) : Array.isArray(mods) && mods.indexOf(m) >= 0);
  let warlocks = has('lowgrav') ? (seq >= 6 && rng.next() < 0.5 ? 2 : 1) : 0;
  if (force) {
    if (Array.isArray(force.hazards)) hazards = force.hazards.filter((t) => HAZARD_INFO[t]);
    if (Array.isArray(force.foes)) foes = force.foes.filter((t) => ENEMY_INFO[t]);
    if (force.elite != null) elite = clamp(Number(force.elite) || 0, 0, 1);
    if (force.warlocks != null) warlocks = clamp(Math.floor(force.warlocks), 0, 3);
  }
  const cap = ms === 'offer' ? 2 : ms === 'rejected' ? 4 : 6;
  const count = hazards.length ? clamp(Math.max(hazards.length, 3 + Math.floor(seq / 4)), 1, Math.max(cap, hazards.length)) : 0;
  return { hazards, foes, elite, warlocks, hazardCount: count };
}

// ---------------------------------------------------------------- 31-layers.js
/* ==========================================================================
 * 31-layers.js \u2014 dithered skies + 3 wrapping parallax strips per biome,
 * the golden-castle layer, and ambient screen particles.
 * ======================================================================== */

const SW = 480; // strip width (wraps seamlessly)

function wrapX(x, w, fn) {
  fn(x);
  if (x + w > SW) fn(x - SW);
  if (x < 0) fn(x + SW);
}

function ridge(d, rng, baseY, amp, col, colHi, freqs) {
  const ph = freqs.map(() => rng.range(0, Math.PI * 2));
  const amps = freqs.map((_, i) => amp / (i + 1));
  let prevY = null;
  for (let x = 0; x < SW; x++) {
    let y = baseY;
    freqs.forEach((k, i) => { y -= amps[i] * Math.sin((x / SW) * Math.PI * 2 * k + ph[i]); });
    y = Math.round(y);
    d.r(x, y, 1, 200 - y, col);
    if (colHi) {
      d.r(x, y, 1, 1, colHi);
      if (prevY != null && Math.abs(prevY - y) > 1) d.r(x, Math.min(prevY, y), 1, Math.abs(prevY - y), colHi);
    }
    prevY = y;
  }
}

function cloud(d, x, y, s, col, shadeCol) {
  wrapX(x, 28 * s, (cx) => {
    d.ellipse(cx + 7 * s, y, 7 * s, 4 * s, col);
    d.ellipse(cx + 15 * s, y - 2 * s, 6 * s, 5 * s, col);
    d.ellipse(cx + 21 * s, y + 1 * s, 5 * s, 3 * s, col);
    d.r(cx + 1 * s, y + 2 * s, 25 * s, 2 * s, col);
    if (shadeCol) d.r(cx + 3 * s, y + 3 * s, 21 * s, 1, shadeCol);
  });
}

function pine(d, x, baseY, h, col, colD, snowCol) {
  const w = Math.round(h * 0.42);
  wrapX(x - w, w * 2, (lx) => {
    const xx = lx + w;
    d.r(xx - 1, baseY - 4, 3, 5, '#4a3020');
    for (let i = 0; i < 3; i++) {
      const ty = baseY - 3 - i * (h / 3.4), tw = w - i * (w / 3.6), th = h / 2.1;
      d.tri(xx - tw, ty, xx, ty - th, xx + tw, ty, i % 2 ? colD : col);
      if (snowCol) d.tri(xx - tw / 3, ty - th * 0.66, xx, ty - th, xx + tw / 3, ty - th * 0.66, snowCol);
    }
  });
}

function roundTree(d, x, baseY, r, col, colD, colL, trunk) {
  wrapX(x - r - 2, r * 2 + 4, (lx) => {
    const xx = lx + r + 2;
    d.r(xx - 1, baseY - r, 3, r + 1, trunk || '#5a3a20');
    d.disk(xx, Math.round(baseY - r * 1.6), r, colD);
    d.disk(xx - 1, Math.round(baseY - r * 1.7), r - 1, col);
    if (colL) d.disk(Math.round(xx - r / 3), Math.round(baseY - r * 2), Math.max(1, Math.round(r / 3)), colL);
  });
}

const LAYERS = {};
function buildLayers(biome) {
  if (LAYERS[biome]) return LAYERS[biome];
  const B = BIOMES[biome] || BIOMES.forest;
  const rng = makeRng(hashStr('layers-' + biome));
  const sky = ditherGradient(W, H, B.sky);
  const far = makeCanvas(SW, 200), mid = makeCanvas(SW, 200), near = makeCanvas(SW, 200);
  const fd = painter(ctx2d(far)), md = painter(ctx2d(mid)), nd = painter(ctx2d(near));
  const sd = painter(ctx2d(sky));
  if (B.sun) { sd.disk(250, 34, 13, mix(B.sun, B.sky[1][1], 0.55)); sd.disk(250, 34, 10, B.sun); }

  if (biome === 'forest') {
    for (let i = 0; i < 5; i++) cloud(fd, rng.int(0, SW), rng.int(16, 50), rng.int(1, 2), '#ffffff', '#d8ecf8');
    ridge(fd, rng, 100, 16, '#8ab8d8', '#b4d8f0', [2, 3, 7]);
    ridge(fd, rng, 116, 10, '#6aa0c8', null, [3, 5]);
    ridge(md, rng, 128, 8, '#3a8a5a', '#5aaa6a', [2, 5]);
    for (let x = 6; x < SW; x += rng.int(18, 34)) roundTree(md, x, 130 + rng.int(-4, 4), rng.int(7, 11), '#3a9a5a', '#2a7a4a', '#5aba6a');
    for (let x = 0; x < SW; x += rng.int(26, 50)) pine(nd, x, 162 + rng.int(-6, 6), rng.int(34, 50), '#1e6a3e', '#175832');
    ridge(nd, rng, 160, 4, '#1e6a3e', '#2e8a4a', [4, 9]);
  } else if (biome === 'caves') {
    for (let x = 0; x < SW; x += rng.int(10, 24)) { const h = rng.int(10, 40); wrapX(x - 6, 12, (xx) => fd.tri(xx, -1, xx + 6, h, xx + 12, -1, '#241a36')); }
    ridge(fd, rng, 120, 14, '#241a36', '#2e2244', [3, 6]);
    for (let i = 0; i < 40; i++) fd.r(rng.int(0, SW), rng.int(20, 120), 1, 1, rng.chance(0.5) ? '#6a5a9a' : '#4a6a9a');
    for (let x = 0; x < SW; x += rng.int(30, 60)) { const h = rng.int(16, 60); wrapX(x - 10, 20, (xx) => md.tri(xx, -1, xx + 10, h, xx + 20, -1, '#2e2448')); }
    for (let x = 10; x < SW; x += rng.int(36, 70)) {
      const w = rng.int(10, 18), top = rng.int(70, 110);
      const cc = rng.chance(0.5) ? '#5af0f8' : '#f07af0';
      wrapX(x, w, (xx) => {
        md.r(xx, top, w, 200 - top, '#2e2448'); md.tri(xx, top, xx + w / 2, top - 14, xx + w, top, '#2e2448'); md.r(xx + 2, top, 2, 200 - top, '#3a2e58');
        md.r(xx + w / 2 - 1, top + 20, 3, 5, cc); md.r(xx + w / 2, top + 19, 1, 1, '#ffffff');
      });
    }
    ridge(nd, rng, 158, 6, '#1a1428', '#2a2040', [5, 11]);
    for (let x = 0; x < SW; x += rng.int(40, 80)) { const h = rng.int(20, 50); wrapX(x - 8, 16, (xx) => nd.tri(xx, 160, xx + 8, 160 - h, xx + 16, 160, '#1a1428')); }
  } else if (biome === 'desert') {
    for (let i = 0; i < 3; i++) cloud(fd, rng.int(0, SW), rng.int(16, 40), 1, '#fff8e8', null);
    ridge(fd, rng, 112, 8, '#e8c890', '#f8e0b0', [2, 3]);
    for (let i = 0; i < 3; i++) {
      const x = rng.int(0, SW), s = rng.int(18, 30);
      wrapX(x, s * 2, (xx) => { fd.tri(xx, 112, xx + s, 112 - s, xx + s * 2, 112, '#d8b070'); fd.tri(xx + s, 112 - s, xx + s * 2, 112, xx + s * 1.4, 112, '#b89050'); });
    }
    for (let x = 0; x < SW; x += rng.int(60, 110)) {
      const w = rng.int(30, 60), top = rng.int(84, 104);
      wrapX(x - 3, w + 6, (lx) => {
        const xx = lx + 3;
        md.r(xx, top, w, 200 - top, '#c87a4a'); md.r(xx - 3, top + 6, w + 6, 200 - top, '#c87a4a');
        md.r(xx, top, w, 2, '#e89a62'); md.r(xx + w - 4, top + 2, 4, 200 - top, '#a85a3a');
        for (let y = top + 10; y < 160; y += 9) md.r(xx - 3, y, w + 6, 1, '#b86a42');
      });
    }
    ridge(nd, rng, 154, 7, '#e0b468', '#f0cc88', [3, 7]);
    for (let x = 20; x < SW; x += rng.int(50, 90)) {
      const h = rng.int(16, 26), b = 156;
      wrapX(x - 6, 18, (lx) => {
        const xx = lx + 6;
        nd.r(xx, b - h, 5, h, '#3a8a4a'); nd.r(xx, b - h, 2, h, '#5aaa5a');
        nd.r(xx - 5, b - h + 9, 5, 3, '#3a8a4a'); nd.r(xx - 5, b - h + 3, 3, 7, '#3a8a4a');
        nd.r(xx + 5, b - h + 12, 5, 3, '#3a8a4a'); nd.r(xx + 7, b - h + 6, 3, 7, '#3a8a4a');
      });
    }
  } else if (biome === 'snow') {
    for (let i = 0; i < 4; i++) cloud(fd, rng.int(0, SW), rng.int(14, 44), rng.int(1, 2), '#ffffff', '#e0ecf8');
    for (let x = 0; x < SW; x += rng.int(40, 70)) {
      const h = rng.int(50, 90), w = rng.int(40, 60);
      wrapX(x, w * 2, (xx) => {
        fd.tri(xx, 130, xx + w, 130 - h, xx + w * 2, 130, '#8aa8d0');
        fd.tri(xx + w, 130 - h, xx + w * 2, 130, xx + w * 1.3, 130, '#6a88b8');
        fd.tri(xx + w * 0.62, 130 - h * 0.62, xx + w, 130 - h, xx + w * 1.32, 130 - h * 0.64, '#ffffff');
      });
    }
    ridge(fd, rng, 130, 4, '#8aa8d0', null, [3]);
    ridge(md, rng, 140, 6, '#d8e8f8', '#ffffff', [2, 5]);
    for (let x = 0; x < SW; x += rng.int(12, 22)) pine(md, x, 143 + rng.int(-3, 3), rng.int(20, 30), '#2e5a6a', '#244a5a', '#f4f8ff');
    ridge(nd, rng, 162, 5, '#f4f8ff', '#ffffff', [3, 8]);
    for (let x = 0; x < SW; x += rng.int(40, 80)) pine(nd, x, 166, rng.int(38, 52), '#1e4a5a', '#163a48', '#e8f0ff');
  } else if (biome === 'swamp') {
    ridge(fd, rng, 118, 6, '#6a8a6e', null, [2, 4]);
    for (let x = 0; x < SW; x += rng.int(30, 60)) {
      const h = rng.int(40, 70), b = 120;
      wrapX(x - 14, 28, (lx) => {
        const xx = lx + 14;
        fd.r(xx, b - h, 3, h, '#5a7a5e'); fd.line(xx + 1, b - h + 10, xx - 10, b - h, '#5a7a5e');
        fd.line(xx + 1, b - h + 18, xx + 12, b - h + 6, '#5a7a5e'); fd.line(xx - 10, b - h, xx - 14, b - h + 4, '#5a7a5e');
      });
    }
    ridge(md, rng, 136, 6, '#2e4a32', '#3e5e3e', [3, 7]);
    for (let x = 0; x < SW; x += rng.int(40, 70)) {
      const r = rng.int(12, 18);
      const moss = []; for (let k = -r + 2; k < r; k += 4) moss.push([k, rng.int(6, 14)]);
      wrapX(x - r - 8, r * 2 + 16, (lx) => {
        const xx = lx + r + 8;
        md.r(xx - 2, 136 - r * 2, 4, r * 2, '#3a2e22'); md.line(xx - 2, 132, xx - 8, 140, '#3a2e22'); md.line(xx + 2, 132, xx + 8, 140, '#3a2e22');
        md.ellipse(xx, 136 - r * 2 - 4, r, Math.round(r * 0.6), '#2e4a32'); md.ellipse(xx - 2, 136 - r * 2 - 6, r - 3, Math.round(r * 0.45), '#3e6a3e');
        for (const [k, len] of moss) md.r(xx + k, 136 - r * 2, 1, len, '#6a8a4a');
      });
    }
    ridge(nd, rng, 160, 3, '#1e3222', null, [6]);
    for (let x = 0; x < SW; x += rng.int(6, 14)) { const h = rng.int(10, 22); nd.r(x, 160 - h, 1, h, '#2e4a2a'); if (rng.chance(0.4)) nd.r(x - 1, 160 - h, 3, 4, '#5a3a22'); }
  } else if (biome === 'sky') {
    for (let i = 0; i < 7; i++) cloud(fd, rng.int(0, SW), rng.int(20, 110), rng.int(1, 2), '#ffffff', '#d0e4f8');
    for (let i = 0; i < 4; i++) {
      const x = rng.int(0, SW), y = rng.int(60, 100), w = rng.int(20, 34);
      wrapX(x, w, (xx) => { fd.r(xx, y, w, 4, '#7ab87a'); fd.tri(xx, y + 4, xx + w / 2, y + w * 0.7, xx + w, y + 4, '#a89a8a'); });
    }
    for (let i = 0; i < 5; i++) cloud(md, rng.int(0, SW), rng.int(124, 150), 3, '#ffffff', '#e0ecfa');
    md.r(0, 152, SW, 48, '#ffffff');
    for (let i = 0; i < 3; i++) {
      const x = rng.int(0, SW), y = rng.int(70, 110), w = rng.int(36, 56);
      wrapX(x, w, (xx) => {
        nd.r(xx, y, w, 5, '#5ac85a'); nd.r(xx, y, w, 1, '#a0f080');
        nd.tri(xx, y + 5, xx + w / 2, y + w * 0.8, xx + w, y + 5, '#b09880');
        nd.r(xx + Math.round(w / 2) - 1, y + 5, 2, 40, '#c8e8ff');
      });
      roundTree(nd, x + Math.round(w / 3), y, 5, '#3aa84a', '#2a884a', null);
    }
    for (let i = 0; i < 6; i++) cloud(nd, rng.int(0, SW), rng.int(162, 176), 3, '#f4f8ff', null);
  } else if (biome === 'hell') {
    // far: the cavern ceiling, a row of cubicles in the red haze, distant ember specks
    for (let x = 0; x < SW; x += rng.int(10, 22)) { const h = rng.int(12, 44); wrapX(x - 6, 12, (xx) => fd.tri(xx, -1, xx + 6, h, xx + 12, -1, '#2a0c12')); }
    ridge(fd, rng, 126, 10, '#2e0e12', '#4a1816', [3, 6]);
    for (let x = 0; x < SW; x += rng.int(14, 22)) {
      const w = rng.int(10, 16), h = rng.int(8, 12);
      wrapX(x, w, (xx) => { fd.r(xx, 118 - h, w, h + 10, '#3a141a'); fd.r(xx, 118 - h, w, 1, '#5a2626'); fd.r(xx + w - 1, 118 - h, 1, h, '#2a0c12'); });
    }
    for (let i = 0; i < 36; i++) fd.r(rng.int(0, SW), rng.int(30, 110), 1, 1, rng.chance(0.5) ? '#c8401a' : '#7a2a1a');
    // mid: fluorescent tubes hanging from the rock, filing cabinets and cubicle walls
    for (let x = 12; x < SW; x += rng.int(50, 80)) {
      const y = rng.int(26, 46), lit = rng.chance(0.75);
      wrapX(x - 9, 20, (lx) => {
        const xx = lx + 9;
        md.r(xx - 6, 0, 1, y, '#3a1a20'); md.r(xx + 6, 0, 1, y, '#3a1a20');
        md.r(xx - 9, y, 19, 3, '#4a4a56');
        md.r(xx - 8, y + 3, 17, 1, lit ? '#e8f4d0' : '#7a7a70');
        if (lit) md.r(xx - 7, y + 4, 15, 1, '#a8b890');
      });
    }
    for (let x = 0; x < SW; x += rng.int(28, 52)) {
      if (rng.chance(0.5)) { // a stack of filing cabinets
        const n = rng.int(2, 4), top = 148 - n * 14;
        wrapX(x, 14, (xx) => {
          for (let i = 0; i < n; i++) {
            const y = top + i * 14;
            md.r(xx, y, 14, 14, '#4e4e5c'); md.r(xx, y, 2, 14, '#6a6a78'); md.r(xx, y + 13, 14, 1, '#2e2e3a');
            md.r(xx + 2, y + 6, 12, 1, '#363644'); md.r(xx + 6, y + 3, 3, 1, '#8a8a98'); md.r(xx + 6, y + 9, 3, 1, '#8a8a98');
          }
          md.r(xx, top + n * 14, 14, 60, '#4e4e5c');
        });
      } else { // a cubicle wall, fabric panels with a metal cap
        const w = rng.int(30, 46), top = rng.int(120, 130);
        wrapX(x, w, (xx) => {
          md.r(xx, top, w, 200 - top, '#5a3440'); md.r(xx, top, w, 2, '#8a6a74');
          for (let k = 12; k < w; k += 14) md.r(xx + k, top + 2, 1, 200 - top, '#42242e');
          md.r(xx + 4, top + 8, 6, 8, '#d8d0b8'); md.r(xx + 5, top + 10, 4, 1, '#8a8070'); md.r(xx + 5, top + 12, 3, 1, '#8a8070'); // a sticky note
        });
      }
    }
    // near: the lava river of unread applications, with rock spires
    nd.r(0, 150, SW, 50, '#b8381a');
    for (let x = 0; x < SW; x += 2) { const y = 150 + Math.round(Math.sin(x * 0.07) * 1.5); nd.r(x, y - 1, 2, 2, '#f07a22'); }
    for (let i = 0; i < 30; i++) nd.r(rng.int(0, SW), rng.int(154, 190), rng.int(2, 6), 1, rng.chance(0.5) ? '#ffb040' : '#d8501a');
    for (let x = 6; x < SW; x += rng.int(24, 44)) { // floating applications
      const y = rng.int(150, 156);
      wrapX(x, 7, (xx) => { nd.r(xx, y, 7, 4, '#f0ece0'); nd.r(xx + 1, y + 1, 5, 1, '#a8a090'); nd.r(xx + 1, y + 2, 3, 1, '#a8a090'); nd.r(xx, y + 3, 7, 1, '#d8a080'); });
    }
    for (let x = 0; x < SW; x += rng.int(50, 90)) { const h = rng.int(18, 40), w = rng.int(8, 14); wrapX(x - w, w * 2, (xx) => { nd.tri(xx, 162, xx + w, 162 - h, xx + w * 2, 162, '#3a1614'); nd.tri(xx + w - 2, 162 - h * 0.85, xx + w, 162 - h, xx + w + 3, 162, '#5a2a20'); nd.r(xx + 2, 160, w * 2 - 4, 40, '#3a1614'); }); }
  } else if (biome === 'autumn') {
    ridge(fd, rng, 112, 12, '#7a5a8a', '#9a7aa8', [2, 4]);
    ridge(fd, rng, 124, 6, '#6a4a7a', null, [3, 6]);
    for (let x = 10; x < SW; x += rng.int(80, 130)) {
      const n = rng.int(3, 5), lastH = rng.int(18, 30), broken = rng.chance(0.6);
      wrapX(x - 2, n * 16 + 4, (lx) => {
        const xx = lx + 2, b = 140;
        for (let i = 0; i < n; i++) {
          const cx = xx + i * 16, h = i === n - 1 && broken ? lastH : 50;
          md.r(cx, b - h, 8, h, '#a08a7a'); md.r(cx, b - h, 2, h, '#c0aa9a'); md.r(cx + 6, b - h, 2, h, '#806a5a');
          md.r(cx - 2, b - h - 3, 12, 3, '#b09a8a');
        }
        const lw = (broken ? n - 1 : n) * 16 - 4;
        md.r(xx - 2, b - 56, lw, 5, '#b09a8a'); md.r(xx - 2, b - 51, lw, 1, '#806a5a');
      });
    }
    ridge(md, rng, 142, 4, '#6a4a3a', '#8a5a3a', [4, 9]);
    for (let x = 0; x < SW; x += rng.int(30, 54)) {
      const col = rng.pick([['#e86a2a', '#b84a1a', '#ffa040'], ['#d84a2a', '#a83018', '#f07a4a'], ['#f0a030', '#c07a1a', '#ffd060']]);
      roundTree(nd, x, 168, rng.int(10, 14), col[0], col[1], col[2], '#4a2a1a');
    }
  }
  LAYERS[biome] = { sky, far, mid, near };
  return LAYERS[biome];
}

let CASTLE_LAYER = null;
function buildCastleLayer() {
  if (CASTLE_LAYER) return CASTLE_LAYER;
  const c = makeCanvas(SW, 200), d = painter(ctx2d(c));
  const gold = '#f0c040', goldD = '#c08a20', goldL = '#fff0a0';
  const tower = (x, top, w) => {
    d.r(x, top, w, 160 - top, gold); d.r(x, top, 2, 160 - top, goldL); d.r(x + w - 3, top, 3, 160 - top, goldD);
    for (let i = 0; i < w; i += 4) d.r(x + i, top - 4, 2, 4, gold);
    d.tri(x - 2, top - 4, x + w / 2, top - w * 1.2, x + w + 2, top - 4, '#d84a5a');
    d.r(x + w / 2, top - w * 1.2 - 8, 1, 8, '#6a4422'); d.r(x + w / 2 + 1, top - w * 1.2 - 8, 6, 4, '#e03a3a');
    for (let y = top + 10; y < 150; y += 16) d.r(x + w / 2 - 2, y, 4, 6, '#6a3a10');
  };
  for (let k = 0; k < 2; k++) {
    const ox = k * 240;
    d.r(ox + 30, 90, 180, 70, gold); d.r(ox + 30, 90, 180, 2, goldL);
    for (let i = 0; i < 180; i += 8) d.r(ox + 30 + i, 84, 5, 6, gold);
    tower(ox + 20, 60, 22); tower(ox + 196, 60, 22); tower(ox + 100, 30, 30);
    d.r(ox + 105, 122, 20, 38, '#6a3a10'); d.disk(ox + 115, 122, 10, '#6a3a10');
  }
  CASTLE_LAYER = c;
  return c;
}

/** Ambient particles per biome (screen-space, cheap). */
function spawnAmbient(list, biome, t) {
  const B = BIOMES[biome];
  if (!B || list.length > 70) return;
  const k = B.ambient, R = Math.random;
  if (k === 'snow' && t % 3 === 0) list.push({ x: R() * (W + 40) - 20, y: -4, vx: -0.2 + R() * 0.2, vy: 0.4 + R() * 0.5, life: 500, c: '#ffffff', s: R() < 0.3 ? 2 : 1, wob: R() * 6 });
  else if (k === 'leaves' && t % 14 === 0) list.push({ x: R() * W + 40, y: -4, vx: -0.4 - R() * 0.3, vy: 0.4 + R() * 0.3, life: 500, c: R() < 0.5 ? '#e86a2a' : '#f0a030', s: 2, wob: R() * 6 });
  else if (k === 'fireflies' && t % 20 === 0) list.push({ x: R() * W, y: 60 + R() * 100, vx: 0, vy: 0, life: 240, c: '#e8f870', s: 1, wob: R() * 6, glow: true });
  else if (k === 'pollen' && t % 24 === 0) list.push({ x: R() * W, y: 40 + R() * 100, vx: 0.15, vy: -0.05, life: 300, c: '#fff8c0', s: 1, wob: R() * 6 });
  else if (k === 'dust' && t % 18 === 0) list.push({ x: R() * W, y: R() * 140, vx: 0.05, vy: 0.08, life: 300, c: '#8a7ab8', s: 1, wob: R() * 6 });
  else if (k === 'sand' && t % 6 === 0) list.push({ x: W + 4, y: 60 + R() * 110, vx: -1.5 - R(), vy: 0.1, life: 260, c: '#f8e0a8', s: 1, wob: 0 });
  else if (k === 'embers' && t % 9 === 0) list.push({ x: R() * W, y: H + 2, vx: (R() - 0.5) * 0.3, vy: -0.35 - R() * 0.45, life: 320, c: R() < 0.5 ? '#ff7a2a' : '#ffc050', s: 1, wob: R() * 6, glow: true });
  else if (k === 'wind' && t % 30 === 0) list.push({ x: W + 10, y: 20 + R() * 120, vx: -2.5, vy: 0, life: 200, c: '#ffffff', s: 1, streak: 10, wob: 0 });
}

// ---------------------------------------------------------------- 40-plan.js
/* ==========================================================================
 * 40-plan.js \u2014 planZone() (pure, deterministic) and the seeded level
 * generator that turns a zone into tiles, coins, enemies and props.
 * ======================================================================== */

function bossForRound(round) {
  const r = Math.max(1, Math.floor(Number(round) || 1));
  return BOSS_BY_ROUND[Math.min(r, 5) - 1];
}

/** Zone length in tiles: 80..140, deterministic from milestone + seed. */
/** Every level is this many times its original length (user request 2026-12-18: levels 2x as long).
 *  Enemies scale with length on their own; hazard sections and checkpoint flags are scaled in generateGeo. */
const LEVEL_SCALE = 2;

function zoneLengthFor(milestone, seed) {
  const r = makeRng(((seed >>> 0) ^ 0xA5A5A5A5) >>> 0);
  let base;
  switch (milestone) {
    case 'rejected': base = 80; break;
    case 'interview': base = r.int(100, 124); break;
    case 'offer': base = r.int(100, 116); break;
    case 'response': base = r.int(110, 140); break;
    default: base = r.int(96, 140);
  }
  return base * LEVEL_SCALE;
}

/** Par time (s) for the speed challenge: generous for the slowest class. */
function parFor(milestone, lenTiles) {
  const run = (lenTiles * TILE) / (1.4 * 60); // knight running non-stop
  const extra = { applied: 15, response: 45, interview: 70, offer: 20, rejected: 20 }[milestone] || 15;
  return Math.ceil((run * 1.6 + extra) / 5) * 5;
}

function seqOf(z, i) { return Number.isFinite(z && z.seq) ? z.seq : i; }

function planZoneImpl(opts) {
  const o = opts || {};
  const milestone = MILESTONES.includes(o.milestone) ? o.milestone : 'applied';
  const round = Math.max(1, Math.floor(Number(o.round) || 1));
  const company = String(o.company == null ? '' : o.company).trim() || 'Unknown Guild';
  const prevZones = (Array.isArray(o.prevZones) ? o.prevZones : []).filter(Boolean);
  const sorted = prevZones.map((z, i) => [seqOf(z, i), i, z]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((e) => e[2]);
  let seed;
  if (o.seed != null && Number.isFinite(Number(o.seed))) seed = Number(o.seed) >>> 0;
  else seed = hashStr(company.toLowerCase() + '|' + milestone + '|' + round + '|' + (o.seq != null ? o.seq : sorted.length));
  if (seed === 0) seed = 0x9E3779B9;
  const rng = makeRng(seed);

  // --- biome: never the previous zone's; prefer ones not used in the last 3 zones
  const prev = sorted[sorted.length - 1] || null;
  const prevBiome = prev && BIOMES[prev.biome] ? prev.biome : null;
  const recent = sorted.slice(-3).map((z) => z.biome);
  let cands = BIOME_IDS.filter((b) => b !== prevBiome);
  const fresh = cands.filter((b) => recent.indexOf(b) < 0);
  if (fresh.length) cands = fresh;
  if (milestone === 'offer' && cands.length > 1) cands = cands.filter((b) => b !== 'caves'); // the Golden Castle is never dark
  let biome = cands[Math.floor(rng.next() * cands.length)];
  // a set biome (the standalone campaign picks each level's area by its height on the climb, 2026-12-19)
  if (typeof o.biome === 'string' && BIOMES[o.biome]) biome = o.biome;

  // --- modifiers: none on the first two zones, then 0\u20132 (slowly ramping)
  const index = sorted.length;
  const modifiers = [];
  const roll = rng.next();
  if (index >= 2) {
    const ramp = Math.min(1, (index - 2) / 8);
    let n = roll < 0.3 - 0.15 * ramp ? 0 : roll < 0.78 - 0.2 * ramp ? 1 : 2;
    if (milestone === 'rejected' || milestone === 'offer') n = Math.min(n, 1);
    let pool = MODIFIER_IDS.slice();
    if (biome === 'caves' || biome === 'hell') pool = pool.filter((m) => m !== 'rain' && m !== 'wind'); // underground
    if (milestone === 'offer') pool = pool.filter((m) => m !== 'night');
    if (prev && Array.isArray(prev.modifiers) && prev.modifiers.length && pool.length > 2) {
      // avoid copying the neighbour's exact modifier when possible
      pool.sort((a, b) => (prev.modifiers.indexOf(a) >= 0) - (prev.modifiers.indexOf(b) >= 0));
      pool = pool.slice(0, Math.max(2, pool.length - prev.modifiers.length));
    }
    for (let i = 0; i < n && pool.length; i++) {
      const k = Math.floor(rng.next() * pool.length);
      modifiers.push(pool.splice(k, 1)[0]);
    }
    modifiers.sort((a, b) => MODIFIER_IDS.indexOf(a) - MODIFIER_IDS.indexOf(b));
  } else rng.next(); // keep the RNG stream aligned

  // --- challenge
  let types = milestone === 'rejected' ? ['allcoins', 'speed'] : ['nodamage', 'allcoins', 'speed'];
  const prevCh = prev && prev.challenge && prev.challenge.type;
  if (prevCh && types.length > 1) { const t2 = types.filter((t) => t !== prevCh); if (t2.length) types = t2; }
  const type = types[Math.floor(rng.next() * types.length)];
  const challenge = { type };
  if (type === 'speed') challenge.par = parFor(milestone, zoneLengthFor(milestone, seed));

  const boss = milestone === 'interview' ? bossForRound(round) : milestone === 'response' ? 'ghost' : null;
  return { biome, modifiers, challenge, boss, seed, name: zoneTitle(milestone, biome, seed, boss) };
}

/* ==========================================================================
 * Level generation
 * Geometry is local to the segment: x in px from the segment's left edge,
 * y in absolute world px (0 = top, WORLD_H = bottom).
 * ======================================================================== */

const surfY = (h) => (ROWS - h) * TILE;

function newGeo(len) {
  return {
    len, heights: new Uint8Array(len), plat: new Uint8Array(len * ROWS),
    coins: [], enemies: [], props: [], decos: [], movers: [], torches: [],
    checkpoints: [], exitX: null, arena: null, hunt: null, castleFrom: null, special: {},
  };
}

function addDecos(geo, rng, biome, from, to, skip) {
  const B = BIOMES[biome] || BIOMES.forest;
  for (let c = from; c < to; c++) {
    if (!geo.heights[c] || skip(c)) continue;
    if (rng.next() < 0.32) geo.decos.push({ type: rng.pick(B.deco), x: c * TILE + rng.int(2, 13), y: surfY(geo.heights[c]), v: rng.int(0, 3) });
  }
}

/** Columns each hazard section needs (they build their own flat margins). */
const HAZARD_ROOM = { stalactite: 13, icicle: 13, rubble: 13, crumble: 9, cloud: 9, logs: 16, snowball: 16, thorns: 9, quicksand: 12, devil: 13, ice: 13, geyser: 8, lily: 16, lightning: 11, spikes: 9, flamejet: 13, blade: 10, ember: 7, lava: 9 };

function generateGeo(seg) {
  if (isTown(seg)) return generateTownGeo(seg);
  if (seg.map) return mapGeo(seg.map); // (drawn by hand: 41-maps.js)
  const len = seg.len, ms = seg.milestone, mods = seg.mods;
  const rng = makeRng(((seg.seed >>> 0) ^ 0x51ED270B) >>> 0);
  const ex = seg.extras || planExtras(ms, seg.biome, seg.seed, seg.seq || 0, seg.round || 1, mods);
  const geo = newGeo(len);
  geo.hazards = []; geo.hzCols = new Set();
  const H = geo.heights;
  let h = 3, c = 0;
  const setFlat = (n) => { for (let i = 0; i < n && c < len; i++) H[c++] = h; };
  const coin = (x, y) => geo.coins.push({ x, y });
  const platform = (c0, n, row) => { for (let i = c0; i < c0 + n && i < len; i++) geo.plat[row * len + i] = 1; };
  const markCols = (a, b) => { for (let i = a; i <= b; i++) geo.hzCols.add(i); };
  const flag = (col) => {
    geo.props.push({ type: 'flag', x: col * TILE + 8, y: surfY(H[col]) });
    geo.checkpoints.push({ x: col * TILE + 8, y: surfY(H[col]), kind: 'flag' });
  };

  // ---- start: the level's own start point + company banner post (no waystones: the map replaces them)
  setFlat(10);
  geo.props.push({ type: 'startPost', x: 2 * TILE + 8, y: surfY(3) });
  geo.props.push({ type: 'bannerPost', x: 8 * TILE + 8, y: surfY(3) });
  geo.checkpoints.push({ x: 2 * TILE + 8, y: surfY(3), kind: 'start' });

  const endLen = ms === 'interview' ? 32 : ms === 'offer' ? 18 : ms === 'rejected' ? 18 : 10;
  const bodyEnd = len - endLen;
  const midCol = Math.floor((10 + bodyEnd) / 2);
  // checkpoint flags evenly through the body: one per original level length (two in a doubled level, at the thirds)
  const flagCols = [];
  for (let k = 1; k <= LEVEL_SCALE; k++) flagCols.push(Math.floor(10 + ((bodyEnd - 10) * k) / (LEVEL_SCALE + 1)));
  let flagsPlaced = 0;

  const kinds = (() => {
    if (ms === 'rejected') return [['flat', 3], ['step', 3], ['plat', 3], ['hill', 2], ['dummy', 4]];
    const k = [['flat', 3], ['step', 3], ['pit', 4], ['plat', 3], ['hill', 2], ['stairs', 2], ['arcpit', 3], ['pillar', 2], ['stack', 1]];
    if (ms === 'offer') return [['flat', 3], ['plat', 4], ['hill', 3], ['arcpit', 2], ['pillar', 3], ['step', 2], ['stack', 1]];
    if (mods.has('movers')) k.push(['mover', 5], ['moverPit', 3]);
    return k;
  })();

  // ---- hazard sections, spread evenly over the body (SPEC 7.7)
  const hzQueue = [];
  const nHz = ex.hazards.length ? ex.hazardCount * LEVEL_SCALE : 0; // same spacing as before in a longer level
  const seenHz = {};
  for (let k = 0; k < nHz; k++) {
    const type = ex.hazards[k % ex.hazards.length];
    hzQueue.push({ type, col: Math.floor(12 + ((k + 0.5) * (bodyEnd - 16)) / nHz), j: (seenHz[type] = (seenHz[type] || 0) + 1) - 1 });
  }
  // teach, test, twist, finale (LEVEL-DESIGN.md, user decision 2026-12-22): a hazard's first section teaches (a
  // gentler version, alone, breathing room after), its second tests (as built), later ones twist, in turn guarded
  // (a foe waits where you land) or doubled (two back to back), and the level's last section is the finale (doubled
  // and guarded, then a calm stretch). The Golden Castle stays a victory lap.
  let twists = 0;
  hzQueue.forEach((q) => {
    q.stage = ms === 'offer' ? 'test' : q.j === 0 ? 'teach' : q.j === 1 ? 'test' : twists++ % 2 ? 'double' : 'guard';
  });
  const HARD_STAGES = new Set(['guard', 'double', 'finale']);
  const guardCols = [], calm = new Set(); // where a twist's foe waits; stretches kept free of foes
  // the columns a section takes (with a waiting flag's 3), so the finale's spot can be kept for it
  const needOf = (q) => {
    const two = q.stage === 'double' || q.stage === 'finale', guarded = q.stage === 'guard' || q.stage === 'finale';
    return (HAZARD_ROOM[q.type] || 12) * (two ? 2 : 1) + 2 + (guarded ? 4 : 0) + (q.stage === 'teach' ? 4 : q.stage === 'finale' ? 6 : 0) + 3;
  };
  // the finale is the level's first hazard (taught at the start), in a spot kept free just before the end: the last
  // section needs the most room, so left to the spacing it was the one that never fit. 10 spare columns cover a
  // terrain piece running past its spot.
  if (ms !== 'offer' && hzQueue.length >= 3) {
    const f = { type: ex.hazards[0], stage: 'finale', j: 99 };
    f.col = bodyEnd - needOf(f) - 10;
    hzQueue[hzQueue.length - 1] = f;
  }

  const hazardSection = (type, stage) => {
    const c0 = c, phase = rng.int(0, 239), teach = stage === 'teach';
    switch (type) {
      case 'stalactite': case 'icicle': case 'rubble': {
        setFlat(3); const a = c; setFlat(6); setFlat(3);
        const cols = teach || rng.chance(0.5) ? [a + 1, a + 4] : [a, a + 2, a + 5]; // teaching: two drops, not three
        for (const cc of cols) geo.hazards.push({ type: 'dropper', look: type, x: cc * TILE + 8, y: surfY(h), top: surfY(h) - 108 });
        for (let i = 1; i < 6; i += 2) coin((a + i) * TILE + 8, surfY(h) - 10);
        markCols(a - 1, a + 6);
        break;
      }
      case 'crumble': case 'cloud': {
        setFlat(8);
        const row = ROWS - h - 3;
        if (row >= 1) {
          platform(c0 + 2, 4, row);
          for (let i = 0; i < 4; i++) coin((c0 + 2 + i) * TILE + 8, row * TILE - 10);
          geo.hazards.push({ type: 'crumble', look: type, c0: c0 + 2, n: 4, row });
        }
        break;
      }
      case 'logs': case 'snowball': {
        if (h >= 5) { h -= 2; setFlat(3); }
        setFlat(3); const a = c; h += 1; setFlat(3); h += 1; setFlat(5);
        geo.hazards.push({ type: 'roller', look: type, x: (c - 2) * TILE + 8, y: surfY(h), period: 210 - Math.min(60, (seg.seq || 0) * 4) + (teach ? 60 : 0), phase });
        coin((a + 1) * TILE + 8, surfY(h - 1) - 30); coin((a + 4) * TILE + 8, surfY(h) - 30);
        markCols(a - 2, c - 1);
        break;
      }
      case 'thorns': {
        setFlat(3); const a = c, n = teach ? 1 : rng.int(1, 2); setFlat(n); setFlat(3);
        geo.hazards.push({ type: 'thorns', x0: a * TILE, x1: (a + n) * TILE, y: surfY(h) });
        // high over the bush, where a real jump carries you: it can only be picked up with your feet
        // 24+ px up, well clear of the spikes (the old 34 px could be taken while grazing them)
        coin(a * TILE + n * 8, surfY(h) - 46);
        markCols(a - 1, a + n);
        break;
      }
      case 'quicksand': {
        setFlat(4); const a = c, n = teach ? 2 : rng.int(2, 3); setFlat(n); setFlat(4);
        geo.hazards.push({ type: 'quicksand', x0: a * TILE, x1: (a + n) * TILE, y: surfY(h) });
        markCols(a - 1, a + n);
        break;
      }
      case 'devil': {
        setFlat(12);
        geo.hazards.push({ type: 'devil', x0: (c0 + 4) * TILE, x1: (c0 + 8) * TILE, y: surfY(h), phase });
        markCols(c0 + 3, c0 + 9);
        break;
      }
      case 'ice': {
        setFlat(2); const a = c, n = teach ? 5 : rng.int(5, 7); setFlat(n); setFlat(3);
        geo.hazards.push({ type: 'ice', x0: a * TILE, x1: (a + n) * TILE, y: surfY(h) });
        for (let i = 1; i < n; i += 2) coin((a + i) * TILE + 8, surfY(h) - 10);
        break;
      }
      case 'geyser': {
        setFlat(3); const a = c; setFlat(1); setFlat(3);
        geo.hazards.push({ type: 'geyser', x: a * TILE + 8, y: surfY(h), phase });
        markCols(a - 1, a + 1);
        break;
      }
      case 'lily': {
        // three kinds of swamp water (user request 2026-12-19: "more water tiles in a row with/without lilypads"),
        // picked by a hash so the level's own random draws don't shift:
        //  - one pad over 2 tiles of water (as before)
        //  - a pad chain: 4 or 6 tiles of water in a row, a pad every 2 tiles (pads sink, so keep hopping)
        //  - open pools: 2 or 3 pools of 2 tiles, no pads, between grassy islands 2 tiles wide (plain jumps)
        const roll = hashStr('water|' + seg.seed + '|' + c) % 10;
        const kind = teach || roll < 3 ? 'one' : roll < 7 ? 'chain' : 'pools'; // teaching: one pad first
        setFlat(3); const a = c;
        if (kind === 'pools') {
          const n = 2 + (roll % 2);
          for (let k = 0; k < n; k++) {
            const p = c; H[c++] = 0; H[c++] = 0;
            geo.hazards.push({ type: 'pool', y: surfY(h) + 1, water: [p, p + 1] });
            coin(p * TILE + 16, surfY(h) - 36);
            if (k < n - 1) setFlat(2);
          }
        } else {
          const n = kind === 'one' ? 1 : 2 + (roll % 2);
          for (let k = 0; k < n; k++) {
            const p = c; H[c++] = 0; H[c++] = 0;
            // (26 px wide, so the water between two pads at rest is 6 px and the 10 px hero can't slip down it; it was 12: user
            // request 2026-12-23. Drawn a pixel narrower each side)
            geo.hazards.push({ type: 'lily', x: p * TILE + 3, y: surfY(h) + 1, w: 26, water: [p, p + 1] });
          }
          if (n === 1) for (let i = -1; i <= 1; i++) coin(a * TILE + 16 + i * 12, surfY(h) - 40 + Math.abs(i) * 6);
          else for (let k = 0; k < n; k++) coin((a + k * 2) * TILE + 16, surfY(h) - 30);
        }
        setFlat(3);
        markCols(a - 2, c - 3);
        break;
      }
      case 'lightning': {
        setFlat(10);
        geo.hazards.push({ type: 'lightning', x0: c0 * TILE, x1: (c0 + 10) * TILE, y: surfY(h), period: 170 - Math.min(50, (seg.seq || 0) * 3) + (teach ? 40 : 0), phase: phase % 90 });
        break;
      }
      case 'spikes': {
        setFlat(3); const a = c; setFlat(2); setFlat(3);
        geo.hazards.push({ type: 'spikes', x0: a * TILE, x1: (a + 2) * TILE, y: surfY(h), phase });
        markCols(a - 1, a + 2);
        break;
      }
      case 'flamejet': {
        if (h >= 6) { h -= 1; setFlat(3); }
        setFlat(4); const face = c; h += 1; setFlat(5);
        geo.hazards.push({ type: 'flamejet', x: face * TILE, y: surfY(h - 1), len: 30, phase });
        markCols(face - 3, face);
        break;
      }
      case 'blade': {
        setFlat(9);
        geo.hazards.push({ type: 'blade', ax: (c0 + 4) * TILE + 8, ay: surfY(h) - 104, len: 86, phase: rng.range(0, 6.28) });
        markCols(c0 + 1, c0 + 8);
        break;
      }
      case 'ember': {
        setFlat(6);
        geo.hazards.push({ type: 'ember', x: (c0 + 3) * TILE + 8, top: surfY(h) - 112, y: surfY(h), phase });
        markCols(c0 + 2, c0 + 4);
        break;
      }
      case 'lava': {
        setFlat(3); const a = c; const lh = Math.max(1, h - 1); H[c++] = lh; H[c++] = lh; setFlat(3);
        geo.hazards.push({ type: 'lava', x0: a * TILE, x1: (a + 2) * TILE, y: surfY(lh), surf: surfY(h) + 4, phase });
        for (let i = -1; i <= 1; i++) coin(a * TILE + 16 + i * 12, surfY(h) - 40 + Math.abs(i) * 6);
        markCols(a - 1, a + 2);
        break;
      }
      default: setFlat(3);
    }
  };

  // a flag due within FLAG_PULL tiles of a twist or the finale waits and goes right before it, so a death there
  // costs a quick retry, not a walk back (LEVEL-DESIGN.md)
  const FLAG_PULL = 24;
  const flagDue = () => flagsPlaced < flagCols.length && c >= flagCols[flagsPlaced];
  /* The hunt's clearing: the Ghosting Ghost's own open stretch (user 2026-12-23: "i think the ghosting ghost boss feels unfair
   * because there are so many enemies around it. It should have its own "room" or stage without new enemies and with
   * platforms", "it doesnt have to be a room since it's more of a mini boss, just a designated area"). It hid at a random
   * spot of the ordinary level. HUNT_W flat tiles, no walls, a torch at either end: two low platforms and a higher one
   * between them, each a jump from the last, a flag just before, and no enemy placed within HUNT_CALM tiles of it. */
  const HUNT_W = 26, HUNT_CALM = 12, huntAt = ms === 'response' ? Math.min(Math.floor(len * 0.5), bodyEnd - HUNT_W - 8) : Infinity;
  const huntClearing = () => {
    while (h > 4) { h -= Math.min(2, h - 4); setFlat(3); }
    setFlat(2);
    if (!geo.checkpoints.length || c * TILE - geo.checkpoints[geo.checkpoints.length - 1].x > 10 * TILE) { flag(c - 1); if (flagDue()) flagsPlaced++; }
    setFlat(4);
    const a = c, row = ROWS - h - 3;
    setFlat(HUNT_W);
    platform(a + 4, 4, row); platform(a + 10, 6, row - 2); platform(a + 18, 4, row);
    for (let i = 0; i < 3; i++) coin((a + 12 + i) * TILE, (row - 2) * TILE - 10);
    geo.torches.push({ x: a * TILE + 8, y: surfY(h) }, { x: (a + HUNT_W - 1) * TILE + 8, y: surfY(h) });
    geo.hunt = { x: (a + HUNT_W / 2) * TILE, y: surfY(h) - 40, x0: a * TILE, x1: (a + HUNT_W) * TILE };
    for (let i = a - HUNT_CALM; i < c + HUNT_CALM; i++) calm.add(i);
    setFlat(2);
  };
  while (c < bodyEnd) {
    if (!geo.hunt && c >= huntAt) { huntClearing(); continue; }
    // checkpoint flag on flat ground at each third
    if (flagDue()) {
      const nx = hzQueue[0];
      const wait = nx && HARD_STAGES.has(nx.stage) && nx.col - c <= FLAG_PULL && c < flagCols[flagsPlaced] + FLAG_PULL;
      if (!wait) {
        setFlat(2);
        flag(c - 1);
        setFlat(3);
        flagsPlaced++;
        continue;
      }
    }
    const room = bodyEnd - c;
    // sections drift later than their spots (twists take more room): at the finale's spot, drop any still waiting
    const lastHz = hzQueue[hzQueue.length - 1];
    if (lastHz && lastHz.stage === 'finale' && c >= lastHz.col && hzQueue.length > 1) hzQueue.splice(0, hzQueue.length - 1);
    if (hzQueue.length && c >= hzQueue[0].col) {
      const q = hzQueue.shift();
      // a finale a little short of room comes guarded but single, rather than not at all
      if (q.stage === 'finale' && room < needOf(q)) q.stage = 'guard';
      const two = q.stage === 'double' || q.stage === 'finale', guarded = q.stage === 'guard' || q.stage === 'finale';
      const need = needOf(q), fin = hzQueue.find((x) => x.stage === 'finale');
      if (fin && c + need > fin.col) continue; // it would run into the finale's spot: skip it
      if (room >= need) {
        if (flagDue()) { setFlat(2); flag(c - 1); setFlat(1); flagsPlaced++; } // the waiting flag
        (geo.sections = geo.sections || []).push({ col: c, type: q.type, stage: q.stage }); // for the dev tools
        hazardSection(q.type, q.stage);
        if (two) hazardSection(q.type, 'test');
        if (guarded) { setFlat(4); guardCols.push(c - 2); } // a foe waits on the flat ground past the section
        if (q.stage === 'teach' || q.stage === 'finale') { const a = c; setFlat(q.stage === 'finale' ? 6 : 4); for (let i = a; i < c; i++) calm.add(i); }
        continue;
      }
      hzQueue.length = 0; // no room left for the rest
    }
    let kind = rng.weighted(kinds);
    if (room < 10) kind = 'flat';
    switch (kind) {
      case 'flat': {
        const n = Math.min(room, rng.int(4, 7));
        const c0 = c; setFlat(n);
        if (rng.chance(0.5) && n >= 4) for (let i = 1; i < n - 1; i++) coin(c0 * TILE + i * TILE + 8, surfY(h) - 10);
        break;
      }
      case 'step': {
        const dir = h <= 2 ? 1 : h >= 6 ? -1 : rng.chance(0.5) ? 1 : -1;
        const amt = ms === 'rejected' ? 1 : rng.int(1, 2);
        h = clamp(h + dir * amt, 2, 6);
        setFlat(rng.int(3, 5));
        break;
      }
      case 'hill': {
        if (h >= 6) { setFlat(3); break; }
        h += 1; const c0 = c; setFlat(rng.int(2, 4));
        coin(c0 * TILE + 8, surfY(h) - 26); coin(c0 * TILE + 24, surfY(h) - 30);
        h -= 1; setFlat(3);
        break;
      }
      case 'stairs': {
        const up = h <= 3 ? true : h >= 5 ? false : rng.chance(0.6);
        for (let i = 0; i < 3; i++) { h = clamp(h + (up ? 1 : -1), 2, 6); setFlat(2); }
        setFlat(2);
        break;
      }
      case 'pit':
      case 'arcpit':
      case 'moverPit': {
        // requires >= 2 flat columns before (every section ends flat) - pit of 1..2
        const w = kind === 'pit' && rng.chance(0.4) ? 1 : 2;
        const pitStart = c;
        for (let i = 0; i < w; i++) H[c++] = 0;
        const hb = h;
        h = clamp(h + rng.pick([-2, -1, 0, 0, 1]), 2, 6);
        if (h > hb + 1) h = hb + 1;
        if (kind === 'arcpit') {
          const cx = pitStart * TILE + (w * TILE) / 2, top = Math.min(surfY(hb), surfY(h)) - 44;
          for (let i = -2; i <= 2; i++) coin(cx + i * 12, top + Math.round(i * i * 4.5));
        }
        if (kind === 'moverPit') {
          geo.movers.push({ x: pitStart * TILE + (w * TILE) / 2 - 16, y: Math.min(surfY(hb), surfY(h)) - 8, w: 32, axis: 'x', range: 40, speed: 0.012, phase: rng.range(0, 6.28) });
        }
        setFlat(rng.int(3, 4));
        break;
      }
      case 'plat': {
        const n = rng.int(7, 9), c0 = c; setFlat(n);
        const row = ROWS - h - 3, pc = c0 + rng.int(1, 2), pw = rng.int(3, 4);
        platform(pc, pw, row);
        for (let i = 0; i < pw; i++) coin((pc + i) * TILE + 8, row * TILE - 10);
        if (rng.chance(0.45) && row - 3 >= 2) {
          const pc2 = pc + rng.int(1, 2), pw2 = 2;
          platform(pc2, pw2, row - 3);
          coin(pc2 * TILE + 16, (row - 3) * TILE - 10);
        }
        break;
      }
      case 'stack': {
        // stacked one-way platforms: coins tucked between them teach Down + Jump (SPEC 7.9).
        // Everything here is also reachable by jumping up through the platforms.
        const c0 = c; setFlat(8);
        const r1 = ROWS - h - 3, r2 = r1 - 3;
        if (r2 >= 1) {
          platform(c0 + 2, 4, r1); platform(c0 + 2, 4, r2);
          for (let i = 0; i < 3; i++) coin((c0 + 2.5 + i * 1.5) * TILE + 0, r1 * TILE - 10);
          coin((c0 + 4) * TILE, r2 * TILE - 12);
          geo.stacks = (geo.stacks || 0) + 1;
        }
        break;
      }
      case 'pillar': {
        setFlat(2);
        if (h <= 4) { h += 2; const c0 = c; setFlat(2); coin(c0 * TILE + 16, surfY(h) - 12); h -= 2; }
        setFlat(3);
        break;
      }
      case 'mover': {
        const c0 = c; setFlat(10);
        const base = surfY(h);
        geo.movers.push({ x: (c0 + 2) * TILE, y: base - 16, w: 32, axis: 'y', range: 64, speed: 0.016, phase: rng.range(0, 6.28) });
        const row = ROWS - h - 6;
        if (row >= 1) { platform(c0 + 5, 4, row); for (let i = 0; i < 4; i++) coin((c0 + 5 + i) * TILE + 8, row * TILE - 10); }
        break;
      }
      case 'dummy': {
        const c0 = c; setFlat(6);
        geo.props.push({ type: 'dummy', x: (c0 + 3) * TILE + 8, y: surfY(h) });
        break;
      }
      default: setFlat(3);
    }
  }

  // ---- ending section
  if (ms === 'interview') {
    // ease down/up to height 3 with steps of <= 2
    while (h !== 3) { h += h > 3 ? -Math.min(2, h - 3) : Math.min(2, 3 - h); setFlat(2); }
    while (c < len) H[c++] = 3;
    const A = len - 26, B = len - 7;
    geo.arena = { wallL: A, wallR: B, floorY: surfY(3), x0: A * TILE, x1: (B + 1) * TILE };
    // checkpoint right outside the arena door (SPEC 7.10): a death costs a short walk, not a re-run
    flag(A - 2);
    geo.exitX = (len - 4) * TILE + 8;
    geo.props.push({ type: 'arch', x: geo.exitX, y: surfY(3) });
    if (mods.has('movers')) {
      geo.movers.push({ x: (A + 4) * TILE, y: surfY(3) - 52, w: 32, axis: 'x', range: 40, speed: 0.01, phase: 0 });
      geo.movers.push({ x: (B - 6) * TILE, y: surfY(3) - 52, w: 32, axis: 'x', range: 40, speed: 0.01, phase: 3.1 });
    }
  } else if (ms === 'offer') {
    while (h !== 3) { h += h > 3 ? -Math.min(2, h - 3) : Math.min(2, 3 - h); setFlat(2); }
    const steps = [3, 3, 3, 4, 5, 5, 5, 4, 3];
    while (c < len - steps.length - 1) H[c++] = 3;
    const dais = c;
    for (const s of steps) H[c++] = s;
    while (c < len) H[c++] = 3;
    geo.special.pedestal = { x: (dais + 5) * TILE + 8, y: surfY(5) };
    geo.props.push({ type: 'pedestal', x: geo.special.pedestal.x, y: surfY(5) });
    geo.exitX = (len - 1) * TILE;
    geo.props.push({ type: 'arch', x: geo.exitX - 8, y: surfY(3), small: true });
    geo.castleFrom = Math.floor(len * 0.35) * TILE;
    // golden coin shower along the castle floor
    for (let x = geo.castleFrom + 40; x < dais * TILE - 20; x += 36) coin(x, surfY(3) - 40 - ((x / 36) % 2) * 10);
  } else if (ms === 'rejected') {
    while (h !== 3) { h += h > 3 ? -Math.min(2, h - 3) : Math.min(2, 3 - h); setFlat(2); }
    while (c < len) H[c++] = 3;
    geo.special.anvil = { x: (len - 9) * TILE + 8, y: surfY(3) };
    geo.props.push({ type: 'forge', x: (len - 13) * TILE + 8, y: surfY(3) });
    geo.props.push({ type: 'anvil', x: geo.special.anvil.x, y: surfY(3) });
    geo.exitX = (len - 3) * TILE + 8;
    geo.props.push({ type: 'arch', x: geo.exitX, y: surfY(3) });
  } else {
    setFlat(Math.max(0, len - c));
    // (Unemployment Hell is climbed out of: a stairwell up to the next floor instead of the arch. 77-scene.js)
    const up = seg.biome === 'hell', ec = up ? len - 6 : len - 4;
    geo.exitX = ec * TILE + 8;
    geo.props.push({ type: up ? 'stairsUp' : 'arch', x: geo.exitX, y: surfY(H[ec] || 3) });
  }
  for (let i = 0; i < len; i++) if (H[i] > 6 && i < len) H[i] = Math.min(H[i], 7);

  // ---- enemies (spaced, on flat ground, away from start/checkpoints/arena/hazards)
  const density = { applied: 11, response: 13, interview: 13, offer: 30, rejected: 0 }[ms] || 12;
  const leadEnd = ms === 'interview' ? geo.arena.wallL - 4 : bodyEnd;
  const cps = geo.checkpoints.map((p) => Math.floor(p.x / TILE));
  const okCol = (cc) => H[cc] && H[cc - 1] === H[cc] && H[cc + 1] === H[cc] && !geo.hzCols.has(cc) && !calm.has(cc) && !cps.some((p) => Math.abs(p - cc) < 4);
  const used = new Set();
  const findSpot = (from, to) => {
    for (let k = 0; k < 40; k++) {
      const cc = rng.int(from, Math.max(from, to));
      if (okCol(cc) && ![-2, -1, 0, 1, 2].some((d) => used.has(cc + d))) return cc;
    }
    return -1;
  };
  // intern imps: at most INTERN_CAP within INTERN_SPAN tiles either side of a pack (user request 2026-12-19).
  // They hop toward the hero from ~10 tiles away, so packs a screen apart still bunch up: the span is 1.5 screens.
  const INTERN_CAP = 5, INTERN_SPAN = 30;
  const internsNear = (cc) => geo.enemies.filter((e) => e.type === 'intern' && Math.abs(e.x / TILE - cc) < INTERN_SPAN).length;
  const putEnemy = (type, cc) => {
    let pack = 3;
    if (type === 'intern') {
      pack = Math.min(3, INTERN_CAP - internsNear(cc));
      if (pack < 2) {
        // no room for another pack here: place one of the biome's other enemies (no extra rng draw, so the rest of
        // the level's layout stays as it was)
        const others = (BIOMES[seg.biome] || BIOMES.forest).enemies.map((w) => w[0]).filter((t) => t !== 'intern');
        type = others.length ? others[cc % others.length] : 'slime';
      }
    }
    const gy = surfY(H[cc]);
    used.add(cc);
    const elite = ex.elite > 0 && rng.next() < ex.elite;
    if (type === 'intern') {
      // a pack of tiny hoppers (three, or two where the cap leaves room for only two), 12 px apart: leave out any
      // that would land in a hazard (or off flat ground)
      for (let i = 0; i < pack; i++) {
        const off = (i - (pack - 1) / 2) * 12, x = cc * TILE + 8 + off, col = Math.floor(x / TILE);
        if (off !== 0 && (geo.hzCols.has(col) || H[col] !== H[cc])) continue;
        geo.enemies.push({ type, x, y: gy, elite, pack: i });
      }
      used.add(cc - 1); used.add(cc + 1);
      return;
    }
    const fly = type === 'bat' || type === 'ghost' || type === 'wisp';
    let y = gy;
    if (fly) y = gy - rng.int(36, 56);
    if (type === 'spider') y = gy - 104;
    if (type === 'warlock') y = gy - rng.int(52, 64);
    geo.enemies.push({ type, x: cc * TILE + 8, y, elite: type === 'warlock' ? elite : elite, ground: gy });
  };
  if (density > 0) {
    let want = Math.floor((leadEnd - 14) / density);
    if (ms === 'offer') want = Math.min(want, 3);
    const B = BIOMES[seg.biome] || BIOMES.forest;
    // featured new enemies are guaranteed at least once
    for (const t of ex.foes) { const cc = findSpot(14, leadEnd - 3); if (cc > 0) { putEnemy(t, cc); want--; } }
    // a guarded twist's foe: one of the area's everyday enemies, waiting on the flat ground past the section
    for (const gc of guardCols) {
      if (gc >= leadEnd - 2 || !okCol(gc) || used.has(gc) || used.has(gc - 1) || used.has(gc + 1)) continue;
      putEnemy(rng.weighted(B.enemies), gc); want--;
    }
    const weights = ms === 'offer' ? [['slime', 1]] : B.enemies.concat(ex.foes.map((t) => [t, 1]));
    let tries = 0, lastC = 10;
    while (want > 0 && tries++ < 200) {
      const cc = lastC + rng.int(6, 12);
      if (cc >= leadEnd - 2) break;
      if (!okCol(cc) || used.has(cc) || used.has(cc - 1) || used.has(cc + 1)) { lastC = cc - 4; continue; }
      putEnemy(rng.weighted(weights), cc);
      lastC = cc; want--;
    }
  }
  // Reorg Warlocks (the `lowgrav` modifier, SPEC 7.8): from the middle of the level on
  for (let i = 0; i < ex.warlocks; i++) {
    const span = Math.max(4, leadEnd - 3 - midCol);
    const from = midCol + Math.floor((i * span) / ex.warlocks), to = midCol + Math.floor(((i + 1) * span) / ex.warlocks);
    let cc = findSpot(from, to);
    if (cc < 0) cc = findSpot(14, leadEnd - 3);
    if (cc > 0) putEnemy('warlock', cc);
  }

  // ---- night torches
  if (mods.has('night')) {
    for (let cc = 6; cc < len - 2; cc += rng.int(9, 13)) if (H[cc]) geo.torches.push({ x: cc * TILE + 8, y: surfY(H[cc]) });
  }

  // no two coins overlap: a coin closer than COIN_GAP to one already placed is left out (user request 2026-12-18)
  geo.coins = spaceCoins(geo.coins);

  // vases, crates, boxes and barrels to smash (user request 2026-12-18; 58-economy.js)
  placeBreakables(geo, seg, ms === 'offer' && geo.castleFrom ? Math.min(leadEnd, Math.floor(geo.castleFrom / TILE) - 2) : leadEnd);
  const propCols = new Set(geo.props.map((p) => Math.floor(p.x / TILE)));
  addDecos(geo, rng, seg.biome, 1, len - 1, (cc) => propCols.has(cc) || propCols.has(cc - 1) || propCols.has(cc + 1) || geo.hzCols.has(cc) || (geo.arena && cc >= geo.arena.wallL - 1 && cc <= geo.arena.wallR + 1));
  // the drained ground round the hunt's ghost: dead trees clear of the platforms, and a couple out where the grass turns
  if (geo.hunt) {
    const a = geo.hunt.x0 / TILE, flat = (cc) => H[cc] && H[cc - 1] === H[cc] && H[cc + 1] === H[cc] && !geo.hzCols.has(cc) && !geo.props.some((p) => Math.abs(p.x / TILE - cc) < 2);
    [[-9, 1], [2, 0], [8, 2], [16, 1], [23, 0], [33, 2]].forEach(([k, v]) => { if (flat(a + k)) geo.decos.push({ type: 'deadTree', x: (a + k) * TILE + 8, y: surfY(H[a + k]), v }); });
  }
  return geo;
}

/** Jump reach with NORMAL gravity (the level generator never relies on the warlock's spell). */
function verifyJumpPhysics() {
  const res = {};
  for (const cls of CLASS_IDS) {
    const speed = CLASS_DEFS[cls].speed;
    for (const [label, gMul, wind] of [['normal', 1, 0], ['wind', 1, -PHYS.windPush]]) {
      // farthest horizontal distance while landing one tile higher than take-off
      let y = 0, vy = -PHYS.jumpV, x = 0, apex = 0;
      for (let f = 0; f < 300; f++) {
        vy = Math.min(vy + PHYS.g * gMul, PHYS.maxFall); y += vy; x += speed + wind;
        apex = Math.min(apex, y);
        if (vy > 0 && y >= -TILE) break;
      }
      res[cls + ':' + label] = { reach: Math.round(x), apex: Math.round(-apex), need: 2 * TILE - 10 };
    }
  }
  return res;
}

const COIN_GAP = 12; // coins are 8 px wide; keep a clear gap between any two
function spaceCoins(coins) {
  const kept = [];
  for (const c of coins) if (kept.every((k) => Math.hypot(k.x - c.x, k.y - c.y) >= COIN_GAP)) kept.push(c);
  return kept;
}

/** Normal-gravity apex of a full jump, in px (feet). */
function jumpApexPx() {
  let y = 0, vy = -PHYS.jumpV, apex = 0;
  for (let f = 0; f < 200 && vy < 0.01; f++) { vy += PHYS.g; y += vy; apex = Math.min(apex, y); }
  return -apex;
}

/**
 * Static fairness check of one generated level (normal gravity only). Returns a list of problems.
 * Used by the automated sweep (dev hooks) - the generator is built so this list stays empty.
 */
function verifyLevelGeo(seg, geo) {
  const out = [], H = geo.heights, len = geo.len;
  const apex = jumpApexPx();
  const isPit = (c) => c >= 0 && c < len && !H[c];
  const stepAt = (c) => c > 0 && c < len && H[c] && H[c - 1] && H[c] !== H[c - 1];
  // a swamp pad chain is wider water, fair while there's a pad over every 2 tiles of it
  const padded = new Set();
  for (const z of geo.hazards || []) if (z.type === 'lily') for (let k = z.water[0]; k <= z.water[1]; k++) padded.add(k);
  // pits: <= 2 wide, landing at most one tile higher, flat run-up of >= 2
  for (let c = 1; c < len; c++) {
    if (isPit(c) && !isPit(c - 1)) {
      let w = 0; while (isPit(c + w)) w++;
      let chain = w > 2;
      for (let k = 0; k < w && chain; k++) if (!padded.has(c + k)) chain = false;
      if (w > 2 && !chain) out.push('pit wider than 2 at col ' + c);
      const hb = H[c - 1], ha = H[c + w] || 0;
      if (ha > hb + 1) out.push('pit landing too high at col ' + c);
      if (H[c - 2] !== hb) out.push('no flat run-up before pit at col ' + c);
    }
    if (stepAt(c) && H[c] - H[c - 1] > 2) out.push('step up > 2 tiles at col ' + c);
  }
  // hazards keep clear of required jumps
  const near = (a, b, m) => { for (let c = a - m; c <= b + m; c++) if (isPit(c) || stepAt(c)) return c; return -1; };
  for (const z of geo.hazards || []) {
    const ca = Math.floor((z.x0 != null ? z.x0 : (z.x != null ? z.x : z.ax || 0)) / TILE);
    const cb = z.x1 != null ? Math.floor((z.x1 - 1) / TILE) : ca;
    let m = 0;
    switch (z.type) {
      case 'quicksand': m = 4; break;
      case 'ice': m = 2; break;
      case 'devil': m = 3; break;
      case 'dropper': case 'thorns': case 'spikes': case 'geyser': case 'blade': case 'ember': m = 1; break;
      case 'lightning': m = 0; break;
      default: m = -1;
    }
    if (m >= 0) { const bad = near(ca, cb, m); if (bad >= 0) out.push(z.type + ' too close to a jump at col ' + bad); }
    if (z.type === 'lily' && (z.water[1] - z.water[0]) > 1) out.push('lily pit too wide');
  }
  // every coin reachable with normal gravity: from ground, a platform or a mover within reach
  for (const cn of geo.coins) {
    const cc = Math.floor(cn.x / TILE);
    let best = 1e9;
    for (let c = cc - 2; c <= cc + 2; c++) {
      if (c < 0 || c >= len) continue;
      if (H[c]) best = Math.min(best, surfY(H[c]) - cn.y);
      for (let r = 0; r < ROWS; r++) if (geo.plat[r * len + c] && r * TILE > cn.y - 4) best = Math.min(best, r * TILE - cn.y);
    }
    for (const mv of geo.movers) if (cn.x > mv.x - 24 && cn.x < mv.x + mv.w + 24) best = Math.min(best, (mv.axis === 'y' ? mv.y - mv.range : mv.y) - cn.y);
    // a lily pad is somewhere to stand too (the coins over a pad chain)
    for (const z of geo.hazards || []) if (z.type === 'lily' && cn.x > z.x - 24 && cn.x < z.x + z.w + 24) best = Math.min(best, z.y - cn.y);
    // hero centre (feet - 9) at apex must come within the 13 px pick-up radius
    if (best - 9 - apex > 13) out.push('coin out of reach at x ' + Math.round(cn.x) + ' (' + Math.round(best) + ' px up)');
  }
  for (const cp of geo.checkpoints) { const c = Math.floor(cp.x / TILE); if (!H[c] || H[c - 1] !== H[c] || H[c + 1] !== H[c]) out.push('checkpoint not on flat ground at col ' + c); }
  for (const e of geo.enemies) { const c = Math.floor(e.x / TILE); if (geo.hzCols.has(c) && e.type !== 'spider' && e.type !== 'warlock') out.push(e.type + ' standing in a hazard at col ' + c); }
  return out;
}

// ---------------------------------------------------------------- 41-maps.js
/* ==========================================================================
 * 41-maps.js \u2014 levels drawn by hand (user 2026-12-23: "I'd like to have consistent maps we can design to fit the theme
 * of each level rather than generation for the standalone"). A zone that carries a `map` gets it instead of the
 * generator's level (generateGeo); the standalone campaign's are in renderer/standalone/maps.js. The job tool's zones
 * have none, so its levels are still generated.
 *
 * A map: { v?, mods?, challenge?, chunks: [{ name, rows, deco?, rooms?, lift?, signs? }] }. A chunk is a stretch of the
 * level; its rows are strings, one letter a tile, the last row the bottom of the world, all the same width. Chunks sit side
 * by side, left to right. A map can be as tall as it likes: the world is as high as its tallest chunk (14 rows at least),
 * and floors can sit above floors. v goes up when a level is redrawn, so old best times don't count.
 *
 *   #  solid ground or wall                   S  start          F  checkpoint flag     E  the exit's arch
 *   =  shelf (jump up through, Down+Z drops)  B  company banner 1-9  a sign: signs[n], shown as the hero passes
 *   ~  crumbling shelf                        o  coin           c v q p  crate, vase, barrel, box
 *   L  lava, in place of a floor's top tile   !  ember drip, from here down
 *   s slime  r auto-reject bot  g goblin  b bat  i intern pack  w wisp  k gatekeeper  x spider  m mimic  h ghost
 *   H  a class's stand (the first is the knight's, then CLASS_IDS' order)  T  practice dummy   G  the opening's gate
 *   ^  strip light on a ceiling               *  loudspeaker on a wall
 *   U  the exit as stairs up, in place of E: leave 4 tiles of floor from here on, and 5 of room above it
 *
 * deco: { height: string }: furniture standing on the floor of that height, one letter a column (MAP_DECO). rooms: a wall
 * behind a stretch of level, { x, w, from, to, look, label? } in tiles and heights. lift: { x, from, to }: a lift two tiles
 * wide, in a shaft, from ground height `from` to `to`. A letter for another hazard goes in here when a map needs it.
 * ======================================================================== */

const MAP_FOES = { s: 'slime', r: 'bot', g: 'goblin', b: 'bat', i: 'intern', w: 'wisp', k: 'keeper', x: 'spider', m: 'mimic', h: 'ghost' };
const MAP_BREAKS = { c: 'crate', v: 'vase', q: 'barrel', p: 'box' };
const MAP_DECO = { f: 'fileCabinet', w: 'waterCooler', p: 'paperStack', c: 'officeChair', d: 'deadPlant', D: 'desk', O: 'ownDesk', C: 'cubicle' };
const LIFT_SPEED = 0.016;

/** The chunks side by side: { len, rows, at(c, k) } (k: 1 is the bottom row of tiles), and what's wrong with the drawing. */
function readMap(map) {
  const cols = [], problems = [], starts = [];
  let rows = BASE_ROWS;
  for (const ch of map.chunks) {
    const w = ch.rows[0].length; starts.push(cols.length);
    rows = Math.max(rows, ch.rows.length);
    ch.rows.forEach((r, i) => { if (r.length !== w) problems.push(ch.name + ': row ' + (i + 1) + ' is ' + r.length + ' wide, not ' + w); });
    for (const s of Object.values(ch.deco || {})) if (s.length > w) problems.push(ch.name + ': deco is wider than its rows');
    for (let x = 0; x < w; x++) cols.push(ch.rows.map((r) => r[x] || ' ').reverse());
  }
  return { len: cols.length, rows, starts, problems, at: (c, k) => (cols[c] && cols[c][k - 1]) || ' ' };
}

/** The hazards a map holds, for the world map's card. */
function mapHazards(map) {
  const all = map.chunks.map((ch) => ch.rows.join('')).join('');
  return [['L', 'lava'], ['!', 'ember'], ['~', 'crumble']].filter(([t]) => all.includes(t)).map(([, k]) => k);
}

/** A map as a level's geometry (generateGeo's shape). The world must already be as tall as the map (setWorldRows). */
function mapGeo(map) {
  const M = readMap(map), geo = newGeo(M.len), H = geo.heights, problems = M.problems;
  geo.hazards = []; geo.hzCols = new Set(); geo.breakables = []; geo.map = true; geo.gate = null; geo.exitY = null;
  const flying = new Set(['bat', 'ghost', 'wisp', 'spider']);
  for (let c = 0; c < M.len; c++) {
    let hh = 0; while (M.at(c, hh + 1) === '#') hh++;
    H[c] = hh;
    for (let k = hh + 1; k <= ROWS; k++) if (M.at(c, k) === '#') geo.plat[(ROWS - k) * M.len + c] = 3;
  }
  const chunkOf = (c) => { let i = 0; while (i + 1 < M.starts.length && M.starts[i + 1] <= c) i++; return i; };
  let stands = 0;
  for (let c = 0; c < M.len; c++) for (let k = 1; k <= ROWS; k++) {
    const t = M.at(c, k), row = ROWS - k, x = c * TILE + 8, foot = (row + 1) * TILE;
    if (t === ' ' || t === '#') continue;
    const on = M.at(c, k - 1), held = on === '#' || on === '=' || on === '~';
    if (t === '=' || t === '~') {
      geo.plat[row * M.len + c] = 1;
      if (t === '~' && M.at(c - 1, k) !== '~') { let n = 1; while (M.at(c + n, k) === '~') n++; geo.hazards.push({ type: 'crumble', look: 'crumble', c0: c, n, row }); }
    } else if (t === 'L') {
      if (on !== '#') problems.push('lava with no floor under it at col ' + c);
      if (M.at(c - 1, k) !== 'L') { let n = 1; while (M.at(c + n, k) === 'L') n++; geo.hazards.push({ type: 'lava', x0: c * TILE, x1: (c + n) * TILE, y: surfY(k - 1), surf: surfY(k) + 4, phase: (c * 37) % 150 }); }
    } else if (t === '!') {
      let kk = k - 1; while (kk > 0 && M.at(c, kk) !== '#') kk--;
      geo.hazards.push({ type: 'ember', x, top: row * TILE, y: surfY(kk), phase: (c * 37) % 240 });
    } else if (t === 'o') geo.coins.push({ x, y: row * TILE + 6 });
    else if (t === '^') geo.decos.push({ type: 'tube', x, y: row * TILE, v: c % 4, back: true });
    else if (t === '*') geo.decos.push({ type: 'speaker', x, y: row * TILE, v: 0, back: true });
    else if (MAP_FOES[t]) {
      const type = MAP_FOES[t], fly = flying.has(type);
      let kk = k - 1; while (kk > 0 && M.at(c, kk) !== '#' && M.at(c, kk) !== '=') kk--;
      if (type === 'intern') for (let i = 0; i < 3; i++) geo.enemies.push({ type, x: x + (i - 1) * 12, y: foot, elite: false, pack: i });
      else geo.enemies.push({ type, x, y: fly ? row * TILE + 8 : foot, elite: false, ground: surfY(kk) });
      if (!fly && !held) problems.push(type + ' over nothing at col ' + c);
    } else {
      if (!held) problems.push('"' + t + '" over nothing at col ' + c + ', height ' + k);
      if (t === 'S') { geo.props.push({ type: 'startPost', x, y: foot }); geo.checkpoints.push({ x, y: foot, kind: 'start' }); }
      else if (t === 'F') { geo.props.push({ type: 'flag', x, y: foot }); geo.checkpoints.push({ x, y: foot, kind: 'flag' }); }
      else if (t === 'B') geo.props.push({ type: 'bannerPost', x, y: foot });
      else if (t === 'T') geo.props.push({ type: 'dummy', x, y: foot });
      else if (t === 'H') geo.props.push({ type: 'rack', x, y: foot, cls: CLASS_IDS[stands++] || 'knight' });
      else if (t === 'G') { geo.gate = { c, r0: row - 3, r1: row }; geo.props.push({ type: 'exitGate', x, y: foot }); }
      else if (t === 'E' || t === 'U') { geo.exitX = x; geo.exitY = foot; geo.props.push({ type: t === 'U' ? 'stairsUp' : 'arch', x, y: foot }); }
      else if (t >= '1' && t <= '9') {
        const text = (map.chunks[chunkOf(c)].signs || {})[t];
        if (!text) problems.push('sign ' + t + ' has no text');
        geo.props.push({ type: 'sign', x, y: foot, text: text || '', auto: true });
      } else if (MAP_BREAKS[t]) geo.breakables.push({ kind: MAP_BREAKS[t], x, y: foot });
      else problems.push('unknown letter "' + t + '" at col ' + c);
    }
  }
  const walls = [];
  map.chunks.forEach((ch, i) => {
    const c0 = M.starts[i];
    for (const r of ch.rooms || []) walls.push({ type: 'room', x: (c0 + r.x) * TILE, y: surfY(r.from), w: r.w * TILE, h: (r.to - r.from) * TILE, look: r.look || 'office', label: r.label, lx: r.lx, v: 0, back: true });
    for (const [k, s] of Object.entries(ch.deco || {})) [...s].forEach((t, x) => {
      if (t === ' ') return;
      const type = MAP_DECO[t], c = c0 + x;
      if (!type) { problems.push('unknown deco "' + t + '" at col ' + c); return; }
      if (M.at(c, +k) !== '#' && M.at(c, +k) !== '=') problems.push(type + ' over nothing at col ' + c + ', height ' + k);
      geo.decos.push({ type, x: c * TILE + 8, y: surfY(+k), v: (c * 7) % 4, back: type === 'cubicle' });
    });
    if (ch.lift) {
      const L = ch.lift, x = (c0 + L.x) * TILE, y0 = surfY(L.from) - 8;
      geo.movers.push({ x, y: y0, w: 32, axis: 'y', range: y0 - surfY(L.to), speed: LIFT_SPEED, phase: 0, from: L.from, to: L.to });
      walls.push({ type: 'shaft', x: x + 16, y: surfY(L.from), v: 0, h: surfY(L.from) - surfY(L.to) + 48, back: true });
    }
  });
  geo.decos = walls.concat(geo.decos); // (behind the furniture)
  if (!geo.checkpoints.some((p) => p.kind === 'start')) problems.push('no start (S)');
  if (geo.exitX == null) problems.push('no exit (E or U)');
  geo.problems = problems;
  return geo;
}

/** A map's geometry with its problems, the ones checkMapGeo finds too (JQGame.checkMap, for the campaign's tests). */
function checkedMap(map) {
  const was = ROWS;
  setWorldRows(readMap(map).rows);
  try { const geo = mapGeo(map); geo.problems = geo.problems.concat(checkMapGeo(geo), checkMapWalls(geo)); return geo; } finally { setWorldRows(was); }
}

/** In a map with rooms, open tiles with no wall behind them: the area's background shows through (user 2026-12-23: it
 *  "breaks the flow between rooms"). A bottomless pit is left open. */
function checkMapWalls(geo) {
  const back = geo.decos.filter((d) => d.type === 'room').map((d) => ({ x0: d.x, x1: d.x + d.w, y0: d.y - d.h, y1: d.y }))
    .concat(geo.decos.filter((d) => d.type === 'shaft').map((d) => ({ x0: d.x - 20, x1: d.x + 20, y0: d.y - d.h, y1: d.y })));
  const out = [];
  if (!back.some((b) => b.x1 - b.x0 > 40)) return out;
  for (let c = 0; c < geo.len; c++) for (let r = 0, open = []; r < ROWS; r++) {
    if (r < ROWS - geo.heights[c] && geo.plat[r * geo.len + c] !== 3) { if (!back.some((b) => c * TILE >= b.x0 && (c + 1) * TILE <= b.x1 && r * TILE >= b.y0 && (r + 1) * TILE <= b.y1)) open.push(r); continue; }
    for (const q of open) out.push('no wall behind col ' + c + ', height ' + (ROWS - q));
    open = [];
  }
  return out;
}

/**
 * Can the slowest class (the knight: a plain jump, no specials) reach the exit, every flag, box and coin, and still get to
 * the exit from everywhere it can go? It tries the jumps for real, with the hero's own size, speed and gravity (PHYS),
 * from every place it finds it can stand: straight up, to each side (at once, late, let go early), a run-up, a step off
 * an edge, and a drop through a shelf. A pit ends a try, as does lava. A lift counts as standing room all along its shaft.
 */
function checkMapGeo(geo) {
  const out = [], len = geo.len, w = 10, h = 18, speed = CLASS_DEFS.knight.speed;
  const tile = (px, py) => {
    if (px < 0 || px >= len * TILE) return 1;
    if (py >= WORLD_H) return 0;
    const c = Math.floor(px / TILE), r = Math.max(0, Math.floor(py / TILE));
    if (geo.heights[c] && r >= ROWS - geo.heights[c]) return 1;
    const p = py >= 0 ? geo.plat[r * len + c] : 0;
    return p === 3 ? 1 : p ? 2 : 0;
  };
  const lava = geo.hazards.filter((z) => z.type === 'lava');
  const lifts = geo.movers.map((m) => ({ x0: m.x, x1: m.x + m.w, c: Math.round(m.x / TILE), from: m.from, to: m.to }));
  const id = (c, k) => c * 64 + k, next = new Map(), back = new Map(), got = new Set();
  const onLift = (c, k) => lifts.find((f) => (c === f.c || c === f.c + 1) && k >= f.from && k <= f.to);
  const inLava = (x, feet) => lava.some((z) => feet > z.surf + 2 && feet < z.y + 6 && x + w > z.x0 + 2 && x < z.x1 - 2);
  // one try from standing at (c, k); returns the places it touches down
  const tryMove = (c, k, dir, t0, t1, jump, run, drop) => {
    const found = [];
    let x = c * TILE + 3, y = surfY(k) - h, vx = run ? speed * dir : 0, vy = jump ? -PHYS.jumpV : 0;
    if (drop) y += 1;
    for (let t = 0; t < 240; t++) {
      const push = dir && t >= t0 && t < t1 ? dir : 0;
      vx = push ? clamp(vx + push * PHYS.airAccel, -speed, speed) : Math.abs(vx) <= 0.18 ? 0 : vx - Math.sign(vx) * 0.18;
      vy = Math.min(vy + PHYS.g, PHYS.maxFall);
      x += vx;
      for (const yy of [y + 1, y + h / 2, y + h - 2]) {
        if (vx > 0 && tile(x + w - 0.01, yy) === 1) { x = Math.floor((x + w - 0.01) / TILE) * TILE - w; vx = 0; }
        else if (vx < 0 && tile(x, yy) === 1) { x = (Math.floor(x / TILE) + 1) * TILE; vx = 0; }
      }
      const was = y + h; y += vy;
      const xs = [x + w / 2, x + 1, x + w - 1];
      if (vy < 0) { for (const xx of xs) if (tile(xx, y) === 1) { y = (Math.floor(y / TILE) + 1) * TILE; vy = 0; break; } }
      geo.coins.forEach((q, i) => { if (Math.abs(x + w / 2 - q.x) < 9 && Math.abs(y + h / 2 - q.y) < 13) got.add(i); });
      if (inLava(x, y + h) || y > WORLD_H) return found;
      if (vy <= 0) continue;
      for (const f of lifts) if (x + w > f.x0 && x < f.x1) for (let q = f.from + 1; q <= f.to; q++) if (was <= surfY(q) + 0.5 && y + h >= surfY(q)) found.push([f.c, q]);
      for (const xx of xs) {
        const tt = tile(xx, y + h - 0.01), top = Math.floor((y + h - 0.01) / TILE) * TILE;
        if (tt === 1 || (tt === 2 && was <= top + 0.5 && !(drop && t < PHYS.dropFrames))) { found.push([Math.floor(xx / TILE), ROWS - top / TILE]); return found; }
      }
    }
    return found;
  };
  const link = (a, b) => { if (a === b) return; if (!next.has(a)) next.set(a, new Set()); next.get(a).add(b); if (!back.has(b)) back.set(b, new Set()); back.get(b).add(a); };
  const stand = (p) => [Math.floor(p.x / TILE), ROWS - Math.round(p.y / TILE)];
  const start = geo.checkpoints.find((p) => p.kind === 'start'), exit = geo.props.find((p) => p.type === 'arch' || p.type === 'stairsUp');
  if (!start || !exit) return out;
  const seen = new Set(), todo = [stand(start)];
  while (todo.length) {
    const [c, k] = todo.pop(), a = id(c, k);
    if (seen.has(a)) continue;
    seen.add(a);
    const lift = onLift(c, k), thin = tile(c * TILE + 8, surfY(k) + 1) === 2, land = [];
    if (lift) for (let q = lift.from; q <= lift.to; q++) for (const e of [0, 1]) land.push([lift.c + e, q]);
    land.push(...tryMove(c, k, 0, 0, 0, true));
    for (const dir of [-1, 1]) {
      for (const [t0, t1] of [[0, 999], [0, 12], [0, 22], [8, 999], [16, 999], [24, 999], [10, 22]]) land.push(...tryMove(c, k, dir, t0, t1, true));
      land.push(...tryMove(c, k, dir, 0, 999, true, true), ...tryMove(c, k, dir, 0, 999, false), ...tryMove(c, k, dir, 0, 14, false));
      const cc = c + dir; // a step along the floor
      if (tile(cc * TILE + 8, surfY(k) + 1) && tile(cc * TILE + 8, surfY(k) - 2) !== 1 && tile(cc * TILE + 8, surfY(k) - 17) !== 1) land.push([cc, k]);
    }
    if (thin) land.push(...tryMove(c, k, 0, 0, 0, false, false, true));
    for (const [cc, kk] of land) { link(a, id(cc, kk)); if (!seen.has(id(cc, kk))) todo.push([cc, kk]); }
  }
  const home = new Set([id(...stand(exit))]), far = [...home];
  while (far.length) for (const b of back.get(far.pop()) || []) if (!home.has(b)) { home.add(b); far.push(b); }
  const spot = (n) => 'col ' + (n >> 6) + ', height ' + (n & 63), can = (p) => seen.has(id(...stand(p)));
  if (!can(exit)) out.push('the exit can\'t be reached');
  for (const n of seen) if (!home.has(n)) { out.push('stuck at ' + spot(n)); break; }
  for (const p of geo.checkpoints) if (!can(p)) out.push('checkpoint out of reach at ' + spot(id(...stand(p))));
  for (const p of geo.breakables) if (!can(p)) out.push(p.kind + ' out of reach at ' + spot(id(...stand(p))));
  geo.coins.forEach((p, i) => { if (!got.has(i)) out.push('coin out of reach at ' + spot(id(Math.floor(p.x / TILE), ROWS - Math.floor(p.y / TILE)))); });
  return out;
}

// ---------------------------------------------------------------- 50-entities.js
/* ==========================================================================
 * 50-entities.js \u2014 hero classes + kits, projectiles, enemies, particles.
 * Entity positions are the top-left of the hitbox in world px.
 * ======================================================================== */

const CLASS_DEFS = {
  knight: { name: 'Knight', hearts: 6, speed: 1.4 },
  ranger: { name: 'Ranger', hearts: 4, speed: 1.9 },
  rogue: { name: 'Rogue', hearts: 4, speed: 2.2 },
  wizard: { name: 'Wizard', hearts: 4, speed: 1.6 },
  monk: { name: 'Monk', hearts: 5, speed: 1.9 },
};
// +50% on 2026-12-18 (user request): ranger 72, rogue 24, wizard 45, monk 40 before
// the rogue's hit and run (user request 2026-12-18): a blade hit that lands lets the rogue slip past for a moment
// (touching an enemy doesn't hurt) and shoves the enemy about a tile away; a forward swing from behind is a backstab
const ROGUE_SLIP = 12, ROGUE_KB = 3, BACKSTAB_MUL = 2;
/* A foe backstabbed can't be backstabbed again for BACKSTAB_CD frames (user report 2026-12-22: "Rogue can spam backstab
 * too much, maybe make it have an internal cooldown", then "Just make it a per-enemy backstab cooldown": with the dash,
 * 70-96% of its hits were backstabs, one or two after every dash). No "BACKSTAB!" over it now, only its damage in red;
 * the rogue's dagger glints while a swing would backstab (backstabReady, drawHero). */
const BACKSTAB_CD = 72;
/** The rogue's swing (the stab's hit area: meleeHit) would land on the back of a foe whose backstab is ready. */
function rogueStabBox(h) { return { x: h.face > 0 ? h.x + h.w / 2 : h.x - 18, y: h.y + 3, w: 18 + h.w / 2, h: h.h }; }
function backstabOpen(t, h) {
  return !!(t.enemy && t.face && t.face === Math.sign(t.box.x + t.box.w / 2 - (h.x + h.w / 2)) && !(t.enemy.backAt != null && G.t - t.enemy.backAt < BACKSTAB_CD));
}
function backstabReady(h) {
  if (!h || h.cls !== 'rogue' || h.dead) return false;
  const box = rogueStabBox(h);
  return hittables().some((t) => backstabOpen(t, h) && rectsOverlap(box, t.box));
}
// the slip lasts until the rogue is clear of the foe, up to ROGUE_SLIP_MORE frames longer (user report 2026-12-22: the
// stab's shove carries the foe along ahead of the rogue, so the slip often ended with the rogue still inside it)
const ROGUE_SLIP_MORE = 18;
// the thrown dagger: its speed, and Up + special's angle above level (radians; 50 degrees reaches a foe floating
// 2-4 tiles up from 2-3 tiles away) and the twin daggers' fan either side of it
const DAGGER_SPEED = 4.6, DAGGER_UP_ANGLE = 0.87, DAGGER_TWIN_FAN = 0.12;
// The rogue's swap (CLASS-ANSWERS.md plan, step 2, user decision 2026-12-22): the special is a dash-through stab, so
// every class's special is its escape; the dagger throw moved to holding attack (a charged move) with its own recharge.
// The dash: ROGUE_DASH_LEN frames at ROGUE_DASH_SPEED (~3 tiles), untouchable for ROGUE_DASH_EVADE frames, hitting each
// foe it passes once for 1 with a small shove (so the rogue ends up behind it, ready to backstab) and cutting shots.
const ROGUE_DASH_LEN = 10, ROGUE_DASH_SPEED = 4.8, ROGUE_DASH_EVADE = 16, ROGUE_DASH_KB = 0.6, ROGUE_THROW_CD = 43;
// the turn after the dash (user report 2026-12-22: "rogue's special does not turn around to backstab"): when the dash
// ends with a foe it passed still standing behind it (within ROGUE_TURN_RANGE px), the rogue turns to face it, and for
// ROGUE_TURN_LOCK frames (1/3 s) holding the dash's direction doesn't turn it away again, so the next swing is the
// backstab (the foe still faces where the rogue came from). Pressing toward the foe, or letting go, changes nothing.
const ROGUE_TURN_RANGE = 48, ROGUE_TURN_LOCK = 20;
// The shadow flip (the rogue's mid-air jump) is untouchable for FLIP_SAFE frames, at most once in FLIP_SAFE_CD, counted
// from the flip (user 2026-12-23, "Yes, add it": it came back at every landing, so jumping and flipping without pause
// left the rogue untouchable 78-99% of the time). In between it still jumps as high, but as a plain flip: no smoke, no
// afterimages. A wisp of smoke at the feet shows it's ready again.
const FLIP_SAFE = 21, FLIP_SAFE_CD = 60;
function rogueTurnBack(h) {
  const hc = h.x + h.w / 2;
  let best = null, bd = ROGUE_TURN_RANGE;
  for (const t of hittables()) {
    if ((!t.enemy && !t.boss) || !h.hitIds.has(t.ref)) continue;
    const dx = t.box.x + t.box.w / 2 - hc;
    if (Math.sign(dx) !== -h.face || Math.abs(dx) > ROGUE_TURN_RANGE) continue;
    // each foe passed loses the rogue a moment: it keeps facing where the rogue came from (updateEnemy); bosses don't
    if (t.enemy && t.face) { t.enemy.faceLock = ROGUE_TURN_LOCK; t.enemy.lockFace = -h.face; }
    if (Math.abs(dx) <= bd) { bd = Math.abs(dx); best = t; }
  }
  if (!best) return;
  h.face = -h.face; h.turnLock = ROGUE_TURN_LOCK;
  puff(hc, h.y + h.h - 2, 4, '#3a2a5a', 0.8, 0);
}
const JUMP_CUT = 1.2; // the upward speed kept when jump is let go early (sets the short hop)
// the take-off and landing squat (user request 2026-12-22; the user chose the look only, so jumping and moving never wait
// on it): frames drawn squatting as the hero leaves the ground, and after landing (longer from a big fall)
const TAKEOFF_SQUAT = 3, LAND_SQUAT = 4, LAND_SQUAT_BIG = 7;
const BAT_GLIDE = 1.2; // the most a patrolling bat moves toward its path in a frame
// attack wind-ups (user report 2026-12-19: "enemies should have more wind up / indication of attacks"), in frames
// before FOE_SLOW: the bat's pull-back before a swoop, the warlock's glowing staff before a rune, the goblin's throw
const BAT_WINDUP = 26, WARLOCK_WINDUP = 22, GOBLIN_WINDUP = 22;
// Enemy and boss attacks and shots play 10% slower (user request 2026-12-18: the game felt a little too fast; slowing
// the whole loop to 54 updates/s was choppy). Each attack runs like a slow-motion copy of itself: wind-ups, shot gaps,
// recoveries and the pauses between attacks take foeT(n) frames instead of n, an attack's own lunge or dash moves at
// FOE_SLOW of its speed, and an enemy shot advances FOE_SLOW of a step each frame (p.ts), so it keeps its path and range.
// Walking, patrolling and flying about are unchanged, and so are hazards and the hero's own shots.
const FOE_SLOW = 0.9;
function foeT(n) { return Math.round(n / FOE_SLOW); }
/** An easing factor k per frame, slowed to match (lerp toward a target at FOE_SLOW of the pace). */
function foeLerp(k) { return 1 - Math.pow(1 - k, FOE_SLOW); }
// a monk punch that hits nothing recovers slower (user request 2026-12-18): the next punch waits MONK_WHIFF_CD frames
// from the start of the missed one (a connecting punch can follow after 8), so mashing at the air is ~3 punches/s, not 7
const MONK_WHIFF_CD = 20;
const FLIP_LAND_GRACE = 12; // frames the ranger stays untouchable after a flip lands (user request 2026-12-18)
// special cooldowns in frames; 20% longer since 2026-12-18 (were ranger 108, rogue 36, wizard 68, monk 60).
// The monk's dash kick is 2 s (user request 2026-12-18: too powerful at 1.2 s; it is invulnerable and hits for 2)
// The rogue's is its dash since 2026-12-22 (0.8 s; the throw's own recharge is ROGUE_THROW_CD).
const SPECIAL_CD = { knight: 0, ranger: 130, rogue: 48, wizard: 82, monk: 120 };
// the knight's shield charge (user request 2026-12-18): attack while holding the shield up. A short rush with the
// shield in front that stops at the first enemy it meets: 1 damage and a big shove (about 1.5 tiles), then a moment
// where touching it can't hurt. Contact can't hurt during the rush; shots from the front are still blocked.
// CHARGE_CD is its own cooldown (the guard pips are untouched).
const CHARGE_LEN = 16, CHARGE_SPEED = 3.4, CHARGE_CD = 90;
// the shield charge stuns what it hits (user request 2026-12-19): 1 s, however far the rush (it was 0.25-0.5 s by
// distance; then "needs to last longer to take advantage of it. Increase to 1s"). Set STUN_MIN lower to bring back a
// shorter stun after a short rush. Not elites (or bosses), except the Gatekeeper: stunned even on its shield, and its
// shield drops. A stunned enemy is frozen mid-attack and harmless to touch, with stars swirling over its head.
const STUN_MIN = 60, STUN_MAX = 60;
function chargeStun(h) {
  const full = CHARGE_LEN * CHARGE_SPEED;
  return Math.round(STUN_MIN + (STUN_MAX - STUN_MIN) * clamp(Math.abs(h.x - (h.chargeX0 ?? h.x)) / full, 0, 1));
}
/**
 * The charge's impact stuns every enemy within SHIELD_BURST_R px of it, not just the one it hit (user request
 * 2026-12-19: "should hit in a small aoe to hit multiple enemies at once"). Stun only, no damage; the same exemptions
 * (stunEnemy). A ring of dust shows the area.
 */
const SHIELD_BURST_R = 24;
function shieldBurst(h, frames) {
  const cx = h.x + h.w / 2 + h.face * 10, cy = h.y + h.h / 2, R = heroFx().burstR || SHIELD_BURST_R; // (gear: 57-gear.js)
  for (const ent of G.activeList || []) for (const e of ent.rt.enemies) {
    if (e.dead) continue;
    const ex = clamp(cx, e.x, e.x + e.w), ey = clamp(cy, e.y, e.y + e.h); // the nearest point of its box
    if (Math.hypot(ex - cx, ey - cy) <= R) stunEnemy(e, frames);
  }
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    G.particles.push({ x: cx, y: cy, vx: Math.cos(a) * 1.9, vy: Math.sin(a) * 1.2, life: 12, max: 12, c: k % 2 ? '#ffe040' : '#e8e0d0', s: 1, g: 0 });
  }
}
function stunEnemy(e, frames) {
  if (!frames || e.dead || (e.elite && e.type !== 'keeper')) return;
  if (e.type === 'ghost') {
    // a little Ghosting Ghost bashed by the shield stays solid and hittable through the stun, then goes
    // back to its clock when it wears off (user request 2026-12-19: "ghosting ghost should remain tangible when shield bashed",
    // "specifically the little ones"; the boss is unchanged). Only if it could be hit: faded, it is out of reach
    if (e.alpha <= 0.6) return;
    e.bashed = true; e.alpha = 1;
  }
  e.stunT = Math.max(e.stunT || 0, frames); e.warn = 0;
}
// the wizard's fireball bursts where it hits (user request 2026-12-18): 1 damage to everything else in a small blast
const FIRE_BURST_W = 30, FIRE_BURST_H = 24;

/* ---------------- particles ---------------- */
function puff(x, y, n, col, spread, up) {
  for (let i = 0; i < n; i++) {
    G.particles.push({ x, y, vx: (Math.random() - 0.5) * (spread || 1.6), vy: -Math.random() * (up || 0.8), life: 18 + Math.random() * 10, max: 28, c: col || '#e8e0d0', s: Math.random() < 0.4 ? 2 : 1, g: 0.02 });
  }
}
function sparks(x, y, n, cols, speed) {
  cols = cols || ['#ffffff', '#fff0a0', '#ffc040'];
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = (speed || 2) * (0.4 + Math.random());
    G.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 0.5, life: 14 + Math.random() * 12, max: 26, c: cols[i % cols.length], s: 1, g: 0.08 });
  }
}
function floatText(x, y, text, col, big) {
  G.particles.push({ x, y, vx: 0, vy: -0.6, life: 50, max: 50, text: typeof text === 'number' ? dmgLabel(text) : String(text), c: col || '#ffffff', big: !!big, g: 0.01 });
}
function shake(amount) { G.cam.shake = Math.max(G.cam.shake, (amount * SCREEN.shake) / 100); } // (the settings menu: 76-settings.js)
/* Hitstop (freeze frames). A small one (under HITSTOP_BIG: a hit, a kill, a burst) is skipped if a freeze ran within
 * HITSTOP_GAP frames, unless it's the same frame (user report 2026-12-22: the monk's dash kick through a crowd "creates
 * a noticeable frame rate lag": it hits and kills each foe on a different frame, and the freezes chained, 20 frozen
 * frames in 35 with five slimes). Getting hurt, a guard break and a counter always freeze. */
const HITSTOP_BIG = 5, HITSTOP_GAP = 8;
function hitstop(frames) {
  if (frames < HITSTOP_BIG && G.t !== G.stopAt && G.t < (G.stopEnd || -99) + HITSTOP_GAP) return;
  G.hitstop = Math.max(G.hitstop, frames); G.stopAt = G.t; G.stopEnd = Math.max(G.stopEnd || 0, G.t + frames);
}

/* ---------------- collision helpers ---------------- */
function boxSolid(x, y, w, h) {
  // true if the box overlaps any solid (type 1) tile
  for (let px = x; px < x + w; px += 8) {
    for (let py = y; py < y + h; py += 8) if (tileAtPx(px, py) === 1) return true;
    if (tileAtPx(px, y + h - 1) === 1) return true;
  }
  for (let py = y; py < y + h; py += 8) if (tileAtPx(x + w - 1, py) === 1) return true;
  return tileAtPx(x + w - 1, y + h - 1) === 1;
}

/* Off a sinking lily pad: up to PAD_STEP px down, whoever stands on it steps up onto the next pad or the bank as they walk
 * into it (user 2026-12-23: pads "should still be a hazard, just a minor one"). A pad is down about 6 px (9 into a gust of wind) by the time a run
 * has crossed it, so without this a run went in under the next pad. Deeper than that, it takes a jump. */
const PAD_STEP = 11;
const onPad = (e) => !!(e.onMover && e.onMover.type === 'lily');
function moveX(e, dx) {
  if (!dx) return false;
  e.x += dx;
  if (onPad(e)) {
    const x = dx > 0 ? e.x + e.w - 0.01 : e.x, foot = e.y + e.h, top = Math.floor((foot - 2) / TILE) * TILE;
    if (tileAtPx(x, foot - 2) === 1 && foot - top <= PAD_STEP && !boxSolid(e.x, top - e.h, e.w, e.h)) { e.y = top - e.h; e.onMover = null; return false; }
  }
  const ys = [e.y + 1, e.y + e.h / 2, e.y + e.h - 2];
  if (dx > 0) {
    const rx = e.x + e.w;
    for (const y of ys) if (tileAtPx(rx - 0.01, y) === 1) { e.x = Math.floor((rx - 0.01) / TILE) * TILE - e.w; return true; }
  } else {
    for (const y of ys) if (tileAtPx(e.x, y) === 1) { e.x = (Math.floor(e.x / TILE) + 1) * TILE; return true; }
  }
  return false;
}

function moveY(e, dy, useMovers) {
  const prevBottom = e.y + e.h;
  const oneWay = !(e.dropT > 0); // the hero is dropping through a platform (SPEC 7.9)
  e.y += dy;
  e.onGround = false;
  const xs = [e.x + 1, e.x + e.w / 2, e.x + e.w - 1];
  if (dy >= 0) {
    const by = e.y + e.h;
    for (const x of xs) {
      const t = tileAtPx(x, by - 0.01);
      const top = Math.floor((by - 0.01) / TILE) * TILE;
      if (t === 1 || (oneWay && t === 2 && prevBottom <= top + 0.5)) { e.y = top - e.h; e.vy = 0; e.onGround = true; e.onMover = null; return; }
    }
    if (useMovers && oneWay) {
      for (const m of activeMovers()) {
        if (m.sunk) continue;
        if (e.x + e.w > m.x && e.x < m.x + m.w && prevBottom <= m.y + (m.type === 'lily' && onPad(e) ? PAD_STEP : 1.5) && e.y + e.h >= m.y) {
          e.y = m.y - e.h; e.vy = 0; e.onGround = true; e.onMover = m; return;
        }
      }
    }
    e.onMover = null;
  } else {
    for (const x of xs) if (tileAtPx(x, e.y) === 1) { e.y = (Math.floor(e.y / TILE) + 1) * TILE; e.vy = 0; return; }
  }
}

/* ---------------- hero ---------------- */
// The knight's guard (SPEC 7.1, reworked 2026-12-18): 3 pips, one used per blocked attack; 1 s after the last block
// they refill at 1 per second. Using the last pip breaks the guard.
const GUARD_MAX = 3;
const GUARD_REGEN_WAIT = 60;  // 1 s after the last blocked hit before a pip comes back (was 2 s; user 2026-12-18)
// One attack, one heart (user 2026-12-18): a move that touches the hero again and again (a hydra head's bite and
// hold, a volley of shots from one move) takes at most one heart or one guard pip. Callers pass opts.move, a key
// for that one move; the key is remembered for MOVE_MEMORY frames.
const MOVE_MEMORY = 180;
const BLOCK_COOL = 30; // after a counted block, touches in the next 0.5 s are absorbed for free

// The box that takes hits (user report 2026-12-18: a shot passed through the wizard's head). The collision box
// (h.y) stops at the neck; each class's head is drawn above it, so hits count from HEAD_TOP px above the box: the
// top of the helmet, hood or headband, or the wizard's hat band (the hat's tip and the knight's plume don't count).
// Ducking (hold Down on the ground) lowers the head DUCK_DROP px, and the box with it, so shots at head height pass.
const HEAD_TOP = { knight: -5, ranger: -6, rogue: -6, wizard: -7, monk: -5 };
const DUCK_DROP = 5;
function heroHurtBox(h) {
  const top = (HEAD_TOP[h.cls] || -5) + (h.duck ? DUCK_DROP : 0);
  return { x: h.x, y: h.y + top, w: h.w, h: h.h - top };
}
const GUARD_REGEN_STEP = 60;  // then 1 pip per second
const GUARD_STAGGER = 60;     // 1 s stagger on a guard break
const GUARD_COOLDOWN = 240;   // stagger + 3 s before the shield can be raised again

function makeHero(cls, x, y) {
  const def = CLASS_DEFS[cls] || CLASS_DEFS.knight;
  return {
    cls, x: x - 5, y: y - 18, w: 10, h: 18, vx: 0, vy: 0, face: 1, onGround: false, onMover: null,
    coyote: 0, jumpBuf: 0, airJumps: 0, hearts: maxHeartsFor(cls), maxHearts: maxHeartsFor(cls), // (gear and level hearts: 57-gear.js)
    inv: 0, hurtT: 0, atkT: 0, atkLen: 1, atkKind: '', atkCd: 0, spCd: 0, combo: 0, comboT: 0, punchLanded: false,
    blocking: false, dashT: 0, blinkT: 0, gliding: false, flipT: 0, flipLen: 18, flipDir: 1, hitIds: new Set(),
    evadeT: 0, duck: false, speedT: 0, whetT: 0, wardT: 0, movesHit: new Map(), backflip: 0, flipVx: 0, volleyAt: 0, flipGrace: 0, slipT: 0, chargeT: 0, chargeCd: 0, pogoT: 0, stagger: 0, shieldCd: 0, guard: guardMax({ cls }), guardWait: 0, guardRegen: 0, blockCool: 0, flashT: 0,
    dropT: 0, slowT: 0, sinkT: 0, surface: null, pwrT: 0, pwrReady: false, readyT: 0, holdT: 0, relAtk: 0, atkBuf: 0, heldPress: {}, aimHeld: '', counterHit: false, turnLock: 0, recoilT: 0, recoilV: 0, throwCd: 0, flipCd: 0, dived: false, takeoffT: 0, landT: 0,
    animT: 0, stride: 0, dead: 0, runDust: 0, safe: { x, y }, wasGround: false, fallPeak: 0,
  };
}

function heroCenter() { const h = G.hero; return { x: h.x + h.w / 2, y: h.y + h.h / 2 }; }

/** Gravity right now: light while a Reorg Warlock's spell is active (SPEC 7.8). */
function gravityMul() { return G.spell ? PHYS.lowGrav : 1; }
function gravityNow() { return PHYS.g * gravityMul(); }

/** Is the hero standing on something thin it can drop through (one-way tile or moving platform)? */
function onThinFloor(h) {
  if (!h.onGround) return false;
  if (h.onMover) return true;
  const fy = h.y + h.h + 1;
  const a = tileAtPx(h.x + 1, fy), b = tileAtPx(h.x + h.w - 1, fy);
  return a !== 1 && b !== 1 && (a === 2 || b === 2);
}

// after a fall into a pit the hero stands still for 0.5 s, whatever is held (user request 2026-12-19: "players
// holding the direction keys can accidentally fall back down the same hole"). Not after the last heart (death).
const PIT_FREEZE = 30;

/* ---- charge attacks: the shared part (CLASS-ANSWERS.md plan, step 1, user decision 2026-12-22) ----
 * Tapping attack is unchanged: the attack fires on the press. Keep holding and, CHARGE_TIME[cls][0] frames after the
 * press, the hero starts charging (a glow builds; it walks at half speed, the knight stands still; jumping still
 * works). At CHARGE_TIME[cls][1] it's ready (a flash and a chime). Letting go when ready sets off the class's charged
 * move, CHARGE_MOVES[cls](h, aim), aimed by Up, or Down in the air; letting go earlier adds nothing. Taking a hit,
 * the special, the knight's shield, a dash or flip, or a fall into a pit cancels it, and it needs a fresh press.
 * Every class has one (plan steps 2-5): the rogue's throw, the knight's stab, the wizard's great fireball, the ranger's
 * stagger arrow, and the monk's counter stance (armed while ready: hurtHero turns a hit into its counter-palm). */
const CHARGE_TIME = { knight: [18, 42], ranger: [18, 42], rogue: [10, 21], wizard: [18, 54], monk: [14, 30] }; // [glow, ready]
const CHARGE_MOVES = { rogue: rogueThrow, knight: knightStab, wizard: greatFireball, ranger: staggerArrow, monk: monkPalm };
// a charge can't be ready while its move is recharging: CHARGE_WAIT[cls](h) true holds it just short of ready
const CHARGE_WAIT = { rogue: (h) => h.throwCd > 0 };
function chargeTime(h) { return CHARGE_TIME[h.cls] || CHARGE_TIME.knight; }
/** Is the hero charging (holding attack past the glow point)? */
function heroCharging(h) { return h.pwrT >= chargeTime(h)[0]; }
function cancelCharge(h) { h.pwrT = 0; h.pwrReady = false; h.readyT = 0; }
// the ranger's perfect release (user request 2026-12-22: "specific timing can increase damage"): letting go within
// PERFECT_WINDOW frames of the ready flash (0.2 s; 8 frames until 2026-12-23, "give the perfect charge a slightly bigger
// window") looses a perfect stagger arrow (staggerArrow, perfect)
const PERFECT_WINDOW = 12;
const PERFECT_GOLD = '#ffc830';
const PERFECT_LEAD = 30; // (the approach ring's frames before the window, 70-render.js: half a second to see it coming)
function perfectRelease(h) { return h.cls === 'ranger' && h.pwrReady && h.readyT < PERFECT_WINDOW; }
// the longest a charge can be held (user decision 2026-12-22: "charge attacks should have a max hold time. 2s to
// start"): CHARGE_MAX_HOLD frames from the press, then the move goes off by itself if it was ready (else it lapses);
// holding on does nothing more until a fresh press. The monk's counter stance ends then too, in a plain palm.
const CHARGE_MAX_HOLD = 120;
const RELEASE_BUF = 20; // (frames a let-go-early attack waits for the last attack's recovery: h.relAtk, handleAttack)
/* An attack press is kept until the hero can attack again and ATK_BUF frames more: pressed while the last attack is
 * still recovering, however long that is, or during a hit's pause (hitstop, which runs no hero step), it comes out as
 * soon as the hero can attack (one press, one attack: a second press only renews it) (user report 2026-12-22: "3rd
 * keypress needs buffer. The window to read it is too small and misses inputs"; a press during the recovery was
 * dropped, and one during the pause after the second hit, just when the third is pressed, was never read at all). */
const ATK_BUF = 10;
function updateCharge(h, inp, ctrl) {
  if (!CHARGE_MOVES[h.cls] || h.bare || inp === NO_INPUT || inp.frozen || !ctrl || h.chargeT > 0 || h.dashT > 0 || h.backflip > 0 || h.blocking || inp.pressed.special) { cancelCharge(h); return; }
  if (inp.pressed.attack) { h.pwrT = 1; h.pwrReady = false; h.holdT = 1; return; }
  if (h.pwrT === 0) return;
  if (inp.held.attack && ++h.holdT < CHARGE_MAX_HOLD) {
    if (h.pwrT < chargeTime(h)[1]) h.pwrT++;
    if (h.pwrReady) h.readyT++; // frames since the ready flash (the ranger's perfect window)
    if (h.pwrT >= chargeTime(h)[1] && !h.pwrReady && !(CHARGE_WAIT[h.cls] && CHARGE_WAIT[h.cls](h))) {
      h.pwrReady = true; h.readyT = 0; Sound.sfx('chargeReady');
      sparks(h.x + h.w / 2, h.y + h.h / 2, 8, ['#ffffff', '#fff0a0'], 1.4);
    }
    return;
  }
  // let go (or held to CHARGE_MAX_HOLD)
  const ready = h.pwrReady, perfect = perfectRelease(h), charging = heroCharging(h);
  cancelCharge(h);
  // let go while charging but before ready: a plain attack, as soon as the last one allows (user request 2026-12-22:
  // "a failed charge attack should still release a regular attack if the button is lifted mid charge"); a tap let go
  // before the glow has had its attack on the press
  if (!ready) { if (charging && !inp.held.attack) h.relAtk = RELEASE_BUF; return; }
  const aim = inp.held.up ? 'up' : inp.held.down && !h.onGround ? 'down' : '';
  h.hitIds = new Set();
  CHARGE_MOVES[h.cls](h, aim, perfect);
}
// a chasing Unpaid Intern Imp at a pit crouches IMP_CROUCH frames, then leaps for the far side: up at IMP_LEAP_VY,
// across at what lands it ~10 px past the edge, at most IMP_LEAP_VX_MAX (clears ~6 tiles on the level)
const IMP_CROUCH = 30, IMP_LEAP_VY = 4.4, IMP_LEAP_VX_MAX = 3.2;
/**
 * The first pit (or water: no ground) within `reach` px of x, the way `face` points: { near, far, farY }, in px from x
 * (far: where the ground comes back, or null if not within 200 px; farY: that ground's top), or null.
 */
function pitAhead(x, face, reach) {
  for (let s = 6; s <= reach; s += 6) {
    if (groundYAt(x + face * s) != null) continue;
    let f = s;
    while (f < s + 200 && groundYAt(x + face * f) == null) f += 2;
    return f < s + 200 ? { near: s, far: f, farY: groundYAt(x + face * f) } : { near: s, far: null, farY: null };
  }
  return null;
} // (NO_INPUT, the empty input, is in 80-api.js)

/* Presses made during a hit's pause (hitstop) are kept in h.heldPress and count on the hero's next step as if made then
 * (ATK_BUF: the user report), so they start a charge, fill the attack buffer, or jump. */
const HELD_PRESSES = ['attack', 'jump', 'special'];
function updateHero(inp) {
  const h = G.hero;
  if (HELD_PRESSES.some((a) => h.heldPress[a])) {
    inp = { ...inp, pressed: { ...inp.pressed } };
    for (const a of HELD_PRESSES) if (h.heldPress[a]) inp.pressed[a] = true;
    h.heldPress = {};
  }
  // the stand-still after a pit fall (PIT_FREEZE) blocks everything but jump: a held direction can't walk you back into
  // the hole, but a jump pressed during it counts at once (user report 2026-12-22: "after falling into a pit and
  // respawning, I cannot immediately jump, but I can move" - the press was thrown away, and holding didn't count)
  h.aimHeld = inp.held.up ? 'up' : inp.held.down && !h.onGround ? 'down' : ''; // (monkCounter: a hit lands outside the hero's step)
  if (h.freezeT > 0) { h.freezeT--; inp = { held: { jump: inp.held.jump }, pressed: { jump: inp.pressed.jump }, frozen: true }; }
  if (h.dead > 0) {
    // the hero fades out, then the death screen opens (62-death.js); h.dead stays at 1 until an option is picked
    if (h.dead > 1) h.dead--;
    else if (!G.death) openDeath();
    return;
  }
  const def = CLASS_DEFS[h.cls];
  const grav = gravityNow();
  // (the rogue's slip holds while it's still inside a foe, ROGUE_SLIP_MORE frames at most)
  if (h.slipT === 1 && h.slipMore > 0 && G.entry && G.entry.rt.enemies.some((e) => enemyHarmful(e) && rectsOverlap(e, heroHurtBox(h)))) { h.slipMore--; h.slipT = 2; }
  for (const k of ['inv', 'hurtT', 'atkCd', 'spCd', 'comboT', 'coyote', 'jumpBuf', 'flipT', 'blinkT', 'evadeT', 'flashT', 'dropT', 'slowT', 'blockCool', 'pogoT', 'flipGrace', 'slipT', 'chargeCd', 'throwCd', 'takeoffT', 'landT']) if (h[k] > 0) h[k]--;
  if (h.flipCd > 0 && --h.flipCd === 0 && h.dead === 0) for (const s of [-1.3, -1, 1, 1.3]) G.particles.push({ x: h.x + h.w / 2 + s * 8, y: h.y + h.h - (s % 1 ? 2 : 5), vx: s * 0.15, vy: -0.4, life: 22, max: 22, c: s % 1 ? '#6a6484' : '#b8b0d4', s: 2, g: 0 }); // (the shadow flip is ready)
  if (h.atkT > 0) h.atkT--;
  if (h.stagger > 0) h.stagger--;
  if (h.shieldCd > 0) h.shieldCd--;
  tickBuffs(h);
  // guard pips refill: wait 1 s after the last blocked hit, then 1 per second (also while knocked away)
  if (h.guard < guardMax(h)) {
    if (h.guardWait > 0) h.guardWait--;
    else if (++h.guardRegen >= GUARD_REGEN_STEP) { h.guard++; h.guardRegen = 0; }
  } else h.guardRegen = 0;
  h.animT++;
  h.stride = h.onGround && Math.abs(h.vx) > 0.3 ? h.stride + Math.abs(h.vx) : 0; // the walk's step, by the ground covered (RUN_LEG)
  const ctrl = h.hurtT <= 8 && h.stagger === 0;
  const move = ctrl ? (inp.held.right ? 1 : 0) - (inp.held.left ? 1 : 0) : 0;
  // Space / W jump. The up arrow doesn't: it aims attacks upward and uses signs and the anvil (user request 2026-12-18).
  const jumpPressed = ctrl && inp.pressed.jump;
  const jumpHeld = inp.held.jump;
  h.surface = h.onGround ? hazardSurfaceAt(h) : null;
  const sand = h.surface === 'sand', ice = h.surface === 'ice';

  // ---- knight block (hold special); not while staggered or while the shield is knocked away
  h.blocking = h.cls === 'knight' && ctrl && !h.bare && inp.held.special && h.atkT === 0 && h.shieldCd === 0;
  // ---- duck: hold Down on the ground (user request 2026-12-18). Stops you; you can still turn around.
  const wasDuck = h.duck;
  h.duck = ctrl && h.onGround && inp.held.down && !h.blocking && h.atkT === 0 && h.dropT === 0;
  if (h.duck && !wasDuck) puff(h.x + h.w / 2, h.y + h.h, 3, '#e8e0d0', 1.2, 0.2);
  if (h.stagger > 0 && h.animT % 9 === 0) G.particles.push({ x: h.x + h.w / 2 + (Math.random() - 0.5) * 10, y: h.y - 2, vx: 0, vy: -0.3, life: 14, max: 14, c: '#fff0a0', s: 1, g: 0 });
  // ---- charge attacks: hold attack (the shared part; see CHARGE_TIME)
  updateCharge(h, inp, ctrl);

  // ---- knight shield charge: attack while the shield is up (overrides movement)
  if (h.cls === 'knight' && h.chargeT === 0 && h.blocking && ctrl && inp.pressed.attack && h.chargeCd === 0 && h.atkCd === 0) {
    h.chargeT = CHARGE_LEN; h.chargeCd = Math.round(CHARGE_CD * heroFx().spCd); h.hitIds = new Set(); h.chargeX0 = h.x;
    Sound.sfx('dash'); puff(h.x + h.w / 2, h.y + h.h, 5, '#e8e0d0', 1.6, 0.4);
  }
  if (h.chargeT > 0) {
    h.chargeT--; h.blocking = true; h.duck = false;
    h.vx = CHARGE_SPEED * h.face; h.vy = 0;
    if (h.animT % 3 === 0) G.particles.push({ x: h.x + h.w / 2, y: h.y + 8, vx: 0, vy: 0, life: 10, max: 10, ghost: { cls: h.cls, pose: 'sp0', face: h.face }, gx: h.x, gy: h.y });
    if (h.onGround && h.animT % 2 === 0) puff(h.x + h.w / 2 - h.face * 4, h.y + h.h, 1, '#e8e0d0', 1, 0.3);
    const shieldBox = { x: h.face > 0 ? h.x + h.w - 2 : h.x - 10, y: h.y + 1, w: 12, h: h.h - 2 };
    smashBreakables(shieldBox, h.face); // crates and pots don't stop the rush (58-economy.js)
    if (meleeHit(shieldBox, heroFx().chargeDmg || 1, 5, true)) {
      // the shield meets someone: the rush ends there, the enemy is sent flying, and everyone close by is stunned too
      shieldBurst(h, chargeStun(h));
      h.chargeT = 0; h.vx = -h.face * 0.8; h.slipT = ROGUE_SLIP; shake(2); Sound.sfx('clink');
    } else if (moveX(h, h.vx)) { h.chargeT = 0; shake(1.5); Sound.sfx('clink'); }
    moveY(h, 0.01, true);
    return finishHero(h, inp);
  }

  // ---- monk dash kick and the rogue's dash-through stab (override movement)
  if (h.dashT > 0) {
    h.dashT--;
    const rogue = h.cls === 'rogue';
    h.vx = (rogue ? ROGUE_DASH_SPEED : 5) * h.face; h.vy = 0;
    if (h.animT % 2 === 0) G.particles.push({ x: h.x + h.w / 2, y: h.y + 8, vx: 0, vy: 0, life: 10, max: 10, ghost: { cls: h.cls, pose: rogue ? 'atk1' : 'kick', face: h.face, tint: rogue ? 'smoke' : undefined }, gx: h.x, gy: h.y });
    if (rogue) meleeHit({ x: h.x - 4, y: h.y + 1, w: h.w + 8, h: h.h - 2 }, 1, ROGUE_DASH_KB, false); // the whole body: each foe it passes
    else meleeHit({ x: h.face > 0 ? h.x : h.x - 12, y: h.y + 4, w: h.w + 12, h: 12 }, 2, 3, true);
    const hit = moveX(h, h.vx);
    if (hit) h.dashT = 0;
    // the rogue stops short at the end, right behind what it passed (at full speed it slid ~2 more tiles, out of reach)
    if (rogue && h.dashT === 0) { h.vx = h.face * 0.6; rogueTurnBack(h); }
    moveY(h, 0.01, true);
    return finishHero(h, inp);
  }

  // ---- drop down through a one-way or moving platform (SPEC 7.9): Down + Jump only
  const thin = onThinFloor(h);
  let dropped = false;
  if (ctrl && thin && inp.held.down && jumpPressed) {
    h.dropT = PHYS.dropFrames; h.onGround = false; h.onMover = null; h.coyote = 0; h.jumpBuf = 0;
    h.y += 1; h.vy = Math.max(h.vy, 0.6);
    puff(h.x + h.w / 2, h.y + h.h, 5, '#e8e0d0', 1.6, 0.2);
    Sound.sfx('fwip');
    dropped = true;
  }

  // ---- horizontal movement
  if (h.backflip > 0) {
    // ranger flip: committed leap (toward the held direction, or backward), facing as it started
    h.backflip--;
    h.vx = h.flipVx;
    if (h.flipLen - h.flipT === h.volleyAt && h.volleyAt > 0) { fireVolley(h); h.volleyAt = 0; }
    if (h.onGround && h.backflip < h.flipLen - 4) h.backflip = 0;
  } else {
    // a heavy finisher plants the feet (PLANTED_KINDS); any other knight or monk swing on the ground ignores the held
    // direction toward where it faces, as in Dead Cells: only the swing's own step (swingStep) carries the hero in
    const planted = h.atkT > 0 && h.onGround && (PLANTED_KINDS.has(h.atkKind) || (move === h.face && SHOVE[h.cls] && SHOVE_KINDS.has(h.atkKind)));
    const maxSp = def.speed * (1 + heroFx().speed) * (h.speedT > 0 ? 1.35 : 1) * (h.blocking ? 0.5 : 1) * (heroCharging(h) ? (h.cls === 'knight' ? 0 : 0.5) : 1) * (h.slowT > 0 ? 0.55 : 1) * (sand ? 0.4 : 1) * (planted ? 0 : 1);
    const acc = (h.onGround ? PHYS.accel : PHYS.airAccel) * (ice ? 0.3 : sand ? 0.6 : 1);
    if (h.turnLock > 0) h.turnLock--; // (the rogue's turn after its dash: rogueTurnBack)
    // a landed hit's recoil (startRecoil): only walking on toward the foe is held off; stepping back works as ever
    // (it runs on while nothing or forward is held, a swing's step forward too: holding back takes over)
    if (h.recoilT > 0 && (!move || move === h.face)) { h.recoilT--; h.vx = (h.recoilV * (h.recoilT + 1)) / RECOIL_FRAMES; }
    else if (move && !h.duck) {
      if (h.recoilT > 0) h.recoilT = 0; // stepping back (or away): the hero's own move takes over
      const v = h.vx * move; // speed along the input direction
      if (v < maxSp) h.vx = move * Math.min(maxSp, v + acc);
      else h.vx = move * Math.max(maxSp, v - (ice ? 0.04 : 0.3)); // bleed off extra speed (after a dash/knockback)
      if ((h.atkT === 0 || h.cls === 'ranger' || h.cls === 'wizard') && !(h.turnLock > 0 && move === -h.face)) { if (!h.blocking || h.face === 0) h.face = move; }
    } else {
      if (move && h.duck) h.face = move;
      const fr = h.onGround ? (ice ? 0.04 : PHYS.friction) : PHYS.friction * 0.5;
      h.vx = Math.abs(h.vx) <= fr ? 0 : h.vx - Math.sign(h.vx) * fr;
    }
  }

  // ---- jumping
  if (jumpPressed && !dropped) h.jumpBuf = PHYS.buffer;
  if (!dropped && h.jumpBuf > 0 && (h.onGround || h.coyote > 0) && h.dropT === 0) {
    h.vy = -PHYS.jumpV * heroFx().jump * (sand ? 0.85 : 1) * (h.slowT > 0 ? 0.9 : 1); h.onGround = false; h.onMover = null; h.coyote = 0; h.jumpBuf = 0;
    h.sinkT = 0; h.takeoffT = TAKEOFF_SQUAT; // drawn squatting for a moment as it leaves the ground (no delay)
    Sound.sfx('jump');
    puff(h.x + h.w / 2, h.y + h.h, 4, sand ? '#e8c880' : '#e8e0d0', 1.2, 0.4);
  } else if (!dropped && jumpPressed && h.cls === 'rogue' && h.airJumps > 0 && !h.onGround && h.coyote === 0) {
    // shadow flip: the rogue's mid-air second jump, 0.35 s of invulnerability (SPEC 7.6) once a second (FLIP_SAFE_CD)
    h.vy = -PHYS.dblJumpV; h.airJumps--; h.flipT = h.flipLen = 21; h.flipDir = 1; h.jumpBuf = 0;
    const safe = h.flipCd === 0;
    if (safe) { h.evadeT = Math.max(h.evadeT, FLIP_SAFE); h.flipCd = FLIP_SAFE_CD; }
    Sound.sfx(safe ? 'shadowflip' : 'jump');
    if (!safe) puff(h.x + h.w / 2, h.y + h.h, 4, '#e8e0d0', 1.2, 0.3);
    else for (let i = 0; i < 10; i++) G.particles.push({ x: h.x + h.w / 2 + (Math.random() - 0.5) * 12, y: h.y + 4 + Math.random() * 14, vx: (Math.random() - 0.5) * 1.2, vy: (Math.random() - 0.5) * 0.8, life: 22 + Math.random() * 10, max: 32, c: i % 3 ? '#4a4458' : '#8a84a0', s: 2 + (i % 2), g: -0.01 });
  } else if (!dropped && jumpPressed && h.airJumps > 0 && !h.onGround && h.coyote === 0) {
    // an extra jump in the air (Swift gear, back slot: 57-gear.js)
    h.vy = -PHYS.dblJumpV; h.airJumps--; h.jumpBuf = 0;
    Sound.sfx('jump');
    puff(h.x + h.w / 2, h.y + h.h, 6, '#c8ecff', 1.6, 0.2);
  }
  // variable jump height (not after a bounce). Letting go keeps only JUMP_CUT of the rise (user request 2026-12-19: was
  // 2.4; a lower short hop makes up-attacks in the air easier to land). A full jump is unchanged.
  // (the monk's dragon palm rises on its own: the cut used to clip its hop to almost nothing)
  if (!jumpHeld && h.vy < -JUMP_CUT && h.backflip === 0 && h.pogoT === 0 && !(h.atkKind === 'upalm' && h.atkT > 0) && !h.juggle) h.vy = -JUMP_CUT;

  // ---- gravity / glide
  h.vy += grav;
  h.gliding = false;
  if (h.cls === 'wizard' && jumpHeld && h.vy > 0.7 && !h.onGround && h.backflip === 0) {
    h.vy = 0.7; h.gliding = true;
    if (h.animT % 6 === 0) G.particles.push({ x: h.x + h.w / 2 + (Math.random() - 0.5) * 10, y: h.y + h.h, vx: 0, vy: 0.3, life: 20, max: 20, c: '#7af8ff', s: 1, g: 0 });
  }
  h.vy = Math.min(h.vy, PHYS.maxFall * (G.spell ? PHYS.lowFall : 1));

  // ---- attacks / specials
  // the knight's Shield Drop (Signature gear, back slot): the down strike plunges until it lands, then shieldDrop
  if (h.cls === 'knight' && h.atkKind === 'dslash' && h.atkT > 0 && !h.onGround && heroFx().shieldDrop) { h.atkT = Math.max(h.atkT, 2); h.vy = Math.max(h.vy, 3.2); }
  // downward strikes end when the hero lands (the monk's dive lands with a thump)
  if (h.onGround && h.atkT > 0 && (h.atkKind === 'dslash' || h.atkKind === 'dstab' || h.atkKind === 'dive')) {
    if (h.atkKind === 'dive') { puff(h.x + h.w / 2, h.y + h.h, 8, '#e8e0d0', 2, 0.3); shake(2); }
    if (h.atkKind === 'dslash' && h.cls === 'knight' && heroFx().shieldDrop) shieldDrop(h); // Signature gear, back slot
    h.atkT = 0;
  }
  if (ctrl && !h.bare) handleAttack(h, inp);
  else if (h.bare && inp.pressed.attack && !(h.bareT > G.t)) { h.bareT = G.t + 90; floatText(h.x + h.w / 2, h.y - 10, 'NO WEAPON', '#d8d0ff'); }

  // ---- move + collide
  const wasGround = h.onGround;
  let ext = (G.windPush || 0) + (h.push || 0);
  h.push = 0;
  if (h.onMover && h.dropT === 0) { h.x += h.onMover.dx; }
  moveX(h, h.vx + ext);
  if (h.onMover && h.vy >= 0 && h.dropT === 0) {
    // stick to the moving platform
    const m = h.onMover;
    if (h.x + h.w > m.x && h.x < m.x + m.w && !m.sunk) { h.y = m.y - h.h; h.vy = 0; h.onGround = true; }
    else moveY(h, h.vy, true); // (it clears onMover; it needs it first, for the step off a pad: PAD_STEP)
  } else moveY(h, h.vy, true);

  if (!wasGround && !h.onGround) h.fallPeak = Math.max(h.fallPeak, h.vy);
  if (!wasGround && h.onGround) {
    if (h.fallPeak > 2.5) { puff(h.x + h.w / 2, h.y + h.h, 6, '#e8e0d0', 2.2, 0.5); Sound.sfx('land'); }
    // a landing squat, longer after a big fall (only drawn: nothing waits on it)
    if (h.fallPeak > 1) h.landT = h.fallPeak > 3.5 ? LAND_SQUAT_BIG : LAND_SQUAT;
    h.fallPeak = 0; h.airPalm = false; h.dived = false; h.juggle = false;
    if (h.backflip > 0 && h.backflip < h.flipLen - 4) h.backflip = 0;
    // landing from the ranger's flip: a moment of grace, so rolling into an enemy doesn't hurt at once
    if (h.flipGrace > 0 && h.backflip === 0) { h.evadeT = Math.max(h.evadeT, FLIP_LAND_GRACE); h.flipGrace = 0; }
  }
  // a flip that outlasts its spin (off a ledge, or from high in the air) stays untouchable until it lands
  if (h.flipGrace > 0 && !h.onGround && h.backflip === 0) h.evadeT = Math.max(h.evadeT, 1);
  if (h.onGround) { h.coyote = PHYS.coyote; h.airJumps = (h.cls === 'rogue' ? 1 : 0) + heroFx().airJump; }

  // quicksand: slow sink; jumping gets you out. Sinking all the way costs a heart (forgiving).
  if (h.onGround && hazardSurfaceAt(h) === 'sand') {
    h.sinkT++;
    if (h.animT % 8 === 0) puff(h.x + h.w / 2 + (Math.random() - 0.5) * 8, h.y + h.h, 1, '#d8b060', 0.6, 0.3);
    if (h.sinkT === 1) Sound.sfx('sand');
    if (h.sinkT > SINK_TIME) { h.sinkT = 0; hurtHero(1, h.x + h.w / 2 - h.face * 6, { blockable: false, by: HAZARD_INFO.quicksand }); h.vy = -4; }
  } else if (h.sinkT > 0) h.sinkT = Math.max(0, h.sinkT - 4);

  // running dust
  if (h.onGround && Math.abs(h.vx) > 1.2 && ++h.runDust % 10 === 0) puff(h.x + h.w / 2 - h.face * 4, h.y + h.h, 1, ice ? '#e0f0ff' : '#d8d0c0', 0.6, 0.3);

  return finishHero(h, inp);
}

function finishHero(h) {
  // evade visuals: afterimages so the timing of the invulnerable frames can be learned (SPEC 7.6)
  if (h.evadeT > 0 && h.dashT === 0 && h.animT % 3 === 0) {
    G.particles.push({ x: h.x + h.w / 2, y: h.y + 8, vx: 0, vy: 0, life: 12, max: 12, ghost: { cls: h.cls, pose: heroPose(h), face: h.face, tint: h.cls === 'rogue' ? 'smoke' : 'flash' }, gx: h.x, gy: h.y });
    if (h.cls === 'rogue') G.particles.push({ x: h.x + h.w / 2 + (Math.random() - 0.5) * 8, y: h.y + 10, vx: 0, vy: -0.2, life: 18, max: 18, c: '#5a5468', s: 2, g: 0 });
  }
  // remember safe ground (both feet on solid, level ground, not near a pit or a hazard)
  if (h.onGround && !h.onMover) {
    const fy = h.y + h.h + 2;
    const l = tileAtPx(h.x - 6, fy), r = tileAtPx(h.x + h.w + 6, fy);
    if (l === 1 && r === 1 && !hazardUnsafeAt(h.x + h.w / 2)) h.safe = { x: h.x + h.w / 2, y: h.y + h.h };
  }
  // fell into a pit
  if (h.y > WORLD_H + 24) pitFall();
  return h;
}

/* The flip volley aims (user report 2026-12-18: fired from high in the flip, the old level fan of three flew over
 * ground enemies; 3 of 15 arrows hit from a ground flip, 0 of 15 from an air flip). The three arrows fly side by
 * side at the nearest foe ahead (enemies and the boss, within VOLLEY_RANGE and a forward cone), so a hit is usually
 * all three. With no foe ahead they fan forward and down onto the ground a few tiles out. */
const VOLLEY_SPEED = 5.6, VOLLEY_RANGE = 210, VOLLEY_GAP = 3, VOLLEY_SPREAD = 0.008, VOLLEY_SPREAD_FREE = 0.2, VOLLEY_FREE_ANGLE = 0.35;

/** The angles to the foes ahead in reach, nearest first (enemies and the boss's parts). */
function volleyTargets(h, sx, sy) {
  const boxes = [];
  if (G.entry) for (const e of G.entry.rt.enemies) if (!e.dead && e.hp > 0) boxes.push(e);
  if (G.fight && G.fight.boss && G.fight.boss.state !== 'intro') for (const t of bossHittables(G.fight.boss)) boxes.push(t.box);
  const found = [];
  for (const b of boxes) {
    const fx = (b.x + b.w / 2 - sx) * h.face, ty = b.y + b.h / 2 - sy; // fx: distance ahead
    if (fx < 4 || fx > VOLLEY_RANGE || Math.abs(ty) > fx * 1.5 + 16) continue;
    found.push({ d: Math.hypot(fx, ty), a: Math.atan2(ty, fx) });
  }
  return found.sort((p, q) => p.d - q.d).map((t) => t.a);
}
function volleyTarget(h, sx, sy) { const t = volleyTargets(h, sx, sy); return t.length ? t[0] : null; }

function fireVolley(h) {
  const cx = h.x + h.w / 2, sx = cx + h.face * 8, sy = h.y + 7;
  Sound.sfx('volley');
  const aims = volleyTargets(h, sx, sy), aim = aims.length ? aims[0] : null;
  const a = aim == null ? VOLLEY_FREE_ANGLE : clamp(aim, -1.2, 1.2), spread = aim == null ? VOLLEY_SPREAD_FREE : VOLLEY_SPREAD;
  const shoot = (ang, ox, oy) => spawnProj({ friendly: true, kind: 'arrow', volley: true, x: sx + ox, y: sy + oy, vx: Math.cos(ang) * VOLLEY_SPEED * h.face, vy: Math.sin(ang) * VOLLEY_SPEED, dmg: 1, life: 40 });
  for (const k of [-1, 0, 1]) shoot(a + k * spread, -Math.sin(a) * k * VOLLEY_GAP * h.face, Math.cos(a) * k * VOLLEY_GAP);
  // the ranger's Signature body adds a 4th arrow, fanned out: at the next foe ahead, or wide of the volley with none,
  // so it helps against a group but rarely adds to one boss (user decision 2026-12-20: at 3 + 1 on one target, the
  // 4th arrow took the Lich from 14 s to 10 s)
  if (heroFx().volleyN === 4) shoot(aims.length > 1 ? clamp(aims[1], -1.2, 1.2) : a + (a > 0.6 ? -VOLLEY_FAN : VOLLEY_FAN), 0, 0);
}
const VOLLEY_FAN = 0.45; // the lone 4th arrow's angle off the volley (radians), when there's no second foe

/** The ranger's Eagle Eye (Signature back): an arrow turns a little each frame toward the nearest foe ahead of it
 *  (within SEEK_RANGE and a forward cone), keeping its speed. */
const SEEK_RANGE = 140;
function seekTurn(p) {
  const cx = p.x + p.w / 2, cy = p.y + p.h / 2, sp = Math.hypot(p.vx, p.vy) || 1, ux = p.vx / sp, uy = p.vy / sp;
  let best = null, bd = Infinity;
  for (const t of hittables()) {
    if (!t.enemy && !t.boss) continue;
    if (p.hitRefs && p.hitRefs.has(t.ref)) continue;
    const tx = t.box.x + t.box.w / 2 - cx, ty = t.box.y + t.box.h / 2 - cy, d = Math.hypot(tx, ty);
    if (d > SEEK_RANGE || d < 1 || (tx * ux + ty * uy) / d < 0.5) continue; // ahead, within 60 degrees
    if (d < bd) { bd = d; best = Math.atan2(ty, tx); }
  }
  if (best == null) return;
  let cur = Math.atan2(p.vy, p.vx), dd = best - cur;
  while (dd > Math.PI) dd -= Math.PI * 2;
  while (dd < -Math.PI) dd += Math.PI * 2;
  cur += clamp(dd, -p.seek, p.seek);
  p.vx = Math.cos(cur) * sp; p.vy = Math.sin(cur) * sp;
}

/** The wizard's Arc (Signature back): a fireball's hit jumps to the nearest other enemy within ARC_R, for 1. */
const ARC_R = 48;
function arcJump(from) {
  const fx = from.box.x + from.box.w / 2, fy = from.box.y + from.box.h / 2;
  let best = null, bd = ARC_R;
  for (const t of hittables()) {
    if (!t.enemy || t.ref === from.ref || t.enemy.dead) continue;
    const d = Math.hypot(t.box.x + t.box.w / 2 - fx, t.box.y + t.box.h / 2 - fy);
    if (d <= bd) { bd = d; best = t; }
  }
  if (!best) return;
  const tx = best.box.x + best.box.w / 2, ty = best.box.y + best.box.h / 2;
  best.hit(heroDmg(1), Math.sign(tx - fx) || 1, 1.5, false, {});
  for (let i = 0; i <= 8; i++) { // a crackling line between them
    const k = i / 8;
    G.particles.push({ x: lerp(fx, tx, k) + (Math.random() - 0.5) * 4, y: lerp(fy, ty, k) + (Math.random() - 0.5) * 4, vx: 0, vy: 0, life: 10, max: 10, c: i % 2 ? '#c8f0ff' : '#7af8ff', s: 2, g: 0 });
  }
  sparks(tx, ty, 6, ['#ffffff', '#7af8ff'], 1.8);
}

/**
 * The rogue's dagger throw: its charged move since 2026-12-22 (hold attack, let go; it was the special). It flies flat
 * at mid-body height with a box as tall as the fireball's reach, so it hits short enemies (slimes, mimics) as reliably
 * as the wizard's fireball, and pierces: on through every enemy in its path, hitting each once (2026-12-18). Aimed up,
 * it flies up and forward (DAGGER_UP_ANGLE): the rogue's own answer to foes overhead (2026-12-22). The Signature
 * knives throw two: one above the other, or fanned a little apart going up. Recharges in ROGUE_THROW_CD.
 */
function rogueThrow(h, aim) {
  const cx = h.x + h.w / 2, twin = heroFx().twinDagger;
  h.throwUp = aim === 'up'; // (the pose's)
  h.throwCd = ROGUE_THROW_CD; h.atkT = h.atkLen = 10; h.atkKind = 'throw'; Sound.sfx('throw');
  const dagger = (x, y, vx, vy) => spawnProj({ friendly: true, kind: 'dagger', x, y, w: 9, h: 10, vx, vy, dmg: 1, life: 56, spin: true, pierce: true });
  if (aim === 'up') {
    for (const a of twin ? [DAGGER_UP_ANGLE - DAGGER_TWIN_FAN, DAGGER_UP_ANGLE + DAGGER_TWIN_FAN] : [DAGGER_UP_ANGLE]) dagger(cx + h.face * 4, h.y + 2, Math.cos(a) * DAGGER_SPEED * h.face, -Math.sin(a) * DAGGER_SPEED);
  } else for (const dy of twin ? [3, 14] : [9]) dagger(cx + h.face * 6, h.y + dy, DAGGER_SPEED * h.face, 0);
}

/* The knight's charged stab (charge attacks step 3, 2026-12-22): a thrust straight ahead, 3 damage and a heavy shove;
 * reach where the slash is wide; the knight stands still to charge it; it always goes level.
 * Since 2026-12-22 (user report: hit areas and animations should match; the stab "does not seem to make sense": its hit
 * area reached 32 px past the body while the frame showed ~10 px of blade) it's a lunge: after a 4-frame wind-up the
 * knight drives forward (KNIGHT_LUNGE_V px a frame for KNIGHT_LUNGE_LEN frames, ~14 px) with the sword straight out, and
 * the hit area is the blade itself, KNIGHT_STAB_BLADE px past the body, moving with the knight: about the old reach. */
const KNIGHT_STAB_BLADE = 20, KNIGHT_LUNGE_V = 3, KNIGHT_LUNGE_LEN = 5, KNIGHT_STAB_DMG = 3, KNIGHT_STAB_KB = 5;
function knightStab(h) {
  h.atkT = h.atkLen = 18; h.atkKind = 'cstab'; h.atkCd = 22; h.hitIds = new Set(); h.combo = 0; Sound.sfx('sword');
}

/* The wizard's great fireball (charge attacks step 3, 2026-12-22): bigger (16 px), faster (4.2 px a frame), 3 damage, a
 * burst GREAT_FIRE_BURST times as wide, and where it bursts over the ground it leaves a fire patch that burns what stands
 * in it for 1 every FIRE_PATCH_TICK frames for FIRE_PATCH_LIFE frames. Aimed up or down like the plain fireball. */
const GREAT_FIRE_SPEED = 4.2, GREAT_FIRE_DMG = 3, GREAT_FIRE_SIZE = 16, GREAT_FIRE_BURST = 1.6;
const FIRE_PATCH_W = 28, FIRE_PATCH_LIFE = 90, FIRE_PATCH_TICK = 30, FIRE_PATCH_REACH = 64;
function greatFireball(h, aim) {
  const cx = h.x + h.w / 2, s = GREAT_FIRE_SIZE;
  h.atkT = h.atkLen = 16; h.atkCd = 32; Sound.sfx('fireball'); Sound.sfx('flame');
  const base = { friendly: true, kind: 'fire', big: true, w: s, h: s, dmg: GREAT_FIRE_DMG, life: 80, light: true };
  if (aim === 'up' || aim === 'down') {
    const up = aim === 'up';
    h.atkKind = up ? 'ucast' : 'dcast';
    spawnProj(Object.assign(base, { vert: true, x: cx + h.face * 4, y: up ? h.y - 9 : h.y + h.h + 8, vx: 0, vy: up ? -GREAT_FIRE_SPEED : GREAT_FIRE_SPEED }));
    if (!up) recoil(h);
  } else {
    h.atkKind = 'gcast'; // (not 'cast': that one's look goes by its place in the string)
    spawnProj(Object.assign(base, { x: cx + h.face * 12, y: h.y + 7, vx: GREAT_FIRE_SPEED * h.face, vy: 0 }));
  }
}
/* The ranger's stagger arrow (charge attacks step 4, 2026-12-22): an aimed heavy shot, faster (8 px a frame, the arrow
 * 6), 2 damage, piercing, that staggers what it hits: a short stun (STAGGER_STUN) and a big shove. A Gatekeeper hit on
 * its shield takes no damage but has the shield knocked aside for STAGGER_KEEPER frames ("OPEN!"), like the knight's
 * charge: the ranger's own answer to it. Aimed up or down like the arrow. Elites shrug off the stun (stunEnemy). */
const STAGGER_ARROW_SPEED = 8, STAGGER_ARROW_DMG = 2, STAGGER_STUN = 20, STAGGER_KEEPER = 54, STAGGER_KB = 4;
// a perfect release (PERFECT_WINDOW): 3 damage and twice the stun, with a white streak and a gold "PERFECT!"
const PERFECT_ARROW_DMG = 3, PERFECT_STUN = 40;
function staggerArrow(h, aim, perfect) {
  const cx = h.x + h.w / 2;
  h.combo = 3; h.comboT = 0; // (it looks like the string's heavy shot, and the next press starts a new string)
  h.atkT = h.atkLen = 14; h.atkCd = 26; Sound.sfx('arrow'); Sound.sfx('fwip');
  if (perfect) { Sound.sfx('chargeReady'); floatText(cx, h.y - 12, 'PERFECT!', PERFECT_GOLD, true); sparks(cx + h.face * 8, h.y + 9, 8, [PERFECT_GOLD, '#fff0a0'], 1.8); }
  const base = { friendly: true, kind: 'arrow', stagger: true, perfect: !!perfect, pierce: true, dmg: perfect ? PERFECT_ARROW_DMG : STAGGER_ARROW_DMG, life: 50 };
  if (aim === 'up' || aim === 'down') {
    const up = aim === 'up';
    h.atkKind = up ? 'ushoot' : 'dshoot';
    spawnProj(Object.assign(base, { x: cx + h.face * (up ? 5 : 3), y: up ? h.y - 4 : h.y + h.h + 4, w: 4, h: 12, vx: 0, vy: up ? -STAGGER_ARROW_SPEED : STAGGER_ARROW_SPEED }));
    if (!up) recoil(h);
  } else {
    h.atkKind = 'shoot';
    spawnProj(Object.assign(base, { x: cx + h.face * 8, y: h.y + 9, vx: STAGGER_ARROW_SPEED * h.face, vy: 0 }));
  }
}

/* The monk's counter stance (charge attacks step 5, 2026-12-22): hold attack until ready (0.5 s, the shortest after the
 * rogue's) and the monk is armed. The first hit that would land while armed, from either side, does no damage: the monk
 * turns to it and strikes a counter-palm (COUNTER_*: 3 damage, a big shove, a stun on what it hits, then a moment
 * untouchable) and the stance ends; arming again takes a fresh press. A shot the monk can punch back is sent back.
 * What a shield can't stop (quicksand, a crusher, a web) still lands. Letting go armed and unhit throws a plain palm
 * (PALM_*): 2 damage, a shove; up gives the rising palm, down in the air the dive. */
const COUNTER_DMG = 3, COUNTER_KB = 5, COUNTER_STUN = 40, COUNTER_INV = 24, COUNTER_REACH = 26, PALM_DMG = 2, PALM_KB = 3.5, PALM_REACH = 20;
function monkPalm(h, aim) {
  if (aim === 'up' || aim === 'down') { aimedAttack(h, aim); return; }
  h.combo = 0; h.atkT = h.atkLen = 14; h.atkKind = 'palm'; h.atkCd = 18; Sound.sfx('punch');
  h.vx = h.face * 1.0;
}
/* The monk's up attack, the dragon palm (user request 2026-12-22: "the monk's up attack just feels weak"; it was a
 * 2 px hop that the jump cut clipped, as narrow as the rogue's up-stab and active 6 frames). It springs about 2 tiles
 * up (DRAGON_RISE) palm first and hits all the way up (frames 1 to DRAGON_HIT_END) in a box DRAGON_SIDE px wider than
 * the body each side, 2 damage. In the air it lifts once per jump (DRAGON_AIR_RISE; h.airPalm resets on landing), so
 * it can't climb forever. */
const DRAGON_LEN = 22, DRAGON_CD = 26, DRAGON_RISE = 4.4, DRAGON_AIR_RISE = 3.2, DRAGON_HIT_END = 14, DRAGON_SIDE = 7;

/* The dragon palm is a launcher (user request 2026-12-22: "can we make the monk's uppercut be a combo start?"; the user
 * picked the launcher). A foe it hits is knocked straight up beside the rising monk and held there, stunned (harmless,
 * JUGGLE_STUN): a walker is thrown up at LAUNCH_VY (about the monk's own rise); a flier rises the same way (e.jugVy),
 * then hovers at the top until the stun ends. Heavy foes (the Gatekeeper, the mimic), elites and bosses aren't lifted.
 * Then X in the air is the air combo: jab, jab (each hit keeps the monk and the foe up a moment: JUGGLE_HOP, JUGGLE_FOE_VY)
 * and the third press is an axe kick that slams the foe down (AXE_*, 2 damage). Landing ends the juggle. */
const LAUNCH_VY = 4.6, JUGGLE_STUN = 45, JUGGLE_HOP = 1.6, JUGGLE_FOE_VY = 1.8, JUGGLE_WINDOW = 45, JUGGLE_NEXT = 12;
const AXE_LEN = 18, AXE_CD = 22, AXE_DMG = 2, AXE_SLAM_VY = 5, AXE_STUN = 30;
const LIFTABLE = new Set(['slime', 'bot', 'goblin', 'intern']); // walkers light enough to throw (not the keeper or the mimic)
function isFlier(e) { return !WALKERS.has(e.type) && e.type !== 'spider' && e.type !== 'warlock'; }
// once launched, a foe can't be launched again until it has been back on its feet, unstunned, for RELAUNCH_FREE frames
// (user report 2026-12-22: "what prevents monk players from spamming uppercut to extend the stun"; nothing did: up +
// attack over and over kept a slime, goblin or bot stunned 100% of 10 s, never free for more than a frame). The dragon
// palm still hits it meanwhile (2 damage and a shove), so the full launch, jab, jab, axe kick stays and the loop ends.
const RELAUNCH_FREE = 60;
/** The dragon palm lifts a foe: true if it went up (and the air combo is on). */
function launchFoe(e, h) {
  if (e.dead || e.elite) return false;
  if (e.launched && !(e.freeT >= RELAUNCH_FREE)) return false;
  e.launched = true;
  if (LIFTABLE.has(e.type)) { e.vy = -LAUNCH_VY; e.vx = h.face * 0.3; e.st = 0; }
  else if (isFlier(e)) { e.kvx = 0; e.kvy = 0; e.jugVy = -LAUNCH_VY; e.jugFloor = e.y; }
  else return false;
  stunEnemy(e, JUGGLE_STUN);
  return true;
}
/** An air jab in the juggle keeps the foe (and the monk) up. */
function juggleHit(e, h) {
  if (e.dead || !(e.stunT > 0)) return;
  if (LIFTABLE.has(e.type)) { e.vy = Math.min(e.vy, -JUGGLE_FOE_VY); e.vx = h.face * 0.3; }
  else if (isFlier(e)) { e.kvx = h.face * 0.2; e.jugVy = -JUGGLE_FOE_VY; }
  e.stunT = Math.max(e.stunT, 30);
}
/** The axe kick slams the foe down. */
function slamFoe(e, h) {
  if (e.dead) return;
  if (LIFTABLE.has(e.type)) { e.vy = AXE_SLAM_VY; e.vx = h.face * 0.5; }
  else if (isFlier(e)) { e.kvx = h.face * 0.3; e.kvy = 3; e.jugVy = undefined; }
  stunEnemy(e, AXE_STUN);
}

/** A hit lands on the armed monk: no damage, and it strikes back the way the player holds (h.aimHeld; user request
 *  2026-12-23: "give the monk the ability to choose direction of attack coming out of holding x. If I hold the up arrow
 *  key, I want him to upper cut out of that state"; the counter used to be the palm whatever was held): up, the rising
 *  uppercut, which launches as it always does; down in the air, the dive kick; else the counter-palm. Each does
 *  COUNTER_DMG and turns to whoever struck, so holding left or right to walk can't make it miss them. */
function monkCounter(h, fromX) {
  const cx = h.x + h.w / 2;
  h.face = fromX < cx ? -1 : 1;
  cancelCharge(h);
  // untouchable for a moment, by evadeT (as a dodge), not inv: inv blinks the sprite as if hurt and hid the palm
  h.evadeT = Math.max(h.evadeT, COUNTER_INV); h.flashT = 8;
  h.hitIds = new Set();
  if (h.aimHeld) { aimedAttack(h, h.aimHeld); h.counterHit = true; }
  else { h.combo = 0; h.atkT = h.atkLen = 16; h.atkKind = 'cpalm'; h.atkCd = 18; }
  Sound.sfx('block'); Sound.sfx('punch'); hitstop(5); shake(2);
  sparks(cx + h.face * 10, h.y + 10, 12, ['#ffffff', '#fff0a0', '#ffb060'], 2.4);
  floatText(cx, h.y - 12, 'COUNTER!', '#ffd060', true);
}

/** A great fireball's fire patch, on the first thing to stand on under (x, y) within FIRE_PATCH_REACH px: the ground, a
 *  platform or a moving one, which carries it (user report 2026-12-23: it only knew the ground, so a foe hit up on a
 *  platform burned the floor under it, or nothing). Shifted or cut short so it doesn't burn on past an edge. */
function firePatch(x, y) {
  let gy = Math.floor(y);
  for (let k = 0; k < TILE && tileAtPx(x, gy) !== 0; k++) gy--; // (burst inside a tile: up to its top)
  if (tileAtPx(x, gy) !== 0) return;
  const last = y + FIRE_PATCH_REACH;
  while (gy <= last && tileAtPx(x, gy) === 0) gy++;
  let on = null, top = gy;
  for (const m of activeMovers()) if (!m.sunk && x >= m.x && x <= m.x + m.w && m.y >= y - 4 && m.y < top) { on = m; top = m.y; }
  if (top > last) return;
  const edge = (s) => { let n = 0; while (n < FIRE_PATCH_W && (on ? x + s * (n + 1) >= on.x && x + s * (n + 1) <= on.x + on.w : tileAtPx(x + s * (n + 1), top + 1) !== 0 && tileAtPx(x + s * (n + 1), top - 1) === 0)) n++; return n; };
  const l = edge(-1), r = edge(1), half = FIRE_PATCH_W / 2;
  const a = Math.min(l, Math.max(half, FIRE_PATCH_W - r)), b = Math.min(r, FIRE_PATCH_W - a);
  spawnProj({ friendly: true, kind: 'firepatch', x: x + (b - a) / 2, y: top - 4, w: Math.max(8, a + b), h: 8, vx: 0, vy: 0, dmg: 1, life: FIRE_PATCH_LIFE, ghostly: true, pierce: true, on });
}

/** The rogue's Shadowstep (Signature back): special while a thrown dagger flies takes the rogue to it. */
function shadowstep(h) {
  const ds = G.projectiles.filter((p) => p.friendly && p.kind === 'dagger' && !p.dead);
  if (!ds.length) return false;
  const p = ds[0], tx0 = p.x + p.w / 2 - h.w / 2, ty0 = clamp(p.y + p.h / 2 - h.h / 2, -8, WORLD_H);
  // the spot: where the dagger is, else the hero's own height there, else a little higher (never into the ground),
  // backing off toward the hero until it's free
  let tx = tx0, ty = ty0, ok = false;
  const back = Math.sign(h.x - tx0) || -h.face;
  for (let k = 0; k < 16 && !ok; k++, tx += back * 4) {
    for (const y of [ty0, h.y, ty0 - 6, h.y - 8]) if (!boxSolid(tx, y, h.w, h.h)) { ty = y; ok = true; break; }
    if (ok) break;
  }
  if (!ok) return false;
  G.particles.push({ x: h.x + h.w / 2, y: h.y + 8, vx: 0, vy: 0, life: 18, max: 18, ghost: { cls: h.cls, pose: 'sp1', face: h.face, tint: 'flash' }, gx: h.x, gy: h.y });
  puff(h.x + h.w / 2, h.y + 9, 8, '#3a2a5a', 1.6, 0);
  h.x = tx; h.y = ty; h.vx = 0; h.vy = Math.min(h.vy, 0); h.onMover = null;
  h.evadeT = Math.max(h.evadeT, 14); h.airJumps = Math.max(h.airJumps, 1);
  for (const q of ds) q.dead = true;
  puff(h.x + h.w / 2, h.y + 9, 8, '#3a2a5a', 1.6, 0); sparks(h.x + h.w / 2, h.y + 9, 8, ['#b8a0ff', '#ffffff'], 1.6);
  Sound.sfx('blink');
  return true;
}

// the rogue's, wizard's and ranger's strings are only a look (heroPose): presses within STRING_GAP frames of the last
// one's recovery go on to its next hit, 1, 2, 3, then over again; the damage is the same
const STRING_GAP = 14;
/* The wizard's string (user reports 2026-12-22, in order: "Wizard just feels somewhat bland"; "The blandness of the
 * wizard can be adjusted through variation of shape, color, and effect"; "Fire Ice Fire doesn't make much sense";
 * "rotating between attacks does not give the same payoff as the knight or ranger"; "Ice + lightning shatter is a
 * strong idea. Fire just doesn't fit in as well"; then "Frost hits, then lightning hits that target vertically. Only
 * hits the target at the bottom of the bolt in a small aoe, then chains in a larger aoe"):
 *  1, a frost shard (pale blue, fast, straight, 1 damage): it chills the foe for CHILL_FRAMES (slowed, an ice crust);
 *  2, an ice lance (longer, deeper blue, a little slower, 2 damage; 1 left the bosses ~1.7x as long to beat): a chilled foe it hits is frozen solid for
 *     FREEZE_FRAMES (an ice block round it; a foe is held still and harmless, as stunned; a boss only shows it); one
 *     not chilled, it chills;
 *  3, lightning from the sky onto the foe the wizard's frost last hit (if it's still about, within LIGHTNING_REACH px),
 *     else the first foe along the wizard's facing line (where a shot would go), else the floor BOLT_MISS px ahead. It
 *     strikes BOLT_CALL frames after the cast, a crackle over the target meanwhile and, for the last BOLT_SHADOW, a
 *     dark purple shadow of the very bolt. Only its foot hurts: BOLT_DMG to everything within BOLT_AOE px of where it
 *     lands, stunning BOLT_STUN; then, if it struck a foe, it chains: an arc to every other foe within CHAIN_R px with
 *     no wall between, CHAIN_DMG each. A foe
 *     frozen solid, struck or chained, shatters: +SHATTER_DMG, a heavy hit, ice bursting off.
 * On one foe a string does 1, 2, 4. Fire left the string: the great fireball (the held attack) is still fire. It went
 * through a fireball first and a flame wave third, fire to soak then lightning to conduct, and a horizontal beam. */
const FROST_SPEED = 5, LANCE_SPEED = 4.2, CHILL_FRAMES = 90, FREEZE_FRAMES = 70;
// the frost shard's recovery (user report 2026-12-22: "Wizard seems quite slow"; every cast was 32 frames, and a goblin
// took 1.37 s, the slowest of the five)
const FROST_CD = 20;
// the ranger's arrow (user 2026-12-23: "we can decrease the ranger's attack speed slightly to increase weight of attacks";
// it was 26): the extra frames hold the follow-through and the next arrow on the string
const ARROW_CD = 30;
// the string's three shots: quick, quick, heavy (the same 90 frames in all, so the same 2 shots a second)
const ARROW_CDS = [27, 27, 36];
const LIGHTNING_REACH = 200, BOLT_CALL = 10, BOLT_LIFE = 12, BOLT_MISS = 56;
// (the shadow: 2 frames, then 3, "add 1 more frame to the lightning bolt shadow. I can't quite separate it from the
// bolt"; then 4 and darker)
const BOLT_SHADOW = 4;
const BOLT_DMG = 2, BOLT_STUN = 24, BOLT_AOE = 14, CHAIN_R = 48, CHAIN_DMG = 1, SHATTER_DMG = 2;
function chilled(o) { return !!o && G.t < (o.chillUntil || 0); }
function frozenSolid(o) { return !!o && G.t < (o.frozenUntil || 0); }
/** The frost shard or ice lance hit t: it chills, or the lance freezes a chilled foe solid. */
function frostHit(t, kind) {
  const o = t.enemy || t.boss, h = G.hero;
  if (!o || o.dead) return;
  if (h) { h.frostRef = t.ref; h.frostAt = G.t; } // (the lightning's target: lightningTarget)
  const fx = t.box.x + t.box.w / 2, fy = t.box.y + t.box.h / 2;
  if (frozenSolid(o)) return;
  if (kind === 'lance' && chilled(o)) {
    o.chillUntil = 0; o.frozenUntil = G.t + FREEZE_FRAMES;
    if (t.enemy) { t.enemy.slowT = 0; stunEnemy(t.enemy, FREEZE_FRAMES); }
    sparks(fx, fy, 12, ['#ffffff', '#bfe8ff', '#4a8ad8'], 2); Sound.sfx('crack');
    return;
  }
  o.chillUntil = G.t + CHILL_FRAMES;
  if (t.enemy) t.enemy.slowT = Math.max(t.enemy.slowT || 0, CHILL_FRAMES);
  sparks(fx, fy, 6, ['#ffffff', '#bfe8ff'], 1.6);
}
/** What the lightning strikes: the foe the frost last hit, else the first along the facing line, else nothing. */
function lightningTarget(h, cx) {
  const list = hittables();
  if (h.frostRef && G.t - (h.frostAt || 0) < 240) {
    const t = list.find((q) => q.ref === h.frostRef);
    if (t && Math.abs(t.box.x + t.box.w / 2 - cx) <= LIGHTNING_REACH) return t;
  }
  const y = h.y + 7;
  let best = null, bd = Infinity;
  for (const t of list) {
    const b = t.box, dx = (b.x + b.w / 2 - cx) * h.face;
    if (dx < 0 || dx > LIGHTNING_REACH || dx >= bd || b.y > y + AIM_BAND || b.y + b.h < y - AIM_BAND) continue;
    let clear = true;
    for (let s = 6; s < dx; s += 6) if (tileAtPx(cx + h.face * s, y) === 1) { clear = false; break; }
    if (clear) { bd = dx; best = t; }
  }
  return best;
}
function callLightning(h, cx) {
  const t = lightningTarget(h, cx);
  let tb;
  if (t) tb = { x: t.box.x, y: t.box.y, w: t.box.w, h: t.box.h };
  else {
    // a miss strikes the first floor (or platform) below the wizard's chest, BOLT_MISS px ahead, else level with its feet
    const x = cx + h.face * BOLT_MISS; let bot = h.y + h.h;
    if (tileAtPx(x, h.y + 4) === 0) for (let yy = h.y + 4; yy <= h.y + h.h + 64; yy++) if (tileAtPx(x, yy) !== 0) { bot = yy; break; }
    tb = { x: x - 5, y: bot - 16, w: 10, h: 16 };
  }
  // (a marker that follows the target and calls the bolt down when it runs out: boltCallStep; spawnProj takes the middle)
  spawnProj({ friendly: true, kind: 'boltcall', x: tb.x + tb.w / 2, y: tb.y - 6, vx: 0, vy: 0, dmg: 0, life: BOLT_CALL, ghostly: true, light: true, face: h.face, ref: t ? t.ref : null, tb, seed: G.t });
}
/* While the lightning is called the wizard raises its staff, then at STAFF_SLAM frames drives it into the ground (a
 * thud, dust and violet sparks at its foot, the gem crackling), and the bolt lands BOLT_CALL - STAFF_SLAM frames later
 * (user request 2026-12-22: "wizard's lightning seems to come out slow/delayed compared to the attack speed of the other
 * 2 attacks ... It's okay to be slower, but the player needs visual feedback that the spell is casting"). */
const STAFF_SLAM = 5;
function staffFx(p) {
  const h = G.hero;
  if (!h || h.cls !== 'wizard' || h.atkKind !== 'cast' || h.combo !== 3 || !(h.atkT > 0)) return;
  const el = BOLT_CALL - p.life, fx = h.x + h.w / 2 + h.face * 7, gy = h.y + h.h;
  if (el === STAFF_SLAM) {
    puff(fx, gy - 1, 6, '#b8a890', 1.4, 0.8); sparks(fx, gy - 2, 8, ['#ffffff', '#b08aff', '#fff07a'], 1.8);
    G.particles.push({ ring: true, x: fx, y: gy - 1, vx: 0, vy: 0, r: 2, vr: 1.6, life: 7, max: 7, c: '#b08aff' });
    Sound.sfx('dummy');
  }
  // raised, the gem flares (a growing ring round it, up and behind the head); planted, it crackles, sparks rising
  if (el < STAFF_SLAM && el % 2 === 0) G.particles.push({ ring: true, x: h.x + h.w / 2 + h.face * 4, y: h.y - 19, vx: 0, vy: 0, r: 1 + el * 0.6, vr: 0.5, life: 4, max: 4, c: el % 4 ? '#ffffff' : '#5af0f8' });
  if (p.t % 2 === 0) {
    const gx = el >= STAFF_SLAM ? fx : h.x + h.w / 2 + h.face * 4, gyy = el >= STAFF_SLAM ? h.y - 2 : h.y - 19;
    G.particles.push({ x: gx + (Math.random() - 0.5) * 4, y: gyy + (Math.random() - 0.5) * 4, vx: 0, vy: -0.3, life: 6, max: 6, c: Math.random() < 0.5 ? '#ffffff' : '#b08aff', s: 1, g: 0 });
  }
}
function boltCallStep(p) {
  staffFx(p);
  const t = p.ref != null ? hittables().find((q) => q.ref === p.ref) : null;
  if (t) { p.tb = { x: t.box.x, y: t.box.y, w: t.box.w, h: t.box.h }; p.x = t.box.x + t.box.w / 2 - p.w / 2; p.y = t.box.y - 6 - p.h / 2; }
  if (p.t % 2 === 0) G.particles.push({ x: p.x + p.w / 2 + (Math.random() - 0.5) * 8, y: p.y + p.h / 2 + (Math.random() - 0.5) * 4, vx: 0, vy: 0, life: 4, max: 4, c: Math.random() < 0.5 ? '#ffffff' : '#b08aff', s: 1, g: 0 });
  if (--p.life > 0) return;
  p.dead = true;
  strikeLightning(p);
}
/* The bolt lands: BOLT_DMG round its foot (BOLT_AOE), then it jumps from the foe it struck to every other within CHAIN_R.
 * It used to jump from bare floor too, 72 px, through walls, drawn as a few dots (user 2026-12-23: "the wizard's lightning
 * bolt will hit in 1 spot but damage an enemy far away from it"). */
/** No solid block between two points (px). */
function clearLine(ax, ay, bx, by) {
  const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 4);
  for (let i = 1; i < n; i++) if (tileAtPx(lerp(ax, bx, i / n), lerp(ay, by, i / n)) === 1) return false;
  return true;
}
function strikeLightning(p) {
  const b = p.tb, x = b.x + b.w / 2, top = b.y - 2, bot = b.y + b.h + 2, iy = b.y + b.h * 0.6;
  spawnProj({ friendly: true, kind: 'bolt', x, y: (top + bot) / 2, w: 10, h: bot - top, vx: 0, vy: 0, dmg: 0, life: BOLT_LIFE, ghostly: true, light: true, face: p.face, seed: p.seed });
  Sound.sfx('zap'); shake(1); G.lightning = Math.max(G.lightning || 0, 2); // (a flash of the screen)
  sparks(x, bot - 1, 10, ['#ffffff', '#fff07a', '#b08aff'], 2.4);
  G.particles.push({ ring: true, x, y: iy, vx: 0, vy: 0, r: 2, vr: 2, life: 6, max: 6, c: '#d8b8ff' });
  const box = { x: x - BOLT_AOE, y: b.y - 4, w: BOLT_AOE * 2, h: b.h + 8 }, struck = new Set();
  for (const t of hittables()) if (rectsOverlap(box, t.box) && zapHit(t, BOLT_DMG, x, 'medium')) struck.add(t.ref);
  if (!struck.size) return;
  for (const t of hittables()) {
    if (struck.has(t.ref)) continue;
    const tx = t.box.x + t.box.w / 2, ty = t.box.y + t.box.h / 2;
    if (Math.hypot(tx - x, ty - iy) > CHAIN_R) continue;
    if (!clearLine(x, iy, tx, ty) && !clearLine(x, b.y, tx, t.box.y)) continue; // (middles, or tops over a step)
    if (zapHit(t, CHAIN_DMG, x, 'light')) arcLine(x, iy, tx, ty);
  }
}
/* The wizard aimed up: a bolt out of the raised staff, straight up, through everything over it for SKY_BOLT_H px or to the
 * first solid block (platforms don't stop it). It hits as the string's lightning does (zapHit: the stun, and it shatters
 * a frozen foe) without the chain. The hit area is the drawn bolt's, SKY_BOLT_W wide, and starts at the wizard's head. */
const SKY_BOLT_AT = 2, SKY_BOLT_H = 120, SKY_BOLT_W = 20, SKY_GEM = 20;
function skyBolt(h) {
  const x = h.x + h.w / 2 + h.face * 4, foot = h.y - SKY_GEM;
  let top = foot;
  while (top > foot - SKY_BOLT_H && tileAtPx(x, top - 2) !== 1) top -= 2;
  spawnProj({ friendly: true, kind: 'bolt', sky: true, x, y: (top + foot) / 2, w: 10, h: Math.max(2, foot - top), vx: 0, vy: 0, dmg: 0, life: BOLT_LIFE, ghostly: true, light: true, face: h.face, seed: G.t });
  Sound.sfx('zap'); shake(1); G.lightning = Math.max(G.lightning || 0, 2);
  sparks(x, foot, 8, ['#ffffff', '#fff07a', '#b08aff'], 2);
  const box = { x: x - SKY_BOLT_W / 2, y: top, w: SKY_BOLT_W, h: h.y + 4 - top };
  for (const t of hittables()) if (rectsOverlap(box, t.box) && zapHit(t, BOLT_DMG, x, 'medium')) sparks(x, clamp(t.box.y + t.box.h / 2, top, foot), 6, ['#ffffff', '#fff07a', '#b08aff'], 2);
}
/** A lightning hit (the bolt's foot or its chain): it stuns, and shatters a foe frozen solid. */
function zapHit(t, dmg, fromX, tier) {
  const o = t.enemy || t.boss, shat = frozenSolid(o);
  const res = t.hit(heroDmg(dmg) + (shat ? SHATTER_DMG : 0), Math.sign(t.box.x + t.box.w / 2 - fromX) || 1, 0.5, false, { stun: BOLT_STUN, zap: true });
  if (res === false) return false;
  // a lightning hit uses up the frost on it, chilled or frozen; on a boss it was only a mark ("the mark is good for
  // bosses. It is consumed on lightning hit")
  if (o) { o.chillUntil = 0; if (t.enemy && !shat) t.enemy.slowT = 0; }
  if (shat) {
    o.frozenUntil = 0;
    const fx = t.box.x + t.box.w / 2, fy = t.box.y + t.box.h / 2;
    sparks(fx, fy, 10, ['#ffffff', '#bfe8ff', '#7ac8ff'], 3.4);
    iceShatter(t.box);
    Sound.sfx('shatter');
  }
  hitWeight(t, shat ? 'heavy' : tier);
  return true;
}
/* The ice block bursts (user, 2026-12-22, on the shatter: "the particles got lost under the flash"): a white flash
 * the block's shape for 4 frames, then ICE_CHUNKS large shards from across it, flung out and up, tumbling (a quarter
 * turn every few frames, kept to whole pixels), outlined dark so they read over the bolt's white and violet, bouncing
 * once off the floor and outlasting the bolt (chunk particles: updateParticles, drawParticles). */
const ICE_CHUNKS = 5;
const ICE_SHARDS = [ // pixel masks: X ice, H highlight
  ['..XX..', '.XHXX.', 'XHXXXX', 'XXXXX.', '.XXX..'],
  ['XXX.', 'HXXX', 'XXXX', '.XX.'],
  ['.XXX.', 'XHXXX', 'XXXX.', '.XX..', '..X..'],
];
function iceShatter(b) {
  G.particles.push({ flashBox: true, x: b.x - 2, y: b.y - 2, w: b.w + 4, h: b.h + 4, vx: 0, vy: 0, life: 4, max: 4 });
  const cx = b.x + b.w / 2;
  for (let i = 0; i < ICE_CHUNKS; i++) {
    const u = (i + 0.5) / ICE_CHUNKS, x = b.x + b.w * u, y = b.y + b.h * (0.3 + Math.random() * 0.5);
    const out = (x - cx) / Math.max(1, b.w / 2); // -1 at the left edge, 1 at the right
    G.particles.push({ chunk: ICE_SHARDS[i % ICE_SHARDS.length], x, y, vx: out * 2.2 + (Math.random() - 0.5) * 0.8, vy: -1.5 - Math.random() * 1.2,
      g: 0.2, rot: i, spin: (out >= 0 ? 1 : -1) * (3 + (i % 3)), life: 44, max: 44, bounced: false });
  }
}
/** The lightning's jump from one foe to the next: a jagged bolt lying on its side (drawParticles). */
function arcLine(ax, ay, bx, by) {
  G.particles.push({ zap: [bx - ax, by - ay], seed: G.t + ':' + Math.round(bx), x: ax, y: ay, vx: 0, vy: 0, g: 0, life: 14, max: 14 });
  sparks(bx, by, 6, ['#ffffff', '#fff07a', '#b08aff'], 1.8);
}
/** The bolt's jagged path (screen px) from the top of the screen down to (mx, by); it forks anew each `fork`. */
function boltPath(mx, by, seed, fork, top) { // (top: where it starts, else the top of the screen)
  const pts = [[mx, top == null ? Math.min(0, by - 40) : top]];
  for (let i = 1, py = pts[0][1]; py < by; i++) {
    py = Math.min(by, py + 7);
    const r = (hashStr(seed + ':' + i + ':' + fork) >>> 0) % 7;
    pts.push([py >= by ? mx : mx + r - 3, py]);
  }
  return pts;
}
/** Draws a bolt path wd px wide, colour(i) for segment i. */
function drawBoltPath(g, pts, wd, colour) {
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i], n = Math.max(1, by - ay);
    g.fillStyle = colour(i);
    for (let s = 0; s < n; s++) g.fillRect(Math.round(lerp(ax, bx, s / n)) - (wd >> 1), ay + s, wd, 1);
  }
}
/** Chilled and frozen foes show it: ice glinting on them (the string's setup, at a glance; drawSpellState too). */
function spellStateFx() {
  for (const t of hittables()) {
    const o = t.enemy || t.boss, b = t.box;
    if (!o) continue;
    const fr = frozenSolid(o);
    if ((fr || chilled(o)) && G.t % (fr ? 2 : 4) === 0) G.particles.push({ x: b.x + Math.random() * b.w, y: b.y + Math.random() * b.h, vx: 0, vy: 0, life: 10, max: 10, c: Math.random() < 0.5 ? '#ffffff' : '#bfe8ff', s: 1, g: 0 });
  }
}
/* The ranger's arrows build up in a foe (user requests 2026-12-22: the ranger's attacks "don't feel varied"; then "Enemies
 * should build up arrows until they burst at 3. Currently the ranger has a different animation for that burst arrow,
 * but the game won't know if it bursts until it hits"): every plain arrow that hits a foe sticks in it (shown as a
 * shaft), and the one that lands with QUILL_MAX already there bursts them, 1 damage each, each flashing white and
 * popping, its damage gold, with a medium hit's weight. They fall out QUILL_LIFE frames after the last one landed.
 * Nothing on the bow or the arrow says which one will burst: it's the foe that shows how many it has. */
const QUILL_MAX = 2, QUILL_LIFE = 150;
const QUILL_PERFECT_MUL = 2;
function quillHit(e, p, cx, cy) {
  if (e.dead) return;
  const vert = !p.vx && !!p.vy, dir = vert ? Math.sign(p.vy) : Math.sign(p.vx) || 1;
  const qs = (e.quills = e.quills || []);
  if (qs.length < QUILL_MAX) {
    const k = qs.length ? 3 : 0; // (the second sits a little apart from the first)
    qs.push(vert ? { vert, dir, dx: clamp(cx - e.x + k, 2, e.w - 2), dy: dir > 0 ? 2 : e.h - 2 } : { vert, dir, dx: dir > 0 ? 2 : e.w - 2, dy: clamp(cy - e.y - k, 2, e.h - 2) });
    e.quillT = G.t;
    return;
  }
  // a perfect power shot landing as the third arrow sets the burst off bigger, at QUILL_PERFECT_MUL the damage (user
  // request 2026-12-22: "Have ranger's perfectly charged power shot cause the 3 arrow burst to explode bigger with
  // double damage", "boost the burst as the 3rd arrow only"); the power shot sticks like an arrow as the first or second
  const boost = !!p.perfect, mul = boost ? QUILL_PERFECT_MUL : 1;
  for (const q of qs) {
    const qx = e.x + q.dx, qy = e.y + q.dy;
    puff(qx, qy, boost ? 10 : 5, '#ffffff', boost ? 2.6 : 1.6, 0.3); sparks(qx, qy, boost ? 16 : 8, ['#ffffff', '#ffe070', '#c8a060'], boost ? 3.4 : 2.2);
    if (boost) G.particles.push({ ring: true, x: qx, y: qy, vx: 0, vy: 0, r: 2, vr: 1.8, life: 9, max: 9, c: '#ffe070' });
  }
  if (boost) G.particles.push({ ring: true, x: e.x + e.w / 2, y: e.y + e.h / 2, vx: 0, vy: 0, r: 4, vr: 2.4, life: 11, max: 11, c: '#ffffff' });
  const n = qs.length; e.quills = [];
  enemyHit(e, heroDmg(1) * n * mul, vert ? 0 : dir, boost ? 1.5 : 0.5, false, { burst: true, big: boost });
  hitWeight({ enemy: e }, boost ? 'heavy' : 'medium');
  Sound.sfx(boost ? 'boom' : 'hit');
}
/* The movement specials (the monk's dash kick, the rogue's dash, the ranger's flip, the wizard's blink) cut into anything
 * the hero is doing: a swing, its recovery, the monk's missed punch (user request 2026-12-23: "monk's special should
 * interrupt the combo and be useable at all times. That should apply to all heroes with dashes or movement skills",
 * "cooldown still applies. mid swing and recovery"). The rest of the swing is dropped, with any press waiting behind it,
 * and the string starts over. The ranger's and wizard's shot has already gone, so its recovery runs on: cutting in
 * must not make them shoot faster. */
function cutString(h) { h.atkT = 0; h.atkKind = ''; h.combo = 0; h.comboT = 0; h.atkBuf = 0; h.relAtk = 0; h.recoilT = 0; }
/* The kick is untouchable KICK_SAFE frames after it ends, and touching a foe doesn't hurt until it is clear of it
 * (ROGUE_SLIP_MORE frames more at most), as after the rogue's hits (user request 2026-12-23: "the monk's kick should have
 * invulnerablity for a brief moment after the kick ends. If someone ends the kick inside an enemy, they always take a hit
 * without being able to do anything about it"; it was 2 frames). */
const KICK_LEN = 14, KICK_SAFE = 14;
function stringNext(h) { return h.comboT > 0 && h.combo < 3 ? h.combo + 1 : 1; }
// The monk has one dive kick a jump (h.dived: set as it bounces him off something, cleared as he lands; user 2026-12-23:
// "monk down attack in the air looks to be spammable", then "down spam for the monk is still happening" once it only
// waited 20 frames between bounces). It snapped him straight back down, so mashing hit every 15 frames for as long as he
// liked: 7.6 damage a second to the ground combo's 4.8, from safely overhead. After the bounce, down + attack is a punch.
function handleAttack(h, inp) {
  const cx = h.x + h.w / 2;
  if (h.relAtk > 0) h.relAtk--;
  if (inp.pressed.attack) h.atkBuf = h.atkCd + ATK_BUF; else if (h.atkBuf > 0) h.atkBuf--;
  const press = h.atkBuf > 0 || h.relAtk > 0;
  if (press && h.atkCd === 0 && h.dashT === 0 && h.backflip === 0 && h.chargeT === 0) {
    h.relAtk = 0; h.atkBuf = 0;
    h.hitIds = new Set();
    const aim = inp.held.up ? 'up' : inp.held.down && !h.onGround && !h.dived ? 'down' : '';
    if (aim) aimedAttack(h, aim);
    else switch (h.cls) {
      case 'knight': {
        // the three-swing combo (KNIGHT_COMBO): slash, sweep, overhead chop, hit or miss; a pause starts it over
        h.combo = h.comboT > 0 && h.combo < 3 ? h.combo + 1 : 1;
        const s = KNIGHT_COMBO[h.combo - 1];
        h.atkT = h.atkLen = s.len; h.atkKind = s.kind; h.atkCd = s.cd; h.comboT = s.cd + KNIGHT_COMBO_GAP; Sound.sfx('sword');
        swingStep(h); // (melee push: a step into the swing)
        break;
      }
      case 'ranger':
        h.combo = stringNext(h); h.atkT = h.atkLen = h.combo === 3 ? 18 : 15; h.atkKind = 'shoot'; h.atkCd = ARROW_CDS[h.combo - 1]; h.comboT = h.atkCd + STRING_GAP; Sound.sfx('arrow'); if (h.combo === 3) Sound.sfx('fwip'); // (ARROW_CDS)
        // (the second leaves from the low bow, unless on the move, where the bow stays up)
        spawnProj({ friendly: true, kind: 'arrow', x: cx + h.face * 8, y: h.y + (h.combo === 2 && h.onGround && Math.abs(h.vx) <= 0.3 ? 11 : 9), vx: 6 * h.face, vy: 0, dmg: 1, life: 42, quill: true, third: h.combo === 3 }); // (quill: it sticks in what it hits: quillHit)
        break;
      case 'rogue': h.combo = stringNext(h); h.atkT = h.atkLen = 10; h.atkKind = 'stab'; h.atkCd = 11; h.comboT = 11 + STRING_GAP; Sound.sfx('dagger'); break;
      case 'wizard':
        // the string: frost shard, ice lance, lightning (FROST_SPEED: the notes there)
        // (the frost shard, a quick weak opener, recovers in FROST_CD; the lance and the lightning in 32)
        h.combo = stringNext(h); h.atkT = h.atkLen = 14; h.atkKind = 'cast'; h.atkCd = h.combo === 1 ? FROST_CD : 32; h.comboT = h.atkCd + STRING_GAP;
        if (h.combo === 1) { Sound.sfx('fwip'); spawnProj({ friendly: true, kind: 'frost', x: cx + h.face * 10, y: h.y + 7, vx: FROST_SPEED * h.face, vy: 0, dmg: 1, life: 40 }); }
        else if (h.combo === 2) { Sound.sfx('whoosh'); spawnProj({ friendly: true, kind: 'lance', x: cx + h.face * 12, y: h.y + 7, vx: LANCE_SPEED * h.face, vy: 0, dmg: 2, life: 48 }); }
        else { Sound.sfx('crackle'); callLightning(h, cx); }
        break;
      case 'monk':
        // the combo only builds while punches connect: a punch that hit nothing starts it over (user decision
        // 2026-12-18, so mashing at the air never reaches the 2-damage finisher)
        h.combo = h.comboT > 0 && h.combo < 3 && h.punchLanded ? h.combo + 1 : 1;
        if (h.combo === 2 && heroFx().quickFinish) h.combo = 3; // Signature gi: the finisher after one landed jab
        h.punchLanded = false;
        h.atkT = h.atkLen = h.combo === 3 ? 16 : 11; h.atkKind = 'punch' + h.combo;
        h.atkCd = h.combo === 3 ? 22 : 8; h.comboT = 30; Sound.sfx('punch');
        // Flurry (Signature sash): the finisher is three blows, a jab, a jab and the uppercut (1, 1, 2)
        if (h.combo === 3 && heroFx().flurry) { h.atkKind = 'flurry'; h.atkT = h.atkLen = 22; h.atkCd = 28; }
        // (the flurry hops on its uppercut; uppHop: the uppercut thrown from the ground still pushes, meleeHit)
        h.uppHop = h.combo === 3 && h.onGround && h.atkKind !== 'flurry';
        if (h.uppHop) h.vy = -2;
        swingStep(h); // (melee push: a step into the punch)
        // in the air combo after the dragon palm, the third press is the axe kick (slamFoe)
        if (h.combo === 3 && h.juggle && !h.onGround) { h.atkKind = 'axe'; h.atkT = h.atkLen = AXE_LEN; h.atkCd = AXE_CD; h.juggle = false; Sound.sfx('dash'); }
        break;
      default: break;
    }
  }
  // the rogue's Shadowstep: while a thrown dagger flies, special goes to it (instead of throwing another)
  if (inp.pressed.special && h.cls === 'rogue' && heroFx().shadowstep && h.backflip === 0 && shadowstep(h)) inp.pressed.special = false;
  if (inp.pressed.special && h.spCd === 0 && h.backflip === 0) { // (it cuts any swing short: cutString)
    switch (h.cls) {
      case 'ranger':
        h.spCd = specialCd('ranger'); cutString(h);
        {
          // flip volley (SPEC 7.6): leap toward the held direction (backward when nothing is held),
          // invulnerable, and fire the volley the way the hero faces at the top of the flip. On the
          // ground a high leap of ~3 tiles; in the air a quicker, flatter flip-dash (user request 2026-12-18).
          // Untouchable for the whole flip and FLIP_LAND_GRACE frames after it lands.
          const held = (inp.held.right ? 1 : 0) - (inp.held.left ? 1 : 0);
          const dir = held || -h.face;
          const ground = h.onGround || h.coyote > 0;
          const len = ground ? 28 : 24;
          h.backflip = h.flipT = h.flipLen = len; h.flipDir = dir === h.face ? 1 : -1; h.volleyAt = ground ? 13 : 10;
          h.flipVx = dir * (ground ? 1.75 : 2.1);
          h.vy = ground ? -4.2 : Math.min(h.vy, -2.4);
          h.vx = h.flipVx; h.onGround = false; h.onMover = null; h.coyote = 0; h.jumpBuf = 0; h.dropT = 0;
          h.evadeT = Math.max(h.evadeT, len);
          h.flipGrace = len + 40; // the landing grace applies if it lands within 40 frames of the flip ending
          Sound.sfx('backflip');
          puff(cx, ground ? h.y + h.h : h.y + h.h / 2, 6, '#e8e0d0', 1.6, ground ? 0.5 : 0);
        }
        break;
      case 'rogue': {
        // the dash-through stab (ROGUE_DASH_*): toward the held direction, else the way it faces
        const held = (inp.held.right ? 1 : 0) - (inp.held.left ? 1 : 0);
        if (held) h.face = held;
        h.spCd = specialCd('rogue'); h.dashT = ROGUE_DASH_LEN; h.evadeT = Math.max(h.evadeT, ROGUE_DASH_EVADE);
        cutString(h); h.hitIds = new Set(); Sound.sfx('shadowflip');
        // (the slip from the start, not only from its first hit: a dash that stopped just as it reached a foe hadn't hit it
        // yet, and was hurt 5 frames later)
        h.slipT = Math.max(h.slipT, ROGUE_DASH_LEN + ROGUE_SLIP); h.slipMore = ROGUE_SLIP_MORE;
        puff(cx, h.y + h.h / 2, 6, '#3a2a5a', 1.4, 0);
        break;
      }
      case 'wizard': blink(h); break;
      case 'monk': {
        // toward the held direction, as the rogue's: mid-swing the monk can't turn, and an escape would have gone forward
        const held = (inp.held.right ? 1 : 0) - (inp.held.left ? 1 : 0);
        if (held) h.face = held;
        cutString(h); h.atkCd = Math.min(h.atkCd, KICK_LEN); // (ready to punch as the kick ends)
        h.spCd = specialCd('monk'); h.dashT = KICK_LEN; h.evadeT = Math.max(h.evadeT, KICK_LEN + KICK_SAFE); h.hitIds = new Set(); Sound.sfx('dash');
        h.slipT = Math.max(h.slipT, KICK_LEN + KICK_SAFE); h.slipMore = ROGUE_SLIP_MORE;
        break;
      }
      default: break;
    }
  }
  // melee hit windows
  if (h.atkT > 0) {
    const el = h.atkLen - h.atkT; // frames elapsed
    if (h.atkKind === 'slash' && el >= 5 && el <= 12) {
      meleeHit(h.face > 0 ? { x: h.x + h.w - 2, y: h.y - 8, w: 26, h: 28 } : { x: h.x - 24, y: h.y - 8, w: 26, h: 28 }, 2, 3.2, true);
    } else if (h.atkKind === 'slash2' && el >= 2 && el <= 7) {
      // the knight's sweep (user reports 2026-12-22: the backhand looked like fencing, a spin slash wasn't wanted, "it
      // needs to feel unique though"): a quick, light cut flat across the front, as tall as the slash. It reaches as
      // far as the slash, BACKHAND_REACH past the body (the backhand's 22 from mid-body missed goblins and interns
      // after the slash's bigger push).
      meleeHit({ x: h.face > 0 ? h.x + h.w / 2 : h.x - BACKHAND_REACH, y: h.y - 8, w: BACKHAND_REACH + h.w / 2, h: 28 }, 1, 1.6, false); // (the sweep's crescent: flat at the waist, rising at the front to chest height; at the waist only, it missed bats, wisps and the floating Lich, 16.9 s on average, not 14.6)
    } else if (h.atkKind === 'chop' && el >= 8 && el <= 13) {
      // the overhead chop: the sword comes down from over the head onto the front, heavy. Its hit area is the drawn arc's
      // front half (user request 2026-12-22: "3rd knight attack should have a taller hitbox based on the slash"; it was
      // 34 px tall and reached past the arc): from over the helmet (the arc's top) down
      // to the flash on the ground in front, and out to the arc's far edge, CHOP_REACH px from the hero's middle
      const cx = h.x + h.w / 2;
      meleeHit({ x: h.face > 0 ? cx - 3 : cx - CHOP_REACH, y: h.y - CHOP_ARC_R - 1, w: CHOP_REACH + 3, h: h.h + CHOP_ARC_R + 4 }, 3, 4, true);
      if (el === 8) { h.vx = h.face * 1.0; shake(2); } // (shake was 1: the finisher lands harder)
      if (el === 10 && h.onGround) puff(cx + h.face * (CHOP_ARC_R - 6), h.y + h.h - 1, 6, '#d8ccb0', 1.8, 0.6); // (the blade meets the ground: dust)
    } else if (h.atkKind === 'cstab' && el >= 4 && el <= 9) {
      // the knight's charged stab: the lunge drives the knight forward; the hit area is the blade (KNIGHT_STAB_*)
      if (el < 4 + KNIGHT_LUNGE_LEN) h.vx = h.face * KNIGHT_LUNGE_V;
      // (+ h.vx: the knight moves after this, so the blade is drawn where the knight is about to be)
      meleeHit({ x: (h.face > 0 ? h.x + h.w - 2 : h.x - KNIGHT_STAB_BLADE) + h.vx, y: h.y + 3, w: KNIGHT_STAB_BLADE + 2, h: 10 }, KNIGHT_STAB_DMG, KNIGHT_STAB_KB, true);
    } else if (h.atkKind === 'stab' && el >= 2 && el <= 6) {
      // the rogue's swing: a small arc from chest height down and out to the side, so it also catches enemies at
      // the rogue's feet (user request 2026-12-18). Reach 18 px (10% longer than the old 16 px stab).
      meleeHit(rogueStabBox(h), 1, ROGUE_KB, false); // (from mid-body: it hits a foe the rogue overlaps)
    } else if (h.atkKind.startsWith('punch') && el >= 2 && el <= 6) {
      const upper = h.atkKind === 'punch3';
      const box = upper ? { x: h.face > 0 ? h.x + h.w - 4 : h.x - 12, y: h.y - 10, w: 16, h: 24 } : { x: h.face > 0 ? h.x + h.w / 2 : h.x - MONK_JAB_REACH, y: h.y + 3, w: MONK_JAB_REACH + h.w / 2, h: 10 };
      if (meleeHit(box, upper ? MONK_FINISHER_DMG : 1, upper ? 3.5 : 1.2, upper)) h.punchLanded = true;
    } else if (h.atkKind === 'flurry') {
      // three blows, each its own hit: forward jabs at 2-4 and 8-10, the uppercut at 14-17
      if (el === 8 || el === 14) h.hitIds = new Set();
      const fwd = { x: h.face > 0 ? h.x + h.w / 2 : h.x - MONK_JAB_REACH, y: h.y + 3, w: MONK_JAB_REACH + h.w / 2, h: 10 };
      if (el >= 2 && el <= 4) { if (meleeHit(fwd, 1, 1.0, false)) h.punchLanded = true; }
      else if (el >= 8 && el <= 10) { if (meleeHit(fwd, 1, 1.0, false)) h.punchLanded = true; }
      else if (el >= 14 && el <= 17) { if (meleeHit({ x: h.face > 0 ? h.x + h.w - 4 : h.x - 12, y: h.y - 10, w: 16, h: 24 }, 2, 3.5, true)) h.punchLanded = true; if (el === 14) { Sound.sfx('punch'); if (h.onGround) h.vy = -2; } }
      if (el === 8) Sound.sfx('punch');
    } else if (h.atkKind.startsWith('punch') && el === 7 && !h.punchLanded) {
      // the punch whiffed: endlag. He stays overextended, then pulls back; no punch or aimed strike
      // until it ends (about a third of a second from the start of the missed punch)
      h.atkCd = Math.max(h.atkCd, MONK_WHIFF_CD - 7);
      h.atkKind = 'whiff'; h.atkT = h.atkLen = MONK_WHIFF_CD - 7;
      puff(h.x + h.w / 2 + h.face * 16, h.y + 8, 2, '#d8d0c8', 0.8, 0.3);
    } else if (h.atkKind === 'ubolt') {
      if (el === SKY_BOLT_AT) skyBolt(h);
    } else if (h.atkKind === 'uslash' && el >= 2 && el <= 11) {
      // the arc sweeps from behind, over the helmet, to the front: it also catches what the hop rises past
      meleeHit({ x: h.x - 11, y: h.y - 24, w: h.w + 22, h: 36 }, 2, 2.4, true);
    } else if (h.atkKind === 'ustab' && el >= 1 && el <= 6) {
      meleeHit({ x: h.x - 4 + h.face * 3, y: h.y - 28, w: h.w + 8, h: 36 }, 1, ROGUE_KB, false);
    } else if (h.atkKind === 'cpalm' && el >= 1 && el <= 6) {
      // the monk's counter-palm: a heavy open palm straight out, body high (COUNTER_*)
      meleeHit({ x: h.face > 0 ? h.x + h.w - 2 : h.x - COUNTER_REACH, y: h.y - 2, w: COUNTER_REACH + 2, h: h.h + 2 }, COUNTER_DMG, COUNTER_KB, true);
    } else if (h.atkKind === 'palm' && el >= 2 && el <= 6) {
      meleeHit({ x: h.face > 0 ? h.x + h.w - 2 : h.x - PALM_REACH, y: h.y + 2, w: PALM_REACH + 2, h: 14 }, PALM_DMG, PALM_KB, true);
    } else if (h.atkKind === 'axe' && el >= 4 && el <= 10) {
      // the axe kick: the heel comes down in front, from over the head to below the feet
      meleeHit({ x: h.face > 0 ? h.x + h.w / 2 : h.x - 20, y: h.y - 10, w: 20 + h.w / 2, h: h.h + 20 }, AXE_DMG, 1, true);
      if (el === 4) { h.vy = Math.max(h.vy, 1.5); shake(2); }
    } else if (h.atkKind === 'upalm' && el >= 1 && el <= DRAGON_HIT_END) {
      // the dragon palm hits all the way up, wider than the body (each foe once)
      // (from over the head down to the feet: a launcher has to catch a slime or a bat beside the monk as it springs)
      meleeHit({ x: h.x - DRAGON_SIDE + h.face * 2, y: h.y - 24, w: h.w + DRAGON_SIDE * 2, h: h.h + 26 }, h.counterHit ? COUNTER_DMG : 2, 3.5, true);
      if (el % 2 === 0) G.particles.push({ x: h.x + h.w / 2 + (Math.random() - 0.5) * 8, y: h.y + h.h - 2, vx: 0, vy: 0.3, life: 12, max: 12, c: el % 4 ? '#ffd060' : '#fff0a0', s: 2, g: 0 });
    } else if (h.atkKind === 'dslash' && el >= 3 && !h.onGround) {
      if (meleeHit({ x: h.x - 4, y: h.y + h.h - 4, w: h.w + 8, h: 19 }, 2, 1.5, true)) pogo(h);
    } else if (h.atkKind === 'dstab' && el >= 2 && !h.onGround) {
      if (meleeHit({ x: h.x - 2, y: h.y + h.h - 4, w: h.w + 4, h: 18 }, 1, 1.2, false)) pogo(h);
    } else if (h.atkKind === 'dive' && el >= 1 && !h.onGround) {
      if (meleeHit({ x: h.x - 3, y: h.y + h.h - 6, w: h.w + 6, h: 14 }, h.counterHit ? COUNTER_DMG : 2, 2, true)) pogo(h);
    }
  }
}

/**
 * Up + attack strikes upward (on the ground too, though the up arrow also jumps); Down + attack in mid-air
 * strikes downward and bounces off whatever it hits (user request 2026-12-18). Ranged classes shoot straight
 * up or down; a downward shot kicks the hero up a little. Down + Jump still drops through platforms.
 */
function aimedAttack(h, aim) {
  const cx = h.x + h.w / 2, up = aim === 'up';
  h.counterHit = false; // (monkCounter sets it: the counter's damage and stun)
  switch (h.cls) {
    case 'knight': h.combo = 0; h.atkT = h.atkLen = up ? 18 : 24; h.atkKind = up ? 'uslash' : 'dslash'; h.atkCd = up ? 24 : 20; Sound.sfx('sword'); break;
    case 'rogue': h.atkT = h.atkLen = up ? 10 : 18; h.atkKind = up ? 'ustab' : 'dstab'; h.atkCd = 11; Sound.sfx('dagger'); break;
    case 'monk':
      // the dragon palm (DRAGON_*): springs up palm first, hitting all the way up
      if (up) {
        h.combo = 0; h.atkT = h.atkLen = DRAGON_LEN; h.atkKind = 'upalm'; h.atkCd = DRAGON_CD; Sound.sfx('punch'); Sound.sfx('dash');
        if (h.onGround || h.coyote > 0) { h.vy = -DRAGON_RISE; h.onGround = false; h.onMover = null; h.coyote = 0; h.takeoffT = TAKEOFF_SQUAT; puff(h.x + h.w / 2, h.y + h.h, 5, '#e8e0d0', 1.4, 0.4); }
        else if (!h.airPalm) { h.vy = Math.min(h.vy, -DRAGON_AIR_RISE); h.airPalm = true; }
      }
      else { h.atkT = h.atkLen = 30; h.atkKind = 'dive'; h.atkCd = 18; h.vy = Math.max(h.vy, 4.2); h.vx = h.face * 1.2; Sound.sfx('dash'); }
      break;
    case 'ranger':
      h.atkT = h.atkLen = 12; h.atkKind = up ? 'ushoot' : 'dshoot'; h.atkCd = ARROW_CD; Sound.sfx('arrow');
      // from where the sprite holds the arrow (a little in front of centre)
      spawnProj({ friendly: true, kind: 'arrow', x: cx + h.face * (up ? 5 : 3), y: up ? h.y - 4 : h.y + h.h + 4, w: 4, h: 10, vx: 0, vy: up ? -6 : 6, dmg: 1, life: 42, quill: true });
      if (!up) recoil(h);
      break;
    case 'wizard':
      // up, lightning out of the staff (skyBolt, on frame SKY_BOLT_AT); down, an ice lance: the string's own magic, fire
      // being the great fireball's (user 2026-12-23: "does it make sense for the wizard's up attack to be a fireball?")
      h.atkT = h.atkLen = 14; h.atkKind = up ? 'ubolt' : 'dlance'; h.atkCd = 32;
      if (!up) {
        Sound.sfx('fwip');
        spawnProj({ friendly: true, kind: 'lance', vert: true, x: cx + h.face * 4, y: h.y + h.h + 6, w: 5, h: 13, vx: 0, vy: LANCE_SPEED, dmg: 2, life: 64, light: true, face: h.face });
        recoil(h);
      }
      break;
    default: break;
  }
}

/** A downward shot pushes the hero up a little (slows a fall; can't hover). */
function recoil(h) { if (!h.onGround) { h.vy = Math.min(h.vy, -2.2); h.pogoT = 6; } }

/** A downward strike connected: bounce off it. */
function pogo(h) {
  if (h.cls === 'knight' && h.atkKind === 'dslash' && heroFx().shieldDrop) shieldDrop(h); // a Shield Drop onto a foe shakes the rest too
  h.vy = -4.8; h.pogoT = 14; h.coyote = 0; h.onGround = false;
  if (h.cls === 'rogue') h.airJumps = Math.max(h.airJumps, 1); // the shadow flip comes back
  if (h.cls === 'monk') h.dived = true;
  h.atkT = 0; h.atkCd = Math.min(h.atkCd, 6); // chain bounces
  Sound.sfx('land');
  puff(h.x + h.w / 2, h.y + h.h + 2, 5, '#ffffff', 1.4, 0.2);
}

function blink(h) {
  const dist = 56;
  let tx = h.x + dist * h.face;
  // back off until the destination is free
  let ok = false;
  for (let k = 0; k < 14; k++) {
    if (!boxSolid(tx, h.y, h.w, h.h)) { ok = true; break; }
    tx -= 4 * h.face;
  }
  if (!ok || Math.abs(tx - h.x) < 8) { Sound.sfx('clink'); h.spCd = 10; return; }
  if (heroFx().blinkBurst) { fireBurst(h.x + h.w / 2, h.y + h.h / 2, null); sparks(h.x + h.w / 2, h.y + 9, 8, ['#ffa030', '#ff5a1a', '#fff0a0'], 2); } // Signature gloves
  // afterimage + sparkle burst where the wizard was, and where it lands
  G.particles.push({ x: h.x + h.w / 2, y: h.y + 8, vx: 0, vy: 0, life: 20, max: 20, ghost: { cls: h.cls, pose: 'sp1', face: h.face, tint: 'flash' }, gx: h.x, gy: h.y });
  sparks(h.x + h.w / 2, h.y + 9, 8, ['#7af8ff', '#b8a0ff', '#ffffff'], 1.4);
  for (let i = 0; i < 8; i++) {
    const t = i / 7;
    G.particles.push({ x: lerp(h.x, tx, t) + h.w / 2, y: h.y + 4 + Math.random() * 12, vx: 0, vy: -0.3, life: 20 + i, max: 28, c: i % 2 ? '#7af8ff' : '#b8a0ff', s: 2, g: 0 });
  }
  h.x = tx; h.vy = Math.min(h.vy, 0); h.blinkT = 12; h.evadeT = Math.max(h.evadeT, 12);
  sparks(h.x + h.w / 2, h.y + 9, 8, ['#7af8ff', '#b8a0ff', '#ffffff'], 1.4);
  cutString(h);
  h.spCd = specialCd('wizard'); h.atkT = h.atkLen = 12; h.atkKind = 'blink';
  Sound.sfx('blink');
}

/** The monk's Signature wraps: a landed punch stuns for a moment, at most once a second per enemy (so the combo
 *  can't pin it: DESIGN-RULES 2.3). */
function punchStun(h, t) {
  const n = heroFx().punchStun, e = t.enemy;
  if (h.cls === 'monk' && (h.atkKind === 'cpalm' || (h.counterHit && (h.atkKind === 'upalm' || h.atkKind === 'dive'))) && e) return COUNTER_STUN;
  if (!n || h.cls !== 'monk' || !e || !(h.atkKind.startsWith('punch') || h.atkKind === 'flurry')) return 0;
  if (e.punchStunAt != null && e.t - e.punchStunAt < 60) return 0;
  e.punchStunAt = e.t;
  return n;
}

/** Apply a melee hitbox to every hittable thing (each once per swing). */
/* Melee recoil (user report 2026-12-22: "it's too hard for the monk and rogue to do up close damage without taking
 * damage from collision"): a hit shoves the foe back about 1 px a frame, but the hero walks at about 2, so holding
 * forward through a combo walked the hero into what it had just hit. As in Hollow Knight, a forward hit that lands on
 * the ground now pushes the hero back a step (MELEE_RECOIL[cls] px a frame, against the held direction; about 7 px
 * for the knight). The rogue has none: its hit lets it slip through the foe instead (ROGUE_SLIP), so it can backstab. */
// (the monk's jabs push it back less, MONK_JAB_RECOIL: the full recoil pushed it out of reach, so the next jab whiffed)
const MELEE_RECOIL = { knight: 2.2, monk: 1.8 }, MONK_JAB_RECOIL = 1.0;
// The recoil holds for RECOIL_FRAMES frames, easing off, whatever is held (user report 2026-12-22: holding toward a foe
// while attacking walked the hero into it: the one-frame push was undone by the held direction within 2-3 frames, so
// the knight, monk and rogue lost a heart or two every 5 s against a slime, goblin or bot, and the knight's damage on a
// slime fell from 13 to 2). About 10 px for the knight, 8 for the monk's finisher, 4.5 for its jabs. As in Hollow Knight.
const RECOIL_FRAMES = 8;
// (a negative speed is a step forward: swingStep)
function startRecoil(h, speed) { h.recoilV = -h.face * speed; h.recoilT = RECOIL_FRAMES; h.vx = h.recoilV; }
/* Melee push, beat 'em up style (user decisions 2026-12-22: "melee attacks should move the character forward and knock
 * the enemy back", then "move more towards dead cells beat 'em up style" in place of a sweet-spot distance; it replaces
 * the knight's recoil off close hits, and the hero's recoil off any foe that moves). For the knight and the monk on the
 * ground, the hero and the foe travel forward together through a combo:
 * - every swing steps the hero forward (SWING_STEP: ~4 px for the knight, ~3 for the monk over 8 frames), unless a foe
 *   is already within STEP_CLEAR px in front, or a direction is held (the hero's own move takes over);
 * - every hit slides the foe a fixed SHOVE px (e.shove, over ~10 frames; a wall stops it), a little more than the step,
 *   and a finisher (FINISHERS) FINISH_SHOVE, out of reach, to end the string;
 * - a foe that doesn't move (a Gatekeeper's shield took the hit) bounces the hero back instead (MELEE_RECOIL).
 * The rogue keeps its slip through the foe (ROGUE_SLIP); bosses and the monk's air combo aren't pushed. */
// (user report 2026-12-22: "beat em up push is almost nonexistent": a hit moved a foe 0-17 px, a jab ~5, as the foe
// walked straight back in while it was pushed; now it can't for SHOVE_HOLD frames, and the step and push are bigger:
// the knight was 0.9 a frame and 8 px, the monk 0.7 and 6, the finishers 24 and 20)
// (a bigger, faster push, 18 and 10 px, the chop 48, 40% a frame, held 20, was tried on 2026-12-22 and rolled back the
// same day: it was asked for while the training room's dummies weren't pushed at all, a bug, shoveStep)
const SWING_STEP = { knight: 1.8, monk: 1.4 }, STEP_CLEAR = 6, SHOVE_HOLD = 16;
// (the finishers pushed 36 and 30 px: "It makes following up difficult", user report 2026-12-22)
const SHOVE = { knight: 14, monk: 8 }, FINISH_SHOVE = { knight: 26, monk: 22 }, SHOVE_RATE = 0.25;
const SHOVE_KINDS = new Set(['slash', 'slash2', 'chop', 'punch1', 'punch2', 'punch3', 'flurry', 'palm', 'cpalm']);
const FINISHERS = new Set(['chop', 'punch3', 'palm', 'cpalm']);
/** The gap from the hero's front to a foe's near side (negative: the foe overlaps the hero, or is behind it). */
function gapAhead(h, e) { return h.face > 0 ? e.x - (h.x + h.w) : h.x - (e.x + e.w); }
function swingStep(h) {
  if (!h.onGround || !SWING_STEP[h.cls] || !G.entry) return;
  const near = (e) => !e.dead && gapAhead(h, e) < STEP_CLEAR && gapAhead(h, e) > -(e.w + h.w) && e.y < h.y + h.h && e.y + e.h > h.y;
  if (G.entry.rt.enemies.some(near)) return;
  // (nor into a boss, which isn't pushed: the knight's steps walked it into the Lich)
  const b = G.fight && G.fight.boss;
  if (b && !b.dead && (b.heads ? b.heads.some((p) => p.alive && near(p)) : near(b))) return;
  startRecoil(h, -SWING_STEP[h.cls]);
}
/** A melee hit slides a foe back (shoveFoe), SHOVE_RATE of what's left each frame; a wall stops it. (Also the training
 *  room's dummies: user report 2026-12-22, they never moved, as the push replaced the knockback they slid under.) */
function shoveStep(e) {
  if (!e.shove) return;
  const s = Math.abs(e.shove) < 0.5 ? e.shove : e.shove * SHOVE_RATE, sx0 = e.x;
  // (a wall stopping it pushes the hero back instead, as a cornered fighter does: the knight ended up inside a slime)
  if (isFlier(e)) e.x += s;
  else if (moveX(e, s)) { const h = G.hero; if (h && h.onGround && h.recoilT === 0 && gapAhead(h, e) < STEP_CLEAR + 4 && Math.sign(e.shove) === h.face) startRecoil(h, MELEE_RECOIL[h.cls] || 1.8); e.shove = 0; }
  e.shoveMoved = e.x - sx0;
  if (e.shove) { e.shove -= s; if (Math.abs(e.shove) < 0.05) e.shove = 0; }
}
function shoveFoe(e, h) {
  // (away from the hero, whichever side it's on)
  const dir = Math.sign(e.x + e.w / 2 - (h.x + h.w / 2)) || h.face;
  e.shove = dir * (FINISHERS.has(h.atkKind) ? FINISH_SHOVE[h.cls] : SHOVE[h.cls]);
  e.shoveT = SHOVE_HOLD; e.shoveDir = dir; // (it can't walk back in meanwhile: updateEnemy)
  if (isFlier(e)) e.kvx = 0; else e.vx = 0; // (the shove replaces the hit's own knockback)
}
// the heavy finishers plant the hero's feet until the swing ends (the knight's chop, 26 frames, let the hero walk a
// tile into the foe while it recovered; the monk's uppercut likewise), and so does the monk's missed jab ('whiff': a
// jab thrown just out of reach missed, and its 13-frame recovery walked the monk into the foe, 5-9 hearts every 15 s)
const PLANTED_KINDS = new Set(['chop', 'punch3', 'whiff']);
// the monk's jab reaches MONK_JAB_REACH px past its body (was 15; the rogue's swing 18, the knight's 24)
const MONK_JAB_REACH = 18; // (its box, and the rogue's swing, start mid-body, so they hit a foe the hero overlaps)
const RECOIL_KINDS = new Set(['slash', 'slash2', 'chop', 'punch3', 'flurry', 'palm', 'cpalm']);
/* The knight's three-swing combo (user decision 2026-12-22: "The knight should have a 3 swing combo regardless of if it
 * hits or not. The monk's combo can be stronger but require more skill"). Each press within KNIGHT_COMBO_GAP frames of
 * the last swing's recovery moves on: slash (2), sweep (1, quick; the backhand until 2026-12-22), overhead chop (3, heavy, a long recovery); a
 * pause starts it over. 6 damage in 62 frames, ~5.8 a second, hit or miss (the single slash was 2 every 24, 5 a second);
 * the monk's combo, 1 + 1 + 2 in 38 frames (~6.3 a second), only builds while every punch lands. */
const KNIGHT_COMBO = [
  { kind: 'slash', len: 18, cd: 18 },
  { kind: 'slash2', len: 12, cd: 14 }, // (the sweep; the backhand until 2026-12-22)
  { kind: 'chop', len: 26, cd: 30 },
];
const KNIGHT_COMBO_GAP = 16;
/* Hit weight (user requests 2026-12-22: after research into attack animation, the knight's string paused 3, 2 and 7
 * frames, the chop shaking the screen, and the struck foe shook; then "hits should feel weighty across the board with
 * bigger hits hitting harder"). Every hero hit has a tier: the game pauses (hitstop) for its frames, the struck foe
 * shakes side to side through the pause (drawEnemy), and the bigger ones shake the screen. Street Fighter V scales its
 * pauses alike (8, 12 and 15 for light, medium and heavy, at a slower pace). A small pause is skipped within
 * HITSTOP_GAP frames of the last (hitstop), so a volley or a flurry doesn't stutter. Each tier: [pause, screen shake]. */
const HIT_TIERS = { quick: [2, 0], light: [3, 0], medium: [4, 1], heavy: [7, 2] };
/** A melee hit's tier: the strings' finishers, the charged and special blows are heavy; the openers light. */
function meleeTier(h, heavy) {
  switch (h.atkKind) {
    case 'slash2': return 'quick'; // the knight's sweep
    case 'slash': case 'uslash': case 'dslash': case 'punch1': case 'punch2': case 'ustab': case 'dstab': return 'light';
    case 'stab': return h.combo === 3 ? 'medium' : 'light'; // the rogue's third cut, the lunge
    case 'upalm': case 'dive': return h.counterHit ? 'heavy' : 'medium';
    case 'palm': return 'medium';
    case 'chop': case 'cstab': case 'punch3': case 'cpalm': case 'axe': return 'heavy';
    case 'flurry': return h.atkLen - h.atkT >= 14 ? 'heavy' : 'light'; // its jabs, then its uppercut
    default: return heavy ? 'medium' : 'light';
  }
}
/** A shot's tier: the ranger's arrows quick (its third in a row, and a stagger arrow, more), the perfect arrow and the
 *  great fireball heavy, the fireball light (the third in a row more); a fire patch's burn ticks have none. */
function shotTier(p) {
  if (p.kind === 'firepatch') return null;
  if (p.kind === 'fire') return p.big ? 'heavy' : p.third ? 'medium' : 'light'; // (the third of a string, as the others')
  if (p.kind === 'frost' || p.kind === 'lance') return 'light'; // (the wizard's; its lightning: zapHit)
  if (p.perfect) return 'heavy';
  if (p.stagger) return 'medium';
  return p.third ? 'light' : 'quick';
}
function hitWeight(t, tier) {
  if (!tier) return;
  const [stop, screen] = HIT_TIERS[tier];
  hitstop(stop); if (screen) shake(screen);
  if (t && t.enemy && G.stopAt === G.t) { t.enemy.shookAt = G.t; t.enemy.shookLen = G.hitstop; } // (the pause ran: hitstop)
}
const BACKHAND_REACH = 24; // the second hit's reach past the body, as the slash's
const CHOP_REACH = 31, CHOP_ARC_R = 27; // (the chop's arc, 70-render.js: radius CHOP_ARC_R from the hero's middle, 3 px thick, plus a pixel; a 23 px arc and a 27 px reach, the first try, slowed the knight's Lich fights: 5 of 8 over 17 s)
// the monk's combo finisher (the uppercut) does 3 (was 2), so the combo that needs every punch to land stays ahead of
// the knight's that doesn't: measured on a dummy, freeze frames included, the knight 4.8 a second, the monk 4.9 at 2
const MONK_FINISHER_DMG = 3;
function meleeHit(box, dmg, kb, heavy) {
  const h = G.hero;
  let landed = false, bounced = false; // (bounced: a foe hit didn't move, so the hero recoils: shoveFoe)
  if (G.debugBoxes) G.debugBoxes = G.debugBoxes.filter((b) => G.t - b.t <= 6), G.debugBoxes.push({ x: box.x, y: box.y, w: box.w, h: box.h, t: G.t, kind: h.atkKind || (h.dashT > 0 ? 'dash' : '') }); // (dev: the hit-area audit)
  // enemy shots (user request 2026-12-18): the rogue's blade breaks them, the monk's punches deflect them, the knight's
  // sword passes through. Touching one counts as a hit, so a down strike bounces off it.
  let any = h.cls === 'rogue' ? breakShots(box) > 0 : h.cls === 'monk' ? deflectShots(box, h.face) > 0 : false;
  for (const t of hittables()) {
    if (h.hitIds.has(t.ref)) continue;
    if (!rectsOverlap(box, t.box)) continue;
    h.hitIds.add(t.ref);
    // backstab: the rogue's forward swing at an enemy that faces away does double damage, once in BACKSTAB_CD on that foe
    const back = h.cls === 'rogue' && h.atkKind === 'stab' && backstabOpen(t, h);
    const hp0 = t.enemy ? t.enemy.hp : 0;
    const res = t.hit(heroDmg(dmg) * (back ? heroFx().backstabMul || BACKSTAB_MUL : 1), h.face, kb, heavy, { melee: true, back, fromAbove: h.y + h.h <= t.box.y + 6, stun: h.chargeT > 0 ? chargeStun(h) : punchStun(h, t) });
    if (res !== false) {
      any = true; if (t.enemy) landed = true; // (a boss gives no recoil: it pushed the knight off bosses it should stay on)
      // melee push (shoveFoe): the foe slides back a step, or, if the hit didn't land on it (a shield), the
      // hero bounces back
      // (the monk's uppercut hops it off the ground before it lands, so it counts as on the ground: it never pushed,
      // the foe got only the hit's own knockback, 13-23 px, and walked back; user report 2026-12-22)
      if (t.enemy && (h.onGround || (h.atkKind === 'punch3' && h.uppHop)) && SHOVE[h.cls] && SHOVE_KINDS.has(h.atkKind) && t.enemy.jugVy === undefined) {
        if (t.enemy.hp < hp0 && !t.enemy.dead) shoveFoe(t.enemy, h);
        else if (t.enemy.hp >= hp0) bounced = true;
      }
      // the monk's launcher and air combo (launchFoe, juggleHit, slamFoe)
      if (t.enemy && h.cls === 'monk') {
        if (h.atkKind === 'upalm') {
          if (launchFoe(t.enemy, h)) { h.juggle = true; h.combo = 0; h.punchLanded = true; h.comboT = JUGGLE_WINDOW; h.atkCd = Math.min(h.atkCd, JUGGLE_NEXT); }
        } else if (h.juggle && !h.onGround && (h.atkKind === 'punch1' || h.atkKind === 'punch2')) { juggleHit(t.enemy, h); h.vy = Math.min(h.vy, -JUGGLE_HOP); }
        else if (h.atkKind === 'axe') slamFoe(t.enemy, h);
      }
      if (back) { t.enemy.backAt = G.t; Sound.sfx('kill'); } // (its damage shows red: enemyHit)
      // hit and run: slip past for a moment. Bosses too (user report 2026-12-18: the Panel Hydra was nearly
      // impossible for the rogue, whose short swing has to touch a head to hit it)
      if (h.cls === 'rogue') { h.slipT = heroFx().slipLen || ROGUE_SLIP; h.slipMore = ROGUE_SLIP_MORE; }
      const sx = clamp(h.face > 0 ? box.x + box.w - 4 : box.x + 4, t.box.x, t.box.x + t.box.w);
      sparks(sx, box.y + box.h / 2, heavy ? 8 : 5);
      hitWeight(t, back ? 'heavy' : meleeTier(h, heavy)); // (the pause, the foe's shake, the screen's: HIT_TIERS)
    }
  }
  if (bounced && h.onGround && MELEE_RECOIL[h.cls]) {
    if (RECOIL_KINDS.has(h.atkKind)) startRecoil(h, MELEE_RECOIL[h.cls]);
    else if (h.atkKind === 'punch1' || h.atkKind === 'punch2') startRecoil(h, MONK_JAB_RECOIL);
  }
  return any;
}

/** Which charging stance a class holds (20-heroes.js HERO_POSES charge*). */
function chargePose(cls) { return cls === 'wizard' || cls === 'rogue' ? 'wcharge' : cls === 'ranger' ? 'rcharge' : 'charge'; }

/** The pose to draw: heroPoseBase's, or while the ranger or wizard shoots on the move, the same on the walk's legs. */
function heroPose(h) {
  const p = heroPoseBase(h);
  if (!h.onGround || Math.abs(h.vx) <= 0.3 || !MOVING_SHOTS[h.cls] || !MOVING_SHOTS[h.cls].includes(p)) return p;
  return p + '_r' + (Math.floor(h.stride / RUN_STEP_PX) % RUN_FRAMES);
}
function heroPoseBase(h) {
  if (h.dead > 0) return 'hurt';
  if (h.hurtT > 8 || h.stagger > 0) return 'hurt';
  if (h.dashT > 0) return h.cls === 'rogue' ? 'atk1' : 'kick';
  if (h.chargeT > 0) return h.cls === 'knight' ? 'krush' : 'sp0';
  if (h.backflip > 0) return 'flip0';
  if (h.blocking) return 'sp0';
  if (h.atkT > 0) {
    const el = h.atkLen - h.atkT;
    switch (h.atkKind) {
      // the combo strings (20-heroes.js, HERO_POSES bhand0..rreach): each hit its own poses, each ending where the
      // next starts. h.combo is the hit's place in the string (the rogue, wizard and ranger count it here for the look
      // only: STRING_GAP)
      // (the knight's: wound back, one smear frame over the top, the cut, held with the plume swung forward, the
      // follow-through low; ksmear1, katkhold)
      case 'slash': return el < 4 ? 'atk0' : el === 4 ? 'ksmear1' : el <= 7 ? 'atk1' : el <= 11 ? 'katkhold' : 'bhand0';
      // the sweep: drawn back past the hip, cut flat across the front at the waist (the plume streaming back), held a
      // moment, then over the shoulder for the chop
      case 'slash2': return el < 2 ? 'hsweep0' : el <= 5 ? 'hsweep1' : el <= 7 ? 'hsweep1h' : 'bhand2';
      case 'chop': return el < 7 ? 'uatk' : el === 7 ? 'ksmear2' : el < 10 ? 'atk1' : 'chop1'; // overhead, a smear down the front, brought down, the blade at the ground
      case 'shoot': { const s = h.combo === 2 ? '2' : h.combo === 3 ? '3' : ''; if (el < 3) return 'rsnap' + s; if (el < (s === '3' ? 11 : 9)) return 'rloose' + s; return 'rreach'; } // the string snaps, follow-through, a hand to the quiver (then rnock, below: RANGER_SHOT)
      case 'volley': return el < 5 ? 'atk0' : 'sp1';
      case 'stab': return h.combo === 2 ? (el < 2 ? 'rcut0' : 'rcut1') : h.combo === 3 ? (el < 2 ? 'atk0' : 'rlunge') : el < 1 ? 'rwind' : 'atk1';
      case 'cstab': return el < 4 ? 'charge0' : 'lunge'; // coiled, then driven out
      case 'throw': return (el < 3 ? 'rfling' : 'rflung') + (h.throwUp ? 'u' : ''); // the arm flung out, empty: the dagger leaves on frame 0
      // (the wizard's: the staff thrusts as the shard leaves it, then drops low; whips up as the lance leaves; is raised and
      // driven down. The shots leave on frame 0, and the staff used to thrust at frame 5, after they had gone)
      case 'cast': return h.combo === 2 ? (el < 2 ? 'atk1' : 'wsweep') : h.combo === 3 ? (el < STAFF_SLAM ? 'wraise' : 'wslam') : el < 9 ? 'atk1' : 'wtwirl';
      case 'blink': return 'sp1';
      case 'punch1': return el < 2 ? 'mchamber' : 'mjab';
      case 'palm': case 'cpalm': return el < (h.atkKind === 'palm' ? 2 : 1) ? 'mchamber' : 'mpalm'; // (out as it starts to hit)
      case 'whiff': return el < 6 ? 'mjab' : 'mchamber'; // overextended, then pulling back
      case 'punch2': return el < 2 ? 'mjab' : 'punch2'; // the lead hand still out, then the cross
      case 'punch3': return el < 2 ? 'squat' : 'upper'; // a crouch, then up (it hits from frame 2)
      case 'flurry': return el < 6 ? 'mjab' : el < 12 ? 'punch2' : el < 14 ? 'squat' : 'upper'; // jab, jab, uppercut
      case 'uslash': return el < 2 ? 'atk0' : el === 2 ? 'ksmear1' : 'kup'; // wound back, a smear over the helmet, held high in front
      case 'ustab': return el < 1 ? 'rup0' : el < 7 ? 'rup1' : 'rcut0'; // sunk, driven up on the toes, the arm easing
      case 'ushoot': return el < 3 ? 'bup0' : 'bup1'; // (loosed on frame 0: the string's snap, then follow-through, no arrow on it)
      case 'ubolt': return el < SKY_BOLT_AT ? 'wdip' : 'wsky';
      case 'ucast': return 'wsky';
      case 'gcast': return el < 3 ? 'wfire0' : el < 10 ? 'wfire1' : 'wtwirl'; // both arms thrown out, kicked back on the heels
      case 'upalm': return el < 1 ? 'squat' : 'upper'; // the string's uppercut, rising (a flat raised palm didn't read as one)
      case 'dslash': return 'thrust';
      case 'dstab': return el < 2 ? 'thrust' : 'rdrop';
      case 'dshoot': return el < 3 ? 'bdn0' : 'bdn1';
      case 'dlance': case 'dcast': return 'wdown';
      case 'dive': return 'stomp';
      case 'axe': return el < 4 ? 'upper' : 'stomp'; // the leg goes up, then the heel comes down
      default: return 'atk1';
    }
  }
  if (h.flipT > 0) return 'flip0';
  if (h.duck && h.onGround) return 'duck';
  // charging (after the swing that the press set off): the charging stance on the ground, stepping as it walks
  if (heroCharging(h) && h.onGround) return chargePose(h.cls) + (Math.abs(h.vx) > 0.3 ? Math.floor(h.animT / 8) % 2 : 0);
  // the take-off and landing squat (TAKEOFF_SQUAT, LAND_SQUAT)
  if ((!h.onGround && h.takeoffT > 0 && h.vy < 0) || (h.onGround && h.landT > 0)) return 'squat';
  if (!h.onGround) { if (h.gliding) return 'glide'; return h.vy < 0 ? 'jump' : 'fall'; }
  if (h.cls === 'ranger' && (h.atkCd > 0 || h.comboT > 0) && h.atkKind === 'shoot') return h.combo === 1 ? 'rnock2' : h.combo === 2 ? 'rnock3' : 'rnock'; // the next arrow on the string until it can be shot, and a moment more
  if (Math.abs(h.vx) > 0.3) return 'run' + (Math.floor(h.stride / RUN_STEP_PX) % RUN_FRAMES);
  return 'idle' + (Math.floor(h.animT / 16) % 4);
}

/** The knight's shield is knocked away: 1 s stagger, then 3 s without a shield (SPEC 7.1). */
function guardBreak(h, dir) {
  h.stagger = GUARD_STAGGER; h.shieldCd = GUARD_COOLDOWN; h.guard = 0; h.guardWait = GUARD_REGEN_WAIT; h.guardRegen = 0; h.blocking = false; h.flashT = 12;
  h.vx = dir * 1.8; h.vy = -1.8; h.atkT = 0;
  Sound.sfx('guardBreak'); shake(4); hitstop(6);
  const cx = h.x + h.w / 2;
  sparks(cx + h.face * 9, h.y + 8, 14, ['#ffffff', '#c8d0e0', '#f0c040'], 2.6);
  for (let i = 0; i < 6; i++) G.particles.push({ x: cx + h.face * 8, y: h.y + 6 + i * 2, vx: -dir * (0.4 + Math.random()) * -1, vy: -1.5 - Math.random() * 1.5, life: 30, max: 30, c: i % 2 ? '#a8b0c8' : '#e0e6f4', s: 2, g: 0.15 });
  floatText(cx, h.y - 12, 'GUARD BREAK!', '#ffd060', true);
}

/**
 * Who is hurting the hero, for the death screen's "taken out by" (user request 2026-12-19). opts.by names it; else the
 * enemy, boss or hazard being updated right now (G.cause, set around their updates in 60-world.js and 56-hazards.js).
 */
function causeNow() {
  if (G.cause) return G.cause;
  if (G.curBoss) return (BOSS_INFO[G.curBoss.id] || {}).name || null;
  return null;
}
function foeCause(e) { return e.title || (e.title = enemyTitle(e.type, e.elite)); }
const PIT_CAUSE = 'A bottomless pit';

/** Damage the hero. Returns 'blocked', true (hurt), 'slowed' or false (ignored). */
function hurtHero(dmg, fromX, opts) {
  const h = G.hero;
  opts = opts || {};
  if (!h || h.dead > 0 || G.state !== 'play' || G.lockHero) return false;
  if (h.inv > 0 || h.evadeT > 0 || h.dashT > 0 || G.god) return false;
  if (G.fight && G.fight.intro) return false; // the boss intro cinematic: no damage
  const cx = h.x + h.w / 2;
  // one attack, one heart: a move that already took a heart or a guard pip does nothing more
  const move = opts.move || null;
  if (move) {
    if (h.movesHit.size > 24) for (const [k, t] of h.movesHit) if (G.t - t > MOVE_MEMORY) h.movesHit.delete(k);
    const at = h.movesHit.get(move);
    if (at != null && G.t - at <= MOVE_MEMORY) return h.blocking && opts.blockable !== false && sign(fromX - cx) === h.face ? 'blocked' : false;
  }
  // the monk armed in its counter stance: the hit is turned into a counter-palm (monkCounter)
  if (h.cls === 'monk' && h.pwrReady && opts.blockable !== false && !opts.slow) {
    if (move) h.movesHit.set(move, G.t);
    monkCounter(h, fromX);
    return 'blocked';
  }
  if (h.wardT > 0 && !opts.slow) {
    // the Iron Ward: nothing gets through (one spark and clink per touch, not every frame)
    if (move) h.movesHit.set(move, G.t);
    if (h.blockCool > 0) return 'blocked';
    h.blockCool = BLOCK_COOL;
    sparks(cx - (fromX < cx ? 6 : -6), h.y + 8, 5, ['#ffffff', '#9ad8ff']);
    Sound.sfx('clink');
    return 'blocked';
  }
  const dir = fromX < cx ? 1 : -1; // direction to push the hero
  if (h.blocking && opts.blockable !== false && sign(fromX - cx) === h.face) {
    sparks(cx + h.face * 9, h.y + 8, 6, ['#ffffff', '#c8d0e0', '#f0c040']);
    h.vx = dir * 0.8;
    if (h.blockCool > 0) return 'blocked'; // the same hit touching again: absorbed, not counted
    h.blockCool = BLOCK_COOL;
    if (move) h.movesHit.set(move, G.t);
    h.guard = Math.max(0, h.guard - 1); h.guardWait = GUARD_REGEN_WAIT; h.guardRegen = 0;
    if (h.guard <= 0) guardBreak(h, dir); // the hit that empties the guard is still blocked; the stagger follows
    else Sound.sfx(h.guard === 1 ? 'crack' : 'block');
    return 'blocked';
  }
  if (opts.slow) {
    h.slowT = Math.max(h.slowT, opts.slow);
    floatText(cx, h.y - 10, 'TANGLED!', '#f0f0f0');
    Sound.sfx('web');
    return 'slowed';
  }
  dmg = Math.min(dmg, 1); // one attack never takes more than one heart
  if (move) h.movesHit.set(move, G.t);
  h.hearts = Math.max(0, h.hearts - dmg);
  if (G.run) G.run.damage += dmg;
  h.lastHitBy = opts.by || causeNow();
  h.inv = 80 + heroFx().invPlus; h.hurtT = 18;
  const kb = h.cls === 'knight' ? 0.3 : 1;
  h.vx = dir * 2.4 * kb; h.vy = -2.6 * (h.cls === 'knight' ? 0.6 : 1);
  // a hazard can throw the hero clear instead (lava, ember drips: user request 2026-12-19, "hitting lava should have
  // a knockback, not just do damage"); the same for every class, the knight's sure footing doesn't help here
  if (opts.launch) { h.vx = opts.launch.vx; h.vy = opts.launch.vy; h.onGround = false; }
  h.dashT = 0; h.backflip = 0; h.chargeT = 0; cancelCharge(h);
  // a hit interrupts: the swing in progress is cancelled and the monk's combo starts over (user report 2026-12-18:
  // the monk's near-constant punches carried on through hits, so they hardly showed)
  h.atkT = 0; h.combo = 0; h.comboT = 0; h.recoilT = 0; // (the knockback, not the recoil, moves the hero now)
  Sound.sfx('hurt'); shake(3); hitstop(5);
  sparks(cx, h.y + 8, 6, ['#ff6a6a', '#ffffff']);
  if (h.hearts <= 0 && !lastStand(h)) heroDown(); // (the Rejection Amulet: 57-gear.js)
  return true;
}

/** The hero has no hearts left: it fades out, then the death screen offers try again, an Angel Feather or the map
 *  (62-death.js). Trying again in a boss fight resets the boss (SPEC 7.10); a feather keeps its damage. */
function heroDown() {
  const h = G.hero;
  h.dead = DEATH_ANIM; h.vx = 0; h.vy = 0;
  sparks(h.x + h.w / 2, h.y + 8, 16, ['#ffffff', '#ffb0b8', '#e83a4a'], 2.5);
  G.message = null;
}

function pitFall() {
  const h = G.hero;
  if (G.run) G.run.damage += 1;
  h.hearts = Math.max(0, h.hearts - 1);
  h.lastHitBy = PIT_CAUSE;
  Sound.sfx('hurt');
  if (h.hearts <= 0 && !lastStand(h)) { heroDown(); h.y = WORLD_H; return; }
  const s = h.safe;
  h.x = s.x - h.w / 2; h.y = s.y - h.h; h.vx = 0; h.vy = 0; h.inv = 70; h.onMover = null; h.backflip = 0; h.dropT = 0;
  h.freezeT = PIT_FREEZE; h.dashT = 0; h.chargeT = 0; h.jumpBuf = 0; cancelCharge(h); // stand still a moment (see PIT_FREEZE)
  G.fade = { t: 0, len: 24, color: '#000000', peak: 8 };
  floatText(s.x, s.y - 26, '-1 \u2665', '#ff8a9a');
}

function respawnAtCheckpoint() {
  const h = G.hero, cp = G.checkpoint || { x: 2 * TILE + 8, y: surfY(3) };
  h.x = cp.x - h.w / 2 + 12; h.y = cp.y - h.h; h.vx = 0; h.vy = 0; h.dead = 0;
  h.hearts = h.maxHearts; h.inv = 90; h.hurtT = 0; h.onMover = null; h.dashT = 0; h.backflip = 0; h.chargeT = 0; cancelCharge(h);
  h.stagger = 0; h.shieldCd = 0; h.guard = guardMax(h); h.guardWait = 0; h.guardRegen = 0; h.evadeT = 0; h.flipGrace = 0; h.flipCd = 0; h.dived = false; h.slipT = 0; h.slowT = 0; h.sinkT = 0; h.dropT = 0;
  h.safe = { x: cp.x + 12, y: cp.y };
  const wasFight = !!G.fight;
  endFight(false, true);
  respawnFoesPast(G.entry, cp.x, cp.y); // the stretch ahead is fresh again
  if (G.run) G.run.lastStand = false; // and the Rejection Amulet's Last Stand comes back (user request 2026-12-19)
  G.projectiles = G.projectiles.filter((p) => p.friendly);
  if (wasFight && G.bossRefill) showMessage(G.bossRefill.name + ' regains its strength.', 180);
  Sound.sfx('rest');
  puff(h.x + h.w / 2, h.y + h.h, 10, '#ffffff', 2, 1);
}

/* ---------------- projectiles ---------------- */
const PROJ_SIZE = {
  // the arrow's hit box is 7 px tall around its 1 px shaft (was 3), so it catches the 8 px Unpaid Intern Imp on the
  // ground (user report 2026-12-18: the arrow passed 1.5 px over it unless it hopped)
  arrow: [10, 7], dagger: [7, 7], fire: [9, 9], firepatch: [28, 8], stamp: [14, 9], coin: [6, 6], ring: [8, 10], question: [8, 10], typing: [12, 7],
  skull: [8, 8], orb: [6, 6], dfire: [9, 9], shock: [14, 10], gunk: [7, 7], jargon: [8, 8], boom: [24, 16], receipt: [8, 8],
  envelope: [8, 6], web: [9, 9], rune: [7, 7], spark: [6, 6], rock: [10, 10],
  frost: [9, 5], lance: [13, 5], bolt: [10, 18], boltcall: [8, 8], // (the wizard's frost shard and lightning bolt)
};
// projectiles the knight's shield turns back
const REFLECTABLE = new Set(['stamp', 'coin', 'ring', 'question', 'typing', 'skull', 'orb', 'dfire', 'gunk', 'jargon', 'receipt', 'envelope', 'rune', 'spark']);
// enemy shots that can be broken or deflected (user request 2026-12-18): the rogue's blade breaks them, the monk's
// punches send them back, the knight's sword and ranged shots pass through them. Explosions and shockwaves can't be.
const BREAKABLE = new Set([...REFLECTABLE, 'web', 'rock']);

/** Send an enemy shot back the way it came, as the hero's (the knight's shield, the monk's punches). */
/** The wizard's fireball bursts where it lands: 1 damage (with the smith's bonus) to everything else in a small blast. */
function fireBurst(x, y, skipRef, big) {
  // a third bigger with the wizard's Signature robe; a great fireball's (big) GREAT_FIRE_BURST times that, and it leaves
  // a fire patch on the ground below
  const m = (heroFx().burstMul || 1) * (big ? GREAT_FIRE_BURST : 1), bw = FIRE_BURST_W * m, bh = FIRE_BURST_H * m;
  if (big) firePatch(x, y);
  const box = { x: x - bw / 2, y: y - bh / 2, w: bw, h: bh };
  for (const t of hittables()) {
    if (t.ref === skipRef || !rectsOverlap(box, t.box)) continue;
    t.hit(heroDmg(1), Math.sign(t.box.x + t.box.w / 2 - x) || 1, 1.5, false, {});
  }
  for (let i = 0; i < 2; i++) G.particles.push({ ring: true, x, y, vx: 0, vy: 0, r: 3 + i * 5, vr: 1.3, life: 10, max: 10, c: i ? '#ff8a2a' : '#ffd060' });
  // a splash of embers flung out and falling, and a quick bright flash (user request 2026-12-22: "give it a little
  // explosion splash")
  G.particles.push({ ring: true, x, y, vx: 0, vy: 0, r: 1, vr: 2.4, life: 5, max: 5, c: '#fff0a0' });
  for (let i = 0; i < 12; i++) {
    const a = Math.random() * Math.PI * 2, s = 1 + Math.random() * 1.8;
    G.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 0.8, life: 14 + (i % 4) * 3, max: 23, c: ['#fff0a0', '#ffd060', '#ff8a2a', '#ff5a1a'][i % 4], s: i % 3 ? 1 : 2, g: 0.1 });
  }
  puff(x, y, 4, '#6a5a5a', 1.2, 0.6);
}

function reflectShot(p, face) {
  // it goes back about as fast as it came (user report 2026-12-19: a slow ghost orb, 0.8 px a frame, came back at a
  // flat 2.5, three times as fast). Its speed as it arrived, counting the enemy-shot slowdown and an orbit's spin.
  const ts0 = p.ts || 1, o = p.orbit;
  const came = (o ? Math.hypot(o.vr, o.r * o.va) : p.grav ? Math.abs(p.vx) : Math.hypot(p.vx, p.vy)) * ts0;
  const sp = clamp(came * REFLECT_SPEEDUP, REFLECT_MIN_SPEED, REFLECT_MAX_SPEED);
  p.orbit = null; p.homing = 0; p.fade = 0; p.warn = 0; p.move = null;
  p.friendly = true; p.ts = 1;
  // a lobbed shot (one with gravity) goes back in an arc: popped up, still falling (user request 2026-12-18);
  // a straight shot goes back level-ish, the way the hero faces
  if (p.grav) { p.vx = face * sp; p.vy = -Math.max(2.4, Math.abs(p.vy) * 0.6); p.life = 120; }
  else { p.vy = o ? 0 : clamp(-Math.abs(p.vy) * 0.5, -sp * 0.5, 0); p.vx = face * Math.sqrt(Math.max(0, sp * sp - p.vy * p.vy)); p.life = Math.max(60, Math.ceil(150 / sp)); }
  // a sent-back shot hits as hard as a heavy attack (2, plus sharpening): timing a block or a punch is worth it
  // (it was 1, user report 2026-12-19: "reflected projectiles do very little damage compared to attacks")
  p.dmg = Math.max(REFLECT_DMG, p.dmg || 1); p.reflected = true;
}
const REFLECT_DMG = 2;
// a sent-back shot's speed: 15% quicker than it came, between 1.2 (so a slow orb still gets somewhere) and 3.2 px a frame
const REFLECT_SPEEDUP = 1.15, REFLECT_MIN_SPEED = 1.2, REFLECT_MAX_SPEED = 3.2;

/** The monk's punches deflect enemy shots they touch (user request 2026-12-18): back the way they came,
 *  away from the monk. Returns how many. */
function deflectShots(box, face) {
  const h = G.hero, hx = h.x + h.w / 2;
  let n = 0;
  for (const p of G.projectiles) {
    if (p.dead || p.friendly || p.warn > 0 || !BREAKABLE.has(p.kind) || !rectsOverlap(box, p)) continue;
    const away = Math.sign(p.x + p.w / 2 - hx) || face;
    reflectShot(p, away);
    p.vx = away * Math.max(Math.abs(p.vx), 2.5);
    if (heroFx().reflectDmg) p.dmg = Math.max(p.dmg, heroFx().reflectDmg); // the monk's Signature bracers
    const ix = (Math.max(box.x, p.x) + Math.min(box.x + box.w, p.x + p.w)) / 2, iy = (Math.max(box.y, p.y) + Math.min(box.y + box.h, p.y + p.h)) / 2;
    sparks(ix, iy, 6, ['#ffffff', '#ffd060', '#ffb060'], 1.8);
    n++;
  }
  if (n) { Sound.sfx('block'); hitstop(2); }
  return n;
}

/** Break every enemy shot touching `box` (the rogue's blade, or a bomb's blast), with sparks where they meet.
 *  Returns how many broke. */
function breakShots(box) {
  let n = 0;
  for (const p of G.projectiles) {
    if (p.dead || p.friendly || p.warn > 0 || p === box || !BREAKABLE.has(p.kind) || !rectsOverlap(box, p)) continue;
    const ix = (Math.max(box.x, p.x) + Math.min(box.x + box.w, p.x + p.w)) / 2;
    const iy = (Math.max(box.y, p.y) + Math.min(box.y + box.h, p.y + p.h)) / 2;
    p.dead = true; n++;
    sparks(ix, iy, 7, ['#ffffff', '#fff0a0', '#c8d0e0'], 1.8);
    puff(ix, iy, 2, '#e0e0f0', 0.8, 0.2);
  }
  if (n) Sound.sfx('clink');
  return n;
}

/* Aim assist, at launch only (user request 2026-12-22: "ranged fighters should get a very slight aim assist to their
 * projectiles", the rogue's daggers too): a level shot (an arrow, a fireball, a thrown dagger; not one aimed up or down,
 * nor the flip volley, which aims already) tilts toward a foe ahead within AIM_RANGE px whose middle is within AIM_BAND
 * px of its line, by at most AIM_MAX radians (about 6 degrees: 10 px at 100 px), and never at one behind a wall. It
 * takes the foe nearest the line, not the nearest, so it doesn't pull a shot off the one aimed at. It doesn't steer in
 * flight: that is the ranger's Eagle Eye (seekTurn), a Signature reward. */
const AIM_KINDS = new Set(['arrow', 'fire', 'dagger', 'frost', 'lance']), AIM_RANGE = 140, AIM_BAND = 12, AIM_MAX = 0.1;
function aimAssist(p) {
  const cx = p.x + p.w / 2, cy = p.y + p.h / 2, dir = Math.sign(p.vx);
  if (!dir) return;
  let best = null, bestDy = Infinity;
  for (const t of hittables()) {
    if (!t.enemy && !t.boss) continue;
    const dx = (t.box.x + t.box.w / 2 - cx) * dir, dy = t.box.y + t.box.h / 2 - cy;
    if (dx < 8 || dx > AIM_RANGE || Math.abs(dy) > AIM_BAND || Math.abs(dy) >= bestDy) continue;
    // (in sight: no wall tile on the line to it)
    let clear = true;
    for (let s = 6; s < dx && clear; s += 6) if (tileAtPx(cx + dir * s, cy + (dy * s) / dx) === 1) clear = false;
    if (clear) { best = { dx, dy }; bestDy = Math.abs(dy); }
  }
  if (!best) return;
  const a = clamp(Math.atan2(best.dy, best.dx), -AIM_MAX, AIM_MAX), sp = Math.abs(p.vx);
  p.vx = Math.cos(a) * sp * dir; p.vy = p.aimVy = Math.sin(a) * sp; // (aimVy: the fireball's weave keeps it)
}
function spawnProj(p) {
  const sz = PROJ_SIZE[p.kind] || [6, 6];
  p.w = p.w || sz[0];
  p.h = p.h || sz[1];
  p.x -= p.w / 2; p.y -= p.h / 2;
  p.t = 0;
  if (p.ts == null) p.ts = p.friendly ? 1 : FOE_SLOW; // enemy shots run 10% slower (FOE_SLOW)
  // the hero's Signature gear on its shots (57-gear.js): the ranger's arrows, the wizard's fireballs
  if (p.friendly && G.hero && !p.reflected) {
    const fx = heroFx();
    if (p.kind === 'arrow' && G.hero.cls === 'ranger') { p.pierceN = fx.pierceN; p.slow = fx.arrowSlow; p.seek = fx.seek; }
    if (p.kind === 'fire' && G.hero.cls === 'wizard') { p.bounces = fx.fireBounce; p.arc = fx.arc; }
    if (AIM_KINDS.has(p.kind) && p.vy === 0 && !p.vert && !p.volley) aimAssist(p);
  }
  if (!p.friendly && p.move == null && G.curBoss) p.move = bossMoveKey(G.curBoss);
  if (!p.friendly && !p.by) p.by = causeNow(); // whose shot it is (the death screen names it)
  G.projectiles.push(p);
  return p;
}

function boomAt(x, y) {
  spawnProj({ friendly: false, kind: 'boom', x, y: y - 6, vx: 0, vy: 0, dmg: 1, life: 12, ghostly: true });
  sparks(x, y - 4, 10, ['#ffffff', '#ffd060', '#e8602a'], 2.2);
  puff(x, y - 2, 6, '#c8b8d8', 1.8, 1);
  Sound.sfx('boom');
}

function updateProjectiles() {
  const h = G.hero, gm = gravityMul();
  spellStateFx(); // (the wizard's frozen and soaked foes)
  for (const p of G.projectiles) {
    if (p.dead) continue;
    if (p.warn > 0) {
      // telegraphed drop (golem rocks): a marker on the ground, dust from above, then it falls
      p.warn--;
      if (p.warn % 6 === 0) G.particles.push({ x: p.x + p.w / 2 + (Math.random() - 0.5) * 8, y: p.y + 4, vx: 0, vy: 1.2, life: 26, max: 26, c: '#b8a890', s: 1, g: 0.05 });
      continue;
    }
    p.t++;
    // ts: how much of a step this shot takes each frame (FOE_SLOW for enemy shots). Speeds stay in px per full step,
    // so position, gravity, homing, orbits and lifetime all scale by ts and the shot keeps its path and range.
    const ts = p.ts || 1;
    if (p.orbit) {
      const o = p.orbit; o.a += o.va * ts; o.r += o.vr * ts;
      p.x = o.cx + Math.cos(o.a) * o.r - p.w / 2; p.y = o.cy + Math.sin(o.a) * o.r - p.h / 2;
    } else {
      if (p.grav) p.vy += p.grav * gm * ts;
      // (the fireball weaves; a level one's weave rides on its aim assist's tilt, p.aimVy)
      if (p.kind === 'fire') { if (p.vert) p.vx = Math.sin(p.t * 0.25) * 0.5; else p.vy = (p.aimVy || 0) + Math.sin(p.t * 0.25) * 0.5; }
      // the stagger arrow leaves a short gold streak, so it reads apart from the plain arrow
      if ((p.kind === 'frost' || p.kind === 'lance') && p.t % 2 === 0) G.particles.push({ x: p.x + p.w / 2 - p.vx * 0.6, y: p.y + p.h / 2 + (Math.random() - 0.5) * 2, vx: 0, vy: 0, life: 8, max: 8, c: p.t % 4 ? '#bfe8ff' : '#ffffff', s: 1, g: 0 });
      if (p.stagger && (p.perfect || p.t % 2 === 0)) G.particles.push({ x: p.x + p.w / 2 - p.vx * 0.5, y: p.y + p.h / 2 - p.vy * 0.5, vx: 0, vy: 0, life: p.perfect ? 12 : 8, max: p.perfect ? 12 : 8, c: p.perfect ? (p.t % 3 ? '#ffffff' : '#bfe8ff') : p.t % 4 ? '#ffe070' : '#ffffff', s: 2, g: 0 });
      if (p.homing > 0 && h && h.dead === 0) {
        // weak homing (the Ghosting Ghost's read receipt)
        p.homing -= ts;
        const want = Math.atan2(h.y + h.h / 2 - (p.y + p.h / 2), h.x + h.w / 2 - (p.x + p.w / 2));
        const sp = Math.hypot(p.vx, p.vy) || 1;
        let cur = Math.atan2(p.vy, p.vx), d = want - cur;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        const turn = (p.turn || 0.02) * ts;
        cur += clamp(d, -turn, turn);
        p.vx = Math.cos(cur) * sp; p.vy = Math.sin(cur) * sp;
      }
      if (p.seek > 0 && p.t > 3) seekTurn(p); // the ranger's Eagle Eye
      if (p.accel) { const k = ts === 1 ? p.accel : Math.pow(p.accel, ts); p.vx *= k; p.vy *= k; }
      p.x += p.vx * ts; p.y += p.vy * ts;
    }
    if (p.kind === 'boltcall') { boltCallStep(p); continue; }
    if (p.kind === 'bolt') {
      if (p.sky && h && h.atkKind === 'ubolt' && h.atkT > 0) { const foot = h.y - SKY_GEM; p.x = h.x + h.w / 2 + h.face * 4 - p.w / 2; p.h = Math.max(2, foot - p.y); } // (it stays on the staff)
      if (--p.life <= 0) p.dead = true; continue;
    } // (only a look: strikeLightning did the harm)
    const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
    if (p.kind === 'bomb') {
      // the hotbar bomb: a lit fuse, and it goes off on the ground, a wall, a foe, or when the fuse runs out
      if (p.t % 3 === 0) G.particles.push({ x: cx + 2, y: p.y - 1, vx: (Math.random() - 0.5) * 0.4, vy: -0.4, life: 10, max: 10, c: Math.random() < 0.5 ? '#ffd060' : '#ff6a2a', s: 1, g: 0 });
      const boom = --p.life <= 0 || tileAtPx(cx, p.y + p.h) === 1 || tileAtPx(cx + Math.sign(p.vx) * 4, cy) === 1 || hittables().some((t) => rectsOverlap(p, t.box));
      if (boom) { p.dead = true; explodeBomb(cx, cy, p.dmg); }
      continue;
    }
    if ((p.life -= ts) <= 0) {
      p.dead = true;
      if (p.kind === 'fire') sparks(cx, cy, 6, ['#ffa030', '#ff5a1a']);
      if (p.kind === 'jargon') boomAt(cx, cy);
      continue;
    }
    if (p.kind === 'shock') {
      // ground shockwave: follows the floor, dies at walls
      if (tileAtPx(cx + Math.sign(p.vx) * 8, cy) === 1 || tileAtPx(cx, p.y + p.h + 2) !== 1) { p.dead = true; puff(cx, p.y + p.h, 6, '#c8b8a0', 2, 1); continue; }
      if (p.t % 3 === 0) puff(cx, p.y + p.h, 1, '#c8b8a0', 1, 1.2);
      // (a great fireball aimed down bursts on a platform's top too; every other shot passes through platforms)
    } else if (!p.ghostly && (tileAtPx(cx, p.kind === 'rock' || p.kind === 'jargon' ? p.y + p.h : cy) === 1 || (p.kind === 'fire' && p.big && p.vert && p.vy > 0 && tileAtPx(cx, cy) === 2))) {
      p.dead = true;
      if (p.kind === 'jargon') { boomAt(cx, p.y + p.h); continue; }
      if (p.kind === 'rock') { puff(cx, p.y + p.h, 8, '#a89880', 2.4, 1.2); sparks(cx, p.y + p.h, 5, ['#d8c8b0', '#8a7a6a'], 1.6); Sound.sfx('shatter'); continue; }
      if (p.kind === 'gunk') { puff(cx, cy, 5, '#5ae07a', 1.6, 0.6); continue; }
      sparks(cx, cy, 4, p.friendly ? ['#ffffff', '#ffd060'] : ['#ff8a6a', '#ffffff']);
      if (p.kind === 'fire' && p.friendly) fireBurst(cx, cy, null, p.big); // a fireball bursts on walls and floors too
      if (p.kind === 'coin') Sound.sfx('clink');
      if (p.kind === 'fire' && p.friendly && p.bounces > 0) {
        // the wizard's Signature staff: it bursts, then bounces back once (off a floor or ceiling going up or down,
        // off a wall going sideways), stepping back out of the tile first
        p.bounces--; p.dead = false; p.x -= p.vx * ts; p.y -= p.vy * ts;
        if (Math.abs(p.vy) > Math.abs(p.vx)) p.vy = -p.vy; else p.vx = -p.vx;
        p.hitRefs = null; p.life = Math.max(p.life, 50);
      }
      continue;
    }
    if (p.fade && p.life < p.fade * 0.5) continue; // faded out: harmless
    if (p.friendly) {
      // a great fireball's fire patch burns again every FIRE_PATCH_TICK frames, flickering
      if (p.kind === 'firepatch') {
        if (p.on) { p.x += p.on.dx; p.y = p.on.y - 8; if (p.on.sunk) { p.dead = true; continue; } } // (carried by a moving platform)
        if (p.t % FIRE_PATCH_TICK === 0) p.hitRefs = null;
        if (p.t % 4 === 0) G.particles.push({ x: p.x + Math.random() * p.w, y: p.y + 2, vx: 0, vy: -0.5, life: 14, max: 14, c: Math.random() < 0.5 ? '#ffd060' : '#ff6a2a', s: 1, g: -0.01 });
      }
      for (const t of hittables()) {
        if (p.dead) break;
        if (p.hitRefs && p.hitRefs.has(t.ref)) continue;
        if (!rectsOverlap(p, t.box)) continue;
        // "from above" (past the Gatekeeper's shield) only when it comes down steeply onto the top of the target: the
        // flip volley, angled down at its target, used to count and went straight through (user report 2026-12-19)
        const above = p.vy > 1.5 && p.vy > Math.abs(p.vx) * 1.2 && cy < t.box.y + 8;
        // a fire patch burns from underfoot: it pushes out from its middle, and a shield held up front doesn't stop it
        // (the wizard's answer to the Gatekeeper, CLASS-ANSWERS.md)
        const patch = p.kind === 'firepatch';
        const dir = patch ? Math.sign(t.box.x + t.box.w / 2 - cx) || 1 : Math.sign(p.vx) || p.face || 1;
        // the ranger's stagger arrow stuns what it hits (a Gatekeeper's shield is knocked aside for longer)
        const stun = p.stagger ? (t.enemy && t.enemy.type === 'keeper' ? STAGGER_KEEPER : p.perfect ? PERFECT_STUN : STAGGER_STUN) : 0;
        const kb = p.kind === 'fire' ? 2 : p.kind === 'lance' ? 0.8 : p.kind === 'frost' ? 0.6 : patch ? 0.5 : p.stagger ? STAGGER_KB : 1;
        const res = t.hit(heroDmg(p.dmg), dir, kb, p.dmg >= 2, { fromAbove: above, under: patch, stun });
        if (res === false) continue;
        if (p.kind === 'frost' || p.kind === 'lance') frostHit(t, p.kind); // (the wizard's string: FROST_SPEED)
        if ((p.quill || p.stagger) && t.enemy) quillHit(t.enemy, p, cx, cy); // (the power shot counts too: QUILL_PERFECT_MUL)
        // the burst centres on what it hit, so an enemy right behind is caught too
        if (p.kind === 'fire') {
          sparks(cx, cy, 10, ['#ffa030', '#ff5a1a', '#fff0a0'], 2.5); fireBurst(t.box.x + t.box.w / 2, t.box.y + t.box.h / 2, t.ref, p.big);
          if (p.arc) arcJump(t); // the wizard's Arc
        } else sparks(cx, cy, 4);
        hitWeight(t, shotTier(p)); // (HIT_TIERS: the fireball paused 3 frames as ever; arrows, none till now)
        if (p.slow && t.enemy) { t.enemy.slowT = Math.max(t.enemy.slowT || 0, p.slow); } // the ranger's Signature bow
        if (p.pierce) { (p.hitRefs = p.hitRefs || new Set()).add(t.ref); continue; }
        if (p.pierceN > 0) { p.pierceN--; (p.hitRefs = p.hitRefs || new Set()).add(t.ref); continue; } // the ranger's Signature gloves
        p.dead = true;
      }
    } else if (h && h.dead === 0 && rectsOverlap(p, heroHurtBox(h))) {
      if (p.kind === 'web') { const r = hurtHero(0, cx, { slow: 90 }); if (r) p.dead = true; continue; }
      const r = hurtHero(p.dmg || 1, cx, { blockable: REFLECTABLE.has(p.kind), move: p.move, by: p.by });
      // the knight's shield (or the ward) sends it back; a shot that hurts the hero is used up (shockwaves and blasts stay)
      if (r === 'blocked' && (h.blocking || REFLECTABLE.has(p.kind))) {
        reflectShot(p, h.face);
        if (h.blocking && heroFx().reflectDmg) p.dmg = Math.max(p.dmg, heroFx().reflectDmg); // the knight's Signature shield
      } else if (r) p.dead = p.kind === 'shock' || p.kind === 'boom' ? p.dead : true;
    }
  }
  G.projectiles = G.projectiles.filter((p) => !p.dead);
}

function drawProjectile(g, p, ox, oy) {
  const x = Math.round(p.x - ox), y = Math.round(p.y - oy);
  const right = p.vx >= 0;
  const blit = (spr, dx, dy) => g.drawImage(right ? spr.r : spr.l, x + (dx || 0), y + (dy || 0));
  const d = painter(g);
  if (p.kind === 'bomb') { g.drawImage(itemIcon('bomb').c, x - 1, y - 3); return; }
  if (p.warn > 0) {
    // ground marker for a telegraphed drop
    const mx = x + Math.round(p.w / 2), my = Math.round(p.markY - oy);
    const on = p.warn % 10 < 6;
    d.r(mx - 7, my - 1, 15, 2, on ? '#ff5a4a' : '#ffd0a0'); d.r(mx - 4, my - 3, 9, 1, on ? '#ffb0a0' : '#ff5a4a');
    return;
  }
  if (p.markY != null && p.kind !== 'rock') {
    const mx = x + Math.round(p.w / 2), my = Math.round(p.markY - oy);
    g.globalAlpha = 0.5; d.r(mx - 5, my - 1, 11, 2, '#140c1c'); g.globalAlpha = 1;
  }
  if (p.fade && p.life < p.fade) g.globalAlpha = clamp(p.life / p.fade, 0.1, 1);
  switch (p.kind) {
    case 'arrow': {
      if (p.friendly && Math.abs(p.vy) > 4 && Math.abs(p.vx) < 1 && p.t <= 6) { // aimed up or down: its streak as it leaves the bow
        const len = 4 + p.t * 3, my = p.vy < 0 ? y + p.h : y - len, mx = x + (p.w >> 1);
        d.r(mx - 1, my, 3, len, p.t > 3 ? '#d8b060' : '#ffe9a0'); d.r(mx, my, 1, len, '#ffffff');
      }
      if (p.vy) { g.save(); g.translate(x + p.w / 2, y + p.h / 2); g.rotate(Math.atan2(p.vy, p.vx) - (right ? 0 : Math.PI)); g.drawImage(right ? Spr.arrow.r : Spr.arrow.l, -6, -2); g.restore(); }
      else blit(Spr.arrow, -1, Math.round(p.h / 2) - 2); // the shaft (sprite row 2) on the box's middle row
      break;
    }
    case 'dagger': {
      // the kunai flies point first, turned to its flight, a thin streak behind it (Spr.kunai)
      g.save(); g.translate(x + Math.floor(p.w / 2), y + Math.floor(p.h / 2)); g.rotate(Math.atan2(p.vy || 0, p.vx || 0) - (right ? 0 : Math.PI));
      g.globalAlpha *= 0.5; g.fillStyle = '#bfc8e0'; g.fillRect(right ? -14 : 7, 0, 7, 1); g.globalAlpha /= 0.5;
      g.drawImage(right ? Spr.kunai.r : Spr.kunai.l, -7, -2); g.restore();
      break;
    }
    case 'fire': {
      const spr = Spr.fireball[Math.floor(p.t / 4) % 2];
      if (p.big) { const s = right ? spr.r : spr.l; g.drawImage(s, x + Math.round((p.w - s.width * 2) / 2), y + Math.round((p.h - s.height * 2) / 2), s.width * 2, s.height * 2); } // the great fireball, twice the size
      else blit(spr, -1, -1);
      break;
    }
    case 'frost': {
      // the frost shard: a long pale-blue diamond, its white core and point leading
      const f = right ? 1 : -1, px = x + (right ? p.w - 1 : 0), py = y + 2;
      for (let i = 0; i < 9; i++) { const half = i < 3 ? 0 : i < 7 ? 1 : 2; d.r(px - f * i, py - half + (i >= 7 ? 1 : 0), 1, half * 2 + 1 - (i >= 7 ? 2 : 0) || 1, i < 2 ? '#ffffff' : i < 5 ? '#bfe8ff' : '#7ac8ff'); }
      d.r(px - f * 4, py, 1, 1, '#ffffff');
      break;
    }
    case 'lance': {
      if (p.vert) { // aimed down: the same spike, point first
        for (let i = 0; i < 13; i++) {
          const half = i < 2 ? 0 : i < 6 ? 1 : 2, row = y + p.h - 1 - i, mx = x + 2;
          d.r(mx - half, row, half * 2 + 1, 1, i < 2 ? '#ffffff' : i < 6 ? '#9ad8ff' : '#4a8ad8');
          if (i >= 6) { d.r(mx - half, row, 1, 1, '#2a5aa8'); d.r(mx + half, row, 1, 1, '#2a5aa8'); }
        }
        d.r(x + 2, y + p.h - 4, 1, 1, '#ffffff');
        break;
      }
      // the ice lance: a long spike, deeper blue than the shard and edged darker, its point white
      const f = right ? 1 : -1, px = x + (right ? p.w - 1 : 0), py = y + 2;
      for (let i = 0; i < 13; i++) {
        const half = i < 2 ? 0 : i < 6 ? 1 : 2, col = px - f * i;
        d.r(col, py - half, 1, half * 2 + 1, i < 2 ? '#ffffff' : i < 6 ? '#9ad8ff' : '#4a8ad8');
        if (i >= 6) { d.r(col, py - half, 1, 1, '#2a5aa8'); d.r(col, py + half, 1, 1, '#2a5aa8'); }
      }
      d.r(px - f * 3, py, 1, 1, '#ffffff');
      break;
    }
    case 'boltcall': {
      // the lightning being called: a crackle over the target (the particles), then, BOLT_SHADOW frames before it
      // strikes, a dark purple shadow of the very bolt (the same path: boltPath; user request 2026-12-22: "A purpleish
      // shadow can appear in the shape of the lightning bolt 1-2 frames before it strikes")
      if (p.life > BOLT_SHADOW || !p.tb) break;
      const b = p.tb, top = b.y - 2, bx = Math.round(b.x + b.w / 2 - 5 - ox) + 5, by = Math.round(top - oy) + b.h + 4;
      g.globalAlpha = 0.75; drawBoltPath(g, boltPath(bx, by, p.seed, 0), 3, () => '#3a1a78'); g.globalAlpha = 1;
      break;
    }
    case 'bolt': {
      // the lightning bolt: a jagged white-hot line from the top of the screen down to the strike, in a violet glow; it
      // re-forks every 3 frames and flickers as it fades
      if (p.life < BOLT_LIFE * 0.6 && p.t % 3 === 0) break;
      const mx = x + Math.round(p.w / 2), by = y + p.h, pts = boltPath(mx, by, p.seed, Math.floor(p.t / 3), p.sky ? y : null);
      // (a 5 px violet glow, then a 3 px white-and-yellow core over it: the storm hazard's bolt is 3 px white, no glow)
      drawBoltPath(g, pts, 5, () => '#9a6aff');
      drawBoltPath(g, pts, 3, (i) => ((i + Math.floor(p.t / 2)) % 2 ? '#ffffff' : '#fff07a'));
      if (p.t < 5) { d.r(mx - 4, by - 1, 9, 1, '#ffffff'); d.r(mx - 2, by - 3, 5, 2, '#fff07a'); d.r(mx - 6, by, 13, 1, '#b08aff'); }
      break;
    }
    case 'firepatch': {
      // low flames along the patch, flickering, dying down over its last third
      const k = clamp(p.life / (FIRE_PATCH_LIFE / 3), 0, 1);
      for (let i = 0; i < p.w; i += 2) {
        const fh = Math.max(1, Math.round((2 + ((i * 7 + p.t) % 5)) * k));
        d.r(x + i, y + p.h - fh, 2, fh, (i + Math.floor(p.t / 3)) % 3 ? '#ff6a2a' : '#ffd060');
      }
      d.r(x, y + p.h - 1, p.w, 1, '#a02a1a');
      break;
    }
    case 'stamp': g.drawImage(Spr.stamp.r, x - 1, y); break; // never mirrored: it reads "NO" both ways (user report 2026-12-18)
    case 'coin': g.drawImage(Spr.badCoin[Math.floor(p.t / 4) % 2].r, x - 1, y - 1); break;
    case 'ring': blit(Spr.ringWave, -1, -1); break;
    case 'question': g.drawImage(Spr.question.r, x - 1, y - 1); break;
    case 'typing': g.drawImage(Spr.typing.r, x - 1, y - 1); break;
    case 'skull': g.drawImage(Spr.skull.r, x - 1, y - 1); break;
    case 'orb': g.drawImage(Spr.orb.r, x - 1, y - 1); break;
    case 'dfire': blit(Spr.dragonFire[Math.floor(p.t / 4) % 2], -1, -1); break;
    case 'gunk': g.drawImage(Spr.gunk[Math.floor(p.t / 5) % 2].r, x - 1, y - 1); break;
    case 'jargon': g.drawImage(Spr.jargon.r, x - 1, y - 1); break;
    case 'receipt': g.drawImage(Spr.receipt[Math.floor(p.t / 8) % 2].r, x - 1, y - 1); break;
    case 'envelope': blit(Spr.envelope, -1, -1); break;
    case 'web': g.drawImage(Spr.web.r, x - 1, y - 1); break;
    case 'rune': g.drawImage(Spr.rune[Math.floor(p.t / 6) % 2].r, x - 1, y - 1); break;
    case 'spark': g.drawImage(Spr.spark[Math.floor(p.t / 3) % 2].r, x - 1, y - 1); break;
    case 'rock': g.drawImage(Spr.rock.r, x - 1, y - 1); break;
    case 'boom': {
      const k = p.t / 12, r = 4 + k * 9;
      d.disk(x + 12, y + 8, Math.round(r), k < 0.5 ? '#fff0a0' : '#e8602a');
      d.disk(x + 12, y + 8, Math.max(1, Math.round(r - 4)), k < 0.5 ? '#ffffff' : '#ffd060');
      if (k < 0.6) drawText(g, '!?#', x + 12, y + 1, '#3a1a4a', { align: 'center' });
      break;
    }
    case 'shock': {
      const f = Math.floor(p.t / 3) % 2;
      d.r(x + 2, y + 4 - f, 10, 6 + f, '#c8b8a0'); d.r(x + 4, y + 1 - f, 6, 4, '#e8dcc8'); d.r(x, y + 8, 14, 2, '#8a7a6a');
      break;
    }
    default: break;
  }
  g.globalAlpha = 1;
}

/* ---------------- enemies ---------------- */
/* Foe health is twice ENEMY_DEFS' (user request 2026-12-22: "either increase enemy health or decrease hero damage so not
 * everything dies in 1 hit"; health, not damage: hero damage is whole numbers whose light and heavy hits differ, the
 * sharpening adds a quarter of it, and the bosses are tuned to it). A first-level slime takes the knight's whole string
 * (2 + 1 + 3: it dies on the chop), the monk's (on the uppercut), two fireballs or four arrows. Bosses are not changed. */
const FOE_HP_MUL = 2;
// The first levels' foes have EASY_HP less (by level: weakest hits), and never under 2 (user 2026-12-23: "Enemies are a
// little too strong for level 1 & 2. Decrease by ~2 hits"). Not a boss's helpers (their fights are tuned apart), nor the
// training room.
const EASY_HP = [2, 2];
/* From the third level on a foe's health stays put (user 2026-12-23: "enemies after stage 3 are too strong for not being
 * able to get equipment or sharpen. Difficulty should not increase by simply giving enemies higher health. It is increased
 * by using more attacks, faster attacks, or adjusting playstyle"). It grew 10% a level: a bot took 6 weakest hits in Level
 * 3, 8 in Level 4 and 11 in Level 10. Later levels are harder in two ways instead: foes attack more often (the ramp in
 * makeEnemy; their tells never get shorter), and they learn FOE_TRICKS, one at a time, by level number, each with its
 * tell and its answer:
 *   lunge     the slime squats, then springs at a hero close by      step back or jump it, then hit it as it lands
 *   backhop   the goblin hops away from a hero close by, then throws  follow it, or push it to a wall
 *   dive2     the bat pulls up and dives a second time                stay ready, or hit it as it pulls up
 *   burst     the bot's second stamp, the goblin's second coin        don't rush in after the first
 *   bite2     the mimic snaps twice                                   back off until its lid drops open
 *   backswing the Gatekeeper raises its club again                    get behind it; OPEN! comes after the second
 *   letters5  the wisp sends five envelopes, not three                go through a gap, or break them
 *   high      the bot's second stamp flies at jumping height          duck it
 *   orb2      the ghost sends a second read receipt                   save a move for it
 *   globs2    the slime spits two globs, near and far                 stand between them
 *   quickturn the Gatekeeper turns round sooner                       one blow from behind, then move */
const FOE_TRICKS = { lunge: 4, backhop: 5, dive2: 6, burst: 7, bite2: 9, backswing: 10, letters5: 11, high: 12, orb2: 13, globs2: 15, quickturn: 16 };
function foeTrick(e, id) { return e.seq + 1 >= FOE_TRICKS[id]; }
const LUNGE_TELL = 28, LUNGE_REACH = 44, BACKHOP_REACH = 38, BACKSWING_TELL = 28;
function easyHp(hp, seq) { return EASY_HP[seq] && !G.fight && !G.training ? Math.max(Math.min(hp, 2), hp - EASY_HP[seq]) : hp; }
// one-hit foes die to any hero hit, from every class, every time (user rule 2026-12-22: "1 shot enemies MUST be 1 shot
// by all classes every time", then "it doesn't mean that they have 1 hp, it just means that the weakest attack should
// do damage equal or greater than their health"): their health grows with the level as every foe's does, but never
// past the hero's weakest hit as it is now (weakestHit: a 1-damage attack with the blacksmith's sharpening), and the
// training room's health keys leave them be. An elite is a different case ("elites are a different case"): it keeps
// its own, tougher health. (They had been 2 to 6, so a 1-damage arrow, dagger or frost shard took two or more, and deep
// enough even the knight's slash did.) Other foes' health counts weakest hits too: a first-level slime is 4.
const ONE_HIT = new Set(['bat', 'intern']);
function weakestHit() { return heroDmg(1) - (G.hero && G.hero.whetT > 0 ? 1 : 0); } // (not the whetstone's: it wears off)
function oneHitFoe(e) { return ONE_HIT.has(e.type) && !e.elite; }
const ENEMY_DEFS = {
  slime: { w: 14, h: 10, hp: 2 },
  ghost: { w: 12, h: 12, hp: 2, fly: true },
  bot: { w: 12, h: 14, hp: 3 },
  bat: { w: 12, h: 8, hp: 1, fly: true },
  goblin: { w: 12, h: 15, hp: 2 },
  wisp: { w: 12, h: 12, hp: 2, fly: true },
  keeper: { w: 14, h: 18, hp: 3 },
  intern: { w: 8, h: 8, hp: 1 },
  spider: { w: 12, h: 10, hp: 2, fly: true },
  mimic: { w: 16, h: 12, hp: 3 },
  warlock: { w: 14, h: 20, hp: 3, fly: true },
};
const FLIER_KB = 0.75, FLIER_KB_DECAY = 0.75; // a flier's knockback: first-frame speed per kb, then it eases off
const MELEE_MIN_KB = 1.8; // knockback floor for melee hits: walkers slide ~11 px, fliers shift ~5 px
const WALKERS = new Set(['slime', 'bot', 'goblin', 'keeper', 'intern', 'mimic']);
// the Buzzword Bat's vocabulary (more of it, user request 2026-12-19); picked at random, never the same twice in a row
const BUZZWORDS = [
  'SYNERGY!', 'ROCKSTAR!', 'NINJA!', 'LEVERAGE!', 'DISRUPT!', 'CIRCLE BACK!', 'BANDWIDTH!', 'PIVOT!', 'GO-GETTER!', '10X!',
  'SYNERGIZE!', 'DEEP DIVE!', 'MOVE THE NEEDLE!', 'LOW-HANGING FRUIT!', 'PARADIGM SHIFT!', 'THOUGHT LEADER!',
  'BEST PRACTICES!', 'ALIGNMENT!', 'SELF-STARTER!', 'FAST-PACED!', 'TAKE IT OFFLINE!', 'BOIL THE OCEAN!',
  'ACTION ITEMS!', 'VALUE-ADD!', 'HOLISTIC!', 'SCALABLE!', 'KPIS!', 'OKRS!', 'PING ME!', 'PER MY LAST EMAIL!',
  'ALL HANDS!', 'CORE COMPETENCY!', 'BLUE-SKY!', 'GROWTH MINDSET!', 'WE\'RE A FAMILY!', 'UNICORN!', 'GAME CHANGER!',
  'HUSTLE!', 'OPEN DOOR POLICY!', 'WEAR MANY HATS!', 'QUICK SYNC!', 'LEAN IN!', 'PASSION!', 'TOUCH BASE!',
];
let lastBuzz = -1;
function buzzword() {
  let i = Math.floor(Math.random() * BUZZWORDS.length);
  if (i === lastBuzz) i = (i + 1) % BUZZWORDS.length;
  lastBuzz = i;
  return BUZZWORDS[i];
}

function makeEnemy(def, ox) {
  const D = ENEMY_DEFS[def.type] || ENEMY_DEFS.slime;
  const elite = !!def.elite;
  const w = D.w + (elite ? 2 : 0), hh = D.h + (elite ? 2 : 0);
  const x = ox + def.x - w / 2, y = D.fly ? def.y - hh / 2 : def.y - hh;
  const seq = G.level ? G.level.seq || 0 : 0;
  const ramp = 1.15 - 0.45 * clamp(seq / 21, 0, 1); // shorter gaps between attacks in later levels, all the way up the climb (it was 0.3 by the 13th)
  const scaled = (D.hp + (elite ? 1 : 0)) * FOE_HP_MUL; // (the same at every level: FOE_TRICKS)
  const hp = ONE_HIT.has(def.type) && !elite ? Math.min(scaled, weakestHit()) : easyHp(scaled, seq); // (ONE_HIT)
  return {
    type: def.type, w, h: hh, x, y, vx: 0, vy: 0, face: -1, hp, maxHp: hp, elite, seq, cdMul: ((elite ? 0.75 : 1) * ramp) / FOE_SLOW, // cdMul stretches the gaps between attacks (FOE_SLOW)
    t: Math.floor(Math.random() * 200), state: 'idle', st: 0, st2: 0, flash: 0, dead: false,
    cd: foeT(60 + Math.floor(Math.random() * 60) + (def.pack || 0) * 9), cd2: foeT(def.type === 'warlock' ? 60 : 90 + Math.floor(Math.random() * 90)),
    alpha: 1, home: { x, y }, ground: def.ground || def.y, onGround: false, ref: {}, warn: 0, turnT: 0,
  };
}

function enemyHarmful(e) {
  if (e.dead) return false;
  if (e.stunT > 0) return false; // stunned by the knight's charge
  if (e.type === 'ghost') return e.alpha > 0.6;
  if (e.type === 'mimic') return e.state === 'bite';
  if (e.type === 'warlock') return e.state !== 'blink';
  return true;
}

function enemyHit(e, dmg, dir, kb, heavy, info) {
  if (e.dead) return false;
  if (e.dummy) return dummyHit(e.dummy, dmg, dir, info || {}); // (a practice dummy)
  if (e.type === 'ghost' && e.alpha <= 0.6) return false;
  if (e.type === 'warlock' && e.state === 'blink') return false;
  info = info || {};
  // (stunned, its shield is down as in 'recover': user request 2026-12-19, "stunning the gatekeeper should make him drop
  // his shield", so front hits land while the stars circle)
  if (e.type === 'keeper' && e.state !== 'recover' && !(e.stunT > 0) && dir === -e.face && !info.fromAbove && !info.under) {
    // frontal hit on the Gatekeeper's shield: get behind it, hit it from above, or wait for its strike
    Sound.sfx('clink');
    sparks(e.face > 0 ? e.x + e.w : e.x, e.y + 8, 5, ['#ffffff', '#c8d0e0']);
    if (info.stun) { stunEnemy(e, info.stun); floatText(e.x + e.w / 2, e.y - 4, 'STUNNED', '#ffe040'); e.vx = dir * 1.2; e.st = 6; return true; } // the knight's charge: get behind it now
    if (!e.blockMsgT || G.t - e.blockMsgT > 50) { floatText(e.x + e.w / 2, e.y - 4, 'BLOCKED', '#c8d0e0'); e.blockMsgT = G.t; }
    e.vx = dir * 0.6; e.st = 6;
    return true;
  }
  if (info.stun) stunEnemy(e, info.stun);
  if (e.type === 'mimic' && (e.state === 'closed' || e.state === 'idle')) { e.state = 'twitch'; e.st = 14; }
  if (info.melee) kb = Math.max(kb, MELEE_MIN_KB); // every melee hit pushes a little (user request 2026-12-18)
  e.hp -= dmg; e.flash = 8;
  if (G.training) trainingHit(dmg); // (the dev harness's training room counts it)
  floatText(e.x + e.w / 2, e.y - 2, dmg, info.back ? '#ff4a4a' : info.burst ? '#ffe070' : info.zap ? '#d8b8ff' : '#ffffff', info.big); // (a backstab's in red, the ranger's arrows bursting gold, the wizard's lightning through water violet)
  if (WALKERS.has(e.type)) { e.vx = dir * kb * 0.8; e.vy = e.type === 'mimic' ? 0 : -1.2; e.st = 10; }
  // fliers slide back over a few frames (about 3 x kb in all) instead of jumping there at once (user report 2026-12-18)
  else if (e.type !== 'spider' && e.type !== 'warlock') e.kvx = (e.kvx || 0) + dir * kb * FLIER_KB;
  Sound.sfx('hit');
  if (e.hp <= 0) {
    e.dead = true;
    Sound.sfx('kill');
    sparks(e.x + e.w / 2, e.y + e.h / 2, 12, ['#ffffff', '#fff0a0', '#b0f0ff'], 2.2);
    puff(e.x + e.w / 2, e.y + e.h / 2, 8, '#ffffff', 2, 1);
    hitstop(3);
    if (e.type === 'mimic') coinBurst(e);
    if (e.type === 'warlock' && G.spell && G.spell.src === e) endSpell(true);
  } else if (e.type === 'warlock') warlockBlink(e);
  return true;
}

/**
 * The Ghosting Ghost fades on a clock, whatever is done to it (user report 2026-12-23: "ghosting ghost should fade in and
 * out based on timing/clock rather than hit. Otherwise, it's just hit and run which is unfair for some classes"). It used
 * to vanish at every hit (2026-12-19: "can be chained with attacks too easily. Any competent person will never see an
 * attack", "can still be hitlocked"), which left the classes that hit once and wait with one blow a visit. The clock keeps
 * that fixed too: each solid spell opens with its read-receipt orb, and hits can't stop the orb or put off the fade.
 * One round is GHOST_CYCLE frames: solid (two full strings of any class), flickering for GHOST_WARN at the end of it,
 * fading out, faint and out of reach, then fading back in. It hurts to touch only while it can be hit.
 */
const GHOST_CYCLE = 300, GHOST_SOLID = 150, GHOST_WARN = 36, GHOST_FADE = 24, GHOST_BACK = 270;
function ghostAlpha(ph) {
  return ph < GHOST_SOLID ? 1 : ph < GHOST_SOLID + GHOST_FADE ? 1 - ((ph - GHOST_SOLID) / GHOST_FADE) * 0.85 : ph < GHOST_BACK ? 0.15 : 0.15 + ((ph - GHOST_BACK) / (GHOST_CYCLE - GHOST_BACK)) * 0.85;
}

function walkerPhysics(e, speed) {
  e.vy = Math.min(e.vy + gravityNow(), 5);
  if (e.st > 0) { e.st--; e.vx *= 0.9; }
  else e.vx = speed * e.face;
  const hitWall = moveX(e, e.vx);
  moveY(e, e.vy, false);
  // (only when walking: standing at a ledge to aim, it used to turn its back on the hero and fire the wrong way)
  if (speed && e.onGround && e.st === 0) {
    const fx = e.face > 0 ? e.x + e.w + 2 : e.x - 2;
    if (hitWall || tileAtPx(fx, e.y + e.h + 4) === 0 || hazardAhead(e)) e.face = -e.face;
  }
  if (e.y > WORLD_H + 20) e.dead = true;
}

/** Aim a projectile from (x, y) at the hero with the given speed and angle offset. */
function aimAt(x, y, speed, off) {
  const h = G.hero;
  const a = Math.atan2(h.y + h.h / 2 - y, h.x + h.w / 2 - x) + (off || 0);
  return { vx: Math.cos(a) * speed, vy: Math.sin(a) * speed };
}

/** The Job Scam Mimic's coin burst: coins pop out and fly to the hero (they count as bonus coins). */
function coinBurst(e) {
  const entry = G.level && G.cache.get(G.level.key);
  if (!entry) return;
  const n = e.elite ? 8 : 6;
  for (let i = 0; i < n; i++) entry.rt.coins.push({ x: e.x + e.w / 2, y: e.y + 2, taken: false, magnet: 0, vx: (Math.random() - 0.5) * 3, vy: -2.5 - Math.random() * 2 });
  if (G.run) G.run.coinsTotal += n;
  floatText(e.x + e.w / 2, e.y - 10, '+' + n + ' COINS', '#fff0a0');
  Sound.sfx('loot');
}

/* ---- Reorg Warlock: the gravity spell (SPEC 7.8) ---- */
const SPELL_FRAMES = 360;
function castGravity(e) {
  G.spell = { t: SPELL_FRAMES, max: SPELL_FRAMES, src: e };
  G.ripple = { x: e.x + e.w / 2, y: e.y + e.h / 2, t: 0, out: true };
  Sound.sfx('ripple'); Sound.setWarp(true);
  floatText(e.x + e.w / 2, e.y - 12, 'GRAVITY BENDS!', '#d8b0ff', true);
}
function endSpell(snap) {
  if (!G.spell) return;
  G.spell = null;
  Sound.setWarp(false);
  if (snap) {
    Sound.sfx('whoosh');
    const h = G.hero;
    if (h) { floatText(h.x + h.w / 2, h.y - 16, 'GRAVITY RESTORED', '#ffffff'); G.ripple = { x: h.x + h.w / 2, y: h.y + 8, t: 0, out: false }; }
  }
}
function warlockBlink(e) {
  e.state = 'blink'; e.st = 26;
  const from = { x: e.x + e.w / 2, y: e.y + e.h / 2 };
  // pick a new perch nearby, over solid ground, inside the level
  let best = null;
  for (let k = 0; k < 12 && !best; k++) {
    const side = (k + G.t) % 2 ? 1 : -1;
    const nx = clamp(e.home.x + e.w / 2 + side * (40 + Math.random() * 50), 3 * TILE, G.world.totalPx - 3 * TILE);
    const gy = groundYAt(nx);
    if (gy != null && gy > 60) best = { x: nx - e.w / 2, y: gy - 56 - Math.random() * 10 - e.h / 2 };
  }
  if (best) e.blinkTo = best;
  sparks(from.x, from.y, 10, ['#b07af0', '#ffffff', '#7a5aa8'], 1.8);
  Sound.sfx('blink');
}

function updateEnemy(e) {
  const x0 = e.x;
  if (e.still) trainingStill(e); else updateEnemyBody(e); // (still: a training-room dummy, 63-training.js)
  if (e.quills && e.quills.length && G.t - e.quillT > QUILL_LIFE) e.quills = []; // (the ranger's arrows fall out: quillHit)
  // a pushed foe (shoveFoe) can't walk or lunge back toward the hero for SHOVE_HOLD frames: its own move that way is undone
  if (e.shoveT > 0) { e.shoveT--; const own = e.x - x0 - (e.shoveMoved || 0); if (own && Math.sign(own) === -e.shoveDir) e.x -= own; }
  e.shoveMoved = 0;
  e.freeT = e.stunT > 0 ? 0 : (e.freeT || 0) + 1; // frames since its last stun ended (launchFoe: RELAUNCH_FREE)
  // a foe the rogue's dash passed keeps looking the way the rogue came from a moment (rogueTurnBack), so the backstab
  // works on foes that turn quickly too (goblins turned within 4 frames)
  if (e.faceLock > 0) { e.faceLock--; e.face = e.lockFace; }
}
function updateEnemyBody(e) {
  if (e.dead) return;
  e.t++;
  if (e.flash > 0) e.flash--;
  if (e.warn > 0) e.warn--;
  if (e.kvx) { e.x += e.kvx; e.kvx *= FLIER_KB_DECAY; if (Math.abs(e.kvx) < 0.05) e.kvx = 0; }
  if (e.kvy) { e.y += e.kvy; e.kvy *= FLIER_KB_DECAY; if (Math.abs(e.kvy) < 0.05) e.kvy = 0; } // a flier launched or slammed by the monk
  shoveStep(e);
  if (e.stunT > 0) {
    // stunned by the knight's charge: frozen mid-attack (its timers wait), sliding to a stop under its knockback
    e.stunT--;
    // (a bashed ghost's clock runs on through the stun, so it can't be kept pinned: DESIGN-RULES 2.3)
    if (e.bashed && e.stunT <= 0) e.bashed = false;
    if (!(ENEMY_DEFS[e.type] || {}).fly && e.type !== 'spider') {
      e.vy = Math.min(e.vy + gravityNow(), 5); e.vx *= 0.85;
      if (moveX(e, e.vx)) e.vx = 0;
      moveY(e, e.vy, false);
      if (e.y > WORLD_H + 20) e.dead = true;
    } else if (e.jugVy !== undefined) {
      // a flier launched by the monk's dragon palm rises and falls like a thrown walker, with the monk, and stops at the
      // height it was launched from (it has no floor to land on) until the stun ends
      e.y += e.jugVy; e.jugVy = Math.min(5, e.jugVy + gravityNow());
      if (e.y > e.jugFloor) { e.y = e.jugFloor; e.jugVy = 0; }
    }
    if (e.stunT <= 0) e.jugVy = undefined;
    return;
  }
  // slowed by the ranger's Signature bow: it acts every other frame (moves, attacks and timers at half speed)
  if (e.slowT > 0) {
    e.slowT--;
    if (e.slowT % 8 === 0) G.particles.push({ x: e.x + Math.random() * e.w, y: e.y + Math.random() * e.h, vx: 0, vy: -0.3, life: 14, max: 14, c: '#9ad8ff', s: 1, g: 0 });
    if (e.slowT % 2) return;
  }
  const h = G.hero;
  const hx = h.x + h.w / 2, hy = h.y + h.h / 2;
  const ex = e.x + e.w / 2, ey = e.y + e.h / 2;
  const dx = hx - ex, dy = hy - ey;
  // (an elite's title now shows as its name tag, drawEnemyTags in 58-economy.js)
  switch (e.type) {
    case 'slime': {
      if (e.lungeCd > 0) e.lungeCd--;
      if (e.state === 'coil') {
        e.face = dx > 0 ? 1 : -1;
        walkerPhysics(e, 0);
        e.warn = e.st2;
        if (--e.st2 <= 0) { e.state = 'spring'; e.vy = -3; e.vx = e.face * 2 * FOE_SLOW; e.onGround = false; Sound.sfx('jump'); }
      } else if (e.state === 'spring') {
        e.vy = Math.min(e.vy + gravityNow(), 5);
        if (moveX(e, e.vx)) e.vx = 0;
        moveY(e, e.vy, false);
        if (e.onGround) { e.state = 'walk'; e.vx = 0; e.st = foeT(30); e.lungeCd = Math.round(130 * e.cdMul); } // spent: hit it now
        if (e.y > WORLD_H + 20) e.dead = true;
      } else if (e.state === 'spit') {
        e.face = dx > 0 ? 1 : -1;
        walkerPhysics(e, 0);
        e.warn = e.st2;
        if (--e.st2 <= 0) {
          spawnProj({ friendly: false, kind: 'gunk', x: ex + e.face * 6, y: e.y + 2, vx: e.face * clamp(Math.abs(dx) / 50, 0.8, 1.8), vy: -2.6, grav: 0.15, dmg: 1, life: 150 });
          if (foeTrick(e, 'globs2')) spawnProj({ friendly: false, kind: 'gunk', x: ex + e.face * 6, y: e.y + 2, vx: e.face * clamp(Math.abs(dx) / 50, 0.8, 1.8) * 1.7, vy: -2.6, grav: 0.15, dmg: 1, life: 150 });
          Sound.sfx('spit'); e.state = 'walk'; e.cd = Math.round((200 + Math.random() * 60) * e.cdMul); e.warn = 0;
        }
      } else {
        walkerPhysics(e, 0.45);
        if (foeTrick(e, 'lunge') && !(e.lungeCd > 0) && e.st === 0 && e.onGround && Math.abs(dx) < LUNGE_REACH && Math.abs(dy) < 24 && !pitAhead(ex, dx > 0 ? 1 : -1, 46)) { e.state = 'coil'; e.st2 = foeT(LUNGE_TELL); break; }
        if (--e.cd <= 0) {
          if (e.seq >= 1 && Math.abs(dx) < 110 && Math.abs(dy) < 40 && e.onGround) { e.state = 'spit'; e.st2 = foeT(30); }
          else e.cd = foeT(30);
        }
      }
      break;
    }
    case 'bot': {
      if (e.state === 'aim' || e.state === 'aim2') {
        e.vx = 0; e.face = dx > 0 ? 1 : -1;
        walkerPhysics(e, 0);
        if (e.cd < foeT(18)) e.warn = e.cd;
        if (--e.cd <= 0) {
          spawnProj({ friendly: false, kind: 'stamp', x: ex + e.face * 10, y: e.state === 'aim2' && foeTrick(e, 'high') ? e.y - 10 : e.y + 6, vx: 2.2 * e.face, vy: 0, dmg: 1, life: 140 });
          Sound.sfx('stamp');
          // later zones: a 2-shot burst
          if (e.state === 'aim' && (foeTrick(e, 'burst') || e.elite)) { e.state = 'aim2'; e.cd = foeT(16); }
          else { e.state = 'walk'; e.cd = Math.round(150 * e.cdMul); }
        }
      } else {
        walkerPhysics(e, 0.35);
        if (--e.cd <= 0 && Math.abs(dx) < 150 && Math.abs(dy) < 48) { e.state = 'aim'; e.cd = foeT(36); }
      }
      break;
    }
    case 'goblin': {
      e.face = dx > 0 ? 1 : -1;
      e.vy = Math.min(e.vy + gravityNow(), 5);
      if (e.state === 'throw') {
        e.warn = e.st2;
        if (--e.st2 <= 0) {
          spawnProj({ friendly: false, kind: 'coin', x: ex + e.face * 6, y: e.y + 2, vx: e.face * clamp(Math.abs(dx) / 55, 1, 2.4), vy: -3.2, grav: 0.15, dmg: 1, life: 160 });
          Sound.sfx('coinThrow');
          if (!e.burst && (foeTrick(e, 'burst') || e.elite)) { e.burst = true; e.st2 = foeT(12); } // second coin of the burst
          else { e.burst = false; e.state = 'idle'; }
        }
      } else if (foeTrick(e, 'backhop') && e.onGround && e.state !== 'hop' && !(e.st > 0) && e.t > (e.backAt || 0) && Math.abs(dx) < BACKHOP_REACH && Math.abs(dy) < 30 && !pitAhead(ex, -e.face, 50)) {
        // away from the hero, still facing them, and a throw soon after it lands
        e.vy = -3.2; e.vx = -e.face * 1.5; e.state = 'hop'; e.alt = true; e.cd = foeT(34); e.backAt = e.t + Math.round(170 * e.cdMul);
        Sound.sfx('jump');
      } else if (--e.cd <= 0 && Math.abs(dx) < 170 && Math.abs(dy) < 80 && e.onGround) {
        e.alt = !e.alt;
        // (a hop that would land in a pit becomes a throw: it hops to reposition, and needn't cross to hit you)
        if (e.alt && pitAhead(ex, e.face, 1.1 * (7.2 / Math.max(0.05, gravityNow())) + e.w + 6)) e.alt = false;
        if (e.alt && hazardOnFloor(ex + e.face * 1.1 * (7.2 / Math.max(0.05, gravityNow())), e.y + e.h)) e.alt = false; // (or in a hazard)
        if (e.alt) { e.vy = -3.6; e.vx = e.face * 1.1; e.state = 'hop'; }
        else { e.state = 'throw'; e.st2 = foeT(GOBLIN_WINDUP); }
        e.cd = Math.round(90 * e.cdMul);
      }
      if (e.onGround && e.state === 'hop' && e.vy >= 0) { e.vx = 0; e.state = 'idle'; }
      const hit = moveX(e, e.vx);
      if (hit) e.vx = 0;
      const air = !e.onGround;
      moveY(e, e.vy, false);
      if (air && e.onGround) { e.vx = 0; if (e.state === 'hop') e.state = 'idle'; }
      if (e.y > WORLD_H + 20) e.dead = true;
      break;
    }
    case 'bat': {
      if (e.state === 'windup') {
        // the swoop's tell (user report 2026-12-19: "the bat rushes you without warning"): it stops, pulls up and
        // back from the hero, flashes "!" and screeches, then dives at where the hero is when it ends
        e.warn = e.st; e.face = dx > 0 ? 1 : -1;
        e.y -= 0.35; e.x -= e.face * 0.25;
        if (--e.st <= 0) {
          const d = Math.hypot(dx, dy) || 1, sp = 2.4 * FOE_SLOW;
          e.vx = (dx / d) * sp; e.vy = (dy / d) * sp; e.state = 'swoop'; e.st = foeT(50); e.cd = foeT(120);
          Sound.sfx('swoosh');
        }
      } else if (e.state === 'swoop') {
        e.x += e.vx; e.y += e.vy; e.vy -= 0.06 * FOE_SLOW * FOE_SLOW; // the swoop in slow motion: same curve
        if (--e.st <= 0 || e.y < e.home.y - 4) {
          if (foeTrick(e, 'dive2') && !e.dived && Math.abs(dx) < 110 && dy > 6 && h.dead === 0) { e.dived = true; e.state = 'windup'; e.st = foeT(BAT_WINDUP); Sound.sfx('screech'); }
          else { e.dived = false; e.state = 'return'; }
        }
      } else if (e.state === 'return') {
        e.y += (e.home.y - e.y) * 0.05; e.x += Math.sign(e.home.x - e.x) * 0.6;
        // back to patrolling: centre the patrol so its path passes where the bat is now (no jump)
        if (Math.abs(e.y - e.home.y) < 2) { e.state = 'fly'; e.home.x = e.x - Math.sin(e.t * 0.02) * 36; }
      } else {
        // glide along the patrol path rather than being put on it each frame: after a swoop or a knockback the bat
        // flies back to it instead of teleporting there (user report 2026-12-18). The path itself moves at most
        // 0.72 px a frame each way, so these caps leave normal flight unchanged.
        const tx = e.home.x + Math.sin(e.t * 0.02) * 36, ty = e.home.y + Math.sin(e.t * 0.09) * 8;
        if (Math.abs(e.kvx || 0) < 0.3) e.x += clamp(tx - e.x, -BAT_GLIDE, BAT_GLIDE); // let a knockback show first
        e.y += clamp(ty - e.y, -BAT_GLIDE, BAT_GLIDE);
        e.face = Math.cos(e.t * 0.02) > 0 ? 1 : -1;
        // jargon bomb when passing over the hero (telegraphed: the bat flashes and shouts, then drops it)
        if (e.bombT > 0) {
          e.warn = e.bombT;
          if (--e.bombT === 0) {
            spawnProj({ friendly: false, kind: 'jargon', x: ex, y: e.y + e.h, vx: 0, vy: 0.4, grav: 0.12, dmg: 1, life: 200 });
            Sound.sfx('spit'); e.cd2 = Math.round(170 * e.cdMul);
          }
        } else if (e.seq >= 1 && --e.cd2 <= 0 && Math.abs(dx) < 16 && dy > 24 && dy < 130) { e.bombT = foeT(16); floatText(ex, e.y - 6, buzzword(), '#e0b8ff'); }
        else if (--e.cd <= 0 && Math.abs(dx) < 90 && dy > 10 && dy < 90) {
          e.state = 'windup'; e.st = foeT(BAT_WINDUP); e.face = dx > 0 ? 1 : -1;
          if (Math.abs(ex - G.cam.x - W / 2) < W / 2 + 10) Sound.sfx('screech');
        }
      }
      if (e.t % 240 === 0 && Math.abs(dx) < 200) floatText(ex, e.y - 6, buzzword(), '#e0b8ff');
      break;
    }
    case 'ghost': {
      const ph = e.t % GHOST_CYCLE;
      e.alpha = ghostAlpha(ph);
      if (e.alpha <= 0.6 && Math.abs(dx) < 56 && Math.abs(dy) < 60) {
        // faint, it backs away from a hero close by, so it doesn't turn solid on top of them
        e.x -= (Math.sign(dx) || 1) * 0.6; e.y += (e.home.y - 14 - e.y) * 0.03; e.face = dx > 0 ? 1 : -1;
        break;
      }
      if (Math.abs(dx) < 140 && Math.abs(dy) < 100) { e.x += Math.sign(dx) * 0.35; e.y += Math.sign(dy) * 0.2; e.face = dx > 0 ? 1 : -1; }
      else { e.x += Math.sin(e.t * 0.015) * 0.3; e.y = e.home.y + Math.sin(e.t * 0.05) * 6; }
      // "read receipt" orb: the eyes glow, then a slow, weakly homing orb that fades out
      if (e.glowT > 0) {
        e.warn = e.glowT;
        if (--e.glowT === 0 && e.alpha > 0.9) {
          const v = aimAt(ex, ey, 0.9);
          spawnProj({ friendly: false, kind: 'receipt', x: ex, y: ey, vx: v.vx, vy: v.vy, homing: 100, turn: 0.022, dmg: 1, life: 170, fade: 40, ghostly: true });
          Sound.sfx('boo');
        }
      } else if (e.seq >= 1 && ph < 140 && Math.abs(dx) < 150 && Math.abs(dy) < 100) {
        // the orb opens each solid spell; an elite sends a second one later in it (and every one, once it has learned orb2)
        const spell = Math.floor(e.t / GHOST_CYCLE) * 2 + ((e.elite || foeTrick(e, 'orb2')) && ph >= 78 ? 1 : 0);
        if (e.orbAt !== spell) { e.orbAt = spell; e.glowT = foeT(24); }
      }
      break;
    }
    case 'wisp': {
      const near = Math.abs(dx) < 220 && Math.abs(dy) < 130;
      if (near) {
        const side = ex < hx ? -1 : 1;
        const tx = clamp(hx + side * 90, e.home.x - 160, e.home.x + 160), ty = clamp(hy - 34, e.home.y - 30, e.home.y + 24);
        e.x += clamp(tx - ex, -0.6, 0.6); e.y += clamp(ty - ey, -0.5, 0.5) + Math.sin(e.t * 0.1) * 0.3;
        e.face = dx > 0 ? 1 : -1;
        if (e.state === 'charge') {
          e.warn = e.st;
          if (--e.st <= 0) {
            for (const off of foeTrick(e, 'letters5') ? [-0.6, -0.3, 0, 0.3, 0.6] : [-0.28, 0, 0.28]) { const v = aimAt(ex, ey, 1.5, off); spawnProj({ friendly: false, kind: 'envelope', x: ex, y: ey, vx: v.vx, vy: v.vy, dmg: 1, life: 160, ghostly: true }); }
            Sound.sfx('envelope'); e.state = 'idle'; e.cd = Math.round(150 * e.cdMul);
          }
        } else if (--e.cd <= 0) { e.state = 'charge'; e.st = foeT(24); }
      } else { e.y += (e.home.y + Math.sin(e.t * 0.05) * 5 - e.y) * 0.05; e.x += (e.home.x - e.x) * 0.01; e.state = 'idle'; }
      break;
    }
    case 'keeper': {
      e.vy = Math.min(e.vy + gravityNow(), 5);
      const near = Math.abs(dx) < 150 && Math.abs(dy) < 50;
      if (e.state === 'raise') {
        e.vx = 0; e.warn = e.st;
        if (--e.st <= 0) { e.state = 'strike'; e.st = foeT(10); e.strikeT = 0; Sound.sfx('sword'); shake(1); }
      } else if (e.state === 'strike') {
        e.vx = 0; e.strikeT = (e.strikeT || 0) + 1; // drawKeeperClub's swing
        const box = { x: e.face > 0 ? e.x + e.w - 2 : e.x - 20, y: e.y - 2, w: 22, h: e.h + 2 };
        if (h.dead === 0 && rectsOverlap(box, heroHurtBox(h))) hurtHero(1, ex);
        if (--e.st <= 0) {
          if (foeTrick(e, 'backswing') && !e.swung && Math.abs(dx) < 60) { e.swung = true; e.state = 'raise'; e.st = e.raiseLen = foeT(BACKSWING_TELL); }
          else { e.swung = false; e.state = 'recover'; e.st = foeT(54); }
        }
      } else if (e.state === 'recover') {
        e.vx *= 0.8;
        if (e.t % 14 === 0) G.particles.push({ x: ex + e.face * 3, y: e.y + 1, vx: e.face * 0.3, vy: -0.4, life: 16, max: 16, c: '#8ad0ff', s: 1, g: 0.03 });
        if (--e.st <= 0) { e.state = 'walk'; e.cd = foeT(30); }
      } else {
        // walks slowly and turns to face the hero after a short delay (so you can get behind it)
        if (near) { if (sign(dx) !== e.face) { if (++e.turnT > (foeTrick(e, 'quickturn') ? 26 : 40)) { e.face = -e.face; e.turnT = 0; } } else e.turnT = 0; }
        if (e.st > 0) { e.st--; e.vx *= 0.9; } else e.vx = (near ? 0.3 : 0.22) * e.face;
        if (--e.cd <= 0 && near && sign(dx) === e.face && Math.abs(dx) < 34 && Math.abs(dy) < 24) { e.state = 'raise'; e.st = e.raiseLen = foeT(34 * Math.max(0.8, e.cdMul * FOE_SLOW)); }
      }
      const hitWall = moveX(e, e.vx);
      moveY(e, e.vy, false);
      if (e.onGround && (e.state === 'walk' || e.state === 'idle') && e.st === 0) {
        const fx = e.face > 0 ? e.x + e.w + 2 : e.x - 2;
        if (hitWall || tileAtPx(fx, e.y + e.h + 4) === 0 || hazardAhead(e)) { e.face = -e.face; e.turnT = 0; }
      }
      if (e.y > WORLD_H + 20) e.dead = true;
      break;
    }
    case 'intern': {
      e.vy = Math.min(e.vy + gravityNow(), 5);
      if (e.state === 'crouch') {
        // the pit leap's wind-up: it squats, trembling, "!" over it, then springs at the far side
        e.vx = 0; e.warn = e.st2;
        if (--e.st2 <= 0) {
          e.state = 'leap'; e.vy = -IMP_LEAP_VY; Sound.sfx('jump');
          const g0 = Math.max(0.05, gravityNow()), drop = e.leapY != null ? e.leapY - (e.y + e.h) : 0; // + = lower landing
          const disc = IMP_LEAP_VY * IMP_LEAP_VY + 2 * g0 * drop;
          const t = disc > 0 ? (IMP_LEAP_VY + Math.sqrt(disc)) / g0 : (2 * IMP_LEAP_VY) / g0;
          e.vx = e.face * Math.min(IMP_LEAP_VX_MAX, Math.max(1, e.leapDist / t)); // too far: it falls short, into the pit
        }
      } else if (e.onGround) {
        e.vx *= 0.7;
        if (e.state === 'leap') e.state = '';
        if (--e.cd <= 0) {
          const chase = Math.abs(dx) < 170 && Math.abs(dy) < 60;
          e.face = chase ? (dx > 0 ? 1 : -1) : (Math.random() < 0.5 ? -1 : 1);
          e.vy = -2.6 - Math.random() * 0.8; e.vx = e.face * (chase ? 1.4 : 0.5);
          e.cd = Math.round((24 + Math.random() * 22) * e.cdMul);
          // a pit (or water) anywhere its hop could land (user reports 2026-12-19: a step down toward the hero is not a
          // pit; a hop carries ~40-50 px, so looking 20 px ahead let them hop in). Wandering, it stays put. Chasing, it
          // crouches ~0.5 s and leaps for the far side ("give the enemies with jump a longer wind up jump to get over
          // the pit"); a pit too wide to clear, it falls into, so none pile up on the edge where the hero lands
          const air = (2 * Math.abs(e.vy)) / Math.max(0.05, gravityNow()), reach = Math.abs(e.vx) * air + e.w;
          const pit = pitAhead(ex, e.face, reach + 6);
          if (pit && chase) {
            e.vx = 0; e.vy = 0; e.state = 'crouch'; e.st2 = foeT(IMP_CROUCH);
            e.leapDist = (pit.far != null ? pit.far : pit.near + 80) + 10; e.leapY = pit.farY;
          } else if (pit || (!chase && hazardOnFloor(ex + e.face * reach * 0.8, e.y + e.h))) e.vx = 0; // (chasing, it hops right into a hazard)
        }
      }
      if (e.st > 0) e.st--;
      if (moveX(e, e.vx)) e.vx = -e.vx * 0.5;
      moveY(e, e.vy, false);
      if (e.y > WORLD_H + 20) e.dead = true;
      break;
    }
    case 'spider': {
      const topY = e.home.y, lowY = e.ground - 30 - e.h / 2;
      if (e.state === 'idle') {
        e.y = topY + Math.sin(e.t * 0.05) * 2;
        if (e.cd > 0) e.cd--;
        else if (Math.abs(dx) < 40 && dy > 0) { e.state = 'twitch'; e.st = foeT(20); Sound.sfx('skitter'); }
      } else if (e.state === 'twitch') {
        e.warn = e.st; e.x = e.home.x + Math.sin(e.t * 1.7);
        if (--e.st <= 0) { e.state = 'drop'; e.x = e.home.x; }
      } else if (e.state === 'drop') {
        e.y = Math.min(lowY, e.y + 3 * FOE_SLOW);
        if (e.y >= lowY) { e.state = 'hang'; e.st = foeT(100); }
      } else if (e.state === 'hang') {
        e.y = lowY + Math.sin(e.t * 0.08) * 2; e.face = dx > 0 ? 1 : -1;
        const k = foeT(100) - e.st;
        if (k === foeT(26) || k === foeT(66)) e.webT = foeT(14);
        if (e.webT > 0) {
          e.warn = e.webT;
          if (--e.webT === 0) { spawnProj({ friendly: false, kind: 'web', x: ex + e.face * 6, y: ey, vx: e.face * 1.8, vy: clamp(dy / 60, -0.6, 0.6), dmg: 0, life: 120 }); Sound.sfx('spit'); }
        }
        if (--e.st <= 0) e.state = 'climb';
      } else if (e.state === 'climb') {
        e.y -= 1;
        if (e.y <= topY) { e.y = topY; e.state = 'idle'; e.cd = Math.round(90 * e.cdMul); }
      }
      break;
    }
    case 'mimic': {
      e.vy = Math.min(e.vy + gravityNow(), 5);
      if (e.state === 'idle' || e.state === 'closed') {
        e.state = 'closed';
        if (e.cd > 0) e.cd--;
        else if (Math.abs(dx) < 44 && Math.abs(dy) < 30) { e.state = 'twitch'; e.st = foeT(30); Sound.sfx('rattle'); }
        if (e.t % 60 === 0) G.particles.push({ x: e.x + 4 + Math.random() * 8, y: e.y + 2, vx: 0, vy: -0.2, life: 16, max: 16, c: '#fff4b0', s: 1, g: 0 });
      } else if (e.state === 'twitch') {
        e.warn = e.st; e.face = dx > 0 ? 1 : -1;
        if (--e.st <= 0) { e.state = 'bite'; e.vy = -3; e.vx = e.face * 1.7; e.st = 40; Sound.sfx('bite'); }
      } else if (e.state === 'bite') {
        if ((e.onGround && e.st < 34) || --e.st <= 0) {
          e.vx = 0;
          if (foeTrick(e, 'bite2') && !e.bitten && Math.abs(dx) < 60) { e.bitten = true; e.state = 'twitch'; e.st = foeT(24); Sound.sfx('rattle'); }
          else { e.bitten = false; e.state = 'rest'; e.st = foeT(60); }
        }
      } else if (e.state === 'rest') {
        e.vx *= 0.8;
        if (--e.st <= 0) { e.state = 'closed'; e.cd = foeT(60); }
      }
      if (moveX(e, e.vx)) e.vx = 0;
      moveY(e, e.vy, false);
      if (e.y > WORLD_H + 20) e.dead = true;
      break;
    }
    case 'warlock': {
      const near = Math.abs(dx) < 260 && Math.abs(dy) < 150; // on screen or near it
      e.face = dx > 0 ? 1 : -1;
      if (e.state === 'blink') {
        e.alpha = e.st > 13 ? (e.st - 13) / 13 : (13 - e.st) / 13;
        if (e.st === 13 && e.blinkTo) { e.x = e.blinkTo.x; e.y = e.blinkTo.y; e.home = { x: e.x, y: e.y }; e.blinkTo = null; sparks(e.x + e.w / 2, e.y + e.h / 2, 10, ['#b07af0', '#ffffff'], 1.8); }
        if (--e.st <= 0) { e.state = 'idle'; e.alpha = 1; }
      } else if (e.state === 'cast') {
        e.warn = e.st;
        e.y = e.home.y + Math.sin(e.t * 0.3);
        if (--e.st <= 0) { castGravity(e); e.state = 'idle'; e.cd2 = foeT(480 + Math.random() * 120); }
      } else {
        e.y = e.home.y + Math.sin(e.t * 0.05) * 3;
        if (near) {
          if (--e.cd2 <= 0) { if (!G.spell) { e.state = 'cast'; e.st = foeT(60); Sound.sfx('chant'); } else e.cd2 = foeT(60); }
          // a rune bolt, now with a tell: the staff glows and "!" flashes first (2026-12-19)
          if (e.runeT > 0) {
            e.warn = e.runeT;
            if (--e.runeT === 0) {
              const v = aimAt(ex, ey, 0.8);
              spawnProj({ friendly: false, kind: 'rune', x: ex + e.face * 6, y: e.y + 4, vx: v.vx, vy: v.vy, dmg: 1, life: 240, ghostly: true });
              Sound.sfx('rune'); e.cd = Math.round(170 * e.cdMul);
            }
          } else if (e.state !== 'cast' && --e.cd <= 0 && Math.abs(dx) < 190) e.runeT = foeT(WARLOCK_WINDUP);
        }
      }
      break;
    }
    default: break;
  }
  // contact damage
  if (enemyHarmful(e) && h.dead === 0 && h.slipT === 0 && h.chargeT === 0 && rectsOverlap(e, heroHurtBox(h))) {
    const r = hurtHero(1, ex);
    if (r === 'blocked') {
      e.vx = -Math.sign(dx) * 2.5; e.st = 12;
      if (!WALKERS.has(e.type) && e.type !== 'spider' && e.type !== 'warlock') e.x -= Math.sign(dx) * 10;
    }
  }
}

function drawEnemy(g, e, ox, oy) {
  if (e.dead) return;
  // (struck by the knight's string, it shakes side to side through the hit pause, less and less: meleeHit)
  const jolt = G.hitstop > 0 && e.shookAt === G.stopAt && e.shookLen ? (G.hitstop % 2 ? 1 : -1) * Math.ceil((2 * G.hitstop) / e.shookLen) : 0;
  const x = Math.round(e.x - ox) + jolt, y = Math.round(e.y - oy);
  const left = e.face < 0;
  const el = e.elite ? 1 : 0; // elite sprites carry a 1 px gold trim
  const pick = (spr) => {
    const s = e.elite ? eliteSprite(spr) : spr;
    return e.flash > 0 && e.flash % 2 ? (left ? s.fl : s.fr) : left ? s.l : s.r;
  };
  switch (e.type) {
    case 'slime': {
      const spit = e.state === 'spit';
      if (e.state === 'coil') { g.drawImage(pick(Spr.slime[2]), x - 2 + (G.t % 4 < 2 ? 1 : 0), y + e.h - 11 - el, 18, 11); break; } // squashed flat, about to spring
      const f = spit ? (e.st2 % 8 < 4 ? 2 : 0) : e.st > 0 ? 1 : [0, 1, 0, 2][Math.floor(e.t / 8) % 4];
      g.drawImage(pick(Spr.slime[f]), x - 1, y + e.h - 16 - el);
      const led = Math.floor(e.t / 3) % 10;
      const lx = x - 1 + 3 + (led < 5 ? led : 9 - led) * 2;
      g.fillStyle = spit ? '#ffffff' : '#ff3a3a'; g.fillRect(lx + el, y + e.h - 16 + [8, 9, 7][f], 2, 1);
      break;
    }
    case 'bot':
      g.drawImage(pick(Spr.bot[e.state === 'aim' || e.state === 'aim2' ? 2 : Math.floor(e.t / 10) % 2]), x - 2, y + e.h - 16 - el);
      if (e.state === 'aim2' && foeTrick(e, 'high') && !(e.stunT > 0)) { g.fillStyle = G.t % 6 < 3 ? '#ffffff' : '#ff4a3a'; g.fillRect(x + e.w / 2 + e.face * 9 - 2, y - 12, 5, 5); } // the next stamp, held up high: duck
      break;
    case 'goblin': g.drawImage(pick(Spr.goblin[e.state === 'throw' ? 2 : !e.onGround ? 1 : e.cd < 10 ? 1 : 0]), x - 2, y + e.h - 18 - el); break;
    case 'bat': g.drawImage(pick(Spr.bat[Math.floor(e.t / 6) % 2]), x - 3, y - 3); break;
    case 'ghost': {
      const ph = e.t % GHOST_CYCLE, warn = !(e.stunT > 0) && ph >= GHOST_SOLID - GHOST_WARN && ph < GHOST_SOLID && Math.floor(ph / 4) % 2;
      g.globalAlpha = clamp(warn ? 0.65 : e.alpha, 0.1, 1); // see-through while out of reach; a flicker says it is about to go
      g.drawImage(pick(Spr.ghost[Math.floor(e.t / 12) % 2]), x - 2, y - 2);
      if (e.glowT > 0) { const d = painter(g); d.r(x + 2, y - 3, 3, 2, '#3a8af0'); d.r(x + 7, y - 3, 3, 2, '#3a8af0'); }
      g.globalAlpha = 1;
      break;
    }
    case 'wisp': g.drawImage(pick(Spr.wisp[e.state === 'charge' ? 2 : Math.floor(e.t / 7) % 2]), x - 2, y - 2); break;
    case 'keeper': {
      const stun = e.stunT > 0; // stunned: the shield drops (the recover pose), "OPEN!" over the stars
      const f = stun ? 'recover' : e.state === 'raise' ? 'raise' : e.state === 'strike' ? 'strike' : e.state === 'recover' ? 'recover' : Math.abs(e.vx) > 0.05 && Math.floor(e.t / 12) % 2 ? 'walk1' : 'walk0';
      g.drawImage(pick(Spr.keeper[f]), x - 3, y + e.h - 22 - el);
      drawKeeperClub(g, e, x, y - el, stun);
      if ((e.state === 'recover' || stun) && G.t % 20 < 12) drawText(g, 'OPEN!', x + e.w / 2, y - (stun ? 24 : 10), '#a0ffa0', { align: 'center', outline: '#140c1c' });
      break;
    }
    case 'intern': {
      const ix = x + e.w / 2 - (e.face < 0 ? 10 : 6), iy = y + e.h - 16 - el; // 16x16 art, body over the 8x8 hitbox, cup ahead
      if (e.state === 'crouch' && !(e.stunT > 0)) g.drawImage(pick(Spr.intern[0]), ix - 1 + (G.t % 4 < 2 ? 1 : 0), iy + 4, 18, 12); // squatting to leap
      else g.drawImage(pick(Spr.intern[e.onGround ? 0 : 1]), ix, iy);
      break;
    }
    case 'spider': {
      const d = painter(g);
      const topY = Math.round(e.home.y - 70 - oy);
      d.r(x + Math.round(e.w / 2), topY, 1, y - topY + 1, e.state === 'twitch' && e.t % 4 < 2 ? '#ffffff' : '#d8d0e0');
      g.drawImage(pick(Spr.spider[e.webT > 0 ? 2 : e.state === 'drop' || e.state === 'climb' || e.state === 'twitch' ? Math.floor(e.t / 3) % 2 : Math.floor(e.t / 14) % 2]), x - 2, y - 1);
      break;
    }
    case 'mimic': {
      const f = e.state === 'bite' || e.state === 'rest' ? 'open' : e.state === 'twitch' && e.t % 6 < 3 ? 'twitch' : 'closed';
      const jig = e.state === 'twitch' ? Math.round(Math.sin(e.t * 1.9)) : 0;
      g.drawImage(pick(Spr.mimic[f]), x - 1 + jig, y + e.h - 14 - el);
      break;
    }
    case 'warlock': {
      g.globalAlpha = clamp(e.alpha, 0, 1);
      g.drawImage(pick(Spr.warlock[e.state === 'cast' || e.runeT > 0 ? 2 : Math.floor(e.t / 16) % 2]), x - 2, y - 3);
      g.globalAlpha = 1;
      if (e.state === 'cast') {
        // runes circle the raised staff
        const d = painter(g), sx = x + e.w / 2 + e.face * 7, sy = y - 4;
        for (let i = 0; i < 4; i++) { const a = e.t * 0.2 + (i * Math.PI) / 2, r = 6 + (60 - e.st) * 0.1; d.r(sx + Math.cos(a) * r, sy + Math.sin(a) * r * 0.6, 2, 2, i % 2 ? '#d8b0ff' : '#8a5ad8'); }
      }
      break;
    }
    default: break;
  }
  // telegraph: blinking "!" over enemies about to attack
  if (e.warn > 0 && e.warn % 6 < 4) drawText(g, '!', x + e.w / 2, y - 9, '#ffe040', { align: 'center', outline: '#3a0a14' });
}

/**
 * The Gatekeeper's club (user report 2026-12-19: "gatekeeper attacks don't show a weapon being swung"). Drawn live so
 * it can move: held down at its side while it walks; hauled up behind its head in the wind-up, trembling at the top;
 * swung over the shield and slammed down in front in the strike, with a white arc over the strike's reach; left in the
 * ground while it recovers or is stunned (its open moments). The angle is from straight up, toward the way it faces.
 */
function drawKeeperClub(g, e, x, y, stun) {
  const d = painter(g), face = e.face || 1;
  const px = x + e.w / 2 - face, py = y + 5; // the shoulder
  let a, arc = 0;
  const ease = (t) => 1 - (1 - t) * (1 - t);
  if (e.state === 'raise' && !stun) {
    const len = Math.max(1, e.raiseLen || 34), p = clamp(1 - e.st / len, 0, 1);
    a = 2.6 - 3.5 * ease(Math.min(1, p * 1.4)); // up from the side to behind the head
    if (p > 0.72) a += Math.sin(G.t * 1.7) * 0.06; // trembling, about to come down
  } else if (e.state === 'strike' && !stun) {
    const k = clamp((e.strikeT || 0) / 3, 0, 1); // the swing takes 3 frames, then the club lies where it hit
    a = -0.9 + 2.95 * k; arc = 1 - clamp(((e.strikeT || 0) - 3) / 6, 0, 1);
  } else if (e.state === 'recover' || stun) a = 2.05; // in the ground in front
  else a = 2.75 + Math.sin(e.t * 0.08) * 0.05; // at its side
  const dx = Math.sin(a) * face, dy = -Math.cos(a);
  if (arc > 0) {
    // the swing's arc, over the strike's reach
    g.globalAlpha = 0.75 * arc;
    for (let s = -0.9; s <= Math.min(a, 2.05); s += 0.08) {
      const ax = px + Math.sin(s) * face * 19, ay = py - Math.cos(s) * 19;
      d.r(Math.round(ax), Math.round(ay), 2, 2, s > a - 0.5 ? '#ffffff' : '#c8d8ff');
    }
    g.globalAlpha = 1;
  }
  for (let r = 2; r <= 11; r++) d.r(Math.round(px + dx * r), Math.round(py + dy * r), 2, 2, '#6a4422'); // the handle
  const hx = Math.round(px + dx * 14), hy = Math.round(py + dy * 14);
  d.r(hx - 3, hy - 3, 7, 7, '#140c1c'); d.r(hx - 2, hy - 2, 5, 5, '#8a8a9a'); d.r(hx - 2, hy - 2, 5, 1, '#c8c8d8'); // the iron head
  d.p(hx - 3, hy, '#c8c8d8'); d.p(hx + 3, hy, '#c8c8d8'); d.p(hx, hy - 3, '#c8c8d8'); d.p(hx, hy + 3, '#c8c8d8'); // studs
}

/**
 * Stunned (the knight's charge): three stars circling over its head. Drawn after the health bar and above it, a dark
 * edge round each, so the bar doesn't hide them (user report 2026-12-19: "the health bar of enemies covers up the
 * swirling stun stars").
 */
/** The wizard's setup on a foe: chilled, an ice crust round its feet and ice on its head; frozen solid, a block of ice
 *  round it (glints too: spellStateFx). Both blink in their last half second. */
function drawSpellState(g, e, ox, oy) {
  if (e.dead) return;
  const fr = frozenSolid(e), ch = !fr && chilled(e);
  if (!fr && !ch) return;
  if ((fr ? e.frozenUntil : e.chillUntil) - G.t < 30 && G.t % 6 < 3) return;
  const x = Math.round(e.x - ox), y = Math.round(e.y - oy), b = y + e.h;
  // an elite can't be held still (stunEnemy), so frozen it keeps the crust and carries the mark, as a boss does
  const held = !(e.elite && e.type !== 'keeper');
  if (fr && !held) { drawFrostMark(g, e, e.x + e.w + 5, e.y + 2, ox, oy); }
  if (ch || !held) {
    g.fillStyle = '#9ad8ff'; g.fillRect(x - 1, b - 4, e.w + 2, 4);
    g.fillStyle = '#e8f6ff'; for (let i = 0; i < e.w + 2; i += 3) g.fillRect(x - 1 + i, b - 4 - (i % 2), 1, 2);
    g.fillStyle = '#bfe8ff'; g.fillRect(x + 1, y - 1, e.w - 2, 1); g.fillStyle = '#ffffff'; g.fillRect(x + 2, y - 2, 1, 1); g.fillRect(x + e.w - 3, y - 2, 1, 1);
    return;
  }
  const bx = x - 3, by = y - 3, bw = e.w + 6, bh = e.h + 4;
  g.globalAlpha = 0.45; g.fillStyle = '#9ad8ff'; g.fillRect(bx, by, bw, bh); g.globalAlpha = 1;
  g.fillStyle = '#4a8ad8'; g.fillRect(bx, by, bw, 1); g.fillRect(bx, by + bh - 1, bw, 1); g.fillRect(bx, by, 1, bh); g.fillRect(bx + bw - 1, by, 1, bh);
  g.fillStyle = '#ffffff'; g.fillRect(bx + 2, by + 2, 1, 4); g.fillRect(bx + 3, by + 2, 2, 1); g.fillRect(bx + bw - 4, by + bh - 5, 1, 3);
}
/** The frost mark (user request 2026-12-22, of bosses: "make sure the mark appears visually too"): a snowflake, small and
 *  pale while chilled, bigger, white and pulsing in a blue glow once frozen (what the lightning shatters), centred on
 *  (wx, wy) in the world; a boss carries it over its head, a frozen elite beside its head. It blinks in its last half
 *  second, as the crust and block do. */
function drawFrostMark(g, o, wx, wy, ox, oy) {
  const fr = frozenSolid(o);
  if (!fr && !chilled(o)) return;
  if ((fr ? o.frozenUntil : o.chillUntil) - G.t < 30 && G.t % 6 < 3) return;
  const cx = Math.round(wx - ox), cy = Math.round(wy - oy), r = fr ? 4 : 2;
  const flake = (dx, dy, col) => {
    g.fillStyle = col; g.fillRect(cx - r + dx, cy + dy, 2 * r + 1, 1); g.fillRect(cx + dx, cy - r + dy, 1, 2 * r + 1);
    for (let i = 1; i < r; i++) for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.fillRect(cx + sx * i + dx, cy + sy * i + dy, 1, 1);
  };
  if (fr) { g.globalAlpha = 0.3 + 0.2 * Math.sin(G.t * 0.3); g.fillStyle = '#7ac8ff'; for (let i = -r - 2; i <= r + 2; i++) { const w = r + 2 - Math.abs(i); g.fillRect(cx - w, cy + i, 2 * w + 1, 1); } g.globalAlpha = 1; }
  flake(1, 1, '#1a3a6a'); // (a dark shadow, so it reads on any sky)
  flake(0, 0, fr ? '#ffffff' : '#bfe8ff');
  if (fr) { g.fillStyle = '#7ac8ff'; for (const [dx, dy] of [[-r, -1], [-r, 1], [r, -1], [r, 1], [-1, -r], [1, -r], [-1, r], [1, r]]) g.fillRect(cx + dx, cy + dy, 1, 1); }
}
/** The ranger's arrows stuck in a foe (quillHit): a shaft out of the side it came from, red fletching at the end. */
function drawQuills(g, e, ox, oy) {
  if (e.dead || !e.quills || !e.quills.length) return;
  const jolt = G.hitstop > 0 && e.shookAt === G.stopAt && e.shookLen ? (G.hitstop % 2 ? 1 : -1) * Math.ceil((2 * G.hitstop) / e.shookLen) : 0;
  for (const q of e.quills) {
    const sx = Math.round(e.x - ox) + q.dx + jolt, sy = Math.round(e.y - oy) + q.dy;
    if (q.vert) { // (an arrow shot up sticks out below, one shot down out of the top)
      g.fillStyle = '#c8a060'; g.fillRect(sx, q.dir > 0 ? sy - 5 : sy + 1, 1, 5);
      g.fillStyle = '#e04040'; g.fillRect(sx - 1, q.dir > 0 ? sy - 6 : sy + 6, 3, 1);
    } else {
      g.fillStyle = '#c8a060'; g.fillRect(q.dir > 0 ? sx - 5 : sx + 1, sy, 5, 1);
      g.fillStyle = '#e04040'; g.fillRect(q.dir > 0 ? sx - 6 : sx + 6, sy - 1, 1, 3);
    }
  }
}
function drawStunStars(g, e, ox, oy) {
  if (e.dead || !(e.stunT > 0) || frozenSolid(e)) return; // (frozen solid by the wizard: the ice block shows it)
  const d = painter(g), cx = Math.round(e.x + e.w / 2 - ox), cy = Math.round(e.y - oy) - 14;
  if (cx < -20 || cx > W + 20) return;
  const stars = [];
  for (let i = 0; i < 3; i++) {
    const a = G.t * 0.18 + (i * Math.PI * 2) / 3;
    stars.push({ x: Math.round(cx + Math.cos(a) * 9), y: Math.round(cy + Math.sin(a) * 3), front: Math.sin(a) > 0 });
  }
  stars.sort((p, q) => p.front - q.front); // the near ones over the far ones
  for (const s of stars) {
    const c = s.front ? '#fff060' : '#d8b830';
    d.r(s.x - 3, s.y - 1, 7, 3, '#140c1c'); d.r(s.x - 1, s.y - 3, 3, 7, '#140c1c'); // a dark edge
    d.r(s.x - 2, s.y, 5, 1, c); d.r(s.x, s.y - 2, 1, 5, c); d.r(s.x - 1, s.y - 1, 3, 3, c); d.p(s.x, s.y, '#ffffff');
  }
}

// ---------------------------------------------------------------- 55-bosses.js
/* ==========================================================================
 * 55-bosses.js \u2014 interview bosses (escalating roster) + the Ghosting Ghost
 * hunt mini-boss. Each boss: state machine, hit boxes, contact boxes, draw.
 * ======================================================================== */

function makeBoss(id, arena, round) {
  const b = { id, arena, round: round || 1, t: 0, st: 0, state: 'intro', flash: 0, face: -1, dead: false, dying: 0, intro: 100, alpha: 1, ref: {} };
  const ax0 = arena.ax0, ax1 = arena.ax1, fy = arena.floorY;
  switch (id) {
    case 'imp': Object.assign(b, { w: 14, h: 18, hp: 14, x: ax1 - 50, y: fy - 22 }); break;
    case 'hydra': {
      Object.assign(b, { w: 44, h: 36, x: ax1 - 52, y: fy - 36 });
      // the low head rests within reach of a swing from the ground (was fy - 30: only the knight's tall slash reached it)
      const bx = b.x + 10, rests = [[bx - 46, fy - 25], [bx - 58, fy - 62], [bx - 34, fy - 94]];
      b.heads = rests.map(([rx, ry], i) => ({ i, hp: 5, maxHp: 5, alive: true, rx, ry, x: rx, y: ry, state: 'idle', st: 0, open: false, flash: 0, ref: {}, w: 18, h: 14 }));
      b.cd = foeT(60);
      break;
    }
    case 'golem': Object.assign(b, { w: 40, h: 44, hp: 12, x: ax1 - 64, y: fy - 44, vy: 0, pounds: 0 }); break;
    case 'dragon': Object.assign(b, { w: 44, h: 28, hp: 18, x: ax1 - 80, y: fy - 120, cycle: 0 }); break;
    case 'lich': Object.assign(b, { w: 22, h: 36, hp: 20 + Math.max(0, (round || 5) - 5) * 5, x: (ax0 + ax1) / 2, y: fy - 90, cycle: 0 }); break;
    case 'ghost': Object.assign(b, { w: 24, h: 24, hp: GHOST_HP, x: arena.spotX - 12, y: arena.spotY - 12, state: 'hidden', alpha: 0, intro: 0, guarded: false }); break;
    default: break;
  }
  // health grows 10% a level like the other enemies (user request 2026-12-18)
  const sc = hpScale(G.level ? G.level.seq : 0);
  if (b.heads) { for (const hd of b.heads) { hd.hp = hd.maxHp = Math.round(hd.maxHp * sc); } b.hp = b.heads.reduce((s, hd) => s + hd.hp, 0); }
  else b.hp = Math.round(b.hp * sc);
  b.maxHp = b.heads ? b.heads.reduce((s, hd) => s + hd.maxHp, 0) : b.hp;
  return b;
}

// the hunt's ghost: its health, and how long it chases each visit, frames; it flickers for the last GHOST_WARN of them
// It was too hard on its first day on the clock (user 2026-12-23: "ghosting ghost boss is tough. Even i'm struggling with
// it"): it now shoots twice, not three times, then hangs spent for GHOST_SPENT frames at chest height, where every class
// reaches it, and it hurts to touch only while it chases
const GHOST_HP = 16, GHOST_CHASE = 110, GHOST_SPENT = 80;
// every state change is a new move: the shots and contact of one move take at most one heart (hurtHero opts.move)
function bossSet(b, state, st) { b.state = state; b.st = st || 0; b.moveN = (b.moveN || 0) + 1; }
function bossMoveKey(b) { return 'b' + b.id + ':' + (b.moveN || 0); }

function bossTakeDamage(b, dmg) {
  b.hp = Math.max(0, b.hp - dmg);
  b.flash = 8;
  Sound.sfx('bossHit'); shake(2);
  floatText(b.x + b.w / 2, b.y - 4, dmg, '#fff0a0', true);
  if (b.hp <= 0) startBossDeath(b);
}

function startBossDeath(b) {
  if (b.dying || b.dead) return;
  b.dying = 100; b.state = 'dying';
  Sound.sfx('bossDie'); shake(8); hitstop(10);
  // clear hostile projectiles
  for (const p of G.projectiles) if (!p.friendly) p.dead = true;
}

/** List of hit boxes the hero can damage for this boss. */
function bossHittables(b) {
  if (b.dead || b.dying || b.state === 'hidden') return [];
  if (b.state === 'intro') return [{ ref: b.ref, box: b, hit: () => { sparks(b.x + b.w / 2, b.y + b.h / 2, 3, ['#ffffff']); return true; } }];
  if (b.id === 'hydra') {
    return b.heads.filter((hd) => hd.alive).map((hd) => ({
      ref: hd.ref, boss: b, box: { x: hd.x, y: hd.y, w: hd.w, h: hd.h },
      hit: (dmg) => {
        hd.hp = Math.max(0, hd.hp - dmg); hd.flash = 8; b.flash = 4;
        b.hp = b.heads.reduce((s, x) => s + x.hp, 0);
        Sound.sfx('bossHit'); shake(2); floatText(hd.x + 9, hd.y - 4, dmg, '#fff0a0', true);
        if (hd.hp <= 0) {
          hd.alive = false; hd.state = 'dead'; sparks(hd.x + 9, hd.y + 7, 14, ['#ffffff', '#3aa86a', '#fff0a0'], 2.5);
          Sound.sfx('kill'); hitstop(6); shake(4);
          if (b.heads.every((x) => !x.alive)) startBossDeath(b);
        }
        return true;
      },
    }));
  }
  if (b.id === 'ghost' && (b.alpha < 0.6 || b.state === 'fade' || b.state === 'gone' || b.guarded)) return [];
  return [{
    ref: b.ref, boss: b, box: b,
    hit: (dmg) => {
      if (b.id === 'golem' && b.state !== 'stun') {
        Sound.sfx('clink'); sparks(b.x + b.w / 2, b.y + 20, 4, ['#ffffff', '#c8c8d0']);
        floatText(b.x + b.w / 2, b.y - 4, 'CLINK', '#c8c8d0');
        return true;
      }
      if (b.id === 'ghost') {
        // (every hit used to count 1 and send it away, so the ranger won in 8 s and the knight in 15; it goes by its clock
        // now, and damage counts: updateBoss's ghost)
        bossTakeDamage(b, dmg);
        sparks(b.x + b.w / 2, b.y + b.h / 2, 6, ['#ffffff', '#c4c4ec', '#3a8af0']);
        if (b.hp <= 0) floatText(b.x + b.w / 2, b.y - 14, 'GHOSTED NO MORE!', '#e0e0ff', true);
        return true;
      }
      if (b.id === 'imp' && b.alpha < 0.5) return false;
      bossTakeDamage(b, dmg);
      return true;
    },
  }];
}

/** Boxes that hurt the hero on contact. */
function bossContacts(b) {
  if (b.dead || b.dying || b.state === 'intro' || b.state === 'hidden') return [];
  switch (b.id) {
    // each head's bite (wind, lunge, hold, pull back) is one move: one heart at most (user report 2026-12-18)
    case 'hydra': return [{ x: b.x + 6, y: b.y + 8, w: b.w - 8, h: b.h - 8 }].concat(b.heads.filter((hd) => hd.alive).map((hd) => ({ x: hd.x + 2, y: hd.y + 2, w: hd.w - 4, h: hd.h - 4, move: hd.state !== 'idle' ? hd.move : null })));
    case 'golem': return b.state === 'stun' ? [] : [{ x: b.x + 4, y: b.y + 6, w: b.w - 8, h: b.h - 6 }];
    case 'ghost': return b.state === 'chase' ? [{ x: b.x + 3, y: b.y + 3, w: b.w - 6, h: b.h - 6 }] : [];
    case 'imp': return b.alpha > 0.5 ? [{ x: b.x + 1, y: b.y + 2, w: b.w - 2, h: b.h - 2 }] : [];
    default: return [{ x: b.x + 4, y: b.y + 4, w: b.w - 8, h: b.h - 8 }];
  }
}

function updateBoss(b) {
  if (b.dead) return;
  b.t++;
  if (b.flash > 0) b.flash--;
  const h = G.hero, A = b.arena;
  const hx = h.x + h.w / 2, hy = h.y + h.h / 2;
  const bx = b.x + b.w / 2, by = b.y + b.h / 2;

  if (b.dying) {
    b.dying--;
    if (b.dying % 7 === 0) { sparks(b.x + Math.random() * b.w, b.y + Math.random() * b.h, 10, ['#ffffff', '#fff0a0', '#ff8a3a'], 3); Sound.sfx('hit'); shake(4); }
    if (b.id === 'ghost') b.alpha = b.dying / 100;
    if (b.dying === 0) { b.dead = true; b.deadAt = G.t; sparks(bx, by, 40, ['#ffffff', '#fff0a0', '#ffc040', '#ff6a3a'], 4); onBossDefeated(b); }
    return;
  }
  if (b.state === 'intro') {
    if (--b.intro <= 0) bossSet(b, b.id === 'hydra' ? 'fight' : b.id === 'golem' ? 'walk' : b.id === 'dragon' ? 'fly' : b.id === 'lich' ? 'ring' : 'idle', b.id === 'lich' ? 0 : 40); // the lich's ring fires at st 30, so it starts from 0
    b.face = hx > bx ? 1 : -1;
    if (b.id === 'hydra') updateHydraHeads(b, false);
    if (b.id === 'dragon') { b.x = lerp(b.x, A.ax1 - 90, 0.03); b.y = A.floorY - 110 + Math.sin(b.t * 0.05) * 6; }
    return;
  }

  switch (b.id) {
    case 'imp': {
      b.st++;
      if (b.state === 'idle') {
        b.face = hx > bx ? 1 : -1;
        b.y = A.floorY - b.h - 4 + Math.sin(b.t * 0.15) * 3;
        if (b.st > foeT(36)) { const r = Math.random(); bossSet(b, r < 0.36 ? 'dashWind' : r < 0.7 ? 'tpOut' : 'fanWind'); }
      } else if (b.state === 'dashWind') {
        b.face = hx > bx ? 1 : -1;
        b.x += Math.sin(b.t) * 0.8;
        if (b.st > foeT(24)) { bossSet(b, 'dash'); b.vx = 4.2 * FOE_SLOW * b.face; Sound.sfx('dash'); }
      } else if (b.state === 'dash') {
        b.x += b.vx;
        if (b.t % 2 === 0) G.particles.push({ x: bx, y: by, vx: 0, vy: 0, life: 12, max: 12, c: '#ff6a5a', s: 3, g: 0 });
        if (b.x < A.ax0 + 4 || b.x + b.w > A.ax1 - 4) { b.x = clamp(b.x, A.ax0 + 4, A.ax1 - 4 - b.w); bossSet(b, 'tired'); shake(2); }
      } else if (b.state === 'tpOut') {
        b.alpha = 1 - b.st / foeT(18);
        if (b.st >= foeT(18)) {
          const side = Math.random() < 0.5 ? -1 : 1;
          b.x = clamp(hx + side * (50 + Math.random() * 40) - b.w / 2, A.ax0 + 8, A.ax1 - 8 - b.w);
          b.y = Math.random() < 0.5 ? A.floorY - b.h - 4 : A.floorY - b.h - 56;
          bossSet(b, 'tpIn'); puff(b.x + b.w / 2, b.y + b.h / 2, 10, '#ff8a8a', 2, 1);
        }
      } else if (b.state === 'tpIn') {
        b.alpha = b.st / foeT(18); b.face = hx > bx ? 1 : -1;
        if (b.st >= foeT(18)) { b.alpha = 1; bossSet(b, 'ring'); }
      } else if (b.state === 'ring') {
        b.face = hx > bx ? 1 : -1;
        if (b.st % foeT(14) === 1 && b.st < foeT(40)) {
          const d = Math.hypot(hx - bx, hy - by) || 1;
          spawnProj({ friendly: false, kind: 'ring', x: bx, y: by - 4, vx: ((hx - bx) / d) * 2.2, vy: ((hy - by) / d) * 2.2, dmg: 1, life: 140, ghostly: true });
          Sound.sfx('ring');
        }
        if (b.st > foeT(48)) bossSet(b, 'tired');
      } else if (b.state === 'fanWind') {
        // Revision 2: a fan of 5 sparks (telegraph: the imp glows and sparks gather)
        b.face = hx > bx ? 1 : -1;
        if (b.st % 4 === 0) G.particles.push({ x: bx + (Math.random() - 0.5) * 24, y: by + (Math.random() - 0.5) * 24, vx: 0, vy: 0, life: 10, max: 10, c: '#ffd060', s: 2, g: 0, home: { x: bx, y: by } });
        if (b.st === foeT(30)) {
          const a0 = Math.atan2(hy - by, hx - bx), sp = 1.7 + Math.min(0.4, (b.round - 1) * 0.1);
          for (let i = -2; i <= 2; i++) spawnProj({ friendly: false, kind: 'spark', x: bx, y: by, vx: Math.cos(a0 + i * 0.3) * sp, vy: Math.sin(a0 + i * 0.3) * sp, dmg: 1, life: 160, ghostly: true });
          Sound.sfx('fireball');
        }
        if (b.st > foeT(44)) bossSet(b, 'tired');
      } else if (b.state === 'tired') {
        b.y = Math.min(A.floorY - b.h, b.y + 2);
        if (b.st > foeT(50)) bossSet(b, 'idle');
      }
      break;
    }
    case 'hydra': updateHydraHeads(b, true); break;
    case 'golem': {
      b.st++;
      b.vy = Math.min((b.vy || 0) + 0.25, 6);
      b.y += b.vy;
      if (b.y + b.h >= A.floorY) {
        const landing = b.vy > 2 && b.state === 'jump';
        b.y = A.floorY - b.h; b.vy = 0;
        if (landing) {
          bossSet(b, 'pound'); b.pounds++;
          Sound.sfx('shock'); shake(7); hitstop(3);
          for (const dir of [-1, 1]) spawnProj({ friendly: false, kind: 'shock', x: bx + dir * 24, y: A.floorY - 5, vx: 2.4 * dir, vy: 0, dmg: 1, life: 200 });
          // Revision 2: the pound shakes rocks loose from the ceiling (marked on the floor first)
          const n = 2 + (b.round >= 4 ? 1 : 0), xs = [];
          for (let k = 0; k < 12 && xs.length < n; k++) {
            const rx = xs.length === 0 ? clamp(hx, A.ax0 + 16, A.ax1 - 16) : A.ax0 + 16 + Math.random() * (A.ax1 - A.ax0 - 32);
            if (xs.every((o) => Math.abs(o - rx) > 40)) xs.push(rx);
          }
          xs.forEach((rx, k) => spawnProj({ friendly: false, kind: 'rock', x: rx, y: A.floorY - 150, vx: 0, vy: 0, grav: 0.22, dmg: 1, life: 260, warn: foeT(46 + k * 12), markY: A.floorY }));
          puff(bx, A.floorY, 16, '#c8b8a0', 4, 2);
        }
      }
      if (b.state === 'walk') {
        b.face = hx > bx ? 1 : -1;
        b.x = clamp(b.x + 0.35 * b.face, A.ax0 + 2, A.ax1 - b.w - 2);
        if (b.t % 30 === 0) shake(1);
        if (b.st > foeT(100)) bossSet(b, 'raise');
      } else if (b.state === 'raise') {
        b.x += Math.sin(b.t * 1.3) * 0.5;
        if (b.st > foeT(40)) { bossSet(b, 'jump'); b.vy = -4.2; }
      } else if (b.state === 'pound') {
        if (b.st > foeT(34)) { if (b.pounds >= 3) { bossSet(b, 'stun'); b.pounds = 0; floatText(bx, b.y - 10, 'STUNNED!', '#ff8aa0', true); } else bossSet(b, 'raise'); }
      } else if (b.state === 'stun') {
        if (b.t % 10 === 0) G.particles.push({ x: bx + Math.cos(b.t * 0.2) * 12, y: b.y - 4, vx: 0, vy: -0.2, life: 16, max: 16, c: '#fff0a0', s: 2, g: 0 });
        if (b.st > foeT(210)) bossSet(b, 'walk');
      }
      break;
    }
    case 'dragon': {
      b.st++;
      const cx = (A.ax0 + A.ax1) / 2;
      if (b.state === 'fly') {
        const tx = cx + Math.sin(b.t * 0.018) * 100 - b.w / 2, ty = A.floorY - 112 + Math.sin(b.t * 0.036) * 14;
        b.x = lerp(b.x, tx, 0.05); b.y = lerp(b.y, ty, 0.05);
        b.face = hx > bx ? 1 : -1;
        if (b.st > foeT(110)) { b.cycle++; bossSet(b, ['land', 'volley', 'swoopWind', 'strafeUp'][b.cycle % 4]); }
      } else if (b.state === 'volley') {
        b.face = hx > bx ? 1 : -1;
        b.y += Math.sin(b.t * 0.1) * 0.3;
        if (b.st % foeT(24) === foeT(12) && b.st < foeT(80)) {
          const mx = b.face > 0 ? b.x + b.w : b.x, my = b.y + 8;
          spawnProj({ friendly: false, kind: 'dfire', x: mx, y: my, vx: clamp((hx - mx) / 55, -3, 3), vy: -1.6, grav: 0.1, dmg: 1, life: 160 });
          Sound.sfx('fireball');
        }
        if (b.st > foeT(90)) bossSet(b, 'fly');
      } else if (b.state === 'swoopWind') {
        b.face = hx > bx ? 1 : -1;
        b.y -= 0.4;
        if (b.st > foeT(30)) { bossSet(b, 'swoop'); b.vx = 3.2 * FOE_SLOW * b.face; Sound.sfx('roar'); }
      } else if (b.state === 'swoop') {
        b.x += b.vx;
        b.y = lerp(b.y, A.floorY - b.h - 10, foeLerp(0.08));
        if (b.x < A.ax0 - 10 || b.x + b.w > A.ax1 + 10) { b.x = clamp(b.x, A.ax0 - 10, A.ax1 + 10 - b.w); bossSet(b, 'fly'); }
      } else if (b.state === 'strafeUp') {
        // Revision 2: climb to the far side, then strafe across raining fireballs (shadows mark them)
        if (b.st === 1) { b.side = hx > cx ? -1 : 1; Sound.sfx('roar'); }
        b.x = lerp(b.x, b.side < 0 ? A.ax0 + 4 : A.ax1 - b.w - 4, 0.06); b.y = lerp(b.y, A.floorY - 134, 0.06);
        b.face = -b.side;
        if (b.st > foeT(50)) { bossSet(b, 'strafe'); b.vx = -b.side * 1.6 * FOE_SLOW; }
      } else if (b.state === 'strafe') {
        b.x += b.vx; b.y = A.floorY - 134 + Math.sin(b.t * 0.1) * 3;
        if (b.st % foeT(22) === foeT(6)) {
          spawnProj({ friendly: false, kind: 'dfire', x: bx, y: b.y + b.h, vx: 0, vy: 0.8, grav: 0.06, dmg: 1, life: 200, markY: A.floorY });
          Sound.sfx('fireball');
        }
        if ((b.vx > 0 && b.x + b.w >= A.ax1 - 4) || (b.vx < 0 && b.x <= A.ax0 + 4) || b.st > foeT(300)) bossSet(b, 'fly');
      } else if (b.state === 'land') {
        b.y = Math.min(A.floorY - b.h, b.y + 2.5);
        if (b.y >= A.floorY - b.h && b.st < foeT(200)) { if (b.st % 50 === 0) { Sound.sfx('roar'); shake(3); } }
        b.face = hx > bx ? 1 : -1;
        if (b.st > foeT(190)) bossSet(b, 'fly');
      }
      break;
    }
    case 'lich': {
      b.st++;
      const P = [A.ax0 + 30, (A.ax0 + A.ax1) / 2 - b.w / 2, A.ax1 - 30 - b.w];
      b.face = hx > bx ? 1 : -1;
      if (b.state === 'tpOut') {
        b.alpha = 1 - b.st / foeT(20);
        if (b.st >= foeT(20)) {
          let nx; do { nx = P[Math.floor(Math.random() * 3)]; } while (Math.abs(nx - b.x) < 10);
          b.x = nx; b.y = A.floorY - (Math.random() < 0.5 ? 92 : 64);
          bossSet(b, 'tpIn');
        }
      } else if (b.state === 'tpIn') {
        b.alpha = b.st / foeT(20);
        if (b.st >= foeT(20)) { b.alpha = 1; b.cycle++; bossSet(b, ['ring', 'bolts', 'spiral', 'summon', 'low'][b.cycle % 5]); }
      } else if (b.state === 'ring') {
        b.y += Math.sin(b.t * 0.08) * 0.3;
        if (b.st === foeT(30)) {
          const n = 10 + Math.min(4, Math.max(0, b.round - 5)), gap = Math.floor(Math.random() * n);
          for (let i = 0; i < n; i++) {
            if (i === gap || i === (gap + 1) % n) continue;
            const a = (i / n) * Math.PI * 2;
            spawnProj({ friendly: false, kind: 'orb', x: bx, y: by, vx: Math.cos(a) * 1.3, vy: Math.sin(a) * 1.3, dmg: 1, life: 220, ghostly: true });
          }
          Sound.sfx('summon');
        }
        if (b.st > foeT(90)) bossSet(b, 'tpOut');
      } else if (b.state === 'spiral') {
        // Revision 2: a rotating ring of orbs that expands outward (one slot is always open)
        b.y += Math.sin(b.t * 0.08) * 0.3;
        if (b.st === foeT(30)) {
          const n = 9, gap = Math.floor(Math.random() * n), dir = Math.random() < 0.5 ? -1 : 1;
          for (let i = 0; i < n; i++) {
            if (i === gap) continue;
            spawnProj({ friendly: false, kind: 'orb', x: bx, y: by, vx: 0, vy: 0, dmg: 1, life: 210, ghostly: true, orbit: { cx: bx, cy: by, a: (i / n) * Math.PI * 2, va: 0.022 * dir, r: 8, vr: 0.75 } });
          }
          Sound.sfx('summon');
        }
        if (b.st > foeT(100)) bossSet(b, 'tpOut');
      } else if (b.state === 'bolts') {
        if (b.st % foeT(16) === foeT(8) && b.st < foeT(56)) {
          const d = Math.hypot(hx - bx, hy - by) || 1;
          spawnProj({ friendly: false, kind: 'skull', x: bx, y: by - 6, vx: ((hx - bx) / d) * 2, vy: ((hy - by) / d) * 2, dmg: 1, life: 160, ghostly: true });
          Sound.sfx('spit');
        }
        if (b.st > foeT(70)) bossSet(b, 'tpOut');
      } else if (b.state === 'summon') {
        if (b.st === foeT(30)) {
          const adds = (G.fight && G.fight.entry.rt.enemies.filter((e) => e.summoned && !e.dead).length) || 0;
          for (let i = 0; i < Math.min(2, 3 - adds); i++) {
            const sx = A.ax0 + 30 + Math.random() * (A.ax1 - A.ax0 - 60);
            const e = makeEnemy({ type: 'slime', x: 0, y: A.floorY - 60 }, sx);
            e.summoned = true;
            e.hp = e.maxHp = Math.max(1, Math.round(e.maxHp / FOE_HP_MUL)); // (its adds keep their health: the fight is tuned to it)
            if (G.fight) G.fight.entry.rt.enemies.push(e);
            puff(sx, A.floorY - 60, 10, '#7af07a', 2, 1);
          }
          Sound.sfx('summon');
        }
        if (b.st > foeT(60)) bossSet(b, 'tpOut');
      } else if (b.state === 'low') {
        b.y = lerp(b.y, A.floorY - b.h - 6, 0.06);
        if (b.st > foeT(130)) bossSet(b, 'tpOut');
      } else if (b.state === 'idle') {
        if (b.st > foeT(30)) bossSet(b, 'tpOut');
      }
      break;
    }
    case 'ghost': {
      // on a clock, as the little ones (user 2026-12-23): appears, shoots, chases, flickers, fades, gone; hits don't change it
      b.st++;
      if (b.state === 'hidden') {
        if (b.t % 20 === 0) G.particles.push({ x: b.x + b.w / 2 + (Math.random() - 0.5) * 30, y: b.y + b.h / 2 + (Math.random() - 0.5) * 20, vx: 0, vy: -0.2, life: 40, max: 40, c: '#c4c4ec', s: 2, g: 0 });
        if (Math.abs(hx - bx) < 100 && Math.abs(hy - by) < 120) { appearNear(b); b.firstShow = true; }
      } else if (b.state === 'appear') {
        b.alpha = Math.min(1, b.st / foeT(40));
        // back after a hit (guarded): it opens fire at once instead of chasing first, and stays out of reach until the
        // first shot is out (user report 2026-12-19: "still able to hit the ghosting ghost the moment it reappears")
        if (b.st >= foeT(40)) bossSet(b, 'shoot'); // every visit opens with its shots
      } else if (b.state === 'chase') {
        const d = Math.hypot(hx - bx, hy - by) || 1, go = b.flash > 0 ? 0 : 1; // (a hit stops it a moment)
        b.x += ((hx - bx) / d) * 0.8 * go; b.y += ((hy - 6 - by) / d) * 0.6 * go + Math.sin(b.t * 0.08) * 0.4;
        b.face = hx > bx ? 1 : -1;
        if (b.st > GHOST_CHASE) bossSet(b, 'fade');
      } else if (b.state === 'shoot') {
        if (b.st === foeT(12) || b.st === foeT(36)) {
          const d = Math.hypot(hx - bx, hy - by) || 1;
          spawnProj({ friendly: false, kind: 'typing', x: bx, y: by, vx: ((hx - bx) / d) * 1.7, vy: ((hy - by) / d) * 1.7, dmg: 1, life: 150, ghostly: true });
          Sound.sfx('spit');
          b.guarded = false; // its attack is out: it can be hit again
        }
        if (b.st > foeT(48)) bossSet(b, 'spent');
      } else if (b.state === 'spent') {
        // the opening: it sags to the hero's height and pants, harmless
        b.y += clamp(hy - 14 - b.y, -0.8, 0.8); b.face = hx > bx ? 1 : -1;
        if (b.st % 16 === 0) G.particles.push({ x: bx - b.face * 8, y: b.y + 4, vx: -b.face * 0.4, vy: -0.4, life: 18, max: 18, c: '#9ad8ff', s: 2, g: 0.03 });
        if (b.st > GHOST_SPENT) bossSet(b, 'chase');
      } else if (b.state === 'fade') {
        b.alpha = Math.max(0, 1 - b.st / 30);
        if (b.st >= 30) bossSet(b, 'gone');
      } else if (b.state === 'gone') {
        // (it waits while the hero is out of its clearing: the fight doesn't follow into the next enemies)
        if (b.st >= foeT(70) && hx > A.hx0 - 16 && hx < A.hx1 + 16) appearNear(b);
      }
      break;
    }
    default: break;
  }
  // keep inside arena horizontally (the ghost, its clearing)
  if (b.id === 'ghost') b.x = clamp(b.x, A.hx0, A.hx1 - b.w);
  if (A.ax0 != null && b.id !== 'ghost') b.x = clamp(b.x, A.ax0 - 20, A.ax1 + 20 - b.w);

  // contact damage (not while the rogue slips past after a hit, or the knight's shield charge rushes in, as with enemies)
  if (h.dead === 0 && h.slipT === 0 && h.chargeT === 0) {
    for (const box of bossContacts(b)) {
      if (rectsOverlap(box, heroHurtBox(h))) { const r = hurtHero(1, box.x + box.w / 2, { move: box.move !== undefined ? box.move : bossMoveKey(b) }); if (r === 'blocked' && b.id === 'imp') { b.vx = -b.vx; } break; }
    }
  }
}

function appearNear(b) {
  const h = G.hero;
  const A = b.arena, hc = h.x + h.w / 2;
  let side = Math.random() < 0.5 ? -1 : 1;
  if (hc + side * 90 < A.hx0 || hc + side * 90 > A.hx1) side = -side; // (from inside its clearing)
  b.x = hc + side * (60 + Math.random() * 30) - b.w / 2;
  b.y = clamp(h.y - 14 - Math.random() * 12, 20, WORLD_H - 70); // (low enough for a level shot: it was 24-44 over)
  b.alpha = 0; b.face = -side;
  if (b.firstShow) b.guarded = true; // every return after the first: see 'appear'
  bossSet(b, 'appear');
  Sound.sfx('boo');
}

/** How far a hydra head's lunge reaches from where it rests (user request 2026-12-18): a ranger or wizard who keeps
 *  back, about the arena's left 80 px, is out of reach of the bites and only has the spit shots to dodge. */
const HYDRA_REACH = 100;

function updateHydraHeads(b, active) {
  const h = G.hero;
  const hx = h.x + h.w / 2, hy = h.y + h.h / 2;
  const A = b.arena;
  if (active && --b.cd <= 0) {
    const free = b.heads.filter((hd) => hd.alive && hd.state === 'idle');
    let extra = 0; // a Panel Q&A volley buys the hero a longer pause before the next head acts
    if (free.length) {
      const alive = b.heads.filter((x) => x.alive);
      if (free.length === alive.length && alive.length >= 2 && Math.random() < 0.28) {
        // Revision 2: the panel answers in turn: every head spits, one after another (one move: one heart at most)
        const key = 'hyq' + (b.moveSeq = (b.moveSeq || 0) + 1);
        alive.forEach((x, k) => { x.state = 'spit'; x.st = foeT(34 + k * 16); x.move = key; });
        floatText(b.x + b.w / 2, b.y - 30, 'PANEL Q&A!', '#bfe8ff');
        extra = alive.length * 16;
      } else {
        const hd = free[Math.floor(Math.random() * free.length)];
        hd.move = 'hy' + (b.moveSeq = (b.moveSeq || 0) + 1);
        if (Math.random() < 0.55) { hd.state = 'wind'; hd.st = foeT(30); }
        else { hd.state = 'spit'; hd.st = foeT(26); }
      }
    }
    b.cd = foeT(50 + Math.floor(Math.random() * 30) - (3 - b.heads.filter((x) => x.alive).length) * 8 + extra);
  }
  for (const hd of b.heads) {
    if (hd.flash > 0) hd.flash--;
    const bob = Math.sin(b.t * 0.06 + hd.i * 2) * 3;
    switch (hd.state) {
      case 'idle': hd.x = lerp(hd.x, hd.rx, 0.1); hd.y = lerp(hd.y, hd.ry + bob, 0.1); hd.open = false; break;
      case 'wind':
        hd.x = lerp(hd.x, hd.rx + 10, 0.1); hd.y = lerp(hd.y, hd.ry - 6, 0.1); hd.open = b.t % 8 < 4;
        if (--hd.st <= 0) { hd.state = 'lunge'; hd.st = foeT(16); hd.tx = clamp(hx - 9, Math.max(A.ax0 + 4, hd.rx - HYDRA_REACH), A.ax1 - 30); hd.ty = clamp(hy - 7, A.floorY - 70, A.floorY - 18); Sound.sfx('roar'); }
        break;
      case 'lunge':
        hd.x = lerp(hd.x, hd.tx, foeLerp(0.25)); hd.y = lerp(hd.y, hd.ty, foeLerp(0.25)); hd.open = true;
        if (--hd.st <= 0) { hd.state = 'hold'; hd.st = foeT(46); shake(2); }
        break;
      case 'hold': hd.open = false; if (--hd.st <= 0) { hd.state = 'retract'; hd.st = foeT(30); } break;
      case 'retract': hd.x = lerp(hd.x, hd.rx, foeLerp(0.08)); hd.y = lerp(hd.y, hd.ry, foeLerp(0.08)); if (--hd.st <= 0) hd.state = 'idle'; break;
      case 'spit':
        hd.open = hd.st < foeT(12); hd.x = lerp(hd.x, hd.rx, 0.1); hd.y = lerp(hd.y, hd.ry + bob, 0.1);
        if (hd.st === foeT(10)) {
          const sx = hd.x, sy = hd.y + 7, d = Math.hypot(hx - sx, hy - sy) || 1;
          spawnProj({ friendly: false, kind: 'question', x: sx, y: sy, vx: ((hx - sx) / d) * 1.8, vy: ((hy - sy) / d) * 1.8, dmg: 1, life: 170, ghostly: true, move: hd.move });
          Sound.sfx('spit');
        }
        if (--hd.st <= 0) hd.state = 'idle';
        break;
      case 'dead':
        hd.x = lerp(hd.x, hd.rx + 20, 0.05); hd.y = lerp(hd.y, A.floorY - 14, 0.05); break;
      default: break;
    }
  }
}

function drawBoss(g, b, ox, oy) {
  if (b.dead) return;
  if (b.state === 'hidden') return;
  const flashOn = (b.flash > 0 && b.flash % 2) || (b.dying && b.dying % 6 < 3);
  const pick = (spr) => (flashOn ? (b.face < 0 ? spr.fl : spr.fr) : b.face < 0 ? spr.l : spr.r);
  const x = Math.round(b.x - ox), y = Math.round(b.y - oy);
  g.globalAlpha = clamp(b.alpha, 0, 1);
  switch (b.id) {
    case 'imp': {
      const f = b.state === 'dash' || b.state === 'dashWind' ? 2 : b.state === 'ring' || b.state === 'fanWind' ? 3 : Math.floor(b.t / 8) % 2;
      g.drawImage(pick(Spr.imp[f]), x - 6, y - 7);
      if (b.state === 'ring' && b.t % 12 < 6) drawText(g, 'RING!', x + 7, y - 14, '#5af0f8', { align: 'center', outline: '#0a3040' });
      if (b.state === 'fanWind' && b.st < foeT(30) && b.t % 8 < 5) drawText(g, '!', x + 7, y - 14, '#ffe040', { align: 'center', outline: '#3a0a14' });
      break;
    }
    case 'hydra': {
      const d = painter(g);
      // necks: chain of circles from the body to each head
      const nx0 = b.x + 14, ny0 = b.y + 16;
      for (const hd of b.heads) {
        const segs = 7;
        for (let i = 0; i <= segs; i++) {
          const t = i / segs;
          const cx = lerp(nx0, hd.x + 14, t), cy = lerp(ny0, hd.y + 9, t) + Math.sin(t * Math.PI) * -8;
          d.disk(Math.round(cx - ox), Math.round(cy - oy), 4, '#140c1c');
        }
        for (let i = 0; i <= segs; i++) {
          const t = i / segs;
          const cx = lerp(nx0, hd.x + 14, t), cy = lerp(ny0, hd.y + 9, t) + Math.sin(t * Math.PI) * -8;
          d.disk(Math.round(cx - ox), Math.round(cy - oy), 3, hd.alive ? ['#3aa86a', '#2e8a9a', '#8a5ac8'][hd.i] : '#4a5a52');
        }
      }
      g.drawImage(flashOn ? Spr.hydraBody.fr : Spr.hydraBody.r, x - 2, y - 4);
      for (const hd of b.heads) {
        const spr = Spr.hydraHead[hd.i][hd.alive ? (hd.open ? 1 : 0) : 2];
        const hx = Math.round(hd.x - ox) - 2, hy = Math.round(hd.y - oy) - 1;
        g.drawImage(hd.flash > 0 && hd.flash % 2 ? spr.fl : spr.l, hx, hy);
        if (hd.alive) {
          // panel accessories (heads face left): glasses / headset / bow tie
          if (hd.i === 0) { d.r(hx + 11, hy + 4, 5, 4, '#140c1c'); d.r(hx + 12, hy + 5, 3, 2, '#bfe8ff'); d.r(hx + 16, hy + 5, 3, 1, '#140c1c'); }
          if (hd.i === 1) { d.r(hx + 8, hy + 1, 9, 1, '#140c1c'); d.r(hx + 15, hy + 2, 3, 5, '#140c1c'); d.r(hx + 7, hy + 12, 8, 1, '#140c1c'); }
          if (hd.i === 2) { d.r(hx + 11, hy + 14, 6, 3, '#e03a3a'); d.r(hx + 13, hy + 15, 2, 1, '#ffb0b0'); }
          // pips
          for (let k = 0; k < hd.maxHp; k++) d.r(hx + 4 + k * 3, hy - 5, 2, 2, k < hd.hp ? '#ff6a7a' : '#3a2030');
        }
      }
      break;
    }
    case 'golem': {
      const pose = b.state === 'raise' || b.state === 'jump' ? 'raise' : b.state === 'pound' ? 'pound' : b.state === 'stun' ? 'stun' : (Math.floor(b.t / 20) % 2 ? 'idle1' : 'idle0');
      g.drawImage(pick(Spr.golem[pose]), x - 6, y - 10);
      if (b.state === 'stun') {
        const glow = 4 + Math.sin(b.t * 0.3) * 2;
        g.fillStyle = 'rgba(255,90,120,0.35)';
        g.fillRect(x + b.w / 2 - glow - 4, y + 18 - glow, 8 + glow * 2, 8 + glow * 2);
        if (b.t % 30 < 20) drawText(g, 'WEAK POINT!', x + b.w / 2, y - 20, '#ff8aa0', { align: 'center', outline: '#3a0a14' });
      }
      break;
    }
    case 'dragon': {
      const pose = b.state === 'land' && b.y >= b.arena.floorY - b.h - 1 ? 'land' : b.state === 'volley' && b.st % foeT(24) > foeT(6) && b.st % foeT(24) < foeT(18) ? 'breath' : (Math.floor(b.t / 9) % 2 ? 'fly1' : 'fly0');
      g.drawImage(pick(Spr.dragon[pose]), x - 11, y - 12);
      break;
    }
    case 'lich': {
      const f = b.state === 'ring' || b.state === 'summon' || b.state === 'bolts' || b.state === 'spiral' ? 2 : Math.floor(b.t / 14) % 2;
      g.drawImage(pick(Spr.lich[f]), x - 6, y - 6);
      if ((b.state === 'ring' || b.state === 'spiral') && b.st < foeT(30)) { g.strokeStyle = '#b07af0'; g.beginPath(); g.arc(x + b.w / 2, y + b.h / 2, foeT(30) - b.st, 0, Math.PI * 2); g.stroke(); }
      break;
    }
    case 'ghost': {
      if (b.guarded) g.globalAlpha = Math.min(g.globalAlpha, 0.55); // see-through while out of reach
      else if (b.state === 'chase' && b.st > GHOST_CHASE - GHOST_WARN && Math.floor(b.st / 4) % 2) g.globalAlpha *= 0.65; // about to go
      g.drawImage(pick(Spr.bigGhost[Math.floor(b.t / 14) % 2]), x - 4, y - 4);
      break;
    }
    default: break;
  }
  g.globalAlpha = 1;
}

// ---------------------------------------------------------------- 56-hazards.js
/* ==========================================================================
 * 56-hazards.js \u2014 environmental hazards by biome (SPEC 7.7). Every hazard is
 * telegraphed (shake, dust, glow, markers), sits on flat ground the generator
 * built for it (never next to a required jump), and can be waited out or
 * jumped by the slowest class.
 * ======================================================================== */

// a lily pad: the frames it bears the hero before it starts to sink (it was 20: user 2026-12-23, "make lily pads drop a
// little sooner after being stepped on"), how far any landing sends it, and how long it waits before it rises
const PAD_HOLD = 12, PAD_DROP = 10, PAD_REST = 40;
/** Build the runtime state for a level's hazards. Lily pads also join rt.movers. */
function makeHazards(geo, rt, ox) {
  rt.platOff = new Set(); rt.platShake = new Set();
  rt.hazards = (geo.hazards || []).map((z) => {
    const o = Object.assign({}, z, { st: 0, state: 'idle', cd: 60 + ((z.phase || 0) % 60), items: [], t: 0 });
    for (const k of ['x', 'x0', 'x1', 'ax']) if (o[k] != null) o[k] += ox;
    if (o.type === 'dropper') o.state = 'hang';
    if (o.type === 'crumble') o.state = 'solid';
    if (o.type === 'lily') {
      const m = { type: 'lily', x: o.x, y: o.y, bx: o.x, by: o.y, w: o.w, h: 4, dx: 0, dy: 0, load: 0, sunk: false, back: 0, to: o.y, on: false, off: 0 };
      rt.movers.push(m); o.pad = m;
    }
    return o;
  });
}

function levelHazards() {
  const entry = G.level && G.cache.get(G.level.key);
  return entry ? entry.rt.hazards || [] : [];
}

/** Surface under the hero's feet: 'ice', 'sand' or null. */
function hazardSurfaceAt(h) {
  const fx = h.x + h.w / 2, fy = h.y + h.h;
  for (const z of levelHazards()) {
    if ((z.type === 'ice' || z.type === 'quicksand') && fx >= z.x0 && fx <= z.x1 && Math.abs(fy - z.y) < 3) return z.type === 'ice' ? 'ice' : 'sand';
  }
  return null;
}

/** Don't remember a respawn point in or right next to a damaging hazard. */
function hazardUnsafeAt(x) {
  for (const z of levelHazards()) {
    switch (z.type) {
      case 'quicksand': case 'lava': case 'thorns': case 'spikes': if (x > z.x0 - 18 && x < z.x1 + 18) return true; break;
      case 'devil': if (x > z.x0 - 28 && x < z.x1 + 28) return true; break;
      case 'geyser': case 'dropper': case 'ember': if (Math.abs(x - z.x) < 22) return true; break;
      case 'flamejet': if (x > z.x - 40 && x < z.x + 4) return true; break;
      case 'blade': if (Math.abs(x - z.ax) < 90) return true; break;
      default: break;
    }
  }
  return false;
}

/** Hazards the hero can hit (rolling logs/snowballs break). */
function hazardHittables(rt) {
  const out = [];
  for (const z of rt.hazards || []) {
    if (z.type !== 'roller') continue;
    for (const it of z.items) {
      if (it.dead) continue;
      out.push({ ref: it.ref, box: { x: it.x - it.r, y: it.y - it.r, w: it.r * 2, h: it.r * 2 }, hit: () => { breakRoller(z, it); return true; } });
    }
  }
  return out;
}

/* The rolling logs (user 2026-12-23: "rolling logs are still awkward as an environmental hazard. They just don't show what
 * they are effectively"). Seen straight from the side a log is only a brown disc, so they are drawn at an angle: the sawn
 * end, and behind it the length of the trunk with its bark, moss and the stub of a branch that goes round as it rolls. The
 * pile they come from is the same logs, held by a stake that gives way first. They start slowly, pick up speed down the
 * slope, thump off each step and burst into splinters. */
const LOG_R = 8, LOG_LONG = 13, LOG_TURNS = 12, LOG_V0 = 1.0, LOG_VMAX = 1.7;
const LOG_TOP = { x: 6, y: -22 }; // the next log to go, on top of its pile (from the roller's x, y)
const logArt = [];
/** A log turned by k / LOG_TURNS of a full turn: a canvas, the middle of its sawn end at (LOG_AT.x, LOG_AT.y). */
const LOG_AT = { x: 12, y: 16 };
function logSprite(k) {
  k = ((k % LOG_TURNS) + LOG_TURNS) % LOG_TURNS;
  if (logArt[k]) return logArt[k];
  const cw = 38, ch = 30, px = new Array(cw * ch).fill(null), set = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < cw && y < ch) px[y * cw + x] = c; };
  const turn = (-k / LOG_TURNS) * Math.PI * 2, near = (a, b, w) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < w;
  const R = LOG_R + 0.3;
  for (let i = LOG_LONG; i >= 0; i--) { // the trunk, from the far end to the near one
    const ox = LOG_AT.x + i * 0.9, oy = LOG_AT.y - i * 0.38;
    for (let y = -LOG_R; y <= LOG_R; y++) for (let x = -LOG_R; x <= LOG_R; x++) {
      const q = Math.hypot(x, y); if (q > R) continue;
      const a = Math.atan2(y, x), lit = -y * 0.8 - x * 0.2;
      let c = lit > 5 ? '#a8733f' : lit > 0 ? '#85552c' : lit > -5 ? '#64401f' : '#472b15';
      if ([0, 1.05, 2.1, 3.15, 4.2, 5.25].some((s, j) => near(a, turn + s + (((i >> 2) + j) % 2) * 0.16, 0.1))) c = lit > 0 ? '#5a381b' : '#331e0f'; // grooves in the bark
      if (i > 3 && i < 11 && near(a, turn + 2.4, 0.42)) c = lit > 0 ? '#7cc04a' : '#4e8a34'; // moss
      set(ox + x, oy + y, c);
    }
    if (i === 7 || i === 8) for (let s = LOG_R; s < LOG_R + 4; s++) for (const w of [-0.8, 0.8]) set(ox + Math.cos(turn - 0.9) * s - Math.sin(turn) * w, oy + Math.sin(turn - 0.9) * s + Math.cos(turn) * w, s > LOG_R + 2 ? '#d8b078' : '#6e4522'); // a branch's stub
  }
  for (let y = -LOG_R; y <= LOG_R; y++) for (let x = -LOG_R; x <= LOG_R; x++) { // the sawn end: bark round it, pale wood, rings
    const q = Math.hypot(x, y); if (q > R) continue;
    let c = q > 7.2 ? '#5a381b' : q > 6.2 ? '#fbe3b0' : q > 5 ? '#eccb8e' : q > 4 ? '#c0884c' : q > 2.6 ? '#eccb8e' : q > 1.6 ? '#c0884c' : '#8a5a2c';
    if (q > 1.4 && q < 7 && near(Math.atan2(y, x), turn, 0.17)) c = '#6e4522'; // a crack across it, so it's seen to turn
    set(LOG_AT.x + x, LOG_AT.y + y, c);
  }
  const c = makeCanvas(cw, ch), g = ctx2d(c), at = (x, y) => x >= 0 && y >= 0 && x < cw && y < ch && px[y * cw + x];
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const v = at(x, y) || (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1) ? '#140c1c' : null);
    if (v) { g.fillStyle = v; g.fillRect(x, y, 1, 1); }
  }
  return (logArt[k] = c);
}
function drawLog(g, x, y, rolled) { g.drawImage(logSprite(Math.round((rolled / (Math.PI * 2 * LOG_R)) * LOG_TURNS)), Math.round(x) - LOG_AT.x, Math.round(y) - LOG_AT.y); }
/** The pile: x, y its place on the ground on screen. */
function drawLogPile(g, z, x, y) {
  const d = painter(g), warn = z.armed && z.cd < ROLLER_WARN, k = warn ? 1 - z.cd / ROLLER_WARN : 0;
  const since = z.wentAt ? G.t - z.wentAt : 1e9, back = clamp((since - 45) / 30, 0, 1); // (the next one is hauled up from behind)
  const top = () => drawLog(g, x + LOG_TOP.x + (1 - back) * 10 + (warn && z.cd % 6 < 3 ? -1 : 0) - Math.round(k * 3), y + LOG_TOP.y + (1 - back) * 14, 3);
  if (back > 0 && back < 1) top();
  drawLog(g, x + 16, y - LOG_R, 22); drawLog(g, x - 2, y - LOG_R, 9);
  if (back >= 1) top();
  // the stake that holds them, and a rope to it: it leans as the logs push, and lies flat once they've gone
  const lean = since < 70 ? 11 : Math.round(k * 6 + (warn && z.cd % 4 < 2 ? 1 : 0)), sx = x - 13;
  for (const [o, c] of [[-1, '#140c1c'], [2, '#140c1c'], [0, '#c89a5c'], [1, '#8a6034']]) d.line(sx + o, y - 1, sx + o - lean, y - 16 + Math.round(lean * 1.1), c);
}

function breakRoller(z, it) {
  it.dead = true;
  const snow = z.look === 'snowball';
  puff(it.x, it.y, 10, snow ? '#ffffff' : '#a87a4a', 2.4, 1);
  if (!snow) for (let i = 0; i < 9; i++) G.particles.push({ x: it.x + (Math.random() - 0.5) * 14, y: it.y + (Math.random() - 0.5) * 12, vx: (Math.random() - 0.6) * 3.4, vy: -1 - Math.random() * 2.4, life: 40, max: 40, c: ['#fbe3b0', '#85552c', '#5a381b'][i % 3], s: 2 + (i % 2), g: 0.16 }); // splinters
  sparks(it.x, it.y, 5, snow ? ['#ffffff', '#c8e8ff'] : ['#d8a870', '#6a4a2a'], 1.8);
  Sound.sfx('shatter');
}

/* Hazards hurt foes too (user 2026-12-23: "hazards should damage enemies"): each hit takes HAZARD_FOE_PART of the foe's
 * health (never under two of the hero's weakest hits, so it always kills a bat or an intern) and throws it clear as it
 * does the hero, then leaves it be for HAZARD_FOE_GAP frames. Foes on their own feet turn back at a hazard as they do at
 * a ledge (hazardOnFloor), so they only get in by being knocked or lured there. Bosses are left out, and so are a mimic
 * still playing a chest and foes off the screen, which stand still. */
const HAZARD_FOE_PART = 1 / 3, HAZARD_FOE_GAP = 50, HAZARD_FOE_KB = 2;
function hazardFoes(entry) {
  const camL = G.cam.x - 60, camR = G.cam.x + W + 60, map = entry.geo.map; // (the foes being updated: updateEntry, 60-world.js)
  return entry.rt.enemies.filter((e) => !e.dead && e.x + e.w > camL && e.x < camR && !(map && (e.y + e.h < G.cam.y - 40 || e.y > G.cam.y + H + 40))
    && !(e.type === 'mimic' && (e.state === 'closed' || e.state === 'idle')));
}
/** One hazard hit on a foe, away from fromX; `launch` throws a walker as it would the hero. */
function hazardHitFoe(e, fromX, launch) {
  if (e.dead || G.t < (e.hazT || 0)) return false;
  const dir = e.x + e.w / 2 < fromX ? -1 : 1;
  if (!enemyHit(e, Math.max(2 * weakestHit(), Math.ceil(e.maxHp * HAZARD_FOE_PART)), dir, HAZARD_FOE_KB, false, { under: true })) return false;
  e.hazT = G.t + HAZARD_FOE_GAP;
  if (launch && !e.dead && WALKERS.has(e.type)) { e.vx = dir * Math.abs(launch.vx); e.vy = launch.vy; e.st = Math.max(e.st, 40); e.onGround = false; }
  return true;
}
/** Is there a hazard at x on the floor at height `feet`? (Falling and rolling ones, lightning and lava aren't on it; a
 *  lava trough has a ledge, which foes turn back at anyway.) */
function hazardOnFloor(x, feet) {
  for (const z of levelHazards()) {
    const y = z.type === 'blade' ? z.ay + 104 : z.y;
    if (Math.abs(feet - y) > 6) continue;
    switch (z.type) {
      case 'thorns': case 'spikes': case 'quicksand': if (x > z.x0 - 2 && x < z.x1 + 2) return true; break;
      case 'geyser': if (Math.abs(x - z.x) < 11) return true; break;
      case 'ember': if (Math.abs(x - z.x) < 8) return true; break;
      case 'flamejet': if (x > z.x - z.len - 4 && x < z.x) return true; break;
      case 'blade': if (Math.abs(x - z.ax) < z.len * 0.87 + 10) return true; break;
      default: break;
    }
  }
  return false;
}
/** Would a foe on its own feet step into a hazard? (One already in it walks on out.) */
function hazardAhead(e) {
  const feet = e.y + e.h;
  return hazardOnFloor(e.face > 0 ? e.x + e.w + 2 : e.x - 2, feet) && !hazardOnFloor(e.x + e.w / 2, feet);
}

function onScreen(x, pad) { return x > G.cam.x - (pad || 40) && x < G.cam.x + W + (pad || 40); }

function updateHazards(entry) {
  const rt = entry.rt, h = G.hero, gm = gravityMul();
  if (!rt.hazards || !rt.hazards.length) return;
  const hx = h.x + h.w / 2, hy = h.y + h.h / 2, feet = h.y + h.h;
  const live = h.dead === 0;
  const foes = hazardFoes(entry);
  const hurtBox = (box, fromX, blockable, launch) => {
    for (const e of foes) if (rectsOverlap(box, e)) hazardHitFoe(e, fromX, launch);
    return live && rectsOverlap(box, heroHurtBox(h)) ? hurtHero(1, fromX, { blockable: !!blockable, launch }) : false;
  };
  // burns throw the hero up and away (2026-12-19): out of a lava trough over its nearer edge, away from an ember drip
  const LAVA_LAUNCH = { vx: 2.8, vy: -5 }, EMBER_LAUNCH = { vx: 2.4, vy: -3.4 };
  const away = (L, fromX) => ({ vx: (hx < fromX ? -1 : 1) * L.vx, vy: L.vy * gm ** 0.5 });
  rt.platShake.clear();
  for (const z of rt.hazards) {
    z.t++;
    G.cause = HAZARD_INFO[z.look] || HAZARD_INFO[z.type] || null; // for the death screen (causeNow); droppers and rollers name their look
    switch (z.type) {
      case 'dropper': {
        if (z.state === 'hang') {
          if (live && Math.abs(hx - z.x) < 22 && hy > z.top) { z.state = 'shake'; z.st = DROPPER_SHAKE; if (onScreen(z.x)) Sound.sfx('rumble'); }
        } else if (z.state === 'shake') {
          if (z.st % 5 === 0) G.particles.push({ x: z.x + (Math.random() - 0.5) * 8, y: z.top + 4, vx: 0, vy: 0.8, life: 40, max: 40, c: z.look === 'icicle' ? '#e0f0ff' : '#b8a890', s: 1, g: 0.05 });
          if (--z.st <= 0) { z.state = 'fall'; z.fy = z.top; z.vy = 0; }
        } else if (z.state === 'fall') {
          z.vy = Math.min(z.vy + 0.32 * gm, 6); z.fy += z.vy;
          hurtBox({ x: z.x - 4, y: z.fy, w: 8, h: 14 }, z.x, false);
          if (z.fy + 14 >= z.y) {
            const col = z.look === 'icicle' ? ['#ffffff', '#c8e8ff'] : z.look === 'rubble' ? ['#c8b8a8', '#7a6a5a'] : ['#9aaabe', '#6c7a8e'];
            sparks(z.x, z.y - 2, 10, col, 2); puff(z.x, z.y, 6, col[1], 2, 0.8);
            if (onScreen(z.x)) Sound.sfx('shatter');
            z.state = 'gone'; z.st = 300;
          }
        } else if (z.state === 'gone' && --z.st <= 0) z.state = 'hang';
        break;
      }
      case 'ember': {
        const p = (G.t + z.phase) % 160;
        if (p === 50) { z.fy = z.top + 10; z.vy = 0; z.falling = true; }
        if (z.falling) {
          z.vy = Math.min(z.vy + 0.25 * gm, 5); z.fy += z.vy;
          hurtBox({ x: z.x - 3, y: z.fy - 4, w: 7, h: 9 }, z.x, false, away(EMBER_LAUNCH, z.x));
          if (z.fy >= z.y - 2) { z.falling = false; sparks(z.x, z.y - 2, 8, ['#ffd060', '#ff8a2a', '#e8501a'], 1.6); puff(z.x, z.y - 2, 3, '#6a6a6a', 1, 0.8); if (onScreen(z.x)) Sound.sfx('sizzle'); }
        }
        break;
      }
      case 'roller': {
        // rumble, then roll a log / snowball down the slope toward the hero
        if (live && hx < z.x - 20 && hx > z.x - 280 && Math.abs(feet - z.y) < 120) {
          z.cd--; z.armed = true;
          if (z.cd === ROLLER_WARN && onScreen(z.x, 80)) Sound.sfx('rumble');
          if (z.cd < ROLLER_WARN && z.cd % 5 === 0) puff(z.x + (Math.random() - 0.5) * 12, z.y, 1, z.look === 'snowball' ? '#ffffff' : '#c8b8a0', 1, 0.6);
          if (z.cd <= 0) {
            if (z.look === 'snowball') z.items.push({ x: z.x, y: z.y - 4, vx: -1.1, vy: 0, r: 4, d: 0, ref: {}, dead: false });
            else { z.items.push({ x: z.x + LOG_TOP.x, y: z.y + LOG_TOP.y, vx: -1.4, vy: -1.5, r: LOG_R, d: 0, ref: {}, dead: false }); z.wentAt = G.t; if (onScreen(z.x)) Sound.sfx('crumble'); } // (off the top, over the stake)
            z.cd = z.period || 200;
          }
        } else { z.armed = false; if (z.cd < ROLLER_WARN + 20) z.cd = ROLLER_WARN + 20; }
        for (const it of z.items) {
          if (it.dead) continue;
          it.vy = Math.min(it.vy + 0.3 * gm, 5);
          it.x += it.vx; it.y += it.vy; it.d += Math.abs(it.vx);
          if (z.look !== 'snowball' && it.down) { // picks up speed as it goes, and throws up dust
            it.vx = Math.max(-LOG_VMAX, it.vx - 0.012);
            if (it.vy === 0 && G.t % 7 === 0) puff(it.x + it.r, it.y + it.r, 1, '#c8b8a0', 0.8, 0.5);
          }
          if (z.look === 'snowball') { const nr = 4 + Math.min(5, it.d / 40); it.y -= nr - it.r; it.r = nr; }
          // ground
          const t = tileAtPx(it.x, it.y + it.r);
          if (t === 1) { it.y = Math.floor((it.y + it.r) / TILE) * TILE - it.r; if (it.vy > 1.5) { if (it.r === LOG_R && z.look !== 'snowball') { if (!it.down) it.vx = -LOG_V0; it.down = true; puff(it.x, it.y + it.r, 4, '#c8b8a0', 1.6, 0.5); if (onScreen(it.x)) Sound.sfx('land'); } it.vy = -it.vy * 0.25; } else it.vy = 0; }
          if (tileAtPx(it.x - it.r - 1, it.y) === 1 || it.y > WORLD_H + 20 || it.d > 320) { it.dead = true; if (it.y < WORLD_H) breakRoller(z, it); continue; }
          const r = hurtBox({ x: it.x - it.r + 1, y: it.y - it.r + 1, w: it.r * 2 - 2, h: it.r * 2 - 2 }, it.x, true);
          if (r === 'blocked') breakRoller(z, it);
        }
        if (z.items.length > 6) z.items = z.items.filter((it) => !it.dead);
        break;
      }
      case 'crumble': {
        const x0 = z.c0 * TILE, x1 = (z.c0 + z.n) * TILE, top = z.row * TILE;
        const idx = (c) => z.row * entry.geo.len + c;
        if (z.state === 'solid') {
          if (live && h.onGround && Math.abs(feet - top) < 1 && h.x + h.w > x0 && h.x < x1) { z.state = 'shake'; z.st = 30; Sound.sfx('crumble'); }
        } else if (z.state === 'shake') {
          for (let c = z.c0; c < z.c0 + z.n; c++) rt.platShake.add(idx(c));
          if (z.st % 4 === 0) G.particles.push({ x: x0 + Math.random() * (x1 - x0), y: top + 8, vx: 0, vy: 0.6, life: 26, max: 26, c: z.look === 'cloud' ? '#ffffff' : '#7a7a90', s: 1, g: 0.05 });
          if (--z.st <= 0) {
            z.state = 'gone'; z.st = 240;
            for (let c = z.c0; c < z.c0 + z.n; c++) rt.platOff.add(idx(c));
            for (let i = 0; i < 10; i++) G.particles.push({ x: x0 + Math.random() * (x1 - x0), y: top + Math.random() * 8, vx: (Math.random() - 0.5) * 0.6, vy: 0.5 + Math.random(), life: 40, max: 40, c: z.look === 'cloud' ? '#f4f8ff' : '#5a5a70', s: 2, g: 0.12 });
          }
        } else if (z.state === 'gone' && --z.st <= 0) {
          z.state = 'solid';
          for (let c = z.c0; c < z.c0 + z.n; c++) rt.platOff.delete(idx(c));
          puff((x0 + x1) / 2, top + 4, 6, z.look === 'cloud' ? '#ffffff' : '#9a9ab0', 3, 0.3);
        }
        break;
      }
      case 'thorns':
        hurtBox({ x: z.x0 + 2, y: z.y - 7, w: z.x1 - z.x0 - 4, h: 7 }, (z.x0 + z.x1) / 2, false);
        break;
      case 'devil': {
        const k = 0.5 - 0.5 * Math.cos(G.t * 0.012 + (z.phase || 0) * 0.05);
        const nx = z.x0 + (z.x1 - z.x0) * k;
        z.dir = nx >= (z.cx || nx) ? 1 : -1; z.cx = nx;
        const box = { x: nx - 8, y: z.y - 44, w: 16, h: 44 };
        if (live && rectsOverlap(box, h)) {
          h.push = z.dir * 0.9;
          if (!h.onGround) h.vy -= 0.12 * gm;
          if (!z.inside) { z.inside = true; Sound.sfx('wind'); }
        } else z.inside = false;
        for (const p of G.projectiles) if (!p.warn && rectsOverlap(p, box)) { p.vy -= 0.12; p.vx += z.dir * 0.06; }
        if (G.t % 6 === 0 && onScreen(nx)) G.particles.push({ x: nx + (Math.random() - 0.5) * 14, y: z.y - Math.random() * 6, vx: z.dir * 0.4, vy: -0.8, life: 30, max: 30, c: '#e0c080', s: 1, g: -0.01 });
        break;
      }
      case 'quicksand':
        // (the hero's sinking is in updateHero) a foe knocked in is hurt each time it has sunk as long as the hero can
        for (const e of foes) {
          const ex = e.x + e.w / 2;
          if (!e.onGround || ex < z.x0 || ex > z.x1 || Math.abs(e.y + e.h - z.y) > 3) continue;
          e.x -= (e.vx || 0) * 0.6; // it wades
          if (G.t % 12 === 0) puff(ex, z.y, 1, '#d8b878', 1, 0.4);
          if ((e.sinkT = (e.sinkT || 0) + 1) > SINK_TIME) { e.sinkT = 0; hazardHitFoe(e, ex - (e.face || 1) * 6, { vx: 1, vy: -4 }); }
        }
        break;
      case 'geyser': {
        const p = (G.t + z.phase) % 200;
        if (p === 80 && onScreen(z.x)) Sound.sfx('hiss');
        if (p >= 80 && p < 145 && p % 6 === 0) G.particles.push({ x: z.x + (Math.random() - 0.5) * 8, y: z.y - 3, vx: 0, vy: -0.6, life: 20, max: 20, c: '#8ae06a', s: 2, g: 0 });
        if (p === 145 && onScreen(z.x)) Sound.sfx('gas');
        if (p >= 145) {
          hurtBox({ x: z.x - 7, y: z.y - 64, w: 14, h: 64 }, z.x, false);
          if (p % 3 === 0) G.particles.push({ x: z.x + (Math.random() - 0.5) * 14, y: z.y - 8 - Math.random() * 56, vx: (Math.random() - 0.5) * 0.4, vy: -0.7, life: 24, max: 24, c: Math.random() < 0.5 ? '#9af07a' : '#6ac85a', s: 3, g: 0 });
        }
        break;
      }
      case 'lily': {
        const m = z.pad;
        const prevY = m.y;
        if (m.sunk) {
          if (--m.back <= 0) { m.sunk = false; m.y = m.to = m.by; m.load = 0; puff(m.x + m.w / 2, m.by, 6, '#8ac8a0', 2, 0.4); }
        } else {
          // each landing commits it to dropping PAD_DROP px more, even if the hero is off again at once (user 2026-12-23:
          // "the lily pad should still drop even if only stepped on briefly ... to prevent people from just hopping on them
          // infinitely"); left alone PAD_REST frames, it comes back up, and only then bears a weight for PAD_HOLD again
          const on = live && h.onMover === m;
          if (on && !m.on) m.to = m.y + PAD_DROP;
          m.on = on; m.off = on ? 0 : (m.off || 0) + 1;
          if (on || m.y < m.to) m.load++;
          if (m.load > PAD_HOLD && (on || m.y < m.to)) { m.y += 0.5; if (m.load % 8 === 0) puff(m.x + Math.random() * m.w, m.y + 2, 1, '#bfe0d0', 0.6, 0.4); if (m.load === PAD_HOLD + 1) Sound.sfx('blub'); }
          else if (!on && m.off > PAD_REST) { m.to = m.y = Math.max(m.by, m.y - 0.3); if (m.y === m.by) m.load = 0; }
        }
        if (!m.sunk && m.y > m.by + 26) { m.sunk = true; m.back = 150; if (h.onMover === m) { h.onMover = null; h.onGround = false; } }
        m.dy = m.y - prevY; m.dx = 0;
        break;
      }
      case 'lightning': {
        const inside = live && hx > z.x0 - 24 && hx < z.x1 + 24;
        if (z.bolt > 0) {
          z.bolt--;
          hurtBox({ x: z.mx - 6, y: 0, w: 12, h: z.y }, z.mx, false);
        } else if (z.st > 0) {
          if (--z.st === 0) { z.bolt = 10; Sound.sfx('zap'); shake(2); G.lightning = Math.max(G.lightning, 4); sparks(z.mx, z.y - 2, 12, ['#ffffff', '#fff0a0', '#7af8ff'], 2.4); }
        } else if (inside) {
          if (--z.cd <= 0) { z.mx = clamp(hx, z.x0 + 8, z.x1 - 8); z.st = 60; z.cd = z.period || 160; Sound.sfx('crackle'); }
        } else if (z.cd < 40) z.cd = 40;
        break;
      }
      case 'spikes': {
        const p = (G.t + z.phase) % 170;
        if ((p === 70 || p === 100) && onScreen(z.x0)) Sound.sfx('click');
        if (p === 120 && onScreen(z.x0)) Sound.sfx('spikes');
        if (p >= 120) hurtBox({ x: z.x0 + 1, y: z.y - 7, w: z.x1 - z.x0 - 2, h: 7 }, (z.x0 + z.x1) / 2, false);
        break;
      }
      case 'flamejet': {
        const p = (G.t + z.phase) % 180;
        if (p >= 75 && p < 130 && p % 8 === 0) G.particles.push({ x: z.x - 3, y: z.y - 8, vx: -0.4, vy: -0.3, life: 20, max: 20, c: '#8a8090', s: 2, g: -0.01 });
        if (p >= 105 && p < 130 && p % 4 === 0) G.particles.push({ x: z.x - 5, y: z.y - 9, vx: -0.6 - Math.random() * 0.4, vy: (Math.random() - 0.5) * 0.4, life: 10, max: 10, c: '#ffb040', s: 1, g: 0 });
        if (p === 130 && onScreen(z.x)) Sound.sfx('flame');
        if (p >= 130) hurtBox({ x: z.x - z.len, y: z.y - 13, w: z.len, h: 11 }, z.x, false);
        break;
      }
      case 'blade': {
        const th = Math.sin(G.t * 0.04 + z.phase) * 1.05;
        z.th = th; z.bx = z.ax + Math.sin(th) * z.len; z.by = z.ay + Math.cos(th) * z.len;
        if (Math.abs(th) < 0.05 && Math.abs(z.lastTh || 1) >= 0.05 && onScreen(z.ax)) Sound.sfx('swoosh');
        z.lastTh = th;
        hurtBox({ x: z.bx - 7, y: z.by - 5, w: 14, h: 10 }, z.bx, false);
        break;
      }
      case 'lava': {
        const p = (G.t + z.phase) % 150;
        if ((p === 50 || p === 85) && onScreen(z.x0) && Math.abs(z.surf - G.cam.y - H / 2) < H) Sound.sfx('blub');
        if (p >= 50 && p < 110 && p % Math.max(2, 9 - Math.floor((p - 50) / 10)) === 0 && onScreen(z.x0))
          G.particles.push({ x: z.x0 + 4 + Math.random() * (z.x1 - z.x0 - 8), y: z.surf - 1, vx: (Math.random() - 0.5) * 0.3, vy: -0.6 - Math.random() * 0.6, life: 22, max: 22, c: Math.random() < 0.5 ? '#ffd060' : '#ff8a2a', s: 1, g: 0 });
        if (p >= 110) {
          const hgt = Math.min(40, (p - 110) * 4, (150 - p) * 4);
          hurtBox({ x: z.x0 + 4, y: z.surf - hgt, w: z.x1 - z.x0 - 8, h: hgt }, (z.x0 + z.x1) / 2, false, away(LAVA_LAUNCH, (z.x0 + z.x1) / 2));
        }
        // touching the lava itself: a hot-foot bounce out (lavaBurn), invulnerable or not
        if (live && feet > z.surf + 2 && feet < z.y + 6 && h.x + h.w > z.x0 + 2 && h.x < z.x1 - 2 && !G.lockHero && G.state === 'play') lavaBurn(z);
        for (const e of foes) {
          const foot = e.y + e.h;
          if (!e.dead && WALKERS.has(e.type) && foot > z.surf + 2 && foot < z.y + 6 && e.x + e.w > z.x0 + 2 && e.x < z.x1 - 2 && hazardHitFoe(e, (z.x0 + z.x1) / 2, { vx: LAVA_BOUNCE.vx, vy: LAVA_BOUNCE.vy * Math.sqrt(gm) })) {
            sparks(e.x + e.w / 2, z.surf, 12, ['#ffd060', '#ff8a2a', '#e8501a'], 2.4);
            if (onScreen(e.x)) Sound.sfx('sizzle');
          }
        }
        break;
      }
      default: break;
    }
  }
}

const DROPPER_SHAKE = 50; // stalactites, icicles, rubble shake this long before they fall (was 36)
const SINK_TIME = 170;     // quicksand hurts whoever stands in it this long
const ROLLER_WARN = 60;    // logs and snowballs rumble this long before they roll (was 40)

/**
 * Touching the lava: a hot-foot bounce (user request 2026-12-19, "hitting lava should have a knockback, not just do
 * damage"; it was a pit fall back to safe ground). A heart, and the hero is flung up and over the trough's nearer
 * edge. While invulnerable (just hit, dodging, god mode) the hero still bounces out, with no heart lost.
 */
const LAVA_BOUNCE = { vx: 2.6, vy: -5.4 };
function lavaBurn(z) {
  const h = G.hero, mid = (z.x0 + z.x1) / 2, dir = h.x + h.w / 2 < mid ? -1 : 1;
  const launch = { vx: dir * LAVA_BOUNCE.vx, vy: LAVA_BOUNCE.vy * Math.sqrt(gravityMul()) };
  sparks(h.x + h.w / 2, z.surf, 12, ['#ffd060', '#ff8a2a', '#e8501a'], 2.4);
  Sound.sfx('sizzle');
  if (h.inv <= 0) hurtHero(1, mid, { blockable: false, launch });
  if (h.dead === 0) { h.vx = launch.vx; h.vy = launch.vy; h.onGround = false; h.y = Math.min(h.y, z.surf - h.h); }
}

/* ---------------- drawing ---------------- */
function drawHazardsBack(g, entry, cx, cy) {
  const rt = entry.rt;
  if (!rt.hazards) return;
  const d = painter(g);
  for (const z of rt.hazards) {
    switch (z.type) {
      case 'dropper': {
        const x = Math.round(z.x - cx);
        if (x < -30 || x > W + 30) break;
        // what it hangs from: a cave ceiling rock, an ice ledge, a broken arch beam
        const ty = Math.round(z.top - cy);
        if (z.look === 'stalactite') { d.ellipse(x, ty - 6, 14, 7, '#2e2a40'); d.ellipse(x - 2, ty - 8, 10, 4, '#3e3a52'); }
        else if (z.look === 'icicle') { d.r(x - 14, ty - 6, 28, 6, '#6a86b0'); d.r(x - 14, ty - 6, 28, 2, '#f4f8ff'); }
        else { d.r(x - 16, ty - 8, 32, 8, '#8a7a6a'); d.r(x - 16, ty - 8, 32, 2, '#a8988a'); d.r(x - 18, ty - 8, 4, 40, '#8a7a6a'); }
        if (z.state === 'shake') {
          // where it will land: a mark on the ground that flashes faster as it comes loose
          const gy = Math.round(z.y - cy), fast = z.st < DROPPER_SHAKE / 2;
          if ((fast ? z.st % 6 : z.st % 10) < (fast ? 3 : 5)) { d.r(x - 6, gy - 1, 13, 1, '#ff6a4a'); d.r(x - 4, gy - 2, 9, 1, '#ffb0a0'); }
          // the "!" sits at head height over the mark, inside the hero's light in a dark cave
          if (fast && z.st % 10 < 5) drawText(g, '!', x, gy - 44, '#fff0a0', { align: 'center', outline: '#140c1c' });
        }
        if (z.state === 'hang' || z.state === 'shake') {
          const jig = z.state === 'shake' ? (z.st % 4 < 2 ? 1 : -1) : 0;
          const spr = z.look === 'icicle' ? Spr.icicle : z.look === 'rubble' ? Spr.rubble : Spr.stalactite;
          g.drawImage(spr.r, x - Math.floor(spr.w / 2) + jig, ty - 1);
        } else if (z.state === 'gone' && z.st < 60) {
          g.globalAlpha = 1 - z.st / 60;
          const spr = z.look === 'icicle' ? Spr.icicle : z.look === 'rubble' ? Spr.rubble : Spr.stalactite;
          g.drawImage(spr.r, x - Math.floor(spr.w / 2), ty - 1); g.globalAlpha = 1;
        }
        break;
      }
      case 'ember': {
        const x = Math.round(z.x - cx), ty = Math.round(z.top - cy);
        if (x < -20 || x > W + 20) break;
        d.r(x - 1, -2, 3, ty + 2, '#3a3040');
        g.drawImage(Spr.pipe.r, x - 6, ty);
        const p = (G.t + z.phase) % 160;
        if (p < 50) {
          // a glowing drop forms at the pipe mouth, and the landing spot glows
          const r = 1 + Math.floor(p / 17);
          d.disk(x, ty + 11 + r, r, p % 8 < 4 ? '#ffd060' : '#ff8a2a');
          if (p > 14) { g.globalAlpha = 0.35 + 0.35 * Math.sin(G.t * 0.4); d.r(x - 5, Math.round(z.y - cy) - 2, 11, 2, '#ff8a2a'); g.globalAlpha = 1; }
        }
        break;
      }
      case 'roller': {
        const x = Math.round(z.x - cx), y = Math.round(z.y - cy);
        if (x < -30 || x > W + 30) break;
        // the source (user report 2026-12-19: "I don't understand what this is rolling things at me"): a woodpile held
        // by a stake, or a snowdrift with a snowball on top; the top piece wobbles before it goes, and the hazard's name
        // floats over it the first time it comes on screen in a level
        const warn = z.armed && z.cd < ROLLER_WARN, jig = warn && z.cd % 4 < 2 ? 1 : 0;
        if (z.armed && z.cd < ROLLER_WARN / 2 && z.cd % 10 < 5) drawText(g, '!', x + 2, y - (z.look === 'snowball' ? 30 : 46), '#fff0a0', { align: 'center', outline: '#140c1c' });
        if (z.look === 'snowball') {
          d.ellipse(x + 8, y - 4, 13, 5, '#ffffff'); d.ellipse(x + 6, y - 6, 9, 3, '#e0ecf8'); d.r(x - 4, y - 1, 24, 1, '#c8d8ec');
          d.disk(x + 1 + jig, y - 13, 5, '#ffffff'); d.disk(x + 2 + jig, y - 12, 3, '#e0ecf8'); d.p(x - 1 + jig, y - 15, '#ffffff');
        } else drawLogPile(g, z, x, y);
        if (onScreen(z.x, -10)) {
          const key = 'hz:' + z.look, seen = G.tagSeen || (G.tagSeen = new Set());
          if (!z.tagAt && !seen.has(key)) { seen.add(key); z.tagAt = G.t; }
          const age = z.tagAt ? G.t - z.tagAt : 1e9;
          if (age <= ENEMY_TAG_T) {
            g.globalAlpha = clamp(Math.min(age / 8, (ENEMY_TAG_T - age) / 30), 0, 1);
            drawText(g, (HAZARD_INFO[z.look] || 'Rolling logs').toUpperCase(), x + 8, y - (z.look === 'snowball' ? 40 : 55), '#ffe8b0', { align: 'center', outline: '#140c1c' });
            g.globalAlpha = 1;
          }
        }
        break;
      }
      case 'crumble': {
        // cracks over the crumbling tiles (the tiles themselves are drawn by drawSegTiles)
        if (z.state === 'gone') break;
        const x0 = Math.round(z.c0 * TILE - cx), y = Math.round(z.row * TILE - cy) + (z.state === 'shake' && z.st % 4 < 2 ? 1 : 0);
        for (let i = 0; i < z.n; i++) { d.line(x0 + i * 16 + 3, y + 1, x0 + i * 16 + 7, y + 5, z.look === 'cloud' ? '#a8b8d0' : '#2a2a3a'); d.line(x0 + i * 16 + 7, y + 5, x0 + i * 16 + 12, y + 2, z.look === 'cloud' ? '#a8b8d0' : '#2a2a3a'); }
        break;
      }
      case 'thorns': {
        for (let x = z.x0; x < z.x1; x += 16) {
          const sx = Math.round(x - cx); if (sx <= -20 || sx >= W + 20) continue;
          g.drawImage(Spr.thorns.r, sx, Math.round(z.y - cy) - 12);
          // now and then a spike tip glints red
          const k = (Math.floor(G.t / 9) + Math.round(x / 16) * 5) % 23;
          if (k === 0) { d.p(sx + 8, Math.round(z.y - cy) - 12, '#ffffff'); d.p(sx + 7, Math.round(z.y - cy) - 11, '#ff6a6a'); }
        }
        break;
      }
      case 'quicksand': {
        const x0 = Math.round(z.x0 - cx), y = Math.round(z.y - cy);
        if (x0 > W || x0 + (z.x1 - z.x0) < 0) break;
        const w = z.x1 - z.x0;
        // darker, churning sand with a dark rim and slow swirls, so it reads apart from the desert floor
        d.r(x0, y, w, 6, '#8a6430'); d.r(x0, y + 1, w, 5, '#9a7038');
        d.r(x0, y, 1, 6, '#5a3a18'); d.r(x0 + w - 1, y, 1, 6, '#5a3a18');
        for (let i = 0; i < w; i += 4) d.p(x0 + i + ((Math.floor(G.t / 10) + i) % 2), y, (i / 4) % 2 ? '#c89850' : '#6a4a22');
        for (let i = 0; i < w; i += 5) d.p(x0 + ((i + Math.floor(G.t / 6)) % w), y + 2 + (i % 3), '#5a3a18');
        for (let i = 7; i < w - 4; i += 16) { const ph = (G.t + i * 7) % 60; if (ph < 12) { d.r(x0 + i, y - 1 + (ph < 6 ? 0 : 1), 3, 1, '#c89850'); d.p(x0 + i + 1, y - 2 + (ph < 6 ? 0 : 1), '#e0b868'); } }
        break;
      }
      case 'ice': {
        const x0 = Math.round(z.x0 - cx), y = Math.round(z.y - cy);
        if (x0 > W || x0 + (z.x1 - z.x0) < 0) break;
        const w = z.x1 - z.x0;
        g.globalAlpha = 0.85; d.r(x0, y - 1, w, 4, '#c8e8ff'); g.globalAlpha = 1;
        d.r(x0, y - 1, w, 1, '#ffffff');
        for (let i = 6; i < w; i += 14) d.r(x0 + i, y, 4, 1, '#ffffff');
        break;
      }
      case 'geyser': {
        const x = Math.round(z.x - cx), y = Math.round(z.y - cy);
        if (x < -20 || x > W + 20) break;
        const p = (G.t + z.phase) % 200;
        const warn = p >= 80 && p < 145;
        // the vent rattles as the pressure builds; the last moments show a faint column where the gas will rise
        g.drawImage(Spr.vent.r, x - 8 + (warn && p >= 110 && p % 4 < 2 ? 1 : 0), y - 5);
        if (warn && p % 10 < 5) d.r(x - 3, y - 6, 6, 1, '#9af07a');
        if (p >= 118 && p < 145) {
          g.globalAlpha = p % 8 < 4 ? 0.28 : 0.14; d.r(x - 6, y - 64, 12, 59, '#9af07a'); g.globalAlpha = 1;
          if (p >= 125 && p % 10 < 5) drawText(g, '!', x, y - 74, '#fff0a0', { align: 'center', outline: '#140c1c' });
        }
        break;
      }
      case 'lily': case 'pool': { // a pool is swamp water with no pad (2026-12-19)
        const [a, b] = z.water;
        const x0 = Math.round(a * TILE - cx), y = Math.round(z.y - cy) + 4;
        if (x0 < -40 || x0 > W + 10) break;
        g.globalAlpha = 0.8; d.r(x0, y, (b - a + 1) * TILE, H - y + 4, '#2e5a4a'); g.globalAlpha = 1;
        d.r(x0, y, (b - a + 1) * TILE, 1, '#6aa88a');
        for (let i = 0; i < (b - a + 1) * TILE; i += 7) d.p(x0 + ((i + Math.floor(G.t / 8)) % ((b - a + 1) * TILE)), y + 1, '#8ac8a8');
        break;
      }
      case 'lightning': {
        const x0 = Math.round(z.x0 - cx), x1 = Math.round(z.x1 - cx), cyy = Math.round(z.y - 124 - cy);
        if (x1 < 0 || x0 > W) break;
        // the storm cloud over the stretch flickers while it charges
        const warn = z.st > 0;
        for (let x = x0; x < x1; x += 10) { d.ellipse(x + 5, cyy + Math.round(Math.sin((x + G.t) * 0.05) * 2), 9, 5, warn && G.t % 6 < 3 ? '#6a6a88' : '#4a4a62'); }
        if (warn) {
          const mx = Math.round(z.mx - cx), my = Math.round(z.y - cy);
          const r = 3 + ((60 - z.st) % 15) / 2;
          d.r(mx - r, my - 1, r * 2 + 1, 1, z.st % 8 < 4 ? '#fff0a0' : '#ffffff');
          d.r(mx - 1, my - 4, 3, 3, '#fff0a0');
          if (z.st % 10 < 5) drawText(g, '!', mx, my - 14, '#fff0a0', { align: 'center', outline: '#140c1c' });
        }
        break;
      }
      case 'spikes': {
        const x0 = Math.round(z.x0 - cx), y = Math.round(z.y - cy);
        if (x0 > W + 10 || x0 + 40 < 0) break;
        const p = (G.t + z.phase) % 170;
        // tips peek out 0.8 s before they strike, then rattle and the holes flash in the last third of a second
        const up = p >= 120 ? 8 : p >= 100 ? (p % 4 < 2 ? 3 : 2) : p >= 70 ? 2 : 0;
        // a steel plate with holes stays visible while the spikes are down; the tips peek out before they strike
        d.r(x0, y - 2, z.x1 - z.x0, 2, '#3a3448'); d.r(x0, y - 2, z.x1 - z.x0, 1, '#7a748a');
        for (let x = x0 + 2; x < x0 + z.x1 - z.x0 - 1; x += 4) d.p(x, y - 1, up ? (p >= 100 && p < 120 && p % 6 < 3 ? '#ffffff' : '#ff6a4a') : '#140c1c');
        if (p >= 100 && p < 120 && p % 10 < 5) drawText(g, '!', x0 + Math.round((z.x1 - z.x0) / 2), y - 16, '#fff0a0', { align: 'center', outline: '#140c1c' });
        if (up) for (let x = x0 + 1; x < x0 + z.x1 - z.x0 - 1; x += 4) { d.tri(x, y - 1, x + 1.5, y - 1 - up, x + 3, y - 1, '#d8d0c8'); d.r(x + 1, y - up, 1, Math.max(1, up - 2), '#ffffff'); }
        break;
      }
      case 'flamejet': {
        const x = Math.round(z.x - cx), y = Math.round(z.y - cy);
        if (x < -40 || x > W + 20) break;
        g.drawImage(Spr.nozzle.r, x - 6, y - 14);
        const p = (G.t + z.phase) % 180;
        if (p >= 75 && p < 130) {
          // the nozzle glows hotter and hotter; the last moments show how far the flame will reach
          const k = (p - 75) / 55, r = 1 + Math.round(k * 2);
          if (p % 8 < 5 || k > 0.6) d.disk(x - 6, y - 9, r, k > 0.6 ? '#ffd060' : '#ff8a2a');
          if (p >= 105) {
            g.globalAlpha = p % 8 < 4 ? 0.3 : 0.15; d.r(x - z.len, y - 11, z.len - 4, 7, '#ff8a2a'); g.globalAlpha = 1;
            if (p >= 112 && p % 10 < 5) drawText(g, '!', x - Math.round(z.len / 2), y - 24, '#fff0a0', { align: 'center', outline: '#140c1c' });
          }
        }
        break;
      }
      case 'blade': {
        const x = Math.round(z.ax - cx), y = Math.round(z.ay - cy);
        if (x < -120 || x > W + 120) break;
        d.r(x - 10, -2, 20, y + 4, 'rgba(0,0,0,0)');
        d.r(x - 1, -2, 3, y + 2, '#3a3448'); d.r(x - 5, y - 3, 11, 5, '#5a5468');
        break;
      }
      case 'lava': {
        const x0 = Math.round(z.x0 - cx), y = Math.round(z.surf - cy);
        if (x0 > W + 10 || x0 + 40 < 0) break;
        const w = z.x1 - z.x0, depth = Math.round(z.y - z.surf);
        d.r(x0, y, w, depth, '#e8501a'); d.r(x0, y, w, 2, '#ffd060');
        for (let i = 0; i < 3; i++) { const bx = x0 + ((i * 11 + Math.floor(G.t / 5)) % w); d.p(bx, y + 3 + (i % 2), '#ff9a2a'); }
        const p = (G.t + z.phase) % 150;
        if (p >= 50 && p < 110) {
          // a second before it erupts: the surface swells, glows and bubbles harder, then flashes
          const k = (p - 50) / 60, swell = Math.round(k * 3);
          d.r(x0 + 2, y - swell, w - 4, swell + 1, '#ff7a2a');
          d.r(x0 + 2, y - swell, w - 4, 1, p >= 95 && p % 6 < 3 ? '#ffffff' : '#ffd060');
          const n = 1 + Math.floor(k * 4);
          for (let i = 0; i < n; i++) {
            const bx = x0 + 5 + ((i * 13 + Math.floor(p / 3) * (i + 1)) % Math.max(1, w - 10));
            d.disk(bx, y - swell, 1 + ((p + i * 5) % 10 < 5 ? 1 : 0) + (k > 0.65 ? 1 : 0), '#ffd060');
          }
          if (p >= 95 && p % 10 < 5) drawText(g, '!', x0 + Math.round(w / 2), y - 18, '#fff0a0', { align: 'center', outline: '#3a0a00' });
        }
        break;
      }
      default: break;
    }
  }
}

function drawHazardsFront(g, entry, cx, cy) {
  const rt = entry.rt;
  if (!rt.hazards) return;
  const d = painter(g);
  for (const z of rt.hazards) {
    switch (z.type) {
      case 'dropper': {
        if (z.state !== 'fall') break;
        const spr = z.look === 'icicle' ? Spr.icicle : z.look === 'rubble' ? Spr.rubble : Spr.stalactite;
        g.drawImage(spr.r, Math.round(z.x - cx) - Math.floor(spr.w / 2), Math.round(z.fy - cy));
        break;
      }
      case 'ember':
        if (z.falling) g.drawImage(Spr.ember[Math.floor(G.t / 4) % 2].r, Math.round(z.x - cx) - 3, Math.round(z.fy - cy) - 5);
        break;
      case 'roller':
        for (const it of z.items) {
          if (it.dead) continue;
          const x = Math.round(it.x - cx), y = Math.round(it.y - cy), r = Math.round(it.r);
          if (x < -20 || x > W + 20) continue;
          if (z.look === 'snowball') { d.disk(x, y, r, '#ffffff'); d.disk(x + 1, y + 1, Math.max(1, r - 2), '#e0ecf8'); d.p(x - Math.round(r / 2), y - Math.round(r / 2), '#ffffff'); }
          else drawLog(g, x, y, it.d);
        }
        break;
      case 'lily': {
        const m = z.pad;
        if (m.sunk) break;
        const x = Math.round(m.x - cx), y = Math.round(m.y - cy);
        if (x < -30 || x > W + 10) break;
        g.drawImage(Spr.lily.r, x, y - 2);
        break;
      }
      case 'devil': {
        const x = Math.round(z.cx - cx), y = Math.round(z.y - cy);
        if (x < -30 || x > W + 30) break;
        g.globalAlpha = 0.7;
        for (let k = 0; k < 9; k++) {
          const yy = y - 4 - k * 5, wob = Math.round(Math.sin(G.t * 0.25 + k * 0.9) * (2 + k * 0.4));
          d.ellipse(x + wob, yy, 3 + Math.round(k * 0.7), 2, k % 2 ? '#e0c080' : '#c8a060');
        }
        g.globalAlpha = 1;
        break;
      }
      case 'geyser': {
        const p = (G.t + z.phase) % 200;
        if (p < 145) break;
        const x = Math.round(z.x - cx), y = Math.round(z.y - cy);
        const k = Math.min(1, (p - 145) / 8, (200 - p) / 8);
        const hgt = Math.round(64 * k);
        g.globalAlpha = 0.75;
        d.r(x - 6, y - hgt, 12, hgt, '#6ac85a'); d.r(x - 4, y - hgt, 8, hgt, '#9af07a');
        g.globalAlpha = 1;
        break;
      }
      case 'lightning': {
        if (!(z.bolt > 0)) break;
        const mx = Math.round(z.mx - cx), y1 = Math.round(z.y - cy), y0 = Math.round(z.y - 120 - cy);
        let px = mx, py = y0;
        g.fillStyle = z.bolt % 2 ? '#ffffff' : '#fff0a0';
        for (let i = 1; i <= 8; i++) {
          const ny = y0 + ((y1 - y0) * i) / 8, nx = mx + (i < 8 ? (((i * 37 + z.bolt * 13) % 9) - 4) : 0);
          const steps = Math.ceil(Math.abs(ny - py));
          for (let s = 0; s < steps; s++) g.fillRect(Math.round(lerp(px, nx, s / steps)) - 1, Math.round(lerp(py, ny, s / steps)), 3, 1);
          px = nx; py = ny;
        }
        break;
      }
      case 'flamejet': {
        const p = (G.t + z.phase) % 180;
        if (p < 130) break;
        const x = Math.round(z.x - cx), y = Math.round(z.y - cy);
        const k = Math.min(1, (p - 130) / 6, (180 - p) / 6), len = Math.round(z.len * k);
        const f = Math.floor(G.t / 3) % 2;
        d.r(x - len, y - 12 + f, len, 9, '#e8501a'); d.r(x - len + 3, y - 10 + f, len - 3, 5, '#ff9a2a'); d.r(x - Math.round(len * 0.6), y - 9, Math.round(len * 0.6), 3, '#fff0a0');
        break;
      }
      case 'blade': {
        if (z.bx == null) break;
        const ax = Math.round(z.ax - cx), ay = Math.round(z.ay - cy), bx = Math.round(z.bx - cx), by = Math.round(z.by - cy);
        if (Math.max(ax, bx) < -20 || Math.min(ax, bx) > W + 20) break;
        for (let i = 1; i < 10; i++) d.r(Math.round(lerp(ax, bx, i / 10)), Math.round(lerp(ay, by, i / 10)), 2, 2, '#8a84a0');
        g.save(); g.translate(bx, by); g.rotate(-z.th); g.drawImage(Spr.blade.r, -9, -6); g.restore();
        break;
      }
      case 'lava': {
        const p = (G.t + z.phase) % 150;
        if (p < 110) break;
        const hgt = Math.min(40, (p - 110) * 4, (150 - p) * 4);
        const x0 = Math.round(z.x0 - cx), y = Math.round(z.surf - cy);
        d.r(x0 + 5, y - hgt, z.x1 - z.x0 - 10, hgt, '#e8501a'); d.r(x0 + 8, y - hgt, z.x1 - z.x0 - 16, hgt, '#ffb040');
        d.disk(x0 + Math.round((z.x1 - z.x0) / 2), y - hgt, 6, '#ffd060');
        break;
      }
      default: break;
    }
  }
}

// ---------------------------------------------------------------- 57-gear.js
/* ==========================================================================
 * 57-gear.js \u2014 RPG growth for the standalone campaign (STANDALONE-PLAN.md, "RPG growth: gear for every class").
 * Each boss beaten opens a gear slot (1 body, 2 hands, 3 legs, 4 the class's item, 5 the back); each slot's piece
 * comes in three versions, chosen per class: Sturdy (survive more), Swift (move and recover faster) and Signature
 * (the class's own move gets better). The Rejection Amulet (the second forge) gives every class a Last Stand, once
 * a level, back again at a checkpoint respawn. Hero levels 3, 5 and 7 give a heart each (JQGame.setLevelHearts, sent
 * with gear off too). Off unless the page calls JQGame.setGear: the job tool never does, so it plays as before. Every
 * number and line is in the tables below (DESIGN-RULES 7.4). All five classes are built (2026-12-19).
 * ======================================================================== */

const GEAR_PATHS = ['sturdy', 'swift', 'signature'];
const GEAR_PATH_NAME = { sturdy: 'STURDY', swift: 'SWIFT', signature: 'SIGNATURE' };
const GEAR_SLOTS = ['BODY', 'HANDS', 'LEGS', 'ITEM', 'BACK'];
const GEAR_REFIT_COST = 40; // coins to change a choice at a blacksmith (user decision 2026-12-19: coins, not scrap)
const LAST_STAND_INV = 90;

// Sturdy and Swift: the same for every class, slot by slot
const GEAR_SHARED = {
  sturdy: [
    { hearts: 1, line: '+1 heart' },
    { invPlus: 30, line: 'After a hit, untouchable 0.5 s longer' },
    { hearts: 1, line: '+1 heart' },
    { potionPlus: 1, line: 'Potions heal 1 more heart' },
    { hearts: 1, line: '+1 heart' },
  ],
  swift: [
    { speed: 0.08, line: 'Run 8% faster' },
    { spCd: 0.85, line: 'Your special recharges 15% faster' },
    { jump: 1.04, line: 'Jump a little higher' },
    { speed: 0.08, line: 'Run 8% faster' },
    { airJump: 1, line: 'One extra jump in the air' },
  ],
};
// Signature: each class's own move gets better (STANDALONE-PLAN.md has the table). The special recharges are
// multipliers on SPECIAL_CD (ranger 130 frames, rogue 48, wizard 82, monk 120), so they stack with Swift's.
// The rogue's body piece made the thrown dagger recharge faster until 2026-12-22, when the dash became its special.
const GEAR_SIGNATURE = {
  knight: [
    { burstR: 32, line: 'The charge stuns all within 32 px (was 24)' },
    { chargeDmg: 2, line: 'The shield charge hits for 2 (was 1)' },
    { guard: 1, line: '4 guard pips (was 3)' },
    { reflectDmg: 3, line: 'Shots your shield sends back hit for 3 (was 2)' },
    { shieldDrop: true, line: 'Your down strike lands with a shockwave that stuns' },
  ],
  ranger: [
    { volleyN: 4, line: 'The flip volley fires a 4th arrow, at a second enemy' },
    { pierceN: 1, line: 'Arrows go through the first enemy they hit' },
    { spCd: 0.77, line: 'The flip volley recharges in 1.7 s (was 2.2)' },
    { arrowSlow: 60, line: 'An arrow slows the enemy it hits for 1 s' },
    { seek: 0.06, line: 'Eagle Eye: your arrows curve toward the nearest enemy' },
  ],
  rogue: [
    { spCd: 0.7, line: 'The dash recharges in 0.55 s (was 0.8)' },
    { slipLen: 24, line: 'After a hit, you slip past for 0.4 s (was 0.2)' },
    { backstabMul: 3, line: 'A backstab does triple damage (was double)' },
    { twinDagger: true, line: 'You throw two daggers, one above the other' },
    { shadowstep: true, line: 'Shadowstep: special while a dagger flies takes you to it' },
  ],
  wizard: [
    { burstMul: 1.33, line: "The fireball's burst is a third bigger" },
    { blinkBurst: true, line: 'Blinking leaves a fire burst where you stood' },
    { spCd: 0.8, line: 'The blink recharges in 1.1 s (was 1.4)' },
    { fireBounce: 1, line: 'A fireball that hits a wall or floor bursts and bounces back once' },
    { arc: true, line: "Arc: a fireball's hit jumps to one more enemy within 48 px" },
  ],
  monk: [
    { quickFinish: true, line: 'The finisher comes after 1 landed jab (was 2)' },
    { reflectDmg: 3, line: 'Shots you punch back hit for 3 (was 2)' },
    { spCd: 0.8, line: 'The dash kick recharges in 1.6 s (was 2)' },
    { punchStun: 15, line: 'A landed punch stuns for 0.25 s (once a second per enemy)' },
    { flurry: true, line: 'Flurry: your finisher hits three times' },
  ],
};
const GEAR_NAMES = {
  knight: [
    ['Iron Breastplate', 'Light Mail', "Knight's Cuirass"],
    ['Iron Gauntlets', 'Riding Gloves', "Charger's Gauntlets"],
    ['Iron Sabatons', 'Courier Boots', "Knight's Greaves"],
    ['Iron Tower Shield', 'Buckler', 'Dragon-Scale Shield'],
    ['Iron Mantle', "Traveler's Cape", 'Banner Cape'],
  ],
  ranger: [
    ['Studded Jerkin', 'Scout Vest', "Warden's Jerkin"],
    ['Hide Bracers', 'Archer Gloves', 'Fletcher Bracers'],
    ['Hide Boots', 'Trail Runners', "Stalker's Boots"],
    ['Yew Longbow', 'Recurve Bow', 'Hawkwing Bow'],
    ['Oilskin Cloak', 'Leaf Cloak', "Warden's Cloak"],
  ],
  rogue: [
    ['Padded Jacket', 'Silk Vest', 'Shadow Jacket'],
    ['Leather Wraps', 'Quick Gloves', "Cutpurse's Gloves"],
    ['Hobnail Boots', 'Soft Boots', 'Silent Boots'],
    ['Heavy Knives', 'Balanced Knives', 'Twin Fangs'],
    ['Wool Scarf', 'Silk Scarf', 'Shadow Scarf'],
  ],
  wizard: [
    ['Quilted Robe', 'Light Robe', 'Arcane Robe'],
    ['Warded Gloves', 'Deft Gloves', 'Spellweave Gloves'],
    ['Thick Boots', 'Skimmer Boots', 'Starstep Boots'],
    ['Oak Staff', 'Willow Wand-Staff', 'Stormglass Staff'],
    ['Warded Mantle', 'Drifting Mantle', 'Starfield Mantle'],
  ],
  monk: [
    ['Quilted Gi', 'Light Gi', 'Master\'s Gi'],
    ['Iron Bracers', 'Cloth Bracers', 'Tiger Bracers'],
    ['Weighted Trousers', 'Running Wraps', 'Crane Trousers'],
    ['Iron Knuckle Wraps', 'Silk Wraps', 'Dragon Wraps'],
    ['Long Sash', 'Wind Sash', 'Flurry Sash'],
  ],
};
const SHIELD_DROP_R = 32; // the knight's Shield Drop: stuns within this many px of where the down strike lands

/** One option's data: { name, line, fx, built }. */
function gearOption(cls, slot, path) {
  const names = GEAR_NAMES[cls], sig = GEAR_SIGNATURE[cls];
  const fx = path === 'signature' ? (sig ? sig[slot] : null) : GEAR_SHARED[path][slot];
  const name = names ? names[slot][GEAR_PATHS.indexOf(path)] : GEAR_PATH_NAME[path][0] + GEAR_PATH_NAME[path].slice(1).toLowerCase() + ' ' + GEAR_SLOTS[slot].toLowerCase();
  return { name, line: fx ? fx.line : 'Not built yet', fx: fx || {}, built: !!fx };
}

/** The paths that count for a class: its choices for each earned slot (null: not chosen yet). */
function gearPathsFor(cls) {
  const G_ = G.gear;
  if (!G_) return [];
  const own = G_.byClass[cls] || [];
  return Array.from({ length: G_.tier }, (_, i) => (GEAR_PATHS.includes(own[i]) ? own[i] : null));
}

const GEAR_FX_NONE = {
  hearts: 0, invPlus: 0, potionPlus: 0, speed: 0, spCd: 1, jump: 1, airJump: 0, // Sturdy and Swift
  burstR: 0, chargeDmg: 0, guard: 0, reflectDmg: 0, shieldDrop: false, // knight (reflectDmg: the monk's too)
  volleyN: 0, pierceN: 0, arrowSlow: 0, seek: 0, // ranger
  slipLen: 0, backstabMul: 0, twinDagger: false, shadowstep: false, // rogue
  burstMul: 0, blinkBurst: false, fireBounce: 0, arc: false, // wizard
  quickFinish: false, punchStun: 0, flurry: false, // monk
};
const GEAR_FX_MUL = new Set(['spCd', 'jump']); // these multiply; the counts below add; every other number takes the largest
const GEAR_FX_ADD = new Set(['hearts', 'invPlus', 'potionPlus', 'speed', 'airJump', 'guard']);
let gearFxCache = {};
/** Everything a class's chosen gear adds up to (GEAR_FX_NONE with no gear). An unchosen slot gives nothing. */
function gearFx(cls) {
  if (!G.gear) return GEAR_FX_NONE;
  if (gearFxCache[cls]) return gearFxCache[cls];
  const f = Object.assign({}, GEAR_FX_NONE);
  gearPathsFor(cls).forEach((path, slot) => {
    if (!path) return;
    const o = gearOption(cls, slot, path).fx;
    for (const k of Object.keys(o)) {
      if (k === 'line' || !(k in f)) continue;
      const v = o[k];
      if (typeof v === 'boolean') f[k] = f[k] || v;
      else if (GEAR_FX_MUL.has(k)) f[k] *= v;
      else if (GEAR_FX_ADD.has(k)) f[k] += v;
      else f[k] = Math.max(f[k], v);
    }
  });
  return (gearFxCache[cls] = f);
}
function heroFx() { return G.hero ? gearFx(G.hero.cls) : GEAR_FX_NONE; }
function maxHeartsFor(cls) { return (CLASS_DEFS[cls] || CLASS_DEFS.knight).hearts + (G.levelHearts || 0) + gearFx(cls).hearts; }
function guardMax(h) { return GUARD_MAX + (h && h.cls === 'knight' ? gearFx('knight').guard : 0); }
function specialCd(cls) { return Math.round((SPECIAL_CD[cls] || 0) * gearFx(cls).spCd); }

/**
 * JQGame.setGear(o): o = { byClass: { knight: ['sturdy', null, ...], ... }, tier: 0-5, amulet, refitCost } or null
 * (no gear: the job tool, or the campaign before gear is live). The hero's hearts and guard follow at once; a raised
 * heart cap fills the new hearts.
 */
function setGearImpl(o) {
  const before = heartsBefore();
  const amuletBefore = !!(G.gear && G.gear.amulet);
  if (!o || typeof o !== 'object') G.gear = null;
  else {
    const byClass = {};
    for (const cls of Object.keys(CLASS_DEFS)) {
      const a = o.byClass && Array.isArray(o.byClass[cls]) ? o.byClass[cls] : [];
      byClass[cls] = Array.from({ length: GEAR_SLOTS.length }, (_, i) => (gearPathOk(a[i]) ? a[i] : null));
    }
    G.gear = {
      byClass, tier: clamp(Math.floor(Number(o.tier) || 0), 0, GEAR_SLOTS.length), amulet: o.amulet === true,
      refitCost: Number.isFinite(o.refitCost) ? Math.max(0, Math.round(o.refitCost)) : GEAR_REFIT_COST,
    };
  }
  gearFxCache = {};
  const drawn = {};
  if (G.gear) for (const cls of Object.keys(CLASS_DEFS)) drawn[cls] = gearPathsFor(cls);
  const changed = setHeroGearPaths(drawn);
  if (amuletBefore !== !!(G.gear && G.gear.amulet)) for (const k of Object.keys(HeroSprites)) { delete HeroSprites[k]; delete HeroFlash[k]; }
  if (G.heroInfo && (changed || !HeroSprites[G.heroInfo.cls])) buildHeroSprites(G.heroInfo.cls);
  heartsFollow(before);
}

/** JQGame.setLevelHearts(n): +n hearts (0-3) from hero levels 3, 5 and 7. Separate from gear, so it works while
 *  gear is off (user request 2026-12-19). The job tool never calls it. */
function setLevelHeartsImpl(n) {
  const before = heartsBefore();
  G.levelHearts = clamp(Math.floor(Number(n) || 0), 0, 3);
  heartsFollow(before);
}
function heartsBefore() { return G.hero ? { max: G.hero.maxHearts, cls: G.hero.cls } : null; }
/** The hero's heart cap and guard follow a change at once; new hearts come full. */
function heartsFollow(before) {
  const h = G.hero;
  if (!h) return;
  const max = maxHeartsFor(h.cls);
  if (before && before.cls === h.cls && max > before.max) h.hearts += max - before.max;
  h.maxHearts = max; h.hearts = Math.min(h.hearts, max);
  h.guard = Math.min(h.guard, guardMax(h));
}
function gearPathOk(p) { return GEAR_PATHS.includes(p); }

/** The first earned slot the current class hasn't chosen for, or -1. */
function missingGearSlot(cls) { return gearPathsFor(cls).indexOf(null); }

/* ---------------- the Rejection Amulet: Last Stand ---------------- */
/** Once a level, the hit that would take the last heart leaves one instead. True if it saved the hero. */
function lastStand(h) {
  if (!G.gear || !G.gear.amulet || !G.run || G.run.lastStand) return false;
  G.run.lastStand = true;
  h.hearts = 1; h.inv = Math.max(h.inv, LAST_STAND_INV);
  floatText(h.x + h.w / 2, h.y - 16, 'LAST STAND', '#ff9ab8', true);
  sparks(h.x + h.w / 2, h.y + 6, 18, ['#ffffff', '#ff9ab8', '#f0c040'], 2.6);
  G.fade = G.fade || { t: 0, len: 16, color: '#ffffff', peak: 3 };
  Sound.sfx('levelup'); shake(3);
  return true;
}

/* ---------------- the knight's Shield Drop ---------------- */
/** The knight's down strike lands with a shockwave: every enemy near the feet is stunned (Signature, back slot). */
function shieldDrop(h) {
  const cx = h.x + h.w / 2, cy = h.y + h.h - 2;
  for (const ent of G.activeList || []) for (const e of ent.rt.enemies) {
    if (e.dead) continue;
    const nx = clamp(cx, e.x, e.x + e.w), ny = clamp(cy, e.y, e.y + e.h);
    if (Math.hypot(nx - cx, ny - cy) <= SHIELD_DROP_R) stunEnemy(e, STUN_MAX);
  }
  for (let k = 0; k < 2; k++) G.particles.push({ ring: true, x: cx, y: cy, vx: 0, vy: 0, r: 4 + k * 6, vr: 2.2, life: 12, max: 12, c: k ? '#f0c040' : '#ffffff' });
  puff(cx, cy, 10, '#e8e0d0', 2.6, 0.5);
  shake(3); Sound.sfx('clink');
}

/* ---------------- the picker: a new piece, or a refit at the blacksmith ---------------- */
/**
 * mode 'earn': the first earned slot this class hasn't chosen for; free, and it must be chosen (Esc does nothing).
 * mode 'refit': any earned slot; up/down picks the slot, a change costs G.gear.refitCost coins (free for a slot not
 * chosen yet), Esc leaves.
 */
function openGearPick(mode, slot) {
  const h = G.hero, cls = h ? h.cls : (G.heroInfo && G.heroInfo.cls) || 'knight';
  const paths = gearPathsFor(cls);
  if (!paths.length) return;
  const s = clamp(slot == null ? Math.max(0, paths.indexOf(null)) : slot, 0, paths.length - 1);
  G.gearPick = { mode, cls, slot: s, sel: Math.max(0, GEAR_PATHS.indexOf(paths[s] || 'signature')), t: 0, note: '', noteT: 0, good: true };
  if (h) h.vx = 0;
  Sound.sfx(mode === 'earn' ? 'levelup' : 'menuSelect');
}

function updateGearPick(P) {
  const k = G.gearPick, paths = gearPathsFor(k.cls);
  k.t++; if (k.noteT > 0) k.noteT--;
  if (k.t < 12) return; // a moment to look before a held key picks
  if (k.mode === 'refit') {
    if (P.pause || P.quit) { G.gearPick = null; Sound.sfx('menuMove'); return; }
    if (P.up || P.down) {
      k.slot = (k.slot + (P.up ? paths.length - 1 : 1)) % paths.length;
      k.sel = Math.max(0, GEAR_PATHS.indexOf(paths[k.slot] || 'signature')); Sound.sfx('menuMove');
    }
  }
  if (P.left) { k.sel = (k.sel + 2) % 3; Sound.sfx('menuMove'); }
  if (P.right) { k.sel = (k.sel + 1) % 3; Sound.sfx('menuMove'); }
  if (P.attack || P.start || P.jump || P.interact) chooseGear(k);
}

function chooseGear(k) {
  const path = GEAR_PATHS[k.sel], cur = gearPathsFor(k.cls)[k.slot];
  const note = (t, good) => { k.note = t; k.noteT = 150; k.good = good; Sound.sfx(good ? 'coin' : 'clink'); };
  if (path === cur) { if (k.mode === 'refit') note('You already wear that one.', false); else G.gearPick = null; return; }
  const cost = k.mode === 'refit' && cur ? G.gear.refitCost : 0;
  if (cost > G.stash.coins) { note('A refit costs ' + cost + ' coins. You have ' + G.stash.coins + '.', false); return; }
  if (cost) { G.stash.coins -= cost; stashChanged(); }
  G.gear.byClass[k.cls][k.slot] = path;
  const o = gearOption(k.cls, k.slot, path);
  setGearImpl(Object.assign({}, G.gear)); // effects, hearts and drawing follow
  emit({ type: 'gearPicked', cls: k.cls, slot: k.slot, path, cost });
  if (G.hero) { sparks(G.hero.x + G.hero.w / 2, G.hero.y + 6, 14, ['#ffffff', '#f0c040', '#7af8ff'], 2.2); }
  if (k.mode === 'refit') { note('Refitted: ' + o.name + (cost ? ' (-' + cost + ' coins)' : '') + '.', true); return; }
  Sound.sfx('forge');
  const next = missingGearSlot(k.cls);
  if (next >= 0) openGearPick('earn', next); else G.gearPick = null;
}

/** The hero in a given option, for the picker: one idle frame, cached. */
const gearPreviewCache = {};
function gearPreview(cls, slot, path) {
  const paths = gearPathsFor(cls).slice(); paths[slot] = path;
  const key = cls + ':' + paths.join(',') + ':' + (G.gear && G.gear.amulet ? 1 : 0);
  if (gearPreviewCache[key]) return gearPreviewCache[key];
  const c = makeCanvas(32, 32);
  heroGearPreview = { cls, paths };
  try { drawHeroFrame(ctx2d(c), cls, 'idle0', 0); } finally { heroGearPreview = null; }
  outlineCanvas(c, '#140c1c');
  return (gearPreviewCache[key] = c);
}

function drawGearPick(g) {
  const k = G.gearPick;
  if (!k) return;
  const d = painter(g), paths = gearPathsFor(k.cls);
  g.fillStyle = 'rgba(10,6,20,0.62)'; g.fillRect(0, 0, W, H);
  const pw = 300, ph = 158, px = (W - pw) / 2, py = 10;
  panel(g, px, py, pw, ph, '#1e1830', '#f0c040');
  const top = k.mode === 'earn' ? 'NEW GEAR \u00b7 ' + GEAR_SLOTS[k.slot] : 'REFIT GEAR \u00b7 ' + GEAR_SLOTS[k.slot] + '  (' + (k.slot + 1) + ' OF ' + paths.length + ')';
  drawText(g, top, px + 8, py + 5, '#f0c040');
  drawText(g, k.mode === 'earn' ? 'Choose one' : 'Choose a version', px + 8, py + 13, '#ffffff', { font: 'big' });
  // the three versions, side by side
  const cw = 92, gap = 4, cx0 = px + (pw - (cw * 3 + gap * 2)) / 2, cy = py + 30, ch = 96;
  GEAR_PATHS.forEach((path, i) => {
    const x = cx0 + i * (cw + gap), sel = k.sel === i, o = gearOption(k.cls, k.slot, path), tint = gearTint(k.cls, k.slot, path);
    const wearing = paths[k.slot] === path;
    d.r(x, cy, cw, ch, sel ? '#fff0a0' : '#140c1c'); d.r(x + 1, cy + 1, cw - 2, ch - 2, sel ? '#3a3050' : '#241e36');
    d.r(x + 1, cy + 1, cw - 2, 3, tint.m); d.r(x + 1, cy + 3, cw - 2, 1, tint.d);
    drawText(g, GEAR_PATH_NAME[path], x + cw / 2, cy + 7, sel ? '#fff0a0' : '#b8b0d8', { align: 'center' });
    const img = gearPreview(k.cls, k.slot, path);
    g.drawImage(img, 0, 0, 32, 32, x + cw / 2 - 24, cy + 12, 48, 48);
    drawText(g, fitText(o.name, cw - 6, 'small'), x + cw / 2, cy + 62, '#ffffff', { align: 'center' });
    wrapText(o.line, cw - 8, 'small').slice(0, 3).forEach((l, j) => drawText(g, l, x + 4, cy + 71 + j * 7, o.built ? '#c8f0d0' : '#8a84a0'));
    if (wearing) drawText(g, 'WEARING', x + cw - 3, cy + 7, '#a0ffa0', { align: 'right' });
  });
  const fy = py + ph - 11;
  if (k.noteT > 0) drawText(g, fitText(k.note, pw - 16, 'small'), px + 8, fy, k.good ? '#a0ffa0' : '#ff9a9a');
  else if (k.mode === 'earn') drawText(g, '< > choose   C take it   (change it later at a blacksmith)', px + 8, fy, '#8a84a0');
  else {
    const cost = paths[k.slot] ? G.gear.refitCost : 0;
    drawText(g, 'UP/DN slot  < > choose  C refit ' + (cost ? '(' + cost + ' coins)' : '(free)') + '  ESC leave', px + 8, fy, '#8a84a0');
    drawText(g, G.stash.coins + ' COINS', px + pw - 8, py + 5, '#fff4b0', { align: 'right' });
  }
}

// ---------------------------------------------------------------- 58-economy.js
/* ==========================================================================
 * Economy (user request 2026-12-18)
 * - Breakable props (vases, crates, boxes, barrels) that drop an item from DROP_TABLE.
 * - The stash the app saves: a coins wallet, scrap, the blacksmith's upgrades and the 1-4 hotbar.
 *   setStash() puts it in, a 'stash' event reports every change.
 * - Consumable items for the hotbar (sold by town merchants) and their effects.
 * - Enemy and boss health that grows with the level number; the blacksmith's damage bonus.
 * ========================================================================== */

/* ---------------- tuning ---------------- */
/** What a broken prop drops, by weight (user's starting table: 50% scrap, 30% coin, 20% heart). */
const DROP_TABLE = [['scrap', 50], ['coin', 30], ['heart', 20]];
/** Boss health multiplier (other enemies' too until 2026-12-23: FOE_TRICKS, 50-entities.js) for the level's number (seq 0 = the first level). +10% a level up to level 10
 *  (2x), then +2% a level, stopping at 3x (reached at seq 60). Was +10% a level with no limit, which reached 11x by
 *  level 100 for players who log many applications (balance pass, user choice 2026-12-19). */
const HP_FAST_LEVELS = 10, HP_FAST_STEP = 0.1, HP_SLOW_STEP = 0.02, HP_SCALE_MAX = 3;
function hpScale(seq) {
  const s = Math.max(0, Number(seq) || 0);
  if (s <= HP_FAST_LEVELS) return 1 + HP_FAST_STEP * s;
  return Math.min(HP_SCALE_MAX, 1 + HP_FAST_STEP * HP_FAST_LEVELS + HP_SLOW_STEP * (s - HP_FAST_LEVELS));
}
/** Scrap for the next blacksmith upgrade: 10, then 5 more each time (10, 15, 20, ...). */
function smithCost(level) { return 10 + 5 * Math.max(0, level || 0); }
/** Each sharpening adds 25% of an attack's own damage (balance pass 2026-12-19; was a flat +1 a hit, which helped the
 *  fast 1-damage attacks of the rogue, ranger and monk about twice as much as the knight's and wizard's 2-damage ones,
 *  and counted once per arrow in the flip volley). Damage can be fractional (quarters); enemy health is too. */
const SMITH_PCT = 0.25;

const HOTBAR_SLOTS = 4;
const POTION_HEAL = 3; // hearts (was 2; user request 2026-12-18)
// at most 5 of each item, in one slot (user request 2026-12-19; it was 9 a slot, and a 10th opened another slot, so
// one item could fill the whole hotbar). main/saves.js keeps the same limit for the app's saves.
const STACK_MAX = 5;

/** Consumables. price is the standard price in coins; merchants may sell some for less. Prices doubled in the balance
 *  pass of 2026-12-19 (were 15, 40, 25, 30, 45, 20): a level holds about 54 coins, so a potion was a third of one. */
const ITEMS = {
  potion: { name: 'Health Potion', desc: 'Heal 3 hearts.', price: 30 },
  elixir: { name: 'Grand Elixir', desc: 'Heal every heart.', price: 80 },
  tonic: { name: 'Swift Tonic', desc: 'Run 35% faster for 15 s.', price: 50 },
  whetstone: { name: 'Whetstone', desc: '+1 damage for 20 s.', price: 60 },
  ward: { name: 'Iron Ward', desc: "Nothing can hurt you for 5 s.", price: 90 },
  bomb: { name: 'Bomb', desc: 'Throw it: 4 damage in a blast.', price: 40 },
  // used from the death screen, not with its key (62-death.js)
  feather: { name: 'Angel Feather', desc: 'Revive where you fall. Once a level.', price: 150 },
};
const ITEM_IDS = Object.keys(ITEMS);
const BUFF_LEN = { tonic: 900, whetstone: 1200, ward: 300 };

/* ---------------- the stash ---------------- */
function emptyStash() { return { coins: 0, scrap: 0, smith: 0, hotbar: [null, null, null, null], looted: { day: '', z: {}, c: {} } }; }

/* ---------------- daily restock (user request 2026-12-18) ----------------
 * A level's breakables restock once a day: the ones broken today stay broken (as debris) when the level is replayed,
 * so players can farm a little by replaying levels but not forever. looted = { day: 'YYYY-MM-DD' (local),
 * z: { zoneId: [indexes broken today] }, c: { zoneId: [coin indexes banked today] } }; a new day empties it.
 * Coins (balance pass 2026-12-19): a level's coins go in the purse once a day. Coins banked today still appear when
 * the level is replayed (faded) and still count for the level and its "every coin" challenge, but pay nothing. Before
 * this every replay paid all ~54 coins again, so the shop had no real prices. The Job Scam Mimic's coin burst still
 * pays every time (it is a handful of coins, and the mimic is a fight). */
const LOOT_MAX_ZONES = 500, LOOT_MAX_IDX = 100, LOOT_MAX_COIN = 300;
function lootDay() {
  if (G.lootDay) return G.lootDay; // dev override
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function lootKeyOk(k) { return typeof k === 'string' && /^[A-Za-z0-9_.:-]{1,80}$/.test(k) && k !== '__proto__' && k !== 'constructor' && k !== 'prototype'; }
/** { zoneId: [indexes] } with good keys and whole indexes in 0..max-1, each once. */
function cleanIdxMap(m, max) {
  const o = {};
  if (!m || typeof m !== 'object' || Array.isArray(m)) return o;
  for (const k of Object.keys(m).slice(0, LOOT_MAX_ZONES)) {
    if (!lootKeyOk(k) || !Array.isArray(m[k])) continue;
    o[k] = [...new Set(m[k].map((n) => Math.floor(Number(n))).filter((n) => n >= 0 && n < max))];
  }
  return o;
}
function cleanLooted(l) {
  const o = { day: '', z: {}, c: {} };
  if (!l || typeof l !== 'object') return o;
  if (typeof l.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(l.day)) o.day = l.day;
  o.z = cleanIdxMap(l.z, LOOT_MAX_IDX);
  o.c = cleanIdxMap(l.c, LOOT_MAX_COIN);
  return o;
}
/** Today's record, emptied first if the day has changed. */
function lootedToday() {
  const s = G.stash, day = lootDay();
  if (!s.looted || s.looted.day !== day) s.looted = { day, z: {}, c: {} };
  if (!s.looted.c) s.looted.c = {};
  return s.looted;
}
/** Indexes of the level's coins already banked today. */
function coinsBankedToday(zoneId) {
  return new Set((zoneId && lootKeyOk(zoneId) && lootedToday().c[zoneId]) || []);
}
/** A level coin was picked up: true if it goes in the purse (the first time today), and remember it. */
function bankCoin(rt, c) {
  if (c.i == null) return true; // the mimic's burst: always pays
  if (c.banked || !rt.zoneId || !lootKeyOk(rt.zoneId) || c.i >= LOOT_MAX_COIN) return !c.banked;
  const L = lootedToday(), list = L.c[rt.zoneId] || (L.c[rt.zoneId] = []);
  if (list.includes(c.i)) return false;
  list.push(c.i);
  return true;
}

function cleanStash(s) {
  const o = emptyStash();
  if (!s || typeof s !== 'object') return o;
  const n = (v) => Math.max(0, Math.min(999999, Math.floor(Number(v) || 0)));
  o.coins = n(s.coins); o.scrap = n(s.scrap); o.smith = Math.min(99, n(s.smith));
  o.looted = cleanLooted(s.looted);
  if (Array.isArray(s.hotbar)) {
    for (let i = 0; i < HOTBAR_SLOTS; i++) {
      const it = s.hotbar[i];
      if (!it || !ITEMS[it.id] || !(Number(it.n) >= 1)) continue;
      const n = Math.floor(Number(it.n)), first = o.hotbar.find((x) => x && x.id === it.id);
      if (first) first.n = Math.min(STACK_MAX, first.n + n); // an older save's second slot of the same item: merged
      else o.hotbar[i] = { id: it.id, n: Math.min(STACK_MAX, n) };
    }
  }
  return o;
}

/** Tell the app (it saves the stash). */
function stashChanged() { emit({ type: 'stash', stash: JSON.parse(JSON.stringify(G.stash)) }); }

function addCoins(n) { G.stash.coins += n; stashChanged(); }

/** The damage a hero attack of `base` damage deals: +25% of base per blacksmith sharpening, plus 1 while a whetstone
 *  is active. Bases are whole numbers, so results are exact quarters. */
function heroDmg(base) {
  const h = G.hero, smith = G.stash ? G.stash.smith : 0;
  return base * (1 + SMITH_PCT * smith) + (h && h.whetT > 0 ? 1 : 0);
}
/** A damage number as shown over a hit: whole numbers as they are, fractions to one decimal (1.25 -> 1.3). */
function dmgLabel(d) { return Number.isInteger(d) ? String(d) : String(Math.round(d * 10) / 10); }

/** Put an item in the hotbar: onto its stack (never a second slot of the same item), else into the first empty slot. */
function hotbarAdd(id) {
  const bar = G.stash.hotbar, have = bar.findIndex((s) => s && s.id === id);
  if (have >= 0) { if (bar[have].n >= STACK_MAX) return -1; bar[have].n++; return have; }
  for (let i = 0; i < HOTBAR_SLOTS; i++) if (!bar[i]) { bar[i] = { id, n: 1 }; return i; }
  return -1;
}
/** '' if the item fits, else why not: 'max' (5 already) or 'full' (no free slot). */
function hotbarNoRoom(id) {
  const bar = G.stash.hotbar, s = bar.find((x) => x && x.id === id);
  if (s) return s.n >= STACK_MAX ? 'max' : '';
  return bar.some((x) => !x) ? '' : 'full';
}

/* ---------------- using items (keys 1-4) ---------------- */
function useItem(slot) {
  const h = G.hero, s = G.stash.hotbar[slot];
  if (!h || h.dead > 0 || G.state !== 'play' || G.lockHero || G.shop) return;
  if (G.fight && G.fight.intro) return;
  if (!s) { Sound.sfx('clink'); return; }
  const cx = h.x + h.w / 2;
  let used = true;
  switch (s.id) {
    case 'potion':
    case 'elixir': {
      if (h.hearts >= h.maxHearts) { showMessage('Your hearts are already full.', 120); used = false; break; }
      const before = h.hearts;
      h.hearts = s.id === 'elixir' ? h.maxHearts : Math.min(h.maxHearts, h.hearts + POTION_HEAL + heroFx().potionPlus); // (Sturdy gear: 57-gear.js)
      Sound.sfx('rest');
      floatText(cx, h.y - 12, '+' + (h.hearts - before) + ' HEART' + (h.hearts - before > 1 ? 'S' : ''), '#ff9aaa');
      for (let i = 0; i < 10; i++) G.particles.push({ x: cx + (Math.random() - 0.5) * 12, y: h.y + 14, vx: 0, vy: -0.6 - Math.random() * 0.6, life: 30, max: 30, c: i % 2 ? '#ff6a7a' : '#ffd0d8', s: 1, g: 0 });
      break;
    }
    case 'tonic': h.speedT = BUFF_LEN.tonic; Sound.sfx('whoosh'); floatText(cx, h.y - 12, 'SWIFT!', '#8af0a0'); break;
    case 'whetstone': h.whetT = BUFF_LEN.whetstone; Sound.sfx('sword'); floatText(cx, h.y - 12, '+1 DAMAGE', '#ffd060'); sparks(cx + h.face * 6, h.y + 6, 8, ['#ffffff', '#ffd060']); break;
    case 'ward': h.wardT = BUFF_LEN.ward; Sound.sfx('block'); floatText(cx, h.y - 12, 'WARDED', '#9ad8ff'); break;
    case 'bomb':
      spawnProj({ friendly: true, kind: 'bomb', x: cx + h.face * 6, y: h.y + 4, w: 7, h: 7, vx: 1.7 * h.face + h.vx * 0.3, vy: -2.3, grav: 0.2, dmg: 4, life: 90 }); // a low lob: lands ~3 tiles out
      Sound.sfx('throw');
      break;
    case 'feather':
      // it works from the death screen, not from the hotbar
      showMessage('The Angel Feather is used when you fall: pick it on the death screen.', 160);
      used = false;
      break;
    default: used = false;
  }
  if (!used) return;
  s.n--;
  if (s.n <= 0) G.stash.hotbar[slot] = null;
  stashChanged();
}

/** Timed buffs from items, ticked with the hero. */
function tickBuffs(h) {
  for (const k of ['speedT', 'whetT', 'wardT']) if (h[k] > 0) h[k]--;
  const cx = h.x + h.w / 2;
  if (h.speedT > 0 && h.onGround && Math.abs(h.vx) > 0.5 && G.t % 4 === 0) G.particles.push({ x: cx - h.face * 5, y: h.y + h.h - 2, vx: -h.face * 0.3, vy: -0.2, life: 14, max: 14, c: '#8af0a0', s: 1, g: 0 });
  if (h.whetT > 0 && G.t % 10 === 0) G.particles.push({ x: cx + h.face * 8, y: h.y + 4 + Math.random() * 6, vx: 0, vy: -0.3, life: 12, max: 12, c: '#ffd060', s: 1, g: 0 });
}

/** A thrown bomb goes off: damage everything in the blast and break enemy shots in it. */
function explodeBomb(x, y, dmg) {
  const box = { x: x - 30, y: y - 26, w: 60, h: 44 }; // catches foes from just in front of the hero to ~5 tiles out
  breakShots(box);
  for (const t of hittables()) {
    if (!rectsOverlap(box, t.box)) continue;
    t.hit(heroDmg(dmg), Math.sign(t.box.x + t.box.w / 2 - x) || 1, 3, true, { fromAbove: false });
  }
  sparks(x, y, 22, ['#ffffff', '#fff0a0', '#ffa030', '#ff5a1a'], 3.2);
  puff(x, y, 12, '#6a6470', 2.6, 1.2);
  for (let i = 0; i < 3; i++) G.particles.push({ ring: true, x, y, vx: 0, vy: 0, r: 4 + i * 6, vr: 1.8, life: 14, max: 14, c: i % 2 ? '#ffd060' : '#ffffff' });
  Sound.sfx('shock'); Sound.sfx('shatter');
  shake(5); hitstop(3);
}

/* ---------------- breakable props ---------------- */
const BREAKABLE_DEF = {
  vase: { w: 10, h: 14, hp: 1 },
  box: { w: 10, h: 9, hp: 1 },
  crate: { w: 14, h: 14, hp: 2 },
  barrel: { w: 12, h: 15, hp: 2 },
};
const BIOME_BREAKABLES = {
  forest: ['crate', 'barrel', 'box'], caves: ['vase', 'crate', 'vase'], desert: ['vase', 'vase', 'box'],
  snow: ['crate', 'box', 'barrel'], swamp: ['barrel', 'vase', 'crate'], sky: ['vase', 'box', 'box'], autumn: ['crate', 'barrel', 'vase'],
  hell: ['box', 'box', 'crate'], // archive boxes
};

/** Scatter breakables on flat ground (its own RNG, so the rest of the layout doesn't change). */
function placeBreakables(geo, seg, leadEnd) {
  geo.breakables = [];
  const H = geo.heights, rng = makeRng(((seg.seed >>> 0) ^ 0xB0C5B0C5) >>> 0);
  const kinds = BIOME_BREAKABLES[seg.biome] || BIOME_BREAKABLES.forest;
  const cps = geo.checkpoints.map((p) => Math.floor(p.x / TILE));
  const foes = geo.enemies.map((e) => Math.floor(e.x / TILE));
  const props = geo.props.map((p) => Math.floor(p.x / TILE));
  const ok = (c) => H[c] && H[c - 1] === H[c] && H[c + 1] === H[c] && !geo.hzCols.has(c) && !geo.hzCols.has(c - 1) && !geo.hzCols.has(c + 1)
    && !cps.some((p) => Math.abs(p - c) < 3) && !foes.some((p) => Math.abs(p - c) < 2) && !props.some((p) => Math.abs(p - c) < 2)
    && (!geo.plat || !geo.plat[(ROWS - H[c] - 1) * geo.len + c]);
  let want = Math.max(4, Math.floor((leadEnd - 14) / 16)), last = 11, tries = 0;
  while (want > 0 && tries++ < 400) {
    const c = last + rng.int(7, 19);
    if (c >= leadEnd - 2) break;
    if (!ok(c)) { last = c - 5; continue; }
    const n = rng.next() < 0.3 ? 2 : 1, y = surfY(H[c]);
    for (let k = 0; k < n; k++) geo.breakables.push({ kind: rng.pick(kinds), x: c * TILE + 8 + (n === 2 ? (k ? 5 : -5) : 0), y });
    last = c; want--;
  }
}

function makeBreakables(geo, zoneId) {
  // the ones broken here today start broken: daily restock
  const gone = new Set((zoneId && lootKeyOk(zoneId) && lootedToday().z[zoneId]) || []);
  return (geo.breakables || []).map((b, i) => { const D = BREAKABLE_DEF[b.kind] || BREAKABLE_DEF.crate; return { i, kind: b.kind, x: b.x, y: b.y, w: D.w, h: D.h, hp: D.hp, dead: gone.has(i), wob: 0, flash: 0, ref: {} }; });
}

/** Hittable entries for the breakables on screen (they join hittables()). */
function breakableHittables(rt) {
  const out = [], camL = G.cam.x - 40, camR = G.cam.x + W + 40;
  for (const b of rt.breakables || []) {
    if (b.dead || b.x < camL || b.x > camR) continue;
    out.push({ ref: b.ref, box: { x: b.x - b.w / 2, y: b.y - b.h, w: b.w, h: b.h }, hit: (d, dir) => hitBreakable(rt, b, d, dir) });
  }
  return out;
}

const BREAK_COLORS = { vase: ['#c8743c', '#8a4a24', '#f0b070'], box: ['#c8a060', '#8a6a3a', '#e8d0a0'], crate: ['#a8743a', '#6a4422', '#d8a868'], barrel: ['#8a5a2a', '#5a3a1a', '#9aa0a8'] };

/** The knight's shield charge smashes every breakable it touches in one go and keeps going (user report 2026-12-19:
 *  a crate takes 2 hits, so the 1-damage charge used to stop dead on it). Returns how many broke. */
function smashBreakables(box, dir) {
  const h = G.hero; let n = 0;
  for (const a of G.activeList) for (const b of a.rt.breakables || []) {
    if (b.dead || h.hitIds.has(b.ref)) continue;
    if (!rectsOverlap(box, { x: b.x - b.w / 2, y: b.y - b.h, w: b.w, h: b.h })) continue;
    h.hitIds.add(b.ref); hitBreakable(a.rt, b, b.hp, dir); n++;
  }
  if (n) { shake(1); hitstop(2); }
  return n;
}

function hitBreakable(rt, b, dmg, dir) {
  b.hp -= Math.max(1, dmg || 1);
  b.wob = 6 * (dir || 1); b.flash = 6;
  if (b.hp > 0) { Sound.sfx('dummy'); return true; }
  b.dead = true;
  // remember it for today (daily restock); the stash event saves it
  if (rt.zoneId && lootKeyOk(rt.zoneId) && b.i < LOOT_MAX_IDX) {
    const L = lootedToday(), list = L.z[rt.zoneId] || (L.z[rt.zoneId] = []);
    if (!list.includes(b.i)) { list.push(b.i); stashChanged(); }
  }
  const cols = BREAK_COLORS[b.kind] || BREAK_COLORS.crate, cy = b.y - b.h / 2;
  for (let i = 0; i < 12; i++) {
    G.particles.push({ x: b.x + (Math.random() - 0.5) * b.w, y: cy + (Math.random() - 0.5) * b.h, vx: (Math.random() - 0.5) * 3 + dir * 0.6, vy: -1.5 - Math.random() * 2, life: 30 + Math.random() * 14, max: 44, c: cols[i % cols.length], s: Math.random() < 0.5 ? 2 : 1, g: 0.18 });
  }
  puff(b.x, b.y - 3, 4, '#d8ccb8', 1.4, 0.4);
  Sound.sfx(b.kind === 'vase' ? 'shatter' : 'crack');
  // roll the drop table
  const kind = rollDrop();
  if (kind) spawnDrop(rt, kind, b.x, cy);
  return true;
}

function rollDrop() {
  const total = DROP_TABLE.reduce((s, e) => s + e[1], 0);
  let r = Math.random() * total;
  for (const [kind, w] of DROP_TABLE) { if ((r -= w) < 0) return kind; }
  return null;
}

/* ---------------- drops (scrap, coins, hearts) ---------------- */
function spawnDrop(rt, kind, x, y) {
  if (!rt.drops) rt.drops = [];
  rt.drops.push({ kind, x, y, vx: (Math.random() - 0.5) * 1.6, vy: -2.6, t: 0, taken: false });
}

function updateDrops(rt) {
  const h = G.hero;
  if (!rt.drops || !rt.drops.length) return;
  const hx = h.x + h.w / 2, hy = h.y + h.h / 2;
  for (const c of rt.drops) {
    if (c.taken) continue;
    c.t++;
    const near = Math.hypot(hx - c.x, hy - c.y) < 56;
    if (c.t > 26 && near && h.dead === 0) {
      // drifts to the hero once it has landed and they're close
      const dx = hx - c.x, dy = hy - c.y, d = Math.hypot(dx, dy) || 1, sp = Math.min(5, 1 + (c.t - 26) * 0.1);
      c.x += (dx / d) * sp; c.y += (dy / d) * sp;
    } else {
      c.vy = Math.min(c.vy + gravityNow(), 4);
      c.x += c.vx;
      if (tileAtPx(c.x, c.y) === 1) { c.x -= c.vx; c.vx = -c.vx * 0.5; }
      c.y += c.vy;
      if (c.vy > 0 && tileAtPx(c.x, c.y + 4) === 1) { c.y = Math.floor((c.y + 4) / TILE) * TILE - 4; c.vy = -c.vy * 0.4; c.vx *= 0.6; }
      if (c.y > WORLD_H + 20) { c.taken = true; continue; }
    }
    if (h.dead === 0 && reaches(hx, hy, c.x, c.y)) collectDrop(c);
  }
  rt.drops = rt.drops.filter((c) => !c.taken);
}

function collectDrop(c) {
  const h = G.hero;
  c.taken = true;
  switch (c.kind) {
    case 'scrap':
      G.stash.scrap++; stashChanged();
      Sound.sfx('clink'); floatText(c.x, c.y - 8, '+1 SCRAP', '#c8d0e0');
      sparks(c.x, c.y, 4, ['#c8d0e0', '#ffffff', '#8a94b0'], 1.1);
      break;
    case 'coin':
      addCoins(1);
      Sound.sfx('coin'); sparks(c.x, c.y, 5, ['#fff4b0', '#f0c040', '#ffffff'], 1.2);
      break;
    case 'heart':
      if (h.hearts < h.maxHearts) { h.hearts = Math.min(h.maxHearts, h.hearts + 1); floatText(c.x, c.y - 8, '+1 HEART', '#ff9aaa'); }
      Sound.sfx('rest'); sparks(c.x, c.y, 5, ['#ff6a7a', '#ffd0d8', '#ffffff'], 1.1);
      break;
    default: break;
  }
}

/* ---------------- drawing ---------------- */
const ECON_SPR = new Map();
function econSprite(key, w, h, draw) {
  let s = ECON_SPR.get(key);
  if (s) return s;
  const c = makeCanvas(w + 2, h + 2);
  draw(painter(ctx2d(c)), 1, 1);
  outlineCanvas(c, '#140c1c');
  s = { c, w: w + 2, h: h + 2 };
  ECON_SPR.set(key, s);
  return s;
}

const VASE_CLAY = { desert: ['#d8945a', '#a0602e', '#f0c088'], caves: ['#8a7a9a', '#5a4a6a', '#b0a0c8'], sky: ['#e0e0f0', '#a0a0c0', '#ffffff'], swamp: ['#6a8a5a', '#44603a', '#9ab888'], snow: ['#9ab0d0', '#6a80a0', '#d0e0f0'] };

function breakableSprite(kind, biome) {
  const D = BREAKABLE_DEF[kind] || BREAKABLE_DEF.crate;
  return econSprite('brk|' + kind + '|' + biome, D.w, D.h, (d, x, y) => {
    const w = D.w, h = D.h;
    if (kind === 'vase') {
      const [c, cd, cl] = VASE_CLAY[biome] || ['#c8743c', '#8a4a24', '#f0b070'];
      d.r(x + 3, y, 4, 2, cd); d.r(x + 2, y, 6, 1, c);
      d.r(x + 1, y + 2, 8, 2, c); d.r(x, y + 4, 10, 7, c); d.r(x + 1, y + 11, 8, 2, c); d.r(x + 2, y + 13, 6, 1, cd);
      d.r(x, y + 4, 2, 7, cd); d.r(x + 7, y + 5, 1, 4, cl);
      d.r(x, y + 7, 10, 1, cd); d.r(x + 2, y + 6, 1, 1, cl); d.r(x + 5, y + 6, 1, 1, cl);
    } else if (kind === 'box') {
      d.r(x, y, w, h, '#c8a060'); d.r(x, y, w, 1, '#e8d0a0'); d.r(x, y + h - 1, w, 1, '#8a6a3a'); d.r(x, y, 1, h, '#a8844a');
      d.r(x + 4, y, 2, h, '#e0c890'); d.r(x + 2, y + 3, 6, 1, '#8a6a3a');
    } else if (kind === 'crate') {
      const snow = biome === 'snow';
      d.r(x, y, w, h, '#a8743a'); d.r(x, y, w, 2, '#6a4422'); d.r(x, y + h - 2, w, 2, '#6a4422'); d.r(x, y, 2, h, '#6a4422'); d.r(x + w - 2, y, 2, h, '#6a4422');
      for (let i = 0; i < w - 4; i++) { d.p(x + 2 + i, y + 2 + Math.round((i * (h - 5)) / (w - 5)), '#6a4422'); d.p(x + w - 3 - i, y + 2 + Math.round((i * (h - 5)) / (w - 5)), '#7a5028'); }
      d.r(x + 2, y + 2, w - 4, 1, '#d8a868');
      if (snow) { d.r(x, y - 1, w, 2, '#f0f8ff'); d.r(x + 2, y + 1, 3, 1, '#f0f8ff'); }
    } else {
      // barrel
      d.r(x + 1, y, w - 2, h, '#8a5a2a'); d.r(x, y + 2, w, h - 4, '#8a5a2a');
      d.r(x + 3, y + 1, 1, h - 2, '#6a4422'); d.r(x + 7, y + 1, 1, h - 2, '#6a4422'); d.r(x + 9, y + 2, 1, h - 4, '#a87440');
      d.r(x, y + 2, w, 2, '#9aa0a8'); d.r(x, y + h - 4, w, 2, '#9aa0a8'); d.r(x, y + 2, w, 1, '#c8d0d8');
      d.r(x + 1, y, w - 2, 1, '#5a3a1a');
    }
  });
}

/** A twinkle on a breakable every ~2 s, at a different spot each time, so it reads as something to smash
 *  (user request 2026-12-18). Each one has its own timing, so they don't all flash together. */
const TWINKLE_EVERY = 130, TWINKLE_LEN = 18;
function drawTwinkle(g, b, x, y) {
  const t = G.t + Math.floor(b.x * 3), ph = t % TWINKLE_EVERY;
  if (ph >= TWINKLE_LEN) return;
  const n = Math.floor(t / TWINKLE_EVERY), d = painter(g), c = '#fff4b0';
  const sx = x - Math.floor(b.w / 2) + 2 + ((n * 7 + b.i * 5) % Math.max(1, b.w - 4));
  const sy = y - b.h + 2 + ((n * 3 + b.i) % Math.max(1, Math.floor(b.h / 2)));
  d.p(sx, sy, '#ffffff');
  if (ph >= 4 && ph < 14) { d.p(sx - 1, sy, c); d.p(sx + 1, sy, c); d.p(sx, sy - 1, c); d.p(sx, sy + 1, c); }
  if (ph >= 7 && ph < 11) { g.globalAlpha = 0.6; d.p(sx - 2, sy, c); d.p(sx + 2, sy, c); d.p(sx, sy - 2, c); d.p(sx, sy + 2, c); g.globalAlpha = 1; }
}

/** A low pile of shards where a breakable stood (it restocks tomorrow). */
function drawDebris(g, b, x, y) {
  const c = BREAK_COLORS[b.kind] || BREAK_COLORS.crate, d = painter(g), half = Math.floor(b.w / 2);
  for (let i = 0; i < 8; i++) {
    const s = (Math.floor(b.x) * 7 + i * 13) % 17, px = x - half + ((s * 5 + i * 3) % b.w), ph = 1 + (s % 2);
    d.r(px, y - ph + 1, i % 3 === 0 ? 2 : 1, ph, c[i % c.length]);
  }
}

function drawBreakables(g, rt, cx, cy, biome) {
  for (const b of rt.breakables || []) {
    const x = Math.round(b.x - cx), y = Math.round(b.y - cy);
    if (x < -20 || x > W + 20) continue;
    if (b.dead) { drawDebris(g, b, x, y); continue; }
    if (b.wob) b.wob *= 0.8;
    const s = breakableSprite(b.kind, biome);
    const ox = Math.round(Math.sin(G.t * 1.3) * Math.abs(b.wob) * 0.3);
    g.drawImage(s.c, x - Math.floor(s.w / 2) + ox, y - s.h + 1);
    if (b.flash > 0) { b.flash--; g.globalAlpha = 0.5; g.fillStyle = '#ffffff'; g.fillRect(x - b.w / 2 + ox, y - b.h, b.w, b.h); g.globalAlpha = 1; }
    else drawTwinkle(g, b, x + ox, y);
  }
}

function scrapIcon() {
  return econSprite('scrap', 7, 7, (d, x, y) => {
    d.r(x + 2, y, 3, 7, '#9aa4b8'); d.r(x, y + 2, 7, 3, '#9aa4b8'); d.r(x + 1, y + 1, 5, 5, '#9aa4b8');
    d.r(x + 3, y + 3, 1, 1, '#3a3448'); d.r(x + 2, y + 1, 2, 1, '#e0e6f0'); d.r(x + 1, y + 2, 1, 2, '#e0e6f0');
  });
}
function purseIcon() {
  return econSprite('purse', 7, 7, (d, x, y) => {
    d.r(x + 2, y, 3, 1, '#f0c040'); d.r(x + 1, y + 1, 5, 1, '#6a4422');
    d.r(x, y + 2, 7, 5, '#a8743a'); d.r(x + 1, y + 2, 2, 2, '#d8a868'); d.r(x + 3, y + 4, 1, 1, '#f0c040');
  });
}

function drawDrops(g, rt, cx, cy) {
  for (const c of rt.drops || []) {
    if (c.taken) continue;
    const x = Math.round(c.x - cx), y = Math.round(c.y - cy + (c.t > 26 ? Math.sin((G.t + c.x) * 0.1) : 0));
    if (x < -10 || x > W + 10) continue;
    if (c.kind === 'coin') g.drawImage(Spr.coin[Math.floor(G.t / 6) % 4].r, x - 4, y - 4);
    else if (c.kind === 'heart') g.drawImage(Spr.heart[0].r, x - 4, y - 4);
    else { const s = scrapIcon(); g.drawImage(s.c, x - 4, y - 4); if (G.t % 30 < 3) painter(g).p(x - 1, y - 3, '#ffffff'); }
  }
}

/** 10x10 item icons for the hotbar and the merchant. */
function itemIcon(id) {
  return econSprite('item|' + id, 8, 9, (d, x, y) => {
    const flask = (c, cl) => {
      d.r(x + 3, y, 2, 1, '#c8a060'); d.r(x + 3, y + 1, 2, 2, '#c8d0e0');
      d.r(x + 1, y + 3, 6, 6, c); d.r(x + 2, y + 2, 4, 1, c); d.r(x + 2, y + 4, 1, 2, cl); d.r(x + 1, y + 8, 6, 1, shade(c, -0.3));
    };
    switch (id) {
      case 'potion': flask('#e83a4a', '#ff9aaa'); break;
      case 'elixir': flask('#f0c040', '#fff4b0'); d.p(x + 5, y + 5, '#ffffff'); break;
      case 'tonic': flask('#3ac86a', '#a0f0b8'); break;
      case 'whetstone': d.r(x, y + 3, 8, 4, '#7a8090'); d.r(x + 1, y + 2, 6, 1, '#9aa0b0'); d.r(x + 1, y + 4, 5, 1, '#d8e0f0'); d.r(x, y + 7, 8, 1, '#4a5060'); break;
      case 'ward': d.r(x + 1, y, 6, 6, '#4a8ad8'); d.r(x, y + 1, 8, 4, '#4a8ad8'); d.r(x + 2, y + 6, 4, 2, '#4a8ad8'); d.r(x + 3, y + 8, 2, 1, '#4a8ad8'); d.r(x + 3, y + 1, 2, 5, '#c8e0ff'); d.r(x + 2, y + 2, 4, 2, '#c8e0ff'); break;
      case 'bomb': d.disk(x + 4, y + 5, 3, '#2a2a3a'); d.r(x + 2, y + 3, 2, 1, '#6a6a80'); d.r(x + 5, y, 1, 2, '#c8a060'); d.p(x + 6, y, '#ffd060'); d.p(x + 7, y, '#ff6a2a'); break;
      case 'feather':
        // a white feather leaning right, with a gold quill
        for (let i = 0; i < 7; i++) { const cx = x + 1 + Math.round(i * 0.8); d.r(cx, y + 7 - i, 3, 1, i % 2 ? '#ffffff' : '#e8f0ff'); }
        d.r(x + 2, y + 2, 2, 1, '#ffffff'); d.r(x + 5, y, 2, 1, '#ffffff');
        for (let i = 0; i < 6; i++) d.p(x + 2 + Math.round(i * 0.8), y + 7 - i, '#c8d0e8');
        d.r(x, y + 8, 2, 1, '#f0c040'); d.p(x + 1, y + 7, '#f0c040');
        break;
      default: d.r(x, y, 8, 9, '#ff00ff');
    }
  });
}

/** The 1-4 hotbar along the bottom-left, with item counts; timed buffs show above it. */
function drawHotbar(g) {
  const h = G.hero;
  if (!h) return;
  const d = painter(g), y = H - 17;
  for (let i = 0; i < HOTBAR_SLOTS; i++) {
    const x = 4 + i * 14, s = G.stash.hotbar[i];
    d.r(x, y, 13, 13, '#140c1c'); d.r(x + 1, y + 1, 11, 11, s ? '#2a2440' : '#1e1a2c');
    if (s) {
      const ic = itemIcon(s.id);
      g.drawImage(ic.c, x + 1, y + 1);
      if (s.n > 1) drawText(g, String(s.n), x + 12, y + 7, '#ffffff', { align: 'right', outline: '#140c1c' });
    }
    drawText(g, String(i + 1), x + 2, y - 1, s ? '#c8b8e0' : '#5a5470', { outline: '#140c1c' });
  }
  // active buffs
  let bx = 4;
  for (const [k, id] of [['speedT', 'tonic'], ['whetT', 'whetstone'], ['wardT', 'ward']]) {
    if (!(h[k] > 0)) continue;
    const ic = itemIcon(id);
    g.drawImage(ic.c, bx, y - 15);
    drawRing(g, bx + 5, y - 10, 7, h[k] / BUFF_LEN[id], '#fff0a0');
    bx += 14;
  }
}

/** Wallet and scrap, top right under the hero's name (also shown in towns). */
function drawPurse(g) {
  const right = W - 5, y = 24;
  const sc = String(G.stash.scrap), co = String(G.stash.coins);
  const sw = textWidth(sc, 'small'), cw = textWidth(co, 'small');
  drawText(g, sc, right, y, '#d8e0f0', { align: 'right', outline: '#140c1c' });
  g.drawImage(scrapIcon().c, right - sw - 10, y - 1);
  const x2 = right - sw - 16;
  drawText(g, co, x2, y, '#fff4b0', { align: 'right', outline: '#140c1c' });
  g.drawImage(purseIcon().c, x2 - cw - 10, y - 1);
}

/** The hero's ward bubble and whetstone glint, drawn over the hero. */
function drawBuffFx(g, h, x, y) {
  if (h.wardT > 0 && (h.wardT > 60 || G.t % 8 < 5)) {
    g.strokeStyle = 'rgba(150,210,255,0.75)'; g.lineWidth = 1;
    g.beginPath(); g.ellipse(x + 16.5, y + 21.5, 13, 15, 0, 0, Math.PI * 2); g.stroke();
    g.fillStyle = 'rgba(150,210,255,0.12)'; g.fill();
  }
}

/** A small health bar over a hurt enemy (health grows with the level, so show how much is left). */
function drawEnemyHp(g, e, ox, oy) {
  if (e.dead || e.hp >= e.maxHp || e.maxHp <= 1 || e.hp <= 0) return;
  if ((e.type === 'ghost' || e.type === 'warlock') && e.alpha < 0.6) return;
  const x = Math.round(e.x + e.w / 2 - ox) - 7, y = Math.round(e.y - oy) - 6;
  if (x < -20 || x > W + 20) return;
  const d = painter(g), w = 14, f = Math.max(1, Math.round((w * e.hp) / e.maxHp));
  d.r(x - 1, y - 1, w + 2, 4, '#140c1c'); d.r(x, y, w, 2, '#4a2030'); d.r(x, y, f, 2, e.elite ? '#ffb040' : '#e83a5a');
}

/**
 * Name tags (user request 2026-12-19: "the enemies are not recognizable as what they are"): the first time each kind
 * of enemy comes on screen in a level, its name floats over it for a few seconds ("ATS SLIME", "SENIOR UNPAID INTERN
 * IMP"). The Job Scam Mimic is named only once it springs, so the chest still fools you. G.tagSeen resets per level.
 */
const ENEMY_TAG_T = 180;
/** Start an enemy's tag if this is the first of its kind on screen in this level. */
function startEnemyTag(e, ox, oy) {
  if (e.dead || e.tagAt) return;
  const sx = e.x + e.w / 2 - ox;
  if (sx < 8 || sx > W - 8 || e.y - oy < 0 || e.y - oy > H) return;
  if ((e.type === 'ghost' || e.type === 'warlock') && e.alpha < 0.6) return;
  if (e.type === 'mimic' && (e.state === 'closed' || e.state === 'idle')) return;
  const seen = G.tagSeen || (G.tagSeen = new Set()), key = e.type + (e.elite ? '+' : '');
  if (seen.has(key)) return;
  seen.add(key); e.tagAt = G.t;
}
/** Draw every tag showing, each over its enemy; one that would overlap a tag already placed moves up until clear. */
function drawEnemyTags(g, enemies, ox, oy) {
  const placed = [];
  for (const e of enemies) {
    startEnemyTag(e, ox, oy);
    if (e.dead || !e.tagAt) continue;
    const age = G.t - e.tagAt;
    if (age > ENEMY_TAG_T) continue;
    const a = clamp(Math.min(age / 8, (ENEMY_TAG_T - age) / 30), 0, 1);
    if (a <= 0) continue;
    const text = enemyTitle(e.type, e.elite).toUpperCase(), w = textWidth(text, 'small') + 4;
    const x = Math.round(e.x + e.w / 2 - ox);
    let y = Math.round(e.y - oy) - (e.stunT > 0 ? 24 : 15); // above the stun stars (drawStunStars) while stunned
    for (let k = 0; k < 6 && placed.some((p) => Math.abs(p.x - x) < (p.w + w) / 2 && Math.abs(p.y - y) < 8); k++) {
      y = Math.min(...placed.filter((p) => Math.abs(p.x - x) < (p.w + w) / 2 && Math.abs(p.y - y) < 8).map((p) => p.y)) - 8;
    }
    placed.push({ x, y, w });
    g.globalAlpha = a;
    drawText(g, text, x, y, e.elite ? '#ffd890' : '#ffffff', { align: 'center', outline: '#140c1c' });
  }
  g.globalAlpha = 1;
}

// ---------------------------------------------------------------- 60-world.js
/* ==========================================================================
 * 60-world.js \u2014 engine state, the zone list (G.segs), playing ONE level at a
 * time (SPEC 7.2), tile queries, fights, clears and interactions.
 * The World Map lives in 65-map.js, the LEVEL COMPLETE screen in 75-results.js.
 * ======================================================================== */

const G = {
  canvas: null, ctx: null, buf: null, bctx: null, onEvent: null, mounted: false,
  zones: [], segs: [], worldSet: false, cache: new Map(), localCleared: new Set(), localStars: new Set(),
  level: null, entry: null, world: null, map: null, results: null, pendingUnlock: null,
  heroInfo: { name: 'Hero', cls: 'knight', level: 1 }, hero: null,
  cam: { x: 0, y: WORLD_H - H, shake: 0, look: 0 },
  t: 0, hitstop: 0, particles: [], projectiles: [], ambient: [], rain: [],
  state: 'title', armed: false, started: false, paused: false, autoPaused: false, focused: false,
  message: null, card: null, bossCard: null, fade: null,
  events: [], run: null, fight: null, checkpoint: null,
  windows: [], // the page's windows while they are up, the top one last (78-window.js)
  gear: null, gearPick: null, // the campaign's gear (57-gear.js), and its picker while open
  levelHearts: 0, // the campaign's hearts from hero levels 3, 5 and 7 (JQGame.setLevelHearts; works with gear off)
  mods: { night: false, rain: false, wind: false, movers: false, lowgrav: false },
  spell: null, ripple: null, bossRefill: null, lockHero: false,
  windPush: 0, fx: { night: 0, rain: 0, wind: 0, cave: 0, spell: 0 }, lightning: 0,
  bg: { cur: 'forest', prev: null, mix: 1 },
  interactTarget: null, hitList: null, activeList: null, gateCooldown: 0, god: false,
  stash: emptyStash(), shop: null, towns: [], curBoss: null,
};

function emit(evt) { G.events.push(evt); }
function flushEvents() {
  if (!G.events.length) return;
  const list = G.events; G.events = [];
  for (const e of list) {
    if (typeof G.onEvent === 'function') { try { G.onEvent(e); } catch (err) { console.error('[JQGame] onEvent handler threw', err); } }
  }
}

function showMessage(text, frames) { if (!SCREEN.tips && String(text).startsWith('Tip:')) return; G.message = { text: String(text), t: 0, len: frames || 220 }; }

function zoneIsCleared(seg) { return !!(seg && seg.zone && (seg.zone.cleared || G.localCleared.has(seg.zone.id))); }
function zoneHasStar(seg) { return !!(seg && seg.zone && (seg.zone.challengeMet || G.localStars.has(seg.zone.id))); }

/* ---------------- the zone list ---------------- */
/** Turn the app's zones into level descriptors (each level starts at x = 0). */
function buildSegs(zones) {
  const segs = [];
  const planned = [];
  zones.forEach((z, i) => {
    const ms = MILESTONES.includes(z.milestone) ? z.milestone : 'applied';
    let biome = BIOMES[z.biome] ? z.biome : null;
    let seed = Number.isFinite(Number(z.seed)) && Number(z.seed) !== 0 ? Number(z.seed) >>> 0 : null;
    let modifiers = Array.isArray(z.modifiers) ? z.modifiers.filter((m) => MODIFIER_IDS.includes(m)) : null;
    let boss = z.boss || null;
    const seq = Number.isFinite(Number(z.seq)) ? Math.max(0, Math.floor(Number(z.seq))) : i;
    if (!biome || seed == null || !modifiers) {
      // tolerate zones that were saved without a plan
      const p = planZoneImpl({ milestone: ms, round: z.round, company: z.company, seq, seed: seed == null ? undefined : seed, prevZones: planned });
      biome = biome || p.biome; seed = seed == null ? p.seed : seed; modifiers = modifiers || p.modifiers; boss = boss || p.boss;
    }
    if (ms === 'interview' && !BOSS_INFO[boss]) boss = bossForRound(z.round);
    if (ms === 'response') boss = 'ghost';
    if (ms !== 'interview' && ms !== 'response') boss = null;
    planned.push({ biome, seq, modifiers, challenge: z.challenge });
    const map = z.map && Array.isArray(z.map.chunks) ? z.map : null; // a level drawn by hand (41-maps.js)
    const len = map ? readMap(map).len : zoneLengthFor(ms, seed);
    const company = String(z.company || 'Unknown Guild');
    const round = Math.max(1, Math.floor(Number(z.round) || 1));
    const mods = new Set(modifiers);
    if (ms === 'offer') mods.delete('night'); // the Golden Castle is never dark (user request 2026-12-18)
    const force = window.JQ_DEV && z.devExtras && typeof z.devExtras === 'object' ? z.devExtras : undefined;
    segs.push({
      kind: 'zone', zone: z, idx: i, x0: 0, len, map, biome, milestone: ms, seed, mods, boss, round, company, seq,
      // `title` is a host's own level name (the standalone campaign's basements of unemployment hell, 2026-12-19);
      // the job tool doesn't set it, so its levels keep the engine's names
      color: bannerColor(company), title: typeof z.title === 'string' && z.title.trim() ? z.title.trim().slice(0, 40) : zoneTitle(ms, biome, seed, boss),
      // the par is worked out from the level's current length, not the one saved when the level was made (saved
      // pars predate the 2x level length)
      challenge: z.challenge && z.challenge.type ? (z.challenge.type === 'speed' ? { ...z.challenge, par: parFor(ms, len) } : z.challenge) : { type: 'nodamage' },
      extras: map ? { hazards: mapHazards(map), foes: [], elite: 0, warlocks: 0, hazardCount: 0 } : planExtras(ms, biome, seed, seq, round, mods, force),
      key: 'z|' + z.id + '|' + seed + '|' + ms + '|' + boss + '|' + (force ? JSON.stringify(force) : '') + (map ? '|map' : ''),
    });
  });
  return segs;
}

function segById(id) { return G.segs.find((s) => s.zone.id === id) || (G.towns || []).find((s) => s.zone.id === id) || null; }

/* ---------------- level geometry + runtime ---------------- */
function getEntry(seg) {
  let e = G.cache.get(seg.key);
  if (e) { e.seg = seg; return e; }
  const geo = generateGeo(seg);
  e = { seg, geo, rt: null };
  e.rt = makeRuntime(seg, geo);
  G.cache.set(seg.key, e);
  return e;
}

function makeRuntime(seg, geo) {
  const banked = coinsBankedToday(seg.zone && seg.zone.id); // coins already in the purse today (daily, 58-economy.js)
  const rt = {
    enemies: geo.enemies.map((d) => Object.assign(makeEnemy(d, 0), { def: d })), // def: respawnFoesPast
    coins: geo.coins.map((c, i) => ({ x: c.x, y: c.y, taken: false, i, banked: banked.has(i) })),
    movers: geo.movers.map((m) => ({ bx: m.x, by: m.y, x: m.x, y: m.y, w: m.w, h: 8, axis: m.axis, range: m.range, speed: m.speed, phase: m.phase, dx: 0, dy: 0 })),
    props: geo.props.map((p) => Object.assign({}, p, { on: false, t: 0, ref: {} })),
    torches: geo.torches.map((t) => ({ x: t.x, y: t.y })),
    walls: new Set(), boss: null, objectiveDone: false, forge: null, crown: null, warned: false,
    crumbleIdx: new Set(),
  };
  rt.zoneId = seg.zone && seg.zone.id;
  rt.breakables = makeBreakables(geo, rt.zoneId); rt.drops = []; rt.npcs = makeTownNpcs(geo);
  rt.dummies = rt.props.filter((p) => p.type === 'dummy').map((p) => makeDummy(p.x, p.y));
  makeHazards(geo, rt, 0);
  for (const z of geo.hazards || []) if (z.type === 'crumble') for (let c = z.c0; c < z.c0 + z.n; c++) rt.crumbleIdx.add(z.row * geo.len + c);
  if (geo.arena) {
    rt.arena = { ax0: (geo.arena.wallL + 1) * TILE, ax1: geo.arena.wallR * TILE, floorY: geo.arena.floorY, wallL: geo.arena.wallL, wallR: geo.arena.wallR };
    rt.boss = makeBoss(seg.boss, rt.arena, seg.round);
  }
  if (geo.hunt) {
    rt.arena = { ax0: null, ax1: null, floorY: WORLD_H, spotX: geo.hunt.x, spotY: geo.hunt.y, hx0: geo.hunt.x0, hx1: geo.hunt.x1 }; // (hx0, hx1: its clearing; no walls)
    rt.boss = makeBoss('ghost', rt.arena, 1);
  }
  return rt;
}

/** Keep the boss's remaining HP but put it back at its start (the hero left the arena alive). */
function resetBossKeepHp(rt) {
  const old = rt.boss;
  if (!old || old.dead) return;
  const b = makeBoss(old.id, rt.arena, old.round);
  if (old.heads) b.heads.forEach((hd, i) => { hd.hp = old.heads[i].hp; hd.alive = old.heads[i].alive; if (!hd.alive) hd.state = 'dead'; });
  b.hp = old.hp;
  if (b.id === 'ghost') { b.state = 'hidden'; b.alpha = 0; }
  rt.boss = b;
  rt.enemies = rt.enemies.filter((e) => !e.summoned);
}

/**
 * Back at a checkpoint after a death (user request 2026-12-19: "respawning at last checkpoint should also respawn
 * enemies past the checkpoint"): every enemy placed past x is back, fresh, where it started; those placed before it
 * stay as they are (dead or alive). Anything summoned goes.
 */
function respawnFoesPast(entry, x, y) {
  if (!entry || !entry.rt) return;
  const had = new Map(entry.rt.enemies.filter((e) => e.def).map((e) => [e.def, e]));
  entry.rt.enemies = entry.geo.enemies.map((d) => ((entry.geo.map ? d.y > y + 40 : d.x <= x) && had.has(d) ? had.get(d) : Object.assign(makeEnemy(d, 0), { def: d })));
}

/** The hero died in the fight (SPEC 7.10): a fresh boss at full health in its starting state. */
function resetBossFull(rt) {
  const old = rt.boss;
  if (!old || old.dead) return;
  rt.boss = makeBoss(old.id, rt.arena, old.round); // phase 1, every Hydra head back, the ghost hidden again
  rt.enemies = rt.enemies.filter((e) => !e.summoned);
}

/* ---------------- tile queries ---------------- */
function tileAtPx(px, py) {
  const entry = G.entry;
  if (!entry) return 0;
  const geo = entry.geo;
  if (px < 0 || px >= geo.len * TILE) return 1;
  if (py >= WORLD_H) return 0;
  const c = Math.floor(px / TILE);
  const ty = Math.max(0, Math.floor(py / TILE));
  if (entry.rt.walls.size && entry.rt.walls.has(c)) return 1;
  const hh = geo.heights[c];
  if (hh && ty >= ROWS - hh) return 1;
  if (entry.rt.gateShut && c === geo.gate.c && ty >= geo.gate.r0 && ty <= geo.gate.r1) return 1; // (77-scene.js)
  // (plat: 1 a thin shelf, 3 a solid block of a drawn map)
  if (py >= 0) { const i = ty * geo.len + c, p = geo.plat[i]; if (p === 3) return 1; if (p && !entry.rt.platOff.has(i)) return 2; }
  return 0;
}

/** Top of the solid ground in the column under x (px), or null over a pit. */
function groundYAt(x) {
  const entry = G.entry;
  if (!entry) return null;
  const c = Math.floor(x / TILE);
  if (c < 0 || c >= entry.geo.len) return null;
  if (entry.geo.map) { // floors above floors: the first one under the hero
    for (let r = Math.max(0, Math.floor((G.hero ? G.hero.y : 0) / TILE)); r < ROWS; r++) if (tileAtPx(x, r * TILE + 1)) return r * TILE;
    return null;
  }
  const hh = entry.geo.heights[c];
  return hh ? surfY(hh) : null;
}

function activeEntries() { return G.entry ? [G.entry] : []; }

function activeMovers() { return G.entry ? G.entry.rt.movers : []; }

/* A practice dummy takes a hit as a foe does (user 2026-12-23: "training dummies don't show back stabs or arrow bursts"):
 * dm.foe is what the hero's moves see, so the ranger's arrows stick and burst, the wizard's frost freezes and shatters,
 * stuns circle, and the rogue's stab in its back shows red. It never moves, dies, or turns: it looks left, the way the
 * hero comes from, so the rogue has to get past it (its dash, a jump) for the back, which has the target on it. */
function makeDummy(x, y) {
  const dm = { x, y, wob: 0, hits: 0, ref: {} };
  dm.foe = { type: 'dummy', dummy: dm, x: x - 6, y: y - 24, w: 12, h: 24, vx: 0, vy: 0, face: -1, hp: 1e9, maxHp: 1e9, elite: false, dead: false, stunT: 0, t: 0, flash: 0 };
  return dm;
}
function dummyHit(dm, dmg, dir, info) {
  const e = dm.foe;
  dm.wob = 16 * (dir || 1); dm.hits++; e.hp -= dmg; e.flash = 8;
  if (info.stun) stunEnemy(e, info.stun);
  floatText(dm.x, dm.y - 30, dmg, info.back ? '#ff4a4a' : info.burst ? '#ffe070' : info.zap ? '#d8b8ff' : '#fff0a0', info.big);
  Sound.sfx('dummy'); puff(dm.x, dm.y - 14, 3, '#e0c880', 1.5, 1);
  return true;
}
function dummyStep(dm) {
  const e = dm.foe;
  dm.wob *= 0.88; e.t++;
  if (e.stunT > 0) e.stunT--;
  if (e.quills && e.quills.length && G.t - e.quillT > QUILL_LIFE) e.quills = [];
}

function hittables() {
  if (G.hitList) return G.hitList;
  const out = [];
  const camL = G.cam.x - 40, camR = G.cam.x + W + 40;
  const entry = G.entry;
  if (entry) {
    for (const e of entry.rt.enemies) {
      if (e.dead || e.x + e.w < camL || e.x > camR) continue;
      // face: which way the enemy looks (the rogue's backstab and hit and run read it)
      out.push({ ref: e.ref, box: e, enemy: e, face: e.face || 0, hit: (d, dir, kb, heavy, info) => enemyHit(e, d, dir, kb, heavy, info) });
    }
    for (const dm of entry.rt.dummies) {
      const e = dm.foe;
      out.push({ ref: dm.ref, box: e, enemy: e, face: e.face, hit: (d, dir, kb, heavy, info) => enemyHit(e, d, dir, kb, heavy, info) });
    }
    out.push(...hazardHittables(entry.rt));
    out.push(...breakableHittables(entry.rt));
  }
  if (G.fight && G.fight.boss) out.push(...bossHittables(G.fight.boss));
  G.hitList = out;
  return out;
}

/* ---------------- entering / leaving a level ---------------- */
function levelCardFor(seg) {
  if (isTown(seg)) {
    const T = seg.town;
    return { t: 0, len: 220, top: 'REST STOP \u00b7 ' + TOWN_KIND_NAME[T.kind].toUpperCase(), title: T.name, sub: 'Sharpen at the smith, stock up at the merchant', goal: 'Walk east to leave', mods: '', color: '#c8a060', cleared: false };
  }
  const ch = seg.challenge || {};
  const goal = ch.type === 'nodamage' ? 'Challenge: take no damage' : ch.type === 'allcoins' ? 'Challenge: collect every coin' : ch.type === 'speed' ? 'Challenge: beat par ' + fmtTime(ch.par || 60) : '';
  const what = { applied: seg.biome === 'hell' ? 'Climb the stairs' : 'Reach the exit', response: 'Hunt the Ghosting Ghost', interview: 'Defeat the boss: ' + ((BOSS_INFO[seg.boss] || {}).name || ''), offer: 'Claim the crown', rejected: 'Forge your armour at the anvil' }[seg.milestone];
  const mods = [...seg.mods].map((m) => (MOD_INFO[m] || {}).name || m);
  return { t: 0, len: 260, top: seg.company, title: seg.title, sub: what, goal, mods: mods.join(' \u00b7 '), color: seg.color, cleared: zoneIsCleared(seg) };
}

function enterLevel(seg) {
  if (!seg) return;
  if (G.level) exitLevel('map', true);
  G.results = null; G.training = null; // (a new level is never the dev harness's training room)
  if (G.death) closeDeath();
  G.cache.clear();
  G.level = seg;
  G.world = { segs: [seg], totalT: seg.len, totalPx: seg.len * TILE };
  setWorldRows(seg.map ? readMap(seg.map).rows : 0);
  G.entry = getEntry(seg);
  const entry = G.entry;
  G.run = { seg, zoneId: seg.zone.id, frames: 0, coins: 0, coinsTotal: entry.rt.coins.length, damage: 0, cleared: false };
  const sp = entry.geo.checkpoints.find((k) => k.kind === 'start') || { x: 2 * TILE + 8, y: surfY(3) };
  G.hero = makeHero(G.heroInfo.cls, sp.x + 14, sp.y); // hearts start full in every level
  G.hero.safe = { x: sp.x + 14, y: sp.y };
  G.checkpoint = { x: sp.x, y: sp.y };
  G.cam.x = clamp(G.hero.x - W / 2, 0, G.world.totalPx - W);
  G.cam.y = seg.map ? clamp(G.hero.y + G.hero.h - 122, 0, WORLD_H - H) : WORLD_H - H; G.cam.shake = 0; G.cam.look = 0;
  G.particles = []; G.projectiles = []; G.ambient = []; G.rain = [];
  G.fight = null; G.spell = null; G.ripple = null; G.bossRefill = null; G.lockHero = false;
  Sound.setWarp(false);
  G.message = null; G.bossCard = null; G.hitstop = 0; G.windPush = 0; G.lightning = 0;
  for (const k of MODIFIER_IDS) G.mods[k] = seg.mods.has(k);
  G.fx.night = G.mods.night ? 1 : 0; G.fx.rain = G.mods.rain ? 1 : 0; G.fx.cave = biomeGloom(seg); G.fx.spell = 0;
  G.tagSeen = new Set(); // enemy name tags show once per kind per level (58-economy.js)
  G.shop = null;
  G.bg = { cur: seg.biome, prev: null, mix: 1 };
  G.state = 'play'; G.paused = false; G.autoPaused = false;
  G.fade = { t: 0, len: 36, color: '#000000', peak: 0 };
  G.card = levelCardFor(seg);
  if (isTown(seg)) {
    Sound.sfx('menuSelect');
    emit({ type: 'townEntered', townId: seg.zone.id, name: seg.town.name, kind: seg.town.kind });
    return;
  }
  if (seg.map && seg.zone.intro) startIntro(seg, seg.zone.intro); // (the campaign's opening: 77-scene.js)
  if (seg.mods.has('lowgrav')) showMessage(MOD_INFO.lowgrav.line, 260);
  else if (G.entry.geo.stacks && seg.seq <= 3) showMessage('Tip: Down + Jump drops you through a thin platform.', 220);
  // the rogue's throw (held attack since 2026-12-22, aimed up with Up), once a session: nothing on screen would tell you
  else if (G.hero && G.hero.cls === 'rogue' && !G.tipRogueUp) { G.tipRogueUp = true; showMessage('Tip: hold X and let go to throw your dagger. Hold Up too to throw it up.', 240); }
  Sound.sfx('menuSelect');
  emit({ type: 'zoneEntered', zoneId: seg.zone.id });
}

/** Leave the current level (if any). quiet = no map follows (playZone into another level). */
function exitLevel(reason, quiet) {
  if (!G.level) return null;
  const id = G.level.zone.id;
  G.training = null;
  if (G.fight) endFight(false);
  if (G.spell) endSpell(false);
  setWorldRows(0); G.scene = null;
  G.level = null; G.entry = null; G.run = null; G.fight = null; G.lockHero = false;
  G.spell = null; G.ripple = null; G.bossRefill = null; G.interactTarget = null; G.hitList = null; G.shop = null;
  if (G.death) closeDeath();
  G.cache.clear();
  emit({ type: 'levelExited', zoneId: id, reason: reason === 'complete' ? 'complete' : 'map' });
  void quiet;
  return id;
}

/* ---------------- fights ---------------- */
/**
 * Start a boss fight. Keep bosses open with a short cinematic (user request 2026-12-18): the hero walks in on
 * its own, the gate slams shut, the boss roars and the screen shakes, then FIGHT! The hero can't be hurt and
 * has no control until then. About 4.3 s the first time in a visit, 3 s on a retry after a death.
 */
function startFight(seg, entry) {
  const b = entry.rt.boss;
  if (!b || b.dead) return;
  G.fight = { seg, entry, boss: b, intro: null };
  const info = BOSS_INFO[b.id] || BOSS_INFO.imp;
  if (b.id === 'ghost') { G.bossCard = { t: 0, len: 170, name: info.name, sub: info.sub, round: null }; return; }
  const A = entry.rt.arena;
  const again = !!entry.rt.introSeen;
  entry.rt.introSeen = true;
  const I = again
    ? { t: 0, len: 180, gateAt: 28, cardAt: 38, roarAt: 66, fightAt: 165 }
    : { t: 0, len: 260, gateAt: 52, cardAt: 72, roarAt: 118, fightAt: 242 };
  I.lock = !zoneIsCleared(seg); // replays of a cleared keep don't lock it
  I.walkTo = A.ax0 + (again ? 2.5 : 3.5) * TILE;
  G.fight.intro = I;
  b.state = 'intro'; b.intro = I.len; // the boss leaves its intro pose exactly when control returns
  for (const p of G.projectiles) if (!p.friendly) p.dead = true;
  G.fightBanner = null; G.card = null; G.message = null; // the stage is the boss's
}

/** One frame of the boss intro cinematic. */
function updateBossIntro(f) {
  const I = f.intro, b = f.boss, A = f.entry.rt.arena;
  I.t++;
  if (I.t === I.gateAt) {
    if (I.lock) {
      Sound.sfx('gate'); Sound.sfx('rumble'); shake(4);
      puff(A.ax0 - TILE / 2, A.floorY - 2, 12, '#c8b8a0', 2.2, 0.8);
    }
    const h = G.hero; if (h) h.face = b.x + b.w / 2 > h.x + h.w / 2 ? 1 : -1;
  }
  if (I.t === I.cardAt) {
    const info = BOSS_INFO[b.id] || BOSS_INFO.imp;
    G.bossCard = { t: 0, len: I.fightAt - I.cardAt, name: info.name, sub: info.sub, round: f.seg.round }; // gone before FIGHT!
  }
  if (I.t === I.roarAt) { Sound.sfx('roar'); b.flash = 14; G.lightning = Math.max(G.lightning || 0, 0.35); }
  if (I.t >= I.roarAt && I.t < I.roarAt + 64) shake(1.5 + 6 * (1 - (I.t - I.roarAt) / 64));
  if (I.t === I.fightAt) { G.fightBanner = { t: 0, len: 56 }; Sound.sfx('swoosh'); Sound.sfx('menuSelect'); }
  if (I.t >= I.len) f.intro = null;
}

/** What the hero "presses" during the intro: walk in to the spot, then stand. */
function introInput(I) {
  const h = G.hero;
  return { held: { right: h.x + h.w / 2 < I.walkTo - 1 }, pressed: {} };
}

/** End the current fight. defeated: the boss is beaten. died: the hero fell (full reset, SPEC 7.10). */
function endFight(defeated, died) {
  if (!G.fight) return;
  const rt = G.fight.entry.rt;
  if (!defeated) { if (died) resetBossFull(rt); else resetBossKeepHp(rt); }
  G.fight = null;
}

function onBossDefeated(b) {
  const f = G.fight;
  const seg = f ? f.seg : G.level;
  if (!seg || !G.entry) return;
  const entry = G.entry;
  entry.rt.objectiveDone = true;
  for (const e of entry.rt.enemies) if (e.summoned && !e.dead) { e.dead = true; puff(e.x + e.w / 2, e.y + e.h / 2, 6, '#ffffff', 2, 1); }
  G.fight = null;
  emit({ type: 'bossDefeated', zoneId: seg.zone.id, boss: b.id });
  Sound.music('fanfare');
  floatText(b.x + b.w / 2, b.y - 10, b.id === 'ghost' ? 'GHOST BUSTED!' : 'VICTORY!', '#fff0a0', true);
  if (!zoneIsCleared(seg)) { Sound.sfx('portcullis'); showMessage(b.id === 'ghost' ? 'The Ghosting Ghost is gone. The exit is open!' : 'The keep is yours. The exit is open!', 200); }
}

/* ---------------- clears ---------------- */
function clearZone(seg, how) {
  const run = G.run;
  if (!run || run.cleared || run.seg !== seg) return;
  run.cleared = true;
  const first = !zoneIsCleared(seg);
  G.localCleared.add(seg.zone.id);
  const time = Math.round((run.frames / 60) * 10) / 10;
  const ch = seg.challenge || {};
  let met = false;
  if (ch.type === 'nodamage') met = run.damage === 0;
  else if (ch.type === 'allcoins') met = run.coins >= run.coinsTotal;
  else if (ch.type === 'speed') met = time <= (ch.par || 0);
  if (met) G.localStars.add(seg.zone.id);
  const prevBest = Number(seg.zone.bestTime);
  const newBestTime = !(Number.isFinite(prevBest) && prevBest > 0) || time < prevBest;
  G.lockHero = true;
  startResults({ seg, how, first, time, coins: run.coins, coinsTotal: run.coinsTotal, damage: run.damage, challenge: ch, met, newBestTime, hadBest: Number.isFinite(prevBest) && prevBest > 0 });
  emit({ type: 'zoneCleared', zoneId: seg.zone.id, firstClear: first, time, coins: run.coins, coinsTotal: run.coinsTotal, damageTaken: run.damage, challengeMet: met, newBestTime });
}

/* ---------------- per-frame level update ---------------- */
function updateMovers(entry) {
  for (const m of entry.rt.movers) {
    if (m.type === 'lily') continue; // lily pads are driven by 56-hazards
    const ox = m.x, oy = m.y;
    const s = Math.sin(G.t * m.speed + m.phase);
    if (m.axis === 'x') m.x = m.bx + s * m.range;
    else m.y = m.by - (0.5 - 0.5 * Math.cos(G.t * m.speed + m.phase)) * m.range;
    m.dx = m.x - ox; m.dy = m.y - oy;
  }
}

function heroNear(x, y, rx, ry) {
  const h = G.hero;
  return Math.abs(h.x + h.w / 2 - x) <= rx && Math.abs(h.y + h.h - y) <= ry;
}

function setCheckpoint(x, y) { G.checkpoint = { x, y }; }

/** The hero at (hx, hy, its middle) touches a coin or a dropped thing at (x, y): 3 px of grace on every side (user
 *  2026-12-23: "make coin hitboxes slightly bigger"; it was 9 x 13). */
function reaches(hx, hy, x, y) { return Math.abs(hx - x) < 12 && Math.abs(hy - y) < 16; }

function updateCoins(rt, seg) {
  const h = G.hero, camL = G.cam.x - 60, camR = G.cam.x + W + 60;
  const hx = h.x + h.w / 2, hy = h.y + h.h / 2;
  for (const c of rt.coins) {
    if (c.taken) continue;
    if (c.vx != null) {
      // a loose coin (the Job Scam Mimic's burst): pops out, bounces, then flies to the hero
      c.magnet = (c.magnet || 0) + 1;
      if (c.magnet > 24 && h.dead === 0) {
        const dx = hx - c.x, dy = hy - c.y, d = Math.hypot(dx, dy) || 1, sp = Math.min(6, 1 + (c.magnet - 24) * 0.12);
        c.vx = (dx / d) * sp; c.vy = (dy / d) * sp;
        c.x += c.vx; c.y += c.vy;
      } else {
        c.vy = Math.min(c.vy + gravityNow(), 4);
        c.x += c.vx;
        if (tileAtPx(c.x, c.y) === 1) { c.x -= c.vx; c.vx = -c.vx * 0.5; }
        c.y += c.vy;
        if (c.vy > 0 && tileAtPx(c.x, c.y + 4) === 1) { c.y = Math.floor((c.y + 4) / TILE) * TILE - 4; c.vy = -c.vy * 0.45; c.vx *= 0.7; }
      }
    } else if (c.x < camL || c.x > camR) continue;
    if (reaches(hx, hy, c.x, c.y)) {
      c.taken = true;
      if (G.run && G.run.seg === seg && !G.run.cleared) G.run.coins++;
      // a coin goes in the purse (spent at town merchants) the first time today; after that it only counts for the level
      if (bankCoin(rt, c)) { addCoins(1); sparks(c.x, c.y, 5, ['#fff4b0', '#f0c040', '#ffffff'], 1.2); }
      else {
        sparks(c.x, c.y, 3, ['#c8c0a0', '#ffffff'], 0.8);
        if (G.run && !G.run.bankedTold) { G.run.bankedTold = true; showMessage('Faded coins are in your purse already today. They still count for this level.', 240); }
      }
      Sound.sfx('coin');
    }
  }
}

function updateEntry(entry) {
  const rt = entry.rt, seg = entry.seg, geo = entry.geo, h = G.hero;
  const camL = G.cam.x - 60, camR = G.cam.x + W + 60;
  const cleared = zoneIsCleared(seg);

  // dynamic walls
  rt.walls.clear();
  if (geo.arena && rt.boss) {
    if (!cleared && !rt.boss.dead) rt.walls.add(geo.arena.wallR);
    const I = G.fight && G.fight.entry === entry ? G.fight.intro : null;
    if (!cleared && G.fight && G.fight.entry === entry && (!I || I.t >= I.gateAt)) rt.walls.add(geo.arena.wallL);
  }
  if (geo.hunt && !cleared && !rt.objectiveDone) rt.walls.add(Math.floor(geo.exitX / TILE));

  // G.cause: who hurts the hero during this update (the death screen's "taken out by", causeNow in 50-entities.js)
  const offFloor = (e) => geo.map && (e.y + e.h < G.cam.y - 40 || e.y > G.cam.y + H + 40); // (a drawn map's other floors wait)
  for (const e of rt.enemies) if (!e.dead && e.x + e.w > camL && e.x < camR && !offFloor(e)) { G.cause = foeCause(e); updateEnemy(e); }
  G.cause = null;
  if (G.training) trainingTick(); // (the dev harness's training room, 63-training.js)
  for (const dm of rt.dummies) dummyStep(dm);
  updateHazards(entry);
  G.cause = null;
  updateCoins(rt, seg);
  updateDrops(rt);
  if (isTown(seg)) updateTown(entry);

  // props: checkpoint flags
  for (const p of rt.props) {
    p.t++;
    if (p.type === 'flag' && heroNear(p.x, p.y, 12, 40) && h.dead === 0) {
      if (!p.on) {
        p.on = true; p.raise = 0; Sound.sfx('checkpoint');
        sparks(p.x, p.y - 28, 10, ['#fff0a0', '#ffffff', seg.color || '#e03a3a']); floatText(p.x, p.y - 40, 'CHECKPOINT', '#fff0a0');
        // forgiving: a new checkpoint also refills hearts
        if (h.hearts < h.maxHearts) { h.hearts = h.maxHearts; Sound.sfx('rest'); floatText(p.x, p.y - 50, 'HEARTS RESTORED', '#ff9aaa'); }
      }
      setCheckpoint(p.x, p.y);
    }
    // a drawn level's signs speak up the first time the hero passes, so nobody has to know about reading them
    if (p.auto && !p.on && SCREEN.tips && h.dead === 0 && heroNear(p.x, p.y, 20, 40)) { p.on = true; showMessage(p.text, 320); }
    if (p.raise != null && p.raise < 1) p.raise = Math.min(1, p.raise + 0.04);
  }

  // boss / hunt
  if (rt.boss && !rt.boss.dead) {
    const b = rt.boss;
    if (b.id === 'ghost') {
      if (!G.fight && b.state !== 'hidden') startFight(seg, entry);
      if (!G.fight) { G.curBoss = b; updateBoss(b); G.curBoss = null; } // hidden: waits for the hero to come close
    } else if (!G.fight && !G.lockHero) {
      // as soon as the hero is fully through the door (so the gate can close behind them)
      const A = rt.arena, hx = h.x + h.w / 2;
      if (h.x >= A.ax0 + 1 && hx < A.ax1 - TILE && h.dead === 0) startFight(seg, entry);
    }
    if (G.fight && G.fight.entry === entry) {
      if (G.fight.intro) updateBossIntro(G.fight);
      G.curBoss = b; updateBoss(b); G.curBoss = null; // shots fired now belong to the boss's current move
      if (b.id !== 'ghost' && cleared && !b.dead) {
        // optional rematch in cleared levels: leaving the arena ends it
        const hx = h.x + h.w / 2;
        if (hx < rt.arena.ax0 - 8 || hx > rt.arena.ax1 + 8) endFight(false);
      }
    }
  }

  if (G.lockHero) return; // the results screen is up: no more clears
  // exits
  const hx = h.x + h.w / 2;
  if (geo.exitX != null && G.run && !G.run.cleared && !isTown(seg) && hx > geo.exitX && h.dead === 0 && !(geo.exitY && Math.abs(h.y + h.h - geo.exitY) > 40)) { // (exitY: a drawn map can pass under its own exit)
    const ms = seg.milestone;
    if (ms === 'applied' || ((ms === 'response' || ms === 'interview') && rt.objectiveDone)) {
      const st = geo.props.find((p) => p.type === 'stairsUp');
      if (st) startClimb(st); else clearZone(seg, 'exit'); // (the stairs: up them first, 77-scene.js)
    }
    else if (ms === 'rejected' && !rt.warned) { rt.warned = true; showMessage('Use the anvil (Up or E) to forge your armour and clear this level.', 260); }
  }
  // offer pedestal
  if (geo.special.pedestal && G.run && !G.run.cleared) {
    const px = geo.special.pedestal.x;
    // generous: touching the pedestal or passing over it (even mid-jump) claims the crown
    const dx = Math.abs(hx - px), above = geo.special.pedestal.y - (h.y + h.h);
    if (h.dead === 0 && dx <= 16 && above >= -4 && above <= 90) { rt.crown = { t: 0 }; clearZone(seg, 'crown'); }
  }
  void cleared;
}

/** Crown fireworks and the forge hammering keep running under the results screen. */
function updateSpecials(entry) {
  const rt = entry.rt, seg = entry.seg, geo = entry.geo;
  if (rt.crown) {
    rt.crown.t++;
    if (rt.crown.t % 12 === 0 && rt.crown.t < 240) {
      const px = geo.special.pedestal.x;
      sparks(px + (Math.random() - 0.5) * 140, geo.special.pedestal.y - 60 - Math.random() * 60, 18, ['#ff6a6a', '#fff0a0', '#7af8ff', '#a0ff8a', '#ffffff'], 2.5);
    }
  }
  if (rt.forge) {
    rt.forge.t++;
    const ax = geo.special.anvil.x, ay = geo.special.anvil.y - 14;
    if (rt.forge.t % 30 === 1 && rt.forge.t < 90) { Sound.sfx('forge'); sparks(ax, ay, 16, ['#ffffff', '#ffd060', '#ff8a2a'], 3); shake(2); }
    if (rt.forge.t === 100) { floatText(ax, ay - 20, 'FORGED!', '#ffd060', true); clearZone(seg, 'forge'); }
    if (rt.forge.t > 120) rt.forge = null;
  }
}

/* ---------------- interaction (signs, the forge anvil) ---------------- */
function findInteract() {
  const h = G.hero, hx = h.x + h.w / 2, hy = h.y + h.h;
  let best = null, bd = 1e9;
  const consider = (type, x, y, rx, extra) => {
    const d = Math.abs(hx - x);
    if (d <= rx && Math.abs(hy - y) < 40 && d < bd) { bd = d; best = Object.assign({ type, x, y }, extra || {}); }
  };
  const entry = G.entry;
  if (!entry) return null;
  for (const p of entry.rt.props) {
    if (p.type === 'sign') consider('sign', p.x, p.y, 14, { text: p.text });
    else if (p.type === 'rack') consider('rack', p.x, p.y, 11, { cls: p.cls, label: CLASS_DEFS[p.cls].name.toUpperCase() });
    else if (p.type === 'exitGate' && entry.rt.gateShut) consider('exitGate', p.x, p.y, 22, { label: 'LEAVE' });
    else if (p.type === 'anvil' && G.run && !G.run.cleared && !entry.rt.forge) consider('anvil', p.x, p.y, 18, { entry });
    else if (p.type === 'smithAnvil') consider('smith', p.x, p.y, 22);
    else if (p.type === 'stall') consider('merchant', p.x, p.y, 24);
  }
  return best;
}

function doInteract(t) {
  const h = G.hero;
  switch (t.type) {
    case 'sign': showMessage(t.text, 300); Sound.sfx('menuMove'); break;
    case 'rack': takeRack(t.cls); break;
    case 'exitGate': tryGate(); break;
    case 'anvil': t.entry.rt.forge = { t: 0 }; h.vx = 0; break;
    case 'smith': openShop('smith'); break;
    case 'merchant': openShop('merchant'); break;
    default: break;
  }
}

/* ---------------- setWorld ---------------- */
function applyWorld(zones) {
  const prevIds = new Set(G.segs.map((s) => s.zone.id));
  const hadWorld = G.worldSet;
  G.segs = buildSegs(zones);
  G.towns = buildTowns(G.segs);
  G.worldSet = true;
  // the level being played keeps its geometry; it only takes the app's fresh zone record
  if (G.level) {
    const s = segById(G.level.zone.id);
    if (s) { G.level.zone = s.zone; G.level.idx = s.idx; }
    else if (G.state === 'play') {
      exitLevel('map');
      openMap({});
      showMessage('That level is no longer on the map.', 200);
    }
  }
  const fresh = hadWorld ? G.segs.filter((s) => !prevIds.has(s.zone.id)) : [];
  mapWorldChanged(fresh);
}

// ---------------------------------------------------------------- 62-death.js
/* ==========================================================================
 * 62-death.js - the death screen and the Angel Feather (backlog, built 2026-12-19)
 * When the hero falls, it fades out, the level freezes, and a menu offers:
 *  - TRY AGAIN: back to the last checkpoint flag with full hearts. A boss fight starts over (SPEC 7.10).
 *  - USE ANGEL FEATHER: rise where you fell (on the last safe ground after a pit) with full hearts. A boss keeps
 *    the damage done. Uses one feather from the hotbar; once per visit to a level.
 *  - RETURN TO MAP.
 * Keys: up/down choose, C / Enter / Space confirm, Q returns to the map. A click on an option picks it.
 * ======================================================================== */
const DEATH_ANIM = 50;        // frames the hero fades out before the menu opens
const DEATH_INPUT_DELAY = 24; // the menu ignores keys this long, so attacks mashed while falling don't pick
const FEATHER_INV = 120;      // frames (2 s) nothing can hurt the hero after a feather revive

function featherCount() { return G.stash.hotbar.reduce((n, s) => n + (s && s.id === 'feather' ? s.n : 0), 0); }

/** Why the feather can't be used right now, or '' if it can. */
function featherBlock() {
  if (G.run && G.run.featherUsed) return 'You already used a feather in this level.';
  if (!featherCount()) return 'You have no Angel Feather. Merchants at rest stops sell them.';
  return '';
}

function deathRows() { return ['retry', 'feather', 'map']; }

/**
 * A line for whatever took the last heart, shown under its name (user request 2026-12-19: "Death message should be
 * more interesting"; then "Keep it to 4 words or less"). Enemies by type (elites share their type's line), bosses and
 * hazards by name, and the pit. Keep each at 4 words or fewer.
 */
const FOE_QUIPS = {
  slime: 'Filtered out by keyword.',
  bat: 'Lacked synergy.',
  ghost: 'Left on read.',
  bot: 'Did not meet requirements.',
  goblin: 'Offer rescinded.',
  wisp: 'Marked as spam.',
  keeper: 'Stopped at reception.',
  intern: 'Paid in exposure.',
  spider: 'Lost in paperwork.',
  mimic: 'It was a scam.',
  warlock: 'Position eliminated.',
};
const NAMED_QUIPS = {
  // bosses
  'Phone Screen Imp': 'The call dropped.',
  'Panel Hydra': 'Zero callbacks.',
  'Technical Golem': 'Failed the whiteboard.',
  'Hiring Manager Dragon': 'Not a culture fit.',
  'Final Round Lich': 'They hired internally.',
  'Ghosting Ghost': 'Left on read.',
  // hazards
  'Falling stalactites': 'The deal fell through.',
  'Crumbling ledges': 'The opportunity crumbled.',
  'Rolling logs': 'Lost in the pipeline.',
  'Thorn bushes': 'A thorny reference check.',
  Quicksand: 'Stuck in the process.',
  'Dust devils': 'Blown off.',
  'Falling icicles': 'Given the cold shoulder.',
  'Rolling snowballs': 'Snowed under.',
  'Poison gas geysers': 'A toxic workplace.',
  'Lightning strikes': 'Hiring freeze.',
  'Falling rubble': 'Restructured.',
  'Spike traps': 'A sharp no.',
  'Wall flame jets': 'Fired.',
  'Swinging blades': 'Cut in layoffs.',
  'Ember drips': 'Got burned.',
  'Lava trough': 'Burned out.',
  'A bottomless pit': 'Gap in your resume.',
};
function deathQuip(by) {
  if (!by) return '';
  if (NAMED_QUIPS[by]) return NAMED_QUIPS[by];
  for (const t of Object.keys(FOE_QUIPS)) if (ENEMY_INFO[t] && by.endsWith(ENEMY_INFO[t].name)) return FOE_QUIPS[t];
  return '';
}

function openDeath() {
  const b = G.fight && G.fight.boss;
  // by: what took the last heart (hurtHero / pitFall record it; user request 2026-12-19)
  G.death = { t: 0, sel: 0, note: '', noteT: 0, inFight: !!(b && !b.dead && !b.dying), by: (G.hero && G.hero.lastHitBy) || '' };
  G.card = null; G.bossCard = null; G.fightBanner = null; G.message = null; // the screen is the menu's
  Sound.setDuck(true);
}

function closeDeath() { G.death = null; Sound.setDuck(false); }

function updateDeath(P) {
  const D = G.death;
  D.t++;
  if (D.noteT > 0) D.noteT--;
  if (D.t < DEATH_INPUT_DELAY) return;
  const rows = deathRows();
  if (P.quit) { chooseDeath('map'); return; }
  if (P.up || P.left) { D.sel = (D.sel + rows.length - 1) % rows.length; Sound.sfx('menuMove'); }
  if (P.down || P.right) { D.sel = (D.sel + 1) % rows.length; Sound.sfx('menuMove'); }
  if (P.attack || P.start || P.jump || P.interact) chooseDeath(rows[D.sel]);
}

function chooseDeath(row) {
  const D = G.death;
  if (!D) return;
  if (row === 'feather') {
    const why = featherBlock();
    if (why) { D.note = why; D.noteT = 150; Sound.sfx('clink'); return; }
    closeDeath();
    featherRevive();
    return;
  }
  closeDeath();
  Sound.sfx('menuSelect');
  if (row === 'map') { toMapImpl(); return; }
  // try again: a boss fight starts over, so show its bar refilling while the screen fades (SPEC 7.10)
  const b = G.fight && G.fight.boss;
  if (b && !b.dead && !b.dying) {
    const info = BOSS_INFO[b.id] || {};
    G.bossRefill = { t: 0, len: 110, name: info.name || 'The boss', from: b.hp / Math.max(1, b.maxHp) };
  }
  G.fade = { t: 0, len: 44, color: '#000000', peak: 18, mid: respawnAtCheckpoint };
}

/** The Angel Feather: full hearts where the hero fell, and the fight (if any) carries on. */
function featherRevive() {
  const h = G.hero, bar = G.stash.hotbar;
  const i = bar.findIndex((s) => s && s.id === 'feather');
  if (i < 0) return;
  bar[i].n--;
  if (bar[i].n <= 0) bar[i] = null;
  stashChanged();
  if (G.run) G.run.featherUsed = true;
  if (h.y >= WORLD_H - 2) { const s = h.safe; h.x = s.x - h.w / 2; h.y = s.y - h.h; } // fell in a pit: the last safe ground
  h.dead = 0; h.hearts = h.maxHearts; h.inv = FEATHER_INV; h.hurtT = 0; h.vx = 0; h.vy = -1.5;
  h.onMover = null; h.dashT = 0; h.backflip = 0; h.chargeT = 0; h.stagger = 0; h.shieldCd = 0; h.guard = guardMax(h);
  h.guardWait = 0; h.guardRegen = 0; h.slowT = 0; h.sinkT = 0; h.dropT = 0;
  G.projectiles = G.projectiles.filter((p) => p.friendly); // a moment's peace
  const cx = h.x + h.w / 2, cy = h.y + h.h / 2;
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    G.particles.push({ x: cx, y: cy, vx: Math.cos(a) * 1.6, vy: Math.sin(a) * 1.6 - 0.6, life: 34, max: 34, c: k % 2 ? '#ffffff' : '#fff0a0', s: 2, g: -0.02 });
  }
  sparks(cx, cy, 16, ['#ffffff', '#fff0a0', '#ffd060'], 2.4);
  floatText(cx, h.y - 14, 'REVIVED!', '#fff0a0', true);
  Sound.sfx('rest'); Sound.sfx('whoosh');
}

/** The options as boxes (drawn, and clickable). */
function deathButtons() {
  const w = 200, x = (W - w) / 2;
  return deathRows().map((id, i) => ({ id, x, y: 70 + i * 19, w, h: 15 }));
}

function deathLabel(id) {
  if (id === 'retry') return 'TRY AGAIN FROM THE LAST FLAG';
  if (id === 'feather') return 'USE ANGEL FEATHER (' + featherCount() + ')';
  return 'RETURN TO MAP';
}

function deathNote(id) {
  const D = G.death;
  if (id === 'retry') return D.inFight ? 'The fight starts over: the boss is back to full health.' : 'Full hearts, back at the last checkpoint flag.';
  if (id === 'feather') return featherBlock() || (D.inFight ? 'Rise right here with full hearts. The boss keeps the damage you did.' : 'Rise right here with full hearts. Once per level.');
  return 'Leave the level. Your coins, scrap and items are kept.';
}

function drawDeath(g) {
  const D = G.death;
  if (!D) return;
  const k = clamp(D.t / 20, 0, 1);
  g.fillStyle = 'rgba(8,6,20,' + (0.84 * k).toFixed(3) + ')'; g.fillRect(0, 0, W, H);
  if (k < 0.3) return;
  const ready = D.t >= DEATH_INPUT_DELAY;
  drawText(g, 'YOU FELL', W / 2, 16, '#ff8a9a', { align: 'center', font: 'big', scale: 2, outline: '#140c1c' });
  if (D.by) {
    const lbl = 'TAKEN OUT BY ', name = D.by.toUpperCase(), lw = textWidth(lbl, 'small'), x0 = Math.round(W / 2 - (lw + textWidth(name, 'small')) / 2);
    drawText(g, lbl, x0, 40, '#a8a0c8');
    drawText(g, name, x0 + lw, 40, '#ffd890', { outline: '#140c1c' });
    const quip = deathQuip(D.by);
    if (quip) wrapText('"' + quip + '"', 290, 'small').slice(0, 2).forEach((ln, i, a) => drawText(g, ln, W / 2, (a.length > 1 ? 50 : 53) + i * 8, '#d8d0ff', { align: 'center' }));
    else drawText(g, 'Heroes always get back up.', W / 2, 52, '#d8d0ff', { align: 'center' });
  } else drawText(g, 'Heroes always get back up.', W / 2, 46, '#d8d0ff', { align: 'center' });
  const blocked = featherBlock();
  deathButtons().forEach((b, i) => {
    const sel = ready && D.sel === i, off = b.id === 'feather' && !!blocked;
    panel(g, b.x, b.y, b.w, b.h, sel ? '#3a3050' : '#221c38', sel ? '#fff0a0' : off ? '#4a4460' : '#7a70a0');
    if (b.id === 'feather') { if (off) g.globalAlpha = 0.45; g.drawImage(itemIcon('feather').c, b.x + 6, b.y + 3); g.globalAlpha = 1; }
    drawText(g, deathLabel(b.id), b.x + b.w / 2, b.y + 5, off ? '#7a7490' : sel ? '#fff0a0' : '#ffffff', { align: 'center' });
  });
  const note = D.noteT > 0 ? D.note : ready ? deathNote(deathRows()[D.sel]) : '';
  if (note) wrapText(note, 260, 'small').slice(0, 2).forEach((ln, i) => drawText(g, ln, W / 2, 132 + i * 8, D.noteT > 0 ? '#ff9a9a' : '#c8c0e0', { align: 'center' }));
  if (ready && G.t % 60 < 44) drawText(g, 'UP/DOWN CHOOSE   X OR ENTER CONFIRM   Q MAP', W / 2, 162, '#8a84a0', { align: 'center' });
}

// ---------------------------------------------------------------- 63-training.js
/* ==========================================================================
 * 63-training.js \u2014 the training room (dev harness only; user request 2026-12-22: "can we build a test stage for me to
 * evaluate changes?"). JQGameDev.training() turns the level being played into a flat room walled off at both ends and
 * empties it; the harness then puts in foes that stand still (dummies) or fight back, brings them all back with R, and
 * shows the damage dealt (here, over the play field, and in the harness panel). Nothing here runs unless the dev
 * harness has set G.training; players never see it.
 * ========================================================================== */

// the room: TRAIN_LEN tiles of flat floor TRAIN_FLOOR tiles high, from column TRAIN_C0 + 1, full-height walls either side;
// a foe that's killed (or falls out) comes back after TRAIN_RESPAWN frames when respawning is on; the damage a second
// is counted over the last TRAIN_DPS_WINDOW frames, and a string of hits ends after TRAIN_STRING_GAP frames without one
const TRAIN_C0 = 6, TRAIN_LEN = 24, TRAIN_FLOOR = 3, TRAIN_RESPAWN = 60, TRAIN_DPS_WINDOW = 180, TRAIN_STRING_GAP = 60;
// a dummy has this much health, so it lasts through a long test (its bar still shows the damage)
const TRAIN_DUMMY_HP = 99;
// foes whose own logic is part of being hittable (a ghost fades out, a warlock blinks), so they never stand still
const TRAIN_NEVER_STILL = new Set(['ghost', 'warlock']);
// foe health in the room (user request 2026-12-22: "give me an option in the training room to adjust enemy health"):
// 0 is as ever (dummies TRAIN_DUMMY_HP, fighting foes the game's), else that many times ENEMY_DEFS' health for both
// (2 is the game's, FOE_HP_MUL; 1 as before it was doubled). The harness's - and = keys step through them.
const TRAIN_HP_MULS = [0, 1, 2, 3, 4];

function trainingRoom() {
  const entry = G.entry, h = G.hero;
  if (!entry || !h || G.state !== 'play') return false;
  const geo = entry.geo, rt = entry.rt;
  const c1 = Math.min(geo.len - 2, TRAIN_C0 + 1 + TRAIN_LEN);
  for (let c = 0; c < geo.len; c++) geo.heights[c] = c <= TRAIN_C0 || c >= c1 ? ROWS : TRAIN_FLOOR;
  geo.plat.fill(0);
  geo.decos = []; geo.hazards = []; geo.enemies = [];
  Object.assign(rt, { coins: [], movers: [], props: [], torches: [], hazards: [], breakables: [], drops: [], npcs: [], dummies: [], enemies: [], boss: null, arena: null });
  rt.platOff.clear(); rt.crumbleIdx.clear();
  G.projectiles = []; G.card = null; G.message = null; // (no level card or tip over the room)
  G.training = { x0: (TRAIN_C0 + 1) * TILE, x1: c1 * TILE, floorY: surfY(TRAIN_FLOOR), foes: [], respawn: true, log: [], total: 0, hits: 0, last: 0, best: 0, string: 0, stringHits: 0, stringT: -999 };
  trainingHome(h);
  return true;
}

/** Put the hero back in the room, a third of the way in, on the floor (after a death or a fall). */
function trainingHome(h) {
  const T = G.training;
  h.x = T.x0 + Math.round((T.x1 - T.x0) / 3); h.y = T.floorY - h.h; h.vx = 0; h.vy = 0; h.face = 1;
}

/**
 * Put in n foes of a type, spread out ahead of the hero (or along the room when it's too close to the wall).
 * still: a dummy that stands where it is, takes hits, slides under knockback and never attacks.
 */
function trainingSpawn(type, opts) {
  const T = G.training, h = G.hero;
  if (!T || !h || !ENEMY_DEFS[type]) return 0;
  opts = opts || {};
  const n = Math.max(1, Math.min(8, opts.n || 1)), gap = opts.gap || 28;
  let x = h.x + h.w / 2 + 48;
  if (x + gap * (n - 1) > T.x1 - 16) x = Math.max(T.x0 + 16, T.x1 - 16 - gap * (n - 1));
  for (let i = 0; i < n; i++) {
    const spec = { type, x: x + i * gap, still: !!opts.still && !TRAIN_NEVER_STILL.has(type), elite: !!opts.elite, e: null, goneT: 0 };
    T.foes.push(spec);
    trainingMake(spec);
  }
  return n;
}

function trainingMake(spec) {
  const T = G.training, rt = G.entry.rt, fly = (ENEMY_DEFS[spec.type] || {}).fly;
  if (spec.e) rt.enemies = rt.enemies.filter((q) => q !== spec.e);
  const e = makeEnemy({ type: spec.type, x: spec.x, y: fly ? T.floorY - 22 : T.floorY, elite: spec.elite }, 0);
  e.face = Math.sign(G.hero.x - e.x) || -1;
  if (spec.still) e.still = true;
  // (a one-hit foe keeps makeEnemy's health once a health key is set, so it's still one hit: ONE_HIT)
  if (T.hpMul) { if (!oneHitFoe(e)) e.hp = e.maxHp = Math.max(1, Math.round((e.maxHp * T.hpMul) / FOE_HP_MUL)); } // (makeEnemy gave it FOE_HP_MUL)
  else if (spec.still) e.hp = e.maxHp = TRAIN_DUMMY_HP;
  rt.enemies.push(e);
  spec.e = e; spec.goneT = 0;
}

/** R in the harness: every foe back where it started, at full health. */
function trainingRespawnAll() { if (G.training && G.entry) for (const s of G.training.foes) trainingMake(s); }
/** The harness's foe health (TRAIN_HP_MULS): every foe in the room comes back with it, and so does what P puts in. */
function trainingHealth(mul) {
  const T = G.training;
  if (!T || !TRAIN_HP_MULS.includes(mul) || (T.hpMul || 0) === mul) return;
  T.hpMul = mul; trainingRespawnAll();
}
function trainingClear() { if (!G.training || !G.entry) return; G.training.foes = []; G.entry.rt.enemies = []; G.projectiles = G.projectiles.filter((p) => p.friendly); }
function trainingResetStats() { const T = G.training; if (T) Object.assign(T, { log: [], total: 0, hits: 0, last: 0, best: 0, string: 0, stringHits: 0, stringT: -999 }); }

/** Each frame in the room (updateEntry): foes that are gone come back, and the hero stays inside. */
function trainingTick() {
  const T = G.training, h = G.hero, rt = G.entry.rt;
  for (const s of T.foes) {
    const e = s.e;
    if (e && !e.dead && e.y < WORLD_H) continue;
    if (!T.respawn) continue;
    if (++s.goneT >= TRAIN_RESPAWN) trainingMake(s);
  }
  if (rt.enemies.length > 40) rt.enemies = rt.enemies.filter((e) => !e.dead);
  if (h && h.dead === 0 && (h.x < T.x0 - 8 || h.x > T.x1 || h.y > WORLD_H)) trainingHome(h);
}

/** Every hit on a foe in the room (enemyHit): the numbers for the readout. */
function trainingHit(dmg) {
  const T = G.training;
  T.total += dmg; T.hits++; T.last = dmg;
  T.log.push({ t: G.t, d: dmg });
  while (T.log.length && G.t - T.log[0].t > TRAIN_DPS_WINDOW) T.log.shift();
  if (G.t - T.stringT > TRAIN_STRING_GAP) { T.string = 0; T.stringHits = 0; }
  T.string += dmg; T.stringHits++; T.stringT = G.t; T.best = Math.max(T.best, T.string);
}

/** A dummy's frame: no thinking, no attacking; it falls, slides under knockback and can be stunned or launched. */
function trainingStill(e) {
  if (e.stunT > 0) { updateEnemyBody(e); return; } // the stun branch moves it (knockback, the monk's launcher)
  e.t++;
  if (e.flash > 0) e.flash--;
  if (e.slowT > 0) e.slowT--; // (a dummy isn't slowed, but the chill's blue wears off)
  if (e.kvx) { e.x += e.kvx; e.kvx *= FLIER_KB_DECAY; if (Math.abs(e.kvx) < 0.05) e.kvx = 0; }
  if (e.kvy) { e.y += e.kvy; e.kvy *= FLIER_KB_DECAY; if (Math.abs(e.kvy) < 0.05) e.kvy = 0; }
  shoveStep(e); // (the knight's and monk's push, as a fighting foe's)
  if (!(ENEMY_DEFS[e.type] || {}).fly && e.type !== 'spider') {
    e.vy = Math.min(e.vy + gravityNow(), 5); e.vx *= 0.85;
    if (moveX(e, e.vx)) e.vx = 0;
    moveY(e, e.vy, false);
  }
}

function trainingStats() {
  const T = G.training;
  if (!T) return null;
  const span = T.log.length ? Math.max(60, G.t - T.log[0].t + 1) : 0;
  const recent = T.log.reduce((a, q) => a + q.d, 0);
  return {
    total: T.total, hits: T.hits, last: T.last, dps: span ? Math.round((recent / span) * 60 * 10) / 10 : 0,
    string: G.t - T.stringT <= TRAIN_STRING_GAP ? T.string : 0, best: T.best,
    foes: T.foes.map((s) => s.type + (s.still ? ' (still)' : '') + (s.e && !s.e.dead ? ' ' + Math.max(0, s.e.hp) + '/' + s.e.maxHp : ' gone')),
  };
}

// the room is run from the keyboard only (user request 2026-12-22: "remove click interactions. Should be keyboard
// only"): the harness (dev.html) reads the keys and hands its choices over here (G.trainSel) to show them in the room
// [key, what it does, the switch it flips (its ON/OFF is shown)]
const TRAIN_KEYS = [
  ['Y', 'room again (B: biome)'], ['5-9', 'change class'], ['F G', 'previous / next foe'], ['N', 'how many'],
  ['V', 'still / fights back'], ['L', 'elite', 'elite'], ['- =', 'foe health'], ['P', 'put the foes in'],
  ['R', 'bring all back'], ['O', 'clear the foes'], ['0', 'reset the numbers'], ['H', 'hit areas', 'boxes'],
  ['U', 'foes come back', 'auto'], ['I', "can't be hurt", 'god'], ['/', 'hide this list'],
];

function boxText(g, str, x, y, col, align) {
  const w = textWidth(str) + 6, x0 = align === 'center' ? Math.round(x - w / 2) : x - 3;
  g.globalAlpha = 0.65; g.fillStyle = '#07050d'; g.fillRect(x0, y - 2, w, 10); g.globalAlpha = 1;
  drawText(g, str, x, y, col, { align: align || 'left' });
}

/** The readout over the play field: damage a second, the current string of hits, the last hit and the total; under
 * it what P puts in and the switches; / shows the keys. */
function drawTraining(g) {
  const s = trainingStats();
  if (!s) return;
  const S = G.trainSel || {};
  boxText(g, 'DPS ' + s.dps.toFixed(1) + '   STRING ' + s.string + ' (BEST ' + s.best + ')   LAST ' + s.last + '   TOTAL ' + s.total, Math.round(W / 2), 17, '#c8f0ff', 'center');
  if (S.foe) boxText(g, 'P PUTS IN ' + S.count + 'x ' + S.foe.toUpperCase() + (S.elite ? ' (ELITE)' : '') + ', ' + (S.still ? 'STILL' : 'FIGHTING') + ', HEALTH ' + (S.hp ? 'X' + S.hp : 'AS GAME') + (S.help ? '' : '   / KEYS'), Math.round(W / 2), 28, '#fff0a0', 'center');
  if (S.help) {
    // two columns over the room's air, clear of the hero standing on the floor
    const rows = Math.ceil(TRAIN_KEYS.length / 2), y0 = 41, lh = 9;
    g.globalAlpha = 0.75; g.fillStyle = '#07050d'; g.fillRect(4, y0 - 3, W - 8, rows * lh + 4); g.globalAlpha = 1;
    TRAIN_KEYS.forEach(([k, what, sw], i) => {
      const x = i < rows ? 8 : 166, y = y0 + (i % rows) * lh;
      drawText(g, k, x, y, '#7af8ff');
      const w = drawText(g, what, x + 20, y, '#e8e4f4');
      if (sw) drawText(g, S[sw] ? 'ON' : 'OFF', x + 24 + w, y, S[sw] ? '#a0ffa0' : '#8a84a0');
    });
  }
}

// ---------------------------------------------------------------- 65-map.js
/* ==========================================================================
 * 65-map.js \u2014 the World Map (SPEC 7.2): every level is a node on a winding
 * path over biome-tinted land, in zone order, ending at the locked gate.
 * The hero walks between nodes; Enter plays the selected level.
 * ======================================================================== */

const MAP_DX = 60;          // px between nodes
const MAP_X0 = 52;          // first node
const MAP_TOP = 16, MAP_BOT = 114; // map area (the info card sits below)
const MAP_BIOME_NAME = { forest: 'Forest', caves: 'Caves', desert: 'Desert', snow: 'Snow peaks', swamp: 'Swamp', sky: 'Sky islands', autumn: 'Autumn ruins', hell: 'Unemployment Hell' };
const MAP_KIND = { applied: 'Run', response: 'Hunt', interview: 'Boss keep', offer: 'Golden castle', rejected: 'Forge' };
const CHALLENGE_SHORT = { nodamage: 'No damage', allcoins: 'Every coin', speed: 'Beat par' }; // the Level Complete tally

function mapNodeY(i) { return Math.round(70 + Math.sin(i * 1.15 + 0.5) * 17 + Math.sin(i * 0.37) * 5); }

function buildMapNodes() {
  // levels in order, with a rest stop (town, inn, farm or camp) after every 5th one (66-town.js)
  const townAfter = new Map((G.towns || []).map((t) => [t.idx, t]));
  const nodes = [];
  for (const seg of G.segs) {
    nodes.push({ id: seg.zone.id, seg, biome: seg.biome });
    // a rest stop shows once the level before it is beaten, or when a later level is on the map already (the job tool
    // lists every level at once). User report 2026-12-19: the stop after level 15 showed as soon as 15 opened.
    const t = townAfter.get(seg.idx);
    if (t && (zoneIsCleared(seg) || seg.idx + 1 < G.segs.length)) nodes.push({ id: t.zone.id, seg: t, town: true, biome: t.biome });
  }
  nodes.forEach((nd, i) => { nd.x = MAP_X0 + i * MAP_DX; nd.y = mapNodeY(i); });
  const n = nodes.length;
  const last = n ? nodes[n - 1].biome : 'forest';
  nodes.push({ id: '__gate', gate: true, x: MAP_X0 + n * MAP_DX, y: mapNodeY(n), biome: last });
  return nodes;
}

// at least a screen wide: a short world (a new save, or the campaign's first level) left the right of the map black
function mapWidth(nodes) { return Math.max(W, nodes[nodes.length - 1].x + 70); }

function mapIndexOf(id) { return G.map ? G.map.nodes.findIndex((nd) => nd.id === id) : -1; }

function defaultMapSel(nodes) {
  for (let i = nodes.length - 2; i >= 0; i--) if (!zoneIsCleared(nodes[i].seg)) return i; // newest uncleared level
  return Math.max(0, nodes.length - 2); // all cleared: the last level (or the gate when there are none)
}

/* ---------------- opening / world changes ---------------- */
function openMap(opts) {
  opts = opts || {};
  const nodes = buildMapNodes();
  let sel = -1, unlock = null;
  const old = G.map;
  G.map = { nodes, sel: 0, hx: 0, hy: 0, face: 1, walk: null, camX: 0, t: 0, unlock: null, stamp: null, banner: null, fx: [], terrain: null, terrainKey: '' };
  if (opts.focusId) sel = mapIndexOf(opts.focusId);
  let walkTo = -1;
  if (G.pendingUnlock) {
    const k = mapIndexOf(G.pendingUnlock);
    if (k >= 0) {
      sel = k; unlock = G.pendingUnlock;
      // a rest stop right after the level just beaten: walk there first, not past it to the new level
      // (user report 2026-12-19: the hero skipped the rest area)
      const from = opts.focusId ? mapIndexOf(opts.focusId) : -1;
      if (from >= 0 && from + 1 < k && nodes[from + 1].town) { sel = from; walkTo = from + 1; }
    }
    G.pendingUnlock = null;
  }
  if (sel < 0 && old && old.nodes[old.sel]) sel = mapIndexOf(old.nodes[old.sel].id);
  if (sel < 0) sel = defaultMapSel(nodes);
  const m = G.map;
  m.sel = sel; m.hx = nodes[sel].x; m.hy = nodes[sel].y;
  m.camX = mapCamTarget();
  if (unlock) mapUnlockAnim(unlock, walkTo);
  if (opts.stampId && mapIndexOf(opts.stampId) >= 0) m.stamp = { id: opts.stampId, t: 0, star: !!opts.star };
  G.state = 'map'; G.paused = false; G.autoPaused = false;
  G.card = null; G.bossCard = null; G.message = null; G.hero = null;
  G.particles = []; G.projectiles = []; G.ambient = [];
  G.fade = { t: 0, len: 30, color: '#000000', peak: 0 };
  emit({ type: 'mapOpened' });
}

/** setWorld changed the zone list. `fresh`: levels that weren't there before. */
function mapWorldChanged(fresh) {
  const newest = fresh.length ? fresh[fresh.length - 1].zone.id : null;
  if (!G.map) { if (newest && G.started) G.pendingUnlock = newest; return; }
  const m = G.map;
  const selId = m.nodes[m.sel] ? m.nodes[m.sel].id : null;
  m.nodes = buildMapNodes();
  m.terrain = null;
  let k = selId ? mapIndexOf(selId) : -1;
  if (k < 0) k = defaultMapSel(m.nodes);
  m.sel = k;
  if (!m.walk) { m.hx = m.nodes[k].x; m.hy = m.nodes[k].y; }
  if (newest) {
    if (G.state === 'map') mapUnlockAnim(newest);
    else G.pendingUnlock = newest;
  }
}

/** The "NEW LEVEL UNLOCKED!" banner and sparkle for level `id`; the hero walks to it, or to `walkK` (a rest stop
 *  on the way) when given. */
function mapUnlockAnim(id, walkK) {
  const m = G.map, k = mapIndexOf(id);
  if (k < 0) return;
  m.unlock = { id, t: 0 };
  const seg = m.nodes[k].seg;
  m.banner = { t: 0, len: 170, title: 'NEW LEVEL UNLOCKED!', sub: seg ? seg.company + ' - ' + seg.title : '' };
  Sound.sfx('unlock');
  mapWalkTo(walkK != null && walkK >= 0 ? walkK : k);
}

/* ---------------- movement ---------------- */
function mapWalkTo(k) {
  const m = G.map;
  k = clamp(k, 0, m.nodes.length - 1);
  if (k === m.sel && !m.walk) return;
  const to = m.nodes[k];
  const dist = Math.hypot(to.x - m.hx, to.y - m.hy);
  m.walk = { fx: m.hx, fy: m.hy, t: 0, len: Math.max(8, Math.round(dist / 2.2)) };
  if (to.x !== m.hx) m.face = to.x > m.hx ? 1 : -1;
  m.sel = k;
  Sound.sfx('menuMove');
}

/** \u2191/\u2193 follow the path where it turns: go to the neighbour that lies in that direction. */
function mapVertical(dir) {
  const m = G.map, cur = m.nodes[m.sel];
  let best = -1, bestDy = 3;
  for (const k of [m.sel - 1, m.sel + 1]) {
    const nd = m.nodes[k];
    if (!nd) continue;
    const dy = (nd.y - cur.y) * dir;
    if (dy > bestDy) { bestDy = dy; best = k; }
  }
  if (best >= 0) mapWalkTo(best);
  else mapWalkTo(m.sel + (dir < 0 ? -1 : 1));
}

function mapCamTarget() {
  const m = G.map;
  return clamp(Math.round(m.hx - W / 2), 0, Math.max(0, mapWidth(m.nodes) - W));
}

function mapEnter() {
  const m = G.map, nd = m.nodes[m.sel];
  if (!nd || m.walk) return;
  if (nd.gate) {
    Sound.sfx('gate');
    showMessage(gameText('gateMessage'), 200);
    if (G.gateCooldown <= 0) { emit({ type: 'gateInteract' }); G.gateCooldown = 60; }
    return;
  }
  Sound.sfx('menuSelect');
  const seg = nd.seg;
  G.fade = { t: 0, len: 40, color: '#000000', peak: 20, mid: () => enterLevel(seg) };
}

function updateMap(P) {
  const m = G.map;
  if (!m) return;
  m.t++;
  if (!G.fade || !G.fade.mid) {
    if (P.right) mapWalkTo(m.sel + 1);
    else if (P.left) mapWalkTo(m.sel - 1);
    else if (P.up) mapVertical(-1);
    else if (P.down) mapVertical(1);
    if (P.start || P.jump || P.attack || P.interact) mapEnter();
  }
  if (m.walk) {
    const w = m.walk, to = m.nodes[m.sel];
    w.t++;
    const k = clamp(w.t / w.len, 0, 1);
    m.hx = lerp(w.fx, to.x, k); m.hy = lerp(w.fy, to.y, k);
    if (w.t % 12 === 6) Sound.sfx('mapStep');
    if (k >= 1) m.walk = null;
  }
  const tx = mapCamTarget();
  m.camX += (tx - m.camX) * 0.14;
  if (Math.abs(tx - m.camX) < 0.3) m.camX = tx;
  // effects
  if (m.unlock) {
    m.unlock.t++;
    const nd = m.nodes[mapIndexOf(m.unlock.id)];
    if (nd && m.unlock.t % 6 === 0 && m.unlock.t < 90) mapSparks(nd.x, nd.y - 8, 4, ['#fff0a0', '#7af8ff', '#ffffff']);
    if (m.unlock.t > 120) m.unlock = null;
  }
  if (m.stamp) {
    m.stamp.t++;
    if (m.stamp.t === 24) { Sound.sfx('starStamp'); const nd = m.nodes[mapIndexOf(m.stamp.id)]; if (nd) mapSparks(nd.x + 8, nd.y - 20, 12, ['#fff0a0', '#f0c040', '#ffffff']); }
    if (m.stamp.t > 90) m.stamp = null;
  }
  if (m.banner) { m.banner.t++; if (m.banner.t >= m.banner.len) m.banner = null; }
  for (const p of m.fx) { p.x += p.vx; p.y += p.vy; p.vy += 0.05; p.life--; }
  m.fx = m.fx.filter((p) => p.life > 0);
}

function mapSparks(x, y, n, cols) {
  const m = G.map;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = 0.6 + Math.random() * 1.4;
    m.fx.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 0.6, life: 20 + Math.random() * 16, c: cols[i % cols.length] });
  }
}

function mapClick(p) {
  const m = G.map;
  if (!m) return;
  if (m.picker) { heroPickerClick(p); return; }
  if (p.y < 12 && p.x > W - 5 - textWidth(MAP_HERO_HINT, 'small') - 3) { openHeroPicker(); return; } // the "Z HERO" hint
  if (p.y < MAP_TOP || p.y > MAP_BOT + 4) return;
  const wx = p.x + Math.round(m.camX);
  let best = -1, bd = 16;
  m.nodes.forEach((nd, i) => { const d = Math.abs(nd.x - wx); if (d < bd && p.y > nd.y - 26 && p.y < nd.y + 10) { bd = d; best = i; } });
  if (best < 0) return;
  if (best === m.sel && !m.walk) mapEnter();
  else mapWalkTo(best);
}

/* ---------------- terrain (pre-rendered once per world change) ---------------- */
function mapBiomeAt(nodes, x) {
  const i = clamp(Math.round((x - MAP_X0) / MAP_DX), 0, nodes.length - 1);
  return nodes[i].biome || 'forest';
}

/** An area's land colours on the World Map (its ground tiles, unless it sets its own). */
function mapLand(biome) { const B = BIOMES[biome] || BIOMES.forest; return B.mapLand || B.tile; }

function buildMapTerrain() {
  const m = G.map, nodes = m.nodes;
  const key = nodes.map((nd) => nd.id + ':' + nd.biome).join('|');
  if (m.terrain && m.terrainKey === key) return m.terrain;
  const w = mapWidth(nodes);
  const c = makeCanvas(w, H), g = ctx2d(c), d = painter(g);
  // sea
  g.fillStyle = '#2a5896'; g.fillRect(0, 0, w, H);
  for (let y = 0; y < H; y += 2) for (let x = (y * 7) % 11; x < w; x += 11 + ((x * 13 + y) % 5)) if ((x + y * 3) % 7 < 2) d.r(x, y, 2, 1, '#3a6aa8');
  const shoreT = (x) => Math.round(30 + Math.sin(x * 0.045) * 4 + Math.sin(x * 0.13 + 1) * 2);
  const shoreB = (x) => Math.round(106 + Math.sin(x * 0.06 + 2) * 3 + Math.sin(x * 0.17) * 2);
  // land, one column at a time; neighbouring biomes dither into each other
  for (let x = 0; x < w; x++) {
    const rel = (x - MAP_X0) / MAP_DX;
    const i = clamp(Math.round(rel), 0, nodes.length - 1);
    const frac = rel - Math.floor(rel);
    let biome = nodes[i].biome || 'forest';
    const yT = shoreT(x), yB = shoreB(x);
    // shallow water rim
    d.r(x, yT - 2, 1, 2, '#4a86c0'); d.r(x, yB + 4, 1, 2, '#4a86c0');
    for (let y = yT; y < yB; y++) {
      let b = biome;
      // dither band around the midpoint between two nodes
      if (frac > 0.38 && frac < 0.62 && rel > 0 && rel < nodes.length - 1) {
        const lo = nodes[Math.floor(rel)].biome, hi = nodes[Math.ceil(rel)].biome;
        const th = (BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
        b = (frac - 0.38) / 0.24 > th ? hi : lo;
      }
      const T = mapLand(b);
      g.fillStyle = y === yT ? T.topL : (y < yT + 3 ? T.top : ((x * 5 + y * 3) % 23 === 0 ? T.topD : T.top));
      g.fillRect(x, y, 1, 1);
    }
    const T = mapLand(biome);
    d.r(x, yB, 1, 4, T.fill); d.r(x, yB + 3, 1, 1, T.fillD);
  }
  // little landmarks per biome, away from the path
  const pathY = (x) => {
    const k = clamp(Math.floor((x - MAP_X0) / MAP_DX), -1, nodes.length - 1);
    if (k < 0) return nodes[0].y;
    const a = nodes[k], b = nodes[k + 1] || a;
    return lerp(a.y, b.y, clamp((x - a.x) / MAP_DX, 0, 1));
  };
  const rng = makeRng(hashStr(key) || 7);
  for (let x = 10; x < w - 10; x += 9 + Math.floor(rng.next() * 8)) {
    const py = pathY(x);
    const near = nodes.some((nd) => Math.abs(nd.x - x) < 16);
    for (const side of [-1, 1]) {
      if (rng.next() < 0.35) continue;
      const y = Math.round(py + side * (16 + rng.next() * 14));
      if (y < shoreT(x) + 8 || y > shoreB(x) - 2 || (near && Math.abs(y - py) < 24)) continue;
      drawMapLandmark(d, mapBiomeAt(nodes, x), x, y, rng);
    }
  }
  m.terrain = c; m.terrainKey = key;
  return c;
}

function drawMapLandmark(d, biome, x, y, rng) {
  const v = Math.floor(rng.next() * 3);
  switch (biome) {
    case 'forest':
      d.r(x, y - 3, 1, 3, '#5a3a20'); d.disk(x, y - 6, 3 + (v > 1 ? 1 : 0), '#2e8a3a'); d.disk(x - 1, y - 7, 2, '#4ab84a'); d.p(x - 2, y - 8, '#9ae86a');
      break;
    case 'caves':
      d.tri(x - 6, y, x, y - 9 - v, x + 6, y, '#6c7a8e'); d.tri(x - 3, y, x, y - 7 - v, x + 1, y, '#9aaabe'); d.r(x - 1, y - 3, 3, 3, '#140c1c');
      break;
    case 'desert':
      if (v === 0) { d.r(x, y - 7, 2, 7, '#3a8a4a'); d.r(x - 2, y - 5, 2, 2, '#3a8a4a'); d.r(x + 2, y - 4, 2, 2, '#3a8a4a'); }
      else { d.ellipse(x, y - 1, 6, 2, '#e0b878'); d.r(x - 3, y - 3, 5, 1, '#f8e4a8'); }
      break;
    case 'snow':
      d.tri(x - 6, y, x, y - 10 - v, x + 6, y, '#6a86b0'); d.tri(x - 3, y - 6 - v, x, y - 10 - v, x + 3, y - 6 - v, '#ffffff'); d.r(x - 6, y, 13, 1, '#4e6890');
      break;
    case 'swamp':
      if (v === 0) { d.ellipse(x, y - 1, 5, 2, '#2e4a3e'); d.r(x - 2, y - 2, 3, 1, '#4e6e56'); }
      else { d.r(x, y - 6, 1, 6, '#5a7a2c'); d.r(x + 2, y - 5, 1, 5, '#4a6a22'); d.r(x, y - 8, 2, 3, '#6a4a2a'); }
      break;
    case 'sky':
      d.ellipse(x, y - 3, 6, 3, '#ffffff'); d.ellipse(x - 3, y - 5, 3, 2, '#ffffff'); d.r(x - 5, y - 1, 11, 1, '#c0d0e8');
      break;
    case 'autumn':
      if (v === 0) { d.r(x - 2, y - 8, 4, 8, '#a8988a'); d.r(x - 3, y - 9, 6, 2, '#c8b8a8'); }
      else { d.r(x, y - 3, 1, 3, '#5a3a20'); d.disk(x, y - 6, 3, '#d86a2a'); d.p(x - 1, y - 8, '#f0a030'); }
      break;
    case 'hell': // office leftovers: a filing cabinet, a water cooler, a cubicle wall
      if (v === 0) { d.r(x - 2, y - 7, 5, 7, '#6a6a78'); d.r(x - 2, y - 7, 1, 7, '#8a8a98'); d.r(x - 2, y - 4, 5, 1, '#3e3e4c'); d.p(x, y - 6, '#c8c8d4'); d.p(x, y - 2, '#c8c8d4'); }
      else if (v === 1) { d.r(x - 1, y - 9, 3, 3, '#7ac8f0'); d.p(x - 1, y - 9, '#c8f0ff'); d.r(x - 2, y - 6, 5, 6, '#e8e4dc'); d.r(x - 2, y - 6, 1, 6, '#b8b4ac'); }
      else { d.r(x - 6, y - 5, 13, 5, '#7a5a68'); d.r(x - 6, y - 5, 13, 1, '#a88a98'); d.r(x - 1, y - 5, 1, 5, '#5a3a48'); d.r(x + 2, y - 3, 2, 2, '#f0e8a0'); }
      break;
    default: break;
  }
}

/* ---------------- drawing ---------------- */
function drawMapPath(g, a, b, gold, ox) {
  const dist = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.floor(dist / 5));
  for (let i = 1; i < n; i++) {
    const k = i / n, x = Math.round(lerp(a.x, b.x, k) - ox), y = Math.round(lerp(a.y, b.y, k) + Math.sin(k * Math.PI) * 3);
    if (x < -4 || x > W + 4) continue;
    g.fillStyle = '#3a2a1a'; g.fillRect(x, y + 1, 2, 1);
    g.fillStyle = gold ? '#ffd060' : '#f4e8c0'; g.fillRect(x, y, 2, 1);
  }
}

function drawMapNode(g, nd, i, ox) {
  const m = G.map;
  const x = Math.round(nd.x - ox), y = Math.round(nd.y);
  if (x < -30 || x > W + 30) return;
  const d = painter(g);
  const sel = i === m.sel;
  let bob = 0;
  if (m.unlock && m.unlock.id === nd.id) { const t = m.unlock.t; bob = t < 60 ? Math.round(Math.abs(Math.sin(t * 0.25)) * (12 - t / 6)) : 0; }
  // pad
  d.ellipse(x, y + 3, 10, 3, '#140c1c'); d.ellipse(x, y + 2, 9, 3, sel ? '#fff0a0' : '#c8b890'); d.ellipse(x, y + 1, 7, 2, sel ? '#fff8d0' : '#e0d4b0');
  if (sel) { const pr = 12 + Math.round(Math.sin(G.t * 0.12) * 1.5); g.strokeStyle = 'rgba(255,240,160,0.8)'; g.beginPath(); g.ellipse(x + 0.5, y + 2.5, pr, pr * 0.4, 0, 0, Math.PI * 2); g.stroke(); }
  const iy = y + 2 - bob;
  if (nd.gate) {
    g.drawImage(Spr.mapGate.r, x - 9, iy - 18);
    g.drawImage(Spr.mapSign.r, x + 9, iy - 15);
    return;
  }
  if (nd.town) {
    drawMapTownIcon(g, nd.seg.town.kind, x, iy);
    drawText(g, 'REST', x, y + 7, sel ? '#fff0a0' : '#e8d0a0', { align: 'center', outline: '#140c1c' });
    return;
  }
  const seg = nd.seg;
  switch (seg.milestone) {
    case 'applied': {
      g.drawImage(Spr.mapFlag.r, x - 6, iy - 14);
      const wav = Math.floor(G.t / 12) % 2;
      d.r(x - 3, iy - 13, 7 - wav, 4, seg.color); d.r(x - 3, iy - 13, 7 - wav, 1, shade(seg.color, 0.4));
      break;
    }
    case 'response': {
      const frames = Array.isArray(Spr.ghost) ? Spr.ghost : [Spr.ghost];
      const spr = frames[Math.floor(G.t / 16) % frames.length];
      if (spr) g.drawImage(spr.r, x - Math.round(spr.w / 2), iy - spr.h - 2 + Math.round(Math.sin(G.t * 0.08 + i) * 2));
      break;
    }
    case 'interview': {
      g.drawImage(Spr.mapTower.r, x - 8, iy - 20);
      const face = Spr.bossFace[seg.boss] || Spr.bossFace.imp;
      g.drawImage(face.r, x - 3, iy - 13);
      d.r(x - 1, iy - 23, 1, 3, '#6a4422'); d.r(x, iy - 23, 4, 2, seg.color);
      break;
    }
    case 'offer': g.drawImage(Spr.mapCastle.r, x - 11, iy - 20); break;
    case 'rejected': g.drawImage(Spr.mapAnvil.r, x - 7, iy - 10); if (G.t % 30 < 3) d.p(x + 5, iy - 12, '#ffd060'); break;
    default: break;
  }
  // cleared marker + challenge star (stamped in after a fresh clear)
  const stamping = m.stamp && m.stamp.id === nd.id;
  const cleared = zoneIsCleared(seg);
  if (cleared && (!stamping || m.stamp.t >= 24)) {
    const pop = stamping && m.stamp.t < 34 ? 1 : 0;
    g.drawImage(Spr.medal.r, x + 5 - pop, iy - 24 - pop);
  } else if (stamping) {
    const k = m.stamp.t / 24;
    g.globalAlpha = clamp(k, 0, 1);
    g.drawImage(Spr.medal.r, x + 5, Math.round(iy - 24 - (1 - k) * 30));
    g.globalAlpha = 1;
  }
  if (zoneHasStar(seg)) g.drawImage(Spr.star.r, x - 13, iy - 23);
  drawText(g, String(seg.idx + 1), x, y + 7, sel ? '#fff0a0' : '#e8e0c8', { align: 'center', outline: '#140c1c' });
}

function drawMapHero(g, ox) {
  const m = G.map;
  const set = buildHeroSprites(G.heroInfo.cls || 'knight');
  const walking = !!m.walk;
  const pose = walking ? 'run' + (Math.floor(G.t / 3) % RUN_FRAMES) : 'idle' + (Math.floor(G.t / 16) % 4);
  const fr = set[pose] || set.idle0;
  const spr = fr[Math.floor(G.t / 8) % 2][m.face > 0 ? 0 : 1];
  const x = Math.round(m.hx - ox - 15), y = Math.round(m.hy + 6);
  g.fillStyle = 'rgba(20,12,28,0.45)'; g.fillRect(x - 4, y - 1, 9, 2);
  g.drawImage(spr, x - 16 - HERO_PAD, y - 31 - HERO_PAD);
}

function drawMapCampfire(g, ox) {
  const m = G.map, first = m.nodes[0];
  const x = Math.round(first.x - 34 - ox), y = Math.round(first.y + 4);
  if (x < -20 || x > W + 20) return;
  g.drawImage(Spr.logs.r, x - 9, y - 8);
  drawFlame(g, x, y - 4, G.t, 1);
  drawMapSmoke(g, x, y - 13, 0, 0.7);
}
/* Smoke from a chimney or a fire on the map (user report 2026-12-23: "smoke comes out of this house on the map more like
 * drops of water falling than smoke rings or billowing": it was 2 px squares in m.fx, whose gravity, meant for sparks,
 * turned them round and dropped them). Now a plume: each puff leaves small and quick, slows and swells as it rises,
 * curls from side to side, leans with the wind and thins out. Worked out from G.t alone, so nothing is stored; seed sets
 * where a plume is in its cycle, size its scale. */
const SMOKE_LIFE = 120, SMOKE_PUFFS = 7;
function drawMapSmoke(g, x, y, seed, size) {
  const d = painter(g), puffs = [];
  for (let k = 0; k < SMOKE_PUFFS; k++) puffs.push(((G.t + seed + (k * SMOKE_LIFE) / SMOKE_PUFFS) % SMOKE_LIFE) / SMOKE_LIFE);
  puffs.sort((a, b) => b - a); // the oldest behind
  for (const [dark, dy, c] of [[true, 1, '#8c88a0'], [false, 0, '#dcdae6']]) for (const a of puffs) { // a shaded underside, then the lit tops
    const up = (1 - Math.pow(1 - a, 1.7)) * 26 * size, lean = Math.pow(a, 1.5) * 10 * size, curl = Math.sin(a * 9 + seed) * 1.6 * a;
    const r = Math.round((0.8 + 3.4 * Math.sqrt(a)) * size * (a > 0.8 ? 1 - (a - 0.8) * 1.5 : 1));
    g.globalAlpha = a < 0.45 ? 0.95 : 0.95 * (1 - (a - 0.45) / 0.55);
    const px = Math.round(x + lean + curl), py = Math.round(y - up);
    if (r <= 1) d.r(px - 1, py - 1 + dy, dark ? 3 : 2, 2, c); // (a disk this small is a plus sign)
    else if (!dark && r === 2) d.r(px - 1, py - 1, 3, 2, c);
    else d.disk(px, py + dy, dark ? r : r - 1, c);
  }
  g.globalAlpha = 1;
}

function renderMap(g) {
  const m = G.map;
  if (!m) { g.fillStyle = '#07050d'; g.fillRect(0, 0, W, H); return; }
  const terrain = buildMapTerrain();
  const ox = Math.round(m.camX);
  g.drawImage(terrain, ox, 0, W, H, 0, 0, W, H);
  // sea glints
  for (let k = 0; k < 14; k++) {
    const gx = ((k * 97 + Math.floor(G.t / 40) * 31) % (W + 40)) - 20, gy = k % 2 ? 6 + (k * 7) % 18 : 124 + (k * 11) % 40;
    if ((G.t + k * 13) % 80 < 40) { g.fillStyle = '#7ab0e8'; g.fillRect(gx, gy, 3, 1); }
  }
  const nodes = m.nodes;
  // path: campfire -> nodes -> gate; walked (cleared) stretches are gold
  drawMapPath(g, { x: nodes[0].x - 34, y: nodes[0].y + 2 }, nodes[0], nodes[0].seg ? zoneIsCleared(nodes[0].seg) : false, ox);
  for (let i = 0; i < nodes.length - 1; i++) drawMapPath(g, nodes[i], nodes[i + 1], !!(nodes[i].seg && zoneIsCleared(nodes[i].seg) && nodes[i + 1].seg && zoneIsCleared(nodes[i + 1].seg)), ox);
  drawMapCampfire(g, ox);
  nodes.forEach((nd, i) => { if (i !== m.sel) drawMapNode(g, nd, i, ox); });
  drawMapNode(g, nodes[m.sel], m.sel, ox);
  drawMapHero(g, ox);
  for (const p of m.fx) {
    g.globalAlpha = clamp(p.life / 20, 0, 1);
    g.fillStyle = p.c; g.fillRect(Math.round(p.x - ox), Math.round(p.y), 1, 1);
  }
  g.globalAlpha = 1;
  // scroll hints
  if (ox > 2 && G.t % 40 < 26) drawText(g, '\u2190', 3, 62, '#fff0a0', { outline: '#140c1c' });
  if (ox < mapWidth(nodes) - W - 2 && G.t % 40 < 26) drawText(g, '\u2192', W - 8, 62, '#fff0a0', { outline: '#140c1c' });
  // top bar
  g.fillStyle = 'rgba(10,8,24,0.78)'; g.fillRect(0, 0, W, 12);
  drawText(g, 'WORLD MAP', 5, 3, '#fff0a0', { outline: '#140c1c' });
  const levels = G.segs.length;
  const done = nodes.filter((nd) => nd.seg && !nd.town && zoneIsCleared(nd.seg)).length;
  const sel = nodes[m.sel];
  let where = sel.gate ? 'THE GATE' : sel.town ? sel.seg.town.name.toUpperCase() : 'LEVEL ' + (sel.seg.idx + 1) + ' / ' + levels;
  const hint = '\u2190\u2192 CHOOSE  ENTER PLAY  ' + MAP_HERO_HINT, left = 5 + textWidth('WORLD MAP', 'small') + 8, right = W - 5 - textWidth(hint, 'small') - 8;
  const tally = '   ' + done + ' CLEARED';
  where = fitText(where, right - left - textWidth(tally, 'small'), 'small'); // a long town name gives way, the tally stays
  const mid = levels ? where + tally : 'NO LEVELS YET';
  drawText(g, fitText(mid, right - left, 'small'), Math.round((left + right) / 2), 3, '#e0d8f8', { align: 'center', outline: '#140c1c' });
  drawText(g, hint, W - 5, 3, '#b8b0d8', { align: 'right', outline: '#140c1c' });
  drawMapCard(g, sel);
  if (m.banner) {
    const b = m.banner, k = clamp(Math.min(b.t / 10, (b.len - b.t) / 14), 0, 1);
    const y = Math.round(BANNER.y - (1 - k) * 30);
    g.globalAlpha = k;
    panel(g, 40, y, W - 80, 24, '#1e1830', '#fff0a0');
    drawText(g, b.title, W / 2, y + 4, '#fff0a0', { align: 'center', font: 'big', outline: '#3a2008' });
    drawText(g, fitText(b.sub, W - 96, 'small'), W / 2, y + 15, '#ffffff', { align: 'center' });
    g.globalAlpha = 1;
  }
  drawMessageBox(g);
  drawHeroPicker(g);
}

/* ---------------- the hero picker: change class from the World Map (user request 2026-12-18) ----------------
 * C (the special key; or clicking "C HERO" in the top bar) opens it; \u2190/\u2192 choose, Enter/Z/X/E pick, Esc/C back. Picking swaps the
 * hero at once and sends { type: 'heroChanged', cls } so the app saves it. */
const MAP_HERO_HINT = 'C HERO';
const HERO_ORDER = ['knight', 'ranger', 'rogue', 'wizard', 'monk'];
const PICK = { pw: 292, ph: 126, py: 20, slotW: 54, slotH: 54 };

function openHeroPicker() {
  const m = G.map;
  if (!m || m.picker) return;
  m.picker = { sel: Math.max(0, HERO_ORDER.indexOf(G.heroInfo.cls)), t: 0 };
  Sound.sfx('menuSelect');
}

function updateHeroPicker(P) {
  const k = G.map.picker;
  k.t++;
  if (P.pause || P.special || P.quit) { G.map.picker = null; Sound.sfx('menuMove'); return; }
  if (P.left) { k.sel = (k.sel + HERO_ORDER.length - 1) % HERO_ORDER.length; Sound.sfx('menuMove'); }
  else if (P.right) { k.sel = (k.sel + 1) % HERO_ORDER.length; Sound.sfx('menuMove'); }
  else if (P.start || P.jump || P.attack || P.interact) pickHero(HERO_ORDER[k.sel]);
}

function pickHero(cls) {
  const m = G.map;
  m.picker = null;
  if (!CLASS_DEFS[cls] || cls === G.heroInfo.cls) { Sound.sfx('menuMove'); return; }
  setHero({ cls });
  Sound.sfx('menuSelect');
  mapSparks(m.hx, m.hy - 12, 16, ['#ffffff', '#fff0a0', '#7af8ff']);
  const tip = (CLASS_TIPS[cls] || '').replace(/^[A-Z]+: /, '').split('. ')[0];
  m.banner = { t: 0, len: 150, title: 'NOW PLAYING: ' + CLASS_DEFS[cls].name.toUpperCase(), sub: tip };
  emit({ type: 'heroChanged', cls });
}

function pickerSlotAt(p) {
  const px = (W - PICK.pw) / 2, x0 = px + (PICK.pw - PICK.slotW * HERO_ORDER.length) / 2, y0 = PICK.py + 20;
  if (p.y < y0 || p.y > y0 + PICK.slotH) return -1;
  const i = Math.floor((p.x - x0) / PICK.slotW);
  return i >= 0 && i < HERO_ORDER.length ? i : -1;
}

function heroPickerClick(p) {
  const px = (W - PICK.pw) / 2;
  if (p.x < px || p.x > px + PICK.pw || p.y < PICK.py || p.y > PICK.py + PICK.ph) { G.map.picker = null; Sound.sfx('menuMove'); return; }
  const i = pickerSlotAt(p);
  if (i >= 0) pickHero(HERO_ORDER[i]);
}

function drawHeroPicker(g) {
  const k = G.map && G.map.picker;
  if (!k) return;
  g.fillStyle = 'rgba(10,6,20,0.6)'; g.fillRect(0, 0, W, H);
  const { pw, ph, py, slotW, slotH } = PICK, px = (W - pw) / 2;
  panel(g, px, py, pw, ph, '#1e1830', '#c8a060');
  drawText(g, 'CHOOSE YOUR HERO', W / 2, py + 6, '#fff0a0', { align: 'center', font: 'big', outline: '#3a2008' });
  const d = painter(g), x0 = px + (pw - slotW * HERO_ORDER.length) / 2, y0 = py + 20;
  HERO_ORDER.forEach((cls, i) => {
    const x = x0 + i * slotW, sel = i === k.sel, cur = cls === G.heroInfo.cls;
    d.r(x + 2, y0, slotW - 4, slotH, sel ? '#fff0a0' : '#140c1c'); d.r(x + 3, y0 + 1, slotW - 6, slotH - 2, sel ? '#3a3050' : '#2a2440');
    const set = buildHeroSprites(cls), flut = Math.floor(k.t / 8) % 2;
    const pose = sel ? 'run' + (Math.floor(k.t / 3) % RUN_FRAMES) : 'idle' + (Math.floor((k.t + i * 9) / 16) % 4);
    const fr = set[pose] || set.idle0;
    g.drawImage(fr[flut][0], x + Math.round(slotW / 2) - 16 - HERO_PAD, y0 + 2 - HERO_PAD);
    drawText(g, CLASS_DEFS[cls].name.toUpperCase(), x + Math.round(slotW / 2), y0 + 36, sel ? '#ffffff' : '#b8b0d8', { align: 'center' });
    const n = CLASS_DEFS[cls].hearts, hx = x + Math.round(slotW / 2) - Math.round((n * 4 - 1) / 2);
    for (let j = 0; j < n; j++) { d.r(hx + j * 4, y0 + 45, 3, 3, '#e8384a'); d.p(hx + j * 4, y0 + 45, '#ff9aa8'); }
    if (cur) drawText(g, 'NOW', x + slotW - 5, y0 + 3, '#7af8ff', { align: 'right', outline: '#140c1c' });
  });
  const tip = (CLASS_TIPS[HERO_ORDER[k.sel]] || '').replace(/^[A-Z]+: /, '');
  wrapText(tip, pw - 20, 'small').slice(0, 3).forEach((l, i) => drawText(g, l, px + 10, y0 + slotH + 5 + i * 7, '#d8d0ff'));
  drawText(g, '\u2190\u2192 CHOOSE   ENTER / X PICK   ESC / C BACK', W / 2, py + ph - 10, '#8a84a0', { align: 'center' });
}

function drawMapCard(g, nd) {
  const bx = 4, by = 117, bw = W - 8, bh = 60;
  if (!nd) return;
  if (nd.gate) {
    panel(g, bx, by, bw, bh, '#1e1830', '#c8a060');
    g.fillStyle = '#c8a060'; g.fillRect(bx + 1, by + 1, 3, bh - 2);
    drawText(g, "THE WORLD'S EDGE", bx + 10, by + 5, '#e8d0a0');
    drawText(g, 'The locked gate', bx + 10, by + 13, '#ffffff', { font: 'big' });
    drawText(g, gameText('gateLine'), bx + 10, by + 26, '#fff0a0');
    drawText(g, gameText('gateHint'), bx + 10, by + 35, '#b8b0d8');
    if (gameText('gateAction')) drawText(g, gameText('gateAction'), bx + 10, by + 47, '#7af8ff');
    return;
  }
  if (nd.town) { drawMapTownCard(g, nd.seg); return; }
  // Laid out to scan, not read (user request 2026-12-19: "make the UI on the world map more clear. It's a wall of
  // text"): the name, one row of tags (area, boss, modifiers with their icons), a hazards line and a new-foes line only
  // when there are any; on the right a small block of progress, the challenge beside its star.
  const seg = nd.seg, z = seg.zone, ex = seg.extras || { hazards: [], foes: [], elite: 0 };
  panel(g, bx, by, bw, bh, '#1e1830', seg.color);
  g.fillStyle = seg.color; g.fillRect(bx + 1, by + 1, 3, bh - 2);
  const d = painter(g), L = bx + 10, R = bx + bw - 6, DIV = R - 84, colR = DIV - 8;
  drawText(g, fitText('LEVEL ' + (seg.idx + 1) + ' \u00b7 ' + seg.company.toUpperCase(), colR - L, 'small'), L, by + 4, shade(seg.color, 0.5));
  drawText(g, fitText(seg.title, colR - L, 'big'), L, by + 11, '#ffffff', { font: 'big' });
  // tags
  let x = L;
  // a tag: [icon] text; with too little room left for the text, an icon alone (modifiers), else it is left out
  const tag = (text, col, ic, need) => {
    const room = colR - x - (ic ? 15 : 7), iconOnly = ic && room < (need || 18) && colR - x >= 12;
    if (!iconOnly && room < 18) return;
    const t = iconOnly ? '' : fitText(text, room, 'small'), w = iconOnly ? 12 : textWidth(t, 'small') + (ic ? 15 : 7);
    d.r(x, by + 23, w, 11, shade(col, -0.55)); d.r(x, by + 23, w, 1, shade(col, -0.25));
    if (ic) g.drawImage(ic, x + 2, by + 25);
    if (t) drawText(g, t, x + (ic ? 12 : 4), by + 26, col);
    x += w + 3;
  };
  // the area, plus the kind of level where it isn't said by a boss tag (a run says nothing)
  const kind = { offer: MAP_KIND.offer, rejected: MAP_KIND.rejected }[seg.milestone] || '';
  tag((MAP_BIOME_NAME[seg.biome] || seg.biome) + (kind ? ' \u00b7 ' + kind : ''), '#fff0a0');
  const mods = MODIFIER_IDS.filter((k) => seg.mods.has(k));
  const modRoom = mods.length * 15; // keep room for the modifiers' icons at least
  if (seg.milestone === 'interview') {
    const f = Spr.bossFace && Spr.bossFace[seg.boss], nm = (BOSS_INFO[seg.boss] || {}).name || '';
    tag(fitText('Boss: ' + nm, Math.max(30, colR - modRoom - x - 15), 'small'), '#ffb0a0', f && f.r); // gives way to the modifier icons
  }
  if (seg.milestone === 'response') tag('Hunt: Ghosting Ghost', '#d8d8ff');
  for (const k of mods) {
    const nm = (MOD_INFO[k] || {}).name || k, left = mods.length - mods.indexOf(k) - 1;
    tag(nm, '#d8c8ff', Spr.modIcon[k] && Spr.modIcon[k].r, textWidth(nm, 'small') + left * 15 + 1); // names while all still fit
  }
  // hazards, then new foes: only when there are some
  let y = by + 38;
  const hz = (ex.hazards || []).map((t) => HAZARD_INFO[t]).filter(Boolean);
  if (hz.length) {
    d.tri(L, y + 7, L + 4, y, L + 8, y + 7, '#ff9a50'); d.r(L + 4, y + 2, 1, 3, '#3a1008'); d.p(L + 4, y + 6, '#3a1008'); // a warning sign
    drawText(g, fitText(hz.join(', '), colR - L - 12, 'small'), L + 12, y + 1, '#ffb898');
    y += 10;
  }
  const foes = (ex.foes || []).map((t) => (ENEMY_INFO[t] || {}).name).filter(Boolean);
  if (ex.elite > 0) foes.push('elite foes');
  if (foes.length) {
    d.r(L - 1, y, 21, 9, '#1e5a3a'); drawText(g, 'NEW', L + 2, y + 2, '#a8ffc8');
    drawText(g, fitText(foes.join(', '), colR - L - 24, 'small'), L + 24, y + 2, '#a8e8c8');
  }
  // right block: progress
  d.r(DIV, by + 5, 1, bh - 10, shade(seg.color, -0.45));
  const RL = DIV + 7, cleared = zoneIsCleared(seg);
  if (cleared) { g.drawImage(Spr.medal.r, RL - 1, by + 3); drawText(g, 'CLEARED', RL + 11, by + 5, '#a0ffa0'); }
  else drawText(g, 'NOT CLEARED', RL, by + 5, '#8a84a0');
  // best time: a little clock
  d.disk(RL + 3, by + 19, 3, '#e0d8f8'); d.disk(RL + 3, by + 19, 2, '#2a2040'); d.r(RL + 3, by + 17, 1, 2, '#e0d8f8'); d.p(RL + 4, by + 19, '#e0d8f8');
  const best = Number(z.bestTime);
  drawText(g, best > 0 ? fmtTime(best) : '--:--', RL + 11, by + 17, best > 0 ? '#ffffff' : '#8a84a0');
  g.drawImage(Spr.coin[0].r, RL - 1, by + 25);
  const tot = Number(z.coinsTotal) || 0;
  drawText(g, (Number(z.bestCoins) || 0) + (tot ? ' / ' + tot : ''), RL + 11, by + 27, '#fff4b0');
  const ch = seg.challenge || {}, star = zoneHasStar(seg);
  g.drawImage((star ? Spr.star : Spr.starDim).r, RL, by + 36);
  drawText(g, fitText((CHALLENGE_SHORT[ch.type] || 'No challenge') + (ch.type === 'speed' ? ' ' + fmtTime(ch.par || 0) : ''), R - RL - 11, 'small'), RL + 11, by + 37, star ? '#f0d070' : '#c8c0e0');
  if (!G.map.walk && G.t % 50 < 34) drawText(g, 'ENTER: PLAY', R, by + 50, '#7af8ff', { align: 'right' });
}

// ---------------------------------------------------------------- 66-town.js
/* ==========================================================================
 * Towns (user request 2026-12-18): a rest stop on the map after every 5th level. Four kinds cycle
 * (town, inn, farm, camp). Each has 2-5 villagers who chat in speech bubbles (up to 8 lines each, not
 * interactive), a blacksmith (scrap -> +25% damage) and a merchant (coins -> hotbar items).
 * Blacksmiths and merchants come in five variants each.
 * ========================================================================== */

const TOWN_EVERY = 5;
const TOWN_LEN = 74; // tiles
const TOWN_KINDS = ['town', 'inn', 'farm', 'camp'];
const TOWN_KIND_NAME = { town: 'Town', inn: 'Inn', farm: 'Farm', camp: 'Camp' };
const TOWN_NAMES = {
  town: ['Hireford', 'Callback Crossing', 'Offerton', 'Referral Row', 'Networking Nook'],
  inn: ['The Second Interview Inn', 'The Hired Hand Inn', 'The Cover Letter Inn', 'The Onboarding Inn'],
  farm: ['Fresh Start Farm', 'Greenfield Farm', 'Harvest Hope Farm', 'Late Bloom Farm'],
  camp: ['Waypoint Camp', 'Hopeful Hollow', 'Lantern Rest', 'Signpost Camp'],
};

// looks: skin, hair (colour), style, hat, hatC, beard, top, bottom, boots, apron, build ('normal'|'short'|'stout'), item
const SMITHS = [
  { name: 'Brannoc Ironhand', look: { skin: '#e8b080', hair: '#5a3a24', style: 'bald', beard: '#8a4a24', top: '#5a6070', bottom: '#3a3448', apron: '#7a4a2a', item: 'hammer' },
    lines: ['Bring me scrap, I\'ll bring you an edge.', 'Steel remembers every swing.', 'That blade\'s seen some miles.', 'More scrap, more bite.'] },
  { name: 'Greta Emberbraid', look: { skin: '#f0c098', hair: '#d86a2a', style: 'braids', top: '#8a3a2a', bottom: '#4a3a30', apron: '#6a4422', item: 'hammer' },
    lines: ['Hot forge, sharp blade!', 'Scrap is just steel waiting for a purpose.', 'Mind the sparks, dear.', 'Let\'s make you dangerous.'] },
  { name: 'Old Tamsin', look: { skin: '#d8a07a', hair: '#e0e0e8', style: 'bun', top: '#4a5a6a', bottom: '#3a3a44', apron: '#5a3a20', item: 'hammer' },
    lines: ['Sixty years at this anvil.', 'Patience tempers steel and spirit.', 'Slow strokes make strong edges.', 'Back again? Good.'] },
  { name: 'Dvalin Stonebeard', look: { skin: '#e0a070', hair: '#c8783a', style: 'short', hat: 'helmet', beard: '#c8783a', top: '#6a5a3a', bottom: '#4a3a2a', apron: '#5a3a20', build: 'stout', item: 'hammer' },
    lines: ['Dwarven edge, human price!', 'Ha! That scrap will do nicely.', 'Hit harder, live longer.', 'My beard is fireproof. Mostly.'] },
  { name: 'Rook', look: { skin: '#c89070', hair: '#2a2a34', style: 'short', hat: 'hood', hatC: '#2a2a34', top: '#3a3a44', bottom: '#2a2a30', apron: '#4a3020', item: 'hammer' },
    lines: ['...Scrap. Then we talk.', 'I don\'t ask where the scrap comes from.', 'Sharp enough to cut a contract.', 'Make it count.'] },
];
const MERCHANTS = [
  { name: 'Pip the Peddler', awning: '#c83a3a', stock: [['potion'], ['bomb'], ['tonic'], ['elixir'], ['feather']],
    look: { skin: '#f0c098', hair: '#6a4a2a', style: 'short', hat: 'cap', hatC: '#3a8a4a', top: '#c8a060', bottom: '#4a5a7a', item: 'pack' },
    lines: ['Potions! Bombs! Tonics! Step right up!', 'Everything must go! Well, some things.', 'Coins for comfort, friend!', 'Best prices this side of the gate!'] },
  { name: 'Madame Orla', awning: '#8a3ab8', stock: [['potion', 24], ['elixir', 70], ['tonic'], ['ward'], ['feather', 140]],
    look: { skin: '#c88a6a', hair: '#2a1a2a', style: 'long', hat: 'headwrap', hatC: '#8a3ab8', top: '#5a2a6a', bottom: '#3a2a4a' },
    lines: ['My brews mend body and spirit.', 'A potion a day keeps the Ghost away.', 'Brewed fresh this morning.', 'Careful, the green one fizzes.'] },
  { name: 'Gus Gearbottom', awning: '#4a7a9a', stock: [['bomb', 32], ['whetstone', 52], ['ward'], ['potion']],
    look: { skin: '#e8b080', hair: '#a0a0a8', style: 'short', hat: 'cap', hatC: '#6a5a4a', beard: '#a0a0a8', top: '#7a6a4a', bottom: '#4a4a54', apron: '#4a4a54' },
    lines: ['Bombs! Handle with care. Or don\'t!', 'Whetstones, good for one sharpening.', 'Tinkering is my trade.', 'Boom sells. Boom always sells.'] },
  { name: 'Zara Sandstrider', awning: '#e0a030', stock: [['tonic', 40], ['potion'], ['whetstone'], ['bomb'], ['elixir']],
    look: { skin: '#a8704a', hair: '#2a1a14', style: 'long', hat: 'headwrap', hatC: '#e0c080', top: '#c8743c', bottom: '#6a4a2a', item: 'staff' },
    lines: ['Goods from every corner of the map.', 'The desert taught me to travel light.', 'Tonics for the long road.', 'Coin talks. I listen.'] },
  { name: 'Old Moss', awning: '#4a8a4a', stock: [['potion'], ['elixir'], ['tonic'], ['whetstone'], ['ward'], ['bomb']],
    look: { skin: '#d0a080', hair: '#d8d8c8', style: 'bald', hat: 'hood', hatC: '#4a6a3a', beard: '#d8d8c8', top: '#5a6a4a', bottom: '#3a4a30', item: 'staff' },
    lines: ['Hm? Oh, a customer.', 'Moss grows on rolling stones too, you know.', 'Take what you need.', 'I have a little of everything.'] },
];
const VILLAGERS = {
  farmer: { name: 'Farmer', look: { skin: '#e0a878', hair: '#8a5a2a', style: 'short', hat: 'straw', top: '#c8b070', bottom: '#4a6aa0', item: 'pitchfork' },
    lines: ['Planted forty applications this spring. Three sprouted.', 'Rejections are good for the soul, they say. So is rain.', 'My cousin got hired through networking. At a barn dance.', 'Follow up after a week. Same as checking the tomatoes.',
      'Don\'t eat the purple mushrooms past the swamp.', 'Hard work is never wasted. It just ripens slow.', 'That ATS Slime got into my cellar again.', 'Hay is for horses. Hope is for heroes.'] },
  elder: { name: 'Elder', look: { skin: '#e0b090', hair: '#e8e8f0', style: 'bald', beard: '#f0f0f8', top: '#7a6a8a', bottom: '#4a4058', item: 'staff' },
    lines: ['In my day we applied by carrier pigeon.', 'A cover letter is a love letter to a stranger.', 'The Ghosting Ghost has haunted this land for ages.', 'Every no clears the road to a yes.',
      'Rest while you can, young one.', 'I once interviewed with a dragon. Lovely fellow. Never called back.', 'Keep your sword sharp and your resume sharper.', 'The Golden Castle is real. I have seen its light.'] },
  child: { name: 'Child', look: { skin: '#f0c098', hair: '#e0b040', style: 'spiky', top: '#e05a5a', bottom: '#4a5a8a', build: 'short' },
    lines: ['Are you a real hero?!', 'When I grow up I want to be a Senior Hero!', 'I found a shiny coin in a crate!', 'Smash the pots! Mama says it is fine out there.',
      'What is a job market? Can I buy candy there?', 'The blacksmith let me hold a hammer once.', 'Bet you can\'t jump over the well!', 'Bats say weird words. SYNERGY!'] },
  guard: { name: 'Guard', look: { skin: '#d8a07a', hair: '#3a2a20', style: 'short', hat: 'helmet', top: '#a83a3a', bottom: '#4a4a5a', item: 'spear' },
    lines: ['Keep your blade up past the gate.', 'Monsters get tougher further out. Upgrade your gear.', 'Saw a Gatekeeper block a fireball with its face.', 'Strike from above. Shields don\'t cover the top.',
      'Quiet night. Too quiet.', 'Crates out there hide scrap. The smith turns it into sharpness.', 'Nine hours on shift. No overtime.', 'Stay safe out there, applicant.'] },
  bard: { name: 'Bard', look: { skin: '#f0c098', hair: '#8a4a2a', style: 'short', hat: 'pointy', hatC: '#3a8a5a', top: '#d0a030', bottom: '#6a3a8a', item: 'lute' },
    lines: ['Oh, the recruiter never wrote back...', 'I am composing a ballad of your quest!', 'What rhymes with resume? Nothing. Nothing does.', 'Tips for the bard? Coins and kind words.',
      'Every hero\'s story has a slow middle.', 'Apply, apply, and apply once more...', 'The Imp\'s phone screen lasted three verses.', 'Your theme song is coming along nicely.'] },
  innkeeper: { name: 'Innkeeper', look: { skin: '#e8b080', hair: '#8a4a2a', style: 'bun', top: '#f0e0c0', bottom: '#5a4a3a', apron: '#f8f8f0', item: 'mug' },
    lines: ['Rooms are free for heroes. Soup is not. Kidding!', 'A hot meal fixes a bad interview. Mostly.', 'A recruiter stayed here once. Never checked out.', 'Rest up. The road is long.',
      'Breakfast at dawn. Coffee is always on.', 'Mind the cellar stairs.', 'There is a corkboard of jobs by the door.', 'Come back anytime, hear?'] },
  scholar: { name: 'Scholar', look: { skin: '#e0b090', hair: '#5a3a2a', style: 'long', top: '#3a4a8a', bottom: '#3a4a8a', item: 'book' },
    lines: ['Tailor your skills to the posting. Mirror the keywords.', 'Quantify your impact. Slew 40 slimes beats slew slimes.', 'I am writing a treatise on the Lowball Goblin.', 'Statistically, persistence wins.',
      'A good question at the end of an interview is gold.', 'The Reorg Warlock bends the very laws of gravity.', 'Read up on a company before its boss fight.', 'Knowledge is power. So are bombs.'] },
  traveler: { name: 'Traveler', look: { skin: '#c89070', hair: '#4a3a2a', style: 'short', hat: 'hood', hatC: '#7a5a3a', top: '#6a7a4a', bottom: '#4a4a3a', item: 'pack' },
    lines: ['Came down from the Snow Peaks. Cold out there.', 'The sky islands float on pure optimism.', 'Heard there is work in the desert. Hot work.', 'Never travel without a potion.',
      'The merchant here has fair prices. Mostly.', 'I have been between quests a while. It happens.', 'Every map ends at a locked gate. Then it grows.', 'Safe travels, friend.'] },
};
const VILLAGER_IDS = Object.keys(VILLAGERS);

/* ---------------- town segments (built from the level list, one after every 5th level) ---------------- */
function buildTowns(segs) {
  const towns = [];
  for (let k = 1; k * TOWN_EVERY <= segs.length; k++) {
    const prev = segs[k * TOWN_EVERY - 1];
    const id = '__town_' + k;
    const seed = hashStr(String(prev.zone.id) + '|town|' + k);
    const rng = makeRng(seed);
    const kind = TOWN_KINDS[(k - 1) % TOWN_KINDS.length];
    const names = TOWN_NAMES[kind];
    const name = names[Math.floor((k - 1) / TOWN_KINDS.length) % names.length];
    const pool = VILLAGER_IDS.slice();
    if (kind === 'inn') pool.splice(pool.indexOf('innkeeper'), 1);
    const n = rng.int(2, 5);
    const villagers = kind === 'inn' ? ['innkeeper'] : [];
    while (villagers.length < n && pool.length) villagers.push(pool.splice(Math.floor(rng.next() * pool.length), 1)[0]);
    const T = { k, kind, name, smith: (k - 1) % SMITHS.length, merchant: (k + 1) % MERCHANTS.length, villagers };
    towns.push({
      kind: 'town', town: T, zone: { id, cleared: true }, idx: prev.idx, x0: 0, len: TOWN_LEN, biome: prev.biome,
      milestone: 'town', seed, mods: new Set(), boss: null, round: 1, company: name, seq: prev.seq, color: '#c8a060',
      title: name, challenge: { type: 'none' }, extras: { hazards: [], foes: [], elite: 0, warlocks: 0, hazardCount: 0 },
      key: 't|' + id + '|' + seed,
    });
  }
  return towns;
}

function isTown(seg) { return !!(seg && seg.kind === 'town'); }

/* ---------------- town layout ---------------- */
function generateTownGeo(seg) {
  const len = seg.len, T = seg.town, rng = makeRng((seg.seed ^ 0x70A1) >>> 0);
  const geo = newGeo(len);
  geo.hazards = []; geo.hzCols = new Set(); geo.breakables = []; geo.npcs = [];
  for (let c = 0; c < len; c++) geo.heights[c] = 3;
  const gy = surfY(3), X = (c) => c * TILE + 8;
  const prop = (type, c, extra) => geo.props.push(Object.assign({ type, town: true, x: X(c), y: gy }, extra || {}));
  geo.checkpoints.push({ x: X(2), y: gy, kind: 'start' });
  prop('townGate', 0, { side: -1, open: false }); // the village's edges (2026-12-19): closed to the west
  prop('townGate', len - 2, { side: 1, open: true }); // open to the east, where you walk out
  prop('startPost', 2);
  prop('sign', 5, { town: false, text: 'Welcome to ' + T.name + '. Rest, trade at the stalls, sharpen your weapon. The road goes on to the east.' });

  // buildings for the kind of rest stop
  const b = (type, c, v) => prop(type, c, { v: v || 0 });
  switch (T.kind) {
    case 'town': b('house', 11, 0); b('well', 19); b('house', 26, 1); b('house', 66, 2); break;
    case 'inn': b('inn', 13); b('logseat', 22); b('haystack', 25); b('house', 66, 1); break;
    case 'farm': b('barn', 12); b('crops', 22); b('haystack', 27); b('fence', 64); b('house', 68, 0); break;
    case 'camp': b('tent', 10, 0); b('campfire', 15); b('logseat', 18); b('tent', 24, 1); b('campfire', 64); b('tent', 68, 2); break;
    default: break;
  }
  // the smithy and the market stall
  b('smithy', 35, T.smith);
  prop('smithAnvil', 39);
  b('stall', 52, T.merchant);
  // lamp posts (lights in the dark)
  for (const c of [8, 30, 46, 58]) { prop('lamp', c); }
  prop('sign', len - 4, { town: false, text: 'The road onward. Walk east to return to the world map.' });
  geo.exitX = (len - 2) * TILE;

  // people: the smith by the anvil, the merchant behind the stall, villagers about town
  geo.npcs.push({ role: 'smith', v: T.smith, x: X(40) + 4, fixed: true });
  geo.npcs.push({ role: 'merchant', v: T.merchant, x: X(52), fixed: true });
  const spots = [16, 21, 28, 44, 48, 60, 63];
  for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(rng.next() * (i + 1)); [spots[i], spots[j]] = [spots[j], spots[i]]; }
  T.villagers.forEach((id, i) => geo.npcs.push({ role: 'villager', id, x: X(spots[i % spots.length]), range: 10 + rng.int(0, 18) }));

  const propCols = new Set(geo.props.map((p) => Math.floor(p.x / TILE)));
  addDecos(geo, rng, seg.biome, 1, len - 1, (cc) => propCols.has(cc) || propCols.has(cc - 1) || propCols.has(cc + 1));
  return geo;
}

function makeTownNpcs(geo) {
  return (geo.npcs || []).map((n) => {
    const def = n.role === 'smith' ? SMITHS[n.v] : n.role === 'merchant' ? MERCHANTS[n.v] : VILLAGERS[n.id];
    return { role: n.role, v: n.v, id: n.id, def, x: n.x, home: n.x, range: n.range || 0, fixed: !!n.fixed, face: -1, tx: null, wait: 60 + Math.floor(Math.random() * 120), walk: false, t: Math.floor(Math.random() * 100), li: Math.floor(Math.random() * def.lines.length), bubble: null, quiet: 0 };
  });
}

/* ---------------- per-frame town update ---------------- */
function updateTown(entry) {
  const rt = entry.rt, geo = entry.geo, h = G.hero, hx = h.x + h.w / 2;
  let near = null, nd = 40;
  for (const n of rt.npcs) { const d = Math.abs(n.x - hx); if (d < nd) { nd = d; near = n; } }
  for (const n of rt.npcs) {
    n.t++;
    n.walk = false;
    if (n.quiet > 0) n.quiet--;
    if (n.bubble) { n.bubble.t++; if (n.bubble.t > n.bubble.len || (n !== near && n.bubble.t > 30 && Math.abs(n.x - hx) > 70)) n.bubble = null; }
    const close = Math.abs(n.x - hx) < 56 && h.dead === 0;
    if (close) n.face = hx > n.x ? 1 : -1;
    else if (!n.fixed) {
      if (n.wait > 0) n.wait--;
      else if (n.tx == null) { n.tx = n.home + (Math.random() * 2 - 1) * n.range; }
      else if (Math.abs(n.tx - n.x) < 0.5) { n.tx = null; n.wait = 90 + Math.floor(Math.random() * 200); }
      else { const dir = Math.sign(n.tx - n.x); n.x += dir * 0.35; n.face = dir; n.walk = true; }
    } else if (n.t % 240 === 0) n.face = -n.face;
  }
  // the nearest person says something; one bubble at a time
  if (near && !near.bubble && near.quiet <= 0 && !G.shop) {
    for (const n of rt.npcs) if (n !== near) n.bubble = null;
    near.bubble = { text: near.def.lines[near.li % near.def.lines.length], t: 0, len: 200 };
    near.li++; near.quiet = 240;
  }
  if (rt.smithT > 0) rt.smithT--;
  // leaving: walk off the east edge
  if (!rt.leaving && geo.exitX != null && hx > geo.exitX && h.dead === 0) {
    rt.leaving = true; G.lockHero = true;
    G.fade = { t: 0, len: 40, color: '#000000', peak: 20, mid: () => toMapImpl() };
  }
}

/* ---------------- blacksmith and merchant menus ---------------- */
function openShop(kind) {
  const T = G.level && G.level.town;
  if (!T) return;
  G.shop = { kind, sel: 0, t: 0, note: '', noteT: 0, noteGood: true, who: kind === 'smith' ? SMITHS[T.smith] : MERCHANTS[T.merchant] };
  if (G.hero) G.hero.vx = 0;
  Sound.sfx('menuSelect');
}
function closeShop() { G.shop = null; Sound.sfx('menuMove'); }

function shopRows() {
  const s = G.shop;
  if (s.kind === 'smith') return G.gear && G.gear.tier > 0 ? ['upgrade', 'refit', 'leave'] : ['upgrade', 'leave']; // refit: 57-gear.js
  return s.who.stock.map((e) => e[0]).concat(['leave']);
}
function shopPrice(e) { return e[1] || ITEMS[e[0]].price; }

function shopNote(text, good) { const s = G.shop; s.note = text; s.noteT = 150; s.noteGood = good; }

function updateShop(P) {
  const s = G.shop;
  s.t++; if (s.noteT > 0) s.noteT--;
  const rows = shopRows();
  if (P.pause || P.quit) { closeShop(); return; }
  if (P.up || P.left) { s.sel = (s.sel + rows.length - 1) % rows.length; Sound.sfx('menuMove'); }
  if (P.down || P.right) { s.sel = (s.sel + 1) % rows.length; Sound.sfx('menuMove'); }
  if (P.attack || P.start || P.jump || P.interact) shopChoose(rows[s.sel]);
}

function shopChoose(row) {
  const s = G.shop, st = G.stash;
  if (row === 'leave') { closeShop(); return; }
  if (row === 'refit') { G.shop = null; openGearPick('refit', 0); return; } // change a gear choice for coins
  if (s.kind === 'smith') {
    const cost = smithCost(st.smith);
    if (st.scrap < cost) { shopNote('You need ' + cost + ' scrap. You have ' + st.scrap + '.', false); Sound.sfx('clink'); return; }
    st.scrap -= cost; st.smith++;
    stashChanged();
    shopNote('Done! Your attacks now deal +' + Math.round(st.smith * SMITH_PCT * 100) + '% damage.', true);
    Sound.sfx('forge'); shake(2);
    const a = G.entry && G.entry.rt.props.find((p) => p.type === 'smithAnvil');
    if (a) { sparks(a.x, a.y - 14, 18, ['#ffffff', '#ffd060', '#ff8a2a'], 3); G.entry.rt.smithT = 40; }
    return;
  }
  const e = s.who.stock.find((x) => x[0] === row);
  if (!e) return;
  const price = shopPrice(e), it = ITEMS[row];
  if (st.coins < price) { shopNote('Not enough coins: ' + it.name + ' costs ' + price + '.', false); Sound.sfx('clink'); return; }
  const why = hotbarNoRoom(row);
  if (why) { shopNote(why === 'max' ? 'You can carry ' + STACK_MAX + ' ' + it.name + ' at most.' : 'Hotbar full. Use something first.', false); Sound.sfx('clink'); return; }
  st.coins -= price;
  const slot = hotbarAdd(row);
  stashChanged();
  shopNote('Bought ' + it.name + '. It is on key ' + (slot + 1) + '.', true);
  Sound.sfx('coin');
}

/* ---------------- drawing: people ---------------- */
const NPC_SPR = new Map();
/** A 20x34 person (plus outline) facing right; frame 1 blinks. */
function npcSprite(look, frame) {
  const key = JSON.stringify(look) + '|' + frame;
  let s = NPC_SPR.get(key);
  if (s) return s;
  const c = makeCanvas(22, 36);
  const g = ctx2d(c), P = painter(g);
  const d = { r: (x, y, w, h, col) => P.r(x + 1, y + 1, w, h, col), p: (x, y, col) => P.p(x + 1, y + 1, col), disk: (x, y, r, col) => P.disk(x + 1, y + 1, r, col) };
  const L = Object.assign({ skin: '#e8b080', hair: '#5a3a24', style: 'short', hat: 'none', hatC: '#6a4a2a', beard: null, top: '#6a7a9a', bottom: '#3a3448', boots: '#3a2a20', apron: null, build: 'normal', item: 'none' }, look);
  const build = L.build;
  const headT = build === 'short' ? 15 : build === 'stout' ? 12 : 9;
  const torT = headT + 8, torH = build === 'short' ? 5 : build === 'stout' ? 7 : 9;
  const legT = torT + torH, legH = 31 - legT;
  const tw = build === 'stout' ? 10 : 8, tx = build === 'stout' ? 5 : 6;
  const topD = shade(L.top, -0.28);
  // back item: pack
  if (L.item === 'pack') { d.r(tx - 3, torT, 4, 7, '#8a6a3a'); d.r(tx - 3, torT, 4, 1, '#a8844a'); }
  // back arm
  d.r(tx - 1, torT + 1, 2, 6, topD); d.r(tx - 1, torT + 7, 2, 1, L.skin);
  // legs + boots
  d.r(tx + 1, legT, 2, legH, shade(L.bottom, -0.25)); d.r(tx + 4, legT, 2, legH, L.bottom);
  d.r(tx, 31, 3, 2, L.boots); d.r(tx + 4, 31, 3, 2, L.boots);
  // torso
  d.r(tx, torT, tw, torH, L.top); d.r(tx, torT, 2, torH, topD); d.r(tx, torT + torH - 2, tw, 1, '#5a4030');
  if (L.apron) { d.r(tx + 2, torT + 2, tw - 2, torH + 2, L.apron); d.r(tx + 2, torT + 2, tw - 2, 1, shade(L.apron, 0.25)); }
  // front arm + hand
  const ax = tx + tw - 1;
  d.r(ax, torT + 1, 2, 6, L.top); d.r(ax, torT + 7, 2, 2, L.skin);
  // head
  d.r(6, headT, 8, 8, L.skin); d.r(6, headT, 2, 8, shade(L.skin, -0.15));
  if (frame === 1) d.r(11, headT + 4, 2, 1, '#2a1a2a'); else { d.r(12, headT + 3, 1, 2, '#1a1020'); d.p(11, headT + 3, '#ffffff'); }
  d.p(13, headT + 5, shade(L.skin, -0.2)); d.r(11, headT + 6, 2, 1, shade(L.skin, -0.3));
  // hair
  switch (L.style) {
    case 'bald': d.r(6, headT + 2, 2, 3, L.hair); break;
    case 'long': d.r(6, headT - 1, 8, 3, L.hair); d.r(5, headT, 3, 10, L.hair); break;
    case 'braids': d.r(6, headT - 1, 8, 3, L.hair); d.r(6, headT, 2, 5, L.hair); d.r(4, headT + 3, 2, 9, L.hair); d.r(4, headT + 12, 2, 1, '#f0c040'); break;
    case 'bun': d.r(6, headT - 1, 8, 3, L.hair); d.r(6, headT, 2, 4, L.hair); d.r(4, headT - 2, 4, 3, L.hair); break;
    case 'spiky': d.r(6, headT - 1, 8, 3, L.hair); d.r(6, headT, 2, 4, L.hair); d.p(7, headT - 2, L.hair); d.p(10, headT - 2, L.hair); d.p(13, headT - 2, L.hair); break;
    default: d.r(6, headT - 1, 8, 3, L.hair); d.r(6, headT, 2, 5, L.hair);
  }
  if (L.beard) { d.r(10, headT + 5, 5, 4, L.beard); d.r(11, headT + 9, 3, 2, L.beard); d.r(11, headT + 4, 4, 1, L.beard); }
  // hats
  const hc = L.hatC;
  switch (L.hat) {
    case 'straw': d.r(6, headT - 4, 8, 3, '#e0b850'); d.r(6, headT - 2, 8, 1, '#a04030'); d.r(3, headT - 1, 14, 2, '#e8c860'); break;
    case 'hood': d.r(5, headT - 2, 10, 4, hc); d.r(5, headT, 3, 9, hc); d.r(13, headT, 2, 2, hc); break;
    case 'cap': d.r(6, headT - 2, 8, 3, hc); d.r(13, headT, 3, 1, shade(hc, -0.25)); break;
    case 'helmet': d.r(5, headT - 2, 10, 4, '#9aa4b8'); d.r(5, headT + 2, 2, 4, '#9aa4b8'); d.r(7, headT - 2, 5, 1, '#d0d8e8'); d.r(12, headT + 2, 1, 3, '#9aa4b8'); break;
    case 'pointy': d.r(6, headT - 2, 8, 3, hc); d.r(3, headT - 4, 5, 2, hc); d.r(11, headT - 7, 1, 5, '#f0f0f0'); break;
    case 'headwrap': d.r(5, headT - 2, 10, 4, hc); d.r(13, headT - 3, 3, 2, hc); d.r(5, headT - 1, 10, 1, shade(hc, 0.25)); break;
    default: break;
  }
  // held items (front hand at ax, torT + 7)
  const hy = torT + 7;
  switch (L.item) {
    case 'pitchfork': d.r(ax + 2, hy - 18, 1, 24, '#8a5a2a'); d.r(ax + 1, hy - 19, 3, 1, '#9aa0a8'); d.r(ax + 1, hy - 22, 1, 3, '#9aa0a8'); d.r(ax + 3, hy - 22, 1, 3, '#9aa0a8'); d.r(ax + 2, hy - 22, 1, 3, '#9aa0a8'); break;
    case 'staff': d.r(ax + 2, hy - 17, 1, 23, '#7a5a3a'); d.r(ax + 1, hy - 19, 3, 2, '#5a3a1a'); break;
    case 'spear': d.r(ax + 2, hy - 20, 1, 26, '#8a5a2a'); d.r(ax + 1, hy - 23, 3, 3, '#c8d0e0'); d.p(ax + 2, hy - 24, '#c8d0e0'); break;
    case 'lute': d.disk(ax + 1, hy + 1, 3, '#a8743a'); d.p(ax + 1, hy + 1, '#3a2010'); d.r(ax + 3, hy - 6, 1, 6, '#6a4422'); break;
    case 'hammer': d.r(ax + 1, hy - 3, 1, 8, '#6a4422'); d.r(ax - 1, hy - 5, 5, 3, '#7a7a8a'); d.r(ax - 1, hy - 5, 5, 1, '#a8a8b8'); break;
    case 'book': d.r(ax, hy - 2, 4, 5, '#7a3a2a'); d.r(ax + 1, hy - 1, 3, 3, '#f0e8d0'); break;
    case 'mug': d.r(ax + 1, hy - 1, 3, 4, '#c8a060'); d.r(ax + 1, hy - 2, 3, 1, '#ffffff'); d.p(ax + 4, hy, '#a8844a'); break;
    default: break;
  }
  outlineCanvas(c, '#140c1c');
  s = { r: c, l: flipCanvas(c) };
  NPC_SPR.set(key, s);
  return s;
}

function drawTownNpcs(g, rt, cx, cy) {
  for (const n of rt.npcs || []) {
    const x = Math.round(n.x - cx), y = Math.round(surfY(3) - cy);
    if (x < -30 || x > W + 30) continue;
    const blink = n.t % 200 < 6 ? 1 : 0;
    const s = npcSprite(n.def.look, blink);
    const bob = n.walk ? (Math.floor(n.t / 8) % 2) : (n.t % 90 < 45 ? 0 : 1);
    g.drawImage(n.face > 0 ? s.r : s.l, x - 11, y - 35 + bob);
    // the smith hammers after an upgrade
    if (n.role === 'smith' && rt.smithT > 0 && rt.smithT % 10 < 5) painter(g).r(x + (n.face > 0 ? 6 : -8), y - 24, 3, 3, '#ffd060');
  }
}

function drawTownBubbles(g, rt, cx, cy) {
  for (const n of rt.npcs || []) {
    if (!n.bubble) continue;
    const b = n.bubble;
    const a = clamp(Math.min(b.t / 6, (b.len - b.t) / 12), 0, 1);
    if (a <= 0) continue;
    const lines = wrapText(b.text, 104, 'small');
    const tw = Math.max(...lines.map((l) => textWidth(l, 'small'))) + 8, th = lines.length * 7 + 5;
    // above the head, with room for the hero's "\u2191 SHARPEN / TRADE / READ" prompt under it. It stays there (BANNER)
    const nx = Math.round(n.x - cx), top = Math.round(surfY(3) - cy) - 49;
    const bx = clamp(nx - Math.round(tw / 2), 2, W - tw - 2), by = top - th - 4;
    g.globalAlpha = a;
    const d = painter(g);
    d.r(bx, by, tw, th, '#140c1c'); d.r(bx + 1, by + 1, tw - 2, th - 2, '#f8f0e0');
    const tx = clamp(nx, bx + 4, bx + tw - 5);
    const tail = (o, i, w, c) => d.r(tx + o, by + th - 1 + i, w, 1, c);
    [5, 3, 1].forEach((w, i) => { tail(-(w >> 1) - 1, i, w + 2, '#140c1c'); tail(-(w >> 1), i, w, '#f8f0e0'); });
    tail(0, 3, 1, '#140c1c');
    lines.forEach((l, i) => drawText(g, l, bx + 4, by + 3 + i * 7, '#2a2030'));
    g.globalAlpha = 1;
  }
}

/* ---------------- drawing: buildings ---------------- */
const HOUSE_COLORS = [['#e8d8b8', '#b04a3a'], ['#d8e0e8', '#4a6a9a'], ['#f0e0c8', '#6a8a4a']];
const TENT_COLORS = ['#c84a3a', '#3a7ac8', '#d8a030'];

function stepRoof(d, L, B, w, rows, col, dark) {
  for (let i = 0; i < rows; i++) { const inset = i * 2; d.r(L + inset, B - i, w - inset * 2, 1, i % 3 === 0 ? dark : col); }
}

function drawTownProp(g, p, x, y, rt) {
  const d = painter(g), v = p.v || 0, OL = '#140c1c';
  switch (p.type) {
    case 'house': {
      const [wall, roof] = HOUSE_COLORS[v % HOUSE_COLORS.length], L = x - 28, B = y;
      d.r(L + 3, B - 31, 50, 31, OL); d.r(L + 4, B - 30, 48, 30, wall);
      d.r(L + 4, B - 30, 48, 2, '#6a4422'); d.r(L + 4, B - 2, 48, 2, '#6a4422'); for (const bx of [4, 26, 50]) d.r(L + bx, B - 30, 2, 30, '#6a4422');
      stepRoof(d, L - 1, B - 31, 58, 14, roof, shade(roof, -0.3));
      d.r(L + 40, B - 48, 6, 12, '#7a6a6a'); d.r(L + 39, B - 49, 8, 2, '#5a4a4a');
      d.r(L + 19, B - 17, 12, 17, OL); d.r(L + 20, B - 16, 10, 16, '#6a4422'); d.p(L + 28, B - 8, '#f0c040');
      for (const wx of [8, 36]) { d.r(L + wx - 1, B - 23, 10, 9, OL); d.r(L + wx, B - 22, 8, 7, '#ffe8a0'); d.r(L + wx + 3, B - 22, 1, 7, '#6a4422'); d.r(L + wx, B - 19, 8, 1, '#6a4422'); }
      if (G.t % 24 === 0 && rt) G.particles.push({ x: p.x + 15, y: p.y - 50, vx: 0.15, vy: -0.4, life: 60, max: 60, c: '#9a9098', s: 2, g: -0.002 });
      break;
    }
    case 'inn': {
      const L = x - 42, B = y;
      d.r(L + 3, B - 49, 78, 49, OL); d.r(L + 4, B - 48, 76, 48, '#e8d0a8');
      d.r(L + 4, B - 26, 76, 2, '#6a4422'); for (const bx of [4, 40, 78]) d.r(L + bx, B - 48, 2, 48, '#6a4422');
      stepRoof(d, L - 2, B - 49, 88, 17, '#8a4a3a', '#5a2a20');
      d.r(L + 60, B - 70, 7, 14, '#7a6a6a');
      d.r(L + 33, B - 21, 18, 21, OL); d.r(L + 34, B - 20, 16, 20, '#7a4a2a'); d.r(L + 41, B - 20, 2, 20, '#5a3018');
      for (const [wx, wy] of [[10, 44], [58, 44], [10, 20], [60, 20]]) { d.r(L + wx - 1, B - wy - 1, 12, 10, OL); d.r(L + wx, B - wy, 10, 8, '#ffe8a0'); d.r(L + wx + 4, B - wy, 2, 8, '#6a4422'); }
      // hanging sign
      d.r(L + 76, B - 40, 14, 2, '#3a2a20'); d.r(L + 82, B - 38, 1, 3, '#3a2a20');
      d.r(L + 76, B - 35, 14, 10, OL); d.r(L + 77, B - 34, 12, 8, '#c8a060');
      d.r(L + 80, B - 32, 4, 4, '#f0e0c0'); d.r(L + 84, B - 31, 1, 2, '#f0e0c0'); d.r(L + 80, B - 33, 4, 1, '#ffffff');
      drawText(g, 'INN', L + 42, B - 60, '#fff0a0', { align: 'center', outline: OL });
      break;
    }
    case 'barn': {
      const L = x - 35, B = y;
      d.r(L + 3, B - 37, 64, 37, OL); d.r(L + 4, B - 36, 62, 36, '#a83a2a');
      for (let i = 0; i < 62; i += 6) d.r(L + 4 + i, B - 36, 1, 36, '#8a2a20');
      stepRoof(d, L - 1, B - 37, 72, 16, '#6a2a24', '#4a1a18');
      d.r(L + 22, B - 26, 26, 26, '#f0e8e0'); d.r(L + 24, B - 24, 22, 24, '#8a2a20');
      d.line(L + 24, B - 24, L + 45, B - 1, '#f0e8e0'); d.line(L + 45, B - 24, L + 24, B - 1, '#f0e8e0');
      d.r(L + 30, B - 46, 10, 8, '#f0e8e0'); d.r(L + 31, B - 45, 8, 6, '#3a2020');
      break;
    }
    case 'tent': {
      const c = TENT_COLORS[v % TENT_COLORS.length], L = x - 18, B = y;
      for (let i = 0; i < 24; i++) { const w = 4 + Math.round(i * 1.3); d.r(x - Math.floor(w / 2) - 1, B - 24 + i, w + 2, 1, OL); d.r(x - Math.floor(w / 2), B - 24 + i, w, 1, i % 6 < 3 ? c : '#f0e8d8'); }
      d.r(x - 4, B - 12, 8, 12, '#2a1a14'); d.r(x - 1, B - 30, 2, 7, '#6a4422'); d.r(x + 1, B - 30, 4, 3, c);
      void L;
      break;
    }
    case 'smithy': {
      const L = x - 30, B = y;
      d.r(L + 3, B - 37, 56, 37, OL); d.r(L + 4, B - 36, 54, 36, '#7a7480');
      for (let r = 0; r < 6; r++) for (let c = 0; c < 9; c++) d.r(L + 4 + c * 6 + (r % 2) * 3, B - 36 + r * 6, 5, 5, (r + c) % 3 ? '#8a8490' : '#6a6470');
      stepRoof(d, L, B - 37, 62, 10, '#4a4a5a', '#3a3a48');
      d.r(L + 44, B - 56, 8, 18, '#5a5460'); d.r(L + 43, B - 57, 10, 2, '#3a3440');
      // forge mouth
      const fl = G.t % 12 < 6;
      d.r(L + 13, B - 21, 20, 21, OL); d.r(L + 14, B - 20, 18, 20, '#2a1a14');
      d.r(L + 16, B - 10, 14, 10, fl ? '#ff8a2a' : '#ffa040'); d.r(L + 18, B - 14, 10, 5, fl ? '#ffd060' : '#ffb040'); d.r(L + 20, B - 6, 6, 6, '#fff0a0');
      if (G.t % 10 === 0) G.particles.push({ x: p.x + 18, y: p.y - 58, vx: 0.1, vy: -0.5, life: 60, max: 60, c: '#6a6a6a', s: 2, g: -0.002 });
      drawText(g, 'SMITH', L + 31, B - 49, '#ffd0a0', { align: 'center', outline: OL });
      break;
    }
    case 'stall': {
      const M = MERCHANTS[v % MERCHANTS.length], L = x - 22, B = y;
      d.r(L + 2, B - 36, 3, 36, '#5a3a20'); d.r(L + 39, B - 36, 3, 36, '#5a3a20');
      for (let i = 0; i < 44; i += 4) { d.r(L + i, B - 40, 4, 9, OL); d.r(L + i, B - 39, 4, 7, (i / 4) % 2 ? '#f0e8d8' : M.awning); d.r(L + i + 1, B - 32, 2, 1, (i / 4) % 2 ? '#f0e8d8' : M.awning); }
      d.r(L + 1, B - 15, 42, 15, OL); d.r(L + 2, B - 14, 40, 14, '#a8743a'); d.r(L + 2, B - 14, 40, 2, '#d8a868');
      for (let i = 0; i < 5; i++) { const ic = itemIcon(M.stock[i % M.stock.length][0]); g.drawImage(ic.c, L + 4 + i * 8, B - 24); }
      break;
    }
    case 'smithAnvil': {
      g.drawImage(Spr.anvil.r, x - 14, y - 16);
      if (rt && rt.smithT > 0) { const up = rt.smithT % 10 < 5; d.r(x + 2, y - (up ? 30 : 22), 2, 10, '#6a4422'); d.r(x - 2, y - (up ? 32 : 24), 10, 4, '#7a7a8a'); }
      break;
    }
    case 'well': d.r(x - 11, y - 12, 22, 12, OL); d.r(x - 10, y - 11, 20, 11, '#8a8490'); d.r(x - 10, y - 11, 20, 2, '#a8a4b0'); d.r(x - 9, y - 26, 2, 15, '#6a4422'); d.r(x + 7, y - 26, 2, 15, '#6a4422'); d.r(x - 12, y - 29, 24, 4, '#8a4a3a'); d.r(x - 1, y - 24, 1, 8, '#c8c0b0'); d.r(x - 3, y - 17, 5, 4, '#7a5a3a'); break;
    case 'haystack': d.ellipse(x, y - 7, 13, 8, OL); d.ellipse(x, y - 7, 12, 7, '#e0c050'); d.r(x - 8, y - 10, 5, 1, '#f0e080'); d.r(x + 2, y - 6, 6, 1, '#c8a838'); d.r(x - 12, y - 1, 24, 1, '#a88828'); break;
    case 'crops': for (let i = -32; i <= 32; i += 8) { d.r(x + i - 3, y - 2, 7, 2, '#5a3a20'); const t = Math.floor(G.t / 30 + i) % 2; d.r(x + i, y - 9, 1, 7, '#4a9a3a'); d.r(x + i - 2 + t, y - 7, 2, 2, '#6aba4a'); d.r(x + i + 1, y - 5, 2, 2, '#6aba4a'); } break;
    case 'fence': for (let i = -24; i <= 24; i += 8) d.r(x + i, y - 12, 2, 12, '#8a5a2a'); d.r(x - 24, y - 10, 50, 2, '#a8743a'); d.r(x - 24, y - 5, 50, 2, '#a8743a'); break;
    case 'logseat': d.r(x - 10, y - 6, 20, 6, OL); d.r(x - 9, y - 5, 18, 5, '#8a5a2a'); d.r(x - 9, y - 5, 18, 1, '#a8743a'); d.disk(x + 9, y - 3, 2, '#c8a060'); break;
    case 'campfire': {
      d.r(x - 8, y - 3, 16, 3, '#6a4422'); d.r(x - 6, y - 5, 12, 2, '#5a3018');
      const f = Math.floor(G.t / 5) % 3;
      d.r(x - 4, y - 9 - f, 8, 5 + f, '#ff6a2a'); d.r(x - 2, y - 12 - f, 5, 6, '#ffa040'); d.r(x - 1, y - 9, 3, 4, '#fff0a0');
      if (G.t % 6 === 0) G.particles.push({ x: p.x + (Math.random() - 0.5) * 6, y: p.y - 12, vx: (Math.random() - 0.5) * 0.3, vy: -0.7, life: 24, max: 24, c: Math.random() < 0.5 ? '#ffd060' : '#ff8a2a', s: 1, g: -0.01 });
      break;
    }
    case 'townGate': {
      // a wooden gate in a palisade at each end of the village (user request 2026-12-19: show where the map ends):
      // closed on the west edge, swung open on the east, where the road leads on
      const out = p.side; // -1: the west edge, 1: the east edge (the palisade runs off that way)
      for (let i = 0; i < 6; i++) {
        const sx = x + out * (16 + i * 6) - 2;
        d.r(sx - 1, y - 31, 7, 31, OL); d.r(sx, y - 30, 5, 30, '#7a4a22'); d.r(sx, y - 30, 1, 30, '#9a6a3a');
        d.tri(sx - 1, y - 30, sx + 2, y - 36, sx + 6, y - 30, OL); d.tri(sx, y - 30, sx + 2, y - 35, sx + 5, y - 30, '#8a5a2a');
      }
      d.r(x + out * 16 - 2, y - 22, out * 38, 2, '#5a3418'); // a rail along the stakes
      for (const px of [-13, 9]) { d.r(x + px - 1, y - 41, 7, 41, OL); d.r(x + px, y - 40, 5, 40, '#6a4422'); d.r(x + px, y - 40, 1, 40, '#8a5a32'); }
      d.r(x - 15, y - 44, 31, 5, OL); d.r(x - 14, y - 43, 29, 3, '#8a5a2a'); d.r(x - 14, y - 43, 29, 1, '#a87a4a'); // lintel
      if (p.open) {
        // doors swung outward, the road showing through
        d.r(x - 9, y - 32, 3, 32, OL); d.r(x - 8, y - 31, 2, 31, '#a8743a');
        d.r(x + 6, y - 32, 3, 32, OL); d.r(x + 7, y - 31, 2, 31, '#a8743a');
        d.r(x - 2, y - 51, 7, 7, OL); d.r(x - 1, y - 50, 5, 5, '#f0d890'); d.r(x, y - 48, 3, 1, '#6a4422'); d.p(x + 2, y - 49, '#6a4422'); d.p(x + 2, y - 47, '#6a4422'); // an arrow sign: onward
      } else {
        d.r(x - 9, y - 32, 18, 32, OL); d.r(x - 8, y - 31, 16, 31, '#8a5a2a');
        for (const lx of [-4, 0, 4]) d.r(x + lx, y - 31, 1, 31, '#6a3e1e');
        for (const ly of [26, 10]) d.r(x - 8, y - ly, 16, 2, '#4a4458');
        d.p(x - 1, y - 16, '#c8c0b0'); d.p(x + 1, y - 16, '#c8c0b0');
      }
      break;
    }
    case 'lamp': {
      d.r(x - 1, y - 28, 3, 28, OL); d.r(x, y - 27, 1, 27, '#4a4458'); d.r(x - 3, y - 2, 7, 2, '#4a4458');
      d.r(x - 3, y - 34, 7, 7, OL); d.r(x - 2, y - 33, 5, 5, G.t % 40 < 37 ? '#ffe8a0' : '#ffd070'); d.r(x - 3, y - 35, 7, 1, '#4a4458');
      break;
    }
    default: break;
  }
}

/* ---------------- drawing: the shop menu ---------------- */
function drawShop(g) {
  const s = G.shop;
  if (!s) return;
  g.fillStyle = 'rgba(10,6,20,0.55)'; g.fillRect(0, 0, W, H);
  const pw = 256, ph = 150, px = (W - pw) / 2, py = 14;
  panel(g, px, py, pw, ph, '#1e1830', '#c8a060');
  // portrait
  const look = s.who.look, spr = npcSprite(look, s.t % 160 < 6 ? 1 : 0);
  const d = painter(g);
  d.r(px + 6, py + 6, 46, 74, '#140c1c'); d.r(px + 7, py + 7, 44, 72, '#2a2440');
  g.imageSmoothingEnabled = false;
  g.drawImage(spr.r, 0, 0, 22, 36, px + 7, py + 8, 44, 72);
  const role = s.kind === 'smith' ? 'BLACKSMITH' : 'MERCHANT';
  const L = px + 58, R = px + pw - 6;
  drawText(g, role, L, py + 6, '#c8a060');
  drawText(g, fitText(s.who.name, pw - 66, 'big'), L, py + 13, '#ffffff', { font: 'big' });
  const greet = s.who.lines[Math.floor(s.t / 260) % s.who.lines.length];
  wrapText('"' + greet + '"', pw - 66, 'small').slice(0, 2).forEach((l, i) => drawText(g, l, L, py + 24 + i * 7, '#d8d0ff'));
  const st = G.stash, rows = shopRows();
  if (s.kind === 'smith') {
    const cost = smithCost(st.smith);
    drawText(g, 'WEAPON DAMAGE  +' + Math.round(st.smith * SMITH_PCT * 100) + '%', L, py + 42, '#ffd060');
    drawText(g, 'Next sharpening: +' + Math.round(SMITH_PCT * 100) + '% damage for ' + cost + ' scrap', L, py + 52, '#ffffff');
    g.drawImage(scrapIcon().c, L, py + 61);
    drawText(g, 'You have ' + st.scrap + ' scrap', L + 10, py + 62, st.scrap >= cost ? '#a0ffa0' : '#ff9a9a');
    const btn = (label, i, bx) => {
      const sel = s.sel === i, w = textWidth(label, 'small') + 14;
      d.r(bx, py + 74, w, 13, sel ? '#fff0a0' : '#140c1c'); d.r(bx + 1, py + 75, w - 2, 11, sel ? '#5a4a20' : '#2a2440');
      drawText(g, label, bx + 7, py + 78, sel ? '#fff0a0' : '#b8b0d8');
      return w;
    };
    const w1 = btn('SHARPEN (' + cost + ' SCRAP)', 0, L);
    if (rows.includes('refit')) { const w2 = btn('REFIT GEAR', 1, L + w1 + 6); btn('LEAVE', 2, L + w1 + w2 + 12); }
    else btn('LEAVE', 1, L + w1 + 6);
  } else {
    drawText(g, 'Your coins: ' + st.coins, R, py + 6, '#fff4b0', { align: 'right' });
    let y = py + 40;
    rows.forEach((row, i) => {
      const sel = s.sel === i;
      if (sel) { d.r(L - 2, y - 2, R - L + 4, 11, '#3a3050'); d.r(L - 2, y - 2, 1, 11, '#fff0a0'); }
      if (row === 'leave') { drawText(g, 'LEAVE', L + 2, y + 1, sel ? '#fff0a0' : '#b8b0d8'); y += 11; return; }
      const e = s.who.stock.find((x) => x[0] === row), it = ITEMS[row], price = shopPrice(e);
      g.drawImage(itemIcon(row).c, L, y - 1);
      drawText(g, it.name, L + 12, y + 1, sel ? '#ffffff' : '#d8d0ff');
      const have = st.hotbar.reduce((n, x) => n + (x && x.id === row ? x.n : 0), 0);
      if (have) drawText(g, 'x' + have, L + 14 + textWidth(it.name, 'small') + 4, y + 1, '#8a84a0');
      drawText(g, String(price), R - 8, y + 1, st.coins >= price ? '#fff4b0' : '#a87070', { align: 'right' });
      g.drawImage(purseIcon().c, R - 7, y);
      y += 11;
    });
    // what the chosen item does, on its own line under the list
    const cur = rows[s.sel];
    if (cur && cur !== 'leave') drawText(g, fitText(ITEMS[cur].name + ': ' + ITEMS[cur].desc, R - L, 'small'), L, py + ph - 33, '#c8c0e0');
  }
  // the hotbar, as it stands
  const hy = py + ph - 22;
  drawText(g, 'HOTBAR', px + 8, hy + 4, '#8a84a0');
  for (let i = 0; i < HOTBAR_SLOTS; i++) {
    const x = px + 40 + i * 14, it = st.hotbar[i];
    d.r(x, hy, 13, 13, '#140c1c'); d.r(x + 1, hy + 1, 11, 11, it ? '#2a2440' : '#1e1a2c');
    if (it) { g.drawImage(itemIcon(it.id).c, x + 1, hy + 1); if (it.n > 1) drawText(g, String(it.n), x + 12, hy + 7, '#ffffff', { align: 'right', outline: '#140c1c' }); }
  }
  if (s.noteT > 0) drawText(g, fitText(s.note, pw - 104, 'small'), px + 100, hy + 4, s.noteGood ? '#a0ffa0' : '#ff9a9a');
  else drawText(g, s.kind === 'smith' ? '< > choose   C confirm   ESC leave' : 'UP/DOWN choose   C buy   ESC leave', px + 100, hy + 4, '#6a6488');
}

/* ---------------- the map: town nodes and their card ---------------- */
function drawMapTownIcon(g, kind, x, y) {
  const d = painter(g), OL = '#140c1c';
  switch (kind) {
    case 'inn': d.r(x - 8, y - 10, 16, 10, OL); d.r(x - 7, y - 9, 14, 9, '#e8d0a8'); for (let i = 0; i < 6; i++) d.r(x - 9 + i, y - 11 - i, 18 - i * 2, 1, '#8a4a3a'); d.r(x - 2, y - 5, 4, 5, '#7a4a2a'); d.r(x + 8, y - 8, 4, 4, '#c8a060'); break;
    case 'farm': d.r(x - 8, y - 10, 16, 10, OL); d.r(x - 7, y - 9, 14, 9, '#a83a2a'); for (let i = 0; i < 5; i++) d.r(x - 9 + i, y - 11 - i, 18 - i * 2, 1, '#6a2a24'); d.r(x - 3, y - 7, 6, 7, '#f0e8e0'); d.r(x - 2, y - 6, 4, 6, '#8a2a20'); break;
    case 'camp': for (let i = 0; i < 12; i++) { const w = 2 + i; d.r(x - Math.floor(w / 2) - 1, y - 12 + i, w + 2, 1, OL); d.r(x - Math.floor(w / 2), y - 12 + i, w, 1, i % 4 < 2 ? '#c84a3a' : '#f0e8d8'); } d.r(x + 6, y - 3, 4, 3, G.t % 10 < 5 ? '#ff8a2a' : '#ffd060'); break;
    default: d.r(x - 7, y - 9, 14, 9, OL); d.r(x - 6, y - 8, 12, 8, '#e8d8b8'); for (let i = 0; i < 6; i++) d.r(x - 8 + i, y - 10 - i, 16 - i * 2, 1, '#b04a3a'); d.r(x - 1, y - 5, 3, 5, '#6a4422');
  }
  // a chimney on the houses that smoke (a barn doesn't, and a camp has no roof): drawMapSmoke
  if (kind !== 'camp' && kind !== 'farm') {
    d.r(x + 2, y - 18, 5, 7, OL); d.r(x + 3, y - 16, 3, 5, '#8a7470'); d.r(x + 3, y - 16, 1, 5, '#a8928c'); d.r(x + 2, y - 17, 5, 1, '#b8a49c');
    drawMapSmoke(g, x + 4, y - 19, ((x + Math.round(G.map ? G.map.camX : 0)) * 7) % 50, 1); // (seeded by its place on the map, not the screen: scrolling must not jump it)
  }
}

/**
 * The rest stop's card, laid out like a level's (user request 2026-12-19: "fix the rest stop card too", after the
 * level card's "it's a wall of text"): the name, a row of tags (the kind of stop and its area, the blacksmith with an
 * anvil, the merchant with a bag), the merchant's wares as icons with prices; on the right the purse and the damage
 * the blacksmith has added, each beside its icon.
 */
function drawMapTownCard(g, seg) {
  const T = seg.town, bx = 4, by = 117, bw = W - 8, bh = 60, col = '#c8a060';
  panel(g, bx, by, bw, bh, '#1e1830', col);
  g.fillStyle = col; g.fillRect(bx + 1, by + 1, 3, bh - 2);
  const d = painter(g), L = bx + 10, R = bx + bw - 6, DIV = R - 84, colR = DIV - 8;
  drawText(g, 'REST STOP \u00b7 AFTER LEVEL ' + (seg.idx + 1), L, by + 4, '#e8d0a0');
  drawText(g, fitText(T.name, colR - L, 'big'), L, by + 11, '#ffffff', { font: 'big' });
  // tags, as on the level card: [icon] text, cut to fit
  let x = L;
  const tag = (text, c, draw) => {
    const room = colR - x - (draw ? 17 : 7);
    if (room < 18) return;
    const t = fitText(text, room, 'small'), w = textWidth(t, 'small') + (draw ? 17 : 7);
    d.r(x, by + 23, w, 11, shade(c, -0.55)); d.r(x, by + 23, w, 1, shade(c, -0.25));
    if (draw) draw(x + 2, by + 24);
    drawText(g, t, x + (draw ? 15 : 4), by + 26, c);
    x += w + 3;
  };
  const M = MERCHANTS[T.merchant];
  tag(TOWN_KIND_NAME[T.kind] + ' \u00b7 ' + (MAP_BIOME_NAME[seg.biome] || seg.biome), '#fff0a0');
  // first names: the anvil and the bag say who is who, and full names were cut off
  tag(SMITHS[T.smith].name.split(' ')[0], '#ffd0a0', (ix, iy) => g.drawImage(Spr.anvil.r, ix, iy + 2, 12, 7)); // the blacksmith
  tag(M.name.split(' ')[0], '#a8e8c8', (ix, iy) => g.drawImage(purseIcon().c, ix + 1, iy)); // the merchant
  // the merchant's wares as icons with their prices
  x = L;
  drawText(g, 'SELLS', L, by + 41, '#8a84a0');
  x = L + textWidth('SELLS', 'small') + 5;
  for (const e of M.stock) {
    const p = String(shopPrice(e)), w = 12 + textWidth(p, 'small');
    if (x + w > colR) break;
    g.drawImage(itemIcon(e[0]).c, x, by + 38);
    drawText(g, p, x + 12, by + 41, '#fff4b0');
    x += w + 7;
  }
  // right block: the purse and the blacksmith's work so far
  d.r(DIV, by + 5, 1, bh - 10, shade(col, -0.45));
  const RL = DIV + 7;
  drawText(g, 'YOUR PURSE', RL, by + 5, '#a8a0c0');
  g.drawImage(purseIcon().c, RL - 1, by + 14); drawText(g, String(G.stash.coins), RL + 11, by + 16, '#fff4b0');
  g.drawImage(scrapIcon().c, RL - 1, by + 24); drawText(g, String(G.stash.scrap), RL + 11, by + 26, '#d8e0f0');
  g.drawImage(Spr.anvil.r, RL - 2, by + 36, 12, 7);
  drawText(g, 'DAMAGE +' + Math.round(G.stash.smith * SMITH_PCT * 100) + '%', RL + 11, by + 36, '#ffd060');
  if (!G.map.walk && G.t % 50 < 34) drawText(g, 'ENTER: VISIT', R, by + 50, '#7af8ff', { align: 'right' });
}

// ---------------------------------------------------------------- 70-render.js
/* ==========================================================================
 * 70-render.js \u2014 draws the world, HUD, cards, menus, pause and title.
 * Everything renders into the 320x180 buffer, then is integer-scaled.
 * ======================================================================== */

let KEEP_WALL = null;
function keepWallTile() {
  if (KEEP_WALL) return KEEP_WALL;
  const c = makeCanvas(16, 16), d = painter(ctx2d(c));
  d.r(0, 0, 16, 16, '#3a3448');
  for (let y = 0; y < 16; y += 4) { d.r(0, y, 16, 1, '#2a2436'); const o = (y / 4) % 2 ? 0 : 8; d.r(o, y, 1, 4, '#2a2436'); d.r(o + 1, y + 1, 4, 1, '#463e56'); }
  KEEP_WALL = c;
  return c;
}

let LOGO = null;
function buildLogo() {
  if (LOGO) return LOGO;
  const text = 'JOB QUEST', S = 4;
  const tw = textWidth(text, 'big');
  const c = makeCanvas(tw * S + 8, 7 * S + 10), g = ctx2d(c);
  const grad = ['#fff8c8', '#fff0a0', '#ffe070', '#ffc840', '#f8a830', '#e88a20', '#c86818'];
  const src = textCanvas(text, 'big', '#ffffff', null);
  const sg = src.getContext('2d').getImageData(0, 0, src.width, src.height).data;
  // drop shadow
  for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) {
    if (sg[(y * src.width + x) * 4 + 3] === 0) continue;
    g.fillStyle = '#3a1a08'; g.fillRect(4 + x * S + 2, 4 + y * S + 3, S, S);
  }
  for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) {
    if (sg[(y * src.width + x) * 4 + 3] === 0) continue;
    for (let k = 0; k < S; k++) { g.fillStyle = grad[Math.min(6, Math.floor(((y * S + k) / (7 * S)) * 7))]; g.fillRect(4 + x * S, 4 + y * S + k, S, 1); }
    g.fillStyle = 'rgba(255,255,255,0.55)'; if (y === 0 || sg[((y - 1) * src.width + x) * 4 + 3] === 0) g.fillRect(4 + x * S, 4 + y * S, S, 1);
  }
  outlineCanvas(c, '#2a1004');
  LOGO = c;
  return c;
}

/* ---------------- background ---------------- */
function drawStrip(g, c, factor, cx, yoff) {
  let ox = -((cx * factor) % SW);
  if (ox > 0) ox -= SW;
  for (let x = ox; x < W; x += SW) g.drawImage(c, Math.round(x), Math.round(yoff));
}
/*
 * The backdrop at night (user report 2026-12-19: "night time should adjust the background to be darker. There is an
 * area of illumination, but it's daytime where illuminated"). The dark of drawNight is cut away around the hero and
 * the torches, which used to show the day sky through the hole. Now each biome's backdrop has a night version: every
 * layer shaded deep blue, and the sky gets stars and a moon where the sun was. It fades in with the night (fx.night).
 * Caves and Unemployment Hell are underground: shaded, but no stars or moon.
 */
const NIGHT_TINT = '#3a4274', NIGHT_SKY_TINT = '#262c58';
const NIGHT_LAYERS = {};
function nightShade(src, tint) {
  const c = makeCanvas(src.width, src.height), x = ctx2d(c);
  x.drawImage(src, 0, 0);
  x.globalCompositeOperation = 'multiply'; x.fillStyle = tint; x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'destination-in'; x.drawImage(src, 0, 0); // keep the layer's own see-through parts
  // back to normal drawing: left on, the stars drawn next wiped the whole night sky, so nothing covered the last
  // frame and the hero and the lights left trails (user report 2026-12-19)
  x.globalCompositeOperation = 'source-over';
  return c;
}
function buildNightLayers(biome) {
  if (NIGHT_LAYERS[biome]) return NIGHT_LAYERS[biome];
  const L = buildLayers(biome), B = BIOMES[biome] || BIOMES.forest;
  const under = biome === 'caves' || biome === 'hell';
  const sky = nightShade(L.sky, under ? NIGHT_TINT : NIGHT_SKY_TINT), sx = ctx2d(sky), d = painter(sx);
  if (!under) {
    const rng = makeRng(hashStr('stars-' + biome));
    for (let i = 0; i < 70; i++) {
      const x = rng.int(0, W - 1), y = rng.int(0, Math.floor(H * 0.6)), big = rng.next() < 0.12;
      const c = rng.next() < 0.3 ? '#c8d8ff' : rng.next() < 0.5 ? '#fff0c8' : '#ffffff';
      sx.globalAlpha = 0.45 + rng.next() * 0.55;
      if (big) { d.p(x, y, c); d.p(x - 1, y, c); d.p(x + 1, y, c); d.p(x, y - 1, c); d.p(x, y + 1, c); } else d.p(x, y, c);
    }
    sx.globalAlpha = 1;
    if (B.sun) { const px = sx.getImageData(222, 34, 1, 1).data; d.disk(250, 34, 14, 'rgb(' + px[0] + ',' + px[1] + ',' + px[2] + ')'); } // no sun at night
  }
  // the moon where the sun was (31-layers.js), drawn in front of the far clouds so they don't hide it
  let moon = null;
  if (!under) {
    moon = makeCanvas(32, 32); const mx = ctx2d(moon), m = painter(mx);
    mx.globalAlpha = 0.16; m.disk(16, 16, 15, '#c8d0f0'); mx.globalAlpha = 1; // a faint halo
    m.disk(16, 16, 9, '#f4f0d8'); m.disk(16, 16, 8, '#fffbe8'); m.p(12, 18, '#d8d4bc'); m.p(14, 13, '#d8d4bc'); m.r(18, 19, 2, 1, '#d8d4bc');
  }
  NIGHT_LAYERS[biome] = { sky, moon, far: nightShade(L.far, NIGHT_TINT), mid: nightShade(L.mid, NIGHT_TINT), near: nightShade(L.near, NIGHT_TINT) };
  return NIGHT_LAYERS[biome];
}
const BG_CLIMB = 110;
function drawLayers(g, L, cx, cy) {
  g.drawImage(L.sky, 0, 0);
  // (a tall map would slide the hills out of sight: the whole climb moves them BG_CLIMB px's worth at most)
  const span = WORLD_H - H, vy = (span - cy) * Math.min(1, BG_CLIMB / span);
  drawStrip(g, L.far, 0.12, cx + G.t * 0.05, -14 + vy * 0.15);
  if (L.moon) g.drawImage(L.moon, 234, 18);
  drawStrip(g, L.mid, 0.3, cx, -14 + vy * 0.3);
  drawStrip(g, L.near, 0.55, cx, -14 + vy * 0.5);
}
function drawLayerSet(g, biome, cx, cy) {
  const night = G.fx.night || 0, a = g.globalAlpha;
  if (night < 0.99) drawLayers(g, buildLayers(biome), cx, cy);
  if (night > 0.01) { g.globalAlpha = a * Math.min(1, night); drawLayers(g, buildNightLayers(biome), cx, cy); g.globalAlpha = a; }
}
function drawBackground(g, cx, cy) {
  drawLayerSet(g, G.bg.cur, cx, cy);
  if (G.bg.prev && G.bg.mix < 1) {
    g.globalAlpha = 1 - G.bg.mix;
    drawLayerSet(g, G.bg.prev, cx, cy);
    g.globalAlpha = 1;
  }
}

/* ---------------- the ghost's drained ground ---------------- */
const BLIGHT_FADE = 14 * TILE; // how far outside the clearing the grass has started to turn
/**
 * How drained the ground is at x (px in the level), 0 to 1: three quarters at the clearing's edges, all of it where the ghost
 * waits. When the ghost is beaten the life comes back, from the middle outward.
 */
function blightAt(entry, x) {
  const z = entry.geo.hunt; if (!z) return 0;
  const mid = (z.x0 + z.x1) / 2, half = (z.x1 - z.x0) / 2, d = Math.abs(x - mid);
  const v = d < half ? 1 - 0.25 * (d / half) : 0.75 * Math.max(0, 1 - (d - half) / BLIGHT_FADE);
  const b = entry.rt.boss;
  if (!b || !b.dead) return v;
  return v * clamp((d - (G.t - b.deadAt) * 3) / 64 + 1, 0, 1);
}
/** A bare, twisted tree (v: 0 to 2), drawn once. */
const DEAD_TREES = [];
function deadTree(v) {
  if (DEAD_TREES[v]) return DEAD_TREES[v];
  const c = makeCanvas(40, 48), d = painter(ctx2d(c)), O = '#1c1228', M = '#4a3a56', L = '#7a6688';
  // limbs: [x0, y0, x1, y1, thickness], from the root up; y 48 is the ground
  const limbs = [
    [[20, 48, 19, 30, 5], [19, 32, 22, 18, 4], [22, 20, 18, 6, 2], [21, 24, 32, 14, 2], [32, 14, 34, 7, 1], [28, 17, 35, 17, 1], [19, 31, 8, 22, 2], [8, 22, 7, 14, 1], [12, 25, 4, 25, 1]],
    [[19, 48, 21, 34, 4], [21, 35, 17, 22, 3], [17, 23, 23, 10, 2], [18, 26, 8, 17, 2], [8, 17, 9, 10, 1], [21, 34, 31, 26, 2], [31, 26, 31, 19, 1], [23, 11, 29, 6, 1]],
    [[20, 48, 18, 36, 5], [18, 37, 24, 26, 3], [24, 27, 33, 21, 2], [33, 21, 32, 14, 1], [18, 37, 11, 27, 2], [11, 27, 13, 18, 1], [11, 28, 4, 26, 1]],
  ][v];
  const draw = (grow, col, side) => { for (const [x0, y0, x1, y1, w] of limbs) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= n; i++) { const x = Math.round(lerp(x0, x1, i / n) - w / 2), y = Math.round(lerp(y0, y1, i / n)); if (side) d.r(x, y, 1, 1, col); else d.r(x - grow, y - grow, w + grow * 2, 1 + grow * 2, col); } } };
  draw(1, O); draw(0, M); draw(0, L, true);
  d.r(14, 46, 4, 2, M); d.r(22, 46, 4, 2, M); // roots
  return (DEAD_TREES[v] = c);
}

/* ---------------- decorations ---------------- */
/** The wall behind a room of a drawn map (41-maps.js): x its left edge, y its floor. Only the part on screen is drawn. */
const ROOM_LOOKS = {
  office: { wall: '#2a2236', alt: '#30283e', trim: '#463c56', base: '#1c1626' },
  lost: { wall: '#33291f', alt: '#3b3026', trim: '#6a5438', base: '#201810' },
  gap: { wall: '#1a1524', alt: '#1a1524' }, // (through a floor: a hole, behind lava)
  top: { wall: '#262a40', alt: '#2c314a', trim: '#465078', base: '#191c2c' },
};
function drawRoomWall(g, dc, x, y) {
  const d = painter(g), L = ROOM_LOOKS[dc.look] || ROOM_LOOKS.office, x0 = Math.max(0, x), x1 = Math.min(W, x + dc.w), top = y - dc.h;
  if (x1 <= x0 || y < 0 || top > H) return;
  d.r(x0, top, x1 - x0, dc.h, L.wall);
  for (let q = Math.floor((x0 - x) / 32) * 32; x + q < x1; q += 32) { const a = Math.max(x0, x + q), b = Math.min(x1, x + q + 16); if (b > a) d.r(a, top, b - a, dc.h, L.alt); }
  if (!L.trim) return;
  d.r(x0, top + 5, x1 - x0, 1, L.trim); d.r(x0, y - 30, x1 - x0, 1, L.trim); d.r(x0, y - 4, x1 - x0, 4, L.base);
  if (dc.look === 'top' && dc.h > 120) for (let q = 40; q < dc.w - 30; q += 112) { // windows onto the next climb: a little daylight, far up
    const wx = x + q; if (wx > W || wx < -40) continue;
    d.r(wx - 1, y - 72, 34, 34, L.trim); d.r(wx, y - 71, 32, 32, '#4a5a8a'); d.r(wx, y - 71, 32, 9, '#7a90c0'); d.r(wx, y - 48, 32, 9, '#38406a'); d.r(wx + 15, y - 71, 2, 32, L.trim); d.r(wx, y - 56, 32, 1, L.trim);
  }
  if (dc.label) { // a sign hung from the ceiling, dc.lx px in
    const w = textWidth(dc.label) + 14, sx = x + (dc.lx || 6), sy = y - 104; // (over the stands' gear, lifted: drawRack)
    for (const q of [6, w - 7]) for (let k = top + 6; k < sy; k += 2) d.p(sx + q, k, '#6a5438');
    d.r(sx, sy, w, 15, '#140c1c'); d.r(sx + 1, sy + 1, w - 2, 13, '#c8a04a'); d.r(sx + 1, sy + 1, w - 2, 1, '#f0d080'); d.r(sx + 1, sy + 13, w - 2, 1, '#8a6a2a');
    drawText(g, dc.label, sx + 7, sy + 5, '#2a1c0c');
  }
}

function drawDeco(g, dc, x, y) {
  const d = painter(g), v = dc.v;
  switch (dc.type) {
    case 'deadTree': g.drawImage(deadTree(v), x - 20, y - 48); break;
    case 'witheredTuft': d.r(x - 2, y - 2, 1, 2, '#5a3e74'); d.r(x, y - 4, 1, 4, '#8a68a8'); d.r(x + 1, y - 4, 2, 1, '#8a68a8'); d.r(x + 2, y - 2, 1, 2, '#46305e'); break; // (bent over)
    case 'flower': d.r(x, y - 4, 1, 4, '#3a8a3a'); d.r(x - 1, y - 6, 3, 2, ['#ff6a8a', '#ffe060', '#8ab8ff', '#ffffff'][v]); d.p(x, y - 6, '#fff8c0'); break;
    case 'grass': d.r(x - 2, y - 3, 1, 3, '#3aa84a'); d.r(x, y - 5, 1, 5, '#4ab85a'); d.r(x + 2, y - 3, 1, 3, '#2e8a3a'); break;
    case 'grassDry': d.r(x - 2, y - 3, 1, 3, '#b8964a'); d.r(x, y - 5, 1, 5, '#d8b060'); d.r(x + 2, y - 4, 1, 4, '#a8863a'); break;
    case 'bush': d.ellipse(x, y - 4, 6, 4, '#2e8a3a'); d.ellipse(x - 1, y - 5, 4, 3, '#4ab84a'); d.p(x - 3, y - 7, '#9ae86a'); break;
    case 'rock': d.ellipse(x, y - 2, 4, 3, '#7a7488'); d.r(x - 2, y - 4, 3, 1, '#a8a2b8'); d.r(x - 4, y - 1, 9, 1, '#4a4458'); break;
    case 'mushroom': d.r(x, y - 3, 2, 3, '#f0e8d8'); d.ellipse(x + 1, y - 4, 3, 2, '#e03a3a'); d.p(x, y - 5, '#ffffff'); d.p(x + 2, y - 4, '#ffffff'); break;
    case 'mushroomGlow': d.r(x, y - 3, 2, 3, '#c8c0e0'); d.ellipse(x + 1, y - 4, 3, 2, '#5af0c8'); d.p(x, y - 5, '#e0fff8'); break;
    case 'crystal': d.tri(x - 3, y, x, y - 9 - v, x + 3, y, '#5af0f8'); d.r(x - 1, y - 6, 1, 5, '#e0ffff'); d.tri(x + 2, y, x + 4, y - 5, x + 6, y, '#3ab0d8'); break;
    case 'cactus': d.r(x - 1, y - 10, 3, 10, '#3a8a4a'); d.r(x - 4, y - 7, 3, 2, '#3a8a4a'); d.r(x - 4, y - 9, 2, 3, '#3a8a4a'); d.r(x - 1, y - 10, 1, 10, '#5aaa5a'); break;
    case 'skull': d.r(x - 2, y - 4, 5, 4, '#e8e4d0'); d.p(x - 1, y - 3, '#3a3020'); d.p(x + 1, y - 3, '#3a3020'); break;
    case 'snowTuft': d.ellipse(x, y - 2, 5, 2, '#ffffff'); d.r(x - 3, y - 3, 3, 1, '#e0ecf8'); break;
    case 'pineSmall': d.tri(x - 4, y - 2, x, y - 12, x + 4, y - 2, '#2e5a6a'); d.tri(x - 2, y - 8, x, y - 12, x + 2, y - 8, '#ffffff'); d.r(x, y - 2, 1, 2, '#4a3020'); break;
    case 'reed': d.r(x, y - 10, 1, 10, '#5a7a2c'); d.r(x, y - 13, 2, 4, '#6a4a2a'); d.r(x + 3, y - 7, 1, 7, '#4a6a22'); break;
    case 'lily': d.ellipse(x, y - 1, 4, 1, '#3a8a4a'); d.r(x - 1, y - 3, 2, 2, '#f8a8c8'); break;
    case 'stump': d.r(x - 3, y - 5, 7, 5, '#6a4a2a'); d.r(x - 3, y - 5, 7, 1, '#a07a4a'); d.r(x - 4, y - 1, 9, 1, '#4a3018'); break;
    case 'leafPile': d.ellipse(x, y - 1, 5, 2, '#d86a2a'); d.p(x - 2, y - 3, '#f0a030'); d.p(x + 2, y - 2, '#e8502a'); break;
    case 'columnStub': d.r(x - 3, y - 9, 7, 9, '#a08a7a'); d.r(x - 3, y - 9, 2, 9, '#c0aa9a'); d.r(x - 4, y - 10, 9, 2, '#b09a8a'); break;
    // Unemployment Hell's office leftovers (2026-12-19)
    case 'fileCabinet':
      d.r(x - 4, y - 14, 9, 14, '#6a6a78'); d.r(x - 4, y - 14, 2, 14, '#8a8a98'); d.r(x + 4, y - 14, 1, 14, '#4a4a58');
      d.r(x - 4, y - 10, 9, 1, '#3e3e4c'); d.r(x - 4, y - 5, 9, 1, '#3e3e4c');
      d.r(x, y - 12, 2, 1, '#c8c8d4'); d.r(x, y - 8, 2, 1, '#c8c8d4'); d.r(x, y - 3, 2, 1, '#c8c8d4');
      if (v === 1) { d.r(x - 3, y - 9, 8, 3, '#4a4a58'); d.r(x - 2, y - 10, 2, 1, '#f0ece0'); d.r(x + 1, y - 10, 2, 1, '#e0dcc8'); } // a drawer left open
      break;
    case 'waterCooler':
      d.r(x - 2, y - 17, 5, 7, '#7ac8f0'); d.r(x - 1, y - 16, 1, 5, '#c8f0ff'); d.r(x - 1, y - 18, 3, 1, '#5aa8d8');
      d.r(x - 3, y - 10, 7, 10, '#e8e4dc'); d.r(x - 3, y - 10, 1, 10, '#b8b4ac'); d.r(x + 3, y - 10, 1, 10, '#c8c4bc');
      d.r(x + 1, y - 7, 2, 1, '#3a6ac8'); d.r(x - 1, y - 7, 1, 1, '#e03a3a'); d.r(x - 3, y - 1, 7, 1, '#8a8680');
      break;
    case 'paperStack':
      d.r(x - 3, y - 4 - v, 7, 4 + v, '#f0ece0'); d.r(x - 3, y - 2, 7, 1, '#c8c0b0'); d.r(x - 3, y - 4, 7, 1, '#d8d0c0');
      d.r(x - 2, y - 5 - v, 6, 1, '#ffffff'); d.r(x - 1, y - 5 - v, 3, 1, '#c8c0b0');
      break;
    case 'officeChair':
      d.r(x + 2, y - 13, 2, 7, '#2a2a36'); d.r(x + 2, y - 13, 1, 7, '#44445a');
      d.r(x - 3, y - 7, 7, 2, '#2a2a36'); d.r(x - 3, y - 7, 7, 1, '#44445a');
      d.r(x, y - 5, 1, 3, '#6a6a78'); d.r(x - 3, y - 2, 7, 1, '#6a6a78'); d.r(x - 3, y - 1, 1, 1, '#3a3a46'); d.r(x + 3, y - 1, 1, 1, '#3a3a46');
      break;
    // drawn levels' office (41-maps.js): a desk with its old monitor still on, a cubicle wall and a lift shaft behind
    case 'desk': {
      const on = (G.t + v * 40) % 170 > 6; // (the screen flickers)
      d.r(x - 12, y - 10, 25, 2, '#8a6a4a'); d.r(x - 12, y - 10, 25, 1, '#b08a60'); d.r(x - 11, y - 8, 2, 8, '#5a4430'); d.r(x + 10, y - 8, 2, 8, '#5a4430');
      d.r(x + 4, y - 8, 6, 6, '#6e5238'); d.r(x + 6, y - 5, 2, 1, '#c8a878');
      d.r(x - 7, y - 20, 12, 9, '#b8b09a'); d.r(x - 7, y - 20, 12, 1, '#dcd4bc'); d.r(x - 5, y - 18, 8, 5, on ? '#3ad0a8' : '#16382e'); d.r(x - 4, y - 11, 6, 1, '#8a8470');
      if (on) { d.r(x - 4, y - 17, 5, 1, '#c8fff0'); d.r(x - 4, y - 15, 3, 1, '#c8fff0'); }
      d.r(x + 7, y - 13, 3, 3, '#e8e4dc'); d.r(x + 10, y - 12, 1, 1, '#e8e4dc'); // a mug
      break;
    }
    case 'ownDesk': // the hero's own: lower, papers and a dead monitor pushed aside (they sleep on it)
      d.r(x - 10, y - 10, 27, 2, '#8a6a4a'); d.r(x - 10, y - 10, 27, 1, '#b08a60'); d.r(x - 8, y - 8, 2, 8, '#5a4430'); d.r(x + 14, y - 8, 2, 8, '#5a4430'); d.r(x + 8, y - 8, 6, 6, '#6e5238'); d.r(x + 10, y - 5, 2, 1, '#c8a878');
      d.r(x + 6, y - 19, 10, 8, '#b8b09a'); d.r(x + 6, y - 19, 10, 1, '#dcd4bc'); d.r(x + 8, y - 17, 6, 4, '#16302a'); d.r(x + 8, y - 11, 6, 1, '#8a8470');
      break;
    case 'tube': { // a strip light: some of them flicker
      const on = v !== 1 || (G.t + x) % 97 > 9 && G.t % 211 > 6;
      d.r(x - 11, y, 22, 2, '#5a566a'); d.r(x - 9, y + 2, 18, 2, on ? '#f4f0ff' : '#4a4658');
      if (on) { g.globalAlpha = 0.045; for (let q = 0; q < 36; q++) { g.globalAlpha = 0.07 * (1 - q / 36); d.r(x - 11 - Math.round(q * 0.7), y + 4 + q * 2, 22 + Math.round(q * 0.7) * 2, 2, '#e8e0ff'); } g.globalAlpha = 1; }
      break;
    }
    case 'speaker': {
      const talk = G.scene && SCENE_WAKE[G.scene.i] && SCENE_WAKE[G.scene.i][0] === 'LOUDSPEAKER' && G.t % 8 < 4;
      d.r(x - 6, y + 1, 12, 9, '#7a768c'); d.r(x - 6, y + 1, 12, 1, '#a8a4b8'); d.r(x - 4, y + 3, 8, 5, '#2a2636'); d.r(x - 3, y + 4, 6, 1, '#5a566a'); d.r(x - 3, y + 6, 6, 1, '#5a566a'); d.r(x + 4, y + 8, 1, 1, talk ? '#ff5a4a' : '#5a2a2a');
      if (talk) { d.r(x - 9, y + 3, 1, 5, '#f0e0b0'); d.r(x + 8, y + 3, 1, 5, '#f0e0b0'); }
      break;
    }
    case 'room': drawRoomWall(g, dc, x, y); break;
    case 'cubicle':
      d.r(x - 22, y - 27, 44, 27, '#4a3e52'); d.r(x - 22, y - 27, 44, 2, '#7a6c84'); d.r(x - 22, y - 25, 1, 25, '#625670'); d.r(x + 21, y - 25, 1, 25, '#33293c'); d.r(x, y - 25, 1, 25, '#3c3246');
      d.r(x - 16, y - 21, 7, 8, '#d8d0b8'); d.r(x - 15, y - 19, 5, 1, '#8a8470'); d.r(x - 15, y - 17, 4, 1, '#8a8470');
      if (v % 2) { d.r(x + 6, y - 22, 9, 6, '#c8a04a'); d.r(x + 7, y - 21, 7, 4, '#7a9ac0'); } else { d.r(x + 7, y - 20, 4, 4, '#e8d060'); d.r(x + 12, y - 17, 4, 4, '#e88aa0'); }
      break;
    case 'shaft': {
      const h = dc.h;
      d.r(x - 20, y - h, 40, h, '#15101c'); d.r(x - 20, y - h, 2, h, '#4e4a5e'); d.r(x + 18, y - h, 2, h, '#4e4a5e'); d.r(x - 18, y - h, 1, h, '#2c2838'); d.r(x + 17, y - h, 1, h, '#2c2838');
      for (let q = 8; q < h; q += 16) { d.r(x - 18, y - q, 36, 1, '#262030'); d.r(x - 20, y - q - 1, 2, 3, '#7a768c'); d.r(x + 18, y - q - 1, 2, 3, '#7a768c'); }
      d.r(x - 5, y - h, 1, h, '#5a5668'); d.r(x + 4, y - h, 1, h, '#5a5668'); // the cables
      break;
    }
    case 'deadPlant':
      d.r(x - 2, y - 4, 5, 4, '#a8643a'); d.r(x - 3, y - 5, 7, 1, '#c8844a'); d.r(x - 2, y - 1, 5, 1, '#7a4422');
      d.r(x, y - 10, 1, 5, '#6a4a2a'); d.r(x - 2, y - 8, 2, 1, '#6a4a2a'); d.r(x + 1, y - 11, 2, 1, '#7a5a3a');
      d.r(x - 3, y - 9, 1, 2, '#8a7a3a'); d.r(x + 3, y - 10, 1, 2, '#8a7a3a');
      break;
    default: break;
  }
}

/* ---------------- tiles ---------------- */
function tileKey(seg, geo, c) {
  if (geo.arena && c >= geo.arena.wallL - 1 && c <= geo.arena.wallR + 1) return 'castle';
  if (geo.castleFrom != null && c * TILE >= geo.castleFrom) return 'gold';
  if (seg.milestone === 'rejected' && c >= geo.len - 16) return 'forge';
  return seg.biome;
}

function drawSegTiles(g, entry, cx, cy) {
  const seg = entry.seg, geo = entry.geo;
  const c0 = Math.max(0, Math.floor(cx / TILE) - seg.x0 - 1);
  const c1 = Math.min(geo.len - 1, Math.floor((cx + W) / TILE) - seg.x0 + 1);
  const r0 = Math.max(0, Math.floor(cy / TILE));
  for (let c = c0; c <= c1; c++) {
    const ts = buildTileset(tileKey(seg, geo, c), Math.round(blightAt(entry, c * TILE + 8) * BLIGHT_STEPS));
    const hh = geo.heights[c];
    const x = (seg.x0 + c) * TILE - cx;
    if (hh) {
      const top = ROWS - hh;
      for (let r = Math.max(top, r0); r < ROWS; r++) {
        const y = r * TILE - cy;
        if (y > H) break;
        if (ts.under && r > top + 1) { if (r === top + 2) g.drawImage(ts.under, x, y); continue; }
        const img = r === top ? ts.top[(c * 7 + seg.x0) % 3] : ts.fill[(c * 5 + r * 3) % 7 === 0 ? 1 : 0];
        g.drawImage(img, x, y);
      }
      // side shading where the neighbour is lower
      const hl = c > 0 ? geo.heights[c - 1] : hh, hr = c < geo.len - 1 ? geo.heights[c + 1] : hh;
      const bottom = ts.under ? Math.min(ROWS, top + 2) : ROWS;
      if (hl < hh) { const yTop = top * TILE - cy, yb = (hl ? Math.min(bottom, ROWS - hl) : bottom) * TILE - cy; g.fillStyle = 'rgba(20,12,28,0.45)'; g.fillRect(x, yTop + 1, 2, yb - yTop - 1); g.fillStyle = ts.pal.topL; g.fillRect(x, yTop, 1, 4); }
      if (hr < hh) { const yTop = top * TILE - cy, yb = (hr ? Math.min(bottom, ROWS - hr) : bottom) * TILE - cy; g.fillStyle = 'rgba(20,12,28,0.55)'; g.fillRect(x + 14, yTop + 1, 2, yb - yTop - 1); }
    }
    for (let r = r0; r < ROWS && r * TILE - cy <= H; r++) {
      const i = r * geo.len + c;
      if (!geo.plat[i] || entry.rt.platOff.has(i)) continue;
      if (geo.plat[i] === 3) { drawBlock(g, geo, ts, c, r, x, r * TILE - cy); continue; }
      const jig = entry.rt.platShake.has(i) && G.t % 4 < 2 ? 1 : 0;
      if (entry.rt.crumbleIdx.has(i)) {
        // crumbling ledges / clouds: same tile, a little paler so they read as different
        g.drawImage(ts.plat, x, r * TILE - cy + jig);
        g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x, r * TILE - cy + jig, 16, 2);
      } else g.drawImage(ts.plat, x, r * TILE - cy);
    }
  }
}

/** A solid block of a drawn map (41-maps.js): the ground's own tiles, shaded where it faces the open. */
function drawBlock(g, geo, ts, c, r, x, y) {
  const solid = (cc, rr) => cc < 0 || cc >= geo.len || rr < 0 || rr >= ROWS - geo.heights[cc] || geo.plat[rr * geo.len + cc] === 3;
  g.drawImage(solid(c, r - 1) ? ts.fill[(c * 5 + r * 3) % 7 === 0 ? 1 : 0] : ts.top[(c * 7) % 3], x, y);
  if (!solid(c, r + 1)) { g.fillStyle = 'rgba(20,12,28,0.6)'; g.fillRect(x, y + 13, 16, 3); g.fillStyle = '#140c1c'; g.fillRect(x, y + 15, 16, 1); }
  if (!solid(c - 1, r)) { g.fillStyle = 'rgba(20,12,28,0.45)'; g.fillRect(x, y + 1, 2, 15); }
  if (!solid(c + 1, r)) { g.fillStyle = 'rgba(20,12,28,0.55)'; g.fillRect(x + 14, y + 1, 2, 15); }
}

function drawSegBack(g, entry, cx, cy) {
  const seg = entry.seg, geo = entry.geo, rt = entry.rt;
  if (seg.kind !== 'zone') return;
  const ox = seg.x0 * TILE;
  if (geo.arena) {
    // keep interior: back wall bricks, banners and torches
    const kw = keepWallTile();
    const x0 = ox + geo.arena.wallL * TILE - cx, x1 = ox + (geo.arena.wallR + 1) * TILE - cx;
    if (x1 > 0 && x0 < W) {
      for (let x = x0; x < x1; x += TILE) for (let y = -cy; y < geo.arena.floorY - cy; y += TILE) g.drawImage(kw, x, y);
      for (let k = 0; k < 4; k++) {
        const bx = x0 + 48 + k * 64;
        if (k % 2 === 0) drawBanner(g, bx, 48 - cy + 30, 14, 30, seg.color, G.t + k * 20, true);
        else { g.drawImage(Spr.torch.r, bx + 3, 96 - cy); drawFlame(g, bx + 7, 96 - cy, G.t + k * 7, 0.5); }
      }
    }
  }
  if (seg.milestone === 'rejected') {
    // training-ground fence
    const fx0 = ox + 10 * TILE - cx, fx1 = ox + (geo.len - 4) * TILE - cx;
    const fy = surfY(3) - cy;
    for (let x = Math.max(fx0, -16); x < Math.min(fx1, W + 16); x += 12) { g.fillStyle = '#8a5a3a'; g.fillRect(Math.round(x), fy - 14, 3, 14); }
    if (fx1 > 0 && fx0 < W) { g.fillStyle = '#a06a3a'; g.fillRect(Math.max(0, fx0), fy - 11, Math.min(W, fx1) - Math.max(0, fx0), 2); g.fillRect(Math.max(0, fx0), fy - 6, Math.min(W, fx1) - Math.max(0, fx0), 2); }
  }
  void rt;
}

function drawWallColumn(g, x, floorY, cy, lockedAmt) {
  // stone lintel + portcullis that slides up when open
  const d = painter(g);
  for (let y = 0; y < floorY - 64; y += TILE) g.drawImage(buildTileset('castle').fill[0], x, y - cy);
  d.r(x, floorY - 66 - cy, 16, 3, '#4a4458');
  const drop = Math.round(64 * lockedAmt);
  if (drop > 0) g.drawImage(Spr.bars.r, 0, 64 - drop, 16, drop, x, floorY - drop - cy, 16, drop);
}

function drawProps(g, entry, cx, cy, front) {
  const seg = entry.seg, rt = entry.rt, geo = entry.geo;
  const ox = seg.x0 * TILE;
  for (const p of rt.props) {
    const x = Math.round(p.x - cx), y = Math.round(p.y - cy);
    if (x < -80 || x > W + 80) continue;
    if (p.town) { if (!front) drawTownProp(g, p, x, y, rt); continue; } // town buildings (66-town.js)
    switch (p.type) {
      case 'waystone':
        if (front) break;
        g.drawImage(Spr.waystone[p.on ? 1 : 0].r, x - 9, y - 34);
        if (p.on && G.t % 20 === 0) G.particles.push({ x: p.x + (Math.random() - 0.5) * 8, y: p.y - 18, vx: 0, vy: -0.4, life: 30, max: 30, c: '#7af8ff', s: 1, g: 0 });
        break;
      case 'flag': {
        if (front) break;
        const d = painter(g);
        d.r(x - 1, y - 34, 3, 34, '#140c1c'); d.r(x, y - 33, 1, 33, '#c8c0b0'); d.r(x - 1, y - 36, 3, 3, '#f0c040');
        const r = p.on ? (p.raise == null ? 1 : p.raise) : 0;
        const fy = Math.round(lerp(y - 12, y - 32, r));
        const wav = Math.floor(G.t / 10) % 2;
        d.r(x + 1, fy, 12, 8, '#140c1c'); d.r(x + 2, fy + 1, 10 - wav, 6, p.on ? seg.color || '#e03a3a' : '#6a6478');
        d.r(x + 2, fy + 1, 10 - wav, 1, p.on ? shade(seg.color || '#e03a3a', 0.35) : '#8a84a0');
        break;
      }
      case 'bannerPost': {
        if (front) break;
        const d = painter(g);
        d.r(x - 1, y - 40, 3, 40, '#5a3a20'); d.r(x - 8, y - 40, 17, 2, '#6a4422');
        drawBanner(g, x - 7, y - 38, 14, 24, seg.color, G.t, true);
        break;
      }
      case 'stairsUp': if (!front) drawStairsUp(g, seg, p, x, y); break;
      case 'arch': {
        if (!front) {
          g.drawImage(Spr.arch.r, x - 28, y - 72);
          drawBanner(g, x - 8, y - 58, 16, 22, seg.color || '#c8a060', G.t, true);
          const locked = geo.hunt && !zoneIsCleared(seg) && !rt.objectiveDone;
          if (locked) g.drawImage(Spr.bars.r, x - 8, y - 56);
          if (seg.company && Math.abs(x - W / 2) < 200) drawText(g, fitText(seg.company, 90, 'small'), x, y - 82, '#ffffff', { align: 'center', outline: '#140c1c' });
        }
        break;
      }
      case 'sign': if (!front) g.drawImage(Spr.sign.r, x - 10, y - 22); break;
      case 'startPost': if (!front) g.drawImage(Spr.startPost.r, x - 6, y - 26); break;
      case 'jobBoard':
        if (!front) { g.drawImage(Spr.jobBoard.r, x - 17, y - 34); drawText(g, 'JOB BOARD', x, y - 44, '#fff0a0', { align: 'center', outline: '#3a1a08' }); }
        break;
      case 'gate':
        if (!front) g.drawImage(Spr.gate.r, x - 28, y - 120);
        break;
      case 'dummy': {
        if (front) break;
        const dm = rt.dummies.find((q) => q.x === p.x);
        const wob = dm ? dm.wob : 0;
        g.drawImage(Spr.dummy[Math.abs(wob) > 2 && G.t % 4 < 2 ? (wob < 0 ? 0 : 2) : 1].r, x - 13 + Math.round(wob / 6), y - 30);
        if (dm) { drawSpellState(g, dm.foe, cx, cy); drawQuills(g, dm.foe, cx, cy); drawStunStars(g, dm.foe, cx, cy); }
        break;
      }
      case 'rack': if (!front) drawRack(g, p, x, y); break;
      case 'exitGate': if (!front) drawExitGate(g, p, x, y, rt.gateShut); break;
      case 'forge':
        if (!front) { g.drawImage(Spr.forge.r, x - 18, y - 40); if (G.t % 8 === 0) G.particles.push({ x: p.x - 4 + Math.random() * 8, y: p.y - 40, vx: 0.1, vy: -0.4, life: 50, max: 50, c: '#6a6a6a', s: 2, g: -0.002 }); }
        break;
      case 'anvil':
        if (!front) {
          g.drawImage(Spr.anvil.r, x - 14, y - 16);
          if (rt.forge) { const k = rt.forge.t % 30; const up = k < 15; const d = painter(g); d.r(x + 2, y - (up ? 34 : 22), 2, 12, '#6a4422'); d.r(x - 2, y - (up ? 36 : 24), 10, 5, '#7a7a8a'); }
        }
        break;
      case 'pedestal': {
        if (front) break;
        g.drawImage(Spr.pedestal.r, x - 14, y - 26);
        const claimed = !!rt.crown;
        const lift = claimed ? Math.min(40, rt.crown.t * 0.5) : 0;
        g.drawImage(Spr.crown.r, x - 8, Math.round(y - 40 + Math.sin(G.t * 0.06) * 2 - lift));
        if (G.t % 14 === 0) sparks(p.x + (Math.random() - 0.5) * 14, p.y - 34 - lift, 2, ['#fff0a0', '#ffffff'], 0.6);
        break;
      }
      default: break;
    }
  }
  if (!front) {
    // torches (night)
    for (const t of rt.torches) {
      const x = Math.round(t.x - cx), y = Math.round(t.y - cy);
      if (x < -20 || x > W + 20) continue;
      g.drawImage(Spr.torch.r, x - 4, y - 18);
      drawFlame(g, x, y - 18, G.t + t.x, 0.5);
    }
    // arena walls / hunt portcullis
    if (geo.arena) {
      const locked = rt.walls;
      for (const wc of [geo.arena.wallL, geo.arena.wallR]) {
        const x = ox + wc * TILE - cx;
        if (x < -20 || x > W + 20) continue;
        rt.wallAnim = rt.wallAnim || {};
        const target = locked.has(wc) ? 1 : 0;
        rt.wallAnim[wc] = lerp(rt.wallAnim[wc] == null ? target : rt.wallAnim[wc], target, target ? 0.4 : 0.15); // slams shut, lifts slowly
        drawWallColumn(g, Math.round(x), geo.arena.floorY, cy, rt.wallAnim[wc]);
      }
    }
  }
}

// swing trails' colours: [body, edge as it fades, inner edge] (drawHero's swingTrail)
const TRAIL_STEEL = ['#e4f4ff', '#bfe8ff', '#7ac8ff'], TRAIL_ROGUE = ['#f0e4ff', '#d8c0ff', '#9a70d8'], TRAIL_MONK = ['#fff4c0', '#ffe070', '#ff9a3a'], TRAIL_ICE = ['#d8f8ff', '#9af0ff', '#4ab8e8'], TRAIL_BOW = ['#fff6d0', '#ffe9a0', '#d8b060'], TRAIL_STORM = ['#f0e0ff', '#c8a8ff', '#8a5ae8'];

function drawHero(g, cx, cy) {
  const h = G.hero;
  if (!h) return;
  if (h.inv > 0 && h.hurtT < 10 && Math.floor(h.inv / 3) % 2 === 0 && h.dead === 0) return;
  if (h.asleep) { drawSleeper(g, Math.round(h.x + h.w / 2 - cx), Math.round(h.y + h.h - cy)); return; } // (77-scene.js)
  const who = h.bare ? 'bare' : h.cls; // (bare: the office worker before picking a class)
  const set = buildHeroSprites(who);
  const pose = heroPose(h);
  const flut = Math.floor(G.t / 8) % 2;
  const fr = set[pose] || set.idle0;
  // (the rogue's third cut turns: its first frames are drawn facing away, the spin before the lunge)
  const spin = h.atkT > 0 && h.atkKind === 'stab' && h.combo === 3 && h.atkLen - h.atkT < 2;
  const dir = (h.face > 0) !== spin ? 0 : 1;
  // (the bow kicks the ranger back a pixel or two as the string goes: looks only)
  const kickEl = h.atkT > 0 && ((h.cls === 'ranger' && h.atkKind === 'shoot') || h.atkKind === 'gcast') ? h.atkLen - h.atkT : 99, kick = kickEl < 3 ? (h.atkKind === 'gcast' ? kickEl + 1 : h.combo === 3 ? 3 : 2) : kickEl < 6 ? (h.atkKind === 'gcast' ? 3 : 1) : 0;
  const x = Math.round(h.x - 11 - cx) - h.face * kick, y = Math.round(h.y - 13 - cy);
  if (h.dead > 0) g.globalAlpha = clamp((h.dead - 1) / (DEATH_ANIM - 1), 0, 1);
  else if (G.run && G.run.climb) { // (up the dark stairwell: under its lintel, into the dark)
    const K = G.run.climb;
    if (K.a <= 0) return;
    if (K.in) { drawClimber(g, set[pose] ? set[pose][flut][dir] : fr[flut][dir], x - HERO_PAD, y - HERO_PAD, cx, cy); return; }
  }
  const spr = h.hurtT > 14 || (h.flashT > 0 && h.flashT % 4 < 2) || (h.pwrReady && h.cls !== 'ranger' && G.t % 24 < 3) ? HeroFlash[who][pose][flut][dir] : fr[flut][dir];
  if (h.flipT > 0) {
    const turn = 1 - h.flipT / (h.flipLen || 18); // one full turn, forward or backward (flipDir)
    g.save(); g.translate(x + 16, y + 18); g.rotate(h.face * h.flipDir * turn * Math.PI * 2); g.drawImage(spr, -16 - HERO_PAD, -18 - HERO_PAD); g.restore();
  } else g.drawImage(spr, x - HERO_PAD, y - HERO_PAD); // (x, y: where the 32 x 32 drawing goes; HERO_PAD)
  g.globalAlpha = 1;
  // the rogue's dagger glints while a swing would backstab (backstabReady): a small four-point star on the blade's tip
  // (the ranger's payoff shows where its arrow lands instead: quillHit)
  if (h.cls === 'rogue' && !h.flipT && h.dead === 0 && backstabReady(h)) {
    const tip = HeroTips[h.cls] && HeroTips[h.cls][pose] && HeroTips[h.cls][pose][flut];
    if (tip) {
      const gx = x + (dir === 0 ? tip[0] : 31 - tip[0]), gy = y + tip[1], big = G.t % 12 < 6;
      g.fillStyle = '#ffffff'; g.fillRect(gx, gy, 1, 1);
      g.fillStyle = big ? '#fff6c8' : '#bfe8ff';
      const r = big ? 2 : 1;
      g.fillRect(gx - r, gy, r, 1); g.fillRect(gx + 1, gy, r, 1); g.fillRect(gx, gy - r, 1, r); g.fillRect(gx, gy + 1, 1, r);
    }
  }
  // attack effects
  const d = painter(g);
  /* The knight's swing trails (user request 2026-12-22, after research into how attack animation flows: a trail is the
   * strike's climax, one clean crescent thick at its leading edge and thin at its tail, bright for 1-2 frames, then
   * fading; dotted trails drawn bit by bit read as stray pixels). swingTrail draws one along an arc from a0 to the
   * head a1 (x = cx + cos a * rx * dir, y = cy + sin a * ry; rx may depend on a), thick at the head. */
  const swingTrail = (cx0, cy0, rx, ry, a0, a1, dir, thick, fading, pal = TRAIL_STEEL) => {
    const span = a1 - a0, rmax = typeof rx === 'function' ? Math.max(rx(a0), rx(a1), rx((a0 + a1) / 2)) : rx, stepA = 0.8 / Math.max(rmax, Math.abs(ry)) * Math.sign(span);
    for (let a = a0; Math.sign(span) * (a1 - a) >= 0; a += stepA) {
      const u = (a - a0) / span, w = Math.max(1, Math.round((fading ? thick / 2 : thick) * u)), R = typeof rx === 'function' ? rx(a) : rx;
      for (let j = 0; j < w; j++) {
        const f = 1 - j / Math.max(R, 1);
        d.p(Math.round(cx0 + Math.cos(a) * R * f * dir), Math.round(cy0 + Math.sin(a) * ry * f), fading ? pal[j === 0 ? 1 : 2] : j < 2 ? '#ffffff' : pal[j < w - 1 ? 0 : 2]);
      }
    }
  };
  /* spike draws a stab's trail: a blade of light from its base (yA, w px wide) to its point (yB), white down the middle. */
  const spike = (sx, yA, yB, w, fading, pal, core) => { // (core: its middle's colour, for a blade drawn over it)
    const n = Math.abs(yB - yA), s = Math.sign(yB - yA);
    for (let i = 0; i <= n; i++) {
      const u = i / n, ww = Math.max(1, Math.round((fading ? w / 2 : w) * Math.min(1, (1 - u) * 1.6))), hw = ww >> 1;
      d.r(sx - hw, yA + s * i, hw * 2 + 1, 1, pal[fading || core ? 2 : 1]);
      if (hw > 0) d.r(sx - Math.max(0, hw - 1), yA + s * i, Math.max(0, hw - 1) * 2 + 1, 1, fading ? pal[1] : core || '#ffffff');
    }
  };
  if (h.atkT > 0 && h.atkKind === 'slash') {
    // the slash: from over the head down to the front, bright as it lands (frames 5-6), fading (7-8)
    const el = h.atkLen - h.atkT;
    if (el >= 5 && el <= 8) swingTrail(x + 16 + h.face * 6, y + 16, 20, 20, -1.3, 1.3, h.face, 6, el > 6);
  }
  if (h.atkT > 0 && h.atkKind === 'slash2') {
    // the knight's sweep: a long, flat crescent from the body's back edge round the near side, level through the front
    // at the waist out to its hit area's reach (BACKHAND_REACH past the body), then rising at the front to chest height
    // (its hit area's top), bright as it cuts (frames 2-3), fading (4-5)
    const el = h.atkLen - h.atkT;
    if (el >= 2 && el <= 5) swingTrail(x + 16, y + 21, 5 + BACKHAND_REACH, 15, 1.9, -0.95, h.face, 6, el > 3);
  }
  if (h.atkT > 0 && h.atkKind === 'chop') {
    // the overhead chop: a wide, heavy arc from behind the head down onto the front, with a flash where it lands
    const el = h.atkLen - h.atkT;
    if (el >= 8 && el <= 14) {
      // (it ends on the ground in front, aEnd: the wider arc would otherwise sweep on under the floor; its reach is the
      // hit area's, CHOP_REACH)
      const cxp = x + 16, cyp = y + 14, aEnd = Math.asin(Math.min(1, 19 / CHOP_ARC_R));
      if (el <= 11) swingTrail(cxp, cyp, CHOP_ARC_R, CHOP_ARC_R, -2.4, aEnd, h.face, 8, el > 9);
      if (el >= 10 && el <= 12) { const fx = cxp + Math.cos(h.face > 0 ? aEnd : Math.PI - aEnd) * CHOP_ARC_R; d.r(fx - 3, cyp + 20, 7, 1, '#ffffff'); d.r(fx, cyp + 17, 1, 7, '#fff0a0'); }
    }
  }
  // the rogue's string (heroPose): a cut down across the front, one over the top and down, then a turn into a long flat
  // cut; each a solid crescent like the knight's (they were thin dotted lines), bright for 3 frames, then fading
  if (h.atkT > 0 && h.atkKind === 'stab') {
    const el = h.atkLen - h.atkT, c1 = x + 16 + h.face * 4;
    if (h.combo === 2) { if (el >= 2 && el <= 6) swingTrail(c1, y + 17, 18, 17, -1.9, 0.95, h.face, 6, el > 4, TRAIL_ROGUE); }
    else if (h.combo === 3) {
      if (el >= 2 && el <= 6) swingTrail(x + 16, y + 20, 22, 7, 2.9, -0.35, h.face, 5, el > 4, TRAIL_ROGUE); // round behind, through the front
      if (el >= 3 && el <= 5) for (let i = 0; i < 3; i++) d.r((h.face > 0 ? x + 3 : x + 22) - h.face * i * 2, y + 14 + i * 4, 7, 1, '#d8c0ff');
    } else if (el >= 1 && el <= 5) swingTrail(c1, y + 17, 17, 14, -1.15, 0.9, h.face, 5, el > 3, TRAIL_ROGUE);
  }
  if (h.atkT > 0 && h.atkKind === 'shoot') {
    // the ranger's shot: the bow's twang as a small crescent ahead of it, and the arrow's streak from the bow for its first
    // frames (it flies 6 px a frame)
    const el = h.atkLen - h.atkT, low = h.combo === 2 && h.onGround && Math.abs(h.vx) <= 0.3 ? 2 : 0, big = h.combo === 3, bow = x + 16 + h.face * 13, ay = y + 22 + low;
    if (el <= (big ? 5 : 4)) swingTrail(x + 16 + h.face * 7, y + 21 + low, 8 + el + (big ? 2 : 0), h.combo === 2 ? 6 : big ? 13 : 9, -1.15, 1.15, h.face, big ? 5 : 3, el > (big ? 2 : 1), TRAIL_BOW);
    if (el <= (big ? 5 : 3)) { const len = 6 + el * 5 + (big ? 6 : 0), xa = h.face > 0 ? bow : bow - len; d.r(xa, ay - 1, len, 3, '#ffe9a0'); d.r(xa, ay, len, 1, '#ffffff'); }
  }
  if (h.atkT > 0 && h.atkKind === 'throw' && h.atkLen - h.atkT <= 4) {
    // the rogue's throw: the arm's sweep over the shoulder, ending at the empty hand
    const el = h.atkLen - h.atkT;
    swingTrail(x + 17, y + 18, 13, 13, -2.2, h.throwUp ? -0.75 : 0.05, h.face, 5, el > 2, TRAIL_ROGUE);
  }
  if (h.dashT > 0 && h.cls === 'monk') { // the flying kick: a bow wave off the sole, streaks off the back
    const fx = x + 16 + h.face * 6;
    swingTrail(fx, y + 23, 11, 9, -1.2, 1.2, h.face, 4, G.t % 4 > 1, TRAIL_MONK);
    for (let i = 0; i < 3; i++) d.r(h.face > 0 ? x - 2 - i * 3 : x + 25 + i * 3, y + 13 + i * 5, 9, 1, i === 1 ? '#ffffff' : '#ffe070');
  }
  if (h.atkT > 0 && h.atkKind === 'cstab') {
    // the knight's charged stab: the lunge frame's blade runs past the 32 px frame, so the rest of it is drawn here, from
    // the frame's edge to the hit area's tip (KNIGHT_STAB_BLADE past the body), in the frame's blade rows (by 2: 20-21),
    // with the sprite's dark outline, a glint at the point and speed lines behind the knight while it drives forward
    const el = h.atkLen - h.atkT;
    if (el >= 4 && el <= 10) {
      const edge = h.face > 0 ? x + 21 : x + 10, tip = edge + h.face * KNIGHT_STAB_BLADE, from = h.face > 0 ? x + 31 : x;
      const xa = Math.min(from, tip), len = Math.abs(tip - from), y0 = y + 20;
      d.r(xa, y0 - 2, len + 1, 5, '#140c1c'); d.r(xa, y0 - 1, len + 1, 1, '#ffffff'); d.r(xa, y0, len + 1, 1, '#e8eef8'); d.r(xa, y0 + 1, len + 1, 1, '#9aa4b8'); // (3 px: the bolder sword)
      d.r(tip - (h.face > 0 ? 0 : 1), y0, 2, 1, '#ffffff');
      if (el <= 7) { d.p(tip + h.face * 2, y0, '#ffffff'); d.p(tip + h.face, y0 - 2, '#bfe8ff'); d.p(tip + h.face, y0 + 3, '#bfe8ff'); }
      if (el < 4 + KNIGHT_LUNGE_LEN) for (let i = 0; i < 3; i++) d.r((h.face > 0 ? x + 6 : x + 22) - h.face * i * 3, y + 16 + i * 4, 5, 1, '#bfe8ff');
    }
  }
  if (h.atkT > 0 && h.atkKind === 'cast') {
    // the wizard's string: a flash at the gem as the shard leaves, an icy arc as the staff whips up for the lance, and a
    // violet one as it is driven into the ground for the lightning
    const el = h.atkLen - h.atkT, gx = x + 16 + h.face * 18, gy = y + 18;
    if (h.combo < 3 && el <= 3) {
      const r = 5 - el; d.disk(gx, gy, Math.max(1, r - 1), el < 2 ? '#ffffff' : '#9af0ff');
      d.r(gx - r - 2, gy, r * 2 + 5, 1, '#9af0ff'); d.r(gx, gy - r - 2, 1, r * 2 + 5, '#9af0ff');
    }
    if (h.combo === 2 && el >= 1 && el <= 5) swingTrail(x + 16 + h.face * 4, y + 17, 17, 16, 1.1, -0.75, h.face, 5, el > 3, TRAIL_ICE);
    if (h.combo === 3 && el >= STAFF_SLAM && el <= STAFF_SLAM + 3) swingTrail(x + 14, y + 17, 17, 20, -1.9, 0.6, h.face, 6, el > STAFF_SLAM + 1, TRAIL_STORM);
  }
  if (h.atkT > 0 && h.atkKind.startsWith('punch')) {
    // each blow bursts at the fist: a star with a bright core for the jab and a bigger one for the cross, streaks behind the
    // arm; the uppercut a solid rising crescent under the fist (the attack weight pass; they were a few loose pixels)
    const el = h.atkLen - h.atkT;
    if (h.atkKind === 'punch3') {
      if (el >= 2 && el <= 6) swingTrail(x + 16, y + 15, 14, 18, 1.35, -1.0, h.face, 6, el > 4, TRAIL_MONK); // (inside its reach, 11 px past the body)
    } else if (el >= 2 && el <= 5) {
      const big = h.atkKind === 'punch2', r = (big ? 6 : 4) - (el > 3 ? 2 : 0), px = x + 16 + h.face * (big ? 18 : 15), py = y + 18;
      d.r(px - r, py, r * 2 + 1, 1, '#ffe070'); d.r(px, py - r, 1, r * 2 + 1, '#ffe070');
      for (let i = 1; i < r - 1; i++) for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) d.p(px + sx * i, py + sy * i, '#ff9a3a');
      d.r(px - 1, py - 1, 3, 3, '#ffffff');
      if (el < 5) for (let i = 0; i < 3; i++) d.r(h.face > 0 ? x + 1 - i : x + 24 + i, y + 14 + i * 3, 7 - el, 1, '#ffe070');
    }
  }
  if (h.atkT > 0 && (h.atkKind === 'palm' || h.atkKind === 'cpalm')) {
    // the monk's palm: a burst of chi off the open hand, bigger and longer on the counter
    // (it opens on the palm the frame the palm is out, then rolls off it: it hung ahead of an arm still drawn back)
    const el = h.atkLen - h.atkT, big = h.atkKind === 'cpalm', t0 = big ? 1 : 2;
    if (el >= t0 && el <= (big ? 8 : 6)) {
      const r = big ? 2 + el : 2 + Math.min(el, 4), px = x + 16 + h.face * (15 + (big ? el : el - t0)), py = y + 20;
      if (el <= t0 + 2) for (let i = 0; i < 3; i++) d.r(h.face > 0 ? x + 2 - i * 2 : x + 23 + i * 2, y + 15 + i * 4, 7, 1, '#ffe070');
      d.r(px - r, py, r * 2 + 1, 1, '#fff0a0'); d.r(px, py - r, 1, r * 2 + 1, '#fff0a0');
      d.r(px - 1, py - 1, 3, 3, '#ffffff');
      if (big) { d.p(px - r + 1, py - r + 1, '#ffb060'); d.p(px + r - 1, py - r + 1, '#ffb060'); d.p(px - r + 1, py + r - 1, '#ffb060'); d.p(px + r - 1, py + r - 1, '#ffb060'); }
    }
  }
  if (h.atkT > 0 && h.atkKind === 'flurry') { // the monk's Flurry: a star on each of its three blows
    const el = h.atkLen - h.atkT, up = el >= 14;
    if ((el >= 2 && el <= 4) || (el >= 8 && el <= 10) || (el >= 14 && el <= 17)) {
      const px = x + 16 + h.face * 16, py = up ? y + 2 : y + 17 - (el >= 8 ? 3 : 0);
      d.r(px - 2, py, 5, 1, '#ffb060'); d.r(px, py - 2, 1, 5, '#ffb060'); d.p(px, py, '#ffffff');
    }
  }
  // aimed attacks: an arc overhead, a blade or glint pointing down, speed lines on the monk's dive
  if (h.atkT > 0) {
    const el = h.atkLen - h.atkT, k = h.atkKind;
    if (k === 'uslash' && el >= 2 && el <= 11) {
      // (a crescent from behind, over the helmet, to the blade: bright for 3 frames, then faint while it still hits)
      swingTrail(x + 16, y + 14, 19, 19, -Math.PI * 0.95, -Math.PI * 0.12, h.face, 7, el > 4);
    } else if (k === 'ustab' && el >= 1 && el <= 6) {
      // the stab's whole reach (its hit area's top) as one blade of light off the dagger
      spike(x + 16 + h.face * 6, y + 4, y - 14, 7, el > 3, TRAIL_ROGUE);
    } else if (k === 'dstab' && el >= 2 && !h.onGround) {
      // (bright as it goes in, then faint for as long as it hits, all the way down; to the hit area's foot)
      spike(x + 16 + h.face * 2, y + 30, y + 44, 7, el > 5, TRAIL_ROGUE);
      if (el <= 5) for (let i = 0; i < 2; i++) d.r(x + 9 + i * 13, y + 4 + i * 3, 1, 8, '#d8c0ff');
    } else if ((k === 'ushoot' || k === 'dshoot') && el <= 4) {
      // the bow's twang, as the level shot's, turned to the shot (the arrow draws its own streak: on the move, one drawn
      // from the bow slid off it)
      const up = k === 'ushoot', bx = x + 16 + h.face * 5, by = up ? y - 1 : y + 31, big = h.atkLen === 14;
      const w = (big ? 7 : 5) + el, s = up ? -1 : 1;
      if (el <= 3) for (let i = -w; i <= w; i++) { const q = Math.round((i * i) / w * 0.7); d.r(bx + i, by + s * (5 + el - q), 1, el < 2 && Math.abs(i) < w - 2 ? 2 : 1, el < 2 ? '#fff6d0' : '#d8b060'); }
    } else if (k === 'dlance' && el <= 4) {
      const r = 6 - el, gx = x + 16 + h.face * 5, gy = y + 32; // the frost off the gem as the lance leaves it
      d.disk(gx, gy, Math.max(1, r - 2), el < 2 ? '#ffffff' : '#9af0ff'); d.r(gx - r - 2, gy, r * 2 + 5, 1, '#9af0ff');
    } else if ((k === 'gcast' || k === 'ucast' || k === 'dcast') && el <= 6) {
      // the great fireball's blast at the gem: a burst of flame, opening then thinning to a ring
      const gx = k === 'gcast' ? x + 16 + h.face * 16 : x + 16 + h.face * 4, gy = k === 'gcast' ? y + 19 : k === 'ucast' ? y - 6 : y + 33, r = 4 + el;
      if (el < 3) { d.disk(gx, gy, r + 1, '#ff8a2a'); d.disk(gx, gy, r - 1, '#ffd060'); d.disk(gx, gy, Math.max(1, r - 3), '#ffffff'); }
      for (let a = 0; a < 8; a++) { const q = r + 3, an = (a * Math.PI) / 4 + 0.2; d.r(Math.round(gx + Math.cos(an) * q), Math.round(gy + Math.sin(an) * q), 2, 2, el < 4 ? '#ffd060' : '#ff6a2a'); }
    } else if (k === 'axe' && el >= 3 && el <= 10) {
      // the axe kick: the heel's arc coming down in front, ending in a flash below the feet
      const ax = x + 16 + h.face * 13, k2 = Math.min(1, (el - 3) / 4), len = Math.round(26 * k2);
      d.r(ax, y + 4, 2, len, el <= 7 ? '#fff0a0' : '#ffd060'); d.r(ax - h.face, y + 4, 1, len, '#ffb060');
      if (el >= 7) { d.r(ax - 3, y + 4 + len, 8, 1, '#ffffff'); d.p(ax - 4, y + 3 + len, '#fff0a0'); d.p(ax + 5, y + 3 + len, '#fff0a0'); }
    } else if (k === 'upalm' && el >= 1 && el <= DRAGON_HIT_END) {
      // the rising uppercut: the string's golden arc as it goes, and a chi burst on the fist, riding up with the monk,
      // flaring out then fading
      if (el <= 6) swingTrail(x + 16, y + 15, 14, 18, 1.35, -1.0, h.face, 6, el > 4, TRAIL_MONK);
      const px = h.face > 0 ? x + 24 : x + 7, py = y + 5, r = el < 5 ? 2 + el : el < 10 ? 6 : 6 - (el - 9);
      const hot = el < 10;
      d.r(px - r, py, r * 2 + 1, 1, hot ? '#fff0a0' : '#ffd860'); d.r(px, py - r, 1, r * 2 + 1, hot ? '#fff0a0' : '#ffd860');
      d.r(px - 1, py - 1, 3, 3, '#ffffff');
      if (r > 3) { const q = r - 2; d.p(px - q, py - q, '#ffb060'); d.p(px + q, py - q, '#ffb060'); d.p(px - q, py + q, '#ffb060'); d.p(px + q, py + q, '#ffb060'); }
      if (hot) { d.r(px - 6, py + 2, 1, 4 + el % 3, '#ffd860'); d.r(px + 6, py + 2, 1, 4 + (el + 1) % 3, '#ffd860'); } // flames licking up the sides
    } else if (k === 'dslash' && !h.onGround) {
      // the knight's blade runs past the bottom of the 32 px frame: continue it from the same column, with the
      // sprite's dark outline, and end it in a point (the frame's blade sits in columns 19-20, mirrored when facing left).
      // 12 px long, the sword of every other swing (user report 2026-12-22: "the knight's downward attack has a longer
      // hitbox than the sword he holds in standard animations"; it was 16 px, and the hit area reached 7 px past its tip)
      // (3 px wide since the bolder sword: frame columns 18-20, the edge on 18, mirrored when facing left)
      const bx = h.face > 0 ? x + 18 : x + 11;
      // the reach as one wide point of light round the blade, down to the hit area's foot, 15 px below the feet: bright as
      // it goes in, then faint for as long as it hits, all the way down (a crescent under the feet looked like a bubble)
      if (el >= 3) { spike(bx + 1, y + 24, y + 45, el > 6 ? 11 : 13, el > 6, TRAIL_STEEL, '#bfe8ff'); if (el <= 6) for (let i = 0; i < 2; i++) d.r(x + 6 + i * 19, y + 6 + i * 4, 1, 10, '#bfe8ff'); }
      // (from y + 25: over the trail, the frame's own blade again)
      d.r(bx - 1, y + 25, 5, 9, '#140c1c'); d.r(bx, y + 25, 3, 9, '#e8eef8'); d.r(h.face > 0 ? bx + 2 : bx, y + 25, 1, 9, '#9aa4b8'); d.r(h.face > 0 ? bx : bx + 2, y + 25, 1, 9, '#ffffff');
      d.r(bx, y + 34, 3, 1, '#140c1c'); d.p(bx + 1, y + 34, '#e8eef8'); d.p(bx + 1, y + 35, '#140c1c');
    } else if (k === 'dive' && !h.onGround) {
      // chi driven ahead of the heel to the hit area's foot, 8 px past the feet (speed lines over the head
      // looked like horns; a crescent under the heel, like a bubble)
      const fx = x + 16 + h.face * 2;
      spike(fx, y + 27, y + 39, 11, G.t % 4 > 1, TRAIL_MONK);
    }
  }
  if (h.blocking) { d.r(x + 16 + h.face * 12, y + 10 + (G.t % 20 < 10 ? 0 : 1), 1, 1, '#ffffff'); }
  // a charge attack building (50-entities.js, CHARGE_TIME): motes drawn in toward the hero, more and brighter as it
  // fills; when ready, a turning ring of bigger lights, and the hero flashes white (the sprite above) until you let go
  if (heroCharging(h) && h.dead === 0) {
    const [g0, g1] = chargeTime(h), k = clamp((h.pwrT - g0) / Math.max(1, g1 - g0), 0, 1), hx = x + 16, hy = y + 18;
    // The ranger's perfect window (PERFECT_WINDOW, 12 frames, 0.2 s) is no longer than a reaction, so its cue
    // comes ahead of it (user request 2026-12-22: "ranger needs a better indicator for charge attack perfect timing
    // window"): over the last PERFECT_LEAD frames of the charge a ring closes in on the ranger, as a rhythm game's
    // approach circle, landing on the ready ring's radius as the window opens; let go as it lands. In the window the
    // ring flashes gold, bigger, with a gold star on the arrowhead (user 2026-12-23: "flash gold at the right time instead
    // of white"); gold shows at no other time: the ring closes in blue, and after the window it turns a dim grey.
    const ranger = h.cls === 'ranger', inWindow = ranger && h.pwrReady && h.readyT < PERFECT_WINDOW;
    if (ranger && !h.pwrReady && g1 - h.pwrT <= PERFECT_LEAD) {
      // (each light dark-outlined, as the sprites are, so it reads on a pale sky as well as in a cave)
      const left = (g1 - h.pwrT) / PERFECT_LEAD, r = 13 + left * 22, c = left < 0.35 ? '#c8ecff' : '#7ac0f0';
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 4) d.p(Math.round(hx + Math.cos(a) * 13), Math.round(hy + Math.sin(a) * 13), '#140c1c'); // where it lands
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) { const px = Math.round(hx + Math.cos(a) * r), py = Math.round(hy + Math.sin(a) * r); d.r(px - 1, py - 1, 4, 4, '#140c1c'); d.r(px, py, 2, 2, c); }
    }
    if (inWindow) {
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) { const px = Math.round(hx + Math.cos(a) * 13), py = Math.round(hy + Math.sin(a) * 13); d.r(px - 2, py - 2, 5, 5, '#140c1c'); d.r(px - 1, py - 1, 3, 3, h.readyT % 4 < 2 ? '#ffe880' : PERFECT_GOLD); }
      const gx = x + 16 + h.face * 14, gy = y + 24, s = 4; // the star on the arrowhead (rcharge0)
      d.r(gx - s, gy, s * 2 + 1, 1, PERFECT_GOLD); d.r(gx, gy - s, 1, s * 2 + 1, PERFECT_GOLD); d.r(gx - 1, gy - 1, 3, 3, '#fff0a0');
    } else if (h.pwrReady) {
      const r = 13 + (G.t % 16 < 8 ? 0 : 1), late = ranger; // (a ranger past its window)
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 4) d.r(hx - 1 + Math.cos(a + G.t * 0.06) * r, hy - 1 + Math.sin(a + G.t * 0.06) * r, 2, 2, late ? '#8a8ea4' : G.t % 8 < 4 ? '#ffffff' : '#ffe070');
    } else {
      const n = 2 + Math.floor(k * 5);
      for (let i = 0; i < n; i++) {
        const a = i * 2.4 + G.t * 0.11, r = 16 - ((G.t * 0.6 + i * 5) % 12);
        d.p(hx + Math.cos(a) * r, hy + Math.sin(a) * r, k > 0.6 ? '#fff0a0' : '#c8b8e8');
      }
    }
  }
  // knight guard pips (SPEC 7.1): three shields over the helmet, one cracks per blocked hit; the one refilling blinks
  if (h.cls === 'knight' && h.shieldCd === 0 && (h.blocking || h.guard < guardMax(h))) {
    for (let i = 0; i < guardMax(h); i++) {
      const px = x + 11 + i * 4, py = y + 2;
      const cracked = i >= h.guard;
      const refilling = i === h.guard && h.guardWait === 0 && G.t % 20 < 10;
      const c = !cracked ? '#c8d0e0' : refilling ? '#8a90a8' : '#5a5470';
      d.r(px, py, 3, 3, '#140c1c'); d.r(px, py, 3, 2, c); d.p(px + 1, py + 2, c);
      if (cracked && !refilling) d.p(px + 1, py, '#140c1c');
    }
  }
  // stagger: dizzy stars circling the helmet
  if (h.stagger > 0) for (let i = 0; i < 3; i++) { const a = G.t * 0.2 + i * 2.1; d.r(x + 16 + Math.round(Math.cos(a) * 7), y + 4 + Math.round(Math.sin(a) * 2), 2, 2, i % 2 ? '#fff0a0' : '#ffffff'); }
}

function drawParticles(g, cx, cy) {
  for (const p of G.particles) {
    const x = Math.round(p.x - cx), y = Math.round(p.y - cy);
    if (x < -40 || x > W + 40 || y < -40 || y > H + 40) continue;
    const a = clamp(p.life / (p.max || 30), 0, 1);
    if (p.text) {
      g.globalAlpha = Math.min(1, a * 2);
      drawText(g, p.text, x, y, p.c, { align: 'center', outline: '#140c1c', font: p.big ? 'big' : 'small' });
      g.globalAlpha = 1;
    } else if (p.ring) {
      g.globalAlpha = a; g.strokeStyle = p.c; g.lineWidth = 1;
      g.beginPath(); g.arc(x + 0.5, y + 0.5, Math.max(1, p.r), 0, Math.PI * 2); g.stroke();
      g.globalAlpha = 1;
    } else if (p.zap) { // the lightning's jump to another foe (arcLine): as its bolt, a white and yellow core in a violet glow
      if (p.life < p.max * 0.5 && p.life % 3 === 0) continue;
      const [zx, zy] = p.zap, n = Math.max(2, Math.round(Math.hypot(zx, zy) / 6)), len = Math.hypot(zx, zy) || 1, pts = [];
      for (let i = 0; i <= n; i++) {
        const j = i === 0 || i === n ? 0 : ((hashStr(p.seed + ':' + i + ':' + Math.floor(p.life / 3)) >>> 0) % 9) - 4;
        pts.push([x + (zx * i) / n - (zy / len) * j, y + (zy * i) / n + (zx / len) * j]);
      }
      for (const [wd, col] of [[4, () => '#9a6aff'], [2, (i) => (i % 2 ? '#ffffff' : '#fff07a')]]) for (let i = 1; i < pts.length; i++) {
        const [ax, ay] = pts[i - 1], [bx, by] = pts[i], m = Math.max(1, Math.round(Math.max(Math.abs(bx - ax), Math.abs(by - ay))));
        g.fillStyle = col(i);
        for (let s = 0; s <= m; s++) g.fillRect(Math.round(lerp(ax, bx, s / m)) - wd / 2, Math.round(lerp(ay, by, s / m)) - wd / 2, wd, wd);
      }
    } else if (p.flashBox) { // (iceShatter's flash)
      g.globalAlpha = a; g.fillStyle = '#ffffff'; g.fillRect(x, y, p.w, p.h); g.globalAlpha = 1;
    } else if (p.chunk) { // an ice chunk (iceShatter): its mask turned a quarter turn per p.rot, outlined dark, fading at the end
      const m = p.chunk, mh = m.length, mw = m[0].length, q = ((p.rot % 4) + 4) % 4, px = [];
      for (let j = 0; j < mh; j++) for (let i = 0; i < mw; i++) {
        const ch = m[j][i]; if (ch === '.') continue;
        const u = i - (mw >> 1), v = j - (mh >> 1);
        const [rx, ry] = q === 0 ? [u, v] : q === 1 ? [-v, u] : q === 2 ? [-u, -v] : [v, -u];
        px.push([x + rx, y + ry, ch]);
      }
      g.globalAlpha = a < 0.25 ? a / 0.25 : 1;
      g.fillStyle = '#1a3a6a'; for (const [qx, qy] of px) g.fillRect(qx - 1, qy - 1, 3, 3);
      for (const [qx, qy, ch] of px) { g.fillStyle = ch === 'H' ? '#ffffff' : (qx + qy) % 3 ? '#bfe8ff' : '#7ac8ff'; g.fillRect(qx, qy, 1, 1); }
      g.globalAlpha = 1;
    } else if (p.ghost) {
      const set = buildHeroSprites(p.ghost.cls);
      g.globalAlpha = a * 0.45;
      g.drawImage(HeroFlash[p.ghost.cls][p.ghost.pose][0][p.ghost.face > 0 ? 0 : 1], Math.round(p.gx - 11 - cx) - HERO_PAD, Math.round(p.gy - 13 - cy) - HERO_PAD);
      g.globalAlpha = 1;
      void set;
    } else {
      g.globalAlpha = a < 0.3 ? a / 0.3 : 1;
      g.fillStyle = p.c; g.fillRect(x, y, p.s || 1, p.s || 1);
      g.globalAlpha = 1;
    }
  }
}

function updateParticles() {
  for (const p of G.particles) {
    p.x += p.vx; p.y += p.vy; p.vy += p.g || 0; p.life--;
    if (p.vr) p.r += p.vr;
    if (p.chunk) { // an ice chunk (iceShatter): tumbles in quarter turns, bounces once off the floor, then lies there
      if (p.spin && p.life % Math.abs(p.spin) === 0) p.rot += Math.sign(p.spin);
      if (p.vy > 0 && tileAtPx(p.x, p.y + 3) !== 0) { // (3: about half the largest shard)
        p.y = Math.floor((p.y + 3) / TILE) * TILE - 3;
        if (!p.bounced) { p.bounced = true; p.vy *= -0.35; p.vx *= 0.5; p.spin *= 2; } else { p.vy = 0; p.vx *= 0.6; p.g = 0; p.spin = 0; }
      }
    }
  }
  G.particles = G.particles.filter((p) => p.life > 0);
  if (G.particles.length > 500) G.particles.splice(0, G.particles.length - 500);
}

/* ---------------- weather + lighting ---------------- */
let DARK = null;
function drawNight(g, cx, cy, amount) {
  if (amount <= 0.01) return;
  if (!DARK) DARK = makeCanvas(W, H);
  const d = DARK.getContext('2d');
  d.globalCompositeOperation = 'source-over';
  d.clearRect(0, 0, W, H);
  // 30% darker (user request 2026-12-18): what shows through the dark is cut to 70%, eased in with the fade so
  // the change from a lit stretch stays smooth. Night 0.88 -> 0.92, caves 0.44 -> 0.61. Light holes are unchanged.
  const base = 0.88 * amount, alpha = base + 0.3 * (1 - base) * Math.min(1, amount / 0.5);
  d.fillStyle = 'rgba(6,6,26,' + alpha.toFixed(3) + ')';
  d.fillRect(0, 0, W, H);
  d.globalCompositeOperation = 'destination-out';
  // at night a light keeps a touch of the dark (a lantern at night, not a patch of daylight: 2026-12-19)
  const k = 1 - 0.12 * Math.min(1, G.fx.night || 0);
  const light = (x, y, r) => {
    x = Math.round(x); y = Math.round(y);
    if (x < -r || x > W + r || y < -r || y > H + r) return;
    const gr = d.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(0,0,0,' + k.toFixed(3) + ')'); gr.addColorStop(0.55, 'rgba(0,0,0,' + (0.95 * k).toFixed(3) + ')'); gr.addColorStop(0.56, 'rgba(0,0,0,0.7)');
    gr.addColorStop(0.8, 'rgba(0,0,0,0.68)'); gr.addColorStop(0.81, 'rgba(0,0,0,0.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    d.fillStyle = gr; d.fillRect(x - r, y - r, r * 2, r * 2);
  };
  const h = G.hero;
  if (h) light(h.x + h.w / 2 - cx, h.y + 6 - cy, 64);
  // the moon shines through (it is on the night sky, buildNightLayers); not underground
  if (G.fx.night > 0.3 && G.bg.cur !== 'caves' && G.bg.cur !== 'hell') light(250, 34, 18);
  for (const e of G.activeList || []) {
    for (const t of e.rt.torches) light(t.x - cx, t.y - 22 - cy, 44);
    for (const p of e.rt.props) if (p.type === 'startPost' || p.type === 'forge' || p.type === 'pedestal' || (p.type === 'flag' && p.on)) light(p.x - cx, p.y - 20 - cy, p.type === 'forge' ? 50 : 30);
    for (const p of e.rt.props) if (p.type === 'rack') light(p.x - cx, p.y - 24 - (p.lift || 0) * 35 - cy, 28); // (the Lost & Found's stands)
    for (const p of e.rt.props) if (p.type === 'stairsUp') light(p.x + WELL.x + WELL.w / 2 - cx, p.y - WELL.h - 13 - cy, 34); // (a stairwell's sign is lit)
    for (const z of e.rt.hazards || []) if (z.type === 'lava' || z.type === 'ember' || z.type === 'flamejet') light((z.x0 != null ? (z.x0 + z.x1) / 2 : z.x) - cx, z.y - 8 - cy, 30);
  }
  for (const p of G.projectiles) if (p.kind === 'fire' || p.kind === 'dfire' || p.kind === 'firepatch') light(p.x + (p.big || p.kind === 'firepatch' ? p.w / 2 - 4 : 0) - cx, p.y - cy, p.big ? 40 : 28);
  if (G.fight && G.fight.boss && !G.fight.boss.dead) light(G.fight.boss.x + G.fight.boss.w / 2 - cx, G.fight.boss.y + G.fight.boss.h / 2 - cy, 40);
  if (G.lightning > 0) { d.fillStyle = 'rgba(0,0,0,0.8)'; d.fillRect(0, 0, W, H); }
  d.globalCompositeOperation = 'source-over';
  g.drawImage(DARK, 0, 0);
}

function updateWeather(cx, cy) {
  const n = Math.floor(90 * G.fx.rain);
  while (G.rain.length < n) G.rain.push({ x: Math.random() * (W + 60), y: Math.random() * H - H, v: 4 + Math.random() * 2 });
  if (G.rain.length > n) G.rain.length = n;
  for (const r of G.rain) {
    r.x -= 1.2 + G.windPush * 2; r.y += r.v;
    if (r.y > H + 4 || tileAtPx(r.x + cx, r.y + cy) === 1) {
      if (r.y <= H + 4 && Math.random() < 0.4) G.particles.push({ x: r.x + cx, y: r.y + cy - 1, vx: (Math.random() - 0.5) * 0.8, vy: -0.6, life: 8, max: 8, c: '#bfe0ff', s: 1, g: 0.1 });
      r.x = Math.random() * (W + 60); r.y = -8 - Math.random() * 30;
    }
  }
  if (G.fx.rain > 0.5 && Math.random() < 0.0016) { G.lightning = 8; setTimeout(() => Sound.sfx('thunder'), 250); }
  if (G.lightning > 0) G.lightning--;
}

function drawRain(g) {
  if (!G.rain.length) return;
  g.fillStyle = 'rgba(190,220,255,0.7)';
  for (const r of G.rain) g.fillRect(Math.round(r.x), Math.round(r.y), 1, 4);
  if (G.fx.rain > 0.05) { g.fillStyle = 'rgba(30,40,70,' + (0.18 * G.fx.rain).toFixed(3) + ')'; g.fillRect(0, 0, W, H); }
}

function drawAmbient(g) {
  for (const a of G.ambient) {
    const x = Math.round(a.x + Math.sin((G.t + a.wob * 30) * 0.03) * (a.wob ? 2 : 0)), y = Math.round(a.y);
    if (a.streak) { g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(x, y, a.streak, 1); continue; }
    if (a.glow) { g.globalAlpha = 0.5 + 0.5 * Math.sin(G.t * 0.1 + a.wob); }
    g.fillStyle = a.c; g.fillRect(x, y, a.s, a.s);
    g.globalAlpha = 1;
  }
}

/* (dev only: G.debugBoxes is set by the dev harness, never in play) the hit areas of the melee attacks this frame and
 * a few frames back, fading, and the hero's shots, in red; the foes' bodies in orange; the hero's hurt box in green */
function drawDebugBoxes(g, cx, cy) {
  const d = painter(g), frame = (x, y, w, h, c) => { d.r(x, y, w, 1, c); d.r(x, y + h - 1, w, 1, c); d.r(x, y, 1, h, c); d.r(x + w - 1, y, 1, h, c); };
  for (const e of (G.entry && G.entry.rt.enemies) || []) if (!e.dead) frame(Math.round(e.x - cx), Math.round(e.y - cy), Math.round(e.w), Math.round(e.h), '#ffa030');
  for (const b of G.debugBoxes) {
    const age = G.t - b.t; if (age > 6) continue;
    g.globalAlpha = age === 0 ? 1 : 0.35;
    frame(Math.round(b.x - cx), Math.round(b.y - cy), Math.round(b.w), Math.round(b.h), '#ff2050');
  }
  g.globalAlpha = 1;
  for (const p of G.projectiles) if (p.friendly && !p.dead) frame(Math.round(p.x - cx), Math.round(p.y - cy), Math.round(p.w), Math.round(p.h), '#ff2050');
  if (G.hero && G.hero.dead === 0) { const hb = heroHurtBox(G.hero); frame(Math.round(hb.x - cx), Math.round(hb.y - cy), Math.round(hb.w), Math.round(hb.h), '#30ff60'); }
}

/* ---------------- whole world ---------------- */
function renderWorld(g) {
  const sx = G.cam.shake ? (Math.random() - 0.5) * G.cam.shake * 2 : 0;
  const sy = G.cam.shake ? (Math.random() - 0.5) * G.cam.shake * 2 : 0;
  const cx = Math.round(G.cam.x + sx), cy = Math.round(G.cam.y + sy);
  drawBackground(g, cx, cy);
  const list = G.activeList || [];
  // golden castle backdrop
  for (const e of list) {
    if (e.geo.castleFrom == null) continue;
    const x0 = e.seg.x0 * TILE + e.geo.castleFrom - cx, x1 = (e.seg.x0 + e.seg.len) * TILE - cx;
    if (x0 < W && x1 > 0) { g.save(); g.beginPath(); g.rect(Math.max(0, x0), 0, Math.min(W, x1) - Math.max(0, x0), H); g.clip(); drawStrip(g, buildCastleLayer(), 0.6, cx, -20 + ((WORLD_H - H) - cy) * 0.5); g.restore(); }
  }
  for (const e of list) drawSegBack(g, e, cx, cy);
  for (const e of list) for (const dc of e.geo.decos) if (dc.back) { const x = Math.round(e.seg.x0 * TILE + dc.x - cx); if (x > -48 - (dc.w || 0) && x < W + 48) drawDeco(g, dc, x, Math.round(dc.y - cy)); }
  for (const e of list) drawSegTiles(g, e, cx, cy);
  for (const e of list) {
    const ox = e.seg.x0 * TILE;
    for (const dc of e.geo.decos) { if (dc.back) continue; const x = Math.round(ox + dc.x - cx); if (x > -24 && x < W + 24) drawDeco(g, dc.type !== 'deadTree' && blightAt(e, dc.x) > 0.4 ? { type: 'witheredTuft', v: dc.v } : dc, x, Math.round(dc.y - cy)); }
  }
  for (const e of list) drawHazardsBack(g, e, cx, cy);
  for (const e of list) drawProps(g, e, cx, cy, false);
  for (const e of list) drawBreakables(g, e.rt, cx, cy, e.seg.biome);
  // moving platforms (lily pads are drawn with the hazards)
  for (const e of list) for (const m of e.rt.movers) {
    if (m.type === 'lily') continue;
    const x = Math.round(m.x - cx), y = Math.round(m.y - cy);
    if (x < -40 || x > W + 10) continue;
    const ts = buildTileset(e.seg.biome);
    // dark frame + brass rivets so moving platforms read as machines in every biome
    g.fillStyle = '#140c1c'; g.fillRect(x - 1, y - 1, 34, 10);
    g.drawImage(ts.plat, x, y); g.drawImage(ts.plat, x + 16, y);
    g.fillStyle = '#5a4a3a'; g.fillRect(x, y + 6, 32, 2);
    g.fillStyle = '#f0c040'; g.fillRect(x + 2, y + 6, 2, 1); g.fillRect(x + 15, y + 6, 2, 1); g.fillRect(x + 28, y + 6, 2, 1);
  }
  // coins
  const cf = Math.floor(G.t / 6) % 4;
  for (const e of list) for (const c of e.rt.coins) {
    if (c.taken) continue;
    const x = Math.round(c.x - cx), y = Math.round(c.y - cy + Math.sin((G.t + c.x) * 0.08));
    if (x < -8 || x > W + 8) continue;
    if (c.banked) g.globalAlpha = 0.4; // already in the purse today: counts for the level only
    g.drawImage(Spr.coin[cf].r, x - 4, y - 4);
    if (c.banked) g.globalAlpha = 1;
  }
  for (const e of list) drawDrops(g, e.rt, cx, cy);
  for (const e of list) drawTownNpcs(g, e.rt, cx, cy);
  for (const e of list) for (const en of e.rt.enemies) { drawEnemy(g, en, cx, cy); drawSpellState(g, en, cx, cy); drawQuills(g, en, cx, cy); drawEnemyHp(g, en, cx, cy); drawStunStars(g, en, cx, cy); }
  for (const e of list) if (e.rt.boss) {
    const b = e.rt.boss;
    drawBoss(g, b, cx, cy);
    // (the wizard's frost on a boss; not while it's faded out of reach, so the mark doesn't give it away)
    if (!b.dead && !b.dying && b.state !== 'hidden' && (b.alpha ?? 1) >= 0.5) drawFrostMark(g, b, b.x + b.w / 2, b.y - 12, cx, cy);
  }
  drawEnemyTags(g, list.flatMap((e) => e.rt.enemies), cx, cy);
  for (const e of list) drawTownBubbles(g, e.rt, cx, cy); // (behind the hero, so a bubble never covers them)
  drawHero(g, cx, cy);
  if (G.debugBoxes) drawDebugBoxes(g, cx, cy);
  if (G.hero && G.hero.dead === 0) drawBuffFx(g, G.hero, Math.round(G.hero.x - 11 - cx), Math.round(G.hero.y - 13 - cy));
  for (const e of list) drawHazardsFront(g, e, cx, cy);
  for (const p of G.projectiles) drawProjectile(g, p, cx, cy);
  drawParticles(g, cx, cy);
  for (const e of list) drawProps(g, e, cx, cy, true);
  drawAmbient(g);
  drawRain(g);
  drawSpell(g, cx, cy);
  drawRoar(g, cx, cy);
  // night modifier (and the gloom of the caves) \u2014 light holes around hero, torches, fire
  drawNight(g, cx, cy, Math.max(G.fx.night, G.fx.cave || 0));
  if (G.lightning > 0) { g.fillStyle = 'rgba(255,255,255,' + ((G.lightning / 16) * (SCREEN.flash === 'soft' ? 0.25 : 1)).toFixed(2) + ')'; g.fillRect(0, 0, W, H); }
  // interact prompt
  if (G.interactTarget && G.hero && G.hero.dead === 0 && G.state === 'play') {
    const t = G.interactTarget, x = Math.round(t.x - cx), top = G.hero.y - cy - promptLift(G.hero), y = Math.round((top < 4 ? G.hero.y - cy + G.hero.h + 5 : top) + Math.sin(G.t * 0.15) * 1.5); // (under the feet if there's no room over the head)
    const label = { sign: 'READ', anvil: 'FORGE', smith: 'SHARPEN', merchant: 'TRADE' }[t.type] || t.label || 'USE';
    const tw = textWidth('\u2191 ' + label, 'small') + 7; // (4 px before the text, 3 after)
    const px = clamp(Math.round(G.hero.x + G.hero.w / 2 - cx) - tw / 2, 2, W - tw - 2);
    const d = painter(g);
    d.r(px, y - 2, tw, 9, '#140c1c'); d.r(px + 1, y - 1, tw - 2, 7, '#fff8e0');
    drawText(g, '\u2191 ' + label, px + 4, y, '#3a2a1a');
    void x;
  }
}

/* ---------------- the Reorg Warlock's gravity spell (SPEC 7.8) ---------------- */
function drawSpell(g, cx, cy) {
  if (G.fx.spell > 0.01) { g.fillStyle = 'rgba(140,80,220,' + (0.13 * G.fx.spell).toFixed(3) + ')'; g.fillRect(0, 0, W, H); }
  const r = G.ripple;
  if (!r) return;
  const k = r.t / 40, rad = r.out ? 8 + k * 340 : 340 * (1 - k) + 6;
  g.save();
  g.globalAlpha = clamp(1 - k * 0.8, 0, 1) * 0.8;
  g.strokeStyle = r.out ? '#b07af0' : '#ffffff'; g.lineWidth = 2;
  g.beginPath(); g.arc(Math.round(r.x - cx), Math.round(r.y - cy), rad, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = '#e0c8ff'; g.lineWidth = 1;
  g.beginPath(); g.arc(Math.round(r.x - cx), Math.round(r.y - cy), Math.max(1, rad - 6), 0, Math.PI * 2); g.stroke();
  g.restore();
}

/* ---------------- boss intro cinematic ---------------- */
function drawRoar(g, cx, cy) {
  const f = G.fight, I = f && f.intro;
  if (!I || I.t < I.roarAt) return;
  const b = f.boss, bx = Math.round(b.x + b.w / 2 - cx), by = Math.round(b.y + b.h * 0.35 - cy);
  g.save();
  for (let i = 0; i < 4; i++) {
    const age = I.t - I.roarAt - i * 9;
    if (age < 0 || age >= 44) continue;
    g.globalAlpha = (1 - age / 44) * 0.7;
    g.strokeStyle = i % 2 ? '#ffd0a0' : '#ffffff'; g.lineWidth = 2;
    g.beginPath(); g.arc(bx, by, 8 + age * 4.5, 0, Math.PI * 2); g.stroke();
  }
  g.restore();
}

/** Letterbox bars while the intro plays. */
function drawIntroBars(g, I) {
  const k = clamp(Math.min(I.t / 14, (I.len - I.t) / 14), 0, 1);
  const bh = Math.round(16 * k);
  if (bh <= 0) return;
  g.fillStyle = '#07050d'; g.fillRect(0, 0, W, bh); g.fillRect(0, H - bh, W, bh);
}

/** A ring that drains as time runs out (cooldowns, the spell timer). */
function drawRing(g, x, y, r, frac, color) {
  if (frac <= 0) return;
  g.save(); g.strokeStyle = color; g.lineWidth = 1;
  g.beginPath(); g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(frac, 0, 1)); g.stroke();
  g.restore();
}

/* Banners have one fixed place, the top of the screen (user 2026-12-23: "banners can just go at the top of the screen. Having
 * them change depending on player location is clunky"). The level's name card, the messages and the map's banner share this
 * spot, between the hearts and the purse, one at a time: a message waits for the card before it (tickCards). Nothing that
 * is drawn over play may move because of where the hero is. */
const BANNER = { x: 60, y: 18, w: 200 };
/** How far the hero's hat or hair rises above its box, px. */
function headroom(h) { return h.bare ? 5 : { wizard: 14, knight: 8, ranger: 8 }[h.cls] || 6; }
/** How far above the hero's box the prompt's text sits, clear of the hat. */
function promptLift(h) { return Math.max(16, headroom(h) + 10); }
/** The message box, in the banners' place. */
function drawMessageBox(g) {
  if (!G.message || bannerBusy()) return;
  const m = G.message;
  const lines = wrapText(m.text, BANNER.w - 16, 'small').slice(0, 4);
  const bh = lines.length * 8 + 8, bw = BANNER.w, bx = BANNER.x, by = BANNER.y;
  const a = Math.min(m.t / 8, (m.len - m.t) / 12);
  // see-through, so the level shows behind it while you play; the text stays solid with an outline (user request 2026-12-19)
  g.globalAlpha = clamp(a, 0, 1) * 0.45;
  panel(g, bx, by, bw, bh, '#1e1830', '#f0e0b0');
  g.globalAlpha = clamp(a, 0, 1);
  lines.forEach((ln, i) => drawText(g, ln, bx + 8, by + 5 + i * 8, '#ffffff', { outline: '#140c1c' }));
  g.globalAlpha = 1;
}

/* ---------------- HUD ---------------- */
function panel(g, x, y, w, h, fill, border) {
  const d = painter(g);
  d.r(x, y, w, h, border || '#140c1c');
  d.r(x + 1, y + 1, w - 2, h - 2, fill || '#2a2040');
  d.r(x + 1, y + 1, w - 2, 1, 'rgba(255,255,255,0.18)');
}

function renderHUD(g) {
  const h = G.hero;
  if (!h || G.scene) return;
  // hearts
  const full = Math.floor(h.hearts);
  for (let i = 0; i < h.maxHearts; i++) g.drawImage(Spr.heart[i < full ? 0 : 2].r, 5 + i * 10, 5);
  let y = 16;
  const under = !moveCardFor(); // (the move card lies over the rows under the hearts, in the gate room)
  if (under) {
    // coins this level + challenge (not in towns)
    if (G.run && !isTown(G.run.seg) && !G.training) { // (not in the dev harness's training room either)
      g.drawImage(Spr.coin[0].r, 5, y);
      drawText(g, G.run.coins + '/' + G.run.coinsTotal, 15, y + 1, '#fff4b0', { outline: '#140c1c' });
      y += 10;
      const ch = G.run.seg.challenge || {};
      let txt = '', ok = null;
      if (ch.type === 'nodamage') { ok = G.run.damage === 0; txt = 'NO DAMAGE ' + (ok ? '\u2713' : '\u2717'); }
      else if (ch.type === 'allcoins') { ok = G.run.coins >= G.run.coinsTotal; txt = 'ALL COINS ' + (ok ? '\u2713' : G.run.coins + '/' + G.run.coinsTotal); }
      else if (ch.type === 'speed') { const s = G.run.frames / 60; ok = s <= (ch.par || 0); txt = 'PAR ' + fmtTime(ch.par || 0) + '  ' + fmtTime(s); }
      if (txt) { drawText(g, txt, 5, y, G.run.cleared ? '#a0ffa0' : ok === false ? '#ff9a9a' : '#d8d0ff', { outline: '#140c1c' }); y += 9; }
    }
    // class special: cooldown bar, or the knight's shield (greyed with a ring while knocked away)
    if (h.bare) { /* nothing to show yet */ } else if (h.cls === 'knight') {
      const broken = h.shieldCd > 0;
      g.drawImage(Spr.shieldIcon[broken ? 1 : 0].r, 5, y - 1);
      if (broken) drawRing(g, 9, y + 3, 6, h.shieldCd / GUARD_COOLDOWN, '#ffd060');
      drawText(g, 'C', 16, y, broken ? '#6a6478' : '#c8d0e0', { outline: '#140c1c' });
      // guard pips: full, empty, and the one refilling shown filling up from the bottom
      if (h.guard < guardMax(h) || h.blocking) for (let i = 0; i < guardMax(h); i++) {
        g.fillStyle = i < h.guard ? '#c8d0e0' : '#5a5470'; g.fillRect(24 + i * 4, y + 1, 3, 3);
        if (i === h.guard && h.guardWait === 0) { const f = Math.ceil((3 * h.guardRegen) / GUARD_REGEN_STEP); if (f > 0) { g.fillStyle = '#9aa4c0'; g.fillRect(24 + i * 4, y + 4 - f, 3, f); } }
      }
      // the shield charge (C + X) recharges like the other classes' specials
      const frac = 1 - h.chargeCd / Math.max(1, Math.round(CHARGE_CD * heroFx().spCd)), cy2 = y + 8, d = painter(g);
      d.r(5, cy2, 28, 5, '#140c1c'); d.r(6, cy2 + 1, Math.round(26 * frac), 3, frac >= 1 ? '#7af8ff' : '#4a7a9a');
      drawText(g, 'C+X', 36, cy2, frac >= 1 ? '#7af8ff' : '#6a8aa0', { outline: '#140c1c' });
    } else {
      const cd = specialCd(h.cls);
      if (cd) {
        const frac = 1 - h.spCd / cd;
        const d = painter(g);
        d.r(5, y, 28, 5, '#140c1c'); d.r(6, y + 1, Math.round(26 * frac), 3, frac >= 1 ? '#7af8ff' : '#4a7a9a');
        drawText(g, 'C', 36, y, frac >= 1 ? '#7af8ff' : '#6a8aa0', { outline: '#140c1c' });
      }
      // the rogue's thrown dagger (hold attack, let go) recharges on its own since 2026-12-22
      if (h.cls === 'rogue') {
        const tf = 1 - h.throwCd / ROGUE_THROW_CD, ty2 = y + 8, d = painter(g);
        d.r(5, ty2, 28, 5, '#140c1c'); d.r(6, ty2 + 1, Math.round(26 * tf), 3, tf >= 1 ? '#c8a0ff' : '#6a5a8a');
        drawText(g, 'HOLD X', 36, ty2, tf >= 1 ? '#c8a0ff' : '#7a6a9a', { outline: '#140c1c' });
      }
    }
  }
  // name + level
  const nm = fitText(G.heroInfo.name || 'Hero', 110, 'small');
  const lv = 'LV ' + (G.heroInfo.level || 1);
  const right = W - 5;
  drawText(g, lv, right, 5, '#fff0a0', { align: 'right', outline: '#140c1c' });
  const lvw = textWidth(lv, 'small');
  drawText(g, nm, right - lvw - 6, 5, '#ffffff', { align: 'right', outline: '#140c1c' });
  const ic = !h.bare && Spr.classIcon[h.cls];
  if (ic) g.drawImage(ic.r, right - lvw - 6 - textWidth(nm, 'small') - 13, 3);
  // modifier icons; the warlock's feather glows with a draining ring while its spell is on
  let mx = right - 8;
  const my = 14;
  const icons = under && !G.bossCard; // (a card across the screen would cut them in half)
  if (Sound.muted && icons) { const d = painter(g); d.r(mx + 1, my + 1, 2, 4, '#ffffff'); d.r(mx + 3, my, 2, 6, '#ffffff'); d.r(mx + 6, my + 1, 1, 1, '#ff6a6a'); d.r(mx + 6, my + 4, 1, 1, '#ff6a6a'); mx -= 11; }
  if (G.level && icons) {
    for (const k of MODIFIER_IDS.slice().reverse()) {
      if (!G.level.mods.has(k) || !Spr.modIcon[k]) continue;
      const on = k !== 'lowgrav' || !!G.spell;
      g.globalAlpha = on ? 1 : 0.45;
      g.drawImage(Spr.modIcon[k].r, mx, my);
      g.globalAlpha = 1;
      if (k === 'lowgrav' && G.spell) drawRing(g, mx + 4, my + 4, 6, G.spell.t / G.spell.max, '#d8b0ff');
      mx -= 11;
    }
  }

  // boss bar (and the refill after a death in the fight, SPEC 7.10)
  const b = G.fight && G.fight.boss;
  const I = G.fight && G.fight.intro;
  const bw = 200, bx = (W - bw) / 2;
  const by = H - 16; // (its name over it)
  const fill = I ? clamp((I.t - I.cardAt) / Math.max(1, I.roarAt + 24 - I.cardAt), 0, 1) : 1; // the bar fills up during the intro
  if (b && !b.dead && b.state !== 'hidden' && !(I && I.t < I.cardAt)) {
    const info = BOSS_INFO[b.id] || {};
    drawText(g, (info.name || '').toUpperCase(), bx, by - 8, '#ffe0e8', { outline: '#140c1c' });
    if (G.fight.seg.round && b.id !== 'ghost') drawText(g, 'ROUND ' + G.fight.seg.round, bx + bw, by - 8, '#c8b8e0', { align: 'right', outline: '#140c1c' });
    const d = painter(g);
    d.r(bx - 1, by - 1, bw + 2, 7, '#140c1c'); d.r(bx, by, bw, 5, '#3a2030');
    const fw = Math.round((bw * b.hp * fill) / b.maxHp);
    d.r(bx, by, fw, 5, b.flash ? '#ffffff' : '#e83a5a'); d.r(bx, by, fw, 1, '#ff9aaa');
  } else if (G.bossRefill) {
    const R = G.bossRefill, k = clamp((R.t - 20) / 60, 0, 1);
    const frac = R.from + (1 - R.from) * k;
    drawText(g, R.name.toUpperCase(), bx, by - 8, '#ffe0e8', { outline: '#140c1c' });
    if (k > 0 && k < 1 && G.t % 8 < 4) drawText(g, 'REGAINING STRENGTH', bx + bw, by - 8, '#ff9aaa', { align: 'right', outline: '#140c1c' });
    const d = painter(g);
    d.r(bx - 1, by - 1, bw + 2, 7, '#140c1c'); d.r(bx, by, bw, 5, '#3a2030');
    const fw = Math.round(bw * frac);
    d.r(bx, by, fw, 5, k >= 1 ? '#e83a5a' : '#ff7a9a'); d.r(bx, by, fw, 1, '#ffd0d8');
  }

  // purse (coins, scrap) and the 1-4 hotbar (58-economy.js)
  // the shop menu shows its own purse and hotbar
  if (!G.shop && !h.bare) { if (under) drawPurse(g); drawHotbar(g); }
  // level name card
  if (G.card) {
    const c = G.card;
    const slide = Math.min(1, c.t / 14, (c.len - c.t) / 14);
    const cw = BANNER.w, cx = BANNER.x, last = wrapText([c.goal, c.mods].filter(Boolean).join('  \u00b7  '), cw - 16, 'small').slice(0, 2);
    const ch = (c.sub ? 34 : 24) + last.length * 8, cy = Math.round(BANNER.y - (BANNER.y + ch) * (1 - clamp(slide, 0, 1))); // (in from the top)
    panel(g, cx, cy, cw, ch, '#1e1830', c.color || '#f0e0b0');
    g.fillStyle = c.color || '#c8a060'; g.fillRect(cx + 1, cy + 1, 4, ch - 2);
    drawText(g, fitText(c.top || '', cw - 16, 'small'), cx + 10, cy + 4, shade(c.color || '#f0e0b0', 0.45));
    drawText(g, fitText(c.title || '', cw - 16, 'big'), cx + 10, cy + 12, '#ffffff', { font: 'big' });
    if (c.sub) drawText(g, fitText(c.sub + (c.cleared ? '  (cleared)' : ''), cw - 16, 'small'), cx + 10, cy + 23, '#fff0a0');
    last.forEach((ln, i) => drawText(g, ln, cx + 10, cy + (c.sub ? 32 : 23) + i * 8, '#b8b0d8'));
  }
  drawMessageBox(g);

  // FIGHT! when the intro hands control back
  if (G.fightBanner) {
    const fb = G.fightBanner;
    const pop = fb.t < 8 ? 1 + (8 - fb.t) * 0.12 : 1;
    const a = clamp((fb.len - fb.t) / 14, 0, 1);
    g.globalAlpha = a;
    drawText(g, 'FIGHT!', W / 2, 70, '#fff0a0', { align: 'center', font: 'big', scale: Math.max(2, Math.round(2 * pop)), outline: '#3a0a14' });
    g.globalAlpha = 1;
  }

  // boss name card
  if (G.bossCard) {
    const c = G.bossCard;
    const k = Math.min(1, c.t / 12, (c.len - c.t) / 12);
    const y0 = 16; // (under the hearts, over the rest of the readouts)
    g.fillStyle = 'rgba(10,6,20,' + (0.94 * clamp(k, 0, 1)).toFixed(2) + ')';
    g.fillRect(0, y0, W, 40);
    const off = Math.round((1 - clamp(k, 0, 1)) * 200);
    g.fillStyle = '#e83a5a'; g.fillRect(0, y0, W, 1); g.fillRect(0, y0 + 39, W, 1);
    if (c.round) drawText(g, 'INTERVIEW ROUND ' + c.round, W / 2 - off, y0 + 5, '#ff9aaa', { align: 'center' });
    else drawText(g, 'THE HUNT', W / 2 - off, y0 + 5, '#b8c8ff', { align: 'center' });
    drawText(g, c.name, W / 2 + off, y0 + 14, '#ffffff', { align: 'center', font: 'big', outline: '#3a0a14' });
    drawText(g, c.sub, W / 2 - off, y0 + 28, '#d8c8e8', { align: 'center' });
  }
}

/* ---------------- menus / overlays ---------------- */
const CONTROLS_LINES = [
  ['\u2190 \u2192 / A D', 'Move'],
  ['Z / SPACE', 'Jump (hold for higher)'],
  ['\u2193 / S', 'Duck: shots pass over your head'],
  ['\u2193 + JUMP', 'Drop down through a thin platform'],
  ['X / J', 'Attack'],
  ['\u2191 / \u2193 + X', 'Attack up / down (in the air: bounce off foes)'],
  ['C / K', 'Class special (your evade)'],
  ['\u2191 / E', 'Use: signs, anvils, the merchant'],
  ['1 - 4', 'Use a hotbar item'],
  ['ESC / M / T', 'Pause / mute / TV look'],
];
const CLASS_TIPS = {
  knight: 'KNIGHT: X three times for slash, sweep, chop; hold X and let go for a long stab. Hold C to raise your shield (each block uses a guard pip). Attack with the shield up to charge!',
  ranger: 'RANGER: arrows hit from afar; they stick in a foe, and the third in it bursts the rest. Hold X and let go for a stagger arrow that knocks shields aside. C: flip volley - flip the way you hold, invulnerable, firing three arrows.',
  rogue: 'ROGUE: quick dagger swings; a hit lets you slip past. Backstab from behind (x2). C dashes through foes. Hold X and let go to throw a dagger (hold Up: throw it up).',
  wizard: 'WIZARD: X three times: frost chills, an ice lance freezes it solid, lightning from the sky shatters it and chains on. Hold X and let go for a great fireball that leaves fire on the ground. C blinks forward (invulnerable). Hold jump while falling to glide.',
  monk: 'MONK: press X three times for a combo. Hold X until you glow: the next hit is countered, with an uppercut if you hold up. C is a dash kick, even mid-punch: invulnerable while dashing and a moment after.',
};

/** The pause screen's buttons: arrows and Enter, or a click; in a level also back to the map (Q / Backspace). */
function pauseButtons() {
  const list = [['resume', 'RESUME (ESC)'], ['settings', 'SETTINGS']];
  if (G.level && G.state === 'play') list.push(['map', 'TO THE MAP (Q)']);
  const w = 90, gap = 6, x0 = Math.round((W - list.length * w - (list.length - 1) * gap) / 2);
  return list.map(([id, label], i) => ({ id, label, x: x0 + i * (w + gap), y: 142, w, h: 13 }));
}

function renderPause(g) {
  g.fillStyle = 'rgba(8,6,20,0.8)'; g.fillRect(0, 0, W, H);
  drawText(g, 'PAUSED', W / 2, 5, '#ffffff', { align: 'center', font: 'big', scale: 2, outline: '#140c1c' });
  if (G.state === 'map') {
    const lines = [['\u2190 \u2192 / A D', 'Choose a level'], ['\u2191 \u2193', 'Follow the path where it turns'], ['ENTER / Z / X', 'Play the level'], ['ESC', 'Pause'], ['M', 'Mute'], ['T', 'TV look: light, full, off']];
    lines.forEach(([k, v], i) => { drawText(g, k, 150, 40 + i * 11, '#fff0a0', { align: 'right' }); drawText(g, v, 160, 40 + i * 11, '#d8d0ff'); });
  } else {
    CONTROLS_LINES.forEach(([k, v], i) => {
      drawText(g, k, 120, 33 + i * 8, '#fff0a0', { align: 'right' });
      drawText(g, v, 130, 33 + i * 8, '#d8d0ff');
    });
    const tip = wrapText(CLASS_TIPS[G.hero ? G.hero.cls : G.heroInfo.cls] || '', 280, 'small');
    tip.forEach((ln, i) => drawText(g, ln, W / 2, 117 + i * 8, '#7af8ff', { align: 'center' }));
  }
  const btns = pauseButtons();
  btns.forEach((b, i) => {
    const on = G.paused && i === (G.pauseSel || 0);
    panel(g, b.x, b.y, b.w, b.h, on ? '#4a3a90' : '#2a2050', on ? '#fff0a0' : '#5a5290');
    drawText(g, b.label, b.x + b.w / 2, b.y + 4, on ? '#ffffff' : '#c8c0e8', { align: 'center' });
  });
  if (G.autoPaused) drawText(g, 'CLICK THE GAME TO CONTINUE', W / 2, 160, '#ffffff', { align: 'center' });
  drawText(g, 'T  TV LOOK: ' + pct(SCREEN.tv) + (Sound.muted ? '     M  SOUND MUTED' : ''), W / 2, 168, '#a8a0c0', { align: 'center' });
}

function renderTitle(g) {
  const cx = G.t * 0.6;
  drawLayerSet(g, 'forest', cx, WORLD_H - H);
  // ground strip
  const ts = buildTileset('forest');
  const off = Math.floor(cx) % TILE;
  for (let x = -off; x < W + TILE; x += TILE) { g.drawImage(ts.top[(Math.floor((x + cx) / TILE) & 3) % 3], x, 148); g.drawImage(ts.fill[0], x, 164); }
  // hero running in place
  const cls = G.heroInfo.cls || 'knight';
  const set = buildHeroSprites(cls);
  g.drawImage(set['run' + (Math.floor(G.t / 3) % RUN_FRAMES)][Math.floor(G.t / 8) % 2][0], 144 - HERO_PAD, 148 - 31 - HERO_PAD);
  // a slime chasing for fun
  g.drawImage(Spr.slime[[0, 1, 0, 2][Math.floor(G.t / 8) % 4]].r, 96 + Math.sin(G.t * 0.03) * 6, 148 - 16);
  // logo
  const logo = buildLogo();
  const ly = 26 + Math.round(Math.sin(G.t * 0.05) * 2);
  g.drawImage(logo, Math.round((W - logo.width) / 2), ly);
  drawText(g, gameText('subtitle'), W / 2, ly + logo.height + 4, '#ffffff', { align: 'center', outline: '#140c1c' });
  if (G.armed) {
    if (G.t % 60 < 40) drawText(g, 'PRESS START', W / 2, 92, '#fff0a0', { align: 'center', font: 'big', outline: '#3a2008' });
    drawText(g, 'ENTER, SPACE OR CLICK', W / 2, 104, '#e0d8f8', { align: 'center', outline: '#140c1c' });
  }
  // controls hint
  g.fillStyle = 'rgba(10,8,24,0.7)'; g.fillRect(0, 166, W, 14);
  drawText(g, '\u2190\u2192 MOVE  Z/SPACE JUMP  \u2193+JUMP DROP  X ATTACK  C SPECIAL  ESC PAUSE  M MUTE', W / 2, 170, '#d8d0ff', { align: 'center' });
}

function renderFade(g) {
  const f = G.fade;
  if (!f) return;
  const peak = f.peak != null ? f.peak : f.len / 2;
  let a;
  if (peak <= 0) a = 1 - f.t / f.len;
  else a = f.t <= peak ? f.t / peak : 1 - (f.t - peak) / Math.max(1, f.len - peak);
  g.globalAlpha = clamp(a, 0, 1);
  g.fillStyle = f.color || '#000000'; g.fillRect(0, 0, W, H);
  g.globalAlpha = 1;
}

// ---------------------------------------------------------------- 75-results.js
/* ==========================================================================
 * 75-results.js \u2014 the LEVEL COMPLETE! screen (SPEC 7.3): fanfare, banner,
 * tallies one after another, then the rewards the app sends through
 * JQGame.showRewards(r). Enter / Space / X / click goes back to the map.
 * ======================================================================== */

const RARITY_COLOR = { common: '#c8c8d0', uncommon: '#6ad86a', rare: '#5aa0ff', epic: '#b07af0', legendary: '#ffd060', forged: '#ff8a3a' };
const RESULTS_WAIT = 90; // 1.5 s after the tallies before showing the screen without rewards

function startResults(o) {
  const ch = o.challenge || {};
  const tallies = [
    { kind: 'coins', label: 'COINS', target: o.coins, total: o.coinsTotal, good: o.coinsTotal > 0 && o.coins >= o.coinsTotal },
    { kind: 'time', label: 'TIME', text: fmtTime(o.time) + (ch.type === 'speed' ? '  PAR ' + fmtTime(ch.par || 0) : ''), good: ch.type === 'speed' ? o.met : null, best: o.newBestTime && o.hadBest },
    { kind: 'damage', label: 'DAMAGE TAKEN', target: o.damage, good: o.damage === 0 },
    { kind: 'challenge', label: 'CHALLENGE', text: CHALLENGE_SHORT[ch.type] || 'None', good: o.met },
  ];
  for (const t of tallies) {
    t.dur = t.kind === 'coins' ? Math.min(48, Math.max(1, t.target) * 3) + 14 : t.kind === 'damage' ? Math.min(30, t.target * 6) + 14 : t.kind === 'challenge' ? 40 : 26;
  }
  G.results = Object.assign({}, o, {
    t: 0, delay: o.how === 'crown' ? 80 : o.how === 'forge' ? 36 : 24,
    tallies, ti: 0, tt: 0, phase: 'tally', waitT: 0, noPanel: false,
    rewards: null, rt: 0, rtTotal: 0, canClose: false,
  });
  G.state = 'results';
  G.message = null; G.card = null;
  if (G.hero) { G.hero.vx = 0; G.hero.atkT = 0; G.hero.blocking = false; }
  Sound.music('fanfare');
}

/** JQGame.showRewards(r): ignored unless a results screen is showing. */
function showRewardsImpl(r) {
  const R = G.results;
  if (!R || !r || typeof r !== 'object' || R.rewards) return false;
  const num = (v) => (Number.isFinite(Number(v)) ? Math.round(Number(v)) : 0);
  const str = (v, n) => String(v == null ? '' : v).slice(0, n || 60);
  const clean = {
    firstClear: !!r.firstClear,
    xp: Math.max(0, num(r.xp)),
    breakdown: (Array.isArray(r.breakdown) ? r.breakdown : []).filter((b) => b && typeof b === 'object').slice(0, 6).map((b) => ({ label: str(b.label, 40), xp: num(b.xp) })),
    relic: r.relic && typeof r.relic === 'object' && r.relic.name ? { id: str(r.relic.id, 40), name: str(r.relic.name, 40), rarity: RARITY_COLOR[r.relic.rarity] ? r.relic.rarity : 'common' } : null,
    levelUp: r.levelUp && typeof r.levelUp === 'object' && Number(r.levelUp.level) > 0 ? { level: num(r.levelUp.level), title: str(r.levelUp.title, 40) } : null,
    totalXp: Math.max(0, num(r.totalXp)),
  };
  if (!clean.xp && clean.breakdown.length) clean.xp = clean.breakdown.reduce((a, b) => a + b.xp, 0);
  R.rewards = clean;
  R.timeline = rewardsTimeline(clean, R);
  if (R.phase === 'wait') beginRewards(R);
  return true;
}

function rewardsTimeline(rw, R) {
  const tl = { lines: [], total: 0 };
  let t = 8;
  if (!rw.firstClear) { tl.replay = t; t += 40; if (R.newBestTime && R.hadBest) { tl.best = t; t += 30; } tl.total = t; return tl; }
  for (let i = 0; i < rw.breakdown.length; i++) { tl.lines.push(t); t += 20; }
  tl.sum = t; t += 18;
  if (rw.relic) { tl.relic = t; t += 56; }
  if (rw.levelUp) { tl.levelUp = t; t += 56; }
  tl.total = t;
  return tl;
}

function beginRewards(R) { R.phase = 'rewards'; R.rt = 0; R.noPanel = false; }

function finishTallies(R) { R.ti = R.tallies.length; R.tt = 0; R.phase = 'wait'; R.waitT = 0; if (R.rewards) beginRewards(R); }

function updateResults(P) {
  const R = G.results;
  if (!R) return;
  R.t++;
  const go = P.start || P.jump || P.attack || P.interact || P.click;
  if (R.delay > 0) { R.delay--; if (go) R.delay = 0; return; }
  if (go) {
    if (R.canClose) { closeResults(); return; }
    // first press: skip the animations
    if (R.phase === 'tally') finishTallies(R);
    if (R.phase === 'rewards') { R.rt = R.timeline.total; }
    if (R.phase === 'wait') { R.noPanel = true; R.canClose = true; }
  }
  if (R.phase === 'tally') {
    const T = R.tallies[R.ti];
    R.tt++;
    if (T.kind === 'coins' || T.kind === 'damage') {
      const shown = Math.min(T.target, Math.floor(R.tt / 3));
      if (R.tt % 3 === 0 && R.tt / 3 <= T.target && T.target > 0) Sound.sfx('tally');
      T.shown = shown;
    } else if (R.tt === 6) Sound.sfx(T.kind === 'challenge' ? (T.good ? 'starStamp' : 'clink') : 'tally');
    if (T.kind === 'time' && T.best && R.tt === 16) Sound.sfx('coin');
    if (R.tt >= T.dur) { R.ti++; R.tt = 0; if (R.ti >= R.tallies.length) finishTallies(R); }
  } else if (R.phase === 'wait') {
    R.waitT++;
    if (R.waitT >= RESULTS_WAIT && !R.canClose) { R.noPanel = true; R.canClose = true; }
  } else if (R.phase === 'rewards') {
    const tl = R.timeline, prev = R.rt;
    R.rt = Math.min(tl.total, R.rt + 1);
    const at = (k) => k != null && prev < k && R.rt >= k;
    tl.lines.forEach((k, i) => { if (at(k) && R.rewards.breakdown[i].xp) Sound.sfx('tally'); });
    if (at(tl.sum)) Sound.sfx('coin');
    if (at(tl.relic)) Sound.sfx('loot');
    if (at(tl.levelUp)) Sound.sfx('levelup');
    if (at(tl.best)) Sound.sfx('starStamp');
    if (R.rt >= tl.total) { R.phase = 'done'; R.canClose = true; }
  }
}

function closeResults() {
  const R = G.results;
  if (!R) return;
  const id = R.seg.zone.id;
  G.results = null;
  exitLevel('complete');
  emit({ type: 'resultsClosed', zoneId: id });
  openMap({ focusId: id, stampId: R.first ? id : null, star: R.met });
}

/* ---------------- drawing ---------------- */
function drawRelicIcon(g, x, y, rarity, t) {
  const d = painter(g), c = RARITY_COLOR[rarity] || RARITY_COLOR.common;
  d.r(x + 3, y, 1, 3, '#c8b890'); d.r(x + 8, y, 1, 3, '#c8b890'); d.r(x + 4, y - 1, 4, 1, '#c8b890');
  d.tri(x + 6, y + 2, x + 1, y + 7, x + 11, y + 7, '#140c1c');
  d.tri(x + 6, y + 13, x + 1, y + 7, x + 11, y + 7, '#140c1c');
  d.tri(x + 6, y + 3, x + 2, y + 7, x + 10, y + 7, c);
  d.tri(x + 6, y + 12, x + 2, y + 7, x + 10, y + 7, shade(c, -0.3));
  d.r(x + 4, y + 5, 2, 1, '#ffffff'); d.p(x + 5, y + 4, '#ffffff');
  if (t % 40 < 6) d.p(x + 8, y + 6, '#ffffff');
}

function renderResults(g) {
  const R = G.results;
  if (!R || R.delay > 0) return;
  const k = clamp(R.t / 20, 0, 1);
  g.fillStyle = 'rgba(8,6,20,' + (0.78 * k).toFixed(3) + ')'; g.fillRect(0, 0, W, H);
  // banner
  const by = Math.round(8 - (1 - k) * 40);
  const ribbon = R.seg.color || '#c8a060';
  g.fillStyle = shade(ribbon, -0.45); g.fillRect(18, by + 2, W - 36, 30);
  g.fillStyle = ribbon; g.fillRect(22, by, W - 44, 30);
  g.fillStyle = shade(ribbon, 0.35); g.fillRect(22, by, W - 44, 1);
  drawText(g, 'LEVEL COMPLETE!', W / 2, by + 3, '#fff0a0', { align: 'center', font: 'big', scale: 2, outline: '#3a2008' });
  const sub = R.how === 'crown' ? 'THE CROWN IS YOURS!  ' : R.how === 'forge' ? 'ARMOUR FORGED!  ' : '';
  drawText(g, fitText(sub + R.seg.company + ' - ' + R.seg.title, W - 60, 'small'), W / 2, by + 21, '#ffffff', { align: 'center', outline: '#140c1c' });
  if (R.t % 8 === 0 && R.t < 200) { for (let i = 0; i < 2; i++) G.particles.push({ x: G.cam.x + 24 + Math.random() * (W - 48), y: G.cam.y + by + 30, vx: (Math.random() - 0.5) * 0.6, vy: 0.4 + Math.random() * 0.6, life: 60, max: 60, c: ['#fff0a0', '#ff8aa0', '#7af8ff', '#a0ff8a'][i + (R.t % 3)], s: 2, g: 0.01 }); }
  // tallies
  const tx = 14, ty = 46, tw = R.noPanel ? W - 28 : 146;
  panel(g, tx, ty, tw, 96, '#1e1830', '#7a6ab0');
  R.tallies.forEach((T, i) => {
    if (i > R.ti) return;
    const active = i === R.ti && R.phase === 'tally';
    const y = ty + 7 + i * 22;
    const appear = active ? clamp(R.tt / 6, 0, 1) : 1;
    g.globalAlpha = appear;
    drawText(g, T.label, tx + 8, y, '#b8b0d8');
    let val = '', col = '#ffffff';
    if (T.kind === 'coins') { val = (active ? T.shown || 0 : T.target) + ' / ' + T.total; col = T.good ? '#fff0a0' : '#fff4b0'; g.drawImage(Spr.coin[Math.floor(G.t / 6) % 4].r, tx + tw - 10 - textWidth(val, 'big') - 12, y + 6); }
    else if (T.kind === 'damage') { val = String(active ? T.shown || 0 : T.target); col = T.good ? '#a0ffa0' : '#ffb0b8'; }
    else if (T.kind === 'time') { val = T.text; col = T.good === false ? '#ffb0b8' : T.good ? '#a0ffa0' : '#ffffff'; }
    else { val = T.text; col = T.good ? '#fff0a0' : '#a8a0c0'; }
    // the value in the big font; one too wide for it drops to the small font rather than being cut short
    if (textWidth(val, 'big') <= tw - 60) drawText(g, val, tx + tw - 10, y + 7, col, { align: 'right', font: 'big' });
    else drawText(g, fitText(val, tw - 52, 'small'), tx + tw - 10, y + 9, col, { align: 'right' });
    if (T.kind === 'time' && T.best && (!active || R.tt >= 16)) drawText(g, 'NEW BEST!', tx + 8, y + 9, '#7af8ff');
    if (T.kind === 'challenge' && (!active || R.tt >= 6)) {
      const s = active ? Math.max(1, 3 - Math.floor(R.tt / 3)) : 1;
      const star = T.good ? Spr.star : Spr.starDim;
      g.drawImage(star.r, 0, 0, star.r.width, star.r.height, tx + 8 + textWidth('CHALLENGE', 'small') + 6 - (s - 1) * 3, y - 1 - (s - 1) * 3, star.r.width * s, star.r.height * s);
      drawText(g, T.good ? 'MET!' : 'MISSED', tx + 8, y + 9, T.good ? '#fff0a0' : '#8a84a0');
    }
    g.globalAlpha = 1;
  });
  // rewards
  if (!R.noPanel && R.rewards && R.phase !== 'tally' && R.phase !== 'wait') drawRewardsPanel(g, R);
  else if (!R.noPanel && R.phase === 'wait') { panel(g, 166, 46, 140, 96, '#1e1830', '#4a4070'); drawText(g, 'REWARDS' + '...'.slice(0, 1 + Math.floor(R.waitT / 12) % 3), 236, 88, '#8a84a0', { align: 'center' }); }
  // continue
  if (R.canClose && G.t % 60 < 42) drawText(g, 'PRESS ENTER TO CONTINUE', W / 2, 152, '#ffffff', { align: 'center', font: 'big', outline: '#140c1c' });
  else if (!R.canClose) drawText(g, 'ENTER: SKIP', W / 2, 155, '#6a6488', { align: 'center' });
  drawText(g, 'BACK TO THE WORLD MAP', W / 2, 165, '#a8a0c0', { align: 'center' });
}

function drawRewardsPanel(g, R) {
  const rw = R.rewards, tl = R.timeline, rt = R.rt;
  const px = 166, py = 46, pw = 140, ph = 96;
  panel(g, px, py, pw, ph, '#1e1830', '#fff0a0');
  drawText(g, 'REWARDS', px + pw / 2, py + 5, '#fff0a0', { align: 'center' });
  if (!rw.firstClear) {
    if (rt >= tl.replay) {
      drawText(g, 'REPLAY', px + pw / 2, py + 26, '#ffffff', { align: 'center', font: 'big' });
      drawText(g, 'No new rewards.', px + pw / 2, py + 38, '#b8b0d8', { align: 'center' });
      drawText(g, 'Rewards are for the first clear.', px + pw / 2, py + 46, '#8a84a0', { align: 'center' });
    }
    if (tl.best != null && rt >= tl.best) {
      const s = rt - tl.best < 8 ? 2 : 1;
      drawText(g, 'NEW BEST TIME!', px + pw / 2, py + 64, '#7af8ff', { align: 'center', font: 'big', scale: s, outline: '#0a2a3a' });
      drawText(g, fmtTime(R.time), px + pw / 2, py + 78, '#ffffff', { align: 'center' });
    }
    return;
  }
  const n = rw.breakdown.length, step = n > 4 ? 7 : 8;
  rw.breakdown.forEach((b, i) => {
    const t0 = tl.lines[i];
    if (rt < t0) return;
    const k = clamp((rt - t0) / 14, 0, 1);
    const y = py + 15 + i * step;
    drawText(g, fitText(b.label, 88, 'small'), px + 8, y, '#d8d0ff');
    drawText(g, '+' + Math.round(b.xp * k), px + pw - 8, y, '#a0ffa0', { align: 'right' });
  });
  const ys = py + 17 + n * step;
  if (rt >= tl.sum) {
    g.fillStyle = '#4a4070'; g.fillRect(px + 8, ys - 2, pw - 16, 1);
    const k = clamp((rt - tl.sum) / 10, 0, 1);
    drawText(g, 'TOTAL', px + 8, ys + 1, '#fff0a0');
    drawText(g, '+' + Math.round(rw.xp * k) + ' XP', px + pw - 8, ys, '#fff0a0', { align: 'right', font: 'big' });
  }
  let y = ys + 12;
  if (tl.relic != null && rt >= tl.relic) {
    const e = rt - tl.relic;
    if (e < 16) {
      // the reveal: a flash of light
      const r = 3 + e;
      g.fillStyle = e % 4 < 2 ? '#ffffff' : RARITY_COLOR[rw.relic.rarity]; g.fillRect(px + 14 - r / 2, y + 6 - r / 2, r, r);
    } else {
      drawRelicIcon(g, px + 8, y, rw.relic.rarity, G.t);
      drawText(g, 'RELIC FOUND! ' + rw.relic.rarity.toUpperCase(), px + 24, y + 1, RARITY_COLOR[rw.relic.rarity]);
      drawText(g, fitText(rw.relic.name, pw - 30, 'small'), px + 24, y + 8, '#ffffff');
    }
    y += 16;
  }
  if (tl.levelUp != null && rt >= tl.levelUp) {
    const e = rt - tl.levelUp;
    const s = e < 10 ? 2 : 1;
    const wob = e < 30 ? Math.round(Math.sin(e * 0.6) * 1.5) : 0;
    drawText(g, 'LEVEL UP!', px + pw / 2, y + wob, '#fff0a0', { align: 'center', font: 'big', scale: s, outline: '#3a2008' });
    if (e >= 10) drawText(g, fitText('Level ' + rw.levelUp.level + ' \u00b7 ' + rw.levelUp.title, pw - 12, 'small'), px + pw / 2, y + 9, '#7af8ff', { align: 'center' });
    if (e % 6 === 0 && e < 50) for (let i = 0; i < 3; i++) G.particles.push({ x: G.cam.x + px + 10 + Math.random() * (pw - 20), y: G.cam.y + y + 4, vx: (Math.random() - 0.5), vy: -0.8 - Math.random(), life: 30, max: 30, c: ['#fff0a0', '#7af8ff', '#ffffff'][i], s: 1, g: 0.03 });
  }
}

// ---------------------------------------------------------------- 76-settings.js
/* ==========================================================================
 * 76-settings.js \u2014 the settings menu (user request 2026-12-23: "new save settings - allow the player to determine how
 * much CRT filter is applied as well as a few other key settings"). Opened from the pause screen, or by the page with
 * JQGame.openSettings(). Everything behind it stands still but stays in view, so a change to the picture shows at once.
 * The page keeps the choices: each change sends { type: 'screen', tv, shake, flash, tips } or { type: 'audio', ... }.
 * ======================================================================== */

/** tv: how strong the TV look is, 0 to 100 (80-api.js, crtLook); shake: how far the screen shakes, 0 to 100 (shake());
 *  flash: 'full' or 'soft' white flashes; tips: do signs and tips speak up by themselves. */
const SCREEN = { tv: 40, shake: 100, flash: 'full', tips: true };
const TV_NAMES = { off: 0, light: 40, full: 100 }; // the three looks it had before the slider (and T's three stops)

const canFullscreen = () => typeof document !== 'undefined' && !!document.fullscreenEnabled;
const isFullscreen = () => typeof document !== 'undefined' && !!document.fullscreenElement;
function toggleFullscreen() {
  try {
    const p = isFullscreen() ? document.exitFullscreen() : (G.canvas.parentElement || G.canvas).requestFullscreen();
    if (p && p.catch) p.catch(() => {});
    if (p && p.then) p.then(() => focusCanvas(), () => {});
  } catch (err) { /* the browser said no: nothing changes */ }
}

const emitScreen = () => emit(Object.assign({ type: 'screen' }, SCREEN));
const emitAudio = () => emit(Object.assign({ type: 'audio' }, Sound.volumes));
const pct = (n) => (n > 0 ? n + '%' : 'OFF');
// each row: a label, what it shows, change(dir) for left and right; bar(): 0 to 1 for a slider, set(k) for a click on it
const SETTING_ROWS = [
  { label: 'TV LOOK', value: () => pct(SCREEN.tv), bar: () => SCREEN.tv / 100, set: (k) => { SCREEN.tv = Math.round(k * 20) * 5; emitScreen(); }, change: (n) => { SCREEN.tv = clamp(SCREEN.tv + n * 10, 0, 100); emitScreen(); }, help: 'Scan lines, glow and blur, like an old TV.' },
  { label: 'MUSIC', value: () => pct(Math.round(Sound.volumes.musicVolume * 100)), bar: () => Sound.volumes.musicVolume, set: (k) => { Sound.set({ musicVolume: Math.round(k * 20) / 20, muted: false }); emitAudio(); }, change: (n) => { Sound.set({ musicVolume: Math.round(clamp(Sound.volumes.musicVolume + n * 0.1, 0, 1) * 100) / 100, muted: false }); emitAudio(); }, help: 'How loud the music is.' },
  { label: 'SOUND EFFECTS', value: () => pct(Math.round(Sound.volumes.sfxVolume * 100)), bar: () => Sound.volumes.sfxVolume, set: (k) => { Sound.set({ sfxVolume: Math.round(k * 20) / 20, muted: false }); emitAudio(); }, change: (n) => { Sound.set({ sfxVolume: Math.round(clamp(Sound.volumes.sfxVolume + n * 0.1, 0, 1) * 100) / 100, muted: false }); emitAudio(); }, help: 'How loud hits, jumps and foes are.' },
  { label: 'SCREEN SHAKE', value: () => pct(SCREEN.shake), bar: () => SCREEN.shake / 100, set: (k) => { SCREEN.shake = Math.round(k * 4) * 25; shake(3); emitScreen(); }, change: (n) => { SCREEN.shake = clamp(SCREEN.shake + n * 25, 0, 100); shake(3); emitScreen(); }, help: 'How hard big hits shake the picture.' },
  { label: 'FLASHES', value: () => SCREEN.flash.toUpperCase(), change: () => { SCREEN.flash = SCREEN.flash === 'full' ? 'soft' : 'full'; emitScreen(); }, help: 'Soft dims the white flash of lightning and roars.' },
  { label: 'TIPS', value: () => (SCREEN.tips ? 'ON' : 'OFF'), change: () => { SCREEN.tips = !SCREEN.tips; emitScreen(); }, help: 'Off: a sign speaks only when you press Up at it.' },
  { label: 'FULL SCREEN', show: canFullscreen, value: () => (isFullscreen() ? 'ON' : 'OFF'), change: toggleFullscreen, help: 'Fill the whole monitor.' },
  { label: 'BACK', back: true, help: 'Changes are saved as you make them.' },
];
const settingRows = () => SETTING_ROWS.filter((r) => !r.show || r.show());

function openSettings() {
  if (G.settings) return;
  if (G.state === 'play' || G.state === 'map') pause();
  G.settings = { sel: 0 };
  Sound.setDuck(false); // (so the volume you hear is the one you're setting)
  Sound.sfx('menuSelect');
}
function closeSettings() {
  if (!G.settings) return;
  G.settings = null;
  if (G.paused || G.autoPaused) Sound.setDuck(true);
  Sound.sfx('menuMove');
}
function updateSettings(P) {
  const S = G.settings, rows = settingRows();
  S.sel = Math.min(S.sel, rows.length - 1);
  if (P.pause || P.quit) { closeSettings(); return; }
  if (P.up) { S.sel = (S.sel + rows.length - 1) % rows.length; Sound.sfx('menuMove'); }
  if (P.down) { S.sel = (S.sel + 1) % rows.length; Sound.sfx('menuMove'); }
  const r = rows[S.sel], go = P.start || P.jump || P.attack;
  if (r.back) { if (go) closeSettings(); return; }
  if (P.left || P.right) { r.change(P.left ? -1 : 1); Sound.sfx('menuMove'); }
  else if (go && !r.bar) { r.change(1); Sound.sfx('menuSelect'); }
}

const SET_BOX = { x: 46, y: 22, w: 228, row: 14, top: 22 };
const SET_BAR = { x: 118, w: 70 }; // (from the box's left edge)
function settingsHeight() { return SET_BOX.top + settingRows().length * SET_BOX.row + 14; }
function settingsClick(p) {
  const B = SET_BOX, rows = settingRows(), i = Math.floor((p.y - B.y - B.top) / B.row);
  if (p.x < B.x || p.x > B.x + B.w || p.y < B.y || p.y > B.y + settingsHeight()) { closeSettings(); return; }
  const r = rows[i];
  if (!r || p.y < B.y + B.top) return;
  G.settings.sel = i;
  if (r.back) { closeSettings(); return; }
  if (r.bar) { const k = (p.x - B.x - SET_BAR.x) / SET_BAR.w; if (k < -0.1 || k > 1.1) return; r.set(clamp(k, 0, 1)); } else r.change(1);
  Sound.sfx('menuMove');
}
function drawSettings(g) {
  const B = SET_BOX, rows = settingRows(), h = settingsHeight(), d = painter(g);
  g.fillStyle = 'rgba(8,6,20,0.35)'; g.fillRect(0, 0, W, H);
  panel(g, B.x, B.y, B.w, h, '#1e1830', '#7af8ff');
  drawText(g, 'SETTINGS', B.x + B.w / 2, B.y + 6, '#ffffff', { align: 'center', font: 'big' });
  rows.forEach((r, i) => {
    const y = B.y + B.top + i * B.row, on = i === Math.min(G.settings.sel, rows.length - 1);
    if (on) d.r(B.x + 4, y - 2, B.w - 8, B.row - 2, '#3a3068');
    drawText(g, r.label, B.x + 12, y + 1, on ? '#fff0a0' : '#d8d0ff');
    if (r.back) return;
    if (r.bar) {
      const x = B.x + SET_BAR.x, k = Math.round(r.bar() * SET_BAR.w);
      d.r(x - 1, y + 1, SET_BAR.w + 2, 6, '#140c1c'); d.r(x, y + 2, SET_BAR.w, 4, '#4a4280'); d.r(x, y + 2, k, 4, on ? '#7af8ff' : '#6a9ac0');
      d.r(x + clamp(k - 1, 0, SET_BAR.w - 3), y, 3, 8, '#ffffff');
    }
    const v = r.value() + (r.bar && r.label !== 'TV LOOK' && r.label !== 'SCREEN SHAKE' && Sound.muted ? ' (M)' : '');
    if (r.bar) drawText(g, v, B.x + B.w - 8, y + 1, '#ffffff', { align: 'right' });
    else drawText(g, '\u2190 ' + v + ' \u2192', B.x + SET_BAR.x + SET_BAR.w / 2, y + 1, '#ffffff', { align: 'center' });
  });
  drawText(g, rows[Math.min(G.settings.sel, rows.length - 1)].help, B.x + B.w / 2, B.y + h - 11, '#a8a0c8', { align: 'center' });
}

// ---------------------------------------------------------------- 77-scene.js
/* ==========================================================================
 * 77-scene.js \u2014 the campaign's opening (user request 2026-12-23: "Level 1 needs a cutscene with the hero waking up and
 * context before moving to tutorial. Let the player try out a few classes before committing"). A zone with `intro`
 * ({ scene, pick }) and a drawn map starts with it:
 *   scene: the hero asleep at the desk, the lights coming on, and the loudspeaker's news (SCENE_WAKE). Z, X or Enter
 *          moves on, Esc skips it. { type: 'sceneSeen', id } when it ends, so the page can remember.
 *   pick:  the hero has no weapon yet (hero.bare). The Lost & Found's five stands each hand one over, as often as you
 *          like, with dummies to try them on; the gate stays shut until you leave with one, and asks first.
 *          { type: 'heroChanged', cls } on every stand, { type: 'classPicked', cls } at the gate.
 * ======================================================================== */

// [who, what, what happens as the line starts]
const SCENE_WAKE = [
  ['', 'The clock on the wall stopped at 5:01. Nobody came to fix it.'],
  ['LOUDSPEAKER', 'ATTENTION, FORMER EMPLOYEE. YOUR POSITION HAS BEEN ELIMINATED.', 'jolt'],
  ['LOUDSPEAKER', 'SO HAS YOUR FLOOR. WELCOME TO UNEMPLOYMENT HELL, BASEMENT 4.', 'turn'],
  ['hero', 'My badge... it doesn\'t open anything anymore.', 'turn'],
  ['LOUDSPEAKER', 'SOMEWHERE FAR ABOVE, SOMEONE IS HIRING. THE ONLY WAY IS UP.', 'turn'],
  ['LOUDSPEAKER', 'BELONGINGS OF PAST EMPLOYEES ARE IN THE LOST AND FOUND. TAKE ONE. THEY WON\'T BE BACK.'],
  ['hero', 'Up it is, then.'],
];
const SCENE_DARK = 130;                            // frames before the first line, while the lights come on
const LIGHT_ON = [[34, 38], [58, 66], [92, 1e9]];  // when they are lit, in those frames

function startIntro(seg, intro) {
  const h = G.hero;
  if (intro.pick) { h.bare = true; G.entry.rt.gateShut = !!G.entry.geo.gate; }
  if (intro.scene) { h.asleep = true; h.face = 1; G.card = null; G.scene = { id: 'wake', t: 0, i: -1, lt: 0, bars: 0 }; }
}

function introDone(o) { const z = G.level.zone; z.intro = Object.assign({}, z.intro, o); }
function endScene() {
  const h = G.hero;
  if (h.asleep) { h.asleep = false; puff(h.x + h.w / 2, h.y + h.h, 5, '#e8e0d0', 1.4, 0.3); }
  h.face = 1;
  emit({ type: 'sceneSeen', id: G.scene.id });
  introDone({ scene: false }); // (not again if the hero starts the level over)
  G.scene = null;
  G.card = levelCardFor(G.level);
}

function sceneLit(S) { return S.t >= SCENE_DARK || LIGHT_ON.some(([a, b]) => S.t >= a && S.t < b); }
function nextSceneLine() {
  const S = G.scene, h = G.hero;
  S.i++; S.lt = 0;
  const L = SCENE_WAKE[S.i];
  if (!L) { endScene(); return; }
  if (L[0] === 'LOUDSPEAKER') Sound.sfx('ring');
  if (L[2] === 'jolt') { h.asleep = false; h.vy = -3.4; h.onGround = false; shake(2); Sound.sfx('jump'); floatText(h.x + h.w / 2, h.y - 14, '!', '#fff0a0', true); puff(h.x + h.w / 2, h.y + h.h, 6, '#e8e0d0', 1.6, 0.4); }
  if (L[2] === 'turn') h.face = -h.face;
}
const sceneText = (S) => (SCENE_WAKE[S.i] ? SCENE_WAKE[S.i][1] : '');
const sceneChars = (S) => Math.floor(S.lt * 0.8); // letters shown so far
function updateScene(P) {
  const S = G.scene, go = P.start || P.jump || P.attack || P.interact || P.right;
  S.t++; S.lt++;
  if (P.pause) { Sound.sfx('menuMove'); endScene(); return; }
  if (LIGHT_ON.some(([a, b]) => S.t === a || S.t === b)) Sound.sfx('crackle');
  if (S.i < 0) { if (S.t >= SCENE_DARK || go) { S.t = Math.max(S.t, SCENE_DARK); nextSceneLine(); } return; }
  const done = sceneChars(S) >= sceneText(S).length;
  if (!done && S.lt % 5 === 0) Sound.sfx('mapStep');
  if (go) { if (done) nextSceneLine(); else S.lt = 999; }
}

function drawScene(g) {
  const S = G.scene, lit = sceneLit(S), d = painter(g);
  if (!lit || S.i < 0) { g.fillStyle = lit ? 'rgba(4,2,10,0.35)' : 'rgba(4,2,10,0.93)'; g.fillRect(0, 0, W, H); }
  const bh = Math.min(12, S.t);
  g.fillStyle = '#07050d'; g.fillRect(0, 0, W, bh); g.fillRect(0, H - bh, W, bh);
  drawText(g, 'ESC  SKIP', W - 8, H - 9, '#6a6480', { align: 'right' });
  const L = SCENE_WAKE[S.i];
  if (!L) return;
  const text = sceneText(S), lines = wrapText(text, 270, 'small'), n = sceneChars(S), y0 = 18; // (over the hero's head, under the loudspeaker's nose)
  const who = L[0] === 'hero' ? (G.heroInfo.name || 'Hero').toUpperCase() : L[0], col = L[0] === 'hero' ? '#7af8ff' : '#ff9a8a';
  panel(g, 14, y0, W - 28, 34, '#1e1830', L[0] ? col : '#8a84a0');
  if (who) { const w = textWidth(who) + 8; d.r(20, y0 - 5, w, 10, '#140c1c'); drawText(g, who, 24, y0 - 3, col); }
  let left = n;
  lines.forEach((ln, i) => { if (left > 0) drawText(g, ln.slice(0, left), 24, y0 + 9 + i * 10, L[0] ? '#ffffff' : '#c8c0e0'); left -= ln.length + 1; });
  if (n >= text.length && G.t % 40 < 26) drawText(g, 'Z \u2192', W - 20, y0 + 24, '#fff0a0', { align: 'right' });
}

/* ---------------- the Lost & Found ---------------- */
function takeRack(cls) {
  if (!G.hero.bare && G.hero.cls === cls) return; // (its moves are on the card: drawMoveCard)
  if (G.hero.cls !== cls) setHero({ cls });
  const h = G.hero;
  h.bare = false; h.vx = 0;
  Sound.sfx('unlock');
  sparks(h.x + h.w / 2, h.y + 4, 14, ['#ffffff', '#fff0a0', '#7af8ff'], 2);
  G.message = null; // (the card shows its moves: drawMoveCard)
  G.gateAsked = null;
  emit({ type: 'heroChanged', cls });
}
/** The way out: it asks once, and opens on the second press (another stand in between asks again). */
function tryGate() {
  const h = G.hero, rt = G.entry.rt;
  if (h.bare) { Sound.sfx('clink'); showMessage('It won\'t open, and you have nothing to fight with. Look through the Lost & Found first.', 260); return; }
  const name = CLASS_DEFS[h.cls].name.toUpperCase();
  if (G.gateAsked !== h.cls) { G.gateAsked = h.cls; Sound.sfx('menuMove'); showMessage('Leave as the ' + name + '? Press Up again to open the gate, or go back and try another.', 420); return; }
  rt.gateShut = false; G.gateAsked = null;
  Sound.sfx('portcullis'); shake(2);
  showMessage(name + ' it is. You can change class later on the world map, with C.', 260);
  introDone({ pick: false });
  emit({ type: 'classPicked', cls: h.cls });
}

/* The gear on the stands, drawn near the hero's own height (user 2026-12-23: "sprites for the lost and found weapons should
 * be bigger and display them with more detail. Right now they are tiny and bland", then, of 42 x 40 px, "Decrease the size
 * of the weapons by 30%"; they were the HUD's 8 px class icons). Each is what that hero then wears and holds, in the same
 * colours (HERO_PAL). RACK_W x RACK_H, standing on its bottom row; each piece is outlined by itself, so one reads in front
 * of the other. */
const RACK_W = 30, RACK_H = 28;
let rackArt = null;
function buildRackArt() {
  const art = {};
  const make = (cls, ...pieces) => {
    const c = makeCanvas(RACK_W, RACK_H), g = ctx2d(c), P = HERO_PAL[cls];
    for (const f of pieces) { const l = makeCanvas(RACK_W, RACK_H); f(painter(ctx2d(l)), P); outlineCanvas(l, '#140c1c'); g.drawImage(l, 0, 0); }
    art[cls] = c;
  };

  make('knight', (d, P) => { // the shield: a gold rim, two reds, the cross
    const cx = 9, top = 6, half = (q) => (q < 9 ? 7 : Math.round(7 * Math.sqrt(Math.max(0, 1 - ((q - 8) / 11.5) ** 2))));
    for (let q = 0; q < 20; q++) {
      const w = half(q), y = top + q, i = w - 1; if (w < 1) continue;
      d.r(cx - w, y, w * 2 + 1, 1, P.gold); d.p(cx - w, y, P.goldL); d.p(cx + w, y, P.goldD);
      if (q < 1) { d.r(cx - w, y, w * 2, 1, P.goldL); continue; }
      if (i < 1 || half(q + 1) < 2) continue;
      d.r(cx - i, y, i * 2 + 1, 1, P.accent); d.r(cx + 3, y, Math.max(0, i - 2), 1, P.accentD); if (q < 11) d.p(cx - i, y, P.accentL);
    }
    d.r(cx - 1, top + 3, 2, 13, P.gold); d.r(cx - 1, top + 3, 1, 13, P.goldL); d.r(cx - 4, top + 6, 8, 2, P.gold); d.r(cx - 4, top + 6, 8, 1, P.goldL); d.r(cx - 1, top + 6, 2, 2, '#ffffff');
  }, (d, P) => { // the sword, point up: a lit edge, the groove, a dark edge, a wrapped grip and a red stone
    const x = 23;
    d.p(x, 1, P.metalL); d.r(x - 1, 2, 3, 1, P.metalM); d.r(x - 1, 3, 4, 15, P.metal); d.r(x - 1, 3, 1, 15, P.metalL); d.r(x + 2, 3, 1, 15, P.metalD); d.r(x + 1, 5, 1, 11, P.metalD); d.p(x + 2, 9, P.metalL);
    d.r(x - 4, 18, 10, 2, P.gold); d.r(x - 4, 18, 10, 1, P.goldL); d.p(x - 4, 17, P.goldL); d.p(x + 5, 17, P.gold); d.r(x, 18, 2, 2, P.accent); d.p(x, 18, P.accentL);
    for (let q = 0; q < 4; q++) { d.r(x, 20 + q, 2, 1, q % 2 ? '#5e3a1a' : '#9a6a34'); }
    d.r(x - 1, 24, 4, 2, P.gold); d.r(x - 1, 24, 3, 1, P.goldL);
  });

  make('ranger', (d, P) => { // the quiver: tooled leather and three arrows
    for (const [x, y, c, cd] of [[18, 4, '#e04040', '#a02828'], [21, 2, '#f4ecd8', '#c8bca0'], [24, 5, '#e04040', '#a02828']]) { d.r(x, y, 1, 9, '#c89a5a'); d.r(x - 1, y + 1, 1, 4, c); d.r(x + 1, y + 1, 1, 4, cd); d.p(x, y, '#fff8e0'); }
    for (let q = 0; q < 16; q++) { const i = q > 14 ? 1 : 0; d.r(17 + i, 11 + q, 9 - i * 2, 1, P.leather); d.p(17 + i, 11 + q, P.leatherL); d.r(24 - i, 11 + q, 2, 1, P.leatherD); }
    d.r(16, 11, 11, 2, P.leatherL); d.r(16, 12, 11, 1, P.leatherD); d.r(17, 22, 9, 1, P.leatherD);
    d.r(20, 15, 3, 4, P.main); d.r(20, 15, 1, 3, P.mainL); d.p(21, 14, P.mainL); d.r(21, 15, 1, 6, P.mainD); // a leaf, stamped on
    for (let q = 14; q < 22; q += 2) d.p(18, q, '#d8a868'); // stitches
  }, (d, P) => { // the bow: a deep curve, horn tips, the grip bound in green, the string
    const X = (q) => Math.round(12 - 9 * Math.sqrt(Math.max(0, 1 - ((q - 12) / 12.6) ** 2)));
    d.r(12, 2, 1, 23, P.string);
    for (let q = 0; q <= 24; q++) { const x = X(q), n = X(Math.min(24, q + 1)), a = Math.min(x, n), w = Math.max(2, Math.abs(n - x) + 1); d.r(a, q + 1, w, 1, P.bow); d.p(a, q + 1, '#dca45e'); if (w > 2) d.p(a + w - 1, q + 1, P.bowD); }
    d.r(11, 1, 3, 1, P.accent); d.r(11, 25, 3, 1, P.accent);
    d.r(2, 10, 4, 6, P.main); d.r(2, 10, 1, 6, P.mainL); d.r(5, 10, 1, 6, P.mainD); d.r(3, 12, 2, 1, P.mainD); d.r(3, 14, 2, 1, P.mainD);
  });

  // a dagger on the slant, point up: its pommel at the foot, going up to the right (s 1) or the left (s -1)
  const dagger = (s) => (d, P) => {
    const px = s > 0 ? 4 : 25, py = 25, at = (i, j, w, c) => d.r(s > 0 ? px + i + j : px - i - j - w + 1, py - i, w, 1, c);
    for (let i = 0; i < 2; i++) at(i, -1, 3, i ? '#c8a04a' : '#8a6a2a');
    for (let i = 2; i < 7; i++) { at(i, -1, 3, i % 2 ? '#443a5c' : '#2a2238'); at(i, -1, 1, '#5c5078'); }
    for (let i = 9; i < 22; i++) { const n = i > 19 ? 22 - i : 3; at(i, -1, n + 1, P.metal); at(i, -1, 1, '#ffffff'); if (n > 2) at(i, 2, 1, P.metalD); }
    for (let k = -4; k <= 4; k++) { const x = px + s * (8 + k), y = py - 8 + k; d.r(x, y - 1, 2, 2, '#c8a04a'); d.p(x, y - 1, '#ffe08a'); }
    d.r(px + s * 8 - (s > 0 ? 0 : 1), py - 9, 2, 2, '#d83a4a');
  };
  make('rogue', (d, P) => { // the hood behind them, empty, and still looking out; the red scarf
    d.r(9, 6, 12, 14, P.main); d.r(10, 4, 10, 2, P.main); d.r(12, 3, 6, 1, P.mainL); d.r(9, 6, 1, 13, P.mainL); d.r(10, 4, 4, 1, P.mainL); d.r(19, 6, 2, 14, P.mainD);
    d.r(8, 20, 14, 4, P.mainD); d.r(8, 20, 14, 1, P.mainM); d.r(10, 23, 2, 2, P.mainDD); d.r(14, 23, 2, 2, P.mainDD); d.r(18, 23, 2, 2, P.mainDD);
    d.r(11, 8, 8, 7, '#140e20'); d.r(12, 10, 2, 1, P.eye); d.r(16, 10, 2, 1, P.eye);
    d.r(8, 17, 14, 2, P.scarf); d.r(8, 17, 14, 1, P.scarfL);
  }, dagger(1), dagger(-1));

  make('wizard', (d, P) => { // the hat: a bent point, the gold band, a star
    d.r(10, 24, 18, 2, P.main); d.r(11, 23, 16, 1, P.mainL); d.r(10, 25, 18, 1, P.mainD);
    [[20, 4], [19, 6], [18, 7], [18, 6], [17, 7], [16, 8], [16, 9], [15, 10], [15, 10], [14, 11], [14, 12], [13, 13]].forEach(([x, w], q) => { const y = 12 + q; d.r(x, y, w, 1, P.main); d.p(x, y, P.mainL); d.r(x + w - Math.ceil(w / 4), y, Math.ceil(w / 4), 1, P.mainD); });
    d.r(23, 12, 3, 2, P.mainM); d.r(25, 13, 2, 2, P.mainD); d.r(17, 16, 4, 1, P.mainDD); // (the point flopped over, a crease)
    d.r(13, 21, 13, 2, P.gold); d.r(13, 21, 13, 1, P.goldL); d.r(18, 20, 3, 4, P.goldL); d.r(19, 21, 1, 2, P.mainDD);
    d.r(17, 18, 3, 1, P.goldL); d.r(18, 17, 1, 3, P.goldL);
  }, (d, P) => { // the staff: a knotted shaft, roots closed round the gem
    const x = 5;
    d.r(x, 9, 2, 18, P.staff); d.r(x, 9, 1, 18, P.staffL); for (const y of [13, 20]) { d.r(x - 1, y, 4, 1, P.staff); d.p(x + 2, y, P.staffD); }
    d.r(x, 16, 2, 2, P.gold); d.p(x, 16, P.goldL);
    d.r(x - 1, 8, 4, 2, P.staff); d.r(x - 4, 3, 1, 5, P.staffL); d.r(x - 3, 7, 2, 2, P.staff); d.r(x + 5, 3, 1, 5, P.staffD); d.r(x + 3, 7, 2, 2, P.staffD); d.p(x - 3, 2, P.staffL); d.p(x + 4, 2, P.staff);
    d.r(x - 1, 1, 4, 7, P.gem); d.r(x - 2, 2, 6, 5, P.gem); d.r(x + 2, 4, 2, 3, P.gemD); d.r(x, 7, 3, 1, P.gemD); d.r(x - 1, 2, 2, 2, '#ffffff'); d.p(x + 1, 5, '#b8fcff');
  });

  // a wrapped fist, knuckles up; x its left edge, s which way the thumb lies
  const fist = (x, y, s) => (d, P) => {
    const R = (a, b, w, h, c) => d.r(s > 0 ? x + a : x + 10 - a - w, y + b, w, h, c);
    R(1, 9, 8, 9, P.wrap); R(1, 9, 1, 9, '#fffdf4'); R(8, 9, 1, 9, P.wrapD); for (let q = 11; q < 18; q += 2) R(2, q, 6, 1, q % 4 === 1 ? P.wrapDD : P.wrapD); // the wrist
    R(0, 2, 10, 8, P.wrap); R(9, 3, 1, 7, P.wrapD); R(0, 9, 10, 1, P.wrapDD);
    for (let k = 0; k < 4; k++) { R(1 + k * 2, 0, 2, 3, P.skin); R(1 + k * 2, 0, 1, 1, P.skinL); R(2 + k * 2, 1, 1, 2, P.skinD); } // four knuckles
    R(0, 3, 10, 1, P.wrapDD); R(1, 5, 6, 3, P.skin); R(1, 5, 6, 1, P.skinL); R(1, 7, 6, 1, P.skinD); // the thumb across
  };
  make('monk', (d, P) => { // the headband: tied, its tails hanging down either side
    d.r(3, 2, 24, 3, P.band); d.r(3, 2, 24, 1, '#ff8a7a'); d.r(3, 4, 24, 1, P.bandD); d.r(12, 1, 6, 5, '#f0c040'); d.r(12, 1, 6, 1, '#fff0a0'); d.r(14, 3, 2, 2, P.bandD); // a brass plate
    for (const [x, n] of [[2, 18], [26, 15]]) for (let q = 0; q < n; q++) { const o = Math.round(Math.sin(q * 0.6)); d.r(x + o, 3 + q, 2, 1, P.band); if (q % 5 < 2) d.p(x + o, 3 + q, '#ff8a7a'); }
  }, fist(15, 9, -1), fist(5, 9, 1));
  return art;
}

// each stand's cloth, in the class's colours: [light, middle, dark]
const RACK_CLOTH = { knight: ['#ff7a6a', '#c83434', '#8a2020'], ranger: ['#7ac85a', '#3f8c34', '#27591f'], rogue: ['#8f6ac8', '#5a3a8a', '#3a2460'], wizard: ['#6a7af0', '#3a4ac8', '#262e88'], monk: ['#ff9a4c', '#d85c1a', '#983a10'] };
function drawRack(g, p, x, y) {
  if (!rackArt) rackArt = buildRackArt();
  const d = painter(g), mine = !G.hero.bare && G.hero.cls === p.cls, T = G.interactTarget, near = !!T && T.type === 'rack' && T.cls === p.cls, art = rackArt[p.cls], C = RACK_CLOTH[p.cls];
  // walking up to it lifts it clear of the hero's head and the prompt, so the whole of it still shows
  p.lift = lerp(p.lift || 0, near && !mine ? 1 : 0, 0.16);
  const bob = mine ? 0 : Math.round(Math.sin(G.t * 0.06 + x * 0.1)), ty = y - 10 - RACK_H + bob - Math.round(p.lift * (19 + promptLift(G.hero))), ax = x - RACK_W / 2;
  if (!mine) {
    const cy = ty + 14;
    g.globalAlpha = 0.1 + p.lift * 0.06; d.disk(x, cy, 19, C[0]); g.globalAlpha = 0.12 + p.lift * 0.08; d.disk(x, cy, 14, '#fff0a0'); g.globalAlpha = 1;
  }
  // the stand: a crate under a cloth, with a lost-property tag
  d.r(x - 11, y - 9, 22, 9, '#140c1c'); d.r(x - 10, y - 8, 20, 8, '#7a5c40'); d.r(x - 10, y - 4, 20, 1, '#4a3624'); d.r(x - 10, y - 1, 20, 1, '#4a3624'); d.r(x - 10, y - 8, 2, 8, '#9a7650'); d.r(x + 8, y - 8, 2, 8, '#5a4430');
  d.r(x - 12, y - 10, 24, 3, '#140c1c'); d.r(x - 11, y - 9, 22, 2, C[1]); d.r(x - 11, y - 9, 22, 1, C[0]);
  for (let q = 0; q < 3; q++) { const cx = x - 6 + q * 4, n = q === 1 ? 4 : 2; d.r(cx, y - 7, 4, n, C[1]); d.r(cx + 3, y - 7, 1, n, C[2]); d.r(cx, y - 8 + n, 4, 1, '#f0c040'); }
  if (mine) { g.globalAlpha = 0.2; g.drawImage(art, ax, ty); g.globalAlpha = 1; return; } // (in your hands)
  g.drawImage(art, ax, ty);
  // a glint now and then, on the part that would shine
  const [sx, sy] = { knight: [22, 5], ranger: [4, 8], rogue: [26, 5], wizard: [5, 3], monk: [13, 2] }[p.cls], k = (G.t + p.x) % 150;
  if (k < 14) { const r = k < 4 || k > 9 ? 1 : 2; d.r(ax + sx - r, ty + sy, r * 2 + 1, 1, '#ffffff'); d.r(ax + sx, ty + sy - r, 1, r * 2 + 1, '#ffffff'); }
}

/* Every move of a class, in the room under the floor (user 2026-12-23: "lost and found weapons need to indicate that the
 * knight can shield bash and charge attack. Indicate all the moves for all the classes"): at a stand, that class's; by the
 * dummies, your own, to try them out. Read down the left column, then the right. Keep it to what the moves really do. */
const RACK_MOVES = {
  knight: [['X X X', 'Slash, sweep, chop'], ['HOLD X', 'Let go: charged stab'], ['HOLD C', 'Shield: blocks the front'], ['C + X', 'Shield bash: stuns'], ['\u2191 + X', 'Slash overhead'], ['\u2193 + X', 'In the air: down strike']],
  ranger: [['X X X', 'Arrows: every 3rd bursts'], ['HOLD X', 'Let go on gold: power shot'], ['C', 'Flip away, 3 arrows'], ['\u2191 + X', 'Shoot up'], ['\u2193 + X', 'In the air: shoot down'], ['HOLD \u2191X', 'Power shot, straight up']],
  rogue: [['X X X', 'Cuts: double from behind'], ['HOLD X', 'Let go: throw it (\u2191: up)'], ['C', 'Dash through foes'], ['Z, Z', 'Double jump: dodges'], ['\u2191 + X', 'Stab up'], ['\u2193 + X', 'In the air: drop stab']],
  wizard: [['X X X', 'Frost, ice, lightning'], ['HOLD X', 'Let go: big fire (\u2191: up)'], ['C', 'Blink ahead, past harm'], ['HOLD Z', 'Glide as you fall'], ['\u2191 + X', 'Lightning up'], ['\u2193 + X', 'In the air: ice down']],
  monk: [['X X X', 'Jab, jab, uppercut'], ['HOLD X', 'Counter the next hit'], ['C', 'Dash kick: untouchable'], ['\u2191 + X', 'Launch a foe, then X X X'], ['\u2193 + X', 'In the air: dive kick'], ['HOLD \u2191X', 'Counter with an uppercut']],
};
/** The class whose moves the card shows, { cls, at: standing at its stand }, or null. */
function moveCardFor() {
  const h = G.hero, rt = G.entry && G.entry.rt, T = G.interactTarget;
  if (!rt || !rt.gateShut || !h || h.dead > 0 || G.message || G.card || G.scene) return null;
  const at = T && T.type === 'rack' ? T.cls : null, cls = at || (!h.bare && rt.dummies.some((q) => Math.abs(q.x - h.x) < 80 && Math.abs(q.y - h.y) < 60) ? h.cls : null);
  return cls ? { cls, at } : null;
}
function drawMoveCard(g) {
  const h = G.hero, M = moveCardFor();
  if (!M) return;
  const { cls, at } = M;
  const d = painter(g), C = RACK_CLOTH[cls], y0 = 19, rows = RACK_MOVES[cls], mine = !h.bare && h.cls === cls, name = CLASS_DEFS[cls].name.toUpperCase();
  panel(g, 4, y0, W - 8, 38, '#1a1428', C[0]);
  const tw = textWidth(name) + 10; d.r(10, y0 - 3, tw, 9, '#140c1c'); d.r(11, y0 - 2, tw - 2, 7, C[1]); drawText(g, name, 15, y0 - 1, '#ffffff');
  const note = mine ? (at ? 'IN YOUR HANDS' : 'TRY THEM ON THE DUMMIES') : '\u2191 TAKE IT', nw = textWidth(note) + 8;
  d.r(W - 10 - nw, y0 - 3, nw, 9, '#140c1c'); drawText(g, note, W - 6 - nw, y0 - 1, mine ? '#b8b0d4' : '#fff0a0');
  rows.forEach(([key, what], i) => {
    const x = i < 3 ? 10 : 164, y = y0 + 9 + (i % 3) * 10, kw = 32;
    d.r(x, y - 1, kw, 9, '#fff8e0'); d.r(x, y + 7, kw, 1, '#b8ac88'); drawText(g, key, x + kw / 2, y + 1, '#3a2a1a', { align: 'center' });
    drawText(g, what, x + kw + 5, y + 1, '#ffffff');
  });
}
function drawExitGate(g, p, x, y, shut) {
  const d = painter(g);
  p.open = lerp(p.open == null ? (shut ? 0 : 1) : p.open, shut ? 0 : 1, 0.12);
  d.r(x - 10, y - 66, 20, 4, '#5a566a'); d.r(x - 10, y - 66, 20, 1, '#8a869c');
  const h = Math.round(62 * (1 - p.open));
  if (h > 1) {
    d.r(x - 8, y - 62, 16, h, '#3a3648'); for (let q = 2; q < h - 1; q += 5) d.r(x - 8, y - 62 + q, 16, 1, '#6a667c');
    d.r(x - 8, y - 62, 1, h, '#8a869c'); d.r(x + 7, y - 62, 1, h, '#211e2c'); d.r(x - 8, y - 64 + h, 16, 2, '#e0b030');
  }
  d.r(x - 9, y - 69, 3, 3, shut ? '#ff4a3a' : '#4aff8a'); // the lock's light
}

/** The hero asleep, head on the desk (x, y: the feet; the desk stands just ahead: 'ownDesk'). */
let sleeperArt = null;
function drawSleeper(g, x, y) {
  if (!sleeperArt) {
    sleeperArt = [0, 1].map((b) => {
      const c = makeCanvas(40, 32), q = ctx2d(c), d = painter(q), O = OFFICE_PAL;
      q.translate(12, 30);
      d.r(-8, -19, 2, 12, '#4a4658'); d.r(-8, -8, 11, 2, '#5a566a'); d.r(-3, -6, 2, 5, '#3a3648'); d.r(-7, -1, 10, 1, '#3a3648'); // the chair
      d.r(-4, -11, 9, 3, O.slacks); d.r(3, -9, 3, 7, O.slacks); d.r(3, -9, 1, 7, O.slacksD); d.r(3, -2, 5, 2, O.shoe); // legs
      d.r(-5, -17 + b, 6, 7 - b, O.shirt); d.r(-5, -17 + b, 1, 7 - b, O.shirtD); d.r(-2, -19 + b, 8, 6, O.shirt); d.r(4, -18 + b, 5, 5, O.shirt); d.r(-5, -11, 6, 1, O.belt); // the back, bent over
      d.r(6, -12, 12, 2, O.shirtD); d.r(17, -12, 3, 2, O.skin); // the arms folded on the desk
      d.r(8, -19, 9, 7, O.skin); d.r(7, -20, 9, 3, O.hair); d.r(6, -19, 3, 5, O.hair); d.r(13, -16, 3, 1, '#7a4a30'); d.r(16, -15, 1, 1, '#d89a6a'); // the head on its side
      outlineCanvas(c, '#140c1c');
      return c;
    });
  }
  g.drawImage(sleeperArt[Math.floor(G.t / 48) % 2], x - 12, y - 30);
  const z = (G.t % 90) / 90; // zzz
  for (let i = 0; i < 2; i++) { const k = (z + i * 0.5) % 1; g.globalAlpha = 1 - k; drawText(g, 'Z', x + 16 + Math.round(k * 8), y - 26 - Math.round(k * 14), '#c8d8ff', {}); }
  g.globalAlpha = 1;
}

/* ---------------- the stairwells up (user 2026-12-23: Unemployment Hell "should have staircases at the end of each stage
 * instead of gates to better illustrate the climb out", then "stairs can be a little smaller too. It can be a darkened
 * stairwell instead of physical stairs") ----------------
 * Each basement ends in a dark stairwell. At it the hero is on their own (the clock stops, nothing can hurt them): in, up
 * the steps and into the dark, then the results. The sign over it says where it goes: B3, B2, B1, and out of the last one
 * EXIT, with a little daylight coming down. */
// the opening: from the prop's middle (the exit line) to its left edge, its width and height; the wall round it
const WELL = { x: 14, w: 38, h: 42, side: 8, over: 28 };
const STEP_N = 6, STEP_W = 6, STEP_H = 5, STEP_X = 4; // its steps, the first STEP_X px in
const CLIMB_SPEED = 1;
function startClimb(p) {
  const h = G.hero;
  cancelCharge(h);
  h.atkT = h.chargeT = h.dashT = h.flipT = h.backflip = h.hurtT = h.stagger = h.landT = h.takeoffT = h.inv = 0;
  h.blocking = h.duck = h.gliding = false; h.face = 1;
  G.lockHero = true; G.interactTarget = null;
  G.run.climb = { t: 0, a: 1, in: false, frames: G.run.frames, x0: p.x + WELL.x, y: p.y };
}
function updateClimb() {
  const K = G.run.climb, h = G.hero;
  if (K.done) return;
  K.t++; h.animT++;
  h.vx = CLIMB_SPEED; h.x += h.vx; h.stride += h.vx * 1.3;
  const u = h.x + h.w / 2 - K.x0 - STEP_X; // how far up the steps
  // (jumped at the stairwell: down onto its floor or steps first)
  const feet = K.y - clamp(u + STEP_W / 2, 0, STEP_N * STEP_W) * (STEP_H / STEP_W);
  h.vy = Math.min(h.vy + PHYS.g, 5); h.y += h.vy;
  h.onGround = h.y + h.h >= feet;
  if (h.onGround) { h.y = feet - h.h; h.vy = 0; if (K.t % 10 === 0) Sound.sfx('mapStep'); }
  K.in = u > -2;
  K.a = clamp(1 - (u - 6) / 24, 0, 1);
  if (K.a <= 0) { K.done = true; G.run.frames = K.frames; clearZone(G.level, 'exit'); }
}
/** The hero on the steps: hidden above the opening's lintel and past its far side, fading into the dark. */
function drawClimber(g, spr, x, y, cx, cy) {
  const K = G.run.climb, right = Math.round(K.x0 - cx) + WELL.w, top = Math.round(K.y - cy) - WELL.h;
  g.save();
  g.beginPath(); g.rect(-60, top, right + 60, H); g.clip();
  g.globalAlpha = K.a;
  g.drawImage(spr, x, y);
  g.restore();
}
/** Where the stairs lead: the next basement up, or out. */
function stairsTo(seg) {
  const m = /Basement (\d)/.exec(seg.zone.title || seg.zone.name || '');
  return !m ? 'UP' : +m[1] > 1 ? 'B' + (m[1] - 1) : 'EXIT';
}
/** A US emergency exit sign (user 2026-12-23, with a photo of one: "Make the exit sign a typical US Emergency Exit"): a
 *  white box and tall red letters, on the wall over the door ("US exit signs are not on posts but above the exit doors or
 *  on the ceiling"), so it needs no arrow. Lit, with a faint red glow. */
const EXIT_ART = [
  '######.##...##.##.######',
  '######.##...##.##.######',
  '##......##.##..##...##..',
  '##......##.##..##...##..',
  '#####....###...##...##..',
  '#####....###...##...##..',
  '##......##.##..##...##..',
  '##......##.##..##...##..',
  '######.##...##.##...##..',
  '######.##...##.##...##..',
];
const EXIT_W = EXIT_ART[0].length + 8, EXIT_H = EXIT_ART.length + 8;
function drawExitSign(g, x, y) {
  const d = painter(g);
  g.fillStyle = 'rgba(255,60,40,0.10)'; g.fillRect(x - 4, y - 3, EXIT_W + 8, EXIT_H + 6); g.fillRect(x - 2, y - 5, EXIT_W + 4, EXIT_H + 10);
  d.r(x, y, EXIT_W, EXIT_H, '#140c1c'); d.r(x + 1, y + 1, EXIT_W - 2, EXIT_H - 2, '#f4f0ec');
  d.r(x + 1, y + 1, EXIT_W - 2, 1, '#ffffff'); d.r(x + 1, y + EXIT_H - 2, EXIT_W - 2, 1, '#b8b0b4'); d.r(x + 1, y + 1, 1, EXIT_H - 2, '#cfc8cc'); // (its plastic edges)
  EXIT_ART.forEach((r, j) => [...r].forEach((c, i) => { if (c === '#') d.p(x + 4 + i, y + 4 + j, '#e81818'); }));
}
function drawStairsUp(g, seg, p, x, y) {
  const ox = x + WELL.x, oy = y - WELL.h, wx = ox - WELL.side, ww = WELL.w + WELL.side * 2, wh = WELL.h + WELL.over;
  if (wx > W || wx + ww < 0) return;
  const d = painter(g), to = stairsTo(seg), day = to === 'EXIT';
  // the concrete wall it is in
  d.r(wx - 1, y - wh - 1, ww + 2, wh + 1, '#140c1c'); d.r(wx, y - wh, ww, wh, '#4a4458'); d.r(wx, y - wh, ww, 2, '#7a7488'); d.r(wx, y - wh, 1, wh, '#625c72'); d.r(wx + ww - 1, y - wh, 1, wh, '#342f40');
  d.r(wx, y - 4, ww, 4, '#3a3448');
  // the opening, and its steps going up into the dark
  d.r(ox - 2, oy - 2, WELL.w + 4, WELL.h + 2, '#6e687c'); d.r(ox - 2, oy - 2, WELL.w + 4, 1, '#8e88a0');
  d.r(ox, oy, WELL.w, WELL.h, '#0b0812');
  if (day) for (let i = 0; i < 5; i++) { // a little daylight, from the top of the steps
    g.fillStyle = 'rgba(150,205,255,0.09)'; g.beginPath(); g.moveTo(ox + WELL.w, oy); g.lineTo(ox + WELL.w - 10 - i * 5, oy); g.lineTo(ox + WELL.w, oy + 10 + i * 5); g.fill();
  }
  const tone = [['#4c465a', '#8e88a0'], ['#403a4e', '#746e86'], ['#332e40', '#5c566c'], ['#272332', '#454055'], ['#1c1926', '#322e40'], ['#13101a', '#231f2e']];
  for (let i = 0; i < STEP_N; i++) {
    const sx = ox + STEP_X + i * STEP_W, sy = y - (i + 1) * STEP_H, w = i === STEP_N - 1 ? ox + WELL.w - sx : STEP_W;
    d.r(sx, sy, w, y - sy, tone[i][0]); d.r(sx, sy, w, 1, day && i > 2 ? ['#5a7088', '#5f7f9c', '#6a92b4'][i - 3] : tone[i][1]);
    if (i < 3) d.r(sx, sy, 2, 1, ['#e8c040', '#b09034', '#786228'][i]); // (a yellow safety edge)
  }
  for (let i = 0; i < 26; i++) d.p(ox + STEP_X + 2 + i, y - 17 - Math.round((i * STEP_H) / STEP_W), ['#b0563e', '#8a4432', '#5e3026', '#38201c'][Math.floor(i / 7)]); // the handrail
  // the sign, on the wall over it
  if (day) { drawExitSign(g, ox + ((WELL.w - EXIT_W) >> 1), y - wh + 5); return; }
  const text = to + ' \u2191', w = textWidth(text) + 10, sx = ox + ((WELL.w - w) >> 1), sy = y - wh + 6;
  d.r(sx, sy, w, 15, '#140c1c'); d.r(sx + 1, sy + 1, w - 2, 13, '#2a4a7a'); d.r(sx + 1, sy + 1, w - 2, 1, '#6a9ad0');
  drawText(g, text, sx + 5, sy + 5, '#ffffff');
}

// ---------------------------------------------------------------- 78-window.js
/* ==========================================================================
 * 78-window.js \u2014 the page's own windows, drawn by the game (user 2026-12-23: "windows like the one describing the phone
 * ringing after level 6 need to be in the style of the game to not break immersion"). The campaign's page used to lay web
 * boxes over the picture. Now it asks the game, and gets the answer as a promise:
 *   JQGame.showStory({ title, text, lines, biome, castle, ring, rest })  a scene of the climb over the World Map: the hero
 *       on the road through that land, and the text letter by letter. Resolves true when read, null if the map isn't open.
 *   JQGame.ask({ title, text, buttons: [{ id, label }], cancel, input: { label, max, placeholder }, dark })  a question.
 *       Resolves { id, value }. cancel: the button Esc stands for. dark: over black and the logo, before a game is loaded.
 * One is up at a time (the last in G.windows); it takes the keys and the mouse, and all else stands still.
 * ======================================================================== */
const STORY_FADE = 16; // frames to black, and out of it again
const ASK = { w: 236, pad: 12, row: 15, field: 124 };

const topWindow = () => G.windows[G.windows.length - 1] || null;
function openWindow(o) {
  const w = Object.assign({ t: 0, sel: 0, closing: 0 }, o);
  clearInput();
  G.windows.push(w);
  focusCanvas();
  if (w.ring) { Sound.sfx('ring'); } else Sound.sfx('menuSelect');
  return new Promise((resolve) => { w.resolve = resolve; });
}
function closeWindow(w, answer) {
  G.windows = G.windows.filter((q) => q !== w);
  clearInput();
  w.resolve(answer);
}

function showStoryImpl(o) {
  if (G.state !== 'map' || G.fade || G.windows.length || !G.mounted) return Promise.resolve(null);
  o = o || {};
  return openWindow({ kind: 'story', title: String(o.title || ''), text: String(o.text || ''), rows: (o.lines || []).map(String).slice(0, 5), biome: BIOMES[o.biome] ? o.biome : 'forest', castle: !!o.castle, ring: !!o.ring, rest: !!o.rest, lt: 0 });
}
function askImpl(o) {
  if (!G.mounted) return Promise.resolve(null);
  o = o || {};
  if (G.state === 'play' || G.state === 'map') pause(); // (as the settings do: afterwards the pause screen is there)
  const buttons = (o.buttons && o.buttons.length ? o.buttons : [{ id: 'ok', label: 'OK' }]).slice(0, 3).map((b) => ({ id: b.id, label: String(b.label) }));
  const input = o.input ? { label: String(o.input.label || ''), max: o.input.max || 16, placeholder: String(o.input.placeholder || ''), value: '' } : null;
  return openWindow({ kind: 'ask', title: String(o.title || ''), text: String(o.text || ''), buttons, cancel: o.cancel || null, input, dark: !!o.dark });
}

/** A key for the window's text field, before the game's own keys see it (Z, X and M are letters here). True if it took it. */
function windowKey(e) {
  const w = topWindow(), f = w && w.input;
  if (!f || G.settings) return false;
  if (e.key === 'Enter') { if (!e.repeat) answerWindow(w, w.buttons[0].id); }
  else if (e.key === 'Backspace') f.value = Array.from(f.value).slice(0, -1).join('');
  else if (e.key && Array.from(e.key).length === 1) {
    const known = e.key === ' ' || Array.from(normText(e.key)).every((c) => FONT_BIG.glyphs[c]); // (only what the game can draw)
    if (known && Array.from(f.value).length < f.max) { f.value += e.key; Sound.sfx('mapStep'); } else Sound.sfx('clink');
  } else return e.key !== 'Tab' && !/^F\d+$/.test(e.key); // (arrows and the rest do nothing; Tab still leaves the game)
  w.typedAt = G.t;
  return true;
}
function answerWindow(w, id) {
  Sound.sfx(id === w.cancel ? 'menuMove' : 'menuSelect');
  closeWindow(w, { id, value: w.input ? w.input.value.trim() : undefined });
}

const storyChars = (w) => Math.floor(w.lt * 0.8);
const storyRead = (w) => storyChars(w) >= w.text.length;
function storyNext(w) {
  if (w.closing || w.t < STORY_FADE * 2) return; // (a key still down from the map doesn't skip it)
  if (!storyRead(w)) { w.lt = 9999; return; }
  w.closing = 1; Sound.sfx('menuMove');
}
function updateWindow(P) {
  const w = topWindow();
  w.t++;
  if (w.kind === 'story') {
    if (w.closing) { if (++w.closing > STORY_FADE * 2) closeWindow(w, true); return; }
    if (w.t > STORY_FADE * 2) w.lt++;
    if (!storyRead(w) && w.lt % 5 === 1) Sound.sfx('mapStep');
    if (P.pause) w.lt = 9999;
    if (P.start || P.jump || P.attack || P.interact || P.right || P.pause) storyNext(w);
    return;
  }
  if (w.input) return; // (windowKey)
  const n = w.buttons.length;
  if (P.left || P.up) { w.sel = (w.sel + n - 1) % n; Sound.sfx('menuMove'); }
  else if (P.right || P.down) { w.sel = (w.sel + 1) % n; Sound.sfx('menuMove'); }
  if (P.pause && w.cancel) answerWindow(w, w.cancel);
  else if (P.start || P.jump || P.attack) answerWindow(w, w.buttons[w.sel].id);
}
function windowClick(p) {
  const w = topWindow();
  if (w.kind === 'story') { storyNext(w); return; }
  const b = askLayout(w).buttons.find((q) => p.x >= q.x && p.x <= q.x + q.w && p.y >= q.y && p.y <= q.y + q.h);
  if (b) answerWindow(w, b.id);
}

function askLayout(w) {
  const lines = w.text ? wrapText(w.text, ASK.w - ASK.pad * 2, 'small') : [];
  const h = 24 + lines.length * 9 + (w.input ? 24 : 0) + 6 + ASK.row + 8;
  const x = (W - ASK.w) >> 1, y = w.dark ? Math.min(82, H - h - 10) : (H - h) >> 1, by = y + h - 8 - ASK.row;
  const ws = w.buttons.map((b) => textWidth(b.label) + 18), all = ws.reduce((a, b) => a + b, 0) + (ws.length - 1) * 8;
  let bx = Math.round((W - all) / 2);
  const buttons = w.buttons.map((b, i) => { const r = { id: b.id, label: b.label, x: bx, y: by, w: ws[i], h: ASK.row }; bx += ws[i] + 8; return r; });
  return { x, y, h, lines, buttons };
}
function drawAsk(g, w) {
  const L = askLayout(w), d = painter(g);
  if (w.dark) {
    g.fillStyle = '#07050d'; g.fillRect(0, 0, W, H);
    const logo = buildLogo(); g.drawImage(logo, Math.round((W - logo.width) / 2), 18);
    drawText(g, gameText('subtitle'), W / 2, 22 + logo.height, '#a8a0c8', { align: 'center' });
  } else { g.fillStyle = 'rgba(8,6,20,0.55)'; g.fillRect(0, 0, W, H); }
  panel(g, L.x, L.y, ASK.w, L.h, '#1e1830', '#f0e0b0');
  drawText(g, w.title.toUpperCase(), W / 2, L.y + 8, '#fff0a0', { align: 'center', font: 'big' });
  let y = L.y + 22;
  L.lines.forEach((ln) => { drawText(g, ln, W / 2, y, '#d8d0ff', { align: 'center' }); y += 9; });
  if (w.input) {
    const f = w.input, fx = L.x + ASK.w - ASK.pad - ASK.field;
    y += 5;
    drawText(g, f.label.toUpperCase(), fx - 8, y + 4, '#ffffff', { align: 'right' });
    d.r(fx, y, ASK.field, 13, G.focused ? '#7af8ff' : '#4a4280'); d.r(fx + 1, y + 1, ASK.field - 2, 11, '#0e0c18');
    const shown = f.value || (G.focused ? '' : 'CLICK TO TYPE');
    if (shown) drawText(g, shown, fx + 5, y + 3, f.value ? '#ffffff' : '#8a84a0', { font: f.value ? 'big' : 'small' });
    else drawText(g, f.placeholder, fx + 9, y + 4, '#5a5478');
    const cx = fx + 5 + (f.value ? textWidth(f.value, 'big') + (/ $/.test(f.value) ? 0 : 1) : 0);
    if (G.focused && ((G.t - (w.typedAt || 0)) % 40 < 24)) d.r(cx, y + 2, 1, 9, '#fff0a0');
  }
  L.buttons.forEach((b, i) => {
    const on = i === w.sel;
    d.r(b.x, b.y, b.w, b.h, on ? '#fff0a0' : '#4a4280'); d.r(b.x + 1, b.y + 1, b.w - 2, b.h - 2, on ? '#6a4a10' : '#2a2444');
    d.r(b.x + 1, b.y + 1, b.w - 2, 1, 'rgba(255,255,255,0.18)');
    drawText(g, b.label.toUpperCase(), b.x + b.w / 2, b.y + 5, on ? '#fff0a0' : '#b8b0d8', { align: 'center' });
  });
}

function drawStory(g, w) {
  // the map goes to black, the scene comes out of it, and the same on the way back
  const F = STORY_FADE, t = w.closing || w.t, inScene = w.closing ? t < F : t >= F;
  const dark = clamp(t < F ? t / F : 2 - t / F, 0, 1);
  if (inScene) {
    const cx = (w.rest ? 0 : w.t * 0.5) + 40, d = painter(g), ts = buildTileset(w.biome), off = Math.floor(cx) % TILE;
    drawLayerSet(g, w.biome, cx, WORLD_H - H);
    if (w.castle) drawStrip(g, buildCastleLayer(), 0.6, cx, -20);
    for (let x = -off; x < W + TILE; x += TILE) { g.drawImage(ts.top[(Math.floor((x + cx) / TILE) & 3) % 3], x, 148); g.drawImage(ts.fill[0], x, 164); }
    const set = buildHeroSprites(G.heroInfo.cls), pose = w.rest ? 'idle' + (Math.floor(G.t / 16) % 4) : 'run' + (Math.floor(G.t / 5) % RUN_FRAMES);
    g.drawImage(set[pose][Math.floor(G.t / 8) % 2][0], 144 - HERO_PAD, 148 - 31 - HERO_PAD);
    drawVignette(g);
    d.r(0, 0, W, 12, '#07050d'); d.r(0, H - 12, W, 12, '#07050d');
    const lines = wrapText(w.text, 256, 'small'), h = 14 + lines.length * 10 + (w.rows.length ? 5 + w.rows.length * 9 : 0) + 6;
    drawText(g, w.title, W / 2, 18, '#fff0a0', { align: 'center', font: 'big', outline: '#140c1c' });
    panel(g, 22, 31, W - 44, h, '#1e1830', '#f0e0b0');
    let left = storyChars(w), y = 39;
    lines.forEach((ln) => { if (left > 0) drawText(g, ln.slice(0, left), 32, y, '#ffffff'); left -= ln.length + 1; y += 10; });
    if (storyRead(w)) {
      w.rows.forEach((ln, i) => drawText(g, '\u2605 ' + ln, 32, y + 4 + i * 9, '#f0c040'));
      if (G.t % 40 < 26) drawText(g, 'Z \u2192', W - 28, 31 + h - 8, '#fff0a0', { align: 'right' });
    }
  }
  g.fillStyle = 'rgba(7,5,13,' + dark.toFixed(3) + ')'; g.fillRect(0, 0, W, H);
}
function drawWindow(g) {
  const w = topWindow();
  if (w) (w.kind === 'story' ? drawStory : drawAsk)(g, w);
}

// ---------------------------------------------------------------- 80-api.js
/* ==========================================================================
 * 80-api.js \u2014 input, fixed-timestep loop, camera, state machine and the
 * public window.JQGame API (SPEC \u00a73).
 * ======================================================================== */

const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  // Hollow Knight style (user request 2026-12-22): arrows, Z jump, X attack, C special; Space jumps too. The left-hand
  // set is WASD, Space, J attack and K special: W is Up (it was a jump key, which left that hand no way to aim up)
  KeyZ: 'jump', Space: 'jump',
  KeyX: 'attack', KeyJ: 'attack', KeyC: 'special', KeyK: 'special',
  KeyE: 'interact', Escape: 'pause', KeyM: 'mute', KeyT: 'crt', Enter: 'start', NumpadEnter: 'start',
  KeyQ: 'quit', Backspace: 'quit',
  // the 1-4 hotbar (user request 2026-12-18)
  Digit1: 'item1', Digit2: 'item2', Digit3: 'item3', Digit4: 'item4', Numpad1: 'item1', Numpad2: 'item2', Numpad3: 'item3', Numpad4: 'item4',
};
const KEY_FALLBACK = { ' ': 'Space', Spacebar: 'Space', Esc: 'Escape', Left: 'ArrowLeft', Right: 'ArrowRight', Up: 'ArrowUp', Down: 'ArrowDown' };

const IN = { held: {}, pressed: {} };
function clearInput() { IN.held = {}; IN.pressed = {}; }

function actionFor(e) {
  let code = e.code;
  if (!code || !KEYMAP[code]) {
    const k = KEY_FALLBACK[e.key] || (e.key && e.key.length === 1 ? 'Key' + e.key.toUpperCase() : e.key);
    code = k;
  }
  return KEYMAP[code] || null;
}

const H_ = {}; // bound DOM handlers

function onKeyDown(e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  Sound.unlock();
  if (windowKey(e)) { e.preventDefault(); e.stopPropagation(); return; } // (typing in a window: 78-window.js)
  const a = actionFor(e);
  if (!a) return;
  e.preventDefault();
  e.stopPropagation();
  if (G.autoPaused) { onFocus(); if (a === 'pause') return; } // a key that reaches the game means it has the keyboard
  if (a === 'mute') {
    if (!e.repeat) {
      Sound.toggleMute();
      // optional event so the app can remember the choice in the save
      emit(Object.assign({ type: 'audio' }, Sound.volumes)); // delivered by the next update step
    }
    return;
  }
  if (a === 'crt') { // the TV look: T steps through light, full and off (the settings menu has the whole slider)
    if (!e.repeat) { SCREEN.tv = SCREEN.tv === 0 ? TV_NAMES.light : SCREEN.tv < 70 ? TV_NAMES.full : TV_NAMES.off; G.crtShown = 90; emitScreen(); }
    return;
  }
  if (!e.repeat) IN.pressed[a] = true;
  IN.held[a] = true;
}
function onKeyUp(e) {
  const a = actionFor(e);
  if (!a) return;
  e.preventDefault();
  IN.held[a] = false;
}
function onBlur() {
  G.focused = false;
  clearInput();
  if ((G.state === 'play' || G.state === 'map') && !G.paused) { G.autoPaused = true; Sound.setDuck(true); }
}
function onFocus() {
  G.focused = true;
  clearInput(); // a key let go while the game wasn't listening must not stay held (keys still down repeat anyway)
  if (G.autoPaused) { G.autoPaused = false; if (!G.paused) Sound.setDuck(false); }
}
function canvasPoint(e) {
  const r = G.canvas.getBoundingClientRect();
  const dpr = G.canvas.width / Math.max(1, r.width);
  const px = (e.clientX - r.left) * dpr, py = (e.clientY - r.top) * dpr;
  const v = G.view || { dx: 0, dy: 0, scale: 1 };
  return { x: (px - v.dx) / v.scale, y: (py - v.dy) / v.scale };
}
function onPointerDown(e) {
  Sound.unlock();
  try { G.canvas.focus({ preventScroll: true }); } catch (err) { G.canvas.focus(); }
  if (G.windows.length && !G.settings) { onFocus(); windowClick(canvasPoint(e)); return; }
  if (G.state === 'title' && !G.settings) { if (G.armed) IN.pressed.start = true; return; }
  const p = canvasPoint(e);
  if (G.settings) { settingsClick(p); return; }
  if (G.paused) {
    for (const b of pauseButtons()) {
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
        choosePause(b.id);
        return;
      }
    }
    return;
  }
  if (G.autoPaused) { onFocus(); return; } // this click just gives the game its focus back (even if the browser never says so)
  if (G.death) {
    if (G.death.t < DEATH_INPUT_DELAY) return;
    const hit = deathButtons().findIndex((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
    if (hit >= 0) { G.death.sel = hit; chooseDeath(deathRows()[hit]); }
    return;
  }
  if (G.state === 'map') mapClick(p);
  else if (G.state === 'results') IN.pressed.click = true;
}

/* ---------------- loop ---------------- */
function frame(now) {
  if (!G.mounted) return;
  G.raf = requestAnimationFrame(frame);
  if (G.last == null) G.last = now;
  const dt = Math.min(250, now - G.last);
  G.last = now;
  G.acc += dt;
  let steps = 0;
  while (G.acc >= STEP_MS && steps < 5) {
    try { update(); } catch (err) { console.error('[JQGame] update error', err); }
    G.acc -= STEP_MS; steps++;
  }
  if (steps >= 5) G.acc = 0;
  Sound.tick();
  try { render(); } catch (err) { console.error('[JQGame] render error', err); }
}

function pickMusic() {
  if (G.state === 'title') return 'title';
  if (G.state === 'map') return 'map';
  const seg = G.level;
  if (!seg) return 'map';
  const I = G.fight && G.fight.intro;
  if (G.fight && G.fight.boss && !G.fight.boss.dying && G.fight.boss.state !== 'hidden' && !(I && I.t < I.roarAt)) return 'boss';
  if (seg.milestone === 'offer' && G.entry && G.hero && G.hero.x > G.entry.geo.castleFrom) return 'finale';
  if (seg.milestone === 'rejected') return 'forge';
  if (isTown(seg)) return 'map';
  return seg.biome || 'forest';
}

function approach(v, target, step) { return v < target ? Math.min(target, v + step) : Math.max(target, v - step); }

/** Title \u2192 Press Start \u2192 the World Map. */
function beginGame() {
  G.started = true;
  Sound.sfx('menuSelect');
  emit({ type: 'started' });
  openMap({});
}

/** A button of the pause screen (pauseButtons). */
function choosePause(id) {
  if (id === 'settings') openSettings();
  else if (id === 'map') toMapImpl();
  else { resume(); Sound.sfx('pause'); }
}

const NO_INPUT = { held: {}, pressed: {} };

/** A name card or the map's banner is in the banners' place: a message waits its turn. */
function bannerBusy() { return !!(G.card || G.bossCard || (G.state === 'map' && G.map && G.map.banner)); }
function tickCards() {
  for (const k of ['message', 'card', 'bossCard', 'fightBanner']) { const c = G[k]; if (c && !(k === 'message' && bannerBusy())) { c.t++; if (c.t >= c.len) G[k] = null; } }
}

function update() {
  G.t++;
  const P = IN.pressed;
  if (G.gateCooldown > 0) G.gateCooldown--;
  const done = () => { IN.pressed = {}; flushEvents(); };

  // fades: a fade with a midpoint action (entering a level) freezes everything until it fires
  if (G.fade) {
    const f = G.fade;
    f.t++;
    if (f.mid && f.t >= (f.peak || 1)) { const cb = f.mid; f.mid = null; cb(); }
    if (G.fade === f && f.t >= f.len) G.fade = null;
    if (G.fade && G.fade.mid) return done();
  }

  if (G.settings) { updateSettings(P); return done(); } // (76-settings.js: it takes the keys; all else stands still)

  if (G.windows.length) { updateWindow(P); return done(); } // (78-window.js: the same)

  if (G.state === 'title') {
    if (G.armed && (P.start || P.jump || P.attack)) beginGame();
    else if (P.pause) emit({ type: 'menu' });
    return done();
  }

  // pause handling (map and levels)
  if (G.paused || G.autoPaused) {
    if (G.paused) {
      const btns = pauseButtons(), n = btns.length;
      G.pauseSel = Math.min(G.pauseSel || 0, n - 1);
      if (P.left || P.up) { G.pauseSel = (G.pauseSel + n - 1) % n; Sound.sfx('menuMove'); }
      else if (P.right || P.down) { G.pauseSel = (G.pauseSel + 1) % n; Sound.sfx('menuMove'); }
      if (P.pause) choosePause('resume');
      else if (P.quit && G.level && G.state === 'play') toMapImpl();
      else if (P.start || P.jump || P.attack) choosePause(btns[G.pauseSel].id);
    }
    return done();
  }

  // the gear picker (57-gear.js) takes the keys while it is open; the map or the town keeps moving behind it
  if (G.gearPick) {
    updateGearPick(P);
    if (G.state === 'map') { updateMap({}); tickCards(); Sound.music('map'); } else if (G.state === 'play') stepLevel(NO_INPUT);
    return done();
  }
  // a gear slot earned and not chosen yet (a boss beaten, or a class not played since): choose it on the map
  if (G.state === 'map' && G.gear && G.map && !G.map.picker && !G.map.walk && !G.map.banner && !G.fade && missingGearSlot(G.heroInfo.cls) >= 0) {
    openGearPick('earn');
    return done();
  }

  if (G.state === 'map') {
    // the hero picker takes the keys while it is open (the map keeps animating behind it)
    if (G.map && G.map.picker) { updateHeroPicker(P); updateMap({}); tickCards(); Sound.music('map'); return done(); }
    if (P.special && G.map && !G.fade) { openHeroPicker(); return done(); }
    if (P.pause) { G.paused = true; G.pauseSel = 0; Sound.setDuck(true); Sound.sfx('pause'); emit({ type: 'menu' }); return done(); }
    updateMap(P);
    tickCards();
    Sound.music('map');
    return done();
  }

  if (G.state === 'results') {
    updateResults(P);
    if (G.state === 'results') stepLevel(NO_INPUT);
    return done();
  }

  // the death screen (62-death.js): it takes the keys and the level stays frozen behind it
  if (G.death && G.state === 'play') {
    updateDeath(P);
    tickCards();
    return done();
  }
  // the blacksmith's or merchant's menu: it takes the keys (Esc closes it); the town keeps moving
  if (G.shop && G.state === 'play') {
    updateShop(P);
    stepLevel(NO_INPUT);
    return done();
  }
  if (G.scene) { updateScene(P); stepLevel(NO_INPUT); return done(); } // (77-scene.js: Esc skips it)
  // playing a level
  if (P.pause) {
    G.paused = true; G.pauseSel = 0; Sound.setDuck(true); Sound.sfx('pause');
    emit({ type: 'menu' });
    return done();
  }
  stepLevel(IN);
  return done();
}

/** One fixed step of the level being played (also runs, without input, under the results screen). */
function stepLevel(inp) {
  const entry = G.entry;
  if (!entry || !G.hero) return;
  if (G.hitstop > 0) { // (the pause after a hit: no step runs, but an attack or jump press is kept for the next: heldPress)
    G.hitstop--;
    if (G.state === 'play') for (const a of HELD_PRESSES) if (inp.pressed[a]) G.hero.heldPress[a] = true;
    return;
  }
  G.hitList = null;
  G.activeList = activeEntries();
  updateMovers(entry);
  const live = G.state === 'play';
  if (G.fight && G.fight.intro) inp = introInput(G.fight.intro); // boss intro: the hero walks in on its own
  G.interactTarget = live && G.hero.dead === 0 && G.hero.onGround ? findInteract() : null;
  if (G.interactTarget && (inp.pressed.interact || inp.pressed.up) && G.hero.dead === 0) {
    doInteract(G.interactTarget);
    inp.pressed.up = false; inp.pressed.interact = false;
  }
  // the 1-4 hotbar
  if (live) for (let i = 0; i < HOTBAR_SLOTS; i++) if (inp.pressed['item' + (i + 1)]) useItem(i);
  if (G.run && G.run.climb) updateClimb(); else updateHero(inp); // (up the stairs out of a basement: 77-scene.js)
  if (!G.entry) return; // the hero's step can end the level (never today, but stay safe)
  updateEntry(entry);
  updateSpecials(entry);
  updateProjectiles();
  updateParticles();

  // the Reorg Warlock's spell runs out on its own after ~6 s
  if (G.spell && --G.spell.t <= 0) endSpell(false);
  if (G.ripple && ++G.ripple.t >= 40) G.ripple = null;
  if (G.bossRefill && ++G.bossRefill.t >= G.bossRefill.len) G.bossRefill = null;

  // modifiers
  const seg = G.level;
  G.fx.night = approach(G.fx.night, G.mods.night ? 1 : 0, 0.02);
  G.fx.rain = approach(G.fx.rain, G.mods.rain ? 1 : 0, 0.02);
  G.fx.cave = approach(G.fx.cave || 0, biomeGloom(seg, true), 0.02);
  G.fx.spell = approach(G.fx.spell || 0, G.spell ? 1 : 0, 0.05);
  // no gusts in a boss room (user request 2026-12-22: "don't have gust modifiers on boss rooms"): during a boss fight,
  // or with the hero inside a boss arena (or in its doorway, 2 tiles short)
  const ar = G.entry && G.entry.rt.arena, hxm = G.hero ? G.hero.x + G.hero.w / 2 : 0;
  // (the ghost's clearing counts, hx0 to hx1)
  const bossRoom = !!G.fight || !!(ar && ar.ax0 != null && hxm >= ar.ax0 - 2 * TILE && hxm <= ar.ax1) || !!(ar && ar.hx0 != null && hxm >= ar.hx0 && hxm <= ar.hx1);
  if (G.mods.wind && !bossRoom) {
    const cyc = Math.floor(G.t / 300), ph = G.t % 300;
    const dir = hashStr(seg.key + ':' + cyc) & 1 ? 1 : -1;
    const s = ph >= 170 ? clamp(Math.min((ph - 170) / 20, (300 - ph) / 20), 0, 1) : 0;
    G.windPush = live ? PHYS.windPush * dir * s : 0;
    if (ph === 170 && live) { Sound.sfx('wind'); floatText(G.hero.x + G.hero.w / 2, G.hero.y - 16, dir > 0 ? 'GUST \u2192' : '\u2190 GUST', '#e0f0ff'); }
    if (s > 0.3 && G.t % 2 === 0) G.ambient.push({ x: dir > 0 ? -12 : W + 2, y: 10 + Math.random() * 160, vx: dir * (4 + Math.random() * 2), vy: 0, life: 120, c: '#ffffff', s: 1, streak: 8 + Math.floor(Math.random() * 8), wob: 0 });
  } else G.windPush = 0;
  // while gravity is light: floating dust and debris
  if (G.spell && G.t % 5 === 0) G.ambient.push({ x: Math.random() * W, y: H + 2, vx: (Math.random() - 0.5) * 0.2, vy: -0.35 - Math.random() * 0.3, life: 500, c: G.t % 15 === 0 ? '#8a7a6a' : '#d8c8ff', s: G.t % 15 === 0 ? 2 : 1, wob: Math.random() * 6 });

  // ambient particles
  spawnAmbient(G.ambient, seg.biome, G.t);
  for (const a of G.ambient) { a.x += a.vx; a.y += a.vy; a.life--; }
  G.ambient = G.ambient.filter((a) => a.life > 0 && a.x > -40 && a.x < W + 40 && a.y > -20 && a.y < H + 20);
  if (G.bg.mix < 1) G.bg.mix = Math.min(1, G.bg.mix + 1 / 45);

  updateCamera();
  updateWeather(Math.round(G.cam.x), Math.round(G.cam.y));
  if (G.run && !G.run.cleared && !G.scene) G.run.frames++;
  tickCards();
  Sound.music(pickMusic());
}

function updateCamera() {
  const h = G.hero, c = G.cam;
  let tx;
  const b = G.fight && G.fight.boss;
  const rt = G.fight && G.fight.entry.rt;
  const hx = h.x + h.w / 2;
  if (b && b.id !== 'ghost' && rt && rt.arena && hx > rt.arena.ax0 - 8 && hx < rt.arena.ax1 + 8) tx = rt.arena.ax0 - TILE;
  else {
    c.look = lerp(c.look, h.face * 34, 0.03);
    tx = hx - W / 2 + c.look;
  }
  tx = clamp(tx, 0, G.world.totalPx - W);
  c.x += (tx - c.x) * 0.12;
  if (Math.abs(tx - c.x) < 0.05) c.x = tx;
  const ty = clamp(h.y + h.h - 122, 0, WORLD_H - H);
  c.y += (ty - c.y) * 0.08;
  c.shake = c.shake > 0.25 ? c.shake * 0.86 : 0;
}

/* ---------------- rendering entry ---------------- */
function render() {
  const g = G.bctx;
  g.imageSmoothingEnabled = false;
  if (G.state === 'title') { renderTitle(g); drawVignette(g); }
  else if (G.state === 'map') { renderMap(g); drawVignette(g); }
  else if (G.entry && G.hero) {
    renderWorld(g);
    drawVignette(g); // (under the hearts, coins and messages, so they stay clear)
    if (G.fight && G.fight.intro) drawIntroBars(g, G.fight.intro);
    if (G.scene) drawScene(g);
    if (G.state === 'results') {
      renderResults(g);
      if (!G.results || G.results.delay <= 0) drawParticles(g, Math.round(G.cam.x), Math.round(G.cam.y));
    } else { renderHUD(g); drawMoveCard(g); if (G.training) drawTraining(g); drawShop(g); drawDeath(g); }
  } else { g.fillStyle = '#07050d'; g.fillRect(0, 0, W, H); }
  if (G.gearPick && (G.state === 'map' || G.state === 'play')) drawGearPick(g);
  if ((G.paused || G.autoPaused) && !G.settings && !G.windows.length) renderPause(g);
  renderFade(g);
  drawWindow(g);
  if (G.settings) drawSettings(g);
  if (G.crtShown > 0) { G.crtShown--; drawText(g, 'TV LOOK: ' + pct(SCREEN.tv), W / 2, 24, '#fff0a0', { align: 'center', outline: '#140c1c' }); } // (just switched)
  blit();
}

/** The picture darkens a little toward its edges and corners (user request 2026-12-23: "add a slight graphical vignette to
 *  the borders of the game"). VIGNETTE: how dark the very corners get, 0 to 1. */
const VIGNETTE = 0.42;
let vignetteArt = null;
function drawVignette(g) {
  if (!vignetteArt) {
    vignetteArt = makeCanvas(W, H);
    const q = ctx2d(vignetteArt), im = q.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const u = Math.abs((x + 0.5) / W - 0.5) * 2, v = Math.abs((y + 0.5) / H - 0.5) * 2;
      const d = clamp((Math.pow(Math.pow(u, 3) + Math.pow(v, 3), 1 / 3) - 0.68) / 0.58, 0, 1), i = (y * W + x) * 4;
      im.data[i] = 7; im.data[i + 1] = 4; im.data[i + 2] = 14; im.data[i + 3] = Math.round(255 * VIGNETTE * d * d * (3 - 2 * d));
    }
    q.putImageData(im, 0, 0);
  }
  g.drawImage(vignetteArt, 0, 0);
}

function resizeBacking() {
  const c = G.canvas;
  if (!c) return;
  const r = c.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  let w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
  if (!w || !h) { w = c.width || W; h = c.height || H; }
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  G.ctx.imageSmoothingEnabled = false;
}

/* The CRT TV look (user request 2026-12-23: "is there a way to create a slight blur between "pixels" to get more of the CRT
 * TV look?", "give an option for off, light, and full. Make light the standard"). blur: how far each pixel bleeds into its
 * neighbours, sideways only, as a TV's beam did, in game pixels; lines: how dark the gap between rows gets; glow: bright
 * areas spilling over; mask: the coloured dots of the screen. The blur, glow and mask are done on a strip as wide as the
 * picture on screen but only the game's 180 rows high, so they are cheap; then it is stretched and the lines laid over.
 * "light" is 40 on the settings menu's slider and "full" is 100 (user request 2026-12-23: "allow the player to determine
 * how much CRT filter is applied"); crtLook works out the strengths in between, 0 being off.
 * Rows under CRT_LINES_MIN screen pixels tall can't show an even line, so a small window gets the blur alone. */
const CRT_LOOKS = { off: null, light: { blur: 0.25, lines: 0.3, glow: 0.14, mask: 0 }, full: { blur: 0.32, lines: 0.55, glow: 0.26, mask: 0.16 } };
const CRT_LINES_MIN = 3;
function crtLook(tv) {
  if (!(tv > 0)) return null;
  const L = CRT_LOOKS.light, F = CRT_LOOKS.full, at = TV_NAMES.light, out = {};
  for (const k of Object.keys(L)) out[k] = tv <= at ? (L[k] * tv) / at : L[k] + ((F[k] - L[k]) * (tv - at)) / (100 - at);
  return out;
}
const crtCache = {};
/** The picture's settings (SCREEN, 76-settings.js); each is optional. crt: one of the old three names, for tv. */
function setScreen(o) {
  if (!o) return;
  if (Object.prototype.hasOwnProperty.call(TV_NAMES, o.crt)) SCREEN.tv = TV_NAMES[o.crt];
  if (Number.isFinite(o.tv)) SCREEN.tv = clamp(Math.round(o.tv), 0, 100);
  if (Number.isFinite(o.shake)) SCREEN.shake = clamp(Math.round(o.shake), 0, 100);
  if (o.flash === 'full' || o.flash === 'soft') SCREEN.flash = o.flash;
  if (typeof o.tips === 'boolean') SCREEN.tips = o.tips;
}
function crtLines(g, scale, a) {
  const k = scale + ':' + a;
  if (crtCache.linesKey !== k) {
    const c = makeCanvas(4, scale), x = ctx2d(c);
    for (let y = 0; y < scale; y++) { const d = Math.abs((y + 0.5) / scale - 0.5) * 2; x.fillStyle = 'rgba(0,0,0,' + (a * d * d).toFixed(3) + ')'; x.fillRect(0, y, 4, 1); }
    crtCache.linesKey = k; crtCache.lines = g.createPattern(c, 'repeat');
  }
  return crtCache.lines;
}
function crtStrip(look, dw, scale) {
  if (!crtCache.strip || crtCache.strip.width !== dw) { crtCache.strip = makeCanvas(dw, H); crtCache.glow = makeCanvas(W / 4, H / 4); }
  const s = crtCache.strip, g = s.getContext('2d'), b = look.blur * scale;
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.imageSmoothingEnabled = false;
  g.drawImage(G.buf, 0, 0, W, H, 0, 0, dw, H);
  g.globalAlpha = 0.5; g.drawImage(G.buf, 0, 0, W, H, b, 0, dw, H);
  g.globalAlpha = 0.34; g.drawImage(G.buf, 0, 0, W, H, -b, 0, dw, H);
  g.globalAlpha = 0.25; g.drawImage(G.buf, 0, 0, W, H, b / 2, 0, dw, H);
  const q = crtCache.glow.getContext('2d'); q.imageSmoothingEnabled = true; q.drawImage(G.buf, 0, 0, W, H, 0, 0, W / 4, H / 4);
  g.imageSmoothingEnabled = true; g.globalCompositeOperation = 'screen'; g.globalAlpha = look.glow; g.drawImage(crtCache.glow, 0, 0, W / 4, H / 4, 0, 0, dw, H);
  if (look.mask && scale >= CRT_LINES_MIN) {
    if (!crtCache.mask) { const c = makeCanvas(3, 1), x = ctx2d(c); ['#ff5050', '#50ff50', '#5a5aff'].forEach((q2, i) => { x.fillStyle = q2; x.fillRect(i, 0, 1, 1); }); crtCache.mask = g.createPattern(c, 'repeat'); }
    g.globalCompositeOperation = 'overlay'; g.globalAlpha = look.mask; g.fillStyle = crtCache.mask; g.fillRect(0, 0, dw, H);
  }
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  return s;
}
function blit() {
  const c = G.canvas, g = G.ctx;
  const cw = c.width, ch = c.height;
  let scale = Math.floor(Math.min(cw / W, ch / H));
  if (scale < 1) scale = Math.min(cw / W, ch / H);
  const dw = Math.round(W * scale), dh = Math.round(H * scale);
  const dx = Math.floor((cw - dw) / 2), dy = Math.floor((ch - dh) / 2);
  G.view = { dx, dy, scale };
  g.imageSmoothingEnabled = false;
  g.fillStyle = '#07050d';
  if (dx > 0) { g.fillRect(0, 0, dx, ch); g.fillRect(dx + dw, 0, cw - dx - dw, ch); }
  if (dy > 0) { g.fillRect(0, 0, cw, dy); g.fillRect(0, dy + dh, cw, ch - dy - dh); }
  const look = scale >= 2 ? crtLook(SCREEN.tv) : null;
  if (!look) { g.drawImage(G.buf, 0, 0, W, H, dx, dy, dw, dh); return; }
  g.drawImage(crtStrip(look, dw, scale), 0, 0, dw, H, dx, dy, dw, dh);
  if (scale >= CRT_LINES_MIN) { g.save(); g.translate(dx, dy); g.fillStyle = crtLines(g, scale, look.lines); g.fillRect(0, 0, dw, dh); g.restore(); }
}

/* ---------------- public API ---------------- */
/** Texts a host can replace with mount(canvas, { text: { ... } }) (the standalone campaign, 2026-12-19).
 *  The job tool passes none and keeps these. An empty gateAction hides that line. */
const GAME_TEXT = {
  subtitle: 'A JOB SEARCH ADVENTURE',
  gateMessage: 'The gate is locked. Send an application to open the path.',
  gateLine: 'Send an application to open the path.',
  gateHint: 'Every real milestone you log adds a new level to this map.',
  gateAction: 'ENTER: open the Job Board',
};
let gameTextNow = Object.assign({}, GAME_TEXT);
function gameText(key) { return gameTextNow[key] != null ? gameTextNow[key] : GAME_TEXT[key]; }

function mount(canvas, opts) {
  if (!canvas || !canvas.getContext) throw new Error('JQGame.mount: a <canvas> element is required');
  if (G.mounted) unmountDom();
  gameTextNow = Object.assign({}, GAME_TEXT);
  const tx = opts && opts.text && typeof opts.text === 'object' ? opts.text : {};
  for (const k of Object.keys(GAME_TEXT)) if (typeof tx[k] === 'string') gameTextNow[k] = tx[k].slice(0, 80);
  G.canvas = canvas;
  G.ctx = canvas.getContext('2d');
  G.onEvent = opts && typeof opts.onEvent === 'function' ? opts.onEvent : null;
  G.buf = makeCanvas(W, H);
  G.bctx = ctx2d(G.buf);
  buildMonsterSprites(); buildPropSprites(); buildExtraSprites(); buildHeroSprites(G.heroInfo.cls);
  if (!canvas.hasAttribute('tabindex')) canvas.tabIndex = 0;
  canvas.style.imageRendering = 'pixelated';
  H_.kd = onKeyDown; H_.ku = onKeyUp; H_.bl = onBlur; H_.fo = onFocus; H_.pd = onPointerDown; H_.wb = onBlur;
  canvas.addEventListener('keydown', H_.kd);
  canvas.addEventListener('keyup', H_.ku);
  canvas.addEventListener('blur', H_.bl);
  canvas.addEventListener('focus', H_.fo);
  canvas.addEventListener('pointerdown', H_.pd);
  window.addEventListener('blur', H_.wb);
  // the page can be hidden without a blur (a browser tab switch): let go of every key then too, or a key
  // released meanwhile stays held and the hero keeps walking (user report 2026-12-18)
  H_.vis = () => { if (document.hidden) onBlur(); };
  document.addEventListener('visibilitychange', H_.vis);
  if (typeof ResizeObserver !== 'undefined') { G.ro = new ResizeObserver(() => resizeBacking()); G.ro.observe(canvas); }
  else { H_.rs = resizeBacking; window.addEventListener('resize', H_.rs); }
  resizeBacking();
  if (!G.worldSet) applyWorld(G.zones);
  G.mounted = true; G.last = null; G.acc = 0;
  G.focused = document.activeElement === canvas;
  G.raf = requestAnimationFrame(frame);
  Promise.resolve().then(() => { emit({ type: 'ready' }); flushEvents(); });
}

function unmountDom() {
  const c = G.canvas;
  if (G.raf) cancelAnimationFrame(G.raf);
  G.raf = null;
  if (c) {
    c.removeEventListener('keydown', H_.kd); c.removeEventListener('keyup', H_.ku);
    c.removeEventListener('blur', H_.bl); c.removeEventListener('focus', H_.fo);
    c.removeEventListener('pointerdown', H_.pd);
  }
  window.removeEventListener('blur', H_.wb);
  if (H_.vis) document.removeEventListener('visibilitychange', H_.vis);
  if (H_.rs) window.removeEventListener('resize', H_.rs);
  if (G.ro) { G.ro.disconnect(); G.ro = null; }
  G.mounted = false;
}

function setHero(o) {
  o = o || {};
  const prevLevel = G.heroInfo.level;
  const cls = CLASS_DEFS[o.cls] ? o.cls : G.heroInfo.cls;
  G.heroInfo = { name: o.name != null ? String(o.name) : G.heroInfo.name, cls, level: Math.max(1, Math.floor(Number(o.level) || G.heroInfo.level || 1)) };
  buildHeroSprites(cls);
  if (G.hero) {
    if (G.hero.cls !== cls) {
      const h = G.hero, nh = makeHero(cls, h.x + h.w / 2, h.y + h.h);
      nh.face = h.face; nh.safe = h.safe; G.hero = nh;
      puff(nh.x + nh.w / 2, nh.y + 8, 12, '#ffffff', 2, 1);
    }
    // inside a level (not on the results screen, which shows its own LEVEL UP)
    if (G.heroInfo.level > prevLevel && G.state === 'play') {
      Sound.sfx('levelup');
      floatText(G.hero.x + G.hero.w / 2, G.hero.y - 14, 'LEVEL UP! LV ' + G.heroInfo.level, '#fff0a0', true);
      sparks(G.hero.x + G.hero.w / 2, G.hero.y + 8, 16, ['#fff0a0', '#ffffff', '#7af8ff'], 2.5);
    }
  } else if (G.heroInfo.level > prevLevel && G.state === 'map' && G.map) {
    Sound.sfx('levelup');
    mapSparks(G.map.hx, G.map.hy - 20, 16, ['#fff0a0', '#ffffff', '#7af8ff']);
  }
}

function setWorld(zones) {
  G.zones = Array.isArray(zones) ? zones.filter((z) => z && typeof z === 'object').map((z, i) => Object.assign({}, z, { id: z.id != null ? z.id : 'zone' + i })) : [];
  // trust the app's cleared flags once it has caught up
  for (const z of G.zones) if (z.cleared) G.localCleared.delete(z.id);
  for (const id of [...G.localCleared]) if (!G.zones.some((q) => q.id === id)) G.localCleared.delete(id);
  for (const id of [...G.localStars]) if (!G.zones.some((q) => q.id === id)) G.localStars.delete(id);
  applyWorld(G.zones);
}

function start() {
  G.armed = true;
  if (G.state !== 'play' && G.state !== 'map' && G.state !== 'results') G.state = 'title';
}

/** JQGame.toMap(): leave the current level (if any) and show the World Map. */
function toMapImpl() {
  G.paused = false; G.autoPaused = false; Sound.setDuck(false);
  if (G.state === 'map') return true;
  if (G.state === 'results') { closeResults(); return true; }
  if (G.state === 'title') {
    if (!G.started) { G.started = true; emit({ type: 'started' }); }
    openMap({});
    return true;
  }
  const id = exitLevel('map');
  openMap({ focusId: id });
  Sound.sfx('warp');
  return true;
}

/** JQGame.playZone(id): enter that level directly (from the title, the map or another level). */
function playZoneImpl(zoneId) {
  const seg = segById(zoneId);
  if (!seg) return false;
  if (G.state === 'title' && !G.started) { G.started = true; emit({ type: 'started' }); }
  if (G.state === 'results' && G.results) {
    const id = G.results.seg.zone.id;
    G.results = null;
    exitLevel('complete');
    emit({ type: 'resultsClosed', zoneId: id });
  } else if (G.level) exitLevel('map');
  G.paused = false; G.autoPaused = false; Sound.setDuck(false);
  G.fade = null;
  enterLevel(seg);
  return true;
}

function pause() { if ((G.state === 'play' || G.state === 'map') && !G.paused) { G.paused = true; G.pauseSel = 0; Sound.setDuck(true); } }
function resume() { G.paused = false; G.autoPaused = false; Sound.setDuck(false); }
// Only an explicit pause (Esc or pause()) counts. Losing keyboard focus also freezes the game
// ("click the game to continue"), but that clears itself when the canvas gets focus back.
function isPaused() { return !!G.paused; }
function setAudio(o) { Sound.set(o || {}); }
function focusCanvas() { if (G.canvas) { try { G.canvas.focus({ preventScroll: true }); } catch (e) { G.canvas.focus(); } } }

// Everything a mounted session owns; destroy() puts G back to this so a later mount() starts clean.
function freshState() {
  return {
    canvas: null, ctx: null, buf: null, bctx: null, onEvent: null, mounted: false, raf: null, last: null, acc: 0, view: null, ro: null,
    zones: [], segs: [], worldSet: false, cache: new Map(), localCleared: new Set(), localStars: new Set(),
    level: null, entry: null, world: null, map: null, results: null, pendingUnlock: null,
    heroInfo: { name: 'Hero', cls: 'knight', level: 1 }, hero: null,
    cam: { x: 0, y: WORLD_H - H, shake: 0, look: 0 },
    hitstop: 0, particles: [], projectiles: [], ambient: [], rain: [],
    state: 'title', armed: false, started: false, paused: false, autoPaused: false, focused: false,
    message: null, card: null, bossCard: null, fightBanner: null, fade: null,
    events: [], scene: null, settings: null, windows: [], pauseSel: 0, run: null, fight: null, checkpoint: null, gearPick: null, // (G.gear and G.levelHearts stay: the page sets them)
    mods: { night: false, rain: false, wind: false, movers: false, lowgrav: false },
    spell: null, ripple: null, bossRefill: null, lockHero: false,
    windPush: 0, fx: { night: 0, rain: 0, wind: 0, cave: 0, spell: 0 }, lightning: 0,
    bg: { cur: 'forest', prev: null, mix: 1 },
    interactTarget: null, hitList: null, activeList: null, gateCooldown: 0, god: false,
    stash: emptyStash(), shop: null, towns: [], curBoss: null,
  };
}

function destroy() {
  unmountDom();
  Sound.destroy();
  clearInput();
  Object.assign(G, freshState());
}

window.JQGame = {
  planZone: (opts) => planZoneImpl(opts),
  /** Par time in seconds for a level's speed challenge, from its milestone and seed (as the game uses it). */
  parTime: (milestone, seed) => parFor(MILESTONES.includes(milestone) ? milestone : 'applied', zoneLengthFor(milestone, Number(seed) >>> 0)),
  drawHeroPreview: (canvas, cls, t) => drawHeroPreviewImpl(canvas, cls, t),
  mount,
  setHero,
  setWorld,
  start,
  pause,
  resume,
  isPaused,
  setAudio,
  setScreen, // { tv: 0-100, shake: 0-100, flash: 'full' | 'soft', tips }, or { crt: 'off' | 'light' | 'full' }
  openSettings: () => { openSettings(); focusCanvas(); },
  // the page's windows (78-window.js): each gives a promise of the answer
  showStory: (o) => showStoryImpl(o),
  ask: (o) => askImpl(o),
  focus: focusCanvas,
  destroy,
  // Revision 2 (SPEC 7.4)
  showRewards: (r) => showRewardsImpl(r),
  toMap: () => toMapImpl(),
  playZone: (zoneId) => playZoneImpl(zoneId),
  // the economy (user request 2026-12-18): the app saves the stash and hands it back after loading.
  // The engine reports every change with a { type: 'stash', stash } event.
  setStash: (s) => { G.stash = cleanStash(s); },
  getStash: () => JSON.parse(JSON.stringify(G.stash)),
  // the heroes' look: 'classic' (default, the job tool) or 'office' (the standalone campaign); any time, mount or not
  setGear: (o) => setGearImpl(o), // the campaign's gear (57-gear.js); null turns it off
  /** A hand-drawn map's problems (none: []), and its size, for the campaign's tests (41-maps.js). */
  checkMap: (map) => { const g = checkedMap(map); return { len: g.len, coins: g.coins.length, foes: g.enemies.length, problems: g.problems }; },
  setLevelHearts: (n) => setLevelHeartsImpl(n), // the campaign's +1 heart at hero levels 3, 5, 7 (0-3), gear or not
  getGear: () => (G.gear ? JSON.parse(JSON.stringify(G.gear)) : null),
  gearPickOpen: () => !!G.gearPick || !!(G.gear && G.state === 'map' && missingGearSlot(G.heroInfo.cls) >= 0), // open, or about to
  setHeroLook: (look) => { setHeroLook(look); if (G.heroInfo) buildHeroSprites(G.heroInfo.cls); },
  // the host's texts (title subtitle, the locked gate), as mount's `text` option; only the keys given change
  setText: (tx) => {
    if (!tx || typeof tx !== 'object') return;
    for (const k of Object.keys(GAME_TEXT)) if (typeof tx[k] === 'string') gameTextNow[k] = tx[k].slice(0, 80);
  },
};

// Optional test hooks for renderer/game/dev.html (only when window.JQ_DEV is set before loading).
if (window.JQ_DEV) {
  window.JQGameDev = {
    G, Sound, verifyJumpPhysics, verifyLevelGeo, zoneLengthFor, parFor, planExtras, BIOMES, BOSS_INFO, HAZARD_INFO, ENEMY_INFO, BIOME_HAZARDS, BIOME_FOES, NEW_FOES,
    tileAt: (x, y) => tileAtPx(x, y),
    // a hero frame (the 32x32 drawing alone, without the built sprite's HERO_PAD margin; facing right) and the hero's hurtbox, for checking hitboxes against the art
    // the built sprite (48x48, outlined) and the list of poses, for judging the art
    heroSprite: (cls, pose, tick) => (buildHeroSprites(cls)[pose] || buildHeroSprites(cls).idle0)[tick || 0][0],
    heroPoses: () => HERO_FRAME_NAMES.slice(),
    heroFrame(cls, pose) { const c = makeCanvas(32, 32); drawHeroFrame(ctx2d(c), cls, pose, 0); return c; },
    hurtBox: () => (G.hero ? heroHurtBox(G.hero) : null),
    // economy and towns
    ITEMS, SMITHS, MERCHANTS, smithCost,
    // the sprite sheet (for docs such as the enemy guide)
    Spr, ENEMY_DEFS, PROJ_SIZE, REFLECTABLE, BREAKABLE, itemIcon, breakableSprite,
    textWidth, wrapText, fitText, VILLAGERS, TOWN_NAMES,
    // charge attacks (50-entities.js): a test can put a move in CHARGE_MOVES before the class moves are built
    CHARGE_TIME, CHARGE_MOVES,
    give(o) { o = o || {}; if (o.scrap) G.stash.scrap += o.scrap; if (o.coins) G.stash.coins += o.coins; stashChanged(); return JSON.parse(JSON.stringify(G.stash)); },
    fillHotbar() { G.stash.hotbar = [{ id: 'potion', n: 3 }, { id: 'bomb', n: 5 }, { id: 'tonic', n: 2 }, { id: 'ward', n: 2 }]; stashChanged(); },
    setItem(slot, id, n) { G.stash.hotbar[slot] = id ? { id, n: n || 1 } : null; stashChanged(); },
    resetStash() { G.stash = emptyStash(); stashChanged(); },
    towns: () => G.towns.map((t) => ({ id: t.zone.id, name: t.town.name, kind: t.town.kind, afterLevel: t.idx + 1, smith: SMITHS[t.town.smith].name, merchant: MERCHANTS[t.town.merchant].name, villagers: t.town.villagers.slice() })),
    gotoTown(k) { const t = G.towns[k || 0]; if (t) playZoneImpl(t.zone.id); return !!t; },
    openShop(kind) { if (G.level && G.level.town) { openShop(kind); return true; } return false; },
    useItem: (slot) => useItem(slot),
    gotoZone(i) { const seg = G.segs[i]; if (seg) playZoneImpl(seg.zone.id); },
    // run n fixed updates immediately and draw once (lets tests run while the page is throttled)
    step(n) { for (let i = 0; i < (n || 1); i++) { update(); Sound.tick(); } render(); return G.t; },
    gotoX(px) { const h = G.hero; if (!h) return; h.x = px; h.y = 0; h.vy = 0; },
    toExit() { if (!G.entry) return; const ex = G.entry.geo.exitX; if (ex != null) this.gotoX(ex - 40); },
    toArena() { const rt = G.entry && G.entry.rt; if (rt && rt.arena && rt.arena.ax0 != null) this.gotoX(rt.arena.ax0 - 3 * TILE); else if (rt && rt.arena) this.gotoX(rt.arena.spotX - 30); },
    heal() { if (G.hero) G.hero.hearts = G.hero.maxHearts; },
    god(on) { G.god = on !== false; },
    die() { const h = G.hero; if (h && h.dead === 0 && G.state === 'play') { h.hearts = 0; if (G.run) G.run.damage++; heroDown(); } },
    // the death screen: pick 'retry', 'feather' or 'map' (as if chosen with the keys)
    deathChoose(id) { if (G.death) chooseDeath(id); return G.death ? { note: G.death.note } : null; },
    clearNow(how) { if (G.level && G.state === 'play') clearZone(G.level, how || 'exit'); },
    press(action, frames) { IN.pressed[action] = true; IN.held[action] = true; setTimeout(() => { IN.held[action] = false; }, (frames || 6) * STEP_MS); },
    // hold() also presses the key every frame it's called; noPress holds it like a finger left down (charge attacks)
    hold(action, on, noPress) { IN.held[action] = !!on; if (on && !noPress) IN.pressed[action] = true; },
    damageBoss(n) { if (G.fight) { const b = G.fight.boss; if (b.heads) b.heads.forEach((hd) => { if (hd.alive) { hd.hp = 0; hd.alive = false; hd.state = 'dead'; } }); b.hp = Math.max(0, b.hp - (n || 999)); if (b.hp <= 0) startBossDeath(b); } },
    hurtBoss(n) { if (G.fight) { const b = G.fight.boss; if (b.heads) { const hd = b.heads.find((q) => q.alive); if (hd) { hd.hp = Math.max(1, hd.hp - (n || 3)); } b.hp = b.heads.reduce((a, q) => a + q.hp, 0); } else b.hp = Math.max(1, b.hp - (n || 3)); } },
    // spawn an enemy dx px in front of the hero (on the floor; fliers at mid-body height)
    spawnEnemy(type, dx, elite) {
      const h = G.hero; if (!h || !G.entry) return null;
      const x = h.x + h.w / 2 + (dx || 70) * h.face, fly = (ENEMY_DEFS[type] || {}).fly;
      const e = makeEnemy({ type, x, y: fly ? h.y + 6 : h.y + h.h, elite: !!elite }, 0);
      G.entry.rt.enemies.push(e); return e;
    },
    // the training room (63-training.js): training() turns the level being played into it
    training: () => trainingRoom(),
    trainingSpawn: (type, opts) => trainingSpawn(type, opts),
    trainingRespawn: () => trainingRespawnAll(),
    trainingClear: () => trainingClear(),
    trainingHealth: (mul) => trainingHealth(mul), // (foe health in the room: 0 as the game, else x ENEMY_DEFS')
    trainingResetStats: () => trainingResetStats(),
    trainingStats: () => trainingStats(),
    trainingAutoRespawn(on) { if (G.training) G.training.respawn = !!on; },
    trainingSel(sel) { G.trainSel = sel || null; }, // what the harness has chosen, shown in the room (drawTraining)
    // draw hit areas over the game (70-render.js, drawDebugBoxes): melee hit areas and friendly shots in red, foes'
    // bodies in orange, the hero's hurt box in green
    showHitAreas(on) { G.debugBoxes = on ? [] : null; },
    skipIntro() { const I = G.fight && G.fight.intro; if (I) { G.fight.boss.intro = 1; I.t = I.len - 1; } },
    castSpell() { const e = G.entry && G.entry.rt.enemies.find((q) => q.type === 'warlock' && !q.dead); if (e) castGravity(e); return !!e; },
    state() {
      const h = G.hero, seg = G.level;
      return {
        state: G.state, paused: isPaused(),
        level: seg ? { id: seg.zone.id, idx: seg.idx, biome: seg.biome, milestone: seg.milestone, mods: [...seg.mods], len: seg.len, hazards: (G.entry.rt.hazards || []).map((z) => z.type), enemies: G.entry.rt.enemies.filter((e) => !e.dead).map((e) => e.type + (e.elite ? '*' : '')) } : null,
        hero: h ? { x: Math.round(h.x), y: Math.round(h.y), hearts: h.hearts, cls: h.cls, onGround: h.onGround, dead: h.dead } : null,
        fight: G.fight ? { boss: G.fight.boss.id, hp: G.fight.boss.hp, maxHp: G.fight.boss.maxHp, state: G.fight.boss.state, intro: G.fight.intro ? G.fight.intro.t + '/' + G.fight.intro.len : null } : null,
        boss: G.entry && G.entry.rt.boss ? { id: G.entry.rt.boss.id, hp: G.entry.rt.boss.hp, maxHp: G.entry.rt.boss.maxHp, state: G.entry.rt.boss.state, dead: G.entry.rt.boss.dead } : null,
        run: G.run ? { coins: G.run.coins, total: G.run.coinsTotal, dmg: G.run.damage, frames: G.run.frames, cleared: G.run.cleared } : null,
        map: G.map && G.state === 'map' ? { sel: G.map.sel, nodes: G.map.nodes.length, selId: G.map.nodes[G.map.sel].id, walking: !!G.map.walk } : null,
        results: G.results ? { phase: G.results.phase, canClose: G.results.canClose, rewards: !!G.results.rewards, noPanel: G.results.noPanel } : null,
        spell: G.spell ? G.spell.t : 0,
        death: G.death ? { t: G.death.t, sel: G.death.sel, inFight: G.death.inFight, feathers: featherCount(), blocked: featherBlock() } : null,
      };
    },
  };
}

})();
