/* ==========================================================================
 * 01-font.js — bitmap fonts (5x7 "big" and 3x5 "small", capitals only; "talk" is big with small letters too), cached text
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
  '?': [14, 17, 1, 2, 4, 0, 4], ':': [0, 0, 4, 0, 0, 4, 0], ';': [0, 0, 4, 0, 0, 4, 8], '-': [0, 0, 0, 14, 0, 0, 0],
  "'": [4, 4, 8, 0, 0, 0, 0], '/': [1, 1, 2, 4, 8, 16, 16], '&': [12, 18, 20, 8, 21, 18, 13],
  '(': [2, 4, 8, 8, 8, 4, 2], ')': [8, 4, 2, 2, 2, 4, 8], '+': [0, 4, 4, 31, 4, 4, 0],
  '%': [24, 25, 2, 4, 8, 19, 3], '$': [4, 15, 20, 14, 5, 30, 4], '#': [10, 10, 31, 10, 31, 10, 10],
  '"': [10, 10, 0, 0, 0, 0, 0], '*': [0, 4, 21, 14, 21, 4, 0], '=': [0, 0, 31, 0, 31, 0, 0],
  '<': [2, 4, 8, 16, 8, 4, 2], '>': [8, 4, 2, 1, 2, 4, 8], '_': [0, 0, 0, 0, 0, 0, 31],
  '[': [14, 8, 8, 8, 8, 8, 14], ']': [14, 2, 2, 2, 2, 2, 14], '|': [4, 4, 4, 4, 4, 4, 4],
  '✓': [0, 0, 1, 2, 20, 8, 0], '✗': [0, 17, 10, 4, 10, 17, 0], '♥': [0, 10, 31, 31, 14, 4, 0],
  '¢': [0, 14, 17, 21, 17, 14, 0], '←': [0, 4, 8, 31, 8, 4, 0], '→': [0, 4, 2, 31, 2, 4, 0],
  '↑': [4, 14, 21, 4, 4, 4, 0], '↓': [0, 4, 4, 4, 21, 14, 4], '★': [4, 4, 31, 14, 10, 17, 0],
  '…': [0, 0, 0, 0, 0, 0, 21], '·': [0, 0, 0, 4, 0, 0, 0], '—': [0, 0, 0, 31, 0, 0, 0],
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
  ':': [0, 2, 0, 2, 0], ';': [0, 2, 0, 2, 4], '-': [0, 0, 7, 0, 0], '+': [0, 2, 7, 2, 0], '/': [1, 1, 2, 4, 4],
  "'": [2, 2, 0, 0, 0], '(': [1, 2, 2, 2, 1], ')': [4, 2, 2, 2, 4], '%': [5, 1, 2, 4, 5],
  '$': [3, 6, 2, 3, 6], '&': [2, 5, 2, 5, 3], '#': [5, 7, 5, 7, 5], '*': [0, 5, 2, 5, 0],
  '=': [0, 7, 0, 7, 0], '"': [5, 5, 0, 0, 0], '<': [1, 2, 4, 2, 1], '>': [4, 2, 1, 2, 4],
  '_': [0, 0, 0, 0, 7], '[': [3, 2, 2, 2, 3], ']': [6, 2, 2, 2, 6], '|': [2, 2, 2, 2, 2],
  '✓': [0, 1, 5, 2, 0], '✗': [0, 5, 2, 5, 0], '♥': [0, 5, 7, 7, 2], '¢': [0, 2, 5, 2, 0],
  '←': [2, 4, 7, 4, 2], '→': [2, 1, 7, 1, 2], '↑': [2, 7, 2, 2, 2], '↓': [2, 2, 2, 7, 2],
  '★': [0, 2, 7, 2, 5], '…': [0, 0, 0, 0, 5], '·': [0, 0, 2, 0, 0], '—': [0, 0, 7, 0, 0],
} };

/** Normalise text to the glyphs we have (uppercase, accents stripped). */
// big, and small letters with it: for a voice that can be kind or shout (the loudspeaker in the opening, 77-letgo.js)
const FONT_TALK = { h: 9, w: 5, space: 3, mixed: true, glyphs: Object.assign({}, FONT_BIG.glyphs, {
  a: [0, 0, 14, 1, 15, 17, 15], b: [16, 16, 30, 17, 17, 17, 30], c: [0, 0, 14, 16, 16, 16, 14], d: [1, 1, 15, 17, 17, 17, 15],
  e: [0, 0, 14, 17, 31, 16, 14], f: [6, 8, 28, 8, 8, 8, 8], g: [0, 0, 15, 17, 17, 17, 15, 1, 14], h: [16, 16, 30, 17, 17, 17, 17],
  i: [4, 0, 4, 4, 4, 4, 4], j: [2, 0, 2, 2, 2, 2, 2, 2, 12], k: [16, 16, 18, 20, 24, 20, 18], l: [8, 8, 8, 8, 8, 8, 4],
  m: [0, 0, 26, 21, 21, 21, 21], n: [0, 0, 30, 17, 17, 17, 17], o: [0, 0, 14, 17, 17, 17, 14], p: [0, 0, 30, 17, 17, 17, 30, 16, 16],
  q: [0, 0, 15, 17, 17, 17, 15, 1, 1], r: [0, 0, 22, 24, 16, 16, 16], s: [0, 0, 15, 16, 14, 1, 30], t: [8, 8, 28, 8, 8, 8, 6],
  u: [0, 0, 17, 17, 17, 17, 15], v: [0, 0, 17, 17, 17, 10, 4], w: [0, 0, 17, 17, 21, 21, 10], x: [0, 0, 17, 10, 4, 10, 17],
  y: [0, 0, 17, 17, 17, 17, 15, 1, 14], z: [0, 0, 31, 2, 4, 8, 31],
}) };
const fontOf = (name) => (name === 'big' ? FONT_BIG : name === 'talk' ? FONT_TALK : FONT_SMALL);

function normText(str, mixed) {
  let s = String(str == null ? '' : str);
  try { s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); } catch (e) { /* old engines */ }
  s = s.replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/\u2013/g, '-');
  return mixed ? s : s.toUpperCase();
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
  const font = fontOf(fontName);
  const s = normText(str, font.mixed);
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
  const font = fontOf(fontName);
  const s = normText(str, font.mixed);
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
  while (str.length > 1 && textWidth(str + '…', fontName) > maxW) str = str.slice(0, -1);
  return str.trim() + '…';
}
