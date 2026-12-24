/* ==========================================================================
 * 60-world.js — engine state, the zone list (G.segs), playing ONE level at a
 * time (SPEC 7.2), tile queries, fights, clears and interactions.
 * The World Map lives in 65-map.js, the LEVEL COMPLETE screen in 75-results.js.
 * ======================================================================== */

const G = {
  canvas: null, ctx: null, buf: null, bctx: null, onEvent: null, mounted: false,
  zones: [], segs: [], worldSet: false, cache: new Map(), localCleared: new Set(), localStars: new Set(),
  level: null, entry: null, world: null, map: null, results: null, pendingUnlock: null,
  heroInfo: { name: 'Hero', cls: 'knight', level: 1 }, hero: null,
  cam: { x: 0, y: WORLD_H - H, shake: 0, look: 0 },
  t: 0, hitstop: 0, particles: [], projectiles: [], ambient: [], rain: [],
  state: 'title', armed: false, started: false, paused: false, autoPaused: false, focused: false,
  message: null, card: null, bossCard: null, fade: null,
  events: [], run: null, fight: null, checkpoint: null,
  windows: [], // the page's windows while they are up, the top one last (78-window.js)
  gear: null, gearPick: null, // the campaign's gear (57-gear.js), and its picker while open
  levelHearts: 0, // the campaign's hearts from hero levels 3, 5 and 7 (JQGame.setLevelHearts; works with gear off)
  mods: { night: false, rain: false, wind: false, movers: false, lowgrav: false },
  spell: null, ripple: null, bossRefill: null, lockHero: false,
  windPush: 0, fx: { night: 0, rain: 0, wind: 0, cave: 0, spell: 0 }, lightning: 0,
  bg: { cur: 'forest', prev: null, mix: 1 },
  interactTarget: null, hitList: null, activeList: null, gateCooldown: 0, god: false,
  stash: emptyStash(), shop: null, towns: [], curBoss: null,
};

function emit(evt) { G.events.push(evt); }
function flushEvents() {
  if (!G.events.length) return;
  const list = G.events; G.events = [];
  for (const e of list) {
    if (typeof G.onEvent === 'function') { try { G.onEvent(e); } catch (err) { console.error('[JQGame] onEvent handler threw', err); } }
  }
}

function showMessage(text, frames) { if (!SCREEN.tips && String(text).startsWith('Tip:')) return; G.message = { text: String(text), t: 0, len: frames || 220 }; }

function zoneIsCleared(seg) { return !!(seg && seg.zone && (seg.zone.cleared || G.localCleared.has(seg.zone.id))); }
function zoneHasStar(seg) { return !!(seg && seg.zone && (seg.zone.challengeMet || G.localStars.has(seg.zone.id))); }

/* ---------------- the zone list ---------------- */
/** Turn the app's zones into level descriptors (each level starts at x = 0). */
function buildSegs(zones) {
  const segs = [];
  const planned = [];
  zones.forEach((z, i) => {
    const ms = MILESTONES.includes(z.milestone) ? z.milestone : 'applied';
    let biome = BIOMES[z.biome] ? z.biome : null;
    let seed = Number.isFinite(Number(z.seed)) && Number(z.seed) !== 0 ? Number(z.seed) >>> 0 : null;
    let modifiers = Array.isArray(z.modifiers) ? z.modifiers.filter((m) => MODIFIER_IDS.includes(m)) : null;
    let boss = z.boss || null;
    const seq = Number.isFinite(Number(z.seq)) ? Math.max(0, Math.floor(Number(z.seq))) : i;
    if (!biome || seed == null || !modifiers) {
      // tolerate zones that were saved without a plan
      const p = planZoneImpl({ milestone: ms, round: z.round, company: z.company, seq, seed: seed == null ? undefined : seed, prevZones: planned });
      biome = biome || p.biome; seed = seed == null ? p.seed : seed; modifiers = modifiers || p.modifiers; boss = boss || p.boss;
    }
    if (ms === 'interview' && !BOSS_INFO[boss]) boss = bossForRound(z.round);
    if (ms === 'response') boss = 'ghost';
    if (ms !== 'interview' && ms !== 'response') boss = null;
    planned.push({ biome, seq, modifiers, challenge: z.challenge });
    const map = z.map && Array.isArray(z.map.chunks) ? z.map : null; // a level drawn by hand (41-maps.js)
    const len = map ? readMap(map).len : zoneLengthFor(ms, seed);
    const company = String(z.company || 'Unknown Guild');
    const round = Math.max(1, Math.floor(Number(z.round) || 1));
    const mods = new Set(modifiers);
    if (ms === 'offer') mods.delete('night'); // the Golden Castle is never dark (user request 2026-12-18)
    const force = window.JQ_DEV && z.devExtras && typeof z.devExtras === 'object' ? z.devExtras : undefined;
    segs.push({
      kind: 'zone', zone: z, idx: i, x0: 0, len, map, biome, milestone: ms, seed, mods, boss, round, company, seq,
      // `title` is a host's own level name (the standalone campaign's basements of unemployment hell, 2026-12-19);
      // the job tool doesn't set it, so its levels keep the engine's names
      color: bannerColor(company), title: typeof z.title === 'string' && z.title.trim() ? z.title.trim().slice(0, 40) : zoneTitle(ms, biome, seed, boss),
      // the par is worked out from the level's current length, not the one saved when the level was made (saved
      // pars predate the 2x level length)
      challenge: z.challenge && z.challenge.type ? (z.challenge.type === 'speed' ? { ...z.challenge, par: parFor(ms, len) } : z.challenge) : { type: 'nodamage' },
      extras: map ? { hazards: mapHazards(map), foes: [], elite: 0, warlocks: 0, hazardCount: 0 } : planExtras(ms, biome, seed, seq, round, mods, force),
      key: 'z|' + z.id + '|' + seed + '|' + ms + '|' + boss + '|' + (force ? JSON.stringify(force) : '') + (map ? '|map' : ''),
    });
  });
  return segs;
}

function segById(id) { return G.segs.find((s) => s.zone.id === id) || (G.towns || []).find((s) => s.zone.id === id) || null; }

/* ---------------- level geometry + runtime ---------------- */
function getEntry(seg) {
  let e = G.cache.get(seg.key);
  if (e) { e.seg = seg; return e; }
  const geo = generateGeo(seg);
  e = { seg, geo, rt: null };
  e.rt = makeRuntime(seg, geo);
  G.cache.set(seg.key, e);
  return e;
}

function makeRuntime(seg, geo) {
  const rt = {
    enemies: geo.enemies.map((d) => Object.assign(makeEnemy(d, 0), { def: d })), // def: respawnFoesPast
    coins: geo.coins.map((c, i) => ({ x: c.x, y: c.y, taken: false, i })),
    movers: geo.movers.map((m) => ({ bx: m.x, by: m.y, x: m.x, y: m.y, w: m.w, h: 8, axis: m.axis, range: m.range, speed: m.speed, phase: m.phase, dx: 0, dy: 0 })),
    props: geo.props.map((p) => Object.assign({}, p, { on: false, t: 0, ref: {} })),
    torches: geo.torches.map((t) => ({ x: t.x, y: t.y })),
    walls: new Set(), boss: null, objectiveDone: false, forge: null, crown: null, warned: false,
    crumbleIdx: new Set(), posted: new Set(), rolls: [], pages: null, // (59-slots.js)
  };
  rt.zoneId = seg.zone && seg.zone.id; makeSecrets(geo, rt); // (59-secrets.js)
  rt.breakables = makeBreakables(geo, rt.zoneId); rt.drops = setHearts(geo); rt.npcs = makeTownNpcs(geo);
  rt.dummies = rt.props.filter((p) => p.type === 'dummy').map((p) => makeDummy(p.x, p.y));
  makeHazards(geo, rt, 0);
  for (const z of geo.hazards || []) if (z.type === 'crumble') for (let c = z.c0; c < z.c0 + z.n; c++) rt.crumbleIdx.add(z.row * geo.len + c);
  if (geo.arena) {
    rt.arena = { ax0: (geo.arena.wallL + 1) * TILE, ax1: geo.arena.wallR * TILE, floorY: geo.arena.floorY, wallL: geo.arena.wallL, wallR: geo.arena.wallR };
    rt.boss = makeBoss(seg.boss, rt.arena, seg.round);
  }
  if (geo.hunt) {
    rt.arena = { ax0: null, ax1: null, floorY: WORLD_H, spotX: geo.hunt.x, spotY: geo.hunt.y, hx0: geo.hunt.x0, hx1: geo.hunt.x1 }; // (hx0, hx1: its clearing; no walls)
    rt.boss = makeBoss('ghost', rt.arena, 1);
  }
  if (geo.mini) { // (a drawn map's mini boss: 59-printer.js. Its stretch, hx0 to hx1, has no walls)
    const M = geo.mini;
    rt.arena = { ax0: null, ax1: null, floorY: M.y, spotX: M.x, spotY: M.y, hx0: M.x0, hx1: M.x1 };
    rt.boss = makeBoss(M.id, rt.arena, 0);
  }
  return rt;
}

/** Keep the boss's remaining HP but put it back at its start (the hero left the arena alive). */
function resetBossKeepHp(rt) {
  const old = rt.boss;
  if (!old || old.dead) return;
  const b = makeBoss(old.id, rt.arena, old.round);
  if (old.heads) b.heads.forEach((hd, i) => { hd.hp = old.heads[i].hp; hd.alive = old.heads[i].alive; if (!hd.alive) hd.state = 'dead'; });
  b.hp = old.hp;
  if (b.id === 'ghost') { b.state = 'hidden'; b.alpha = 0; }
  rt.boss = b;
  rt.enemies = rt.enemies.filter((e) => !e.summoned);
}

/**
 * Back at a checkpoint after a death (user request 2026-12-19: "respawning at last checkpoint should also respawn
 * enemies past the checkpoint"): every enemy placed past x is back, fresh, where it started; those placed before it
 * stay as they are (dead or alive). Anything summoned goes.
 */
function respawnFoesPast(entry, x, y) {
  if (!entry || !entry.rt) return;
  const had = new Map(entry.rt.enemies.filter((e) => e.def).map((e) => [e.def, e]));
  entry.rt.enemies = entry.geo.enemies.map((d) => ((entry.geo.map ? d.y > y + 40 : d.x <= x) && had.has(d) ? had.get(d) : Object.assign(makeEnemy(d, 0), { def: d })));
}

/** The hero died in the fight (SPEC 7.10): a fresh boss at full health in its starting state. */
function resetBossFull(rt) {
  const old = rt.boss;
  if (!old || old.dead) return;
  rt.boss = makeBoss(old.id, rt.arena, old.round); // phase 1, every Hydra head back, the ghost hidden again
  rt.enemies = rt.enemies.filter((e) => !e.summoned);
}

/* ---------------- tile queries ---------------- */
function tileAtPx(px, py) {
  const entry = G.entry;
  if (!entry) return 0;
  const geo = entry.geo;
  if (px < 0 || px >= geo.len * TILE) return 1;
  if (py >= WORLD_H) return 0;
  const c = Math.floor(px / TILE);
  const ty = Math.max(0, Math.floor(py / TILE));
  if (entry.rt.walls.size && entry.rt.walls.has(c)) return 1;
  const hh = geo.heights[c];
  if (hh && ty >= ROWS - hh) return holeAt(entry.rt, c) ? 0 : 1; // (the printer's hole: 59-printer.js)
  if (entry.rt.shutter && c === geo.shutter.c && ty >= geo.shutter.r0 && ty <= geo.shutter.r1) return 1; // (59-printer.js)
  if (entry.rt.gateShut && c === geo.gate.c && ty >= geo.gate.r0 && ty <= geo.gate.r1) return 1; // (77-scene.js)
  // (plat: 1 a thin shelf, 3 a solid block of a drawn map)
  if (py >= 0) { const i = ty * geo.len + c, p = geo.plat[i]; if (p === 3 || (p && entry.rt.hatchShut && entry.rt.hatchShut.has(i))) return 1; if (p && !entry.rt.platOff.has(i)) return 2; }
  return 0;
}

/** Top of the solid ground in the column under x (px), or null over a pit. */
function groundYAt(x) {
  const entry = G.entry;
  if (!entry) return null;
  const c = Math.floor(x / TILE);
  if (c < 0 || c >= entry.geo.len) return null;
  if (entry.geo.map) { // floors above floors: the first one under the hero
    for (let r = Math.max(0, Math.floor((G.hero ? G.hero.y : 0) / TILE)); r < ROWS; r++) if (tileAtPx(x, r * TILE + 1)) return r * TILE;
    return null;
  }
  const hh = entry.geo.heights[c];
  return hh ? surfY(hh) : null;
}

function activeEntries() { return G.entry ? [G.entry] : []; }

function activeMovers() { return G.entry ? G.entry.rt.movers : []; }

/* A practice dummy takes a hit as a foe does (user 2026-12-23: "training dummies don't show back stabs or arrow bursts"):
 * dm.foe is what the hero's moves see, so the ranger's arrows stick and burst, the wizard's ice freezes and shatters,
 * stuns circle, and the rogue's stab in its back shows red. It never moves, dies, or turns: it looks left, the way the
 * hero comes from, so the rogue has to get past it (its dash, a jump) for the back, which has the target on it. */
function makeDummy(x, y) {
  const dm = { x, y, wob: 0, hits: 0, ref: {} };
  dm.foe = { type: 'dummy', dummy: dm, x: x - 6, y: y - 24, w: 12, h: 24, vx: 0, vy: 0, face: -1, hp: 1e9, maxHp: 1e9, elite: false, dead: false, stunT: 0, t: 0, flash: 0 };
  return dm;
}
function dummyHit(dm, dmg, dir, info) {
  const e = dm.foe;
  dm.wob = 16 * (dir || 1); dm.hits++; e.hp -= dmg; e.flash = 8;
  if (info.stun) stunEnemy(e, info.stun);
  floatText(dm.x, dm.y - 30, dmg, info.back ? '#ff4a4a' : info.burst ? '#ffe070' : info.zap ? '#d8b8ff' : '#fff0a0', info.big);
  Sound.sfx('dummy'); puff(dm.x, dm.y - 14, 3, '#e0c880', 1.5, 1);
  return true;
}
function dummyStep(dm) {
  const e = dm.foe;
  dm.wob *= 0.88; e.t++;
  if (e.stunT > 0) e.stunT--;
  dropQuills(e);
}

function hittables() {
  if (G.hitList) return G.hitList;
  const out = [];
  const camL = G.cam.x - 40, camR = G.cam.x + W + 40;
  const entry = G.entry;
  if (entry) {
    for (const e of entry.rt.enemies) {
      if (e.dead || e.x + e.w < camL || e.x > camR) continue;
      // face: which way the enemy looks (the rogue's backstab and hit and run read it)
      out.push({ ref: e.ref, box: e, enemy: e, face: e.face || 0, hit: (d, dir, kb, heavy, info) => enemyHit(e, d, dir, kb, heavy, info) });
    }
    for (const dm of entry.rt.dummies) {
      const e = dm.foe;
      out.push({ ref: dm.ref, box: e, enemy: e, face: e.face, hit: (d, dir, kb, heavy, info) => enemyHit(e, d, dir, kb, heavy, info) });
    }
    out.push(...hazardHittables(entry.rt));
    out.push(...breakableHittables(entry.rt));
    if (entry.rt.boss && entry.rt.boss.id === 'printer' && !G.fight) out.push(...printerSleepHittables(entry.rt.boss));
    out.push(...wreckHittables(entry.rt), ...secretHittables(entry.rt));
  }
  if (G.fight && G.fight.boss) out.push(...bossHittables(G.fight.boss));
  G.hitList = out;
  return out;
}

/* ---------------- entering / leaving a level ---------------- */
function levelCardFor(seg) {
  if (isTown(seg)) {
    const T = seg.town;
    return { t: 0, len: 220, top: 'REST STOP · ' + TOWN_KIND_NAME[T.kind].toUpperCase(), title: T.name, sub: 'Sharpen at the smith, buy a snack for the road', goal: 'Walk east to leave', mods: '', color: '#c8a060', cleared: false };
  }
  const ch = seg.challenge || {};
  const goal = ch.type === 'nodamage' ? 'Challenge: take no damage' : ch.type === 'allcoins' ? 'Challenge: collect every coin' : ch.type === 'allslots' ? 'Challenge: post every application' : ch.type === 'speed' ? 'Challenge: beat par ' + fmtTime(ch.par || 60) : '';
  const what = { applied: seg.biome === 'hell' ? 'Climb the stairs' : 'Reach the exit', response: 'Hunt the Ghosting Ghost', interview: 'Defeat the boss: ' + ((BOSS_INFO[seg.boss] || {}).name || ''), offer: 'Claim the crown', rejected: 'Forge your armour at the anvil' }[seg.milestone];
  const mods = [...seg.mods].map((m) => (MOD_INFO[m] || {}).name || m);
  return { t: 0, len: 260, top: seg.company, title: seg.title, sub: what, goal, mods: mods.join(' · '), color: seg.color, cleared: zoneIsCleared(seg) };
}

function enterLevel(seg) {
  if (!seg) return;
  if (G.level) exitLevel('map', true);
  G.results = null; G.training = null; // (a new level is never the dev harness's training room)
  if (G.death) closeDeath();
  G.cache.clear();
  G.level = seg;
  G.world = { segs: [seg], totalT: seg.len, totalPx: seg.len * TILE };
  setWorldRows(seg.map ? readMap(seg.map).rows : 0);
  G.entry = getEntry(seg);
  const entry = G.entry;
  G.run = { seg, zoneId: seg.zone.id, frames: 0, coins: 0, coinsTotal: entry.rt.coins.length, slots: 0, slotsTotal: (entry.geo.slots || []).length, damage: 0, cleared: false, held: 0, heartsTaken: [] }; // (held, heartsTaken: 58-snacks.js)
  const kept = isTown(seg) ? null : backToPlace(entry, seg); // (left from its water cooler)
  const sp = kept || entry.geo.checkpoints.find((k) => k.kind === 'start') || { x: 2 * TILE + 8, y: surfY(3) };
  G.hero = makeHero(G.heroInfo.cls, sp.x + 14, sp.y); // hearts start full in every level
  G.hero.safe = { x: sp.x + 14, y: sp.y };
  G.checkpoint = { x: sp.x, y: sp.y, drinks: flaskTier() };
  freshTemp(G.hero); if (kept) sendCapsule();
  G.cam.x = clamp(G.hero.x - W / 2, 0, G.world.totalPx - W);
  G.cam.y = seg.map ? clamp(G.hero.y + G.hero.h - 122, 0, WORLD_H - H) : WORLD_H - H; G.cam.shake = 0; G.cam.look = 0;
  G.particles = []; G.projectiles = []; G.ambient = []; G.rain = [];
  G.fight = null; G.spell = null; G.ripple = null; G.bossRefill = null; G.lockHero = false;
  Sound.setWarp(false);
  G.message = null; G.bossCard = null; G.hitstop = 0; G.windPush = 0; G.lightning = 0;
  if (G.hero && G.hero.cls === 'wizard') stormWarm(); // (51-storm.js)
  for (const k of MODIFIER_IDS) G.mods[k] = seg.mods.has(k);
  G.fx.night = G.mods.night ? 1 : 0; G.fx.rain = G.mods.rain ? 1 : 0; G.fx.cave = biomeGloom(seg); G.fx.spell = 0;
  G.tagSeen = new Set(); // enemy name tags show once per kind per level (58-economy.js)
  G.shop = null;
  G.bg = { cur: seg.biome, prev: null, mix: 1 };
  G.state = 'play'; G.paused = false; G.autoPaused = false;
  G.fade = { t: 0, len: 36, color: '#000000', peak: 0 };
  G.card = levelCardFor(seg);
  if (isTown(seg)) {
    Sound.sfx('menuSelect');
    emit({ type: 'townEntered', townId: seg.zone.id, name: seg.town.name, kind: seg.town.kind });
    return;
  }
  if (seg.map && seg.zone.intro) startIntro(seg, seg.zone.intro); // (the campaign's opening: 77-scene.js)
  if (kept) showMessage('Back at the water cooler, where you left off.', 200);
  else if (seg.mods.has('lowgrav')) showMessage(MOD_INFO.lowgrav.line, 260);
  else if (G.entry.geo.stacks && seg.seq <= 3) showMessage('Tip: Down + Jump drops you through a thin platform.', 220);
  // the rogue's throw (held attack since 2026-12-22, aimed up with Up), once a session: nothing on screen would tell you
  else if (G.hero && G.hero.cls === 'rogue' && !G.tipRogueUp) { G.tipRogueUp = true; showMessage('Tip: hold X and let go to throw your dagger. Hold Up too to throw it up.', 240); }
  Sound.sfx('menuSelect');
  emit({ type: 'zoneEntered', zoneId: seg.zone.id });
}

/** Leave the current level (if any). quiet = no map follows (playZone into another level). */
function exitLevel(reason, quiet) {
  if (!G.level) return null;
  const id = G.level.zone.id;
  G.training = null;
  if (G.fight) endFight(false);
  if (G.spell) endSpell(false);
  setWorldRows(0); G.scene = null;
  G.level = null; G.entry = null; G.run = null; G.fight = null; G.lockHero = false;
  G.spell = null; G.ripple = null; G.bossRefill = null; G.interactTarget = null; G.hitList = null; G.shop = null;
  if (G.death) closeDeath();
  G.cache.clear();
  emit({ type: 'levelExited', zoneId: id, reason: reason === 'complete' ? 'complete' : 'map' });
  void quiet;
  return id;
}

/* ---------------- fights ---------------- */
/**
 * Start a boss fight. Keep bosses open with a short cinematic (user request 2026-12-18): the hero walks in on
 * its own, the gate slams shut, the boss roars and the screen shakes, then FIGHT! The hero can't be hurt and
 * has no control until then. About 4.3 s the first time in a visit, 3 s on a retry after a death.
 */
function startFight(seg, entry) {
  const b = entry.rt.boss;
  if (!b || b.dead) return;
  G.fight = { seg, entry, boss: b, intro: null };
  if (b.id === 'printer') return; // (no card and no words: the player did it, and saw why)
  const info = BOSS_INFO[b.id] || BOSS_INFO.imp;
  if (b.id === 'ghost') { G.bossCard = { t: 0, len: 170, name: info.name, sub: info.sub, round: null }; return; }
  const A = entry.rt.arena;
  const again = !!entry.rt.introSeen;
  entry.rt.introSeen = true;
  const I = again
    ? { t: 0, len: 180, gateAt: 28, cardAt: 38, roarAt: 66, fightAt: 165 }
    : { t: 0, len: 260, gateAt: 52, cardAt: 72, roarAt: 118, fightAt: 242 };
  I.lock = !zoneIsCleared(seg); // replays of a cleared keep don't lock it
  I.walkTo = A.ax0 + (again ? 2.5 : 3.5) * TILE;
  G.fight.intro = I;
  b.state = 'intro'; b.intro = I.len; // the boss leaves its intro pose exactly when control returns
  for (const p of G.projectiles) if (!p.friendly) p.dead = true;
  G.fightBanner = null; G.card = null; G.message = null; // the stage is the boss's
}

/** One frame of the boss intro cinematic. */
function updateBossIntro(f) {
  const I = f.intro, b = f.boss, A = f.entry.rt.arena;
  I.t++;
  if (I.t === I.gateAt) {
    if (I.lock) {
      Sound.sfx('gate'); Sound.sfx('rumble'); shake(4);
      puff(A.ax0 - TILE / 2, A.floorY - 2, 12, '#c8b8a0', 2.2, 0.8);
    }
    const h = G.hero; if (h) h.face = b.x + b.w / 2 > h.x + h.w / 2 ? 1 : -1;
  }
  if (I.t === I.cardAt) {
    const info = BOSS_INFO[b.id] || BOSS_INFO.imp;
    G.bossCard = { t: 0, len: I.fightAt - I.cardAt, name: info.name, sub: info.sub, round: f.seg.round }; // gone before FIGHT!
  }
  if (I.t === I.roarAt) { Sound.sfx('roar'); b.flash = 14; G.lightning = Math.max(G.lightning || 0, 0.35); }
  if (I.t >= I.roarAt && I.t < I.roarAt + 64) shake(1.5 + 6 * (1 - (I.t - I.roarAt) / 64));
  if (I.t === I.fightAt) { G.fightBanner = { t: 0, len: 56 }; Sound.sfx('swoosh'); Sound.sfx('menuSelect'); }
  if (I.t >= I.len) f.intro = null;
}

/** What the hero "presses" during the intro: walk in to the spot, then stand. */
function introInput(I) {
  const h = G.hero;
  return { held: { right: h.x + h.w / 2 < I.walkTo - 1 }, pressed: {} };
}

/** End the current fight. defeated: the boss is beaten. died: the hero fell (full reset, SPEC 7.10). */
function endFight(defeated, died) {
  if (!G.fight) return;
  const rt = G.fight.entry.rt;
  if (!defeated) { if (died) resetBossFull(rt); else resetBossKeepHp(rt); }
  G.fight = null;
}

function onBossDefeated(b) {
  const f = G.fight;
  const seg = f ? f.seg : G.level;
  if (!seg || !G.entry) return;
  const entry = G.entry;
  if (b.id === 'printer') { printerBeaten(entry, b); return; }
  entry.rt.objectiveDone = true;
  for (const e of entry.rt.enemies) if (e.summoned && !e.dead) { e.dead = true; puff(e.x + e.w / 2, e.y + e.h / 2, 6, '#ffffff', 2, 1); }
  G.fight = null;
  emit({ type: 'bossDefeated', zoneId: seg.zone.id, boss: b.id });
  Sound.music('fanfare');
  floatText(b.x + b.w / 2, b.y - 10, b.id === 'ghost' ? 'GHOST BUSTED!' : 'VICTORY!', '#fff0a0', true);
  if (!zoneIsCleared(seg)) { Sound.sfx('portcullis'); showMessage(b.id === 'ghost' ? 'The Ghosting Ghost is gone. The exit is open!' : 'The keep is yours. The exit is open!', 200); }
}

/* ---------------- clears ---------------- */
function clearZone(seg, how) {
  const run = G.run;
  if (!run || run.cleared || run.seg !== seg) return;
  const first = !zoneIsCleared(seg);
  if (first) G.stash.coins += CLEAR_BONUS;
  bankCoins(); levelDone(seg.zone.id); stashChanged(); // (58-snacks.js)
  run.cleared = true;
  G.localCleared.add(seg.zone.id);
  const time = Math.round((run.frames / 60) * 10) / 10;
  const ch = seg.challenge || {};
  let met = false;
  if (ch.type === 'nodamage') met = run.damage === 0;
  else if (ch.type === 'allcoins') met = run.coins >= run.coinsTotal;
  else if (ch.type === 'allslots') met = run.slots >= run.slotsTotal;
  else if (ch.type === 'speed') met = time <= (ch.par || 0);
  if (met) G.localStars.add(seg.zone.id);
  const prevBest = Number(seg.zone.bestTime);
  const newBestTime = !(Number.isFinite(prevBest) && prevBest > 0) || time < prevBest;
  G.lockHero = true;
  startResults({ seg, how, first, time, coins: run.coins, coinsTotal: run.coinsTotal, damage: run.damage, challenge: ch, met, newBestTime, hadBest: Number.isFinite(prevBest) && prevBest > 0 });
  emit({ type: 'zoneCleared', zoneId: seg.zone.id, firstClear: first, time, coins: run.coins, coinsTotal: run.coinsTotal, damageTaken: run.damage, challengeMet: met, newBestTime });
}

/* ---------------- per-frame level update ---------------- */
function updateMovers(entry) {
  for (const m of entry.rt.movers) {
    if (m.type === 'lily' || m.type === 'drawer') continue; // lily pads are driven by 56-hazards, the printer's drawer by 59-printer
    const ox = m.x, oy = m.y;
    const s = Math.sin(G.t * m.speed + m.phase);
    if (m.axis === 'x') m.x = m.bx + s * m.range;
    else m.y = m.by - (0.5 - 0.5 * Math.cos(G.t * m.speed + m.phase)) * m.range;
    m.dx = m.x - ox; m.dy = m.y - oy;
  }
}

function heroNear(x, y, rx, ry) {
  const h = G.hero;
  return Math.abs(h.x + h.w / 2 - x) <= rx && Math.abs(h.y + h.h - y) <= ry;
}

/** A checkpoint: a retry starts there with the drinks the hero had when it first got there (a water cooler's are full). */
function setCheckpoint(x, y, drinks) { G.checkpoint = { x, y, drinks }; }

/** The hero at (hx, hy, its middle) touches a coin or a dropped thing at (x, y): 3 px of grace on every side (user
 *  2026-12-23: "make coin hitboxes slightly bigger"; it was 9 x 13). */
function reaches(hx, hy, x, y) { return Math.abs(hx - x) < 12 && Math.abs(hy - y) < 16; }

function updateCoins(rt, seg) {
  const h = G.hero, camL = G.cam.x - 60, camR = G.cam.x + W + 60;
  const hx = h.x + h.w / 2, hy = h.y + h.h / 2;
  for (const c of rt.coins) {
    if (c.taken) continue;
    if (c.vx != null) {
      // a loose coin (the Job Scam Mimic's burst): pops out, bounces, then flies to the hero
      c.magnet = (c.magnet || 0) + 1;
      if (c.magnet > 24 && h.dead === 0) {
        const dx = hx - c.x, dy = hy - c.y, d = Math.hypot(dx, dy) || 1, sp = Math.min(6, 1 + (c.magnet - 24) * 0.12);
        c.vx = (dx / d) * sp; c.vy = (dy / d) * sp;
        c.x += c.vx; c.y += c.vy;
      } else {
        c.vy = Math.min(c.vy + gravityNow(), 4);
        c.x += c.vx;
        if (tileAtPx(c.x, c.y) === 1) { c.x -= c.vx; c.vx = -c.vx * 0.5; }
        c.y += c.vy;
        if (c.vy > 0 && tileAtPx(c.x, c.y + 4) === 1) { c.y = Math.floor((c.y + 4) / TILE) * TILE - 4; c.vy = -c.vy * 0.45; c.vx *= 0.7; }
      }
    } else if (c.x < camL || c.x > camR) continue;
    if (reaches(hx, hy, c.x, c.y)) {
      c.taken = true;
      if (G.run && G.run.seg === seg && !G.run.cleared) G.run.coins++;
      pocketCoins(1); sparks(c.x, c.y, 5, ['#fff4b0', '#f0c040', '#ffffff'], 1.2); // (on every play; banked at a cooler or the exit)
      Sound.sfx('coin');
    }
  }
}

function updateEntry(entry) {
  const rt = entry.rt, seg = entry.seg, geo = entry.geo, h = G.hero;
  const camL = G.cam.x - 60, camR = G.cam.x + W + 60;
  const cleared = zoneIsCleared(seg);

  // dynamic walls
  rt.walls.clear();
  if (geo.arena && rt.boss) {
    if (!cleared && !rt.boss.dead) rt.walls.add(geo.arena.wallR);
    const I = G.fight && G.fight.entry === entry ? G.fight.intro : null;
    if (!cleared && G.fight && G.fight.entry === entry && (!I || I.t >= I.gateAt)) rt.walls.add(geo.arena.wallL);
  }
  if (geo.hunt && !cleared && !rt.objectiveDone) rt.walls.add(Math.floor(geo.exitX / TILE));

  shutterStep(entry, cleared); updateHatch(entry); updateSlots(entry); updateMailroom(entry, cleared); updateSam(entry.rt); updateSecrets(entry);

  // G.cause: who hurts the hero during this update (the death screen's "taken out by", causeNow in 50-entities.js)
  const offFloor = (e) => geo.map && (e.y + e.h < G.cam.y - 40 || e.y > G.cam.y + H + 40); // (a drawn map's other floors wait)
  for (const e of rt.enemies) if (!e.dead && e.x + e.w > camL && e.x < camR && !offFloor(e)) { G.cause = foeCause(e); updateEnemy(e); }
  G.cause = null;
  if (G.training) trainingTick(); // (the dev harness's training room, 63-training.js)
  for (const dm of rt.dummies) dummyStep(dm);
  updateHazards(entry);
  G.cause = null;
  updateCoins(rt, seg);
  updateDrops(rt);
  if (isTown(seg)) updateTown(entry);

  // props: the checkpoints, time clocks and the water cooler before a boss (58-snacks.js)
  for (const p of rt.props) {
    p.t++;
    if (p.glug > 0) p.glug--;
    if (p.type === 'flag' || p.type === 'cooler') {
      const near = heroNear(p.x, p.y, 12, 40) && h.dead === 0, cool = p.type === 'cooler';
      if (near && !(cool && G.fight)) {
        if (!p.on) {
          p.on = true; p.raise = 0; p.drinks = h.drinks;
          if (cool) { Sound.sfx('checkpoint'); sparks(p.x, p.y - 28, 10, ['#fff0a0', '#ffffff', seg.color || '#e03a3a']); floatText(p.x, p.y - 54, 'CHECKPOINT', '#fff0a0'); } else punchIn(p);
          if (G.run) G.run.heartsTaken = [];
        }
        if (cool && !p.near) useCooler(p, seg);
        setCheckpoint(p.x, p.y, cool ? flaskTier() : p.drinks);
      }
      p.near = near && !(cool && G.fight);
      if (p.punch != null && p.punch < PUNCH.rack) updatePunch(p);
    }
    // a drawn level's signs speak up the first time the hero passes, so nobody has to know about reading them
    if (p.auto && !p.on && SCREEN.tips && h.dead === 0 && heroNear(p.x, p.y, 20, 40)) { p.on = true; showMessage(p.text, 320); }
    if (p.raise != null && p.raise < 1) p.raise = Math.min(1, p.raise + 0.04);
  }

  // boss / hunt
  if (rt.boss && !rt.boss.dead) {
    const b = rt.boss;
    if (b.id === 'ghost' || b.id === 'printer') {
      if (!G.fight && (b.id === 'printer' ? !printerAsleep(b) : b.state !== 'hidden')) startFight(seg, entry);
      if (!G.fight) { G.curBoss = b; updateBoss(b); G.curBoss = null; } // hidden: waits for the hero to come close
    } else if (!G.fight && !G.lockHero) {
      // as soon as the hero is fully through the door (so the gate can close behind them)
      const A = rt.arena, hx = h.x + h.w / 2;
      if (h.x >= A.ax0 + 1 && hx < A.ax1 - TILE && h.dead === 0) startFight(seg, entry);
    }
    if (G.fight && G.fight.entry === entry) {
      if (G.fight.intro) updateBossIntro(G.fight);
      G.curBoss = b; updateBoss(b); G.curBoss = null; // shots fired now belong to the boss's current move
      if (b.id !== 'ghost' && b.id !== 'printer' && cleared && !b.dead) {
        // optional rematch in cleared levels: leaving the arena ends it
        const hx = h.x + h.w / 2;
        if (hx < rt.arena.ax0 - 8 || hx > rt.arena.ax1 + 8) endFight(false);
      }
    }
  }

  if (G.lockHero) return; // the results screen is up: no more clears
  // exits
  const hx = h.x + h.w / 2;
  if (geo.exitX != null && G.run && !G.run.cleared && !isTown(seg) && hx > geo.exitX && h.dead === 0 && !(geo.exitY && Math.abs(h.y + h.h - geo.exitY) > 40)) { // (exitY: a drawn map can pass under its own exit)
    const ms = seg.milestone;
    if (ms === 'applied' || ((ms === 'response' || ms === 'interview') && rt.objectiveDone)) {
      const st = geo.props.find((p) => p.type === 'stairsUp');
      if (st) startClimb(st); else clearZone(seg, 'exit'); // (the stairs: up them first, 77-scene.js)
    }
    else if (ms === 'rejected' && !rt.warned) { rt.warned = true; showMessage('Use the anvil (Up or E) to forge your armour and clear this level.', 260); }
  }
  // offer pedestal
  if (geo.special.pedestal && G.run && !G.run.cleared) {
    const px = geo.special.pedestal.x;
    // generous: touching the pedestal or passing over it (even mid-jump) claims the crown
    const dx = Math.abs(hx - px), above = geo.special.pedestal.y - (h.y + h.h);
    if (h.dead === 0 && dx <= 16 && above >= -4 && above <= 90) { rt.crown = { t: 0 }; clearZone(seg, 'crown'); }
  }
  void cleared;
}

/** Crown fireworks and the forge hammering keep running under the results screen. */
function updateSpecials(entry) {
  const rt = entry.rt, seg = entry.seg, geo = entry.geo;
  if (rt.crown) {
    rt.crown.t++;
    if (rt.crown.t % 12 === 0 && rt.crown.t < 240) {
      const px = geo.special.pedestal.x;
      sparks(px + (Math.random() - 0.5) * 140, geo.special.pedestal.y - 60 - Math.random() * 60, 18, ['#ff6a6a', '#fff0a0', '#7af8ff', '#a0ff8a', '#ffffff'], 2.5);
    }
  }
  if (rt.forge) {
    rt.forge.t++;
    const ax = geo.special.anvil.x, ay = geo.special.anvil.y - 14;
    if (rt.forge.t % 30 === 1 && rt.forge.t < 90) { Sound.sfx('forge'); sparks(ax, ay, 16, ['#ffffff', '#ffd060', '#ff8a2a'], 3); shake(2); }
    if (rt.forge.t === 100) { floatText(ax, ay - 20, 'FORGED!', '#ffd060', true); clearZone(seg, 'forge'); }
    if (rt.forge.t > 120) rt.forge = null;
  }
}

/* ---------------- interaction (signs, the forge anvil) ---------------- */
function findInteract() {
  const h = G.hero, hx = h.x + h.w / 2, hy = h.y + h.h;
  let best = null, bd = 1e9;
  const consider = (type, x, y, rx, extra) => {
    const d = Math.abs(hx - x);
    if (d <= rx && Math.abs(hy - y) < 40 && d < bd) { bd = d; best = Object.assign({ type, x, y }, extra || {}); }
  };
  const entry = G.entry;
  if (!entry) return null;
  for (const p of entry.rt.props) {
    if (p.type === 'sign') consider('sign', p.x, p.y, 14, { text: p.text });
    else if (p.type === 'rack') consider('rack', p.x, p.y, 11, { cls: p.cls, label: CLASS_DEFS[p.cls].name.toUpperCase() });
    else if (p.type === 'exitGate' && entry.rt.gateShut) consider('exitGate', p.x, p.y, 22, { label: 'LEAVE' });
    else if (p.type === 'anvil' && G.run && !G.run.cleared && !entry.rt.forge) consider('anvil', p.x, p.y, 18, { entry });
    else if (p.type === 'smithAnvil') consider('smith', p.x, p.y, 22);
    else if (p.type === 'machine' && !G.fight) consider('machine', p.x, p.y, 14);
  }
  const pr = entry.rt.boss; // the printer's page (59-printer.js): there to be taken asleep, and to be pulled when it jams
  if (pr && pr.id === 'printer' && !pr.dead && !pr.dying && (printerAsleep(pr) || pr.state === 'jam')) consider('page', pr.x + pr.w / 2 + pr.face * 24, pr.y + pr.h, 24, { label: !printerAsleep(pr) ? 'PULL IT OUT' : ['TAKE YOUR PAGE', 'PULL', 'PULL HARDER'][Math.min(2, pr.tugs)], boss: pr });
  return best;
}

function doInteract(t) {
  const h = G.hero;
  switch (t.type) {
    case 'sign': showMessage(t.text, 300); Sound.sfx('menuMove'); break;
    case 'rack': takeRack(t.cls); break;
    case 'exitGate': tryGate(); break;
    case 'anvil': t.entry.rt.forge = { t: 0 }; h.vx = 0; break;
    case 'smith': openShop('smith'); break;
    case 'machine': openMachine(); break;
    case 'page': pullPage(t.boss); break;
    default: break;
  }
}

/* ---------------- setWorld ---------------- */
function applyWorld(zones) {
  const prevIds = new Set(G.segs.map((s) => s.zone.id));
  const hadWorld = G.worldSet;
  G.segs = buildSegs(zones);
  G.towns = buildTowns(G.segs);
  G.worldSet = true;
  // the level being played keeps its geometry; it only takes the app's fresh zone record
  if (G.level) {
    const s = segById(G.level.zone.id);
    if (s) { G.level.zone = s.zone; G.level.idx = s.idx; }
    else if (G.state === 'play') {
      exitLevel('map');
      openMap({});
      showMessage('That level is no longer on the map.', 200);
    }
  }
  const fresh = hadWorld ? G.segs.filter((s) => !prevIds.has(s.zone.id)) : [];
  mapWorldChanged(fresh);
}
