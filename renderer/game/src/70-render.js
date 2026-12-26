/* ==========================================================================
 * 70-render.js — draws the world, HUD, cards, menus, pause and title.
 * Everything renders into the 320x180 buffer, then is integer-scaled.
 * ======================================================================== */

let KEEP_WALL = null;
function keepWallTile() {
  if (KEEP_WALL) return KEEP_WALL;
  const c = makeCanvas(16, 16), d = painter(ctx2d(c));
  d.r(0, 0, 16, 16, '#3a3448');
  for (let y = 0; y < 16; y += 4) { d.r(0, y, 16, 1, '#2a2436'); const o = (y / 4) % 2 ? 0 : 8; d.r(o, y, 1, 4, '#2a2436'); d.r(o + 1, y + 1, 4, 1, '#463e56'); }
  KEEP_WALL = c;
  return c;
}

let LOGO = null;
function buildLogo() {
  if (LOGO) return LOGO;
  const text = 'JOB QUEST', S = 4;
  const tw = textWidth(text, 'big');
  const c = makeCanvas(tw * S + 8, 7 * S + 10), g = ctx2d(c);
  const grad = ['#fff8c8', '#fff0a0', '#ffe070', '#ffc840', '#f8a830', '#e88a20', '#c86818'];
  const src = textCanvas(text, 'big', '#ffffff', null);
  const sg = src.getContext('2d').getImageData(0, 0, src.width, src.height).data;
  // drop shadow
  for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) {
    if (sg[(y * src.width + x) * 4 + 3] === 0) continue;
    g.fillStyle = '#3a1a08'; g.fillRect(4 + x * S + 2, 4 + y * S + 3, S, S);
  }
  for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) {
    if (sg[(y * src.width + x) * 4 + 3] === 0) continue;
    for (let k = 0; k < S; k++) { g.fillStyle = grad[Math.min(6, Math.floor(((y * S + k) / (7 * S)) * 7))]; g.fillRect(4 + x * S, 4 + y * S + k, S, 1); }
    g.fillStyle = 'rgba(255,255,255,0.55)'; if (y === 0 || sg[((y - 1) * src.width + x) * 4 + 3] === 0) g.fillRect(4 + x * S, 4 + y * S, S, 1);
  }
  outlineCanvas(c, '#2a1004');
  LOGO = c;
  return c;
}

/* ---------------- background ---------------- */
function drawStrip(g, c, factor, cx, yoff) {
  let ox = -((cx * factor) % SW);
  if (ox > 0) ox -= SW;
  for (let x = ox; x < W; x += SW) g.drawImage(c, Math.round(x), Math.round(yoff));
}
/*
 * The backdrop at night (user report 2026-12-19: "night time should adjust the background to be darker. There is an
 * area of illumination, but it's daytime where illuminated"). The dark of drawNight is cut away around the hero and
 * the torches, which used to show the day sky through the hole. Now each biome's backdrop has a night version: every
 * layer shaded deep blue, and the sky gets stars and a moon where the sun was. It fades in with the night (fx.night).
 * Caves and Unemployment Hell are underground: shaded, but no stars or moon.
 */
const NIGHT_TINT = '#3a4274', NIGHT_SKY_TINT = '#262c58';
const NIGHT_LAYERS = {};
function nightShade(src, tint) {
  const c = makeCanvas(src.width, src.height), x = ctx2d(c);
  x.drawImage(src, 0, 0);
  x.globalCompositeOperation = 'multiply'; x.fillStyle = tint; x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'destination-in'; x.drawImage(src, 0, 0); // keep the layer's own see-through parts
  // back to normal drawing: left on, the stars drawn next wiped the whole night sky, so nothing covered the last
  // frame and the hero and the lights left trails (user report 2026-12-19)
  x.globalCompositeOperation = 'source-over';
  return c;
}
function buildNightLayers(biome) {
  if (NIGHT_LAYERS[biome]) return NIGHT_LAYERS[biome];
  const L = buildLayers(biome), B = BIOMES[biome] || BIOMES.forest;
  const under = biome === 'caves' || biome === 'hell';
  const sky = nightShade(L.sky, under ? NIGHT_TINT : NIGHT_SKY_TINT), sx = ctx2d(sky), d = painter(sx);
  if (!under) {
    const rng = makeRng(hashStr('stars-' + biome));
    for (let i = 0; i < 70; i++) {
      const x = rng.int(0, W - 1), y = rng.int(0, Math.floor(H * 0.6)), big = rng.next() < 0.12;
      const c = rng.next() < 0.3 ? '#c8d8ff' : rng.next() < 0.5 ? '#fff0c8' : '#ffffff';
      sx.globalAlpha = 0.45 + rng.next() * 0.55;
      if (big) { d.p(x, y, c); d.p(x - 1, y, c); d.p(x + 1, y, c); d.p(x, y - 1, c); d.p(x, y + 1, c); } else d.p(x, y, c);
    }
    sx.globalAlpha = 1;
    if (B.sun) { const px = sx.getImageData(222, 34, 1, 1).data; d.disk(250, 34, 14, 'rgb(' + px[0] + ',' + px[1] + ',' + px[2] + ')'); } // no sun at night
  }
  // the moon where the sun was (31-layers.js), drawn in front of the far clouds so they don't hide it
  let moon = null;
  if (!under) {
    moon = makeCanvas(32, 32); const mx = ctx2d(moon), m = painter(mx);
    mx.globalAlpha = 0.16; m.disk(16, 16, 15, '#c8d0f0'); mx.globalAlpha = 1; // a faint halo
    m.disk(16, 16, 9, '#f4f0d8'); m.disk(16, 16, 8, '#fffbe8'); m.p(12, 18, '#d8d4bc'); m.p(14, 13, '#d8d4bc'); m.r(18, 19, 2, 1, '#d8d4bc');
  }
  NIGHT_LAYERS[biome] = { sky, moon, far: nightShade(L.far, NIGHT_TINT), mid: nightShade(L.mid, NIGHT_TINT), near: nightShade(L.near, NIGHT_TINT) };
  return NIGHT_LAYERS[biome];
}
const BG_CLIMB = 110;
function drawLayers(g, L, cx, cy) {
  g.drawImage(L.sky, 0, 0);
  // (a tall map would slide the hills out of sight: the whole climb moves them BG_CLIMB px's worth at most)
  const span = WORLD_H - H, vy = (span - cy) * Math.min(1, BG_CLIMB / span);
  drawStrip(g, L.far, 0.12, cx + G.t * 0.05, -14 + vy * 0.15);
  if (L.moon) g.drawImage(L.moon, 234, 18);
  drawStrip(g, L.mid, 0.3, cx, -14 + vy * 0.3);
  drawStrip(g, L.near, 0.55, cx, -14 + vy * 0.5);
}
function drawLayerSet(g, biome, cx, cy) {
  const night = G.fx.night || 0, a = g.globalAlpha;
  if (night < 0.99) drawLayers(g, buildLayers(biome), cx, cy);
  if (night > 0.01) { g.globalAlpha = a * Math.min(1, night); drawLayers(g, buildNightLayers(biome), cx, cy); g.globalAlpha = a; }
}
function drawBackground(g, cx, cy) {
  drawLayerSet(g, G.bg.cur, cx, cy);
  if (G.bg.prev && G.bg.mix < 1) {
    g.globalAlpha = 1 - G.bg.mix;
    drawLayerSet(g, G.bg.prev, cx, cy);
    g.globalAlpha = 1;
  }
}

/* ---------------- the ghost's drained ground ---------------- */
const BLIGHT_FADE = 14 * TILE; // how far outside the clearing the grass has started to turn
/**
 * How drained the ground is at x (px in the level), 0 to 1: three quarters at the clearing's edges, all of it where the ghost
 * waits. When the ghost is beaten the life comes back, from the middle outward.
 */
function blightAt(entry, x) {
  const z = entry.geo.hunt; if (!z || entry.geo.map) return 0; // (no grass in a drawn level's mailroom)
  const mid = (z.x0 + z.x1) / 2, half = (z.x1 - z.x0) / 2, d = Math.abs(x - mid);
  const v = d < half ? 1 - 0.25 * (d / half) : 0.75 * Math.max(0, 1 - (d - half) / BLIGHT_FADE);
  const b = entry.rt.boss;
  if (!b || !b.dead) return v;
  return v * clamp((d - (G.t - b.deadAt) * 3) / 64 + 1, 0, 1);
}
/** A bare, twisted tree (v: 0 to 2), drawn once. */
const DEAD_TREES = [];
function deadTree(v) {
  if (DEAD_TREES[v]) return DEAD_TREES[v];
  const c = makeCanvas(40, 48), d = painter(ctx2d(c)), O = '#1c1228', M = '#4a3a56', L = '#7a6688';
  // limbs: [x0, y0, x1, y1, thickness], from the root up; y 48 is the ground
  const limbs = [
    [[20, 48, 19, 30, 5], [19, 32, 22, 18, 4], [22, 20, 18, 6, 2], [21, 24, 32, 14, 2], [32, 14, 34, 7, 1], [28, 17, 35, 17, 1], [19, 31, 8, 22, 2], [8, 22, 7, 14, 1], [12, 25, 4, 25, 1]],
    [[19, 48, 21, 34, 4], [21, 35, 17, 22, 3], [17, 23, 23, 10, 2], [18, 26, 8, 17, 2], [8, 17, 9, 10, 1], [21, 34, 31, 26, 2], [31, 26, 31, 19, 1], [23, 11, 29, 6, 1]],
    [[20, 48, 18, 36, 5], [18, 37, 24, 26, 3], [24, 27, 33, 21, 2], [33, 21, 32, 14, 1], [18, 37, 11, 27, 2], [11, 27, 13, 18, 1], [11, 28, 4, 26, 1]],
  ][v];
  const draw = (grow, col, side) => { for (const [x0, y0, x1, y1, w] of limbs) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= n; i++) { const x = Math.round(lerp(x0, x1, i / n) - w / 2), y = Math.round(lerp(y0, y1, i / n)); if (side) d.r(x, y, 1, 1, col); else d.r(x - grow, y - grow, w + grow * 2, 1 + grow * 2, col); } } };
  draw(1, O); draw(0, M); draw(0, L, true);
  d.r(14, 46, 4, 2, M); d.r(22, 46, 4, 2, M); // roots
  return (DEAD_TREES[v] = c);
}

/* ---------------- decorations ---------------- */
/** The wall behind a room of a drawn map (41-maps.js): x its left edge, y its floor. Only the part on screen is drawn. */
const ROOM_LOOKS = {
  office: { wall: '#2a2236', alt: '#30283e', trim: '#463c56', base: '#1c1626' },
  lost: { wall: '#33291f', alt: '#3b3026', trim: '#6a5438', base: '#201810' },
  gap: { wall: '#1a1524', alt: '#1a1524' }, // (through a floor: a hole, behind lava)
  mail: { wall: '#22303a', alt: '#263742', trim: '#3f5a66', base: '#16222a' }, dead: { wall: '#241c26', alt: '#241c26', trim: '#4a3c46', base: '#171019' }, // (59-mailroom.js)
  rubble: { wall: '#1c1726', alt: '#1f1a2a' }, // (left of your desk, in Level 1)
  lines: { wall: '#1e2630', alt: '#222c38', trim: '#3a4a58', base: '#141a22' }, // (59-lines.js)
  break: { wall: '#3a2c2a', alt: '#423230', trim: '#6e5444', base: '#241a18' },
  top: { wall: '#262a40', alt: '#2c314a', trim: '#465078', base: '#191c2c' },
};
function drawRoomWall(g, dc, x, y) {
  const d = painter(g), L = ROOM_LOOKS[dc.look] || ROOM_LOOKS.office, x0 = Math.max(0, x), x1 = Math.min(W, x + dc.w), top = y - dc.h;
  if (x1 <= x0 || y < 0 || top > H) return;
  d.r(x0, top, x1 - x0, dc.h, L.wall);
  for (let q = Math.floor((x0 - x) / 32) * 32; x + q < x1; q += 32) { const a = Math.max(x0, x + q), b = Math.min(x1, x + q + 16); if (b > a) d.r(a, top, b - a, dc.h, L.alt); }
  if (dc.look === 'dead') { const p = pigeonPattern(); g.save(); g.beginPath(); g.rect(x0, top + 6, x1 - x0, dc.h - 36); g.clip(); for (let q = Math.floor((x0 - x) / 96) * 96; x + q < x1; q += 96) for (let k = y - 78; k > top - 48; k -= 48) g.drawImage(p, x + q, k); g.restore(); }
  if (dc.look === 'mail') { drawMailWall(g, dc, x, y, x0, x1, top); return; } // (59-mailroom-art.js)
  if (dc.look === 'lines') drawSwitchWall(g, dc, x, y, x0, x1, top); // (59-lines.js)
  if (dc.look === 'closet') { drawCloset(g, dc, x, y, x0, x1, top); return; } // (59-secrets.js)
  if (!L.trim) return;
  d.r(x0, top + 5, x1 - x0, 1, L.trim); d.r(x0, y - 30, x1 - x0, 1, L.trim); d.r(x0, y - 4, x1 - x0, 4, L.base);
  if (dc.look === 'top' && dc.h > 120) for (let q = 56; q < dc.w - 40; q += 176) { // a poster of a beach, the same one every time: there are no windows in a basement
    const wx = x + q, wy = y - 74; if (wx > W || wx < -44) continue;
    d.r(wx, wy, 40, 28, '#b8b4a8'); d.r(wx + 2, wy + 2, 36, 24, '#5a86a8'); d.r(wx + 2, wy + 13, 36, 6, '#3a6a8a'); d.r(wx + 2, wy + 19, 36, 7, '#b09a6a'); d.r(wx + 2, wy + 13, 36, 1, '#7aa6c0');
    d.disk(wx + 28, wy + 8, 3, '#d8c070'); d.r(wx + 10, wy + 9, 2, 11, '#5a4430'); d.r(wx + 5, wy + 7, 12, 2, '#3a6a4a'); d.r(wx + 7, wy + 5, 8, 2, '#4a7a56'); d.r(wx + 4, wy + 9, 2, 2, '#3a6a4a'); d.r(wx + 16, wy + 9, 2, 2, '#3a6a4a');
    for (const [tx, ty] of [[-2, -1], [36, -1], [-2, 25]]) d.r(wx + tx, wy + ty, 6, 3, '#8a8464'); // tape, and one corner that has come away
    d.tri(wx + 32, wy + 28, wx + 40, wy + 28, wx + 40, wy + 20, L.wall); d.tri(wx + 32, wy + 28, wx + 33, wy + 21, wx + 40, wy + 20, '#dcd8cc');
  }
  if (dc.label) { // a sign hung from the ceiling, dc.lx px in
    const w = textWidth(dc.label) + 14, sx = x + (dc.lx || 6), sy = y - 104; // (over the stands' gear, lifted: drawRack)
    for (const q of [6, w - 7]) for (let k = top + 6; k < sy; k += 2) d.p(sx + q, k, '#6a5438');
    d.r(sx, sy, w, 15, '#140c1c'); d.r(sx + 1, sy + 1, w - 2, 13, '#c8a04a'); d.r(sx + 1, sy + 1, w - 2, 1, '#f0d080'); d.r(sx + 1, sy + 13, w - 2, 1, '#8a6a2a');
    drawText(g, dc.label, sx + 7, sy + 5, '#2a1c0c');
  }
}

/** Somebody left you a cake: one candle, lit (GAME-PLAN.md: nobody mentions it, and it comes back at the end). x: its middle, y: the desk's top. */
function drawSmallCake(g, x, y, unlit) {
  const d = painter(g), f = Math.floor(G.t / 7) % 3;
  if (!unlit) { g.globalAlpha = 0.09 + 0.02 * f; d.disk(x, y - 9, 9, '#ffd890'); d.disk(x, y - 9, 5, '#ffd890'); g.globalAlpha = 1; }
  d.r(x - 5, y - 1, 10, 1, '#e8e4dc'); d.r(x - 4, y - 5, 8, 4, '#e8c088'); d.r(x - 4, y - 3, 8, 1, '#ff9ab0'); d.r(x - 4, y - 6, 8, 2, '#fff4f0'); d.p(x - 3, y - 4, '#fff4f0'); d.p(x + 1, y - 4, '#fff4f0'); d.r(x + 3, y - 5, 1, 4, '#b88a58');
  d.r(x - 1, y - 9, 1, 3, '#7ac8ff'); if (!unlit) d.r(x - 1, y - 11 - (f === 1 ? 1 : 0), 1, f === 1 ? 2 : 1, '#ff9a3a'); if (!unlit) d.p(x - 1, y - 10, '#fff0a0');
}

/** The one open job. x: its middle, py: its top. */
function drawPosting(g, x, py) {
  const d = painter(g), L = ['NOW HIRING', '1 POSITION', 'TOP FLOOR'], w = Math.max(...L.map((t) => textWidth(t))) + 10, px = x - (w >> 1);
  d.r(px + 1, py + 1, w, 36, 'rgba(0,0,0,0.35)'); d.r(px, py, w, 36, '#e8e2d0'); d.r(px, py, w, 10, '#a83a3a');
  L.forEach((t, i) => drawText(g, t, x, py + 3 + i * 11, i ? '#2a2036' : '#ffffff', { align: 'center' }));
}

function drawDeco(g, dc, x, y) {
  const d = painter(g), v = dc.v;
  switch (dc.type) {
    case 'deadTree': g.drawImage(deadTree(v), x - 20, y - 48); break;
    case 'witheredTuft': d.r(x - 2, y - 2, 1, 2, '#5a3e74'); d.r(x, y - 4, 1, 4, '#8a68a8'); d.r(x + 1, y - 4, 2, 1, '#8a68a8'); d.r(x + 2, y - 2, 1, 2, '#46305e'); break; // (bent over)
    case 'flower': d.r(x, y - 4, 1, 4, '#3a8a3a'); d.r(x - 1, y - 6, 3, 2, ['#ff6a8a', '#ffe060', '#8ab8ff', '#ffffff'][v]); d.p(x, y - 6, '#fff8c0'); break;
    case 'grass': d.r(x - 2, y - 3, 1, 3, '#3aa84a'); d.r(x, y - 5, 1, 5, '#4ab85a'); d.r(x + 2, y - 3, 1, 3, '#2e8a3a'); break;
    case 'grassDry': d.r(x - 2, y - 3, 1, 3, '#b8964a'); d.r(x, y - 5, 1, 5, '#d8b060'); d.r(x + 2, y - 4, 1, 4, '#a8863a'); break;
    case 'bush': d.ellipse(x, y - 4, 6, 4, '#2e8a3a'); d.ellipse(x - 1, y - 5, 4, 3, '#4ab84a'); d.p(x - 3, y - 7, '#9ae86a'); break;
    case 'rock': d.ellipse(x, y - 2, 4, 3, '#7a7488'); d.r(x - 2, y - 4, 3, 1, '#a8a2b8'); d.r(x - 4, y - 1, 9, 1, '#4a4458'); break;
    case 'mushroom': d.r(x, y - 3, 2, 3, '#f0e8d8'); d.ellipse(x + 1, y - 4, 3, 2, '#e03a3a'); d.p(x, y - 5, '#ffffff'); d.p(x + 2, y - 4, '#ffffff'); break;
    case 'mushroomGlow': d.r(x, y - 3, 2, 3, '#c8c0e0'); d.ellipse(x + 1, y - 4, 3, 2, '#5af0c8'); d.p(x, y - 5, '#e0fff8'); break;
    case 'crystal': d.tri(x - 3, y, x, y - 9 - v, x + 3, y, '#5af0f8'); d.r(x - 1, y - 6, 1, 5, '#e0ffff'); d.tri(x + 2, y, x + 4, y - 5, x + 6, y, '#3ab0d8'); break;
    case 'cactus': d.r(x - 1, y - 10, 3, 10, '#3a8a4a'); d.r(x - 4, y - 7, 3, 2, '#3a8a4a'); d.r(x - 4, y - 9, 2, 3, '#3a8a4a'); d.r(x - 1, y - 10, 1, 10, '#5aaa5a'); break;
    case 'skull': d.r(x - 2, y - 4, 5, 4, '#e8e4d0'); d.p(x - 1, y - 3, '#3a3020'); d.p(x + 1, y - 3, '#3a3020'); break;
    case 'snowTuft': d.ellipse(x, y - 2, 5, 2, '#ffffff'); d.r(x - 3, y - 3, 3, 1, '#e0ecf8'); break;
    case 'pineSmall': d.tri(x - 4, y - 2, x, y - 12, x + 4, y - 2, '#2e5a6a'); d.tri(x - 2, y - 8, x, y - 12, x + 2, y - 8, '#ffffff'); d.r(x, y - 2, 1, 2, '#4a3020'); break;
    case 'reed': d.r(x, y - 10, 1, 10, '#5a7a2c'); d.r(x, y - 13, 2, 4, '#6a4a2a'); d.r(x + 3, y - 7, 1, 7, '#4a6a22'); break;
    case 'lily': d.ellipse(x, y - 1, 4, 1, '#3a8a4a'); d.r(x - 1, y - 3, 2, 2, '#f8a8c8'); break;
    case 'stump': d.r(x - 3, y - 5, 7, 5, '#6a4a2a'); d.r(x - 3, y - 5, 7, 1, '#a07a4a'); d.r(x - 4, y - 1, 9, 1, '#4a3018'); break;
    case 'leafPile': d.ellipse(x, y - 1, 5, 2, '#d86a2a'); d.p(x - 2, y - 3, '#f0a030'); d.p(x + 2, y - 2, '#e8502a'); break;
    case 'columnStub': d.r(x - 3, y - 9, 7, 9, '#a08a7a'); d.r(x - 3, y - 9, 2, 9, '#c0aa9a'); d.r(x - 4, y - 10, 9, 2, '#b09a8a'); break;
    // Unemployment Hell's office leftovers (2026-12-19)
    case 'fileCabinet':
      d.r(x - 4, y - 14, 9, 14, '#6a6a78'); d.r(x - 4, y - 14, 2, 14, '#8a8a98'); d.r(x + 4, y - 14, 1, 14, '#4a4a58');
      d.r(x - 4, y - 10, 9, 1, '#3e3e4c'); d.r(x - 4, y - 5, 9, 1, '#3e3e4c');
      d.r(x, y - 12, 2, 1, '#c8c8d4'); d.r(x, y - 8, 2, 1, '#c8c8d4'); d.r(x, y - 3, 2, 1, '#c8c8d4');
      if (v === 1) { d.r(x - 3, y - 9, 8, 3, '#4a4a58'); d.r(x - 2, y - 10, 2, 1, '#f0ece0'); d.r(x + 1, y - 10, 2, 1, '#e0dcc8'); } // a drawer left open
      break;
    case 'paperStack':
      d.r(x - 3, y - 4 - v, 7, 4 + v, '#f0ece0'); d.r(x - 3, y - 2, 7, 1, '#c8c0b0'); d.r(x - 3, y - 4, 7, 1, '#d8d0c0');
      d.r(x - 2, y - 5 - v, 6, 1, '#ffffff'); d.r(x - 1, y - 5 - v, 3, 1, '#c8c0b0');
      break;
    case 'officeChair':
      d.r(x + 2, y - 13, 2, 7, '#2a2a36'); d.r(x + 2, y - 13, 1, 7, '#44445a');
      d.r(x - 3, y - 7, 7, 2, '#2a2a36'); d.r(x - 3, y - 7, 7, 1, '#44445a');
      d.r(x, y - 5, 1, 3, '#6a6a78'); d.r(x - 3, y - 2, 7, 1, '#6a6a78'); d.r(x - 3, y - 1, 1, 1, '#3a3a46'); d.r(x + 3, y - 1, 1, 1, '#3a3a46');
      break;
    // drawn levels' office (41-maps.js): a desk with its old monitor still on, a cubicle wall and a lift shaft behind
    case 'desk': {
      const on = (G.t + v * 40) % 170 > 6; // (the screen flickers)
      d.r(x - 12, y - 10, 25, 2, '#8a6a4a'); d.r(x - 12, y - 10, 25, 1, '#b08a60'); d.r(x - 11, y - 8, 2, 8, '#5a4430'); d.r(x + 10, y - 8, 2, 8, '#5a4430');
      d.r(x + 4, y - 8, 6, 6, '#6e5238'); d.r(x + 6, y - 5, 2, 1, '#c8a878');
      d.r(x - 7, y - 20, 12, 9, '#b8b09a'); d.r(x - 7, y - 20, 12, 1, '#dcd4bc'); d.r(x - 5, y - 18, 8, 5, on ? '#3ad0a8' : '#16382e'); d.r(x - 4, y - 11, 6, 1, '#8a8470');
      if (on) { d.r(x - 4, y - 17, 5, 1, '#c8fff0'); d.r(x - 4, y - 15, 3, 1, '#c8fff0'); }
      d.r(x + 7, y - 13, 3, 3, '#e8e4dc'); d.r(x + 10, y - 12, 1, 1, '#e8e4dc'); // a mug
      break;
    }
    case 'samDesk': { // the one next to yours: screen off, chair pushed back, and the coffee still warm (GAME-PLAN, Level 1). Sam is at it until you leave: 77-scene.js
      d.r(x - 12, y - 10, 25, 2, '#8a6a4a'); d.r(x - 12, y - 10, 25, 1, '#b08a60'); d.r(x - 11, y - 8, 2, 8, '#5a4430'); d.r(x + 10, y - 8, 2, 8, '#5a4430'); d.r(x + 4, y - 8, 6, 6, '#6e5238'); d.r(x + 6, y - 5, 2, 1, '#c8a878');
      d.r(x - 9, y - 20, 12, 9, '#b8b09a'); d.r(x - 9, y - 20, 12, 1, '#dcd4bc'); d.r(x - 7, y - 18, 8, 5, '#16202a'); d.r(x - 6, y - 11, 6, 1, '#8a8470');
      d.r(x + 6, y - 14, 4, 4, '#d86a4a'); d.r(x + 6, y - 14, 4, 1, '#3a2418'); d.r(x + 10, y - 13, 1, 2, '#d86a4a');
      for (let q = 0; q < 3; q++) { const u = ((G.t + q * 26) % 78) / 78; g.globalAlpha = 0.55 * (1 - u); d.r(x + 7 + Math.round(Math.sin(u * 7 + q) * 1.5), y - 16 - Math.round(u * 13), 2, 2, '#f0ecff'); }
      g.globalAlpha = 1;
      break;
    }
    case 'posting': drawPosting(g, x, y - 66); d.r(x - 1, y - 68, 3, 3, '#f0c040'); break; // the one open job, by the stairs, on its pin
    case 'ownDesk': // the hero's own: lower, papers and a dead monitor pushed aside (they sleep on it)
      d.r(x - 10, y - 10, 38, 2, '#8a6a4a'); d.r(x - 10, y - 10, 38, 1, '#b08a60'); d.r(x - 8, y - 8, 2, 8, '#5a4430'); d.r(x + 25, y - 8, 2, 8, '#5a4430'); drawSmallCake(g, x + 22, y - 10); d.r(x + 8, y - 8, 6, 6, '#6e5238'); d.r(x + 10, y - 5, 2, 1, '#c8a878');
      d.r(x + 6, y - 19, 10, 8, '#b8b09a'); d.r(x + 6, y - 19, 10, 1, '#dcd4bc'); d.r(x + 8, y - 17, 6, 4, '#16302a'); d.r(x + 8, y - 11, 6, 1, '#8a8470');
      break;
    case 'tube': { // a strip light: some of them flicker
      const on = (v !== 1 || (G.t + x) % 97 > 9 && G.t % 211 > 6) && !lightOut(dc.x);
      d.r(x - 11, y, 22, 2, '#5a566a'); d.r(x - 9, y + 2, 18, 2, on ? '#f4f0ff' : '#4a4658');
      if (on) { g.globalAlpha = 0.045; for (let q = 0; q < 36; q++) { g.globalAlpha = 0.07 * (1 - q / 36); d.r(x - 11 - Math.round(q * 0.7), y + 4 + q * 2, 22 + Math.round(q * 0.7) * 2, 2, '#e8e0ff'); } g.globalAlpha = 1; }
      break;
    }
    case 'speaker': drawLoudspeaker(g, x, y + SPEAKER_DOWN, speakerNow()); break; // (77-scene.js)
    case 'sprinkler': drawSprinkler(g, dc, x, y); break;
    case 'frostWindow': drawFrostWindow(g, dc, x, y); break;
    case 'room': drawRoomWall(g, dc, x, y); break;
    // PLACEHOLDER: pieces of the floor you fell through; Priya's plant, as the opening draws it, in the light from up there (user 2026-12-26)
    case 'rubble': [[-12, 7, 5], [-6, 10, 8], [3, 8, 4], [10, 5, 3]].forEach(([q, w, h2], i) => { d.r(x + q, y - h2, w, h2, '#140c1c'); d.r(x + q + 1, y - h2 + 1, w - 2, h2 - 1, i % 2 ? '#5a5468' : '#463f56'); d.r(x + q + 1, y - h2 + 1, w - 2, 1, '#8a8498'); }); break;
    case 'fallenPlant': for (let q = 0; q < 124; q += 2) { g.globalAlpha = 0.13 * (1 - q / 170); d.r(x - 5 - (q >> 4), y - 124 + q, 10 + (q >> 4) * 2, 2, '#cfe0ff'); } g.globalAlpha = 1; drawTinyPlant(d, x, y); break;
    case 'wallClock': drawWallClock(g, x, y, false, true); break; case 'breakTable': drawBreakTable(d, x, y); break; case 'guardChair': drawGuardChair(d, x, y); break; // (57-security.js)
    case 'cubicle':
      d.r(x - 22, y - 27, 44, 27, '#4a3e52'); d.r(x - 22, y - 27, 44, 2, '#7a6c84'); d.r(x - 22, y - 25, 1, 25, '#625670'); d.r(x + 21, y - 25, 1, 25, '#33293c'); d.r(x, y - 25, 1, 25, '#3c3246');
      d.r(x - 16, y - 21, 7, 8, '#d8d0b8'); d.r(x - 15, y - 19, 5, 1, '#8a8470'); d.r(x - 15, y - 17, 4, 1, '#8a8470');
      if (v % 2) { d.r(x + 6, y - 22, 9, 6, '#c8a04a'); d.r(x + 7, y - 21, 7, 4, '#7a9ac0'); } else { d.r(x + 7, y - 20, 4, 4, '#e8d060'); d.r(x + 12, y - 17, 4, 4, '#e88aa0'); }
      break;
    case 'shaft': {
      const h = dc.h;
      d.r(x - 20, y - h, 40, h, '#15101c'); d.r(x - 20, y - h, 2, h, '#4e4a5e'); d.r(x + 18, y - h, 2, h, '#4e4a5e'); d.r(x - 18, y - h, 1, h, '#2c2838'); d.r(x + 17, y - h, 1, h, '#2c2838');
      for (let q = 8; q < h; q += 16) { d.r(x - 18, y - q, 36, 1, '#262030'); d.r(x - 20, y - q - 1, 2, 3, '#7a768c'); d.r(x + 18, y - q - 1, 2, 3, '#7a768c'); }
      d.r(x - 5, y - h, 1, h, '#5a5668'); d.r(x + 4, y - h, 1, h, '#5a5668'); // the cables
      break;
    }
    case 'deadPlant':
      d.r(x - 2, y - 4, 5, 4, '#a8643a'); d.r(x - 3, y - 5, 7, 1, '#c8844a'); d.r(x - 2, y - 1, 5, 1, '#7a4422');
      d.r(x, y - 10, 1, 5, '#6a4a2a'); d.r(x - 2, y - 8, 2, 1, '#6a4a2a'); d.r(x + 1, y - 11, 2, 1, '#7a5a3a');
      d.r(x - 3, y - 9, 1, 2, '#8a7a3a'); d.r(x + 3, y - 10, 1, 2, '#8a7a3a');
      break;
    default: break;
  }
}

/* ---------------- tiles ---------------- */
function tileKey(seg, geo, c) {
  if (geo.arena && !geo.map && c >= geo.arena.wallL - 1 && c <= geo.arena.wallR + 1) return 'castle';
  if (geo.castleFrom != null && c * TILE >= geo.castleFrom) return 'gold';
  if (seg.milestone === 'rejected' && !geo.map && c >= geo.len - 16) return 'forge';
  return seg.biome;
}

function drawSegTiles(g, entry, cx, cy) {
  const seg = entry.seg, geo = entry.geo;
  const c0 = Math.max(0, Math.floor(cx / TILE) - seg.x0 - 1);
  const c1 = Math.min(geo.len - 1, Math.floor((cx + W) / TILE) - seg.x0 + 1);
  const r0 = Math.max(0, Math.floor(cy / TILE));
  for (let c = c0; c <= c1; c++) {
    const ts = buildTileset(tileKey(seg, geo, c), Math.round(blightAt(entry, c * TILE + 8) * BLIGHT_STEPS));
    const hh = geo.heights[c];
    const x = (seg.x0 + c) * TILE - cx;
    if (hh) {
      const top = ROWS - hh;
      for (let r = Math.max(top, r0); r < ROWS; r++) {
        const y = r * TILE - cy;
        if (y > H) break;
        if (ts.under && r > top + 1) { if (r === top + 2) g.drawImage(ts.under, x, y); continue; }
        const img = r === top ? ts.top[(c * 7 + seg.x0) % 3] : ts.fill[(c * 5 + r * 3) % 7 === 0 ? 1 : 0];
        g.drawImage(img, x, y);
      }
      // side shading where the neighbour is lower
      const hl = c > 0 ? geo.heights[c - 1] : hh, hr = c < geo.len - 1 ? geo.heights[c + 1] : hh;
      const bottom = ts.under ? Math.min(ROWS, top + 2) : ROWS;
      if (hl < hh) { const yTop = top * TILE - cy, yb = (hl ? Math.min(bottom, ROWS - hl) : bottom) * TILE - cy; g.fillStyle = 'rgba(20,12,28,0.45)'; g.fillRect(x, yTop + 1, 2, yb - yTop - 1); g.fillStyle = ts.pal.topL; g.fillRect(x, yTop, 1, 4); }
      if (hr < hh) { const yTop = top * TILE - cy, yb = (hr ? Math.min(bottom, ROWS - hr) : bottom) * TILE - cy; g.fillStyle = 'rgba(20,12,28,0.55)'; g.fillRect(x + 14, yTop + 1, 2, yb - yTop - 1); }
    }
    for (let r = r0; r < ROWS && r * TILE - cy <= H; r++) {
      const i = r * geo.len + c;
      if (!geo.plat[i] || entry.rt.platOff.has(i)) continue;
      if (geo.glass && geo.glass.has(i)) { drawGlass(g, x, r * TILE - cy, !geo.glass.has(i - geo.len), !geo.glass.has(i + geo.len)); continue; } // (57-security.js)
      if (geo.plat[i] === 3) { drawBlock(g, geo, ts, c, r, x, r * TILE - cy); continue; }
      const jig = entry.rt.platShake.has(i) && G.t % 4 < 2 ? 1 : 0;
      if (entry.rt.crumbleIdx.has(i)) {
        // crumbling ledges / clouds: same tile, a little paler so they read as different
        g.drawImage(ts.plat, x, r * TILE - cy + jig);
        g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x, r * TILE - cy + jig, 16, 2);
      } else g.drawImage(ts.plat, x, r * TILE - cy);
    }
  }
}

/** A solid block of a drawn map (41-maps.js): the ground's own tiles, shaded where it faces the open. */
function drawBlock(g, geo, ts, c, r, x, y) {
  const solid = (cc, rr) => cc < 0 || cc >= geo.len || rr < 0 || rr >= ROWS - geo.heights[cc] || geo.plat[rr * geo.len + cc] === 3;
  g.drawImage(solid(c, r - 1) ? ts.fill[(c * 5 + r * 3) % 7 === 0 ? 1 : 0] : ts.top[(c * 7) % 3], x, y);
  if (!solid(c, r + 1)) { g.fillStyle = 'rgba(20,12,28,0.6)'; g.fillRect(x, y + 13, 16, 3); g.fillStyle = '#140c1c'; g.fillRect(x, y + 15, 16, 1); }
  if (!solid(c - 1, r)) { g.fillStyle = 'rgba(20,12,28,0.45)'; g.fillRect(x, y + 1, 2, 15); }
  if (!solid(c + 1, r)) { g.fillStyle = 'rgba(20,12,28,0.55)'; g.fillRect(x + 14, y + 1, 2, 15); }
}

function drawSegBack(g, entry, cx, cy) {
  const seg = entry.seg, geo = entry.geo, rt = entry.rt;
  if (seg.kind !== 'zone') return;
  const ox = seg.x0 * TILE;
  if (geo.arena && !geo.map) {
    // keep interior: back wall bricks, banners and torches
    const kw = keepWallTile();
    const x0 = ox + geo.arena.wallL * TILE - cx, x1 = ox + (geo.arena.wallR + 1) * TILE - cx;
    if (x1 > 0 && x0 < W) {
      for (let x = x0; x < x1; x += TILE) for (let y = -cy; y < geo.arena.floorY - cy; y += TILE) g.drawImage(kw, x, y);
      for (let k = 0; k < 4; k++) {
        const bx = x0 + 48 + k * 64;
        if (k % 2 === 0) drawBanner(g, bx, 48 - cy + 30, 14, 30, seg.color, G.t + k * 20, true);
        else { g.drawImage(Spr.torch.r, bx + 3, 96 - cy); drawFlame(g, bx + 7, 96 - cy, G.t + k * 7, 0.5); }
      }
    }
  }
  if (seg.milestone === 'rejected' && !geo.map) {
    // training-ground fence
    const fx0 = ox + 10 * TILE - cx, fx1 = ox + (geo.len - 4) * TILE - cx;
    const fy = surfY(3) - cy;
    for (let x = Math.max(fx0, -16); x < Math.min(fx1, W + 16); x += 12) { g.fillStyle = '#8a5a3a'; g.fillRect(Math.round(x), fy - 14, 3, 14); }
    if (fx1 > 0 && fx0 < W) { g.fillStyle = '#a06a3a'; g.fillRect(Math.max(0, fx0), fy - 11, Math.min(W, fx1) - Math.max(0, fx0), 2); g.fillRect(Math.max(0, fx0), fy - 6, Math.min(W, fx1) - Math.max(0, fx0), 2); }
  }
  void rt;
}

function drawWallColumn(g, x, floorY, cy, lockedAmt) {
  // stone lintel + portcullis that slides up when open
  const d = painter(g);
  for (let y = 0; y < floorY - 64; y += TILE) g.drawImage(buildTileset('castle').fill[0], x, y - cy);
  d.r(x, floorY - 66 - cy, 16, 3, '#4a4458');
  const drop = Math.round(64 * lockedAmt);
  if (drop > 0) g.drawImage(Spr.bars.r, 0, 64 - drop, 16, drop, x, floorY - drop - cy, 16, drop);
}

function drawProps(g, entry, cx, cy, front) {
  const seg = entry.seg, rt = entry.rt, geo = entry.geo;
  const ox = seg.x0 * TILE;
  for (const p of rt.props) {
    const x = Math.round(p.x - cx), y = Math.round(p.y - cy);
    if (x < -80 || x > W + 80) continue;
    if (p.town) { if (!front) drawTownProp(g, p, x, y, rt); continue; } // town buildings (66-town.js)
    switch (p.type) {
      case 'waystone':
        if (front) break;
        g.drawImage(Spr.waystone[p.on ? 1 : 0].r, x - 9, y - 34);
        if (p.on && G.t % 20 === 0) G.particles.push({ x: p.x + (Math.random() - 0.5) * 8, y: p.y - 18, vx: 0, vy: -0.4, life: 30, max: 30, c: '#7af8ff', s: 1, g: 0 });
        break;
      case 'cooler': if (!front) drawCooler(g, p, x, y); break; // (these three: 58-snacks.js)
      case 'phone': if (!front) drawPhone(g, p, x, y); break; // (59-lines.js)
      case 'bench': if (!front) drawBench(g, p, x, y); break;
      case 'guardCap': if (!front) drawGuardCap(painter(g), x, y, 1); break;
      case 'machine': if (!front) drawMachine(g, p, x, y); break;
      case 'bannerPost': {
        if (front) break;
        const d = painter(g);
        d.r(x - 1, y - 40, 3, 40, '#5a3a20'); d.r(x - 8, y - 40, 17, 2, '#6a4422');
        drawBanner(g, x - 7, y - 38, 14, 24, seg.color, G.t, true);
        break;
      }
      case 'stairsUp': if (!front) drawStairsUp(g, seg, p, x, y); break;
      case 'arch': {
        if (!front) {
          g.drawImage(Spr.arch.r, x - 28, y - 72);
          drawBanner(g, x - 8, y - 58, 16, 22, seg.color || '#c8a060', G.t, true);
          const locked = geo.hunt && !zoneIsCleared(seg) && !rt.objectiveDone;
          if (locked) g.drawImage(Spr.bars.r, x - 8, y - 56);
          if (seg.company && Math.abs(x - W / 2) < 200) drawText(g, fitText(seg.company, 90, 'small'), x, y - 82, '#ffffff', { align: 'center', outline: '#140c1c' });
        }
        break;
      }
      case 'sign': if (p.look === 'hole') { if (!front) drawPigeonhole(g, x, y); } else if (p.look === 'list') { if (!front) drawPinned(g, x, y); } else if (p.look === 'badge') { if (!front) drawBadge(g, x, y); } else if (p.look === 'table') { if (!front) drawBuriedTable(g, x, y); } else if (p.look === 'tag') { if (!front) drawTag(g, x, y); } else if (p.look === 'letter') { if (!front) drawLetter(g, x, y); } else if (!front) g.drawImage(Spr.sign.r, x - 10, y - 22); break;
      case 'startPost': if (!front) g.drawImage(Spr.startPost.r, x - 6, y - 26); break;
      case 'jobBoard':
        if (!front) { g.drawImage(Spr.jobBoard.r, x - 17, y - 34); drawText(g, 'JOB BOARD', x, y - 44, '#fff0a0', { align: 'center', outline: '#3a1a08' }); }
        break;
      case 'gate':
        if (!front) g.drawImage(Spr.gate.r, x - 28, y - 120);
        break;
      case 'dummy': {
        if (front) break;
        const dm = rt.dummies.find((q) => q.x === p.x);
        const wob = dm ? dm.wob : 0;
        g.drawImage(Spr.dummy[Math.abs(wob) > 2 && G.t % 4 < 2 ? (wob < 0 ? 0 : 2) : 1].r, x - 13 + Math.round(wob / 6), y - 30);
        if (dm) { drawSpellState(g, dm.foe, cx, cy); drawQuills(g, dm.foe, cx, cy); drawStunStars(g, dm.foe, cx, cy); }
        break;
      }
      case 'rack': if (!front) drawRack(g, p, x, y); break;
      case 'exitGate': if (!front) drawExitGate(g, p, x, y, rt.gateShut); break;
      case 'forge':
        if (!front) { g.drawImage(Spr.forge.r, x - 18, y - 40); if (G.t % 8 === 0) G.particles.push({ x: p.x - 4 + Math.random() * 8, y: p.y - 40, vx: 0.1, vy: -0.4, life: 50, max: 50, c: '#6a6a6a', s: 2, g: -0.002 }); }
        break;
      case 'anvil':
        if (!front) {
          g.drawImage(Spr.anvil.r, x - 14, y - 16);
          if (rt.forge) { const k = rt.forge.t % 30; const up = k < 15; const d = painter(g); d.r(x + 2, y - (up ? 34 : 22), 2, 12, '#6a4422'); d.r(x - 2, y - (up ? 36 : 24), 10, 5, '#7a7a8a'); }
        }
        break;
      case 'pedestal': {
        if (front) break;
        g.drawImage(Spr.pedestal.r, x - 14, y - 26);
        const claimed = !!rt.crown;
        const lift = claimed ? Math.min(40, rt.crown.t * 0.5) : 0;
        g.drawImage(Spr.crown.r, x - 8, Math.round(y - 40 + Math.sin(G.t * 0.06) * 2 - lift));
        if (G.t % 14 === 0) sparks(p.x + (Math.random() - 0.5) * 14, p.y - 34 - lift, 2, ['#fff0a0', '#ffffff'], 0.6);
        break;
      }
      default: break;
    }
  }
  if (!front) {
    // torches (night)
    for (const t of rt.torches) {
      const x = Math.round(t.x - cx), y = Math.round(t.y - cy);
      if (x < -20 || x > W + 20) continue;
      g.drawImage(Spr.torch.r, x - 4, y - 18);
      drawFlame(g, x, y - 18, G.t + t.x, 0.5);
    }
    // arena walls / hunt portcullis
    if (geo.arena) {
      const locked = rt.walls;
      for (const wc of [geo.arena.wallL, geo.arena.wallR]) {
        const x = ox + wc * TILE - cx;
        if (x < -20 || x > W + 20) continue;
        rt.wallAnim = rt.wallAnim || {};
        const target = locked.has(wc) ? 1 : 0;
        rt.wallAnim[wc] = lerp(rt.wallAnim[wc] == null ? target : rt.wallAnim[wc], target, target ? 0.4 : 0.15); // slams shut, lifts slowly
        drawWallColumn(g, Math.round(x), geo.arena.floorY, cy, rt.wallAnim[wc]);
      }
    }
  }
}

// swing trails' colours: [body, edge as it fades, inner edge] (drawHero's swingTrail)
const TRAIL_STEEL = ['#e4f4ff', '#bfe8ff', '#7ac8ff'], TRAIL_ROGUE = ['#f0e4ff', '#d8c0ff', '#9a70d8'], TRAIL_MONK = ['#fff4c0', '#ffe070', '#ff9a3a'], TRAIL_ICE = ['#d8f8ff', '#9af0ff', '#4ab8e8'], TRAIL_BOW = ['#fff6d0', '#ffe9a0', '#d8b060'], TRAIL_STORM = ['#f0e0ff', '#c8a8ff', '#8a5ae8'];

function drawHero(g, cx, cy) {
  const h = G.hero;
  if (!h) return;
  drawCracks(g, h, cx, cy); // (57-promotions.js)
  if (h.inv > 0 && h.hurtT < 10 && Math.floor(h.inv / 3) % 2 === 0 && h.dead === 0) return;
  if (h.asleep) { drawSleeper(g, Math.round(h.x + h.w / 2 - cx), Math.round(h.y + h.h - cy)); return; } // (77-scene.js)
  const who = h.bare ? 'bare' : h.cls; // (bare: the office worker before picking a class)
  const set = buildHeroSprites(who);
  const pose = G.scene && G.entry.rt.sam && G.entry.rt.sam.gave ? 'drink0' : heroPose(h); // (Sam's thermos, just caught)
  const flut = Math.floor(G.t / 8) % 2;
  const fr = set[pose] || set.idle0;
  // (the rogue's third cut turns: its first frames are drawn facing away, the spin before the lunge)
  const spin = h.atkT > 0 && h.atkKind === 'stab' && h.combo === 3 && h.atkLen - h.atkT < 2;
  const dir = (h.face > 0) !== spin ? 0 : 1;
  // (the bow kicks the ranger back a pixel or two as the string goes: looks only)
  const kickEl = h.atkT > 0 && ((h.cls === 'ranger' && h.atkKind === 'shoot') || h.atkKind === 'gcast') ? h.atkLen - h.atkT : 99, kick = kickEl < 3 ? (h.atkKind === 'gcast' ? kickEl + 1 : h.combo === 3 ? 3 : 2) : kickEl < 6 ? (h.atkKind === 'gcast' ? 3 : 1) : 0;
  const x = Math.round(h.x - 11 - cx) - h.face * kick, y = Math.round(h.y - 13 - cy);
  if (h.dead > 0) g.globalAlpha = clamp((h.dead - 1) / (DEATH_ANIM - 1), 0, 1);
  else if (G.run && G.run.climb) { // (up the dark stairwell: under its lintel, into the dark)
    const K = G.run.climb;
    if (K.a <= 0) return;
    if (K.in) { drawClimber(g, set[pose] ? set[pose][flut][dir] : fr[flut][dir], x - HERO_PAD, y - HERO_PAD, cx, cy); return; }
  }
  const spr = h.hurtT > 14 || (h.flashT > 0 && h.flashT % 4 < 2) || (h.pwrReady && h.cls !== 'ranger' && G.t % 24 < 3) ? HeroFlash[who][pose][flut][dir] : fr[flut][dir];
  if (h.flipT > 0) {
    const turn = 1 - h.flipT / (h.flipLen || 18); // one full turn, forward or backward (flipDir)
    g.save(); g.translate(x + 16, y + 18); g.rotate(h.face * h.flipDir * turn * Math.PI * 2); g.drawImage(spr, -16 - HERO_PAD, -18 - HERO_PAD); g.restore();
  } else g.drawImage(spr, x - HERO_PAD, y - HERO_PAD); // (x, y: where the 32 x 32 drawing goes; HERO_PAD)
  g.globalAlpha = 1;
  // the rogue's dagger glints while a swing would backstab (backstabReady): a small four-point star on the blade's tip
  // (the ranger's payoff shows where its arrow lands instead: quillHit)
  if (h.cls === 'rogue' && !h.flipT && h.dead === 0 && backstabReady(h)) {
    const tip = HeroTips[h.cls] && HeroTips[h.cls][pose] && HeroTips[h.cls][pose][flut];
    if (tip) {
      const gx = x + (dir === 0 ? tip[0] : 31 - tip[0]), gy = y + tip[1], big = G.t % 12 < 6;
      g.fillStyle = '#ffffff'; g.fillRect(gx, gy, 1, 1);
      g.fillStyle = big ? '#fff6c8' : '#bfe8ff';
      const r = big ? 2 : 1;
      g.fillRect(gx - r, gy, r, 1); g.fillRect(gx + 1, gy, r, 1); g.fillRect(gx, gy - r, 1, r); g.fillRect(gx, gy + 1, 1, r);
    }
  }
  // attack effects
  const d = painter(g);
  /* The knight's swing trails (user request 2026-12-22, after research into how attack animation flows: a trail is the
   * strike's climax, one clean crescent thick at its leading edge and thin at its tail, bright for 1-2 frames, then
   * fading; dotted trails drawn bit by bit read as stray pixels). swingTrail draws one along an arc from a0 to the
   * head a1 (x = cx + cos a * rx * dir, y = cy + sin a * ry; rx may depend on a), thick at the head. */
  const swingTrail = (cx0, cy0, rx, ry, a0, a1, dir, thick, fading, pal = TRAIL_STEEL) => {
    const span = a1 - a0, rmax = typeof rx === 'function' ? Math.max(rx(a0), rx(a1), rx((a0 + a1) / 2)) : rx, stepA = 0.8 / Math.max(rmax, Math.abs(ry)) * Math.sign(span);
    for (let a = a0; Math.sign(span) * (a1 - a) >= 0; a += stepA) {
      const u = (a - a0) / span, w = Math.max(1, Math.round((fading ? thick / 2 : thick) * u)), R = typeof rx === 'function' ? rx(a) : rx;
      for (let j = 0; j < w; j++) {
        const f = 1 - j / Math.max(R, 1);
        d.p(Math.round(cx0 + Math.cos(a) * R * f * dir), Math.round(cy0 + Math.sin(a) * ry * f), fading ? pal[j === 0 ? 1 : 2] : j < 2 ? pal[3] || '#ffffff' : pal[j < w - 1 ? 0 : 2]);
      }
    }
  };
  /* spike draws a stab's trail: a blade of light from its base (yA, w px wide) to its point (yB), white down the middle. */
  const spike = (sx, yA, yB, w, fading, pal, core) => { // (core: its middle's colour, for a blade drawn over it)
    const n = Math.abs(yB - yA), s = Math.sign(yB - yA);
    for (let i = 0; i <= n; i++) {
      const u = i / n, ww = Math.max(1, Math.round((fading ? w / 2 : w) * Math.min(1, (1 - u) * 1.6))), hw = ww >> 1;
      d.r(sx - hw, yA + s * i, hw * 2 + 1, 1, pal[fading || core ? 2 : 1]);
      if (hw > 0) d.r(sx - Math.max(0, hw - 1), yA + s * i, Math.max(0, hw - 1) * 2 + 1, 1, fading ? pal[1] : core || '#ffffff');
    }
  };
  if (h.atkT > 0 && h.atkKind === 'slash') {
    // the slash: from over the head down to the front, bright as it lands (frames 5-6), fading (7-8)
    const el = h.atkLen - h.atkT;
    knightTrail(swingTrail, d, h, el, 5, 8, 6, x + 16 + h.face * 6, y + 16, 20, 20, -1.3, 1.3, 6);
  }
  if (h.atkT > 0 && h.atkKind === 'slash2') {
    // the knight's sweep: a long, flat crescent from the body's back edge round the near side, level through the front
    // at the waist out to its hit area's reach (BACKHAND_REACH past the body), then rising at the front to chest height
    // (its hit area's top), bright as it cuts (frames 2-3), fading (4-5)
    const el = h.atkLen - h.atkT;
    knightTrail(swingTrail, d, h, el, 2, 5, 3, x + 16, y + 21, 5 + BACKHAND_REACH, 15, 1.9, -0.95, 6);
  }
  if (h.atkT > 0 && h.atkKind === 'chop') {
    // the overhead chop: a wide, heavy arc from behind the head down onto the front, with a flash where it lands
    const el = h.atkLen - h.atkT;
    if (el >= 8 && el <= 14) {
      // (it ends on the ground in front, aEnd: the wider arc would otherwise sweep on under the floor; its reach is the
      // hit area's, CHOP_REACH)
      const cxp = x + 16, cyp = y + 14, aEnd = Math.asin(Math.min(1, 19 / CHOP_ARC_R));
      knightTrail(swingTrail, d, h, el, 8, 11, 9, cxp, cyp, CHOP_ARC_R, CHOP_ARC_R, -2.4, aEnd, 8);
      if (el >= 10 && el <= 12) { const fx = cxp + Math.cos(h.face > 0 ? aEnd : Math.PI - aEnd) * CHOP_ARC_R; d.r(fx - 3, cyp + 20, 7, 1, '#ffffff'); d.r(fx, cyp + 17, 1, 7, '#fff0a0'); }
    }
  }
  // the rogue's string (heroPose): a cut down across the front, one over the top and down, then a turn into a long flat
  // cut; each a solid crescent like the knight's (they were thin dotted lines), bright for 3 frames, then fading
  if (h.atkT > 0 && h.atkKind === 'stab') {
    const el = h.atkLen - h.atkT, c1 = x + 16 + h.face * 4;
    if (h.combo === 2) { if (el >= 2 && el <= 6) swingTrail(c1, y + 17, 18, 17, -1.9, 0.95, h.face, 6, el > 4, TRAIL_ROGUE); }
    else if (h.combo === 3) {
      if (el >= 2 && el <= 6) swingTrail(x + 16, y + 20, 22, 7, 2.9, -0.35, h.face, 5, el > 4, TRAIL_ROGUE); // round behind, through the front
      if (el >= 3 && el <= 5) for (let i = 0; i < 3; i++) d.r((h.face > 0 ? x + 3 : x + 22) - h.face * i * 2, y + 14 + i * 4, 7, 1, '#d8c0ff');
    } else if (el >= 1 && el <= 5) swingTrail(c1, y + 17, 17, 14, -1.15, 0.9, h.face, 5, el > 3, TRAIL_ROGUE);
  }
  if (h.atkT > 0 && h.atkKind === 'shoot') {
    // the ranger's shot: the bow's twang as a small crescent ahead of it, and the arrow's streak from the bow for its first
    // frames (it flies 6 px a frame)
    const el = h.atkLen - h.atkT, low = h.combo === 2 && h.onGround && Math.abs(h.vx) <= 0.3 ? 2 : 0, big = h.combo === 3, bow = x + 16 + h.face * 13, ay = y + 22 + low;
    if (el <= (big ? 5 : 4)) swingTrail(x + 16 + h.face * 7, y + 21 + low, 8 + el + (big ? 2 : 0), h.combo === 2 ? 6 : big ? 13 : 9, -1.15, 1.15, h.face, big ? 5 : 3, el > (big ? 2 : 1), TRAIL_BOW);
    if (el <= (big ? 5 : 3)) { const len = 6 + el * 5 + (big ? 6 : 0), xa = h.face > 0 ? bow : bow - len; d.r(xa, ay - 1, len, 3, '#ffe9a0'); d.r(xa, ay, len, 1, '#ffffff'); }
  }
  if (h.atkT > 0 && h.atkKind === 'throw' && h.atkLen - h.atkT <= 4) {
    // the rogue's throw: the arm's sweep over the shoulder, ending at the empty hand
    const el = h.atkLen - h.atkT;
    swingTrail(x + 17, y + 18, 13, 13, -2.2, h.throwUp ? -0.75 : 0.05, h.face, 5, el > 2, TRAIL_ROGUE);
  }
  if (h.dashT > 0 && h.cls === 'monk') { // the flying kick: a bow wave off the sole, streaks off the back
    const fx = x + 16 + h.face * 6;
    swingTrail(fx, y + 23, 11, 9, -1.2, 1.2, h.face, 4, G.t % 4 > 1, TRAIL_MONK);
    for (let i = 0; i < 3; i++) d.r(h.face > 0 ? x - 2 - i * 3 : x + 25 + i * 3, y + 13 + i * 5, 9, 1, i === 1 ? '#ffffff' : '#ffe070');
  }
  if (h.atkT > 0 && h.atkKind === 'cstab') {
    // the knight's charged stab: the lunge frame's blade runs past the 32 px frame, so the rest of it is drawn here, from
    // the frame's edge to the hit area's tip (KNIGHT_STAB_BLADE past the body), in the frame's blade rows (by 2: 20-21),
    // with the sprite's dark outline, a glint at the point and speed lines behind the knight while it drives forward
    const el = h.atkLen - h.atkT;
    if (el >= 4 && el <= 10) {
      const edge = h.face > 0 ? x + 21 : x + 10, tip = edge + h.face * KNIGHT_STAB_BLADE, from = h.face > 0 ? x + 31 : x;
      const xa = Math.min(from, tip), len = Math.abs(tip - from), y0 = y + 20;
      d.r(xa, y0 - 2, len + 1, 5, '#140c1c'); d.r(xa, y0 - 1, len + 1, 1, '#ffffff'); d.r(xa, y0, len + 1, 1, '#e8eef8'); d.r(xa, y0 + 1, len + 1, 1, '#9aa4b8'); // (3 px: the bolder sword)
      d.r(tip - (h.face > 0 ? 0 : 1), y0, 2, 1, '#ffffff');
      if (el <= 7) { d.p(tip + h.face * 2, y0, '#ffffff'); d.p(tip + h.face, y0 - 2, '#bfe8ff'); d.p(tip + h.face, y0 + 3, '#bfe8ff'); }
      if (el < 4 + KNIGHT_LUNGE_LEN) for (let i = 0; i < 3; i++) d.r((h.face > 0 ? x + 6 : x + 22) - h.face * i * 3, y + 16 + i * 4, 5, 1, '#bfe8ff');
      stabLook(d, h, el, edge, y0); // (promotions: 57-promotions.js)
    }
  }
  if (h.atkT > 0 && h.atkKind === 'cast') {
    // the wizard's string: a flash at the gem as the rock leaves, an icy arc as the staff whips up for the ice, and a
    // violet one as it is driven into the ground for the lightning
    const el = h.atkLen - h.atkT, gx = x + 16 + h.face * 18, gy = y + 18;
    if (h.combo < 3 && el <= 3) {
      const r = 7 - el, c = h.combo === 1 ? '#ffd890' : '#9af0ff'; d.disk(gx, gy, Math.max(1, r - 2), el < 2 ? '#ffffff' : c);
      d.r(gx - r - 3, gy, r * 2 + 7, 1, c); d.r(gx, gy - r - 3, 1, r * 2 + 7, c);
    }
    if (h.combo === 2 && el >= 1 && el <= 5) swingTrail(x + 16 + h.face * 4, y + 17, 17, 16, 1.1, -0.75, h.face, 5, el > 3, TRAIL_ICE);
    if (h.combo === 3 && el >= STAFF_SLAM && el <= STAFF_SLAM + 3) swingTrail(x + 14, y + 17, 17, 20, -1.9, 0.6, h.face, 6, el > STAFF_SLAM + 1, TRAIL_STORM);
  }
  if (h.atkT > 0 && h.atkKind.startsWith('punch')) {
    // each blow bursts at the fist: a star with a bright core for the jab and a bigger one for the cross, streaks behind the
    // arm; the uppercut a solid rising crescent under the fist (the attack weight pass; they were a few loose pixels)
    const el = h.atkLen - h.atkT;
    if (h.atkKind === 'punch3') {
      if (el >= 2 && el <= 6) swingTrail(x + 16, y + 15, 14, 18, 1.35, -1.0, h.face, 6, el > 4, TRAIL_MONK); // (inside its reach, 11 px past the body)
    } else if (el >= 2 && el <= 5) {
      const big = h.atkKind === 'punch2', r = (big ? 6 : 4) - (el > 3 ? 2 : 0), px = x + 16 + h.face * (big ? 18 : 15), py = y + 18;
      d.r(px - r, py, r * 2 + 1, 1, '#ffe070'); d.r(px, py - r, 1, r * 2 + 1, '#ffe070');
      for (let i = 1; i < r - 1; i++) for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) d.p(px + sx * i, py + sy * i, '#ff9a3a');
      d.r(px - 1, py - 1, 3, 3, '#ffffff');
      if (el < 5) for (let i = 0; i < 3; i++) d.r(h.face > 0 ? x + 1 - i : x + 24 + i, y + 14 + i * 3, 7 - el, 1, '#ffe070');
    }
  }
  if (h.atkT > 0 && (h.atkKind === 'palm' || h.atkKind === 'cpalm')) {
    // the monk's palm: a burst of chi off the open hand, bigger and longer on the counter
    // (it opens on the palm the frame the palm is out, then rolls off it: it hung ahead of an arm still drawn back)
    const el = h.atkLen - h.atkT, big = h.atkKind === 'cpalm', t0 = big ? 1 : 2;
    if (el >= t0 && el <= (big ? 8 : 6)) {
      const r = big ? 2 + el : 2 + Math.min(el, 4), px = x + 16 + h.face * (15 + (big ? el : el - t0)), py = y + 20;
      if (el <= t0 + 2) for (let i = 0; i < 3; i++) d.r(h.face > 0 ? x + 2 - i * 2 : x + 23 + i * 2, y + 15 + i * 4, 7, 1, '#ffe070');
      d.r(px - r, py, r * 2 + 1, 1, '#fff0a0'); d.r(px, py - r, 1, r * 2 + 1, '#fff0a0');
      d.r(px - 1, py - 1, 3, 3, '#ffffff');
      if (big) { d.p(px - r + 1, py - r + 1, '#ffb060'); d.p(px + r - 1, py - r + 1, '#ffb060'); d.p(px - r + 1, py + r - 1, '#ffb060'); d.p(px + r - 1, py + r - 1, '#ffb060'); }
    }
  }
  if (h.atkT > 0 && h.atkKind === 'flurry') { // the monk's Flurry: a star on each of its three blows
    const el = h.atkLen - h.atkT, up = el >= 14;
    if ((el >= 2 && el <= 4) || (el >= 8 && el <= 10) || (el >= 14 && el <= 17)) {
      const px = x + 16 + h.face * 16, py = up ? y + 2 : y + 17 - (el >= 8 ? 3 : 0);
      d.r(px - 2, py, 5, 1, '#ffb060'); d.r(px, py - 2, 1, 5, '#ffb060'); d.p(px, py, '#ffffff');
    }
  }
  // aimed attacks: an arc overhead, a blade or glint pointing down, speed lines on the monk's dive
  if (h.atkT > 0) {
    const el = h.atkLen - h.atkT, k = h.atkKind;
    if (k === 'uslash' && el >= 2 && el <= 11) {
      // (a crescent from behind, over the helmet, to the blade: bright for 3 frames, then faint while it still hits)
      swingTrail(x + 16, y + 14, 19, 19, -Math.PI * 0.95, -Math.PI * 0.12, h.face, 7, el > 4, rankTrail(h));
    } else if (k === 'ustab' && el >= 1 && el <= 6) {
      // the stab's whole reach (its hit area's top) as one blade of light off the dagger
      spike(x + 16 + h.face * 6, y + 4, y - 14, 7, el > 3, TRAIL_ROGUE);
    } else if (k === 'dstab' && el >= 2 && !h.onGround) {
      // (bright as it goes in, then faint for as long as it hits, all the way down; to the hit area's foot)
      spike(x + 16 + h.face * 2, y + 30, y + 44, 7, el > 5, TRAIL_ROGUE);
      if (el <= 5) for (let i = 0; i < 2; i++) d.r(x + 9 + i * 13, y + 4 + i * 3, 1, 8, '#d8c0ff');
    } else if ((k === 'ushoot' || k === 'dshoot') && el <= 4) {
      // the bow's twang, as the level shot's, turned to the shot (the arrow draws its own streak: on the move, one drawn
      // from the bow slid off it)
      const up = k === 'ushoot', bx = x + 16 + h.face * 5, by = up ? y - 1 : y + 31, big = h.atkLen === 14;
      const w = (big ? 7 : 5) + el, s = up ? -1 : 1;
      if (el <= 3) for (let i = -w; i <= w; i++) { const q = Math.round((i * i) / w * 0.7); d.r(bx + i, by + s * (5 + el - q), 1, el < 2 && Math.abs(i) < w - 2 ? 2 : 1, el < 2 ? '#fff6d0' : '#d8b060'); }
    } else if (k === 'drock' && el <= 4) {
      const r = 6 - el, gx = x + 16 + h.face * 5, gy = y + 32; // the flash off the gem as the boulder leaves it
      d.disk(gx, gy, Math.max(1, r - 2), el < 2 ? '#ffffff' : '#ffd890'); d.r(gx - r - 2, gy, r * 2 + 5, 1, '#ffd890');
    } else if ((k === 'gcast' || k === 'ucast' || k === 'dcast') && el <= 6) {
      // the great fireball's blast at the gem: a burst of flame, opening then thinning to a ring
      const gx = k === 'gcast' ? x + 16 + h.face * 16 : x + 16 + h.face * 4, gy = k === 'gcast' ? y + 19 : k === 'ucast' ? y - 6 : y + 33, r = 4 + el;
      if (el < 3) { d.disk(gx, gy, r + 1, '#ff8a2a'); d.disk(gx, gy, r - 1, '#ffd060'); d.disk(gx, gy, Math.max(1, r - 3), '#ffffff'); }
      for (let a = 0; a < 8; a++) { const q = r + 3, an = (a * Math.PI) / 4 + 0.2; d.r(Math.round(gx + Math.cos(an) * q), Math.round(gy + Math.sin(an) * q), 2, 2, el < 4 ? '#ffd060' : '#ff6a2a'); }
    } else if (k === 'axe' && el >= 3 && el <= 10) {
      // the axe kick: the heel's arc coming down in front, ending in a flash below the feet
      const ax = x + 16 + h.face * 13, k2 = Math.min(1, (el - 3) / 4), len = Math.round(26 * k2);
      d.r(ax, y + 4, 2, len, el <= 7 ? '#fff0a0' : '#ffd060'); d.r(ax - h.face, y + 4, 1, len, '#ffb060');
      if (el >= 7) { d.r(ax - 3, y + 4 + len, 8, 1, '#ffffff'); d.p(ax - 4, y + 3 + len, '#fff0a0'); d.p(ax + 5, y + 3 + len, '#fff0a0'); }
    } else if (k === 'upalm' && el >= 1 && el <= DRAGON_HIT_END) {
      // the rising uppercut: the string's golden arc as it goes, and a chi burst on the fist, riding up with the monk,
      // flaring out then fading
      if (el <= 6) swingTrail(x + 16, y + 15, 14, 18, 1.35, -1.0, h.face, 6, el > 4, TRAIL_MONK);
      const px = h.face > 0 ? x + 24 : x + 7, py = y + 5, r = el < 5 ? 2 + el : el < 10 ? 6 : 6 - (el - 9);
      const hot = el < 10;
      d.r(px - r, py, r * 2 + 1, 1, hot ? '#fff0a0' : '#ffd860'); d.r(px, py - r, 1, r * 2 + 1, hot ? '#fff0a0' : '#ffd860');
      d.r(px - 1, py - 1, 3, 3, '#ffffff');
      if (r > 3) { const q = r - 2; d.p(px - q, py - q, '#ffb060'); d.p(px + q, py - q, '#ffb060'); d.p(px - q, py + q, '#ffb060'); d.p(px + q, py + q, '#ffb060'); }
      if (hot) { d.r(px - 6, py + 2, 1, 4 + el % 3, '#ffd860'); d.r(px + 6, py + 2, 1, 4 + (el + 1) % 3, '#ffd860'); } // flames licking up the sides
    } else if (k === 'dslash' && !h.onGround) {
      // the knight's blade runs past the bottom of the 32 px frame: continue it from the same column, with the
      // sprite's dark outline, and end it in a point (the frame's blade sits in columns 19-20, mirrored when facing left).
      // 12 px long, the sword of every other swing (user report 2026-12-22: "the knight's downward attack has a longer
      // hitbox than the sword he holds in standard animations"; it was 16 px, and the hit area reached 7 px past its tip)
      // (3 px wide since the bolder sword: frame columns 18-20, the edge on 18, mirrored when facing left)
      const bx = h.face > 0 ? x + 18 : x + 11;
      // the reach as one wide point of light round the blade, down to the hit area's foot, 15 px below the feet: bright as
      // it goes in, then faint for as long as it hits, all the way down (a crescent under the feet looked like a bubble)
      if (el >= 3) { spike(bx + 1, y + 24, y + 45, el > 6 ? 11 : 13, el > 6, rankTrail(h) || TRAIL_STEEL, '#bfe8ff'); if (el <= 6) for (let i = 0; i < 2; i++) d.r(x + 6 + i * 19, y + 6 + i * 4, 1, 10, '#bfe8ff'); }
      // (from y + 25: over the trail, the frame's own blade again)
      d.r(bx - 1, y + 25, 5, 9, '#140c1c'); d.r(bx, y + 25, 3, 9, '#e8eef8'); d.r(h.face > 0 ? bx + 2 : bx, y + 25, 1, 9, '#9aa4b8'); d.r(h.face > 0 ? bx : bx + 2, y + 25, 1, 9, '#ffffff');
      d.r(bx, y + 34, 3, 1, '#140c1c'); d.p(bx + 1, y + 34, '#e8eef8'); d.p(bx + 1, y + 35, '#140c1c');
    } else if (k === 'dive' && !h.onGround) {
      // chi driven ahead of the heel to the hit area's foot, 8 px past the feet (speed lines over the head
      // looked like horns; a crescent under the heel, like a bubble)
      const fx = x + 16 + h.face * 2;
      spike(fx, y + 27, y + 39, 11, G.t % 4 > 1, TRAIL_MONK);
    }
  }
  if (h.blocking) { d.r(x + 16 + h.face * 12, y + 10 + (G.t % 20 < 10 ? 0 : 1), 1, 1, '#ffffff'); }
  // a charge attack building (50-entities.js, CHARGE_TIME): motes drawn in toward the hero, more and brighter as it
  // fills; when ready, a turning ring of bigger lights, and the hero flashes white (the sprite above) until you let go
  if (heroCharging(h) && h.dead === 0) {
    const [g0, g1] = chargeTime(h), k = clamp((h.pwrT - g0) / Math.max(1, g1 - g0), 0, 1), hx = x + 16, hy = y + 18;
    // The ranger's perfect window (PERFECT_WINDOW, 12 frames, 0.2 s) is no longer than a reaction, so its cue
    // comes ahead of it (user request 2026-12-22: "ranger needs a better indicator for charge attack perfect timing
    // window"): over the last PERFECT_LEAD frames of the charge a ring closes in on the ranger, as a rhythm game's
    // approach circle, landing on the ready ring's radius as the window opens; let go as it lands. In the window the
    // ring flashes gold, bigger, with a gold star on the arrowhead (user 2026-12-23: "flash gold at the right time instead
    // of white"); gold shows at no other time: the ring closes in blue, and after the window it turns a dim grey.
    const ranger = h.cls === 'ranger', inWindow = ranger && h.pwrReady && h.readyT < PERFECT_WINDOW;
    if (ranger && !h.pwrReady && g1 - h.pwrT <= PERFECT_LEAD) {
      // (each light dark-outlined, as the sprites are, so it reads on a pale sky as well as in a cave)
      const left = (g1 - h.pwrT) / PERFECT_LEAD, r = 13 + left * 22, c = left < 0.35 ? '#c8ecff' : '#7ac0f0';
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 4) d.p(Math.round(hx + Math.cos(a) * 13), Math.round(hy + Math.sin(a) * 13), '#140c1c'); // where it lands
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) { const px = Math.round(hx + Math.cos(a) * r), py = Math.round(hy + Math.sin(a) * r); d.r(px - 1, py - 1, 4, 4, '#140c1c'); d.r(px, py, 2, 2, c); }
    }
    if (inWindow) {
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) { const px = Math.round(hx + Math.cos(a) * 13), py = Math.round(hy + Math.sin(a) * 13); d.r(px - 2, py - 2, 5, 5, '#140c1c'); d.r(px - 1, py - 1, 3, 3, h.readyT % 4 < 2 ? '#ffe880' : PERFECT_GOLD); }
      const gx = x + 16 + h.face * 14, gy = y + 24, s = 4; // the star on the arrowhead (rcharge0)
      d.r(gx - s, gy, s * 2 + 1, 1, PERFECT_GOLD); d.r(gx, gy - s, 1, s * 2 + 1, PERFECT_GOLD); d.r(gx - 1, gy - 1, 3, 3, '#fff0a0');
    } else if (h.pwrReady) {
      const r = 13 + (G.t % 16 < 8 ? 0 : 1), late = ranger; // (a ranger past its window)
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 4) d.r(hx - 1 + Math.cos(a + G.t * 0.06) * r, hy - 1 + Math.sin(a + G.t * 0.06) * r, 2, 2, late ? '#8a8ea4' : G.t % 8 < 4 ? '#ffffff' : '#ffe070');
    } else {
      const n = 2 + Math.floor(k * 5);
      for (let i = 0; i < n; i++) {
        const a = i * 2.4 + G.t * 0.11, r = 16 - ((G.t * 0.6 + i * 5) % 12);
        d.p(hx + Math.cos(a) * r, hy + Math.sin(a) * r, k > 0.6 ? '#fff0a0' : '#c8b8e8');
      }
    }
  }
  // knight guard pips (SPEC 7.1): three shields over the helmet, one cracks per blocked hit; the one refilling blinks
  if (h.cls === 'knight' && h.shieldCd === 0 && (h.blocking || h.guard < guardMax(h))) {
    for (let i = 0; i < guardMax(h); i++) {
      const px = x + 11 + i * 4, py = y + 2;
      const cracked = i >= h.guard;
      const refilling = i === h.guard && h.guardWait === 0 && G.t % 20 < 10;
      const c = !cracked ? '#c8d0e0' : refilling ? '#8a90a8' : '#5a5470';
      d.r(px, py, 3, 3, '#140c1c'); d.r(px, py, 3, 2, c); d.p(px + 1, py + 2, c);
      if (cracked && !refilling) d.p(px + 1, py, '#140c1c');
    }
  }
  // stagger: dizzy stars circling the helmet
  if (h.stagger > 0) for (let i = 0; i < 3; i++) { const a = G.t * 0.2 + i * 2.1; d.r(x + 16 + Math.round(Math.cos(a) * 7), y + 4 + Math.round(Math.sin(a) * 2), 2, 2, i % 2 ? '#fff0a0' : '#ffffff'); }
}

function drawParticles(g, cx, cy) {
  for (const p of G.particles) {
    const x = Math.round(p.x - cx), y = Math.round(p.y - cy);
    if (x < -40 || x > W + 40 || y < -40 || y > H + 40) continue;
    const a = clamp(p.life / (p.max || 30), 0, 1);
    if (p.text) {
      g.globalAlpha = Math.min(1, a * 2);
      drawText(g, p.text, x, y, p.c, { align: 'center', outline: '#140c1c', font: p.big ? 'big' : 'small' });
      g.globalAlpha = 1;
    } else if (p.ring) {
      g.globalAlpha = a; g.strokeStyle = p.c; g.lineWidth = 1;
      g.beginPath(); g.arc(x + 0.5, y + 0.5, Math.max(1, p.r), 0, Math.PI * 2); g.stroke();
      g.globalAlpha = 1;
    } else if (p.storm) { drawStormFx(g, p, x, y);
    } else if (p.zap) { // the lightning's jump to another foe (arcLine): as its bolt, a white and yellow core in a violet glow
      if (p.life < p.max * 0.5 && p.life % 3 === 0) continue;
      const [zx, zy] = p.zap, n = Math.max(2, Math.round(Math.hypot(zx, zy) / 6)), len = Math.hypot(zx, zy) || 1, pts = [];
      for (let i = 0; i <= n; i++) {
        const j = i === 0 || i === n ? 0 : ((hashStr(p.seed + ':' + i + ':' + Math.floor(p.life / 3)) >>> 0) % 9) - 4;
        pts.push([x + (zx * i) / n - (zy / len) * j, y + (zy * i) / n + (zx / len) * j]);
      }
      for (const [wd, col] of [[p.small ? 3 : 6, () => '#9a6aff'], [p.small ? 1 : 3, (i) => (i % 2 ? '#ffffff' : '#fff07a')]]) for (let i = 1; i < pts.length; i++) {
        const [ax, ay] = pts[i - 1], [bx, by] = pts[i], m = Math.max(1, Math.round(Math.max(Math.abs(bx - ax), Math.abs(by - ay))));
        g.fillStyle = col(i);
        for (let s = 0; s <= m; s++) g.fillRect(Math.round(lerp(ax, bx, s / m)) - wd / 2, Math.round(lerp(ay, by, s / m)) - wd / 2, wd, wd);
      }
    } else if (p.flashBox) { // (iceShatter's flash)
      g.globalAlpha = a; g.fillStyle = '#ffffff'; g.fillRect(x, y, p.w, p.h); g.globalAlpha = 1;
    } else if (p.chunk) { // an ice chunk (iceShatter): its mask turned a quarter turn per p.rot, outlined dark, fading at the end
      const m = p.chunk, mh = m.length, mw = m[0].length, q = ((p.rot % 4) + 4) % 4, px = [];
      for (let j = 0; j < mh; j++) for (let i = 0; i < mw; i++) {
        const ch = m[j][i]; if (ch === '.') continue;
        const u = i - (mw >> 1), v = j - (mh >> 1);
        const [rx, ry] = q === 0 ? [u, v] : q === 1 ? [-v, u] : q === 2 ? [-u, -v] : [v, -u];
        px.push([x + rx, y + ry, ch]);
      }
      g.globalAlpha = a < 0.25 ? a / 0.25 : 1;
      const cc = p.hot ? ['#1a0806', '#ffe080', '#7a3420', '#ff7a1e'] : p.stone ? ['#1c120c', '#f0d0a0', '#b98a5c', '#8a6040'] : ['#1a3a6a', '#ffffff', '#bfe8ff', '#7ac8ff'];
      g.fillStyle = cc[0]; for (const [qx, qy] of px) g.fillRect(qx - 1, qy - 1, 3, 3);
      for (const [qx, qy, ch] of px) { g.fillStyle = ch === 'H' ? cc[1] : (qx + qy) % 3 ? cc[2] : cc[3]; g.fillRect(qx, qy, 1, 1); }
      g.globalAlpha = 1;
    } else if (p.ghost) {
      const set = buildHeroSprites(p.ghost.cls);
      g.globalAlpha = a * 0.45;
      g.drawImage(HeroFlash[p.ghost.cls][p.ghost.pose][0][p.ghost.face > 0 ? 0 : 1], Math.round(p.gx - 11 - cx) - HERO_PAD, Math.round(p.gy - 13 - cy) - HERO_PAD);
      g.globalAlpha = 1;
      void set;
    } else {
      g.globalAlpha = a < 0.3 ? a / 0.3 : 1;
      g.fillStyle = p.c; g.fillRect(x, y, p.s || 1, p.s || 1);
      g.globalAlpha = 1;
    }
  }
}

function updateParticles() {
  for (const p of G.particles) {
    p.x += p.vx; p.y += p.vy; p.vy += p.g || 0; p.life--;
    if (p.vr) p.r += p.vr;
    if (p.storm) stormStep(p); // (51-storm.js)
    if (p.chunk) { // an ice chunk (iceShatter): tumbles in quarter turns, bounces once off the floor, then lies there
      if (p.spin && p.life % Math.abs(p.spin) === 0) p.rot += Math.sign(p.spin);
      if (p.vy > 0 && tileAtPx(p.x, p.y + 3) !== 0) { // (3: about half the largest shard)
        p.y = Math.floor((p.y + 3) / TILE) * TILE - 3;
        if (!p.bounced) { p.bounced = true; p.vy *= -0.35; p.vx *= 0.5; p.spin *= 2; } else { p.vy = 0; p.vx *= 0.6; p.g = 0; p.spin = 0; }
      }
    }
  }
  G.particles = G.particles.filter((p) => p.life > 0);
  if (G.particles.length > 500) G.particles.splice(0, G.particles.length - 500);
}

/* ---------------- weather + lighting ---------------- */
let DARK = null;
function drawNight(g, cx, cy, amount) {
  if (amount <= 0.01) return;
  if (!DARK) DARK = makeCanvas(W, H);
  const d = DARK.getContext('2d');
  d.globalCompositeOperation = 'source-over';
  d.clearRect(0, 0, W, H);
  // 30% darker (user request 2026-12-18): what shows through the dark is cut to 70%, eased in with the fade so
  // the change from a lit stretch stays smooth. Night 0.88 -> 0.92, caves 0.44 -> 0.61. Light holes are unchanged.
  const base = 0.88 * amount, alpha = base + 0.3 * (1 - base) * Math.min(1, amount / 0.5);
  d.fillStyle = 'rgba(6,6,26,' + alpha.toFixed(3) + ')';
  d.fillRect(0, 0, W, H);
  d.globalCompositeOperation = 'destination-out';
  // at night a light keeps a touch of the dark (a lantern at night, not a patch of daylight: 2026-12-19)
  const k = 1 - 0.12 * Math.min(1, G.fx.night || 0);
  const light = (x, y, r) => {
    x = Math.round(x); y = Math.round(y);
    if (x < -r || x > W + r || y < -r || y > H + r) return;
    const gr = d.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(0,0,0,' + k.toFixed(3) + ')'); gr.addColorStop(0.55, 'rgba(0,0,0,' + (0.95 * k).toFixed(3) + ')'); gr.addColorStop(0.56, 'rgba(0,0,0,0.7)');
    gr.addColorStop(0.8, 'rgba(0,0,0,0.68)'); gr.addColorStop(0.81, 'rgba(0,0,0,0.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    d.fillStyle = gr; d.fillRect(x - r, y - r, r * 2, r * 2);
  };
  const h = G.hero;
  if (h) light(h.x + h.w / 2 - cx, h.y + 6 - cy, 64);
  // the moon shines through (it is on the night sky, buildNightLayers); not underground
  if (G.fx.night > 0.3 && G.bg.cur !== 'caves' && G.bg.cur !== 'hell') light(250, 34, 18);
  for (const e of G.activeList || []) {
    for (const t of e.rt.torches) light(t.x - cx, t.y - 22 - cy, 44);
    for (const p of e.rt.props) if (p.type === 'startPost' || p.type === 'forge' || p.type === 'pedestal' || p.type === 'cooler') light(p.x - cx, p.y - (p.type === 'cooler' ? 34 : 20) - cy, p.type === 'forge' || p.type === 'cooler' ? 50 : 30);
    for (const p of e.rt.props) if (p.type === 'machine') light(p.x - cx, p.y - 20 - cy, 36);
    secretLights(e, light, cx, cy);
    if (e.rt.guide && !e.rt.guide.gone) light(e.rt.guide.x - cx, e.rt.guide.y - cy, 58);
    if (e.geo.mail && e.geo.mail.desk) light(e.geo.mail.desk.x + 14 - cx, e.geo.mail.desk.y - 20 - cy, 38); // (the clerk's lamp)
    for (const p of e.rt.props) if (p.type === 'rack') light(p.x - cx, p.y - 24 - (p.lift || 0) * 35 - cy, 28); // (the Lost & Found's stands)
    for (const p of e.rt.props) if (p.type === 'stairsUp') light(p.x + WELL.x + WELL.w / 2 - cx, p.y - WELL.h - 13 - cy, 34); // (a stairwell's sign is lit)
    for (const z of e.rt.hazards || []) if (z.type === 'lava' || z.type === 'ember' || z.type === 'flamejet') light((z.x0 != null ? (z.x0 + z.x1) / 2 : z.x) - cx, (z.calm ? z.surf : z.y) - 8 - cy, 30);
  }
  for (const e of G.activeList || []) riseLight(d, e, cy); // (56-rising.js)
  for (const p of G.projectiles) if (p.kind === 'fire' || p.kind === 'dfire' || p.kind === 'firepatch') light(p.x + (p.big || p.kind === 'firepatch' ? p.w / 2 - 4 : 0) - cx, p.y - cy, p.big ? 64 : 28);
  for (const p of G.projectiles) if (p.kind === 'ice' || p.kind === 'stone' || p.kind === 'bolt') light(p.x + p.w / 2 - cx, p.y + (p.kind === 'bolt' ? p.h : p.h / 2) - cy, p.kind === 'bolt' ? 70 : p.kind === 'ice' ? 40 : 26);
  for (const p of G.particles) if (p.storm === 'pillar' && !p.stone) light(p.x - cx, p.y - 14 - cy, 34);
  for (const a of G.activeList || []) for (const en of a.rt.enemies) if (!en.dead && frozenSolid(en)) light(en.x + en.w / 2 - cx, en.y - cy, 42); // (ice shines)
  if (G.fight && G.fight.boss && !G.fight.boss.dead) light(G.fight.boss.x + G.fight.boss.w / 2 - cx, G.fight.boss.y + G.fight.boss.h / 2 - cy, 40);
  if (G.lightning > 0) { d.fillStyle = 'rgba(0,0,0,0.8)'; d.fillRect(0, 0, W, H); }
  d.globalCompositeOperation = 'source-over';
  g.drawImage(DARK, 0, 0);
}

function updateWeather(cx, cy) {
  const n = Math.floor(90 * G.fx.rain);
  while (G.rain.length < n) G.rain.push({ x: Math.random() * (W + 60), y: Math.random() * H - H, v: 4 + Math.random() * 2 });
  if (G.rain.length > n) G.rain.length = n;
  for (const r of G.rain) {
    r.x -= 1.2 + G.windPush * 2; r.y += r.v;
    if (r.y > H + 4 || tileAtPx(r.x + cx, r.y + cy) === 1) {
      if (r.y <= H + 4 && Math.random() < 0.4) G.particles.push({ x: r.x + cx, y: r.y + cy - 1, vx: (Math.random() - 0.5) * 0.8, vy: -0.6, life: 8, max: 8, c: '#bfe0ff', s: 1, g: 0.1 });
      r.x = Math.random() * (W + 60); r.y = -8 - Math.random() * 30;
    }
  }
  if (G.fx.rain > 0.5 && Math.random() < 0.0016) { G.lightning = 8; setTimeout(() => Sound.sfx('thunder'), 250); }
  if (G.lightning > 0) G.lightning--;
}

function drawRain(g) {
  if (!G.rain.length) return;
  g.fillStyle = 'rgba(190,220,255,0.7)';
  for (const r of G.rain) g.fillRect(Math.round(r.x), Math.round(r.y), 1, 4);
  if (G.fx.rain > 0.05) { g.fillStyle = 'rgba(30,40,70,' + (0.18 * G.fx.rain).toFixed(3) + ')'; g.fillRect(0, 0, W, H); }
}

function drawAmbient(g) {
  for (const a of G.ambient) {
    const x = Math.round(a.x + Math.sin((G.t + a.wob * 30) * 0.03) * (a.wob ? 2 : 0)), y = Math.round(a.y);
    if (a.streak) { g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(x, y, a.streak, 1); continue; }
    if (a.glow) { g.globalAlpha = 0.5 + 0.5 * Math.sin(G.t * 0.1 + a.wob); }
    g.fillStyle = a.c; g.fillRect(x, y, a.s, a.s);
    g.globalAlpha = 1;
  }
}

/* (dev only: G.debugBoxes is set by the dev harness, never in play) the hit areas of the melee attacks this frame and
 * a few frames back, fading, and the hero's shots, in red; the foes' bodies in orange; the hero's hurt box in green */
function drawDebugBoxes(g, cx, cy) {
  const d = painter(g), frame = (x, y, w, h, c) => { d.r(x, y, w, 1, c); d.r(x, y + h - 1, w, 1, c); d.r(x, y, 1, h, c); d.r(x + w - 1, y, 1, h, c); };
  for (const e of (G.entry && G.entry.rt.enemies) || []) if (!e.dead) frame(Math.round(e.x - cx), Math.round(e.y - cy), Math.round(e.w), Math.round(e.h), '#ffa030');
  for (const b of G.debugBoxes) {
    const age = G.t - b.t; if (age > 6) continue;
    g.globalAlpha = age === 0 ? 1 : 0.35;
    frame(Math.round(b.x - cx), Math.round(b.y - cy), Math.round(b.w), Math.round(b.h), '#ff2050');
  }
  g.globalAlpha = 1;
  for (const p of G.projectiles) if (p.friendly && !p.dead) frame(Math.round(p.x - cx), Math.round(p.y - cy), Math.round(p.w), Math.round(p.h), '#ff2050');
  if (G.hero && G.hero.dead === 0) { const hb = heroHurtBox(G.hero); frame(Math.round(hb.x - cx), Math.round(hb.y - cy), Math.round(hb.w), Math.round(hb.h), '#30ff60'); }
}

/* ---------------- whole world ---------------- */
function renderWorld(g) {
  const sx = G.cam.shake ? (Math.random() - 0.5) * G.cam.shake * 2 : 0;
  const sy = G.cam.shake ? (Math.random() - 0.5) * G.cam.shake * 2 : 0;
  const cx = Math.round(G.cam.x + sx), cy = Math.round(G.cam.y + sy);
  drawBackground(g, cx, cy);
  const list = G.activeList || [];
  // golden castle backdrop
  for (const e of list) {
    if (e.geo.castleFrom == null) continue;
    const x0 = e.seg.x0 * TILE + e.geo.castleFrom - cx, x1 = (e.seg.x0 + e.seg.len) * TILE - cx;
    if (x0 < W && x1 > 0) { g.save(); g.beginPath(); g.rect(Math.max(0, x0), 0, Math.min(W, x1) - Math.max(0, x0), H); g.clip(); drawStrip(g, buildCastleLayer(), 0.6, cx, -20 + ((WORLD_H - H) - cy) * 0.5); g.restore(); }
  }
  for (const e of list) drawSegBack(g, e, cx, cy);
  for (const e of list) for (const dc of e.geo.decos) if (dc.back) { const x = Math.round(e.seg.x0 * TILE + dc.x - cx); if (x > -48 - (dc.w || 0) && x < W + 48) drawDeco(g, dc, x, Math.round(dc.y - cy)); }
  for (const e of list) if (e.geo.trunks) drawTrunks(g, e.geo, cx, cy);
  for (const e of list) if (e.geo.ladder) drawLadder(g, e.geo, cx, cy); // (59-ladder.js)
  for (const e of list) { drawTube(g, e, cx, cy); drawMailBack(g, e, cx, cy); }
  for (const e of list) { drawSegTiles(g, e, cx, cy); drawMarks(g, e.geo, cx, cy); drawSecrets(g, e, cx, cy); }
  for (const e of list) {
    const ox = e.seg.x0 * TILE;
    for (const dc of e.geo.decos) { if (dc.back || overHole(e.rt, dc)) continue; const x = Math.round(ox + dc.x - cx); if (x > -24 && x < W + 24) drawDeco(g, dc.type !== 'deadTree' && blightAt(e, dc.x) > 0.4 ? { type: 'witheredTuft', v: dc.v } : dc, x, Math.round(dc.y - cy)); }
  }
  for (const e of list) drawHazardsBack(g, e, cx, cy);
  for (const e of list) if (e.geo.mirage) drawMirages(g, e, cx, cy); // (59-mirage.js)
  for (const e of list) drawProps(g, e, cx, cy, false);
  for (const e of list) { drawShutter(g, e, cx, cy); drawHatch(g, e, cx, cy); drawSlots(g, e, cx, cy); drawHole(g, e, cx, cy); if (e.rt.wreck) drawWreck(g, e.rt.wreck, cx, cy); }
  for (const e of list) drawBreakables(g, e.rt, cx, cy, e.seg.biome);
  for (const e of list) if (e.rt.org) drawOrg(g, e, cx, cy); // (59-orgchart.js)
  // moving platforms (lily pads are drawn with the hazards)
  for (const e of list) for (const m of e.rt.movers) {
    if (m.type === 'lily' || m.type === 'drawer' || m.type === 'box') continue; // (the printer draws its own)
    const x = Math.round(m.x - cx), y = Math.round(m.y - cy);
    if (x < -40 || x > W + 10) continue;
    const ts = buildTileset(e.seg.biome);
    // dark frame + brass rivets so moving platforms read as machines in every biome
    g.fillStyle = '#140c1c'; g.fillRect(x - 1, y - 1, 34, 10);
    g.drawImage(ts.plat, x, y); g.drawImage(ts.plat, x + 16, y);
    g.fillStyle = '#5a4a3a'; g.fillRect(x, y + 6, 32, 2);
    g.fillStyle = '#f0c040'; g.fillRect(x + 2, y + 6, 2, 1); g.fillRect(x + 15, y + 6, 2, 1); g.fillRect(x + 28, y + 6, 2, 1);
  }
  // coins
  const cf = Math.floor(G.t / 6) % 4;
  for (const e of list) for (const c of e.rt.coins) {
    if (c.taken || c.in) continue;
    const x = Math.round(c.x - cx), y = Math.round(c.y - cy + Math.sin((G.t + c.x) * 0.08));
    if (x < -8 || x > W + 8) continue;
    g.drawImage(Spr.coin[cf].r, x - 4, y - 4);
  }
  for (const e of list) drawDrops(g, e.rt, cx, cy);
  for (const e of list) drawTownNpcs(g, e.rt, cx, cy);
  for (const e of list) for (const en of e.rt.enemies) { drawEnemy(g, en, cx, cy); drawSpellState(g, en, cx, cy); drawQuills(g, en, cx, cy); drawEnemyHp(g, en, cx, cy); drawStunStars(g, en, cx, cy); }
  for (const e of list) if (e.rt.boss) {
    const b = e.rt.boss;
    drawBoss(g, b, cx, cy);
    if (b.state !== 'hidden') for (const o of b.heads || [b]) drawQuills(g, o, cx, cy);
    // (the wizard's frost on a boss; not while it's faded out of reach, so the mark doesn't give it away)
    if (!b.dead && !b.dying && b.state !== 'hidden' && (b.alpha ?? 1) >= 0.5) drawFrostMark(g, b, b.x + b.w / 2, b.y - 12, cx, cy);
  }
  drawArmorHits(g, cx, cy); // (54-armor.js)
  drawEnemyTags(g, list.flatMap((e) => e.rt.enemies), cx, cy);
  for (const e of list) drawTownBubbles(g, e.rt, cx, cy); // (behind the hero, so a bubble never covers them)
  for (const e of list) drawSam(g, e.rt, cx, cy); // (77-scene.js)
  drawHero(g, cx, cy);
  for (const e of list) drawPages(g, e, cx, cy);
  if (G.debugBoxes) drawDebugBoxes(g, cx, cy);
  for (const e of list) drawHazardsFront(g, e, cx, cy);
  for (const e of list) { drawRise(g, e, cx, cy); drawMailFront(g, e, cx, cy); }
  for (const p of G.projectiles) drawProjectile(g, p, cx, cy);
  drawParticles(g, cx, cy);
  for (const e of list) drawProps(g, e, cx, cy, true);
  drawAmbient(g);
  drawRain(g);
  drawSpell(g, cx, cy);
  drawRoar(g, cx, cy);
  // night modifier (and the gloom of the caves) — light holes around hero, torches, fire
  drawNight(g, cx, cy, Math.max(G.fx.night, G.fx.cave || 0, gloomAt(G.entry)));
  for (const e of list) if (e.geo.guide || e.geo.moss) drawGuide(g, e, cx, cy); // (59-guide.js)
  if (G.lightning > 0) { g.fillStyle = 'rgba(255,255,255,' + ((G.lightning / 16) * (SCREEN.flash === 'soft' ? 0.25 : 1)).toFixed(2) + ')'; g.fillRect(0, 0, W, H); }
  // interact prompt
  if (G.interactTarget && G.hero && G.hero.dead === 0 && G.state === 'play') {
    const t = G.interactTarget, x = Math.round(t.x - cx), top = G.hero.y - cy - promptLift(G.hero), y = Math.round((top < 4 ? G.hero.y - cy + G.hero.h + 5 : top) + Math.sin(G.t * 0.15) * 1.5); // (under the feet if there's no room over the head)
    const label = { sign: 'READ', anvil: 'FORGE', smith: 'SHARPEN', machine: 'SNACKS' }[t.type] || t.label || 'USE';
    const tw = textWidth('↑ ' + label, 'small') + 7; // (4 px before the text, 3 after)
    let px = Math.round(G.hero.x + G.hero.w / 2 - cx) - tw / 2;
    if (t.type === 'page') px = t.boss.face < 0 ? Math.min(px, Math.round(t.boss.x - cx) - tw - 3) : Math.max(px, Math.round(t.boss.x + t.boss.w - cx) + 3); // (clear of the printer: its light is what to watch)
    px = clamp(px, 2, W - tw - 2);
    const d = painter(g);
    d.r(px, y - 2, tw, 9, '#140c1c'); d.r(px + 1, y - 1, tw - 2, 7, '#fff8e0');
    drawText(g, '↑ ' + label, px + 4, y, '#3a2a1a');
    void x;
  }
}

/* ---------------- the Reorg Warlock's gravity spell (SPEC 7.8) ---------------- */
function drawSpell(g, cx, cy) {
  if (G.fx.spell > 0.01) { g.fillStyle = 'rgba(140,80,220,' + (0.13 * G.fx.spell).toFixed(3) + ')'; g.fillRect(0, 0, W, H); }
  const r = G.ripple;
  if (!r) return;
  const k = r.t / 40, rad = r.out ? 8 + k * 340 : 340 * (1 - k) + 6;
  g.save();
  g.globalAlpha = clamp(1 - k * 0.8, 0, 1) * 0.8;
  g.strokeStyle = r.out ? '#b07af0' : '#ffffff'; g.lineWidth = 2;
  g.beginPath(); g.arc(Math.round(r.x - cx), Math.round(r.y - cy), rad, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = '#e0c8ff'; g.lineWidth = 1;
  g.beginPath(); g.arc(Math.round(r.x - cx), Math.round(r.y - cy), Math.max(1, rad - 6), 0, Math.PI * 2); g.stroke();
  g.restore();
}

/* ---------------- boss intro cinematic ---------------- */
function drawRoar(g, cx, cy) {
  const f = G.fight, pr = f && f.boss.id === 'printer' && f.boss.state === 'wake' ? f.boss : null, I = pr ? { t: pr.st, roarAt: PRINTER_ROAR } : f && f.intro; // (the printer has no intro, only its roar)
  if (!I || I.t < I.roarAt) return;
  const b = f.boss, bx = Math.round(b.x + b.w / 2 - cx), by = Math.round(b.y + b.h * 0.35 - cy);
  g.save();
  for (let i = 0; i < 4; i++) {
    const age = I.t - I.roarAt - i * 9;
    if (age < 0 || age >= 44) continue;
    g.globalAlpha = (1 - age / 44) * 0.7;
    g.strokeStyle = i % 2 ? '#ffd0a0' : '#ffffff'; g.lineWidth = 2;
    g.beginPath(); g.arc(bx, by, 8 + age * 4.5, 0, Math.PI * 2); g.stroke();
  }
  g.restore();
}

/** Letterbox bars while the intro plays. */
function drawIntroBars(g, I) {
  const k = clamp(Math.min(I.t / 14, (I.len - I.t) / 14), 0, 1);
  const bh = Math.round(16 * k);
  if (bh <= 0) return;
  g.fillStyle = '#07050d'; g.fillRect(0, 0, W, bh); g.fillRect(0, H - bh, W, bh);
}

/** A ring that drains as time runs out (cooldowns, the spell timer). */
function drawRing(g, x, y, r, frac, color) {
  if (frac <= 0) return;
  g.save(); g.strokeStyle = color; g.lineWidth = 1;
  g.beginPath(); g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(frac, 0, 1)); g.stroke();
  g.restore();
}

/* Banners have one fixed place, the top of the screen (user 2026-12-23: "banners can just go at the top of the screen. Having
 * them change depending on player location is clunky"). The level's name card, the messages and the map's banner share this
 * spot, between the hearts and the purse, one at a time: a message waits for the card before it (tickCards). Nothing that
 * is drawn over play may move because of where the hero is. */
const BANNER = { x: 60, y: 18, w: 200 };
/** How far the hero's hat or hair rises above its box, px. */
function headroom(h) { return h.bare ? 5 : { wizard: 14, knight: 8, ranger: 8 }[h.cls] || 6; }
/** How far above the hero's box the prompt's text sits, clear of the hat. */
function promptLift(h) { return Math.max(16, headroom(h) + 10); }
/** The message box, in the banners' place. */
function drawMessageBox(g) {
  if (!G.message || bannerBusy()) return;
  const m = G.message;
  const lines = wrapText(m.text, BANNER.w - 16, 'small').slice(0, 4);
  const bh = lines.length * 8 + 8, bw = BANNER.w, bx = BANNER.x, by = BANNER.y;
  const a = Math.min(m.t / 8, (m.len - m.t) / 12);
  // see-through, so the level shows behind it while you play; the text stays solid with an outline (user request 2026-12-19)
  g.globalAlpha = clamp(a, 0, 1) * 0.45;
  panel(g, bx, by, bw, bh, '#1e1830', '#f0e0b0');
  g.globalAlpha = clamp(a, 0, 1);
  lines.forEach((ln, i) => drawText(g, ln, bx + 8, by + 5 + i * 8, '#ffffff', { outline: '#140c1c' }));
  g.globalAlpha = 1;
}

/* ---------------- HUD ---------------- */
function panel(g, x, y, w, h, fill, border) {
  const d = painter(g);
  d.r(x, y, w, h, border || '#140c1c');
  d.r(x + 1, y + 1, w - 2, h - 2, fill || '#2a2040');
  d.r(x + 1, y + 1, w - 2, 1, 'rgba(255,255,255,0.18)');
}

function renderHUD(g) {
  const h = G.hero;
  if (!h || G.scene) return;
  // hearts
  const full = Math.floor(h.hearts);
  for (let i = 0; i < h.maxHearts; i++) g.drawImage(Spr.heart[i < full ? 0 : 2].r, 5 + i * 10, 5);
  for (let i = 0; i < h.temp; i++) g.drawImage(icedHeart(), 5 + (h.maxHearts + i) * 10, 5); // (a doughnut's: 58-snacks.js)
  let y = 16;
  const under = !moveCardFor(); // (the move card lies over the rows under the hearts, in the gate room)
  if (under) {
    // coins this level + challenge (not in towns)
    if (G.run && !isTown(G.run.seg) && !G.training) { // (not in the dev harness's training room either)
      g.drawImage(Spr.coin[0].r, 5, y);
      const every = G.run.coinsTotal > 0 && G.run.coins >= G.run.coinsTotal; // (with "every coin" for its challenge, this line is all a level needs)
      drawText(g, G.run.coins + '/' + G.run.coinsTotal + (every ? ' ✓' : ''), 15, y + 1, every ? '#a0ffa0' : '#fff4b0', { outline: '#140c1c' });
      y += 10;
      const ch = G.run.seg.challenge || {};
      let txt = '', ok = null;
      if (ch.type === 'allslots') { ok = G.run.slots >= G.run.slotsTotal; txt = 'POSTED ' + (ok ? '✓' : G.run.slots + '/' + G.run.slotsTotal); }
      if (txt) { drawText(g, txt, 5, y, G.run.cleared ? '#a0ffa0' : ok === false ? '#ff9a9a' : '#d8d0ff', { outline: '#140c1c' }); y += 9; }
    }
    // class special: cooldown bar, or the knight's shield (greyed with a ring while knocked away)
    if (h.bare) { /* nothing to show yet */ } else if (h.cls === 'knight') {
      const broken = h.shieldCd > 0;
      g.drawImage(Spr.shieldIcon[broken ? 1 : 0].r, 5, y - 1);
      if (broken) drawRing(g, 9, y + 3, 6, h.shieldCd / GUARD_COOLDOWN, '#ffd060');
      drawText(g, 'C', 16, y, broken ? '#6a6478' : '#c8d0e0', { outline: '#140c1c' });
      // guard pips: full, empty, and the one refilling shown filling up from the bottom
      if (h.guard < guardMax(h) || h.blocking) for (let i = 0; i < guardMax(h); i++) {
        g.fillStyle = i < h.guard ? '#c8d0e0' : '#5a5470'; g.fillRect(24 + i * 4, y + 1, 3, 3);
        if (i === h.guard && h.guardWait === 0) { const f = Math.ceil((3 * h.guardRegen) / GUARD_REGEN_STEP); if (f > 0) { g.fillStyle = '#9aa4c0'; g.fillRect(24 + i * 4, y + 4 - f, 3, f); } }
      }
      // the shield charge (C + X) recharges like the other classes' specials
      const frac = 1 - h.chargeCd / Math.max(1, Math.round(CHARGE_CD * heroFx().spCd)), cy2 = y + 8, d = painter(g);
      d.r(5, cy2, 28, 5, '#140c1c'); d.r(6, cy2 + 1, Math.round(26 * frac), 3, frac >= 1 ? '#7af8ff' : '#4a7a9a');
      drawText(g, 'C+X', 36, cy2, frac >= 1 ? '#7af8ff' : '#6a8aa0', { outline: '#140c1c' });
    } else {
      const cd = specialCd(h.cls);
      if (cd) {
        const frac = 1 - h.spCd / cd;
        const d = painter(g);
        d.r(5, y, 28, 5, '#140c1c'); d.r(6, y + 1, Math.round(26 * frac), 3, frac >= 1 ? '#7af8ff' : '#4a7a9a');
        drawText(g, 'C', 36, y, frac >= 1 ? '#7af8ff' : '#6a8aa0', { outline: '#140c1c' });
      }
      // the rogue's thrown dagger (hold attack, let go) recharges on its own since 2026-12-22
      if (h.cls === 'rogue') {
        const tf = 1 - h.throwCd / ROGUE_THROW_CD, ty2 = y + 8, d = painter(g);
        d.r(5, ty2, 28, 5, '#140c1c'); d.r(6, ty2 + 1, Math.round(26 * tf), 3, tf >= 1 ? '#c8a0ff' : '#6a5a8a');
        drawText(g, 'HOLD X', 36, ty2, tf >= 1 ? '#c8a0ff' : '#7a6a9a', { outline: '#140c1c' });
      }
    }
  }
  // name + level
  const nm = fitText(G.heroInfo.name || 'Hero', 110, 'small');
  const lv = 'LV ' + (G.heroInfo.level || 1);
  const right = W - 5;
  drawText(g, lv, right, 5, '#fff0a0', { align: 'right', outline: '#140c1c' });
  const lvw = textWidth(lv, 'small');
  drawText(g, nm, right - lvw - 6, 5, '#ffffff', { align: 'right', outline: '#140c1c' });
  const ic = !h.bare && Spr.classIcon[h.cls];
  if (ic) g.drawImage(ic.r, right - lvw - 6 - textWidth(nm, 'small') - 13, 3);
  // modifier icons; the warlock's feather glows with a draining ring while its spell is on
  let mx = right - 8;
  const my = 14;
  const icons = under && !G.bossCard; // (a card across the screen would cut them in half)
  if (Sound.muted && icons) { const d = painter(g); d.r(mx + 1, my + 1, 2, 4, '#ffffff'); d.r(mx + 3, my, 2, 6, '#ffffff'); d.r(mx + 6, my + 1, 1, 1, '#ff6a6a'); d.r(mx + 6, my + 4, 1, 1, '#ff6a6a'); mx -= 11; }
  if (G.level && icons) {
    for (const k of MODIFIER_IDS.slice().reverse()) {
      if (!G.level.mods.has(k) || !Spr.modIcon[k]) continue;
      const on = k !== 'lowgrav' || !!G.spell;
      g.globalAlpha = on ? 1 : 0.45;
      g.drawImage(Spr.modIcon[k].r, mx, my);
      g.globalAlpha = 1;
      if (k === 'lowgrav' && G.spell) drawRing(g, mx + 4, my + 4, 6, G.spell.t / G.spell.max, '#d8b0ff');
      mx -= 11;
    }
  }

  // boss bar (and the refill after a death in the fight, SPEC 7.10)
  const b = G.fight && G.fight.boss;
  const I = G.fight && G.fight.intro;
  const bw = 200, bx = (W - bw) / 2;
  const by = H - 16; // (its name over it)
  const fill = I ? clamp((I.t - I.cardAt) / Math.max(1, I.roarAt + 24 - I.cardAt), 0, 1) : b && b.id === 'printer' && b.state === 'wake' ? clamp((b.st - PRINTER_ROAR) / 36, 0, 1) : 1; // the bar fills up during the intro
  if (b && !b.dead && b.state !== 'hidden' && !(I && I.t < I.cardAt) && !printerRising(b)) {
    const info = BOSS_INFO[b.id] || {};
    drawText(g, (info.name || '').toUpperCase(), bx, by - 8, '#ffe0e8', { outline: '#140c1c' });
    if (G.fight.seg.round && b.id !== 'ghost' && b.id !== 'printer') drawText(g, 'ROUND ' + G.fight.seg.round, bx + bw, by - 8, '#c8b8e0', { align: 'right', outline: '#140c1c' });
    const d = painter(g);
    d.r(bx - 1, by - 1, bw + 2, 7, '#140c1c'); d.r(bx, by, bw, 5, '#3a2030');
    const fw = Math.round((bw * b.hp * fill) / b.maxHp);
    d.r(bx, by, fw, 5, b.flash ? '#ffffff' : '#e83a5a'); d.r(bx, by, fw, 1, '#ff9aaa');
  } else if (G.bossRefill) {
    const R = G.bossRefill, k = clamp((R.t - 20) / 60, 0, 1);
    const frac = R.from + (1 - R.from) * k;
    drawText(g, R.name.toUpperCase(), bx, by - 8, '#ffe0e8', { outline: '#140c1c' });
    if (k > 0 && k < 1 && G.t % 8 < 4) drawText(g, 'REGAINING STRENGTH', bx + bw, by - 8, '#ff9aaa', { align: 'right', outline: '#140c1c' });
    const d = painter(g);
    d.r(bx - 1, by - 1, bw + 2, 7, '#140c1c'); d.r(bx, by, bw, 5, '#3a2030');
    const fw = Math.round(bw * frac);
    d.r(bx, by, fw, 5, k >= 1 ? '#e83a5a' : '#ff7a9a'); d.r(bx, by, fw, 1, '#ffd0d8');
  }

  // the purse (58-economy.js), the thermos and the snacks (58-snacks.js); a shop's window shows its own purse
  if (!G.shop) { if (under && !h.bare) drawPurse(g); drawKit(g); } // (the thermos from the start: Sam's, 77-scene.js)
  // level name card
  if (G.card) {
    const c = G.card;
    const slide = Math.min(1, c.t / 14, (c.len - c.t) / 14);
    const cw = BANNER.w, cx = BANNER.x, last = wrapText([c.goal, c.mods].filter(Boolean).join('  ·  '), cw - 16, 'small').slice(0, 2);
    const ch = (c.sub ? 34 : 24) + last.length * 8, cy = Math.round(BANNER.y - (BANNER.y + ch) * (1 - clamp(slide, 0, 1))); // (in from the top)
    panel(g, cx, cy, cw, ch, '#1e1830', c.color || '#f0e0b0');
    g.fillStyle = c.color || '#c8a060'; g.fillRect(cx + 1, cy + 1, 4, ch - 2);
    drawText(g, fitText(c.top || '', cw - 16, 'small'), cx + 10, cy + 4, shade(c.color || '#f0e0b0', 0.45));
    drawText(g, fitText(c.title || '', cw - 16, 'big'), cx + 10, cy + 12, '#ffffff', { font: 'big' });
    if (c.sub) drawText(g, fitText(c.sub + (c.cleared ? '  (cleared)' : ''), cw - 16, 'small'), cx + 10, cy + 23, '#fff0a0');
    last.forEach((ln, i) => drawText(g, ln, cx + 10, cy + (c.sub ? 32 : 23) + i * 8, '#b8b0d8'));
  }
  drawMessageBox(g);

  // FIGHT! when the intro hands control back
  if (G.fightBanner) {
    const fb = G.fightBanner;
    const pop = fb.t < 8 ? 1 + (8 - fb.t) * 0.12 : 1;
    const a = clamp((fb.len - fb.t) / 14, 0, 1);
    g.globalAlpha = a;
    drawText(g, 'FIGHT!', W / 2, 70, '#fff0a0', { align: 'center', font: 'big', scale: Math.max(2, Math.round(2 * pop)), outline: '#3a0a14' });
    g.globalAlpha = 1;
  }

  // boss name card
  if (G.bossCard) {
    const c = G.bossCard;
    const k = Math.min(1, c.t / 12, (c.len - c.t) / 12);
    const y0 = 16; // (under the hearts, over the rest of the readouts)
    g.fillStyle = 'rgba(10,6,20,' + (0.94 * clamp(k, 0, 1)).toFixed(2) + ')';
    g.fillRect(0, y0, W, 40);
    const off = Math.round((1 - clamp(k, 0, 1)) * 200);
    g.fillStyle = '#e83a5a'; g.fillRect(0, y0, W, 1); g.fillRect(0, y0 + 39, W, 1);
    if (c.round) drawText(g, 'INTERVIEW ROUND ' + c.round, W / 2 - off, y0 + 5, '#ff9aaa', { align: 'center' });
    else drawText(g, 'THE HUNT', W / 2 - off, y0 + 5, '#b8c8ff', { align: 'center' });
    drawText(g, c.name, W / 2 + off, y0 + 14, '#ffffff', { align: 'center', font: 'big', outline: '#3a0a14' });
    drawText(g, c.sub, W / 2 - off, y0 + 28, '#d8c8e8', { align: 'center' });
  }
}

/* ---------------- menus / overlays ---------------- */
const CONTROLS_LINES = [
  ['← → / A D', 'Move'],
  ['Z / SPACE', 'Jump (hold for higher)'],
  ['↓ / S', 'Duck: shots pass over your head'],
  ['↓ + JUMP', 'Drop down through a thin platform'],
  ['X / J', 'Attack'],
  ['↑ / ↓ + X', 'Attack up / down (in the air: bounce off foes)'],
  ['C / K', 'Class special (your evade)'],
  ['V / L', 'Drink from your thermos (stand still)'],
  ['↑ / E', 'Use: signs, anvils, vending machines'],
  ['ESC / M / T', 'Pause / mute / TV look'],
];
const CLASS_TIPS = {
  knight: 'KNIGHT: X three times for slash, sweep, chop; hold X and let go for a long stab. Hold C to raise your shield (each block uses a guard pip). Attack with the shield up to charge!',
  ranger: 'RANGER: arrows stick in a foe, and the third bursts the rest. Hold X and let go for a stagger arrow that knocks shields aside. C: flip volley: flip the way you hold, invulnerable, firing three arrows.',
  rogue: 'ROGUE: quick dagger swings; a hit lets you slip past. Backstab from behind (x2). C dashes through foes. Hold X and let go to throw a dagger (hold Up: throw it up).',
  wizard: 'WIZARD: X three times: rock staggers, ice freezes, lightning shatters it. Hold X and let go for a burning meteor. C: a gust of wind (invulnerable). Jump again in the air to rise on the wind; hold jump to glide.',
  monk: 'MONK: press X three times for a combo. Hold X until you glow: the next hit is countered, with an uppercut if you hold up. C is a dash kick, even mid-punch: invulnerable while dashing and a moment after.',
};

/** The pause screen's buttons: arrows and Enter, or a click; the page's own (mount's pauseMenu: the campaign's SAVES); in
 *  a level also back to the map (Q / Backspace). */
function pauseButtons() {
  const list = [['resume', 'RESUME (ESC)'], ['settings', 'SETTINGS']];
  for (const m of G.pauseMenu) list.push([m.id, m.label.toUpperCase()]);
  if (G.level && G.state === 'play') list.push(['map', 'TO THE MAP (Q)']);
  const w = list.length > 3 ? 72 : 90, gap = 6, x0 = Math.round((W - list.length * w - (list.length - 1) * gap) / 2);
  return list.map(([id, label], i) => ({ id, label, x: x0 + i * (w + gap), y: 142, w, h: 13 }));
}

function renderPause(g) {
  g.fillStyle = 'rgba(8,6,20,0.8)'; g.fillRect(0, 0, W, H);
  drawText(g, 'PAUSED', W / 2, 5, '#ffffff', { align: 'center', font: 'big', scale: 2, outline: '#140c1c' }); drawFound(g);
  if (G.state === 'map') {
    const lines = [['← → / A D', 'Choose a level'], ['↑ ↓', 'Follow the path where it turns'], ['ENTER / Z / X', 'Play the level'], ['ESC', 'Pause'], ['M', 'Mute'], ['T', 'TV look: light, full, off']];
    lines.forEach(([k, v], i) => { drawText(g, k, 150, 40 + i * 11, '#fff0a0', { align: 'right' }); drawText(g, v, 160, 40 + i * 11, '#d8d0ff'); });
  } else {
    CONTROLS_LINES.forEach(([k, v], i) => {
      drawText(g, k, 120, 33 + i * 8, '#fff0a0', { align: 'right' });
      drawText(g, v, 130, 33 + i * 8, '#d8d0ff');
    });
    const tip = wrapText(CLASS_TIPS[G.hero ? G.hero.cls : G.heroInfo.cls] || '', 280, 'small');
    tip.forEach((ln, i) => drawText(g, ln, W / 2, 117 + i * 8, '#7af8ff', { align: 'center' }));
  }
  const btns = pauseButtons();
  btns.forEach((b, i) => {
    const on = G.paused && i === (G.pauseSel || 0);
    panel(g, b.x, b.y, b.w, b.h, on ? '#4a3a90' : '#2a2050', on ? '#fff0a0' : '#5a5290');
    drawText(g, b.label, b.x + b.w / 2, b.y + 4, on ? '#ffffff' : '#c8c0e8', { align: 'center' });
  });
  if (G.autoPaused) drawText(g, 'CLICK THE GAME TO CONTINUE', W / 2, 160, '#ffffff', { align: 'center' });
  drawText(g, 'T  TV LOOK: ' + pct(SCREEN.tv) + (Sound.muted ? '     M  SOUND MUTED' : ''), W / 2, 168, '#a8a0c0', { align: 'center' });
}

function renderTitle(g) {
  const cx = G.t * 1.2;
  drawLayerSet(g, 'forest', cx, WORLD_H - H);
  // ground strip
  const ts = buildTileset('forest');
  const off = Math.floor(cx) % TILE;
  for (let x = -off; x < W + TILE; x += TILE) { g.drawImage(ts.top[(Math.floor((x + cx) / TILE) & 3) % 3], x, 148); g.drawImage(ts.fill[0], x, 164); }
  // hero running in place
  const cls = G.heroInfo.cls || 'knight';
  const set = buildHeroSprites(cls);
  g.drawImage(set['run' + runFrame(cx, cls)][Math.floor(G.t / 8) % 2][0], 144 - HERO_PAD, 148 - 31 - HERO_PAD);
  // a slime chasing for fun
  g.drawImage(Spr.slime[[0, 1, 0, 2][Math.floor(G.t / 8) % 4]].r, 96 + Math.sin(G.t * 0.03) * 6, 148 - 16);
  // logo
  const logo = buildLogo();
  const ly = 26 + Math.round(Math.sin(G.t * 0.05) * 2);
  g.drawImage(logo, Math.round((W - logo.width) / 2), ly);
  drawText(g, gameText('subtitle'), W / 2, ly + logo.height + 4, '#ffffff', { align: 'center', outline: '#140c1c' });
  if (G.armed) {
    if (G.t % 60 < 40) drawText(g, 'PRESS START', W / 2, 92, '#fff0a0', { align: 'center', font: 'big', outline: '#3a2008' });
    drawText(g, 'ENTER, SPACE OR CLICK', W / 2, 104, '#e0d8f8', { align: 'center', outline: '#140c1c' });
  }
  // controls hint
  g.fillStyle = 'rgba(10,8,24,0.7)'; g.fillRect(0, 166, W, 14);
  drawText(g, '←→ MOVE  Z/SPACE JUMP  ↓+JUMP DROP  X ATTACK  C SPECIAL  V DRINK  ESC PAUSE', W / 2, 170, '#d8d0ff', { align: 'center' });
}

function renderFade(g) {
  const f = G.fade;
  if (!f) return;
  const peak = f.peak != null ? f.peak : f.len / 2;
  let a;
  if (peak <= 0) a = 1 - f.t / f.len;
  else a = f.t <= peak ? f.t / peak : 1 - (f.t - peak) / Math.max(1, f.len - peak);
  g.globalAlpha = clamp(a, 0, 1);
  g.fillStyle = f.color || '#000000'; g.fillRect(0, 0, W, H);
  g.globalAlpha = 1;
}
