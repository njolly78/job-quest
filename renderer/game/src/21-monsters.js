/* ==========================================================================
 * 21-monsters.js — enemy + boss sprites (code-drawn, outlined, mirrored)
 * All drawn facing RIGHT; [0] = right, [1] = left.
 * ======================================================================== */

/** Build a sprite from a draw function: { r, l, fr, fl, w, h } */
function makeSprite(w, h, draw, outline) {
  const c = makeCanvas(w, h);
  draw(painter(ctx2d(c)));
  if (outline !== false) outlineCanvas(c, outline || '#140c1c');
  const l = flipCanvas(c);
  return { r: c, l, fr: silhouette(c, '#ffffff'), fl: silhouette(l, '#ffffff'), w, h };
}

/* The bot's and the Gatekeeper's walk (user 2026-12-24: "Sprites still look awkward walking/running"): it was one foot
 * lifting and then the other, on the spot, by the clock, while they slid along. Now four frames, picked by the ground
 * covered (foeStep, 50-entities.js), and a foot that is down goes back FOE_STEP_PX a frame, as the ground does. near and
 * far: px each foot is ahead of where it stands; up: how far it is lifted; dip: the body coming down as a foot lands. */
const FOE_STEP_PX = 2, FOE_STAND = { near: 0, nearUp: 0, far: 0, farUp: 0, dip: 0 };
const FOE_STEP = [
  { near: 2, nearUp: 0, far: -2, farUp: 0, dip: 1 }, { near: 0, nearUp: 0, far: 0, farUp: 2, dip: 0 },
  { near: -2, nearUp: 0, far: 2, farUp: 0, dip: 1 }, { near: 0, nearUp: 2, far: 0, farUp: 0, dip: 0 },
];

const Spr = {}; // filled by buildMonsterSprites()/buildPropSprites()

function buildMonsterSprites() {
  if (Spr.slime) return;

  /* ---- ATS Slime: teal jelly with a scanner visor and a swallowed resume (with a red reject mark) inside
   *      (the resume replaced a barcode belly, 2026-12-19: the joke has to show) ---- */
  Spr.slime = [[8, 10, 6, 5], [8, 11, 7, 4], [8, 9, 5, 6]].map(([cx, cy, rx, ry]) => makeSprite(16, 16, (d) => {
    d.ellipse(cx, cy, rx, ry, '#36b89a'); d.r(cx - rx, cy, rx * 2 + 1, 15 - cy, '#36b89a');
    d.r(cx - rx, 14, rx * 2 + 1, 1, '#22806a'); d.r(cx + rx - 1, cy, 1, 15 - cy, '#28927a');
    d.r(cx - rx + 2, cy - ry + 1, 2, 2, '#b4f4e0'); d.r(cx - rx + 1, cy - ry + 3, 1, 1, '#b4f4e0');
    d.r(cx - rx + 1, cy - 2, rx * 2 - 1, 2, '#26304a'); d.r(cx - rx + 1, cy - 2, rx * 2 - 1, 1, '#3a4868');
    const ph = Math.min(4, 14 - (cy + 1)); // the page, seen through the jelly
    d.r(cx - 2, cy + 1, 5, ph, '#dcf6ee'); d.r(cx - 1, cy + 2, 3, 1, '#6aa898'); if (ph > 2) d.r(cx - 1, cy + 3, 2, 1, '#6aa898');
    d.p(cx + 2, cy + 1, '#e03a3a'); d.p(cx + 1, cy + 2, '#e03a3a');
  }));

  /* ---- Ghosting Ghost (small): sheet ghost with blue "read receipt" eyes ---- */
  const ghostDraw = (d, f, s) => {
    const k = s; // scale factor helper for the big version
    d.disk(8 * k, 7 * k, 6 * k, '#f2f2ff'); d.r(2 * k, 7 * k, 13 * k, 6 * k, '#f2f2ff');
    d.r(12 * k, 5 * k, 2 * k, 8 * k, '#c4c4ec'); d.r(2 * k, 12 * k, 13 * k, 1 * k, '#c4c4ec');
    const bumps = f ? [3, 7, 11] : [2, 6, 10, 13];
    for (const b of bumps) d.r(b * k, 13 * k, 2 * k, 2 * k, '#f2f2ff');
    const tick = (x, y, c) => { d.r(x * k, (y + 1) * k, k, k, c); d.r((x + 1) * k, (y + 2) * k, k, k, c); d.r((x + 2) * k, (y + 1) * k, k, k, c); d.r((x + 3) * k, y * k, k, k, c); };
    tick(4, 5, '#3a8af0'); tick(8, 5, '#3a8af0');
    d.r(7 * k, 10 * k, 2 * k, 1 * k, '#6a6aa0');
    d.r(4 * k, 9 * k, 1 * k, 1 * k, '#ffb0c8'); d.r(11 * k, 9 * k, 1 * k, 1 * k, '#ffb0c8');
  };
  Spr.ghost = [0, 1].map((f) => makeSprite(16, 16, (d) => ghostDraw(d, f, 1)));
  Spr.bigGhost = [0, 1].map((f) => makeSprite(32, 32, (d) => ghostDraw(d, f, 2), '#2a2050'));

  /* ---- Auto-Reject Bot: boxy robot with a red NO stamp ---- */
  // (0 standing, 2 holding the stamp out, 3 to 6 its walk: FOE_STEP)
  Spr.bot = [0, 1, 2, 3, 4, 5, 6].map((f) => makeSprite(16, 16, (d) => {
    const st = f > 2 ? FOE_STEP[f - 3] : FOE_STAND, leg = (x, lift, c, foot) => { d.r(x, 11, 3, 4 - lift, c); d.r(x, 14 - lift, 4, 1, foot); };
    leg(9 + st.far, st.farUp, '#434b5c', '#2a2f3c'); leg(4 + st.near, st.nearUp, '#6a7488', '#3a4050');
    if (st.dip) { const D = d, k = 1; d = { r: (x, y, w, h, c) => D.r(x, y + k, w, h, c) }; } // (the body comes down as a foot lands)
    d.r(7, 0, 2, 2, '#ff3a3a'); d.r(8, 2, 1, 1, '#5a6478');
    d.r(3, 3, 10, 9, '#9aa4b8'); d.r(3, 3, 10, 1, '#d8e0f0'); d.r(3, 3, 1, 9, '#c0c8d8');
    d.r(12, 4, 1, 8, '#5a6478'); d.r(4, 11, 9, 1, '#5a6478');
    d.r(5, 5, 7, 3, '#1a1a2a'); d.r(9, 6, 2, 1, '#ff3a3a'); d.r(6, 6, 1, 1, '#5a1a1a');
    d.r(5, 9, 6, 1, '#5a6478'); d.r(6, 9, 1, 1, '#c0c8d8'); d.r(8, 9, 1, 1, '#c0c8d8');
    if (f === 2) { d.r(12, 6, 3, 2, '#7a84a0'); d.r(14, 3, 2, 7, '#e03030'); d.r(13, 5, 1, 3, '#8a5a3a'); }
    else { d.r(13, 7, 2, 3, '#7a84a0'); d.r(13, 10, 1, 2, '#8a5a3a'); d.r(12, 12, 4, 2, '#e03030'); }
  }));

  /* ---- Buzzword Bat ---- */
  Spr.bat = [0, 1].map((f) => makeSprite(18, 14, (d) => {
    if (f === 0) { d.tri(6, 7, 0, 1, 3, 8, '#b07ae0'); d.tri(11, 7, 17, 1, 14, 8, '#b07ae0'); d.line(6, 7, 0, 1, '#5a2a88'); d.line(11, 7, 17, 1, '#5a2a88'); }
    else { d.tri(6, 7, 0, 12, 4, 7, '#b07ae0'); d.tri(11, 7, 17, 12, 13, 7, '#b07ae0'); d.line(6, 7, 0, 12, '#5a2a88'); d.line(11, 7, 17, 12, '#5a2a88'); }
    d.ellipse(8, 7, 3, 3, '#8a4ac8'); d.r(7, 8, 3, 2, '#b88ae8');
    d.r(6, 3, 1, 2, '#8a4ac8'); d.r(10, 3, 1, 2, '#8a4ac8');
    d.r(7, 6, 1, 1, '#ffe040'); d.r(10, 6, 1, 1, '#ffe040');
    // a corporate necktie on a white collar (2026-12-19)
    d.p(7, 9, '#ffffff'); d.p(10, 9, '#ffffff');
    d.r(8, 9, 2, 1, '#ff4a4a'); d.r(8, 10, 2, 2, '#d02a3a'); d.p(8, 12, '#d02a3a');
  }));

  /* ---- Lowball Goblin ---- */
  Spr.goblin = [0, 1, 2].map((f) => makeSprite(16, 18, (d) => {
    const dy = f === 1 ? 2 : 0;
    // coin sack (behind, left)
    d.r(1, 10 + dy, 4, 5, '#c8a060'); d.r(2, 9 + dy, 2, 1, '#8a6a3a'); d.r(2, 11 + dy, 2, 2, '#f0c040');
    // legs
    if (f === 1) { d.r(5, 15, 3, 2, '#6a4a2a'); d.r(9, 15, 3, 2, '#6a4a2a'); }
    else { d.r(5, 14, 2, 3, '#6a4a2a'); d.r(9, 14, 2, 3, '#6a4a2a'); }
    d.r(4, 16, 4, 1, '#3a2a1a'); d.r(9, 16, 4, 1, '#3a2a1a');
    // body + vest
    d.r(5, 9 + dy, 7, 6 - dy, '#6ab04a'); d.r(5, 9 + dy, 7, 4, '#7a4a2a'); d.r(8, 9 + dy, 1, 4, '#f0c040');
    // head
    d.r(4, 2 + dy, 9, 7, '#6ab04a'); d.r(5, 1 + dy, 7, 1, '#6ab04a'); d.r(4, 2 + dy, 2, 7, '#4a8a32');
    d.r(1, 4 + dy, 3, 2, '#6ab04a'); d.r(0, 3 + dy, 2, 1, '#6ab04a'); d.r(13, 4 + dy, 3, 2, '#6ab04a'); d.r(15, 3 + dy, 1, 1, '#6ab04a');
    d.r(8, 4 + dy, 2, 2, '#ffe040'); d.r(11, 4 + dy, 2, 2, '#ffe040'); d.r(9, 5 + dy, 1, 1, '#1a1020'); d.r(12, 5 + dy, 1, 1, '#1a1020');
    d.r(7, 3 + dy, 3, 1, '#2e5a1e'); d.r(11, 3 + dy, 2, 1, '#2e5a1e');
    d.r(12, 6 + dy, 2, 1, '#4a8a32');
    d.r(8, 7 + dy, 5, 1, '#3a1a1a'); d.r(9, 7 + dy, 1, 1, '#ffffff'); d.r(11, 7 + dy, 1, 1, '#ffffff');
    // arms
    if (f === 2) { d.r(12, 6, 2, 4, '#6ab04a'); d.r(12, 3, 3, 3, '#f0c040'); d.r(13, 4, 1, 1, '#b08020'); }
    else { d.r(12, 8 + dy, 2, 3, '#6ab04a'); d.r(13, 5 + dy, 3, 3, '#c87a3a'); d.p(14, 6 + dy, '#f0a868'); } // holds up one penny: the offer
  }));

  /* ---- Coins (collectible, 4-frame spin) ---- */
  Spr.coin = [0, 1, 2, 3].map((f) => makeSprite(8, 8, (d) => {
    const w = [6, 4, 2, 4][f];
    const x = 4 - w / 2;
    d.r(x, 1, w, 6, '#f0c040'); d.r(x + 1, 0, Math.max(1, w - 2), 8, '#f0c040');
    if (w > 2) { d.r(x + w - 1, 1, 1, 6, '#b08020'); d.r(x + 1, 1, 1, 2, '#fff4b0'); d.r(x + w / 2, 2, 1, 4, '#d09a28'); }
    else d.r(x, 1, 1, 6, '#fff4b0');
  }, '#5a3a10'));

  /* ================= BOSSES ================= */

  /* Phone Screen Imp — small red imp with a ringing phone */
  Spr.imp = [0, 1, 2, 3].map((f) => makeSprite(26, 26, (d) => {
    const wingUp = f === 0 || f === 3;
    // wings
    if (wingUp) { d.tri(9, 10, 1, 2, 4, 12, '#5a2a6a'); d.line(9, 10, 1, 2, '#3a1a4a'); }
    else { d.tri(9, 11, 0, 16, 5, 11, '#5a2a6a'); d.line(9, 11, 0, 16, '#3a1a4a'); }
    // tail
    d.line(8, 18, 3, 21, '#982828'); d.tri(1, 20, 4, 19, 3, 23, '#982828');
    const lean = f === 2 ? 2 : 0;
    // legs
    d.r(9 + lean, 19, 3, 5, '#b02a2a'); d.r(14 + lean, 19, 3, 5, '#b02a2a'); d.r(9 + lean, 23, 4, 1, '#3a1010'); d.r(14 + lean, 23, 4, 1, '#3a1010');
    // body
    d.ellipse(13 + lean, 15, 5, 5, '#d83a3a'); d.ellipse(14 + lean, 16, 3, 3, '#f08a6a');
    // head
    d.disk(14 + lean, 8, 5, '#d83a3a'); d.r(10 + lean, 9, 2, 3, '#b02a2a');
    d.tri(10 + lean, 4, 8 + lean, 0, 12 + lean, 4, '#f0e0c0'); d.tri(16 + lean, 4, 19 + lean, 0, 18 + lean, 5, '#f0e0c0');
    d.r(15 + lean, 7, 2, 2, '#ffe040'); d.r(17 + lean, 7, 2, 2, '#ffe040'); d.r(16 + lean, 8, 1, 1, '#1a1020'); d.r(18 + lean, 8, 1, 1, '#1a1020');
    d.r(15 + lean, 11, 4, 1, '#3a1010'); d.r(16 + lean, 11, 1, 1, '#ffffff'); d.r(18 + lean, 11, 1, 1, '#ffffff');
    // arm + phone
    if (f === 3) { d.r(17 + lean, 9, 2, 5, '#d83a3a'); d.r(18, 3, 4, 7, '#1a1a2a'); d.r(19, 4, 2, 4, '#5af07a'); }
    else { d.r(17 + lean, 14, 4, 2, '#d83a3a'); d.r(20 + lean, 11, 3, 6, '#1a1a2a'); d.r(21 + lean, 12, 1, 3, '#5af07a'); }
  }));

  /* Panel Hydra — body + three heads (each a separate sprite) */
  Spr.hydraBody = makeSprite(48, 40, (d) => {
    d.ellipse(26, 26, 20, 13, '#2e8a7a'); d.r(6, 26, 41, 12, '#2e8a7a');
    d.ellipse(22, 30, 13, 7, '#e8dca0'); for (let x = 12; x < 34; x += 4) d.r(x, 25, 1, 11, '#c8b878');
    for (let i = 0; i < 6; i++) d.r(30 + i * 3, 16 + (i % 2) * 2, 2, 2, '#4ab0a0');
    d.r(8, 36, 8, 4, '#1e6a5e'); d.r(32, 36, 8, 4, '#1e6a5e'); d.r(8, 39, 2, 1, '#f0e0c0'); d.r(11, 39, 2, 1, '#f0e0c0'); d.r(32, 39, 2, 1, '#f0e0c0'); d.r(35, 39, 2, 1, '#f0e0c0');
    d.tri(44, 26, 48, 18, 47, 30, '#2e8a7a');
  });
  const hydraHead = (open, dead, col, colD) => makeSprite(22, 16, (d) => {
    d.r(2, 3, 12, 10, col); d.r(1, 5, 2, 6, col); d.r(2, 3, 12, 2, shade(col, 0.25));
    d.tri(4, 3, 2, 0, 7, 3, '#f0e0c0'); d.tri(9, 3, 9, 0, 12, 3, '#f0e0c0');
    if (open) { d.r(12, 4, 9, 4, col); d.r(12, 10, 9, 4, colD); d.r(13, 8, 8, 2, '#5a1020'); d.r(14, 7, 1, 1, '#ffffff'); d.r(17, 7, 1, 1, '#ffffff'); d.r(15, 10, 1, 1, '#ffffff'); }
    else { d.r(12, 5, 9, 7, col); d.r(12, 10, 9, 2, colD); d.r(19, 6, 1, 1, '#1a1020'); d.r(13, 10, 7, 1, '#3a1a1a'); }
    if (dead) { d.r(7, 5, 1, 1, '#1a1020'); d.r(9, 7, 1, 1, '#1a1020'); d.r(9, 5, 1, 1, '#1a1020'); d.r(7, 7, 1, 1, '#1a1020'); d.r(8, 6, 1, 1, '#1a1020'); }
    else { d.r(7, 5, 3, 3, '#ffe040'); d.r(8, 6, 2, 2, '#1a1020'); }
  });
  const hydraCols = [['#3aa86a', '#26784a'], ['#2e8a9a', '#1e5a6a'], ['#8a5ac8', '#5a3a8a']];
  Spr.hydraHead = hydraCols.map(([c, cd]) => [hydraHead(false, false, c, cd), hydraHead(true, false, c, cd), hydraHead(false, true, shade(c, -0.3), shade(cd, -0.3))]);

  /* Technical Golem */
  const golem = (pose) => makeSprite(52, 54, (d) => {
    const crouch = pose === 'pound' ? 4 : 0;
    const by = crouch;
    const stone = '#8a8478', dark = '#5a564e', lite = '#b8b2a4', moss = '#5a9a3a';
    // legs
    d.r(14, 42, 9, 11, dark); d.r(29, 42, 9, 11, dark); d.r(13, 50, 11, 3, '#3e3a34'); d.r(28, 50, 11, 3, '#3e3a34');
    // torso
    d.r(10, 18 + by, 32, 26, stone); d.r(10, 18 + by, 32, 3, lite); d.r(10, 18 + by, 3, 26, lite); d.r(39, 20 + by, 3, 24, dark);
    d.r(12, 30 + by, 28, 1, dark); d.r(25, 21 + by, 1, 9, dark); d.r(18, 31 + by, 1, 12, dark); d.r(33, 31 + by, 1, 12, dark);
    d.r(12, 18 + by, 6, 3, moss); d.r(34, 18 + by, 8, 2, moss); d.r(11, 40 + by, 4, 2, moss);
    // core socket
    d.r(21, 24 + by, 10, 10, '#3e3a34');
    if (pose === 'stun') { d.r(22, 25 + by, 8, 8, '#ff4a6a'); d.r(24, 27 + by, 4, 4, '#ffd0d8'); }
    else { d.r(22, 25 + by, 8, 8, '#2a6a8a'); d.r(24, 27 + by, 4, 4, '#5af0f8'); }
    // head
    d.r(19, 8 + by, 14, 11, stone); d.r(19, 8 + by, 14, 2, lite); d.r(31, 9 + by, 2, 10, dark);
    if (pose === 'stun') { d.r(22, 12 + by, 1, 1, '#1a1020'); d.r(24, 12 + by, 1, 1, '#1a1020'); d.r(23, 13 + by, 1, 1, '#1a1020'); d.r(27, 12 + by, 1, 1, '#1a1020'); d.r(29, 12 + by, 1, 1, '#1a1020'); d.r(28, 13 + by, 1, 1, '#1a1020'); }
    else { d.r(22, 12 + by, 3, 2, '#ffa030'); d.r(27, 12 + by, 3, 2, '#ffa030'); }
    d.r(22, 16 + by, 8, 1, dark);
    // arms
    if (pose === 'raise') {
      d.r(3, 2, 9, 20, stone); d.r(40, 2, 9, 20, stone); d.r(1, 0, 13, 9, dark); d.r(38, 0, 13, 9, dark); d.r(2, 1, 11, 2, lite); d.r(39, 1, 11, 2, lite);
    } else if (pose === 'pound') {
      d.r(2, 22 + by, 9, 18, stone); d.r(41, 22 + by, 9, 18, stone); d.r(0, 42, 13, 11, dark); d.r(39, 42, 13, 11, dark); d.r(1, 42, 11, 2, lite); d.r(40, 42, 11, 2, lite);
    } else {
      const sw = pose === 'idle1' ? 1 : 0;
      d.r(2, 20 + by + sw, 9, 18, stone); d.r(41, 20 + by - sw, 9, 18, stone); d.r(1, 36 + sw, 11, 10, dark); d.r(40, 36 - sw, 11, 10, dark);
      d.r(2, 20 + by + sw, 9, 2, lite); d.r(41, 20 + by - sw, 9, 2, lite);
    }
  }, '#1e1a16');
  Spr.golem = { idle0: golem('idle0'), idle1: golem('idle1'), raise: golem('raise'), pound: golem('pound'), stun: golem('stun') };

  /* Hiring Manager Dragon — red dragon wearing a blue necktie */
  const dragon = (pose) => makeSprite(66, 46, (d) => {
    const red = '#c83a2a', dark = '#8a2218', belly = '#f0c070', wing = '#e86a4a';
    // wings (behind)
    if (pose === 'fly0') { d.tri(24, 18, 14, 0, 38, 14, wing); d.line(24, 18, 14, 0, dark); d.line(14, 0, 38, 14, dark); d.line(20, 9, 28, 16, dark); }
    else if (pose === 'fly1' || pose === 'breath') { d.tri(24, 18, 10, 40, 36, 22, wing); d.line(24, 18, 10, 40, dark); d.line(17, 30, 30, 22, dark); }
    else { d.tri(22, 14, 18, 4, 34, 16, wing); }
    // tail
    d.tri(2, 24, 18, 20, 18, 28, red); d.tri(0, 20, 5, 22, 2, 27, dark);
    // body
    d.ellipse(28, 26, 12, 9, red); d.ellipse(30, 29, 8, 5, belly);
    for (let x = 24; x < 37; x += 3) d.r(x, 26, 1, 8, '#d8a050');
    // legs
    d.r(22, 33, 5, 8, dark); d.r(32, 33, 5, 8, dark); d.r(21, 40, 7, 2, '#5a1610'); d.r(31, 40, 7, 2, '#5a1610');
    // neck + head
    d.r(36, 14, 8, 12, red); d.r(38, 16, 5, 10, belly);
    d.r(40, 6, 14, 10, red); d.r(40, 6, 14, 2, '#e85a4a');
    d.tri(42, 6, 40, 0, 45, 6, '#f0e0c0'); d.tri(47, 6, 48, 0, 50, 6, '#f0e0c0');
    d.r(48, 8, 3, 3, '#ffe040'); d.r(50, 9, 1, 2, '#1a1020');
    if (pose === 'breath') { d.r(53, 8, 10, 3, red); d.r(53, 13, 10, 3, dark); d.r(53, 11, 10, 2, '#5a1020'); d.r(55, 11, 1, 1, '#ffffff'); d.r(59, 11, 1, 1, '#ffffff'); }
    else { d.r(53, 9, 9, 6, red); d.r(53, 13, 9, 2, dark); d.r(60, 10, 1, 1, '#1a1020'); d.r(55, 14, 5, 1, '#3a1010'); }
    // necktie + collar
    d.r(37, 17, 7, 2, '#ffffff'); d.r(39, 19, 3, 2, '#2a5ad8'); d.r(39, 21, 3, 6, '#2a5ad8'); d.r(40, 27, 1, 1, '#2a5ad8'); d.r(40, 20, 1, 6, '#5a8af8');
    // front wing tip
    if (pose === 'fly0') d.tri(30, 18, 34, 2, 44, 14, shade(wing, 0.15));
  }, '#2a0c08');
  Spr.dragon = { fly0: dragon('fly0'), fly1: dragon('fly1'), breath: dragon('breath'), land: dragon('land') };

  /* Final Round Lich */
  Spr.lich = [0, 1, 2].map((f) => makeSprite(34, 46, (d) => {
    const robe = '#3a2a5a', robeD = '#261a3e', trim = '#8a6ad8';
    // robe (tattered)
    for (let y = 14; y < 42; y++) {
      const t = (y - 14) / 28, x0 = Math.round(lerp(11, 5, t)), x1 = Math.round(lerp(23, 28, t));
      d.r(x0, y, x1 - x0, 1, robe); d.r(x0, y, 2, 1, robeD);
    }
    for (let i = 0; i < 6; i++) d.r(6 + i * 4, 42 + ((i + f) % 2), 3, 2 + ((i + f) % 2), robe);
    d.r(15, 16, 3, 24, trim); d.r(16, 16, 1, 24, '#b8a0f0');
    // hood + skull
    d.disk(17, 10, 7, robeD); d.r(10, 10, 15, 6, robeD);
    d.r(13, 6, 9, 9, '#e8e4d0'); d.r(14, 5, 7, 1, '#e8e4d0'); d.r(13, 12, 9, 3, '#c8c4b0');
    d.r(15, 8, 2, 2, '#1a1020'); d.r(19, 8, 2, 2, '#1a1020'); d.r(15, 8, 1, 1, '#7af07a'); d.r(19, 8, 1, 1, '#7af07a');
    d.r(17, 11, 1, 1, '#1a1020'); for (let x = 14; x < 21; x += 2) d.r(x, 13, 1, 2, '#1a1020');
    // crown
    d.r(13, 3, 9, 2, '#f0c040'); d.r(13, 1, 1, 2, '#f0c040'); d.r(17, 0, 1, 3, '#f0c040'); d.r(21, 1, 1, 2, '#f0c040'); d.r(17, 3, 1, 1, '#e03a3a');
    // arm + staff
    const up = f === 2 ? -6 : f;
    d.r(23, 18, 4, 3, robe); d.r(26, 19 + up * 0.3, 2, 2, '#e8e4d0');
    d.r(28, 4 + up, 1, 38, '#5a3a2a'); d.disk(28, 3 + up, 3, '#7af07a'); d.r(27, 2 + up, 1, 1, '#ffffff');
  }, '#0e0818'));

  // Projectile / effect sprites (small, outlined)
  Spr.arrow = makeSprite(12, 5, (d) => { d.r(2, 2, 8, 1, '#a0682a'); d.r(10, 1, 1, 3, '#e8eef8'); d.r(11, 2, 1, 1, '#e8eef8'); d.r(0, 1, 2, 1, '#ffffff'); d.r(0, 3, 2, 1, '#e04040'); });
  // the rogue's thrown dagger (user request 2026-12-22: "less like a tanto flipping through the air and more like a
  // kunai or actual dagger flying straight"): a kunai pointing right, ring pommel, wrapped grip, leaf blade; it no
  // longer spins and is turned to the way it flies (drawProjectile)
  Spr.kunai = makeSprite(14, 5, (d) => {
    d.r(0, 1, 3, 1, '#b8bcc8'); d.r(0, 3, 3, 1, '#8a8e9a'); d.p(0, 2, '#b8bcc8'); d.p(2, 2, '#8a8e9a'); // ring
    d.r(3, 2, 4, 1, '#3a2a4a'); d.p(4, 2, '#8a6aaa'); d.p(6, 2, '#8a6aaa');                          // wrapped grip
    d.r(7, 1, 1, 3, '#8a8e9a');                                                                    // guard
    d.r(8, 1, 4, 3, '#e0e8f8'); d.r(8, 3, 4, 1, '#9aa4b8'); d.r(9, 1, 2, 1, '#ffffff'); d.r(12, 2, 2, 1, '#e0e8f8'); // blade
  });
  Spr.fireball = [0, 1].map((f) => makeSprite(12, 12, (d) => {
    d.disk(6, 6, 4 + f, '#ff7a1a'); d.disk(7, 6, 3, '#ffc030'); d.disk(7, 6, 1, '#fff8c0');
    d.r(1 - f, 5, 2, 2, '#ff5a1a'); d.r(0, 7, 1, 1, '#ffa030');
  }, '#5a1a08'));
  Spr.stamp = makeSprite(16, 10, (d) => {
    d.r(1, 1, 14, 8, '#e03030'); d.r(1, 1, 14, 1, '#ff6a5a'); d.r(1, 8, 14, 1, '#a01818');
    // "NO"
    const N = [[3, 3], [3, 4], [3, 5], [3, 6], [4, 4], [5, 5], [6, 3], [6, 4], [6, 5], [6, 6]];
    const O = [[9, 3], [10, 3], [11, 3], [8, 4], [12, 4], [8, 5], [12, 5], [9, 6], [10, 6], [11, 6]];
    for (const [x, y] of N.concat(O)) d.p(x, y, '#ffffff');
  }, '#3a0808');
  Spr.badCoin = [0, 1].map((f) => makeSprite(8, 8, (d) => {
    d.disk(4, 4, 3, f ? '#c87a3a' : '#d88a4a'); d.r(2, 4, 5, 1, '#6a2a10'); d.r(3, 2, 1, 1, '#f8c890');
  }, '#3a1408'));
  Spr.ringWave = makeSprite(10, 12, (d) => {
    d.r(1, 2, 1, 8, '#5af0f8'); d.r(2, 1, 1, 1, '#5af0f8'); d.r(2, 10, 1, 1, '#5af0f8');
    d.r(4, 3, 1, 6, '#5af0f8'); d.r(5, 2, 1, 1, '#5af0f8'); d.r(5, 9, 1, 1, '#5af0f8');
    d.r(7, 4, 2, 4, '#c0faff');
  }, '#0a3040');
  Spr.question = makeSprite(10, 12, (d) => {
    d.disk(5, 5, 4, '#f070b0'); d.r(3, 9, 2, 2, '#f070b0');
    d.r(4, 2, 3, 1, '#ffffff'); d.r(6, 3, 1, 2, '#ffffff'); d.r(5, 5, 1, 1, '#ffffff'); d.r(5, 7, 1, 1, '#ffffff');
  }, '#4a0a28');
  Spr.typing = makeSprite(14, 9, (d) => {
    d.r(1, 1, 12, 6, '#f2f2ff'); d.r(2, 0, 10, 8, '#f2f2ff'); d.r(1, 7, 2, 2, '#f2f2ff');
    d.r(3, 3, 2, 2, '#6a6aa0'); d.r(6, 3, 2, 2, '#6a6aa0'); d.r(9, 3, 2, 2, '#6a6aa0');
  }, '#2a2050');
  Spr.skull = makeSprite(10, 10, (d) => {
    d.disk(5, 5, 4, '#7af07a'); d.r(3, 3, 4, 4, '#e8e4d0'); d.r(3, 4, 1, 1, '#1a1020'); d.r(6, 4, 1, 1, '#1a1020'); d.r(4, 6, 2, 1, '#1a1020');
  }, '#0a3010');
  Spr.orb = makeSprite(8, 8, (d) => { d.disk(4, 4, 3, '#b07af0'); d.disk(4, 4, 1, '#f0e0ff'); }, '#2a0a4a');
  Spr.dragonFire = [0, 1].map((f) => makeSprite(12, 12, (d) => {
    d.disk(6, 6, 4, '#e83a1a'); d.disk(6, 5, 2 + f, '#ffa030'); d.r(5, 4, 2, 2, '#fff0a0');
  }, '#4a0a04'));
}
