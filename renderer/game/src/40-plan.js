/* ==========================================================================
 * 40-plan.js — planZone() (pure, deterministic) and the seeded level
 * generator that turns a zone into tiles, coins, enemies and props.
 * ======================================================================== */

function bossForRound(round) {
  const r = Math.max(1, Math.floor(Number(round) || 1));
  return BOSS_BY_ROUND[Math.min(r, 5) - 1];
}

/** Zone length in tiles: 80..140, deterministic from milestone + seed. */
/** Every level is this many times its original length (user request 2026-12-18: levels 2x as long).
 *  Enemies scale with length on their own; hazard sections and checkpoint flags are scaled in generateGeo. */
const LEVEL_SCALE = 2;

function zoneLengthFor(milestone, seed) {
  const r = makeRng(((seed >>> 0) ^ 0xA5A5A5A5) >>> 0);
  let base;
  switch (milestone) {
    case 'rejected': base = 80; break;
    case 'interview': base = r.int(100, 124); break;
    case 'offer': base = r.int(100, 116); break;
    case 'response': base = r.int(110, 140); break;
    default: base = r.int(96, 140);
  }
  return base * LEVEL_SCALE;
}

/** Par time (s) for the speed challenge: generous for the slowest class. */
function parFor(milestone, lenTiles) {
  const run = (lenTiles * TILE) / (1.4 * 60); // knight running non-stop
  const extra = { applied: 15, response: 45, interview: 70, offer: 20, rejected: 20 }[milestone] || 15;
  return Math.ceil((run * 1.6 + extra) / 5) * 5;
}

function seqOf(z, i) { return Number.isFinite(z && z.seq) ? z.seq : i; }

function planZoneImpl(opts) {
  const o = opts || {};
  const milestone = MILESTONES.includes(o.milestone) ? o.milestone : 'applied';
  const round = Math.max(1, Math.floor(Number(o.round) || 1));
  const company = String(o.company == null ? '' : o.company).trim() || 'Unknown Guild';
  const prevZones = (Array.isArray(o.prevZones) ? o.prevZones : []).filter(Boolean);
  const sorted = prevZones.map((z, i) => [seqOf(z, i), i, z]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((e) => e[2]);
  let seed;
  if (o.seed != null && Number.isFinite(Number(o.seed))) seed = Number(o.seed) >>> 0;
  else seed = hashStr(company.toLowerCase() + '|' + milestone + '|' + round + '|' + (o.seq != null ? o.seq : sorted.length));
  if (seed === 0) seed = 0x9E3779B9;
  const rng = makeRng(seed);

  // --- biome: never the previous zone's; prefer ones not used in the last 3 zones
  const prev = sorted[sorted.length - 1] || null;
  const prevBiome = prev && BIOMES[prev.biome] ? prev.biome : null;
  const recent = sorted.slice(-3).map((z) => z.biome);
  let cands = BIOME_IDS.filter((b) => b !== prevBiome);
  const fresh = cands.filter((b) => recent.indexOf(b) < 0);
  if (fresh.length) cands = fresh;
  if (milestone === 'offer' && cands.length > 1) cands = cands.filter((b) => b !== 'caves'); // the Golden Castle is never dark
  let biome = cands[Math.floor(rng.next() * cands.length)];
  // a set biome (the standalone campaign picks each level's area by its height on the climb, 2026-12-19)
  if (typeof o.biome === 'string' && BIOMES[o.biome]) biome = o.biome;

  // --- modifiers: none on the first two zones, then 0–2 (slowly ramping)
  const index = sorted.length;
  const modifiers = [];
  const roll = rng.next();
  if (index >= 2) {
    const ramp = Math.min(1, (index - 2) / 8);
    let n = roll < 0.3 - 0.15 * ramp ? 0 : roll < 0.78 - 0.2 * ramp ? 1 : 2;
    if (milestone === 'rejected' || milestone === 'offer') n = Math.min(n, 1);
    let pool = MODIFIER_IDS.slice();
    if (biome === 'caves' || biome === 'hell') pool = pool.filter((m) => m !== 'rain' && m !== 'wind'); // underground
    if (milestone === 'offer') pool = pool.filter((m) => m !== 'night');
    if (prev && Array.isArray(prev.modifiers) && prev.modifiers.length && pool.length > 2) {
      // avoid copying the neighbour's exact modifier when possible
      pool.sort((a, b) => (prev.modifiers.indexOf(a) >= 0) - (prev.modifiers.indexOf(b) >= 0));
      pool = pool.slice(0, Math.max(2, pool.length - prev.modifiers.length));
    }
    for (let i = 0; i < n && pool.length; i++) {
      const k = Math.floor(rng.next() * pool.length);
      modifiers.push(pool.splice(k, 1)[0]);
    }
    modifiers.sort((a, b) => MODIFIER_IDS.indexOf(a) - MODIFIER_IDS.indexOf(b));
  } else rng.next(); // keep the RNG stream aligned

  // --- challenge
  let types = milestone === 'rejected' ? ['allcoins', 'speed'] : ['nodamage', 'allcoins', 'speed'];
  const prevCh = prev && prev.challenge && prev.challenge.type;
  if (prevCh && types.length > 1) { const t2 = types.filter((t) => t !== prevCh); if (t2.length) types = t2; }
  const type = types[Math.floor(rng.next() * types.length)];
  const challenge = { type };
  if (type === 'speed') challenge.par = parFor(milestone, zoneLengthFor(milestone, seed));

  const boss = milestone === 'interview' ? bossForRound(round) : milestone === 'response' ? 'ghost' : null;
  return { biome, modifiers, challenge, boss, seed, name: zoneTitle(milestone, biome, seed, boss) };
}

/* ==========================================================================
 * Level generation
 * Geometry is local to the segment: x in px from the segment's left edge,
 * y in absolute world px (0 = top, WORLD_H = bottom).
 * ======================================================================== */

const surfY = (h) => (ROWS - h) * TILE;

function newGeo(len) {
  return {
    len, heights: new Uint8Array(len), plat: new Uint8Array(len * ROWS),
    coins: [], hearts: [], enemies: [], props: [], decos: [], movers: [], torches: [],
    checkpoints: [], exitX: null, arena: null, hunt: null, castleFrom: null, special: {},
  };
}

function addDecos(geo, rng, biome, from, to, skip) {
  const B = BIOMES[biome] || BIOMES.forest;
  for (let c = from; c < to; c++) {
    if (!geo.heights[c] || skip(c)) continue;
    if (rng.next() < 0.32) geo.decos.push({ type: rng.pick(B.deco), x: c * TILE + rng.int(2, 13), y: surfY(geo.heights[c]), v: rng.int(0, 3) });
  }
}

/** Columns each hazard section needs (they build their own flat margins). */
const HAZARD_ROOM = { stalactite: 13, icicle: 13, rubble: 13, crumble: 9, cloud: 9, logs: 16, snowball: 16, thorns: 9, quicksand: 12, devil: 13, ice: 13, geyser: 8, lily: 16, lightning: 11, spikes: 9, flamejet: 13, blade: 10, ember: 7, lava: 9 };

function generateGeo(seg) {
  if (isTown(seg)) return generateTownGeo(seg);
  if (seg.map) return mapGeo(seg.map); // (drawn by hand: 41-maps.js)
  const len = seg.len, ms = seg.milestone, mods = seg.mods;
  const rng = makeRng(((seg.seed >>> 0) ^ 0x51ED270B) >>> 0);
  const ex = seg.extras || planExtras(ms, seg.biome, seg.seed, seg.seq || 0, seg.round || 1, mods);
  const geo = newGeo(len);
  geo.hazards = []; geo.hzCols = new Set();
  const H = geo.heights;
  let h = 3, c = 0;
  const setFlat = (n) => { for (let i = 0; i < n && c < len; i++) H[c++] = h; };
  const coin = (x, y) => geo.coins.push({ x, y });
  const platform = (c0, n, row) => { for (let i = c0; i < c0 + n && i < len; i++) geo.plat[row * len + i] = 1; };
  const markCols = (a, b) => { for (let i = a; i <= b; i++) geo.hzCols.add(i); };
  const flag = (col) => {
    geo.props.push({ type: 'flag', x: col * TILE + 8, y: surfY(H[col]) });
    geo.checkpoints.push({ x: col * TILE + 8, y: surfY(H[col]), kind: 'flag' });
    if (seg.biome === 'hell') geo.hearts.push({ x: (col + 2) * TILE + 8, y: surfY(H[col]) - 10 }); // (clocks fill nothing: 58-snacks.js)
  };
  // a boss's door: the last checkpoint before it is a water cooler, with a vending machine beside it (58-snacks.js)
  const cooler = (at) => { const p = geo.props.filter((q) => q.type === 'flag').pop(); p.type = 'cooler'; geo.props.push({ type: 'machine', x: at * TILE + 8, y: surfY(3) }); return geo.props[geo.props.length - 1]; };

  // ---- start: the level's own start point + company banner post (no waystones: the map replaces them)
  setFlat(10);
  geo.props.push({ type: 'startPost', x: 2 * TILE + 8, y: surfY(3) });
  geo.props.push({ type: 'bannerPost', x: 8 * TILE + 8, y: surfY(3) });
  if (seg.seq > 0 && ms !== 'rejected') geo.props.push({ type: 'machine', x: 5 * TILE + 8, y: surfY(3) }); // (none in the first level: nobody has a coin yet)
  geo.checkpoints.push({ x: 2 * TILE + 8, y: surfY(3), kind: 'start' });

  const endLen = ms === 'interview' ? 32 : ms === 'offer' ? 18 : ms === 'rejected' ? 18 : 10;
  const bodyEnd = len - endLen;
  const midCol = Math.floor((10 + bodyEnd) / 2);
  // checkpoint flags evenly through the body: one per original level length (two in a doubled level, at the thirds)
  const flagCols = [];
  for (let k = 1; k <= LEVEL_SCALE; k++) flagCols.push(Math.floor(10 + ((bodyEnd - 10) * k) / (LEVEL_SCALE + 1)));
  let flagsPlaced = 0;

  const kinds = (() => {
    if (ms === 'rejected') return [['flat', 3], ['step', 3], ['plat', 3], ['hill', 2], ['dummy', 4]];
    const k = [['flat', 3], ['step', 3], ['pit', 4], ['plat', 3], ['hill', 2], ['stairs', 2], ['arcpit', 3], ['pillar', 2], ['stack', 1]];
    if (ms === 'offer') return [['flat', 3], ['plat', 4], ['hill', 3], ['arcpit', 2], ['pillar', 3], ['step', 2], ['stack', 1]];
    if (mods.has('movers')) k.push(['mover', 5], ['moverPit', 3]);
    return k;
  })();

  // ---- hazard sections, spread evenly over the body (SPEC 7.7)
  const hzQueue = [];
  const nHz = ex.hazards.length ? ex.hazardCount * LEVEL_SCALE : 0; // same spacing as before in a longer level
  const seenHz = {};
  for (let k = 0; k < nHz; k++) {
    const type = ex.hazards[k % ex.hazards.length];
    hzQueue.push({ type, col: Math.floor(12 + ((k + 0.5) * (bodyEnd - 16)) / nHz), j: (seenHz[type] = (seenHz[type] || 0) + 1) - 1 });
  }
  // teach, test, twist, finale (LEVEL-DESIGN.md, user decision 2026-12-22): a hazard's first section teaches (a
  // gentler version, alone, breathing room after), its second tests (as built), later ones twist, in turn guarded
  // (a foe waits where you land) or doubled (two back to back), and the level's last section is the finale (doubled
  // and guarded, then a calm stretch). The Golden Castle stays a victory lap.
  let twists = 0;
  hzQueue.forEach((q) => {
    q.stage = ms === 'offer' ? 'test' : q.j === 0 ? 'teach' : q.j === 1 ? 'test' : twists++ % 2 ? 'double' : 'guard';
  });
  const HARD_STAGES = new Set(['guard', 'double', 'finale']);
  const guardCols = [], calm = new Set(); // where a twist's foe waits; stretches kept free of foes
  // the columns a section takes (with a waiting flag's 3), so the finale's spot can be kept for it
  const needOf = (q) => {
    const two = q.stage === 'double' || q.stage === 'finale', guarded = q.stage === 'guard' || q.stage === 'finale';
    return (HAZARD_ROOM[q.type] || 12) * (two ? 2 : 1) + 2 + (guarded ? 4 : 0) + (q.stage === 'teach' ? 4 : q.stage === 'finale' ? 6 : 0) + 3;
  };
  // the finale is the level's first hazard (taught at the start), in a spot kept free just before the end: the last
  // section needs the most room, so left to the spacing it was the one that never fit. 10 spare columns cover a
  // terrain piece running past its spot.
  if (ms !== 'offer' && hzQueue.length >= 3) {
    const f = { type: ex.hazards[0], stage: 'finale', j: 99 };
    f.col = bodyEnd - needOf(f) - 10;
    hzQueue[hzQueue.length - 1] = f;
  }

  const hazardSection = (type, stage) => {
    const c0 = c, phase = rng.int(0, 239), teach = stage === 'teach';
    switch (type) {
      case 'stalactite': case 'icicle': case 'rubble': {
        setFlat(3); const a = c; setFlat(6); setFlat(3);
        const cols = teach || rng.chance(0.5) ? [a + 1, a + 4] : [a, a + 2, a + 5]; // teaching: two drops, not three
        for (const cc of cols) geo.hazards.push({ type: 'dropper', look: type, x: cc * TILE + 8, y: surfY(h), top: surfY(h) - 108 });
        for (let i = 1; i < 6; i += 2) coin((a + i) * TILE + 8, surfY(h) - 10);
        markCols(a - 1, a + 6);
        break;
      }
      case 'crumble': case 'cloud': {
        setFlat(8);
        const row = ROWS - h - 3;
        if (row >= 1) {
          platform(c0 + 2, 4, row);
          for (let i = 0; i < 4; i++) coin((c0 + 2 + i) * TILE + 8, row * TILE - 10);
          geo.hazards.push({ type: 'crumble', look: type, c0: c0 + 2, n: 4, row });
        }
        break;
      }
      case 'logs': case 'snowball': {
        if (h >= 5) { h -= 2; setFlat(3); }
        setFlat(3); const a = c; h += 1; setFlat(3); h += 1; setFlat(5);
        geo.hazards.push({ type: 'roller', look: type, x: (c - 2) * TILE + 8, y: surfY(h), period: 210 - Math.min(60, (seg.seq || 0) * 4) + (teach ? 60 : 0), phase });
        coin((a + 1) * TILE + 8, surfY(h - 1) - 30); coin((a + 4) * TILE + 8, surfY(h) - 30);
        markCols(a - 2, c - 1);
        break;
      }
      case 'thorns': {
        setFlat(3); const a = c, n = teach ? 1 : rng.int(1, 2); setFlat(n); setFlat(3);
        geo.hazards.push({ type: 'thorns', x0: a * TILE, x1: (a + n) * TILE, y: surfY(h) });
        // high over the bush, where a real jump carries you: it can only be picked up with your feet
        // 24+ px up, well clear of the spikes (the old 34 px could be taken while grazing them)
        coin(a * TILE + n * 8, surfY(h) - 46);
        markCols(a - 1, a + n);
        break;
      }
      case 'quicksand': {
        setFlat(4); const a = c, n = teach ? 2 : rng.int(2, 3); setFlat(n); setFlat(4);
        geo.hazards.push({ type: 'quicksand', x0: a * TILE, x1: (a + n) * TILE, y: surfY(h) });
        markCols(a - 1, a + n);
        break;
      }
      case 'devil': {
        setFlat(12);
        geo.hazards.push({ type: 'devil', x0: (c0 + 4) * TILE, x1: (c0 + 8) * TILE, y: surfY(h), phase });
        markCols(c0 + 3, c0 + 9);
        break;
      }
      case 'ice': {
        setFlat(2); const a = c, n = teach ? 5 : rng.int(5, 7); setFlat(n); setFlat(3);
        geo.hazards.push({ type: 'ice', x0: a * TILE, x1: (a + n) * TILE, y: surfY(h) });
        for (let i = 1; i < n; i += 2) coin((a + i) * TILE + 8, surfY(h) - 10);
        break;
      }
      case 'geyser': {
        setFlat(3); const a = c; setFlat(1); setFlat(3);
        geo.hazards.push({ type: 'geyser', x: a * TILE + 8, y: surfY(h), phase });
        markCols(a - 1, a + 1);
        break;
      }
      case 'lily': {
        // three kinds of swamp water (user request 2026-12-19: "more water tiles in a row with/without lilypads"),
        // picked by a hash so the level's own random draws don't shift:
        //  - one pad over 2 tiles of water (as before)
        //  - a pad chain: 4 or 6 tiles of water in a row, a pad every 2 tiles (pads sink, so keep hopping)
        //  - open pools: 2 or 3 pools of 2 tiles, no pads, between grassy islands 2 tiles wide (plain jumps)
        const roll = hashStr('water|' + seg.seed + '|' + c) % 10;
        const kind = teach || roll < 3 ? 'one' : roll < 7 ? 'chain' : 'pools'; // teaching: one pad first
        setFlat(3); const a = c;
        if (kind === 'pools') {
          const n = 2 + (roll % 2);
          for (let k = 0; k < n; k++) {
            const p = c; H[c++] = 0; H[c++] = 0;
            geo.hazards.push({ type: 'pool', y: surfY(h) + 1, water: [p, p + 1] });
            coin(p * TILE + 16, surfY(h) - 36);
            if (k < n - 1) setFlat(2);
          }
        } else {
          const n = kind === 'one' ? 1 : 2 + (roll % 2);
          for (let k = 0; k < n; k++) {
            const p = c; H[c++] = 0; H[c++] = 0;
            // (26 px wide, so the water between two pads at rest is 6 px and the 10 px hero can't slip down it; it was 12: user
            // request 2026-12-23. Drawn a pixel narrower each side)
            geo.hazards.push({ type: 'lily', x: p * TILE + 3, y: surfY(h) + 1, w: 26, water: [p, p + 1] });
          }
          if (n === 1) for (let i = -1; i <= 1; i++) coin(a * TILE + 16 + i * 12, surfY(h) - 40 + Math.abs(i) * 6);
          else for (let k = 0; k < n; k++) coin((a + k * 2) * TILE + 16, surfY(h) - 30);
        }
        setFlat(3);
        markCols(a - 2, c - 3);
        break;
      }
      case 'lightning': {
        setFlat(10);
        geo.hazards.push({ type: 'lightning', x0: c0 * TILE, x1: (c0 + 10) * TILE, y: surfY(h), period: 170 - Math.min(50, (seg.seq || 0) * 3) + (teach ? 40 : 0), phase: phase % 90 });
        break;
      }
      case 'spikes': {
        setFlat(3); const a = c; setFlat(2); setFlat(3);
        geo.hazards.push({ type: 'spikes', x0: a * TILE, x1: (a + 2) * TILE, y: surfY(h), phase });
        markCols(a - 1, a + 2);
        break;
      }
      case 'flamejet': {
        if (h >= 6) { h -= 1; setFlat(3); }
        setFlat(4); const face = c; h += 1; setFlat(5);
        geo.hazards.push({ type: 'flamejet', x: face * TILE, y: surfY(h - 1), len: 30, phase });
        markCols(face - 3, face);
        break;
      }
      case 'blade': {
        setFlat(9);
        geo.hazards.push({ type: 'blade', ax: (c0 + 4) * TILE + 8, ay: surfY(h) - 104, len: 86, phase: rng.range(0, 6.28) });
        markCols(c0 + 1, c0 + 8);
        break;
      }
      case 'ember': {
        setFlat(6);
        geo.hazards.push({ type: 'ember', x: (c0 + 3) * TILE + 8, top: surfY(h) - 112, y: surfY(h), phase });
        markCols(c0 + 2, c0 + 4);
        break;
      }
      case 'lava': {
        setFlat(3); const a = c; const lh = Math.max(1, h - 1); H[c++] = lh; H[c++] = lh; setFlat(3);
        geo.hazards.push({ type: 'lava', x0: a * TILE, x1: (a + 2) * TILE, y: surfY(lh), surf: surfY(h) + 4, phase });
        for (let i = -1; i <= 1; i++) coin(a * TILE + 16 + i * 12, surfY(h) - 40 + Math.abs(i) * 6);
        markCols(a - 1, a + 2);
        break;
      }
      default: setFlat(3);
    }
  };

  // a flag due within FLAG_PULL tiles of a twist or the finale waits and goes right before it, so a death there
  // costs a quick retry, not a walk back (LEVEL-DESIGN.md)
  const FLAG_PULL = 24;
  const flagDue = () => flagsPlaced < flagCols.length && c >= flagCols[flagsPlaced];
  /* The hunt's clearing: the Ghosting Ghost's own open stretch (user 2026-12-23: "i think the ghosting ghost boss feels unfair
   * because there are so many enemies around it. It should have its own "room" or stage without new enemies and with
   * platforms", "it doesnt have to be a room since it's more of a mini boss, just a designated area"). It hid at a random
   * spot of the ordinary level. HUNT_W flat tiles, no walls, a torch at either end: two low platforms and a higher one
   * between them, each a jump from the last, a flag just before, and no enemy placed within HUNT_CALM tiles of it. */
  const HUNT_W = 26, HUNT_CALM = 12, huntAt = ms === 'response' ? Math.min(Math.floor(len * 0.5), bodyEnd - HUNT_W - 8) : Infinity;
  const huntClearing = () => {
    while (h > 4) { h -= Math.min(2, h - 4); setFlat(3); }
    setFlat(2);
    if (!geo.checkpoints.length || c * TILE - geo.checkpoints[geo.checkpoints.length - 1].x > 10 * TILE) { flag(c - 1); if (flagDue()) flagsPlaced++; }
    cooler(c + 1).y = surfY(h);
    setFlat(4);
    const a = c, row = ROWS - h - 3;
    setFlat(HUNT_W);
    platform(a + 4, 4, row); platform(a + 10, 6, row - 2); platform(a + 18, 4, row);
    for (let i = 0; i < 3; i++) coin((a + 12 + i) * TILE, (row - 2) * TILE - 10);
    geo.torches.push({ x: a * TILE + 8, y: surfY(h) }, { x: (a + HUNT_W - 1) * TILE + 8, y: surfY(h) });
    geo.hunt = { x: (a + HUNT_W / 2) * TILE, y: surfY(h) - 40, x0: a * TILE, x1: (a + HUNT_W) * TILE };
    for (let i = a - HUNT_CALM; i < c + HUNT_CALM; i++) calm.add(i);
    setFlat(2);
  };
  while (c < bodyEnd) {
    if (!geo.hunt && c >= huntAt) { huntClearing(); continue; }
    // checkpoint flag on flat ground at each third
    if (flagDue()) {
      const nx = hzQueue[0];
      const wait = nx && HARD_STAGES.has(nx.stage) && nx.col - c <= FLAG_PULL && c < flagCols[flagsPlaced] + FLAG_PULL;
      if (!wait) {
        setFlat(2);
        flag(c - 1);
        setFlat(3);
        flagsPlaced++;
        continue;
      }
    }
    const room = bodyEnd - c;
    // sections drift later than their spots (twists take more room): at the finale's spot, drop any still waiting
    const lastHz = hzQueue[hzQueue.length - 1];
    if (lastHz && lastHz.stage === 'finale' && c >= lastHz.col && hzQueue.length > 1) hzQueue.splice(0, hzQueue.length - 1);
    if (hzQueue.length && c >= hzQueue[0].col) {
      const q = hzQueue.shift();
      // a finale a little short of room comes guarded but single, rather than not at all
      if (q.stage === 'finale' && room < needOf(q)) q.stage = 'guard';
      const two = q.stage === 'double' || q.stage === 'finale', guarded = q.stage === 'guard' || q.stage === 'finale';
      const need = needOf(q), fin = hzQueue.find((x) => x.stage === 'finale');
      if (fin && c + need > fin.col) continue; // it would run into the finale's spot: skip it
      if (room >= need) {
        if (flagDue()) { setFlat(2); flag(c - 1); setFlat(1); flagsPlaced++; } // the waiting flag
        (geo.sections = geo.sections || []).push({ col: c, type: q.type, stage: q.stage }); // for the dev tools
        hazardSection(q.type, q.stage);
        if (two) hazardSection(q.type, 'test');
        if (guarded) { setFlat(4); guardCols.push(c - 2); } // a foe waits on the flat ground past the section
        if (q.stage === 'teach' || q.stage === 'finale') { const a = c; setFlat(q.stage === 'finale' ? 6 : 4); for (let i = a; i < c; i++) calm.add(i); }
        continue;
      }
      hzQueue.length = 0; // no room left for the rest
    }
    let kind = rng.weighted(kinds);
    if (room < 10) kind = 'flat';
    switch (kind) {
      case 'flat': {
        const n = Math.min(room, rng.int(4, 7));
        const c0 = c; setFlat(n);
        if (rng.chance(0.5) && n >= 4) for (let i = 1; i < n - 1; i++) coin(c0 * TILE + i * TILE + 8, surfY(h) - 10);
        break;
      }
      case 'step': {
        const dir = h <= 2 ? 1 : h >= 6 ? -1 : rng.chance(0.5) ? 1 : -1;
        const amt = ms === 'rejected' ? 1 : rng.int(1, 2);
        h = clamp(h + dir * amt, 2, 6);
        setFlat(rng.int(3, 5));
        break;
      }
      case 'hill': {
        if (h >= 6) { setFlat(3); break; }
        h += 1; const c0 = c; setFlat(rng.int(2, 4));
        coin(c0 * TILE + 8, surfY(h) - 26); coin(c0 * TILE + 24, surfY(h) - 30);
        h -= 1; setFlat(3);
        break;
      }
      case 'stairs': {
        const up = h <= 3 ? true : h >= 5 ? false : rng.chance(0.6);
        for (let i = 0; i < 3; i++) { h = clamp(h + (up ? 1 : -1), 2, 6); setFlat(2); }
        setFlat(2);
        break;
      }
      case 'pit':
      case 'arcpit':
      case 'moverPit': {
        // requires >= 2 flat columns before (every section ends flat) - pit of 1..2
        const w = kind === 'pit' && rng.chance(0.4) ? 1 : 2;
        const pitStart = c;
        for (let i = 0; i < w; i++) H[c++] = 0;
        const hb = h;
        h = clamp(h + rng.pick([-2, -1, 0, 0, 1]), 2, 6);
        if (h > hb + 1) h = hb + 1;
        if (kind === 'arcpit') {
          const cx = pitStart * TILE + (w * TILE) / 2, top = Math.min(surfY(hb), surfY(h)) - 44;
          for (let i = -2; i <= 2; i++) coin(cx + i * 12, top + Math.round(i * i * 4.5));
        }
        if (kind === 'moverPit') {
          geo.movers.push({ x: pitStart * TILE + (w * TILE) / 2 - 16, y: Math.min(surfY(hb), surfY(h)) - 8, w: 32, axis: 'x', range: 40, speed: 0.012, phase: rng.range(0, 6.28) });
        }
        setFlat(rng.int(3, 4));
        break;
      }
      case 'plat': {
        const n = rng.int(7, 9), c0 = c; setFlat(n);
        const row = ROWS - h - 3, pc = c0 + rng.int(1, 2), pw = rng.int(3, 4);
        platform(pc, pw, row);
        for (let i = 0; i < pw; i++) coin((pc + i) * TILE + 8, row * TILE - 10);
        if (rng.chance(0.45) && row - 3 >= 2) {
          const pc2 = pc + rng.int(1, 2), pw2 = 2;
          platform(pc2, pw2, row - 3);
          coin(pc2 * TILE + 16, (row - 3) * TILE - 10);
        }
        break;
      }
      case 'stack': {
        // stacked one-way platforms: coins tucked between them teach Down + Jump (SPEC 7.9).
        // Everything here is also reachable by jumping up through the platforms.
        const c0 = c; setFlat(8);
        const r1 = ROWS - h - 3, r2 = r1 - 3;
        if (r2 >= 1) {
          platform(c0 + 2, 4, r1); platform(c0 + 2, 4, r2);
          for (let i = 0; i < 3; i++) coin((c0 + 2.5 + i * 1.5) * TILE + 0, r1 * TILE - 10);
          coin((c0 + 4) * TILE, r2 * TILE - 12);
          geo.stacks = (geo.stacks || 0) + 1;
        }
        break;
      }
      case 'pillar': {
        setFlat(2);
        if (h <= 4) { h += 2; const c0 = c; setFlat(2); coin(c0 * TILE + 16, surfY(h) - 12); h -= 2; }
        setFlat(3);
        break;
      }
      case 'mover': {
        const c0 = c; setFlat(10);
        const base = surfY(h);
        geo.movers.push({ x: (c0 + 2) * TILE, y: base - 16, w: 32, axis: 'y', range: 64, speed: 0.016, phase: rng.range(0, 6.28) });
        const row = ROWS - h - 6;
        if (row >= 1) { platform(c0 + 5, 4, row); for (let i = 0; i < 4; i++) coin((c0 + 5 + i) * TILE + 8, row * TILE - 10); }
        break;
      }
      case 'dummy': {
        const c0 = c; setFlat(6);
        geo.props.push({ type: 'dummy', x: (c0 + 3) * TILE + 8, y: surfY(h) });
        break;
      }
      default: setFlat(3);
    }
  }

  // ---- ending section
  if (ms === 'interview') {
    // ease down/up to height 3 with steps of <= 2
    while (h !== 3) { h += h > 3 ? -Math.min(2, h - 3) : Math.min(2, 3 - h); setFlat(2); }
    while (c < len) H[c++] = 3;
    const A = len - 26, B = len - 7;
    geo.arena = { wallL: A, wallR: B, floorY: surfY(3), x0: A * TILE, x1: (B + 1) * TILE };
    // checkpoint right outside the arena door (SPEC 7.10): a death costs a short walk, not a re-run
    flag(A - 2); cooler(A - 4);
    geo.exitX = (len - 4) * TILE + 8;
    geo.props.push({ type: 'arch', x: geo.exitX, y: surfY(3) });
    if (mods.has('movers')) {
      geo.movers.push({ x: (A + 4) * TILE, y: surfY(3) - 52, w: 32, axis: 'x', range: 40, speed: 0.01, phase: 0 });
      geo.movers.push({ x: (B - 6) * TILE, y: surfY(3) - 52, w: 32, axis: 'x', range: 40, speed: 0.01, phase: 3.1 });
    }
  } else if (ms === 'offer') {
    while (h !== 3) { h += h > 3 ? -Math.min(2, h - 3) : Math.min(2, 3 - h); setFlat(2); }
    const steps = [3, 3, 3, 4, 5, 5, 5, 4, 3];
    while (c < len - steps.length - 1) H[c++] = 3;
    const dais = c;
    for (const s of steps) H[c++] = s;
    while (c < len) H[c++] = 3;
    geo.special.pedestal = { x: (dais + 5) * TILE + 8, y: surfY(5) };
    geo.props.push({ type: 'pedestal', x: geo.special.pedestal.x, y: surfY(5) });
    geo.exitX = (len - 1) * TILE;
    geo.props.push({ type: 'arch', x: geo.exitX - 8, y: surfY(3), small: true });
    geo.castleFrom = Math.floor(len * 0.35) * TILE;
    // golden coin shower along the castle floor
    for (let x = geo.castleFrom + 40; x < dais * TILE - 20; x += 36) coin(x, surfY(3) - 40 - ((x / 36) % 2) * 10);
  } else if (ms === 'rejected') {
    while (h !== 3) { h += h > 3 ? -Math.min(2, h - 3) : Math.min(2, 3 - h); setFlat(2); }
    while (c < len) H[c++] = 3;
    geo.special.anvil = { x: (len - 9) * TILE + 8, y: surfY(3) };
    geo.props.push({ type: 'forge', x: (len - 13) * TILE + 8, y: surfY(3) });
    geo.props.push({ type: 'anvil', x: geo.special.anvil.x, y: surfY(3) });
    geo.exitX = (len - 3) * TILE + 8;
    geo.props.push({ type: 'arch', x: geo.exitX, y: surfY(3) });
  } else {
    setFlat(Math.max(0, len - c));
    // (Unemployment Hell is climbed out of: a stairwell up to the next floor instead of the arch. 77-scene.js)
    const up = seg.biome === 'hell', ec = up ? len - 6 : len - 4;
    geo.exitX = ec * TILE + 8;
    geo.props.push({ type: up ? 'stairsUp' : 'arch', x: geo.exitX, y: surfY(H[ec] || 3) });
  }
  for (let i = 0; i < len; i++) if (H[i] > 6 && i < len) H[i] = Math.min(H[i], 7);

  // ---- enemies (spaced, on flat ground, away from start/checkpoints/arena/hazards)
  const density = { applied: 11, response: 13, interview: 13, offer: 30, rejected: 0 }[ms] || 12;
  const leadEnd = ms === 'interview' ? geo.arena.wallL - 4 : bodyEnd;
  const cps = geo.checkpoints.map((p) => Math.floor(p.x / TILE));
  const okCol = (cc) => H[cc] && H[cc - 1] === H[cc] && H[cc + 1] === H[cc] && !geo.hzCols.has(cc) && !calm.has(cc) && !cps.some((p) => Math.abs(p - cc) < 4);
  const used = new Set();
  const findSpot = (from, to) => {
    for (let k = 0; k < 40; k++) {
      const cc = rng.int(from, Math.max(from, to));
      if (okCol(cc) && ![-2, -1, 0, 1, 2].some((d) => used.has(cc + d))) return cc;
    }
    return -1;
  };
  // intern imps: at most INTERN_CAP within INTERN_SPAN tiles either side of a pack (user request 2026-12-19).
  // They hop toward the hero from ~10 tiles away, so packs a screen apart still bunch up: the span is 1.5 screens.
  const INTERN_CAP = 5, INTERN_SPAN = 30;
  const internsNear = (cc) => geo.enemies.filter((e) => e.type === 'intern' && Math.abs(e.x / TILE - cc) < INTERN_SPAN).length;
  const putEnemy = (type, cc) => {
    let pack = 3;
    if (type === 'intern') {
      pack = Math.min(3, INTERN_CAP - internsNear(cc));
      if (pack < 2) {
        // no room for another pack here: place one of the biome's other enemies (no extra rng draw, so the rest of
        // the level's layout stays as it was)
        const others = (BIOMES[seg.biome] || BIOMES.forest).enemies.map((w) => w[0]).filter((t) => t !== 'intern');
        type = others.length ? others[cc % others.length] : 'slime';
      }
    }
    const gy = surfY(H[cc]);
    used.add(cc);
    const elite = ex.elite > 0 && rng.next() < ex.elite;
    if (type === 'intern') {
      // a pack of tiny hoppers (three, or two where the cap leaves room for only two), 12 px apart: leave out any
      // that would land in a hazard (or off flat ground)
      for (let i = 0; i < pack; i++) {
        const off = (i - (pack - 1) / 2) * 12, x = cc * TILE + 8 + off, col = Math.floor(x / TILE);
        if (off !== 0 && (geo.hzCols.has(col) || H[col] !== H[cc])) continue;
        geo.enemies.push({ type, x, y: gy, elite, pack: i });
      }
      used.add(cc - 1); used.add(cc + 1);
      return;
    }
    const fly = type === 'bat' || type === 'ghost' || type === 'wisp';
    let y = gy;
    if (fly) y = gy - rng.int(36, 56);
    if (type === 'spider') y = gy - 104;
    if (type === 'warlock') y = gy - rng.int(52, 64);
    geo.enemies.push({ type, x: cc * TILE + 8, y, elite: type === 'warlock' ? elite : elite, ground: gy });
  };
  if (density > 0) {
    let want = Math.floor((leadEnd - 14) / density);
    if (ms === 'offer') want = Math.min(want, 3);
    const B = BIOMES[seg.biome] || BIOMES.forest;
    // featured new enemies are guaranteed at least once
    for (const t of ex.foes) { const cc = findSpot(14, leadEnd - 3); if (cc > 0) { putEnemy(t, cc); want--; } }
    // a guarded twist's foe: one of the area's everyday enemies, waiting on the flat ground past the section
    for (const gc of guardCols) {
      if (gc >= leadEnd - 2 || !okCol(gc) || used.has(gc) || used.has(gc - 1) || used.has(gc + 1)) continue;
      putEnemy(rng.weighted(B.enemies), gc); want--;
    }
    const weights = ms === 'offer' ? [['slime', 1]] : B.enemies.concat(ex.foes.map((t) => [t, 1]));
    let tries = 0, lastC = 10;
    while (want > 0 && tries++ < 200) {
      const cc = lastC + rng.int(6, 12);
      if (cc >= leadEnd - 2) break;
      if (!okCol(cc) || used.has(cc) || used.has(cc - 1) || used.has(cc + 1)) { lastC = cc - 4; continue; }
      putEnemy(rng.weighted(weights), cc);
      lastC = cc; want--;
    }
  }
  // Reorg Warlocks (the `lowgrav` modifier, SPEC 7.8): from the middle of the level on
  for (let i = 0; i < ex.warlocks; i++) {
    const span = Math.max(4, leadEnd - 3 - midCol);
    const from = midCol + Math.floor((i * span) / ex.warlocks), to = midCol + Math.floor(((i + 1) * span) / ex.warlocks);
    let cc = findSpot(from, to);
    if (cc < 0) cc = findSpot(14, leadEnd - 3);
    if (cc > 0) putEnemy('warlock', cc);
  }

  // ---- night torches
  if (mods.has('night')) {
    for (let cc = 6; cc < len - 2; cc += rng.int(9, 13)) if (H[cc]) geo.torches.push({ x: cc * TILE + 8, y: surfY(H[cc]) });
  }

  // no two coins overlap: a coin closer than COIN_GAP to one already placed is left out (user request 2026-12-18)
  geo.coins = spaceCoins(geo.coins);

  // vases, crates, boxes and barrels to smash (user request 2026-12-18; 58-economy.js)
  placeBreakables(geo, seg, ms === 'offer' && geo.castleFrom ? Math.min(leadEnd, Math.floor(geo.castleFrom / TILE) - 2) : leadEnd);
  const propCols = new Set(geo.props.map((p) => Math.floor(p.x / TILE)));
  addDecos(geo, rng, seg.biome, 1, len - 1, (cc) => propCols.has(cc) || propCols.has(cc - 1) || propCols.has(cc + 1) || geo.hzCols.has(cc) || (geo.arena && cc >= geo.arena.wallL - 1 && cc <= geo.arena.wallR + 1));
  // the drained ground round the hunt's ghost: dead trees clear of the platforms, and a couple out where the grass turns
  if (geo.hunt) {
    const a = geo.hunt.x0 / TILE, flat = (cc) => H[cc] && H[cc - 1] === H[cc] && H[cc + 1] === H[cc] && !geo.hzCols.has(cc) && !geo.props.some((p) => Math.abs(p.x / TILE - cc) < 2);
    [[-9, 1], [2, 0], [8, 2], [16, 1], [23, 0], [33, 2]].forEach(([k, v]) => { if (flat(a + k)) geo.decos.push({ type: 'deadTree', x: (a + k) * TILE + 8, y: surfY(H[a + k]), v }); });
  }
  return geo;
}

/** Jump reach with NORMAL gravity (the level generator never relies on the warlock's spell). */
function verifyJumpPhysics() {
  const res = {};
  for (const cls of CLASS_IDS) {
    const speed = CLASS_DEFS[cls].speed;
    for (const [label, gMul, wind] of [['normal', 1, 0], ['wind', 1, -PHYS.windPush]]) {
      // farthest horizontal distance while landing one tile higher than take-off
      let y = 0, vy = -PHYS.jumpV, x = 0, apex = 0;
      for (let f = 0; f < 300; f++) {
        vy = Math.min(vy + PHYS.g * gMul, PHYS.maxFall); y += vy; x += speed + wind;
        apex = Math.min(apex, y);
        if (vy > 0 && y >= -TILE) break;
      }
      res[cls + ':' + label] = { reach: Math.round(x), apex: Math.round(-apex), need: 2 * TILE - 10 };
    }
  }
  return res;
}

const COIN_GAP = 12; // coins are 8 px wide; keep a clear gap between any two
function spaceCoins(coins) {
  const kept = [];
  for (const c of coins) if (kept.every((k) => Math.hypot(k.x - c.x, k.y - c.y) >= COIN_GAP)) kept.push(c);
  return kept;
}

/** Normal-gravity apex of a full jump, in px (feet). */
function jumpApexPx() {
  let y = 0, vy = -PHYS.jumpV, apex = 0;
  for (let f = 0; f < 200 && vy < 0.01; f++) { vy += PHYS.g; y += vy; apex = Math.min(apex, y); }
  return -apex;
}

/**
 * Static fairness check of one generated level (normal gravity only). Returns a list of problems.
 * Used by the automated sweep (dev hooks) - the generator is built so this list stays empty.
 */
function verifyLevelGeo(seg, geo) {
  const out = [], H = geo.heights, len = geo.len;
  const apex = jumpApexPx();
  const isPit = (c) => c >= 0 && c < len && !H[c];
  const stepAt = (c) => c > 0 && c < len && H[c] && H[c - 1] && H[c] !== H[c - 1];
  // a swamp pad chain is wider water, fair while there's a pad over every 2 tiles of it
  const padded = new Set();
  for (const z of geo.hazards || []) if (z.type === 'lily') for (let k = z.water[0]; k <= z.water[1]; k++) padded.add(k);
  // pits: <= 2 wide, landing at most one tile higher, flat run-up of >= 2
  for (let c = 1; c < len; c++) {
    if (isPit(c) && !isPit(c - 1)) {
      let w = 0; while (isPit(c + w)) w++;
      let chain = w > 2;
      for (let k = 0; k < w && chain; k++) if (!padded.has(c + k)) chain = false;
      if (w > 2 && !chain) out.push('pit wider than 2 at col ' + c);
      const hb = H[c - 1], ha = H[c + w] || 0;
      if (ha > hb + 1) out.push('pit landing too high at col ' + c);
      if (H[c - 2] !== hb) out.push('no flat run-up before pit at col ' + c);
    }
    if (stepAt(c) && H[c] - H[c - 1] > 2) out.push('step up > 2 tiles at col ' + c);
  }
  // hazards keep clear of required jumps
  const near = (a, b, m) => { for (let c = a - m; c <= b + m; c++) if (isPit(c) || stepAt(c)) return c; return -1; };
  for (const z of geo.hazards || []) {
    const ca = Math.floor((z.x0 != null ? z.x0 : (z.x != null ? z.x : z.ax || 0)) / TILE);
    const cb = z.x1 != null ? Math.floor((z.x1 - 1) / TILE) : ca;
    let m = 0;
    switch (z.type) {
      case 'quicksand': m = 4; break;
      case 'ice': m = 2; break;
      case 'devil': m = 3; break;
      case 'dropper': case 'thorns': case 'spikes': case 'geyser': case 'blade': case 'ember': m = 1; break;
      case 'lightning': m = 0; break;
      default: m = -1;
    }
    if (m >= 0) { const bad = near(ca, cb, m); if (bad >= 0) out.push(z.type + ' too close to a jump at col ' + bad); }
    if (z.type === 'lily' && (z.water[1] - z.water[0]) > 1) out.push('lily pit too wide');
  }
  // every coin reachable with normal gravity: from ground, a platform or a mover within reach
  for (const cn of geo.coins) {
    const cc = Math.floor(cn.x / TILE);
    let best = 1e9;
    for (let c = cc - 2; c <= cc + 2; c++) {
      if (c < 0 || c >= len) continue;
      if (H[c]) best = Math.min(best, surfY(H[c]) - cn.y);
      for (let r = 0; r < ROWS; r++) if (geo.plat[r * len + c] && r * TILE > cn.y - 4) best = Math.min(best, r * TILE - cn.y);
    }
    for (const mv of geo.movers) if (cn.x > mv.x - 24 && cn.x < mv.x + mv.w + 24) best = Math.min(best, (mv.axis === 'y' ? mv.y - mv.range : mv.y) - cn.y);
    // a lily pad is somewhere to stand too (the coins over a pad chain)
    for (const z of geo.hazards || []) if (z.type === 'lily' && cn.x > z.x - 24 && cn.x < z.x + z.w + 24) best = Math.min(best, z.y - cn.y);
    // hero centre (feet - 9) at apex must come within the 13 px pick-up radius
    if (best - 9 - apex > 13) out.push('coin out of reach at x ' + Math.round(cn.x) + ' (' + Math.round(best) + ' px up)');
  }
  for (const cp of geo.checkpoints) { const c = Math.floor(cp.x / TILE); if (!H[c] || H[c - 1] !== H[c] || H[c + 1] !== H[c]) out.push('checkpoint not on flat ground at col ' + c); }
  for (const e of geo.enemies) { const c = Math.floor(e.x / TILE); if (geo.hzCols.has(c) && e.type !== 'spider' && e.type !== 'warlock') out.push(e.type + ' standing in a hazard at col ' + c); }
  return out;
}
