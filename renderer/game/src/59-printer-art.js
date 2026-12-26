/* ==========================================================================
 * 59-printer-art.js — how the printer looks (what it does: 59-printer.js). Looks only: nothing here changes a hit, a reach
 * or a time, and every pose is read from the state the fight is already in.
 *
 * An office machine of the late nineties that gets up. Asleep it is only a printer. Awake, its lid is a jaw hinged at the
 * back, its status light is an eye, the paper feeder behind it stands up like hackles, its cable is a tail with the plug on
 * the end (it was never plugged in), and it walks on its casters.
 *
 * Drawn facing right, in the box's own pixels (0 to 33 across, 0 to 31 down, the floor under 31), and mirrored as a whole.
 * Two cached pieces, the jaw (printerTop) and the body on its legs (printerBase); the eye, page, drawer and tail move too
 * freely for that and are drawn every frame.
 *
 * What a player has to read, at a glance:
 *   the plug    out of the wall, and the light on all the same: the sign that a thing here is about to change (user 2026-12-26)
 *   the eye     green safe, amber about to print or slide, red jammed or waking
 *   the jaw     wide open with the fuser glowing: a hit counts in full. Gritted teeth: it bounces off
 *   the paper   a sheet peeks out low or high just before it is fired from there
 *   the stance  sat back on the floor: the drawer comes next
 * ======================================================================== */

const PAL_PRN = {
  o: '#140c1c', H: '#f8f0da', L: '#e2d7ba', B: '#c8bb99', b: '#b6a885', S: '#978a6c', D: '#665b49', // the beige case, yellowed
  g5: '#bab6cc', g4: '#918da6', g3: '#726e88', g2: '#565268', g1: '#3c384e',                       // the lid and the metal
  maw: '#2a0c14', throat: '#5e1a22', tooth: '#fff8e6', w: '#ffffff', p: '#cdc9de', ink: '#9a94a8',
};
const PRN_X = 18, PRN_Y = 34, PRN_W = 72, PRN_H = 66; // the box's corner inside a sprite, and the sprite's size
const PRN_SPR = {};
/** A cached piece: r as drawn, fr all white for a hit (made the first time it's needed). */
function prnSpr(key, draw) {
  if (PRN_SPR[key]) return PRN_SPR[key];
  const c = makeCanvas(PRN_W, PRN_H); let flash = null;
  draw(painter(ctx2d(c))); outlineCanvas(c, PAL_PRN.o);
  return (PRN_SPR[key] = { r: c, get fr() { return flash || (flash = silhouette(c, '#ffffff')); } });
}
/** Every pose of the fight, drawn ahead of time while it sleeps, one a frame, so nothing stutters as it gets up. */
let prnToDo = null;
function printerWarm(b) {
  if (!prnToDo) {
    prnToDo = new Map();
    for (const hp of [b.maxHp, 1]) for (const [state, n] of [['wake', PRINTER_WAKE + 2], ['paw', PRINTER_PAW + 1], ['walk', 40], ['sheetWind', 60], ['sheet', 120], ['drawerWind', 60], ['drawer', 40], ['jamWind', 80], ['jam', 100], ['choke', 142], ['rest', 60]]) for (const t0 of [0, 5]) {
      const q = { state, hp, maxHp: b.maxHp, tugs: 3, phase: 'open', jaw: 0 };
      for (q.st = 0; q.st < n; q.st++) { const o = printerLook(q, q.st + t0), teeth = o.rise > 3 ? 2 : 1; prnToDo.set(['top', o.rise, o.crest, 1, o.hurt].join(), () => printerTop(o.rise, o.crest, 1, o.hurt)); prnToDo.set(['base', o.legs, o.my, teeth, 1, o.hurt].join(), () => printerBase(o.legs, o.my, teeth, 1, o.hurt)); }
    }
    prnToDo.set('copies', copiesSprite); prnToDo.set('wreck0', () => wreckSprite(0));
  }
  for (const [key, make] of prnToDo) { prnToDo.delete(key); if (!PRN_SPR[key]) { make(); break; } }
}
/** How far up the jaw is at x, when its front is `rise` px up: it hinges at the back. */
function jawAt(x, rise) { return -Math.round((Math.max(0, x - 4) * rise) / 29); }

/** The jaw: the lid, the eye's hump, the feeder behind it, and the mouth under it. crest: 0 folded, 1 up, 2 bristling. */
function printerTop(rise, crest, awake, hurt) {
  return prnSpr(['top', rise, crest, awake, hurt].join(), (d) => {
    const P = PAL_PRN, X = PRN_X, Y = PRN_Y, R = (x, y, w, h, c) => d.r(X + x, Y + y, w, h, c);
    // the feeder: a rack leaning back, and the sheets in it
    const sheets = [[8, 0.75, P.p], [10, 0.5, P.w], [9, 0.24, P.p]].slice(0, crest ? 3 : 2), fan = [0.5, 0.85, 1.35][crest];
    sheets.forEach(([n, lean, c], i) => { for (let q = 0; q < n + crest; q++) { const k = hurt && i === 1 && q > n - 3; if (!k) R(2 + i * 2 - Math.round(q * lean * fan), -q, 2, 1, q === n + crest - 1 && c === P.w ? P.p : c); } });
    for (let q = 0; q < 6; q++) R(-1 - Math.round(q * 0.8 * fan), 1 - q, 3, 1, q % 2 ? P.g2 : P.g3);
    // the mouth, then the teeth in the upper jaw
    for (let x = 4; x < 32; x++) { const top = 5 + jawAt(x, rise); R(x, top, 1, 9 - top, x < 11 && rise > 3 ? P.throat : P.maw); }
    if (awake) for (let x = 13; x < 32; x += 4) { const t = 6 + jawAt(x, rise); R(x, t, 2, rise > 3 ? 2 : 1, P.tooth); if (rise > 3) R(x, t + 2, 1, 1, P.p); }
    // the lid, a column at a time
    for (let x = 0; x < 34; x++) {
      const t = jawAt(x, rise), end = x === 33 || x === 0 ? 1 : 0, front = x > 29;
      R(x, t + end, 1, 1, P.g5); R(x, t + 1 + end, 1, 1, front ? P.g5 : P.g4); R(x, t + 2, 1, 2, front ? P.g4 : P.g3); R(x, t + 4, 1, 1, P.g2); if (!end) R(x, t + 5, 1, 1, P.g1);
      if (x > 20 && x < 29) R(x, t + 3, 1, 1, P.g2); // (the seam of the scanner)
    }
    // the hump its light sits in; awake it has a brow, and the brow frowns
    const e = jawAt(14, rise);
    R(9, e - 1, 10, 2, P.g3); R(10, e - 3, 9, 2, P.g3); R(11, e - 4, 7, 1, P.g4); R(9, e - 1, 1, 1, P.g4); R(18, e - 2, 1, 2, P.g2);
    R(12, e - 3, 5, 3, P.o);
    if (awake) { R(9, e - 5, 4, 2, P.g5); R(12, e - 4, 4, 1, P.g5); R(15, e - 3, 4, 1, P.g5); R(10, e - 3, 2, 1, P.g4); }
    if (hurt) { // dented, and a corner gone
      const t = jawAt(31, rise); d.g.clearRect(X + 31, Y + t, 3, 2); d.g.clearRect(X + 33, Y + t, 1, 3);
      const c = jawAt(24, rise); R(23, c + 1, 1, 2, P.o); R(24, c + 2, 1, 2, P.o); R(25, c + 3, 2, 1, P.o);
    }
  });
}

/** One of its legs, from the case at `top` down to a caster on the floor: dx ahead of the hip, `lift` off the ground. */
function printerLeg(R, x, top, dx, lift, far) {
  const P = PAL_PRN, foot = 28 - lift;
  for (let y = top; y < foot; y++) { const k = (y - top) / Math.max(1, foot - top), xx = x + Math.round(dx * k); R(xx, y, 3, 1, far ? P.g1 : P.g2); if (!far) R(xx, y, 1, 1, P.g4); }
  R(x + dx - 2, foot, 7, 3, far ? P.g1 : P.g2); R(x + dx - 1, foot, 5, 1, far ? P.g2 : P.g4); if (!far) R(x + dx, foot + 1, 2, 1, P.g5);
}
const PRN_STEP = [[4, 0], [1, 0], [-3, 0], [1, 2]]; // a foot over the walk: ahead, under it, behind, lifted through

/** The body on its legs. my: how far it is sunk; teeth: 0 none, 1 gritted, 2 long. */
function printerBase(legs, my, teeth, awake, hurt) {
  return prnSpr(['base', legs, my, teeth, awake, hurt].join(), (d) => {
    const P = PAL_PRN, R = (x, y, w, h, c) => d.r(PRN_X + x, PRN_Y + y, w, h, c), M = (x, y, w, h, c) => R(x, y + my, w, h, c);
    if (legs === 'sit') { R(3, 29, 6, 2, P.g1); R(24, 29, 6, 2, P.g1); }
    else if (legs === 'splay') { R(-5, 28, 7, 3, P.g2); R(-4, 28, 4, 1, P.g4); R(32, 28, 7, 3, P.g2); R(34, 28, 4, 1, P.g4); R(0, 26, 3, 3, P.g2); R(31, 26, 3, 3, P.g2); }
    else {
      const w = legs[0] === 'w' ? +legs[1] : -1, a = w < 0 ? [0, 0] : PRN_STEP[w], b = w < 0 ? [0, 0] : PRN_STEP[(w + 2) % 4];
      printerLeg(R, 9, my + 25, b[0], b[1], true); printerLeg(R, 20, my + 25, a[0], a[1], true);
      printerLeg(R, 4, my + 25, a[0], a[1]); printerLeg(R, 25, my + 25, b[0], b[1]);
    }
    // the case: a lit lip along the lower jaw, the front lighter, the back in shade
    M(1, 8, 31, 18, P.B); M(1, 8, 32, 1, P.H); M(1, 9, 32, 2, P.L); M(1, 11, 2, 14, P.S); M(28, 11, 4, 4, P.L); M(27, 11, 1, 4, P.S); M(3, 14, 29, 1, P.S);
    M(1, 15, 31, 1, P.D); M(3, 16, 25, 9, P.b); M(3, 16, 25, 1, P.B); M(3, 23, 25, 2, P.S); M(1, 25, 31, 1, P.D); M(28, 16, 4, 9, '#1c1426');
    // vents, the little panel, the drawer's label
    M(5, 11, 6, 1, P.D); M(5, 13, 6, 1, P.D);
    M(13, 11, 7, 3, '#22303a'); if (awake) { M(14, 12, 2, 1, '#d8e8f0'); M(17, 12, 2, 1, '#d8e8f0'); } else { M(14, 11, 4, 1, '#7ab0c0'); M(14, 13, 3, 1, '#7ab0c0'); }
    M(22, 11, 1, 1, P.D); M(24, 11, 1, 1, P.D); M(22, 13, 1, 1, P.D); M(24, 13, 1, 1, '#c8483a');
    M(15, 18, 9, 4, P.H); M(16, 19, 6, 1, P.ink); M(16, 20, 4, 1, P.p);
    if (!awake) { M(5, 17, 6, 6, '#f2dc62'); M(5, 17, 6, 1, '#d8bc40'); M(6, 19, 4, 1, '#96822e'); M(6, 21, 3, 1, '#96822e'); } // somebody's note, gone once it moves
    if (awake) { M(6, 18, 1, 5, P.S); M(8, 18, 1, 5, P.S); M(10, 18, 1, 5, P.S); } // ribs, where the note was
    if (teeth) for (let x = 15; x < 32; x += 4) { M(x, 7, 2, 1, P.tooth); if (teeth > 1) { M(x, 6, 2, 1, P.tooth); M(x + 1, 5, 1, 1, P.p); } }
    if (hurt) { // the case split, its insides hanging out
      M(4, 10, 8, 5, P.maw); M(5, 9, 5, 1, P.maw); M(4, 14, 8, 1, '#b0401e'); M(6, 13, 4, 1, '#ff8a2a'); M(5, 10, 1, 4, '#d04a3a'); M(8, 10, 1, 3, '#5a8ad0'); M(10, 11, 1, 4, '#e0b040'); M(12, 11, 1, 3, P.H);
      for (const [x, y] of [[24, 9], [23, 10], [23, 11], [22, 12], [21, 13], [21, 14], [22, 15], [22, 16], [23, 17], [24, 18], [24, 19]]) M(x, y, 1, 1, P.o);
      M(25, 9, 1, 2, P.H); M(13, 21, 6, 2, P.S); M(14, 21, 4, 1, P.D); M(3, 24, 9, 1, P.D);
    }
  });
}

/** Its pose, from the state of the fight. Everything here is for the eye only. */
function printerLook(b, t) {
  const st = b.st, asleep = printerAsleep(b), hurt = printerAngry(b) && !asleep ? 1 : 0;
  const o = { legs: 'stand', my: 0, rise: 0, crest: 1, lean: 0, jig: 0, tail: 1, wag: 0.09, out: 4, crumple: false, poke: 0, low: 0, high: 0, glow: false, eye: '#ffc040', lid: 0, awake: asleep ? 0 : 1, hurt };
  switch (b.state) {
    case 'sleep': case 'tug':
      Object.assign(o, { legs: 'sit', my: 4, crest: 0, tail: 0, eye: b.tugs ? '#ff3a3a' : '#5aff7a', crumple: b.tugs > 0 });
      o.out = 8 + b.tugs * 4 + (b.state === 'tug' ? 5 - Math.round(st / 5) : t % 180 < 12 ? 1 : 0);
      if (b.state === 'tug') { o.jig = st % 6 < 3 ? 1 : 0; o.rise = st < 14 && st % 6 < 3 ? 1 : 0; }
      { const k = printerTwitch(b); // the plug jumps, the sheets on top prick up, the light goes out and on; by the second pull its lid lifts too
        if (k >= 0) { o.flick = Math.sin((k / STIR_LEN) * Math.PI); o.crest = k < 9 ? 1 : 0; o.lid = k > 2 && k < 7 ? 3 : 0; if (b.tugs > 1) { o.rise = k < 8 ? 2 : 1; o.jig = k % 4 < 2 ? 1 : 0; } } }
      break;
    case 'wake': // the light goes red, it heaves itself up on its legs, draws breath, and roars
      o.eye = '#ff3a3a'; o.out = 5; o.tail = clamp((st - 14) / 30, 0, 1);
      if (st < 18) Object.assign(o, { legs: 'sit', my: 4, crest: 0, jig: st % 4 < 2 ? 1 : 0, rise: st % 6 < 3 ? 1 : 0 });
      else if (st < 28) Object.assign(o, { legs: 'half', my: 2, jig: st % 6 < 3 ? 1 : 0 });
      else if (st < 52) o.rise = st % 24 < 4 ? 2 : 0;
      else if (st < 62) Object.assign(o, { legs: 'half', my: 2, lean: -2, crest: 0 });
      else if (st < PRINTER_WAKE - 6) Object.assign(o, { rise: 14 - (st % 4 < 2 ? 1 : 0), crest: 2, lean: st < 66 ? 2 : 1, wag: 0.3 });
      else o.rise = 4;
      break;
    case 'paw': { // head down, scraping at the floor like a bull: it is about to come
      const q = st % 20; Object.assign(o, { legs: q < 8 ? 'w0' : q < 12 ? 'w2' : 'half', my: q < 12 ? 1 : 2, lean: q < 8 ? 1 : q < 12 ? -2 : 2, crest: 2, wag: 0.3, rise: q > 14 ? 2 : 0 });
      break;
    }
    case 'walk': { // a stomp every 16 frames, on the sound of it; the jaw claps shut with it
      const q = Math.floor((st % 32) / 8);
      o.legs = 'w' + q; o.my = q % 2 ? -1 : 0; o.rise = st % 16 > 11 ? 2 : 0; o.lean = q % 2 ? 0 : 1;
      break;
    }
    case 'sheetWind': // teeth chattering, the feeder rattling, the first sheet showing at the low slot
      o.rise = t % 6 < 3 ? 2 : 0; o.crest = t % 8 < 4 ? 2 : 1; o.jig = t % 6 < 3 ? 1 : 0; o.lean = 1; o.wag = 0.25; o.lid = t % 8 < 5 ? 0 : 3;
      o.low = clamp((st - foeT(PRINTER_WIND.sheet) + 26) / 22, 0, 1);
      break;
    case 'sheet': {
      const gap = printerT(b, 38), n = printerAngry(b) ? 3 : 2, was = Math.floor((st - 1) / gap), ago = st - 1 - was * gap, next = was + 1, near = clamp((ago - gap + 24) / 20, 0, 1);
      if (was < n && ago < 9) { o.lean = ago < 5 ? -2 : -1; if (was % 2) o.rise = 5 - (ago >> 1); else o.poke = 4 - (ago >> 1); } // (it kicks)
      if (next < n) { if (next % 2) { o.high = near; o.rise = Math.max(o.rise, Math.round(near * 3)); } else o.low = near; }
      break;
    }
    case 'drawerWind': { // sat back on the floor, the drawer clicking
      const k = Math.min(1, st / 10); Object.assign(o, { legs: k < 0.5 ? 'half' : 'sit', my: k < 0.5 ? 2 : 4, lean: -Math.round(5 * k), tail: 0.45, crest: 0 });
      o.poke = st % 8 < 4 ? 3 : 1; break;
    }
    case 'drawer': Object.assign(o, { legs: 'sit', my: 4, lean: b.phase === 'out' ? 1 : 0, tail: 0.6, rise: b.phase === 'open' ? 9 : 3, eye: b.phase === 'open' ? '#5aff7a' : '#ffc040', lid: b.phase === 'open' ? 1 : 0, crest: b.phase === 'open' ? 1 : 2 }); break;
    case 'jamWind': // it swells and shakes with it
      Object.assign(o, { eye: '#ff3a3a', lid: t % 8 < 5 ? 0 : 3, jig: t % 4 < 2 ? 1 : 0, crumple: true, wag: 0.35, crest: 2, out: 6 + Math.min(12, st >> 2), rise: Math.min(4, 1 + (st >> 4)) + (t % 4 < 2 ? 1 : 0) }); break;
    case 'jam':
      Object.assign(o, { eye: '#ff3a3a', lid: t % 8 < 5 ? 0 : 3, jig: t % 4 < 2 ? 1 : 0, crumple: true, wag: 0.4, crest: 2, out: 18 + (t % 8 < 4 ? 2 : 0), rise: 10 + (st % JAM_GAP < 3 ? 2 : 0), my: st % JAM_GAP < 3 ? 1 : 0 }); break;
    case 'choke': // flat out: legs gone from under it, jaw hanging, tail down
      if (st < PRINTER_CHOKE - PRINTER_COME_TO) Object.assign(o, { legs: 'splay', my: 3, rise: 11 + (t % 60 < 30 ? 1 : 0), crest: 0, tail: 0, out: 3, crumple: true, eye: t % 14 < 3 ? '#5aff7a' : '#bab6cc', lid: 2 });
      else Object.assign(o, { legs: 'half', my: 2, rise: t % 6 < 3 ? 9 : 7, jig: t % 4 < 2 ? 1 : 0, out: 0, tail: 0.4, eye: '#ffc040' });
      break;
    case 'rest': // panting
      Object.assign(o, { legs: 'half', my: t % 24 < 12 ? 2 : 1, rise: t % 24 < 12 ? 8 : 9, eye: '#5aff7a', lid: 1, tail: 0.7, crest: 0, wag: 0.05 }); break;
    default: break;
  }
  o.glow = !asleep && printerOpen(b);
  if (o.rise > 3 && b.jaw != null && b.jaw < o.rise - 5) o.rise = Math.round((o.rise + b.jaw) / 2); // (one frame halfway as it opens)
  b.jaw = o.rise;
  return o;
}

/** The cable: along the floor asleep, up behind it like a tail awake, the plug on the end. */
function printerTail(d, o, white) {
  const P = PAL_PRN, pts = [];
  let x = 0, y = 22 + o.my, a = Math.PI;
  for (let i = 0; i < 11; i++) {
    pts.push([Math.round(x), Math.round(y)]);
    const up = o.tail * (0.05 + i * 0.045), wave = Math.sin(G.t * o.wag - i * 0.6) * 0.32 * o.tail;
    a = Math.PI + (o.tail > 0 ? Math.min(1.9, (up * i) / 1.6) : -0.7 * (y < 29 ? 1 : 0)) + wave;
    x += Math.cos(a) * 2.6; y = Math.min(29, y + Math.sin(a) * 2.6);
  }
  if (o.flick) for (let i = 6; i < 11; i++) pts[i][1] -= Math.round(o.flick * (i - 5) * 1.5);
  const [px, py] = pts[10], [qx, qy] = pts[8], up = Math.abs(py - qy) > Math.abs(px - qx), sx = Math.sign(px - qx) || -1, sy = Math.sign(py - qy) || -1;
  for (const pass of [0, 1]) { // the dark edge first, then the cable
    for (let i = 0; i < 10; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let q = 0; q <= n; q++) { const xx = Math.round(lerp(x0, x1, q / n)), yy = Math.round(lerp(y0, y1, q / n)); if (pass) { d.r(xx, yy, 2, 2, white ? P.w : P.g2); d.r(xx, yy, 1, 1, white ? P.w : P.g4); } else d.r(xx - 1, yy - 1, 4, 4, P.o); } }
    const c = white ? P.w : P.L, h = white ? P.w : P.w, m = pass ? 0 : 1, k = pass ? null : P.o; // the plug, pale, so it shows on the dark floor
    if (up) { d.r(px - 1 - m, py - 2 - m, 5 + 2 * m, 4 + 2 * m, k || c); d.r(px - m, py + (sy < 0 ? -4 : 2) - m, 1 + 2 * m, 2 + 2 * m, k || h); d.r(px + 2 - m, py + (sy < 0 ? -4 : 2) - m, 1 + 2 * m, 2 + 2 * m, k || h); }
    else { d.r(px - 2 - m, py - 1 - m, 4 + 2 * m, 5 + 2 * m, k || c); d.r(px + (sx < 0 ? -4 : 2) - m, py - m, 2 + 2 * m, 1 + 2 * m, k || h); d.r(px + (sx < 0 ? -4 : 2) - m, py + 2 - m, 2 + 2 * m, 1 + 2 * m, k || h); }
  }
}
/** Your page, in its teeth: `n` px of it. Crumpled once it has been pulled at. */
function printerPage(d, n, y, crumple, white) {
  const P = PAL_PRN, at = (q) => y + Math.round(q * q * 0.011) + (crumple ? [0, 1, 1, 0, -1, 0][((q >> 1) + (G.t >> 3)) % 6] : 0);
  for (let q = 0; q < n; q++) d.r(32 + q, at(q) - 1, 1, 7, P.o);
  d.r(32 + n, at(n - 1), 1, 5, P.o);
  for (let q = 0; q < n; q++) {
    const yy = at(q), fold = crumple && q % 5 === 3;
    d.r(32 + q, yy, 1, 5, fold && !white ? P.p : P.w);
    if (!white && q > 1 && q < n - 1) { if (q % 8 !== 7) d.r(32 + q, yy + 1, 1, 1, P.ink); if (q % 6 !== 1) d.r(32 + q, yy + 3, 1, 1, P.ink); }
  }
}
/** The bottom drawer's front, dx px out of the case, and what is behind it. y: its top. */
function printerDrawerFront(d, x, y, white) {
  const P = PAL_PRN;
  d.r(x - 1, y - 1, 7, 11, P.o); d.r(x, y, 5, 9, white ? P.w : P.L); if (white) return;
  d.r(x, y, 5, 1, P.H); d.r(x + 4, y + 1, 1, 8, P.H); d.r(x, y + 8, 5, 1, P.S); d.r(x + 1, y + 3, 4, 3, P.D); d.r(x + 1, y + 3, 4, 1, P.g5); d.r(x + 1, y + 6, 4, 1, P.B);
}
/** Shot out along the floor: the drawer the fight measures (drawerBox), full of files, flat enough on top to stand on. */
function printerDrawer(d, ext, white) {
  const P = PAL_PRN, n = Math.round(ext), x0 = 28;
  if (n < 8) { printerDrawerFront(d, x0 + n - 5, 20, white); return; }
  d.r(x0, 20, n, 11, P.o);
  if (white) { d.r(x0 + 1, 21, n - 2, 9, P.w); return; }
  d.r(x0, 21, n - 5, 2, P.w);
  for (let q = n - 9; q > 0; q -= 4) d.r(x0 + q, 21, 1, 2, P.p); // the files, seen from the side
  for (let q = n - 14, i = 0; q > 2; q -= 13, i++) d.r(x0 + q, 20, 5, 2, ['#d8a04a', '#7a9ad0', '#c8685a'][i % 3]); // and their tabs
  d.r(x0, 23, n - 5, 5, P.b); d.r(x0, 23, n - 5, 1, P.H); d.r(x0, 27, n - 5, 1, P.S);
  const half = Math.min(n - 5, 34); d.r(x0, 24, half, 3, P.S); d.r(x0 + half - 1, 23, 1, 5, P.D); // (the inner length of it, in shade)
  for (let q = n - 18; q > half; q -= 12) d.r(x0 + q, 24, 1, 3, P.S);
  d.r(x0, 29, n - 4, 1, P.g3); d.r(x0, 28, n - 4, 1, P.g1); // the runner
  d.r(x0 + n - 5, 21, 4, 9, P.L); d.r(x0 + n - 5, 21, 4, 1, P.H); d.r(x0 + n - 2, 21, 1, 9, P.H); d.r(x0 + n - 5, 24, 3, 3, P.D); d.r(x0 + n - 5, 24, 3, 1, P.g5); d.r(x0 + n - 5, 29, 4, 1, P.S);
}

function drawPrinter(g, b, x, y, white) {
  const P = PAL_PRN, d = painter(g), f = b.face, o = printerLook(b, G.t), out0 = b.state === 'choke' && b.st < PRINTER_CHOKE - PRINTER_COME_TO, my = o.my, pic = (s) => (white ? s.fr : s.r);
  const teeth = !o.awake ? 0 : o.rise > 3 ? 2 : 1;
  if (!o.awake) printerWarm(b);
  g.save(); g.translate(x + (f < 0 ? b.w : 0) + (o.jig ? f : 0), y); g.scale(f < 0 ? -1 : 1, 1);
  if (b.state !== 'drawer') g.translate(o.lean, 0);
  printerTail(d, o, white);
  g.drawImage(pic(printerTop(o.rise, o.crest, o.awake, o.hurt)), -PRN_X, my - PRN_Y);
  if (o.glow && !white) { // the fuser, hot
    const hot = G.t % 10 < 5, ramp = [hot ? '#ffe080' : '#ffc050', hot ? '#ff8a3a' : '#f06a22', '#c8401a', '#8a2a1a', '#5a1a1a'];
    for (let q = 9; q < 31; q++) { const top = jawAt(q, o.rise) + (q > 12 && (q - 13) % 4 < 2 ? 9 : 6); for (let i = 0; i < 5; i++) if (7 - i >= top) d.r(q, my + 7 - i, 1, 1, ramp[i]); } // (never past the teeth)
  } else if (o.rise > 8 && !white) for (let q = 9; q < 31; q++) d.r(q, my + 7, 1, 1, '#a02420');
  if (o.high) { const n = 3 + Math.round(o.high * 7); d.r(31, my + 3, n + 2, 5, P.o); d.r(31, my + 4, n + 1, 3, P.w); if (!white) d.r(32, my + 5, n - 1, 1, P.ink); }
  else if (o.out > 5) printerPage(d, o.out, my + 3, o.crumple, white);
  else if (o.out) [4, 6, 3, 5, 2, 3].forEach((n, i) => { d.r(31, my + 3 + i, n + 2, 1, P.o); if (i && i < 5) d.r(31, my + 3 + i, n + 1, 1, white || i % 2 ? P.w : P.p); }); // (what it tore off)
  g.drawImage(pic(printerBase(o.legs, my, teeth, o.awake, o.hurt)), -PRN_X, -PRN_Y);
  if (b.ext > 0) printerDrawer(d, b.ext, white);
  else {
    const poke = Math.max(o.poke, Math.round(o.low * 3)), dy = my + 16;
    if (poke) { d.r(28, dy + 1, poke + 1, 8, P.o); if (!white) d.r(28, dy + 2, poke, 5, P.maw); }
    if (o.low) { const n = 2 + Math.round(o.low * 6); d.r(30, dy + 4, n + poke + 1, 5, P.o); }
    printerDrawerFront(d, 28 + poke, dy, white);
    if (o.low) { const n = 1 + Math.round(o.low * 6); d.r(33 + poke, dy + 4, n + 1, 5, P.o); d.r(32 + poke, dy + 5, n + 1, 3, P.w); if (!white) d.r(33 + poke, dy + 6, n - 1, 1, P.ink); }
  }
  // the eye. lid: 1 half shut, 2 out cold, 3 blinked off
  const ey = my + jawAt(14, o.rise) - 3;
  if (white) d.r(12, ey, 5, 3, P.w);
  else if (o.lid === 2) { d.r(11, ey - 1, 7, 5, '#1c1426'); for (const [q, r] of [[0, 0], [4, 0], [1, 1], [3, 1], [2, 2], [1, 3], [3, 3], [0, 4], [4, 4]]) d.r(12 + q, ey - 1 + r, 1, 1, o.eye); }
  else if (o.lid !== 3) {
    const h = o.lid === 1 ? 2 : 3, yy = ey + 3 - h;
    if (o.awake) { g.globalAlpha *= 0.28; d.r(10, yy - 1, 10, h + 2, o.eye); d.r(12, yy - 2, 6, h + 4, o.eye); g.globalAlpha /= 0.28; }
    if (!o.awake) { g.globalAlpha *= b.tugs ? 0.34 : 0.2; d.r(10, ey - 2, 9, 6, o.eye); d.r(12, ey - 3, 5, 8, o.eye); g.globalAlpha /= b.tugs ? 0.34 : 0.2; d.r(13, ey, 3, 2, o.eye); d.r(13, ey, 1, 1, '#ffffff'); }
    else { d.r(12, yy, 5, h, o.eye); if (h > 2) d.r(15, yy, 2, 1, P.g5); d.r(15, yy + h - 2, 1, 2, P.o); d.r(13, yy + (h > 2 ? 1 : 0), 1, 1, '#ffffff'); }
  }
  g.restore();
  const mid = x + (b.w >> 1), top = y + my - Math.max(6, o.rise);
  if (out0 && !white) {
    drawStunStars(g, { x, y: y + 2, w: b.w, stunT: 1 }, 0, 0);
    if (G.t % 20 < 14) drawText(g, 'VULNERABLE!', x + b.w / 2, y - 29, '#a0ffa0', { align: 'center', outline: '#140c1c' });
  }
  printerSays(g, b, mid + f * 6, top + 6, f < 0 ? x - (o.out >> 1) : x + b.w + (o.out >> 1), y + my + 3);
}

/** Its little display, up on a stalk while there's something to say (user 2026-12-24: the jam "needs a note or indicator to
 *  make it more obvious"): the page is ready, then PAPER JAM, asleep or in the fight. An arrow points at the page whenever
 *  pulling it works, until the hero is close enough for the game's own prompt. x, y: the lid's middle; px, py: the page. */
function printerSays(g, b, x, y, px, py) {
  const asleep = printerAsleep(b), jam = printerJammed(b) || (asleep && b.tugs > 0);
  if (!jam && !asleep) return;
  const P = PAL_PRN, d = painter(g), text = jam ? 'PAPER JAM' : '1 PAGE READY', w = textWidth(text) + 10, x0 = Math.round(x - w / 2), blink = jam && G.t % 24 < 12;
  d.r(x - 2, y - 17, 5, 18, P.o); d.r(x - 1, y - 17, 3, 17, P.g2); d.r(x - 1, y - 17, 1, 17, P.g4); // (high enough that the hero's own prompt fits under it)
  d.r(x0 + 1, y - 31, w - 2, 15, P.o); d.r(x0, y - 30, w, 13, P.o); d.r(x0 + 1, y - 30, w - 2, 13, P.L); d.r(x0 + 1, y - 30, w - 2, 1, P.H); d.r(x0 + 1, y - 18, w - 2, 1, P.S);
  d.r(x0 + 2, y - 28, w - 4, 9, blink ? '#ff4a3a' : jam ? '#5a1218' : '#16301c'); if (!blink) d.r(x0 + 2, y - 28, w - 4, 1, jam ? '#3a0a10' : '#0c2012');
  drawText(g, text, x0 + 5, y - 26, blink ? '#fff4e0' : jam ? '#ff8a70' : '#7aff9a');
  if (!asleep && b.state !== 'jam') return; // (while it only shakes, the page won't come)
  if (b.state === 'tug' || (G.interactTarget && G.interactTarget.type === 'page')) return;
  const ay = Math.round(py - 13 + Math.sin(G.t * 0.16) * 2), c = jam ? '#ffd060' : '#ffffff';
  d.r(px - 2, ay - 1, 5, 6, P.o); for (let q = 0; q < 5; q++) d.r(px - 5 + q, ay + 4 + q, 11 - q * 2, 2, P.o);
  d.r(px - 1, ay, 3, 5, c); for (let q = 0; q < 4; q++) d.r(px - 3 + q, ay + 5 + q, 7 - q * 2, 1, c);
}

/** What is left of it: on its belly, the jaw torn half off, in a drift of its own copies. n: how much more it has been hit. */
function wreckSprite(n) {
  return prnSpr('wreck' + n, (d) => {
    const P = PAL_PRN, X = 18, Y = PRN_H - 19, R = (x, y, w, h, c) => d.r(X + x, Y + y, w, h, c); // (0 to 35 across, the floor under 17)
    for (let q = 0; q < 6; q++) R(-1 - Math.round(q * 0.9), 5 - q, 3, 1, P.g2); R(-2, -1, 2, 5, P.p); // the feeder, bent flat
    R(0, 6, 34, 12, P.B); R(0, 6, 34, 1, P.H); R(0, 7, 34, 1, P.L); R(0, 9, 2, 9, P.S); R(0, 16, 34, 2, P.D); R(2, 11, 26, 1, P.D);
    R(5, 2, 24, 5, P.maw); R(8, 5, 18, 1, '#b0401e'); for (let x = 12; x < 28; x += 5) R(x, 5, 2, 1, P.tooth);
    for (let x = 0; x < 30; x++) { const t = -2 - Math.round(x * 0.34) + (x > 17 ? Math.round((x - 17) * 0.75) : 0); R(4 + x, t, 1, 1, P.g5); R(4 + x, t + 1, 1, 2, P.g3); R(4 + x, t + 3, 1, 1, P.g1); } // the jaw, snapped in the middle
    R(28, 12, 10, 6, P.b); R(28, 12, 10, 1, P.L); R(36, 11, 3, 7, P.L); R(37, 13, 2, 2, P.D); // the drawer hanging out
    R(4, 12, 8, 4, P.maw); R(5, 12, 1, 4, '#d04a3a'); R(8, 12, 1, 3, '#5a8ad0'); R(10, 13, 1, 3, '#e0b040'); R(15, 13, 8, 3, P.S); R(15, 13, 8, 1, P.L);
    R(12, 8, 6, 2, P.D); R(20, 7, 1, 4, P.o); R(21, 9, 1, 3, P.o); R(22, 11, 1, 3, P.o); R(2, 14, 5, 3, P.D); R(25, 8, 5, 2, P.S);
    for (let i = 0; i < n; i++) { const q = [6, 24, 14, 29, 19][i], r = [8, 13, 10, 9, 14][i]; R(q, r, 5, 3, P.o); R(q + 1, r + 1, 3, 1, i % 2 ? P.g2 : P.maw); R(q + 5, r, 1, 2, P.L); } // (a dent for each hit)
  });
}
/** A fire with tongues to it, `half` px to each side of x and about `tall` high, its foot at y. */
function tongues(d, x, y, half, tall, seed) {
  for (const [part, up, col] of [[1, 1, '#c8381a'], [0.85, 0.82, '#e8501a'], [0.62, 0.62, '#ff8a2a'], [0.36, 0.42, '#ffd060'], [0.16, 0.22, '#fff4c0']]) {
    const n = Math.max(1, Math.round(half * part));
    for (let q = -n; q <= n; q++) {
      const u = q / (n + 0.5), lick = 0.62 + 0.38 * Math.sin(q * 1.15 + G.t * 0.21 + seed) * Math.sin(q * 0.45 - G.t * 0.13 + seed * 2), h = Math.round(tall * up * (1 - u * u * 0.8) * lick), sway = Math.round(Math.sin(G.t * 0.11 + seed + q * 0.2) * 1.4);
      if (h < 1) continue;
      d.r(x + q, y - Math.ceil(h * 0.6), 1, Math.ceil(h * 0.6), col); d.r(x + q + sway, y - h, 1, Math.floor(h * 0.4) + 1, col);
    }
  }
}
/** The drift of copies round it. */
function copiesSprite() {
  return prnSpr('copies', (d) => {
    const P = PAL_PRN, Y = PRN_H - 2;
    // sheet on sheet, the lower ones greyer, a line or two of print on most
    for (let row = 0; row < 3; row++) for (let i = 0; i < 9 - row * 2; i++) {
      const w = 8 + ((i * 5 + row) % 3), x = 2 + row * 7 + i * 7 + ((i * 3 + row) % 3), y = Y - row * 2 - ((i + row) % 2), tip = (i * 7 + row) % 4 - 1;
      for (let q = 0; q < w; q++) { const yy = y + Math.round((q / w) * tip * 0.6); d.r(x + q, yy, 1, 1, P.o); d.r(x + q, yy - 2, 1, 2, row < 1 ? P.p : P.w); if (q > 0 && q < w - 2 && i % 3) d.r(x + q, yy - 1, 1, 1, P.ink); }
    }
  });
}
function drawWreck(g, w, cx, cy) {
  const shiver = w.sink && !w.fall && G.t % 4 < 2 ? 1 : 0, mid = Math.round(w.x - cx + w.wob / 3) + shiver, y0 = Math.round(w.y - cy), d = painter(g);
  const y = y0 + Math.round(w.fall || Math.min(5, w.sink / 9)), hot = Math.min(1, w.t / WRECK_ALIGHT), x = mid - 18, top = y - 18;
  w.wob *= 0.8;
  if (x < -60 || x > W + 20) return;
  if (!w.fall) {
    g.drawImage(copiesSprite().r, mid - 34, y0 - PRN_H + 1); // the flood of copies round it
    if (hot > 0.4) { tongues(d, x - 9, y0 - 2, 4, 9 * hot, 3); tongues(d, x + 45, y0 - 2, 5, 11 * hot, 5); } // and they catch
    const done = Math.max((WRECK_HITS - w.hits) / WRECK_HITS, Math.min(1, w.sink / 30)); // (left alone, it opens as it goes)
    if (done) { // each hit opens it further: red under the boards, longer and wider
      const mx = Math.round((w.sink ? w.x0 : wreckHole(w, G.entry.geo.len)) + HOLE_WIDE / 2 - cx), n = Math.round((HOLE_WIDE / 2 + 2) * (0.3 + 0.7 * done)), lit = 0.6 + 0.4 * Math.sin(G.t * 0.18);
      g.globalAlpha = 0.16 + 0.2 * done * lit; d.r(mx - n, y0 + 1, n * 2, 10, '#ff6a1a'); g.globalAlpha = 1;
      for (let q = -n; q <= n; q += 3) { const dy = 1 + ((q * q + 5) % 5); d.r(mx + q, y0 + dy, 3, 2, '#1c0a10'); d.r(mx + q, y0 + dy, 3, 1, lit > 0.7 ? '#ffb040' : '#ff7a2a'); if (q % 2 === 0) d.r(mx + q, y0 + dy + 2, 1, Math.round(2 + 7 * done), '#e8501a'); }
    }
    if (w.sink) { // the floor cracks, red hot, from the middle out
      const n = Math.round((HOLE_WIDE / 2) * Math.min(1, w.sink / 30)), mx = Math.round((w.x0 + w.x1) / 2 - cx);
      for (let q = -n; q <= n; q += 3) { const dy = 2 + ((q * q + 5) % 7); d.r(mx + q, y0 + dy, 3, 2, w.sink % 6 < 3 ? '#ffb040' : '#ff6a1a'); if (q % 9 === 0) d.r(mx + q, y0 + dy, 1, 7, '#e8501a'); }
    }
  }
  const s = wreckSprite(WRECK_HITS - w.hits).r;
  tongues(d, x + 15, top + 5, 11, 9 + 19 * hot, 1); // (from behind the jaw)
  if (w.w < 36) g.drawImage(s, 0, 0, PRN_W, PRN_H, Math.round(mid - 18 - PRN_X * 0.8), y - PRN_H + 1, Math.round(PRN_W * 0.8), PRN_H); // (crushed, going through)
  else g.drawImage(s, x - 18, y - PRN_H + 1);
  d.r(x + 24, top + 13, 3, 2, G.t % 16 < 9 ? '#ff3a3a' : '#2a2030'); // its light, still red
  if (hot > 0.15) { g.globalAlpha = 0.5 + 0.3 * Math.sin(G.t * 0.2); d.r(x + 9, top + 5, 17, 1, '#ff8a2a'); g.globalAlpha = 1; }
  if (w.hits && !w.sink && w.t > WRECK_ASK && G.hero && G.hero.dead === 0) { // the game's own prompt (70-render.js), over it
    const s2 = 'X FINISH IT!', tw = textWidth(s2) + 7, px = clamp(mid - (tw >> 1), 2, W - tw - 2), py = Math.max(30, top - 40) + Math.round(Math.sin(G.t * 0.15) * 1.5);
    d.r(px, py - 2, tw, 9, '#140c1c'); d.r(px + 1, py - 1, tw - 2, 7, '#fff8e0'); drawText(g, s2, px + 4, py, '#3a2a1a');
    d.r(mid - 2, py + 7, 5, 1, '#140c1c'); d.r(mid - 1, py + 8, 3, 1, '#140c1c'); d.r(mid - 1, py + 6, 3, 2, '#fff8e0'); d.r(mid, py + 8, 1, 1, '#fff8e0');
  }
  tongues(d, x + 11, top + 7, 4, 4 + 8 * hot, 7); tongues(d, x + 23, top + 7, 5, 5 + 9 * hot, 9); if (hot > 0.7) tongues(d, x + 8, top + 16, 3, 5, 4);
}
