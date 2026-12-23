/* ==========================================================================
 * 65-map.js — the World Map (SPEC 7.2): every level is a node on a winding
 * path over biome-tinted land, in zone order, ending at the locked gate.
 * The hero walks between nodes; Enter plays the selected level.
 * ======================================================================== */

const MAP_DX = 60;          // px between nodes
const MAP_X0 = 52;          // first node
const MAP_TOP = 16, MAP_BOT = 114; // map area (the info card sits below)
const MAP_BIOME_NAME = { forest: 'Forest', caves: 'Caves', desert: 'Desert', snow: 'Snow peaks', swamp: 'Swamp', sky: 'Sky islands', autumn: 'Autumn ruins', hell: 'Unemployment Hell' };
const MAP_KIND = { applied: 'Run', response: 'Hunt', interview: 'Boss keep', offer: 'Golden castle', rejected: 'Forge' };
const CHALLENGE_SHORT = { nodamage: 'No damage', allcoins: 'Every coin', speed: 'Beat par' }; // the Level Complete tally

function mapNodeY(i) { return Math.round(70 + Math.sin(i * 1.15 + 0.5) * 17 + Math.sin(i * 0.37) * 5); }

function buildMapNodes() {
  // levels in order, with a rest stop (town, inn, farm or camp) after every 5th one (66-town.js)
  const townAfter = new Map((G.towns || []).map((t) => [t.idx, t]));
  const nodes = [];
  for (const seg of G.segs) {
    nodes.push({ id: seg.zone.id, seg, biome: seg.biome });
    // a rest stop shows once the level before it is beaten, or when a later level is on the map already (the job tool
    // lists every level at once). User report 2026-12-19: the stop after level 15 showed as soon as 15 opened.
    const t = townAfter.get(seg.idx);
    if (t && (zoneIsCleared(seg) || seg.idx + 1 < G.segs.length)) nodes.push({ id: t.zone.id, seg: t, town: true, biome: t.biome });
  }
  nodes.forEach((nd, i) => { nd.x = MAP_X0 + i * MAP_DX; nd.y = mapNodeY(i); });
  const n = nodes.length;
  const last = n ? nodes[n - 1].biome : 'forest';
  nodes.push({ id: '__gate', gate: true, x: MAP_X0 + n * MAP_DX, y: mapNodeY(n), biome: last });
  return nodes;
}

// at least a screen wide: a short world (a new save, or the campaign's first level) left the right of the map black
function mapWidth(nodes) { return Math.max(W, nodes[nodes.length - 1].x + 70); }

function mapIndexOf(id) { return G.map ? G.map.nodes.findIndex((nd) => nd.id === id) : -1; }

function defaultMapSel(nodes) {
  for (let i = nodes.length - 2; i >= 0; i--) if (!zoneIsCleared(nodes[i].seg)) return i; // newest uncleared level
  return Math.max(0, nodes.length - 2); // all cleared: the last level (or the gate when there are none)
}

/* ---------------- opening / world changes ---------------- */
function openMap(opts) {
  opts = opts || {};
  const nodes = buildMapNodes();
  let sel = -1, unlock = null;
  const old = G.map;
  G.map = { nodes, sel: 0, hx: 0, hy: 0, face: 1, walk: null, camX: 0, t: 0, unlock: null, stamp: null, banner: null, fx: [], terrain: null, terrainKey: '' };
  if (opts.focusId) sel = mapIndexOf(opts.focusId);
  let walkTo = -1;
  if (G.pendingUnlock) {
    const k = mapIndexOf(G.pendingUnlock);
    if (k >= 0) {
      sel = k; unlock = G.pendingUnlock;
      // a rest stop right after the level just beaten: walk there first, not past it to the new level
      // (user report 2026-12-19: the hero skipped the rest area)
      const from = opts.focusId ? mapIndexOf(opts.focusId) : -1;
      if (from >= 0 && from + 1 < k && nodes[from + 1].town) { sel = from; walkTo = from + 1; }
    }
    G.pendingUnlock = null;
  }
  if (sel < 0 && old && old.nodes[old.sel]) sel = mapIndexOf(old.nodes[old.sel].id);
  if (sel < 0) sel = defaultMapSel(nodes);
  const m = G.map;
  m.sel = sel; m.hx = nodes[sel].x; m.hy = nodes[sel].y;
  m.camX = mapCamTarget();
  if (unlock) mapUnlockAnim(unlock, walkTo);
  if (opts.stampId && mapIndexOf(opts.stampId) >= 0) m.stamp = { id: opts.stampId, t: 0, star: !!opts.star };
  G.state = 'map'; G.paused = false; G.autoPaused = false;
  G.card = null; G.bossCard = null; G.message = null; G.hero = null;
  G.particles = []; G.projectiles = []; G.ambient = [];
  G.fade = { t: 0, len: 30, color: '#000000', peak: 0 };
  emit({ type: 'mapOpened' });
}

/** setWorld changed the zone list. `fresh`: levels that weren't there before. */
function mapWorldChanged(fresh) {
  const newest = fresh.length ? fresh[fresh.length - 1].zone.id : null;
  if (!G.map) { if (newest && G.started) G.pendingUnlock = newest; return; }
  const m = G.map;
  const selId = m.nodes[m.sel] ? m.nodes[m.sel].id : null;
  m.nodes = buildMapNodes();
  m.terrain = null;
  let k = selId ? mapIndexOf(selId) : -1;
  if (k < 0) k = defaultMapSel(m.nodes);
  m.sel = k;
  if (!m.walk) { m.hx = m.nodes[k].x; m.hy = m.nodes[k].y; }
  if (newest) {
    if (G.state === 'map') mapUnlockAnim(newest);
    else G.pendingUnlock = newest;
  }
}

/** The "NEW LEVEL UNLOCKED!" banner and sparkle for level `id`; the hero walks to it, or to `walkK` (a rest stop
 *  on the way) when given. */
function mapUnlockAnim(id, walkK) {
  const m = G.map, k = mapIndexOf(id);
  if (k < 0) return;
  m.unlock = { id, t: 0 };
  const seg = m.nodes[k].seg;
  m.banner = { t: 0, len: 170, title: 'NEW LEVEL UNLOCKED!', sub: seg ? seg.company + ' - ' + seg.title : '' };
  Sound.sfx('unlock');
  mapWalkTo(walkK != null && walkK >= 0 ? walkK : k);
}

/* ---------------- movement ---------------- */
function mapWalkTo(k) {
  const m = G.map;
  k = clamp(k, 0, m.nodes.length - 1);
  if (k === m.sel && !m.walk) return;
  const to = m.nodes[k];
  const dist = Math.hypot(to.x - m.hx, to.y - m.hy);
  m.walk = { fx: m.hx, fy: m.hy, t: 0, len: Math.max(8, Math.round(dist / 2.2)) };
  if (to.x !== m.hx) m.face = to.x > m.hx ? 1 : -1;
  m.sel = k;
  Sound.sfx('menuMove');
}

/** ↑/↓ follow the path where it turns: go to the neighbour that lies in that direction. */
function mapVertical(dir) {
  const m = G.map, cur = m.nodes[m.sel];
  let best = -1, bestDy = 3;
  for (const k of [m.sel - 1, m.sel + 1]) {
    const nd = m.nodes[k];
    if (!nd) continue;
    const dy = (nd.y - cur.y) * dir;
    if (dy > bestDy) { bestDy = dy; best = k; }
  }
  if (best >= 0) mapWalkTo(best);
  else mapWalkTo(m.sel + (dir < 0 ? -1 : 1));
}

function mapCamTarget() {
  const m = G.map;
  return clamp(Math.round(m.hx - W / 2), 0, Math.max(0, mapWidth(m.nodes) - W));
}

function mapEnter() {
  const m = G.map, nd = m.nodes[m.sel];
  if (!nd || m.walk) return;
  if (nd.gate) {
    Sound.sfx('gate');
    showMessage(gameText('gateMessage'), 200);
    if (G.gateCooldown <= 0) { emit({ type: 'gateInteract' }); G.gateCooldown = 60; }
    return;
  }
  Sound.sfx('menuSelect');
  const seg = nd.seg;
  G.fade = { t: 0, len: 40, color: '#000000', peak: 20, mid: () => enterLevel(seg) };
}

function updateMap(P) {
  const m = G.map;
  if (!m) return;
  m.t++;
  if (!G.fade || !G.fade.mid) {
    if (P.right) mapWalkTo(m.sel + 1);
    else if (P.left) mapWalkTo(m.sel - 1);
    else if (P.up) mapVertical(-1);
    else if (P.down) mapVertical(1);
    if (P.start || P.jump || P.attack || P.interact) mapEnter();
  }
  if (m.walk) {
    const w = m.walk, to = m.nodes[m.sel];
    w.t++;
    const k = clamp(w.t / w.len, 0, 1);
    m.hx = lerp(w.fx, to.x, k); m.hy = lerp(w.fy, to.y, k);
    if (w.t % 12 === 6) Sound.sfx('mapStep');
    if (k >= 1) m.walk = null;
  }
  const tx = mapCamTarget();
  m.camX += (tx - m.camX) * 0.14;
  if (Math.abs(tx - m.camX) < 0.3) m.camX = tx;
  // effects
  if (m.unlock) {
    m.unlock.t++;
    const nd = m.nodes[mapIndexOf(m.unlock.id)];
    if (nd && m.unlock.t % 6 === 0 && m.unlock.t < 90) mapSparks(nd.x, nd.y - 8, 4, ['#fff0a0', '#7af8ff', '#ffffff']);
    if (m.unlock.t > 120) m.unlock = null;
  }
  if (m.stamp) {
    m.stamp.t++;
    if (m.stamp.t === 24) { Sound.sfx('starStamp'); const nd = m.nodes[mapIndexOf(m.stamp.id)]; if (nd) mapSparks(nd.x + 8, nd.y - 20, 12, ['#fff0a0', '#f0c040', '#ffffff']); }
    if (m.stamp.t > 90) m.stamp = null;
  }
  if (m.banner) { m.banner.t++; if (m.banner.t >= m.banner.len) m.banner = null; }
  for (const p of m.fx) { p.x += p.vx; p.y += p.vy; p.vy += 0.05; p.life--; }
  m.fx = m.fx.filter((p) => p.life > 0);
}

function mapSparks(x, y, n, cols) {
  const m = G.map;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = 0.6 + Math.random() * 1.4;
    m.fx.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 0.6, life: 20 + Math.random() * 16, c: cols[i % cols.length] });
  }
}

function mapClick(p) {
  const m = G.map;
  if (!m) return;
  if (m.picker) { heroPickerClick(p); return; }
  if (p.y < 12 && p.x > W - 5 - textWidth(MAP_HERO_HINT, 'small') - 3) { openHeroPicker(); return; } // the "Z HERO" hint
  if (p.y < MAP_TOP || p.y > MAP_BOT + 4) return;
  const wx = p.x + Math.round(m.camX);
  let best = -1, bd = 16;
  m.nodes.forEach((nd, i) => { const d = Math.abs(nd.x - wx); if (d < bd && p.y > nd.y - 26 && p.y < nd.y + 10) { bd = d; best = i; } });
  if (best < 0) return;
  if (best === m.sel && !m.walk) mapEnter();
  else mapWalkTo(best);
}

/* ---------------- terrain (pre-rendered once per world change) ---------------- */
function mapBiomeAt(nodes, x) {
  const i = clamp(Math.round((x - MAP_X0) / MAP_DX), 0, nodes.length - 1);
  return nodes[i].biome || 'forest';
}

/** An area's land colours on the World Map (its ground tiles, unless it sets its own). */
function mapLand(biome) { const B = BIOMES[biome] || BIOMES.forest; return B.mapLand || B.tile; }

function buildMapTerrain() {
  const m = G.map, nodes = m.nodes;
  const key = nodes.map((nd) => nd.id + ':' + nd.biome).join('|');
  if (m.terrain && m.terrainKey === key) return m.terrain;
  const w = mapWidth(nodes);
  const c = makeCanvas(w, H), g = ctx2d(c), d = painter(g);
  // sea
  g.fillStyle = '#2a5896'; g.fillRect(0, 0, w, H);
  for (let y = 0; y < H; y += 2) for (let x = (y * 7) % 11; x < w; x += 11 + ((x * 13 + y) % 5)) if ((x + y * 3) % 7 < 2) d.r(x, y, 2, 1, '#3a6aa8');
  const shoreT = (x) => Math.round(30 + Math.sin(x * 0.045) * 4 + Math.sin(x * 0.13 + 1) * 2);
  const shoreB = (x) => Math.round(106 + Math.sin(x * 0.06 + 2) * 3 + Math.sin(x * 0.17) * 2);
  // land, one column at a time; neighbouring biomes dither into each other
  for (let x = 0; x < w; x++) {
    const rel = (x - MAP_X0) / MAP_DX;
    const i = clamp(Math.round(rel), 0, nodes.length - 1);
    const frac = rel - Math.floor(rel);
    let biome = nodes[i].biome || 'forest';
    const yT = shoreT(x), yB = shoreB(x);
    // shallow water rim
    d.r(x, yT - 2, 1, 2, '#4a86c0'); d.r(x, yB + 4, 1, 2, '#4a86c0');
    for (let y = yT; y < yB; y++) {
      let b = biome;
      // dither band around the midpoint between two nodes
      if (frac > 0.38 && frac < 0.62 && rel > 0 && rel < nodes.length - 1) {
        const lo = nodes[Math.floor(rel)].biome, hi = nodes[Math.ceil(rel)].biome;
        const th = (BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
        b = (frac - 0.38) / 0.24 > th ? hi : lo;
      }
      const T = mapLand(b);
      g.fillStyle = y === yT ? T.topL : (y < yT + 3 ? T.top : ((x * 5 + y * 3) % 23 === 0 ? T.topD : T.top));
      g.fillRect(x, y, 1, 1);
    }
    const T = mapLand(biome);
    d.r(x, yB, 1, 4, T.fill); d.r(x, yB + 3, 1, 1, T.fillD);
  }
  // little landmarks per biome, away from the path
  const pathY = (x) => {
    const k = clamp(Math.floor((x - MAP_X0) / MAP_DX), -1, nodes.length - 1);
    if (k < 0) return nodes[0].y;
    const a = nodes[k], b = nodes[k + 1] || a;
    return lerp(a.y, b.y, clamp((x - a.x) / MAP_DX, 0, 1));
  };
  const rng = makeRng(hashStr(key) || 7);
  for (let x = 10; x < w - 10; x += 9 + Math.floor(rng.next() * 8)) {
    const py = pathY(x);
    const near = nodes.some((nd) => Math.abs(nd.x - x) < 16);
    for (const side of [-1, 1]) {
      if (rng.next() < 0.35) continue;
      const y = Math.round(py + side * (16 + rng.next() * 14));
      if (y < shoreT(x) + 8 || y > shoreB(x) - 2 || (near && Math.abs(y - py) < 24)) continue;
      drawMapLandmark(d, mapBiomeAt(nodes, x), x, y, rng);
    }
  }
  m.terrain = c; m.terrainKey = key;
  return c;
}

function drawMapLandmark(d, biome, x, y, rng) {
  const v = Math.floor(rng.next() * 3);
  switch (biome) {
    case 'forest':
      d.r(x, y - 3, 1, 3, '#5a3a20'); d.disk(x, y - 6, 3 + (v > 1 ? 1 : 0), '#2e8a3a'); d.disk(x - 1, y - 7, 2, '#4ab84a'); d.p(x - 2, y - 8, '#9ae86a');
      break;
    case 'caves':
      d.tri(x - 6, y, x, y - 9 - v, x + 6, y, '#6c7a8e'); d.tri(x - 3, y, x, y - 7 - v, x + 1, y, '#9aaabe'); d.r(x - 1, y - 3, 3, 3, '#140c1c');
      break;
    case 'desert':
      if (v === 0) { d.r(x, y - 7, 2, 7, '#3a8a4a'); d.r(x - 2, y - 5, 2, 2, '#3a8a4a'); d.r(x + 2, y - 4, 2, 2, '#3a8a4a'); }
      else { d.ellipse(x, y - 1, 6, 2, '#e0b878'); d.r(x - 3, y - 3, 5, 1, '#f8e4a8'); }
      break;
    case 'snow':
      d.tri(x - 6, y, x, y - 10 - v, x + 6, y, '#6a86b0'); d.tri(x - 3, y - 6 - v, x, y - 10 - v, x + 3, y - 6 - v, '#ffffff'); d.r(x - 6, y, 13, 1, '#4e6890');
      break;
    case 'swamp':
      if (v === 0) { d.ellipse(x, y - 1, 5, 2, '#2e4a3e'); d.r(x - 2, y - 2, 3, 1, '#4e6e56'); }
      else { d.r(x, y - 6, 1, 6, '#5a7a2c'); d.r(x + 2, y - 5, 1, 5, '#4a6a22'); d.r(x, y - 8, 2, 3, '#6a4a2a'); }
      break;
    case 'sky':
      d.ellipse(x, y - 3, 6, 3, '#ffffff'); d.ellipse(x - 3, y - 5, 3, 2, '#ffffff'); d.r(x - 5, y - 1, 11, 1, '#c0d0e8');
      break;
    case 'autumn':
      if (v === 0) { d.r(x - 2, y - 8, 4, 8, '#a8988a'); d.r(x - 3, y - 9, 6, 2, '#c8b8a8'); }
      else { d.r(x, y - 3, 1, 3, '#5a3a20'); d.disk(x, y - 6, 3, '#d86a2a'); d.p(x - 1, y - 8, '#f0a030'); }
      break;
    case 'hell': // office leftovers: a filing cabinet, a water cooler, a cubicle wall
      if (v === 0) { d.r(x - 2, y - 7, 5, 7, '#6a6a78'); d.r(x - 2, y - 7, 1, 7, '#8a8a98'); d.r(x - 2, y - 4, 5, 1, '#3e3e4c'); d.p(x, y - 6, '#c8c8d4'); d.p(x, y - 2, '#c8c8d4'); }
      else if (v === 1) { d.r(x - 1, y - 9, 3, 3, '#7ac8f0'); d.p(x - 1, y - 9, '#c8f0ff'); d.r(x - 2, y - 6, 5, 6, '#e8e4dc'); d.r(x - 2, y - 6, 1, 6, '#b8b4ac'); }
      else { d.r(x - 6, y - 5, 13, 5, '#7a5a68'); d.r(x - 6, y - 5, 13, 1, '#a88a98'); d.r(x - 1, y - 5, 1, 5, '#5a3a48'); d.r(x + 2, y - 3, 2, 2, '#f0e8a0'); }
      break;
    default: break;
  }
}

/* ---------------- drawing ---------------- */
function drawMapPath(g, a, b, gold, ox) {
  const dist = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.floor(dist / 5));
  for (let i = 1; i < n; i++) {
    const k = i / n, x = Math.round(lerp(a.x, b.x, k) - ox), y = Math.round(lerp(a.y, b.y, k) + Math.sin(k * Math.PI) * 3);
    if (x < -4 || x > W + 4) continue;
    g.fillStyle = '#3a2a1a'; g.fillRect(x, y + 1, 2, 1);
    g.fillStyle = gold ? '#ffd060' : '#f4e8c0'; g.fillRect(x, y, 2, 1);
  }
}

function drawMapNode(g, nd, i, ox) {
  const m = G.map;
  const x = Math.round(nd.x - ox), y = Math.round(nd.y);
  if (x < -30 || x > W + 30) return;
  const d = painter(g);
  const sel = i === m.sel;
  let bob = 0;
  if (m.unlock && m.unlock.id === nd.id) { const t = m.unlock.t; bob = t < 60 ? Math.round(Math.abs(Math.sin(t * 0.25)) * (12 - t / 6)) : 0; }
  // pad
  d.ellipse(x, y + 3, 10, 3, '#140c1c'); d.ellipse(x, y + 2, 9, 3, sel ? '#fff0a0' : '#c8b890'); d.ellipse(x, y + 1, 7, 2, sel ? '#fff8d0' : '#e0d4b0');
  if (sel) { const pr = 12 + Math.round(Math.sin(G.t * 0.12) * 1.5); g.strokeStyle = 'rgba(255,240,160,0.8)'; g.beginPath(); g.ellipse(x + 0.5, y + 2.5, pr, pr * 0.4, 0, 0, Math.PI * 2); g.stroke(); }
  const iy = y + 2 - bob;
  if (nd.gate) {
    g.drawImage(Spr.mapGate.r, x - 9, iy - 18);
    g.drawImage(Spr.mapSign.r, x + 9, iy - 15);
    return;
  }
  if (nd.town) {
    drawMapTownIcon(g, nd.seg.town.kind, x, iy);
    drawText(g, 'REST', x, y + 7, sel ? '#fff0a0' : '#e8d0a0', { align: 'center', outline: '#140c1c' });
    return;
  }
  const seg = nd.seg;
  switch (seg.milestone) {
    case 'applied': {
      g.drawImage(Spr.mapFlag.r, x - 6, iy - 14);
      const wav = Math.floor(G.t / 12) % 2;
      d.r(x - 3, iy - 13, 7 - wav, 4, seg.color); d.r(x - 3, iy - 13, 7 - wav, 1, shade(seg.color, 0.4));
      break;
    }
    case 'response': {
      const frames = Array.isArray(Spr.ghost) ? Spr.ghost : [Spr.ghost];
      const spr = frames[Math.floor(G.t / 16) % frames.length];
      if (spr) g.drawImage(spr.r, x - Math.round(spr.w / 2), iy - spr.h - 2 + Math.round(Math.sin(G.t * 0.08 + i) * 2));
      break;
    }
    case 'interview': {
      g.drawImage(Spr.mapTower.r, x - 8, iy - 20);
      const face = Spr.bossFace[seg.boss] || Spr.bossFace.imp;
      g.drawImage(face.r, x - 3, iy - 13);
      d.r(x - 1, iy - 23, 1, 3, '#6a4422'); d.r(x, iy - 23, 4, 2, seg.color);
      break;
    }
    case 'offer': g.drawImage(Spr.mapCastle.r, x - 11, iy - 20); break;
    case 'rejected': g.drawImage(Spr.mapAnvil.r, x - 7, iy - 10); if (G.t % 30 < 3) d.p(x + 5, iy - 12, '#ffd060'); break;
    default: break;
  }
  // cleared marker + challenge star (stamped in after a fresh clear)
  const stamping = m.stamp && m.stamp.id === nd.id;
  const cleared = zoneIsCleared(seg);
  if (cleared && (!stamping || m.stamp.t >= 24)) {
    const pop = stamping && m.stamp.t < 34 ? 1 : 0;
    g.drawImage(Spr.medal.r, x + 5 - pop, iy - 24 - pop);
  } else if (stamping) {
    const k = m.stamp.t / 24;
    g.globalAlpha = clamp(k, 0, 1);
    g.drawImage(Spr.medal.r, x + 5, Math.round(iy - 24 - (1 - k) * 30));
    g.globalAlpha = 1;
  }
  if (zoneHasStar(seg)) g.drawImage(Spr.star.r, x - 13, iy - 23);
  drawText(g, String(seg.idx + 1), x, y + 7, sel ? '#fff0a0' : '#e8e0c8', { align: 'center', outline: '#140c1c' });
}

function drawMapHero(g, ox) {
  const m = G.map;
  const set = buildHeroSprites(G.heroInfo.cls || 'knight');
  const walking = !!m.walk;
  const pose = walking ? 'run' + (Math.floor(G.t / 3) % RUN_FRAMES) : 'idle' + (Math.floor(G.t / 16) % 4);
  const fr = set[pose] || set.idle0;
  const spr = fr[Math.floor(G.t / 8) % 2][m.face > 0 ? 0 : 1];
  const x = Math.round(m.hx - ox - 15), y = Math.round(m.hy + 6);
  m.heroAt = [x - 9, y - 32, x + 9, y]; // (the banner and the messages keep off it: windowSpot)
  g.fillStyle = 'rgba(20,12,28,0.45)'; g.fillRect(x - 4, y - 1, 9, 2);
  g.drawImage(spr, x - 16 - HERO_PAD, y - 31 - HERO_PAD);
}

function drawMapCampfire(g, ox) {
  const m = G.map, first = m.nodes[0];
  const x = Math.round(first.x - 34 - ox), y = Math.round(first.y + 4);
  if (x < -20 || x > W + 20) return;
  g.drawImage(Spr.logs.r, x - 9, y - 8);
  drawFlame(g, x, y - 4, G.t, 1);
  drawMapSmoke(g, x, y - 13, 0, 0.7);
}
/* Smoke from a chimney or a fire on the map (user report 2026-12-23: "smoke comes out of this house on the map more like
 * drops of water falling than smoke rings or billowing": it was 2 px squares in m.fx, whose gravity, meant for sparks,
 * turned them round and dropped them). Now a plume: each puff leaves small and quick, slows and swells as it rises,
 * curls from side to side, leans with the wind and thins out. Worked out from G.t alone, so nothing is stored; seed sets
 * where a plume is in its cycle, size its scale. */
const SMOKE_LIFE = 120, SMOKE_PUFFS = 7;
function drawMapSmoke(g, x, y, seed, size) {
  const d = painter(g), puffs = [];
  for (let k = 0; k < SMOKE_PUFFS; k++) puffs.push(((G.t + seed + (k * SMOKE_LIFE) / SMOKE_PUFFS) % SMOKE_LIFE) / SMOKE_LIFE);
  puffs.sort((a, b) => b - a); // the oldest behind
  for (const [dark, dy, c] of [[true, 1, '#8c88a0'], [false, 0, '#dcdae6']]) for (const a of puffs) { // a shaded underside, then the lit tops
    const up = (1 - Math.pow(1 - a, 1.7)) * 26 * size, lean = Math.pow(a, 1.5) * 10 * size, curl = Math.sin(a * 9 + seed) * 1.6 * a;
    const r = Math.round((0.8 + 3.4 * Math.sqrt(a)) * size * (a > 0.8 ? 1 - (a - 0.8) * 1.5 : 1));
    g.globalAlpha = a < 0.45 ? 0.95 : 0.95 * (1 - (a - 0.45) / 0.55);
    const px = Math.round(x + lean + curl), py = Math.round(y - up);
    if (r <= 1) d.r(px - 1, py - 1 + dy, dark ? 3 : 2, 2, c); // (a disk this small is a plus sign)
    else if (!dark && r === 2) d.r(px - 1, py - 1, 3, 2, c);
    else d.disk(px, py + dy, dark ? r : r - 1, c);
  }
  g.globalAlpha = 1;
}

function renderMap(g) {
  const m = G.map;
  if (!m) { g.fillStyle = '#07050d'; g.fillRect(0, 0, W, H); return; }
  const terrain = buildMapTerrain();
  const ox = Math.round(m.camX);
  g.drawImage(terrain, ox, 0, W, H, 0, 0, W, H);
  // sea glints
  for (let k = 0; k < 14; k++) {
    const gx = ((k * 97 + Math.floor(G.t / 40) * 31) % (W + 40)) - 20, gy = k % 2 ? 6 + (k * 7) % 18 : 124 + (k * 11) % 40;
    if ((G.t + k * 13) % 80 < 40) { g.fillStyle = '#7ab0e8'; g.fillRect(gx, gy, 3, 1); }
  }
  const nodes = m.nodes;
  // path: campfire -> nodes -> gate; walked (cleared) stretches are gold
  drawMapPath(g, { x: nodes[0].x - 34, y: nodes[0].y + 2 }, nodes[0], nodes[0].seg ? zoneIsCleared(nodes[0].seg) : false, ox);
  for (let i = 0; i < nodes.length - 1; i++) drawMapPath(g, nodes[i], nodes[i + 1], !!(nodes[i].seg && zoneIsCleared(nodes[i].seg) && nodes[i + 1].seg && zoneIsCleared(nodes[i + 1].seg)), ox);
  drawMapCampfire(g, ox);
  nodes.forEach((nd, i) => { if (i !== m.sel) drawMapNode(g, nd, i, ox); });
  drawMapNode(g, nodes[m.sel], m.sel, ox);
  drawMapHero(g, ox);
  for (const p of m.fx) {
    g.globalAlpha = clamp(p.life / 20, 0, 1);
    g.fillStyle = p.c; g.fillRect(Math.round(p.x - ox), Math.round(p.y), 1, 1);
  }
  g.globalAlpha = 1;
  // scroll hints
  if (ox > 2 && G.t % 40 < 26) drawText(g, '←', 3, 62, '#fff0a0', { outline: '#140c1c' });
  if (ox < mapWidth(nodes) - W - 2 && G.t % 40 < 26) drawText(g, '→', W - 8, 62, '#fff0a0', { outline: '#140c1c' });
  // top bar
  g.fillStyle = 'rgba(10,8,24,0.78)'; g.fillRect(0, 0, W, 12);
  drawText(g, 'WORLD MAP', 5, 3, '#fff0a0', { outline: '#140c1c' });
  const levels = G.segs.length;
  const done = nodes.filter((nd) => nd.seg && !nd.town && zoneIsCleared(nd.seg)).length;
  const sel = nodes[m.sel];
  let where = sel.gate ? 'THE GATE' : sel.town ? sel.seg.town.name.toUpperCase() : 'LEVEL ' + (sel.seg.idx + 1) + ' / ' + levels;
  const hint = '←→ CHOOSE  ENTER PLAY  ' + MAP_HERO_HINT, left = 5 + textWidth('WORLD MAP', 'small') + 8, right = W - 5 - textWidth(hint, 'small') - 8;
  const tally = '   ' + done + ' CLEARED';
  where = fitText(where, right - left - textWidth(tally, 'small'), 'small'); // a long town name gives way, the tally stays
  const mid = levels ? where + tally : 'NO LEVELS YET';
  drawText(g, fitText(mid, right - left, 'small'), Math.round((left + right) / 2), 3, '#e0d8f8', { align: 'center', outline: '#140c1c' });
  drawText(g, hint, W - 5, 3, '#b8b0d8', { align: 'right', outline: '#140c1c' });
  drawMapCard(g, sel);
  windowRects = [];
  if (m.banner) {
    const b = m.banner, at = windowSpot(b, W - 80, 24, [[40, 18], [40, MAP_BOT - 28]], m.heroAt), k = clamp(Math.min(b.t / 10, (b.len - b.t) / 14), 0, 1);
    const y = Math.round(at.y + (1 - k) * (at.y > 40 ? 30 : -30));
    g.globalAlpha = k * at.a;
    panel(g, 40, y, W - 80, 24, '#1e1830', '#fff0a0');
    drawText(g, b.title, W / 2, y + 4, '#fff0a0', { align: 'center', font: 'big', outline: '#3a2008' });
    drawText(g, fitText(b.sub, W - 96, 'small'), W / 2, y + 15, '#ffffff', { align: 'center' });
    g.globalAlpha = 1;
  }
  drawMessageBox(g, MAP_BOT - 4, [[(W - 256) / 2, MAP_TOP + 3]], m.heroAt);
  drawHeroPicker(g);
}

/* ---------------- the hero picker: change class from the World Map (user request 2026-12-18) ----------------
 * C (the special key; or clicking "C HERO" in the top bar) opens it; ←/→ choose, Enter/Z/X/E pick, Esc/C back. Picking swaps the
 * hero at once and sends { type: 'heroChanged', cls } so the app saves it. */
const MAP_HERO_HINT = 'C HERO';
const HERO_ORDER = ['knight', 'ranger', 'rogue', 'wizard', 'monk'];
const PICK = { pw: 292, ph: 126, py: 20, slotW: 54, slotH: 54 };

function openHeroPicker() {
  const m = G.map;
  if (!m || m.picker) return;
  m.picker = { sel: Math.max(0, HERO_ORDER.indexOf(G.heroInfo.cls)), t: 0 };
  Sound.sfx('menuSelect');
}

function updateHeroPicker(P) {
  const k = G.map.picker;
  k.t++;
  if (P.pause || P.special || P.quit) { G.map.picker = null; Sound.sfx('menuMove'); return; }
  if (P.left) { k.sel = (k.sel + HERO_ORDER.length - 1) % HERO_ORDER.length; Sound.sfx('menuMove'); }
  else if (P.right) { k.sel = (k.sel + 1) % HERO_ORDER.length; Sound.sfx('menuMove'); }
  else if (P.start || P.jump || P.attack || P.interact) pickHero(HERO_ORDER[k.sel]);
}

function pickHero(cls) {
  const m = G.map;
  m.picker = null;
  if (!CLASS_DEFS[cls] || cls === G.heroInfo.cls) { Sound.sfx('menuMove'); return; }
  setHero({ cls });
  Sound.sfx('menuSelect');
  mapSparks(m.hx, m.hy - 12, 16, ['#ffffff', '#fff0a0', '#7af8ff']);
  const tip = (CLASS_TIPS[cls] || '').replace(/^[A-Z]+: /, '').split('. ')[0];
  m.banner = { t: 0, len: 150, title: 'NOW PLAYING: ' + CLASS_DEFS[cls].name.toUpperCase(), sub: tip };
  emit({ type: 'heroChanged', cls });
}

function pickerSlotAt(p) {
  const px = (W - PICK.pw) / 2, x0 = px + (PICK.pw - PICK.slotW * HERO_ORDER.length) / 2, y0 = PICK.py + 20;
  if (p.y < y0 || p.y > y0 + PICK.slotH) return -1;
  const i = Math.floor((p.x - x0) / PICK.slotW);
  return i >= 0 && i < HERO_ORDER.length ? i : -1;
}

function heroPickerClick(p) {
  const px = (W - PICK.pw) / 2;
  if (p.x < px || p.x > px + PICK.pw || p.y < PICK.py || p.y > PICK.py + PICK.ph) { G.map.picker = null; Sound.sfx('menuMove'); return; }
  const i = pickerSlotAt(p);
  if (i >= 0) pickHero(HERO_ORDER[i]);
}

function drawHeroPicker(g) {
  const k = G.map && G.map.picker;
  if (!k) return;
  g.fillStyle = 'rgba(10,6,20,0.6)'; g.fillRect(0, 0, W, H);
  const { pw, ph, py, slotW, slotH } = PICK, px = (W - pw) / 2;
  panel(g, px, py, pw, ph, '#1e1830', '#c8a060');
  drawText(g, 'CHOOSE YOUR HERO', W / 2, py + 6, '#fff0a0', { align: 'center', font: 'big', outline: '#3a2008' });
  const d = painter(g), x0 = px + (pw - slotW * HERO_ORDER.length) / 2, y0 = py + 20;
  HERO_ORDER.forEach((cls, i) => {
    const x = x0 + i * slotW, sel = i === k.sel, cur = cls === G.heroInfo.cls;
    d.r(x + 2, y0, slotW - 4, slotH, sel ? '#fff0a0' : '#140c1c'); d.r(x + 3, y0 + 1, slotW - 6, slotH - 2, sel ? '#3a3050' : '#2a2440');
    const set = buildHeroSprites(cls), flut = Math.floor(k.t / 8) % 2;
    const pose = sel ? 'run' + (Math.floor(k.t / 3) % RUN_FRAMES) : 'idle' + (Math.floor((k.t + i * 9) / 16) % 4);
    const fr = set[pose] || set.idle0;
    g.drawImage(fr[flut][0], x + Math.round(slotW / 2) - 16 - HERO_PAD, y0 + 2 - HERO_PAD);
    drawText(g, CLASS_DEFS[cls].name.toUpperCase(), x + Math.round(slotW / 2), y0 + 36, sel ? '#ffffff' : '#b8b0d8', { align: 'center' });
    const n = CLASS_DEFS[cls].hearts, hx = x + Math.round(slotW / 2) - Math.round((n * 4 - 1) / 2);
    for (let j = 0; j < n; j++) { d.r(hx + j * 4, y0 + 45, 3, 3, '#e8384a'); d.p(hx + j * 4, y0 + 45, '#ff9aa8'); }
    if (cur) drawText(g, 'NOW', x + slotW - 5, y0 + 3, '#7af8ff', { align: 'right', outline: '#140c1c' });
  });
  const tip = (CLASS_TIPS[HERO_ORDER[k.sel]] || '').replace(/^[A-Z]+: /, '');
  wrapText(tip, pw - 20, 'small').slice(0, 3).forEach((l, i) => drawText(g, l, px + 10, y0 + slotH + 5 + i * 7, '#d8d0ff'));
  drawText(g, '←→ CHOOSE   ENTER / X PICK   ESC / C BACK', W / 2, py + ph - 10, '#8a84a0', { align: 'center' });
}

function drawMapCard(g, nd) {
  const bx = 4, by = 117, bw = W - 8, bh = 60;
  if (!nd) return;
  if (nd.gate) {
    panel(g, bx, by, bw, bh, '#1e1830', '#c8a060');
    g.fillStyle = '#c8a060'; g.fillRect(bx + 1, by + 1, 3, bh - 2);
    drawText(g, "THE WORLD'S EDGE", bx + 10, by + 5, '#e8d0a0');
    drawText(g, 'The locked gate', bx + 10, by + 13, '#ffffff', { font: 'big' });
    drawText(g, gameText('gateLine'), bx + 10, by + 26, '#fff0a0');
    drawText(g, gameText('gateHint'), bx + 10, by + 35, '#b8b0d8');
    if (gameText('gateAction')) drawText(g, gameText('gateAction'), bx + 10, by + 47, '#7af8ff');
    return;
  }
  if (nd.town) { drawMapTownCard(g, nd.seg); return; }
  // Laid out to scan, not read (user request 2026-12-19: "make the UI on the world map more clear. It's a wall of
  // text"): the name, one row of tags (area, boss, modifiers with their icons), a hazards line and a new-foes line only
  // when there are any; on the right a small block of progress, the challenge beside its star.
  const seg = nd.seg, z = seg.zone, ex = seg.extras || { hazards: [], foes: [], elite: 0 };
  panel(g, bx, by, bw, bh, '#1e1830', seg.color);
  g.fillStyle = seg.color; g.fillRect(bx + 1, by + 1, 3, bh - 2);
  const d = painter(g), L = bx + 10, R = bx + bw - 6, DIV = R - 84, colR = DIV - 8;
  drawText(g, fitText('LEVEL ' + (seg.idx + 1) + ' · ' + seg.company.toUpperCase(), colR - L, 'small'), L, by + 4, shade(seg.color, 0.5));
  drawText(g, fitText(seg.title, colR - L, 'big'), L, by + 11, '#ffffff', { font: 'big' });
  // tags
  let x = L;
  // a tag: [icon] text; with too little room left for the text, an icon alone (modifiers), else it is left out
  const tag = (text, col, ic, need) => {
    const room = colR - x - (ic ? 15 : 7), iconOnly = ic && room < (need || 18) && colR - x >= 12;
    if (!iconOnly && room < 18) return;
    const t = iconOnly ? '' : fitText(text, room, 'small'), w = iconOnly ? 12 : textWidth(t, 'small') + (ic ? 15 : 7);
    d.r(x, by + 23, w, 11, shade(col, -0.55)); d.r(x, by + 23, w, 1, shade(col, -0.25));
    if (ic) g.drawImage(ic, x + 2, by + 25);
    if (t) drawText(g, t, x + (ic ? 12 : 4), by + 26, col);
    x += w + 3;
  };
  // the area, plus the kind of level where it isn't said by a boss tag (a run says nothing)
  const kind = { offer: MAP_KIND.offer, rejected: MAP_KIND.rejected }[seg.milestone] || '';
  tag((MAP_BIOME_NAME[seg.biome] || seg.biome) + (kind ? ' · ' + kind : ''), '#fff0a0');
  const mods = MODIFIER_IDS.filter((k) => seg.mods.has(k));
  const modRoom = mods.length * 15; // keep room for the modifiers' icons at least
  if (seg.milestone === 'interview') {
    const f = Spr.bossFace && Spr.bossFace[seg.boss], nm = (BOSS_INFO[seg.boss] || {}).name || '';
    tag(fitText('Boss: ' + nm, Math.max(30, colR - modRoom - x - 15), 'small'), '#ffb0a0', f && f.r); // gives way to the modifier icons
  }
  if (seg.milestone === 'response') tag('Hunt: Ghosting Ghost', '#d8d8ff');
  for (const k of mods) {
    const nm = (MOD_INFO[k] || {}).name || k, left = mods.length - mods.indexOf(k) - 1;
    tag(nm, '#d8c8ff', Spr.modIcon[k] && Spr.modIcon[k].r, textWidth(nm, 'small') + left * 15 + 1); // names while all still fit
  }
  // hazards, then new foes: only when there are some
  let y = by + 38;
  const hz = (ex.hazards || []).map((t) => HAZARD_INFO[t]).filter(Boolean);
  if (hz.length) {
    d.tri(L, y + 7, L + 4, y, L + 8, y + 7, '#ff9a50'); d.r(L + 4, y + 2, 1, 3, '#3a1008'); d.p(L + 4, y + 6, '#3a1008'); // a warning sign
    drawText(g, fitText(hz.join(', '), colR - L - 12, 'small'), L + 12, y + 1, '#ffb898');
    y += 10;
  }
  const foes = (ex.foes || []).map((t) => (ENEMY_INFO[t] || {}).name).filter(Boolean);
  if (ex.elite > 0) foes.push('elite foes');
  if (foes.length) {
    d.r(L - 1, y, 21, 9, '#1e5a3a'); drawText(g, 'NEW', L + 2, y + 2, '#a8ffc8');
    drawText(g, fitText(foes.join(', '), colR - L - 24, 'small'), L + 24, y + 2, '#a8e8c8');
  }
  // right block: progress
  d.r(DIV, by + 5, 1, bh - 10, shade(seg.color, -0.45));
  const RL = DIV + 7, cleared = zoneIsCleared(seg);
  if (cleared) { g.drawImage(Spr.medal.r, RL - 1, by + 3); drawText(g, 'CLEARED', RL + 11, by + 5, '#a0ffa0'); }
  else drawText(g, 'NOT CLEARED', RL, by + 5, '#8a84a0');
  // best time: a little clock
  d.disk(RL + 3, by + 19, 3, '#e0d8f8'); d.disk(RL + 3, by + 19, 2, '#2a2040'); d.r(RL + 3, by + 17, 1, 2, '#e0d8f8'); d.p(RL + 4, by + 19, '#e0d8f8');
  const best = Number(z.bestTime);
  drawText(g, best > 0 ? fmtTime(best) : '--:--', RL + 11, by + 17, best > 0 ? '#ffffff' : '#8a84a0');
  g.drawImage(Spr.coin[0].r, RL - 1, by + 25);
  const tot = Number(z.coinsTotal) || 0;
  drawText(g, (Number(z.bestCoins) || 0) + (tot ? ' / ' + tot : ''), RL + 11, by + 27, '#fff4b0');
  const ch = seg.challenge || {}, star = zoneHasStar(seg);
  g.drawImage((star ? Spr.star : Spr.starDim).r, RL, by + 36);
  drawText(g, fitText((CHALLENGE_SHORT[ch.type] || 'No challenge') + (ch.type === 'speed' ? ' ' + fmtTime(ch.par || 0) : ''), R - RL - 11, 'small'), RL + 11, by + 37, star ? '#f0d070' : '#c8c0e0');
  if (!G.map.walk && G.t % 50 < 34) drawText(g, 'ENTER: PLAY', R, by + 50, '#7af8ff', { align: 'right' });
}
