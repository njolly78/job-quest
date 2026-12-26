/* ==========================================================================
 * 56-hazards.js — environmental hazards by biome (SPEC 7.7). Every hazard is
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
  if (launch && !e.dead && WALKERS.has(e.type) && e.type !== 'security') { e.vx = dir * Math.abs(launch.vx); e.vy = launch.vy; e.st = Math.max(e.st, 40); e.onGround = false; }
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
/** Would a foe on its own feet step into a hazard, or up to a checkpoint (calmAt)? (One already in it walks on out.) */
function hazardAhead(e) {
  const feet = e.y + e.h;
  if (!(e.madT > 0) && calmAt(e.face > 0 ? e.x + e.w + 2 : e.x - 2, feet) && !calmAt(e.x + e.w / 2, feet)) return true;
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
          if (live && Math.abs(hx - z.x) < 22 && hy > z.top && hy < z.y + 4) { z.state = 'shake'; z.st = DROPPER_SHAKE; if (onScreen(z.x)) Sound.sfx('rumble'); }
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
            z.state = 'gone'; z.st = rt.hazards.some((q) => q.type === 'rise') ? RISE_CRUMBLE : 240;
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
        if (p >= 80 && p < 145 && p % 6 === 0) G.particles.push({ x: z.x + (Math.random() - 0.5) * 8, y: z.y - 3, vx: 0, vy: -0.6, life: 20, max: 20, c: '#e8d44a', s: 2, g: 0 });
        if (p === 145 && onScreen(z.x)) Sound.sfx('gas');
        if (p >= 145) {
          hurtBox({ x: z.x - 7, y: z.y - 64, w: 14, h: 64 }, z.x, false);
          if (p % 3 === 0) G.particles.push({ x: z.x + (Math.random() - 0.5) * 14, y: z.y - 8 - Math.random() * 56, vx: (Math.random() - 0.5) * 0.4, vy: -0.7, life: 24, max: 24, c: Math.random() < 0.5 ? '#f4e67a' : '#c8a828', s: 3, g: 0 });
        }
        break;
      }
      case 'pour': if (live) underPour(z, h); break; // (59-mailroom.js)
      case 'lily': {
        const m = z.pad;
        const prevY = m.y;
        if (m.sunk) {
          if (--m.back <= 0) { m.sunk = false; m.y = m.to = m.by; m.load = 0; puff(m.x + m.w / 2, m.by, 6, '#c8b480', 2, 0.4); }
        } else {
          // each landing commits it to dropping PAD_DROP px more, even if the hero is off again at once (user 2026-12-23:
          // "the lily pad should still drop even if only stepped on briefly ... to prevent people from just hopping on them
          // infinitely"); left alone PAD_REST frames, it comes back up, and only then bears a weight for PAD_HOLD again
          const on = live && h.onMover === m;
          if (on && !m.on) m.to = m.y + PAD_DROP;
          m.on = on; m.off = on ? 0 : (m.off || 0) + 1;
          if (on || m.y < m.to) m.load++;
          const box = z.look === 'crate', hold = box ? CRATE_HOLD : PAD_HOLD; // (a mail crate goes down slower: 59-mailroom.js)
          if (m.load > hold && (on || m.y < m.to)) { m.y += box ? CRATE_SINK : 0.5; if (m.load % 8 === 0) puff(m.x + Math.random() * m.w, m.y + 2, 1, '#bfe0d0', 0.6, 0.4); if (m.load === hold + 1) Sound.sfx('blub'); }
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
        const p = z.calm ? 0 : (G.t + z.phase) % 150; // (calm: it never erupts; 59-printer.js draws it)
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
      case 'live': updateLive(entry, z, hurtBox); break; // (59-lines.js)
      case 'rise': updateRise(entry, z, foes); break; // (56-rising.js)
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
      case 'live': drawLive(g, entry, z, cx, cy); break; // (59-lines.js)
      case 'pour': drawPour(g, z, rt, cx, cy); break; // (59-mailroom-art.js)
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
        // (sickly yellow, warning and gas: green means safe, DESIGN-RULES 2.6; user 2026-12-24: "we still have green hazards")
        // the vent rattles as the pressure builds; the last moments show a faint column where the gas will rise
        if (z.look === 'vent') drawVentPipe(g, x, y, p, z.wet); // (59-mailroom-art.js)
        else { g.drawImage(Spr.vent.r, x - 8 + (warn && p >= 110 && p % 4 < 2 ? 1 : 0), y - 5); if (warn && p % 10 < 5) d.r(x - 3, y - 6, 6, 1, '#f4e67a'); }
        if (p >= 118 && p < 145) {
          g.globalAlpha = p % 8 < 4 ? 0.28 : 0.14; d.r(x - 6, y - 64, 12, 59, '#f4e67a'); g.globalAlpha = 1;
          if (p >= 125 && p % 10 < 5) drawText(g, '!', x, y - 74, '#fff0a0', { align: 'center', outline: '#140c1c' });
        }
        break;
      }
      case 'lily': case 'pool': { // a pool is swamp water with no pad (2026-12-19)
        if (z.look === 'crate') break;
        const [a, b] = z.water;
        const x0 = Math.round(a * TILE - cx), y = Math.round(z.y - cy) + 4;
        if (x0 < -40 || x0 > W + 10) break;
        g.globalAlpha = 0.8; d.r(x0, y, (b - a + 1) * TILE, H - y + 4, '#4a3a26'); g.globalAlpha = 1; // (mud brown: the pads are the green, safe part)
        d.r(x0, y, (b - a + 1) * TILE, 1, '#a08a5a');
        for (let i = 0; i < (b - a + 1) * TILE; i += 7) d.p(x0 + ((i + Math.floor(G.t / 8)) % ((b - a + 1) * TILE)), y + 1, '#c8b480');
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
        if (z.calm) break;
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
        if (z.look === 'crate') drawMailCrate(g, m, x, y); else g.drawImage(Spr.lily.r, x, y - 2);
        break;
      }
      case 'flood': drawFlood(g, z, cx, cy); break;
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
        const x = Math.round(z.x - cx); if (x > -20 && x < W + 20) drawGas(g, x, Math.round(z.y - cy), p); // (59-mailroom-art.js)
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
        if (p < 110 || z.calm) break;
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
