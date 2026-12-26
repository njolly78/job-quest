/* ==========================================================================
 * 30-biomes.js — 7 biomes (plus the campaign's Unemployment Hell): palettes, tiles, zone titles.
 * (Parallax layers live in 31-layers.js.)
 * ======================================================================== */

const BIOMES = {
  forest: {
    nouns: ['Forest', 'Woods', 'Greenwood'],
    sky: [[0, '#3a7ae0'], [0.3, '#5aa8f0'], [0.62, '#9ad8f8'], [1, '#d8f4f0']],
    tile: { top: '#4ab84a', topL: '#9ae86a', topD: '#2e8a3a', fill: '#8a5a33', fillD: '#6a4226', fillL: '#a87148', plat: '#a0703a', platD: '#6a4422', platL: '#c89058' },
    enemies: [['slime', 3], ['bat', 2], ['goblin', 2], ['bot', 1]],
    ambient: 'pollen', deco: ['flower', 'grass', 'bush', 'rock', 'mushroom'], sun: '#fff8c0',
  },
  caves: {
    nouns: ['Caverns', 'Grotto', 'Deeps'],
    sky: [[0, '#0e0818'], [0.45, '#1a1230'], [1, '#2e2042']],
    tile: { top: '#6c7a8e', topL: '#9aaabe', topD: '#4a5468', fill: '#3e3a52', fillD: '#2a2640', fillL: '#54506a', plat: '#5a5a70', platD: '#3a3a50', platL: '#7a7a90' },
    enemies: [['bat', 3], ['slime', 2], ['bot', 2], ['ghost', 1]],
    ambient: 'dust', deco: ['crystal', 'rock', 'mushroomGlow', 'crystal'], dark: true,
  },
  desert: {
    nouns: ['Dunes', 'Wastes', 'Sands'],
    sky: [[0, '#3a7ad8'], [0.38, '#7ab8e8'], [0.72, '#f0d8a0'], [1, '#f8c070']],
    tile: { top: '#f0cc78', topL: '#f8e4a8', topD: '#c8a050', fill: '#d0a058', fillD: '#a87a3a', fillL: '#e0b878', plat: '#b88a58', platD: '#8a6038', platL: '#d8aa78' },
    enemies: [['bot', 3], ['goblin', 3], ['slime', 1]],
    ambient: 'sand', deco: ['cactus', 'rock', 'skull', 'grassDry'], sun: '#fff4d0',
  },
  snow: {
    nouns: ['Peaks', 'Glacier', 'Summit'],
    sky: [[0, '#6a9ad8'], [0.4, '#9ac0e8'], [0.78, '#d8e8f8'], [1, '#f4f8ff']],
    tile: { top: '#f4f8ff', topL: '#ffffff', topD: '#b8d0ec', fill: '#6a86b0', fillD: '#4e6890', fillL: '#8aa4cc', plat: '#a8c8e8', platD: '#6a8ab0', platL: '#e0f0ff' },
    enemies: [['ghost', 3], ['bot', 2], ['bat', 2]],
    ambient: 'snow', deco: ['snowTuft', 'rock', 'pineSmall', 'snowTuft'], sun: '#ffffff',
  },
  swamp: {
    nouns: ['Bog', 'Marsh', 'Mire'],
    sky: [[0, '#2e4a3e'], [0.42, '#4e6e56'], [0.8, '#8aa078'], [1, '#a8b890']],
    tile: { top: '#5a7a2c', topL: '#8aaa4a', topD: '#3e5a1e', fill: '#4a3a24', fillD: '#33281a', fillL: '#62503a', plat: '#5a4a30', platD: '#3a2e1c', platL: '#7a6a48' },
    enemies: [['slime', 3], ['ghost', 2], ['goblin', 2], ['bat', 1]],
    ambient: 'fireflies', deco: ['reed', 'lily', 'mushroom', 'stump'], sun: '#e8f0c8',
  },
  sky: {
    nouns: ['Sky Isles', 'Cloudreach', 'Skyway'],
    sky: [[0, '#2a6ae0'], [0.38, '#5aa0f0'], [0.78, '#a8d8ff'], [1, '#e8f6ff']],
    tile: { top: '#6ad86a', topL: '#b0f890', topD: '#3aa84a', fill: '#c8b098', fillD: '#a08870', fillL: '#e0ccb4', plat: '#f4f8ff', platD: '#c0d0e8', platL: '#ffffff' },
    enemies: [['bat', 3], ['ghost', 2], ['bot', 2]],
    ambient: 'wind', deco: ['flower', 'grass', 'bush', 'flower'], sun: '#ffffff', floating: true,
  },
  autumn: {
    nouns: ['Ruins', 'Hollow', 'Old Halls'],
    sky: [[0, '#4a3a7a'], [0.34, '#9a5a8a'], [0.68, '#e88a5a'], [1, '#f8c878']],
    tile: { top: '#c8902a', topL: '#f0c050', topD: '#9a6420', fill: '#8a7a6a', fillD: '#6a5a4e', fillL: '#a8988a', plat: '#a89888', platD: '#786858', platL: '#c8b8a8' },
    enemies: [['ghost', 2], ['goblin', 3], ['bot', 2], ['slime', 1]],
    ambient: 'leaves', deco: ['leafPile', 'columnStub', 'mushroom', 'rock'], sun: '#ffd890',
  },
  // Unemployment Hell (the standalone campaign's bottom of the climb, 2026-12-19): worn office carpet over red rock,
  // cubicles and filing cabinets in a lava cavern. Not in BIOME_IDS, so the job tool's levels never roll it.
  hell: {
    nouns: ['Cubicle Caverns', 'Pit', 'Depths'],
    sky: [[0, '#12040a'], [0.4, '#2a0a10'], [0.75, '#561812'], [1, '#8a3216']],
    tile: { top: '#5e5a72', topL: '#8a86a0', topD: '#3e3a50', fill: '#4a1e1c', fillD: '#30100f', fillL: '#6a2e26', plat: '#9a9284', platD: '#625c52', platL: '#c4bca8' },
    enemies: [['bot', 3], ['slime', 2], ['goblin', 1], ['bat', 1]],
    ambient: 'embers', deco: ['fileCabinet', 'deadPlant', 'paperStack', 'officeChair', 'deadPlant', 'paperStack'], // (no water coolers: one is always a checkpoint)
    mapLand: { top: '#7a2e22', topL: '#a84a2e', topD: '#4e1a16', fill: '#3a1210', fillD: '#240a08' }, // red rock on the World Map
  },
};
/**
 * How dark an area's levels are (the hero's own light still shows the way). A village starts lit; `fade` is the
 * per-frame target, which (as it always has) lets a village in the caves fade to the caves' gloom.
 */
function biomeGloom(seg, fade) {
  if (!seg || (isTown(seg) && !fade) || seg.milestone === 'offer') return 0;
  return seg.biome === 'caves' ? 0.5 : seg.biome === 'hell' ? 0.3 : 0;
}

const SPECIAL_TILES = {
  castle: { top: '#9a94a8', topL: '#c8c2d8', topD: '#6a6478', fill: '#6a6478', fillD: '#4a4458', fillL: '#8a84a0', plat: '#8a84a0', platD: '#5a5470', platL: '#b4aec8', brick: true },
  gold: { top: '#f0c848', topL: '#fff0a0', topD: '#c89a28', fill: '#d8a838', fillD: '#a87a20', fillL: '#f0c860', plat: '#f0d070', platD: '#b08a30', platL: '#fff4c0', brick: true },
  forge: { top: '#7a6a5a', topL: '#a8988a', topD: '#5a4a3e', fill: '#5a4a40', fillD: '#3e3228', fillL: '#7a6a5e', plat: '#8a5a3a', platD: '#5a3a22', platL: '#b07a4a', brick: true },
};

const TILESETS = {};
// ground the hunt's ghost has drained (user 2026-12-23: "Maybe the grass is dead/poisoned/purple. Fade from green to purple
// in a gradient to show how the ghost has stolen the life from the area around it"): any biome's tiles mixed toward
// these, in BLIGHT_STEPS steps; the grass goes all the way, the earth and platforms partly
const BLIGHT_STEPS = 12;
const BLIGHT_PAL = { top: ['#6e4a8e', 1], topL: ['#ac86cc', 1], topD: ['#46305e', 1], fill: ['#3e2e4e', 0.65], fillD: ['#2a1e38', 0.65], fillL: ['#5c4672', 0.65], plat: ['#5e4a72', 0.6], platD: ['#3a2c4a', 0.6], platL: ['#8e76a6', 0.6] };
function buildTileset(key, blight) {
  const id = blight ? key + '~' + blight : key;
  if (TILESETS[id]) return TILESETS[id];
  let T = (BIOMES[key] && BIOMES[key].tile) || SPECIAL_TILES[key];
  if (blight) { T = Object.assign({}, T); for (const k in BLIGHT_PAL) T[k] = mix(T[k], BLIGHT_PAL[k][0], (BLIGHT_PAL[k][1] * blight) / BLIGHT_STEPS); }
  const rng = makeRng(hashStr('tiles-' + key));
  const ts = { top: [], fill: [], plat: null, under: null, side: T.fillD, pal: T };
  const speckle = (d, n) => { for (let i = 0; i < n; i++) { const x = rng.int(0, 15), y = rng.int(5, 15); d.r(x, y, rng.int(1, 2), 1, rng.chance(0.5) ? T.fillD : T.fillL); } };
  const bricks = (d, y0) => {
    for (let y = y0; y < 16; y += 4) {
      d.r(0, y, 16, 1, T.fillD);
      const off = ((y - y0) / 4) % 2 ? 4 : 12;
      d.r(off, y, 1, 4, T.fillD); d.r((off + 8) % 16, y, 1, 4, T.fillD);
      d.r(off + 1, y + 1, 3, 1, T.fillL);
    }
  };
  for (let v = 0; v < 3; v++) {
    const c = makeCanvas(16, 16), d = painter(ctx2d(c));
    d.r(0, 0, 16, 16, T.fill);
    if (T.brick) bricks(d, 5); else speckle(d, 7);
    d.r(0, 0, 16, 4, T.top); d.r(0, 4, 16, 1, T.topD);
    d.r(0, 0, 16, 1, T.topL);
    if (key === 'snow') { for (let x = 0; x < 16; x += rng.int(3, 6)) d.r(x, 4, rng.int(2, 3), rng.int(1, 3), T.top); }
    else if (key === 'desert') { d.r(rng.int(0, 10), 2, 4, 1, T.topL); }
    else if (key === 'hell') { for (let x = v % 2; x < 16; x += 3) d.r(x, 2, 1, 1, T.topD); d.r(0, 4, 16, 1, '#2a0c0c'); } // carpet weave, no grass
    else if (!T.brick) { for (let x = rng.int(0, 2); x < 16; x += rng.int(2, 4)) d.r(x, 4, 1, rng.int(1, 3), T.topD); for (let i = 0; i < 3; i++) d.r(rng.int(0, 14), rng.int(1, 2), 2, 1, T.topL); }
    if (key === 'autumn') { d.r(rng.int(0, 12), 1, 2, 1, '#e86a2a'); d.r(rng.int(0, 12), 2, 2, 1, '#d84a2a'); }
    ts.top.push(c);
  }
  for (let v = 0; v < 2; v++) {
    const c = makeCanvas(16, 16), d = painter(ctx2d(c));
    d.r(0, 0, 16, 16, T.fill);
    if (T.brick) bricks(d, 0); else speckle(d, 8);
    if (key === 'caves' && v === 1) { d.r(5, 6, 3, 3, '#5af0f8'); d.r(6, 7, 1, 1, '#e0ffff'); }
    if (key === 'hell' && v === 1) { d.r(3, 8, 6, 1, '#a8301a'); d.r(5, 9, 5, 1, '#e8601e'); d.r(7, 8, 1, 1, '#ffc050'); d.r(9, 10, 2, 1, '#a8301a'); } // ember vein
    if (key === 'desert') { d.r(0, 8 + v * 3, 16, 1, T.fillD); }
    if (key === 'forest' && v === 1) { d.r(4, 9, 4, 3, '#9a9aa8'); d.r(4, 9, 4, 1, '#c8c8d0'); }
    ts.fill.push(c);
  }
  {
    const c = makeCanvas(16, 8), d = painter(ctx2d(c));
    d.r(0, 0, 16, 6, T.plat); d.r(0, 0, 16, 1, T.platL); d.r(0, 5, 16, 1, T.platD);
    d.r(0, 0, 1, 6, T.platD); d.r(15, 0, 1, 6, T.platD);
    if (!T.brick && key !== 'sky') { d.r(7, 1, 1, 4, T.platD); d.r(3, 6, 2, 2, T.platD); d.r(11, 6, 2, 2, T.platD); }
    if (key === 'sky') { d.r(0, 5, 16, 1, '#e0e8f8'); d.r(2, 6, 4, 2, '#f4f8ff'); d.r(9, 6, 5, 1, '#f4f8ff'); }
    ts.plat = c;
  }
  if (BIOMES[key] && BIOMES[key].floating) {
    const c = makeCanvas(16, 16), d = painter(ctx2d(c));
    d.r(2, 0, 12, 5, T.fillD); d.r(4, 5, 8, 4, T.fillD); d.r(6, 9, 4, 3, T.fillD); d.r(7, 12, 2, 3, T.fillD);
    d.r(3, 0, 2, 4, T.fill); d.r(5, 5, 2, 3, T.fill);
    d.r(10, 2, 1, 6, T.topD); d.r(10, 8, 1, 2, T.top);
    ts.under = c;
  }
  TILESETS[id] = ts;
  return ts;
}

/** Boss names and name-card flavour lines. */
const BOSS_INFO = {
  imp: { name: 'Phone Screen Imp', sub: 'Fast talker. Faster hang-up.' },
  hydra: { name: 'Panel Hydra', sub: 'Three heads. Three questions at once.' },
  golem: { name: 'Technical Golem', sub: 'A whiteboard carved from stone.' },
  dragon: { name: 'Hiring Manager Dragon', sub: 'Guardian of the headcount.' },
  lich: { name: 'Final Round Lich', sub: 'The last round. Make it count.' },
  ghost: { name: 'Ghosting Ghost', sub: 'Seen 3 days ago. No reply.' },
  printer: { name: 'The Printer', sub: '' },
};

/** Zone title from milestone/biome/boss (deterministic by seed). */
function zoneTitle(milestone, biome, seed, boss) {
  const B = BIOMES[biome] || BIOMES.forest;
  seed = seed >>> 0;
  const noun = B.nouns[(seed >>> 3) % B.nouns.length];
  switch (milestone) {
    case 'response': return ['Haunted ' + noun, noun + ' of Echoes', noun + ' of Whispers'][(seed >>> 5) % 3];
    case 'interview': return 'Keep of the ' + ((BOSS_INFO[boss] || BOSS_INFO.imp).name);
    case 'offer': return 'The Golden Castle';
    case 'rejected': return [noun + ' Forge', 'Training Grounds', noun + ' Smithy'][(seed >>> 5) % 3];
    default: return [noun + ' of Applications', noun + ' of Open Roles', noun + ' of Cover Letters'][(seed >>> 5) % 3];
  }
}

/* ---------------- names + level extras (SPEC 7.7 / 7.8) ---------------- */

/** Modifier names, HUD/intro-card explanations. `lowgrav` now means a Reorg Warlock haunts the level. */
const MOD_INFO = {
  night: { name: 'Night', line: 'Night: it is dark. Torches and your own light show the way.' },
  rain: { name: 'Rain', line: 'Rain: a storm rolls in. The ground is the same, the view is murky.' },
  wind: { name: 'Wind gusts', line: 'Wind: gusts push you sideways. Time your jumps.' },
  movers: { name: 'Moving platforms', line: 'Moving platforms: ride them. Down + Jump drops through.' },
  lowgrav: { name: 'Reorg Warlock', card: 'Reorg Warlock (bends gravity)', line: 'A Reorg Warlock bends gravity here. Defeat it to set things right.' },
};

const ENEMY_INFO = {
  slime: { name: 'ATS Slime', elite: 'Senior' },
  bat: { name: 'Buzzword Bat', elite: 'Executive' },
  ghost: { name: 'Ghosting Ghost', elite: 'Principal' },
  bot: { name: 'Auto-Reject Bot', elite: 'Enterprise' },
  goblin: { name: 'Lowball Goblin', elite: 'Regional' },
  wisp: { name: 'Spam Wisp', elite: 'Bulk' },
  keeper: { name: 'Gatekeeper', elite: 'Head' },
  intern: { name: 'Unpaid Intern Imp', elite: 'Senior' },
  spider: { name: 'Red Tape Spider', elite: 'Senior' },
  mimic: { name: 'Job Scam Mimic', elite: 'Premium' },
  warlock: { name: 'Reorg Warlock', elite: 'Chief' },
  security: { name: 'Security', elite: 'Head of' },
};
function enemyTitle(type, elite) { const i = ENEMY_INFO[type] || ENEMY_INFO.slime; return elite ? i.elite + ' ' + i.name : i.name; }

const HAZARD_INFO = {
  stalactite: 'Falling stalactites', crumble: 'Crumbling ledges', logs: 'Rolling logs', thorns: 'Thorn bushes',
  quicksand: 'Quicksand', devil: 'Dust devils', icicle: 'Falling icicles', ice: 'Slippery ice', snowball: 'Rolling snowballs',
  crate: 'Sinking mail crates', vent: 'Gas vents', flood: 'Flood water', // (the mailroom's: 59-mailroom.js)
  geyser: 'Poison gas geysers', lily: 'Sinking lily pads', lightning: 'Lightning strikes', cloud: 'Crumbling clouds',
  rubble: 'Falling rubble', spikes: 'Spike traps', flamejet: 'Wall flame jets', blade: 'Swinging blades',
  ember: 'Ember drips', lava: 'Lava trough', rise: 'Rising lava', live: 'Live phone lines',
};
const HAZARD_IDS = Object.keys(HAZARD_INFO);
const BIOME_HAZARDS = {
  caves: ['stalactite', 'crumble'], forest: ['logs', 'thorns'], desert: ['quicksand', 'devil'],
  snow: ['icicle', 'ice', 'snowball'], swamp: ['geyser', 'lily'], sky: ['lightning', 'cloud'], autumn: ['rubble', 'spikes'],
  hell: ['lava', 'ember', 'crumble'],
};
/** New enemy types by biome (weights) and the first zone seq where each may appear. */
const BIOME_FOES = {
  forest: [['intern', 3], ['wisp', 2], ['mimic', 1]],
  caves: [['spider', 3], ['mimic', 2], ['intern', 1]],
  desert: [['wisp', 2], ['keeper', 2], ['mimic', 1], ['intern', 1], ['security', 1]],
  snow: [['wisp', 2], ['keeper', 2], ['intern', 1], ['security', 1]],
  swamp: [['intern', 2], ['wisp', 2], ['mimic', 1]],
  sky: [['wisp', 3], ['intern', 1]],
  autumn: [['spider', 2], ['keeper', 2], ['mimic', 1], ['security', 1]],
  hell: [['intern', 3], ['spider', 1], ['mimic', 1]],
};
const FOE_MIN_SEQ = { intern: 1, wisp: 2, mimic: 2, spider: 2, keeper: 3, security: 4 };
const NEW_FOES = ['wisp', 'keeper', 'intern', 'spider', 'mimic', 'security'];

/**
 * Hazards, featured new enemies, elite share and warlock count for a level.
 * Deterministic from the seed (its own RNG stream, so the terrain plan is unaffected).
 * `force` (dev only) can pin { hazards, foes, elite, warlocks }.
 */
function planExtras(ms, biome, seed, seq, round, mods, force) {
  const rng = makeRng(((seed >>> 0) ^ 0x4A2F11C3) >>> 0);
  seq = Math.max(0, Math.floor(Number(seq) || 0));
  let pool = ms === 'rejected' ? ['ember', 'lava'] : (BIOME_HAZARDS[biome] || ['thorns']).slice();
  let n = ms === 'rejected' ? 2 : ms === 'offer' ? 1 : clamp(1 + Math.floor(seq / 5), 1, 3);
  let hazards = [];
  while (n-- > 0 && pool.length) hazards.push(pool.splice(Math.floor(rng.next() * pool.length), 1)[0]);
  if (ms === 'interview') { hazards.push('flamejet'); if (round >= 3) hazards.push('blade'); }
  // featured new enemies (none on the first level, in offers or at the forge)
  let foes = [];
  if (ms !== 'offer' && ms !== 'rejected') {
    let fp = (BIOME_FOES[biome] || []).slice();
    if (ms === 'interview') fp.push(['keeper', 2], ['spider', 1]);
    fp = fp.filter(([t]) => seq >= FOE_MIN_SEQ[t]);
    let k = seq < 1 ? 0 : seq < 5 ? 1 : 2;
    while (k-- > 0 && fp.length) {
      const t = rng.weighted(fp);
      foes.push(t); fp = fp.filter((e) => e[0] !== t);
    }
  }
  let elite = ms === 'offer' || ms === 'rejected' || seq < 6 ? 0 : clamp(0.25 + (seq - 6) * 0.02, 0.25, 0.45);
  const has = (m) => (mods instanceof Set ? mods.has(m) : Array.isArray(mods) && mods.indexOf(m) >= 0);
  let warlocks = has('lowgrav') ? (seq >= 6 && rng.next() < 0.5 ? 2 : 1) : 0;
  if (force) {
    if (Array.isArray(force.hazards)) hazards = force.hazards.filter((t) => HAZARD_INFO[t]);
    if (Array.isArray(force.foes)) foes = force.foes.filter((t) => ENEMY_INFO[t]);
    if (force.elite != null) elite = clamp(Number(force.elite) || 0, 0, 1);
    if (force.warlocks != null) warlocks = clamp(Math.floor(force.warlocks), 0, 3);
  }
  const cap = ms === 'offer' ? 2 : ms === 'rejected' ? 4 : 6;
  const count = hazards.length ? clamp(Math.max(hazards.length, 3 + Math.floor(seq / 4)), 1, Math.max(cap, hazards.length)) : 0;
  return { hazards, foes, elite, warlocks, hazardCount: count };
}
