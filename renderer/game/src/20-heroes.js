/* ==========================================================================
 * 20-heroes.js — the five hero classes, drawn in code as a pixel paper doll
 * (legs, torso, head, arms + class gear), then auto-outlined and mirrored.
 * Drawn in a 32x32 frame, facing right, feet on row 30, body centred on x=16; the built sprite is 48x48 with that frame
 * in its middle, so poses may reach 8 px past it on every side (HERO_PAD).
 * ======================================================================== */

const HERO_PAL = {
  knight: { skin: '#f2c28e', main: '#3a5ad8', mainD: '#263c98', mainL: '#6a8af0', metal: '#c8d0e0', metalD: '#7a84a0', metalL: '#ffffff', boot: '#4a3848', bootD: '#2e2230', accent: '#e03a3a', accentD: '#a02828', gold: '#f0c040', pants: '#8a94b0' },
  ranger: { skin: '#f2c28e', main: '#4a9a3a', mainD: '#2e6a28', mainL: '#7ac85a', hood: '#2e7a3a', hoodD: '#1e5228', leather: '#8a5a2a', leatherD: '#5e3a1a', boot: '#6a4422', bootD: '#442a14', pants: '#7a6a4a', hair: '#8a4a2a', bow: '#b07a3a', string: '#f0e8d0', accent: '#e8e0c0' },
  rogue: { skin: '#e8b080', main: '#5a3a8a', mainD: '#3a2460', mainL: '#8060b8', mask: '#2a2238', scarf: '#d83a4a', scarfD: '#982838', boot: '#2a2230', bootD: '#16121c', pants: '#3a3448', metal: '#e0e8f8', metalD: '#8a94b0', belt: '#7a5a3a', eye: '#f8f0a0' },
  wizard: { skin: '#f2c28e', main: '#3a4ac8', mainD: '#262e88', mainL: '#6a7af0', gold: '#f0c040', goldD: '#b08020', beard: '#f4f4f8', beardD: '#b8b8c8', staff: '#8a5a2a', staffD: '#5a3a1a', gem: '#5af0f8', gemD: '#2aa0c8', boot: '#6a3a2a' },
  monk: { skin: '#e8a46a', skinD: '#b8783e', skinL: '#f8c890', main: '#f08a2a', mainD: '#b85a14', mainL: '#ffb060', sash: '#2a2a3a', band: '#e03a3a', bandD: '#a02828', wrap: '#f4ecd8', wrapD: '#c8bca0', boot: '#e8a46a' },
};

/* The heroes' look: 'classic' (the job tool) or 'office' (the standalone campaign, 2026-12-19: one office worker in
 * a white shirt, black tie and slacks, with each class's gear on top). Set with JQGame.setHeroLook, before or after
 * mount; changing it rebuilds the hero sprites. */
let heroLook = 'classic';
const OFFICE_PAL = {
  skin: '#f2c28e', skinD: '#d8a070', hair: '#4a3020',
  shirt: '#f4f4f8', shirtD: '#c4c8d8', tie: '#1a1a24', tieL: '#3a3a4c', belt: '#2a2028',
  slacks: '#4a4a5c', slacksD: '#363646', slacksDD: '#262632', shoe: '#1e1a20', shoeD: '#0e0a10',
};
function setHeroLook(look) {
  const next = look === 'office' ? 'office' : 'classic';
  if (next === heroLook) return;
  heroLook = next;
  for (const k of Object.keys(HeroSprites)) delete HeroSprites[k];
  for (const k of Object.keys(HeroFlash)) delete HeroFlash[k];
}

/* Gear drawn on the office worker (the standalone campaign's RPG growth, 57-gear.js): HERO_GEAR[cls] is the path
 * chosen for each slot (0 body, 1 hands, 2 legs, 3 the class's item, 4 the back), or null; only earned slots are
 * drawn. The path sets the piece's colours. Every class's pieces are drawn (2026-12-19). */
const HERO_GEAR = {};
let heroGearPreview = null; // { cls, paths }: drawHeroFrame draws these instead (the gear picker's previews)
function heroGearOf(cls) { return heroGearPreview && heroGearPreview.cls === cls ? heroGearPreview.paths : HERO_GEAR[cls] || []; }
function setHeroGearPaths(byClass) {
  let changed = false;
  for (const cls of Object.keys(HERO_PAL)) {
    const next = (byClass && byClass[cls]) || [];
    if (JSON.stringify(next) !== JSON.stringify(HERO_GEAR[cls] || [])) { HERO_GEAR[cls] = next.slice(); changed = true; delete HeroSprites[cls]; delete HeroFlash[cls]; }
  }
  return changed;
}
// user request 2026-12-19: the blues (swift sky blue, the knight's royal-blue signature) were dull. Swift is a vivid
// windrunner teal; the knight's signature is gold, with an emerald dragon-scale shield.
const GEAR_STEEL = { m: '#a8b0c4', d: '#6a7488', l: '#e8ecf4' }, GEAR_SWIFT = { m: '#1ed4a4', d: '#0a8a68', l: '#c0fff0' };
// each class's Signature colour, distinct from steel, teal and one another: knight gold, ranger leaf green, rogue
// violet, wizard arcane magenta, monk saffron
const GEAR_SIG_TINT = {
  knight: { m: '#f4b428', d: '#a8640c', l: '#fff4b0' },
  ranger: { m: '#5ac83a', d: '#2a7a1e', l: '#d8ff9a' },
  rogue: { m: '#9a5af0', d: '#55289a', l: '#e0c8ff' },
  wizard: { m: '#e84ac8', d: '#8a1e78', l: '#ffc8f4' },
  monk: { m: '#ff8a1e', d: '#b0480a', l: '#ffe0a8' },
};
/** The colours of a gear piece: steel (sturdy), teal (swift), the class's own (signature; the knight's
 *  signature shield is dragon-scale emerald). */
function gearTint(cls, slot, path) {
  if (path === 'sturdy') return GEAR_STEEL;
  if (path === 'swift') return GEAR_SWIFT;
  if (cls === 'knight' && slot === 3) return { m: '#22b45a', d: '#0e6a32', l: '#f4c430' };
  return GEAR_SIG_TINT[cls] || { m: '#f0c040', d: '#b08020', l: '#ffffff' };
}

/* pose table: by = body y offset; lb/lf = [dx, lift] for back/front leg;
 * ab/af = arm pose names; w = weapon pose; extra flags for class art */
const HERO_POSES = {
  idle0: { by: 0, lb: [0, 0], lf: [0, 0], ab: 'down', af: 'down', w: 'rest' },
  idle1: { by: 1, lb: [0, 0], lf: [0, 0], ab: 'down', af: 'down', w: 'rest' },
  idle2: { by: 0, lb: [0, 0], lf: [0, 0], ab: 'down', af: 'down', w: 'rest' },
  idle3: { by: 0, lb: [0, 0], lf: [0, 0], ab: 'down', af: 'down', w: 'rest', blink: true },
  run0: { by: 0, lb: [-3, 0], lf: [3, 0], ab: 'fwd', af: 'back', w: 'run' },
  run1: { by: -1, lb: [0, 2], lf: [0, 0], ab: 'down', af: 'down', w: 'run' },
  run2: { by: 0, lb: [3, 0], lf: [-3, 0], ab: 'back', af: 'fwd', w: 'run' },
  run3: { by: -1, lb: [0, 0], lf: [0, 2], ab: 'down', af: 'down', w: 'run' },
  jump: { by: -1, lb: [-2, 3], lf: [2, 1], ab: 'up', af: 'fwd', w: 'run' },
  fall: { by: 0, lb: [-3, 1], lf: [3, 0], ab: 'out', af: 'out', w: 'run' },
  atk0: { by: 0, lb: [-2, 0], lf: [2, 0], ab: 'down', af: 'upback', w: 'windup' },
  atk1: { by: 0, lb: [-3, 0], lf: [3, 0], ab: 'back', af: 'out', w: 'strike', pl: -1 },
  sp0: { by: 0, lb: [-2, 0], lf: [2, 0], ab: 'out', af: 'out', w: 'special' },
  sp1: { by: 0, lb: [-3, 0], lf: [3, 0], ab: 'back', af: 'up', w: 'special2' },
  hurt: { by: 0, lb: [-2, 1], lf: [2, 0], ab: 'upback', af: 'up', w: 'drop', hurt: true },
  glide: { by: -1, lb: [-1, 2], lf: [1, 2], ab: 'out', af: 'out', w: 'glide' },
  kick: { by: 0, lb: [-2, 0], lf: [0, 0], ab: 'back', af: 'fwd', w: 'run', kick: true },
  punch2: { by: 0, lb: [-2, 0], lf: [2, 0], ab: 'out', af: 'back', w: 'strike' },
  upper: { by: -2, lb: [-1, 1], lf: [2, 2], ab: 'down', af: 'up', w: 'strike' },
  flip0: { by: -1, lb: [-1, 3], lf: [1, 3], ab: 'up', af: 'up', w: 'run' },
  // downward strike in mid-air: knees tucked, front arm straight down, weapon pointing at the ground
  thrust: { by: -2, lb: [-1, 4], lf: [1, 4], ab: 'upback', af: 'down', w: 'down' },
  // upward strike: front arm raised overhead in front of the face, weapon pointing at the sky
  uatk: { by: 0, lb: [-2, 0], lf: [2, 1], ab: 'down', af: 'high', w: 'up' },
  // the monk's dive: body high, front leg driven straight down, back knee tucked
  stomp: { by: -3, lb: [-2, 6], lf: [0, 0], ab: 'up', af: 'fwd', w: 'run', stomp: true },
  // duck (hold Down on the ground): the body drops 5 px onto spread feet, weapon held low
  duck: { by: 5, lb: [-3, 0], lf: [3, 0], ab: 'down', af: 'fwd', w: 'rest', duck: true },
  // the take-off and landing squat (user request 2026-12-22: "jumps should have a few frames to crouch and jump ...
  // same with landing"; the user chose the look only, no delay): knees bent, arms out for balance
  squat: { by: 3, lb: [-3, 0], lf: [3, 0], ab: 'out', af: 'fwd', w: 'rest', duck: true },
  // charging a charge attack (user request 2026-12-22, "add the pose"): a low, wide stance held until you let go, as
  // Link holds his sword out before a spin attack; each x1 is the half-speed walk's other step (chargePose picks).
  // The knight (and the monk) draws the weapon back low at the hip for a thrust, the free arm out in front:
  charge0: { by: 2, lb: [-4, 0], lf: [4, 0], ab: 'fwd', af: 'back', w: 'windup' },
  charge1: { by: 2, lb: [-2, 0], lf: [3, 1], ab: 'fwd', af: 'back', w: 'windup' },
  // the knight's charged stab (user report 2026-12-22: the hit area "does not seem to make sense" next to the old slash
  // frame): a long lunge, body low, front foot far forward, the sword arm straight out at the hit area's height; the
  // blade past the 32 px frame is drawn on top in 70-render.js (drawHero, cstab), out to KNIGHT_STAB_BLADE
  lunge: { by: 2, lb: [-6, 0], lf: [4, 0], ab: 'back', af: 'out', w: 'strike' },
  // the wizard raises the staff overhead, gem to the sky (the rogue its dagger, to throw):
  wcharge0: { by: 1, lb: [-3, 0], lf: [3, 0], ab: 'out', af: 'high', w: 'up' },
  wcharge1: { by: 1, lb: [-2, 0], lf: [2, 1], ab: 'out', af: 'high', w: 'up' },
  // the ranger at full draw (user report 2026-12-22: the old pose held the bow up behind the head): a low, wide stance,
  // the bow arm straight out in front, the string and the nocked arrow pulled back to the chest by the other hand, the
  // bow's grip on the row the arrow flies from (its shaft is at the hero's hip height, h.y + 12; the grip is ~2 px
  // above it). A shot (plain or charged) leaves on its first frame, so it shows the bow just loosed (rloose).
  rcharge0: { by: 2, lb: [-4, 0], lf: [4, 0], ab: 'out', af: 'aim', w: 'draw' },
  rcharge1: { by: 2, lb: [-2, 0], lf: [4, 1], ab: 'out', af: 'aim', w: 'draw' },
  rloose: { by: 2, lb: [-4, 0], lf: [4, 0], ab: 'back', af: 'aim', w: 'loose' },
  /* The combo strings (user request 2026-12-22: "let's orchestrate combos across the board to improve fluidity. Even if
   * they don't change a ton on the combat side, animations are crucial for visual complexity"). Each hit of a string
   * has its own pose, and each ends where the next one starts (heroPose picks them):
   * the knight: slash (atk0, atk1) follows through low (bhand0); the sweep (user report 2026-12-22: the backhand looked
   * like fencing, "it needs to feel unique though") draws the blade back past the hip, the shield arm forward
   * (hsweep0), then cuts flat across the front at the waist, twisting, the shield arm swung back (hsweep1, held:
   * hsweep1h), and lifts over the shoulder (bhand2), near the chop's overhead start (uatk); the chop ends with the blade
   * at the ground in front (chop1). */
  bhand0: { by: 1, lb: [-2, 0], lf: [3, 0], ab: 'back', af: 'low', w: 'dfwd', pl: 1 },
  hsweep0: { by: 1, lb: [-2, 0], lf: [3, 0], ab: 'fwd', af: 'back', w: 'windup', pl: 0 },
  hsweep1: { by: 2, lb: [-5, 0], lf: [4, 0], ab: 'up', af: 'waist', w: 'strike', pl: -1 },
  hsweep1h: { by: 1, lb: [-4, 0], lf: [4, 0], ab: 'up', af: 'out', w: 'strike', pl: 1 }, // (the sweep carried up to the chest)
  bhand2: { by: -1, lb: [-2, 0], lf: [2, 1], ab: 'down', af: 'upback', w: 'overback' },
  chop1: { by: 2, lb: [-4, 0], lf: [4, 0], ab: 'back', af: 'low', w: 'dfwd', pl: 1 },
  // the knight's smear frames (one each, the frame before the blade lands: the slash's over the top, the chop's down
  // the front) and the strike's held pose, the plume swung forward as the body stops (pl, knightHelmet)
  ksmear1: { by: 0, lb: [-3, 0], lf: [3, 0], ab: 'back', af: 'up', w: 'smearOver', pl: -1 },
  ksmear2: { by: 1, lb: [-3, 0], lf: [4, 0], ab: 'back', af: 'out', w: 'smearDown', pl: -1 },
  katkhold: { by: 0, lb: [-3, 0], lf: [3, 0], ab: 'back', af: 'out', w: 'strike', pl: 1 },
  // the rogue: thrust (atk1); an overhand cut, dagger raised (rcut0) then driven down and out (rcut1); a turning cut
  // (spun: drawHero shows its first frames from behind), ending in a low lunge (rlunge)
  rcut0: { by: -1, lb: [-2, 0], lf: [2, 1], ab: 'back', af: 'high', w: 'up' },
  rcut1: { by: 1, lb: [-3, 0], lf: [4, 0], ab: 'back', af: 'low', w: 'dfwd' },
  rlunge: { by: 2, lb: [-5, 0], lf: [4, 0], ab: 'up', af: 'out', w: 'strike' },
  // the monk: the fist chambered at the hip (mchamber), the jab leaning in (mjab), the cross (punch2), a crouch
  // (squat) and the uppercut (upper)
  mchamber: { by: 1, lb: [-2, 0], lf: [2, 0], ab: 'out', af: 'back', w: 'windup' },
  mjab: { by: 1, lb: [-4, 0], lf: [4, 0], ab: 'back', af: 'out', w: 'strike' },
  // the wizard: a push off the staff (atk0, atk1); a twirl, the staff low (wtwirl), swept up and forward (wsweep);
  // the staff overhead (wcharge0), then both hands thrust out for a burst (wburst)
  wtwirl: { by: 0, lb: [-2, 0], lf: [2, 0], ab: 'out', af: 'low', w: 'dfwd' },
  wsweep: { by: -1, lb: [-3, 0], lf: [3, 1], ab: 'back', af: 'rise', w: 'ufwd' },
  wburst: { by: 1, lb: [-4, 0], lf: [4, 0], ab: 'out', af: 'out', w: 'strike' },
  // calling the lightning: the staff hoisted high in both hands, stretched up tall (wraise), then driven down into the
  // ground in front, the wizard crouched over it (wslam; user request 2026-12-22: "Have the wizard do a gandalf and stab his staff into the ground
  // during that delay")
  wraise: { by: -1, lb: [-3, 0], lf: [2, 0], ab: 'up', af: 'high', w: 'hoist' },
  wslam: { by: 2, lb: [-3, 0], lf: [4, 0], ab: 'fwd', af: 'fwd', w: 'plant' },
  // the ranger between shots: reaching back over the shoulder to the quiver (rreach), then nocking (rcharge1)
  rreach: { by: 1, lb: [-3, 0], lf: [3, 0], ab: 'upback', af: 'fwd', w: 'rest' },
};

function drawHeroFrame(g, cls, poseName, tick) {
  let P = HERO_PAL[cls]; // (the class's item gear recolours it below)
  const pose = HERO_POSES[poseName] || HERO_POSES.idle0;
  const d = painter(g);
  const by = pose.by;
  const legTop = 25 + by;
  const tY = 17 + by;          // torso top
  const hY = 8 + by;           // head top
  const wave = tick % 2;       // cloth flutter

  // ---- helpers ------------------------------------------------------------
  const arm = (sx, sy, kind, col, hand) => {
    // returns hand position
    switch (kind) {
      case 'fwd': d.r(sx, sy, 2, 2, col); d.r(sx + 1, sy + 2, 2, 2, col); d.r(sx + 2, sy + 4, 2, 1, hand); return [sx + 3, sy + 4];
      case 'back': d.r(sx, sy, 2, 2, col); d.r(sx - 1, sy + 2, 2, 2, col); d.r(sx - 2, sy + 4, 2, 1, hand); return [sx - 2, sy + 4];
      case 'out': d.r(sx, sy, 5, 2, col); d.r(sx + 5, sy, 2, 2, hand); return [sx + 6, sy];
      case 'up': d.r(sx, sy - 3, 2, 4, col); d.r(sx + 1, sy - 5, 2, 2, hand); return [sx + 2, sy - 5];
      case 'upback': d.r(sx - 1, sy - 3, 2, 4, col); d.r(sx - 2, sy - 5, 2, 2, hand); return [sx - 2, sy - 5];
      case 'high': d.r(sx + 1, sy - 2, 2, 3, col); d.r(sx + 2, sy - 5, 2, 3, col); d.r(sx + 2, sy - 7, 2, 2, hand); return [sx + 3, sy - 7];
      // (the combo strings, 2026-12-22) reaching down and forward, and up and forward
      case 'low': d.r(sx, sy, 2, 2, col); d.r(sx + 2, sy + 2, 2, 2, col); d.r(sx + 4, sy + 4, 2, 2, hand); return [sx + 5, sy + 5];
      case 'rise': d.r(sx, sy - 1, 2, 2, col); d.r(sx + 2, sy - 3, 2, 2, col); d.r(sx + 4, sy - 5, 2, 2, hand); return [sx + 5, sy - 5];
      // reaching forward at the waist (the knight's sweep)
      case 'waist': d.r(sx, sy, 2, 2, col); d.r(sx + 2, sy + 2, 3, 2, col); d.r(sx + 5, sy + 3, 2, 2, hand); return [sx + 6, sy + 3];
      // the ranger's bow arm at full draw: straight out, a little down, so the bow sits where the arrow leaves
      case 'aim': d.r(sx, sy, 3, 2, col); d.r(sx + 3, sy + 1, 2, 2, col); d.r(sx + 5, sy + 2, 2, 2, col); d.r(sx + 6, sy + 3, 2, 2, hand); return [sx + 7, sy + 3];
      default: d.r(sx, sy, 2, 5, col); d.r(sx, sy + 5, 2, 1, hand); return [sx + 1, sy + 5];
    }
  };
  const leg = (x, lift, col, colD, boot, bootD, kick) => {
    if (kick) { // horizontal kick
      d.r(x, legTop, 9, 3, col); d.r(x, legTop + 2, 9, 1, colD); d.r(x + 8, legTop - 1, 3, 4, boot); d.r(x + 8, legTop + 2, 3, 1, bootD);
      return;
    }
    if (pose.duck) {
      // crouched: the thigh juts forward as a knee above the boot
      d.r(x + 1, 27, 4, 2, col); d.r(x + 1, 28, 4, 1, colD);
      d.r(x, 29, 4, 1, boot); d.r(x, 30, 4, 1, bootD);
      return;
    }
    const bot = 30 - lift;
    const h = Math.max(2, bot - legTop + 1);
    d.r(x, legTop, 3, h - 2, col);
    d.r(x, legTop, 1, h - 2, colD);
    d.r(x, bot - 1, 4, 2, boot);
    d.r(x, bot, 4, 1, bootD);
  };
  const eye = (x, y) => { if (pose.blink) d.r(x, y + 1, 2, 1, '#2a1a2a'); else { d.r(x, y, 1, 2, '#ffffff'); d.r(x + 1, y, 1, 2, '#1a1020'); } };

  // ---- class gear, one piece at a time (shared by the classic heroes and the office look) ----------
  // earned gear (the office look only; 57-gear.js): the colours of each slot's piece, or null
  const GP = heroLook === 'office' ? heroGearOf(cls) : [];
  const gt = (slot) => (GP[slot] ? gearTint(cls, slot, GP[slot]) : null);
  { // the item (the 4th slot) recolours the class's own weapon: the bow, the knives' blades, the staff's gem, the hand wraps
    const it = gt(3);
    if (it && cls === 'ranger') P = Object.assign({}, P, { bow: it.m, string: it.l });
    else if (it && cls === 'rogue') P = Object.assign({}, P, { metal: it.l, metalD: it.m });
    else if (it && cls === 'wizard') P = Object.assign({}, P, { gem: it.m, gemD: it.d, staff: GP[3] === 'sturdy' ? '#6a6e7a' : P.staff });
    else if (it && cls === 'monk') P = Object.assign({}, P, { wrap: it.m, wrapD: it.d });
  }
  const shieldT = gt(3), SH = shieldT ? { a: shieldT.m, ad: shieldT.d, g: shieldT.l } : { a: P.accent, ad: P.accentD, g: P.gold };
  const knightBlocking = cls === 'knight' && (pose.w === 'special' || pose.w === 'special2');
  const knightBackShield = () => { d.r(7, tY + 1, 6, 8, SH.a); d.r(7, tY + 1, 6, 1, SH.g); d.r(7, tY + 8, 6, 1, SH.ad); d.r(9, tY + 2, 2, 6, SH.g); d.r(8, tY + 4, 4, 1, SH.g); };
  const knightHelmet = () => {
    d.r(11, hY + 1, 10, 8, P.metal); d.r(12, hY, 8, 1, P.metal);
    d.r(11, hY + 1, 2, 8, P.metalD); d.r(13, hY + 1, 3, 1, P.metalL); d.r(13, hY + 2, 1, 2, P.metalL);
    d.r(15, hY + 4, 6, 2, '#1a1020'); // visor slit
    if (!pose.blink) d.r(18, hY + 4, 1, 1, '#7af0ff');
    d.r(16, hY + 7, 5, 1, P.metalD); d.r(20, hY + 2, 1, 6, P.metalD);
    // plume (it lags the body, pose.pl: -1 streams back and low while a swing drives forward, +1 swings forward and up
    // as the body stops on the hold; user request 2026-12-22, after the research: loose parts trail a frame or two)
    const pl = pose.pl || 0, px = pl > 0 ? 2 : pl < 0 ? -2 : 0, py = pl > 0 ? -1 : pl < 0 ? 1 : 0;
    d.r(12, hY - 2, 4, 2, P.accent); d.r(9 - wave + px, hY - 1 + py, 4, 2, P.accent); d.r(7 - wave + px * 2, hY + 1 + py * 2, 3, 2, P.accentD); d.r(13, hY - 2, 2, 1, '#ff7a6a');
  };
  // the sword reads bolder (user decision 2026-12-22, over an axe for the knight): a 3 px blade with a bright edge, and
  // a wider crossguard; the diagonal blades (dfwd, ufwd, overback) are the combo string's in-between angles
  const diagBlade = (hx, hy, sx, sy, len, blade, bladeD, edge) => { // a blade from the hand along (sx, sy), 1 px a step
    for (let i = 1; i <= len; i++) { d.r(hx + sx * i, hy + sy * i, 2, 2, blade); d.p(hx + sx * i + (sx > 0 ? 1 : 0), hy + sy * i + 1, bladeD); }
    d.p(hx + sx * (len + 1), hy + sy * (len + 1), edge);
    d.r(hx - 1, hy - 1, 3, 3, P.gold); d.p(hx - sx * 2, hy - sy * 2, '#6a4a2a'); // crossguard, pommel
  };
  const knightSword = (hx, hy) => {
    const blade = '#e8eef8', bladeD = '#9aa4b8', edge = '#ffffff';
    if (pose.w === 'rest' || pose.w === 'run' || pose.w === 'drop' || pose.w === 'glide') {
      d.r(hx - 1, hy - 8, 3, 8, blade); d.r(hx + 1, hy - 8, 1, 8, bladeD); d.r(hx - 1, hy - 8, 1, 7, edge); d.r(hx - 2, hy, 5, 1, P.gold); d.r(hx, hy + 1, 2, 2, '#6a4a2a');
    } else if (pose.w === 'windup') {
      d.r(hx - 9, hy - 2, 9, 3, blade); d.r(hx - 9, hy, 9, 1, bladeD); d.r(hx - 8, hy - 2, 8, 1, edge); d.r(hx, hy - 3, 1, 5, P.gold);
    } else if (pose.w === 'smearOver' || pose.w === 'smearDown') {
      // a smear frame (user request 2026-12-22, after the research: one frame of the blade's blur bridges the wind-up
      // and the strike): the blade's path as a pale fan, from behind the shoulder over the top to the front (the
      // slash), or from overhead down to the front (the chop), its bright edge leading
      const [a0, a1] = pose.w === 'smearOver' ? [Math.PI, 0.15] : [-Math.PI / 2, 0.7];
      for (let a = a0; a0 > a1 ? a >= a1 : a <= a1; a += (a1 - a0) / 48) { // (dense: gaps between rays get outlined into stripes)
        const lead = Math.abs(a - a1) < 0.4;
        for (let r = 3; r <= 10; r++) d.p(Math.round(hx + Math.cos(a) * r), Math.round(hy - (pose.w === 'smearOver' ? Math.sin(a) : -Math.sin(a)) * r), lead ? (r > 8 ? edge : blade) : r > 8 ? '#cfe0f4' : '#b8c8e0');
      }
      d.r(hx - 1, hy - 1, 3, 3, P.gold);
    } else if (pose.w === 'dfwd') { // down and forward: the slash's follow-through, the chop's end
      diagBlade(hx, hy, 1, 1, 9, blade, bladeD, edge);
    } else if (pose.w === 'ufwd') { // up and forward (no knight pose uses it now)
      diagBlade(hx, hy, 1, -1, 9, blade, bladeD, edge);
    } else if (pose.w === 'overback') { // over the shoulder, point up and back: the sweep's end, the chop's start
      diagBlade(hx, hy, -1, -1, 9, blade, bladeD, edge);
    } else if (pose.w === 'strike') {
      d.r(hx + 1, hy - 1, 11, 3, blade); d.r(hx + 1, hy + 1, 11, 1, bladeD); d.r(hx + 2, hy - 1, 10, 1, edge); d.r(hx + 12, hy, 1, 1, blade); d.r(hx, hy - 2, 1, 5, P.gold);
    } else if (pose.w === 'up') {
      // sword raised straight up: pommel under the fist, crossguard above it, blade to the top of the frame
      d.r(hx - 1, hy + 2, 2, 1, '#6a4a2a'); d.r(hx - 3, hy - 1, 6, 1, P.gold);
      d.r(hx - 2, hy - 9, 3, 8, blade); d.r(hx, hy - 9, 1, 8, bladeD); d.r(hx - 2, hy - 9, 1, 7, edge); d.r(hx - 1, hy - 10, 1, 1, blade);
    } else if (pose.w === 'down') {
      // reverse grip: pommel above the fist, crossguard below it, blade to the bottom of the frame
      d.r(hx - 1, hy - 3, 2, 3, '#6a4a2a'); d.r(hx - 1, hy - 4, 2, 1, P.gold);
      d.r(hx - 3, hy + 1, 6, 1, P.gold);
      d.r(hx - 2, hy + 2, 3, 31 - hy - 2 + 1, blade); d.r(hx, hy + 2, 1, 31 - hy - 2 + 1, bladeD); d.r(hx - 2, hy + 2, 1, 31 - hy - 2, edge);
    }
  };
  const knightFrontShield = () => { // big shield held in front
    d.r(21, tY - 3, 6, 13, SH.a); d.r(21, tY - 3, 6, 1, SH.g); d.r(21, tY + 9, 6, 1, SH.ad); d.r(26, tY - 2, 1, 11, SH.ad);
    d.r(23, tY - 2, 2, 11, SH.g); d.r(21, tY + 2, 6, 2, SH.g); d.r(22, tY - 2, 1, 3, shieldT ? shieldT.l : '#ff8a7a');
    if (GP[3] === 'signature') for (let k = 0; k < 4; k++) d.r(22 + (k % 2) * 2, tY + k * 2 - 1, 1, 1, shieldT.d); // dragon scales
  };
  const rangerQuiver = () => { d.r(10, tY - 1, 3, 8, P.leather); d.r(10, tY - 3, 1, 2, P.accent); d.r(12, tY - 3, 1, 2, '#e04040'); d.r(11, tY - 2, 1, 1, P.accent); };
  const rangerBow = (hx, hy) => {
    if (pose.w === 'up' || pose.w === 'down') {
      // bow held flat, arrow nocked and pointing straight up (overhead) or straight down (below the hand)
      const up = pose.w === 'up', bx = hx - 1, s = up ? -1 : 1, byy = up ? hy - 2 : hy + 2;
      d.r(bx - 6, byy - s, 2, 1, P.bow); d.r(bx - 4, byy, 2, 1, P.bow); d.r(bx - 2, byy + s, 5, 1, P.bow);
      d.r(bx + 3, byy, 2, 1, P.bow); d.r(bx + 5, byy - s, 2, 1, P.bow);
      d.line(bx - 6, byy - s, bx + 6, byy - s, P.string);
      if (up) { d.r(bx, byy - 7, 1, 9, '#c8a060'); d.r(bx - 1, byy - 7, 3, 1, '#e0e4ec'); d.r(bx, byy - 8, 1, 1, '#e0e4ec'); heroTip = [bx, byy - 8]; }
      else { d.r(bx, hy - 1, 1, 9, '#c8a060'); d.r(bx - 1, hy + 8, 3, 1, '#e0e4ec'); d.r(bx, hy + 9, 1, 1, '#e0e4ec'); heroTip = [bx, hy + 9]; }
    } else if (pose.w === 'draw') {
      // full draw: the limbs bent back, the string pulled to the nock 8 px behind the grip, the arrow on the rest
      // (its head just past the grip, where the shot leaves), the drawing hand at the nock
      const bx = hx, byy = hy + 1, nock = bx - 8;
      d.r(bx - 1, byy - 6, 1, 2, P.bow); d.r(bx, byy - 4, 1, 2, P.bow); d.r(bx + 1, byy - 2, 1, 5, P.bow); d.r(bx, byy + 3, 1, 2, P.bow); d.r(bx - 1, byy + 5, 1, 2, P.bow);
      d.line(bx - 1, byy - 6, nock, byy, P.string); d.line(nock, byy, bx - 1, byy + 6, P.string);
      d.r(nock, byy, 13, 1, '#c8a060'); d.r(bx + 4, byy - 1, 1, 3, '#e0e4ec'); d.r(bx + 5, byy, 1, 1, '#e0e4ec');
      d.r(nock - 1, byy - 1, 1, 1, '#e04040'); d.r(nock - 1, byy + 1, 1, 1, '#e04040'); // fletching
      d.r(nock - 1, byy - 1 + 1, 2, 2, P.skin || '#e8b090');
      heroTip = [bx + 5, byy]; // (the arrowhead: the glint, drawHero)
    } else if (pose.w === 'strike' || pose.w === 'windup' || pose.w === 'special' || pose.w === 'special2' || pose.w === 'loose') {
      const bx = pose.w === 'windup' ? hx : hx + 1, byy = pose.w === 'special2' ? hy + 1 : hy;
      d.r(bx, byy - 6, 1, 2, P.bow); d.r(bx + 1, byy - 4, 1, 3, P.bow); d.r(bx + 2, byy - 1, 1, 3, P.bow); d.r(bx + 1, byy + 2, 1, 3, P.bow); d.r(bx, byy + 5, 1, 2, P.bow);
      const pull = pose.w === 'windup' ? -3 : 0;
      d.line(bx, byy - 6, bx + pull, byy, P.string); d.line(bx + pull, byy, bx, byy + 6, P.string);
      if (pose.w === 'windup') d.r(bx - 3, byy, 8, 1, '#c8a060');
      heroTip = [bx + 2, byy]; // (the bow's grip: the glint, drawHero)
    } else {
      d.r(hx, hy - 6, 1, 2, P.bow); d.r(hx + 1, hy - 4, 1, 3, P.bow); d.r(hx + 2, hy - 1, 1, 3, P.bow); d.r(hx + 1, hy + 2, 1, 2, P.bow); d.r(hx, hy + 4, 1, 2, P.bow);
      d.line(hx, hy - 6, hx, hy + 5, P.string);
      heroTip = [hx + 2, hy - 1];
    }
  };
  const rogueHood = (scarf) => { // hood + mask (+ the scarf round the neck)
    d.r(11, hY, 10, 9, P.main); d.r(12, hY - 1, 7, 1, P.main); d.r(11, hY, 2, 9, P.mainD); d.r(14, hY, 4, 1, P.mainL);
    d.r(15, hY + 3, 6, 3, P.skin);                 // eye strip
    d.r(15, hY + 6, 6, 3, P.mask);                 // mask
    if (scarf) { d.r(11, hY + 8, 10, 2, P.scarf); d.r(11, hY + 9, 10, 1, P.scarfD); }
    if (pose.blink) d.r(18, hY + 4, 2, 1, '#1a1020'); else { d.r(18, hY + 4, 2, 1, P.eye); d.r(19, hY + 4, 1, 1, '#1a1020'); }
    d.r(16, hY + 3, 4, 1, P.mainD);               // brow
  };
  // (heroTip: where the blade's tip is drawn, for the backstab glint: drawHero)
  const rogueDagger = (hx, hy) => {
    if (pose.w === 'strike') { d.r(hx + 1, hy, 6, 1, P.metal); d.r(hx + 1, hy + 1, 5, 1, P.metalD); d.r(hx, hy - 1, 1, 3, '#c8a040'); heroTip = [hx + 6, hy]; }
    else if (pose.w === 'special2' || pose.w === 'windup') { d.r(hx, hy - 4, 1, 4, P.metal); d.r(hx + 1, hy - 3, 1, 3, P.metalD); heroTip = [hx, hy - 4]; }
    else if (pose.w === 'up') { d.r(hx - 2, hy - 1, 3, 1, '#c8a040'); d.r(hx - 1, hy - 6, 1, 5, P.metal); d.r(hx, hy - 5, 1, 4, P.metalD); heroTip = [hx - 1, hy - 6]; }
    else if (pose.w === 'down') { d.r(hx - 1, hy + 1, 3, 1, '#c8a040'); d.r(hx, hy + 2, 1, 6, P.metal); d.r(hx + 1, hy + 2, 1, 5, P.metalD); heroTip = [hx, hy + 7]; }
    else if (pose.w === 'dfwd') { for (let i = 1; i <= 5; i++) { d.p(hx + i, hy + i, P.metal); d.p(hx + i, hy + i + 1, P.metalD); } d.r(hx - 1, hy, 2, 1, '#c8a040'); d.p(hx + 6, hy + 6, '#ffffff'); heroTip = [hx + 6, hy + 6]; } // the overhand cut, driven down and out
    else if (pose.w === 'ufwd') { for (let i = 1; i <= 5; i++) { d.p(hx + i, hy - i, P.metal); d.p(hx + i, hy - i + 1, P.metalD); } d.r(hx - 1, hy, 2, 1, '#c8a040'); heroTip = [hx + 5, hy - 5]; }
    else if (pose.w !== 'special') { d.r(hx, hy + 1, 1, 4, P.metal); d.r(hx + 1, hy + 1, 1, 3, P.metalD); heroTip = [hx, hy + 4]; }
  };
  const wizardHat = () => { // brim + cone bending back
    d.r(9, hY + 1, 14, 2, P.main); d.r(9, hY + 2, 14, 1, P.mainD);
    d.r(12, hY - 2, 8, 3, P.main); d.r(12, hY - 2, 8, 1, P.gold);
    d.r(12, hY - 5, 6, 3, P.main); d.r(11, hY - 7, 4, 2, P.main); d.r(9 - wave, hY - 8, 3, 2, P.main); d.r(8 - wave, hY - 8, 1, 1, P.mainD);
    d.r(15, hY - 5, 1, 1, P.gold); d.r(13, hY - 4, 1, 1, P.mainL); d.r(12, hY - 2, 1, 3, P.mainD);
  };
  const wizardStaff = (hx, hy) => {
    if (pose.w === 'up') { // raised overhead, gem to the sky
      d.r(hx - 1, hy - 6, 1, 13, P.staff); d.r(hx - 2, hy - 9, 3, 3, P.gem); d.r(hx - 2, hy - 9, 1, 1, '#ffffff'); d.r(hx, hy - 7, 1, 1, P.gemD);
    } else if (pose.w === 'down') { // pointed at the ground, gem at the bottom
      d.r(hx - 1, hy - 5, 1, 12, P.staff); d.r(hx - 2, hy + 7, 3, 3, P.gem); d.r(hx - 2, hy + 7, 1, 1, '#ffffff'); d.r(hx, hy + 9, 1, 1, P.gemD);
    } else if (pose.w === 'dfwd' || pose.w === 'ufwd') { // mid-twirl: the staff slanted through the hand, the gem leading
      const s = pose.w === 'dfwd' ? 1 : -1;
      for (let i = -4; i <= 6; i++) d.p(hx + i, hy + s * i, i < 0 ? P.staffD : P.staff);
      d.r(hx + 6, hy + s * 6 - 1, 3, 3, P.gem); d.p(hx + 7, hy + s * 6 - 1, '#ffffff');
    } else if (pose.w === 'strike' || pose.w === 'special' || pose.w === 'special2') {
      d.r(hx - 4, hy, 10, 1, P.staff); d.r(hx + 6, hy - 1, 2, 3, P.gem); d.r(hx + 7, hy - 1, 1, 1, '#ffffff');
    } else if (pose.w === 'hoist') { // held straight up high over the hat, the gem to the sky (the slam's wind-up; it
      // reaches above the old 32 x 32 frame: HERO_PAD)
      d.r(hx, hy - 13, 1, 19, P.staff); d.r(hx, hy + 1, 1, 5, P.staffD);
      d.r(hx - 1, hy - 16, 3, 3, P.gem); d.r(hx - 1, hy - 16, 1, 1, '#ffffff'); d.r(hx + 1, hy - 14, 1, 1, P.gemD);
    } else if (pose.w === 'plant') { // planted upright, its foot in the ground, the gem at the top
      d.r(hx, hy - 9, 1, 32 - (hy - 9), P.staff); d.r(hx, hy + 2, 1, 30 - (hy + 2), P.staffD);
      d.r(hx - 1, hy - 12, 3, 3, P.gem); d.r(hx - 1, hy - 12, 1, 1, '#ffffff'); d.r(hx + 1, hy - 10, 1, 1, P.gemD);
    } else if (pose.w === 'windup') {
      d.r(hx, hy - 8, 1, 14, P.staff); d.r(hx - 1, hy - 10, 3, 3, P.gem); d.r(hx, hy - 10, 1, 1, '#ffffff');
    } else {
      d.r(hx, hy - 10, 1, 16, P.staff); d.r(hx, hy - 3, 1, 9, P.staffD); d.r(hx - 1, hy - 12, 3, 3, P.gem); d.r(hx - 1, hy - 12, 1, 1, '#ffffff'); d.r(hx + 1, hy - 10, 1, 1, P.gemD);
    }
  };
  const monkBandTails = () => { d.r(8 - wave, hY + 3, 4, 1, P.band); d.r(6 - wave * 2, hY + 4 + wave, 3, 1, P.bandD); d.r(9, hY + 4, 2, 1, P.bandD); };
  const monkHands = (hx, hy, skin, skinL) => {
    if (pose.af === 'high') { d.r(hx - 2, hy - 2, 2, 2, skin); d.r(hx - 2, hy - 2, 1, 1, skinL); } // open palm, fingers up
    if (pose.stomp) d.r(18 + pose.lf[0], 31, 2, 1, P.wrapD); // toes driven down
  };

  // ---- the office look (the standalone campaign, 2026-12-19) ----------------------------------------
  // The hero woke up in unemployment hell in office clothes, and switching weapon switches class, so every class is
  // the same office worker (white shirt, black tie, slacks, short dark hair) with that class's gear on top.
  if (heroLook === 'office') {
    const O = OFFICE_PAL;
    const gBody = gt(0), gHands = gt(1), gLegs = gt(2), gBack = gt(4);
    const backHand = cls === 'monk' ? P.wrapD : gHands ? gHands.d : O.skin, frontHand = cls === 'monk' ? P.wrap : gHands ? gHands.m : O.skin;
    // the back piece: the rogue's long scarf and the monk's sash stream out behind; the others wear a cape
    const capeBack = gBack && cls !== 'rogue' && cls !== 'monk';
    if (capeBack) { // a cape from the shoulders, long and wide enough to show past the shield on the back
      d.r(8 - wave, tY + 1, 5, 11, gBack.m); d.r(8 - wave, tY + 1, 1, 11, gBack.d);
      d.r(5 - wave * 2, tY + 6, 4, 7, gBack.m); d.r(5 - wave * 2, tY + 12, 4, 1, gBack.d); d.r(9 - wave, tY + 11, 4, 1, gBack.d);
      if (cls === 'ranger' || cls === 'wizard') { d.r(9, tY - 1, 4, 2, gBack.m); d.r(9, tY, 4, 1, gBack.d); } // a hood (ranger) or high collar (wizard) gathered at the neck
    }
    if (gBack && cls === 'rogue') { // the scarf's two broad tails, hanging down the back
      d.r(9 - wave, tY, 4, 3, gBack.m); d.r(8 - wave, tY + 3, 4, 4, gBack.m); d.r(8 - wave, tY + 3, 1, 4, gBack.d);
      d.r(7 - wave * 2, tY + 6, 3, 3, gBack.m); d.r(7 - wave * 2, tY + 9, 3, 1, gBack.d); d.r(11 - wave, tY + 2, 2, 5, gBack.d);
    }
    if (gBack && cls === 'monk') { // the sash's two long ends, hanging from the knot at the back of the waist
      d.r(10 - wave, tY + 6, 3, 2, gBack.m); d.r(9 - wave, tY + 8, 3, 4, gBack.m); d.r(9 - wave, tY + 8, 1, 4, gBack.d);
      d.r(7 - wave * 2, tY + 8, 2, 5, gBack.m); d.r(7 - wave * 2, tY + 13, 2, 1, gBack.d); d.r(9 - wave, tY + 12, 3, 1, gBack.d);
    }
    if (cls === 'knight' && !knightBlocking) knightBackShield();
    if (cls === 'ranger') rangerQuiver();
    if (cls === 'monk') monkBandTails();
    arm(12, tY + 1, pose.ab, gHands ? gHands.d : O.shirtD, backHand);
    const shoe = gLegs ? gLegs.m : O.shoe, shoeD = gLegs ? gLegs.d : O.shoeD;
    leg(13 + pose.lb[0], pose.lb[1], O.slacksD, O.slacksDD, shoe, shoeD);
    leg(17 + pose.lf[0], pose.lf[1], O.slacks, O.slacksD, shoe, shoeD, pose.kick);
    if (gLegs && !pose.kick && !pose.duck) { // greaves: plates up the shins
      for (const [lx, lift] of [[13 + pose.lb[0], pose.lb[1]], [17 + pose.lf[0], pose.lf[1]]]) { const b = 30 - lift; d.r(lx, b - 4, 3, 3, gLegs.m); d.r(lx + 2, b - 4, 1, 3, gLegs.l); }
    }
    // white shirt, black tie, belt
    d.r(12, tY, 8, 8, O.shirt); d.r(12, tY, 2, 8, O.shirtD); d.r(18, tY + 1, 1, 4, '#ffffff');
    d.r(14, tY, 1, 1, O.shirtD); d.r(17, tY, 1, 1, O.shirtD); // collar points
    d.r(15, tY, 2, 1, O.tie); d.r(15, tY + 1, 2, 4, O.tie); d.r(16, tY + 1, 1, 4, O.tieL); d.r(15, tY + 5, 2, 1, O.tie);
    d.r(12, tY + 6, 8, 1, O.belt); d.r(17, tY + 6, 1, 1, '#c8a040'); d.r(12, tY + 7, 8, 1, O.slacks);
    if (gBody) { // each class's body piece over the shirt, the tie still showing
      const b = gBody;
      if (cls === 'knight') { // a breastplate, the knot of the tie at the collar
        d.r(12, tY + 1, 8, 5, b.m); d.r(12, tY + 1, 2, 5, b.d); d.r(14, tY + 1, 5, 1, b.l); d.r(18, tY + 2, 1, 3, b.l);
        d.r(15, tY, 2, 2, O.tie); d.r(16, tY + 3, 1, 2, b.d);
      } else if (cls === 'ranger') { // an open jerkin with studs, and the quiver strap across it
        d.r(12, tY, 3, 7, b.m); d.r(17, tY, 3, 7, b.m); d.r(12, tY, 1, 7, b.d); d.r(19, tY + 1, 1, 5, b.l);
        d.r(13, tY + 2, 1, 1, b.l); d.r(13, tY + 4, 1, 1, b.l); d.r(18, tY + 3, 1, 1, b.d);
        d.line(13, tY, 19, tY + 6, P.leatherD);
      } else if (cls === 'rogue') { // a short fitted jacket with a high collar and a row of buttons
        d.r(12, tY, 3, 7, b.m); d.r(17, tY, 3, 7, b.m); d.r(12, tY, 1, 7, b.d); d.r(14, tY - 1, 1, 2, b.d); d.r(17, tY - 1, 1, 2, b.d);
        d.r(14, tY + 2, 1, 1, b.l); d.r(14, tY + 4, 1, 1, b.l); d.r(19, tY + 1, 1, 4, b.l);
      } else if (cls === 'wizard') { // a robe over the shirt down past the belt, trimmed down the front
        d.r(12, tY + 1, 8, 9, b.m); d.r(12, tY + 1, 2, 9, b.d); d.r(18, tY + 2, 1, 6, b.l);
        d.r(16, tY + 1, 1, 9, b.l); d.r(15, tY, 2, 2, O.tie); d.r(12, tY + 9, 8, 1, b.d);
      } else if (cls === 'monk') { // a wrapped gi, the lapels crossing, tied with a dark sash
        d.r(12, tY + 1, 8, 5, b.m); d.r(12, tY + 1, 2, 5, b.d); d.r(18, tY + 2, 1, 3, b.l);
        d.line(14, tY, 18, tY + 4, b.l); d.r(15, tY, 2, 1, O.tie); d.r(12, tY + 6, 8, 1, P.sash);
      }
    }
    if (capeBack) { d.r(12, tY, 3, 1, gBack.m); d.r(13, tY, 1, 1, gBack.l); } // the cape's clasp on the shoulder
    if (gBack && cls === 'rogue') { d.r(12, tY - 1, 8, 2, gBack.m); d.r(12, tY, 8, 1, gBack.d); d.r(13, tY - 1, 2, 1, gBack.l); } // the scarf round the neck
    if (gBack && cls === 'monk') { d.r(12, tY + 6, 8, 1, gBack.m); d.r(13, tY + 6, 2, 1, gBack.l); } // the sash at the waist
    if (G.gear && G.gear.amulet && heroLook === 'office') { d.r(15, tY + 2, 2, 1, '#f0c040'); d.r(15, tY + 3, 2, 2, '#e04a6a'); } // the Rejection Amulet
    // head: the same face for every class, unless the knight's helmet covers it
    if (cls === 'knight') knightHelmet();
    else {
      d.r(12, hY + 1, 9, 8, O.skin); d.r(12, hY + 1, 1, 7, O.skinD);
      d.r(12, hY, 8, 2, O.hair); d.r(11, hY + 1, 3, 5, O.hair); d.r(15, hY + 2, 4, 1, O.hair); d.r(20, hY + 1, 1, 1, O.hair);
      d.r(14, hY + 5, 1, 2, O.skinD); // ear
      eye(18, hY + 4);
      d.r(20, hY + 6, 1, 1, '#d89a6a'); d.r(17, hY + 7, 2, 1, '#c07a5a');
      if (cls === 'ranger') {
        // a green feathered cap, tipped back
        d.r(11, hY + 1, 10, 1, P.hoodD); d.r(12, hY - 1, 8, 2, P.main); d.r(13, hY - 2, 6, 1, P.main); d.r(14, hY - 2, 3, 1, P.mainL);
        d.r(9, hY, 3, 1, P.main); d.r(8, hY + 1, 2, 1, P.mainD);
        d.r(10 - wave, hY - 3, 1, 1, '#e04040'); d.r(11 - wave, hY - 2, 2, 1, '#e04040'); d.r(13, hY - 1, 1, 1, '#a02828');
      } else if (cls === 'rogue') rogueHood(false);
      else if (cls === 'wizard') wizardHat();
      else if (cls === 'monk') { d.r(12, hY + 2, 9, 1, P.band); d.r(12, hY + 3, 9, 1, P.bandD); }
    }
    const [hx, hy] = arm(19, tY + 1, pose.af, gHands ? gHands.m : O.shirt, frontHand);
    if (cls === 'knight') { knightSword(hx, hy); if (knightBlocking) knightFrontShield(); }
    else if (cls === 'ranger') rangerBow(hx, hy);
    else if (cls === 'rogue') rogueDagger(hx, hy);
    else if (cls === 'wizard') wizardStaff(hx, hy);
    else if (cls === 'monk') monkHands(hx, hy, O.skin, '#ffd8b0');
    if (pose.hurt) { d.r(23, hY, 1, 2, '#ffffff'); d.r(25, hY + 3, 1, 1, '#ffffff'); }
    return;
  }

  // ---- class art (the classic heroes) ---------------------------------------------------------------
  if (cls === 'knight') {
    // shield on back (unless blocking)
    if (!knightBlocking) knightBackShield();
    arm(12, tY + 1, pose.ab, P.metalD, P.metalD);
    leg(13 + pose.lb[0], pose.lb[1], P.metalD, '#5a6478', P.boot, P.bootD);
    leg(17 + pose.lf[0], pose.lf[1], P.pants, P.metalD, P.boot, P.bootD, pose.kick);
    // torso: armour + blue tabard
    d.r(11, tY, 10, 8, P.metal); d.r(11, tY, 2, 8, P.metalD); d.r(19, tY + 1, 1, 3, P.metalL);
    d.r(13, tY + 2, 6, 6, P.main); d.r(13, tY + 2, 1, 6, P.mainD); d.r(15, tY + 3, 2, 3, P.gold);
    d.r(11, tY + 6, 10, 1, '#5a4030'); d.r(16, tY + 6, 2, 1, P.gold);
    knightHelmet();
    // front arm + sword
    const [hx, hy] = arm(19, tY + 1, pose.af, P.metal, P.metalD);
    knightSword(hx, hy);
    if (knightBlocking) knightFrontShield();
  } else if (cls === 'ranger') {
    // cloak behind
    d.r(9 - wave, tY + 1, 4, 9, P.hoodD); d.r(10 - wave, tY + 1, 3, 1, P.hood);
    rangerQuiver();
    arm(12, tY + 1, pose.ab, P.mainD, P.skin);
    leg(13 + pose.lb[0], pose.lb[1], '#5a4a32', '#4a3a24', P.boot, P.bootD);
    leg(17 + pose.lf[0], pose.lf[1], P.pants, '#5a4a32', P.boot, P.bootD, pose.kick);
    d.r(12, tY, 8, 8, P.main); d.r(12, tY, 2, 8, P.mainD); d.r(18, tY + 1, 1, 4, P.mainL);
    d.r(12, tY + 5, 8, 1, P.leather); d.r(16, tY + 5, 2, 1, '#f0c040'); d.r(12, tY + 7, 8, 1, P.mainD);
    d.r(14, tY, 4, 1, P.mainL); // collar
    // head: face + hood
    d.r(12, hY + 1, 9, 8, P.skin);
    d.r(11, hY, 8, 3, P.hood); d.r(11, hY + 2, 4, 6, P.hood); d.r(12, hY - 1, 6, 1, P.hood); d.r(19, hY + 1, 1, 2, P.hood);
    d.r(8 - wave, hY + 3, 3, 2, P.hood); d.r(7 - wave, hY + 5, 2, 1, P.hoodD); // hood tip
    d.r(11, hY + 2, 1, 6, P.hoodD); d.r(15, hY + 2, 4, 1, P.hair);
    eye(18, hY + 4);
    d.r(20, hY + 6, 1, 1, '#d89a6a'); d.r(17, hY + 7, 2, 1, '#c07a5a');
    // bow
    const [hx, hy] = arm(19, tY + 1, pose.af, P.main, P.skin);
    rangerBow(hx, hy);
  } else if (cls === 'rogue') {
    // scarf tails flowing behind
    d.r(7 - wave, hY + 8, 5, 2, P.scarf); d.r(5 - wave * 2, hY + 9 + wave, 3, 2, P.scarfD); d.r(4 - wave, hY + 11, 2, 1, P.scarf);
    arm(12, tY + 1, pose.ab, P.mainD, P.mask);
    leg(13 + pose.lb[0], pose.lb[1], '#2a2438', '#1e1a28', P.boot, P.bootD);
    leg(17 + pose.lf[0], pose.lf[1], P.pants, '#2a2438', P.boot, P.bootD, pose.kick);
    d.r(12, tY, 8, 8, P.main); d.r(12, tY, 2, 8, P.mainD); d.r(18, tY + 1, 1, 4, P.mainL);
    d.r(12, tY + 5, 8, 1, P.belt); d.r(13, tY + 6, 2, 2, P.metalD); d.r(15, tY + 1, 1, 4, P.mainD);
    rogueHood(true);
    const [hx, hy] = arm(19, tY + 1, pose.af, P.main, P.mask);
    rogueDagger(hx, hy);
  } else if (cls === 'wizard') {
    arm(12, tY + 1, pose.ab, P.mainD, P.skin);
    // robe covers legs: feet peek out according to leg offsets
    const fb = 13 + pose.lb[0], ff = 17 + pose.lf[0];
    if (pose.lb[1] < 2) d.r(fb, 29 - pose.lb[1], 4, 2, P.boot);
    if (pose.lf[1] < 2) d.r(ff, 29 - pose.lf[1], 4, 2, P.boot);
    const flare = pose.w === 'glide' ? 3 : 0;
    const hemL = 10 - flare - (pose.lb[0] < 0 ? 1 : 0), hemR = 22 + flare + (pose.lf[0] > 0 ? 1 : 0);
    for (let y = tY; y <= 28 + (pose.lb[1] > 2 ? -2 : 0); y++) {
      const t = (y - tY) / (28 - tY);
      const x0 = Math.round(lerp(12, hemL, t)), x1 = Math.round(lerp(20, hemR, t));
      d.r(x0, y, x1 - x0, 1, P.main); d.r(x0, y, 2, 1, P.mainD);
    }
    d.r(hemL, 28 + (pose.lb[1] > 2 ? -2 : 0), hemR - hemL, 1, P.gold);
    d.r(16, tY + 2, 1, 10, P.gold); d.r(12, tY + 6, 8, 1, P.goldD);
    // face + beard
    d.r(12, hY + 2, 9, 7, P.skin);
    eye(18, hY + 4);
    d.r(20, hY + 6, 1, 1, '#d89a6a');
    d.r(15, hY + 6, 7, 3, P.beard); d.r(15, hY + 9, 6, 2, P.beard); d.r(16, hY + 11, 4, 2, P.beard); d.r(17, hY + 13, 2, 1, P.beardD); d.r(15, hY + 8, 1, 3, P.beardD);
    d.r(17, hY + 5, 4, 1, P.beard); // moustache
    wizardHat();
    const [hx, hy] = arm(19, tY + 1, pose.af, P.main, P.skin);
    wizardStaff(hx, hy);
  } else if (cls === 'monk') {
    monkBandTails();
    arm(12, tY + 1, pose.ab, P.skinD, P.wrapD);
    leg(13 + pose.lb[0], pose.lb[1], P.mainD, '#94480e', P.wrap, P.wrapD);
    leg(17 + pose.lf[0], pose.lf[1], P.main, P.mainD, P.wrap, P.wrapD, pose.kick);
    d.r(12, tY, 8, 8, P.main); d.r(12, tY, 2, 8, P.mainD); d.r(18, tY + 1, 1, 4, P.mainL);
    d.r(16, tY, 3, 3, P.skin); d.r(17, tY + 3, 1, 1, P.skin); // V neck
    d.r(12, tY + 5, 8, 2, P.sash); d.r(13, tY + 7, 2, 2, P.sash);
    // bald head
    d.r(12, hY + 1, 9, 8, P.skin); d.r(13, hY, 7, 1, P.skin); d.r(12, hY + 1, 2, 7, P.skinD);
    d.r(14, hY + 1, 3, 1, P.skinL); d.r(15, hY + 2, 1, 1, P.skinL);
    d.r(12, hY + 2, 9, 1, P.band); d.r(12, hY + 3, 9, 1, P.bandD);
    d.r(17, hY + 4, 3, 1, '#7a3a1a'); // brow
    eye(18, hY + 5);
    d.r(20, hY + 7, 1, 1, P.skinD); d.r(17, hY + 8, 3, 1, '#a0502a');
    d.r(11, hY + 5, 1, 2, P.skinD); // ear
    const [hx, hy] = arm(19, tY + 1, pose.af, P.skin, P.wrap);
    monkHands(hx, hy, P.skin, P.skinL);
  }

  // hurt: little sweat drops / stars
  if (pose.hurt) { d.r(23, hY, 1, 2, '#ffffff'); d.r(25, hY + 3, 1, 1, '#ffffff'); }
}

const HERO_FRAME_NAMES = Object.keys(HERO_POSES);
/* Hero frames are HERO_FRAME (48) px square: the 32 x 32 hero drawing sits in the middle with HERO_PAD (8) px of room
 * on every side, so a pose can reach past the old edge (the wizard's staff raised over its hat, a wide swing) without
 * being cut off; the body is the same size and in the same place (user choice 2026-12-22, "option 1": a bigger frame,
 * the same body, after the 32 x 32 frame left no room to raise the staff). drawHeroFrame still draws in the 32 x 32
 * frame's coordinates (they may now go from -8 to 39); everything that draws a hero sprite puts it HERO_PAD up and left
 * of where the 32 x 32 frame went. */
const HERO_PAD = 8, HERO_FRAME = 32 + HERO_PAD * 2;
const HeroSprites = {}; // HeroSprites[cls][pose] = [right, left] (2 flutter variants each: index 0/1)
// HeroTips[cls][pose][tick]: the rogue's dagger tip (and the ranger's bow or arrowhead, unused) in that frame, drawn facing right ([x, y] in the 32x32 frame, or null)
const HeroTips = {};
let heroTip = null; // (set by drawHeroFrame: rogueDagger)
const HeroFlash = {};

function buildHeroSprites(cls) {
  if (HeroSprites[cls]) return HeroSprites[cls];
  const set = {}, flash = {}, tips = {};
  for (const name of HERO_FRAME_NAMES) {
    set[name] = []; flash[name] = []; tips[name] = [];
    for (let tick = 0; tick < 2; tick++) {
      const c = makeCanvas(HERO_FRAME, HERO_FRAME), cg = ctx2d(c);
      heroTip = null;
      cg.translate(HERO_PAD, HERO_PAD); drawHeroFrame(cg, cls, name, tick); cg.setTransform(1, 0, 0, 1, 0, 0);
      tips[name].push(heroTip);
      outlineCanvas(c, '#140c1c');
      const l = flipCanvas(c);
      set[name].push([c, l]);
      flash[name].push([silhouette(c, '#ffffff'), silhouette(l, '#ffffff')]);
    }
  }
  HeroSprites[cls] = set; HeroFlash[cls] = flash; HeroTips[cls] = tips;
  return set;
}

/** Public preview for character creation. t: integer frame counter or ms. */
function drawHeroPreviewImpl(canvas, cls, t) {
  if (!canvas || !canvas.getContext) return;
  if (!HERO_PAL[cls]) cls = 'knight';
  const set = buildHeroSprites(cls);
  // t: an integer is an animation frame counter; a fractional number is time in seconds
  // (the app passes performance.now() / 1000).
  const n = Math.abs(Number(t) || 0);
  const step = Number.isInteger(n) ? n : Math.floor(n * 4);
  const f = step % 4;
  const spr = set['idle' + f][Math.floor(step / 2) % 2][0];
  const g = canvas.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, canvas.width, canvas.height);
  // crop to the drawn area (rows 0..31, cols 4..28) for a tighter fit
  const sx = 2 + HERO_PAD, sy = HERO_PAD, sw = 28, sh = 32;
  const scale = Math.max(1, Math.floor(Math.min(canvas.width / sw, canvas.height / sh)));
  const dw = sw * scale, dh = sh * scale;
  const dx = Math.floor((canvas.width - dw) / 2), dy = Math.floor((canvas.height - dh) / 2);
  // soft ground shadow
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.fillRect(dx + 8 * scale, dy + 30 * scale, 14 * scale, 2 * scale);
  g.drawImage(spr, sx, sy, sw, sh, dx, dy, dw, dh);
}
