/* ==========================================================================
 * 59-secrets.js — secret rooms, and the things found in them (user 2026-12-24: "we should start adding secret areas to some
 * of the levels. Collectables can be found in those areas and after boss fights").
 *
 * In a drawn map (41-maps.js): `X` is a cracked wall, and the chunk's `secret: { x, w, from, to, item }` is the room behind
 * it, cracked wall and all, in tiles and heights; `?` is where the thing in it stands. The map is drawn with the wall
 * open. Until somebody hits it, the ground itself is swapped for a copy with the room filled in (sealSecrets), so the
 * hero, the foes and the drawing all see plain wall, and nothing gives the room away but the crack: always the same
 * sign, a crack with light behind it, a little dust, and rubble at its foot. Any hit from any class opens it.
 *
 * What has been found is kept in the stash (found: [ids]), so it is saved the moment it is picked up. A wall whose room
 * has nothing left in it stays open from then on.
 * ======================================================================== */

/** The things there are to find. art: small, standing on the floor (x, y: its feet). */
const FINDS = {
  stapler: { name: 'A red stapler', w: 13, art(d, x, y) { // a red stapler
    d.r(x - 7, y - 2, 14, 2, '#8a96ac'); d.r(x - 7, y - 2, 14, 1, '#c8d2e4'); d.r(x + 4, y - 4, 3, 2, '#5e6c86');
    d.r(x - 6, y - 6, 13, 3, '#d8283a'); d.r(x - 7, y - 5, 2, 2, '#d8283a'); d.r(x - 5, y - 7, 10, 1, '#ff6a72'); d.r(x - 6, y - 4, 12, 1, '#8a1626');
  } },
};
const FIND_IDS = Object.keys(FINDS);
/** What a secret room can hold that is no keepsake: a snack, eaten on the spot. It is kept in the same list, by the level's name,
 *  so it is there once. (The first secret is a small one: nothing that changes the story is hidden till players know there are
 *  secrets. User 2026-12-26.) */
const TREATS = { doughnut: { name: 'A doughnut', art(d, x, y) { d.disk(x, y - 5, 5, '#140c1c'); d.disk(x, y - 5, 4, '#d8954a'); d.disk(x, y - 6, 3, '#ff8ab8'); d.r(x - 1, y - 6, 2, 2, '#2a1a20'); d.p(x - 3, y - 7, '#fff0a0'); d.p(x + 2, y - 8, '#8af0ff'); } } };
const foundKey = (s) => (TREATS[s.item] ? s.item + '@' + s.zone : s.item);
const hasFound = (id) => G.stash.found.includes(id);

/** From the map: its rooms, each with its own cracked tiles and the thing in it (mapGeo). */
function mapSecrets(geo, map, starts) {
  geo.secrets = [];
  map.chunks.forEach((ch, i) => {
    const s = ch.secret; if (!s) return;
    const c0 = starts[i] + s.x, c1 = c0 + s.w - 1, within = (c) => c >= c0 && c <= c1;
    const cracks = (geo.cracks || []).filter((q) => within(q.c)), spot = (geo.spots || []).find((q) => within(Math.floor(q.x / TILE)));
    if (!cracks.length) geo.problems.push('a secret room with no cracked wall (X) in ' + ch.name);
    if (!spot || !(FINDS[s.item] || TREATS[s.item])) geo.problems.push('a secret room with nothing in it in ' + ch.name);
    geo.secrets.push({ c0, c1, from: s.from, to: s.to, item: s.item, cracks, spot });
  });
  geo.openGround = { heights: geo.heights, plat: geo.plat };
}

/** The level starts: every room shut but the ones already emptied. */
function makeSecrets(geo, rt) {
  for (const s of geo.secrets || []) s.zone = rt.zoneId;
  rt.secrets = (geo.secrets || []).map((s) => ({ s, open: hasFound(foundKey(s)), taken: hasFound(foundKey(s)), t: 0, ref: {} }));
  if (rt.secrets.length) sealSecrets(geo, rt);
}
/** The ground as it is now: the map's own, with each room still shut filled in. */
function sealSecrets(geo, rt) {
  const shut = rt.secrets.filter((q) => !q.open), O = geo.openGround;
  geo.heights = O.heights; geo.plat = O.plat;
  if (!shut.length) return;
  const H = geo.heights = O.heights.slice(), P = geo.plat = O.plat.slice();
  for (const { s } of shut) for (let c = s.c0; c <= s.c1; c++) {
    for (let k = s.from + 1; k <= s.to; k++) P[(ROWS - k) * geo.len + c] = 3;
    while (H[c] < ROWS && P[(ROWS - H[c] - 1) * geo.len + c] === 3) { P[(ROWS - H[c] - 1) * geo.len + c] = 0; H[c]++; } // (joined to the ground under it)
  }
}
/** The cracked wall's box in px: { x, y, w, h }. */
function crackBox(s) {
  const cs = s.cracks.map((q) => q.c), ks = s.cracks.map((q) => q.k), c = Math.min(...cs), k = Math.max(...ks);
  return { x: c * TILE, y: surfY(k), w: (Math.max(...cs) - c + 1) * TILE, h: (k - Math.min(...ks) + 1) * TILE };
}
/** The crack takes a hit from either side of the wall. far: from how far lightning looks for it (firstAhead): no aim gives it away. */
function secretHittables(rt) {
  const out = [];
  for (const q of rt.secrets || []) {
    if (q.open) continue;
    const b = crackBox(q.s);
    if (b.x < G.cam.x - 40 || b.x > G.cam.x + W + 40) continue;
    out.push({ ref: q.ref, far: 40, box: { x: b.x - 5, y: b.y, w: b.w + 10, h: b.h }, hit: (dmg, dir) => { openSecret(rt, q, dir || 1); return true; } });
  }
  return out;
}
/** A shot that ends in the wall itself: fired from right against it, it starts out inside. */
function crackShot(p, x, y) {
  for (const q of G.entry ? G.entry.rt.secrets || [] : []) {
    const b = crackBox(q.s);
    if (!q.open && x > b.x - 8 && x < b.x + b.w + 8 && y > b.y && y < b.y + b.h) openSecret(G.entry.rt, q, Math.sign(p.vx) || 1);
  }
}
function openSecret(rt, q, dir) {
  if (q.open) return;
  const b = crackBox(q.s), T = buildTileset(G.level.biome).pal, cols = [T.fill, T.fillD, T.fillL, shade(T.fillD, -0.4)]; // (its own rock)
  q.open = true; q.t = 0;
  sealSecrets(G.entry.geo, rt);
  Sound.sfx('crack'); Sound.sfx('crumble'); shake(5); hitstop(4);
  for (let i = 0; i < 34; i++) G.particles.push({ x: b.x + Math.random() * b.w, y: b.y + Math.random() * b.h, vx: dir * (0.4 + Math.random() * 2.2), vy: -1.6 - Math.random() * 1.8, life: 34 + Math.random() * 20, max: 54, c: cols[i % 4], s: i % 3 ? 2 : 3, g: 0.16 });
  puff(b.x + b.w / 2, b.y + b.h - 4, 12, '#b8a898', 2.4, 0.6); puff(b.x + b.w / 2, b.y + 10, 8, '#b8a898', 2, 0.4);
}

function updateSecrets(entry) {
  const h = G.hero;
  for (const q of entry.rt.secrets || []) {
    q.t++;
    if (!q.open) { // a little dust, now and then
      const b = crackBox(q.s);
      if (q.t % 95 === 0 && b.x > G.cam.x - 16 && b.x < G.cam.x + W) for (let i = 0; i < 3; i++) G.particles.push({ x: b.x + 3 + Math.random() * 7, y: b.y + 8 + Math.random() * 14, vx: -0.12, vy: 0.2, life: 50 + i * 8, max: 70, c: '#c8b8a0', s: 1, g: 0.01 });
      continue;
    }
    if (q.t === 20 && !q.taken) Sound.sfx('unlock');
    const f = q.s.spot;
    if (!q.taken && h.dead === 0 && Math.abs(h.x + h.w / 2 - f.x) < 12 && Math.abs(h.y + h.h - f.y) < 26) {
      q.taken = true; h.vx = 0;
      const key = foundKey(q.s);
      if (!hasFound(key)) { G.stash.found.push(key); stashChanged(); }
      if (TREATS[q.s.item]) { if (!snackOn(q.s.item)) giveSnack(q.s.zone, q.s.item); else h.temp = DOUGHNUT_HEARTS; }
      openItem({ item: q.s.item, title: ITEMS[q.s.item].title });
    }
  }
}
/** How many of this level's things have been found, for the memo (75-results.js): null where there are none. */
function findsHere(geo) { return (geo.secrets || []).filter((q) => hasFound(foundKey(q))).map((q) => (FINDS[q.item] || TREATS[q.item]).name); }

/* ---------------- drawing ---------------- */
// The crack is part of the rock (user 2026-12-24: "doesn't blend seamlessly, so it looks a little clunky"): it is in the area's own
// rock colors, opens at the wall's face and thins out to hairlines going in, and the light shows only where it is widest.
// Each run is [x, y, how wide] from the face (x 0) inward and from the top of the wall down.
const CRACK_RUNS = [
  [[14, -9, 1], [12, -4, 1], [13, 2, 1], [9, 7, 1], [10, 12, 2], [6, 17, 2], [5, 21, 3], [7, 25, 3], [4, 29, 3], [6, 34, 2], [5, 38, 1], [8, 43, 1], [7, 47, 1]], // top to bottom
  [[0, 18, 1], [3, 19, 1], [6, 20, 2]], [[0, 31, 2], [2, 30, 2], [5, 29, 2]], // out to the face, above and below a loose stone
  [[10, 12, 1], [13, 14, 1], [15, 13, 1]], [[7, 25, 1], [11, 27, 1], [13, 31, 1]], [[6, 34, 1], [3, 37, 1], [0, 38, 1]], [[9, 7, 1], [5, 6, 1], [3, 3, 1]], // hairlines
];
const CRACK_PAD = 12, CRACK_ART = new Map();
/** { rock, light }: the split in the rock, and what comes through it (drawn over it, brighter and dimmer). left: the face is on the left. */
function crackArt(biome, left) {
  const key = biome + left;
  if (CRACK_ART.has(key)) return CRACK_ART.get(key);
  const w = 16 + CRACK_PAD * 2, h = 48 + CRACK_PAD * 2, T = buildTileset(biome).pal, deep = shade(T.fillD, -0.55), dark = shade(T.fillD, -0.25), lip = mix(T.fill, T.fillL, 0.7);
  const wide = new Map(), at = (x, y) => y * 64 + x; // (px of the split: how wide it is there)
  for (const run of CRACK_RUNS) for (let i = 0; i + 1 < run.length; i++) {
    const [ax, ay, aw] = run[i], [bx, by, bw] = run[i + 1], n = Math.max(Math.abs(bx - ax), Math.abs(by - ay)), flat = Math.abs(bx - ax) > Math.abs(by - ay);
    for (let k = 0; k <= n; k++) {
      const px = Math.round(ax + (bx - ax) * k / n), py = Math.round(ay + (by - ay) * k / n), ww = Math.round(aw + (bw - aw) * k / n);
      for (let q = 0; q < ww; q++) { const X = px + (flat ? 0 : q), Y = py + (flat ? q : 0); if (X >= 0 && X < 16) wide.set(at(X + CRACK_PAD, Y + CRACK_PAD), Math.max(ww, wide.get(at(X + CRACK_PAD, Y + CRACK_PAD)) || 0)); }
    }
  }
  const rock = makeCanvas(w, h), light = makeCanvas(w, h), d = painter(ctx2d(rock)), L = ctx2d(light), l = painter(L), px = (x) => (left ? x : w - 1 - x);
  const has = (x, y) => wide.has(at(x, y));
  for (const [k, ww] of wide) {
    const x = k % 64, y = (k - x) / 64, inner = ww > 2 && has(x - 1, y) && has(x + 1, y); // (dark on both sides of the light: not a vein of lava)
    d.p(px(x), y, ww > 1 ? deep : dark);
    if (ww > 1 && !has(x + 1, y) && x + 1 < 16 + CRACK_PAD) d.p(px(x + 1), y, lip); // the edge that catches the light
    if (ww > 1 && !has(x, y + 1) && !has(x + 1, y)) d.p(px(x), y + 1, lip);
    if (inner) l.p(px(x), y, has(x, y - 1) && has(x, y + 1) && has(x - 1, y - 1) && has(x + 1, y + 1) ? '#fff2cc' : '#d8b67c');
  }
  L.globalAlpha = 0.045; // and a little of it on the rock round about
  for (const [k, ww] of wide) if (ww > 2) { const x = k % 64, y = (k - x) / 64; l.r(px(x) - 2, y - 1, 5, 3, '#ffe0a0'); }
  L.globalAlpha = 1;
  const out = { rock, light };
  CRACK_ART.set(key, out);
  return out;
}
/** Bits of the wall on the floor, in its own rock: [x from the face (out is less than 0), wide, tall]. */
function drawRubble(d, T, x, foot, left, bits) {
  for (const [bx, w, h] of bits) { const X = left ? x + bx : x + 16 - bx - w; d.r(X, foot - h, w, h, T.fill); d.r(X, foot - h, w, 1, T.fillL); if (h > 1) d.r(X, foot - 1, w, 1, T.fillD); if (w > 3) d.p(X + w - 1, foot - h, T.fill); }
}
/** Over the ground: the cracks of the rooms still shut, what is left of the walls of the others, and the things in them. */
function drawSecrets(g, e, cx, cy) {
  const d = painter(g);
  for (const q of e.rt.secrets || []) {
    const b = crackBox(q.s), x = Math.round(b.x - cx), y = Math.round(b.y - cy), foot = y + b.h;
    if (x > W + 120 || x < -140 || y > H + 20 || foot < -20) continue;
    const T = buildTileset(e.seg.biome).pal, left = q.s.cracks[0].c === q.s.c0;
    if (!q.open) {
      const A = crackArt(e.seg.biome, left);
      g.drawImage(A.rock, x - CRACK_PAD, y - CRACK_PAD);
      g.globalAlpha = 0.84 + 0.16 * Math.sin(G.t * 0.045); g.drawImage(A.light, x - CRACK_PAD, y - CRACK_PAD); g.globalAlpha = 1;
      drawRubble(d, T, x, foot, left, [[-3, 3, 2], [-7, 2, 1], [-10, 1, 1]]);
      continue;
    }
    for (const [qx, w, h] of [[0, 3, 4], [3, 4, 2], [7, 2, 5], [9, 4, 3], [13, 3, 7]]) { const X = left ? x + qx : x + 16 - qx - w; d.r(X, y, w, h, T.fill); d.r(X, y + h - 1, w, 1, T.fillD); d.r(X, y + h, w, 1, '#140c1c'); } // the edge it left, overhead
    drawRubble(d, T, x, foot, left, [[-9, 2, 1], [-5, 4, 3], [1, 6, 4], [8, 4, 2], [13, 5, 3], [20, 3, 2], [25, 1, 1]]);
    const f = q.s.spot, fx = Math.round(f.x - cx), fy = Math.round(f.y - cy);
    d.r(fx - 9, fy - 11, 18, 11, '#140c1c'); d.r(fx - 8, fy - 10, 16, 10, '#a8864e'); d.r(fx - 8, fy - 10, 16, 2, '#c8a868'); d.r(fx - 8, fy - 8, 16, 1, '#7a5e34'); d.r(fx - 3, fy - 6, 6, 3, '#e8dcb0'); // the box it stands on
    if (q.taken) continue;
    const up = Math.round(Math.sin(G.t * 0.05));
    g.globalAlpha = 0.10; d.disk(fx, fy - 15, 15, '#ffe8a0'); d.disk(fx, fy - 15, 10, '#ffe8a0'); g.globalAlpha = 1;
    (FINDS[q.s.item] || TREATS[q.s.item]).art(d, fx, fy - 12 + up);
    if (G.t % 70 < 10) { const r = G.t % 70 < 5 ? 1 : 2; d.r(fx + 5 - r, fy - 19 + up, r * 2 + 1, 1, '#ffffff'); d.r(fx + 5, fy - 19 + up - r, 1, r * 2 + 1, '#ffffff'); }
  }
}
/** A light over what is still in there (applyDarkness). */
function secretLights(e, light, cx, cy) { for (const q of e.rt.secrets || []) if (q.open) light(q.s.spot.x - cx, q.s.spot.y - 24 - cy, 46); }

/** The wall of a supply closet: shelves of what the office runs on, and one bulb. */
function drawCloset(g, dc, x, y, x0, x1, top) {
  const d = painter(g), sh = (sx, sy, w) => { d.r(sx, sy, w, 2, '#6a6258'); d.r(sx, sy, w, 1, '#938a7c'); };
  g.save(); g.beginPath(); g.rect(x0, top, x1 - x0, dc.h); g.clip();
  d.r(x0, top, x1 - x0, dc.h, '#2c2620'); for (let q = 0; q < dc.w; q += 8) d.r(x + q, top, 1, dc.h, '#262019'); d.r(x0, y - 4, x1 - x0, 4, '#1c1712');
  for (const ux of [20, 88]) {
    d.r(x + ux - 1, y - 52, 2, 52, '#4a443c'); d.r(x + ux + 21, y - 52, 2, 52, '#4a443c');
    for (const k of [50, 35, 20]) sh(x + ux - 2, y - k, 26);
  }
  const box = (bx, by, w, h, c, t) => { d.r(bx, by - h, w, h, c); d.r(bx, by - h, w, 1, t); };
  box(x + 21, y - 35, 9, 8, '#8a6a44', '#b08a5c'); box(x + 31, y - 35, 9, 6, '#7a5c3a', '#a07c50'); box(x + 20, y - 20, 20, 5, '#d8d0bc', '#f4eee0'); d.r(x + 20, y - 23, 20, 1, '#a8a08c'); // boxes, and paper by the ream
  box(x + 22, y, 16, 10, '#7a5c3a', '#a07c50'); box(x + 89, y - 35, 6, 9, '#4a6a8a', '#7a9ab8'); box(x + 96, y - 35, 6, 9, '#8a4a4a', '#b87a7a'); box(x + 103, y - 35, 6, 9, '#4a7a5a', '#7aa88a');
  box(x + 89, y - 20, 12, 7, '#8a6a44', '#b08a5c'); box(x + 90, y, 18, 9, '#d8d0bc', '#f4eee0');
  d.r(x + 48, y - 40, 1, 36, '#8a6a44'); d.r(x + 45, y - 8, 7, 5, '#b8b0a0'); d.r(x + 45, y - 5, 7, 1, '#8a8274'); // a mop
  const bx = x + 72; d.r(bx, top, 1, 9, '#14100c'); d.r(bx - 1, top + 9, 3, 2, '#8a8274'); d.r(bx - 1, top + 11, 3, 3, '#ffe8a0'); // the bulb, over the box
  for (let q = 0; q < 40; q += 2) { g.globalAlpha = 0.10 * (1 - q / 44); d.r(bx - 4 - Math.round(q * 0.4), top + 14 + q, 9 + Math.round(q * 0.4) * 2, 2, '#ffe8a0'); }
  g.globalAlpha = 1; g.restore();
}

/** The things found so far, small, in the pause screen's corner. */
function drawFound(g) {
  const got = FIND_IDS.filter(hasFound); if (!got.length) return;
  drawText(g, 'FOUND', W - 10, 7, '#8a84a0', { align: 'right' });
  let x = W - 10; for (const id of got) { FINDS[id].art(painter(g), x - 7, 24); x -= FINDS[id].w + 5; }
}
