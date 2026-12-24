/* ==========================================================================
 * 31-layers.js — dithered skies + 3 wrapping parallax strips per biome,
 * the golden-castle layer, and ambient screen particles.
 * ======================================================================== */

const SW = 480; // strip width (wraps seamlessly)

function wrapX(x, w, fn) {
  fn(x);
  if (x + w > SW) fn(x - SW);
  if (x < 0) fn(x + SW);
}

/** A line of rolling hills: the y of its top at each x. */
function ridgeLine(rng, baseY, amp, freqs) {
  const ph = freqs.map(() => rng.range(0, Math.PI * 2));
  const amps = freqs.map((_, i) => amp / (i + 1));
  const ys = [];
  for (let x = 0; x < SW; x++) {
    let y = baseY;
    freqs.forEach((k, i) => { y -= amps[i] * Math.sin((x / SW) * Math.PI * 2 * k + ph[i]); });
    ys.push(Math.round(y));
  }
  return ys;
}
function drawRidge(d, ys, col, colHi) {
  let prevY = null;
  for (let x = 0; x < SW; x++) {
    const y = ys[x];
    d.r(x, y, 1, 200 - y, col);
    if (colHi) {
      d.r(x, y, 1, 1, colHi);
      if (prevY != null && Math.abs(prevY - y) > 1) d.r(x, Math.min(prevY, y), 1, Math.abs(prevY - y), colHi);
    }
    prevY = y;
  }
}
function ridge(d, rng, baseY, amp, col, colHi, freqs) {
  const ys = ridgeLine(rng, baseY, amp, freqs);
  drawRidge(d, ys, col, colHi);
  return ys;
}
/** Where something that would stand at y, from x0 to x1, has to stand on those hills: no higher than their lowest point
 *  under it (user report 2026-12-23: "trees floating in the title screen"; they stood at one height over hills that dip). */
function seat(ys, x0, x1, y) {
  let low = y;
  for (let x = Math.floor(x0); x <= x1; x++) low = Math.max(low, ys[((x % SW) + SW) % SW] + 1);
  return low;
}

function cloud(d, x, y, s, col, shadeCol) {
  wrapX(x, 28 * s, (cx) => {
    d.ellipse(cx + 7 * s, y, 7 * s, 4 * s, col);
    d.ellipse(cx + 15 * s, y - 2 * s, 6 * s, 5 * s, col);
    d.ellipse(cx + 21 * s, y + 1 * s, 5 * s, 3 * s, col);
    d.r(cx + 1 * s, y + 2 * s, 25 * s, 2 * s, col);
    if (shadeCol) d.r(cx + 3 * s, y + 3 * s, 21 * s, 1, shadeCol);
  });
}

function pine(d, x, baseY, h, col, colD, snowCol) {
  const w = Math.round(h * 0.42);
  wrapX(x - w, w * 2, (lx) => {
    const xx = lx + w;
    d.r(xx - 1, baseY - 4, 3, 5, '#4a3020');
    for (let i = 0; i < 3; i++) {
      const ty = baseY - 3 - i * (h / 3.4), tw = w - i * (w / 3.6), th = h / 2.1;
      d.tri(xx - tw, ty, xx, ty - th, xx + tw, ty, i % 2 ? colD : col);
      if (snowCol) d.tri(xx - tw / 3, ty - th * 0.66, xx, ty - th, xx + tw / 3, ty - th * 0.66, snowCol);
    }
  });
}

function roundTree(d, x, baseY, r, col, colD, colL, trunk) {
  wrapX(x - r - 2, r * 2 + 4, (lx) => {
    const xx = lx + r + 2;
    d.r(xx - 1, baseY - r, 3, r + 1, trunk || '#5a3a20');
    d.disk(xx, Math.round(baseY - r * 1.6), r, colD);
    d.disk(xx - 1, Math.round(baseY - r * 1.7), r - 1, col);
    if (colL) d.disk(Math.round(xx - r / 3), Math.round(baseY - r * 2), Math.max(1, Math.round(r / 3)), colL);
  });
}

const LAYERS = {};
function buildLayers(biome) {
  if (LAYERS[biome]) return LAYERS[biome];
  const B = BIOMES[biome] || BIOMES.forest;
  const rng = makeRng(hashStr('layers-' + biome));
  const sky = ditherGradient(W, H, B.sky);
  const far = makeCanvas(SW, 200), mid = makeCanvas(SW, 200), near = makeCanvas(SW, 200);
  const fd = painter(ctx2d(far)), md = painter(ctx2d(mid)), nd = painter(ctx2d(near));
  const sd = painter(ctx2d(sky));
  if (B.sun) { sd.disk(250, 34, 13, mix(B.sun, B.sky[1][1], 0.55)); sd.disk(250, 34, 10, B.sun); }

  if (biome === 'forest') {
    for (let i = 0; i < 5; i++) cloud(fd, rng.int(0, SW), rng.int(16, 50), rng.int(1, 2), '#ffffff', '#d8ecf8');
    ridge(fd, rng, 100, 16, '#8ab8d8', '#b4d8f0', [2, 3, 7]);
    ridge(fd, rng, 116, 10, '#6aa0c8', null, [3, 5]);
    const hills = ridge(md, rng, 128, 8, '#3a8a5a', '#5aaa6a', [2, 5]);
    for (let x = 6; x < SW; x += rng.int(18, 34)) roundTree(md, x, seat(hills, x - 1, x + 1, 130 + rng.int(-4, 4)), rng.int(7, 11), '#3a9a5a', '#2a7a4a', '#5aba6a');
    const pines = [];
    for (let x = 0; x < SW; x += rng.int(26, 50)) pines.push([x, 162 + rng.int(-6, 6), rng.int(34, 50)]);
    const front = ridgeLine(rng, 160, 4, [4, 9]); // (the pines stand behind it)
    for (const [x, y, h] of pines) pine(nd, x, seat(front, x - 2, x + 2, y), h, '#1e6a3e', '#175832');
    drawRidge(nd, front, '#1e6a3e', '#2e8a4a');
  } else if (biome === 'caves') {
    for (let x = 0; x < SW; x += rng.int(10, 24)) { const h = rng.int(10, 40); wrapX(x - 6, 12, (xx) => fd.tri(xx, -1, xx + 6, h, xx + 12, -1, '#241a36')); }
    ridge(fd, rng, 120, 14, '#241a36', '#2e2244', [3, 6]);
    for (let i = 0; i < 40; i++) fd.r(rng.int(0, SW), rng.int(20, 120), 1, 1, rng.chance(0.5) ? '#6a5a9a' : '#4a6a9a');
    for (let x = 0; x < SW; x += rng.int(30, 60)) { const h = rng.int(16, 60); wrapX(x - 10, 20, (xx) => md.tri(xx, -1, xx + 10, h, xx + 20, -1, '#2e2448')); }
    for (let x = 10; x < SW; x += rng.int(36, 70)) {
      const w = rng.int(10, 18), top = rng.int(70, 110);
      const cc = rng.chance(0.5) ? '#5af0f8' : '#f07af0';
      wrapX(x, w, (xx) => {
        md.r(xx, top, w, 200 - top, '#2e2448'); md.tri(xx, top, xx + w / 2, top - 14, xx + w, top, '#2e2448'); md.r(xx + 2, top, 2, 200 - top, '#3a2e58');
        md.r(xx + w / 2 - 1, top + 20, 3, 5, cc); md.r(xx + w / 2, top + 19, 1, 1, '#ffffff');
      });
    }
    const floor = ridge(nd, rng, 158, 6, '#1a1428', '#2a2040', [5, 11]);
    for (let x = 0; x < SW; x += rng.int(40, 80)) { const h = rng.int(20, 50), b = seat(floor, x - 8, x + 8, 160); wrapX(x - 8, 16, (xx) => nd.tri(xx, b, xx + 8, 160 - h, xx + 16, b, '#1a1428')); }
  } else if (biome === 'desert') {
    for (let i = 0; i < 3; i++) cloud(fd, rng.int(0, SW), rng.int(16, 40), 1, '#fff8e8', null);
    const dunes = ridge(fd, rng, 112, 8, '#e8c890', '#f8e0b0', [2, 3]);
    for (let i = 0; i < 3; i++) {
      const x = rng.int(0, SW), s = rng.int(18, 30), b = seat(dunes, x, x + s * 2, 112);
      wrapX(x, s * 2, (xx) => { fd.tri(xx, b, xx + s, b - s, xx + s * 2, b, '#d8b070'); fd.tri(xx + s, b - s, xx + s * 2, b, xx + s * 1.4, b, '#b89050'); });
    }
    for (let x = 0; x < SW; x += rng.int(60, 110)) {
      const w = rng.int(30, 60), top = rng.int(84, 104);
      wrapX(x - 3, w + 6, (lx) => {
        const xx = lx + 3;
        md.r(xx, top, w, 200 - top, '#c87a4a'); md.r(xx - 3, top + 6, w + 6, 200 - top, '#c87a4a');
        md.r(xx, top, w, 2, '#e89a62'); md.r(xx + w - 4, top + 2, 4, 200 - top, '#a85a3a');
        for (let y = top + 10; y < 160; y += 9) md.r(xx - 3, y, w + 6, 1, '#b86a42');
      });
    }
    const sand = ridge(nd, rng, 154, 7, '#e0b468', '#f0cc88', [3, 7]);
    for (let x = 20; x < SW; x += rng.int(50, 90)) {
      const h = rng.int(16, 26), b = seat(sand, x, x + 4, 156);
      wrapX(x - 6, 18, (lx) => {
        const xx = lx + 6;
        nd.r(xx, b - h, 5, h, '#3a8a4a'); nd.r(xx, b - h, 2, h, '#5aaa5a');
        nd.r(xx - 5, b - h + 9, 5, 3, '#3a8a4a'); nd.r(xx - 5, b - h + 3, 3, 7, '#3a8a4a');
        nd.r(xx + 5, b - h + 12, 5, 3, '#3a8a4a'); nd.r(xx + 7, b - h + 6, 3, 7, '#3a8a4a');
      });
    }
  } else if (biome === 'snow') {
    for (let i = 0; i < 4; i++) cloud(fd, rng.int(0, SW), rng.int(14, 44), rng.int(1, 2), '#ffffff', '#e0ecf8');
    for (let x = 0; x < SW; x += rng.int(40, 70)) {
      const h = rng.int(50, 90) + 6, w = rng.int(40, 60), b = 136; // (the hills before them dip to 134)
      wrapX(x, w * 2, (xx) => {
        fd.tri(xx, b, xx + w, b - h, xx + w * 2, b, '#8aa8d0');
        fd.tri(xx + w, b - h, xx + w * 2, b, xx + w * 1.3, b, '#6a88b8');
        fd.tri(xx + w * 0.62, b - h * 0.62, xx + w, b - h, xx + w * 1.32, b - h * 0.64, '#ffffff');
      });
    }
    ridge(fd, rng, 130, 4, '#8aa8d0', null, [3]);
    const slope = ridge(md, rng, 140, 6, '#d8e8f8', '#ffffff', [2, 5]);
    for (let x = 0; x < SW; x += rng.int(12, 22)) pine(md, x, seat(slope, x - 2, x + 2, 143 + rng.int(-3, 3)), rng.int(20, 30), '#2e5a6a', '#244a5a', '#f4f8ff');
    const drift = ridge(nd, rng, 162, 5, '#f4f8ff', '#ffffff', [3, 8]);
    for (let x = 0; x < SW; x += rng.int(40, 80)) pine(nd, x, seat(drift, x - 2, x + 2, 166), rng.int(38, 52), '#1e4a5a', '#163a48', '#e8f0ff');
  } else if (biome === 'swamp') {
    const bank = ridge(fd, rng, 118, 6, '#6a8a6e', null, [2, 4]);
    for (let x = 0; x < SW; x += rng.int(30, 60)) {
      const h = rng.int(40, 70), b = seat(bank, x, x + 2, 120);
      wrapX(x - 14, 28, (lx) => {
        const xx = lx + 14;
        fd.r(xx, b - h, 3, h, '#5a7a5e'); fd.line(xx + 1, b - h + 10, xx - 10, b - h, '#5a7a5e');
        fd.line(xx + 1, b - h + 18, xx + 12, b - h + 6, '#5a7a5e'); fd.line(xx - 10, b - h, xx - 14, b - h + 4, '#5a7a5e');
      });
    }
    const mud = ridge(md, rng, 136, 6, '#2e4a32', '#3e5e3e', [3, 7]);
    for (let x = 0; x < SW; x += rng.int(40, 70)) {
      const r = rng.int(12, 18), b = seat(mud, x - 2, x + 2, 136);
      const moss = []; for (let k = -r + 2; k < r; k += 4) moss.push([k, rng.int(6, 14)]);
      wrapX(x - r - 8, r * 2 + 16, (lx) => {
        const xx = lx + r + 8;
        md.r(xx - 2, b - r * 2, 4, r * 2, '#3a2e22'); md.line(xx - 2, b - 4, xx - 8, b + 4, '#3a2e22'); md.line(xx + 2, b - 4, xx + 8, b + 4, '#3a2e22');
        md.ellipse(xx, b - r * 2 - 4, r, Math.round(r * 0.6), '#2e4a32'); md.ellipse(xx - 2, b - r * 2 - 6, r - 3, Math.round(r * 0.45), '#3e6a3e');
        for (const [k, len] of moss) md.r(xx + k, b - r * 2, 1, len, '#6a8a4a');
      });
    }
    ridge(nd, rng, 160, 3, '#1e3222', null, [6]);
    for (let x = 0; x < SW; x += rng.int(6, 14)) { const h = rng.int(10, 22); nd.r(x, 160 - h, 1, h, '#2e4a2a'); if (rng.chance(0.4)) nd.r(x - 1, 160 - h, 3, 4, '#5a3a22'); }
  } else if (biome === 'sky') {
    for (let i = 0; i < 7; i++) cloud(fd, rng.int(0, SW), rng.int(20, 110), rng.int(1, 2), '#ffffff', '#d0e4f8');
    for (let i = 0; i < 4; i++) {
      const x = rng.int(0, SW), y = rng.int(60, 100), w = rng.int(20, 34);
      wrapX(x, w, (xx) => { fd.r(xx, y, w, 4, '#7ab87a'); fd.tri(xx, y + 4, xx + w / 2, y + w * 0.7, xx + w, y + 4, '#a89a8a'); });
    }
    for (let i = 0; i < 5; i++) cloud(md, rng.int(0, SW), rng.int(124, 150), 3, '#ffffff', '#e0ecfa');
    md.r(0, 152, SW, 48, '#ffffff');
    for (let i = 0; i < 3; i++) {
      const x = rng.int(0, SW), y = rng.int(70, 110), w = rng.int(36, 56);
      wrapX(x, w, (xx) => {
        nd.r(xx, y, w, 5, '#5ac85a'); nd.r(xx, y, w, 1, '#a0f080');
        nd.tri(xx, y + 5, xx + w / 2, y + w * 0.8, xx + w, y + 5, '#b09880');
        nd.r(xx + Math.round(w / 2) - 1, y + 5, 2, 40, '#c8e8ff');
      });
      roundTree(nd, x + Math.round(w / 3), y, 5, '#3aa84a', '#2a884a', null);
    }
    for (let i = 0; i < 6; i++) cloud(nd, rng.int(0, SW), rng.int(162, 176), 3, '#f4f8ff', null);
  } else if (biome === 'hell') {
    // far: the cavern ceiling, a row of cubicles in the red haze, distant ember specks
    for (let x = 0; x < SW; x += rng.int(10, 22)) { const h = rng.int(12, 44); wrapX(x - 6, 12, (xx) => fd.tri(xx, -1, xx + 6, h, xx + 12, -1, '#2a0c12')); }
    const rock = ridge(fd, rng, 126, 10, '#2e0e12', '#4a1816', [3, 6]);
    for (let x = 0; x < SW; x += rng.int(14, 22)) {
      const w = rng.int(10, 16), h = rng.int(8, 12), b = seat(rock, x, x + w - 1, 128);
      wrapX(x, w, (xx) => { fd.r(xx, 118 - h, w, b - 118 + h, '#3a141a'); fd.r(xx, 118 - h, w, 1, '#5a2626'); fd.r(xx + w - 1, 118 - h, 1, h, '#2a0c12'); });
    }
    for (let i = 0; i < 36; i++) fd.r(rng.int(0, SW), rng.int(30, 110), 1, 1, rng.chance(0.5) ? '#c8401a' : '#7a2a1a');
    // mid: fluorescent tubes hanging from the rock, filing cabinets and cubicle walls
    for (let x = 12; x < SW; x += rng.int(50, 80)) {
      const y = rng.int(26, 46), lit = rng.chance(0.75);
      wrapX(x - 9, 20, (lx) => {
        const xx = lx + 9;
        md.r(xx - 6, 0, 1, y, '#3a1a20'); md.r(xx + 6, 0, 1, y, '#3a1a20');
        md.r(xx - 9, y, 19, 3, '#4a4a56');
        md.r(xx - 8, y + 3, 17, 1, lit ? '#e8f4d0' : '#7a7a70');
        if (lit) md.r(xx - 7, y + 4, 15, 1, '#a8b890');
      });
    }
    for (let x = 0; x < SW; x += rng.int(28, 52)) {
      if (rng.chance(0.5)) { // a stack of filing cabinets
        const n = rng.int(2, 4), top = 148 - n * 14;
        wrapX(x, 14, (xx) => {
          for (let i = 0; i < n; i++) {
            const y = top + i * 14;
            md.r(xx, y, 14, 14, '#4e4e5c'); md.r(xx, y, 2, 14, '#6a6a78'); md.r(xx, y + 13, 14, 1, '#2e2e3a');
            md.r(xx + 2, y + 6, 12, 1, '#363644'); md.r(xx + 6, y + 3, 3, 1, '#8a8a98'); md.r(xx + 6, y + 9, 3, 1, '#8a8a98');
          }
          md.r(xx, top + n * 14, 14, 60, '#4e4e5c');
        });
      } else { // a cubicle wall, fabric panels with a metal cap
        const w = rng.int(30, 46), top = rng.int(120, 130);
        wrapX(x, w, (xx) => {
          md.r(xx, top, w, 200 - top, '#5a3440'); md.r(xx, top, w, 2, '#8a6a74');
          for (let k = 12; k < w; k += 14) md.r(xx + k, top + 2, 1, 200 - top, '#42242e');
          md.r(xx + 4, top + 8, 6, 8, '#d8d0b8'); md.r(xx + 5, top + 10, 4, 1, '#8a8070'); md.r(xx + 5, top + 12, 3, 1, '#8a8070'); // a sticky note
        });
      }
    }
    // near: the lava river of unread applications, with rock spires
    nd.r(0, 150, SW, 50, '#b8381a');
    for (let x = 0; x < SW; x += 2) { const y = 150 + Math.round(Math.sin(x * 0.07) * 1.5); nd.r(x, y - 1, 2, 2, '#f07a22'); }
    for (let i = 0; i < 30; i++) nd.r(rng.int(0, SW), rng.int(154, 190), rng.int(2, 6), 1, rng.chance(0.5) ? '#ffb040' : '#d8501a');
    for (let x = 6; x < SW; x += rng.int(24, 44)) { // floating applications
      const y = rng.int(150, 156);
      wrapX(x, 7, (xx) => { nd.r(xx, y, 7, 4, '#f0ece0'); nd.r(xx + 1, y + 1, 5, 1, '#a8a090'); nd.r(xx + 1, y + 2, 3, 1, '#a8a090'); nd.r(xx, y + 3, 7, 1, '#d8a080'); });
    }
    for (let x = 0; x < SW; x += rng.int(50, 90)) { const h = rng.int(18, 40), w = rng.int(8, 14); wrapX(x - w, w * 2, (xx) => { nd.tri(xx, 162, xx + w, 162 - h, xx + w * 2, 162, '#3a1614'); nd.tri(xx + w - 2, 162 - h * 0.85, xx + w, 162 - h, xx + w + 3, 162, '#5a2a20'); nd.r(xx + 2, 160, w * 2 - 4, 40, '#3a1614'); }); }
  } else if (biome === 'autumn') {
    ridge(fd, rng, 112, 12, '#7a5a8a', '#9a7aa8', [2, 4]);
    ridge(fd, rng, 124, 6, '#6a4a7a', null, [3, 6]);
    for (let x = 10; x < SW; x += rng.int(80, 130)) {
      const n = rng.int(3, 5), lastH = rng.int(18, 30), broken = rng.chance(0.6);
      wrapX(x - 2, n * 16 + 4, (lx) => {
        const xx = lx + 2, b = 140;
        for (let i = 0; i < n; i++) {
          const cx = xx + i * 16, h = i === n - 1 && broken ? lastH : 50;
          md.r(cx, b - h, 8, h + 10, '#a08a7a'); md.r(cx, b - h, 2, h + 10, '#c0aa9a'); md.r(cx + 6, b - h, 2, h + 10, '#806a5a'); // (on down behind the hills)
          md.r(cx - 2, b - h - 3, 12, 3, '#b09a8a');
        }
        const lw = (broken ? n - 1 : n) * 16 - 4;
        md.r(xx - 2, b - 56, lw, 5, '#b09a8a'); md.r(xx - 2, b - 51, lw, 1, '#806a5a');
      });
    }
    ridge(md, rng, 142, 4, '#6a4a3a', '#8a5a3a', [4, 9]);
    for (let x = 0; x < SW; x += rng.int(30, 54)) {
      const col = rng.pick([['#e86a2a', '#b84a1a', '#ffa040'], ['#d84a2a', '#a83018', '#f07a4a'], ['#f0a030', '#c07a1a', '#ffd060']]);
      roundTree(nd, x, 168, rng.int(10, 14), col[0], col[1], col[2], '#4a2a1a');
    }
  }
  LAYERS[biome] = { sky, far, mid, near };
  return LAYERS[biome];
}

let CASTLE_LAYER = null;
function buildCastleLayer() {
  if (CASTLE_LAYER) return CASTLE_LAYER;
  const c = makeCanvas(SW, 200), d = painter(ctx2d(c));
  const gold = '#f0c040', goldD = '#c08a20', goldL = '#fff0a0';
  const tower = (x, top, w) => {
    d.r(x, top, w, 160 - top, gold); d.r(x, top, 2, 160 - top, goldL); d.r(x + w - 3, top, 3, 160 - top, goldD);
    for (let i = 0; i < w; i += 4) d.r(x + i, top - 4, 2, 4, gold);
    d.tri(x - 2, top - 4, x + w / 2, top - w * 1.2, x + w + 2, top - 4, '#d84a5a');
    d.r(x + w / 2, top - w * 1.2 - 8, 1, 8, '#6a4422'); d.r(x + w / 2 + 1, top - w * 1.2 - 8, 6, 4, '#e03a3a');
    for (let y = top + 10; y < 150; y += 16) d.r(x + w / 2 - 2, y, 4, 6, '#6a3a10');
  };
  for (let k = 0; k < 2; k++) {
    const ox = k * 240;
    d.r(ox + 30, 90, 180, 70, gold); d.r(ox + 30, 90, 180, 2, goldL);
    for (let i = 0; i < 180; i += 8) d.r(ox + 30 + i, 84, 5, 6, gold);
    tower(ox + 20, 60, 22); tower(ox + 196, 60, 22); tower(ox + 100, 30, 30);
    d.r(ox + 105, 122, 20, 38, '#6a3a10'); d.disk(ox + 115, 122, 10, '#6a3a10');
  }
  CASTLE_LAYER = c;
  return c;
}

/** Ambient particles per biome (screen-space, cheap). */
function spawnAmbient(list, biome, t) {
  const B = BIOMES[biome];
  if (!B || list.length > 70) return;
  const k = B.ambient, R = Math.random;
  if (k === 'snow' && t % 3 === 0) list.push({ x: R() * (W + 40) - 20, y: -4, vx: -0.2 + R() * 0.2, vy: 0.4 + R() * 0.5, life: 500, c: '#ffffff', s: R() < 0.3 ? 2 : 1, wob: R() * 6 });
  else if (k === 'leaves' && t % 14 === 0) list.push({ x: R() * W + 40, y: -4, vx: -0.4 - R() * 0.3, vy: 0.4 + R() * 0.3, life: 500, c: R() < 0.5 ? '#e86a2a' : '#f0a030', s: 2, wob: R() * 6 });
  else if (k === 'fireflies' && t % 20 === 0) list.push({ x: R() * W, y: 60 + R() * 100, vx: 0, vy: 0, life: 240, c: '#e8f870', s: 1, wob: R() * 6, glow: true });
  else if (k === 'pollen' && t % 24 === 0) list.push({ x: R() * W, y: 40 + R() * 100, vx: 0.15, vy: -0.05, life: 300, c: '#fff8c0', s: 1, wob: R() * 6 });
  else if (k === 'dust' && t % 18 === 0) list.push({ x: R() * W, y: R() * 140, vx: 0.05, vy: 0.08, life: 300, c: '#8a7ab8', s: 1, wob: R() * 6 });
  else if (k === 'sand' && t % 6 === 0) list.push({ x: W + 4, y: 60 + R() * 110, vx: -1.5 - R(), vy: 0.1, life: 260, c: '#f8e0a8', s: 1, wob: 0 });
  else if (k === 'embers' && t % 9 === 0) list.push({ x: R() * W, y: H + 2, vx: (R() - 0.5) * 0.3, vy: -0.35 - R() * 0.45, life: 320, c: R() < 0.5 ? '#ff7a2a' : '#ffc050', s: 1, wob: R() * 6, glow: true });
  else if (k === 'wind' && t % 30 === 0) list.push({ x: W + 10, y: 20 + R() * 120, vx: -2.5, vy: 0, life: 200, c: '#ffffff', s: 1, streak: 10, wob: 0 });
}
