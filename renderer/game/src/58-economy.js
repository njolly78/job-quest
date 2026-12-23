/* ==========================================================================
 * Economy (user request 2026-12-18)
 * - Breakable props (vases, crates, boxes, barrels) that drop an item from DROP_TABLE.
 * - The stash the app saves: a coins wallet, scrap, the blacksmith's upgrades and the 1-4 hotbar.
 *   setStash() puts it in, a 'stash' event reports every change.
 * - Consumable items for the hotbar (sold by town merchants) and their effects.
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

const HOTBAR_SLOTS = 4;
const POTION_HEAL = 3; // hearts (was 2; user request 2026-12-18)
// at most 5 of each item, in one slot (user request 2026-12-19; it was 9 a slot, and a 10th opened another slot, so
// one item could fill the whole hotbar). main/saves.js keeps the same limit for the app's saves.
const STACK_MAX = 5;

/** Consumables. price is the standard price in coins; merchants may sell some for less. Prices doubled in the balance
 *  pass of 2026-12-19 (were 15, 40, 25, 30, 45, 20): a level holds about 54 coins, so a potion was a third of one. */
const ITEMS = {
  potion: { name: 'Health Potion', desc: 'Heal 3 hearts.', price: 30 },
  elixir: { name: 'Grand Elixir', desc: 'Heal every heart.', price: 80 },
  tonic: { name: 'Swift Tonic', desc: 'Run 35% faster for 15 s.', price: 50 },
  whetstone: { name: 'Whetstone', desc: '+1 damage for 20 s.', price: 60 },
  ward: { name: 'Iron Ward', desc: "Nothing can hurt you for 5 s.", price: 90 },
  bomb: { name: 'Bomb', desc: 'Throw it: 4 damage in a blast.', price: 40 },
  // used from the death screen, not with its key (62-death.js)
  feather: { name: 'Angel Feather', desc: 'Revive where you fall. Once a level.', price: 150 },
};
const ITEM_IDS = Object.keys(ITEMS);
const BUFF_LEN = { tonic: 900, whetstone: 1200, ward: 300 };

/* ---------------- the stash ---------------- */
function emptyStash() { return { coins: 0, scrap: 0, smith: 0, hotbar: [null, null, null, null], looted: { day: '', z: {}, c: {} } }; }

/* ---------------- daily restock (user request 2026-12-18) ----------------
 * A level's breakables restock once a day: the ones broken today stay broken (as debris) when the level is replayed,
 * so players can farm a little by replaying levels but not forever. looted = { day: 'YYYY-MM-DD' (local),
 * z: { zoneId: [indexes broken today] }, c: { zoneId: [coin indexes banked today] } }; a new day empties it.
 * Coins (balance pass 2026-12-19): a level's coins go in the purse once a day. Coins banked today still appear when
 * the level is replayed (faded) and still count for the level and its "every coin" challenge, but pay nothing. Before
 * this every replay paid all ~54 coins again, so the shop had no real prices. The Job Scam Mimic's coin burst still
 * pays every time (it is a handful of coins, and the mimic is a fight). */
const LOOT_MAX_ZONES = 500, LOOT_MAX_IDX = 100, LOOT_MAX_COIN = 300;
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
  const o = { day: '', z: {}, c: {} };
  if (!l || typeof l !== 'object') return o;
  if (typeof l.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(l.day)) o.day = l.day;
  o.z = cleanIdxMap(l.z, LOOT_MAX_IDX);
  o.c = cleanIdxMap(l.c, LOOT_MAX_COIN);
  return o;
}
/** Today's record, emptied first if the day has changed. */
function lootedToday() {
  const s = G.stash, day = lootDay();
  if (!s.looted || s.looted.day !== day) s.looted = { day, z: {}, c: {} };
  if (!s.looted.c) s.looted.c = {};
  return s.looted;
}
/** Indexes of the level's coins already banked today. */
function coinsBankedToday(zoneId) {
  return new Set((zoneId && lootKeyOk(zoneId) && lootedToday().c[zoneId]) || []);
}
/** A level coin was picked up: true if it goes in the purse (the first time today), and remember it. */
function bankCoin(rt, c) {
  if (c.i == null) return true; // the mimic's burst: always pays
  if (c.banked || !rt.zoneId || !lootKeyOk(rt.zoneId) || c.i >= LOOT_MAX_COIN) return !c.banked;
  const L = lootedToday(), list = L.c[rt.zoneId] || (L.c[rt.zoneId] = []);
  if (list.includes(c.i)) return false;
  list.push(c.i);
  return true;
}

function cleanStash(s) {
  const o = emptyStash();
  if (!s || typeof s !== 'object') return o;
  const n = (v) => Math.max(0, Math.min(999999, Math.floor(Number(v) || 0)));
  o.coins = n(s.coins); o.scrap = n(s.scrap); o.smith = Math.min(99, n(s.smith));
  o.looted = cleanLooted(s.looted);
  if (Array.isArray(s.hotbar)) {
    for (let i = 0; i < HOTBAR_SLOTS; i++) {
      const it = s.hotbar[i];
      if (!it || !ITEMS[it.id] || !(Number(it.n) >= 1)) continue;
      const n = Math.floor(Number(it.n)), first = o.hotbar.find((x) => x && x.id === it.id);
      if (first) first.n = Math.min(STACK_MAX, first.n + n); // an older save's second slot of the same item: merged
      else o.hotbar[i] = { id: it.id, n: Math.min(STACK_MAX, n) };
    }
  }
  return o;
}

/** Tell the app (it saves the stash). */
function stashChanged() { emit({ type: 'stash', stash: JSON.parse(JSON.stringify(G.stash)) }); }

function addCoins(n) { G.stash.coins += n; stashChanged(); }

/** The damage a hero attack of `base` damage deals: +25% of base per blacksmith sharpening, plus 1 while a whetstone
 *  is active. Bases are whole numbers, so results are exact quarters. */
function heroDmg(base) {
  const h = G.hero, smith = G.stash ? G.stash.smith : 0;
  return base * (1 + SMITH_PCT * smith) + (h && h.whetT > 0 ? 1 : 0);
}
/** A damage number as shown over a hit: whole numbers as they are, fractions to one decimal (1.25 -> 1.3). */
function dmgLabel(d) { return Number.isInteger(d) ? String(d) : String(Math.round(d * 10) / 10); }

/** Put an item in the hotbar: onto its stack (never a second slot of the same item), else into the first empty slot. */
function hotbarAdd(id) {
  const bar = G.stash.hotbar, have = bar.findIndex((s) => s && s.id === id);
  if (have >= 0) { if (bar[have].n >= STACK_MAX) return -1; bar[have].n++; return have; }
  for (let i = 0; i < HOTBAR_SLOTS; i++) if (!bar[i]) { bar[i] = { id, n: 1 }; return i; }
  return -1;
}
/** '' if the item fits, else why not: 'max' (5 already) or 'full' (no free slot). */
function hotbarNoRoom(id) {
  const bar = G.stash.hotbar, s = bar.find((x) => x && x.id === id);
  if (s) return s.n >= STACK_MAX ? 'max' : '';
  return bar.some((x) => !x) ? '' : 'full';
}

/* ---------------- using items (keys 1-4) ---------------- */
function useItem(slot) {
  const h = G.hero, s = G.stash.hotbar[slot];
  if (!h || h.dead > 0 || G.state !== 'play' || G.lockHero || G.shop) return;
  if (G.fight && G.fight.intro) return;
  if (!s) { Sound.sfx('clink'); return; }
  const cx = h.x + h.w / 2;
  let used = true;
  switch (s.id) {
    case 'potion':
    case 'elixir': {
      if (h.hearts >= h.maxHearts) { showMessage('Your hearts are already full.', 120); used = false; break; }
      const before = h.hearts;
      h.hearts = s.id === 'elixir' ? h.maxHearts : Math.min(h.maxHearts, h.hearts + POTION_HEAL + heroFx().potionPlus); // (Sturdy gear: 57-gear.js)
      Sound.sfx('rest');
      floatText(cx, h.y - 12, '+' + (h.hearts - before) + ' HEART' + (h.hearts - before > 1 ? 'S' : ''), '#ff9aaa');
      for (let i = 0; i < 10; i++) G.particles.push({ x: cx + (Math.random() - 0.5) * 12, y: h.y + 14, vx: 0, vy: -0.6 - Math.random() * 0.6, life: 30, max: 30, c: i % 2 ? '#ff6a7a' : '#ffd0d8', s: 1, g: 0 });
      break;
    }
    case 'tonic': h.speedT = BUFF_LEN.tonic; Sound.sfx('whoosh'); floatText(cx, h.y - 12, 'SWIFT!', '#8af0a0'); break;
    case 'whetstone': h.whetT = BUFF_LEN.whetstone; Sound.sfx('sword'); floatText(cx, h.y - 12, '+1 DAMAGE', '#ffd060'); sparks(cx + h.face * 6, h.y + 6, 8, ['#ffffff', '#ffd060']); break;
    case 'ward': h.wardT = BUFF_LEN.ward; Sound.sfx('block'); floatText(cx, h.y - 12, 'WARDED', '#9ad8ff'); break;
    case 'bomb':
      spawnProj({ friendly: true, kind: 'bomb', x: cx + h.face * 6, y: h.y + 4, w: 7, h: 7, vx: 1.7 * h.face + h.vx * 0.3, vy: -2.3, grav: 0.2, dmg: 4, life: 90 }); // a low lob: lands ~3 tiles out
      Sound.sfx('throw');
      break;
    case 'feather':
      // it works from the death screen, not from the hotbar
      showMessage('The Angel Feather is used when you fall: pick it on the death screen.', 160);
      used = false;
      break;
    default: used = false;
  }
  if (!used) return;
  s.n--;
  if (s.n <= 0) G.stash.hotbar[slot] = null;
  stashChanged();
}

/** Timed buffs from items, ticked with the hero. */
function tickBuffs(h) {
  for (const k of ['speedT', 'whetT', 'wardT']) if (h[k] > 0) h[k]--;
  const cx = h.x + h.w / 2;
  if (h.speedT > 0 && h.onGround && Math.abs(h.vx) > 0.5 && G.t % 4 === 0) G.particles.push({ x: cx - h.face * 5, y: h.y + h.h - 2, vx: -h.face * 0.3, vy: -0.2, life: 14, max: 14, c: '#8af0a0', s: 1, g: 0 });
  if (h.whetT > 0 && G.t % 10 === 0) G.particles.push({ x: cx + h.face * 8, y: h.y + 4 + Math.random() * 6, vx: 0, vy: -0.3, life: 12, max: 12, c: '#ffd060', s: 1, g: 0 });
}

/** A thrown bomb goes off: damage everything in the blast and break enemy shots in it. */
function explodeBomb(x, y, dmg) {
  const box = { x: x - 30, y: y - 26, w: 60, h: 44 }; // catches foes from just in front of the hero to ~5 tiles out
  breakShots(box);
  for (const t of hittables()) {
    if (!rectsOverlap(box, t.box)) continue;
    t.hit(heroDmg(dmg), Math.sign(t.box.x + t.box.w / 2 - x) || 1, 3, true, { fromAbove: false });
  }
  sparks(x, y, 22, ['#ffffff', '#fff0a0', '#ffa030', '#ff5a1a'], 3.2);
  puff(x, y, 12, '#6a6470', 2.6, 1.2);
  for (let i = 0; i < 3; i++) G.particles.push({ ring: true, x, y, vx: 0, vy: 0, r: 4 + i * 6, vr: 1.8, life: 14, max: 14, c: i % 2 ? '#ffd060' : '#ffffff' });
  Sound.sfx('shock'); Sound.sfx('shatter');
  shake(5); hitstop(3);
}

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
    const near = Math.hypot(hx - c.x, hy - c.y) < 56;
    if (c.t > 26 && near && h.dead === 0) {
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
    if (h.dead === 0 && reaches(hx, hy, c.x, c.y)) collectDrop(c);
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
      addCoins(1);
      Sound.sfx('coin'); sparks(c.x, c.y, 5, ['#fff4b0', '#f0c040', '#ffffff'], 1.2);
      break;
    case 'heart':
      if (h.hearts < h.maxHearts) { h.hearts = Math.min(h.maxHearts, h.hearts + 1); floatText(c.x, c.y - 8, '+1 HEART', '#ff9aaa'); }
      Sound.sfx('rest'); sparks(c.x, c.y, 5, ['#ff6a7a', '#ffd0d8', '#ffffff'], 1.1);
      break;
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
    else { const s = scrapIcon(); g.drawImage(s.c, x - 4, y - 4); if (G.t % 30 < 3) painter(g).p(x - 1, y - 3, '#ffffff'); }
  }
}

/** 10x10 item icons for the hotbar and the merchant. */
function itemIcon(id) {
  return econSprite('item|' + id, 8, 9, (d, x, y) => {
    const flask = (c, cl) => {
      d.r(x + 3, y, 2, 1, '#c8a060'); d.r(x + 3, y + 1, 2, 2, '#c8d0e0');
      d.r(x + 1, y + 3, 6, 6, c); d.r(x + 2, y + 2, 4, 1, c); d.r(x + 2, y + 4, 1, 2, cl); d.r(x + 1, y + 8, 6, 1, shade(c, -0.3));
    };
    switch (id) {
      case 'potion': flask('#e83a4a', '#ff9aaa'); break;
      case 'elixir': flask('#f0c040', '#fff4b0'); d.p(x + 5, y + 5, '#ffffff'); break;
      case 'tonic': flask('#3ac86a', '#a0f0b8'); break;
      case 'whetstone': d.r(x, y + 3, 8, 4, '#7a8090'); d.r(x + 1, y + 2, 6, 1, '#9aa0b0'); d.r(x + 1, y + 4, 5, 1, '#d8e0f0'); d.r(x, y + 7, 8, 1, '#4a5060'); break;
      case 'ward': d.r(x + 1, y, 6, 6, '#4a8ad8'); d.r(x, y + 1, 8, 4, '#4a8ad8'); d.r(x + 2, y + 6, 4, 2, '#4a8ad8'); d.r(x + 3, y + 8, 2, 1, '#4a8ad8'); d.r(x + 3, y + 1, 2, 5, '#c8e0ff'); d.r(x + 2, y + 2, 4, 2, '#c8e0ff'); break;
      case 'bomb': d.disk(x + 4, y + 5, 3, '#2a2a3a'); d.r(x + 2, y + 3, 2, 1, '#6a6a80'); d.r(x + 5, y, 1, 2, '#c8a060'); d.p(x + 6, y, '#ffd060'); d.p(x + 7, y, '#ff6a2a'); break;
      case 'feather':
        // a white feather leaning right, with a gold quill
        for (let i = 0; i < 7; i++) { const cx = x + 1 + Math.round(i * 0.8); d.r(cx, y + 7 - i, 3, 1, i % 2 ? '#ffffff' : '#e8f0ff'); }
        d.r(x + 2, y + 2, 2, 1, '#ffffff'); d.r(x + 5, y, 2, 1, '#ffffff');
        for (let i = 0; i < 6; i++) d.p(x + 2 + Math.round(i * 0.8), y + 7 - i, '#c8d0e8');
        d.r(x, y + 8, 2, 1, '#f0c040'); d.p(x + 1, y + 7, '#f0c040');
        break;
      default: d.r(x, y, 8, 9, '#ff00ff');
    }
  });
}

/** The 1-4 hotbar along the bottom-left, with item counts; timed buffs show above it. */
function drawHotbar(g) {
  const h = G.hero;
  if (!h) return;
  const d = painter(g), y = H - 17;
  for (let i = 0; i < HOTBAR_SLOTS; i++) {
    const x = 4 + i * 14, s = G.stash.hotbar[i];
    d.r(x, y, 13, 13, '#140c1c'); d.r(x + 1, y + 1, 11, 11, s ? '#2a2440' : '#1e1a2c');
    if (s) {
      const ic = itemIcon(s.id);
      g.drawImage(ic.c, x + 1, y + 1);
      if (s.n > 1) drawText(g, String(s.n), x + 12, y + 7, '#ffffff', { align: 'right', outline: '#140c1c' });
    }
    drawText(g, String(i + 1), x + 2, y - 1, s ? '#c8b8e0' : '#5a5470', { outline: '#140c1c' });
  }
  // active buffs
  let bx = 4;
  for (const [k, id] of [['speedT', 'tonic'], ['whetT', 'whetstone'], ['wardT', 'ward']]) {
    if (!(h[k] > 0)) continue;
    const ic = itemIcon(id);
    g.drawImage(ic.c, bx, y - 15);
    drawRing(g, bx + 5, y - 10, 7, h[k] / BUFF_LEN[id], '#fff0a0');
    bx += 14;
  }
}

/** Wallet and scrap, top right under the hero's name (also shown in towns). */
function drawPurse(g) {
  const right = W - 5, y = 24;
  const sc = String(G.stash.scrap), co = String(G.stash.coins);
  const sw = textWidth(sc, 'small'), cw = textWidth(co, 'small');
  drawText(g, sc, right, y, '#d8e0f0', { align: 'right', outline: '#140c1c' });
  g.drawImage(scrapIcon().c, right - sw - 10, y - 1);
  const x2 = right - sw - 16;
  drawText(g, co, x2, y, '#fff4b0', { align: 'right', outline: '#140c1c' });
  g.drawImage(purseIcon().c, x2 - cw - 10, y - 1);
}

/** The hero's ward bubble and whetstone glint, drawn over the hero. */
function drawBuffFx(g, h, x, y) {
  if (h.wardT > 0 && (h.wardT > 60 || G.t % 8 < 5)) {
    g.strokeStyle = 'rgba(150,210,255,0.75)'; g.lineWidth = 1;
    g.beginPath(); g.ellipse(x + 16.5, y + 21.5, 13, 15, 0, 0, Math.PI * 2); g.stroke();
    g.fillStyle = 'rgba(150,210,255,0.12)'; g.fill();
  }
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
