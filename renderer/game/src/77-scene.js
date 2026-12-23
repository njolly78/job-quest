/* ==========================================================================
 * 77-scene.js — the campaign's opening (user request 2026-12-23: "Level 1 needs a cutscene with the hero waking up and
 * context before moving to tutorial. Let the player try out a few classes before committing"). A zone with `intro`
 * ({ scene, pick }) and a drawn map starts with it:
 *   scene: the hero asleep at the desk, the lights coming on, and the loudspeaker's news (SCENE_WAKE). Z, X or Enter
 *          moves on, Esc skips it. { type: 'sceneSeen', id } when it ends, so the page can remember.
 *   pick:  the hero has no weapon yet (hero.bare). The Lost & Found's five stands each hand one over, as often as you
 *          like, with dummies to try them on; the gate stays shut until you leave with one, and asks first.
 *          { type: 'heroChanged', cls } on every stand, { type: 'classPicked', cls } at the gate.
 * ======================================================================== */

// [who, what, what happens as the line starts]
const SCENE_WAKE = [
  ['', 'The clock on the wall stopped at 5:01. Nobody came to fix it.'],
  ['LOUDSPEAKER', 'ATTENTION, FORMER EMPLOYEE. YOUR POSITION HAS BEEN ELIMINATED.', 'jolt'],
  ['LOUDSPEAKER', 'SO HAS YOUR FLOOR. WELCOME TO UNEMPLOYMENT HELL, BASEMENT 4.', 'turn'],
  ['hero', 'My badge... it doesn\'t open anything anymore.', 'turn'],
  ['LOUDSPEAKER', 'SOMEWHERE FAR ABOVE, SOMEONE IS HIRING. THE ONLY WAY IS UP.', 'turn'],
  ['LOUDSPEAKER', 'BELONGINGS OF PAST EMPLOYEES ARE IN THE LOST AND FOUND. TAKE ONE. THEY WON\'T BE BACK.'],
  ['hero', 'Up it is, then.'],
];
const SCENE_DARK = 130;                            // frames before the first line, while the lights come on
const LIGHT_ON = [[34, 38], [58, 66], [92, 1e9]];  // when they are lit, in those frames
// what each stand says when you take its weapon (two short lines; the full list is on the pause screen)
const RACK_LINES = {
  knight: 'KNIGHT. X three times: slash, sweep, chop. Hold C: shield. Tough, and happiest up close.',
  ranger: 'RANGER. X: arrows from afar, and the third bursts. C: flip away, firing. Keep your distance.',
  rogue: 'ROGUE. X: quick cuts, double from behind. C: dash through foes. Jumps twice.',
  wizard: 'WIZARD. X three times: frost, ice, lightning. C: blink. Hold jump to float.',
  monk: 'MONK. X three times: a fast combo. C: dash kick. Up + X launches a foe.',
};

function startIntro(seg, intro) {
  const h = G.hero;
  if (intro.pick) { h.bare = true; G.entry.rt.gateShut = !!G.entry.geo.gate; }
  if (intro.scene) { h.asleep = true; h.face = 1; G.card = null; G.scene = { id: 'wake', t: 0, i: -1, lt: 0, bars: 0 }; }
}

function introDone(o) { const z = G.level.zone; z.intro = Object.assign({}, z.intro, o); }
function endScene() {
  const h = G.hero;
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
  if (L[0] === 'LOUDSPEAKER') Sound.sfx('ring');
  if (L[2] === 'jolt') { h.asleep = false; h.vy = -3.4; h.onGround = false; shake(2); Sound.sfx('jump'); floatText(h.x + h.w / 2, h.y - 14, '!', '#fff0a0', true); puff(h.x + h.w / 2, h.y + h.h, 6, '#e8e0d0', 1.6, 0.4); }
  if (L[2] === 'turn') h.face = -h.face;
}
const sceneText = (S) => (SCENE_WAKE[S.i] ? SCENE_WAKE[S.i][1] : '');
const sceneChars = (S) => Math.floor(S.lt * 0.8); // letters shown so far
function updateScene(P) {
  const S = G.scene, go = P.start || P.jump || P.attack || P.interact || P.right;
  S.t++; S.lt++;
  if (P.pause) { Sound.sfx('menuMove'); endScene(); return; }
  if (LIGHT_ON.some(([a, b]) => S.t === a || S.t === b)) Sound.sfx('crackle');
  if (S.i < 0) { if (S.t >= SCENE_DARK || go) { S.t = Math.max(S.t, SCENE_DARK); nextSceneLine(); } return; }
  const done = sceneChars(S) >= sceneText(S).length;
  if (!done && S.lt % 5 === 0) Sound.sfx('mapStep');
  if (go) { if (done) nextSceneLine(); else S.lt = 999; }
}

function drawScene(g) {
  const S = G.scene, lit = sceneLit(S), d = painter(g);
  if (!lit || S.i < 0) { g.fillStyle = lit ? 'rgba(4,2,10,0.35)' : 'rgba(4,2,10,0.93)'; g.fillRect(0, 0, W, H); }
  const bh = Math.min(12, S.t);
  g.fillStyle = '#07050d'; g.fillRect(0, 0, W, bh); g.fillRect(0, H - bh, W, bh);
  drawText(g, 'ESC  SKIP', W - 8, H - 9, '#6a6480', { align: 'right' });
  const L = SCENE_WAKE[S.i];
  if (!L) return;
  const text = sceneText(S), lines = wrapText(text, 270, 'small'), n = sceneChars(S), y0 = 18; // (over the hero's head, under the loudspeaker's nose)
  const who = L[0] === 'hero' ? (G.heroInfo.name || 'Hero').toUpperCase() : L[0], col = L[0] === 'hero' ? '#7af8ff' : '#ff9a8a';
  panel(g, 14, y0, W - 28, 34, '#1e1830', L[0] ? col : '#8a84a0');
  if (who) { const w = textWidth(who) + 8; d.r(20, y0 - 5, w, 10, '#140c1c'); drawText(g, who, 24, y0 - 3, col); }
  let left = n;
  lines.forEach((ln, i) => { if (left > 0) drawText(g, ln.slice(0, left), 24, y0 + 9 + i * 10, L[0] ? '#ffffff' : '#c8c0e0'); left -= ln.length + 1; });
  if (n >= text.length && G.t % 40 < 26) drawText(g, 'Z →', W - 20, y0 + 24, '#fff0a0', { align: 'right' });
}

/* ---------------- the Lost & Found ---------------- */
function takeRack(cls) {
  if (!G.hero.bare && G.hero.cls === cls) { showMessage(RACK_LINES[cls], 420); return; }
  if (G.hero.cls !== cls) setHero({ cls });
  const h = G.hero;
  h.bare = false; h.vx = 0;
  Sound.sfx('unlock');
  sparks(h.x + h.w / 2, h.y + 4, 14, ['#ffffff', '#fff0a0', '#7af8ff'], 2);
  showMessage(RACK_LINES[cls], 420);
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

function drawRack(g, p, x, y) {
  const d = painter(g), mine = !G.hero.bare && G.hero.cls === p.cls, ic = Spr.classIcon[p.cls];
  d.r(x - 9, y - 9, 18, 2, '#b08a60'); d.r(x - 9, y - 7, 18, 1, '#6a4c30'); d.r(x - 7, y - 6, 14, 6, '#5a4430'); d.r(x - 6, y - 5, 12, 4, '#7a5c40'); d.r(x - 3, y - 4, 6, 1, '#d8c8a0'); // a crate with a tag
  if (!ic) return;
  if (mine) { g.globalAlpha = 0.25; g.drawImage(ic.r, x - 6, y - 22); g.globalAlpha = 1; return; } // (in your hands)
  const bob = Math.round(Math.sin(G.t * 0.06 + x * 0.1));
  g.globalAlpha = 0.16; d.disk(x, y - 16 + bob, 9, '#fff0a0'); g.globalAlpha = 1;
  g.drawImage(ic.r, x - 6, y - 22 + bob);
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
