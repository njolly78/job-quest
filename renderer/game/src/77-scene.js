/* ==========================================================================
 * 77-scene.js — the campaign's opening (user request 2026-12-23: "Level 1 needs a cutscene with the hero waking up and
 * context before moving to tutorial. Let the player try out a few classes before committing"). A zone with `intro`
 * ({ scene, pick }) and a drawn map starts with it:
 *   scene: first the fall, how you got here (77-letgo.js). Then the hero asleep at the desk, the lights coming on, and the
 *          loudspeaker (SCENE_WAKE). The job posting has come down after you: it lands on the desk, and is shown big while the
 *          loudspeaker talks of the job, so that it is plain where you are going (user 2026-12-26). Z, X or Enter
 *          moves on, Esc skips it. { type: 'sceneSeen', id } when it ends, so the page can remember.
 *          Then Sam, at the next desk, sees you're going to try it, and throws you his thermos (user 2026-12-24): the big
 *          window for it (openItem, 78-window.js) says how it works, also when the scene is skipped. Then he walks off to
 *          the right, and only when he is out of sight can the hero move (user 2026-12-24: "Sam just disappears"). His desk
 *          is left empty, the coffee still warm.
 *          The loudspeaker calls the hero by name, and the lights go down on everything else while it talks, because with Sam
 *          at the next desk nobody could tell which of the two it meant (user 2026-12-24).
 *   pick:  the hero has no weapon yet (hero.bare). The Lost & Found's five stands each hand one over, as often as you
 *          like, with dummies to try them on; the gate stays shut until you leave with one, and asks first.
 *          { type: 'heroChanged', cls } on every stand, { type: 'classPicked', cls } at the gate.
 * ======================================================================== */

// [who, what, what happens as the line starts]
const SCENE_WAKE = [
  ['LOUDSPEAKER', 'FORMER EMPLOYEE {NAME}. WELCOME TO UNEMPLOYMENT HELL.', 'jolt'],
  ['hero', 'My badge... it doesn\'t open anything anymore.', 'turn'],
  ['LOUDSPEAKER', 'SOMEWHERE FAR ABOVE, SOMEONE IS HIRING. THE ONLY WAY IS UP.', 'job'],
  ['LOUDSPEAKER', 'BELONGINGS OF PAST EMPLOYEES ARE IN THE LOST AND FOUND. TAKE ONE. THEY WON\'T BE BACK.'],
  ['hero', 'Up it is, then.', 'take'],
  ['SAM', 'Wait. You\'re really going up there?', 'come'],
  ['SAM', 'Be careful. A job up there changes people.'],
  ['SAM', 'Take my thermos. It\'s a long way, and you\'ll need it more than me.', 'hold'],
  ['', '', 'toss'],
  ['SAM', 'I\'m going to ask HR if there\'s a form for this. Good luck!', 'wave'],
  ['', '', 'go'],
];
const SAM_TOSS = 40; // frames from his hand to yours
const SAM_WALK = 1.8; // px a frame as he leaves: about two seconds to the edge of the screen
const SCENE_DARK = 190;                            // frames before the first line, while the lights come on: a moment to see the clock over the desk, stopped at 5:01 (nobody mentions it)
const LIGHT_ON = [[34, 38], [58, 66], [92, 1e9]];  // when they are lit, in those frames

function startIntro(seg, intro) {
  const h = G.hero;
  if (intro.pick) { h.bare = true; G.entry.rt.gateShut = !!G.entry.geo.gate; }
  if (intro.scene) { h.asleep = true; h.face = 1; G.card = null; samAtDesk(); startFall(); }
}

function introDone(o) { const z = G.level.zone; z.intro = Object.assign({}, z.intro, o); }
function endScene() {
  const h = G.hero, sam = G.entry.rt.sam;
  if (sam && !sam.gave) { giveThermos(); return; } // (skipped: the thermos all the same)
  if (sam && !sam.going) { samLeaves(); return; }
  G.entry.rt.sam = null;
  if (h.asleep) { h.asleep = false; puff(h.x + h.w / 2, h.y + h.h, 5, '#e8e0d0', 1.4, 0.3); }
  h.face = 1;
  emit({ type: 'sceneSeen', id: G.scene.id });
  introDone({ scene: false }); // (not again if the hero starts the level over)
  G.scene = null;
  G.card = levelCardFor(G.level);
}

function sceneLit(S) { return S.t >= SCENE_DARK || LIGHT_ON.some(([a, b]) => S.t >= a && S.t < b); }
function nextSceneLine() {
  const S = G.scene, h = G.hero;
  S.i++; S.lt = 0;
  const L = SCENE_WAKE[S.i];
  if (!L) { endScene(); return; }
  if (L[2] === 'go') { endScene(); return; }
  if (L[0] === 'LOUDSPEAKER') Sound.sfx('ring');
  if (L[2] === 'jolt') { h.asleep = false; h.vy = -3.4; h.onGround = false; shake(2); Sound.sfx('jump'); floatText(h.x + h.w / 2, h.y - 14, '!', '#fff0a0', true); puff(h.x + h.w / 2, h.y + h.h, 6, '#e8e0d0', 1.6, 0.4); }
  if (L[2] === 'turn' || L[2] === 'job') h.face = -h.face;
  if (L[2] === 'job') Sound.sfx('fwip');
  if (L[2] === 'take') { S.took = true; Sound.sfx('clink'); }
  const sam = G.entry.rt.sam;
  if (!sam) return;
  if (L[2] === 'jolt') sam.face = -1; // (he looks round at you: it isn't him)
  if (L[2] === 'come') { h.face = 1; sam.face = -1; sam.to = h.x + h.w / 2 + 58; floatText(sam.x, sam.y - 36, '!', '#fff0a0', true); Sound.sfx('jump'); }
  if (L[2] === 'hold') { if (sam.to != null) { sam.x = sam.to; sam.to = null; sam.face = -1; } sam.pose = 'drink0'; }
  if (L[2] === 'toss') { sam.pose = ''; sam.toss = 1; Sound.sfx('fwip'); }
  if (L[2] === 'wave') sam.pose = 'drink0';
}
const sceneText = (S) => (SCENE_WAKE[S.i] ? SCENE_WAKE[S.i][1].replace(' {NAME}', () => (G.heroInfo.name ? ' ' + G.heroInfo.name.toUpperCase() : '')) : '');
const sceneChars = (S) => Math.floor(S.lt * 0.8); // letters shown so far
function updateScene(P) {
  const S = G.scene, go = P.start || P.jump || P.attack || P.interact || P.right;
  if (S.id === 'fall') { updateFall(P); return; }
  S.t++; S.lt++;
  if (S.t === PAGE_LANDS) Sound.sfx('fwip');
  const sam = G.entry.rt.sam;
  if (P.pause) { Sound.sfx('menuMove'); endScene(); return; }
  if (S.leaving) { if (!sam) endScene(); return; } // (he is on his way out: only Esc cuts it short)
  if (sam && sam.toss) { if (++sam.toss > SAM_TOSS) { sam.toss = 0; giveThermos(); } return; } // (it is in the air)
  if (LIGHT_ON.some(([a, b]) => S.t === a || S.t === b)) Sound.sfx('crackle');
  if (S.i < 0) { if (S.t >= SCENE_DARK || go) { S.t = Math.max(S.t, SCENE_DARK); nextSceneLine(); } return; }
  const done = sceneChars(S) >= sceneText(S).length;
  if (!done && S.lt % 5 === 0) Sound.sfx('mapStep');
  if (go) { if (done) nextSceneLine(); else S.lt = 999; }
}

function drawScene(g) {
  const S = G.scene, lit = sceneLit(S);
  drawFallenPage(g, S);
  if (!lit || S.i < 0) { g.fillStyle = lit ? 'rgba(4,2,10,0.35)' : 'rgba(4,2,10,0.93)'; g.fillRect(0, 0, W, H); }
  letterbox(g, S.fell ? 12 : S.t);
  const L = SCENE_WAKE[S.i];
  if (!L || !L[1] || S.leaving) return;
  if (L[0] === 'LOUDSPEAKER') drawSingledOut(g);
  if (L[2] === 'job') drawJobShown(g, S);
  const text = sceneText(S), n = sceneChars(S);
  drawSpeech(g, L[0] === 'hero' ? (G.heroInfo.name || 'Hero').toUpperCase() : L[0], text, n, L[0] === 'hero' ? '#7af8ff' : L[0] === 'SAM' ? '#ffc070' : '#ff9a8a', L[0] === 'LOUDSPEAKER' ? { to: speakerAt() } : null);
  if (n >= text.length && G.t % 40 < 26) drawText(g, 'Z →', W - 20, 18 + 24, '#fff0a0', { align: 'right' });
}
/** What somebody says, n letters of it so far, in the box along the top (over the hero's head). how: font; open: 0 to 1, as it slides
 *  in from behind the bar along the top; to: [x, y], what is talking, for the box to point at. */
function drawSpeech(g, who, text, n, col, how) {
  const L = [who], d = painter(g), y0 = 18, lines = [], { font, open, to } = how || {};
  for (const part of font === 'talk' && textWidth(text, font) > 270 ? text.split(/(?<=\.) (?=[A-Z])/) : [text]) { // (big letters: a new sentence starts a new line, so no word is left alone on one)
    const last = lines.length - 1, both = last >= 0 ? lines[last] + ' ' + part : '';
    if (both && textWidth(both, font) <= 200) lines[last] = both; else lines.push(...wrapText(part, 270, font || 'small'));
  }
  g.save();
  if (open != null && open < 1) { g.beginPath(); g.rect(0, 12, W, H); g.clip(); g.translate(0, -Math.round((1 - open) * 48)); }
  panel(g, 14, y0, W - 28, 34, '#1e1830', L[0] ? col : '#8a84a0');
  if (to) { // its tail, down (or up) to whoever that is
    const x = clamp(Math.round(to[0]), 30, W - 30), base = y0 + 34, tall = clamp(Math.round(to[1]) - base, 0, 12);
    const wide = (i) => Math.round((tall - i) * 6 / tall);
    for (const [grow, c] of [[2, '#140c1c'], [1, col], [0, '#1e1830']]) for (let i = 0; i < tall; i++) d.r(x - wide(i) - grow + 1, base - 2 + i + (grow ? 1 : 0), wide(i) * 2 + grow * 2 - 1, grow === 2 && i === tall - 1 ? 2 : 1, c);
  }
  if (who) { const w = textWidth(who) + 8; d.r(20, y0 - 5, w, 10, '#140c1c'); drawText(g, who, 24, y0 - 3, col); }
  let left = n;
  lines.forEach((ln, i) => { if (left > 0) drawText(g, ln.slice(0, left), 24, y0 + 9 + i * 10, L[0] ? '#ffffff' : '#c8c0e0', { font: font || 'small' }); left -= ln.length + 1; });
  g.restore();
}
/** The box on the wall, x its middle and y its top (user 2026-12-26: "Loudspeaker needs animation to show where the sound is
 *  coming from"). loud: 0 to 1. While it talks its cone pumps, its light glows, and the sound comes off it: round and slow
 *  when it is kind, plain when it isn't, and cold, jagged and quick, and it shakes. */
const SPEAKER_DOWN = 10; // how far under the top of its tile it hangs in a level: clear of the speech window
function drawLoudspeaker(g, x, y, o) {
  const d = painter(g), T = G.t, O = '#140c1c', cold = o.how === 'cold', flat = o.how === 'flat', loud = o.loud || 0, on = loud > 0.9, beat = cold ? 6 : flat ? 10 : 14, out = on && T % beat < beat / 2 ? 1 : 0;
  x = Math.round(x) + (on && cold ? (T >> 1) % 2 : 0); y = Math.round(y); const cx = x - 3, cy = y + 8;
  if (loud > 0) for (let q = 0; q < 3; q++) {
    const per = cold ? 27 : flat ? 42 : 60, u = ((T + q * per / 3) % per) / per, r = 12 + u * 22, tall = Math.round(r * 0.62);
    for (const [far, c, a] of [[1, O, 0.4], [0, o.col, 1]]) { // (a dark edge, to show on a pale wall)
      g.globalAlpha = loud * Math.min(1, (1 - u) * 1.6) * a;
      for (let v = -tall; v <= tall; v++) for (const s of [-1, 1]) {
        const w = (cold ? r - 2 + Math.abs(((v + 99) % 6) - 3) : Math.sqrt(r * r - v * v)) + far * 2;
        d.r(Math.round(x + s * w) - (s < 0 ? 2 : 0), cy + v, 2, 1, c);
      }
    }
  }
  g.globalAlpha = 1;
  d.r(x - 12, y - 1, 24, 17, O); d.r(x - 11, y, 22, 15, '#8a869c'); d.r(x - 11, y, 22, 1, '#b8b4c8'); d.r(x - 11, y, 1, 15, '#a29eb4'); d.r(x - 11, y + 14, 22, 1, '#5e5a70');
  d.disk(cx, cy - 1, 6, O); d.disk(cx, cy - 1, 5, '#4a465a'); d.disk(cx, cy - 1, 3 + out, on ? '#7a7690' : '#34303f'); d.disk(cx, cy - 1, 1 + out, on ? o.col : '#1a1622');
  for (let q = 0; q < 3; q++) d.r(x + 5, y + 3 + q * 2, 5, 1, '#4a465a');
  if (loud > 0) { g.globalAlpha = 0.3 * loud; d.disk(x + 7, y + 11, 4, o.lamp); g.globalAlpha = 1; }
  d.r(x + 6, y + 10, 3, 3, O); d.r(x + 6, y + 10, 2, 2, o.lamp); if (on) d.p(x + 6, y + 10, '#ffffff');
}
/** A loudspeaker in a level: is it talking now? It talks in the waking up, and when a level has something to announce. */
function speakerNow() {
  const S = G.scene, L = S && SCENE_WAKE[S.i], m = G.message, says = L && L[0] === 'LOUDSPEAKER' ? S.lt > 2 && sceneChars(S) < sceneText(S).length || S.lt < 100 : m && m.loud && m.t < Math.min(150, m.text.length * 2.4);
  return { lamp: says ? '#ff5a4a' : '#6a2a2a', how: 'cold', col: '#ff9a8a', loud: says ? 1 : 0 };
}

/* ---------------- the page that fell after you ---------------- */
const PAGE_FALLS = 24, PAGE_LANDS = 112; // it comes down while the lights are still flickering, and is there when they stay on
function pageDesk() { return G.entry.geo.decos.find((q) => q.type === 'ownDesk'); }
function drawFallenPage(g, S) {
  const k = pageDesk();
  if (!k || S.took || S.t < PAGE_FALLS) return;
  const d = painter(g), x = k.x - Math.round(G.cam.x), y = k.y - Math.round(G.cam.y) - 10, u = (S.t - PAGE_FALLS) / (PAGE_LANDS - PAGE_FALLS);
  if (u < 1) { drawLoosePage(d, x + 11 + Math.sin(S.t / 13) * 22 * (1 - u), lerp(-10, y - 5, u), S.t); return; }
  if (SCENE_WAKE[S.i] && SCENE_WAKE[S.i][2] === 'job') return; // (it is being shown)
  drawLoosePage(d, x + 11, y - 5, 0); // up against your dead monitor, where nobody stands in front of it
}
/** The same page, big enough to read, up from the desk and clear of the cake. */
function drawJobShown(g, S) {
  const k = pageDesk(); if (!k) return;
  const x = k.x - Math.round(G.cam.x) + 62, y = k.y - Math.round(G.cam.y) - 52, u = clamp(S.lt / 8, 0, 1);
  drawPosting(g, x, Math.round(lerp(y + 26, y, u)) + (Math.floor(S.lt / 24) % 2));
}

/** Where the nearest loudspeaker is on the screen, for the speech to point at. */
function speakerAt() {
  let best = null, far = W; for (const b of G.entry.geo.decos) if (b.type === 'speaker') { const x = b.x - G.cam.x, y = b.y - G.cam.y + SPEAKER_DOWN, k = Math.abs(x - W / 2); if (x > 8 && x < W - 8 && y > 40 && y < H - 30 && k < far) { far = k; best = [x, y - 2]; } }
  return best;
}
/** While the loudspeaker talks, the only light left is the one over the hero, and the lamp on the box itself. */
function drawSingledOut(g) {
  const S = G.scene, h = G.hero, x = Math.round(h.x + h.w / 2 - G.cam.x), feet = Math.round(h.y + h.h - G.cam.y), k = Math.min(1, S.lt / 14);
  for (let q = 0; q < W; q += 2) { // a cone from the ceiling, wider at the floor: column by column, dark outside it
    const off = Math.abs(q + 1 - x), top = off <= 12 ? 0 : off >= 34 ? H : Math.round((off - 12) / 22 * feet);
    g.fillStyle = 'rgba(4,2,10,' + (0.62 * k) + ')'; if (off >= 34) g.fillRect(q, 0, 2, H); else if (top > 0) g.fillRect(q, 0, 2, top);
  }
  for (const b of G.entry.geo.decos) if (b.type === 'speaker') drawLoudspeaker(g, b.x - G.cam.x, b.y - G.cam.y + SPEAKER_DOWN, speakerNow());
}

/* ---------------- Sam, from the next desk (GAME-PLAN.md, "The people") ---------------- */
const SAM_PAL = { hair: '#b85a24', shirt: '#9cc4e4', shirtD: '#6e98c0', tie: '#3a7a4a', tieL: '#5aa468', slacks: '#8a7a5c', slacksD: '#6c5e46', slacksDD: '#4e4432', skin: '#f0b888', skinD: '#d09468' };
let samArt = null;
/* Office people don't run (user 2026-12-26: "Animations are jarring and too fast"): short steps, one foot always on the floor,
 * nearly upright. As RUN_LEG (20-heroes.js): knee, foot, lift, tilt; a planted foot goes back STROLL_PX a drawing. carry: with
 * both arms out for a box. */
const STROLL_PX = 4, STROLL_LEG = [[3, 6, 0, 1], [2, 2, 0, 0], [0, -2, 0, 0], [-2, -6, 0, -1], [0, -6, 2, -1], [3, -2, 3, 0], [5, 3, 2, 0], [4, 6, 1, 1]];
const STROLL_NAMES = [], CARRY_NAMES = ['hold'];
for (let i = 0; i < 8; i++) {
  const near = STROLL_LEG[i], far = STROLL_LEG[(i + 4) % 8], arm = ['back', 'down', 'down', 'fwd', 'fwd', 'down', 'down', 'back'];
  const p = { by: i % 4 > 1 ? -1 : 0, lb: [far[1] + 1, far[2]], lf: [near[1] - 2, near[2]], ab: arm[(i + 4) % 8], af: arm[i], w: 'run', near, far };
  const sw = -Math.cos((i + 0.5) * Math.PI / 4), bend = (x, s) => [Math.round(x + s * 1.2 - 0.6), 4, Math.round(x + s * 2.6 + 0.4), s > 0.5 ? 6 : 7]; // (-1 back, 1 forward: against the leg on its own side)
  HERO_CLASS_POSES.bare['stroll' + i] = Object.assign({}, p, { pump: { near: bend(12, sw), far: bend(17, -sw) } }); HERO_CLASS_POSES.bare['carry' + i] = Object.assign({}, p, { ab: 'fwd', af: 'fwd' }); STROLL_NAMES.push('stroll' + i); CARRY_NAMES.push('carry' + i);
}
HERO_CLASS_POSES.bare.hold = { by: 0, lb: [0, 0], lf: [0, 0], ab: 'fwd', af: 'fwd', w: 'rest' };
const strollFrame = (px) => Math.floor(Math.abs(px) / STROLL_PX) % 8;
const WALK_NAMES = ['idle0', 'idle1', 'idle2', 'idle3'].concat(Array.from({ length: RUN_FRAMES }, (_, i) => 'run' + i));
/** The office worker in his own clothes, with a beard, and more hair than you: a few of the hero's poses, right and left. */
const samOwn = (d, by) => { d.r(14, by + 7, 7, 2, SAM_PAL.hair); d.r(13, by + 5, 2, 3, SAM_PAL.hair); d.r(15, by + 9, 5, 1, SAM_PAL.hair); d.r(18, by + 7, 2, 1, '#8a3a1a'); d.r(13, by - 1, 5, 1, SAM_PAL.hair); };
const samWorker = (names) => officeWorker(SAM_PAL, names, samOwn);
function samSprites() { return samArt || (samArt = samWorker(WALK_NAMES.concat('drink0'))); }
/** Anybody who works here, on their feet, in their own colours: those poses, each right and left. extra(d, by, P): what makes
 *  them who they are, over the head (by: its top). */
function officeWorker(P, names, extra) {
  const own = Object.assign({}, OFFICE_PAL), look = heroLook, art = {};
  Object.assign(OFFICE_PAL, P); heroLook = 'office';
  for (const name of names) {
    const c = makeCanvas(HERO_FRAME, HERO_FRAME), q = ctx2d(c), d = painter(q), pose = HERO_CLASS_POSES.bare[name] || HERO_POSES[name] || HERO_POSES.idle0, by = 8 + (pose.by || 0) + (pose.sink || 0);
    q.translate(HERO_PAD, HERO_PAD); drawHeroFrame(q, 'bare', name, 0);
    if (extra) extra(d, by, P);
    q.setTransform(1, 0, 0, 1, 0, 0); tiltFrame(c, pose); outlineCanvas(c, '#140c1c');
    art[name] = [c, flipCanvas(c)];
  }
  for (const k of Object.keys(OFFICE_PAL)) delete OFFICE_PAL[k];
  Object.assign(OFFICE_PAL, own); heroLook = look;
  return art;
}
function samAtDesk() {
  const desk = G.entry.geo.decos.find((q) => q.type === 'samDesk');
  if (desk) G.entry.rt.sam = { x: desk.x + 25, y: desk.y, face: 1, to: null, pose: '', toss: 0, gave: false };
}
/** It lands in your hands: the window for it, and he says goodbye. */
function giveThermos() {
  const sam = G.entry.rt.sam;
  sam.gave = true; sam.toss = 0;
  openItem({ item: 'thermos', title: 'Thermos received!', done: () => {
    if (!G.scene) return;
    const i = SCENE_WAKE.findIndex((q) => q[2] === 'toss');
    if (G.scene.i >= i) nextSceneLine(); else samLeaves();
  } });
}
/** Off to the right, to see HR. The scene is over when he is out of sight (updateScene). */
function samLeaves() {
  const S = G.scene, h = G.hero, sam = G.entry.rt.sam;
  if (h.asleep) { h.asleep = false; puff(h.x + h.w / 2, h.y + h.h, 5, '#e8e0d0', 1.4, 0.3); }
  h.face = 1; S.leaving = true; S.t = Math.max(S.t, SCENE_DARK); S.i = Math.max(S.i, 0);
  sam.pose = ''; sam.toss = 0; sam.going = true; sam.to = G.cam.x + W + 26;
}
/** Every frame of the scene. */
function updateSam(rt) {
  const s = rt.sam;
  if (!s) return;
  if (s.to != null) {
    const dx = s.to - s.x;
    const v = s.going ? SAM_WALK : 1.2;
    if (Math.abs(dx) <= v) { s.x = s.to; s.to = null; s.face = -1; if (s.going) rt.sam = null; } else { s.x += sign(dx) * v; s.face = sign(dx); }
  }
}
function drawSam(g, rt, cx, cy) {
  const s = rt.sam;
  if (!s) return;
  const set = samSprites(), pose = s.to != null ? 'run' + runFrame(s.face > 0 ? s.x : 9600 - s.x) : s.pose || 'idle' + (Math.floor(G.t / 16) % 4), x = Math.round(s.x - cx), y = Math.round(s.y - cy);
  if (x < -30 || x > W + 30) return;
  g.drawImage(set[s.pose === 'drink0' && s.gave ? 'idle0' : pose][s.face > 0 ? 0 : 1], x - 16 - HERO_PAD, y - 31 - HERO_PAD);
  if (s.toss) { // over the desk to you, turning as it goes
    const u = s.toss / SAM_TOSS, h = G.hero, x0 = x - 8, x1 = Math.round(h.x + h.w / 2 - cx) + 5, tx = Math.round(lerp(x0, x1, u)), ty = Math.round(y - 20 - Math.sin(u * Math.PI) * 30), d = painter(g), k = Math.floor(s.toss / 5) % 4;
    if (k % 2 === 0) drawThermos(d, tx - 4, ty - 6, true);
    else { d.r(tx - 6, ty - 4, 12, 8, '#140c1c'); d.r(tx - 5, ty - 3, 10, 6, '#a8b4c8'); d.r(tx - 5, ty - 3, 10, 1, '#f0f6ff'); d.r(tx - (k === 1 ? 2 : 1), ty - 3, 3, 6, '#d83a4a'); d.r(k === 1 ? tx + 4 : tx - 6, ty - 2, 2, 4, '#3a4458'); }
  }
}

/* ---------------- the Lost & Found ---------------- */
function takeRack(cls) {
  if (!G.hero.bare && G.hero.cls === cls) return; // (its moves are on the card: drawMoveCard)
  if (G.hero.cls !== cls) setHero({ cls });
  const h = G.hero;
  h.bare = false; h.vx = 0;
  Sound.sfx('unlock');
  sparks(h.x + h.w / 2, h.y + 4, 14, ['#ffffff', '#fff0a0', '#7af8ff'], 2);
  G.message = null; // (the card shows its moves: drawMoveCard)
  G.gateAsked = null;
  emit({ type: 'heroChanged', cls });
}
/** The way out: it asks once, and opens on the second press (another stand in between asks again). */
function tryGate() {
  const h = G.hero, rt = G.entry.rt;
  if (h.bare) { Sound.sfx('clink'); showMessage('It won\'t open, and you have nothing to fight with. Look through the Lost & Found first.', 260); return; }
  const name = CLASS_DEFS[h.cls].name.toUpperCase();
  if (G.gateAsked !== h.cls) { G.gateAsked = h.cls; Sound.sfx('menuMove'); showMessage('Leave as the ' + name + '? Press Up again to open the gate, or go back and try another.', 420); return; }
  rt.gateShut = false; G.gateAsked = null;
  Sound.sfx('portcullis'); shake(2);
  showMessage(name + ' it is. You can change class later on the world map, with C.', 260);
  introDone({ pick: false });
  emit({ type: 'classPicked', cls: h.cls });
}

/* The gear on the stands, drawn near the hero's own height (user 2026-12-23: "sprites for the lost and found weapons should
 * be bigger and display them with more detail. Right now they are tiny and bland", then, of 42 x 40 px, "Decrease the size
 * of the weapons by 30%"; they were the HUD's 8 px class icons). Each is what that hero then wears and holds, in the same
 * colours (HERO_PAL). RACK_W x RACK_H, standing on its bottom row; each piece is outlined by itself, so one reads in front
 * of the other. */
const RACK_W = 30, RACK_H = 28;
let rackArt = null;
function buildRackArt() {
  const art = {};
  const make = (cls, ...pieces) => {
    const c = makeCanvas(RACK_W, RACK_H), g = ctx2d(c), P = HERO_PAL[cls];
    for (const f of pieces) { const l = makeCanvas(RACK_W, RACK_H); f(painter(ctx2d(l)), P); outlineCanvas(l, '#140c1c'); g.drawImage(l, 0, 0); }
    art[cls] = c;
  };

  make('knight', (d, P) => { // the shield: a gold rim, two reds, the cross
    const cx = 9, top = 6, half = (q) => (q < 9 ? 7 : Math.round(7 * Math.sqrt(Math.max(0, 1 - ((q - 8) / 11.5) ** 2))));
    for (let q = 0; q < 20; q++) {
      const w = half(q), y = top + q, i = w - 1; if (w < 1) continue;
      d.r(cx - w, y, w * 2 + 1, 1, P.gold); d.p(cx - w, y, P.goldL); d.p(cx + w, y, P.goldD);
      if (q < 1) { d.r(cx - w, y, w * 2, 1, P.goldL); continue; }
      if (i < 1 || half(q + 1) < 2) continue;
      d.r(cx - i, y, i * 2 + 1, 1, P.accent); d.r(cx + 3, y, Math.max(0, i - 2), 1, P.accentD); if (q < 11) d.p(cx - i, y, P.accentL);
    }
    d.r(cx - 1, top + 3, 2, 13, P.gold); d.r(cx - 1, top + 3, 1, 13, P.goldL); d.r(cx - 4, top + 6, 8, 2, P.gold); d.r(cx - 4, top + 6, 8, 1, P.goldL); d.r(cx - 1, top + 6, 2, 2, '#ffffff');
  }, (d, P) => { // the sword, point up: a lit edge, the groove, a dark edge, a wrapped grip and a red stone
    const x = 23;
    d.p(x, 1, P.metalL); d.r(x - 1, 2, 3, 1, P.metalM); d.r(x - 1, 3, 4, 15, P.metal); d.r(x - 1, 3, 1, 15, P.metalL); d.r(x + 2, 3, 1, 15, P.metalD); d.r(x + 1, 5, 1, 11, P.metalD); d.p(x + 2, 9, P.metalL);
    d.r(x - 4, 18, 10, 2, P.gold); d.r(x - 4, 18, 10, 1, P.goldL); d.p(x - 4, 17, P.goldL); d.p(x + 5, 17, P.gold); d.r(x, 18, 2, 2, P.accent); d.p(x, 18, P.accentL);
    for (let q = 0; q < 4; q++) { d.r(x, 20 + q, 2, 1, q % 2 ? '#5e3a1a' : '#9a6a34'); }
    d.r(x - 1, 24, 4, 2, P.gold); d.r(x - 1, 24, 3, 1, P.goldL);
  });

  make('ranger', (d, P) => { // the quiver: tooled leather and three arrows
    for (const [x, y, c, cd] of [[18, 4, '#e04040', '#a02828'], [21, 2, '#f4ecd8', '#c8bca0'], [24, 5, '#e04040', '#a02828']]) { d.r(x, y, 1, 9, '#c89a5a'); d.r(x - 1, y + 1, 1, 4, c); d.r(x + 1, y + 1, 1, 4, cd); d.p(x, y, '#fff8e0'); }
    for (let q = 0; q < 16; q++) { const i = q > 14 ? 1 : 0; d.r(17 + i, 11 + q, 9 - i * 2, 1, P.leather); d.p(17 + i, 11 + q, P.leatherL); d.r(24 - i, 11 + q, 2, 1, P.leatherD); }
    d.r(16, 11, 11, 2, P.leatherL); d.r(16, 12, 11, 1, P.leatherD); d.r(17, 22, 9, 1, P.leatherD);
    d.r(20, 15, 3, 4, P.main); d.r(20, 15, 1, 3, P.mainL); d.p(21, 14, P.mainL); d.r(21, 15, 1, 6, P.mainD); // a leaf, stamped on
    for (let q = 14; q < 22; q += 2) d.p(18, q, '#d8a868'); // stitches
  }, (d, P) => { // the bow: a deep curve, horn tips, the grip bound in green, the string
    const X = (q) => Math.round(12 - 9 * Math.sqrt(Math.max(0, 1 - ((q - 12) / 12.6) ** 2)));
    d.r(12, 2, 1, 23, P.string);
    for (let q = 0; q <= 24; q++) { const x = X(q), n = X(Math.min(24, q + 1)), a = Math.min(x, n), w = Math.max(2, Math.abs(n - x) + 1); d.r(a, q + 1, w, 1, P.bow); d.p(a, q + 1, '#dca45e'); if (w > 2) d.p(a + w - 1, q + 1, P.bowD); }
    d.r(11, 1, 3, 1, P.accent); d.r(11, 25, 3, 1, P.accent);
    d.r(2, 10, 4, 6, P.main); d.r(2, 10, 1, 6, P.mainL); d.r(5, 10, 1, 6, P.mainD); d.r(3, 12, 2, 1, P.mainD); d.r(3, 14, 2, 1, P.mainD);
  });

  // a dagger on the slant, point up: its pommel at the foot, going up to the right (s 1) or the left (s -1)
  const dagger = (s) => (d, P) => {
    const px = s > 0 ? 4 : 25, py = 25, at = (i, j, w, c) => d.r(s > 0 ? px + i + j : px - i - j - w + 1, py - i, w, 1, c);
    for (let i = 0; i < 2; i++) at(i, -1, 3, i ? '#c8a04a' : '#8a6a2a');
    for (let i = 2; i < 7; i++) { at(i, -1, 3, i % 2 ? '#443a5c' : '#2a2238'); at(i, -1, 1, '#5c5078'); }
    for (let i = 9; i < 22; i++) { const n = i > 19 ? 22 - i : 3; at(i, -1, n + 1, P.metal); at(i, -1, 1, '#ffffff'); if (n > 2) at(i, 2, 1, P.metalD); }
    for (let k = -4; k <= 4; k++) { const x = px + s * (8 + k), y = py - 8 + k; d.r(x, y - 1, 2, 2, '#c8a04a'); d.p(x, y - 1, '#ffe08a'); }
    d.r(px + s * 8 - (s > 0 ? 0 : 1), py - 9, 2, 2, '#d83a4a');
  };
  make('rogue', (d, P) => { // the hood behind them, empty, and still looking out; the red scarf
    d.r(9, 6, 12, 14, P.main); d.r(10, 4, 10, 2, P.main); d.r(12, 3, 6, 1, P.mainL); d.r(9, 6, 1, 13, P.mainL); d.r(10, 4, 4, 1, P.mainL); d.r(19, 6, 2, 14, P.mainD);
    d.r(8, 20, 14, 4, P.mainD); d.r(8, 20, 14, 1, P.mainM); d.r(10, 23, 2, 2, P.mainDD); d.r(14, 23, 2, 2, P.mainDD); d.r(18, 23, 2, 2, P.mainDD);
    d.r(11, 8, 8, 7, '#140e20'); d.r(12, 10, 2, 1, P.eye); d.r(16, 10, 2, 1, P.eye);
    d.r(8, 17, 14, 2, P.scarf); d.r(8, 17, 14, 1, P.scarfL);
  }, dagger(1), dagger(-1));

  make('wizard', (d, P) => { // the hat: a bent point, the gold band, a star
    d.r(10, 24, 18, 2, P.main); d.r(11, 23, 16, 1, P.mainL); d.r(10, 25, 18, 1, P.mainD);
    [[20, 4], [19, 6], [18, 7], [18, 6], [17, 7], [16, 8], [16, 9], [15, 10], [15, 10], [14, 11], [14, 12], [13, 13]].forEach(([x, w], q) => { const y = 12 + q; d.r(x, y, w, 1, P.main); d.p(x, y, P.mainL); d.r(x + w - Math.ceil(w / 4), y, Math.ceil(w / 4), 1, P.mainD); });
    d.r(23, 12, 3, 2, P.mainM); d.r(25, 13, 2, 2, P.mainD); d.r(17, 16, 4, 1, P.mainDD); // (the point flopped over, a crease)
    d.r(13, 21, 13, 2, P.gold); d.r(13, 21, 13, 1, P.goldL); d.r(18, 20, 3, 4, P.goldL); d.r(19, 21, 1, 2, P.mainDD);
    d.r(17, 18, 3, 1, P.goldL); d.r(18, 17, 1, 3, P.goldL);
  }, (d, P) => { // the staff: a knotted shaft, roots closed round the gem
    const x = 5;
    d.r(x, 9, 2, 18, P.staff); d.r(x, 9, 1, 18, P.staffL); for (const y of [13, 20]) { d.r(x - 1, y, 4, 1, P.staff); d.p(x + 2, y, P.staffD); }
    d.r(x, 16, 2, 2, P.gold); d.p(x, 16, P.goldL);
    d.r(x - 1, 8, 4, 2, P.staff); d.r(x - 4, 3, 1, 5, P.staffL); d.r(x - 3, 7, 2, 2, P.staff); d.r(x + 5, 3, 1, 5, P.staffD); d.r(x + 3, 7, 2, 2, P.staffD); d.p(x - 3, 2, P.staffL); d.p(x + 4, 2, P.staff);
    d.r(x - 1, 1, 4, 7, P.gem); d.r(x - 2, 2, 6, 5, P.gem); d.r(x + 2, 4, 2, 3, P.gemD); d.r(x, 7, 3, 1, P.gemD); d.r(x - 1, 2, 2, 2, '#ffffff'); d.p(x + 1, 5, '#b8fcff');
  });

  // a wrapped fist, knuckles up; x its left edge, s which way the thumb lies
  const fist = (x, y, s) => (d, P) => {
    const R = (a, b, w, h, c) => d.r(s > 0 ? x + a : x + 10 - a - w, y + b, w, h, c);
    R(1, 9, 8, 9, P.wrap); R(1, 9, 1, 9, '#fffdf4'); R(8, 9, 1, 9, P.wrapD); for (let q = 11; q < 18; q += 2) R(2, q, 6, 1, q % 4 === 1 ? P.wrapDD : P.wrapD); // the wrist
    R(0, 2, 10, 8, P.wrap); R(9, 3, 1, 7, P.wrapD); R(0, 9, 10, 1, P.wrapDD);
    for (let k = 0; k < 4; k++) { R(1 + k * 2, 0, 2, 3, P.skin); R(1 + k * 2, 0, 1, 1, P.skinL); R(2 + k * 2, 1, 1, 2, P.skinD); } // four knuckles
    R(0, 3, 10, 1, P.wrapDD); R(1, 5, 6, 3, P.skin); R(1, 5, 6, 1, P.skinL); R(1, 7, 6, 1, P.skinD); // the thumb across
  };
  make('monk', (d, P) => { // the headband: tied, its tails hanging down either side
    d.r(3, 2, 24, 3, P.band); d.r(3, 2, 24, 1, '#ff8a7a'); d.r(3, 4, 24, 1, P.bandD); d.r(12, 1, 6, 5, '#f0c040'); d.r(12, 1, 6, 1, '#fff0a0'); d.r(14, 3, 2, 2, P.bandD); // a brass plate
    for (const [x, n] of [[2, 18], [26, 15]]) for (let q = 0; q < n; q++) { const o = Math.round(Math.sin(q * 0.6)); d.r(x + o, 3 + q, 2, 1, P.band); if (q % 5 < 2) d.p(x + o, 3 + q, '#ff8a7a'); }
  }, fist(15, 9, -1), fist(5, 9, 1));
  return art;
}

// each stand's cloth, in the class's colours: [light, middle, dark]
const RACK_CLOTH = { knight: ['#ff7a6a', '#c83434', '#8a2020'], ranger: ['#7ac85a', '#3f8c34', '#27591f'], rogue: ['#8f6ac8', '#5a3a8a', '#3a2460'], wizard: ['#6a7af0', '#3a4ac8', '#262e88'], monk: ['#ff9a4c', '#d85c1a', '#983a10'] };
function drawRack(g, p, x, y) {
  if (!rackArt) rackArt = buildRackArt();
  const d = painter(g), mine = !G.hero.bare && G.hero.cls === p.cls, T = G.interactTarget, near = !!T && T.type === 'rack' && T.cls === p.cls, art = rackArt[p.cls], C = RACK_CLOTH[p.cls];
  // walking up to it lifts it clear of the hero's head and the prompt, so the whole of it still shows
  p.lift = lerp(p.lift || 0, near && !mine ? 1 : 0, 0.16);
  const bob = mine ? 0 : Math.round(Math.sin(G.t * 0.06 + x * 0.1)), ty = y - 10 - RACK_H + bob - Math.round(p.lift * (19 + promptLift(G.hero))), ax = x - RACK_W / 2;
  if (!mine) {
    const cy = ty + 14;
    g.globalAlpha = 0.1 + p.lift * 0.06; d.disk(x, cy, 19, C[0]); g.globalAlpha = 0.12 + p.lift * 0.08; d.disk(x, cy, 14, '#fff0a0'); g.globalAlpha = 1;
  }
  // the stand: a crate under a cloth, with a lost-property tag
  d.r(x - 11, y - 9, 22, 9, '#140c1c'); d.r(x - 10, y - 8, 20, 8, '#7a5c40'); d.r(x - 10, y - 4, 20, 1, '#4a3624'); d.r(x - 10, y - 1, 20, 1, '#4a3624'); d.r(x - 10, y - 8, 2, 8, '#9a7650'); d.r(x + 8, y - 8, 2, 8, '#5a4430');
  d.r(x - 12, y - 10, 24, 3, '#140c1c'); d.r(x - 11, y - 9, 22, 2, C[1]); d.r(x - 11, y - 9, 22, 1, C[0]);
  for (let q = 0; q < 3; q++) { const cx = x - 6 + q * 4, n = q === 1 ? 4 : 2; d.r(cx, y - 7, 4, n, C[1]); d.r(cx + 3, y - 7, 1, n, C[2]); d.r(cx, y - 8 + n, 4, 1, '#f0c040'); }
  if (mine) { g.globalAlpha = 0.2; g.drawImage(art, ax, ty); g.globalAlpha = 1; return; } // (in your hands)
  g.drawImage(art, ax, ty);
  // a glint now and then, on the part that would shine
  const [sx, sy] = { knight: [22, 5], ranger: [4, 8], rogue: [26, 5], wizard: [5, 3], monk: [13, 2] }[p.cls], k = (G.t + p.x) % 150;
  if (k < 14) { const r = k < 4 || k > 9 ? 1 : 2; d.r(ax + sx - r, ty + sy, r * 2 + 1, 1, '#ffffff'); d.r(ax + sx, ty + sy - r, 1, r * 2 + 1, '#ffffff'); }
}

/* Every move of a class, in the room under the floor (user 2026-12-23: "lost and found weapons need to indicate that the
 * knight can shield bash and charge attack. Indicate all the moves for all the classes"): at a stand, that class's; by the
 * dummies, your own, to try them out. Read down the left column, then the right. Keep it to what the moves really do. */
const RACK_MOVES = {
  knight: [['X X X', 'Slash, sweep, chop'], ['HOLD X', 'Let go: charged stab'], ['HOLD C', 'Shield: blocks the front'], ['C + X', 'Shield bash: stuns'], ['↑ + X', 'Slash overhead'], ['↓ + X', 'In the air: down strike']],
  ranger: [['X X X', 'Arrows: every 3rd bursts'], ['HOLD X', 'Let go on gold: power shot'], ['C', 'Flip away, 3 arrows'], ['↑ + X', 'Shoot up'], ['↓ + X', 'In the air: shoot down'], ['HOLD ↑X', 'Power shot, straight up']],
  rogue: [['X X X', 'Cuts: double from behind'], ['HOLD X', 'Let go: throw it (↑: up)'], ['C', 'Dash through foes'], ['Z, Z', 'Double jump: dodges'], ['↑ + X', 'Stab up'], ['↓ + X', 'In the air: drop stab']],
  wizard: [['X X X', 'Rock, ice, lightning'], ['HOLD X', 'Let go: a meteor (↑: up)'], ['C', 'Blink ahead, past harm'], ['Z Z', 'Wind lifts you; hold: glide'], ['↑ + X', 'Lightning up'], ['↓ + X', 'In the air: a boulder']],
  monk: [['X X X', 'Jab, jab, uppercut'], ['HOLD X', 'Counter the next hit'], ['C', 'Dash kick: untouchable'], ['↑ + X', 'Launch a foe, then X X X'], ['↓ + X', 'In the air: dive kick'], ['HOLD ↑X', 'Counter with an uppercut']],
};
/** The class whose moves the card shows, { cls, at: standing at its stand }, or null. */
function moveCardFor() {
  const h = G.hero, rt = G.entry && G.entry.rt, T = G.interactTarget;
  if (!rt || !rt.gateShut || !h || h.dead > 0 || G.message || G.card || G.scene) return null;
  const at = T && T.type === 'rack' ? T.cls : null, cls = at || (!h.bare && rt.dummies.some((q) => Math.abs(q.x - h.x) < 80 && Math.abs(q.y - h.y) < 60) ? h.cls : null);
  return cls ? { cls, at } : null;
}
function drawMoveCard(g) {
  const h = G.hero, M = moveCardFor();
  if (!M) return;
  const { cls, at } = M;
  const d = painter(g), C = RACK_CLOTH[cls], y0 = 19, rows = RACK_MOVES[cls], mine = !h.bare && h.cls === cls, name = CLASS_DEFS[cls].name.toUpperCase();
  panel(g, 4, y0, W - 8, 38, '#1a1428', C[0]);
  const tw = textWidth(name) + 10; d.r(10, y0 - 3, tw, 9, '#140c1c'); d.r(11, y0 - 2, tw - 2, 7, C[1]); drawText(g, name, 15, y0 - 1, '#ffffff');
  const note = mine ? (at ? 'IN YOUR HANDS' : 'TRY THEM ON THE DUMMIES') : '↑ TAKE IT', nw = textWidth(note) + 8;
  d.r(W - 10 - nw, y0 - 3, nw, 9, '#140c1c'); drawText(g, note, W - 6 - nw, y0 - 1, mine ? '#b8b0d4' : '#fff0a0');
  rows.forEach(([key, what], i) => {
    const x = i < 3 ? 10 : 164, y = y0 + 9 + (i % 3) * 10, kw = 32;
    d.r(x, y - 1, kw, 9, '#fff8e0'); d.r(x, y + 7, kw, 1, '#b8ac88'); drawText(g, key, x + kw / 2, y + 1, '#3a2a1a', { align: 'center' });
    drawText(g, what, x + kw + 5, y + 1, '#ffffff');
  });
}
function drawExitGate(g, p, x, y, shut) {
  const d = painter(g);
  p.open = lerp(p.open == null ? (shut ? 0 : 1) : p.open, shut ? 0 : 1, 0.12);
  d.r(x - 10, y - 66, 20, 4, '#5a566a'); d.r(x - 10, y - 66, 20, 1, '#8a869c');
  const h = Math.round(62 * (1 - p.open));
  if (h > 1) {
    d.r(x - 8, y - 62, 16, h, '#3a3648'); for (let q = 2; q < h - 1; q += 5) d.r(x - 8, y - 62 + q, 16, 1, '#6a667c');
    d.r(x - 8, y - 62, 1, h, '#8a869c'); d.r(x + 7, y - 62, 1, h, '#211e2c'); d.r(x - 8, y - 64 + h, 16, 2, '#e0b030');
  }
  d.r(x - 9, y - 69, 3, 3, shut ? '#ff4a3a' : '#4aff8a'); // the lock's light
}

/** The hero asleep, head on the desk (x, y: the feet; the desk stands just ahead: 'ownDesk'). */
let sleeperArt = null;
function drawSleeper(g, x, y) {
  if (!sleeperArt) {
    sleeperArt = [0, 1].map((b) => {
      const c = makeCanvas(40, 32), q = ctx2d(c), d = painter(q), O = OFFICE_PAL;
      q.translate(12, 30);
      d.r(-8, -19, 2, 12, '#4a4658'); d.r(-8, -8, 11, 2, '#5a566a'); d.r(-3, -6, 2, 5, '#3a3648'); d.r(-7, -1, 10, 1, '#3a3648'); // the chair
      d.r(-4, -11, 9, 3, O.slacks); d.r(3, -9, 3, 7, O.slacks); d.r(3, -9, 1, 7, O.slacksD); d.r(3, -2, 5, 2, O.shoe); // legs
      d.r(-5, -17 + b, 6, 7 - b, O.shirt); d.r(-5, -17 + b, 1, 7 - b, O.shirtD); d.r(-2, -19 + b, 8, 6, O.shirt); d.r(4, -18 + b, 5, 5, O.shirt); d.r(-5, -11, 6, 1, O.belt); // the back, bent over
      d.r(6, -12, 12, 2, O.shirtD); d.r(17, -12, 3, 2, O.skin); // the arms folded on the desk
      d.r(8, -19, 9, 7, O.skin); d.r(7, -20, 9, 3, O.hair); d.r(6, -19, 3, 5, O.hair); d.r(13, -16, 3, 1, '#7a4a30'); d.r(16, -15, 1, 1, '#d89a6a'); // the head on its side
      outlineCanvas(c, '#140c1c');
      return c;
    });
  }
  g.drawImage(sleeperArt[Math.floor(G.t / 48) % 2], x - 12, y - 30);
  const z = (G.t % 90) / 90; // zzz
  for (let i = 0; i < 2; i++) { const k = (z + i * 0.5) % 1; g.globalAlpha = 1 - k; drawText(g, 'Z', x + 16 + Math.round(k * 8), y - 26 - Math.round(k * 14), '#c8d8ff', {}); }
  g.globalAlpha = 1;
}

/* ---------------- the stairwells up (user 2026-12-23: Unemployment Hell "should have staircases at the end of each stage
 * instead of gates to better illustrate the climb out", then "stairs can be a little smaller too. It can be a darkened
 * stairwell instead of physical stairs") ----------------
 * Each basement ends in a dark stairwell. At it the hero is on their own (the clock stops, nothing can hurt them): in, up
 * the steps and into the dark, then the results. The sign over it says where it goes: B3, B2, B1, and out of the last one
 * EXIT, with a little daylight coming down. */
// the opening: from the prop's middle (the exit line) to its left edge, its width and height; the wall round it
const WELL = { x: 14, w: 38, h: 42, side: 8, over: 28 };
const STEP_N = 6, STEP_W = 6, STEP_H = 5, STEP_X = 4; // its steps, the first STEP_X px in
const CLIMB_SPEED = 1;
function startClimb(p) {
  const h = G.hero;
  cancelCharge(h);
  h.atkT = h.chargeT = h.dashT = h.flipT = h.backflip = h.hurtT = h.stagger = h.landT = h.takeoffT = h.inv = 0;
  h.blocking = h.duck = h.gliding = false; h.face = 1;
  G.lockHero = true; G.interactTarget = null;
  G.run.climb = { t: 0, a: 1, in: false, frames: G.run.frames, x0: p.x + WELL.x, y: p.y };
}
function updateClimb() {
  const K = G.run.climb, h = G.hero;
  if (K.done) return;
  K.t++; h.animT++;
  h.vx = CLIMB_SPEED; h.x += h.vx; h.stride += h.vx * 1.3;
  const u = h.x + h.w / 2 - K.x0 - STEP_X; // how far up the steps
  // (jumped at the stairwell: down onto its floor or steps first)
  const feet = K.y - clamp(u + STEP_W / 2, 0, STEP_N * STEP_W) * (STEP_H / STEP_W);
  h.vy = Math.min(h.vy + PHYS.g, 5); h.y += h.vy;
  h.onGround = h.y + h.h >= feet;
  if (h.onGround) { h.y = feet - h.h; h.vy = 0; if (K.t % 10 === 0) Sound.sfx('mapStep'); }
  K.in = u > -2;
  K.a = clamp(1 - (u - 6) / 24, 0, 1);
  if (K.a <= 0) { K.done = true; G.run.frames = K.frames; clearZone(G.level, 'exit'); }
}
/** The hero on the steps: hidden above the opening's lintel and past its far side, fading into the dark. */
function drawClimber(g, spr, x, y, cx, cy) {
  const K = G.run.climb, right = Math.round(K.x0 - cx) + WELL.w, top = Math.round(K.y - cy) - WELL.h;
  g.save();
  g.beginPath(); g.rect(-60, top, right + 60, H); g.clip();
  g.globalAlpha = K.a;
  g.drawImage(spr, x, y);
  g.restore();
}
/** Where the stairs lead: the next basement up, or out. */
function stairsTo(seg) {
  if (seg.zone.stairs) return seg.zone.stairs;
  const m = /Basement (\d)/.exec(seg.zone.title || seg.zone.name || '');
  return !m ? 'UP' : +m[1] > 1 ? 'B' + (m[1] - 1) : 'EXIT';
}
/** A US emergency exit sign (user 2026-12-23, with a photo of one: "Make the exit sign a typical US Emergency Exit"): a
 *  white box and tall red letters, on the wall over the door ("US exit signs are not on posts but above the exit doors or
 *  on the ceiling"), so it needs no arrow. Lit, with a faint red glow. */
const EXIT_ART = [
  '######.##...##.##.######',
  '######.##...##.##.######',
  '##......##.##..##...##..',
  '##......##.##..##...##..',
  '#####....###...##...##..',
  '#####....###...##...##..',
  '##......##.##..##...##..',
  '##......##.##..##...##..',
  '######.##...##.##...##..',
  '######.##...##.##...##..',
];
const EXIT_W = EXIT_ART[0].length + 8, EXIT_H = EXIT_ART.length + 8;
function drawExitSign(g, x, y) {
  const d = painter(g);
  g.fillStyle = 'rgba(255,60,40,0.10)'; g.fillRect(x - 4, y - 3, EXIT_W + 8, EXIT_H + 6); g.fillRect(x - 2, y - 5, EXIT_W + 4, EXIT_H + 10);
  d.r(x, y, EXIT_W, EXIT_H, '#140c1c'); d.r(x + 1, y + 1, EXIT_W - 2, EXIT_H - 2, '#f4f0ec');
  d.r(x + 1, y + 1, EXIT_W - 2, 1, '#ffffff'); d.r(x + 1, y + EXIT_H - 2, EXIT_W - 2, 1, '#b8b0b4'); d.r(x + 1, y + 1, 1, EXIT_H - 2, '#cfc8cc'); // (its plastic edges)
  EXIT_ART.forEach((r, j) => [...r].forEach((c, i) => { if (c === '#') d.p(x + 4 + i, y + 4 + j, '#e81818'); }));
}
function drawStairsUp(g, seg, p, x, y) {
  const ox = x + WELL.x, oy = y - WELL.h, wx = ox - WELL.side, ww = WELL.w + WELL.side * 2, wh = WELL.h + WELL.over;
  if (wx > W || wx + ww < 0) return;
  const d = painter(g), to = stairsTo(seg), day = to === 'EXIT';
  // the concrete wall it is in
  d.r(wx - 1, y - wh - 1, ww + 2, wh + 1, '#140c1c'); d.r(wx, y - wh, ww, wh, '#4a4458'); d.r(wx, y - wh, ww, 2, '#7a7488'); d.r(wx, y - wh, 1, wh, '#625c72'); d.r(wx + ww - 1, y - wh, 1, wh, '#342f40');
  d.r(wx, y - 4, ww, 4, '#3a3448');
  // the opening, and its steps going up into the dark
  d.r(ox - 2, oy - 2, WELL.w + 4, WELL.h + 2, '#6e687c'); d.r(ox - 2, oy - 2, WELL.w + 4, 1, '#8e88a0');
  d.r(ox, oy, WELL.w, WELL.h, '#0b0812');
  if (day) for (let i = 0; i < 5; i++) { // a little daylight, from the top of the steps
    g.fillStyle = 'rgba(150,205,255,0.09)'; g.beginPath(); g.moveTo(ox + WELL.w, oy); g.lineTo(ox + WELL.w - 10 - i * 5, oy); g.lineTo(ox + WELL.w, oy + 10 + i * 5); g.fill();
  }
  const tone = [['#4c465a', '#8e88a0'], ['#403a4e', '#746e86'], ['#332e40', '#5c566c'], ['#272332', '#454055'], ['#1c1926', '#322e40'], ['#13101a', '#231f2e']];
  for (let i = 0; i < STEP_N; i++) {
    const sx = ox + STEP_X + i * STEP_W, sy = y - (i + 1) * STEP_H, w = i === STEP_N - 1 ? ox + WELL.w - sx : STEP_W;
    d.r(sx, sy, w, y - sy, tone[i][0]); d.r(sx, sy, w, 1, day && i > 2 ? ['#5a7088', '#5f7f9c', '#6a92b4'][i - 3] : tone[i][1]);
    if (i < 3) d.r(sx, sy, 2, 1, ['#e8c040', '#b09034', '#786228'][i]); // (a yellow safety edge)
  }
  for (let i = 0; i < 26; i++) d.p(ox + STEP_X + 2 + i, y - 17 - Math.round((i * STEP_H) / STEP_W), ['#b0563e', '#8a4432', '#5e3026', '#38201c'][Math.floor(i / 7)]); // the handrail
  // the sign, on the wall over it
  if (day) { drawExitSign(g, ox + ((WELL.w - EXIT_W) >> 1), y - wh + 5); return; }
  const text = to + ' ↑', w = textWidth(text) + 10, sx = ox + ((WELL.w - w) >> 1), sy = y - wh + 6;
  d.r(sx, sy, w, 15, '#140c1c'); d.r(sx + 1, sy + 1, w - 2, 13, '#2a4a7a'); d.r(sx + 1, sy + 1, w - 2, 1, '#6a9ad0');
  drawText(g, text, sx + 5, sy + 5, '#ffffff');
}
