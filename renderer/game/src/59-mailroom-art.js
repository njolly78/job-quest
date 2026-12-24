/* ==========================================================================
 * 59-mailroom-art.js — how the flooded mailroom looks (its rules: 59-mailroom.js; the gas and the crates move in
 * 56-hazards.js). Looks only: no box, reach or time is set here.
 *
 *   the tube     brass and glass, the trunk every pipe of Level 2 ran into. A page can be seen coming down it before it
 *                drops out, and the glass matches Level 2's (pipeRun, 59-slots.js)
 *   the clerk    a counter, a tower of what it has turned down, and a stamp on an arm that reaches out over the water. The
 *                arm comes down as the page lands; the clerk never looks up
 *   the vents    a rusted pipe out of the flood with a striped band; gas that billows, as wide and as tall as it hurts
 *   the crates   the post's plastic totes, letters standing in them
 *   the walls    painted brick, sorting racks from A to Z as you go, belts that have stopped, pipes, a tide mark
 * ======================================================================== */

const MAIL_PIC = {};
/** A picture drawn once. outline: its dark edge, or none. */
function mailPic(key, w, h, draw, outline) {
  if (MAIL_PIC[key]) return MAIL_PIC[key];
  const c = makeCanvas(w, h);
  draw(painter(ctx2d(c)));
  if (outline) outlineCanvas(c, outline);
  return (MAIL_PIC[key] = c);
}
const PAL_BRASS = { o: '#140c1c', h: '#ffe6a0', l: '#e0b45a', m: '#b0843a', d: '#6e5024' };

/* ---------------- the mail tube ---------------- */
/** A page somewhere in its tumble (turn 0 to 3), or flat on the water. no: it has been stamped. */
function drawPageBit(d, x, y, flat, no, turn) {
  if (flat) { d.r(x - 6, y - 2, 12, 4, '#140c1c'); d.r(x - 5, y - 1, 10, 2, '#ffffff'); d.r(x - 5, y, 10, 1, '#cdc9de'); if (no) { d.r(x - 3, y - 1, 6, 2, '#e03a3a'); d.r(x - 1, y - 1, 1, 1, '#ffb0a0'); } return; }
  const t = turn || 0;
  if (t === 1) { d.r(x - 5, y - 2, 10, 5, '#140c1c'); d.r(x - 4, y - 1, 8, 3, '#ffffff'); d.r(x - 3, y, 5, 1, '#9a94a8'); return; }
  if (t === 3) { for (let q = -1; q < 8; q++) d.r(x - 6 + Math.round((7 - q) * 0.6), y - 4 + q, 9, 1, '#140c1c'); for (let q = 0; q < 6; q++) { const xx = x - 5 + Math.round((7 - q) * 0.6); d.r(xx, y - 4 + q, 7, 1, q === 5 ? '#cdc9de' : '#ffffff'); if (q === 1 || q === 3) d.r(xx + 1, y - 4 + q, q === 1 ? 5 : 3, 1, '#9a94a8'); } return; }
  d.r(x - 4, y - 5, 8, 10, '#140c1c'); d.r(x - 3, y - 4, 6, 8, '#ffffff'); d.r(x - 2, y - 3, 3, 1, '#5a6a9a'); d.r(x - 2, y - 1, 4, 1, '#9a94a8'); d.r(x - 2, y + 1, 3, 1, '#9a94a8');
}
/** The tube's last length, from the ceiling to its brass mouth. */
function drawTubeEnd(g, M, rt, cx, cy) {
  const d = painter(g), B = PAL_BRASS, x = Math.round(M.x - cx), y0 = Math.round(M.top - cy), y1 = Math.round(M.y - cy), n = y1 - y0 - 8, u = (rt.inT || 0) % MAIL_EVERY, near = u - (MAIL_EVERY - 22), hum = near > 0 && G.t % 4 < 2 ? 1 : 0;
  // glass: the wall shows through, a bright line down one side and a dim one down the other
  d.r(x - 8, y0, 1, n, B.o); d.r(x + 8, y0, 1, n, B.o);
  g.globalAlpha = 0.5; d.r(x - 7, y0, 15, n, '#5f8698'); g.globalAlpha = 0.45; d.r(x + 3, y0, 5, n, '#24404e'); g.globalAlpha = 1;
  if (near > 0) { // the next one, on its way down
    const py = Math.round(lerp(y0 - 4, y1 - 6, near / 22));
    for (let q = 1; q < 4; q++) { g.globalAlpha = 0.3 - q * 0.08; d.r(x - 3, py - 5 - q * 8, 6, 8, '#f4fbff'); } g.globalAlpha = 1;
    if (py > y0 + 5) drawPageBit(d, x, py, false, false, 0);
  }
  for (let q = 0; q < n; q++) if ((q + 5) % 26 > 3) { d.r(x - 6, y0 + q, 2, 1, '#cfeaf2'); if (q % 26 < 12) d.r(x + 5, y0 + q, 1, 1, '#7fa6b4'); }
  const ring = (y, half, h) => { d.r(x - half - 1, y - 1, half * 2 + 3, h + 2, B.o); d.r(x - half, y, half * 2 + 1, h, B.m); d.r(x - half, y, half * 2 + 1, 1, B.l); d.r(x - half + 2, y, 3, h, B.h); d.r(x + half - 2, y, 3, h, B.d); d.r(x - half, y + h - 1, half * 2 + 1, 1, B.d); };
  ring(y0, 12, 4); ring(y0 + 4, 10, 2);
  for (let q = 30; q < n - 18; q += 30) ring(y0 + q + hum, 9, 5);
  // a gauge on the side of the lowest ring: it jumps as a page goes by
  const gy = y1 - 26; d.r(x + 8, gy + 3, 5, 2, B.o); d.disk(x + 15, gy + 4, 5, B.o); d.disk(x + 15, gy + 4, 4, B.l); d.disk(x + 15, gy + 4, 3, '#f0ead8'); if (near > 0) d.line(x + 15, gy + 4, x + 17, gy + 2, '#c8382a'); else d.line(x + 15, gy + 4, x + 13, gy + 3, '#c8382a');
  // the mouth, flared
  ring(y1 - 10, 9, 3);
  for (let q = 0; q < 7; q++) { const half = 8 + Math.round((q * q) / 9); d.r(x - half - 1, y1 - 7 + q, half * 2 + 3, 1, B.o); d.r(x - half, y1 - 7 + q, half * 2 + 1, 1, q === 6 ? B.l : B.m); d.r(x - half + 2, y1 - 7 + q, 3, 1, B.h); d.r(x + half - 3, y1 - 7 + q, 4, 1, B.d); }
  d.r(x - 13, y1, 27, 2, B.o); d.r(x - 10, y1, 21, 1, '#3a2a18');
}

/* ---------------- the clerk ---------------- */
/** Two lengths of an arm from (ax, ay) toward (tx, ty), its elbow up: the elbow's place. */
function elbowOf(ax, ay, tx, ty, a, b) {
  const D = clamp(Math.hypot(tx - ax, ty - ay), Math.abs(a - b) + 1, a + b - 0.5), base = Math.atan2(ty - ay, tx - ax), k = Math.acos(clamp((a * a + D * D - b * b) / (2 * a * D), -1, 1));
  return [ax + Math.cos(base - k) * a, ay + Math.sin(base - k) * a];
}
function drawClerkDesk(g, entry, cx, cy) {
  const M = entry.geo.mail, K = M && M.desk; if (!K) return;
  const d = painter(g), x = Math.round(K.x - cx), y = Math.round(K.y - cy); // (x: the clerk's middle, y: its floor)
  if (x < -80 || x > W + 80) return;
  const clerk = entry.rt.enemies.find((e) => e.def && e.def.busy), busy = clerk && !clerk.dead && !clerk.woken;
  [[-31, 15, 4], [-39, 9, 1], [-22, 6, 2]].forEach(([tx, n, seed]) => g.drawImage(mailPic('rejects' + n, 20, 44, (p) => { // what it has turned down, three towers of it
    for (let i = 0; i < n; i++) { const yy = 41 - i * 2, off = 4 + Math.round(Math.sin(i * 1.1 + seed) * 0.8 + (i > 9 ? (i - 9) * 0.5 : 0)); p.r(off, yy, 10, 2, i % 3 ? '#b9b3a8' : '#a39d94'); p.r(off, yy + 1, 10, 1, '#777069'); p.r(off + 9, yy, 1, 2, '#8c857c'); if ((i * 5 + seed) % 7 === 0) p.r(off + 2, yy, 4, 1, '#a8443c'); }
    p.r(3, 41, 12, 2, '#a39d94');
  }, '#140c1c'), x + tx - 4, y - 43));
  g.drawImage(mailPic('counter', 34, 34, (p) => { // a steel counter, an ink pad, a lamp bent over it
    p.r(2, 17, 28, 3, '#8b97a6'); p.r(2, 17, 28, 1, '#c6d0da'); p.r(4, 20, 24, 12, '#4c5866'); p.r(4, 20, 24, 1, '#333d49'); p.r(6, 22, 9, 8, '#5d6a79'); p.r(17, 22, 9, 8, '#5d6a79'); p.r(6, 22, 9, 1, '#7b8897'); p.r(17, 22, 9, 1, '#7b8897'); p.r(9, 25, 3, 1, '#c6d0da'); p.r(20, 25, 3, 1, '#c6d0da');
    p.r(16, 14, 8, 3, '#3a2028'); p.r(17, 14, 6, 1, '#d83a3a');
    p.r(4, 15, 5, 2, '#5a5468'); p.line(6, 15, 5, 7, '#7e788e'); p.line(5, 7, 10, 3, '#7e788e'); p.tri(8, 6, 15, 8, 13, 1, '#b0843a'); p.r(9, 6, 5, 1, '#ffe6a0');
  }, '#140c1c'), x + 2, y - 33);
  if (busy) { g.globalAlpha = 0.13; for (let q = 0; q < 10; q++) d.r(x + 12 - q, y - 25 + q, 6 + q * 2, 1, '#ffe08a'); g.globalAlpha = 1; }
  // the arm: bolted to the counter's far end, out over the water. 6 frames down, on the page as it lands, and back up
  const t = busy ? clerk.stampT || 0 : 0, k = t > 10 ? Math.pow((16 - t) / 6, 2) : t > 6 ? 1 : t > 0 ? t / 7 : 0;
  const ax = x + 28, ay = y - 18, up = busy ? Math.round(Math.sin(G.t * 0.06)) : 3, tx = lerp(x + 40, Math.round(M.x - cx), k), ty = lerp(y - 34 + up, Math.round(M.wet - cy) - 7, k), [ex, ey] = elbowOf(ax, ay, tx, ty, 27, 30);
  for (const [w, c] of [[4, '#140c1c'], [2, '#8b97a6']]) { const o = w >> 1; for (const [x0, y0, x1, y1] of [[ax, ay, ex, ey], [ex, ey, tx, ty]]) { const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1)); for (let q = 0; q <= n; q++) d.r(Math.round(lerp(x0, x1, q / n)) - o, Math.round(lerp(y0, y1, q / n)) - o, w, w, c); } }
  for (const [jx, jy] of [[ax, ay], [ex, ey]]) { d.disk(Math.round(jx), Math.round(jy), 3, '#140c1c'); d.disk(Math.round(jx), Math.round(jy), 2, '#c6d0da'); d.p(Math.round(jx), Math.round(jy), '#4c5866'); }
  const hx = Math.round(tx), hy = Math.round(ty); d.r(hx - 3, hy - 3, 6, 5, '#140c1c'); d.r(hx - 2, hy - 3, 4, 4, '#a0683a'); d.r(hx - 6, hy + 1, 12, 5, '#140c1c'); d.r(hx - 5, hy + 2, 10, 3, busy ? '#e03a3a' : '#7a3038'); d.r(hx - 5, hy + 2, 10, 1, busy ? '#ff8a78' : '#94505a');
  if (t > 7 && t <= 10) for (const s of [-1, 1]) { d.r(hx + s * 9 - 1, hy + 3, 3, 1, '#ffffff'); d.r(hx + s * 8 - 1, hy, 2, 1, '#ffd0c8'); } // (a smack)
}

/* ---------------- gas ---------------- */
/** The pipe it comes from. y: the top of the water, or the floor. p: where it is in its round of 200 (56-hazards.js). */
/** A burst pipe and its water, down to what it lands on (a crate goes down under the hero, and the water after it). */
function drawPour(g, z, rt, cx, cy) {
  const x0 = Math.round(z.x0 - cx), w = Math.round(z.x1 - z.x0), top = Math.round(z.y - cy);
  if (x0 > W + 20 || x0 + w < -20) return;
  if (z.on === undefined) z.on = rt.hazards.find((q) => q.type === 'lily' && q.x < z.x1 && q.x + q.w > z.x0) || null;
  const d = painter(g), foot = Math.round((z.on && !z.on.pad.sunk ? z.on.pad.y : z.foot) - cy), mid = x0 + (w >> 1);
  if ((rt.inT || 0) > SPRAY_AT) {
    g.globalAlpha = 0.34; d.r(x0 + 3, top + 7, w - 6, foot - top - 7, '#5aa4b8'); g.globalAlpha = 0.5; d.r(x0 + 6, top + 7, w - 12, foot - top - 7, '#8fd0d8');
    for (let i = 0; i < 16; i++) { const len = foot - top - 16, q = (G.t * 4.2 + i * 71) % len, sx = x0 + 3 + ((i * 29) % (w - 7)); g.globalAlpha = 0.75; d.r(sx, top + 8 + Math.round(q), 1 + (i % 2), 8, i % 3 ? '#c0ecf4' : '#f4feff'); }
    g.globalAlpha = 0.85; for (let i = 0; i < 7; i++) { const q = (G.t + i * 5) % 16, s = i % 2 ? 1 : -1; d.r(mid + s * Math.round(4 + (i * 3) % 7 + q * 0.7), foot - 1 - Math.round(q * 0.9 - q * q * 0.055), 2, 1, '#e0f8ff'); }
    d.r(x0 + 1, foot - 1, w - 2, 1, '#e0f8ff'); g.globalAlpha = 1;
  }
  const pic = mailPic('burstpipe', 60, 14, (q) => {
    q.r(1, 2, 25, 7, '#6e7a86'); q.r(1, 2, 25, 2, '#a6b4be'); q.r(1, 7, 25, 2, '#454e5a'); q.r(34, 2, 25, 7, '#6e7a86'); q.r(34, 2, 25, 2, '#a6b4be'); q.r(34, 7, 25, 2, '#454e5a');
    for (const bx of [4, 50]) { q.r(bx, 0, 5, 11, '#57616c'); q.r(bx, 0, 5, 1, '#c0ccd4'); q.r(bx + 1, 4, 1, 1, '#241c24'); q.r(bx + 3, 4, 1, 1, '#241c24'); }
    q.r(24, 1, 4, 3, '#8a98a4'); q.r(25, 8, 3, 3, '#57616c'); q.r(32, 1, 3, 2, '#8a98a4'); q.r(33, 8, 2, 4, '#57616c'); q.r(26, 3, 8, 5, '#1a1a24'); // torn open
    q.r(12, 4, 5, 2, '#8a4a26'); q.r(41, 5, 6, 2, '#8a4a26'); q.r(43, 7, 1, 3, '#a8602e');
  }, '#140c1c');
  g.drawImage(pic, mid - 30, top - 1);
}
function drawVentPipe(g, x, y, p, wet) {
  const d = painter(g), warn = p >= 80 && p < 145, shake = warn && p >= 110 && p % 4 < 2 ? 1 : 0;
  const pic = mailPic('ventpipe', 30, 50, (q) => {
    q.r(9, 5, 12, 44, '#6e6a62'); q.r(9, 5, 3, 44, '#9a958a'); q.r(12, 5, 1, 44, '#c0bbae'); q.r(18, 5, 3, 44, '#45413e');
    q.r(6, 2, 18, 4, '#8a8578'); q.r(6, 2, 18, 1, '#c8c2b2'); q.r(20, 3, 4, 3, '#57534c'); q.r(9, 1, 12, 2, '#241c14'); q.r(11, 1, 1, 2, '#6e6a62'); q.r(14, 1, 1, 2, '#6e6a62'); q.r(17, 1, 1, 2, '#6e6a62');
    for (const bx of [7, 14, 22]) q.r(bx, 4, 1, 1, '#2e2a28');
    for (let k = 0; k < 12; k++) for (let r = 0; r < 5; r++) q.r(9 + k, 9 + r, 1, 1, (k + r) % 6 < 3 ? '#e0b83a' : '#241c1a'); // the striped band
    q.r(7, 18, 16, 3, '#7c776c'); q.r(7, 18, 16, 1, '#b2ac9e'); q.r(7, 36, 16, 3, '#7c776c');
    for (const [rx, ry, rw, rh] of [[10, 6, 4, 2], [15, 15, 5, 3], [11, 22, 3, 6], [16, 25, 4, 3], [22, 5, 2, 2], [7, 20, 3, 2], [13, 31, 5, 3]]) q.r(rx, ry, rw, rh, '#8a4a26'); q.r(12, 23, 1, 7, '#a8602e'); q.r(17, 27, 1, 5, '#a8602e');
    q.r(4, 25, 5, 2, '#57534c'); q.r(1, 22, 3, 8, '#a83a30'); q.r(1, 22, 1, 8, '#d86a58'); q.r(3, 25, 2, 2, '#e0b83a'); // its valve
  }, '#140c1c');
  if (wet) g.drawImage(pic, x - 15 + shake, y - 8); else g.drawImage(pic, 0, 0, 30, 9, x - 15 + shake, y - 8, 30, 9);
  if (warn) { // the mouth glows, and the water round it starts to boil
    const k = (p - 80) / 65; d.r(x - 6 + shake, y - 7, 12, 2, p % 10 < 5 ? '#fff4a8' : '#d8b83a');
    if (wet) for (let i = 0; i < 3 + Math.round(k * 5); i++) { const a = (p * (3 + i) + i * 31) % 22, bx = x + ((i * 17) % 30) - 15; if (Math.abs(bx - x) > 9) { const s = a > 12 ? 3 : 2, by = y - 1 - Math.round(a / 6); d.r(bx, by, s, s, '#c8d890'); d.r(bx, by, s - 1, 1, '#ffffff'); } }
  } else if (p < 80 && p > 14) { g.globalAlpha = 0.25; const q = (p * 0.35) % 18; const wx = x + Math.round(Math.sin(p * 0.1) * 2), wy = Math.round(y - 11 - q); d.r(wx - 2, wy, 5, 3, '#d8c860'); d.r(wx - 1, wy - 1, 3, 5, '#d8c860'); g.globalAlpha = 1; } // (a wisp, the rest of the time)
}
/** The gas itself: 64 px tall and 14 wide, as it hurts. */
function drawGas(g, x, y, p) {
  const d = painter(g), k = Math.min(1, (p - 145) / 8, (200 - p) / 8), tall = Math.round(64 * k);
  if (tall < 2) return;
  g.globalAlpha = 0.55; for (let q = 0; q < tall; q += 2) d.r(x - 6 + Math.round(Math.sin(q * 0.22 - p * 0.35) * 1.2), y - q - 2, 12, 2, '#b8942a');
  const puffs = [];
  for (let i = 0; i < 13; i++) { const up = (p * 2.1 + i * 5) % 66; if (up < tall) puffs.push([up, i]); }
  puffs.sort((a, b) => b[0] - a[0]);
  for (const [grow, c, ox, oy, a] of [[1, '#8a6c20', 1, 1, 0.75], [0, '#d2b03a', 0, 0, 0.85], [-2, '#f2e272', -1, -1, 0.9]]) {
    g.globalAlpha = a;
    for (const [up, i] of puffs) { const r = 3.4 + (up / 66) * 3.6 + grow; if (r > 0.8) d.disk(x + ox + Math.round(Math.sin(i * 2.4 + up * 0.07) * (1 + up / 28)), Math.round(y - up - 2 + oy), Math.round(r), c); }
  }
  g.globalAlpha = 0.9; for (let q = 0; q < Math.min(tall, 26); q += 2) d.r(x - 3 + ((q + p) % 4 < 2 ? 1 : 0), y - q - 4, 5, 2, q < 12 ? '#fffbd8' : '#f8ee9a');
  g.globalAlpha = 1;
}

/* ---------------- the crates and the water ---------------- */
function drawMailCrate(g, m, x, y) {
  const w = m.w, v = (Math.round(m.x) >> 4) % 3;
  g.drawImage(mailPic('tote' + w + v, w + 4, 30, (d) => { // (its rim is the top it can be stood on: 9 down)
    const L = ['#f4f0e4', '#d9d2c2', '#ffffff', '#c4d4e4', '#ead9b4'];
    for (let q = 3, i = v; q < w - 3; q += 4 + (i % 2), i++) { const up = 3 + ((i * 7 + v) % 4), c = L[(i * 3 + v) % 5]; d.r(q + 1, 9 - up, 6, up + 1, c); d.r(q + 1, 9 - up, 1, up, '#a59e90'); if (up > 4) d.r(q + 4, 11 - up, 2, 1, i % 2 ? '#c8483e' : '#5a7ab0'); }
    d.r(1, 9, w + 2, 4, '#5f97cc'); d.r(1, 9, w + 2, 1, '#a9d2f2'); d.r(1, 12, w + 2, 1, '#2f5a88');
    d.r(3, 13, w - 2, 14, '#3a6ea6'); d.r(3, 13, 2, 14, '#6fa4d6'); d.r(w - 1, 13, 2, 14, '#28507c');
    for (let q = 8; q < w - 3; q += 5) { d.r(q, 14, 1, 12, '#2c5a8c'); d.r(q + 1, 14, 1, 12, '#4a80ba'); }
    d.r((w >> 1) - 3, 14, 10, 3, '#14283e'); d.r((w >> 1) - 3, 16, 10, 1, '#5f97cc'); // the hand hole
    d.r(6, 18, w - 8, 6, '#e6e2d4'); d.r(8, 20, 7, 1, '#8a8494'); d.r(8, 22, 5, 1, '#8a8494'); for (let q = 0; q < 9; q++) if (q % 3 !== 1) d.r(w - 14 + q, 19, 1, 4, '#3a3444'); // its label
  }, '#140c1c'), x - 2, y - 9);
}
/** The water, over the crates' sides and whoever stands in it. */
function drawFlood(g, z, cx, cy) {
  const x0 = Math.max(0, Math.round(z.x0 - cx)), x1 = Math.min(W, Math.round(z.x1 - cx)), y = Math.round(z.y - cy);
  if (x1 <= x0 || y > H) return;
  const d = painter(g), wave = (wx) => Math.round(Math.sin(wx * 0.06 + G.t * 0.045) * 1.2);
  g.globalAlpha = 0.58; d.r(x0, y + 2, x1 - x0, H - y, '#1f4a58'); g.globalAlpha = 0.3; d.r(x0, y + 16, x1 - x0, H - y, '#133542'); g.globalAlpha = 0.35; d.r(x0, y + 34, x1 - x0, H - y, '#0a1e28');
  for (let q = Math.floor((x0 + cx) / 46) * 46 - cx; q < x1; q += 46) for (let k = 0; k < 26; k += 2) { const sx = Math.round(q + 20 - k * 0.7 + Math.sin(G.t * 0.02 + (q + cx)) * 3), a = Math.max(x0, sx), b = Math.min(x1, sx + 9); if (b > a) { g.globalAlpha = 0.1 * (1 - k / 26); d.r(a, y + 4 + k, b - a, 2, '#c0f4f8'); } } // light, a little way down
  g.globalAlpha = 1;
  for (let x = x0; x < x1; x += 4) { const u = wave(x + cx), n = Math.min(4, x1 - x); d.r(x, y + 1 + u, n, 1, '#b8f0f4'); d.r(x, y + 2 + u, n, 1, '#4a92a2'); if ((x + cx + Math.floor(G.t / 14) * 4) % 28 < 8) d.r(x, y + 4 + u, n, 1, '#2f6e7e'); }
  for (const [ex, s] of [[z.x0 - cx, 1], [z.x1 - cx, -1]]) if (ex > -8 && ex < W + 8) { const f = 3 + (Math.floor(G.t / 16) % 2); d.r(s > 0 ? ex : ex - f, y, f, 2, '#d8f8fa'); } // a lip of foam against the walls
  // letters adrift, going nowhere
  for (let c = Math.floor(z.x0 / TILE); c * TILE < z.x1 - 12; c++) if ((c * 13) % 5 < 2) {
    const wx = c * TILE + 6 + Math.sin(G.t * 0.012 + c) * 5, x = Math.round(wx - cx), yy = y - 1 + Math.round(Math.sin(G.t * 0.045 + c * 2) * 1.2), k = c % 3;
    if (x < -14 || x > W || (z.vents || []).some((v) => Math.abs(v - c * TILE - 10) < 24)) continue; // (none over a vent)
    d.r(x - 1, yy - 1, 11, 5, '#140c1c'); d.r(x, yy, 9, 3, ['#ece6d6', '#cfc8ba', '#e2d2ac'][k]); d.line(x, yy, x + 4, yy + 1, '#9a9284'); d.line(x + 4, yy + 1, x + 8, yy, '#9a9284'); if (k === 1) d.r(x + 6, yy, 2, 1, '#c8483e'); d.r(x, yy + 3, 9, 1, '#4a92a2');
  }
}

/* ---------------- the walls ---------------- */
const MAIL_RACKS = ['A-C', 'D-F', 'G-J', 'K-M', 'N-Q', 'R-T', 'U-Z'];
function mailBrick() {
  return mailPic('brick', 128, 64, (d) => {
    d.r(0, 0, 128, 64, '#1b2630');
    for (let r = 0; r < 8; r++) for (let q = -1; q < 8; q++) { const x = q * 16 + (r % 2 ? 8 : 0), k = ((q + 8) % 8) * 5 + r * 7, c = k % 11 === 0 ? '#2a3d49' : k % 7 === 0 ? '#1f2c36' : '#23323d'; d.r(x, r * 8, 15, 7, c); d.r(x, r * 8, 15, 1, k % 7 === 0 ? '#253541' : '#2b3f4b'); if (r % 2 && q === 7) { d.r(-8, r * 8, 15, 7, c); } }
  });
}
/** A rack of pigeonholes, some full, some emptied by the water; i: its letters. */
function mailRack(i) {
  return mailPic('rack' + i, 80, 66, (d) => {
    const n = MAIL_RACKS[i % MAIL_RACKS.length];
    d.r(4, 14, 72, 46, '#37505c'); d.r(4, 14, 72, 1, '#5c7e8a'); d.r(4, 14, 1, 46, '#4a6a76'); d.r(75, 14, 1, 46, '#243742');
    for (let r = 0; r < 4; r++) for (let q = 0; q < 6; q++) {
      const x = 6 + q * 12 - (q > 5 ? 1 : 0), y = 16 + r * 11, k = (q * 7 + r * 5 + i * 3) % 7; d.r(x, y, 10, 9, '#14202a'); d.r(x, y + 9, 10, 1, '#4a6a76');
      for (let s = 0; s < (k < 5 ? k : 0); s++) d.r(x + 1 + ((s * 3 + r) % 3), y + 7 - s * 2, 7, 1, s % 2 ? '#93a4a6' : '#74868a');
      if (k === 5) { d.line(x + 2, y + 8, x + 6, y + 2, '#93a4a6'); d.line(x + 3, y + 8, x + 7, y + 2, '#74868a'); }
    }
    d.r(8, 60, 3, 6, '#2c4350'); d.r(69, 60, 3, 6, '#2c4350');
    for (const [q, len] of [[18, 5], [43, 6], [60, 4]]) d.r(q, 60, 1, len, '#2f5260'); // it is still dripping
    const w = textWidth(n) + 8, x = 40 - (w >> 1); d.r(x, 1, w, 11, '#0f1820'); d.r(x + 1, 2, w - 2, 9, '#8a8f80'); d.r(x + 1, 2, w - 2, 1, '#b4b8a4'); d.r(x + 4, 12, 1, 2, '#5c7e8a'); d.r(x + w - 5, 12, 1, 2, '#5c7e8a');
    drawText(d.g, n, x + 4, 4, '#1c2a32');
  });
}
/** A length of belt hung from the ceiling, with what was on it when it stopped. */
function mailBelt(i) {
  return mailPic('belt' + i, 100, 60, (d) => {
    for (const x of [10, 86]) { d.r(x, 0, 2, 44, '#2c4350'); d.r(x, 0, 1, 44, '#405e6a'); }
    d.r(2, 42, 96, 3, '#3a525e'); d.r(2, 42, 96, 1, '#5c7e8a'); d.r(2, 45, 96, 4, '#1a2830'); d.r(2, 49, 96, 1, '#2c4350');
    for (let x = 6; x < 96; x += 9) { d.disk(x, 47, 2, '#4a6a76'); d.p(x, 47, '#1a2830'); }
    const box = (x, w, h, c, l) => { d.r(x, 42 - h, w, h, c); d.r(x, 42 - h, w, 1, l); d.r(x + (w >> 1) - 1, 42 - h, 2, h, l); d.r(x + w - 1, 42 - h, 1, h, '#3a3630'); };
    if (i === 0) { box(18, 16, 12, '#5e584a', '#7c7462'); box(37, 10, 8, '#54604e', '#6e7a64'); d.r(56, 38, 12, 4, '#74868a'); d.r(57, 36, 10, 2, '#93a4a6'); }
    else { box(50, 20, 15, '#5e584a', '#7c7462'); box(54, 11, 7, '#54604e', '#6e7a64'); d.r(54, 20, 11, 7, '#54604e'); d.r(54, 20, 11, 1, '#6e7a64'); d.r(22, 39, 12, 3, '#74868a'); for (let q = 0; q < 6; q++) d.r(92 + (q >> 1), 49 + q, 3, 2, '#3a525e'); }
  });
}
/** All of it, behind a room of the mailroom. x, y: the room's left edge and floor on screen. */
function drawMailWall(g, dc, x, y, x0, x1, top) {
  const d = painter(g), brick = mailBrick(), sorting = dc.w > 600;
  g.save(); g.beginPath(); g.rect(x0, Math.max(0, top), x1 - x0, Math.min(H, y) - Math.max(0, top)); g.clip();
  for (let q = Math.floor((x0 - x) / 128) * 128; x + q < x1; q += 128) for (let k = y - 64; k > top - 64; k -= 64) if (k < H && k > -64) g.drawImage(brick, x + q, k);
  // the ceiling's pipes, and a post every so often
  for (const [k, h, a, b, c] of [[9, 6, '#3f5a66', '#6a8a94', '#22323c'], [18, 3, '#4a4038', '#6e6052', '#2a2420']]) { d.r(x0, top + k - 1, x1 - x0, h + 2, '#111920'); d.r(x0, top + k, x1 - x0, h, a); d.r(x0, top + k, x1 - x0, 1, b); d.r(x0, top + k + h - 1, x1 - x0, 1, c); }
  for (let q = Math.floor((x0 - x) / 208) * 208; x + q < x1; q += 208) {
    const px = x + q; if (q < 0) continue;
    for (const s of [52, 156]) { d.r(px + s, top + 6, 5, 17, '#111920'); d.r(px + s + 1, top + 5, 3, 17, '#54727e'); }
    if (sorting) {
      const i = Math.round(q / 208), over = i === 2; // (that one stands clear of the shelf over the second water, which has to be easy to see)
      if (q + 104 < dc.w) g.drawImage(mailRack(i), px + (over ? 122 : 20), y - 108);
      if (q + 210 < dc.w && !over) g.drawImage(mailBelt(i % 2), px + 108, y - 124);
    }
    if (q > 0) { d.r(px - 1, top, 12, y - top, '#141d25'); d.r(px, top, 10, y - top, '#2c3f4b'); d.r(px, top, 2, y - top, '#3e5764'); d.r(px + 8, top, 2, y - top, '#1e2c36'); for (let k = y - 40; k > top; k -= 36) { d.r(px + 4, k, 2, 2, '#54727e'); } }
  }
  // tiles up to the rail, and how high the water has been
  d.r(x0, y - 31, x1 - x0, 31, '#1d2d37'); for (let k = 28; k > 4; k -= 9) d.r(x0, y - k, x1 - x0, 1, '#16222b'); for (let q = Math.floor((x0 - x) / 9) * 9; x + q < x1; q += 9) d.r(x + q, y - 28, 1, 24, '#16222b');
  d.r(x0, y - 31, x1 - x0, 2, '#4a6874'); d.r(x0, y - 29, x1 - x0, 1, '#111920');
  g.globalAlpha = 0.45; for (let q = Math.floor(x0 / 3) * 3; q < x1; q += 3) { const u = Math.round(Math.sin((q - x) * 0.05) * 1.5 + Math.sin((q - x) * 0.13)); d.r(q, y - 14 + u, 3, 14 - u, '#0e2630'); d.r(q, y - 15 + u, 3, 1, '#4f8088'); } g.globalAlpha = 1;
  d.r(x0, y - 4, x1 - x0, 4, '#101a21');
  g.restore();
}
