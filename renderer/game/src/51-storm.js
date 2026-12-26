/* ==========================================================================
 * 51-storm.js — the wizard's Storm: how his spells look, and the ones that are new (user 2026-12-24: "wizard needs a
 * rework. The spells aren't inspiring, flashy, or cool"; of three directions, "option 1", the Storm; then "the wizard
 * should have multiple elements between attacks", "Fire, earth, water, air, lightning are typical options" and "water just
 * doesn't seem punchy"). An element for each attack, and each does something of its own:
 *   attack, 1   EARTH      a slab of rock slammed ahead: it staggers (STONE_STUN)
 *   attack, 2   ICE        a spinning star of ice; what it hits is frozen solid in a pillar
 *   attack, 3   LIGHTNING  a bolt as tall as the screen; what is frozen shatters, and it leaps on to the rest
 *   held        FIRE       a meteor out of the sky, onto the first foe ahead; it leaves the ground burning
 *   up          LIGHTNING  up out of the staff
 *   down, in the air   EARTH   a boulder, and spikes of stone where it lands
 *   special     AIR        the blink: he goes as a gust, which shoves away whatever stood too close
 *   jump, in the air   AIR   a blast of wind straight down lifts him, and shoves what is under him (windJump)
 * What they do is in 50-entities.js (STONE_SPEED, callLightning, greatFireball), but for the meteor's fall, the boulder's
 * landing and the gust. Everything else here is only a look: particles with a `storm` kind (stormStep, drawStormFx).
 * ======================================================================== */

const PAL_ICE = { o: '#12305e', d: '#4a8ad8', m: '#7ac8ff', l: '#d4f2ff', w: '#ffffff' };
const PAL_STONE = { o: '#1c120c', d: '#7a5436', m: '#b98a5c', l: '#f0d0a0', w: '#fff0d0' };
const STORM_SPR = {};
function stormSpr(key, make) { return STORM_SPR[key] || (STORM_SPR[key] = make()); }

/** One faceted shard onto d: from (x, y), len px long at angle a (0 up, more leans right), wd px to each side. */
function drawShard(d, x, y, a, len, wd, pal) {
  const ux = Math.sin(a), uy = -Math.cos(a);
  for (let iy = Math.floor(y - len - 2); iy <= y + len + 2; iy++) for (let ix = Math.floor(x - len - 2); ix <= x + len + 2; ix++) {
    const rx = ix + 0.5 - x, ry = iy + 0.5 - y, u = rx * ux + ry * uy, v = -rx * uy + ry * ux, k = u / len;
    if (u < 0 || k > 1) continue;
    const w = Math.max(0.6, wd * (k < 0.3 ? 0.75 + k * 0.83 : (1 - k) / 0.7)), q = v / w;
    if (q < -1 || q > 1) continue;
    const c = q < -0.5 ? pal.l : q < -0.2 && k > 0.2 && k < 0.75 ? pal.w : q < 0.3 ? pal.m : pal.d;
    if (c) d.p(ix, iy, c);
  }
}
/** A cluster of shards standing on its middle bottom, w x h; edges: only its lit edges, to lay over a clear body. */
function pillarSprite(w, h, stone, edges) {
  w = Math.max(12, Math.round(w / 4) * 4); h = Math.max(12, Math.round(h / 4) * 4);
  return stormSpr('pillar' + [w, h, stone ? 1 : 0, edges ? 1 : 0], () => {
    const full = stone ? PAL_STONE : PAL_ICE, pal = edges ? { l: full.l, w: full.w } : full, W1 = Math.round(w * 1.7) + 8, x = W1 / 2;
    return makeSprite(W1, h + 3, (d) => {
      drawShard(d, x - w * 0.34, h + 2, -0.55, h * 0.4, w * 0.13, pal); drawShard(d, x + w * 0.36, h + 2, 0.6, h * 0.46, w * 0.13, pal);
      drawShard(d, x + w * 0.22, h + 2, 0.2, h * 0.68, w * 0.2, pal); drawShard(d, x - w * 0.24, h + 2, -0.24, h * 0.8, w * 0.2, pal);
      drawShard(d, x, h + 2, 0.02, h, w * 0.3, pal);
    }, edges ? false : full.o);
  });
}
/** The same for a foe in the air: shards out of its middle, up and down. */
function gemSprite(w, h, edges) {
  w = Math.max(12, Math.round(w / 4) * 4); h = Math.max(16, Math.round(h / 4) * 4);
  return stormSpr('gem' + [w, h, edges ? 1 : 0], () => {
    const pal = edges ? { l: PAL_ICE.l, w: PAL_ICE.w } : PAL_ICE, W1 = w + 26, H1 = h + 10, x = W1 / 2, y = H1 / 2;
    return makeSprite(W1, H1, (d) => {
      for (const [a, l, q] of [[1.25, 0.62, 0.16], [-1.25, 0.62, 0.16], [2.1, 0.52, 0.14], [-2.1, 0.52, 0.14], [0.55, 0.5, 0.2], [-0.55, 0.5, 0.2], [Math.PI, 0.5, 0.34], [0, 0.52, 0.36]]) drawShard(d, x, y, a, (Math.abs(a) > 1 && Math.abs(a) < 2.5 ? w : h) * l, w * q, pal);
    }, edges ? false : PAL_ICE.o);
  });
}
/** Rock, from a picture of it: X stone, H lit, D in shadow. */
const SLAB = ['.....XXXXX......', '...XXHHHXXXX....', '..XHHHXXXXXXXX..', '.XHHXXXXXXDXXXX.', '.XHXXXXDDXXXXXX.', 'XHXXXXDXXXXXDDX.', 'XXXXXXXXXXXXDDDX', 'XXXDXXXXXXXDDDDX', '.XXDDXXXXXDDDDD.', '.XXXDDXXDDDDDD..', '..XXXXDDDDDDD...', '...XXDDDDDD.....', '.....DDDD.......'];
function slabSprite() {
  return stormSpr('slab', () => makeSprite(18, 15, (d) => SLAB.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] !== '.') d.p(i + 1, j + 1, row[i] === 'H' ? PAL_STONE.l : row[i] === 'D' ? PAL_STONE.d : PAL_STONE.m); }), PAL_STONE.o));
}
function boulderSprite() {
  return stormSpr('boulder', () => makeSprite(23, 23, (d) => {
    d.disk(11, 11, 9, PAL_STONE.d); d.r(3, 6, 3, 9, PAL_STONE.d); d.disk(10, 10, 8, PAL_STONE.m); d.disk(7, 7, 3, PAL_STONE.l); d.r(4, 11, 2, 3, PAL_STONE.l);
    d.line(12, 3, 14, 9, PAL_STONE.d); d.line(14, 9, 11, 14, PAL_STONE.d); d.line(11, 14, 14, 19, PAL_STONE.d); d.line(14, 9, 19, 10, PAL_STONE.d); d.r(6, 15, 3, 2, PAL_STONE.d); d.p(12, 8, PAL_STONE.w); d.p(9, 14, PAL_STONE.w);
  }, PAL_STONE.o));
}
function meteorSprite() {
  return stormSpr('meteor', () => makeSprite(23, 23, (d) => {
    d.disk(11, 11, 9, '#3a1a14'); d.disk(10, 10, 7, '#5e2c1e'); d.disk(7, 7, 2, '#8a4a30'); d.disk(15, 13, 2, '#260e0a');
    for (const [a, b, c, e] of [[4, 10, 9, 12], [9, 12, 12, 8], [12, 8, 18, 9], [9, 12, 11, 18], [12, 8, 11, 3]]) { d.line(a, b, c, e, '#ff7a1e'); d.p(c, e, '#ffe080'); }
  }, '#1a0806'));
}
/** Three turns of a six-armed star of ice (the arms repeat every 60 degrees). */
function starSprite(f) {
  return stormSpr('star' + f, () => makeSprite(23, 23, (d) => {
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3 + (f * Math.PI) / 9, at = (r, b) => [11.5 + Math.cos(a + (b || 0)) * r, 11.5 + Math.sin(a + (b || 0)) * r];
      for (const s of [-0.62, 0.62]) { const [bx, by] = at(5), ex = bx + Math.cos(a + s) * 4, ey = by + Math.sin(a + s) * 4; d.line(bx, by, ex, ey, PAL_ICE.m); }
      const [ex, ey] = at(9.4), [px, py] = at(1, 1.57); d.line(11.5, 11.5, ex, ey, '#ffffff'); d.line(px, py, ex, ey, PAL_ICE.l);
    }
    d.disk(11, 11, 2, '#ffffff');
  }, PAL_ICE.o));
}

/** Drawn ahead of time as a level starts, so the first cast doesn't stutter. */
function stormWarm() {
  slabSprite(); boulderSprite(); meteorSprite(); for (let f = 0; f < 3; f++) starSprite(f);
  for (const [w, h] of [[24, 40], [28, 40], [32, 36]]) { pillarSprite(w, h); pillarSprite(w, h, false, true); } pillarSprite(14, 18, true); pillarSprite(14, 24, true); gemSprite(26, 32); gemSprite(26, 32, true);
}

/* ---------------- looks: particles with a storm kind ---------------- */
function stormFx(o) { G.particles.push(Object.assign({ vx: 0, vy: 0, g: 0, max: o.life }, o)); }
/** What stands under x, at most `far` px below y: its top, or null. */
function floorUnder(x, y, far) { for (let q = 0; q <= far; q += 2) if (tileAtPx(x, y + q) !== 0) { let f = Math.floor(y + q); while (tileAtPx(x, f - 1) !== 0 && f > y - TILE) f--; return f; } return null; }
/** Chips of ice or stone flung out of a w x h box round (x, y): they bounce once and lie there a moment. */
function chips(x, y, w, h, n, stone, up) {
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n - 0.5;
    G.particles.push({ chunk: ICE_SHARDS[i % ICE_SHARDS.length], stone: !!stone, x: x + u * w, y: y + (Math.random() - 0.5) * h, vx: u * 4.6 + (Math.random() - 0.5), vy: -(up || 1.4) - Math.random() * 1.5,
      g: 0.2, rot: i, spin: (u >= 0 ? 1 : -1) * (3 + (i % 3)), life: 40, max: 40, bounced: false });
  }
}
/** The slab breaks on something. */
function stoneBreak(x, y, dir) {
  chips(x, y, 12, 10, 5, true); puff(x, y, 7, '#c8ac84', 2.4, 0.9); shake(1);
  stormFx({ storm: 'burst', x, y, life: 7, c: '#fff0d0', c2: '#d8a468' });
  for (let i = 0; i < 5; i++) G.particles.push({ x, y: y - 5 + i * 2.5, vx: -(dir || 1) * (1 + Math.random() * 1.5), vy: (i - 2) * 0.5, life: 12, max: 12, c: i % 2 ? '#f0d0a0' : '#b98a5c', s: 2, g: 0.08 });
  Sound.sfx('stoneHit');
}
/** Ice hit t: a pillar shoots up round it. One held in it wears it until it thaws or shatters (drawSpellState). */
function icePillar(t, held) {
  const b = t.box, x = b.x + b.w / 2, foot = floorUnder(x, b.y + b.h - 2, 8), o = t.enemy || t.boss;
  if (o) { o.iceAt = G.t; o.iceFloor = foot; }
  if (!held) stormFx({ storm: 'pillar', gem: foot == null, x, y: foot == null ? b.y + b.h / 2 : foot, w: Math.min(48, b.w + 12), h: Math.min(64, b.h + 24), life: 20 });
  if (foot != null) stormFx({ storm: 'wave', x, y: foot, r: 6, vr: 2.2, life: 10, c: '#d4f2ff' });
  for (let i = 0; i < 9; i++) G.particles.push({ x: x + (Math.random() - 0.5) * (b.w + 14), y: b.y + b.h - Math.random() * 6, vx: (Math.random() - 0.5) * 1.6, vy: -1 - Math.random() * 2.2, life: 22, max: 22, c: i % 2 ? '#ffffff' : '#bfe8ff', s: i % 3 ? 1 : 2, g: 0.05 });
  shake(1.5); Sound.sfx('freeze');
}
/** The star of ice hit nothing: it goes up in a pillar all the same, on the floor if that's near. */
function iceMiss(x, y) {
  const foot = floorUnder(x, y, 40);
  stormFx({ storm: 'pillar', gem: foot == null, x, y: foot == null ? y : foot, w: 18, h: foot == null ? 26 : 36, life: 16 }); Sound.sfx('crack');
}
/** The storm gathers over what the lightning will strike. */
function stormCloud(x) { stormFx({ storm: 'cloud', x, y: G.cam.y + 12, life: BOLT_CALL + 20, seed: G.t }); }
/** The bolt's foot: a flash, and sparks running out along the ground. */
function boltFoot(x, y) {
  stormFx({ storm: 'burst', big: true, x, y: y - 2, life: 8, c: '#ffffff', c2: '#b08aff' });
  const foot = floorUnder(x, y - 4, 10);
  if (foot != null) for (const s of [-1, 1]) G.particles.push({ zap: [s * (24 + Math.random() * 10), 0], small: true, seed: G.t + ':g' + s, x, y: foot - 2, vx: 0, vy: 0, g: 0, life: 9, max: 9 });
}

/* ---------------- fire: the meteor ---------------- */
const METEOR_FALL = 24, METEOR_FROM = 200, METEOR_LEAN = 0.42; // frames, px back along its path, and how far that leans
const METEOR_REACH = 220, METEOR_BAND = 16, METEOR_MISS = 84;  // it takes the first foe this far ahead, this near the hero's level; else the floor there
/** The held attack, let go: it falls on the first foe ahead, where the fireball would have gone, and stays on it. */
function callMeteor(h, cx) {
  const t = firstAhead(h, cx, METEOR_REACH, METEOR_BAND);
  let tx, ty;
  if (t) { tx = t.box.x + t.box.w / 2; ty = t.box.y + Math.min(6, t.box.h / 2); } else {
    let s = 0; while (s < METEOR_MISS && tileAtPx(cx + h.face * (s + 8), h.y + 7) !== 1) s += 4;
    tx = cx + h.face * s; const f = floorUnder(tx, h.y + 4, 110); ty = f == null ? h.y + h.h + 40 : f;
  }
  spawnProj({ friendly: true, kind: 'fire', big: true, w: GREAT_FIRE_SIZE, h: GREAT_FIRE_SIZE, dmg: GREAT_FIRE_DMG, life: 80, light: true, ghostly: true, x: tx, y: ty - METEOR_FROM, vx: 0, vy: 0, fall: { t: 0, ref: t ? t.ref : null, tx, ty, face: h.face } });
  Sound.sfx('meteorFall');
}
/** One frame of its fall. True until it lands; then the shots' own rules take the hit (updateProjectiles). */
function meteorStep(p) {
  const f = p.fall, t = f.ref != null ? hittables().find((q) => q.ref === f.ref) : null;
  if (t) { f.tx = t.box.x + t.box.w / 2; f.ty = t.box.y + Math.min(6, t.box.h / 2); }
  const back = (1 - Math.pow(Math.min(1, ++f.t / METEOR_FALL), 1.5)) * METEOR_FROM;
  p.x = f.tx - f.face * METEOR_LEAN * back - p.w / 2; p.y = f.ty - back - p.h / 2;
  emberTrail(p);
  if (f.t < METEOR_FALL) return true;
  p.fall = null; p.landed = true; p.vx = f.face * 2; p.vy = 6;
  return false;
}
function emberTrail(p) { G.particles.push({ x: p.x + Math.random() * p.w, y: p.y + Math.random() * p.h, vx: (Math.random() - 0.5) * 0.6, vy: -0.4, life: 16, max: 16, c: Math.random() < 0.5 ? '#ffd060' : '#ff6a2a', s: 2, g: -0.01 }); }
/** Where a great fire lands: over fireBurst's rings and embers. */
function meteorBlast(x, y) {
  const foot = floorUnder(x, y - 2, 34);
  stormFx({ storm: 'burst', big: true, fire: true, x, y, life: 12, c: '#fff0a0', c2: '#ff8a2a' });
  if (foot != null) { stormFx({ storm: 'wave', x, y: foot, r: 8, vr: 3, life: 14, c: '#ffd060' }); stormFx({ storm: 'wave', x, y: foot, r: 4, vr: 2, life: 14, c: '#ff6a2a' }); }
  for (let i = 0; i < 7; i++) G.particles.push({ chunk: ICE_SHARDS[i % ICE_SHARDS.length], hot: true, x, y: y - 2, vx: (i - 3) * 0.9 + (Math.random() - 0.5), vy: -2 - Math.random() * 1.8, g: 0.2, rot: i, spin: i % 2 ? 3 : -4, life: 38, max: 38, bounced: false });
  puff(x, y, 9, '#5a4a4a', 3, 1.4); shake(4); G.lightning = Math.max(G.lightning || 0, 1.5); Sound.sfx('meteorHit');
}
/** The Signature staff's piece of it: it hops on ahead and bursts once more. */
function meteorPiece(x, y, face) {
  const s = { friendly: true, kind: 'fire', x: x + face * 6, y: y - 10, vx: 2.3 * face, vy: -3.2, grav: 0.2, dmg: 1, life: 70, light: true };
  spawnProj(s); s.bounces = 0; s.arc = false;
}

/* ---------------- earth: the boulder ---------------- */
const SPIKES_W = 48, SPIKES_H = 18, BOULDER_STUN = 24;
/** It lands: spikes of stone out of the floor, 1 damage to whatever else stands there. */
function boulderLand(x, y, skipRef) {
  const foot = floorUnder(x, y, 26);
  chips(x, y, 16, 10, 7, true, 1.8); puff(x, foot == null ? y : foot, 10, '#c8ac84', 3.4, 1); Sound.sfx('boulder'); shake(3);
  if (foot == null) return;
  stormFx({ storm: 'wave', x, y: foot, r: 6, vr: 2.6, life: 12, c: '#f0d0a0' });
  for (const [dx, h, d] of [[-17, 18, 3], [17, 18, 3], [0, 24, 0]]) stormFx({ storm: 'pillar', stone: true, x: x + dx, y: foot, w: 14, h, life: 20 + d, late: d });
  const box = { x: x - SPIKES_W / 2, y: foot - SPIKES_H, w: SPIKES_W, h: SPIKES_H };
  for (const t of hittables()) if (t.ref !== skipRef && rectsOverlap(box, t.box)) t.hit(heroDmg(1), Math.sign(t.box.x + t.box.w / 2 - x) || 1, 1, false, { under: true });
}

/* ---------------- air: the gust the blink goes as ---------------- */
const GUST_R = 28, GUST_KB = 2.6;
function blinkGust(ax, bx, y, face) {
  stormFx({ storm: 'whirl', x: ax, y: y + 20, life: 24, seed: G.t }); stormFx({ storm: 'whirl', x: bx, y: y + 20, life: 16, seed: G.t + 9 });
  for (let i = 0; i < 9; i++) stormFx({ storm: 'streak', x: lerp(ax, bx, i / 8), y: y + ((i * 7) % 22) - 1, vx: face * (1.6 + (i % 3)), n: 9 + ((i * 5) % 10), life: 10 + (i % 4) * 3, c: i % 3 ? '#e8f6fa' : '#a8d4e0' });
  // whatever stood close to where he was is blown back: a shove, no harm. Elites and Gatekeepers stand their ground
  windShove(ax, y + 9, GUST_R, GUST_R, -face);
  Sound.sfx('gust');
}
function windShove(x, y, rx, ry, side) {
  for (const e of (G.entry && G.entry.rt.enemies) || []) {
    const dx = e.x + e.w / 2 - x;
    if (e.dead || e.still || e.elite || e.type === 'security' || e.type === 'keeper' || Math.abs(dx) > rx || Math.abs(e.y + e.h / 2 - y) > ry || frozenSolid(e)) continue;
    const away = Math.sign(dx) || side;
    if (WALKERS.has(e.type)) { e.vx = away * GUST_KB; e.vy = -1.2; e.st = Math.max(e.st || 0, 10); } else if (e.type !== 'spider' && e.type !== 'warlock') e.kvx = (e.kvx || 0) + away * GUST_KB * FLIER_KB;
  }
}
/** His second jump, once in the air (user 2026-12-24: "give the wizard a double jump that uses air ... I like the idea of
 *  Robin's Up+B from super smash bros ultimate"): a blast of wind straight down throws him up, as high as the rogue's flip
 *  whether the key is held or not (held, he glides from the top), and shoves away what is under him. No harm done by it. */
const WIND_UP = 16, WIND_REACH = 46;
function windJump(h) {
  const x = h.x + h.w / 2, y = h.y + h.h, foot = floorUnder(x, y, WIND_REACH);
  h.vy = -PHYS.dblJumpV; h.airJumps--; h.jumpBuf = 0; h.windT = WIND_UP; h.gliding = false;
  stormFx({ storm: 'whirl', x, y: (foot == null ? y + 34 : foot), life: 24, seed: G.t, tall: true });
  for (let i = 0; i < 6; i++) stormFx({ storm: 'fall', x: x - 13 + i * 5.2, y: y + ((i * 5) % 9), vy: 3 + (i % 3) * 1.3, n: 8 + ((i * 5) % 9), life: 9 + (i % 4) * 2, c: i % 3 ? '#e8f6fa' : '#a8d4e0' });
  stormFx({ storm: 'blade', x, y: y + 6, n: 14, life: 11 }); stormFx({ storm: 'blade', x, y: y + 4, n: 11, life: 15, late: 4 });
  stormFx({ storm: 'wave', x, y: y + 2, r: 6, vr: 1.8, life: 9, c: '#ffffff' });
  if (foot != null) { stormFx({ storm: 'wave', x, y: foot, r: 8, vr: 2.6, life: 12, c: '#e8f6fa' }); puff(x, foot, 10, '#d8e4e8', 3.6, 0.6); }
  windShove(x, y + WIND_REACH / 2, 24, WIND_REACH / 2 + 8, h.face);
  Sound.sfx('gust');
}

/* ---------------- moving and drawing them ---------------- */
function stormStep(p) {
  if (p.storm !== 'pillar' || p.life !== 7) return;
  if (p.stone) puff(p.x, p.y - 4, 3, '#c8ac84', 1.6, 0.5); else chips(p.x, p.gem ? p.y : p.y - p.h * 0.5, p.w, p.h * 0.6, 4, false, 0.8); // it falls apart
}
/** A pillar as far out of the ground as its age says, base at (x, y). */
function drawPillar(g, spr, over, x, y, age, clear) {
  const k = age < 1 ? 0.3 : age < 2 ? 0.7 : age < 4 ? 1.08 : 1, h = Math.min(spr.h, Math.round(spr.h * k)), up = Math.round(spr.h * k) - h, X = x - (spr.w >> 1);
  if (clear) g.globalAlpha = clear;
  g.drawImage(spr.r, 0, 0, spr.w, h, X, y - h - up + 1, spr.w, h);
  g.globalAlpha = 1;
  if (over) g.drawImage(over.r, 0, 0, spr.w, h, X, y - h - up + 1, spr.w, h);
  if (age < 3) { g.globalAlpha = 0.8 - age * 0.25; g.drawImage(spr.fr, 0, 0, spr.w, h, X, y - h - up + 1, spr.w, h); g.globalAlpha = 1; }
}
function drawGem(g, spr, over, x, y, age, clear) {
  const k = age < 1 ? 0.5 : age < 2 ? 0.8 : 1, w = Math.round(spr.w * k), h = Math.round(spr.h * k), X = x - (w >> 1), Y = y - (h >> 1);
  if (clear) g.globalAlpha = clear;
  g.drawImage(age < 2 ? spr.fr : spr.r, X, Y, w, h); g.globalAlpha = 1;
  if (over && age >= 2) g.drawImage(over.r, X, Y, w, h);
}
function drawStormFx(g, p, x, y) {
  const d = painter(g), age = p.max - p.life, a = p.life / p.max;
  switch (p.storm) {
    case 'pillar': {
      const at = age - (p.late || 0); if (at < 0 || (p.life < 7 && p.life % 2)) break;
      if (p.gem) drawGem(g, gemSprite(p.w, p.h), null, x, y, at, 0.9); else drawPillar(g, pillarSprite(p.w, p.h, p.stone), null, x, y, at, p.stone ? 1 : 0.9);
      break;
    }
    case 'burst': { // a hard star of light, then its points alone
      const R = (p.fire ? 24 : p.big ? 17 : 10) + age * (p.big ? 1.6 : 1), n = p.big ? 10 : 8;
      if (a > 0.6) { d.disk(x, y, Math.round(R * 0.62), p.c2); d.disk(x, y, Math.round(R * 0.42), p.c); }
      for (let i = 0; i < n; i++) {
        const an = (i * Math.PI * 2) / n + 0.2, r0 = R * (a > 0.6 ? 0.3 : 0.75), r1 = R * (i % 2 ? 1 : 1.35);
        for (let r = r0; r < r1; r++) { const q = (r - r0) / Math.max(1, r1 - r0); d.r(Math.round(x + Math.cos(an) * r), Math.round(y + Math.sin(an) * r), q < 0.5 && a > 0.4 ? 2 : 1, q < 0.5 && a > 0.4 ? 2 : 1, q < 0.4 ? p.c : p.c2); }
      }
      break;
    }
    case 'wave': { // a ring lying on the ground
      g.globalAlpha = Math.min(1, a * 1.4); g.fillStyle = p.c;
      const ry = Math.max(1, p.r * 0.22);
      for (let i = 0; i < 40; i++) { const an = (i * Math.PI) / 20; g.fillRect(Math.round(x + Math.cos(an) * p.r), Math.round(y - 1 + Math.sin(an) * ry), 2, 1); }
      g.globalAlpha = 1; break;
    }
    case 'whirl': { // a small whirlwind, wider at the top
      g.globalAlpha = Math.min(1, a * 1.6);
      const n = p.tall ? 9 : 6;
      for (let i = 0; i < n; i++) { // each turn of it one unbroken sweep, bright in front and dim behind
        const yy = y - 1 - i * 4, r = 3 + i * (p.tall ? 1.5 : 2.1), ph = G.t * 0.5 - i * 0.9 + (p.seed % 7), step = 0.9 / r;
        for (let an = ph; an < ph + 4.2; an += step) { const s = Math.sin(an), k = (an - ph) / 4.2; d.r(Math.round(x + Math.cos(an) * r), Math.round(yy + s * r * 0.28), 1, s > 0 && k > 0.35 ? 2 : 1, s > 0 ? (k > 0.6 ? '#ffffff' : '#d4ecf2') : '#8ab8c6'); }
      }
      g.globalAlpha = 1; break;
    }
    case 'blade': { // a crescent of wind, driven down
      if (age < (p.late || 0)) break;
      const yy = y + (age - (p.late || 0)) * 5, w = Math.round(p.n * (0.7 + 0.5 * (1 - a))); g.globalAlpha = Math.min(1, a * 2);
      for (let i = -w; i <= w; i++) { const q = Math.abs(i) / w, up = Math.round(q * q * w * 0.75), th = Math.max(1, Math.round((1 - q * q) * 5)); d.r(x + i, yy - up - th + 1, 1, th, '#a8d4e0'); d.r(x + i, yy - up, 1, Math.max(1, th >> 1), '#ffffff'); }
      g.globalAlpha = 1; break;
    }
    case 'fall': g.globalAlpha = Math.min(1, a * 1.5); d.r(x, y - p.n, 1, p.n, p.c); g.globalAlpha = 1; break;
    case 'streak': g.globalAlpha = Math.min(1, a * 1.5); d.r(p.vx > 0 ? x - p.n : x, y, p.n, 1, p.c); g.globalAlpha = 1; break;
    case 'cloud': {
      const grow = Math.min(1, (age + 2) / BOLT_CALL), lit = age >= BOLT_CALL && age < BOLT_CALL + 7 && age % 3 < 2;
      g.globalAlpha = p.life < 14 ? p.life / 14 : 1;
      for (const [k, col] of [[1, '#1a1034'], [0, lit ? '#8a6ae0' : '#3a2866']]) for (let i = 0; i < 7; i++) {
        const u = i / 6 - 0.5, r = (12 - Math.abs(u) * 12 + ((i * 5) % 4)) * grow; d.disk(Math.round(x + u * 66 * grow), Math.round(4 + ((i * 7) % 5) + Math.sin(G.t * 0.1 + i)), Math.max(1, Math.round(r + k * 2)), col);
      }
      for (let i = 0; i < 5; i++) { const u = i / 4 - 0.5; d.disk(Math.round(x + u * 44 * grow), 2 + ((i * 3) % 4), Math.max(1, Math.round((7 - Math.abs(u) * 6) * grow)), lit ? '#e8dcff' : '#5a4494'); }
      g.globalAlpha = 1; break;
    }
    default: break;
  }
}
/** A jagged line through pts, wd px thick. */
function drawZapPath(g, pts, wd, col) {
  g.fillStyle = col;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i], n = Math.max(1, Math.round(Math.max(Math.abs(bx - ax), Math.abs(by - ay))));
    for (let s = 0; s <= n; s++) g.fillRect(Math.round(lerp(ax, bx, s / n)) - (wd >> 1), Math.round(lerp(ay, by, s / n)) - (wd >> 1), wd, wd);
  }
}
/** The bolt, from the storm (or, aimed up, out of the staff): a violet glow, a white-hot core, and forks off both sides. */
function drawStormBolt(g, p, mx, by, topY) {
  const old = p.life < BOLT_LIFE * 0.5; if (old && p.t % 3 === 0) return;
  const f = Math.floor(p.t / 3), pts = boltPath(mx, by, p.seed, f, topY), d = painter(g), n = pts.length, down = p.sky ? -1 : 1, forks = [];
  for (let b = 0; b < (p.sky ? 4 : 6); b++) {
    const hs = hashStr(p.seed + ':b' + b + ':' + f) >>> 0, dir = b % 2 ? 1 : -1; let [fx, fy] = pts[clamp(Math.round(((b + 0.6) * n) / (p.sky ? 4.4 : 6.4)), 0, n - 1)]; const q = [[fx, fy]];
    for (let s = 0; s < 3 + (hs % 4); s++) { fx += dir * (4 + ((hs >> (s * 2 + 2)) % 7)); fy += down * (3 + ((hs >> (s * 3 + 1)) % 7)); if (!p.sky && fy > by - 4) break; q.push([fx, fy]); }
    if (q.length > 1) forks.push(q);
  }
  if (!old) { g.globalAlpha = 0.35; drawBoltPath(g, pts, 13, () => '#5a2ad8'); g.globalAlpha = 1; }
  if (!old) for (const q of forks) { drawZapPath(g, q, 3, '#9a6aff'); drawZapPath(g, q, 1, '#ffffff'); }
  drawBoltPath(g, pts, old ? 3 : 7, () => '#9a6aff'); drawBoltPath(g, pts, old ? 1 : 4, (i) => ((i + Math.floor(p.t / 2)) % 3 ? '#ffffff' : '#fff07a'));
  if (p.t < 5 && !p.sky) { d.r(mx - 9, by - 1, 19, 2, '#ffffff'); d.r(mx - 5, by - 4, 11, 3, '#fff07a'); d.r(mx - 14, by + 1, 29, 1, '#b08aff'); }
}
function drawSlab(g, p, x, y, right) {
  const s = slabSprite(), d = painter(g), f = right ? 1 : -1, cx = x + Math.round(p.w / 2), cy = y + Math.round(p.h / 2);
  for (let i = 0; i < 4; i++) { const n = Math.min(p.t * 4, 10 + ((i * 7 + p.t) % 9)); d.r(right ? cx - 9 - n : cx + 9, cy - 5 + i * 3, n, 1, i % 2 ? '#f0d0a0' : '#c8ac84'); }
  g.save(); g.translate(cx, cy); g.rotate(f * (Math.floor(p.t / 4) % 4) * Math.PI / 2); g.drawImage(right ? s.r : s.l, -9, -7); g.restore();
  if (p.t < 3) { g.globalAlpha = 0.7; g.drawImage(right ? s.fr : s.fl, cx - 9, cy - 7); g.globalAlpha = 1; }
}
function drawBoulder(g, p, x, y) {
  const s = boulderSprite(), d = painter(g), cx = x + Math.round(p.w / 2), cy = y + Math.round(p.h / 2);
  for (let i = 0; i < 4; i++) { const n = Math.min(p.t * 4, 12 + ((i * 5 + p.t) % 8)); d.r(cx - 8 + i * 5, cy - 10 - n, 1, n, i % 2 ? '#f0d0a0' : '#c8ac84'); }
  g.save(); g.translate(cx, cy); g.rotate((Math.floor(p.t / 5) % 4) * Math.PI / 2); g.drawImage(s.r, -11, -11); g.restore();
}
function drawIceStar(g, p, x, y) {
  const s = (k) => starSprite((Math.floor(p.t / 2) + k) % 3), cx = x + Math.round(p.w / 2) - 11, cy = y + Math.round(p.h / 2) - 11;
  for (const [k, a] of [[3, 0.2], [2, 0.35], [1, 0.55]]) if (p.t > k * 2) { g.globalAlpha = a; g.drawImage(s(k).r, Math.round(cx - p.vx * k * 2), Math.round(cy - p.vy * k * 2)); }
  g.globalAlpha = 1; g.drawImage(s(0).r, cx, cy);
}
/** The meteor and its tail; while it falls on somebody, a ring closes in on the ground where it will land. */
function drawMeteor(g, p, x, y, ox, oy) {
  const d = painter(g), cx = x + Math.round(p.w / 2), cy = y + Math.round(p.h / 2), F = p.fall, v = F ? [F.face * METEOR_LEAN, 1] : [p.vx, p.vy], l = Math.hypot(v[0], v[1]) || 1, ux = v[0] / l, uy = v[1] / l;
  if (F) {
    const mx = Math.round(F.tx - ox), foot = floorUnder(F.tx, F.ty, 60), my = Math.round((foot == null ? F.ty : foot) - oy), k = F.t / METEOR_FALL, r = 26 - 12 * k;
    for (let i = 0; i < 24; i++) { const an = (i * Math.PI) / 12 + G.t * 0.08; if (i % 3) d.r(Math.round(mx + Math.cos(an) * r), Math.round(my - 1 + Math.sin(an) * r * 0.25), 2, 1, G.t % 6 < 3 ? '#ffd060' : '#ff6a2a'); }
  }
  for (const [n, r0, col] of [[20, 10, '#a02a1a'], [17, 9, '#e8501a'], [13, 7, '#ff8a2a'], [9, 5, '#ffd060']]) for (let i = n; i >= 1; i--) {
    const u = i / (n + 1), w = Math.sin(p.t * 0.9 + i * 0.7) * 2.4 * u, r = Math.max(1, Math.round(r0 * Math.pow(1 - u, 0.8) + ((p.t + i * 3) % 4 === 0 ? 1 : 0)));
    d.disk(Math.round(cx - ux * i * 3.4 - uy * w), Math.round(cy - uy * i * 3.4 + ux * w), r, col);
  }
  d.disk(Math.round(cx + ux * 2), Math.round(cy + uy * 2), 11, '#ff8a2a'); d.disk(Math.round(cx + ux * 2), Math.round(cy + uy * 2), 9, '#fff0a0');
  g.save(); g.translate(cx, cy); g.rotate((Math.floor(p.t / 4) % 4) * Math.PI / 2); g.drawImage(meteorSprite().r, -11, -11); g.restore();
}
/** A foe frozen solid, in its pillar (or in the air, its star of shards): over it, half clear, its edges bright. */
function drawFrozen(g, e, ox, oy) {
  const age = G.t - (e.iceAt || 0), x = Math.round(e.x + e.w / 2 - ox);
  if (e.iceFloor == null) drawGem(g, gemSprite(e.w + 14, e.h + 20), gemSprite(e.w + 14, e.h + 20, true), x, Math.round(e.y + e.h / 2 - oy), age, 0.68);
  else drawPillar(g, pillarSprite(e.w + 14, e.h + 24), pillarSprite(e.w + 14, e.h + 24, false, true), x, Math.round(e.y + e.h - oy) + 1, age, 0.68);
}
