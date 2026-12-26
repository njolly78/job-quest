/* ==========================================================================
 * 59-lines.js — Level 4, the phone screen (LEVELS-4-8.md). ROUGH, 2026-12-26. A phone rings at the top of an old
 * switchboard. While it rings, the cable trays on its line fill with current: amber and buzzing for RING_WARN frames, then red for
 * RING_LIVE. Every one can be heard coming (DESIGN-RULES 1.2), and one ring in between always leaves time to cross.
 *
 * In a map: '-' a tray on line 1, ':' a tray on line 2 (shelves, both), 'j' the phone on the wall. `ring: { two, hush }`, heights: from
 * `two` up the second line rings as well, half a period later, and the hold music plays; at `hush` it all goes quiet.
 * `arena: [wallL, wallR, floor]`, two columns and a height: a boss's room in a drawn map. With a phone in the map its door
 * stays shut until the hero has picked up.
 * ======================================================================== */

const RING_EVERY = 240, RING_WARN = 54, RING_LIVE = 60; // frames: 4 s from ring to ring, 0.9 s of warning, 1 s of current
const RING_HUSH = 200;  // how long it is quiet before the phone itself starts again
const PHONE_LIFT = 26;  // frames from reaching the phone to having it at your ear

/** A drawn map's own set pieces, added to its geometry (mapGeo, 41-maps.js). */
function mapPieces(geo, map, M) {
  if (map.arena) {
    const [a, b, k] = map.arena;
    geo.arena = { wallL: a, wallR: b, floorY: surfY(k), x0: a * TILE, x1: (b + 1) * TILE };
  }
  if (map.ring) geo.ring = map.ring;
  if (map.guide) geo.guide = map.guide; // (59-guide.js)
  if (map.trunks) geo.trunks = map.trunks;
  for (const k of ['ladder', 'marks', 'frozen']) if (map[k]) geo[k] = map[k]; // (59-ladder.js)
  if (map.org) geo.org = map.org; // (59-orgchart.js)
  if (map.mirage) { // (59-mirage.js)
    geo.mirage = map.mirage.map((m) => Object.assign({}, m)); geo.shades = [];
    for (let k = 2; k <= ROWS; k++) for (let c = 0; c < M.len; c++) if (M.at(c, k) === '=' && M.at(c - 1, k) !== '=') { let n = 1; while (M.at(c + n, k) === '=') n++; let kk = k - 1; while (kk > 0 && M.at(c + (n >> 1), kk) !== '#' && M.at(c + (n >> 1), kk) !== '=') kk--; geo.shades.push({ x0: c * TILE, x1: (c + n) * TILE, y: surfY(kk) }); }
  }
}

function liveTray(c, n, row, line) { return { type: 'live', x0: c * TILE, x1: (c + n) * TILE, y: row * TILE, line }; }

/** Where a line is in its ring: 'off', 'warn' or 'live', and how far into it. */
function lineState(rt, line) {
  const L = rt.lines; if (!L || L.quiet || (line === 2 && !L.two)) return { s: 'off', t: 0 };
  const p = (L.t + (line === 2 ? RING_EVERY / 2 : 0)) % RING_EVERY;
  return p < RING_WARN ? { s: 'warn', t: p } : p < RING_WARN + RING_LIVE ? { s: 'live', t: p - RING_WARN } : { s: 'off', t: p };
}

function updateLines(entry, cleared) {
  const rt = entry.rt, R = entry.geo.ring, h = G.hero;
  const P = rt.phone = rt.phone || rt.props.find((p) => p.type === 'phone') || null;
  if (P && !P.up && !cleared && entry.geo.arena) rt.walls.add(entry.geo.arena.wallL); // (the one door)
  if (!R || h.dead > 0) return;
  const L = rt.lines = rt.lines || { t: RING_EVERY - 90, two: false, quiet: 0 }, high = (WORLD_H - (h.y + h.h)) / TILE;
  if (!L.quiet) {
    L.t++;
    if (!L.two && h.onGround && high >= R.two) { L.two = true; L.t = 0; showMessage('YOUR CALL IS IMPORTANT TO US. PLEASE HOLD.', 210); G.message.loud = true; }
    const p = L.t % RING_EVERY, q = (L.t + RING_EVERY / 2) % RING_EVERY;
    if (p === 0 || p === 24 || (L.two && (q === 0 || q === 24))) Sound.sfx('ring');
    if (h.onGround && high >= R.hush) L.quiet = 1;
  } else if (L.quiet++ > RING_HUSH && P && !P.up && (L.quiet % 130 === 0 || L.quiet % 130 === 24)) Sound.sfx('ring');
  if (!P || P.up) return;
  const near = Math.abs(h.x + h.w / 2 - P.x) < 12 && Math.abs(h.y + h.h - P.y) < 6 && h.onGround;
  P.lift = near ? (P.lift || 0) + 1 : 0;
  if (P.lift >= PHONE_LIFT || cleared) {
    P.up = true; if (!L.quiet) L.quiet = 1;
    if (!cleared) { Sound.sfx('click'); showMessage('"Hi! Is now still a good time?"', 240); }
  }
}

function updateLive(entry, z, hurtBox) {
  const st = lineState(entry.rt, z.line);
  if (!onScreen(z.x0) || Math.abs(z.y - G.cam.y - H / 2) > H) return;
  if (st.s === 'warn' && st.t === 8) Sound.sfx('crackle');
  if (st.s === 'live') {
    if (st.t === 0) Sound.sfx('zap');
    hurtBox({ x: z.x0 + 1, y: z.y - 5, w: z.x1 - z.x0 - 2, h: 5 }, (z.x0 + z.x1) / 2, false, { vx: 0.8, vy: -3.4 });
  }
}

function drawLive(g, entry, z, cx, cy) {
  const d = painter(g), st = lineState(entry.rt, z.line), x = Math.round(z.x0 - cx), y = Math.round(z.y - cy), w = z.x1 - z.x0;
  if (x > W || x + w < 0 || y < -20 || y > H + 20) return;
  const c = st.s === 'live' ? '#ff4a4a' : st.s === 'warn' ? (st.t % 12 < 6 ? '#ffb84a' : '#c8842a') : '#2f3a44';
  d.r(x, y, w, 7, '#141a20'); d.r(x, y, w, 1, '#5a6a76'); d.r(x, y + 6, w, 1, '#5a6a76');
  for (let q = 0; q < w; q += 8) d.r(x + q, y, 1, 7, '#5a6a76'); // the tray's rungs
  d.r(x, y + 2, w, 1, c); d.r(x, y + 4, w, 1, z.line === 2 ? '#3a6a8a' : '#8a5a3a'); if (st.s !== 'off') d.r(x, y + 4, w, 1, c);
  d.r(x - 1, y - 3, 3, 4, '#3a4650'); d.r(x + w - 2, y - 3, 3, 4, '#3a4650'); d.p(x, y - 2, c); d.p(x + w - 1, y - 2, c); // a lamp at each end
  if (st.s === 'live') {
    g.globalAlpha = 0.35; d.r(x, y - 4, w, 4, '#ff6a5a'); g.globalAlpha = 1;
    for (let q = 2; q < w; q += 7) { const k = (q * 13 + G.t * 5) % 11; d.r(x + q, y - 1 - (k % 5), 1, 2 + (k % 3), k % 2 ? '#ffffff' : '#ffd0a0'); }
  } else if (st.s === 'warn') for (let q = 3; q < w; q += 13) if ((q + G.t) % 9 < 3) d.p(x + q, y - 1, '#fff0a0');
}

/** The phone on the wall, beside the door. It shakes while it rings. */
function drawPhone(g, p, x, y) {
  const d = painter(g), L = G.entry && G.entry.rt.lines, on = !p.up && L && (L.quiet ? L.quiet > RING_HUSH && L.quiet % 130 < 44 : L.t % RING_EVERY < 44), j = on && G.t % 4 < 2 ? 1 : 0;
  d.r(x - 7, y - 33, 14, 20, '#1c1420'); d.r(x - 6, y - 32, 12, 18, '#a83a3a'); d.r(x - 6, y - 32, 12, 2, '#d86a5a');
  for (let k = 0; k < 9; k++) d.r(x - 3 + (k % 3) * 3, y - 24 + Math.floor(k / 3) * 3, 2, 2, '#f0e8d8');
  if (!p.up) { d.r(x - 8 + j, y - 36 - j, 16, 5, '#1c1420'); d.r(x - 7 + j, y - 35 - j, 14, 3, '#c84a4a'); }
  else { d.r(x + 5, y - 13, 1, 7, '#1c1420'); d.r(x + 3, y - 8, 4, 8, '#1c1420'); d.r(x + 4, y - 7, 2, 6, '#c84a4a'); }
  if (on) for (const s of [-1, 1]) { d.r(x + s * 12, y - 36, 1, 3, '#ffd060'); d.r(x + s * 15, y - 38, 1, 6, '#ffd060'); }
}

/** The switchboard behind everything: panels of sockets, a lamp here and there, and cords hung between them. */
function drawSwitchWall(g, dc, x, y, x0, x1, top) {
  const d = painter(g), L = G.entry && G.entry.rt.lines, on = L && !L.quiet && L.t % RING_EVERY < RING_WARN && G.t % 12 < 6, t0 = Math.max(-8, top + 10), t1 = Math.min(H + 8, y - 12);
  for (let p = Math.floor((x0 - x) / 112) * 112 + 14; x + p < x1; p += 112) for (let k = Math.ceil((y - t1) / 64) * 64 - 40, n = 0; y - k - 44 > t0 - 60 && n < 8; k += 64, n++) {
    const X = x + p, Y = y - k - 44, v = (p * 7 + k * 3) % 5; if (Y > H || Y + 48 < 0 || X > W || Y < top + 6 || Y + 44 > y - 8) continue;
    d.r(X, Y, 76, 44, '#161d26'); d.r(X, Y, 76, 1, '#33424f'); d.r(X, Y + 43, 76, 1, '#0e131a');
    for (let r = 0; r < 4; r++) for (let q = 0; q < 9; q++) { const lit = (q * 3 + r * 5 + v) % 17 === 0; d.r(X + 5 + q * 8, Y + 6 + r * 9, 3, 3, lit ? (on ? '#ffb84a' : '#5a4426') : '#0b0f15'); d.p(X + 6 + q * 8, Y + 7 + r * 9, '#2c3946'); }
    for (let c = 0; c < 2; c++) { // a cord, from one socket to another
      const a = 9 + ((v * 3 + c * 4) % 4) * 16, b = a + 24 + ((v + c) % 2) * 16, h0 = 9 + ((v + c) % 3) * 9; let py = 0;
      for (let q = 0; q <= b - a; q += 2) { const u = q / (b - a), yy = Math.round(h0 + 22 * 4 * u * (1 - u) * 0.6); d.r(X + a + q, Y + yy, 2, Math.max(1, Math.abs(yy - py) && q ? 2 : 1), c ? '#5a3434' : '#2f4a5a'); py = yy; }
    }
  }
}

/** A list pinned to the wall. */
function drawPinned(g, x, y) {
  const d = painter(g);
  d.r(x - 8, y - 34, 17, 23, '#0e131a'); d.r(x - 7, y - 34, 15, 21, '#e8e2d0'); d.r(x - 1, y - 35, 2, 2, '#c84a4a');
  for (let k = 0; k < 5; k++) { d.r(x - 5, y - 30 + k * 3, k === 4 ? 4 : 6, 1, '#4a4454'); if (k < 4) d.r(x + 3, y - 30 + k * 3, 3, 1, '#a83a3a'); }
}
