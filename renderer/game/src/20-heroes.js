/* ==========================================================================
 * 20-heroes.js — the five hero classes, drawn in code as a pixel paper doll
 * (legs, torso, head, arms + class gear), then auto-outlined and mirrored.
 * Drawn in a 32x32 frame, facing right, feet on row 30, body centred on x=16; the built sprite is 48x48 with that frame
 * in its middle, so poses may reach 8 px past it on every side (HERO_PAD).
 * ======================================================================== */

const HERO_PAL = {
  knight: { skin: '#f2c28e', main: '#3a5ad8', mainD: '#263c98', mainL: '#6a8af0', metal: '#c8d0e0', metalD: '#7a84a0', metalL: '#ffffff', metalDD: '#525c78', metalM: '#dfe5f0', mainDD: '#182868', boot: '#4a3848', bootD: '#2e2230', bootL: '#6e5668', accent: '#e03a3a', accentD: '#a02828', accentL: '#ff7a6a', gold: '#f0c040', goldD: '#b08020', goldL: '#fff0a0', pants: '#8a94b0' },
  ranger: { skin: '#f2c28e', skinD: '#c88a5c', mainDD: '#1c461a', mainM: '#5cb048', hoodL: '#48a052', leatherL: '#b47e46', bootL: '#926238', bowD: '#7a4e20', stringD: '#a8a08c', main: '#4a9a3a', mainD: '#2e6a28', mainL: '#7ac85a', hood: '#2e7a3a', hoodD: '#1e5228', leather: '#8a5a2a', leatherD: '#5e3a1a', boot: '#6a4422', bootD: '#442a14', pants: '#7a6a4a', hair: '#8a4a2a', bow: '#b07a3a', string: '#f0e8d0', accent: '#e8e0c0' },
  rogue: { skin: '#e8b080', skinD: '#b87c50', mainDD: '#26163f', mainM: '#6e4aa4', maskL: '#443a5c', scarfL: '#f0707c', bootL: '#443848', beltL: '#a88256', main: '#5a3a8a', mainD: '#3a2460', mainL: '#8060b8', mask: '#2a2238', scarf: '#d83a4a', scarfD: '#982838', boot: '#2a2230', bootD: '#16121c', pants: '#3a3448', metal: '#e0e8f8', metalD: '#8a94b0', belt: '#7a5a3a', eye: '#f8f0a0' },
  wizard: { skin: '#f2c28e', skinD: '#c88a5c', main: '#3a4ac8', mainD: '#262e88', mainDD: '#1a1f60', mainM: '#4c5edc', mainL: '#6a7af0', gold: '#f0c040', goldD: '#b08020', goldL: '#fff0a0', beard: '#f4f4f8', beardD: '#b8b8c8', beardDD: '#8c8ca4', staff: '#8a5a2a', staffD: '#5a3a1a', staffL: '#b8844a', gem: '#5af0f8', gemD: '#2aa0c8', boot: '#6a3a2a', bootL: '#94583e', bootD: '#46241a' },
  monk: { skin: '#f0b47e', skinD: '#c48450', skinL: '#fcd4a4', skinDD: '#8a5426', mainDD: '#7c2c0c', mainM: '#f07c34', sashL: '#48485e', wrapDD: '#988c70', main: '#e2621c', mainD: '#a84212', mainL: '#ff9a4c', sash: '#2a2a3a', band: '#e03a3a', bandD: '#a02828', wrap: '#f4ecd8', wrapD: '#c8bca0', boot: '#e8a46a' },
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
  // (run0..run7, the walk: added below from RUN_LEG)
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
  // drinking from the company thermos (58-snacks.js), standing still: brought up, tipped at the mouth, tipped further with
  // the head back. The weapon waits in the far hand
  drink0: { by: 0, lb: [0, 0], lf: [0, 0], ab: 'down', af: 'fwd', w: 'rest', drink: 1 },
  // on a bench (58-snacks.js): the seat is 4 px up, the thighs along it and the shins down; sit1 with the eyes shut
  sit0: { by: 2, lb: [0, 0], lf: [0, 0], ab: 'down', af: 'fwd', w: 'rest', duck: true, sit: true },
  sit1: { by: 2, lb: [0, 0], lf: [0, 0], ab: 'down', af: 'fwd', w: 'rest', duck: true, sit: true, blink: true },
  drink1: { by: 0, lb: [0, 0], lf: [0, 0], ab: 'down', af: 'rise', w: 'rest', drink: 2 },
  drink2: { by: 0, lb: [0, 0], lf: [0, 0], ab: 'down', af: 'rise', w: 'rest', drink: 3, tilt: -1, blink: true },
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
  rsnap: { by: 0, lb: [-2, 0], lf: [2, 0], ab: 'fling', af: 'aim', w: 'snap' }, // (these two only the ranger's: RANGER_SHOT)
  rnock: { by: 0, lb: [-2, 0], lf: [2, 0], ab: 'out', af: 'aim', w: 'nock' },
  rsnap2: { by: 0, lb: [-2, 0], lf: [2, 0], ab: 'out', af: 'aim', w: 'nock' },
  rloose2: { by: 0, lb: [-2, 0], lf: [2, 0], ab: 'out', af: 'aim', w: 'nock' },
  rnock2: { by: 0, lb: [-2, 0], lf: [2, 0], ab: 'out', af: 'aim', w: 'nock' },
  rsnap3: { by: 0, lb: [-2, 0], lf: [2, 0], ab: 'out', af: 'aim', w: 'nock' },
  rloose3: { by: 0, lb: [-2, 0], lf: [2, 0], ab: 'out', af: 'aim', w: 'nock' },
  rnock3: { by: 0, lb: [-2, 0], lf: [2, 0], ab: 'out', af: 'aim', w: 'nock' },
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
  // the rogue's first cut, drawn back for a moment before it lands (the attack weight pass, 2026-12-23)
  rwind: { by: 1, lb: [-2, 0], lf: [2, 0], ab: 'out', af: 'back', w: 'windup' },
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

/* A class's own version of a shared pose. The monk's (user reports 2026-12-23: "the monk visually looks like he's facing
 * both towards the left and towards the right at the same time", "the issue is more the body positioning"): with no
 * weapon to point the way, standing straight with its arms down said nothing about where it faced. It stands in a guard:
 * feet wide, the far palm reaching out ahead (far), the near fist drawn back at the hip with the elbow behind (chamber),
 * and runs leaning forward. lean: how far the body above the sash is ahead of the legs, px. */
const HERO_CLASS_POSES = {
  knight: {}, ranger: {}, rogue: {}, wizard: {}, // (filled in below: READY and the walk)
  monk: {
    idle0: { by: 0, lb: [-4, 0], lf: [2, 0], near: [3, 4, 0, 0], far: [-3, -5, 0, 0], ab: 'far', af: 'chamber', w: 'rest', lean: 1 },
    idle1: { by: 1, lb: [-4, 0], lf: [2, 0], near: [3, 4, 0, 0], far: [-3, -5, 0, 0], ab: 'far', af: 'chamber', w: 'rest', lean: 1 },
    idle2: { by: 0, lb: [-4, 0], lf: [2, 0], near: [3, 4, 0, 0], far: [-3, -5, 0, 0], ab: 'far', af: 'chamber', w: 'rest', lean: 1 },
    idle3: { by: 0, lb: [-4, 0], lf: [2, 0], near: [3, 4, 0, 0], far: [-3, -5, 0, 0], ab: 'far', af: 'chamber', w: 'rest', lean: 1, blink: true },
  },
};

/* The run (user 2026-12-23: "the walking animations are a little awkward too", "it applies to all"; and 2026-12-24: "Sprites
 * still look awkward walking/running"). Eight frames, each leg going through RUN_LEG half a cycle apart: [knee, foot, lift,
 * tilt], px ahead of the hip; tilt 1 the toe up as the heel lands, -1 the heel up as the toe pushes off. A step is four
 * frames: the foot lands, takes the weight, pushes off, and then both are in the air. (It was a walk at a run's speed: one
 * foot always down, and sliding.) While a foot is down it goes back RUN_STEP_PX a frame, just what the ground does, so it
 * stays where it landed: RUN_LEG's first three feet are 6 px apart for that. The body is lowest as it takes the weight and
 * highest in the air, the arms swing against the legs, and the upper body leans into it (tilt, px at the head:
 * buildHeroSprites). runFrame picks the frame from the ground covered, everywhere the run is drawn. */
const RUN_FRAMES = 8, RUN_STEP_PX = 6, RUN_STEP_WIZARD = 5; // (he takes shorter steps: WIZARD_STEP)
const runStep = (cls) => (cls === 'wizard' ? RUN_STEP_WIZARD : RUN_STEP_PX);
const runFrame = (px, cls) => Math.floor(Math.abs(px) / runStep(cls)) % RUN_FRAMES;
// (the legs are 4 px wide with 5 px boots, the hips 1 px higher than standing: at 3 px, once they split apart they looked too
// small for the body: user report 2026-12-23, "now the legs and feet seem too small ... We need something in between")
const RUN_LEG = [[3, 5, 0, 1], [3, -1, 0, 0], [-2, -7, 0, -1], [-3, -8, 2, -1], [-3, -7, 4, -1], [3, -3, 3, -1], [5, 3, 3, 0], [5, 7, 2, 1]];
const RUN_BY = [-1, 0, -2, -3], RUN_NEAR = ['back', 'back', 'down', 'fwd', 'fwd', 'fwd', 'down', 'back'];
for (let i = 0; i < RUN_FRAMES; i++) {
  const near = RUN_LEG[i], far = RUN_LEG[(i + 4) % 8];
  // lb, lf: the feet, as the other poses give them (from 13 and 17; the walk's hips are at 14 and 15, close, so each leg clears the other)
  const p = { by: RUN_BY[i % 4], lb: [far[1] + 1, far[2]], lf: [near[1] - 2, near[2]], ab: RUN_NEAR[(i + 4) % 8], af: RUN_NEAR[i], w: 'run', near, far, tilt: 2 };
  HERO_POSES['run' + i] = p;
  // (each class's own run, with its arms: RUN_ARMS. The wizard's has no lean: user report 2026-12-23, "wizard leans too far
  // forward when walking. His legs look disconnected from the body at the hip": it slid the robe's top off its skirt)
}
/* The upper body runs too (user 2026-12-24: "our character (at least for the knight) runs with his arms directly at his side.
 * There is a ton of movement from the lower body while the upper body floats along with it"; and of the office worker with
 * nothing in hand, "the basic starting worker character has a weird run cycle animation"). The classes held one arm pose
 * through all eight frames. Now both arms swing from the shoulder, bent at the elbow, against the legs, and what they hold
 * goes with them. RUN_ARMS gives each class its swing in five steps, back to front: [elbow x, y, hand x, y], x in the frame
 * and y from the top of the chest; near: the arm on our side, from the back of the chest; far: the one beyond, from the
 * front of it (null: the body hides it). hold: what is in the near hand, step by step (the drawing says how it reads it).
 * With them: tw, the chest turning with the shoulders; sink, the head settling a pixel as the weight comes down; lean, how
 * far the upper body leans in each frame of a step; pl, the knight's plume dragging as he rises. */
/* They run in their ready stance, with some movement round it (user 2026-12-24, after a full sprinter's swing was too much,
 * "Upper body should have some movement, but not like someone sprinting": "the monk is the best one. He stays in a ready
 * fighting stance but his fists arms, and upper body move some"). So hands stay up and elbows bent, and what they hold keeps
 * its place, a few px either way. (An arm swung back shows its elbow behind the body, the hand forward of it: with the hand
 * furthest back it was one straight line, "the straight running arm looks weird on the wizard".) */
const RUN_ARMS = {
  // loose fists at the waist
  bare: { near: [[10, 4, 12, 6], [11, 5, 14, 6], [12, 5, 16, 5], [13, 5, 17, 5], [14, 5, 18, 4]], far: [[9, 4, 11, 6], [10, 5, 12, 6], null, [18, 5, 20, 4], [19, 5, 21, 3]], lean: [2, 2, 2, 3] },
  // on guard: the shield up ahead, the sword hand at the hip, the point ahead and low, its height steady; hold: the blade from
  // the hand; hold2: the shield from where it stands: still, but for giving a pixel as he rises, so it bobs less than he does
  // (user 2026-12-24: "the knight's shield is still too busy")
  knight: { near: [[10, 4, 12, 7], [11, 5, 13, 7], [11, 5, 14, 6], [12, 5, 15, 6], [12, 5, 16, 5]], far: [null, null, null, null, null], lean: [1, 1, 1, 1],
    hold: [[15, 4], [15, 5], [15, 5], [15, 6], [15, 7]], hold2: [[0, 0], [0, 1], [0, 0], [0, 1], [0, 0]] },
  // the bow out ahead, clear of the face, the other hand up by the string
  ranger: { near: [[14, 5, 20, 5], [15, 5, 20, 5], [15, 5, 21, 5], [16, 5, 22, 4], [16, 4, 22, 3]], far: [[18, 4, 19, 2], [18, 4, 19, 2], [18, 4, 20, 2], [18, 4, 20, 2], [18, 4, 20, 1]], lean: [2, 2, 2, 3] },
  // the knife ahead and low, the off hand up in front as a guard (cocked back behind him it was a sleeve with no hand to it:
  // user 2026-12-24, "I can't tell where it ends so it looks like it's just trailing at his back"); hold: its point from the hand
  rogue: { near: [[13, 5, 17, 7], [13, 5, 18, 7], [14, 5, 19, 7], [15, 5, 20, 6], [15, 5, 20, 6]], far: [[18, 4, 21, 2], [18, 4, 21, 2], [18, 4, 21, 2], [19, 4, 22, 2], [19, 4, 22, 1]], lean: [2, 2, 2, 3],
    hold: [[1, 4], [1, 5], [0, 5], [0, 5], [-1, 5]] },
  // the staff upright ahead, the gem steady, the other hand at the hip, clear of the robe or shirt; hold: its foot from the hand
  wizard: { near: [[14, 5, 20, 5], [14, 5, 20, 5], [15, 5, 21, 5], [15, 5, 22, 4], [15, 4, 22, 4]], far: [[8, 4, 9, 6], [8, 4, 9, 6], [8, 4, 9, 7], [9, 5, 10, 7], [9, 5, 10, 7]], lean: [0, 0, 0, 0], hold: [-1, -1, 0, 0, 1] },
  // fists up, elbows in
  monk: { near: [[8, 3, 10, 6], [9, 4, 13, 6], [12, 5, 17, 4], [15, 5, 19, 2], [15, 4, 21, 0]], far: [[8, 3, 10, 5], [9, 4, 11, 6], null, [19, 4, 22, 2], [20, 4, 23, 0]], lean: [2, 2, 2, 3] },
};
const RUN_SWING = [0, 0, 1, 3, 4, 4, 3, 1], RUN_SINK = [0, 1, 1, 0];
HERO_CLASS_POSES.bare = {};
for (const cls of Object.keys(RUN_ARMS)) for (let i = 0; i < RUN_FRAMES; i++) {
  const A = RUN_ARMS[cls], n = RUN_SWING[i], f = RUN_SWING[(i + 4) % 8];
  HERO_CLASS_POSES[cls]['run' + i] = Object.assign({}, HERO_POSES['run' + i], {
    pump: { near: A.near[n], far: A.far[f], hold: A.hold && A.hold[n], hold2: A.hold2 && A.hold2[f] }, tw: n < 2 ? -1 : n > 2 ? 1 : 0,
    sink: RUN_SINK[i % 4], tilt: A.lean[i % 4], pl: cls === 'knight' && i % 4 > 1 ? -1 : 0,
  });
}

/* Ready stances (2026-12-23, after the user's "take a look at shovel knight for inspiration": what reads there is feet
 * planted apart with a gap between them and the weapon held clear of the body, and the standing pose, the one seen most,
 * says who the character is). These stood with feet together and arms down. The legs are the walk's, so standing and
 * walking match. The knight on guard, the ranger square with the bow out, the rogue low with the dagger ahead. */
const READY = {
  knight: { by: 0, near: [1, 2, 0, 0], far: [-1, -3, 0, 0], ab: 'down', af: 'back', w: 'rest' },
  ranger: { by: 0, near: [1, 2, 0, 0], far: [-1, -3, 0, 0], ab: 'back', af: 'fwd', w: 'rest' },
  rogue: { by: 1, near: [3, 3, 0, 0], far: [-2, -4, 0, 0], ab: 'guard', af: 'fwd', w: 'rest', tilt: 1 },
};
/* Attack poses with weight (user 2026-12-23: "shovel knight has great attack weight and animations too. If we need to
 * resize a bunch of stuff to get things to read more clearly, we can"). Filmed frame by frame: the monk's cross was drawn
 * wholly behind its body and its fists were 2 px, the rogue's first cut had no wind-up. Strikes now stride out on the
 * walk's legs and lean into the blow (tilt), with a big fist (fist: the near hand's; cross, sky: arm). Looks only: the hit
 * areas, damage and timing are the attacks' own. */
const STRIKES = {
  rogue: {
    rwind: { by: 1, near: [1, 1, 0, 0], far: [-2, -4, 0, 0], ab: 'out', af: 'back', w: 'windup' },
    atk1: { by: 1, near: [3, 5, 0, 0], far: [-3, -6, 0, -1], ab: 'back', af: 'out', w: 'strike', tilt: 2 },
    rcut1: { by: 1, near: [3, 5, 0, 0], far: [-3, -5, 0, -1], ab: 'back', af: 'low', w: 'dfwd', tilt: 2 },
    rlunge: { by: 2, near: [4, 7, 0, 0], far: [-4, -8, 0, -1], ab: 'up', af: 'out', w: 'strike', tilt: 3 },
  },
  monk: {
    mchamber: { by: 1, near: [2, 3, 0, 0], far: [-3, -5, 0, 0], ab: 'far', af: 'chamber', w: 'windup' },
    mjab: { by: 1, near: [3, 5, 0, 0], far: [-3, -6, 0, -1], ab: 'back', af: 'out', w: 'strike', tilt: 2, fist: true },
    punch2: { by: 1, near: [2, 4, 0, 0], far: [-3, -7, 0, -1], ab: 'cross', af: 'chamber', w: 'strike', tilt: 3 },
    upper: { by: -2, near: [2, 2, 0, 0], far: [-1, -3, 0, -1], ab: 'back', af: 'sky', w: 'strike', fist: true },
  },
};
for (const cls of Object.keys(STRIKES)) for (const n of Object.keys(STRIKES[cls])) {
  const p = STRIKES[cls][n];
  HERO_CLASS_POSES[cls][n] = Object.assign({ lb: [p.far[1] + 1, p.far[2]], lf: [p.near[1] - 2, p.near[2]] }, p);
}
// the wizard leans into a thrust and a sweep of the staff
for (const n of ['atk1', 'wsweep']) HERO_CLASS_POSES.wizard[n] = Object.assign({}, HERO_POSES[n], { tilt: 1 });
/* The ranger's shot (user report 2026-12-23: "ranger does not really have smear frames and feels clunky still"). It dropped
 * 2 px and rose again with every shot, and the bow went from aimed to hanging and back with nothing between. Now the bow
 * stays up and one motion runs through the whole recovery: the string snaps forward in a pale smear with the drawing hand
 * flung back (rsnap), follow-through (rloose), the hand to the quiver (rreach), an arrow on the string (rnock). */
const RANGER_SHOT = {
  rsnap: { by: 0, near: [2, 3, 0, 0], far: [-2, -4, 0, 0], ab: 'fling', af: 'aim', w: 'snap' },
  rloose: { by: 0, near: [2, 3, 0, 0], far: [-2, -4, 0, 0], ab: 'fling', af: 'aim', w: 'loose' },
  rreach: { by: 0, near: [1, 2, 0, 0], far: [-1, -3, 0, 0], ab: 'quiver', af: 'aim', w: 'loose' },
  rnock: { by: 0, near: [1, 2, 0, 0], far: [-1, -3, 0, 0], ab: 'out', af: 'aim', w: 'nock' },
  // three shots, each its own (user 2026-12-23: "ranger needs a little more variation on the basic attacks"; they were the
  // same to the pixel): upright; then dropped into a lunge with the bow canted over (2); then leaned back into a full draw
  // and stepped into it (3). The nock after each is the next one's stance, so the string can be read as it comes
  rnock2: { by: 2, near: [3, 5, 0, 0], far: [-3, -5, 0, 0], ab: 'out', af: 'aim', w: 'nockcant', tilt: 1 },
  rsnap2: { by: 3, near: [4, 6, 0, 0], far: [-4, -7, 0, -1], ab: 'fling', af: 'aim', w: 'snapcant', tilt: 2 },
  rloose2: { by: 3, near: [4, 6, 0, 0], far: [-4, -7, 0, -1], ab: 'fling', af: 'aim', w: 'loosecant', tilt: 2 },
  rnock3: { by: 0, near: [2, 3, 0, 0], far: [-3, -5, 0, 0], ab: 'out', af: 'aim', w: 'draw', tilt: -1 },
  rsnap3: { by: 0, near: [4, 6, 0, 0], far: [-3, -6, 0, -1], ab: 'fling', af: 'aim', w: 'snapbig', tilt: 2 },
  rloose3: { by: 0, near: [4, 6, 0, 0], far: [-3, -6, 0, -1], ab: 'fling', af: 'aim', w: 'loose', tilt: 2 },
};
for (const n of Object.keys(RANGER_SHOT)) { const p = RANGER_SHOT[n]; HERO_CLASS_POSES.ranger[n] = Object.assign({ lb: [p.far[1] + 1, 0], lf: [p.near[1] - 2, 0] }, p); }
/* The aimed, charged and special moves, after the strings (user 2026-12-23, "Yes, do those"). Filmed, they shared three
 * frozen poses: the bow still held an arrow it had shot, the throwing arm wound back after the dagger had gone, the staff
 * hung hidden behind the robe. Each now shows its cause on the frame it happens, with one clear extreme held. */
const AIMED = {
  knight: { kup: { by: -1, near: [2, 3, 0, 0], far: [-2, -4, 0, -1], ab: 'back', af: 'up', w: 'ufwd', pl: 1 },
    // the shield rush: driven in behind the shield, off the back foot, the plume streaming
    krush: { by: 2, near: [4, 6, 0, 0], far: [-4, -7, 0, -1], ab: 'out', af: 'out', w: 'special', pl: -1, tilt: 3 } },
  ranger: {
    bup0: { by: 1, near: [2, 3, 0, 0], far: [-2, -4, 0, 0], ab: 'fling', af: 'high', w: 'upsnap' },
    bup1: { by: 0, near: [2, 3, 0, 0], far: [-2, -4, 0, 0], ab: 'fling', af: 'high', w: 'uploose' },
    bdn0: { by: -2, near: [1, -1, 4, -1], far: [-1, -4, 5, -1], ab: 'fling', af: 'down', w: 'downsnap' },
    bdn1: { by: -2, near: [2, 0, 4, -1], far: [-1, -4, 5, -1], ab: 'fling', af: 'down', w: 'downloose' },
  },
  rogue: {
    rfling: { by: 1, near: [3, 5, 0, 0], far: [-3, -6, 0, -1], ab: 'back', af: 'out', w: 'none', tilt: 2 },
    rflung: { by: 1, near: [3, 5, 0, 0], far: [-3, -5, 0, 0], ab: 'back', af: 'low', w: 'none', tilt: 2 },
    rflingu: { by: 0, near: [2, 4, 0, 0], far: [-2, -5, 0, -1], ab: 'back', af: 'rise', w: 'none' },
    rflungu: { by: 0, near: [2, 4, 0, 0], far: [-2, -5, 0, 0], ab: 'back', af: 'out', w: 'none' },
    rup0: { by: 3, near: [3, 2, 0, 0], far: [-3, -4, 0, 0], ab: 'back', af: 'low', w: 'dfwd' },
    rup1: { by: -2, near: [1, 1, 0, -1], far: [-1, -3, 0, -1], ab: 'back', af: 'sky', w: 'up' },
    rdrop: { by: -2, near: [0, -3, 4, -1], far: [-3, -6, 6, -1], ab: 'upback', af: 'down', w: 'down', tilt: 1 },
  },
  wizard: {
    wdip: { by: 3, near: [2, 3, 0, 0], far: [-2, -4, 0, 0], ab: 'fwd', af: 'fwd', w: 'windup' },
    wsky: { by: -1, near: [2, 3, 0, 0], far: [-3, -4, 0, -1], ab: 'up', af: 'high', w: 'hoist' },
    wdown: { by: -2, near: [1, -1, 3, -1], far: [-1, -4, 4, -1], ab: 'upback', af: 'fwd', w: 'plunge' },
    wfire0: { by: 1, near: [4, 6, 0, 0], far: [-4, -7, 0, -1], ab: 'out', af: 'out', w: 'strike', tilt: 1 },
    wfire1: { by: 1, near: [3, 5, 0, 1], far: [-3, -6, 0, 0], ab: 'out', af: 'out', w: 'strike', tilt: -1 },
  },
  monk: {
    mpalm: { by: 2, near: [4, 7, 0, 0], far: [-4, -8, 0, -1], ab: 'back', af: 'out', w: 'strike', tilt: 3, fist: true },
    kick: { by: 0, lb: [-3, 2], lf: [0, 0], ab: 'back', af: 'chamber', w: 'run', kick: true, tilt: -2 },
  },
};
for (const cls of Object.keys(AIMED)) for (const n of Object.keys(AIMED[cls])) {
  const p = AIMED[cls][n];
  HERO_CLASS_POSES[cls][n] = p.near ? Object.assign({ lb: [p.far[1] + 1, p.far[2]], lf: [p.near[1] - 2, p.near[2]] }, p) : p;
}
/* Attacking on the move: the ranger and the wizard keep their full speed as they shoot, and with the attack's own legs they
 * skated. '<pose>_r<frame>' is the attack's upper body on the walk's legs (heroPose picks it while they move). */
const MOVING_SHOTS = { ranger: ['rsnap', 'rloose', 'rreach', 'rnock', 'rsnap2', 'rloose2', 'rnock2', 'rsnap3', 'rloose3', 'rnock3', 'bup0', 'bup1'], wizard: ['wdip', 'wsky', 'wfire0', 'wfire1', 'atk1', 'wtwirl', 'wsweep', 'wraise', 'wslam'] };
for (const cls of Object.keys(MOVING_SHOTS)) for (const n of MOVING_SHOTS[cls]) for (let i = 0; i < RUN_FRAMES; i++) {
  const up = HERO_CLASS_POSES[cls][n] || HERO_POSES[n], run = HERO_POSES['run' + i];
  HERO_CLASS_POSES[cls][n + '_r' + i] = Object.assign({}, run, { by: Math.max(run.by, -1), ab: up.ab, af: up.af, w: up.w, pl: up.pl, tilt: cls === 'ranger' ? 1 : 0 });
}
/* Holding attack, the knight coils: low behind the shield, the sword drawn back at the hip with its point ahead, ready to
 * drive into the charged stab. (The sword trailing behind was tried, in the run and in this: user 2026-12-23, "trailing
 * sword just looks weird on the knight. Doesn't fit the vibe".) */
Object.assign(HERO_CLASS_POSES.knight, {
  charge0: { by: 2, lb: [-5, 0], lf: [3, 0], near: [3, 5, 0, 0], far: [-3, -6, 0, 0], ab: 'fwd', af: 'coil', w: 'coil' },
  charge1: { by: 2, lb: [-3, 0], lf: [2, 1], near: [3, 4, 1, 0], far: [-2, -4, 0, 0], ab: 'fwd', af: 'coil', w: 'coil' },
});
for (const cls of Object.keys(READY)) for (let i = 0; i < 4; i++) {
  const r = READY[cls];
  HERO_CLASS_POSES[cls]['idle' + i] = Object.assign({ lb: [r.far[1] + 1, 0], lf: [r.near[1] - 2, 0] }, r, { by: r.by + (i === 1 ? 1 : 0), blink: i === 3 });
}

/* The wizard's legs without a robe over them (user 2026-12-23: "wizard's legs are weird again. He doesn't receive his robe
 * immediately, so skipping the fix is showing"). His poses were fixed for the robed look, which draws only his feet; in
 * office clothes the same poses showed the old straight legs, standing apart from the hips, and the walk's full stride
 * under a body that doesn't lean. pose.legs are for that look only (leg, below); the robed look reads near, lb and lf as
 * before. The walk and the wide
 * stances step WIZARD_STEP as far, close to what the robe allows. */
const WIZARD_STEP = 0.8;
const WIZARD_LEGS = {
  idle0: [[1, 2, 0, 0], [-1, -3, 0, 0]], idle1: [[1, 2, 0, 0], [-1, -3, 0, 0]], idle2: [[1, 2, 0, 0], [-1, -3, 0, 0]], idle3: [[1, 2, 0, 0], [-1, -3, 0, 0]],
  jump: [[3, 2, 3, 0], [-1, -3, 1, -1]], fall: [[2, 3, 1, 0], [-1, -3, 3, -1]], glide: [[2, 1, 2, 0], [-1, -4, 4, -1]], hurt: [[2, 4, 0, 1], [-1, -2, 0, 0]], flip0: [[3, 2, 4, 0], [1, -1, 4, 0]],
  atk0: [[1, 2, 0, 0], [-2, -4, 0, 0]], atk1: [[3, 4, 0, 0], [-2, -5, 0, -1]], wtwirl: [[2, 3, 0, 0], [-2, -4, 0, 0]], wsweep: [[3, 4, 0, 0], [-2, -5, 0, -1]],
  wburst: [[3, 4, 0, 0], [-3, -5, 0, 0]], wraise: [[1, 2, 0, 0], [-1, -3, 0, 0]], wslam: [[4, 5, 0, 0], [-3, -5, 0, -1]],
  wcharge0: [[2, 3, 0, 0], [-2, -4, 0, 0]], wcharge1: [[2, 3, 1, 0], [-1, -3, 0, 0]], sp0: [[2, 3, 0, 0], [-2, -4, 0, 0]], sp1: [[2, 4, 0, 0], [-2, -4, 0, -1]], uatk: [[2, 3, 0, 0], [-1, -3, 0, 0]],
};
for (const n of Object.keys(WIZARD_LEGS)) HERO_CLASS_POSES.wizard[n] = Object.assign({}, HERO_CLASS_POSES.wizard[n] || HERO_POSES[n], { legs: { near: WIZARD_LEGS[n][0], far: WIZARD_LEGS[n][1] } });
for (const n of Object.keys(HERO_CLASS_POSES.wizard)) {
  const p = HERO_CLASS_POSES.wizard[n], short = ([k, f, up, tilt]) => [Math.round(k * WIZARD_STEP), Math.round(f * WIZARD_STEP), up, tilt];
  if (p.near) HERO_CLASS_POSES.wizard[n] = Object.assign({}, p, { legs: { near: short(p.near), far: short(p.far) } });
}

/** The office look's legs for a pose that has none from the hip yet (user 2026-12-23, after the wizard's: "Yes, fix them
 *  too"): the poses give only where the feet go (lb, lf), and straight legs stood there apart from the hips, like a
 *  table's. The feet stay where they were, each now on a leg from the hip with a knee. Null: draw the pose as it is (its
 *  own near and far legs, a kick, the dive, a crouch). */
const AIR_LEGS = { jump: WIZARD_LEGS.jump, fall: WIZARD_LEGS.fall, flip0: WIZARD_LEGS.flip0, glide: WIZARD_LEGS.glide };
function officeLegs(poseName, pose) {
  if (pose.legs) return pose.legs;
  if (pose.near || pose.kick || pose.stomp || pose.duck) return null;
  if (AIR_LEGS[poseName]) return { near: AIR_LEGS[poseName][0], far: AIR_LEGS[poseName][1] };
  const far = pose.lb[0] - 1, near = pose.lf[0] + 2; // (from the hips at 14 and 15, not 13 and 17)
  return { near: [Math.round(near * 0.7), near, pose.lf[1], 0], far: [Math.round(far * 0.6), far, pose.lb[1], far <= -5 || pose.lb[1] > 1 ? -1 : 0] };
}

function drawHeroFrame(g, cls, poseName, tick) {
  let P = HERO_PAL[cls] || HERO_PAL.monk; // (the class's item gear recolours it below)
  const pose = (HERO_CLASS_POSES[cls] && HERO_CLASS_POSES[cls][poseName]) || HERO_POSES[poseName] || HERO_POSES.idle0;
  let d = painter(g);
  const jointed = heroLook === 'office' ? officeLegs(poseName, pose) : null;
  const by = pose.by;
  const legTop = 25 + by;
  const tY = 17 + by;          // torso top
  const hY = 8 + by + (pose.sink || 0); // head top
  const wave = tick % 2;       // cloth flutter
  const tw = pose.tw || 0;     // the chest turned with the shoulders
  // the arms of a run and what they hold, drawn as one stiff piece: tiltFrame slides the head's rows, the chest's and the
  // waist's each by its own amount, which would break a sword or a staff in three
  const stiff = (draw) => {
    if (!pose.pump || !pose.tilt) return draw();
    const flat = d, chest = Math.ceil(pose.tilt / 2), at = (y) => (y < tY ? chest - pose.tilt : y < tY + 5 ? 0 : chest);
    d = Object.assign({}, flat, {
      p: (x, y, c) => flat.p(x + at(y | 0), y, c),
      r: (x, y, w, h, c) => { for (let k = 0; k < h; k++) flat.r(x + at((y | 0) + k), y + k, w, 1, c); },
      line: (x0, y0, x1, y1, c) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let k = 0; k <= n; k++) { const y = Math.round(lerp(y0, y1, k / n)); flat.p(Math.round(lerp(x0, x1, k / n)) + at(y), y, c); } },
    });
    const out = draw(); d = flat; return out;
  };

  // ---- helpers ------------------------------------------------------------
  const arm = (sx, sy, kind, col, hand) => {
    // returns hand position
    switch (kind) {
      case 'none': return [sx, sy]; // (77-letgo.js draws its own)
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
      // the knight's sword arm drawn right back, the elbow behind (the charged stab's wind-up)
      case 'coil': d.r(sx - 2, sy, 3, 2, col); d.r(sx - 4, sy + 2, 3, 2, col); d.r(sx - 7, sy + 3, 3, 2, hand); return [sx - 6, sy + 4];
      // the monk's guard: the far arm out ahead past the body, palm up; the near one bent, elbow behind, fist at the hip
      case 'far': d.r(sx + 7, sy + 1, 4, 2, col); d.r(sx + 11, sy, 2, 2, col); d.r(sx + 12, sy - 2, 2, 3, hand); return [sx + 13, sy - 1];
      // the rogue's off hand, up in front of the chest past the body's edge
      case 'guard': d.r(sx + 6, sy + 2, 4, 2, col); d.r(sx + 9, sy + 1, 2, 2, col); d.r(sx + 9, sy - 1, 3, 3, hand); return [sx + 10, sy];
      // the ranger's drawing hand: flung back as the string goes, then up to the quiver for an arrow
      case 'fling': d.r(sx - 2, sy, 3, 3, col); d.r(sx - 5, sy + 1, 4, 2, col); d.r(sx - 7, sy + 1, 2, 2, hand); return [sx - 6, sy + 1];
      case 'quiver': d.r(sx - 3, sy - 1, 4, 3, col); d.r(sx - 4, sy - 3, 2, 3, col); d.r(sx - 4, sy - 5, 2, 2, hand); d.r(sx - 4, sy - 7, 1, 3, '#e04040'); d.r(sx - 2, sy - 6, 1, 2, '#e8e0c0'); return [sx - 3, sy - 3];
      // the cross: the far arm driven right out past the body, a big fist on it; the uppercut: straight up ahead of the face
      case 'cross': d.r(sx + 7, sy + 1, 8, 2, col); d.r(sx + 14, sy - 1, 5, 5, hand); d.r(sx + 14, sy + 3, 5, 1, P.wrapDD || hand); d.r(sx + 18, sy, 1, 3, P.wrap || hand); return [sx + 16, sy + 1];
      case 'sky': d.r(sx + 1, sy - 1, 4, 3, col); d.r(sx + 3, sy - 8, 3, 8, col); d.r(sx + 3, sy - 10, 3, 2, hand); return [sx + 4, sy - 11];
      case 'chamber': d.r(sx - 1, sy, 2, 2, col); d.r(sx - 3, sy + 2, 3, 2, col); d.r(sx - 1, sy + 3, 2, 2, col); d.r(sx + 1, sy + 3, 2, 2, hand); return [sx + 2, sy + 4];
      default: d.r(sx, sy, 2, 5, col); d.r(sx, sy + 5, 2, 1, hand); return [sx + 1, sy + 5];
    }
  };
  const bentArm = (sx, a, col, edge, hand, handD) => { // shoulder to elbow to fist, shaded underneath so it shows on the shirt
    const [ex, ey, fx, fy] = a, seg = (x0, y0, x1, y1, w, c, dy) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 0; i <= n; i++) d.r(Math.round(lerp(x0, x1, i / n)), tY + Math.round(lerp(y0, y1, i / n)) + dy, w, w, c); };
    seg(sx + 1, 1, ex + 1, ey, 2, edge, 1); seg(ex, ey, fx, fy, 2, edge, 1); d.r(sx + 3, tY + 1, 1, 3, edge); // (and a line at the armpit)
    seg(sx, 1, ex, ey, 2, col, 0); d.r(sx, tY + 1, 3, 2, col); seg(ex, ey, fx, fy, 2, col, 0);
    d.r(fx, tY + fy - 1, 3, 3, hand); d.r(fx, tY + fy + 1, 3, 1, handD || OFFICE_PAL.skinD);
    return [fx + 1, tY + fy];
  };
  const pumpNear = (col, edge, hand, handD) => { const a = pose.pump.near; return bentArm(12 + tw, a, col, edge, hand, handD); };
  const pumpFar = (col, edge, hand, handD) => { if (pose.pump.far) stiff(() => bentArm(17 - tw, pose.pump.far, col, edge, hand, handD)); };
  let legs = 0; // (every class draws the far leg first, then the near)
  const leg = (x, lift, col, colD, boot, bootD, kick, bootL) => { // (bootL: a lit toe and a cuff on the boot)
    const L = jointed || pose, step = L.near ? (legs++ ? L.near : L.far) : null;
    if (step) { // the walk: thigh from the hip to the knee, shin down to the foot (RUN_LEG)
      const near = step === L.near, lit = near ? shade(col, 0.16) : null; // (the far leg in shadow, the near one lit along the front: they were one dark lump)
      if (!near) { col = shade(col, -0.3); colD = shade(colD, -0.3); boot = shade(boot, -0.35); } else if (!bootL) bootL = shade(boot, 0.22);
      const [k, f, up, tilt] = step, hip = step === L.far ? 14 : 15, bot = 30 - up, n = Math.max(1, bot - 2 - legTop);
      const folded = up >= 3;
      if (folded) { // well off the ground: the thigh to the knee and the shin from it, thin, with the light coming between the legs
        const kx = hip + k, ky = f <= -4 ? Math.round((legTop + bot) / 2) - 1 : legTop + 1;
        const bone = (x0, y0, x1, y1, wd, ht) => { const m = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 0; i <= m; i++) { const X = Math.round(lerp(x0, x1, i / m)), Y = Math.round(lerp(y0, y1, i / m)); d.r(X, Y, wd, ht, col); d.r(X, Y + ht - 1, wd, 1, colD); } };
        bone(kx, ky, hip + f + (f < k ? 1 : 0), Math.max(ky, bot - 4), 3, 2); bone(hip, legTop - 1, kx, ky - 1, 4, 3);
        if (lit && f > -4) d.r(kx + 3, ky - 1, 1, 2, lit);
      }
      if (!folded) for (let i = 0; i < n; i++) {
        const u = n > 1 ? i / (n - 1) : 1, off = Math.round(u < 0.5 ? k * u * 2 : k + (f - k) * (u * 2 - 1));
        d.r(hip + off, legTop + i, 4, 1, col); d.r(hip + off, legTop + i, 1, 1, colD); if (lit) d.r(hip + off + 3, legTop + i, 1, 1, lit);
      }
      const fx = hip + f;
      if (tilt > 0) { // the heel landing, the toe up
        d.r(fx, bot - 2, 4, 3, boot); d.r(fx + 3, bot - 3, 2, 3, boot); d.r(fx, bot, 3, 1, bootD); if (bootL) d.r(fx + 3, bot - 3, 2, 1, bootL);
      } else if (tilt < 0) { // pushing off the toe, the heel up
        d.r(fx - 1, bot - 3, 4, 2, boot); d.r(fx, bot - 1, 5, 1, boot); d.r(fx + 2, bot, 3, 1, bootD); d.r(fx - 1, bot - 2, 1, 1, bootD); if (bootL) d.r(fx + 3, bot - 1, 2, 1, bootL);
      } else { d.r(fx, bot - 2, 4, 1, boot); d.r(fx, bot - 1, 5, 2, boot); d.r(fx, bot, 5, 1, bootD); if (bootL) d.r(fx + 3, bot - 1, 2, 1, bootL); }
      return;
    }
    if (kick) { // horizontal kick
      d.r(x - 1, legTop - 2, 6, 5, col); d.r(x + 4, legTop - 2, 6, 4, col); d.r(x - 1, legTop + 2, 6, 1, colD); d.r(x + 5, legTop + 1, 5, 1, colD);
      d.r(x + 10, legTop - 4, 3, 7, boot); d.r(x + 9, legTop - 2, 2, 4, boot); d.r(x + 12, legTop - 4, 1, 7, bootD);
      return;
    }
    if (pose.sit) { // along the seat, over its edge, and down
      const far = x > 14, X = far ? 18 : 16; if (far) { col = shade(col, -0.3); boot = shade(boot, -0.35); }
      d.r(13, 26, X - 10, 2, col); d.r(13, 27, X - 12, 1, colD); d.r(X, 27, 3, 2, col); d.r(X, 29, 5, 1, boot); d.r(X, 30, 5, 1, bootD);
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
    if (bootL) { if (h > 3) d.r(x, bot - 2, 3, 1, boot); d.r(x + 2, bot - 1, 2, 1, bootL); }
  };
  const eye = (x, y) => { if (pose.blink) d.r(x, y + 1, 2, 1, '#2a1a2a'); else { d.r(x, y, 1, 2, '#ffffff'); d.r(x + 1, y, 1, 2, '#1a1020'); } };

  // ---- class gear, one piece at a time (shared by the classic heroes and the office look) ----------
  // earned gear (the office look only; 57-gear.js): the colours of each slot's piece, or null
  const GP = heroLook === 'office' ? heroGearOf(cls) : [];
  const gt = (slot) => (GP[slot] ? gearTint(cls, slot, GP[slot]) : null);
  { // the item (the 4th slot) recolours the class's own weapon: the bow, the knives' blades, the staff's gem, the hand wraps
    const it = gt(3);
    if (it && cls === 'ranger') P = Object.assign({}, P, { bow: it.m, bowD: it.d, string: it.l, stringD: it.l });
    else if (it && cls === 'rogue') P = Object.assign({}, P, { metal: it.l, metalD: it.m });
    else if (it && cls === 'wizard') P = Object.assign({}, P, { gem: it.m, gemD: it.d, staff: GP[3] === 'sturdy' ? '#6a6e7a' : P.staff });
    else if (it && cls === 'monk') P = Object.assign({}, P, { wrap: it.m, wrapD: it.d });
  }
  const shieldT = gt(3), SH = shieldT ? { a: shieldT.m, ad: shieldT.d, g: shieldT.l } : { a: P.accent, ad: P.accentD, g: P.gold };
  const knightBlocking = cls === 'knight' && (pose.w === 'special' || pose.w === 'special2');
  // the shield on the front arm (user report 2026-12-23: "the shield looks more like a backpack. It should be in the front
  // hand"; it hung on the back). It goes where that arm goes: ahead at rest, swung back behind the body as the sword cuts.
  // It is carried low and smaller than the raised one (knightFrontShield): it only blocks while special is held
  const knightCarriedShield = () => {
    const swung = pose.drink || !carried && (pose.ab === 'back' || pose.ab === 'upback'), sh = pose.pump ? pose.pump.hold2 : [0, 0], x = swung ? 6 : 20 + sh[0], y = tY + (swung ? 0 : pose.duck ? -2 : -1) + sh[1];
    if (sh[0] > 0) { d.r(17, tY + 2, x - 16, 2, '#c4c8d8'); d.r(17, tY + 4, x - 16, 1, '#8e92aa'); } // (the sleeve, reaching)
    d.r(x, y, 7, 8, SH.g); d.r(x + 1, y + 8, 5, 1, SH.g); d.r(x + 2, y + 9, 3, 1, SH.ad); // the rim, tapering to a point
    d.r(x + 1, y + 1, 5, 7, SH.a); d.r(x + 2, y + 8, 3, 1, SH.a); d.r(x + 5, y + 1, 1, 7, SH.ad);
    d.r(x + 3, y + 2, 1, 5, SH.g); d.r(x + 2, y + 3, 3, 1, SH.g); // a small cross
    if (!shieldT) { d.r(x + 6, y + 1, 1, 7, P.goldD); d.p(x, y, P.goldL); d.r(x + 1, y + 1, 1, 2, P.accentL); }
  };
  const knightHelmet = () => {
    d.r(11, hY + 1, 10, 8, P.metal); d.r(12, hY, 8, 1, P.metal);
    d.r(11, hY + 1, 2, 8, P.metalD); d.r(13, hY + 1, 3, 1, P.metalL); d.r(13, hY + 2, 1, 2, P.metalL);
    d.r(15, hY + 4, 6, 2, '#1a1020'); // visor slit
    if (!pose.blink) d.r(18, hY + 4, 1, 1, '#7af0ff');
    d.r(16, hY + 7, 5, 1, P.metalD); d.r(20, hY + 2, 1, 6, P.metalD);
    // (the detail pass, 2026-12-23: the back plate in shadow, a brow ridge over the visor, breathing holes, rivets)
    d.r(11, hY + 2, 1, 7, P.metalDD); d.r(14, hY + 3, 7, 1, P.metalM); d.r(13, hY + 8, 7, 1, P.metalD);
    d.r(17, hY + 6, 1, 1, P.metalDD); d.r(19, hY + 6, 1, 1, P.metalDD); d.r(16, hY + 7, 5, 1, P.metalD); d.r(18, hY + 1, 1, 1, P.metalM);
    // plume (it lags the body, pose.pl: -1 streams back and low while a swing drives forward, +1 swings forward and up
    // as the body stops on the hold; user request 2026-12-22, after the research: loose parts trail a frame or two)
    const pl = pose.pl || 0, px = pose.pump ? pl : pl > 0 ? 2 : pl < 0 ? -2 : 0, py = pl > 0 ? -1 : pl < 0 ? 1 : 0;
    d.r(12, hY - 2, 4, 2, P.accent); d.r(9 - wave + px, hY - 1 + py, 4, 2, P.accent); d.r(7 - wave + px * 2, hY + 1 + py * 2, 3, 2, P.accentD); d.r(13, hY - 2, 2, 1, P.accentL); d.r(10 - wave + px, hY - 1 + py, 2, 1, P.accentL); d.r(9 - wave + px, hY + py, 3, 1, P.accentD);
  };
  // the sword reads bolder (user decision 2026-12-22, over an axe for the knight): a 3 px blade with a bright edge, and
  // a wider crossguard; the diagonal blades (dfwd, ufwd, overback) are the combo string's in-between angles
  const diagBlade = (hx, hy, sx, sy, len, blade, bladeD, edge) => { // a blade from the hand along (sx, sy), 1 px a step
    for (let i = 1; i <= len; i++) { d.r(hx + sx * i, hy + sy * i, 2, 2, blade); d.p(hx + sx * i + (sx > 0 ? 1 : 0), hy + sy * i + 1, bladeD); }
    d.p(hx + sx * (len + 1), hy + sy * (len + 1), edge);
    d.r(hx - 1, hy - 1, 3, 3, P.gold); d.p(hx - sx * 2, hy - sy * 2, '#6a4a2a'); // crossguard, pommel
  };
  // carried (standing, walking, crouching, in the air): the knight grips its sword in the hand furthest from the front, at
  // the back hip, and the blade crosses low past the body (user 2026-12-23: "shovel knight holds his shovel in the hand
  // furthest away from "front" to give space for it"; the front hand holds the shield). It was held up and ahead at one
  // angle, which stuck out and looked like a strike. The blade dips and rises with the step (swayOf)
  const carried = pose.w === 'coil' || pose.w === 'rest' || pose.w === 'run' || pose.w === 'drop' || pose.w === 'glide';
  const swayOf = () => { return { idle1: 1, idle2: 1, jump: 2, fall: -2, duck: -1, squat: 2, glide: -3 }[poseName] || 0; };
  const slantBlade = (hx, hy, dx, dy, blade, bladeD, edge) => { // a blade from the hand to (dx, dy) away, 3 px thick, any slant
    const flat = Math.abs(dx) >= Math.abs(dy), n = Math.max(Math.abs(dx), Math.abs(dy)), sx = Math.sign(dx), sy = Math.sign(dy) || 1;
    for (let i = 1; i < n; i++) { const x = hx + Math.round((dx * i) / n), y = hy + Math.round((dy * i) / n); if (x >= 11 && x <= 26) { d.p(x, y - 2, '#140c1c'); d.p(x, y + 2, '#140c1c'); } } // (dark round the blade where it crosses the body and the shield)
    for (let i = 1; i <= n; i++) {
      const x = hx + Math.round((dx * i) / n), y = hy + Math.round((dy * i) / n), tip = i > n - 1;
      if (flat) { if (!tip) d.p(x, y - 1, edge); d.p(x, y, tip ? edge : blade); if (i < n - 1) d.p(x, y + 1, bladeD); }
      else { d.p(x, y, blade); if (!tip) d.p(x + sx, y, edge); if (i < n - 1) d.p(x - sx, y, bladeD); }
    }
    if (flat) d.r(hx + sx, hy - 2, 1, 5, P.gold); else d.r(hx - 2, hy + sy, 5, 1, P.gold);
    d.p(hx - sx, hy, '#6a4a2a'); d.r(hx - (sx < 0 ? 0 : 0), hy, 1, 1, P.gold);
  };
  const knightSword = (hx, hy) => {
    const blade = '#e8eef8', bladeD = '#9aa4b8', edge = '#ffffff';
    if (pose.w === 'coil') {
      slantBlade(hx, hy, 17, 1, blade, bladeD, edge);
      d.r(hx - 2, hy - 1, 2, 2, '#6a4a2a'); d.p(hx - 3, hy - 1, P.gold); d.r(hx - 1, hy - 1, 2, 3, P.metalD);
      return;
    }
    if (pose.pump) { // running: the blade goes with the hand
      const [bx, by2] = pose.pump.hold;
      slantBlade(hx, hy, bx, Math.min(by2, 29 - hy), blade, bladeD, edge);
      d.r(hx - 2, hy - 1, 2, 2, '#6a4a2a'); d.p(hx - 3, hy - 1, P.gold); d.r(hx - 1, hy - 1, 3, 3, P.metalD); d.r(hx - 1, hy - 1, 2, 1, P.metalM);
      return;
    }
    if (carried) {
      const dy = Math.min(7 - swayOf(), 29 - hy); // (never into the ground, in a crouch)
      slantBlade(hx, hy, 15, dy, blade, bladeD, edge);
      d.r(hx - 2, hy - 1, 2, 2, '#6a4a2a'); d.p(hx - 3, hy - 1, P.gold); d.r(hx - 1, hy - 1, 2, 3, P.metalD); // the grip, the pommel, the fist
      return;
    }
    if (pose.w === 'windup') {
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
    } else if (pose.w === 'ufwd') { // up and forward: the up slash's end
      diagBlade(hx, hy, 1, -1, 9, blade, bladeD, edge);
    } else if (pose.w === 'dfwd') { // down and forward: the slash's follow-through, the chop's end
      diagBlade(hx, hy, 1, 1, 9, blade, bladeD, edge);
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
  const rangerQuiver = () => { d.r(10, tY - 1, 3, 8, P.leather); d.r(10, tY, 1, 7, P.leatherD); d.r(10, tY - 1, 3, 1, P.leatherL); d.r(10, tY + 4, 3, 1, P.leatherD); d.r(10, tY - 3, 1, 2, P.accent); d.r(12, tY - 3, 1, 2, '#e04040'); d.r(11, tY - 2, 1, 1, P.accent); };
  const rangerBow = (hx, hy) => {
    if (pose.w === 'upsnap' || pose.w === 'uploose' || pose.w === 'downsnap' || pose.w === 'downloose') {
      // aimed up or down, the arrow gone: the string's path as a pale wedge from full draw, the limbs sprung toward the
      // shot (snap), then the bow at rest across the line of the shot, its string straight (loose)
      const u = pose.w.startsWith('up') ? -1 : 1, snap = pose.w.endsWith('snap'), bx = hx, byy = hy + u * 2;
      if (snap) for (let k = -5; k <= 5; k++) { const n = Math.round(9 * (1 - Math.abs(k) / 6)); d.r(bx + k, u < 0 ? byy : byy - n + 1, 1, n, Math.abs(k) < 2 ? '#ffffff' : '#fff2c8'); }
      else d.r(bx - 6, byy - u, 13, 1, P.string);
      const c = snap ? 1 : 0;
      d.r(bx - 7, byy - u + u * c * 2, 2, 1, P.bow); d.r(bx + 6, byy - u + u * c * 2, 2, 1, P.bow);
      d.r(bx - 5, byy + u * c, 3, 1, P.bow); d.r(bx + 3, byy + u * c, 3, 1, P.bow); d.r(bx - 5, byy + u * (c + 1), 3, 1, P.bow); d.r(bx + 3, byy + u * (c + 1), 3, 1, P.bow);
      d.r(bx - 2, u < 0 ? byy - 2 - c : byy + 1 + c, 5, 2, P.leatherD || P.bowD);
      heroTip = [bx, byy + u * 3];
    } else if (pose.w === 'up' || pose.w === 'down') {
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
    } else if (pose.w === 'snapcant' || pose.w === 'loosecant' || pose.w === 'nockcant') {
      // the bow canted over for the low shot: shorter seen from the side, the top limb back, the lower one ahead
      const bx = hx + 1, byy = hy, at = [-1, 0, 1, 2, 2, 3, 3, 3, 2];
      if (pose.w === 'snapcant') for (let k = -3; k <= 3; k++) { const n = Math.round(11 * (1 - Math.abs(k) / 4)); d.r(bx + 1 - n, byy + k, n, 1, k === 0 ? '#ffffff' : '#fff2c8'); }
      else if (pose.w === 'loosecant') d.line(bx - 1, byy - 4, bx + 2, byy + 4, P.string);
      else { d.line(bx - 1, byy - 4, bx - 4, byy, P.string); d.line(bx - 4, byy, bx + 2, byy + 4, P.string); }
      at.forEach((o, i) => { const mid = i >= 3 && i <= 5; d.r(bx + o, byy + i - 4, 2, 1, mid ? P.leatherD || P.bowD : P.bow); if (!mid) d.r(bx + o, byy + i - 4, 1, 1, P.bowD); });
      if (pose.w === 'nockcant') { d.r(bx - 4, byy, 12, 1, '#c8a060'); d.r(bx + 7, byy - 1, 1, 3, '#e0e4ec'); d.r(bx + 8, byy, 1, 1, '#ffffff'); d.r(bx - 5, byy - 1, 1, 1, '#e04040'); d.r(bx - 5, byy + 1, 1, 1, '#e04040'); d.r(bx - 6, byy - 1, 2, 2, P.skin); }
      heroTip = [bx + 3, byy];
    } else if (pose.w === 'snapbig') {
      // the heavy shot's snap: the wedge from a full draw, longer and taller, the limbs sprung right forward
      const bx = hx + 1, byy = hy;
      for (let k = -6; k <= 6; k++) { const n = Math.round(14 * (1 - Math.abs(k) / 7)); d.r(bx + 1 - n, byy + k, n, 1, Math.abs(k) < 3 ? '#ffffff' : '#fff2c8'); }
      d.r(bx + 1, byy - 8, 2, 2, P.bow); d.r(bx + 2, byy - 6, 2, 3, P.bow); d.r(bx + 3, byy - 3, 2, 7, P.bow); d.r(bx + 2, byy + 4, 2, 3, P.bow); d.r(bx + 1, byy + 7, 2, 2, P.bow); d.r(bx + 4, byy - 1, 1, 3, P.leatherD || P.bowD);
      heroTip = [bx + 4, byy];
    } else if (pose.w === 'snap' || pose.w === 'nock') {
      // snap: a smear, the string's whole path from full draw as one pale wedge, the limbs sprung forward; nock: the next
      // arrow on the string, drawn a little
      const bx = hx + 1, byy = hy;
      if (pose.w === 'snap') {
        for (let k = -5; k <= 5; k++) { const w = Math.round(9 * (1 - Math.abs(k) / 6)); d.r(bx - w, byy + k, w, 1, Math.abs(k) < 2 ? '#ffffff' : '#fff2c8'); }
        d.r(bx + 1, byy - 7, 1, 2, P.bow); d.r(bx + 2, byy - 5, 1, 3, P.bow); d.r(bx + 2, byy - 2, 2, 5, P.bow); d.r(bx + 2, byy + 3, 1, 3, P.bow); d.r(bx + 1, byy + 6, 1, 2, P.bow); d.r(bx + 3, byy - 1, 1, 3, P.leatherD || P.bowD);
      } else {
        d.r(bx, byy - 6, 1, 2, P.bow); d.r(bx + 1, byy - 4, 1, 3, P.bow); d.r(bx + 2, byy - 1, 1, 3, P.leatherD || P.bowD); d.r(bx + 1, byy + 2, 1, 3, P.bow); d.r(bx, byy + 5, 1, 2, P.bow); d.r(bx, byy - 4, 1, 1, P.bowD); d.r(bx, byy + 4, 1, 1, P.bowD);
        d.line(bx, byy - 6, bx - 4, byy, P.string); d.line(bx - 4, byy, bx, byy + 6, P.string);
        d.r(bx - 4, byy, 11, 1, '#c8a060'); d.r(bx + 6, byy - 1, 1, 3, '#e0e4ec'); d.r(bx + 7, byy, 1, 1, '#ffffff'); d.r(bx - 5, byy - 1, 1, 1, '#e04040'); d.r(bx - 5, byy + 1, 1, 1, '#e04040'); d.r(bx - 6, byy - 1, 2, 2, P.skin);
      }
      heroTip = [bx + 2, byy];
    } else if (pose.w === 'strike' || pose.w === 'windup' || pose.w === 'special' || pose.w === 'special2' || pose.w === 'loose') {
      const bx = pose.w === 'windup' ? hx : hx + 1, byy = pose.w === 'special2' ? hy + 1 : hy;
      d.r(bx, byy - 6, 1, 2, P.bow); d.r(bx + 1, byy - 4, 1, 3, P.bow); d.r(bx + 2, byy - 1, 1, 3, P.bow); d.r(bx + 1, byy + 2, 1, 3, P.bow); d.r(bx, byy + 5, 1, 2, P.bow);
      const pull = pose.w === 'windup' ? -3 : 0;
      d.line(bx, byy - 6, bx + pull, byy, P.string); d.line(bx + pull, byy, bx, byy + 6, P.string);
      if (pose.w === 'windup') d.r(bx - 3, byy, 8, 1, '#c8a060');
      heroTip = [bx + 2, byy]; // (the bow's grip: the glint, drawHero)
    } else {
      // at rest: the string dulled (bright, it was all you saw of the bow), the limbs two tones, a wrapped grip in the fist
      d.line(hx, hy - 6, hx, hy + 5, P.stringD);
      d.r(hx, hy - 7, 1, 2, P.bow); d.r(hx + 1, hy - 5, 1, 2, P.bow); d.r(hx + 2, hy - 4, 1, 3, P.bow); d.r(hx + 3, hy - 1, 1, 3, P.leatherD); d.r(hx + 2, hy + 2, 1, 3, P.bow); d.r(hx + 1, hy + 4, 1, 2, P.bow); d.r(hx, hy + 5, 1, 2, P.bow);
      d.r(hx + 1, hy - 4, 1, 2, P.bowD); d.r(hx + 1, hy + 2, 1, 2, P.bowD); d.r(hx + 2, hy - 1, 1, 3, P.bowD);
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
    // (the detail pass, 2026-12-23: the hood's back in deep shadow, a lit rim round the face, a peak behind, folds in the mask)
    d.r(11, hY + 1, 1, 8, P.mainDD); d.r(14, hY + 2, 1, 7, P.mainM); d.r(15, hY + 2, 6, 1, P.mainDD); d.r(15, hY + 1, 5, 1, P.mainM); d.r(10, hY + 1, 1, 3, P.mainD);
    d.r(15, hY + 4, 1, 2, P.skinD); d.r(16, hY + 6, 4, 1, P.maskL); if (!scarf) d.r(17, hY + 8, 3, 1, '#1a1426'); d.r(20, hY + 5, 1, 1, P.skinD);
    if (scarf) { d.r(14, hY + 8, 5, 1, P.scarfL); d.r(11, hY + 8, 2, 1, P.scarfD); }
  };
  // (heroTip: where the blade's tip is drawn, for the backstab glint: drawHero)
  const rogueDagger = (hx, hy) => {
    if (pose.w === 'none') return; // (thrown)
    if (pose.pump) { // running: held back along the arm
      const [bx, by2] = pose.pump.hold, n = Math.max(Math.abs(bx), Math.abs(by2)), flat = Math.abs(bx) >= Math.abs(by2);
      for (let i = 2; i <= n + 1; i++) { const x = hx + Math.round((bx * i) / n), y = hy + Math.round((by2 * i) / n); d.p(x, y, i > n ? '#ffffff' : P.metal); if (i <= n) d.p(x + (flat ? 0 : 1), y + (flat ? 1 : 0), P.metalD); }
      heroTip = [hx + bx, hy + by2]; return;
    }
    if (pose.w === 'strike') { d.r(hx + 1, hy - 1, 7, 1, '#ffffff'); d.r(hx + 1, hy, 9, 1, P.metal); d.r(hx + 1, hy + 1, 7, 1, P.metalD); d.r(hx, hy - 2, 1, 5, '#c8a040'); heroTip = [hx + 9, hy]; }
    else if (pose.w === 'special2' || pose.w === 'windup') { d.r(hx, hy - 4, 1, 4, P.metal); d.r(hx + 1, hy - 3, 1, 3, P.metalD); heroTip = [hx, hy - 4]; }
    else if (pose.w === 'up') { d.r(hx - 2, hy - 1, 3, 1, '#c8a040'); d.r(hx - 1, hy - 6, 1, 5, P.metal); d.r(hx, hy - 5, 1, 4, P.metalD); heroTip = [hx - 1, hy - 6]; }
    else if (pose.w === 'down') { d.r(hx - 1, hy + 1, 3, 1, '#c8a040'); d.r(hx, hy + 2, 1, 6, P.metal); d.r(hx + 1, hy + 2, 1, 5, P.metalD); heroTip = [hx, hy + 7]; }
    else if (pose.w === 'dfwd') { for (let i = 1; i <= 6; i++) { d.p(hx + i + 1, hy + i, '#ffffff'); d.p(hx + i, hy + i, P.metal); d.p(hx + i, hy + i + 1, P.metalD); } d.r(hx - 1, hy, 3, 1, '#c8a040'); d.p(hx + 7, hy + 7, '#ffffff'); heroTip = [hx + 7, hy + 7]; } // the overhand cut, driven down and out
    else if (pose.w === 'ufwd') { for (let i = 1; i <= 5; i++) { d.p(hx + i, hy - i, P.metal); d.p(hx + i, hy - i + 1, P.metalD); } d.r(hx - 1, hy, 2, 1, '#c8a040'); heroTip = [hx + 5, hy - 5]; }
    else if (pose.w !== 'special') { d.r(hx, hy + 1, 1, 4, P.metal); d.r(hx + 1, hy + 1, 1, 3, P.metalD); heroTip = [hx, hy + 4]; }
  };
  const wizardHat = () => { // brim + cone bending back
    d.r(9, hY + 1, 14, 2, P.main); d.r(9, hY + 2, 14, 1, P.mainD);
    d.r(12, hY - 2, 8, 3, P.main); d.r(12, hY - 2, 8, 1, P.gold);
    d.r(12, hY - 5, 6, 3, P.main); d.r(11, hY - 7, 4, 2, P.main); d.r(9 - wave, hY - 8, 3, 2, P.main); d.r(8 - wave, hY - 8, 1, 1, P.mainD);
    d.r(15, hY - 5, 1, 1, P.gold); d.r(13, hY - 4, 1, 1, P.mainL); d.r(12, hY - 2, 1, 3, P.mainD);
    // shading (the detail pass, 2026-12-23): the back in shadow, the front edge lit, a crease where the cone folds, the
    // band's back dulled with a buckle at the front, light along the brim's front
    d.r(12, hY - 5, 1, 3, P.mainD); d.r(13, hY - 5, 1, 1, P.mainD); d.r(11, hY - 6, 2, 1, P.mainD);
    d.r(17, hY - 5, 1, 3, P.mainL); d.r(19, hY - 1, 1, 2, P.mainL); d.r(13, hY - 7, 2, 1, P.mainM);
    d.r(12, hY - 2, 2, 1, P.goldD); d.r(16, hY - 2, 2, 1, P.goldL);
    d.r(9, hY + 1, 3, 1, P.mainD); d.r(17, hY + 1, 5, 1, P.mainM); d.r(20, hY + 1, 2, 1, P.mainL); d.r(9, hY + 2, 5, 1, P.mainDD);
  };
  const wizardStaff = (hx, hy) => {
    if (pose.pump) { // running: the foot swings, the gem stays ahead of the face
      const foot = pose.pump.hold, top = 24 - hx, x = (k) => hx + Math.round(k < 0 ? (top * -k) / 10 : (foot * k) / 8);
      for (let k = -10; k <= 8; k++) d.p(x(k), hy + k, k > 1 ? P.staffD : k === -7 || k === -6 ? P.staffL : P.staff);
      d.r(hx + top - 1, hy - 12, 3, 3, P.gem); d.p(hx + top - 1, hy - 12, '#ffffff'); d.p(hx + top + 1, hy - 10, P.gemD);
      return;
    }
    if (pose.w === 'up') { // raised overhead, gem to the sky
      d.r(hx - 1, hy - 6, 1, 13, P.staff); d.r(hx - 2, hy - 9, 3, 3, P.gem); d.r(hx - 2, hy - 9, 1, 1, '#ffffff'); d.r(hx, hy - 7, 1, 1, P.gemD);
    } else if (pose.w === 'down') { // pointed at the ground, gem at the bottom
      d.r(hx - 1, hy - 5, 1, 12, P.staff); d.r(hx - 2, hy + 7, 3, 3, P.gem); d.r(hx - 2, hy + 7, 1, 1, '#ffffff'); d.r(hx, hy + 9, 1, 1, P.gemD);
    } else if (pose.w === 'plunge') { // held upright out in front, driven at the ground, the gem below
      d.r(hx, hy - 10, 1, 21, P.staff); d.r(hx, hy - 10, 1, 7, P.staffD); d.r(hx - 1, hy + 11, 3, 3, P.gem); d.r(hx - 1, hy + 11, 1, 1, '#ffffff'); d.r(hx + 1, hy + 13, 1, 1, P.gemD);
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
      d.r(hx, hy - 7, 1, 2, P.staffL); d.r(hx, hy + 2, 1, 1, P.staff); // the grain
      d.r(hx - 1, hy - 9, 1, 1, P.staff); d.r(hx + 1, hy - 9, 1, 1, P.staffD); // the gem's cradle
    }
  };
  // standing or running, the wizard's arm is bent and the staff held in front (hanging or swung back, its gem crossed the
  // face); the ranger holds the bow out the same way, clear of the body
  const heldArm = (kind) => (pose.drink ? kind : cls === 'knight' && carried ? (pose.w === 'coil' ? 'coil' : 'back') : (cls === 'wizard' || cls === 'ranger') && (pose.w === 'rest' || pose.w === 'run') && (kind === 'down' || kind === 'back') ? 'fwd' : kind);
  // held in front, the staff stands 1 px past the fist, so its gem clears the nose
  // the company thermos in the front hand (58-snacks.js): brought up, tipped at the mouth, tipped right back
  const sipThermos = (hx, hy, hand) => {
    const body = '#a8b4c8', lit = '#f0f6ff', dark = '#6a7890', cap = '#3a4458', red = '#d83a4a';
    if (pose.drink === 4) { d.r(hx, hy - 1, 3, 3, hand); return; } // (no thermos: clocking in)
    if (pose.drink === 1) { // upright, at the chest
      const x = hx - 1, y = hy - 6;
      d.r(x, y, 5, 10, body); d.r(x, y, 1, 10, lit); d.r(x + 4, y, 1, 10, dark); d.r(x, y - 3, 5, 3, cap); d.r(x, y - 3, 1, 3, '#7a88a4'); d.r(x, y + 4, 5, 3, red); d.r(x + 1, y + 5, 3, 1, '#fff0d0');
      d.r(hx - 1, hy, 3, 2, hand); return;
    }
    const up = pose.drink === 3 ? 0.6 : 0.3, x0 = 21, y0 = hY + 7; // from the mouth, out and up
    for (let i = 0; i < 9; i++) {
      const y = y0 - Math.round(i * up), c = i < 2 ? cap : i > 4 && i < 8 ? red : body, t = i < 2 ? 1 : 0; // (the neck is a little narrower)
      d.r(x0 + i, y - 3 + t, 1, 6 - t, c); d.r(x0 + i, y - 3 + t, 1, 1, i < 2 ? '#7a88a4' : c === red ? '#ff8a94' : lit); d.r(x0 + i, y + 2, 1, 1, i < 2 ? '#2a3040' : c === red ? '#8a1e2c' : dark);
    }
    d.r(24, y0 - Math.round(4 * up) + 1, 3, 2, hand);
  };
  const staffOut = () => (heldArm(pose.af) === 'fwd' && (pose.w === 'rest' || pose.w === 'run' || pose.w === 'plant') ? 1 : 0);
  const shadedArm = (col, shade, hand, handD) => { if (pose.pump) return pumpNear(col, shade, hand, handD); arm(18, tY + 2, heldArm(pose.af), shade, handD); return arm(19, tY + 1, heldArm(pose.af), col, hand); };
  // the headband's knot and its two tails, hanging down behind the head (stuck straight out, they read as a beak and the
  // monk seemed to face both ways: user report 2026-12-23)
  const monkBandTails = () => {
    d.r(10, hY + 2, 2, 2, P.bandD); d.r(9 - wave, hY + 4, 2, 2, P.band); d.r(8 - wave, hY + 6, 2, 3, P.band); d.r(7 - wave * 2, hY + 9, 2, 1, P.band);
    d.r(10 - wave, hY + 5, 1, 3, P.bandD); d.r(9 - wave, hY + 8, 1, 2, P.bandD);
  };
  const monkHands = (hx, hy, skin, skinL) => {
    if (pose.fist) { const fy = pose.af === 'sky' ? hy - 2 : hy - 1; d.r(hx - 1, fy, 5, 5, P.wrap); d.r(hx - 1, fy + 4, 5, 1, P.wrapDD); d.r(hx - 1, fy + 1, 1, 3, P.wrapD); d.r(hx + 1, fy + 2, 3, 1, P.wrapD); } // a big fist, knuckles forward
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
    if (pose.pump) pumpFar(gHands ? gHands.d : O.shirtD, '#9a9eb4', cls === 'monk' ? P.wrapD : O.skinD, cls === 'monk' ? P.wrapDD : '#b88058');
    if (cls === 'knight' && !knightBlocking) stiff(knightCarriedShield);
    if (cls === 'ranger') rangerQuiver();
    if (cls === 'monk') monkBandTails();
    const far = pose.pump ? null : arm(12, tY + 1, pose.drink && cls === 'knight' ? 'back' : pose.ab, gHands ? gHands.d : O.shirtD, backHand);
    if (pose.drink) { if (cls === 'knight') knightSword(...far); else if (cls === 'ranger') rangerBow(far[0] - 3, far[1]); else if (cls === 'wizard') wizardStaff(far[0] - 4, far[1]); } // (the weapon waits in the far hand)
    const shoe = gLegs ? gLegs.m : O.shoe, shoeD = gLegs ? gLegs.d : O.shoeD;
    leg(13 + pose.lb[0], pose.lb[1], O.slacksD, O.slacksDD, shoe, shoeD);
    leg(17 + pose.lf[0], pose.lf[1], O.slacks, O.slacksD, shoe, shoeD, pose.kick);
    if (jointed) { d.r(12, legTop, 7, 1, O.slacksD); d.r(14, legTop, 5, 1, O.slacks); } // the seat, joining the legs to the belt
    if (gLegs && !pose.kick && !pose.duck) { // greaves: plates up the shins
      const L = jointed;
      for (const [lx, lift] of L ? [[14 + L.far[1], L.far[2]], [15 + L.near[1], L.near[2]]] : [[13 + pose.lb[0], pose.lb[1]], [17 + pose.lf[0], pose.lf[1]]]) { const b = 30 - lift; d.r(lx, b - 4, 3, 3, gLegs.m); d.r(lx + 2, b - 4, 1, 3, gLegs.l); }
    }
    // white shirt, black tie, belt
    d.r(12, tY, 8, 8, O.shirt); d.r(12, tY, 2, 8, O.shirtD); d.r(18, tY + 1, 1, 4, '#ffffff');
    d.r(14 + tw, tY, 1, 1, O.shirtD); d.r(17 + tw, tY, 1, 1, O.shirtD); // collar points
    d.r(15 + tw, tY, 2, 1, O.tie); d.r(15 + tw, tY + 1, 2, 4, O.tie); d.r(16 + tw, tY + 1, 1, 4, O.tieL); d.r(15 + tw - (tw && pose.pump ? tw : 0), tY + 5, 2, 1, O.tie);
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
    if (pose.pump) {
      stiff(() => {
        const [x, y] = pumpNear(gHands ? gHands.m : '#e4e6f0', gHands ? gHands.d : '#8e92aa', frontHand, cls === 'monk' ? P.wrapD : null);
        if (cls === 'knight') knightSword(x, y); else if (cls === 'ranger') rangerBow(x - 1, y); else if (cls === 'rogue') rogueDagger(x, y); else if (cls === 'wizard') wizardStaff(x, y);
      });
      return;
    }
    const [hx, hy] = arm(19, tY + 1, heldArm(pose.af), gHands ? gHands.m : O.shirt, frontHand);
    if (pose.drink) sipThermos(hx, hy, frontHand);
    else if (cls === 'knight') { knightSword(hx, hy); if (knightBlocking) knightFrontShield(); }
    else if (cls === 'ranger') rangerBow(hx, hy);
    else if (cls === 'rogue') rogueDagger(hx, hy);
    else if (cls === 'wizard') wizardStaff(hx + staffOut(), hy);
    else if (cls === 'monk') monkHands(hx, hy, O.skin, '#ffd8b0');
    if (pose.hurt) { d.r(23, hY, 1, 2, '#ffffff'); d.r(25, hY + 3, 1, 1, '#ffffff'); }
    return;
  }

  // ---- class art (the classic heroes) ---------------------------------------------------------------
  // (the detail pass, 2026-12-23: every class lit from the front, its back in shadow, folds in the cloth, faces with a
  // brow, nose and cheek, and the front arm shaded apart from the body)
  if (cls === 'knight') {
    // the shield on the front arm (unless raised)
    if (!knightBlocking) stiff(knightCarriedShield);
    if (!pose.pump) arm(12, tY + 1, pose.ab, P.metalD, P.metalDD);
    leg(13 + pose.lb[0], pose.lb[1], P.metalD, P.metalDD, P.boot, P.bootD, false, P.bootL);
    leg(17 + pose.lf[0], pose.lf[1], P.metal, P.metalD, P.boot, P.bootD, pose.kick, P.bootL);
    if (!pose.kick && !pose.duck) d.r(pose.near ? 16 + pose.near[0] : 18 + pose.lf[0], legTop + 1, 2, 1, P.metalL); // the knee plate
    // torso: armour + blue tabard, its skirt hanging below the belt
    d.r(11, tY, 10, 8, P.metal); d.r(11, tY, 2, 8, P.metalD); d.r(11, tY + 1, 1, 7, P.metalDD); d.r(19, tY + 1, 1, 3, P.metalL);
    d.r(13, tY + 1, 6, 7, P.main); d.r(13, tY + 1, 1, 7, P.mainD); d.r(18, tY + 2, 1, 4, P.mainL); d.r(13, tY + 1, 6, 1, P.mainD);
    d.r(15, tY + 2, 2, 4, P.gold); d.r(14, tY + 3, 4, 1, P.gold); d.r(15, tY + 5, 2, 1, P.goldD); d.r(16, tY + 2, 1, 1, P.goldL); // a gold cross
    if (!pose.duck) { d.r(13, tY + 8, 5, 2, P.main); d.r(13, tY + 8, 1, 2, P.mainDD); d.r(15, tY + 8, 1, 2, P.mainD); d.r(13, tY + 10, 5, 1, P.goldD); }
    d.r(11, tY + 6, 10, 1, '#5a4030'); d.r(18, tY + 6, 2, 1, '#7a5a44'); d.r(16, tY + 6, 2, 1, P.gold);
    knightHelmet();
    // front arm + sword, a rounded plate on the shoulder
    const grip = pose.w === 'coil' ? 'coil' : 'back';
    if (pose.pump) { stiff(() => { const [x, y] = pumpNear(P.metalM, P.metalDD, P.metalD, P.metalDD); d.r(11 + tw, tY, 4, 3, P.metalM); d.r(12 + tw, tY, 2, 1, P.metalL); knightSword(x, y); }); return; }
    if (carried) arm(18, tY + 2, grip, P.metalDD, P.metalDD);
    const [hx, hy] = carried ? arm(19, tY + 1, grip, P.metal, P.metalD) : shadedArm(P.metal, P.metalDD, P.metalD, P.metalDD);
    d.r(18, tY + 1, 4, 2, P.metalM); d.r(19, tY, 2, 1, P.metalL); d.r(18, tY + 2, 1, 1, P.metalD);
    knightSword(hx, hy);
    if (knightBlocking) knightFrontShield();
  } else if (cls === 'ranger') {
    // cloak behind, longer, with a fold
    d.r(9 - wave, tY + 1, 4, 10, P.hoodD); d.r(10 - wave, tY + 1, 3, 1, P.hood); d.r(10 - wave, tY + 4, 1, 6, P.hood); d.r(8 - wave * 2, tY + 7, 2, 4, P.hoodD); d.r(9 - wave, tY + 10, 3, 1, P.mainDD);
    rangerQuiver();
    const reach = pose.ab === 'fling' || pose.ab === 'quiver'; // (out behind the cloak: a lighter sleeve, or the hand floats)
    if (pose.pump) pumpFar(P.mainD, P.mainDD, P.skinD); else arm(12, tY + 1, pose.ab, reach ? P.main : P.mainDD, reach ? P.skin : P.skinD);
    leg(13 + pose.lb[0], pose.lb[1], '#5a4a32', '#40321e', P.boot, P.bootD, false, P.bootL);
    leg(17 + pose.lf[0], pose.lf[1], P.pants, '#5a4a32', P.boot, P.bootD, pose.kick, P.bootL);
    // tunic with a skirt, the quiver's strap across it, a pouch on the belt
    d.r(12, tY, 8, 8, P.main); d.r(12, tY, 2, 8, P.mainD); d.r(12, tY + 1, 1, 7, P.mainDD); d.r(18, tY + 1, 1, 4, P.mainL); d.r(19, tY + 1, 1, 4, P.mainM);
    d.r(12, tY + 6, 8, 2, P.main); d.r(11, tY + 7, 10, 1, P.mainD); d.r(12, tY + 6, 2, 1, P.mainD); d.r(15, tY + 6, 1, 2, P.mainD); d.r(18, tY + 6, 1, 2, P.mainM);
    d.line(14, tY + 1, 18, tY + 4, P.leather); d.r(16, tY + 2, 1, 1, P.leatherL);
    d.r(12, tY + 5, 8, 1, P.leather); d.r(12, tY + 5, 2, 1, P.leatherD); d.r(16, tY + 5, 2, 1, '#f0c040'); d.r(13, tY + 6, 2, 2, P.leather); d.r(13, tY + 6, 2, 1, P.leatherL);
    d.r(14, tY, 5, 1, P.hoodD); d.r(15, tY, 3, 1, P.hood); // the hood gathered at the neck
    // head: face + hood
    d.r(12, hY + 1, 9, 8, P.skin); d.r(15, hY + 3, 1, 5, P.skinD); d.r(15, hY + 8, 5, 1, P.skinD);
    d.r(11, hY, 8, 3, P.hood); d.r(11, hY + 2, 4, 7, P.hood); d.r(12, hY - 1, 6, 1, P.hood); d.r(19, hY + 1, 1, 2, P.hood);
    d.r(8 - wave, hY + 3, 3, 2, P.hood); d.r(7 - wave, hY + 5, 2, 1, P.hoodD); d.r(8 - wave, hY + 4, 3, 1, P.hoodD); // hood tip
    d.r(11, hY + 2, 1, 7, P.hoodD); d.r(12, hY + 6, 1, 3, P.hoodD); d.r(13, hY - 1, 4, 1, P.hoodL); d.r(14, hY + 3, 1, 5, P.hoodL); d.r(17, hY, 2, 1, P.hoodL); // shade, and the lit rim round the face
    d.r(15, hY + 2, 5, 1, P.hair); d.r(15, hY + 3, 2, 1, P.hair); d.r(18, hY + 3, 2, 1, '#6a3418'); d.r(20, hY + 1, 1, 1, P.hood); d.r(20, hY + 2, 1, 1, P.hair); // fringe, brow
    eye(18, hY + 4);
    d.r(21, hY + 5, 1, 1, P.skin); d.r(20, hY + 6, 2, 1, P.skinD); d.r(16, hY + 6, 2, 1, '#eaa47a'); d.r(18, hY + 7, 2, 1, '#a85c44'); // nose, cheek, mouth
    // bow
    stiff(() => { const [hx, hy] = shadedArm(P.mainM, P.mainDD, P.skin, P.skinD); rangerBow(pose.pump ? hx - 1 : hx, hy); });
  } else if (cls === 'rogue') {
    // scarf tails flowing behind
    d.r(7 - wave, hY + 8, 5, 2, P.scarf); d.r(7 - wave, hY + 9, 5, 1, P.scarfD); d.r(5 - wave * 2, hY + 9 + wave, 3, 2, P.scarfD); d.r(5 - wave * 2, hY + 9 + wave, 2, 1, P.scarf); d.r(4 - wave, hY + 11, 2, 1, P.scarf);
    if (pose.pump) pumpFar(P.mainD, P.mainDD, P.mask, '#16121e'); else arm(12, tY + 1, pose.ab, P.mainDD, P.mask);
    leg(13 + pose.lb[0], pose.lb[1], '#2a2438', '#1a1624', P.boot, P.bootD, false, P.bootL);
    leg(17 + pose.lf[0], pose.lf[1], P.pants, '#2a2438', P.boot, P.bootD, pose.kick, P.bootL);
    // a fitted jacket with a short tail, a strap of throwing knives across it, a buckled belt
    d.r(12, tY, 8, 8, P.main); d.r(12, tY, 2, 8, P.mainD); d.r(12, tY + 1, 1, 7, P.mainDD); d.r(18, tY + 1, 1, 4, P.mainL); d.r(19, tY + 1, 1, 4, P.mainM);
    d.r(11, tY + 7, 3, 2, P.mainDD); d.r(16, tY + 6, 1, 2, P.mainD);
    d.line(13, tY + 1, 17, tY + 4, P.belt); d.r(14, tY + 1, 1, 1, P.metal); d.r(16, tY + 2, 1, 1, P.metal);
    d.r(12, tY + 5, 8, 1, P.belt); d.r(17, tY + 5, 3, 1, P.beltL); d.r(16, tY + 5, 1, 1, '#e8c060'); d.r(13, tY + 6, 2, 2, P.belt); d.r(13, tY + 6, 2, 1, P.beltL);
    rogueHood(true);
    stiff(() => { const [hx, hy] = shadedArm(P.mainM, P.mainDD, P.mask, '#16121e'); rogueDagger(hx, hy); });
  } else if (cls === 'wizard') {
    // (the detail pass, 2026-12-23: folds and a lit front on the robe, long white hair, a brow and a nose, a layered
    // beard, and a sleeve with its own shadow so the arm reads against the robe)
    if (pose.pump) pumpFar(P.mainD, P.mainDD, P.skinD); else arm(12, tY + 1, pose.ab, P.mainDD, P.skinD);
    // robe covers legs: feet peek out according to leg offsets
    const boot = (x, y) => { d.r(x, y, 4, 2, P.boot); d.r(x, y + 1, 4, 1, P.bootD); d.r(x + 2, y, 2, 1, P.bootL); };
    if (pose.near) { // the walk: the feet step half as far, so they stay under the hem
      if (pose.far[2] < 2) boot(13 + Math.round(pose.far[1] / 2), 29); if (pose.near[2] < 2) boot(15 + Math.round(pose.near[1] / 2), 29);
    } else { if (pose.lb[1] < 2) boot(13 + pose.lb[0], 29 - pose.lb[1]); if (pose.lf[1] < 2) boot(17 + pose.lf[0], 29 - pose.lf[1]); }
    const flare = pose.w === 'glide' ? 3 : 0;
    const hemL = pose.near ? 10 : 10 - flare - (pose.lb[0] < 0 ? 1 : 0), hemR = pose.near ? 22 : 22 + flare + (pose.lf[0] > 0 ? 1 : 0), hem = 28 + (!pose.near && pose.lb[1] > 2 ? -2 : 0);
    for (let y = tY; y <= hem; y++) {
      const t = (y - tY) / (28 - tY);
      const x0 = Math.round(lerp(12, hemL, t)), x1 = Math.round(lerp(20, hemR, t)), w = x1 - x0;
      d.r(x0, y, w, 1, P.main); d.r(x0, y, 2, 1, P.mainD); d.r(x1 - 1, y, 1, 1, P.mainL);
      if (y > tY + 6) { // below the belt: folds hanging from it, dark with a lit side, drifting with the walk
        d.r(x0, y, 1, 1, P.mainDD);
        d.r(x0 + Math.round(w * 0.32), y, 1, 1, P.mainD); d.r(x0 + Math.round(w * 0.32) + 1, y, 1, 1, P.mainM);
        d.r(x0 + Math.round(w * 0.74), y, 1, 1, P.mainD);
      }
    }
    d.r(hemL, hem, hemR - hemL, 1, P.gold); d.r(hemL, hem, 4, 1, P.goldD); d.r(hemR - 3, hem, 2, 1, P.goldL);
    d.r(16, tY + 2, 1, Math.min(10, hem - tY - 2), P.gold); d.r(16, tY + 8, 1, Math.min(3, hem - tY - 8), P.goldD); /* (down to the hem, not past it in a crouch) */ d.r(12, tY + 6, 8, 1, P.goldD); d.r(15, tY + 6, 3, 1, P.gold); d.r(16, tY + 6, 1, 1, P.goldL);
    // long hair behind, face under the brim's shadow
    d.r(12, hY + 3, 9, 6, P.skin); d.r(14, hY + 3, 7, 1, P.skinD);
    d.r(11, hY + 3, 3, 7, P.beard); d.r(11, hY + 3, 1, 8, P.beardD); d.r(12, hY + 9, 1, 2, P.beardD); d.r(13, hY + 5, 1, 4, P.beardD);
    if (pose.blink) d.r(18, hY + 5, 2, 1, '#2a1a2a'); else { d.r(18, hY + 4, 1, 2, '#ffffff'); d.r(19, hY + 4, 1, 2, '#1a1020'); }
    d.r(17, hY + 3, 4, 1, P.beard); // brow
    d.r(20, hY + 5, 2, 1, P.skin); d.r(20, hY + 6, 2, 1, P.skinD); d.r(15, hY + 6, 2, 1, '#e8a47c'); // nose, cheek
    // moustache over the beard, the beard in locks down to a point
    d.r(14, hY + 7, 7, 3, P.beard); d.r(15, hY + 10, 6, 1, P.beard); d.r(15, hY + 11, 5, 1, P.beard); d.r(16, hY + 12, 3, 1, P.beard); d.r(17, hY + 13, 2, 1, P.beard); d.r(17, hY + 14, 1, 1, P.beardD);
    d.r(17, hY + 6, 3, 1, P.beard); d.r(16, hY + 7, 6, 1, P.beard); d.r(18, hY + 8, 3, 1, P.beardD);
    d.r(14, hY + 8, 1, 2, P.beardD); d.r(15, hY + 10, 1, 2, P.beardD); d.r(16, hY + 12, 1, 1, P.beardDD); d.r(17, hY + 10, 1, 2, P.beardD); d.r(19, hY + 10, 1, 1, P.beardD);
    wizardHat();
    const [hx, hy] = shadedArm(P.mainM, P.mainDD, P.skin, P.skinD);
    wizardStaff(pose.pump ? hx : hx + staffOut(), hy);
  } else if (cls === 'monk') {
    const lean = pose.lean || 0, upper = (on) => { if (lean) g.translate(on ? lean : -lean, 0); }; // (HERO_CLASS_POSES)
    upper(true); monkBandTails(); if (pose.pump) pumpFar(P.skinD, P.skinDD, P.wrapD, P.wrapDD); else arm(12, tY + 1, pose.ab, P.skinD, P.wrapD); upper(false);
    leg(13 + pose.lb[0], pose.lb[1], P.mainD, P.mainDD, P.wrap, P.wrapD);
    leg(17 + pose.lf[0], pose.lf[1], P.main, P.mainD, P.wrap, P.wrapD, pose.kick);
    if (!pose.kick && !pose.duck && !pose.near) for (const [lx, lift] of [[13 + pose.lb[0], pose.lb[1]], [17 + pose.lf[0], pose.lf[1]]]) { d.r(lx, 28 - lift, 3, 1, P.wrapDD); d.r(lx, 29 - lift, 1, 1, P.wrapD); } // the ankle wraps' band
    upper(true);
    // the gi: one side folded over the other, the chest bare between, a knotted sash with its end hanging
    d.r(12, tY, 8, 8, P.main); d.r(12, tY, 2, 8, P.mainD); d.r(12, tY + 1, 1, 7, P.mainDD); d.r(18, tY + 1, 1, 4, P.mainL); d.r(19, tY + 2, 1, 3, P.mainM);
    d.r(16, tY, 3, 3, P.skin); d.r(17, tY + 3, 1, 1, P.skin); d.r(16, tY, 3, 1, P.skinD); d.r(17, tY + 2, 1, 1, P.skinD); // V neck
    d.line(15, tY, 17, tY + 4, P.mainL); d.r(14, tY + 2, 1, 3, P.mainD); // the lapel, a fold beside it
    upper(false);
    d.r(12, tY + 5, 8, 2, P.sash); d.r(14, tY + 5, 5, 1, P.sashL); d.r(12, tY + 7, 8, 1, P.main); d.r(12, tY + 7, 2, 1, P.mainDD); d.r(16, tY + 7, 1, 1, P.mainD);
    d.r(10, tY + 5, 2, 2, P.sash); d.r(9 - wave, tY + 7, 2, 4, P.sash); d.r(9 - wave, tY + 7, 1, 3, P.sashL); // the sash's knot and end, behind
    upper(true);
    // the head in profile, so it faces one way: a round skull behind, the jaw forward, the back plain (an ear with a light
    // on it read as a second eye), every feature at the front
    d.r(13, hY, 6, 1, P.skin); d.r(12, hY + 1, 9, 5, P.skin); d.r(14, hY + 6, 7, 3, P.skin); d.r(13, hY + 6, 2, 3, P.skinD);
    d.r(12, hY + 4, 2, 2, P.skinD); d.r(15, hY + 8, 5, 1, P.skinD); d.r(15, hY + 5, 1, 2, P.skinD); // nape, jaw, ear
    d.r(16, hY, 3, 1, P.skinL); d.r(15, hY + 1, 4, 1, P.skinL);
    d.r(12, hY + 2, 9, 1, P.band); d.r(12, hY + 3, 9, 1, P.bandD); d.r(17, hY + 2, 3, 1, '#ff7a6a');
    d.r(17, hY + 4, 4, 1, '#5a2410'); // brow
    eye(18, hY + 5);
    d.r(21, hY + 5, 1, 1, P.skin); d.r(21, hY + 6, 1, 1, P.skin); d.r(20, hY + 7, 1, 1, P.skinD); d.r(18, hY + 7, 2, 1, '#8a4020'); d.r(16, hY + 7, 1, 1, '#f0905c'); // nose, mouth, cheek
    if (pose.pump) stiff(() => pumpNear(P.skin, P.skinDD, P.wrap, P.wrapD));
    else { const [hx, hy] = shadedArm(P.skin, P.skinDD, P.wrap, P.wrapD); monkHands(hx, hy, P.skin, P.skinL); }
    upper(false);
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

/** Lean a finished frame forward: the rows above the waist slide ahead, the head pose.tilt px, the chest half that. */
function tiltFrame(c, pose) {
  if (!pose || !pose.tilt) return;
  const src = makeCanvas(HERO_FRAME, HERO_FRAME), g = ctx2d(c), waist = HERO_PAD + 22 + pose.by, neck = HERO_PAD + 17 + pose.by;
  ctx2d(src).drawImage(c, 0, 0);
  g.clearRect(0, 0, HERO_FRAME, waist);
  g.drawImage(src, 0, 0, HERO_FRAME, neck, pose.tilt, 0, HERO_FRAME, neck);
  g.drawImage(src, 0, neck, HERO_FRAME, waist - neck, Math.ceil(pose.tilt / 2), neck, HERO_FRAME, waist - neck);
  if (heroTip) heroTip = [heroTip[0] + (pose.pump ? Math.ceil(pose.tilt / 2) : heroTip[1] + HERO_PAD < neck ? pose.tilt : heroTip[1] + HERO_PAD < waist ? Math.ceil(pose.tilt / 2) : 0), heroTip[1]];
}
function buildHeroSprites(cls) {
  if (HeroSprites[cls]) return HeroSprites[cls];
  const set = {}, flash = {}, tips = {};
  for (const name of new Set(HERO_FRAME_NAMES.concat(Object.keys(HERO_CLASS_POSES[cls] || {})))) {
    set[name] = []; flash[name] = []; tips[name] = [];
    for (let tick = 0; tick < 2; tick++) {
      const c = makeCanvas(HERO_FRAME, HERO_FRAME), cg = ctx2d(c);
      heroTip = null;
      cg.translate(HERO_PAD, HERO_PAD); drawHeroFrame(cg, cls, name, tick); cg.setTransform(1, 0, 0, 1, 0, 0);
      tiltFrame(c, (HERO_CLASS_POSES[cls] && HERO_CLASS_POSES[cls][name]) || HERO_POSES[name]);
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
