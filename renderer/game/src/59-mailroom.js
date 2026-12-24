/* ==========================================================================
 * 59-mailroom.js — Basement 2, the flooded mailroom (LEVEL-PLANS.md, "Level 3"). The tube, the clerk's desk, the gas, the
 * crates, the water and the walls are drawn in 59-mailroom-art.js.
 *
 * A drawn map (41-maps.js) asks for its parts with
 *   flood: k        water in every open column lower than this height, its surface just under it. Going under costs a heart
 *   K (letter)      a mail crate afloat: a lily pad (56-hazards.js) that takes longer to go down
 *   V               a gas vent, on the floor or under the water: a geyser
 *   %               a burst pipe on the ceiling, its water coming straight down (two side by side: one wide one)
 *   "               a sprinkler on the ceiling
 *   Z               an Auto-Reject Bot at work, its back to the hero until it is hit or passed
 *   A, hunt: [c0, c1]  where the Ghosting Ghost waits, and the stretch it keeps to
 *   mail: { c, k, to }  the end of the mail tube: the hero's pages drop out of it, get stamped and float off as far as `to`
 *   shade: [c0, c1]  where the ghost goes ahead of the hero, unseen but for the lights it puts out
 *   runoff: [c0, c1] steps with water running down them
 * ======================================================================== */

const CRATE_HOLD = 26, CRATE_SINK = 0.25; // frames it bears the hero, then px a frame: about two seconds before the hero is wet
const POUR_PUSH = 2.5;                   // px a frame it brings a flier down at
const FLOOD_DEEP = 18;                   // px the feet can be under before it counts as a fall
const MAIL_EVERY = 58, MAIL_FALL = 1.15, MAIL_DRIFT = 0.3;
const SHADE_STEP = 112, SHADE_NEAR = 92, SHADE_SPEED = 1.7, SHADE_UP = 92, SHADE_DARK = 46; // px between its stops, how near the hero is when it leaves one, px a frame, px over the floor, and how far each way the lights are out
const SPRAY_AT = 100;                    // frames in: the sprinklers have coughed, and come on

/** The parts of a map that aren't letters, once its floor is known (mapGeo). */
function mapMailroom(geo, map, len) {
  const H = geo.heights;
  if (map.flood) {
    const y = surfY(map.flood) + 5;
    for (let c = 0; c < len; c++) if (H[c] < map.flood) { let n = 1; while (c + n < len && H[c + n] < map.flood) n++; geo.hazards.push({ type: 'flood', x0: c * TILE, x1: (c + n) * TILE, y }); c += n; }
    for (const z of geo.hazards) if (z.type === 'geyser' && z.wet) { z.y = y + 2; for (const w of geo.hazards) if (w.type === 'flood' && z.x > w.x0 && z.x < w.x1) (w.vents = w.vents || []).push(z.x); }
    if (map.mail) geo.mail = { x: map.mail.c * TILE + 8, y: surfY(map.mail.k), top: surfY(map.mail.top), wet: y, x1: map.mail.to * TILE };
    const clerk = geo.enemies.find((e) => e.busy); if (clerk && geo.mail) geo.mail.desk = { x: clerk.x, y: clerk.ground };
  }
  // (what a burst pipe comes down on: a crate, the water, or the floor)
  for (const z of geo.hazards) if (z.type === 'pour') {
    const pad = geo.hazards.find((q) => q.type === 'lily' && q.x < z.x1 && q.x + q.w > z.x0), wet = geo.hazards.find((q) => q.type === 'flood' && z.x0 >= q.x0 && z.x1 <= q.x1);
    z.foot = pad ? pad.y : wet ? wet.y : z.foot;
  }
  if (map.shade) geo.shade = { x0: map.shade[0] * TILE, x1: map.shade[1] * TILE };
  if (map.runoff) geo.runoff = map.runoff;
  for (const d of geo.decos) if (d.type === 'sprinkler') { const c = Math.floor(d.x / TILE); d.len = (map.flood && H[c] < map.flood ? surfY(map.flood) + 5 : surfY(H[c])) - d.y; }
}
const floodAt = (x, geo) => { for (const z of geo.hazards || []) if (z.type === 'flood' && x > z.x0 && x < z.x1) return z; return null; };
/* A burst pipe: no gliding, wind or second jump through falling water, till the feet are down again. It hurts nobody, and a
 * plain jump goes through it as if it weren't there. It stands over the first crate of each wide water, because the wizard
 * could fly all of Level 3 without touching a crate (DESIGN-RULES 6.10: a class's own moves are a shortcut, not a way out). */
function underPour(z, h) {
  if (h.onGround || h.onMover || h.x + h.w < z.x0 || h.x > z.x1 || h.y + h.h < z.y || h.y > z.foot) return;
  const flew = h.gliding || h.windT > 0 || h.flipT > 0;
  if (G.t % 3 === 0) G.particles.push({ x: h.x + Math.random() * h.w, y: h.y, vx: (Math.random() - 0.5) * 2, vy: -1, life: 14, max: 14, c: '#c0ecf4', s: 1, g: 0.12 });
  h.soaked = true; h.airJumps = 0;
  if (!flew) return;
  h.windT = 0; h.flipT = 0; h.gliding = false; h.vy = Math.max(h.vy, POUR_PUSH);
  floatText(h.x + h.w / 2, h.y - 10, 'SOAKED', '#b4e4f0'); Sound.sfx('blub');
}
/** The hero has gone under. */
function wentUnder(h) {
  if (!G.entry || !G.entry.geo.map || h.dead > 0) return false;
  const z = floodAt(h.x + h.w / 2, G.entry.geo);
  if (!z || h.y + h.h < z.y + FLOOD_DEEP) return false;
  for (let i = 0; i < 12; i++) G.particles.push({ x: h.x + h.w / 2 + (Math.random() - 0.5) * 14, y: z.y, vx: (Math.random() - 0.5) * 2, vy: -1.5 - Math.random() * 2, life: 30, max: 30, c: i % 3 ? '#8fd0d8' : '#e0f8ff', s: 2, g: 0.14 });
  Sound.sfx('blub');
  return true;
}

function updateMailroom(entry, cleared) {
  const geo = entry.geo, rt = entry.rt, h = G.hero, hx = h.x + h.w / 2;
  if (!geo.map) return;
  if (rt.ticks) rt.ticks = rt.ticks.filter((q) => ++q.t < 420);
  if (!geo.mail && !geo.shade) return;
  rt.inT = (rt.inT || 0) + 1;
  if (rt.inT === SPRAY_AT) Sound.sfx('hiss');
  const S = geo.checkpoints.find((p) => p.kind === 'start');
  if (rt.inT < 540 && rt.inT % 9 === 0 && S) puff(S.x - 22, S.y - 6 - Math.random() * 20, 1, '#4a4454', 1, 0.7); // the smoke has come up the stairs too
  // the pale shape at the frosted window: there as the hero comes by, then gone
  for (const w of geo.decos) if (w.type === 'frostWindow') { if (w.seen == null && Math.abs(hx - w.x) < 74 && Math.abs(h.y - w.y) < 80) w.seen = G.t; }
  // the hero's pages: out of the tube, stamped, and away
  const M = geo.mail;
  if (M && Math.abs(hx - M.x) < 420) {
    const clerk = rt.enemies.find((e) => e.def && e.def.busy && !e.dead && !e.woken), drop = (M.wet - M.y) / MAIL_FALL;
    rt.mail = rt.mail || [];
    if (rt.inT % MAIL_EVERY === 0) rt.mail.push({ t: 0, no: false });
    for (const p of rt.mail) { p.t++; if (clerk && p.t === Math.round(drop) - 6) { clerk.stampT = 16; } if (clerk && p.t === Math.round(drop)) { p.no = true; if (onScreen(M.x)) Sound.sfx('stamp'); } }
    if (clerk && clerk.stampT > 0) clerk.stampT--;
    rt.mail = rt.mail.filter((p) => M.x + Math.max(0, p.t - drop) * MAIL_DRIFT < M.x1);
  }
  // the shape that goes ahead. It hangs under a light, a blank shape with no face (that waits for the fight), and leaves for the next when the hero comes near:
  // it goes at its own pace and height. It kept 92 px ahead and at the hero's own height, so it copied every step and jump
  // and looked like a foe that couldn't be hit (user 2026-12-24: "It just appeared menacingly and mirrored my movements")
  if (geo.shade) {
    const Z = geo.shade, W0 = rt.shade = rt.shade || { x: Z.x0, a: 0 }, gone = cleared || (rt.boss && rt.boss.state !== 'hidden');
    if (hx < Z.x0 - 160 && W0.x > Z.x0) { W0.x = Z.x0; W0.to = null; W0.a = 0; } // (after a death: from the start again)
    const on = !gone && hx > Z.x0 - 130 && W0.x < Z.x1 - 4;
    if (on && W0.to == null && (W0.x - hx < SHADE_NEAR || G.projectiles.some((p) => p.friendly && !p.dead && Math.abs(p.x - W0.x) < 30))) W0.to = Math.min(Z.x1, W0.x + SHADE_STEP);
    if (on && W0.to != null) { W0.x = Math.min(W0.to, W0.x + SHADE_SPEED * (W0.x - hx < 50 ? 1.7 : 1)); if (W0.x >= W0.to) W0.to = null; }
    W0.a = clamp(W0.a + (on ? 0.03 : -0.02), 0, 1);
  }
}
/** Is the strip light at x out? (the shape is passing under it; at the edges it flickers) */
function lightOut(x) {
  const Z = G.entry && G.entry.rt.shade;
  if (!Z || Z.a < 0.3) return false;
  const d = Math.abs(x - Z.x);
  return d < SHADE_DARK || (d < SHADE_DARK + 26 && G.t % 9 < 5);
}
/** The ghost has seen you: two ticks, left hanging where it was. */
function leaveTicks(b) {
  const e = G.entry;
  if (e && e.geo.map) (e.rt.ticks = e.rt.ticks || []).push({ x: b.x + b.w / 2, y: b.y - 14, t: 0 }); // (over where it was: it goes with its face in the hero's)
}

/* ---------------- drawing (the rest: 59-mailroom-art.js) ---------------- */
/** Behind the floor: the tube's end, the water on the steps, and the dark that goes ahead. */
function drawMailBack(g, entry, cx, cy) {
  const geo = entry.geo, rt = entry.rt, d = painter(g), M = geo.mail;
  if (M && Math.abs(M.x - cx - W / 2) < W) { drawTubeEnd(g, M, rt, cx, cy); drawClerkDesk(g, entry, cx, cy); }
  if (geo.runoff && (rt.inT || 0) > SPRAY_AT + 60) for (let c = geo.runoff[0]; c < geo.runoff[1]; c++) {
    const a = geo.heights[c], b = geo.heights[c + 1], x = Math.round((c + 1) * TILE - cx), y0 = Math.round(surfY(a) - cy), y1 = Math.round(surfY(b) - cy);
    if (x < -20 || x > W + 20 || b >= a) continue;
    g.globalAlpha = 0.75; d.r(x, y0 - 1, 3, y1 - y0 + 1, '#4a90a0'); for (let q = (G.t * 2) % 7; q < y1 - y0; q += 7) d.r(x, y0 + q, 2, 3, '#c0f0f4'); d.r(x - 14, y0 - 1, 15, 1, '#8fd0d8'); d.r(x, y1 - 1, 12, 1, '#8fd0d8'); g.globalAlpha = 1;
  }
  const S = rt.shade;
  if (S && S.a > 0.02) {
    const x = Math.round(S.x - cx), top = 0;
    for (let q = -SHADE_DARK - 20; q < SHADE_DARK + 20; q += 4) { const u = 1 - Math.abs(q) / (SHADE_DARK + 20); g.globalAlpha = S.a * Math.min(0.55, u * 0.9); d.r(x + q, top, 4, H, '#05040a'); }
    g.globalAlpha = S.a * 0.13; g.drawImage(Spr.bigGhost[Math.floor(G.t / 14) % 2].fr, x - 16, Math.round(surfY(geo.heights[Math.floor(geo.shade.x0 / TILE)]) - SHADE_UP - cy + Math.sin(G.t * 0.03) * 6)); g.globalAlpha = 1;
  }
}
/** Over the crates and the water: the hero's pages, and the ghost's ticks. */
function drawMailFront(g, entry, cx, cy) {
  const M = entry.geo.mail, d = painter(g);
  if (M) for (const p of entry.rt.mail || []) {
    const drop = (M.wet - M.y) / MAIL_FALL, fall = p.t < drop, x = Math.round(M.x + (fall ? Math.sin(p.t * 0.12) * 4 : (p.t - drop) * MAIL_DRIFT) - cx), y = Math.round((fall ? M.y + p.t * MAIL_FALL : M.wet + 1 + Math.sin(G.t * 0.045 + p.t) * 0.8) - cy);
    if (x < -10 || x > W + 10) continue;
    g.globalAlpha = clamp((M.x1 - cx - x) / 14, 0, 1); drawPageBit(d, x, y, !fall, p.no, Math.floor(p.t / 13) % 4); g.globalAlpha = 1;
  }
  for (const q of entry.rt.ticks || []) {
    const x = Math.round(q.x - cx) - 8, y = Math.round(q.y - cy - Math.min(8, q.t * 0.1)), n = q.t < 16 ? 1 : 2, c = q.t < 40 ? '#b4b4c8' : '#5ab4ff'; // sent, delivered, read
    if (x < -20 || x > W + 20) continue;
    g.globalAlpha = clamp((420 - q.t) / 90, 0, 1);
    for (const [grow, col] of [[1, '#140c1c'], [0, c]]) for (let k = 0; k < n; k++) for (const [px, py] of [[0, 4], [1, 5], [2, 6], [3, 5], [4, 4], [5, 3], [6, 2], [7, 1], [8, 0]]) d.r(x + k * 5 + px - grow, y + py - grow, 2 + grow * 2, 2 + grow * 2, col);
    g.globalAlpha = 1;
  }
}
/** The window by the landing: frosted glass, lit from behind. */
function drawFrostWindow(g, dc, x, y) {
  const d = painter(g), wy = y - 52, t = dc.seen == null ? -1 : G.t - dc.seen;
  d.r(x - 19, wy, 38, 34, '#140c1c'); d.r(x - 18, wy + 1, 36, 32, '#5c6c78'); d.r(x - 15, wy + 4, 30, 26, '#93aab4');
  if (t >= 0 && t < 96) { // somebody's there: it looks, then slides away
    const a = t < 20 ? t / 20 : t > 70 ? (96 - t) / 26 : 1, sx = x + (t > 60 ? (t - 60) * 0.5 : 0);
    g.save(); g.beginPath(); g.rect(x - 15, wy + 4, 30, 26); g.clip(); g.globalAlpha = 0.75 * a; d.disk(sx, wy + 15, 8, '#eef6ff'); d.r(sx - 8, wy + 15, 17, 16, '#eef6ff'); g.globalAlpha = a; d.r(sx - 4, wy + 13, 2, 4, '#38465a'); d.r(sx + 2, wy + 13, 2, 4, '#38465a'); g.restore(); g.globalAlpha = 1;
  }
  for (let q = 0; q < 26; q += 3) d.r(x - 15, wy + 4 + q, 30, 1, '#a9bec6'); d.r(x - 1, wy + 4, 2, 26, '#5c6c78');
}
function drawSprinkler(g, dc, x, y) {
  const d = painter(g), t = G.entry && G.entry.rt.inT || 0;
  d.r(x - 1, y, 3, 3, '#7a768c'); d.r(x - 3, y + 3, 7, 1, '#a8a4b8');
  if (t < 50 || (t < SPRAY_AT && t % 17 > 4)) return;
  const n = t < SPRAY_AT ? 3 : 18;
  g.globalAlpha = 0.72;
  for (let i = 0; i < n; i++) { const p = ((G.t * 3.4 + i * 97 + dc.x) % dc.len) / dc.len, s = ((i * 53) % 21) - 10; d.r(Math.round(x + s * Math.min(1, p * 2.4) * 2.2), Math.round(y + 4 + p * (dc.len - 5)), 1, 5, '#b4e4f0'); if (p > 0.97) d.r(Math.round(x + s * 2.2) - 2, y + dc.len - 2, 5, 1, '#8fd0d8'); }
  g.globalAlpha = 1;
}
/** One of the dead letters' pigeonholes, the hero's own name under it. */
function drawPigeonhole(g, x, y) {
  const d = painter(g), nm = fitText(String(G.heroInfo.name || 'YOU').toUpperCase(), 60, 'small'), w = textWidth(nm) + 6;
  d.r(x - 12, y - 32, 24, 18, '#140c1c'); d.r(x - 11, y - 31, 22, 16, '#8a6a44'); d.r(x - 9, y - 29, 18, 12, '#1a1218');
  d.r(x - 7, y - 24, 14, 7, '#f4f0e0'); d.line(x - 7, y - 24, x, y - 20, '#b8b09c'); d.line(x, y - 20, x + 6, y - 24, '#b8b09c');
  d.r(x - (w >> 1), y - 12, w, 9, '#140c1c'); d.r(x - (w >> 1) + 1, y - 11, w - 2, 7, '#e8e2d0'); drawText(g, nm, x, y - 10, '#2a2036', { align: 'center' });
}
/** The wall of the dead letters: pigeonholes to the ceiling, every one full. Drawn once, then tiled. */
let pigeonWall = null;
function pigeonPattern() {
  if (pigeonWall) return pigeonWall;
  const c = makeCanvas(96, 48), d = painter(ctx2d(c));
  d.r(0, 0, 96, 48, '#241c26');
  for (let r = 0; r < 4; r++) for (let q = 0; q < 6; q++) { const x = q * 16, y = r * 12, k = (q * 7 + r * 11) % 6; d.r(x + 1, y + 1, 14, 10, '#120d16'); d.r(x + 1, y + 11, 14, 1, '#2e2530'); for (let i = 0; i <= k % 4 + 1; i++) d.r(x + 2 + (i * 3) % 5, y + 9 - i * 2, 9, 2, ['#433e4a', '#4e4854', '#3a3541'][(i + k) % 3]); }
  return (pigeonWall = c);
}
