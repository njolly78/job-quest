/* ==========================================================================
 * 00-core.js — constants, seeded RNG, hashing, canvas helpers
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

/** Pixel painter bound to a 2D context — used by all code-drawn sprites. */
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

/** Banner colour for a company (stable hash → curated palette). */
const BANNER_COLORS = ['#d83a3a', '#e8792a', '#e8c02a', '#4caf50', '#2aa889', '#2a8ad8', '#3a5ad8', '#7a4ad8', '#b84ac8', '#d84a8a', '#8a5a3a', '#3a9aa8'];
function bannerColor(company) {
  return BANNER_COLORS[hashStr(String(company || '').toLowerCase().trim()) % BANNER_COLORS.length];
}

function fmtTime(sec) {
  sec = Math.max(0, Math.floor(sec));
  return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
}
