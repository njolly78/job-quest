/* ==========================================================================
 * 59-slots.js — the mail slots of Basement 3 and the glass tube they all empty into (LEVEL-PLANS.md, "Mail slots").
 *
 * Walk or jump past a slot and a fan of pages flies out of the hero's stack into it: no button and no stopping, so it
 * works in the chase. It pays nothing. A roll of paper then runs up the tube, past the hero and out through the ceiling.
 * Every slot has another company's name on it, and there is one tube.
 *
 * A drawn map (41-maps.js) asks for them with
 *   slots: [{ c, k, name, off?, last? }]  a column, and the height of the floor or shelf under it. off: off the way up, a
 *          detour. last: it takes the one crumpled page that is really the hero's
 *   tube:  [[c, k], ...]  the corners of the tube, in the order the paper goes
 * The challenge { type: 'allslots' } is to post at every one. G.run.slots counts them.
 * ======================================================================== */

const SLOT_REACH = 15, SLOT_TALL = 44;     // px to each side, and up: the hero passes this close and it takes the pages
const SLOT_FAN = 6, SLOT_FLY = 15;         // pages in a fan, frames each is in the air
const TUBE_SPEED = 6;                      // px a frame: faster than anybody climbs, so the pages overtake the hero
const STACK_FROM = 24, STACK_PAGES = 16, STACK_GAP = 4; // the printer hands over the stack: frames after it's beaten, copies, frames between them
const BRANCH_UP = 38;                      // a slot's own pipe leaves this far over its floor, clear of the hero's head

/** A map's slots and tube in px (mapGeo). */
function mapSlots(map) {
  const tube = (map.tube || []).map(([c, k]) => ({ x: c * TILE + 8, y: surfY(k) }));
  const slots = (map.slots || []).map((s) => {
    const x = s.c * TILE + 8, y = surfY(s.k), top = y - BRANCH_UP;
    // its pipe: up, then along to an upright of the tube; or straight up to a level stretch of it, if one is overhead
    let best = null;
    for (let i = 0; i + 1 < tube.length; i++) {
      const a = tube[i], b = tube[i + 1];
      if (a.x === b.x) { if (top <= Math.max(a.y, b.y) && top >= Math.min(a.y, b.y)) { const d = Math.abs(a.x - x); if (!best || d < best.d) best = { d, i, pts: [{ x, y: top }, { x: a.x, y: top }] }; } }
      else if (a.y < y && x >= Math.min(a.x, b.x) && x <= Math.max(a.x, b.x)) { const d = y - a.y; if (!best || d < best.d) best = { d, i, pts: [{ x, y: a.y }] }; }
    }
    return { x, y, name: s.name, off: !!s.off, last: !!s.last, seg: best ? best.i : -1, pipe: best ? [{ x, y: y - 26 }, ...best.pts] : [] };
  });
  return { slots, tube };
}
/** Is a hero whose middle is at hx and feet at `feet` close enough? (also the map's own check, checkMapGeo) */
function slotTakes(s, hx, feet) { return Math.abs(hx - s.x) < SLOT_REACH && feet <= s.y + 4 && feet > s.y - SLOT_TALL; }

function updateSlots(entry) {
  const geo = entry.geo, rt = entry.rt, h = G.hero;
  if (rt.pages) rt.pages = rt.pages.filter((p) => ++p.t < p.len || (p.done && p.done(), false));
  if (!geo.slots) return;
  const hx = h.x + h.w / 2;
  if (h.dead === 0) geo.slots.forEach((s, i) => {
    if (rt.posted.has(i) || !slotTakes(s, hx, h.y + h.h)) return;
    rt.posted.add(i); s.took = G.t; if (G.run) G.run.slots = rt.posted.size;
    const n = s.last ? 1 : SLOT_FAN;
    Sound.sfx('fwip');
    for (let q = 0; q < n; q++) flyPage(rt, { x: hx, y: h.y + 6, to: { x: s.x, y: s.y - 19 }, wait: q * 2, len: s.last ? 34 : SLOT_FLY, arc: s.last ? 16 : 8 + (q % 3) * 6, ball: s.last,
      done: q < n - 1 ? null : () => { s.t = G.t; Sound.sfx('tube'); rt.rolls.push({ i, d: 0, ball: s.last }); } });
  });
  for (const r of rt.rolls) r.d += TUBE_SPEED;
  rt.rolls = rt.rolls.filter((r) => rollAt(geo, r));
}
/** A page in the air, from a place to a place, or to wherever the hero is (to: null). */
function flyPage(rt, p) { (rt.pages = rt.pages || []).push(Object.assign({ t: -(p.wait || 0) }, p)); }

/** The printer is beaten: the hero's own page comes out, crumpled, and then the copies, into their arms (59-printer.js). */
function handOverStack(entry, w) {
  if (!entry.geo.slots) return;
  const from = { x: w.x, y: w.y - w.h };
  flyPage(entry.rt, { ...from, to: null, wait: STACK_FROM, len: 44, arc: 46, ball: true, done: () => Sound.sfx('envelope') });
  for (let i = 0; i < STACK_PAGES; i++) flyPage(entry.rt, { ...from, to: null, wait: STACK_FROM + 40 + i * STACK_GAP, len: 20, arc: 14 + (i % 4) * 7, done: i % 4 ? null : () => Sound.sfx('fwip') });
}

/** Where a roll of paper is, d px along its slot's pipe and then the tube: { x, y, dx, dy } (dx, dy: which way), or null once it is out of the top. */
function rollAt(geo, r) {
  const s = geo.slots[r.i], pts = s.pipe.concat(geo.tube.slice(s.seg + 1));
  let d = r.d;
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1], n = Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
    if (d <= n) { const dx = Math.sign(b.x - a.x), dy = Math.sign(b.y - a.y); return { x: a.x + dx * d, y: a.y + dy * d, dx, dy }; }
    d -= n;
  }
  return null;
}

/* ---------------- drawing ---------------- */
/** A straight run of glass pipe, w px wide, with a brass collar every 4 tiles. */
function pipeRun(d, x0, y0, x1, y1, w) {
  const v = x0 === x1, a = Math.round(Math.min(v ? y0 : x0, v ? y1 : x1)), n = Math.round(Math.abs(v ? y1 - y0 : x1 - x0)), m = Math.round(v ? x0 : y0) - (w >> 1);
  const r = (off, thick, col, from, len) => (v ? d.r(m + off, a + from, thick, len, col) : d.r(a + from, m + off, len, thick, col));
  // glass: what is behind it shows through; a broken line of light down one side (the mailroom's end of it: 59-mailroom-art.js)
  r(0, 1, '#141826', 0, n); r(w - 1, 1, '#141826', 0, n);
  d.g.globalAlpha *= 0.5; r(1, w - 2, '#5f8698', 0, n); r(w - 1 - Math.ceil(w / 3), Math.ceil(w / 3), '#24404e', 0, n); d.g.globalAlpha /= 0.5;
  for (let q = 0; q < n; q += 26) { r(w > 7 ? 2 : 1, 1, '#cfeaf2', q, Math.min(21, n - q)); if (w > 7) r(w - 3, 1, '#7fa6b4', q, Math.min(9, n - q)); }
  for (let q = 20; q < n - 4; q += 64) { r(-1, w + 2, '#140c1c', q, 6); r(0, w, '#b0843a', q + 1, 4); r(1, 2, '#ffe6a0', q + 1, 4); r(w - 2, 2, '#6e5024', q + 1, 4); }
}
/** Behind the shelves: the tube, the slots' own pipes, and the rolls of paper going up. */
function drawTube(g, entry, cx, cy) {
  const geo = entry.geo;
  if (!geo.slots) return;
  const d = painter(g), seen = (a, b) => Math.max(a.x, b.x) - cx > -12 && Math.min(a.x, b.x) - cx < W + 12 && Math.max(a.y, b.y) - cy > -12 && Math.min(a.y, b.y) - cy < H + 12;
  const run = (pts, w) => { for (let i = 0; i + 1 < pts.length; i++) if (seen(pts[i], pts[i + 1])) pipeRun(d, pts[i].x - cx, pts[i].y - cy, pts[i + 1].x - cx, pts[i + 1].y - cy, w); };
  for (const s of geo.slots) run(s.pipe, 6);
  run(geo.tube, 9);
  const joint = (p, w) => { const x = Math.round(p.x - cx), y = Math.round(p.y - cy); if (x < -12 || x > W + 12 || y < -12 || y > H + 12) return; d.r(x - w, y - w, w * 2 + 1, w * 2 + 1, '#141826'); d.r(x - w + 1, y - w + 1, w * 2 - 1, w * 2 - 1, '#8a6a34'); d.r(x - w + 1, y - w + 1, w * 2 - 1, 1, '#c8a050'); };
  for (const s of geo.slots) for (const p of s.pipe.slice(1)) joint(p, 4);
  for (const p of geo.tube) joint(p, 6);
  for (const r of entry.rt.rolls) {
    const p = rollAt(geo, r);
    if (!p) continue;
    const x = Math.round(p.x - cx), y = Math.round(p.y - cy);
    if (x < -20 || x > W + 20 || y < -20 || y > H + 20) continue;
    for (let q = 1; q < 4; q++) { g.globalAlpha = 0.34 - q * 0.09; d.r(x - 2 - p.dx * q * 7, y - 2 - p.dy * q * 7, p.dx ? 7 : 4, p.dx ? 4 : 7, '#fff6d8'); }
    g.globalAlpha = 1;
    if (r.ball) d.disk(x, y, 3, '#c8b898'); else if (p.dy) { d.r(x - 2, y - 5, 5, 11, '#ffffff'); d.r(x - 2, y - 1, 5, 1, '#c8a04a'); } else { d.r(x - 5, y - 2, 11, 5, '#ffffff'); d.r(x - 1, y - 2, 1, 5, '#c8a04a'); }
  }
}
/** In front of the shelves: each slot's brass plate and its company's name. It is lit until it has been fed (and the pages are in). */
function drawSlots(g, entry, cx, cy) {
  const geo = entry.geo, rt = entry.rt;
  if (!geo.slots) return;
  const d = painter(g);
  geo.slots.forEach((s, i) => {
    const x = Math.round(s.x - cx), y = Math.round(s.y - cy);
    if (x < -50 || x > W + 50 || y < -10 || y > H + 50) return;
    const fed = rt.posted.has(i) && !(s.took != null && G.t >= s.took && G.t - s.took < 46), just = s.t != null && G.t - s.t < 12, L = s.name.split('\n'), w = Math.max(...L.map((q) => textWidth(q))) + 6, n = L.length * 7;
    d.r(x - 11, y - 27, 22, 17, '#140c1c'); d.r(x - 10, y - 26, 20, 15, fed ? '#6a5430' : '#b08a44'); d.r(x - 10, y - 26, 20, 1, fed ? '#8a7040' : '#e8c878'); d.r(x - 10, y - 12, 20, 1, '#4a3818');
    d.r(x - 7, y - 21, 14, 4, '#140c1c'); d.r(x - 7, y - 22 + (just ? -2 : 0), 14, 2, fed ? '#8a7040' : '#e8c878'); // the mouth, and its flap
    d.r(x + 5, y - 15, 3, 2, fed ? '#3a2c18' : G.t % 50 < 34 ? '#ffd060' : '#a87830');
    d.r(x - (w >> 1), y - 31 - n, w, n + 2, '#140c1c'); d.r(x - (w >> 1) + 1, y - 30 - n, w - 2, n, fed ? '#3a3448' : '#e8e2d0');
    L.forEach((q, j) => drawText(g, q, x, y - 29 - n + j * 7, fed ? '#8a84a0' : j ? '#6a5c80' : '#2a2036', { align: 'center' }));
  });
}
/** Over the hero: the pages in the air. */
function drawPages(g, entry, cx, cy) {
  const d = painter(g), h = G.hero;
  for (const p of entry.rt.pages || []) {
    if (p.t < 0) continue;
    const u = p.t / p.len, to = p.to || { x: h.x + h.w / 2, y: h.y + 6 }, x = Math.round(lerp(p.x, to.x, u) - cx), y = Math.round(lerp(p.y, to.y, u) - Math.sin(u * Math.PI) * (p.arc || 0) - cy);
    if (p.ball) { d.disk(x, y, 4, '#140c1c'); d.disk(x, y, 3, '#d8ccb0'); d.p(x - 1, y - 1, '#8a7e68'); d.p(x + 1, y, '#8a7e68'); d.p(x, y + 1, '#fff6e0'); continue; }
    const flat = Math.floor(p.t / 3) % 2; // (it flutters)
    d.r(x - 4, y - 5 + flat * 2, 8, 10 - flat * 4, '#140c1c'); d.r(x - 3, y - 4 + flat * 2, 6, 8 - flat * 4, '#ffffff'); if (!flat) { d.r(x - 2, y - 2, 4, 1, '#9a94a8'); d.r(x - 2, y, 3, 1, '#9a94a8'); }
  }
}
