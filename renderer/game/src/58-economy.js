/* ==========================================================================
 * Economy (user request 2026-12-18)
 * - Breakable props (vases, crates, boxes, barrels) that drop an item from DROP_TABLE.
 * - The stash the page saves: a coins wallet, scrap, the blacksmith's upgrades, the snacks (58-snacks.js).
 *   setStash() puts it in, a 'stash' event reports every change.
 * - Enemy and boss health that grows with the level number; the blacksmith's damage bonus.
 * ========================================================================== */

/* ---------------- tuning ---------------- */
/** What a broken prop drops, by weight (user's starting table: 50% scrap, 30% coin, 20% heart). */
const DROP_TABLE = [['scrap', 50], ['coin', 30], ['heart', 20]];
/** Boss health multiplier (other enemies' too until 2026-12-23: FOE_TRICKS, 50-entities.js) for the level's number (seq 0 = the first level). +10% a level up to level 10
 *  (2x), then +2% a level, stopping at 3x (reached at seq 60). Was +10% a level with no limit, which reached 11x by
 *  level 100 for players who log many applications (balance pass, user choice 2026-12-19). */
const HP_FAST_LEVELS = 10, HP_FAST_STEP = 0.1, HP_SLOW_STEP = 0.02, HP_SCALE_MAX = 3;
function hpScale(seq) {
  const s = Math.max(0, Number(seq) || 0);
  if (s <= HP_FAST_LEVELS) return 1 + HP_FAST_STEP * s;
  return Math.min(HP_SCALE_MAX, 1 + HP_FAST_STEP * HP_FAST_LEVELS + HP_SLOW_STEP * (s - HP_FAST_LEVELS));
}
/** Scrap for the next blacksmith upgrade: 10, then 5 more each time (10, 15, 20, ...). */
function smithCost(level) { return 10 + 5 * Math.max(0, level || 0); }
/** Each sharpening adds 25% of an attack's own damage (balance pass 2026-12-19; was a flat +1 a hit, which helped the
 *  fast 1-damage attacks of the rogue, ranger and monk about twice as much as the knight's and wizard's 2-damage ones,
 *  and counted once per arrow in the flip volley). Damage can be fractional (quarters); enemy health is too. */
const SMITH_PCT = 0.25;

// What the old hotbar's items cost: a save from before 2026-12-23 gets its coins back for them (cleanStash).
const OLD_PRICES = { potion: 30, elixir: 80, tonic: 50, whetstone: 60, ward: 90, bomb: 40, feather: 150 };

/* ---------------- the stash ---------------- */
function emptyStash() { return { coins: 0, scrap: 0, smith: 0, snacks: {}, place: null, falls: null, found: [], looted: { day: '', z: {} } }; } // (found: 59-secrets.js)

/* ---------------- daily restock (user request 2026-12-18) ----------------
 * A level's breakables restock once a day: the ones broken today stay broken (as debris) when the level is replayed,
 * so players can farm a little by replaying levels but not forever. looted = { day: 'YYYY-MM-DD' (local),
 * z: { zoneId: [indexes broken today] } }; a new day empties it.
 * Coins have no such limit here: every play pays them all (user, 2026-12-23: "rule 3.7 with coins once a day doesn't really
 * apply to the standalone game anymore"; they went in the purse once a day from 2026-12-19, made for the job search app). */
const LOOT_MAX_ZONES = 500, LOOT_MAX_IDX = 100;
function lootDay() {
  if (G.lootDay) return G.lootDay; // dev override
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function lootKeyOk(k) { return typeof k === 'string' && /^[A-Za-z0-9_.:-]{1,80}$/.test(k) && k !== '__proto__' && k !== 'constructor' && k !== 'prototype'; }
/** { zoneId: [indexes] } with good keys and whole indexes in 0..max-1, each once. */
function cleanIdxMap(m, max) {
  const o = {};
  if (!m || typeof m !== 'object' || Array.isArray(m)) return o;
  for (const k of Object.keys(m).slice(0, LOOT_MAX_ZONES)) {
    if (!lootKeyOk(k) || !Array.isArray(m[k])) continue;
    o[k] = [...new Set(m[k].map((n) => Math.floor(Number(n))).filter((n) => n >= 0 && n < max))];
  }
  return o;
}
function cleanLooted(l) {
  const o = { day: '', z: {} };
  if (!l || typeof l !== 'object') return o;
  if (typeof l.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(l.day)) o.day = l.day;
  o.z = cleanIdxMap(l.z, LOOT_MAX_IDX);
  return o;
}
/** Today's record, emptied first if the day has changed. */
function lootedToday() {
  const s = G.stash, day = lootDay();
  if (!s.looted || s.looted.day !== day) s.looted = { day, z: {} };
  return s.looted;
}
function cleanStash(s) {
  const o = emptyStash();
  if (!s || typeof s !== 'object') return o;
  const n = (v) => Math.max(0, Math.min(999999, Math.floor(Number(v) || 0)));
  o.coins = n(s.coins); o.scrap = n(s.scrap); o.smith = Math.min(99, n(s.smith));
  o.looted = cleanLooted(s.looted);
  if (Array.isArray(s.found)) o.found = FIND_IDS.filter((id) => s.found.includes(id)).concat([...new Set(s.found)].filter((k) => typeof k === 'string' && TREATS[k.split('@')[0]] && lootKeyOk(k.split('@')[1])).slice(0, 60));
  if (Array.isArray(s.hotbar)) for (const it of s.hotbar.slice(0, 4)) if (it && OLD_PRICES[it.id]) o.coins = n(o.coins + OLD_PRICES[it.id] * Math.min(5, n(it.n)));
  // (58-snacks.js: the snacks had in each level not beaten yet, the place kept at a water cooler, the losses to a boss)
  const sn = s.snacks && typeof s.snacks === 'object' && !Array.isArray(s.snacks) ? s.snacks : {};
  for (const z of Object.keys(sn).slice(0, 60)) if (lootKeyOk(z) && Array.isArray(sn[z])) o.snacks[z] = SNACK_IDS.filter((id) => sn[z].includes(id));
  const p = s.place, f = s.falls;
  if (p && typeof p === 'object' && lootKeyOk(p.z)) o.place = { z: p.z, at: p.at == null ? -1 : n(p.at), gone: cleanIdxMap({ p: p.gone }, 999).p || [], posted: cleanIdxMap({ p: p.posted }, 99).p || [], boss: p.boss === true, taken: cleanIdxMap({ p: p.taken }, 999).p || [], coins: n(p.coins), damage: n(p.damage), frames: n(p.frames) };
  if (f && typeof f === 'object' && lootKeyOk(f.z)) o.falls = { z: f.z, n: n(f.n), sent: f.sent === true };
  return o;
}

/** Tell the app (it saves the stash). */
function stashChanged() { emit({ type: 'stash', stash: JSON.parse(JSON.stringify(G.stash)) }); }

function addCoins(n) { G.stash.coins += n; stashChanged(); }

/** The damage a hero attack of `base` damage deals: +25% of base per blacksmith sharpening, and as much again for jerky
 *  (58-snacks.js). Bases are whole numbers, so results are exact quarters. */
function heroDmg(base) { return base * (1 + SMITH_PCT * (G.stash ? G.stash.smith : 0) + (snackOn('jerky') ? JERKY_PCT : 0)); }
/** A damage number as shown over a hit: whole numbers as they are, fractions to one decimal (1.25 -> 1.3). */
function dmgLabel(d) { return Number.isInteger(d) ? String(d) : String(Math.round(d * 10) / 10); }

/* ---------------- breakable props ---------------- */
const BREAKABLE_DEF = {
  vase: { w: 10, h: 14, hp: 1 },
  box: { w: 10, h: 9, hp: 1 },
  crate: { w: 14, h: 14, hp: 2 },
  barrel: { w: 12, h: 15, hp: 2 },
};
const BIOME_BREAKABLES = {
  forest: ['crate', 'barrel', 'box'], caves: ['vase', 'crate', 'vase'], desert: ['vase', 'vase', 'box'],
  snow: ['crate', 'box', 'barrel'], swamp: ['barrel', 'vase', 'crate'], sky: ['vase', 'box', 'box'], autumn: ['crate', 'barrel', 'vase'],
  hell: ['box', 'box', 'crate'], // archive boxes
};

/** Scatter breakables on flat ground (its own RNG, so the rest of the layout doesn't change). */
function placeBreakables(geo, seg, leadEnd) {
  geo.breakables = [];
  const H = geo.heights, rng = makeRng(((seg.seed >>> 0) ^ 0xB0C5B0C5) >>> 0);
  const kinds = BIOME_BREAKABLES[seg.biome] || BIOME_BREAKABLES.forest;
  const cps = geo.checkpoints.map((p) => Math.floor(p.x / TILE));
  const foes = geo.enemies.map((e) => Math.floor(e.x / TILE));
  const props = geo.props.map((p) => Math.floor(p.x / TILE));
  const ok = (c) => H[c] && H[c - 1] === H[c] && H[c + 1] === H[c] && !geo.hzCols.has(c) && !geo.hzCols.has(c - 1) && !geo.hzCols.has(c + 1)
    && !cps.some((p) => Math.abs(p - c) < 3) && !foes.some((p) => Math.abs(p - c) < 2) && !props.some((p) => Math.abs(p - c) < 2)
    && (!geo.plat || !geo.plat[(ROWS - H[c] - 1) * geo.len + c]);
  let want = Math.max(4, Math.floor((leadEnd - 14) / 16)), last = 11, tries = 0;
  while (want > 0 && tries++ < 400) {
    const c = last + rng.int(7, 19);
    if (c >= leadEnd - 2) break;
    if (!ok(c)) { last = c - 5; continue; }
    const n = rng.next() < 0.3 ? 2 : 1, y = surfY(H[c]);
    for (let k = 0; k < n; k++) geo.breakables.push({ kind: rng.pick(kinds), x: c * TILE + 8 + (n === 2 ? (k ? 5 : -5) : 0), y });
    last = c; want--;
  }
}

function makeBreakables(geo, zoneId) {
  // the ones broken here today start broken: daily restock
  const gone = new Set((zoneId && lootKeyOk(zoneId) && lootedToday().z[zoneId]) || []);
  return (geo.breakables || []).map((b, i) => { const D = BREAKABLE_DEF[b.kind] || BREAKABLE_DEF.crate; return { i, kind: b.kind, x: b.x, y: b.y, w: D.w, h: D.h, hp: D.hp, dead: gone.has(i), wob: 0, flash: 0, ref: {} }; });
}

/** Hittable entries for the breakables on screen (they join hittables()). */
function breakableHittables(rt) {
  const out = [], camL = G.cam.x - 40, camR = G.cam.x + W + 40;
  for (const b of rt.breakables || []) {
    if (b.dead || b.x < camL || b.x > camR) continue;
    out.push({ ref: b.ref, box: { x: b.x - b.w / 2, y: b.y - b.h, w: b.w, h: b.h }, hit: (d, dir) => hitBreakable(rt, b, d, dir) });
  }
  return out;
}

const BREAK_COLORS = { vase: ['#c8743c', '#8a4a24', '#f0b070'], box: ['#c8a060', '#8a6a3a', '#e8d0a0'], crate: ['#a8743a', '#6a4422', '#d8a868'], barrel: ['#8a5a2a', '#5a3a1a', '#9aa0a8'] };

/** The knight's shield charge smashes every breakable it touches in one go and keeps going (user report 2026-12-19:
 *  a crate takes 2 hits, so the 1-damage charge used to stop dead on it). Returns how many broke. */
function smashBreakables(box, dir) {
  const h = G.hero; let n = 0;
  for (const a of G.activeList) for (const b of a.rt.breakables || []) {
    if (b.dead || h.hitIds.has(b.ref)) continue;
    if (!rectsOverlap(box, { x: b.x - b.w / 2, y: b.y - b.h, w: b.w, h: b.h })) continue;
    h.hitIds.add(b.ref); hitBreakable(a.rt, b, b.hp, dir); n++;
  }
  if (n) { shake(1); hitstop(2); }
  return n;
}

function hitBreakable(rt, b, dmg, dir) {
  b.hp -= Math.max(1, dmg || 1);
  b.wob = 6 * (dir || 1); b.flash = 6;
  if (b.hp > 0) { Sound.sfx('dummy'); return true; }
  b.dead = true;
  // remember it for today (daily restock); the stash event saves it
  if (rt.zoneId && lootKeyOk(rt.zoneId) && b.i < LOOT_MAX_IDX) {
    const L = lootedToday(), list = L.z[rt.zoneId] || (L.z[rt.zoneId] = []);
    if (!list.includes(b.i)) { list.push(b.i); stashChanged(); }
  }
  const cols = BREAK_COLORS[b.kind] || BREAK_COLORS.crate, cy = b.y - b.h / 2;
  for (let i = 0; i < 12; i++) {
    G.particles.push({ x: b.x + (Math.random() - 0.5) * b.w, y: cy + (Math.random() - 0.5) * b.h, vx: (Math.random() - 0.5) * 3 + dir * 0.6, vy: -1.5 - Math.random() * 2, life: 30 + Math.random() * 14, max: 44, c: cols[i % cols.length], s: Math.random() < 0.5 ? 2 : 1, g: 0.18 });
  }
  puff(b.x, b.y - 3, 4, '#d8ccb8', 1.4, 0.4);
  Sound.sfx(b.kind === 'vase' ? 'shatter' : 'crack');
  // roll the drop table
  const kind = rollDrop();
  if (kind) spawnDrop(rt, kind, b.x, cy);
  return true;
}

function rollDrop() {
  const total = DROP_TABLE.reduce((s, e) => s + e[1], 0);
  let r = Math.random() * total;
  for (const [kind, w] of DROP_TABLE) { if ((r -= w) < 0) return kind; }
  return null;
}

/* ---------------- drops (scrap, coins, hearts) ---------------- */
function spawnDrop(rt, kind, x, y) {
  if (!rt.drops) rt.drops = [];
  rt.drops.push({ kind, x, y, vx: (Math.random() - 0.5) * 1.6, vy: -2.6, t: 0, taken: false });
}

function updateDrops(rt) {
  const h = G.hero;
  if (!rt.drops || !rt.drops.length) return;
  const hx = h.x + h.w / 2, hy = h.y + h.h / 2;
  for (const c of rt.drops) {
    if (c.taken) continue;
    c.t++;
    const near = Math.hypot(hx - c.x, hy - c.y) < 56, wait = c.kind === 'heart' && h.hearts >= h.maxHearts; // (a heart waits until it's needed)
    if (c.t > 26 && near && h.dead === 0 && !wait && !c.set) {
      // drifts to the hero once it has landed and they're close
      const dx = hx - c.x, dy = hy - c.y, d = Math.hypot(dx, dy) || 1, sp = Math.min(5, 1 + (c.t - 26) * 0.1);
      c.x += (dx / d) * sp; c.y += (dy / d) * sp;
    } else {
      c.vy = Math.min(c.vy + gravityNow(), 4);
      c.x += c.vx;
      if (tileAtPx(c.x, c.y) === 1) { c.x -= c.vx; c.vx = -c.vx * 0.5; }
      c.y += c.vy;
      if (c.vy > 0 && tileAtPx(c.x, c.y + 4) === 1) { c.y = Math.floor((c.y + 4) / TILE) * TILE - 4; c.vy = -c.vy * 0.4; c.vx *= 0.6; }
      if (c.y > WORLD_H + 20) { c.taken = true; continue; }
    }
    if (h.dead === 0 && !wait && c.t > 0 && reaches(hx, hy, c.x, c.y)) collectDrop(c);
  }
  rt.drops = rt.drops.filter((c) => !c.taken);
}

function collectDrop(c) {
  const h = G.hero;
  c.taken = true;
  switch (c.kind) {
    case 'scrap':
      G.stash.scrap++; stashChanged();
      Sound.sfx('clink'); floatText(c.x, c.y - 8, '+1 SCRAP', '#c8d0e0');
      sparks(c.x, c.y, 4, ['#c8d0e0', '#ffffff', '#8a94b0'], 1.1);
      break;
    case 'coin':
      pocketCoins(1);
      Sound.sfx('coin'); sparks(c.x, c.y, 5, ['#fff4b0', '#f0c040', '#ffffff'], 1.2);
      break;
    case 'heart':
      h.hearts = Math.min(h.maxHearts, h.hearts + 1); floatText(c.x, c.y - 8, '+1 HEART', '#ff9aaa');
      if (c.set && G.run) G.run.heartsTaken.push(c); // (heartsBack)
      Sound.sfx('rest'); sparks(c.x, c.y, 5, ['#ff6a7a', '#ffd0d8', '#ffffff'], 1.1);
      break;
    case 'capsule': giveSnack(G.level.zone.id, c.id); Sound.sfx('loot'); break; // (sendCapsule)
    default: break;
  }
}

/* ---------------- drawing ---------------- */
const ECON_SPR = new Map();
function econSprite(key, w, h, draw) {
  let s = ECON_SPR.get(key);
  if (s) return s;
  const c = makeCanvas(w + 2, h + 2);
  draw(painter(ctx2d(c)), 1, 1);
  outlineCanvas(c, '#140c1c');
  s = { c, w: w + 2, h: h + 2 };
  ECON_SPR.set(key, s);
  return s;
}

const VASE_CLAY = { desert: ['#d8945a', '#a0602e', '#f0c088'], caves: ['#8a7a9a', '#5a4a6a', '#b0a0c8'], sky: ['#e0e0f0', '#a0a0c0', '#ffffff'], swamp: ['#6a8a5a', '#44603a', '#9ab888'], snow: ['#9ab0d0', '#6a80a0', '#d0e0f0'] };

function breakableSprite(kind, biome) {
  const D = BREAKABLE_DEF[kind] || BREAKABLE_DEF.crate;
  return econSprite('brk|' + kind + '|' + biome, D.w, D.h, (d, x, y) => {
    const w = D.w, h = D.h;
    if (kind === 'vase') {
      const [c, cd, cl] = VASE_CLAY[biome] || ['#c8743c', '#8a4a24', '#f0b070'];
      d.r(x + 3, y, 4, 2, cd); d.r(x + 2, y, 6, 1, c);
      d.r(x + 1, y + 2, 8, 2, c); d.r(x, y + 4, 10, 7, c); d.r(x + 1, y + 11, 8, 2, c); d.r(x + 2, y + 13, 6, 1, cd);
      d.r(x, y + 4, 2, 7, cd); d.r(x + 7, y + 5, 1, 4, cl);
      d.r(x, y + 7, 10, 1, cd); d.r(x + 2, y + 6, 1, 1, cl); d.r(x + 5, y + 6, 1, 1, cl);
    } else if (kind === 'box') {
      d.r(x, y, w, h, '#c8a060'); d.r(x, y, w, 1, '#e8d0a0'); d.r(x, y + h - 1, w, 1, '#8a6a3a'); d.r(x, y, 1, h, '#a8844a');
      d.r(x + 4, y, 2, h, '#e0c890'); d.r(x + 2, y + 3, 6, 1, '#8a6a3a');
    } else if (kind === 'crate') {
      const snow = biome === 'snow';
      d.r(x, y, w, h, '#a8743a'); d.r(x, y, w, 2, '#6a4422'); d.r(x, y + h - 2, w, 2, '#6a4422'); d.r(x, y, 2, h, '#6a4422'); d.r(x + w - 2, y, 2, h, '#6a4422');
      for (let i = 0; i < w - 4; i++) { d.p(x + 2 + i, y + 2 + Math.round((i * (h - 5)) / (w - 5)), '#6a4422'); d.p(x + w - 3 - i, y + 2 + Math.round((i * (h - 5)) / (w - 5)), '#7a5028'); }
      d.r(x + 2, y + 2, w - 4, 1, '#d8a868');
      if (snow) { d.r(x, y - 1, w, 2, '#f0f8ff'); d.r(x + 2, y + 1, 3, 1, '#f0f8ff'); }
    } else {
      // barrel
      d.r(x + 1, y, w - 2, h, '#8a5a2a'); d.r(x, y + 2, w, h - 4, '#8a5a2a');
      d.r(x + 3, y + 1, 1, h - 2, '#6a4422'); d.r(x + 7, y + 1, 1, h - 2, '#6a4422'); d.r(x + 9, y + 2, 1, h - 4, '#a87440');
      d.r(x, y + 2, w, 2, '#9aa0a8'); d.r(x, y + h - 4, w, 2, '#9aa0a8'); d.r(x, y + 2, w, 1, '#c8d0d8');
      d.r(x + 1, y, w - 2, 1, '#5a3a1a');
    }
  });
}

/** A twinkle on a breakable every ~2 s, at a different spot each time, so it reads as something to smash
 *  (user request 2026-12-18). Each one has its own timing, so they don't all flash together. */
const TWINKLE_EVERY = 130, TWINKLE_LEN = 18;
function drawTwinkle(g, b, x, y) {
  const t = G.t + Math.floor(b.x * 3), ph = t % TWINKLE_EVERY;
  if (ph >= TWINKLE_LEN) return;
  const n = Math.floor(t / TWINKLE_EVERY), d = painter(g), c = '#fff4b0';
  const sx = x - Math.floor(b.w / 2) + 2 + ((n * 7 + b.i * 5) % Math.max(1, b.w - 4));
  const sy = y - b.h + 2 + ((n * 3 + b.i) % Math.max(1, Math.floor(b.h / 2)));
  d.p(sx, sy, '#ffffff');
  if (ph >= 4 && ph < 14) { d.p(sx - 1, sy, c); d.p(sx + 1, sy, c); d.p(sx, sy - 1, c); d.p(sx, sy + 1, c); }
  if (ph >= 7 && ph < 11) { g.globalAlpha = 0.6; d.p(sx - 2, sy, c); d.p(sx + 2, sy, c); d.p(sx, sy - 2, c); d.p(sx, sy + 2, c); g.globalAlpha = 1; }
}

/** A low pile of shards where a breakable stood (it restocks tomorrow). */
function drawDebris(g, b, x, y) {
  const c = BREAK_COLORS[b.kind] || BREAK_COLORS.crate, d = painter(g), half = Math.floor(b.w / 2);
  for (let i = 0; i < 8; i++) {
    const s = (Math.floor(b.x) * 7 + i * 13) % 17, px = x - half + ((s * 5 + i * 3) % b.w), ph = 1 + (s % 2);
    d.r(px, y - ph + 1, i % 3 === 0 ? 2 : 1, ph, c[i % c.length]);
  }
}

function drawBreakables(g, rt, cx, cy, biome) {
  for (const b of rt.breakables || []) {
    const x = Math.round(b.x - cx), y = Math.round(b.y - cy);
    if (x < -20 || x > W + 20) continue;
    if (b.dead) { drawDebris(g, b, x, y); continue; }
    if (b.wob) b.wob *= 0.8;
    const s = breakableSprite(b.kind, biome);
    const ox = Math.round(Math.sin(G.t * 1.3) * Math.abs(b.wob) * 0.3);
    g.drawImage(s.c, x - Math.floor(s.w / 2) + ox, y - s.h + 1);
    if (b.flash > 0) { b.flash--; g.globalAlpha = 0.5; g.fillStyle = '#ffffff'; g.fillRect(x - b.w / 2 + ox, y - b.h, b.w, b.h); g.globalAlpha = 1; }
    else drawTwinkle(g, b, x + ox, y);
  }
}

function scrapIcon() {
  return econSprite('scrap', 7, 7, (d, x, y) => {
    d.r(x + 2, y, 3, 7, '#9aa4b8'); d.r(x, y + 2, 7, 3, '#9aa4b8'); d.r(x + 1, y + 1, 5, 5, '#9aa4b8');
    d.r(x + 3, y + 3, 1, 1, '#3a3448'); d.r(x + 2, y + 1, 2, 1, '#e0e6f0'); d.r(x + 1, y + 2, 1, 2, '#e0e6f0');
  });
}
function purseIcon() {
  return econSprite('purse', 7, 7, (d, x, y) => {
    d.r(x + 2, y, 3, 1, '#f0c040'); d.r(x + 1, y + 1, 5, 1, '#6a4422');
    d.r(x, y + 2, 7, 5, '#a8743a'); d.r(x + 1, y + 2, 2, 2, '#d8a868'); d.r(x + 3, y + 4, 1, 1, '#f0c040');
  });
}

function drawDrops(g, rt, cx, cy) {
  for (const c of rt.drops || []) {
    if (c.taken) continue;
    const x = Math.round(c.x - cx), y = Math.round(c.y - cy + (c.t > 26 ? Math.sin((G.t + c.x) * 0.1) : 0));
    if (x < -10 || x > W + 10) continue;
    if (c.kind === 'coin') g.drawImage(Spr.coin[Math.floor(G.t / 6) % 4].r, x - 4, y - 4);
    else if (c.kind === 'heart') g.drawImage(Spr.heart[0].r, x - 4, y - 4);
    else if (c.kind === 'capsule') drawCapsule(g, c, x, y);
    else { const s = scrapIcon(); g.drawImage(s.c, x - 4, y - 4); if (G.t % 30 < 3) painter(g).p(x - 1, y - 3, '#ffffff'); }
  }
}

/** Wallet and scrap, top right under the hero's name (also shown in towns). */
function drawPurse(g) {
  const right = W - 5, y = 24;
  const sc = String(G.stash.scrap), co = String(G.stash.coins), held = G.run && G.run.held ? '+' + G.run.held : ''; // (held: not banked yet, pocketCoins)
  const sw = textWidth(sc, 'small'), hw = held ? textWidth(held, 'small') + 3 : 0, cw = textWidth(co, 'small') + hw;
  drawText(g, sc, right, y, '#d8e0f0', { align: 'right', outline: '#140c1c' });
  g.drawImage(scrapIcon().c, right - sw - 10, y - 1);
  const x2 = right - sw - 16;
  drawText(g, co, x2 - hw, y, '#fff4b0', { align: 'right', outline: '#140c1c' });
  if (held) drawText(g, held, x2, y, '#c8a860', { align: 'right', outline: '#140c1c' });
  g.drawImage(purseIcon().c, x2 - cw - 10, y - 1);
}

/** A small health bar over a hurt enemy (health grows with the level, so show how much is left). */
function drawEnemyHp(g, e, ox, oy) {
  if (e.dead || e.hp >= e.maxHp || e.maxHp <= 1 || e.hp <= 0) return;
  if ((e.type === 'ghost' || e.type === 'warlock') && e.alpha < 0.6) return;
  const x = Math.round(e.x + e.w / 2 - ox) - 7, y = Math.round(e.y - oy) - 6;
  if (x < -20 || x > W + 20) return;
  const d = painter(g), w = 14, f = Math.max(1, Math.round((w * e.hp) / e.maxHp));
  d.r(x - 1, y - 1, w + 2, 4, '#140c1c'); d.r(x, y, w, 2, '#4a2030'); d.r(x, y, f, 2, e.elite ? '#ffb040' : '#e83a5a');
}

/**
 * Name tags (user request 2026-12-19: "the enemies are not recognizable as what they are"): the first time each kind
 * of enemy comes on screen in a level, its name floats over it for a few seconds ("ATS SLIME", "SENIOR UNPAID INTERN
 * IMP"). The Job Scam Mimic is named only once it springs, so the chest still fools you. G.tagSeen resets per level.
 */
const ENEMY_TAG_T = 180;
/** Start an enemy's tag if this is the first of its kind on screen in this level. */
function startEnemyTag(e, ox, oy) {
  if (e.dead || e.tagAt) return;
  const sx = e.x + e.w / 2 - ox;
  if (sx < 8 || sx > W - 8 || e.y - oy < 0 || e.y - oy > H) return;
  if ((e.type === 'ghost' || e.type === 'warlock') && e.alpha < 0.6) return;
  if (e.type === 'mimic' && (e.state === 'closed' || e.state === 'idle')) return;
  const seen = G.tagSeen || (G.tagSeen = new Set()), key = e.type + (e.elite ? '+' : '');
  if (seen.has(key)) return;
  seen.add(key); e.tagAt = G.t;
}
/** Draw every tag showing, each over its enemy; one that would overlap a tag already placed moves up until clear. */
function drawEnemyTags(g, enemies, ox, oy) {
  const placed = [];
  for (const e of enemies) {
    startEnemyTag(e, ox, oy);
    if (e.dead || !e.tagAt) continue;
    const age = G.t - e.tagAt;
    if (age > ENEMY_TAG_T) continue;
    const a = clamp(Math.min(age / 8, (ENEMY_TAG_T - age) / 30), 0, 1);
    if (a <= 0) continue;
    const text = enemyTitle(e.type, e.elite).toUpperCase(), w = textWidth(text, 'small') + 4;
    const x = Math.round(e.x + e.w / 2 - ox);
    let y = Math.round(e.y - oy) - (e.stunT > 0 ? 24 : 15); // above the stun stars (drawStunStars) while stunned
    for (let k = 0; k < 6 && placed.some((p) => Math.abs(p.x - x) < (p.w + w) / 2 && Math.abs(p.y - y) < 8); k++) {
      y = Math.min(...placed.filter((p) => Math.abs(p.x - x) < (p.w + w) / 2 && Math.abs(p.y - y) < 8).map((p) => p.y)) - 8;
    }
    placed.push({ x, y, w });
    g.globalAlpha = a;
    drawText(g, text, x, y, e.elite ? '#ffd890' : '#ffffff', { align: 'center', outline: '#140c1c' });
  }
  g.globalAlpha = 1;
}
