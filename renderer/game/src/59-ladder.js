/* ==========================================================================
 * 59-ladder.js — Level 8, the Hiring Freeze (LEVELS-4-8.md). ROUGH, 2026-12-26. A frozen career ladder, straight up, with rungs missing,
 * past the people who stopped. Quiet: the fewest enemies in the game.
 *
 * In a map: 'l' ice on the ground, 'Q' a shelf of ice (both keep you sliding), '|' an icicle, over the first thing under it.
 * `ladder: [colL, colR, from, to]`: its two rails, behind it all, with a rung at every shelf between them. `marks: [[col, height, name], …]`:
 * scratched in the ice. `frozen: [col, height]`: an office, stopped in the middle of a sentence. Nothing in it can be hurt, or hurts.
 * A sign can have look 'letter'.
 * ======================================================================== */

function drawLadder(g, geo, cx, cy) {
  const d = painter(g), L = geo.ladder;
  if (L) {
    const [a, b, k0, k1] = L, x0 = a * TILE - cx, x1 = (b + 1) * TILE - cx, y0 = Math.round(surfY(k0) - cy), y1 = Math.round(surfY(k1) - cy), t = Math.max(0, y1), u = Math.min(H, y0);
    if (x1 > -10 && x0 < W + 10 && u > t) {
      for (const x of [x0 - 5, x1 - 1]) { d.r(x, t, 6, u - t, '#3a5068'); d.r(x + 1, t, 3, u - t, '#6a88a4'); d.r(x + 1, t, 1, u - t, '#b4d0e4'); }
      for (let y = y0 - 48; y > y1; y -= 48) if (y > -6 && y < H + 6) for (const x of [x0 - 6, x1 - 2]) { d.r(x, y, 8, 5, '#2c3e52'); d.r(x + 1, y + 1, 6, 1, '#8aa8c0'); } // (where the rungs go, missing or not)
    }
  }
  if (geo.frozen) drawFrozen(g, Math.round(geo.frozen[0] * TILE - cx), Math.round(surfY(geo.frozen[1]) - cy));
}

/** The names in the ice, over the cliff they are scratched in. */
function drawMarks(g, geo, cx, cy) {
  const d = painter(g);
  for (const [c, k, name] of geo.marks || []) {
    const x = Math.round(c * TILE - cx), y = Math.round(surfY(k) - cy); if (x < -60 || x > W || y < -12 || y > H) continue;
    drawText(g, name, x + 1, y + 1, '#5a80a0'); drawText(g, name, x, y, '#f0faff'); d.r(x - 2, y + 9, textWidth(name) + 4, 1, '#a8cce0'); d.r(x + 3, y + 11, textWidth(name) - 4, 1, '#88b0c8');
  }
}

/** Four people round a table, and what one of them was saying. x, y: its left end, the floor. */
function drawFrozen(g, x, y) {
  if (x > W + 10 || x < -190 || y < -10 || y > H + 90) return; const d = painter(g);
  const man = (px, up, hair, top, face, open) => { const h = up ? 34 : 27, X = x + px, Y = y - h; d.r(X - 6, Y, 13, 12, '#2c4258'); d.r(X - 5, Y + 1, 11, 10, '#b4d0e0'); d.r(X - 5, Y + 1, 11, 4, hair); d.r(X + (face > 0 ? 2 : -3), Y + 5, 2, 2, '#1c2c3c'); if (open) d.r(X + (face > 0 ? 2 : -4), Y + 8, 3, 2, '#3a4a5c');
    d.r(X - 5, Y + 11, 11, up ? 13 : 10, '#2c4258'); d.r(X - 4, Y + 12, 9, up ? 11 : 8, top); if (up) { d.r(X + face * 5, Y + 13, face > 0 ? 9 : -9, 3, top); d.r(X - 4, Y + 24, 4, 10, '#40566c'); d.r(X + 1, Y + 24, 4, 10, '#40566c'); } else d.r(X - 5, Y + 20, 11, 7, '#40566c'); };
  d.r(x + 4, y - 58, 164, 58, '#7aa2bc'); d.r(x + 6, y - 56, 160, 56, '#8cb4cc'); // the ice they are in
  man(34, true, '#5a7088', '#7a94b0', 1, true); man(74, false, '#6a7a90', '#88a0a8', -1); man(104, false, '#8a98a8', '#7a88a8', -1); man(138, false, '#4a6078', '#90a0b4', -1);
  d.r(x + 56, y - 15, 98, 4, '#2c4258'); d.r(x + 57, y - 14, 96, 2, '#a4bccc'); d.r(x + 62, y - 11, 3, 11, '#4a6278'); d.r(x + 146, y - 11, 3, 11, '#4a6278'); d.r(x + 86, y - 18, 6, 3, '#dceaf0'); d.r(x + 118, y - 20, 4, 5, '#dceaf0');
  const say = 'SO, GOING FORWARD, WE', w = textWidth(say) + 8; d.r(x + 40, y - 53, w, 13, '#54748c'); d.r(x + 41, y - 52, w - 2, 11, '#d4e8f0'); drawText(g, say, x + 44, y - 50, '#5a7890'); d.r(x + 44, y - 40, 4, 3, '#d4e8f0');
  g.globalAlpha = 0.38; d.r(x + 6, y - 56, 160, 56, '#bfe0f0'); g.globalAlpha = 0.5; for (const [a, b, l] of [[14, 50, 26], [60, 54, 18], [96, 30, 22], [140, 52, 30]]) for (let q = 0; q < l; q++) d.p(x + a + q, y - b + q, '#ffffff'); g.globalAlpha = 1;
  d.r(x + 4, y - 58, 164, 2, '#f4fcff'); d.r(x + 4, y - 58, 1, 58, '#d4ecf8'); for (let q = 6; q < 160; q += 13) d.r(x + q, y - 56, 2, 3 + ((q * 7) % 6), '#e8f8ff');
  if ((G.t + x) % 90 < 3) d.p(x + 20 + (G.t * 7) % 130, y - 48, '#ffffff');
}

/** An envelope, open, held down with a stone. */
function drawLetter(g, x, y) {
  const d = painter(g), b = Math.sin(G.t * 0.06) > 0.6 ? 1 : 0; g.globalAlpha = 0.18; d.disk(x, y - 12, 15, '#fff4c0'); g.globalAlpha = 1;
  d.r(x - 9, y - 9, 18, 9, '#5a6a7a'); d.r(x - 8, y - 9, 16, 2, '#e8f4fc'); d.r(x - 8, y - 20 - b, 17, 12, '#140c1c'); d.r(x - 7, y - 19 - b, 15, 10, '#fffaf0'); d.r(x - 5, y - 17 - b, 11, 1, '#5a9a6a'); d.r(x - 5, y - 15 - b, 8, 1, '#8a8494'); d.r(x - 5, y - 13 - b, 10, 1, '#8a8494');
}
