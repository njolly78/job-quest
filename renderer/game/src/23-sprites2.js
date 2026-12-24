/* ==========================================================================
 * 23-sprites2.js — Revision 2 sprites: new enemies (SPEC 7.7/7.8), their
 * projectiles, elite palette swaps, hazard parts, world-map and HUD icons.
 * All drawn facing RIGHT; makeSprite() gives { r, l, fr, fl }.
 * ======================================================================== */

function buildExtraSprites() {
  if (Spr.wisp) return;

  /* ---- Spam Wisp: a floating envelope with a ghostly flame tail ---- */
  Spr.wisp = [0, 1, 2].map((f) => makeSprite(16, 16, (d) => {
    const glow = f === 2;
    // tail (left), flickering
    if (f === 1) { d.tri(0, 9, 4, 5, 4, 12, '#8a7af0'); d.p(1, 9, '#c8c0ff'); }
    else { d.tri(0, 6, 4, 5, 4, 12, '#8a7af0'); d.p(1, 7, '#c8c0ff'); }
    d.r(4, 4, 11, 8, glow ? '#ffffff' : '#f4ecd0');
    d.line(4, 4, 9, 8, '#c8b890'); d.line(14, 4, 9, 8, '#c8b890');
    d.r(4, 11, 11, 1, '#c8b890');
    d.r(7, 7, 1, 2, '#3a2a4a'); d.r(12, 7, 1, 2, '#3a2a4a');
    d.r(9, 9, 2, 2, glow ? '#ff8a3a' : '#e03a3a');
  }));

  /* ---- Gatekeeper: armoured guard behind a tower shield ---- */
  const keeper = (pose) => makeSprite(20, 22, (d) => {
    const st = pose.startsWith('step') ? FOE_STEP[+pose[4]] : FOE_STAND, leg = (x, lift, c, foot) => { d.r(x, 16, 3, 5 - lift, c); d.r(x, 20 - lift, 4, 1, foot); };
    leg(9 + st.far, st.farUp, '#363042', '#1c1826'); leg(5 + st.near, st.nearUp, '#544e64', '#2a2436');
    if (st.dip) { const D = d; d = { r: (x, y, w, h, c) => D.r(x, y + 1, w, h, c), line: (x0, y0, x1, y1, c) => D.line(x0, y0 + 1, x1, y1 + 1, c) }; }
    // body: tabard
    d.r(4, 9, 9, 9, '#8a2a3a'); d.r(4, 9, 9, 1, '#b04a5a'); d.r(8, 10, 1, 7, '#f0c040');
    // helmet with visor slit
    d.r(4, 2, 8, 7, '#a8b0c4'); d.r(5, 1, 6, 1, '#c8d0e0'); d.r(4, 2, 1, 7, '#c8d0e0');
    d.r(7, 5, 5, 1, '#140c1c'); d.r(11, 4, 1, 3, '#6a7488');
    // (its club is drawn live, drawKeeperClub in 50-entities.js: here it was cut off overhead and hidden behind the
    // shield in the strike)
    // tower shield (lowered when recovering)
    const sy = pose === 'recover' ? 12 : 5;
    d.r(13, sy, 6, pose === 'recover' ? 9 : 15, '#8a94a8'); d.r(13, sy, 6, 1, '#c8d0e0'); d.r(18, sy, 1, pose === 'recover' ? 9 : 15, '#5a6478');
    d.line(14, sy + 2, 17, sy + 7, '#e03a3a'); d.line(14, sy + 3, 17, sy + 8, '#e03a3a');
    if (pose === 'recover') { d.r(2, 10, 2, 1, '#8ad0ff'); }
  });
  Spr.keeper = { walk0: keeper('walk0'), step0: keeper('step0'), step1: keeper('step1'), step2: keeper('step2'), step3: keeper('step3'), raise: keeper('raise'), strike: keeper('strike'), recover: keeper('recover') };

  /* ---- Unpaid Intern Imp: a red imp in a white collar with a lanyard badge, fetching someone's coffee
   *      (2026-12-19, user request: bigger, to show off its props). 16x16 art over the same 8x8 hitbox: the body is
   *      centred on the hitbox (column 6), the cup sticks out ahead ---- */
  Spr.intern = [0, 1].map((f) => makeSprite(16, 16, (d) => {
    const u = f ? 1 : 0; // a hop lifts everything above the legs
    const red = '#e0503a', redD = '#b8402e';
    d.p(1, 10 - u, redD); d.p(0, 11 - u, redD); d.r(0, 12 - u, 2, 1, redD); // tail
    d.r(2, 8 - u, 8, 5, red); d.r(2, 8 - u, 1, 5, redD); // body
    d.disk(6, 6 - u, 4, red); d.r(2, 5 - u, 1, 3, redD); // head
    d.r(3, 1 - u, 1, 3, '#ffd0a0'); d.p(2, 0 - u, '#ffd0a0'); d.r(9, 1 - u, 1, 3, '#ffd0a0'); d.p(10, 0 - u, '#ffd0a0'); // horns
    d.r(4, 4 - u, 2, 2, '#ffffff'); d.r(7, 4 - u, 2, 2, '#ffffff'); d.p(5, 5 - u, '#1a1020'); d.p(8, 5 - u, '#1a1020'); // eager eyes
    d.r(5, 8 - u, 3, 1, '#6a1a1a'); d.p(5, 8 - u, '#ffffff'); // nervous grin
    d.r(3, 10 - u, 6, 1, '#f4f4f4'); // white collar
    d.p(4, 11 - u, '#3a8af0'); d.p(7, 11 - u, '#3a8af0'); // lanyard
    d.r(4, 12 - u, 4, 2, '#f4f4f4'); d.r(5, 12 - u, 2, 1, '#3a8af0'); // badge
    d.r(10, 9 - u, 2, 2, red); // arm
    d.r(11, 5 - u, 4, 5, '#f0ece0'); d.r(11, 5 - u, 4, 1, '#6a3a1a'); d.r(11, 7 - u, 4, 1, '#c8843a'); d.p(15, 7 - u, '#f0ece0'); // coffee
    if (!f) { d.p(12, 3, '#e8e8f0'); d.p(13, 2, '#e8e8f0'); d.p(12, 1, '#e8e8f0'); } // steam
    if (f) { d.r(3, 13, 3, 2, '#a03a2a'); d.r(7, 13, 3, 2, '#a03a2a'); }
    else { d.r(3, 13, 2, 3, '#a03a2a'); d.r(7, 13, 2, 3, '#a03a2a'); }
  }));

  /* ---- Red Tape Spider: a bundle of paperwork tied with red tape and a wax seal, on spider legs
   *      (was a red body with a tape band; redrawn 2026-12-19 so the joke shows) ---- */
  Spr.spider = [0, 1, 2].map((f) => makeSprite(16, 12, (d) => {
    const lg = f === 1 ? 1 : 0;
    for (const [x0, x1] of [[2, 0], [3, 1], [12, 15], [13, 14]]) { d.line(x0 + 1, 5, x1, 2 + lg, '#3a1a1a'); d.line(x0 + 1, 7, x1, 10 - lg, '#3a1a1a'); }
    // a stack of forms, slightly askew, the top sheet lined with text (a crossed ribbon read as a gift box)
    const paper = f === 2 ? '#fffaf0' : '#f0e8d4';
    d.r(3, 4, 11, 6, '#c8b898'); d.r(4, 3, 10, 6, '#ddd2b8'); d.r(3, 2, 10, 6, paper);
    for (const ly of [3, 5]) d.r(5, ly, 6, 1, '#a89878');
    d.r(4, 8, 10, 1, '#b8a888'); // sheet edges below
    d.r(2, 6, 13, 2, '#d82a2a'); d.r(2, 6, 13, 1, '#ff5a4a'); // the red tape round the bundle
    d.r(7, 5, 3, 3, '#8a1a1a'); d.p(8, 6, '#d84a3a'); // wax seal on the tape
    d.r(10, 3, 1, 1, '#140c1c'); d.r(12, 3, 1, 1, '#140c1c'); // eyes peeking over the top
  }));

  /* ---- Job Scam Mimic: a coin chest with teeth ---- */
  const mimic = (pose) => makeSprite(18, 14, (d) => {
    const open = pose === 'open', tw = pose === 'twitch';
    d.r(1, 6, 16, 8, '#8a5a2a'); d.r(1, 6, 16, 1, '#b07a3a'); d.r(1, 12, 16, 1, '#5a3a1a');
    d.r(1, 9, 16, 1, '#f0c040');
    // a green "$$$" sticker where the lock should be: too good to be true (2026-12-19)
    d.r(7, 7, 5, 6, '#1e5a2e'); d.r(7, 7, 5, 1, '#2e7a3e');
    for (const [px, py] of [[9, 7], [9, 8], [10, 8], [8, 9], [9, 10], [10, 11], [8, 12], [9, 12], [9, 11]]) d.p(px, py, '#8aff8a');
    if (open) {
      d.r(1, 0, 16, 4, '#8a5a2a'); d.r(1, 0, 16, 1, '#b07a3a'); d.r(1, 3, 16, 1, '#f0c040');
      d.r(2, 4, 14, 2, '#5a0a14'); for (let x = 2; x < 16; x += 3) { d.p(x, 4, '#ffffff'); d.p(x + 1, 5, '#ffffff'); }
      d.r(12, 5, 4, 2, '#ff6a8a'); d.r(4, 1, 2, 2, '#fff0a0'); d.p(5, 2, '#140c1c'); d.r(11, 1, 2, 2, '#fff0a0'); d.p(12, 2, '#140c1c');
    } else {
      const lift = tw ? 1 : 0;
      d.r(1, 2 - lift, 16, 5, '#9a6a32'); d.r(1, 2 - lift, 16, 1, '#c08a4a'); d.r(1, 6 - lift, 16, 1, '#f0c040');
      if (tw) { d.r(3, 6, 12, 1, '#5a0a14'); d.p(5, 6, '#ffffff'); d.p(9, 6, '#ffffff'); d.p(13, 6, '#ffffff'); }
      d.r(4, 0 - lift, 2, 2, '#f0c040'); d.r(12, 0 - lift, 2, 2, '#f0c040'); // coins peeking out
    }
  });
  Spr.mimic = { closed: mimic('closed'), twitch: mimic('twitch'), open: mimic('open') };

  /* ---- Reorg Warlock: grey-purple corporate wizard with an org-chart staff ---- */
  Spr.warlock = [0, 1, 2].map((f) => makeSprite(18, 24, (d) => {
    const cast = f === 2;
    // robe
    d.tri(2, 22, 9, 8, 15, 22, '#5a5470'); d.r(5, 12, 8, 10, '#5a5470'); d.r(4, 21, 10, 2, '#3a3448');
    d.r(8, 12, 2, 10, '#8a5ad8'); // purple stole
    // hood + hat
    d.tri(4, 9, 8, 0, 12, 9, '#6a3aa8'); d.r(4, 8, 9, 2, '#6a3aa8'); d.p(8, 0, '#d8b0ff');
    d.r(6, 9, 5, 4, '#2a2238'); d.r(7, 10, 1, 1, cast ? '#ffffff' : '#c8a0ff'); d.r(9, 10, 1, 1, cast ? '#ffffff' : '#c8a0ff');
    // staff with org-chart rune (box with three branches)
    const sy = cast ? 0 : 4 + f;
    d.r(14, sy + 4, 1, 18 - sy, '#8a6a4a');
    d.r(12, sy, 5, 3, cast ? '#ffffff' : '#d8b0ff'); d.p(14, sy + 1, '#6a3aa8');
    d.r(12, sy + 3, 1, 1, '#d8b0ff'); d.r(16, sy + 3, 1, 1, '#d8b0ff');
    // hand
    d.r(12, cast ? 8 : 13, 2, 2, '#c8b8d8');
  }, '#1a1028'));

  /* ---- projectiles ---- */
  Spr.gunk = [0, 1].map((f) => makeSprite(9, 9, (d) => { d.disk(4, 4, 3, '#f0683a'); d.r(2, 2 + f, 2, 1, '#ffd8b0'); d.p(6, 6 - f, '#a8341a'); }, '#3a0e08')); // (not green, which means safe; not yellow, which is a coin)
  Spr.jargon = makeSprite(10, 10, (d) => { d.disk(5, 4, 4, '#3a2a4a'); d.tri(2, 7, 4, 7, 2, 9, '#3a2a4a'); d.r(3, 3, 1, 2, '#ffe040'); d.r(5, 3, 1, 2, '#ff6a6a'); d.p(5, 6, '#ff6a6a'); d.p(3, 6, '#ffe040'); d.r(7, 3, 1, 1, '#ffffff'); }, '#140c1c');
  Spr.receipt = [0, 1].map((f) => makeSprite(10, 10, (d) => {
    d.disk(5, 5, 4, f ? '#5aa2f5' : '#3a8af0');
    const tick = (x) => { d.p(x, 5, '#ffffff'); d.p(x + 1, 6, '#ffffff'); d.p(x + 2, 5, '#ffffff'); d.p(x + 3, 4, '#ffffff'); };
    tick(1); tick(4);
  }, '#0a2050'));
  Spr.envelope = makeSprite(10, 8, (d) => { d.r(1, 1, 8, 6, '#f4ecd0'); d.line(1, 1, 5, 4, '#a89870'); d.line(8, 1, 5, 4, '#a89870'); d.r(4, 5, 2, 1, '#e03a3a'); }, '#3a2a1a');
  Spr.web = makeSprite(11, 11, (d) => {
    d.line(1, 5, 9, 5, '#f0f0f0'); d.line(5, 1, 5, 9, '#f0f0f0'); d.line(2, 2, 8, 8, '#d8d8e0'); d.line(8, 2, 2, 8, '#d8d8e0');
    d.r(3, 3, 5, 1, '#c8c8d0'); d.r(3, 7, 5, 1, '#c8c8d0'); d.r(3, 3, 1, 5, '#c8c8d0'); d.r(7, 3, 1, 5, '#c8c8d0');
  }, '#3a3a48');
  Spr.rune = [0, 1].map((f) => makeSprite(9, 9, (d) => {
    d.tri(4, 0, 8, 4, 4, 8, f ? '#b07af0' : '#8a5ad8'); d.tri(4, 0, 0, 4, 4, 8, f ? '#b07af0' : '#8a5ad8');
    d.r(3, 3, 3, 1, '#f0e0ff'); d.r(4, 3, 1, 3, '#f0e0ff');
  }, '#2a0a4a'));
  Spr.spark = [0, 1].map((f) => makeSprite(7, 7, (d) => {
    if (f) { d.r(3, 0, 1, 7, '#ff8a3a'); d.r(0, 3, 7, 1, '#ff8a3a'); } else { d.line(1, 1, 5, 5, '#ff8a3a'); d.line(5, 1, 1, 5, '#ff8a3a'); }
    d.r(2, 2, 3, 3, '#fff0a0');
  }, '#5a1a04'));
  Spr.rock = makeSprite(11, 11, (d) => { d.disk(5, 5, 4, '#8a7a6a'); d.r(3, 2, 3, 2, '#b8a890'); d.r(6, 6, 2, 2, '#6a5a4a'); }, '#2a1a10');

  /* ---- hazard parts ---- */
  Spr.stalactite = makeSprite(10, 18, (d) => { d.tri(0, 0, 5, 17, 9, 0, '#6c7a8e'); d.tri(2, 0, 5, 12, 5, 0, '#9aaabe'); }, '#1a1424');
  Spr.icicle = makeSprite(8, 16, (d) => { d.tri(0, 0, 4, 15, 7, 0, '#c8e8ff'); d.tri(1, 0, 3, 10, 3, 0, '#ffffff'); }, '#3a5a7a');
  Spr.rubble = makeSprite(12, 10, (d) => { d.r(1, 1, 10, 8, '#a8988a'); d.r(1, 1, 10, 2, '#c8b8a8'); d.r(7, 5, 3, 3, '#7a6a5a'); d.p(3, 6, '#7a6a5a'); }, '#2a1a10');
  Spr.ember = [0, 1].map((f) => makeSprite(7, 9, (d) => { d.disk(3, 5, 3, '#e8501a'); d.disk(3, 5, 1 + f, '#ffd060'); d.p(3, 1, '#ff9a2a'); d.p(3, 2, '#ff9a2a'); }, '#4a0a04'));
  // thorn bramble (user request 2026-12-18: easier to spot, more menacing): a dark, red-veined bush bristling with
  // long pale spikes that have blood-red tips, outlined in near-black red so it stands out from the scenery bushes
  Spr.thorns = makeSprite(16, 13, (d) => {
    const spike = (bx, by, tx, ty) => { d.line(bx, by, tx, ty, '#e8dcc8'); d.line(bx + 1, by, tx + (tx > bx ? 0 : 1), ty + 1, '#b8a888'); d.p(tx, ty, '#ff2a3a'); };
    spike(3, 8, 0, 4); spike(5, 7, 3, 1); spike(8, 7, 8, 0); spike(10, 7, 12, 1); spike(12, 8, 15, 4); spike(6, 9, 5, 5); spike(10, 9, 11, 5);
    d.ellipse(8, 10, 7, 2, '#1e3a16'); d.ellipse(8, 9, 6, 2, '#2e4a1e');
    d.line(2, 10, 7, 8, '#5a1a2a'); d.line(8, 8, 13, 10, '#5a1a2a'); d.p(5, 10, '#8a1a2a'); d.p(11, 10, '#8a1a2a');
  }, '#2a0610');
  Spr.vent = makeSprite(16, 6, (d) => { d.r(1, 1, 14, 5, '#5e4e2a'); d.r(3, 0, 10, 2, '#8e783c'); d.r(5, 1, 6, 1, '#201808'); }, '#140c1c');
  Spr.nozzle = makeSprite(6, 10, (d) => { d.r(0, 1, 6, 8, '#5a5468'); d.r(0, 1, 6, 1, '#8a84a0'); d.r(0, 4, 2, 3, '#140c1c'); d.r(4, 0, 2, 10, '#3a3448'); }, '#140c1c');
  Spr.blade = makeSprite(18, 12, (d) => { d.ellipse(9, 6, 8, 5, '#c8d0e0'); d.ellipse(9, 6, 6, 3, '#e8eef8'); d.r(8, 0, 2, 4, '#5a5468'); d.r(2, 6, 14, 1, '#8a94a8'); }, '#140c1c');
  Spr.lily = makeSprite(26, 6, (d) => { d.ellipse(13, 3, 12, 2, '#3a8a4a'); d.ellipse(13, 2, 11, 1, '#5aaa5a'); d.tri(13, 3, 17, 1, 17, 4, '#2a5a2a'); d.r(5, 1, 2, 1, '#f8a8c8'); }, '#0a2010');
  Spr.pipe = makeSprite(12, 10, (d) => { d.r(2, 0, 8, 7, '#5a4a3a'); d.r(0, 6, 12, 4, '#6a5a4a'); d.r(0, 6, 12, 1, '#8a7a6a'); d.r(4, 9, 4, 1, '#ff8a2a'); }, '#140c1c');
  Spr.startPost = makeSprite(12, 26, (d) => {
    d.r(5, 6, 2, 20, '#6a4422'); d.r(1, 2, 10, 6, '#f8e8b0'); d.r(1, 2, 10, 1, '#ffffff'); d.r(1, 7, 10, 1, '#c8b880');
    d.r(3, 4, 6, 1, '#3a8a3a'); d.r(7, 3, 1, 3, '#3a8a3a'); // a little green arrow: GO
  }, '#140c1c');

  /* ---- world map icons ---- */
  Spr.mapFlag = makeSprite(12, 14, (d) => { d.r(2, 1, 1, 13, '#c8c0b0'); d.r(3, 1, 7, 5, '#e03a3a'); d.r(3, 1, 7, 1, '#ff8a8a'); d.r(1, 12, 4, 2, '#6a5a4a'); }, '#140c1c');
  Spr.mapTower = makeSprite(16, 20, (d) => {
    d.r(3, 5, 10, 15, '#8a84a0'); d.r(3, 5, 2, 15, '#b4aec8'); d.r(11, 5, 2, 15, '#5a5470');
    for (let x = 2; x < 14; x += 3) d.r(x, 2, 2, 3, '#8a84a0');
    d.r(5, 7, 6, 6, '#140c1c'); // window: the boss's face goes here
    d.r(6, 15, 4, 5, '#3a2a1a');
  }, '#140c1c');
  Spr.mapCastle = makeSprite(22, 20, (d) => {
    d.r(2, 8, 18, 12, '#f0c848'); d.r(2, 8, 18, 1, '#fff0a0'); d.r(17, 8, 3, 12, '#c89a28');
    d.r(1, 3, 5, 17, '#f0c848'); d.r(16, 3, 5, 17, '#f0c848'); d.r(8, 0, 6, 20, '#f8d860');
    for (const x of [1, 4, 16, 19]) d.r(x, 1, 2, 2, '#f0c848');
    d.r(10, 14, 3, 6, '#7a4a1a'); d.r(10, 4, 2, 3, '#7a4a1a');
    d.r(10, -1, 1, 2, '#e03a3a');
  }, '#3a2008');
  Spr.mapAnvil = makeSprite(14, 10, (d) => { d.r(1, 1, 12, 3, '#7a7a8a'); d.r(1, 1, 12, 1, '#b8b8c8'); d.r(4, 4, 6, 3, '#5a5a6a'); d.r(2, 7, 10, 3, '#4a4a5a'); d.r(0, 1, 2, 2, '#7a7a8a'); d.p(11, 0, '#ffd060'); d.p(12, -0, '#ff8a2a'); }, '#140c1c');
  Spr.mapGate = makeSprite(18, 18, (d) => {
    d.r(0, 3, 4, 15, '#6a6478'); d.r(14, 3, 4, 15, '#6a6478'); d.r(0, 1, 18, 4, '#8a84a0'); d.r(0, 1, 18, 1, '#b4aec8');
    for (let x = 5; x < 14; x += 2) d.r(x, 5, 1, 13, '#3a3448');
    d.r(4, 10, 10, 1, '#3a3448'); d.r(7, 9, 4, 4, '#f0c040'); d.p(8, 11, '#3a2008');
  }, '#140c1c');
  Spr.mapSign = makeSprite(14, 16, (d) => { d.r(6, 6, 2, 10, '#6a4422'); d.r(0, 1, 14, 7, '#c8a060'); d.r(0, 1, 14, 1, '#f0d090'); d.r(2, 3, 10, 1, '#5a3a1a'); d.r(2, 5, 7, 1, '#5a3a1a'); }, '#140c1c');
  const STAR = ['...#...', '...#...', '#######', '.#####.', '..###..', '.##.##.', '#.....#'];
  Spr.star = makeSprite(7, 7, (d) => STAR.forEach((row, y) => { for (let x = 0; x < 7; x++) if (row[x] === '#') d.p(x, y, y < 3 ? '#fff4a0' : '#f0c040'); }), '#5a3a08');
  Spr.starDim = makeSprite(7, 7, (d) => STAR.forEach((row, y) => { for (let x = 0; x < 7; x++) if (row[x] === '#') d.p(x, y, '#4a4060'); }), '#140c1c');
  Spr.medal = makeSprite(9, 9, (d) => { d.disk(4, 4, 3, '#f0c040'); d.r(3, 2, 2, 2, '#fff4b0'); d.r(3, 4, 1, 1, '#b08020'); d.r(4, 5, 1, 1, '#b08020'); d.r(5, 4, 1, 1, '#b08020'); }, '#5a3a08');
  // boss faces for the interview towers (6x6, drawn into the tower window)
  Spr.bossFace = {
    imp: makeSprite(6, 6, (d) => { d.r(0, 0, 6, 6, '#e8503a'); d.p(0, 0, '#ffd0a0'); d.p(5, 0, '#ffd0a0'); d.r(1, 2, 1, 1, '#ffffff'); d.r(4, 2, 1, 1, '#ffffff'); d.r(2, 4, 2, 1, '#5a0a0a'); }, false),
    hydra: makeSprite(6, 6, (d) => { d.r(0, 0, 6, 6, '#3aa86a'); d.r(1, 1, 1, 1, '#ffe040'); d.r(4, 1, 1, 1, '#ffe040'); d.r(1, 4, 4, 1, '#0a3a1a'); }, false),
    golem: makeSprite(6, 6, (d) => { d.r(0, 0, 6, 6, '#8a8a98'); d.r(1, 2, 1, 1, '#5af0f8'); d.r(4, 2, 1, 1, '#5af0f8'); d.r(1, 4, 4, 1, '#4a4a58'); }, false),
    dragon: makeSprite(6, 6, (d) => { d.r(0, 0, 6, 6, '#e8792a'); d.p(0, 0, '#f0c040'); d.p(5, 0, '#f0c040'); d.r(1, 2, 1, 1, '#ffffff'); d.r(4, 2, 1, 1, '#ffffff'); d.r(2, 4, 2, 2, '#ffd060'); }, false),
    lich: makeSprite(6, 6, (d) => { d.r(0, 0, 6, 6, '#e8e4d0'); d.r(1, 2, 1, 2, '#8a3ad8'); d.r(4, 2, 1, 2, '#8a3ad8'); d.r(2, 5, 2, 1, '#8a8478'); }, false),
  };

  /* ---- HUD icons (8x8) ---- */
  const icon = (fn) => makeSprite(8, 8, fn, '#140c1c');
  Spr.modIcon = {
    night: icon((d) => { d.disk(4, 4, 3, '#f8f0c0'); d.disk(5, 3, 3, '#00000000'); d.r(4, 1, 2, 1, '#f8f0c0'); d.r(1, 3, 2, 3, '#f8f0c0'); d.r(2, 6, 3, 1, '#f8f0c0'); d.r(2, 2, 1, 1, '#f8f0c0'); }),
    rain: icon((d) => { d.r(3, 0, 2, 2, '#7ac0ff'); d.r(2, 2, 4, 2, '#7ac0ff'); d.r(1, 4, 6, 3, '#7ac0ff'); d.r(2, 7, 4, 1, '#7ac0ff'); d.p(3, 4, '#e0f0ff'); }),
    wind: icon((d) => { d.r(0, 1, 5, 1, '#e0f0ff'); d.r(5, 0, 2, 1, '#e0f0ff'); d.p(7, 1, '#e0f0ff'); d.r(1, 4, 6, 1, '#e0f0ff'); d.p(7, 3, '#e0f0ff'); d.r(0, 6, 4, 1, '#e0f0ff'); d.r(4, 7, 2, 1, '#e0f0ff'); }),
    movers: icon((d) => { d.r(1, 3, 6, 2, '#f0c040'); d.tri(0, 4, 2, 2, 2, 6, '#f0c040'); d.tri(7, 4, 5, 2, 5, 6, '#f0c040'); d.r(2, 6, 4, 1, '#8a6a3a'); }),
    lowgrav: icon((d) => { d.line(1, 7, 6, 1, '#d8b0ff'); d.r(4, 1, 3, 1, '#d8b0ff'); d.r(3, 2, 3, 1, '#b07af0'); d.r(2, 3, 3, 1, '#b07af0'); d.r(2, 4, 2, 1, '#8a5ad8'); d.p(6, 2, '#ffffff'); }),
  };
  // the moon icon needs a crescent: redraw simply
  Spr.modIcon.night = icon((d) => { d.r(2, 1, 3, 1, '#f8f0c0'); d.r(1, 2, 2, 4, '#f8f0c0'); d.r(2, 6, 3, 1, '#f8f0c0'); d.r(3, 2, 1, 1, '#d8d0a0'); d.r(5, 6, 1, 1, '#d8d0a0'); d.p(6, 1, '#ffffff'); });
  Spr.shieldIcon = [false, true].map((grey) => icon((d) => {
    const c = grey ? '#6a6478' : '#c8d0e0', c2 = grey ? '#4a4458' : '#8a94a8';
    d.r(1, 0, 6, 5, c); d.r(2, 5, 4, 2, c); d.r(3, 7, 2, 1, c); d.r(6, 0, 1, 5, c2); d.r(4, 1, 1, 5, grey ? '#4a4458' : '#e03a3a');
  }));
}

/** Gold-trimmed palette swap for elite enemies (cached on the sprite). Canvas is 2 px bigger. */
function eliteSprite(spr) {
  if (spr.elite) return spr.elite;
  const src = spr.r;
  const c = makeCanvas(src.width + 2, src.height + 2), g = ctx2d(c);
  g.drawImage(src, 1, 1);
  const img = g.getImageData(0, 0, c.width, c.height), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 40) continue;
    const r = d[i], gg = d[i + 1], b = d[i + 2];
    if (r < 40 && gg < 32 && b < 44) continue; // keep the dark outline
    // rotate the channels (classic palette swap), nudged warm
    d[i] = Math.min(255, b * 0.9 + 30); d[i + 1] = Math.min(255, r * 0.85 + 10); d[i + 2] = Math.min(255, gg * 0.9);
  }
  g.putImageData(img, 0, 0);
  outlineCanvas(c, '#f0c040');
  const l = flipCanvas(c);
  spr.elite = { r: c, l, fr: silhouette(c, '#fff4b0'), fl: silhouette(l, '#fff4b0'), w: c.width, h: c.height };
  return spr.elite;
}
