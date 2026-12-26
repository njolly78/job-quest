/* ==========================================================================
 * 56-rising.js — lava that comes up after the hero (LEVEL-PLANS.md, Basement 3). A drawn map asks for it with
 * `rise: [{ from, to, at, say? }]` (41-maps.js). It sleeps until the hero stands at height `at`, warns, then climbs from
 * `from` to `to` and stays there. It is a hazard like the others (type 'rise'): updateHazards calls updateRise.
 *
 * Where a printer went through the floor (59-printer.js) it doesn't wait for that: it spills out of the hole, over the floor
 * after the hero, and rises from there (updateSpill, below; user 2026-12-24: "It needs to start spilling out rather than just
 * being a hazard on the ground").
 *
 * It must never feel cheap (DESIGN-RULES.md): it always warns, it costs one heart and throws the hero up out of it, it
 * holds still after that so it can't catch them twice, and near the hero it only ever moves at RISE_SPEED.
 * ======================================================================== */

const RISE_SPEED = (1.25 * TILE) / 60; // px a frame: 1.25 tiles a second. The knight, the slowest, climbs about 4 without a stop
const RISE_FAST = (4 * TILE) / 60;     // when it has fallen far behind it hurries, up to this, so it is never forgotten
const RISE_GAP = 6.5 * TILE;           // "far behind": this far under the hero's feet, where its glow just shows at the bottom
const RISE_WARN = 120;                 // frames of rumble, glow and flickering lights before it moves
const RISE_HOLD = 90;                  // frames it holds still after it burns the hero, counted from when they land
const RISE_MERCY = 180;                // one burn, one heart: until they have landed, or this many frames, it only throws them again
const RISE_CRUMBLE = 120;              // over lava a crumbled shelf is back this soon (240 elsewhere), or one slip costs three hearts
const RISE_BOUNCE = -6.4;              // the throw: 4.2 tiles up, enough for the shelf above (a jump is 3.6)
const RISE_GLOW = 48;                  // px of glow over it
const RISE_SINK = 24;                  // a foe this deep in it is gone
const SPILL_WELL = 44;                 // frames it swells over the brim before it runs
const SPILL_SPEED = (2.6 * TILE) / 60; // its front, near the hero: half as fast as the knight runs
const SPILL_FAST = (6 * TILE) / 60;    // and when it is SPILL_GAP behind, so it stays on the screen
const SPILL_GAP = 5 * TILE;
const SPILL_DEEP = 6;                  // px it stands over the floor

/** Its surface to start with, and again when the hero comes back at a checkpoint: below that one it stays where it ended,
 *  and any other sleeps until the hero climbs again. */
function resetRise(rt, cpY) {
  if (rt.spill) { const o = rt.hole; rt.spill = null; if (o) { o.z.surf = o.y + 4; if (!rt.hazards.includes(o.z)) rt.hazards.push(o.z); } } // (drained back into the hole)
  for (const z of rt.hazards || []) {
    if (z.type !== 'rise') continue;
    const passed = cpY != null && cpY < surfY(z.to);
    z.state = passed ? 'done' : 'wait'; z.surf = surfY(passed ? z.to : z.from); z.st = 0; z.hold = 0; z.burnT = 0; z.hx = G.hero ? G.hero.x : null;
  }
}

function updateRise(entry, z, foes) {
  const h = G.hero, feet = h.y + h.h, live = h.dead === 0;
  if (z.surf == null) { z.state = 'wait'; z.surf = surfY(z.from); z.st = 0; z.hold = 0; }
  if (z.state === 'wait') {
    if (live && spillReady(entry, z, h)) { startSpill(entry, z); return; }
    if (live && h.onGround && feet <= surfY(z.at) + 1) {
      z.state = 'warn'; z.st = 0; Sound.sfx('rumble'); shake(4);
      if (z.say) { showMessage(z.say, 210); G.message.loud = true; } // (from the loudspeakers: 77-scene.js)
      if (entry.rt.wreck) wreckFalls(entry.rt);
    }
    return;
  }
  if (entry.rt.spill && z === entry.rt.spill.z && z.state !== 'up' && z.state !== 'done') updateSpill(entry, z, foes, live);
  // the printer's pages, still burning, come up ahead of it: this is the fire it started (59-printer.js)
  if (entry.rt.hole && z.state !== 'done' && G.t % 16 === 0) { const x = G.cam.x + Math.random() * W, y = G.cam.y + H - 2; if (tileAtPx(x, y) !== 1) burntPages(x, y, 1); }
  if (z.state === 'spill') return;
  if (z.state === 'warn') {
    z.st++;
    if (z.st % 30 === 0) { shake(2); Sound.sfx('rumble'); }
    if (z.st >= RISE_WARN) {
      z.state = 'up'; z.st = 0; Sound.sfx('flame');
      const q = entry.geo.hatch, k = q ? ROWS - q[0].row : 0;
      if (q && k > z.from && k < z.to) { entry.rt.hatchBlown = true; Sound.sfx('boom'); shake(6); } // (this one comes up through the hatch)
    }
    return;
  }
  if (z.state === 'up') entry.rt.spill = null; // (the floor is under it now)
  if (z.burnT > 0) z.burnT = h.onGround && feet <= z.surf ? 0 : z.burnT - 1;
  if (z.state === 'up' && live && !G.lockHero) {
    if (z.hold > 0) { if (!z.burnT) z.hold--; }
    else {
      const behind = z.surf - feet - RISE_GAP;
      z.surf -= behind > 0 ? Math.min(RISE_FAST, RISE_SPEED + behind * 0.03) : RISE_SPEED;
      if (z.surf <= surfY(z.to)) { z.surf = surfY(z.to); z.state = 'done'; shake(3); Sound.sfx('sizzle'); }
    }
    // heard before it's seen: it bubbles faster the nearer it is, about twice a second far off and six times at the heels
    z.blub = (z.blub || 0) - 1;
    if (z.blub <= 0) { Sound.sfx('blub'); z.blub = clamp(10 + (z.surf - feet) / 5, 10, 34); }
  }
  if (G.t % 4 === 0 && z.surf < G.cam.y + H) {
    const x = G.cam.x + Math.random() * W;
    if (tileAtPx(x, z.surf - 2) !== 1) G.particles.push({ x, y: z.surf - 1, vx: (Math.random() - 0.5) * 0.4, vy: -0.7 - Math.random() * 0.8, life: 34, max: 34, c: Math.random() < 0.5 ? '#ffd060' : '#ff8a2a', s: 1, g: -0.005 });
  }
  if (live && feet > z.surf + 2) riseThrow(z, z.surf, 0); // straight up, and the player steers: there's no near edge to throw them over
  for (const e of entry.rt.enemies) {
    if (e.dead || e.y + e.h <= z.surf + 2) continue;
    if (e.y + e.h > z.surf + RISE_SINK) { e.dead = true; continue; }
    if (foes.includes(e) && hazardHitFoe(e, e.x + e.w / 2 - e.face, { vx: 1, vy: RISE_BOUNCE * 0.8 })) sparks(e.x + e.w / 2, z.surf, 8, ['#ffd060', '#ff8a2a', '#e8501a'], 2);
  }
}

/** The hero in it: one heart, and thrown clear. pogoT: a throw isn't a jump, so not holding the jump key must not cut it short
 *  (it did, and the hero bobbed on the lava until they died). */
function riseThrow(z, surf, vx) {
  const h = G.hero;
  if (G.lockHero || G.state !== 'play') return;
  const launch = { vx, vy: RISE_BOUNCE * Math.sqrt(gravityMul()) };
  sparks(h.x + h.w / 2, surf, 12, ['#ffd060', '#ff8a2a', '#e8501a'], 2.4); Sound.sfx('sizzle');
  if (h.inv <= 0 && !z.burnT && hurtHero(1, h.x + h.w / 2 - h.face, { blockable: false, launch })) { z.hold = RISE_HOLD; z.burnT = RISE_MERCY; }
  if (h.dead === 0) { h.vx = launch.vx; h.vy = launch.vy; h.pogoT = 24; h.onGround = false; h.onMover = null; h.y = Math.min(h.y, surf - h.h); }
}

/* ---------------- the spill: out of the printer's hole and over the floor ---------------- */
/** The hole is full, and the hero is on the side they have to go: it never runs out ahead of somebody who still has to jump
 *  the hole. Back from a death, it waits until they move. */
function spillReady(entry, z, h) {
  const o = entry.rt.hole, S = entry.geo.shutter;
  if (!o || !o.open || o.y >= surfY(z.from) || o.y <= surfY(z.to)) return false;
  if (z.hx != null && Math.abs(h.x - z.hx) < 8 && h.onGround) return false;
  return S && S.c * TILE < o.x0 ? h.x + h.w < o.x0 - 2 : h.x > o.x1 + 2;
}
function startSpill(entry, z) {
  const rt = entry.rt, o = rt.hole, wall = (x, dir) => { while (tileAtPx(x, o.y - 8) !== 1) x += dir * TILE; return dir > 0 ? Math.floor(x / TILE) * TILE : (Math.floor(x / TILE) + 1) * TILE; };
  rt.spill = { z, t: 0, y: o.y, mid: (o.x0 + o.x1) / 2, x0: o.x0, x1: o.x1, lo: wall(o.x0 + 4, -1), hi: wall(o.x1 - 4, 1) };
  rt.hazards = rt.hazards.filter((q) => q !== o.z); // (the hole is part of it now)
  z.state = 'spill'; z.st = 0; z.surf = o.y - SPILL_DEEP; o.z.surf = o.y - 3;
  Sound.sfx('boom'); Sound.sfx('rumble'); shake(6);
  if (z.say) { showMessage(z.say, 210); G.message.loud = true; }
}
/** How far it stands over the floor at x, in px: a dome over the hole, where it keeps coming, and a fat rounded front. */
function spillDeep(s, x) {
  if (x <= s.x0 || x >= s.x1) return 0;
  const up = Math.min(1, s.t / SPILL_WELL), e = Math.min(x - s.x0, s.x1 - x), dome = Math.max(0, 1 - Math.abs(x - s.mid) / 34);
  const u = Math.min(1, e / 9), front = e < 22 && s.t > SPILL_WELL ? 3 * (1 - e / 22) : 0;
  return (SPILL_DEEP + front + dome * (5 + Math.sin(s.t * 0.16) * 1.5)) * Math.sqrt(1 - (1 - u) * (1 - u)) * up;
}
function updateSpill(entry, z, foes, live) {
  const rt = entry.rt, s = rt.spill, h = G.hero, hx = h.x + h.w / 2, feet = h.y + h.h;
  s.t++;
  // it goes on spitting out of the hole
  if (s.t % 3 === 0) { const k = 0.6 + Math.random() * 0.6; G.particles.push({ x: s.mid + (Math.random() - 0.5) * 20, y: s.y - 10, vx: (Math.random() - 0.5) * 2.6, vy: -3.6 * k, life: 46, max: 46, c: ['#ffd060', '#ff8a2a', '#e8501a'][s.t % 9 / 3 | 0], s: s.t % 2 ? 3 : 2, g: 0.14 }); }
  if (z.burnT > 0) z.burnT = h.onGround ? 0 : z.burnT - 1;
  if (z.state === 'spill' && s.t > SPILL_WELL && live && !G.lockHero) {
    if (z.hold > 0) { if (!z.burnT) z.hold--; }
    else for (const [k, end, dir] of [['x0', s.lo, -1], ['x1', s.hi, 1]]) {
      if (s[k] === end) continue;
      const off = (hx - s[k]) * dir, v = off < -24 || off > SPILL_GAP ? SPILL_FAST : SPILL_SPEED;
      s[k] = dir > 0 ? Math.min(end, s[k] + v) : Math.max(end, s[k] - v);
      if (G.t % 5 === 0) { sparks(s[k] + dir * 3, s.y - 3, 2, ['#ffd060', '#ff8a2a'], 1.4); if (G.t % 15 === 0) puff(s[k] + dir * 5, s.y - 4, 1, '#6a6474', 0.8, 0.9); }
      for (const q of rt.drops || []) if (!q.taken && !q.set && Math.abs(q.y - s.y) < 14 && q.x > s.x0 && q.x < s.x1 && Math.abs(q.x - s[k]) < 14) q.x = clamp(s[k] + dir * 5, s.lo + 6, s.hi - 6); // (loot floats ahead of it)
    }
    s.blub = (s.blub || 0) - 1;
    if (s.blub <= 0) { Sound.sfx('blub'); s.blub = clamp(8 + Math.abs(hx - s.x1) / 6, 8, 26); }
    if (s.t % 40 === 0) { Sound.sfx('sizzle'); shake(1.5); }
    if (s.x0 === s.lo && s.x1 === s.hi) { z.state = 'warn'; z.st = 0; Sound.sfx('rumble'); shake(5); } // the whole floor: now it comes up
  }
  if (live && h.x + h.w > s.x0 + 4 && h.x < s.x1 - 4 && feet > s.y - Math.min(3, spillDeep(s, clamp(hx, s.x0 + 5, s.x1 - 5)) - 1)) {
    const dir = s.x1 - hx < 40 ? 1 : hx - s.x0 < 40 ? -1 : 0; // caught by its front: thrown on ahead of it
    riseThrow(z, s.y - SPILL_DEEP, dir * 1.8);
  }
  for (const e of foes) if (!e.dead && e.x + e.w > s.x0 + 4 && e.x < s.x1 - 4 && e.y + e.h > s.y - 3 && hazardHitFoe(e, s.mid, { vx: 1, vy: RISE_BOUNCE * 0.8 })) sparks(e.x + e.w / 2, s.y, 8, ['#ffd060', '#ff8a2a', '#e8501a'], 2);
}
/** Light over it: strongest at the surface, and dying away past both of its ends. */
function spillGlow(g, a, b, y, step, k, rgb) {
  for (let j = 0; j <= 8; j++) for (let i = 0; i < 6; i++) {
    g.fillStyle = 'rgba(' + rgb + ',' + (k * (1 - i / 6) ** 1.5 * (1 - j / 9) ** 1.5).toFixed(3) + ')';
    if (!j) g.fillRect(a, y - (i + 1) * step, b - a, step);
    else { g.fillRect(a - j * 4, y - (i + 1) * step, 4, step); g.fillRect(b + j * 4 - 4, y - (i + 1) * step, 4, step); }
  }
}
function drawSpill(g, entry, cx, cy) {
  const s = entry.rt.spill;
  if (!s || s.z.state !== 'spill') return; // (then drawRise has it)
  const y = Math.round(s.y - cy), a = Math.max(0, Math.round(s.x0 - cx) & ~1), b = Math.min(W, Math.round(s.x1 - cx)), d = painter(g);
  if (b <= a || y < -20 || y > H + 60) return;
  spillGlow(g, a, b, y - 2, 7, 0.3 * Math.min(1, s.t / SPILL_WELL), '255,110,30');
  for (let x = a; x < b; x += 2) {
    const X = x + cx, n = spillDeep(s, X + 1);
    if (n < 1) continue;
    const up = Math.round(Math.sin(X * 0.09 + G.t * 0.06) * 1.2 + Math.sin(X * 0.23 - G.t * 0.04) * 0.8), t = Math.max(1, Math.round(n) + (n > 4 ? up : 0));
    d.r(x, y - t, 2, t + 1, '#e8501a'); d.r(x, y - t, 2, Math.min(t, 3), '#ff8a2a'); d.r(x, y - t - 1, 2, 2, '#ffd060');
    if (t > 4 && (Math.floor((X - G.t * 0.5 * sign(X - s.mid)) / 2) % 17 + 17) % 17 < 3) d.r(x, y - 3, 2, 2, '#a83018'); // crust, carried along
  }
}

/** The highest lava awake in this level: { y, warn } (world px; warn: 0 to 1 while it only warns), or null. */
function riseTop(rt) {
  let top = null;
  for (const z of rt.hazards || []) {
    if (z.type !== 'rise' || z.surf == null || z.state === 'wait' || z.state === 'spill') continue;
    if (!top || z.surf < top.y) top = { y: z.surf, warn: z.state === 'warn' ? z.st / RISE_WARN : 0, st: z.st, z };
  }
  return top;
}

/** Over everything in the level but the walls: whatever it covers is in it. Only the open tiles of each column. */
function drawRise(g, entry, cx, cy) {
  drawSpill(g, entry, cx, cy);
  const top = riseTop(entry.rt);
  if (!top) return;
  const y = Math.round(top.y - cy), geo = entry.geo;
  if (top.warn) {
    // the warning: a glow from below, and the strip lights cut out three times
    const k = 0.1 + 0.16 * top.warn * (0.6 + 0.4 * Math.sin(G.t * 0.25));
    for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(255,110,30,' + (k * (1 - i / 6)).toFixed(3) + ')'; g.fillRect(0, H - (i + 1) * 10, W, 10); }
    if (SCREEN.flash !== 'soft' && [8, 9, 10, 11, 34, 35, 36, 37, 38, 70, 71, 72, 73, 74, 75].includes(top.st)) { g.fillStyle = 'rgba(6,4,16,0.4)'; g.fillRect(0, 0, W, H); }
    if (!(top.y < cy + H)) return;
  }
  if (y > H + RISE_GLOW) return;
  for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(255,110,30,' + (0.3 * (1 - i / 6) ** 1.5).toFixed(3) + ')'; g.fillRect(0, y - (i + 1) * 8, W, 8); }
  if (y > H) return;
  const d = painter(g), c0 = Math.max(0, Math.floor(cx / TILE)), c1 = Math.min(geo.len - 1, Math.floor((cx + W) / TILE));
  for (let c = c0; c <= c1; c++) {
    const x = c * TILE - cx;
    for (let r = Math.max(0, Math.floor(top.y / TILE)); r < ROWS && r * TILE - cy < H; r++) {
      if (tileAtPx(c * TILE + 8, r * TILE + 8) === 1) continue;
      const a = Math.max(y, r * TILE - cy), b = (r + 1) * TILE - cy;
      if (b <= a) continue;
      d.r(x, a, TILE, b - a, '#e8501a');
      if (a === y) for (let q = 0; q < TILE; q += 2) {
        const up = Math.round(Math.sin((c * TILE + q) * 0.09 + G.t * 0.06) * 1.5 + Math.sin((c * TILE + q) * 0.23 - G.t * 0.04));
        d.r(x + q, y - 2 + up, 2, 5 - up, '#ff8a2a'); d.r(x + q, y - 3 + up, 2, 2, '#ffd060');
      }
      else if ((c * 7 + r * 5 + Math.floor(G.t / 24)) % 6 === 0) d.r(x + 4, a + 6, 5, 2, '#ff8a2a');
    }
  }
}

/** It lights the dark up (drawNight): everything below its surface, and a band over it. */
function riseLight(d, entry, cy) {
  const s = entry.rt.spill;
  if (s && s.z.state === 'spill') spillGlow(d, Math.round(s.x0 - G.cam.x), Math.round(s.x1 - G.cam.x), Math.round(s.y - cy) + 3, 10, 0.9, '0,0,0');
  const top = riseTop(entry.rt);
  if (!top) return;
  const y = Math.round(top.y - cy);
  if (y > H + RISE_GLOW) return;
  d.fillStyle = 'rgba(0,0,0,0.9)'; d.fillRect(0, y, W, H);
  for (let i = 0; i < 6; i++) { d.fillStyle = 'rgba(0,0,0,' + (0.8 * (1 - i / 6)).toFixed(2) + ')'; d.fillRect(0, y - (i + 1) * 8, W, 8); }
}

/* ---------------- the hatch: up through it, and it slams shut under you ---------------- */
function updateHatch(entry) {
  const cells = entry.geo.hatch, rt = entry.rt, h = G.hero;
  if (!cells || rt.hatchShut || h.dead > 0) return;
  const y = cells[0].row * TILE, x0 = cells[0].c * TILE, x1 = (cells[cells.length - 1].c + 1) * TILE;
  if (h.onGround && Math.abs(h.y + h.h - y) < 1) {
    rt.hatchShut = new Set(cells.map((q) => q.row * entry.geo.len + q.c)); rt.hatchAt = G.t;
    Sound.sfx('portcullis'); shake(5); puff((x0 + x1) / 2, y + 4, 12, '#c8b8a0', 4, 0.6);
  }
}
/** Back at a checkpoint: open again if that is below it. */
function resetHatch(entry, cpY) {
  const cells = entry.geo.hatch;
  entry.rt.hatchBlown = false;
  if (cells && cpY > cells[0].row * TILE + 1) entry.rt.hatchShut = null;
}
/** Coming back to a place above it: shut already, and nobody hears it. */
function shutHatch(entry, y) {
  const cells = entry.geo.hatch;
  if (cells && y <= cells[0].row * TILE + 1) { entry.rt.hatchShut = new Set(cells.map((q) => q.row * entry.geo.len + q.c)); entry.rt.hatchAt = G.t - 600; }
}
function drawHatch(g, entry, cx, cy) {
  const cells = entry.geo.hatch;
  if (!cells || entry.rt.hatchBlown) return;
  const d = painter(g), n = cells.length * TILE, x = cells[0].c * TILE - cx, y = cells[0].row * TILE - cy;
  if (y < -20 || y > H + 20) return;
  if (entry.rt.hatchShut) {
    const hot = riseTop(entry.rt), k = hot && hot.y < cells[0].row * TILE + 60 ? 0.5 + 0.3 * Math.sin(G.t * 0.08) : 0;
    d.r(x, y, n, 9, '#140c1c'); d.r(x + 1, y + 1, n - 2, 7, '#6a7084'); d.r(x + 1, y + 1, n - 2, 2, '#9aa2b8');
    for (let q = 6; q < n - 4; q += 12) d.r(x + q, y + 4, 2, 2, '#3a3e50');
    if (k) { g.fillStyle = 'rgba(255,90,30,' + (k * 0.6).toFixed(2) + ')'; g.fillRect(x + 1, y + 1, n - 2, 7); }
  } else { // open: its two leaves hang down
    d.r(x, y, n, 3, '#f0c040'); for (let q = 0; q < n; q += 8) d.r(x + q, y, 4, 3, '#2a2030');
    d.r(x, y + 3, 4, 22, '#6a7084'); d.r(x + n - 4, y + 3, 4, 22, '#6a7084');
  }
}
