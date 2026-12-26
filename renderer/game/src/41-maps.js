/* ==========================================================================
 * 41-maps.js — levels drawn by hand (user 2026-12-23: "I'd like to have consistent maps we can design to fit the theme
 * of each level rather than generation for the standalone"). A zone that carries a `map` gets it instead of the
 * generator's level (generateGeo); the standalone campaign's are in renderer/standalone/maps.js. The job tool's zones
 * have none, so its levels are still generated.
 *
 * A map: { v?, mods?, challenge?, rise?, fight?, chunks: [{ name, rows, deco?, rooms?, lift?, signs? }] }. A chunk is a stretch of the
 * level; its rows are strings, one letter a tile, the last row the bottom of the world, all the same width. Chunks sit side
 * by side, left to right. A map can be as tall as it likes: the world is as high as its tallest chunk (14 rows at least),
 * and floors can sit above floors. v goes up when a level is redrawn, so old best times don't count.
 *
 *   #  solid ground or wall                   S  start          W  water cooler (the checkpoint)   E  the exit's arch
 *   M  vending machine      N  bench (W, M and N together: the safe area before a boss)      +  a heart, lying there (none are, since 2026-12-24)
 *   I  an office partition: a solid wall made of glass, to see through
 *   =  shelf (jump up through, Down+Z drops)  B  company banner 1-9  a sign: signs[n], shown as the hero passes
 *   ~  crumbling shelf (` the same: a floor of ~~``~~`` falls two tiles at a time)
 *                            o  coin           c v q p  crate, vase, barrel, box
 *   L  lava, in place of a floor's top tile   !  ember drip, from here down
 *   s slime  r auto-reject bot  g goblin  b bat  i intern pack  w wisp  k gatekeeper  x spider  m mimic  h ghost  u Security
 *   z  a slime that swallows the coins on the floor beside it, once it is on the screen (57-hungry.js)
 *   H  a class's stand (the first is the knight's, then CLASS_IDS' order)  T  practice dummy   G  the opening's gate
 *   ^  strip light on a ceiling               *  loudspeaker on a wall
 *   U  the exit as stairs up, in place of E: leave 4 tiles of floor from here on, and 5 of room above it
 *   P  the printer (59-printer.js), asleep: `fight: [from, to]` is the stretch of columns it keeps to
 *   R  a roller shutter, from here up to the ceiling: down until the printer is beaten (or Security, in a map that has it)
 *   _  a hatch: jump up through it as through a shelf, and it slams shut under you
 *
 * K V % " Z A, and flood, mail, hunt, shade, runoff: the flooded mailroom's (59-mailroom.js). A sign can be { text, look: 'hole' }.
 * X, ?, and secret: a cracked wall, and the hidden room behind it (59-secrets.js).
 * slots, tube: mail slots, and the glass tube they empty into (59-slots.js).
 *
 * l Q |, ladder, marks, frozen: ice, icicles and the career ladder (59-ladder.js).
 * a F Y, org: a Reorg Warlock, the forge and its anvil, and boxes that change places (59-orgchart.js).
 * ; @, mirage: quicksand, a dust devil, and offices that aren't there (59-mirage.js).
 * y ,  guide, trunks: a branch that holds, thorns, and the light that goes ahead (59-guide.js).
 * - : j, ring, arena: the phone lines, the phone, and a boss's room (59-lines.js).
 *
 * rise: lava that comes up after the hero (56-rising.js): [{ from, to, at, say? }], heights. It wakes when they stand at
 * height `at` or above, and climbs from `from` to `to`; `say` is the Loudspeaker's line. Put the lowest first.
 *
 * deco: { height: string }: furniture standing on the floor of that height, one letter a column (MAP_DECO). rooms: a wall
 * behind a stretch of level, { x, w, from, to, look, label? } in tiles and heights. lift: { x, from, to }: a lift two tiles
 * wide, in a shaft, from ground height `from` to `to`. A letter for another hazard goes in here when a map needs it.
 * ======================================================================== */

const MAP_FOES = { s: 'slime', r: 'bot', g: 'goblin', b: 'bat', i: 'intern', w: 'wisp', k: 'keeper', x: 'spider', m: 'mimic', h: 'ghost', u: 'security', a: 'warlock' };
const MAP_BREAKS = { c: 'crate', v: 'vase', q: 'barrel', p: 'box' };
const MAP_DECO = { f: 'fileCabinet', p: 'paperStack', c: 'officeChair', d: 'deadPlant', D: 'desk', O: 'ownDesk', C: 'cubicle', N: 'samDesk', J: 'posting', W: 'frostWindow', T: 'breakTable', G: 'guardChair', K: 'wallClock', Q: 'rubble', Y: 'fallenPlant' };
const LIFT_SPEED = 0.016;

/** The chunks side by side: { len, rows, at(c, k) } (k: 1 is the bottom row of tiles), and what's wrong with the drawing. */
function readMap(map) {
  const cols = [], problems = [], starts = [];
  let rows = BASE_ROWS;
  for (const ch of map.chunks) {
    const w = ch.rows[0].length; starts.push(cols.length);
    rows = Math.max(rows, ch.rows.length);
    ch.rows.forEach((r, i) => { if (r.length !== w) problems.push(ch.name + ': row ' + (i + 1) + ' is ' + r.length + ' wide, not ' + w); });
    for (const s of Object.values(ch.deco || {})) if (s.length > w) problems.push(ch.name + ': deco is wider than its rows');
    for (let x = 0; x < w; x++) cols.push(ch.rows.map((r) => r[x] || ' ').reverse());
  }
  return { len: cols.length, rows, starts, problems, at: (c, k) => (cols[c] && cols[c][k - 1]) || ' ' };
}

/** The hazards a map holds, for the world map's card. */
function mapHazards(map) {
  const all = map.chunks.map((ch) => ch.rows.join('')).join('');
  return [['L', 'lava'], ['!', 'ember'], ['~', 'crumble'], ['K', 'crate'], ['V', 'vent'], ['-', 'live'], [',', 'thorns'], [';', 'quicksand'], ['@', 'devil'], ['l', 'ice'], ['|', 'icicle']].filter(([t]) => all.includes(t)).map(([, k]) => k).concat(map.rise ? ['rise'] : []);
}

/** A map as a level's geometry (generateGeo's shape). The world must already be as tall as the map (setWorldRows). */
function mapGeo(map) {
  const M = readMap(map), geo = newGeo(M.len), H = geo.heights, problems = M.problems;
  geo.hazards = []; geo.hzCols = new Set(); geo.breakables = []; geo.map = true; geo.gate = null; geo.exitY = null;
  const flying = new Set(['bat', 'ghost', 'wisp', 'spider', 'warlock']);
  for (let c = 0; c < M.len; c++) {
    let hh = 0; while (M.at(c, hh + 1) === '#') hh++;
    H[c] = hh;
    for (let k = hh + 1; k <= ROWS; k++) if (M.at(c, k) === '#') geo.plat[(ROWS - k) * M.len + c] = 3;
  }
  const chunkOf = (c) => { let i = 0; while (i + 1 < M.starts.length && M.starts[i + 1] <= c) i++; return i; };
  let stands = 0;
  for (let c = 0; c < M.len; c++) for (let k = 1; k <= ROWS; k++) {
    const t = M.at(c, k), row = ROWS - k, x = c * TILE + 8, foot = (row + 1) * TILE;
    if (t === ' ' || t === '#') continue;
    const on = M.at(c, k - 1), held = '#=~`_-:yQ'.includes(on);
    if (t === 'I') { geo.plat[row * M.len + c] = 3; (geo.glass = geo.glass || new Set()).add(row * M.len + c); continue; }
    if (t === 'X') (geo.cracks = geo.cracks || []).push({ c, k }); // (drawn open: sealSecrets shuts it)
    else if (t === '=' || t === '~' || t === '`' || t === '_' || t === 'y' || t === 'Q') {
      if (t === 'Q' && M.at(c - 1, k) !== 'Q') { let n = 1; while (M.at(c + n, k) === 'Q') n++; geo.hazards.push({ type: 'ice', x0: c * TILE, x1: (c + n) * TILE, y: row * TILE }); }
      geo.plat[row * M.len + c] = 1;
      if (t === 'y') (geo.moss = geo.moss || []).push([c, row]);
      if (t === '_') (geo.hatch = geo.hatch || []).push({ c, row });
      if ((t === '~' || t === '`') && M.at(c - 1, k) !== t) { let n = 1; while (M.at(c + n, k) === t) n++; geo.hazards.push({ type: 'crumble', look: 'crumble', c0: c, n, row }); }
    } else if (t === 'L') {
      if (on !== '#') problems.push('lava with no floor under it at col ' + c);
      if (M.at(c - 1, k) !== 'L') { let n = 1; while (M.at(c + n, k) === 'L') n++; geo.hazards.push({ type: 'lava', x0: c * TILE, x1: (c + n) * TILE, y: surfY(k - 1), surf: surfY(k) + 4, phase: (c * 37) % 150 }); }
    } else if (t === '!') {
      let kk = k - 1; while (kk > 0 && !['#', '=', '~'].includes(M.at(c, kk))) kk--; // (it lands on the first shelf under it)
      geo.hazards.push({ type: 'ember', x, top: row * TILE, y: surfY(kk), phase: (c * 37) % 240 });
    } else if (t === ',') { // thorns, on the ground (59-guide.js)
      if (M.at(c - 1, k) !== ',') { let n = 1; while (M.at(c + n, k) === ',') n++; geo.hazards.push({ type: 'thorns', x0: c * TILE, x1: (c + n) * TILE, y: foot }); }
    } else if (t === 'l') { // (59-ladder.js)
      if (M.at(c - 1, k) !== 'l') { let n = 1; while (M.at(c + n, k) === 'l') n++; geo.hazards.push({ type: 'ice', x0: c * TILE, x1: (c + n) * TILE, y: foot }); }
    } else if (t === '|') {
      let kk = k - 1; while (kk > 0 && !'#=~`Qy-:'.includes(M.at(c, kk))) kk--;
      geo.hazards.push({ type: 'dropper', look: 'icicle', x, top: row * TILE + 6, y: surfY(kk) });
    } else if (t === ';') { // (59-mirage.js)
      if (M.at(c - 1, k) !== ';') { let n = 1; while (M.at(c + n, k) === ';') n++; geo.hazards.push({ type: 'quicksand', x0: c * TILE, x1: (c + n) * TILE, y: foot }); }
    } else if (t === '@') geo.hazards.push({ type: 'devil', x0: (c - 2) * TILE, x1: (c + 2) * TILE, y: foot, phase: (c * 37) % 200 });
    else if (t === '-' || t === ':') { // a cable tray (59-lines.js)
      geo.plat[row * M.len + c] = 1;
      if (M.at(c - 1, k) !== t) { let n = 1; while (M.at(c + n, k) === t) n++; geo.hazards.push(liveTray(c, n, row, t === ':' ? 2 : 1)); }
    } else if (t === 'o') geo.coins.push({ x, y: row * TILE + 6 });
    else if (t === '+') geo.hearts.push({ x, y: row * TILE + 6 });
    else if (t === '^') geo.decos.push({ type: 'tube', x, y: row * TILE, v: c % 4, back: true });
    else if (t === '"') geo.decos.push({ type: 'sprinkler', x, y: row * TILE, v: 0, back: true });
    else if (t === 'K') { // a mail crate afloat: its top is this height (59-mailroom.js)
      if (M.at(c - 1, k) !== 'K') { let n = 1; while (M.at(c + n, k) === 'K') n++; geo.hazards.push({ type: 'lily', look: 'crate', x: c * TILE + 1, y: surfY(k), w: n * TILE - 2, water: [c, c + n - 1] }); }
    } else if (t === 'V') geo.hazards.push({ type: 'geyser', look: 'vent', x, y: foot, wet: on !== '#', phase: (c * 37) % 200 });
    else if (t === '%') { // a burst pipe on the ceiling (59-mailroom.js)
      if (M.at(c - 1, k) !== '%') { let n = 1; while (M.at(c + n, k) === '%') n++; geo.hazards.push({ type: 'pour', x0: c * TILE + 4, x1: (c + n) * TILE - 4, y: row * TILE, foot: surfY(H[c]) }); }
    }
    else if (t === 'A') geo.hunt = { x, y: row * TILE, x0: (map.hunt || [0, M.len])[0] * TILE, x1: (map.hunt || [0, M.len])[1] * TILE };
    else if (t === 'Z') geo.enemies.push({ type: 'bot', x, y: foot, elite: false, ground: foot, busy: true });
    else if (t === 'z') geo.enemies.push({ type: 'slime', x, y: foot, elite: false, ground: foot, hungry: true }); // (57-hungry.js)
    else if (t === '*') geo.decos.push({ type: 'speaker', x, y: row * TILE, v: 0, back: true });
    else if (MAP_FOES[t]) {
      const type = MAP_FOES[t], fly = flying.has(type);
      let kk = k - 1; while (kk > 0 && M.at(c, kk) !== '#' && M.at(c, kk) !== '=') kk--;
      if (type === 'intern') for (let i = 0; i < 3; i++) geo.enemies.push({ type, x: x + (i - 1) * 12, y: foot, elite: false, pack: i });
      else geo.enemies.push({ type, x, y: fly ? row * TILE + 8 : foot, elite: false, ground: surfY(kk), post: type === 'wisp' });
      if (!fly && !held) problems.push(type + ' over nothing at col ' + c);
    } else {
      if (!held) problems.push('"' + t + '" over nothing at col ' + c + ', height ' + k);
      if (t === 'S') { geo.props.push({ type: 'startPost', x, y: foot }); geo.checkpoints.push({ x, y: foot, kind: 'start' }); }
      else if (t === 'W') { geo.props.push({ type: 'cooler', x, y: foot }); geo.checkpoints.push({ x, y: foot, kind: 'cooler' }); }
      else if (t === 'j') geo.props.push({ type: 'phone', x, y: foot });
      else if (t === 'F') geo.props.push({ type: 'forge', x, y: foot });
      else if (t === 'Y') { geo.special.anvil = { x, y: foot }; geo.props.push({ type: 'anvil', x, y: foot }); }
      else if (t === 'N') geo.props.push({ type: 'bench', x, y: foot });
      else if (t === 'M') geo.props.push({ type: 'machine', x, y: foot });
      else if (t === 'B') geo.props.push({ type: 'bannerPost', x, y: foot });
      else if (t === 'T') geo.props.push({ type: 'dummy', x, y: foot });
      else if (t === 'H') geo.props.push({ type: 'rack', x, y: foot, cls: CLASS_IDS[stands++] || 'knight' });
      else if (t === '?') (geo.spots = geo.spots || []).push({ x, y: foot });
      else if (t === 'P') geo.mini = { id: 'printer', x, y: foot, x0: (map.fight || [0, M.len])[0] * TILE, x1: (map.fight || [0, M.len])[1] * TILE };
      else if (t === 'R') { let kk = k; while (kk < ROWS && M.at(c, kk + 1) === ' ') kk++; geo.shutter = { c, r0: ROWS - kk, r1: row }; }
      else if (t === 'G') { geo.gate = { c, r0: row - 3, r1: row }; geo.props.push({ type: 'exitGate', x, y: foot }); }
      else if (t === 'E' || t === 'U') { geo.exitX = x; geo.exitY = foot; geo.props.push({ type: t === 'U' ? 'stairsUp' : 'arch', x, y: foot }); }
      else if (t >= '1' && t <= '9') {
        const sg = (map.chunks[chunkOf(c)].signs || {})[t], text = sg && sg.text ? sg.text : sg;
        if (!text) problems.push('sign ' + t + ' has no text');
        geo.props.push({ type: 'sign', x, y: foot, text: text || '', look: sg && sg.look, auto: true });
      } else if (MAP_BREAKS[t]) geo.breakables.push({ kind: MAP_BREAKS[t], x, y: foot });
      else problems.push('unknown letter "' + t + '" at col ' + c);
    }
  }
  geo.guard = !!geo.shutter && geo.enemies.some((e) => e.type === 'security'); // (57-security.js)
  for (const z of map.rise || []) geo.hazards.push({ type: 'rise', x0: 0, x1: M.len * TILE, y: WORLD_H, from: z.from, to: z.to, at: z.at, say: z.say || '' });
  const walls = [];
  map.chunks.forEach((ch, i) => {
    const c0 = M.starts[i];
    for (const r of ch.rooms || []) walls.push({ type: 'room', x: (c0 + r.x) * TILE, y: surfY(r.from), w: r.w * TILE, h: (r.to - r.from) * TILE, look: r.look || 'office', label: r.label, lx: r.lx, v: 0, back: true });
    for (const [k, s] of Object.entries(ch.deco || {})) [...s].forEach((t, x) => {
      if (t === ' ') return;
      const type = MAP_DECO[t], c = c0 + x;
      if (!type) { problems.push('unknown deco "' + t + '" at col ' + c); return; }
      if (M.at(c, +k) !== '#' && M.at(c, +k) !== '=') problems.push(type + ' over nothing at col ' + c + ', height ' + k);
      geo.decos.push({ type, x: c * TILE + 8, y: surfY(+k), v: (c * 7) % 4, back: type === 'cubicle' || type === 'wallClock' });
    });
    if (ch.lift) {
      const L = ch.lift, x = (c0 + L.x) * TILE, y0 = surfY(L.from) - 8;
      geo.movers.push({ x, y: y0, w: 32, axis: 'y', range: y0 - surfY(L.to), speed: LIFT_SPEED, phase: 0, from: L.from, to: L.to });
      walls.push({ type: 'shaft', x: x + 16, y: surfY(L.from), v: 0, h: surfY(L.from) - surfY(L.to) + 48, back: true });
    }
  });
  geo.decos = walls.concat(geo.decos); // (behind the furniture)
  mapMailroom(geo, map, M.len); // (59-mailroom.js)
  mapPieces(geo, map, M); // (59-lines.js)
  if (map.slots) { Object.assign(geo, mapSlots(map)); for (const s of geo.slots) if (s.seg < 0) problems.push('the slot ' + s.name + ' has no way to the tube'); } // (59-slots.js)
  geo.problems = problems; mapSecrets(geo, map, M.starts); // (59-secrets.js)
  if (!geo.checkpoints.some((p) => p.kind === 'start')) problems.push('no start (S)');
  if (geo.exitX == null) problems.push('no exit (E or U)');
  return geo;
}

/** A map's geometry with its problems, the ones checkMapGeo finds too (JQGame.checkMap, for the campaign's tests). */
function checkedMap(map) {
  const was = ROWS;
  setWorldRows(readMap(map).rows);
  try { const geo = mapGeo(map); geo.problems = geo.problems.concat(checkMapGeo(geo), checkMapWalls(geo)); return geo; } finally { setWorldRows(was); }
}

/** In a map with rooms, open tiles with no wall behind them: the area's background shows through (user 2026-12-23: it
 *  "breaks the flow between rooms"). A bottomless pit is left open. */
function checkMapWalls(geo) {
  const back = geo.decos.filter((d) => d.type === 'room').map((d) => ({ x0: d.x, x1: d.x + d.w, y0: d.y - d.h, y1: d.y }))
    .concat(geo.decos.filter((d) => d.type === 'shaft').map((d) => ({ x0: d.x - 20, x1: d.x + 20, y0: d.y - d.h, y1: d.y })));
  const out = [];
  if (!back.some((b) => b.x1 - b.x0 > 40)) return out;
  for (let c = 0; c < geo.len; c++) for (let r = 0, open = []; r < ROWS; r++) {
    if (r < ROWS - geo.heights[c] && geo.plat[r * geo.len + c] !== 3) { if (!back.some((b) => c * TILE >= b.x0 && (c + 1) * TILE <= b.x1 && r * TILE >= b.y0 && (r + 1) * TILE <= b.y1)) open.push(r); continue; }
    for (const q of open) out.push('no wall behind col ' + c + ', height ' + (ROWS - q));
    open = [];
  }
  return out;
}

/**
 * Can the slowest class (the knight: a plain jump, no specials) reach the exit, every flag, box and coin, and still get to
 * the exit from everywhere it can go? It tries the jumps for real, with the hero's own size, speed and gravity (PHYS),
 * from every place it finds it can stand: straight up, to each side (at once, late, let go early), a run-up, a step off
 * an edge, and a drop through a shelf. A pit ends a try, as does lava. A lift counts as standing room all along its shaft.
 *
 * Then the way through once more, every jump taken a tile early: a jump you have to make leaves a tile to spare (DESIGN-RULES 6.6).
 */
const JUMP_SPARE = 16; // px
function checkMapGeo(geo) {
  const out = [], len = geo.len, w = 10, h = 18, speed = CLASS_DEFS.knight.speed;
  const crates = geo.hazards.filter((z) => z.type === 'lily'), flood = geo.hazards.filter((z) => z.type === 'flood'); // (the mailroom's: somewhere to stand, and the end of a try)
  const boxes = (geo.org || []).flatMap((o) => o.slots.map((s) => ({ c: s[0], k: s[1], w: o.w, o }))), boxAt = (c, k) => boxes.find((b) => b.k === k && c >= b.c && c < b.c + b.w); // (59-orgchart.js)
  const tile = (px, py) => {
    if (px < 0 || px >= len * TILE) return 1;
    if (py >= WORLD_H) return 0;
    const c = Math.floor(px / TILE), r = Math.max(0, Math.floor(py / TILE));
    if (geo.heights[c] && r >= ROWS - geo.heights[c]) return 1;
    if (boxAt(c, ROWS - r)) return 2;
    if (crates.some((z) => c >= z.water[0] && c <= z.water[1] && r === Math.floor(z.y / TILE))) return 2;
    const p = py >= 0 ? geo.plat[r * len + c] : 0;
    return p === 3 ? 1 : p ? 2 : 0;
  };
  const lava = geo.hazards.filter((z) => z.type === 'lava');
  const lifts = geo.movers.map((m) => ({ x0: m.x, x1: m.x + m.w, c: Math.round(m.x / TILE), from: m.from, to: m.to }));
  const id = (c, k) => c * 256 + k, next = new Map(), back = new Map(), got = new Set(), fed = new Set();
  const onLift = (c, k) => lifts.find((f) => (c === f.c || c === f.c + 1) && k >= f.from && k <= f.to);
  const inLava = (x, feet) => lava.some((z) => feet > z.surf + 2 && feet < z.y + 6 && x + w > z.x0 + 2 && x < z.x1 - 2);
  // one try from standing at (c, k); returns the places it touches down
  let early = 0; // px short of the best place to jump from
  const tryMove = (c, k, dir, t0, t1, jump, run, drop) => {
    const found = [];
    let x = c * TILE + 3, y = surfY(k) - h, vx = run ? speed * dir : 0, vy = jump ? -PHYS.jumpV : 0;
    if (drop) y += 1;
    // (standing in the middle of a tile is already 11 px short of its edge, two px of foot still on it)
    if (early && jump && dir && tile(x - dir * (early - 11) + (dir > 0 ? 0 : w), y + h / 2) !== 1) x -= dir * (early - 11);
    for (let t = 0; t < 240; t++) {
      const push = dir && t >= t0 && t < t1 ? dir : 0;
      vx = push ? clamp(vx + push * PHYS.airAccel, -speed, speed) : Math.abs(vx) <= 0.18 ? 0 : vx - Math.sign(vx) * 0.18;
      vy = Math.min(vy + PHYS.g, PHYS.maxFall);
      x += vx;
      for (const yy of [y + 1, y + h / 2, y + h - 2]) {
        if (vx > 0 && tile(x + w - 0.01, yy) === 1) { x = Math.floor((x + w - 0.01) / TILE) * TILE - w; vx = 0; }
        else if (vx < 0 && tile(x, yy) === 1) { x = (Math.floor(x / TILE) + 1) * TILE; vx = 0; }
      }
      const was = y + h; y += vy;
      const xs = [x + w / 2, x + 1, x + w - 1];
      if (vy < 0) { for (const xx of xs) if (tile(xx, y) === 1) { y = (Math.floor(y / TILE) + 1) * TILE; vy = 0; break; } }
      geo.coins.forEach((q, i) => { if (Math.abs(x + w / 2 - q.x) < 9 && Math.abs(y + h / 2 - q.y) < 13) got.add(i); });
      (geo.slots || []).forEach((s, i) => { if (slotTakes(s, x + w / 2, y + h)) fed.add(i); });
      if (inLava(x, y + h) || y > WORLD_H || flood.some((z) => y + h > z.y + FLOOD_DEEP && x + w / 2 > z.x0 && x + w / 2 < z.x1)) return found;
      if (vy <= 0) continue;
      for (const f of lifts) if (x + w > f.x0 && x < f.x1) for (let q = f.from + 1; q <= f.to; q++) if (was <= surfY(q) + 0.5 && y + h >= surfY(q)) found.push([f.c, q]);
      for (const xx of xs) {
        const tt = tile(xx, y + h - 0.01), top = Math.floor((y + h - 0.01) / TILE) * TILE;
        if (tt === 1 || (tt === 2 && was <= top + 0.5 && !(drop && t < PHYS.dropFrames))) { found.push([Math.floor(xx / TILE), ROWS - top / TILE]); return found; }
      }
    }
    return found;
  };
  const link = (a, b) => { if (a === b) return; if (!next.has(a)) next.set(a, new Set()); next.get(a).add(b); if (!back.has(b)) back.set(b, new Set()); back.get(b).add(a); };
  const stand = (p) => [Math.floor(p.x / TILE), ROWS - Math.round(p.y / TILE)];
  const start = geo.checkpoints.find((p) => p.kind === 'start'), exit = geo.props.find((p) => p.type === 'arch' || p.type === 'stairsUp');
  if (!start || !exit) return out;
  const explore = (seen, link) => { for (const todo = [stand(start)]; todo.length;) {
    const [c, k] = todo.pop(), a = id(c, k);
    if (seen.has(a)) continue;
    seen.add(a);
    const lift = onLift(c, k), thin = tile(c * TILE + 8, surfY(k) + 1) === 2, land = [];
    if (lift) for (let q = lift.from; q <= lift.to; q++) for (const e of [0, 1]) land.push([lift.c + e, q]);
    const bx = boxAt(c, k); if (bx) for (const s of bx.o.slots) land.push([s[0] + c - bx.c, s[1]]); // (a box takes you along)
    land.push(...tryMove(c, k, 0, 0, 0, true));
    for (const dir of [-1, 1]) {
      for (const [t0, t1] of [[0, 999], [0, 12], [0, 22], [8, 999], [16, 999], [24, 999], [10, 22]]) land.push(...tryMove(c, k, dir, t0, t1, true));
      land.push(...tryMove(c, k, dir, 0, 999, true, true), ...tryMove(c, k, dir, 0, 999, false), ...tryMove(c, k, dir, 0, 14, false));
      const cc = c + dir; // a step along the floor
      if (tile(cc * TILE + 8, surfY(k) + 1) && tile(cc * TILE + 8, surfY(k) - 2) !== 1 && tile(cc * TILE + 8, surfY(k) - 17) !== 1) land.push([cc, k]);
    }
    if (thin) land.push(...tryMove(c, k, 0, 0, 0, false, false, true));
    for (const [cc, kk] of land) { link(a, id(cc, kk)); if (!seen.has(id(cc, kk))) todo.push([cc, kk]); }
  } return seen; };
  const seen = explore(new Set(), link);
  const home = new Set([id(...stand(exit))]), far = [...home];
  while (far.length) for (const b of back.get(far.pop()) || []) if (!home.has(b)) { home.add(b); far.push(b); }
  const spot = (n) => 'col ' + (n >> 8) + ', height ' + (n & 255), can = (p) => seen.has(id(...stand(p)));
  if (!can(exit)) out.push('the exit can\'t be reached');
  else {
    const was = [new Set(got), new Set(fed)]; // (what only an easier jump would pick up doesn't count)
    early = JUMP_SPARE; const easy = explore(new Set(), () => {}); early = 0;
    got.clear(); fed.clear(); was[0].forEach((q) => got.add(q)); was[1].forEach((q) => fed.add(q));
    const end = id(...stand(exit));
    if (!easy.has(end)) { // back from the exit to the first place the easy way doesn't get to
      const been = new Set([end]), from = [end]; let gap = null;
      while (from.length && !gap) { const b = from.shift(); for (const a of back.get(b) || []) { if (easy.has(a)) { gap = [a, b]; break; } if (!been.has(a)) { been.add(a); from.push(a); } } }
      out.push('a jump on the way through leaves less than a tile to spare' + (gap ? ': ' + spot(gap[0]) + ' to ' + spot(gap[1]) : ''));
    }
  }
  for (const n of seen) if (!home.has(n)) { out.push('stuck at ' + spot(n)); break; }
  for (const p of geo.checkpoints) if (!can(p)) out.push('checkpoint out of reach at ' + spot(id(...stand(p))));
  for (const p of geo.breakables) if (!can(p)) out.push(p.kind + ' out of reach at ' + spot(id(...stand(p))));
  for (const s of geo.secrets || []) if (s.spot && !can(s.spot)) out.push('the ' + s.item + ' is out of reach at ' + spot(id(...stand(s.spot))));
  (geo.slots || []).forEach((s, i) => { if (!fed.has(i)) out.push('the slot ' + s.name + ' is out of reach'); });
  geo.coins.forEach((p, i) => { if (!got.has(i)) out.push('coin out of reach at ' + spot(id(Math.floor(p.x / TILE), ROWS - Math.floor(p.y / TILE)))); });
  return out;
}
