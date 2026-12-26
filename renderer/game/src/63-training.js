/* ==========================================================================
 * 63-training.js — the training room (dev harness only; user request 2026-12-22: "can we build a test stage for me to
 * evaluate changes?"). JQGameDev.training() turns the level being played into a flat room walled off at both ends and
 * empties it; the harness then puts in foes that stand still (dummies) or fight back, brings them all back with R, and
 * shows the damage dealt (here, over the play field, and in the harness panel). Nothing here runs unless the dev
 * harness has set G.training; players never see it.
 * ========================================================================== */

// the room: TRAIN_LEN tiles of flat floor TRAIN_FLOOR tiles high, from column TRAIN_C0 + 1, full-height walls either side;
// a foe that's killed (or falls out) comes back after TRAIN_RESPAWN frames when respawning is on; the damage a second
// is counted over the last TRAIN_DPS_WINDOW frames, and a string of hits ends after TRAIN_STRING_GAP frames without one
const TRAIN_C0 = 6, TRAIN_LEN = 24, TRAIN_FLOOR = 3, TRAIN_RESPAWN = 60, TRAIN_DPS_WINDOW = 180, TRAIN_STRING_GAP = 60;
// a dummy has this much health, so it lasts through a long test (its bar still shows the damage)
const TRAIN_DUMMY_HP = 99;
// foes whose own logic is part of being hittable (a ghost fades out, a warlock blinks), so they never stand still
const TRAIN_NEVER_STILL = new Set(['ghost', 'warlock']);
// foe health in the room (user request 2026-12-22: "give me an option in the training room to adjust enemy health"):
// 0 is as ever (dummies TRAIN_DUMMY_HP, fighting foes the game's), else that many times ENEMY_DEFS' health for both
// (2 is the game's, FOE_HP_MUL; 1 as before it was doubled). The harness's - and = keys step through them.
const TRAIN_HP_MULS = [0, 1, 2, 3, 4];

function trainingRoom() {
  const entry = G.entry, h = G.hero;
  if (!entry || !h || G.state !== 'play') return false;
  const geo = entry.geo, rt = entry.rt;
  const c1 = Math.min(geo.len - 2, TRAIN_C0 + 1 + TRAIN_LEN);
  for (let c = 0; c < geo.len; c++) geo.heights[c] = c <= TRAIN_C0 || c >= c1 ? ROWS : TRAIN_FLOOR;
  geo.plat.fill(0);
  geo.decos = []; geo.hazards = []; geo.enemies = [];
  Object.assign(rt, { coins: [], movers: [], props: [], torches: [], hazards: [], breakables: [], drops: [], npcs: [], dummies: [], enemies: [], boss: null, arena: null });
  rt.platOff.clear(); rt.crumbleIdx.clear();
  G.projectiles = []; G.card = null; G.message = null; // (no level card or tip over the room)
  G.training = { x0: (TRAIN_C0 + 1) * TILE, x1: c1 * TILE, floorY: surfY(TRAIN_FLOOR), foes: [], respawn: true, log: [], total: 0, hits: 0, last: 0, best: 0, string: 0, stringHits: 0, stringT: -999 };
  trainingHome(h);
  return true;
}

/** Put the hero back in the room, a third of the way in, on the floor (after a death or a fall). */
function trainingHome(h) {
  const T = G.training;
  h.x = T.x0 + Math.round((T.x1 - T.x0) / 3); h.y = T.floorY - h.h; h.vx = 0; h.vy = 0; h.face = 1;
}

/**
 * Put in n foes of a type, spread out ahead of the hero (or along the room when it's too close to the wall).
 * still: a dummy that stands where it is, takes hits, slides under knockback and never attacks.
 */
function trainingSpawn(type, opts) {
  const T = G.training, h = G.hero;
  if (!T || !h || !ENEMY_DEFS[type]) return 0;
  opts = opts || {};
  const n = Math.max(1, Math.min(8, opts.n || 1)), gap = opts.gap || 28;
  let x = h.x + h.w / 2 + 48;
  if (x + gap * (n - 1) > T.x1 - 16) x = Math.max(T.x0 + 16, T.x1 - 16 - gap * (n - 1));
  for (let i = 0; i < n; i++) {
    const spec = { type, x: x + i * gap, still: !!opts.still && !TRAIN_NEVER_STILL.has(type), elite: !!opts.elite, e: null, goneT: 0 };
    T.foes.push(spec);
    trainingMake(spec);
  }
  return n;
}

function trainingMake(spec) {
  const T = G.training, rt = G.entry.rt, fly = (ENEMY_DEFS[spec.type] || {}).fly;
  if (spec.e) rt.enemies = rt.enemies.filter((q) => q !== spec.e);
  const e = makeEnemy({ type: spec.type, x: spec.x, y: fly ? T.floorY - 22 : T.floorY, elite: spec.elite }, 0);
  e.face = Math.sign(G.hero.x - e.x) || -1;
  if (spec.still) e.still = true;
  // (a one-hit foe keeps makeEnemy's health once a health key is set, so it's still one hit: ONE_HIT)
  if (T.hpMul) { if (!oneHitFoe(e)) e.hp = e.maxHp = Math.max(1, Math.round((e.maxHp * T.hpMul) / FOE_HP_MUL)); } // (makeEnemy gave it FOE_HP_MUL)
  else if (spec.still) e.hp = e.maxHp = TRAIN_DUMMY_HP;
  rt.enemies.push(e);
  spec.e = e; spec.goneT = 0;
}

/** R in the harness: every foe back where it started, at full health. */
function trainingRespawnAll() { if (G.training && G.entry) for (const s of G.training.foes) trainingMake(s); }
/** The harness's foe health (TRAIN_HP_MULS): every foe in the room comes back with it, and so does what P puts in. */
function trainingHealth(mul) {
  const T = G.training;
  if (!T || !TRAIN_HP_MULS.includes(mul) || (T.hpMul || 0) === mul) return;
  T.hpMul = mul; trainingRespawnAll();
}
function trainingClear() { if (!G.training || !G.entry) return; G.training.foes = []; G.entry.rt.enemies = []; G.projectiles = G.projectiles.filter((p) => p.friendly); }
function trainingResetStats() { const T = G.training; if (T) Object.assign(T, { log: [], total: 0, hits: 0, last: 0, best: 0, string: 0, stringHits: 0, stringT: -999 }); }

/** Each frame in the room (updateEntry): foes that are gone come back, and the hero stays inside. */
function trainingTick() {
  const T = G.training, h = G.hero, rt = G.entry.rt;
  for (const s of T.foes) {
    const e = s.e;
    if (e && !e.dead && e.y < WORLD_H) continue;
    if (!T.respawn) continue;
    if (++s.goneT >= TRAIN_RESPAWN) trainingMake(s);
  }
  if (rt.enemies.length > 40) rt.enemies = rt.enemies.filter((e) => !e.dead);
  if (h && h.dead === 0 && (h.x < T.x0 - 8 || h.x > T.x1 || h.y > WORLD_H)) trainingHome(h);
}

/** Every hit on a foe in the room (enemyHit): the numbers for the readout. */
function trainingHit(dmg) {
  const T = G.training;
  T.total += dmg; T.hits++; T.last = dmg;
  T.log.push({ t: G.t, d: dmg });
  while (T.log.length && G.t - T.log[0].t > TRAIN_DPS_WINDOW) T.log.shift();
  if (G.t - T.stringT > TRAIN_STRING_GAP) { T.string = 0; T.stringHits = 0; }
  T.string += dmg; T.stringHits++; T.stringT = G.t; T.best = Math.max(T.best, T.string);
}

/** A dummy's frame: no thinking, no attacking; it falls, slides under knockback and can be stunned or launched. */
function trainingStill(e) {
  if (e.stunT > 0) { updateEnemyBody(e); return; } // the stun branch moves it (knockback, the monk's launcher)
  e.t++;
  if (e.flash > 0) e.flash--;
  if (e.slowT > 0) e.slowT--; // (a dummy isn't slowed, but the chill's blue wears off)
  if (e.kvx) { e.x += e.kvx; e.kvx *= FLIER_KB_DECAY; if (Math.abs(e.kvx) < 0.05) e.kvx = 0; }
  if (e.kvy) { e.y += e.kvy; e.kvy *= FLIER_KB_DECAY; if (Math.abs(e.kvy) < 0.05) e.kvy = 0; }
  shoveStep(e); // (the knight's and monk's push, as a fighting foe's)
  if (!(ENEMY_DEFS[e.type] || {}).fly && e.type !== 'spider') {
    e.vy = Math.min(e.vy + gravityNow(), 5); e.vx *= 0.85;
    if (moveX(e, e.vx)) e.vx = 0;
    moveY(e, e.vy, false);
  }
}

function trainingStats() {
  const T = G.training;
  if (!T) return null;
  const span = T.log.length ? Math.max(60, G.t - T.log[0].t + 1) : 0;
  const recent = T.log.reduce((a, q) => a + q.d, 0);
  return {
    total: T.total, hits: T.hits, last: T.last, dps: span ? Math.round((recent / span) * 60 * 10) / 10 : 0,
    string: G.t - T.stringT <= TRAIN_STRING_GAP ? T.string : 0, best: T.best,
    foes: T.foes.map((s) => s.type + (s.still ? ' (still)' : '') + (s.e && !s.e.dead ? ' ' + Math.max(0, s.e.hp) + '/' + s.e.maxHp : ' gone')),
  };
}

// the room is run from the keyboard only (user request 2026-12-22: "remove click interactions. Should be keyboard
// only"): the harness (dev.html) reads the keys and hands its choices over here (G.trainSel) to show them in the room
// [key, what it does, the switch it flips (its ON/OFF is shown)]
const TRAIN_KEYS = [
  ['Y', 'room again (B: biome)'], ['5-9', 'change class'], ['F G', 'previous / next foe'], ['N', 'how many'],
  ['3 4', () => (G.rank == null ? 'promotions: off' : 'rank ' + rankLine())], ['1', 'still / fights back'], ['2', 'elite', 'elite'], ['- =', 'foe health'], ['P', 'put the foes in'],
  ['R', 'bring all back'], ['O', 'clear the foes'], ['0', 'reset the numbers'], ['H', 'hit areas', 'boxes'],
  ['U', 'foes come back', 'auto'], ['I', "can't be hurt", 'god'], ['/', 'hide this list'],
];

function boxText(g, str, x, y, col, align) {
  const w = textWidth(str) + 6, x0 = align === 'center' ? Math.round(x - w / 2) : x - 3;
  g.globalAlpha = 0.65; g.fillStyle = '#07050d'; g.fillRect(x0, y - 2, w, 10); g.globalAlpha = 1;
  drawText(g, str, x, y, col, { align: align || 'left' });
}

/** The readout over the play field: damage a second, the current string of hits, the last hit and the total; under
 * it what P puts in and the switches; / shows the keys. */
function drawTraining(g) {
  const s = trainingStats();
  if (!s) return;
  const S = G.trainSel || {};
  boxText(g, 'DPS ' + s.dps.toFixed(1) + '   STRING ' + s.string + ' (BEST ' + s.best + ')   LAST ' + s.last + '   TOTAL ' + s.total, Math.round(W / 2), 17, '#c8f0ff', 'center');
  if (S.foe) boxText(g, 'P PUTS IN ' + S.count + 'x ' + S.foe.toUpperCase() + (S.elite ? ' (ELITE)' : '') + ', ' + (S.still ? 'STILL' : 'FIGHTING') + ', HEALTH ' + (S.hp ? 'X' + S.hp : 'AS GAME') + (S.help ? '' : '   / KEYS'), Math.round(W / 2), 28, '#fff0a0', 'center');
  if (!S.help && G.rank != null) boxText(g, 'RANK ' + rankLine() + '   (3 4)', Math.round(W / 2), 39, '#bfe8ff', 'center');
  if (S.help) {
    // two columns over the room's air, clear of the hero standing on the floor
    const rows = Math.ceil(TRAIN_KEYS.length / 2), y0 = 41, lh = 9;
    g.globalAlpha = 0.75; g.fillStyle = '#07050d'; g.fillRect(4, y0 - 3, W - 8, rows * lh + 4); g.globalAlpha = 1;
    TRAIN_KEYS.forEach(([k, what, sw], i) => {
      const x = i < rows ? 8 : 166, y = y0 + (i % rows) * lh;
      drawText(g, k, x, y, '#7af8ff');
      const w = drawText(g, typeof what === 'function' ? what() : what, x + 20, y, typeof what === 'function' ? '#fff0a0' : '#e8e4f4');
      if (sw) drawText(g, S[sw] ? 'ON' : 'OFF', x + 24 + w, y, S[sw] ? '#a0ffa0' : '#8a84a0');
    });
  }
}
