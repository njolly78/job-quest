/* ==========================================================================
 * 22-props.js — world props: waystone, campfire, arch, gate, signposts,
 * training dummy, anvil + forge, crown pedestal, torches, HUD icons.
 * ======================================================================== */

function buildPropSprites() {
  if (Spr.waystone) return;

  Spr.waystone = [false, true].map((lit) => makeSprite(18, 34, (d) => {
    d.r(2, 28, 14, 5, '#6a6478'); d.r(2, 28, 14, 1, '#9a94a8'); d.r(1, 31, 16, 2, '#4a4458');
    d.r(4, 6, 10, 22, '#8a84a0'); d.r(5, 3, 8, 3, '#8a84a0'); d.r(7, 1, 4, 2, '#8a84a0');
    d.r(4, 6, 2, 22, '#aaa4c0'); d.r(12, 6, 2, 22, '#5a5470'); d.r(5, 3, 2, 3, '#aaa4c0');
    const rune = lit ? '#7af8ff' : '#3a6a8a';
    d.r(8, 9, 2, 10, rune); d.r(6, 12, 6, 2, rune); d.r(7, 17, 4, 1, rune); d.r(8, 21, 2, 2, rune);
    if (lit) { d.r(8, 9, 1, 10, '#e0ffff'); }
    d.r(5, 25, 2, 2, '#5a9a3a'); d.r(11, 26, 3, 2, '#5a9a3a');
  }, '#1a1428'));

  Spr.logs = makeSprite(18, 8, (d) => {
    d.r(1, 4, 16, 3, '#7a4a2a'); d.r(1, 4, 16, 1, '#a06a3a'); d.r(3, 2, 12, 3, '#6a3a1a'); d.r(3, 2, 12, 1, '#8a5a2a');
    d.r(1, 4, 2, 3, '#c89a6a'); d.r(15, 4, 2, 3, '#c89a6a');
    d.r(0, 6, 3, 2, '#7a7480'); d.r(15, 6, 3, 2, '#7a7480');
  }, '#1a0c08');

  // exit arch (stone) — banner drawn at runtime in company colour
  Spr.arch = makeSprite(56, 72, (d) => {
    const s = '#8a8098', sd = '#5a5068', sl = '#b4aac4';
    d.r(2, 16, 12, 56, s); d.r(42, 16, 12, 56, s);
    d.r(2, 16, 3, 56, sl); d.r(42, 16, 3, 56, sl); d.r(11, 18, 3, 54, sd); d.r(51, 18, 3, 54, sd);
    for (let y = 22; y < 72; y += 8) { d.r(2, y, 12, 1, sd); d.r(42, y, 12, 1, sd); }
    // arch top
    for (let x = 2; x < 54; x++) {
      const t = (x - 28) / 26;
      const top = Math.round(4 + 10 * t * t);
      d.r(x, top, 1, 16 - top + 6, s);
    }
    d.r(2, 4, 52, 2, sl);
    for (let x = 14; x < 42; x++) { const t = (x - 28) / 14; const y = Math.round(22 - 8 * (1 - t * t)); d.r(x, y, 1, 3, sd); }
    // keystone
    d.r(24, 2, 8, 10, '#a49ab8'); d.r(24, 2, 8, 2, '#d4cae4'); d.r(27, 5, 2, 4, '#f0c040');
    d.r(0, 68, 16, 4, '#4a4058'); d.r(40, 68, 16, 4, '#4a4058');
  }, '#1a1428');

  // portcullis bars (used on locked exits / arena walls)
  Spr.bars = makeSprite(16, 64, (d) => {
    for (let x = 1; x < 16; x += 4) d.r(x, 0, 2, 62, '#5a5a6a');
    for (let x = 1; x < 16; x += 4) d.r(x, 0, 1, 62, '#8a8a9a');
    for (let y = 6; y < 62; y += 14) d.r(0, y, 16, 2, '#4a4a5a');
    for (let x = 1; x < 16; x += 4) d.r(x, 60, 2, 4, '#8a8a9a');
  }, '#14121c');

  // world-edge gate: stone towers + iron doors + padlock
  Spr.gate = makeSprite(72, 120, (d) => {
    const s = '#6a6478', sd = '#46405a', sl = '#9a94b0';
    for (const tx of [0, 52]) {
      d.r(tx, 14, 20, 106, s); d.r(tx, 14, 3, 106, sl); d.r(tx + 17, 14, 3, 106, sd);
      for (let y = 22; y < 120; y += 10) d.r(tx, y, 20, 1, sd);
      for (let x = 0; x < 20; x += 6) d.r(tx + x, 8, 4, 6, s);
      d.r(tx + 7, 30, 6, 10, '#1a1428'); d.r(tx + 8, 31, 4, 8, '#3a2a1a');
    }
    d.r(20, 28, 32, 92, '#3a3a4a');
    for (let x = 21; x < 52; x += 5) { d.r(x, 28, 3, 92, '#6a6a7a'); d.r(x, 28, 1, 92, '#9a9aaa'); }
    for (let y = 40; y < 120; y += 18) d.r(20, y, 32, 3, '#4a4a5a');
    d.r(20, 24, 32, 6, '#5a4a3a'); d.r(20, 24, 32, 1, '#8a7a5a');
    // padlock
    d.r(30, 60, 12, 12, '#f0c040'); d.r(30, 60, 12, 2, '#fff0a0'); d.r(40, 62, 2, 10, '#b08020');
    d.r(32, 54, 2, 7, '#c0c0d0'); d.r(38, 54, 2, 7, '#c0c0d0'); d.r(32, 53, 8, 2, '#c0c0d0');
    d.r(35, 64, 2, 4, '#3a2a1a');
  }, '#0e0c14');

  // job board signpost
  Spr.jobBoard = makeSprite(34, 34, (d) => {
    d.r(4, 12, 3, 22, '#6a4422'); d.r(27, 12, 3, 22, '#6a4422');
    d.r(1, 4, 32, 18, '#a06a3a'); d.r(1, 4, 32, 2, '#c88a4a'); d.r(1, 20, 32, 2, '#6a4422');
    d.r(3, 7, 8, 10, '#f4ecd8'); d.r(13, 8, 8, 9, '#f8f4e8'); d.r(23, 7, 8, 11, '#f4ecd8');
    for (const [x, y] of [[4, 9], [4, 11], [4, 13], [14, 10], [14, 12], [24, 9], [24, 11], [24, 13], [24, 15]]) d.r(x, y, 6, 1, '#8a8478');
    d.r(6, 6, 2, 2, '#e03a3a'); d.r(16, 7, 2, 2, '#3a8af0'); d.r(26, 6, 2, 2, '#e8c02a');
    d.r(0, 1, 34, 3, '#7a4a2a'); d.r(0, 1, 34, 1, '#a06a3a');
  }, '#1a0c08');

  Spr.sign = makeSprite(20, 22, (d) => {
    d.r(9, 8, 3, 14, '#6a4422'); d.r(1, 2, 18, 9, '#b07a42'); d.r(1, 2, 18, 1, '#d8a060'); d.r(1, 10, 18, 1, '#6a4422');
    d.r(4, 5, 12, 1, '#5a3a1a'); d.r(4, 7, 9, 1, '#5a3a1a');
  }, '#1a0c08');

  // the practice dummy, looking left (its back takes a backstab: makeDummy): a sack head with a peg nose, a straw body in a
  // strapped jacket, a wooden arm out in front, the target on its back; leaning left, upright, leaning right
  Spr.dummy = [-1, 0, 1].map((n) => makeSprite(26, 30, (d) => {
    const a = n, b = n * 2;
    d.r(12, 19, 3, 10, '#8a5a32'); d.r(12, 19, 1, 10, '#b07a42'); d.r(7, 27, 13, 2, '#6a4422'); d.r(7, 27, 13, 1, '#8a5a32'); // the post and foot
    d.r(2 + a, 14, 9, 2, '#b07a42'); d.r(2 + a, 15, 9, 1, '#7a4a2a'); d.r(1 + a, 12, 2, 6, '#8a5a32'); d.r(1 + a, 12, 1, 6, '#b07a42'); // the arm, and its paddle
    d.r(8 + a, 11, 11, 11, '#c8a45c'); d.r(8 + a, 11, 2, 11, '#e4c67e'); d.r(17 + a, 11, 2, 11, '#a07c3e'); d.r(8 + a, 21, 11, 1, '#8a6a3a');
    d.r(8 + a, 17, 6, 1, '#6a4422'); d.r(11 + a, 11, 1, 11, '#6a4422'); d.p(11 + a, 17, '#f0c040'); // straps and a buckle
    for (const x of [9, 13, 16]) d.r(x + a, 22, 1, 2, '#e4c67e'); // straw
    d.disk(18 + a, 16, 4, '#f0e8d0'); d.disk(18 + a, 16, 3, '#e03a3a'); d.disk(18 + a, 16, 1, '#ffffff'); // the target
    d.disk(12 + b, 6, 5, '#e0c880'); d.r(8 + b, 3, 2, 5, '#f4e2a8'); d.r(15 + b, 4, 2, 6, '#b8984a'); d.r(9 + b, 11, 7, 1, '#6a4422');
    d.r(8 + b, 5, 2, 2, '#3a2414'); d.r(12 + b, 5, 2, 2, '#3a2414'); d.r(5 + b, 7, 3, 1, '#b07a42'); d.r(8 + b, 9, 5, 1, '#8a6a3a'); // button eyes, the nose, a stitched mouth
    d.r(16 + b, 2, 1, 3, '#8a6a3a'); d.r(17 + b, 3, 2, 1, '#8a6a3a'); // the sack's knot behind
  }, '#1a0c08'));

  Spr.anvil = makeSprite(28, 16, (d) => {
    d.r(2, 2, 22, 4, '#5a5a6a'); d.r(2, 2, 22, 1, '#9a9aaa'); d.r(22, 3, 5, 2, '#5a5a6a');
    d.r(8, 6, 10, 4, '#4a4a5a'); d.r(5, 10, 16, 4, '#3a3a4a'); d.r(5, 10, 16, 1, '#6a6a7a');
    d.r(4, 14, 18, 2, '#5a3a20');
  }, '#0e0c14');

  Spr.forge = makeSprite(36, 40, (d) => {
    d.r(2, 10, 32, 30, '#6a4a3a'); d.r(2, 10, 32, 2, '#8a6a5a');
    for (let y = 14; y < 40; y += 5) for (let x = 2 + ((y / 5) % 2) * 4; x < 34; x += 8) d.r(x, y, 7, 1, '#4a3024');
    d.r(10, 0, 8, 10, '#5a4a4a'); d.r(10, 0, 8, 2, '#7a6a6a');
    d.r(8, 20, 20, 14, '#1a0c08'); d.r(10, 24, 16, 10, '#e85a1a'); d.r(12, 27, 12, 7, '#ffa030'); d.r(15, 30, 6, 4, '#fff0a0');
  }, '#0e0806');

  Spr.pedestal = makeSprite(28, 26, (d) => {
    d.r(2, 20, 24, 6, '#e8e0f0'); d.r(2, 20, 24, 1, '#ffffff'); d.r(2, 24, 24, 2, '#b8b0c8');
    d.r(7, 8, 14, 12, '#d8d0e8'); d.r(7, 8, 3, 12, '#ffffff'); d.r(18, 8, 3, 12, '#a8a0b8');
    d.r(4, 4, 20, 4, '#e8e0f0'); d.r(4, 4, 20, 1, '#ffffff'); d.r(5, 6, 18, 1, '#c8102e');
  }, '#2a2238');

  Spr.crown = makeSprite(16, 12, (d) => {
    d.r(1, 5, 14, 6, '#f0c040'); d.r(1, 1, 2, 4, '#f0c040'); d.r(7, 0, 2, 5, '#f0c040'); d.r(13, 1, 2, 4, '#f0c040');
    d.r(1, 9, 14, 2, '#b08020'); d.r(2, 6, 12, 1, '#fff4b0');
    d.r(3, 7, 2, 2, '#e03a3a'); d.r(7, 7, 2, 2, '#3a8af0'); d.r(11, 7, 2, 2, '#3ac04a');
  }, '#3a2008');

  Spr.torch = makeSprite(8, 18, (d) => {
    d.r(3, 6, 2, 12, '#6a4422'); d.r(1, 4, 6, 3, '#4a4a5a'); d.r(1, 4, 6, 1, '#7a7a8a');
  }, '#1a0c08');

  // HUD icons
  const HEART = ['.##...##.', '####.####', '#########', '#########', '.#######.', '..#####..', '...###...', '....#....'];
  Spr.heart = ['full', 'half', 'empty'].map((k) => makeSprite(9, 8, (d) => {
    HEART.forEach((row, y) => {
      for (let x = 0; x < 9; x++) {
        if (row[x] !== '#') continue;
        const red = k === 'full' || (k === 'half' && x < 5);
        d.p(x, y, red ? '#e83a4a' : '#4a3048');
      }
    });
    if (k !== 'empty') { d.r(1, 1, 2, 1, '#ffb0b8'); d.r(1, 2, 1, 1, '#ffb0b8'); }
  }, '#140c1c'));

  // class icons for HUD (8x8)
  Spr.classIcon = {};
  const icons = {
    knight: (d) => { d.r(3, 0, 2, 6, '#e8eef8'); d.r(1, 5, 6, 1, '#f0c040'); d.r(3, 6, 2, 2, '#8a5a2a'); },
    ranger: (d) => { d.line(1, 0, 5, 3, '#b07a3a'); d.line(5, 4, 1, 7, '#b07a3a'); d.r(1, 0, 1, 8, '#f0e8d0'); d.r(1, 3, 6, 1, '#c8a060'); },
    rogue: (d) => { d.line(1, 7, 6, 2, '#e0e8f8'); d.line(1, 2, 6, 7, '#e0e8f8'); d.r(0, 6, 2, 2, '#8a5a3a'); d.r(6, 6, 2, 2, '#8a5a3a'); },
    wizard: (d) => { d.r(3, 2, 1, 6, '#8a5a2a'); d.r(2, 0, 3, 3, '#5af0f8'); d.r(5, 1, 1, 1, '#ffffff'); d.r(1, 3, 1, 1, '#ffffff'); },
    monk: (d) => { d.r(1, 2, 6, 5, '#f4ecd8'); d.r(1, 2, 6, 1, '#ffffff'); d.r(2, 4, 1, 3, '#c8bca0'); d.r(4, 4, 1, 3, '#c8bca0'); d.r(0, 4, 1, 2, '#f4ecd8'); },
  };
  for (const k in icons) Spr.classIcon[k] = makeSprite(8, 8, icons[k], '#140c1c');
}

/* ---------- runtime-drawn animated bits ---------- */

function drawFlame(g, x, y, t, scale) {
  // x,y = base centre. scale 1 = campfire, 0.5 = torch
  const s = scale || 1;
  const f = Math.floor(t / 5) % 3;
  const hts = [[10, 7, 4], [9, 8, 5], [11, 6, 4]][f];
  const d = painter(g);
  const w = Math.max(2, Math.round(8 * s));
  d.r(x - w / 2, y - hts[0] * s, w, hts[0] * s, '#e8501a');
  d.r(x - w / 2 + 1, y - hts[1] * s - 2 * s, w - 2, hts[1] * s, '#ff9a2a');
  d.r(x - w / 2 + 2 * s, y - hts[2] * s - 3 * s, Math.max(1, w - 4 * s), hts[2] * s, '#fff0a0');
  d.p(x - 1 + (f - 1), y - hts[0] * s - 3 * s, '#ffcf50');
}

function drawBanner(g, x, y, w, h, color, t, emblem) {
  // hanging cloth banner with a swallow-tail and a simple emblem
  const d = painter(g);
  const sway = Math.round(Math.sin(t * 0.05) * 0.8);
  d.r(x - 1, y - 1, w + 2, 2, '#6a4422');
  d.r(x, y, w, h, '#140c1c');
  d.r(x + 1, y + 1, w - 2, h - 2, color);
  d.r(x + 1, y + 1, 1, h - 2, shade(color, 0.3));
  d.r(x + w - 2, y + 1, 1, h - 2, shade(color, -0.35));
  // swallow tail
  const mid = x + w / 2;
  d.tri(x + 1, y + h - 1, mid, y + h - 6, mid, y + h - 1, '#140c1c');
  d.tri(x + w - 2, y + h - 1, mid, y + h - 6, mid, y + h - 1, '#140c1c');
  d.r(x + 1 + sway, y + h - 1, 2, 3, color); d.r(x + w - 3 + sway, y + h - 1, 2, 3, color);
  if (emblem) {
    d.r(mid - 3, y + 5, 6, 6, '#f8e8b0');
    d.r(mid - 2, y + 6, 4, 4, shade(color, -0.25));
    d.r(mid - 1, y + 7, 2, 2, '#f8e8b0');
  }
}
