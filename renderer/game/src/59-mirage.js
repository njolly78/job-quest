/* ==========================================================================
 * 59-mirage.js — Level 6, the Panel (LEVELS-4-8.md). ROUGH, 2026-12-26. Cool offices on the horizon that aren't there. A mirage
 * shimmers, has no shadow, and is gone before you can touch it. What is real stands still and has a shadow. The last one is real.
 *
 * In a map: ';' quicksand and '@' a dust devil, on the ground; `mirage: [{ x, w, from, to, shelves: [[col, width, height], …], bare?,
 * real? }, …]`, in tiles and heights: bare is only its shelves, with no office round them. With one in the map every real shelf ('=')
 * throws a shadow on the sand under it. A sign can have look 'table'.
 * ======================================================================== */

const MIRAGE_NEAR = 3 * TILE, MIRAGE_FAR = 7 * TILE; // gone at this distance, all there at that one

/** How much of a mirage is left, 0 to 1. */
function mirageLeft(m) {
  if (m.real) return 1; const hx = G.hero.x + 5, x0 = m.x * TILE, x1 = (m.x + m.w) * TILE, far = hx < x0 ? x0 - hx : hx > x1 ? hx - x1 : 0;
  return clamp((far - MIRAGE_NEAR) / (MIRAGE_FAR - MIRAGE_NEAR), 0, 1);
}

function updateMirage(entry) {
  for (const m of entry.geo.mirage || []) {
    if (m.real) continue; const k = mirageLeft(m), was = m.left == null ? k : m.left; m.left = k;
    if (was > 0.5 && k <= 0.5 && onScreen(m.x * TILE + m.w * 8, 160)) Sound.sfx('whoosh');
  }
}

function drawMirages(g, entry, cx, cy) {
  const d = painter(g), geo = entry.geo;
  for (const z of geo.shades || []) { // the shadow of what is real
    const x = z.x0 - cx, y = z.y - cy; if (x > W || z.x1 - cx < 0 || y < 0 || y > H) continue; g.globalAlpha = 0.34; d.r(Math.round(x + 3), Math.round(y), z.x1 - z.x0 - 6, 3, '#2a1810'); d.r(Math.round(x + 8), Math.round(y + 3), z.x1 - z.x0 - 16, 1, '#2a1810'); g.globalAlpha = 1;
  }
  for (const m of geo.mirage) {
    const x0 = Math.round(m.x * TILE - cx), w = m.w * TILE, y1 = Math.round(surfY(m.from) - cy), y0 = Math.round(surfY(m.to) - cy), a = mirageLeft(m); if (a <= 0 || x0 > W + 8 || x0 + w < -8) continue;
    const sway = (y) => (m.real ? 0 : Math.round(Math.sin(G.t * 0.09 + (y + cy) * 0.17) * (1 + 2 * (1 - a)))), band = (x, y, bw, h, c) => { for (let q = 0; q < h; q += 2) d.r(x + sway(y + q), y + q, bw, Math.min(2, h - q), c); };
    g.globalAlpha = a * (m.real ? 1 : 0.8);
    if (!m.bare) {
      band(x0, y0, w, y1 - y0, '#9cc4cc'); for (let q = 0; q < w; q += 32) band(x0 + q, y0 + 6, 16, y1 - y0 - 6, '#a8ced4');
      band(x0, y0, w, 6, '#5a7a8a'); band(x0, y0 + 6, w, 1, '#e8f6f4'); band(x0, y1 - 4, w, 4, '#6a8a94');
      for (let q = 14; q < w - 30; q += 56) { band(x0 + q, y0 + 16, 30, 18, '#e4f6f6'); band(x0 + q + 14, y0 + 16, 2, 18, '#7a9aa4'); } // windows, with sky in them
      for (let q = 40; q < w - 20; q += 92) { band(x0 + q, y1 - 12, 8, 9, '#c87a4a'); band(x0 + q - 3, y1 - 24, 14, 12, '#3a9a6a'); } // plants, watered
      if (m.real) { d.r(x0 - 2, y0, 3, y1 - y0, '#2e4650'); d.r(x0 + w - 1, y0, 3, y1 - y0, '#2e4650'); d.r(x0 - 4, y0 - 3, w + 8, 4, '#2e4650'); g.globalAlpha = 0.34; d.r(x0 - 14, y1, 16, 3, '#2a1810'); g.globalAlpha = 1; }
    }
    for (const [c, n, k] of m.shelves || []) { const x = c * TILE - cx, y = Math.round(surfY(k) - cy); band(x, y, n * TILE, 7, '#dce8e4'); band(x, y, n * TILE, 2, '#ffffff'); band(x, y + 6, n * TILE, 1, '#5a7a8a'); }
    g.globalAlpha = 1;
  }
}

/** A meeting table, most of it under the sand, and a paper ball somebody was throwing. */
function drawBuriedTable(g, x, y) {
  const d = painter(g); d.r(x - 22, y - 11, 44, 4, '#140c1c'); d.r(x - 21, y - 10, 42, 2, '#a87848'); d.r(x - 21, y - 11, 42, 1, '#c89860'); d.r(x - 15, y - 7, 3, 7, '#6a4a2a'); d.r(x + 12, y - 7, 3, 7, '#6a4a2a');
  for (let q = -26; q < 26; q += 4) d.r(x + q, y - 3 - Math.round(3 * Math.sin((q + 26) / 9)), 4, 6, '#d8b070'); d.disk(x + 5, y - 14, 3, '#140c1c'); d.disk(x + 5, y - 14, 2, '#f4f0e4'); d.p(x + 4, y - 14, '#b8b0a0');
  d.r(x - 14, y - 19, 2, 8, '#4a5a66'); d.r(x - 18, y - 21, 10, 3, '#4a5a66');
}
