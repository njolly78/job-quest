/* ==========================================================================
 * 77-letgo.js — how you got to Basement 4 (GAME-PLAN.md, "The opening: let go"). About 58 seconds, and five waits, before the hero wakes at the
 * desk (77-scene.js). One room, always seen from the same place, that empties over the years:
 *   good    a full office in summer, and Walt's birthday. A coffee from Sam, a paper ball, the plant watered, and all off to the cake
 *   first   autumn, and the line on the PROFIT board falls. The box is sorry. Priya packs, and leaves you her plant
 *   winter  letting her go helped. Security walks Walt out; Sam steps forward, and is told to stay where he is
 *   spring  capitals now, two people in one line, and nobody looks up. The clock has stopped at 5:01
 *   two     you, Sam, the last of the coffee, and a small cake: it is your birthday
 *   turn    the floor opens: you, with Sam's hand too late, and then Sam. The line goes off the top of the board
 * Why (user, 2026-12-26: "Nothing explains why people are being fired"): the company was losing money, letting Priya go made the line go
 * up, so it never stopped. Who is watching the line is not said. And "there should be some sort of interactions between the characters
 * too": one in each part (letgoAct), without a word, and a little less of it every year. Only Sam never stops.
 *   fall    past the whole game, about a second for each place, with something waiting in most of them
 *   dark    a thump, and the dark that Level 1 starts in
 * User, 2026-12-26: the first, 12-second version had "such little context. It's also very fast"; "30-50 seconds"; "I want to
 * ensure we are not giving away the ending in the first scene": so nobody says who decides, or why, and Dave is not in it.
 * And: "Maybe the tone starts unsure and empathetic and slowly becomes more robotic to show the machine taking over and learning
 * that cruelty and efficiency is the most effective"; "1st person walks out, 2nd is escorted by security, then I am dropped".
 * Of the second version: "Messages getting shorter are jarring. Animations are jarring and too fast."
 * Each line waits for the player (Z), so there is time to look round; your own doesn't. Esc skips it all. It plays with the
 * waking up, so once a save. The test page plays it with the period key.
 * ======================================================================== */

// each part: how long (frames), what is outside, what the clock says, who still works here, when Sam pours (cup: his arm goes up,
// is up, starts down, is down), and what the box says: from (frames into the part), and how: kind, flat or cold. unsure: it can
// hardly get it out. waits: it stands there until the player goes on (user 2026-12-26: "Maybe wait for a user input to play the
// next lines so the player can actually take in the scene"), and what follows takes after frames. rest: a wait with no line. Your
// own turn doesn't wait: to, len. The lines are all about as long as each other: only the voice changes
// (user 2026-12-26: "Messages getting shorter are jarring"). lamp: the light on the box
const LG_SHOTS = [
  { id: 'good', after: 212, season: 'summer', clock: '9:02', age: 0, here: ['priya', 'bea', 'otto', 'walt'], cup: [18, 44, 92, 156], song: 'office', lamp: '#5ae07a', say: [{ from: 282, waits: true, how: 'kind', text: 'Happy birthday, Walt! There\'s cake in the break room.' }] },
  { id: 'first', after: 412, season: 'autumn', clock: '3:40', age: 1, here: ['priya', 'bea', 'otto', 'walt'], cup: [2, 22, 66, 90], song: 'office', lamp: '#b0d850', goes: 'priya', say: [{ from: 96, waits: true, how: 'kind', unsure: true, text: 'Priya... profits are down. I\'m so sorry. We have to let you go.' }] },
  { id: 'winter', after: 226, season: 'winter', clock: '4:58', age: 2, here: ['bea', 'otto', 'walt'], cup: [2, 22, 66, 90], song: 'office2', lamp: '#f0c040', goes: 'walt', say: [{ from: 96, waits: true, how: 'flat', text: 'Walt. Letting Priya go has helped. Your position is closed.' }] },
  { id: 'spring', after: 176, season: 'spring', clock: '5:01', age: 3, here: ['bea', 'otto'], cup: [2, 22, 66, 90], song: 'office2', lamp: '#ff6a3a', say: [{ from: 96, waits: true, how: 'cold', text: 'OTTO. BEA. PROFITS ARE UP. LEAVE YOUR BADGES.' }] },
  { id: 'two', rest: 294, after: 26, season: 'dusk', clock: '5:01', age: 5, here: [], cup: [24, 52, 168, 196], song: 'office3', lamp: '#5a2a2a', say: [] },
  { id: 'turn', len: 540, season: 'dusk', clock: '5:01', age: 5, here: [], lamp: '#ff4a3a', say: [{ from: 36, to: 250, how: 'cold', text: '' }, { from: 364, to: 480, how: 'cold', text: 'YOU TOO, SAM.' }] },
  { id: 'fall', len: 400 },
  { id: 'dark', len: 84 },
];
const LG_MIX = 60, LG_SLIDE = 12;                                         // frames one season takes to turn into the next, and the speech window to slide in
const letterTime = (L, ch) => (!L.unsure ? 2 : ch === '.' ? 12 : 2.3);    // frames a letter takes: unsure, it stops at every full stop
{ let at = 0; for (const s of LG_SHOTS) { // hold: the frame each part waits at; from: the frame it starts
  const L = s.say && s.say[0];
  if (L && L.waits) { s.hold = L.from + LG_SLIDE + Math.ceil([...L.text].reduce((n, ch) => n + letterTime(L, ch), 0)); L.to = s.hold + LG_SLIDE; } else if (s.rest) s.hold = s.rest;
  if (s.after) s.len = s.hold + s.after;
  s.from = at; at += s.len;
} }
const LG_VOICE = { kind: '#ffd890', flat: '#d8d4e4', cold: '#ff9a8a' };    // the voice, and its colour
const LG_DROPS = { you: { shake: 186, open: 224, fall: 252 }, sam: { shake: 412, open: 436, fall: 458 } }; // your turn: the floor rumbles, opens, and lets go
const LG_WALK = 0.85, LG_STEP = 4;                                        // px a frame, and px a drawing of the walk (77-scene.js): half as fast as the hero runs, or less
const LG_OUT = { up: 14, stand: 38, bend: 48, box: 60, pack: [66], lift: 100, go: 116, stop: 121, wait: 76 }; // Priya, once the player goes on: gets up, fetches a box, packs, and stops beside your desk: her plant is for you
const LG_BADGE = [30, 56];                                                // Otto, then Bea: the screen goes off, and the badge is on the desk
const LG_GUARD = { in: 6, at: 277, up: 46, stand: 70, halt: 84, turn: 128, go: 150 }; // Walt: security comes round behind him, he gets up, Sam is told to stay where he is, and out they go
const LG_STEPS = { out: 34, far: 36, back: 120 };                         // Sam: towards them, how far, and back
const LG_CAN = { x: 191, go: 66, put: 62 };                               // Priya's watering can: where she stands with it, when she is done, and where she leaves it
const LG_BALL = { every: 84, up: 14, fly: 50 };                           // Otto and Bea's paper ball
const LG_CUP = 34;                                                        // where your mug stands on your desk: as far as Sam can reach
const LG_THANKS = [112, 156];                                             // the first morning: your hand up to Sam, and the thermos up to you
const LG_PARTY = { walt: 8, priya: 14, you: 22, otto: 26, bea: 28, sam: 34 }, LG_GLAD = 1.15; // off to the cake, and a little quicker than people walk otherwise
const LG_QUIT = { otto: 88, bea: 104 };                                   // Otto and Bea: up, and out without a word
const LG_CAKE = { turn: 196, step: 208, far: 17, set: 242, lit: 258, back: 268 }; // the last evening: Sam and the cake
const LG_HOME = 162;                                                      // Sam, the first morning: back to his own desk
const LG_F = 146, LG_SLAB = 12, LG_BACK = 126, LG_G = 0.08;               // the floor, how thick it is, the back row's floor, and how fast things fall
const LG_YOU = 92, LG_SAM = 214, LG_POUR = 150;                           // where you sit, where Sam sits, and where he stands to pour
const letgoSeat = (k) => LG_CREW[k] || (k === 'you' ? { x: LG_YOU, face: 1 } : { x: LG_SAM, face: -1 });
const lgEase = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
/** How a body moves: there, halfway, and back, each held, like the few drawings of a walk (user 2026-12-26: "fit the retro style and be more
 *  clunky or cartoonish. It's uncanny valley of smoothness": every pixel an arm moved used to be a drawing of its own). lgEase is for things. */
const lgSnap = (u) => (u < 0.25 ? 0 : u < 0.75 ? 0.5 : 1);
/* Everybody at a desk is the office worker of 77-scene.js, sat down (user 2026-12-26: "Sam is fully drawn whereas the other
 * workers are plain and differently shaped"): the same face, shirt and shading, and what makes them who they are drawn over the
 * head, own(d, by, P), sitting and standing. by: the top of the head. */
const LG_OWN = {
  priya: (d, by, P) => { d.r(10, by + 1, 3, 13, P.hair); d.r(12, by - 1, 8, 1, P.hair); d.r(11, by + 3, 1, 9, mix(P.hair, '#ffffff', 0.14)); d.r(14, by, 4, 1, mix(P.hair, '#ffffff', 0.2)); d.p(13, by + 7, '#f0c040'); },
  walt: (d, by, P) => { d.r(12, by, 7, 1, mix(P.hair, '#ffffff', 0.35)); d.r(16, by + 3, 5, 1, '#3a3440'); d.r(12, by + 4, 4, 1, '#3a3440'); d.r(16, by + 4, 1, 2, '#3a3440'); d.r(16, by + 6, 2, 1, '#3a3440'); d.r(17, by + 7, 3, 1, mix(P.hair, '#ffffff', 0.2)); },
  bea: (d, by, P) => { d.r(9, by - 2, 5, 5, P.hair); d.r(10, by - 2, 2, 1, mix(P.hair, '#ffffff', 0.4)); d.r(10, by + 2, 3, 1, mix(P.hair, '#000000', 0.2)); d.r(13, by, 5, 1, mix(P.hair, '#ffffff', 0.3)); d.r(18, by + 2, 2, 2, P.hair); },
  otto: (d, by, P) => { d.r(11, by + 1, 3, 5, P.skin); d.r(12, by - 1, 7, 3, P.skin); d.r(15, by + 2, 4, 1, P.skin); d.r(19, by, 1, 2, P.skin); d.r(20, by + 1, 1, 1, P.skin); d.r(11, by + 2, 1, 5, P.skinD); d.r(14, by, 3, 1, mix(P.skin, '#ffffff', 0.35)); d.r(14, by + 6, 7, 3, P.hair); d.r(12, by + 4, 2, 4, P.hair); d.r(15, by + 9, 5, 1, P.hair); d.r(18, by + 7, 2, 1, '#6a3426'); },
};
// the others: where they sit, which way they face, and their desk (row 1: behind the divider)
const LG_CREW = {
  walt: { x: 292, face: -1, desk: 273, row: 0, look: { skin: '#f0c8a0', skinD: '#c89868', hair: '#c8c8d0', shirt: '#6a9a5a', shirtD: '#4e7a42', tie: '#3a5a34', slacks: '#6a5a4a', slacksD: '#54463a' }, own: LG_OWN.walt },
  priya: { x: 20, face: 1, desk: 37, row: 0, look: { skin: '#b87848', skinD: '#8e5830', hair: '#241822', shirt: '#c84a7a', shirtD: '#9a3460', slacks: '#3a3a4c', slacksD: '#2a2a38' }, own: LG_OWN.priya },
  bea: { x: 121, face: 1, desk: 138, row: 1, look: { skin: '#f8d8b8', skinD: '#d8a880', hair: '#e8b84a', shirt: '#4a8ac8', shirtD: '#346a9e', slacks: '#3a3a4c', slacksD: '#2a2a38' }, own: LG_OWN.bea },
  otto: { x: 247, face: -1, desk: 229, row: 1, look: { skin: '#8a5a3a', skinD: '#6a4228', hair: '#2a1c18', shirt: '#e8903a', shirtD: '#b86c26', slacks: '#4a4a5c', slacksD: '#363646' }, own: LG_OWN.otto },
};
const LG_SEASONS = {
  summer: { sky: ['#4a98e8', '#b8e4fa'], hill: '#7ac06a', tree: ['#3a9a4a', '#62c05a'], roof: '#c87a5a', sun: '#fff4c0', shaft: ['#fff0b0', 0.2], tint: ['#fff0b0', 0.04] },
  autumn: { sky: ['#6a86c0', '#f4d4a0'], hill: '#c0a050', tree: ['#d0601e', '#f09a2e'], roof: '#a8604a', shaft: ['#ffc070', 0.16], tint: ['#f08030', 0.1], bits: 'leaf' },
  winter: { sky: ['#8492ac', '#dce4ee'], hill: '#e6ecf6', tree: ['#76808e', '#ffffff'], roof: '#ffffff', shaft: ['#dfe8ff', 0.07], tint: ['#4a68a8', 0.2], bits: 'snow' },
  spring: { sky: ['#62a8e4', '#d6eefa'], hill: '#98d07a', tree: ['#ec9ac0', '#ffd0e2'], roof: '#b8806a', shaft: ['#fff0e0', 0.13], tint: ['#b0a0b8', 0.12], bits: 'petal' },
  dusk: { sky: ['#2c2050', '#e0705a'], hill: '#3c2a4c', tree: ['#2a1e38', '#3a2a48'], roof: '#2a2040', lit: true, shaft: ['#ff9a70', 0.06], tint: ['#1c1038', 0.46] },
};
const LG_WINDOWS = [14, 82, 252], LG_WW = 54, LG_WY = 54, LG_WH = 44;

/* ---------------- how it runs ---------------- */
/** (The first room is drawn behind the fade in; the rest a piece at a time while it plays, so that nothing ever sticks.) */
function startFall() { letgoArtAll(); samSprites(); G.scene = { id: 'fall', t: 0, waited: 0 }; }
/** Down there: the scene Level 1 has always started with. fell: false when the fall was skipped. */
function startWake(fell) {
  G.scene = { id: 'wake', t: 0, i: -1, lt: 0, bars: 0, fell };
  if (fell) shake(4);
}
/** The part at frame t, and how far into it. */
function letgoPart(t) { let i = LG_SHOTS.length - 1; while (i > 0 && t < LG_SHOTS[i].from) i--; return { i, s: LG_SHOTS[i], t: t - LG_SHOTS[i].from }; }
const letgoNews = (name) => 'ATTENTION' + (name ? ', ' + String(name).toUpperCase() : '') + '. WE ARE LETTING YOU GO.';
/** What is being said: { text, n: letters so far, u: frames since the window came, quiet: frames since the last letter, how, col,
 *  open: 0 to 1 }. waited: how long it has stood there since, waiting for the player. */
function letgoSaid(s, t, waited) {
  const L = (s.say || []).find((q) => t >= q.from && t < q.to); if (!L) return null;
  const text = L.text || letgoNews(G.heroInfo.name), u = t - L.from; let n = 0, k = u - LG_SLIDE;
  while (n < text.length && k > 0) k -= letterTime(L, text[n++]);
  return { text, n, u, quiet: n < text.length || k < 0 ? 0 : k + (s.hold != null && t >= s.hold ? waited == null ? G.scene.waited : waited : 0), how: L.how, col: LG_VOICE[L.how], open: lgEase(Math.min(u, L.to - t) / LG_SLIDE) };
}
/** How the box looks and sounds just now, for drawLoudspeaker. */
const letgoBox = (s, said) => ({ lamp: s.lamp, how: said ? said.how : 'kind', col: said ? said.col : s.lamp, loud: said && said.u > LG_SLIDE ? clamp(1 - said.quiet / 24, 0, 1) : 0 });
/** The same little tune with fewer instruments as the desks empty. It stops when somebody is let go in front of you. */
function letgoSong() {
  const { s, t } = letgoPart(G.scene.t);
  return s.age > 0 && s.say && s.say.length && t >= s.say[0].from - 14 ? null : s.song || null;
}
function updateFall(P) {
  const S = G.scene, later = letgoArtAll().later, was = letgoPart(S.t), L = was.s.say && was.s.say[0], go = P.start || P.jump || P.attack || P.interact || P.right;
  if (P.pause) { Sound.sfx('menuMove'); startWake(false); return; }
  if (was.i > 0) while (later.length) later.shift()(); else if (G.t % 8 === 0 && later.length && S.t > 24) later.shift()();
  if (was.s.id === 'good' && G.t % 5 === 0 && /clap/.test(letgoAct(was.s, was.t, 'bea', 2))) Sound.sfx('clap'); // (it goes on while the game waits)
  if (was.s.hold != null && was.t <= was.s.hold) { // it says its line, and then it is the player's to look round, for as long as they like
    if (was.t === was.s.hold) { S.waited++; if (!go || S.waited < 4) return; Sound.sfx('menuMove'); }
    else if (go && L && was.t > L.from + LG_SLIDE) { S.t = was.s.from + was.s.hold; return; } // (too slow? all of it at once)
  }
  const { i, s, t } = letgoPart(++S.t); if (i !== was.i) S.waited = 0;
  const said = letgoSaid(s, t), D = LG_DROPS, a = t - s.hold; // (a: frames since the player went on)
  if (said) {
    if (said.u === 0) Sound.sfx(said.how === 'kind' ? 'chime' : 'ring');
    if (said.u > LG_SLIDE && !said.quiet && said.u % 6 === 0) Sound.sfx(said.how === 'kind' ? 'murmur' : 'bark');
  }
  if (s.say && s.say.some((q) => q.how !== 'kind' && t === q.from - 14)) Sound.sfx('crackle');
  if (s.cup && t === s.cup[1] + 12) Sound.sfx('pour');
  const w = letgoWalk(s, t), b = letgoWalk(s, t - 1), strode = (now, before) => Math.floor(now / (LG_STEP * 4)) !== Math.floor(before / (LG_STEP * 4));
  if (w && b && (strode(w.far || 0, b.far || 0) || strode(w.gfar || 0, b.gfar || 0))) Sound.sfx('step');
  if (s.id === 'good' && t > LG_HOME && t < samHome() && strode((t - LG_HOME) * LG_WALK, (t - 1 - LG_HOME) * LG_WALK)) Sound.sfx('step');
  if (s.id === 'good' && strode(letgoPriya(t).far, letgoPriya(t - 1).far) && letgoPriya(t).on) Sound.sfx('step');
  if (s.id === 'good' && a > 46 && a % 13 === 0) Sound.sfx('step'); // (all of them)
  if (s.id === 'winter' && a > LG_STEPS.out && a < LG_STEPS.out + LG_STEPS.far / LG_WALK && strode((a - LG_STEPS.out) * LG_WALK, (a - 1 - LG_STEPS.out) * LG_WALK)) Sound.sfx('step');
  if (s.id === 'spring' && a > LG_QUIT.otto + 34 && a % 19 === 0) Sound.sfx('step');
  if (s.id === 'first' && Math.floor(letgoGift(s, t)) === 42) Sound.sfx('clink');
  if (s.id === 'two' && t === LG_CAKE.set) Sound.sfx('clink'); if (s.id === 'two' && t === LG_CAKE.lit) Sound.sfx('fwip');
  if (s.id === 'turn' && t === LG_DRAWN.turn[2]) Sound.sfx('chime');
  if (s.goes === 'priya' && (a === LG_OUT.box || LG_OUT.pack.includes(a - 14))) Sound.sfx('clink');
  if (s.id === 'spring' && LG_BADGE.some((q) => a === q + 12)) Sound.sfx('clink');
  if (s.id === 'turn') for (const q of [D.you, D.sam]) { if (t === q.shake) Sound.sfx('rumble'); if (t === q.open) Sound.sfx('block'); if (t === q.fall) Sound.sfx('meteorFall'); }
  if (s.id === 'fall' && t % 64 === 0) Sound.sfx('gust');
  if (s.id === 'dark' && t === 0) { Sound.sfx('stoneHit'); Sound.sfx('land'); }
  if (s.id === 'dark' && t >= s.len - 1) startWake(true);
}

/** Whoever is on their way out: { who, k: who, once they are on their feet, rise: 0 to 1 out of the chair, x, face, far: px walked,
 *  on: walking, bend, box: { x, y }, packed; guard: where security is, gface, gfar, gon, halt and hold: 0 to 1; seen: where to look }. */
function letgoWalk(s, at) {
  const t = at - s.hold;
  if (s.goes === 'priya' && t >= LG_OUT.up) {
    const O = LG_OUT, x0 = LG_CREW.priya.x + 3, near = (O.stop - x0) / LG_WALK, u = t - O.go, wait = u > near && u < near + O.wait;
    const far = Math.max(0, u <= near ? u : wait ? near : u - O.wait) * LG_WALK, x = x0 + far, put = lgSnap((t - O.box) / 12), lift = lgSnap((t - O.lift) / 14);
    return { who: 'priya', k: t >= O.stand ? 'priya' : null, rise: (t - O.up) / (O.stand - O.up), x, face: u > near + 3 && u < near + O.wait - 8 ? -1 : 1, far, on: u > 0 && !wait, bend: lgSnap((t - O.bend) / 12) * (1 - lgSnap((t - O.box) / 12)), arms: t >= O.lift,
      box: t >= O.box ? { x: x + 7 - lift * 4, y: LG_F - 8 - put * 10 + lift * 3 - Math.sin(lift * Math.PI) * 3 } : null, packed: O.pack.filter((q) => t >= q).length, seen: x };
  }
  if (s.goes === 'walt' && t >= LG_GUARD.in) {
    const O = LG_GUARD, x0 = LG_CREW.walt.x - 3, came = Math.min((t - O.in) * LG_WALK, W + 14 - O.at), far = Math.max(0, t - O.go) * LG_WALK, out = t >= O.turn - 8;
    return { who: 'walt', k: t >= O.stand ? 'walt' : null, rise: clamp((t - O.up) / (O.stand - O.up), 0, 1), x: x0 + far, face: t >= O.turn ? 1 : -1, far, on: far > 0,
      guard: out ? O.at + far : W + 14 - came, gface: out ? 1 : -1, gfar: out ? far : came, gon: out ? far > 0 : came < W + 14 - O.at, halt: lgSnap((t - O.halt) / 10) * (1 - lgSnap((t - O.turn + 16) / 10)), hold: lgSnap((t - O.turn - 4) / 12), seen: t >= O.up ? x0 + far : W + 14 - came };
  }
  return null;
}
/** Everybody off to the cake, and Otto and Bea the day they are told: { rise, up: on their feet, x, y, face, far, on, back: still behind
 *  the divider }, or null while they sit. The back row comes round the end of it. */
function letgoExit(s, t, k) {
  const from = (s.id === 'good' ? LG_PARTY : s.id === 'spring' ? LG_QUIT : {})[k], u = t - s.hold - from; if (!(u > 0)) return null;
  const m = letgoSeat(k), far = Math.max(0, u - 34) * (s.id === 'good' ? LG_GLAD : LG_WALK), x = m.x + m.face * 3 + far, edge = { bea: 168, otto: 264 }[k];
  return { rise: Math.min(1, u / 24), up: u >= 24, x, y: edge ? Math.round(lerp(LG_BACK, LG_F, lgEase((x - edge + 10) / 24))) : LG_F, face: m.face > 0 || u > 30 ? 1 : -1, far, on: far > 0, back: !!edge && x < edge + 4 };
}
/** Priya, the first morning: she waters the big plant, and goes back to her desk. sit: frames since she got there. */
function letgoPriya(t) { const far = Math.max(0, t - LG_CAN.go) * LG_WALK, all = LG_CAN.x - LG_CREW.priya.x - 3; return { x: LG_CAN.x - Math.min(far, all), far, on: far > 0 && far < all, sit: t - LG_CAN.go - all / LG_WALK }; }
/** Frames since Priya stopped at your desk with her plant for you (999: years ago). */
const letgoGift = (s, t) => (s.age > 1 ? 999 : s.id === 'first' ? t - s.hold - LG_OUT.go - (LG_OUT.stop - LG_CREW.priya.x - 3) / LG_WALK : -1); // (she has stopped, and turned to you)
/** The paper ball Otto and Bea throw to each other over the wall, until there is something else to listen to: { x, y, up: whose arm }. */
function letgoBall(s, t) {
  const B = LG_BALL, a = t - s.hold, w = G.scene.waited; let u = -1;
  if (s.id === 'good') u = t < s.say[0].from ? t - 14 : a >= 0 ? w + a - 210 : -1; else if (s.id === 'first') u = t < s.say[0].from ? t - 6 + B.every : -1;
  if (u < 0) return null;
  const n = Math.floor(u / B.every), v = u - n * B.every, from = n % 2 ? 'otto' : 'bea', to = n % 2 ? 'bea' : 'otto', at = (k, r) => LG_CREW[k].x + LG_CREW[k].face * r - 1, f = (v - B.up) / B.fly;
  if (s.id === 'good' && a > 0 && n * B.every + B.up > w - 210) return null; // (not thrown yet, and now there is cake)
  if (f < 0) return v < B.up - 4 ? { x: at(from, -8), y: LG_BACK - 19, arm: { [from]: 'wind' } } : { x: at(from, 6), y: LG_BACK - 16, arm: { [from]: 'throw' } };
  if (f <= 1 || a > 0) return { x: Math.round(lerp(at(from, 7), at(to, 5), Math.min(1, f))), y: LG_BACK - 17 - Math.round(50 * f * (1 - f)), arm: { [from]: f < 0.12 ? 'throw' : f < 0.36 ? 'after' : 'rest', [to]: f > 0.7 ? 'up' : f > 0.58 ? 'half' : 'rest' } }; // (nobody there to catch it? down behind the wall)
  return v < B.up + B.fly + 12 ? { x: at(to, 5), y: LG_BACK - 18, arm: { [to]: 'up' } } : null;
}
/** What has somebody's attention, late frames ago: 'up' (the box), somebody's x, 'low' (it is them), 'still', or null: their work. */
function letgoHeed(s, t, k, late) {
  let u = t - late, w = 0; const H = s.hold, S = G.scene, one = s.id === 'spring', me = s.goes === k || (one && (k === 'bea' || k === 'otto'));
  if (H != null && t >= H) { const left = late - (t - H); if (left <= 0) w = S.waited; else if (left <= S.waited) { u = H; w = S.waited - left; } else u = H - (left - S.waited); } // (back through the wait)
  const out = letgoWalk(s, u), q = letgoSaid(s, u, w);
  if (out) return me ? 'still' : out.seen;
  if (s.id === 'turn') return u > 26 ? 'up' : null;
  if (q ? q.u <= 8 : !(H != null && u >= H)) return null;
  if (q && q.quiet < 70) return 'up';
  return me ? 'low' : s.goes ? LG_CREW[s.goes].x : one ? 'still' : null; // (then everybody looks at whoever it was)
}
/** What somebody in their chair does without being told to (seatedArt's pose), or null. One thing at a time in each part, and less of it
 *  every year (user 2026-12-26: "there should be some sort of interactions between the characters too"). */
function letgoAct(s, t, k, beat) {
  const a = t - s.hold, q = letgoSaid(s, t), quiet = q ? q.quiet : 0, late = LG_LAG[k], flip = (n) => Math.floor((G.t + beat * 5) / n) % 2, waving = (v, len) => '+' + (Math.min(v, len - v) < 6 ? 'half' : 'wave' + (Math.floor(v / 11) % 2)), B = letgoBall(s, t), back = k === 'bea' || k === 'otto';
  if (B && back) return 'look+' + (B.arm[k] || 'rest');
  if (s.id === 'good') { // a hand up to Sam for the coffee; and then it is Walt's birthday
    const c = quiet - 18 - late; if (k === 'you' && t > LG_THANKS[0] && t < LG_THANKS[1]) return Math.min(t - LG_THANKS[0], LG_THANKS[1] - t) < 6 ? '+half' : '+up';
    if (c > 0 && c < 150 || a > 0) return c < 6 && a <= 0 ? 'blink' : k === 'walt' ? (c < 150 ? waving(c - 6, 144) : waving(a + 6, 999)) : (k === 'sam' || k === 'otto' ? 'turn' : '') + '+clap' + flip(8);
  }
  if (s.id === 'first' && k === 'you') { // Priya's plant, and a wave
    const u = letgoGift(s, t), on = u - LG_OUT.wait; if (u > 0 && on < -16) return '+rest';
    if (on >= -16 && on < 90) return waving(on + 16, 106);
  }
  if (s.id === 'winter' && a > LG_GUARD.halt + 14 + late && k !== 'walt') return 'low+type' + flip(12); // (Sam was told to stay where he is. Eyes down)
  if (s.id === 'spring' && k === 'you' && (a >= 0 || q && q.u > 8)) return 'low+type' + flip(12); // (and now nobody looks up)
  if (s.id === 'spring' && back && (a > 0 || quiet > 24)) { // the two of them look at each other, not at the box
    const m = (quiet - 24) % 260, on = k === 'bea' ? 36 : 80; return a > 0 ? 'low+rest' : m > on && m < on + 66 ? waving(m - on, 66) : '+rest';
  }
  if (s.id === 'two' && t > LG_CAKE.turn) return t < LG_CAKE.set ? '+rest' : (t < s.hold ? t - LG_CAKE.set : G.scene.waited + 60) % 300 < 130 ? 'low+rest' : '+rest';
  return null;
}
/** How somebody in their chair sits at frame t. Nobody turns their head at the very same time, and they blink as they turn it. */
const LG_LAG = { priya: 2, bea: 9, otto: 19, walt: 14, you: 6, sam: 12 };
function letgoPose(s, t, k, beat) {
  const m = letgoSeat(k), behind = (h) => typeof h === 'number' && Math.sign(h - m.x) !== m.face, act = letgoAct(s, t, k, beat); if (act) return act;
  const h = letgoHeed(s, t, k, LG_LAG[k]);
  if (behind(h) !== behind(letgoHeed(s, t, k, LG_LAG[k] + 6))) return 'blink';
  if (behind(h)) return 'turn';
  if (h === 'up') return 'look'; if (h === 'low') return 'low';
  return (G.t + beat * 61) % 230 < 6 ? 'blink' : h != null ? 'type0' : 'type' + (Math.floor((G.t + beat * 13) / (11 + beat)) % 2);
}
/** Your floor opens, and Sam goes for your hand: [from (frames since it opened), px he has stepped back, lean, near hand, far hand], each held
 *  till the next. He starts back from it, throws himself forward too far, and stays like that with his arms out over the hole; then they drop. */
const LG_GRAB = [[4, 3, 0, [5, -13], [7, -13]], [21, -3, 1, [9, -9], [11, -10]], [26, -9, 1.5, [16, -9], [16, -12]], [32, -7, 1.5, [16, -8], [16, -11]], [80, -6, 1.5, [9, -4], [11, -5]], [86, -5, 1, [2, -4], [4, -4]], [116, -2, 0.5, [1, -5], [3, -5]]];
const LG_GRABBED = 122; // and he is up again
const samHome = () => LG_HOME + Math.round((LG_SAM - LG_POUR) / LG_WALK);

/* ---------------- the art ---------------- */
let letgoArt = null;
HERO_CLASS_POSES.bare.desk = { by: 0, lb: [0, 0], lf: [0, 0], ab: 'fwd', af: 'fwd', w: 'rest' }; HERO_CLASS_POSES.bare.deskBlink = Object.assign({}, HERO_CLASS_POSES.bare.desk, { blink: true });
/* ---- arms. Everybody's are the same length, with an elbow: an upper arm and a forearm that together reach from the shoulder to the hip,
 * and no further (user 2026-12-26: "the arms are so strangely animated": they were one straight piece that stretched to whatever it was
 * after; then "sam's arms are still weirdly long": they came to the knee, a third longer than an arm that hangs). What is out of reach is out of reach: the body leans, or walks over. They are drawn onto the body before its outline, so they
 * belong to it. ---- */
const LG_ARM = [3.4, 3.6];
/** From the shoulder to as near the hand's target as the arm goes: the elbow, always the lower way round, and the hand. */
function armTo(sx, sy, tx, ty) {
  const [U, L] = LG_ARM, far = Math.hypot(tx - sx, ty - sy) || 0.01, D = clamp(far, 1.5, U + L - 0.2), dx = (tx - sx) * D / far, dy = (ty - sy) * D / far, a = Math.acos(clamp((U * U + D * D - L * L) / (2 * U * D), -1, 1)), b = Math.atan2(dy, dx) + (dx >= 0 ? a : -a);
  return { ex: sx + Math.cos(b) * U, ey: sy + Math.sin(b) * U, hx: sx + dx, hy: sy + dy };
}
function drawBent(d, sx, sy, q, col, edge, skin, skinD) {
  const seg = (x0, y0, x1, y1, c, dy) => { const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1)); for (let i = 0; i <= n; i++) d.r(Math.round(lerp(x0, x1, i / n)), Math.round(lerp(y0, y1, i / n)) + dy, 2, 2, c); };
  seg(sx, sy, q.ex, q.ey, edge, 1); seg(q.ex, q.ey, q.hx, q.hy, edge, 1); seg(sx, sy, q.ex, q.ey, col, 0); seg(q.ex, q.ey, q.hx, q.hy, col, 0);
  const x = Math.round(q.hx), y = Math.round(q.hy); d.r(x, y - 1, 3, 3, skin); d.r(x, y + 1, 3, 1, skinD);
}
/** Where the hands are for what people do at a desk: the near one, and the far one. From between the feet, x forward, y up is less. */
const LG_HANDS = { type0: [[6, -10], [7, -11]], type1: [[6, -9], [7, -12]], rest: [[3, -7], null], none: [null, null], clap0: [[4, -9], [6, -14]], clap1: [[5, -11], [6, -13]], half: [[3, -7], [8, -12]], up: [[3, -7], [8, -18]], wave0: [[3, -7], [6, -20]], wave1: [[3, -7], [9, -17]], wind: [[-7, -17], null], throw: [[9, -15], null], after: [[6, -10], null] };
/** Somebody at a desk, their feet at 20, 42 in a 48 px square, facing right, without the chair. pose: the head, +, the arms (LG_HANDS).
 *  Heads: look (up at the box), low (it was them), blink, turn (looking behind them), or as they are. Or all of it: rise0, rise1 (on the
 *  way up), gasp, drop. */
function seatedArt(P, pose, own) {
  const kept = Object.assign({}, OFFICE_PAL), look = heroLook, top = makeCanvas(32, 32), head = makeCanvas(32, 32), h = ctx2d(head), e = painter(h), c = makeCanvas(48, 48), q = ctx2d(c), d = painter(q), O = OFFICE_PAL, shoe = '#1e1a20';
  const [face, arms] = pose.includes('+') ? pose.split('+') : /^type/.test(pose) ? ['', pose] : [pose, /^rise|drop/.test(pose) ? 'none' : 'type0'];
  Object.assign(O, { tie: P.shirt, tieL: P.shirt, slacksDD: P.slacksD }, P); heroLook = 'office';
  drawHeroFrame(ctx2d(top), 'bare', face === 'blink' ? 'deskBlink' : 'desk', 0);
  h.drawImage(top, 0, 0, 32, 17, 0, 0, 32, 17); // the head, and what the eyes are doing (at 18 and 19, 12)
  if (face === 'look') { e.r(18, 12, 2, 2, O.skin); e.r(18, 11, 1, 2, '#ffffff'); e.r(19, 11, 1, 2, '#1a1020'); }
  if (face === 'low') e.r(18, 12, 2, 1, O.skinD);
  if (face === 'gasp' || face === 'drop') { e.r(17, 11, 3, 3, '#ffffff'); e.r(19, 12, 1, 2, '#1a1020'); e.r(17, 15, 3, 2, '#5a2020'); }
  if (own) own(e, 8, O);
  const [bx, by, nx, ny] = { rise0: [2, 1, 2, 1], rise1: [3, -1, 1, 0], look: [0, 0, -1, 0], low: [0, 0, 1, 1] }[face] || [0, 0, 0, 0], sx = bx - 3, sy = by - 12; // the body out of the chair, and the head ahead of that; the near shoulder
  const [near, far] = LG_HANDS[arms] || arms.split('/').map((v) => v ? v.split(',').map(Number) : null);
  q.translate(20, 42);
  if (far) drawBent(d, sx + 4, sy, armTo(sx + 4, sy, far[0], far[1]), O.shirtD, mix(O.shirtD, '#140c1c', 0.25), O.skinD, mix(O.skinD, '#140c1c', 0.2));
  if (face === 'rise1') { d.r(0, -8, 6, 4, O.slacks); d.r(2, -6, 4, 5, O.slacks); d.r(2, -6, 1, 5, O.slacksD); d.r(2, -2, 6, 2, shoe); }
  else { d.r(-4, -7, 9, 3, O.slacks); d.r(-4, -5, 9, 1, O.slacksD); d.r(3, -5, 3, 3, O.slacks); d.r(3, -5, 1, 3, O.slacksD); d.r(3, -2, 5, 2, shoe); d.r(4, -2, 3, 1, '#3a3440'); }
  q.drawImage(top, 0, 17, 32, 7, bx - 17, by - 13, 32, 7);
  if (face === 'rise0' || face === 'rise1') drawBent(d, sx, sy, armTo(sx, sy, sx + 7, sy + 5), O.shirt, O.shirtD, O.skin, O.skinD); // (a hand on the desk to get up by)
  if (face === 'turn') { q.save(); q.translate(bx + 15, by - 30); q.scale(-1, 1); q.drawImage(head, 0, 0); q.restore(); } else q.drawImage(head, bx + nx - 17, by + ny - 30);
  if (face === 'drop') { drawBent(d, -5, -12, armTo(-5, -12, -9, -20), O.shirtD, mix(O.shirtD, '#140c1c', 0.25), O.skinD, O.skinD); drawBent(d, 2, -12, armTo(2, -12, 9, -18), O.shirt, O.shirtD, O.skin, O.skinD); } // both arms up, clear of the face
  if (near) drawBent(d, sx, sy, armTo(sx, sy, near[0], near[1]), O.shirt, O.shirtD, O.skin, O.skinD);
  q.setTransform(1, 0, 0, 1, 0, 0); outlineCanvas(c, '#140c1c');
  for (const k of Object.keys(O)) delete O[k]; Object.assign(O, kept); heroLook = look;
  return c;
}
HERO_CLASS_POSES.bare.desk.ab = HERO_CLASS_POSES.bare.desk.af = HERO_CLASS_POSES.bare.deskBlink.ab = HERO_CLASS_POSES.bare.deskBlink.af = 'none';
/** Somebody on their feet doing something with their hands. near, far: where to (from between the feet, as LG_HANDS), or null for an arm
 *  that hangs; lean: 0 to 2, bent from the waist, and it takes the shoulder along; pose: the legs (idle0, stroll3). Drawn once for each
 *  position. Returns where the near hand has got to, to put something in it. */
function drawPerson(g, k, x, y, face, o) {
  const A = letgoArtAll(), all = A.people || (A.people = {}), lean = Math.round((o.lean || 0) * 2) / 2, at = (v) => (v ? [Math.round(v[0]), Math.round(v[1])] : null), near = at(o.near), far = at(o.far), pose = o.pose || 'idle0', key = [k, pose, lean, near, far, o.bow ? 1 : 0].join('|');
  const S = (sx) => [sx + Math.round(4 * 0.42 * lean), -13 + (HERO_CLASS_POSES.bare[pose] || HERO_POSES[pose]).by + Math.round(lean)], sn = S(-2), nq = near && armTo(sn[0], sn[1], near[0], near[1]);
  if (!all[key]) {
    const kept = Object.assign({}, OFFICE_PAL), look = heroLook, W0 = k === 'sam' ? [SAM_PAL, samOwn] : LG_WALKERS[k], P = Object.assign({}, W0[0], LG_CREW[k] && LG_CREW[k].look), O = OFFICE_PAL, n = 64, b = makeCanvas(32, 32), c = makeCanvas(n, n), q = ctx2d(c), d = painter(q), src = HERO_CLASS_POSES.bare[pose] || HERO_POSES[pose];
    Object.assign(O, P); heroLook = 'office';
    HERO_CLASS_POSES.bare.busy = Object.assign({ near: [1, 2, 0, 0], far: [-1, -3, 0, 0] }, src, { pump: null, ab: far ? 'none' : near ? 'down' : src.ab, af: near ? 'none' : src.af, tilt: 0 });
    drawHeroFrame(ctx2d(b), 'bare', 'busy', 0); if (W0[1]) W0[1](painter(ctx2d(b)), 8 + (src.by || 0), O);
    q.translate(32, 54);
    if (far) { const s = S(1); drawBent(d, s[0], s[1], armTo(s[0], s[1], far[0], far[1]), O.shirtD, mix(O.shirtD, '#140c1c', 0.25), O.skinD, mix(O.skinD, '#140c1c', 0.2)); }
    for (let r = 0; r < 32; r++) { const up = r < 22 ? 22 - r : 0; q.drawImage(b, 0, r, 32, 1, -16 + Math.round(up * 0.42 * lean), r - 31 + (up ? Math.round(lean * Math.min(1, up / 5)) : 0), 32, 1); }
    if (nq) drawBent(d, sn[0], sn[1], nq, O.shirt, O.shirtD, O.skin, O.skinD);
    q.setTransform(1, 0, 0, 1, 0, 0); outlineCanvas(c, '#140c1c'); for (const j of Object.keys(O)) delete O[j]; Object.assign(O, kept); heroLook = look; all[key] = [c, flipCanvas(c)];
  }
  g.drawImage(all[key][face > 0 ? 0 : 1], Math.round(x) - 32, Math.round(y) - 54);
  return nq ? [Math.round(x) + face * (Math.round(nq.hx) + 1) - (face > 0 ? 0 : 1), Math.round(y) + Math.round(nq.hy)] : null;
}
/** A hand on its way from one place to another (lgSnap). */
const handOn = (a, b, u) => { const e = lgSnap(u); return [lerp(a[0], b[0], e), lerp(a[1], b[1], e)]; }, HAND_DOWN = [0, -6];
/** Somebody on their feet, right and left: drawn the first time it is wanted. */
const LG_WALKERS = { you: [{}, null], priya: [{ tie: '#c84a7a', tieL: '#c84a7a', slacksDD: '#1e1e2a' }, LG_OWN.priya], walt: [{ tieL: '#4a6a44', slacksDD: '#3e342a' }, LG_OWN.walt], bea: [{ tie: '#4a8ac8', tieL: '#4a8ac8', slacksDD: '#1e1e2a' }, LG_OWN.bea], otto: [{ tie: '#e8903a', tieL: '#e8903a', slacksDD: '#262632' }, LG_OWN.otto],
  guard: [{ skin: '#d8a878', skinD: '#b08458', hair: '#1e2434', shirt: '#33456e', shirtD: '#24324f', tie: '#141a2a', tieL: '#141a2a', slacks: '#1e2434', slacksD: '#161a28', slacksDD: '#0e111a' }, (d, by) => { d.r(11, by - 2, 11, 4, '#1a2236'); d.r(12, by - 3, 9, 1, '#2a3656'); d.r(18, by + 2, 6, 1, '#0c101c'); d.r(16, by, 2, 1, '#f0c040'); d.p(18, by + 12, '#f0c040'); }] };
HERO_CLASS_POSES.bare.bow = Object.assign({}, HERO_POSES.idle0, { sink: 1, blink: true });
function walkArt(k, name) {
  const A = letgoArtAll(), set = k === 'sam' ? samSprites() : A.walk[k] || (A.walk[k] = {});
  if (!set[name]) Object.assign(set, k === 'sam' ? samWorker([name]) : officeWorker(Object.assign({}, LG_WALKERS[k][0], LG_CREW[k] && LG_CREW[k].look), [name], LG_WALKERS[k][1]));
  return set[name];
}
/** A picture turned to each of twelve angles, pixel by pixel, so it keeps hard edges. */
function turned(src) {
  const n = src.width, m = (n - 1) / 2, from = ctx2d(src).getImageData(0, 0, n, n).data;
  return Array.from({ length: 12 }, (_, k) => {
    const c = makeCanvas(n, n), q = ctx2d(c), im = q.createImageData(n, n), co = Math.cos(k * Math.PI / 6), si = Math.sin(k * Math.PI / 6);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const sx = Math.round((x - m) * co + (y - m) * si + m), sy = Math.round((y - m) * co - (x - m) * si + m);
      if (sx < 0 || sy < 0 || sx >= n || sy >= n) continue;
      const a = (sy * n + sx) * 4, b = (y * n + x) * 4;
      for (let i = 0; i < 4; i++) im.data[b + i] = from[a + i];
    }
    q.putImageData(im, 0, 0);
    return c;
  });
}
function boxed(n, draw) { const c = makeCanvas(n, n); draw(ctx2d(c)); return c; }
function letgoArtAll() {
  if (letgoArt) return letgoArt;
  const A = letgoArt = { rooms: {}, crew: {}, walk: {}, shapes: {} }, idles = WALK_NAMES.slice(0, 4), CREW = Object.keys(LG_CREW);
  const sheet = (P, face, own) => { const o = {}; return (p) => { if (!o[p]) { const c = seatedArt(P, p, own); o[p] = face < 0 ? flipCanvas(c) : c; } return o[p]; }; }; // (each drawn the first time)
  A.crew.you = sheet(Object.assign({}, OFFICE_PAL), 1);
  A.crew.sam = sheet(Object.assign({}, OFFICE_PAL, SAM_PAL), -1, samOwn);
  for (const k of CREW) A.crew[k] = sheet(LG_CREW[k].look, LG_CREW[k].face, LG_CREW[k].own);
  for (const k of Object.keys(A.crew)) for (const p of ['type0', 'type1', 'blink', 'look', 'low', 'turn']) A.crew[k](p);
  A.flask = turned(boxed(24, (q) => drawThermos(painter(q), 8, 6, true)));
  A.rooms.summer = letgoRoom(LG_SHOTS[0]);
  const walks = (k, names) => names.filter((_, i) => i % 2 === 0).map((_, i) => () => names.slice(i * 2, i * 2 + 2).forEach((n) => walkArt(k, n)));
  A.later = [ // the rest a piece at a time while the first part plays, in the order it is wanted
    ...walks('priya', STROLL_NAMES), ...walks('sam', STROLL_NAMES.concat('bow', 'fall')),
    ...['walt', 'otto', 'bea', 'you'].flatMap((k) => walks(k, STROLL_NAMES.concat('idle0'))),
    ...LG_SHOTS.filter((s) => s.season && s.id !== 'good' && s.id !== 'turn').map((s) => () => { A.rooms[s.season] = letgoRoom(s); }),
    ...walks('priya', idles.concat(CARRY_NAMES)), ...walks('guard', idles.concat(STROLL_NAMES)), ...walks('walt', idles),
    ...FALL_PAST.map((b) => () => buildLayers(b)),
    () => { A.shapes = fallShapes(); },
    () => { A.desk = turned(boxed(48, (q) => { drawYourDesk(q, 4, 34, {}); outlineCanvas(q.canvas, '#140c1c'); })); },
    () => { A.chair = turned(boxed(24, (q) => { drawDeco(q, { type: 'officeChair', v: 0 }, 12, 19); outlineCanvas(q.canvas, '#140c1c'); })); A.pot = turned(boxed(16, (q) => { drawTinyPlant(painter(q), 7, 11); outlineCanvas(q.canvas, '#140c1c'); })); },
    () => {
      const look = heroLook; heroLook = 'office';
      A.hero = turned(boxed(HERO_FRAME, (q) => { q.translate(HERO_PAD, HERO_PAD); drawHeroFrame(q, 'bare', 'fall', 0); q.setTransform(1, 0, 0, 1, 0, 0); outlineCanvas(q.canvas, '#140c1c'); }));
      heroLook = look;
    },
  ];
  A.seat = boxed(48, (q) => { const d = painter(q); q.translate(20, 42); d.r(-8, -14, 2, 10, '#4a4658'); d.r(-8, -5, 11, 2, '#5a566a'); d.r(-3, -3, 2, 2, '#3a3648'); d.r(-7, -1, 10, 1, '#3a3648'); q.setTransform(1, 0, 0, 1, 0, 0); outlineCanvas(q.canvas, '#140c1c'); });
  A.seatL = flipCanvas(A.seat);
  A.mix = makeCanvas(W, H);
  return A;
}
/** What the windows look out on, one wide picture behind all four. */
function letgoView(V) {
  const c = ditherGradient(W, LG_WH, [[0, V.sky[0]], [0.75, V.sky[1]], [1, V.sky[1]]]), q = ctx2d(c), d = painter(q), rng = makeRng(77);
  if (V.sun) { d.disk(112, 13, 7, mix(V.sun, V.sky[0], 0.5)); d.disk(112, 13, 5, V.sun); }
  if (V.lit) { d.disk(206, 33, 9, '#ffb070'); d.disk(206, 33, 7, '#ffd890'); }
  if (!V.lit) for (const [x, y] of [[30, 9], [196, 7], [268, 14]]) { d.r(x, y, 20, 3, '#ffffff'); d.r(x + 4, y - 2, 10, 2, '#ffffff'); }
  for (let x = 0; x < W; x++) { const h = 10 + Math.round(3 * Math.sin(x / 23) + 2 * Math.sin(x / 9 + 1)); d.r(x, LG_WH - h - 6, 1, h + 6, mix(V.hill, V.sky[1], 0.4)); d.r(x, LG_WH - h + 1, 1, h, V.hill); }
  for (let x = 4; x < W; x += rng.int(15, 26)) { // the town a long way down
    const w = rng.int(7, 11), h = rng.int(5, 12), y = LG_WH - h; d.r(x, y, w, h, V.lit ? '#241a36' : mix('#d8c8b0', V.sky[1], 0.15)); d.r(x - 1, y - 1, w + 2, 2, V.roof);
    for (let k = 0; k < 2; k++) d.r(x + 2 + k * 3, y + 3, 1, 2, V.lit ? (rng.chance(0.6) ? '#ffd070' : '#3a2a48') : '#7a8494');
  }
  for (let x = 0; x < W; x += rng.int(12, 20)) { const r = rng.int(3, 4), y = LG_WH - 3; d.r(x, y, 1, 4, '#5a4030'); d.disk(x, y - r + 1, r, V.tree[0]); d.disk(x - 1, y - r, r - 1, V.tree[1]); }
  return c;
}
/** The room as it is that year, but for whoever and whatever moves in it. */
function letgoRoom(s) {
  const V = LG_SEASONS[s.season], c = makeCanvas(W, H), q = ctx2d(c), d = painter(q), F = LG_F, a = s.age;
  const wall = mix('#d4c6ac', '#a89c8e', a * 0.13), low = mix('#bcac90', '#8a7e74', a * 0.13);
  d.r(0, 0, W, F, wall); d.r(0, 0, W, 18, mix('#ece4d2', '#a8a094', a * 0.13)); d.r(0, 18, W, 1, '#a8977c'); d.r(0, F - 28, W, 28, low); d.r(0, F - 29, W, 1, mix('#efe6d2', '#a89c8e', a * 0.13)); d.r(0, F - 3, W, 3, mix('#8a7860', '#5a5048', a * 0.12));
  for (let x = 0; x < W; x += 40) d.r(x + 19, 0, 1, 18, '#cfc4ac'); // ceiling tiles
  if (a >= 3) { d.r(100, 4, 38, 14, '#2a2430'); d.r(112, 14, 1, 6, '#6a6070'); } if (a >= 4) { d.r(220, 4, 38, 14, '#2a2430'); } // some have come down
  const view = letgoView(V);
  for (const x of LG_WINDOWS) {
    d.r(x - 3, LG_WY - 3, LG_WW + 6, LG_WH + 6, '#7c6a54'); d.r(x - 3, LG_WY - 3, LG_WW + 6, 1, '#a89478');
    q.drawImage(view, x, 0, LG_WW, LG_WH, x, LG_WY, LG_WW, LG_WH);
    d.r(x + (LG_WW >> 1) - 1, LG_WY, 2, LG_WH, '#7c6a54'); d.r(x - 5, LG_WY + LG_WH + 3, LG_WW + 10, 3, '#eae0ca'); d.r(x - 5, LG_WY + LG_WH + 6, LG_WW + 10, 1, '#8a7860');
    if (s.season === 'winter') { d.r(x, LG_WY + LG_WH - 3, LG_WW, 3, '#ffffff'); d.r(x, LG_WY + LG_WH - 5, 9, 2, '#ffffff'); d.r(x + LG_WW - 12, LG_WY + LG_WH - 5, 12, 2, '#ffffff'); }
    q.globalAlpha = V.shaft[1]; for (let y = 0; y < F - 105; y++) d.r(x - 4 - (y >> 1), 105 + y, LG_WW, 1, V.shaft[0]); q.globalAlpha = 1; // the light it lets in
  }
  // a poster, straight and then not; a cobweb; damp
  const px = 71, py = 60, tilt = a >= 3 ? 2 : a >= 2 ? 1 : 0;
  d.r(px, py + tilt, 9, 13, '#3a6a9a'); d.r(px + 1, py + 1 + tilt, 7, 6, a >= 4 ? '#8a9aa8' : '#f0d060'); d.r(px + 1, py + 9 + tilt, 7, 1, '#e8f0f8'); d.r(px + 2, py + 11 + tilt, 5, 1, '#e8f0f8');
  if (a >= 4) { q.globalAlpha = 0.5; for (let k = 0; k < 5; k++) { d.line(0, 19 + k * 5, 26 - k * 5, 19, '#e8e4f0'); d.line(319, 19 + k * 4, 298 + k * 4, 19, '#e8e4f0'); } d.line(0, 19, 14, 32, '#e8e4f0'); q.globalAlpha = 1; }
  if (a >= 3) { q.globalAlpha = 0.16; d.ellipse(150, 26, 13, 6, '#5a4a30'); d.ellipse(152, 25, 8, 4, '#5a4a30'); q.globalAlpha = 1; }
  // the plant by the window: green, then not
  const alive = a < 2; d.r(168, F - 8, 11, 8, '#a8643a'); d.r(167, F - 9, 13, 2, '#c8844a');
  if (a < 4) for (const [x, y, r] of [[173, F - 17, 6], [168, F - 13, 4], [179, F - 14, 4], [174, F - 24, 4]]) { d.disk(x, y, alive ? r : r - a + 1, a < 1 ? '#2e7a3e' : a < 2 ? '#4a7a36' : '#8a7a3a'); if (alive) d.disk(x - 1, y - 1, r - 2, a < 1 ? '#4aa858' : '#6a9a48'); }
  else { d.r(173, F - 18, 1, 9, '#6a4a2a'); d.r(170, F - 15, 3, 1, '#6a4a2a'); d.r(174, F - 17, 3, 1, '#7a5a3a'); }
  // carpet and slab, and nothing under it
  d.r(0, F, W, 2, '#8a9ab4'); d.r(0, F + 2, W, 2, '#5e6c86'); d.r(0, F + 4, W, LG_SLAB - 4, '#4a4658'); d.r(0, F + LG_SLAB - 1, W, 1, '#2a2636'); d.r(0, F + LG_SLAB, W, H, '#0c0812');
  return c;
}
/** An ordinary desk. on: its screen; own: what is on it: a mug, a plant, a badge that somebody has left. */
function drawCrewDesk(g, x, y, face, on, seed, own) {
  const d = painter(g), m = face > 0 ? x + 1 : x - 1, lit = on, O = '#140c1c';
  d.r(x - 13, y - 9, 27, 4, O); d.r(x - 12, y - 8, 25, 2, '#8a6a4a'); d.r(x - 12, y - 8, 25, 1, '#b48e64'); d.r(x - 11, y - 6, 2, 6, '#5a4430'); d.r(x + 10, y - 6, 2, 6, '#5a4430'); d.r(x + (face > 0 ? 4 : -9), y - 6, 6, 5, '#6e5238'); d.r(x + (face > 0 ? 6 : -7), y - 4, 2, 1, '#c8a878');
  d.r(m - 6, y - 19, 12, 10, O); d.r(m - 5, y - 18, 10, 8, '#b8b09a'); d.r(m - 5, y - 18, 10, 1, '#dcd4bc'); d.r(m - 4, y - 16, 8, 5, lit ? '#3ad0a8' : '#1a2428'); d.r(m - 2, y - 10, 4, 1, '#8a8470');
  if (lit) { d.r(m - 3, y - 15, 5, 1, '#c8fff0'); d.r(m - 3, y - 13, 3, 1, '#c8fff0'); }
  const c = m + face * 9, h = own || { mug: true };
  if (h.mug) d.r(c - 1, y - 11, 3, 3, LG_MUGS[seed % 4]);
  if (h.plant) drawTinyPlant(d, m - face * 9, y - 8);
  if (h.badge) { d.r(c - 5, y - 12, 6, 5, O); d.r(c - 4, y - 11, 4, 3, '#f4f0e4'); d.r(c - 4, y - 11, 1, 2, '#5a8ac8'); d.r(c, y - 10, 3, 1, '#c83a4a'); }
}
const LG_MUGS = ['#e8e4dc', '#e86a5a', '#6ab0d8', '#f0c050'];
function drawTinyPlant(d, x, y) { d.r(x - 1, y - 3, 3, 3, '#a8643a'); d.r(x - 1, y - 6, 2, 3, '#4aa858'); d.r(x + 1, y - 5, 1, 2, '#2e7a3e'); d.p(x, y - 7, '#4aa858'); }
/** Yours, from x to the right: the screen with whatever stands on it, and a mug. own: { mug: how far along, or null, plant }. */
function drawMug(d, x, y) { d.r(x, y, 5, 4, '#140c1c'); d.r(x + 1, y, 3, 4, '#f4f0e8'); d.r(x + 4, y + 1, 1, 2, '#f4f0e8'); }
function drawYourDesk(g, x, y, own) {
  const d = painter(g), O = '#140c1c', mug = own.mug === undefined ? LG_CUP : own.mug;
  d.r(x - 1, y - 9, 42, 4, O); d.r(x, y - 8, 40, 2, '#8a6a4a'); d.r(x, y - 8, 40, 1, '#b48e64'); d.r(x + 2, y - 6, 2, 6, '#5a4430'); d.r(x + 36, y - 6, 2, 6, '#5a4430'); d.r(x + 18, y - 6, 6, 5, '#6e5238'); d.r(x + 20, y - 4, 2, 1, '#c8a878');
  d.r(x + 7, y - 19, 12, 10, O); d.r(x + 8, y - 18, 10, 8, '#b8b09a'); d.r(x + 8, y - 18, 10, 1, '#dcd4bc'); d.r(x + 9, y - 16, 8, 5, '#3ad0a8'); d.r(x + 10, y - 15, 5, 1, '#c8fff0'); d.r(x + 10, y - 13, 3, 1, '#c8fff0'); d.r(x + 11, y - 10, 4, 1, '#8a8470');
  if (mug != null) drawMug(d, x + mug, y - 12);
  if (own.plant) drawTinyPlant(d, x + 14, y - 19);
}
/** A trapdoor in the floor: open is 0 (shut) to 1 (hanging straight down). */
function drawTrap(d, [x0, x1], y, thick, open, cols) {
  if (open <= 0) return;
  d.r(x0, y, x1 - x0, thick, '#0c0812');
  const n = (x1 - x0) >> 1, a = open * Math.PI / 2, co = Math.cos(a), si = Math.sin(a);
  for (let i = 0; i < n; i++) for (const s of [0, 1]) { const x = s ? x1 - 1 - Math.round(co * i) : x0 + Math.round(co * i), yy = y + Math.round(si * i); d.r(x, yy, 2, 4, cols[1]); d.r(x, yy, 2, 1, cols[0]); }
}

/* ---------------- the room, in a season ---------------- */
const LG_CARPET = ['#8a9ab4', '#5a5670'], lgFall = (t) => (t > 0 ? LG_G * t * t / 2 : 0);
function drawFall(g) {
  const { i, s, t } = letgoPart(G.scene.t);
  if (s.id === 'dark') { g.fillStyle = '#04020a'; g.fillRect(0, 0, W, H); return; }
  if (s.id === 'fall') { drawFalling(g, t); return; }
  const A = letgoArtAll(), before = LG_SHOTS[i - 1];
  if (before && s.id !== 'turn' && t < LG_MIX) { // one season into the next, from the very same place; whoever is walking walks on into it
    drawShot(g, before, before.len + t);
    drawShot(ctx2d(A.mix), s, t); g.globalAlpha = lgEase(t / LG_MIX); g.drawImage(A.mix, 0, 0); g.globalAlpha = 1;
  } else drawShot(g, s, t);
  letterbox(g, G.scene.t);
  const said = letgoSaid(s, t);
  if (said) drawSpeech(g, 'LOUDSPEAKER', said.text, said.n, said.col, { font: 'talk', open: said.open, to: said.open < 1 ? null : [LG_BOX[0], LG_BOX[1] - 1] }); // (small letters while it is kind, capitals after)
  if (s.hold === t && G.t % 40 < 26) drawText(g, 'Z →', said ? W - 20 : W / 2, said ? 42 : H - 9, '#fff0a0', { align: said ? 'right' : 'center' }); // (the player's to look round, and to go on)
}
const LG_BOX = [160, 61]; // the box on the wall
function drawShot(g, s, t) {
  const A = letgoArtAll(), d = painter(g), V = LG_SEASONS[s.season], F = LG_F, gift = letgoGift(s, t), turn = s.id === 'turn', dusk = s.season === 'dusk', said = letgoSaid(s, t), out = letgoWalk(s, t), D = LG_DROPS;
  g.drawImage(A.rooms[s.season], 0, 0); g.save();
  for (const q of turn ? [D.you, D.sam] : []) if (t >= q.shake && t < q.open + 8 && t % 4 < 2) { g.translate(t % 8 < 4 ? 1 : -1, 0); g.drawImage(A.rooms[s.season], 0, 0); } // the room shudders first
  if (V.bits) drawSeasonBits(d, V.bits, G.t);
  drawProfit(g, s, t);
  // the box on the wall, and the clock under it
  drawLoudspeaker(g, LG_BOX[0], LG_BOX[1], letgoBox(s, said));
  const bx = LG_BOX[0], cy = LG_BOX[1] + 19;
  d.r(bx - 13, cy, 26, 14, '#140c1c'); d.r(bx - 12, cy + 1, 24, 12, '#f4f0e4'); d.r(bx - 12, cy + 1, 24, 1, '#ffffff');
  const still = s.clock === '5:01', [hour, min] = s.clock.split(':'), red = still ? '#b03028' : '#3a3440', cx = bx - (textWidth(s.clock) >> 1), at2 = cx + textWidth(hour) + 1; // (only the colon blinks: the numbers stay where they are)
  drawText(g, hour, cx, cy + 4, red); if (still || G.t % 60 < 34) drawText(g, ':', at2, cy + 4, red); drawText(g, min, at2 + 2, cy + 4, red);
  // the back row, over their divider
  const sit = (sheet, pose, x, y, face, off) => { const X = x - (face > 0 ? 20 : 27); g.drawImage(face > 0 ? A.seat : A.seatL, X - Math.round(off || 0) * face, y - 42); if (pose) g.drawImage(sheet(pose), X, y - 42); }, idle = 'idle' + (Math.floor(G.t / 16) % 4), rising = (e) => (e.up ? null : e.rise < 0.5 ? 'rise0' : 'rise1');
  const stand = (k, e) => { if (e && e.up) g.drawImage(walkArt(k, e.on ? 'stroll' + strollFrame(e.far) : idle)[e.face > 0 ? 0 : 1], Math.round(e.x) - 16 - HERO_PAD, e.y - 31 - HERO_PAD); }, exits = {}; for (const k of ['bea', 'otto', 'priya', 'you', 'sam', 'walt']) exits[k] = letgoExit(s, t, k);
  const seat = (k, beat) => {
    const m = LG_CREW[k], y = m.row ? LG_BACK : F, w = out && out.who === k ? out : null;
    const e = exits[k], p = k === 'priya' && s.id === 'good' ? letgoPriya(t).sit - 4 : 99;
    if (e) sit(A.crew[k], rising(e), m.x, y, m.face, lgSnap(e.rise) * 4);
    else if (p < 22) sit(A.crew[k], p < 0 ? null : p < 11 ? 'rise1' : 'rise0', m.x, y, m.face, 4 * (1 - lgSnap(p / 22))); // (back from the plant)
    else if (w && w.rise > 0) sit(A.crew[k], w.k ? null : w.rise < 0.5 ? 'rise0' : 'rise1', m.x, y, m.face, lgSnap(w.rise) * 4); // up, and the chair goes back
    else sit(A.crew[k], s.here.includes(k) ? letgoPose(s, t, k, beat) : null, m.x, y, m.face, s.here.includes(k) || m.row ? 0 : 4);
  }, done = (k) => s.id === 'spring' && LG_CREW[k].row && t >= s.hold + LG_BADGE[k === 'otto' ? 0 : 1], at = (k) => s.here.includes(k) && !(out && out.who === k && out.rise > 0) && !done(k);
  ['bea', 'otto'].forEach((k, i) => { seat(k, i + 2); drawCrewDesk(g, LG_CREW[k].desk, LG_BACK, LG_CREW[k].face, at(k), i + 2, { mug: true, badge: dusk || (done(k) && t >= s.hold + LG_BADGE[k === 'otto' ? 0 : 1] + 12) }); });
  const ball = letgoBall(s, t); if (ball) { drawBall(d, ball.x, ball.y, (G.t >> 2) % 4); }
  for (const k of ['bea', 'otto']) if (exits[k] && exits[k].back) stand(k, exits[k]);
  for (const [x0, x1] of [[106, 166], [200, 262]]) { // the divider, with their notes on it
    d.r(x0 - 1, F - 26, x1 - x0 + 2, 26, '#140c1c'); d.r(x0, F - 25, x1 - x0, 25, '#7e86a0'); d.r(x0, F - 25, x1 - x0, 2, '#b0b8cc'); d.r(x0, F - 23, 1, 23, '#969eb6'); d.r(x1 - 1, F - 23, 1, 23, '#5e6680');
    d.r(x0 + 44, F - 21, 5, 5, '#f0e070'); if (s.age < 4) d.r(x0 + 50, F - 19, 5, 5, '#f0a0b8'); d.r(x0 + 45, F - 13, 7, 6, '#f4f0e4');
  }
  if (s.age > 1) { drawBall(d, 158, F - 29, 1); } // (the ball, where it was left)
  if (s.id !== 'good') drawCan(d, LG_CAN.put, F - 6, false);
  // the trapdoors: they drop, swing past, and settle
  const swing = (from) => { const u = (t - from) / 16; return u <= 0 ? 0 : u < 1 ? u * u : 1 + 0.2 * Math.exp((1 - u) * 1.6) * Math.sin((u - 1) * 5); };
  const yours = [LG_YOU - 11, LG_YOU + 49], his = [LG_POUR - 6, LG_POUR + 22];
  if (turn) { drawTrap(d, yours, F, LG_SLAB, swing(D.you.open), LG_CARPET); drawTrap(d, his, F, LG_SLAB, swing(D.sam.open), LG_CARPET); }
  // the front row
  const packing = out && out.who === 'priya' ? out : null, gone = s.age > 1;
  ['walt', 'priya'].forEach((k, i) => { seat(k, i); drawCrewDesk(g, LG_CREW[k].desk, F, LG_CREW[k].face, at(k), i, k === 'walt' ? { mug: true } : { mug: true, plant: !gone && !(packing && packing.packed > 0) }); });
  const home = s.id === 'good' ? t - samHome() - 8 : -1; // Sam, back at his own desk: down into the chair
  if (exits.sam) sit(A.crew.sam, rising(exits.sam), LG_SAM, F, -1, lgSnap(exits.sam.rise) * 4);
  else sit(A.crew.sam, home < 0 ? null : home < 11 ? 'rise1' : home < 22 ? 'rise0' : letgoPose(s, t, 'sam', 1), LG_SAM, F, -1, home < 0 ? 4 : 4 * (1 - lgSnap(home / 22)));
  drawCrewDesk(g, LG_SAM - 20, F, -1, true, 5);
  if (s.id === 'good') drawWatering(g, t); // (in front of his desk, and round behind the two of you)
  if (home < 0) drawSamPour(g, s, t, turn);
  // you
  const y = F + (turn ? Math.round(lgFall(t - D.you.fall)) : 0), hang = turn && t >= D.you.shake;
  if (y < H + 40) {
    if (exits.you) sit(A.crew.you, rising(exits.you), LG_YOU, y, 1, lgSnap(exits.you.rise) * 4);
    else sit(A.crew.you, hang ? (t < D.you.open + 4 ? 'look' : t < D.you.fall + 5 ? 'gasp' : 'drop') : letgoPose(s, t, 'you', 0), LG_YOU, y, 1);
    drawYourDesk(g, LG_YOU + 5, y, { plant: gift >= 42 }); if (s.id === 'two' && t >= LG_CAKE.set && t < LG_CAKE.lit) drawSmallCake(g, LG_YOU + 30, y - 8, true);
    if (s.cup && t > s.cup[1] + 40 || s.id === 'turn' && !hang) drawSteam(g, LG_YOU + 7 + LG_CUP, F - 14, G.t);
  }
  if (turn && t >= D.you.shake) drawGrit(d, yours, t - D.you.shake); if (turn && t >= D.sam.shake) drawGrit(d, his, t - D.sam.shake);
  if (turn && t > D.sam.fall) { g.drawImage(A.rooms[s.season], 0, F, his[0], LG_SLAB, 0, F, his[0], LG_SLAB); drawTrap(d, yours, F, LG_SLAB, 1, LG_CARPET); g.drawImage(A.rooms[s.season], his[1], F, W - his[1], LG_SLAB, his[1], F, W - his[1], LG_SLAB); }
  for (const k of ['priya', 'bea', 'you', 'sam', 'otto', 'walt']) if (exits[k] && !exits[k].back) stand(k, exits[k]);
  if (out) drawLeaving(g, out, t - s.hold, gift);
  g.restore();
  // the light of that time of year over all of it. On the last day one strip is still lit, over the two of you
  g.globalAlpha = V.tint[1]; d.r(0, 0, W, dusk ? H : F + LG_SLAB, V.tint[0]); g.globalAlpha = 1;
  for (const [i, x] of [48, 126, 250].entries()) if (dusk && i !== 1) { d.r(x - 11, 18, 22, 2, '#3a3648'); d.r(x - 9, 20, 18, 2, '#2c2838'); } else drawDeco(g, { type: 'tube', v: s.age > 2 && i !== 1 ? 1 : 0, x: 0 }, x, 18);
  if (dusk) { for (let q = 0; q < 3; q++) { g.globalAlpha = 0.07; for (let r = 0; r < 122; r += 2) d.r(126 - 16 - q * 5 - Math.round(r * 0.36), 24 + r, 32 + q * 10 + Math.round(r * 0.72), 2, '#fff0c8'); } g.globalAlpha = 1; if (said) drawLoudspeaker(g, LG_BOX[0], LG_BOX[1], letgoBox(s, said)); if (turn && t > LG_DRAWN.turn[2] - 14) { g.globalAlpha = lgEase((t - LG_DRAWN.turn[2] + 14) / 16); drawProfit(g, s, t); g.globalAlpha = 1; } if (y < H + 40 && (turn || t >= LG_CAKE.lit)) drawSmallCake(g, LG_YOU + 30, y - 8); }
}
/** Grit from the cracks round a trapdoor: a little while it rumbles, a burst as it goes. t: frames since the rumble began. */
function drawGrit(d, [x0, x1], t) {
  for (let q = 0; q < 14; q++) { const born = q < 7 ? q * 5 : 38, u = t - born; if (u < 0 || u > 40) continue; const x = [x0, (x0 + x1) >> 1, x1][q % 3] + ((q * 37) % 9) - 4 + (q >= 7 ? ((q % 5) - 2) * u * 0.25 : 0); d.r(x, LG_F + (q < 7 ? 2 + u * u * 0.03 : -u * 0.5 + u * u * 0.03), q % 4 ? 1 : 2, 1, q % 2 ? '#a8a0b4' : '#6a6478'); }
}
/** Out they go: Priya with what was on her desk in a box, and her plant for you; Walt with security right behind him, one hand on his
 *  shoulder. gift: letgoGift. */
function drawLeaving(g, w, t, gift) {
  const d = painter(g), F = LG_F, O = '#140c1c', put = (k, name, x, face) => g.drawImage(walkArt(k, name)[face > 0 ? 0 : 1], Math.round(x) - 16 - HERO_PAD, F - 31 - HERO_PAD), idle = 'idle' + (Math.floor(G.t / 16) % 4);
  if (w.k === 'walt') put('walt', w.on ? 'stroll' + strollFrame(w.far) : idle, w.x, w.face);
  if (w.guard != null) {
    const legs = w.gon ? 'stroll' + strollFrame(w.gfar) : 'idle0';
    if (w.halt > 0) { const h = drawPerson(g, 'guard', w.guard, F, -1, { near: handOn(HAND_DOWN, [9, -12], w.halt) }); if (w.halt > 0.7) { d.r(h[0] - 1, h[1] - 3, 3, 6, O); d.r(h[0], h[1] - 2, 2, 4, '#d8a878'); } } // (an open hand, to Sam)
    else if (w.hold > 0) drawPerson(g, 'guard', w.guard, F, 1, { pose: legs, near: handOn(HAND_DOWN, [8, -14], w.hold) });
    else put('guard', w.gon ? legs : idle, w.guard, w.gface);
  }
  if (w.k !== 'priya') return;
  const P = LG_OUT, at = [w.x + 7, F - 18], face = w.face, bx = w.box && Math.round(face > 0 ? w.box.x : w.x * 2 - w.box.x - 13), by = w.box && Math.round(w.box.y) + (w.on && strollFrame(w.far) % 4 > 1 ? -1 : 0);
  const take = clamp((t - P.pack[0]) / 12, 0, 1), into = clamp((t - P.pack[0] - 14) / 14, 0, 1), done = t >= P.pack[0] + 28, G0 = gift, out = clamp((G0 - 10) / 12, 0, 1), over = lgSnap((G0 - 24) / 16), back = lgSnap((G0 - 46) / 12);
  const box = () => { d.r(bx - 1, by - 1, 15, 11, O); d.r(bx, by, 13, 9, '#c0905a'); d.r(bx, by, 13, 2, '#dcb080'); d.r(bx, by + 8, 13, 1, '#98703e'); d.r(bx + 5, by + 4, 4, 1, '#6a4a28'); };
  if (w.bend > 0) { if (w.box) box(); drawPerson(g, 'priya', w.x, F, 1, { lean: w.bend * 1.25, near: handOn(HAND_DOWN, [9, -6], w.bend), far: handOn([2, -6], [10, -7], w.bend) }); return; }
  if (w.box && !w.arms) { // the box is on the desk: the plant goes in, by hand
    const h0 = [6, -11], h1 = [10, -16], hand = into > 0 ? handOn(h0, h1, into) : handOn(HAND_DOWN, h0, take);
    if (!done) { const h = drawPerson(g, 'priya', w.x, F, 1, { near: hand }); if (take === 1) drawTinyPlant(d, h[0] + 2, h[1] + 2); else drawTinyPlant(d, 29, F - 8); box(); } else { drawTinyPlant(d, bx + 4, by + 1); put('priya', idle, w.x, 1); box(); }
    return;
  }
  if (!w.arms) { put('priya', idle, w.x, 1); return; }
  const inBox = G0 < 22, handy = G0 > 10 && back < 1; // at your desk, facing you: out of the box, onto the top of your screen
  if (inBox) drawTinyPlant(d, face > 0 ? bx + 4 : bx + 8, by + 1);
  if (handy) { box(); const a = [8, -13], b = [10, -16], h = drawPerson(g, 'priya', w.x, F, face, { far: [5, -9], near: back > 0 ? handOn(b, [4, -8], back) : over > 0 ? handOn(a, b, over) : handOn([4, -8], a, out) }); if (!inBox && G0 < 42) drawTinyPlant(d, h[0] - 1, h[1] + 1); }
  else { put('priya', w.on ? 'carry' + strollFrame(w.far) : 'hold', w.x, face); box(); d.r(face > 0 ? bx : bx + 9, by + 5, 4, 3, LG_CREW.priya.look.skin); }
}
function drawBall(d, x, y, k) { d.r(x, y - 1, 3, 5, '#140c1c'); d.r(x - 1, y, 5, 3, '#140c1c'); d.r(x, y, 3, 3, '#f8f4ea'); d.p(x + (k === 1 || k === 2 ? 2 : 0), y + (k > 1 ? 2 : 0), '#a8a090'); d.p(x + 1, y + 1, '#d0c8b8'); }
/** The can Priya waters with. tip: pouring. */
function drawCan(d, x, y, tip) { d.r(x - 1, y - 1, 8, 7, '#140c1c'); d.r(x - 4, y + (tip ? 2 : -1), 4, 4, '#140c1c'); d.r(x + 1, y - 3, 5, 3, '#140c1c'); d.r(x, y, 6, 5, '#4a8ab0'); d.r(x, y, 6, 1, '#8ac4e0'); d.r(x - 3, y + (tip ? 3 : 0), 3, 2, '#6aa8cc'); d.r(x + 2, y - 2, 3, 1, '#6aa8cc'); }
function drawWatering(g, t) {
  const p = letgoPriya(t), d = painter(g), F = LG_F, x = Math.round(p.x), pour = t < LG_CAN.go - 16, up = 1 - lgSnap((t - LG_CAN.go + 16) / 16), put = clamp((LG_CAN.put + 16 - p.x) / 12, 0, 1);
  if (put >= 1) drawCan(d, LG_CAN.put, F - 6, false);
  if (p.sit >= 0) return;
  if (put >= 1) { g.drawImage(walkArt('priya', p.on ? 'stroll' + strollFrame(p.far) : 'idle0')[1], x - 16 - HERO_PAD, F - 31 - HERO_PAD); return; }
  const h = drawPerson(g, 'priya', x, F, -1, { pose: p.on ? 'stroll' + strollFrame(p.far) : 'idle0', lean: up * 0.25 + Math.sin(put * Math.PI) * 1.25, near: [3 + up * 6, -7 - up * 9 + Math.round(put * 2)] });
  drawCan(d, h[0] - 3, Math.min(F - 6, h[1] + 1 + Math.round(put * 2)), pour); d.r(h[0] - 1, h[1] - 1, 3, 2, LG_CREW.priya.look.skin);
  if (pour) for (let q = 0; q < 4; q++) { const v = (t * 0.7 + q * 2) % 8; d.r(h[0] - 7 - (q % 2), h[1] + 7 + Math.round(v * 0.3), 1, 2, '#9ad8f4'); } // (into the pot)
}
/** Sam, on his feet: the thermos comes up, he pours, and he stands there with you. He is the one who steps forward, brings the cake, and
 *  puts out a hand. */
function drawSamPour(g, s, t, turn) {
  const d = painter(g), F = LG_F, D = LG_DROPS, E = lgSnap, a = t - s.hold, idle = 'idle' + (Math.floor(G.t / 16) % 4), put = (name, face, x, y) => g.drawImage(walkArt('sam', name)[face > 0 ? 0 : 1], Math.round(x) - 16 - HERO_PAD, Math.round(y == null ? F : y) - 31 - HERO_PAD); let X = LG_POUR;
  if (s.id === 'good' && t >= LG_HOME) { const all = LG_SAM - X, far = Math.min((t - LG_HOME) * LG_WALK, all); put(far < all ? 'stroll' + strollFrame(far) : idle, far < all ? 1 : -1, X + far); return; }
  if (turn) { // he goes for your hand, and it isn't there any more; he looks; he steps back from it
    const u = t - D.you.open, P = u < LG_GRABBED && LG_GRAB.filter((q) => u >= q[0]).pop(), x = X + (P ? P[1] : E((t - 346) / 14) * 8);
    if (t >= D.sam.open) { if (F + lgFall(t - D.sam.fall) < H + 40) put(t < D.sam.fall + 5 ? 'idle0' : 'fall', -1, x, F + lgFall(t - D.sam.fall)); }
    else if (P) drawPerson(g, 'sam', x, F, -1, { lean: P[2], near: P[3], far: P[4] });
    else put(idle, -1, x);
    return;
  }
  if (s.id === 'winter' && a > LG_STEPS.out) { // towards Walt, as far as the open hand; and back again
    const L = LG_STEPS, on = Math.min((a - L.out) * LG_WALK, L.far), off = clamp((a - L.back) * 0.6, 0, L.far), go = on < L.far || off > 0 && off < L.far; put(go ? 'stroll' + strollFrame(off > 0 ? L.far * 2 - off : on) : idle, 1, X + on - off); return;
  }
  if (s.id === 'two' && t > LG_CAKE.turn) { // round behind him for a small cake, over to your desk, down with it, and back
    const L = LG_CAKE, got = t >= L.turn + 10, near = clamp((t - L.step) * LG_WALK, 0, L.far) - clamp((t - L.back) * LG_WALK, 0, L.far), on = near > 0 && near < L.far; X -= near;
    if (!got || t >= L.back + 6) { put(on ? 'stroll' + strollFrame(near) : idle, got ? (on ? 1 : -1) : 1, X); return; }
    const down = clamp((t - L.set + 12) / 12, 0, 1), light = clamp((t - L.set - 2) / 10, 0, 1), away = clamp((t - L.lit - 4) / 10, 0, 1), hold = [6, -10], low = [8, -9];
    const h = drawPerson(g, 'sam', X, F, -1, { pose: on ? 'stroll' + strollFrame(near) : 'idle0', lean: down * 0.75 * (1 - away), near: away > 0 ? handOn([9, -15], HAND_DOWN, away) : light > 0 ? handOn(low, [9, -15], light) : handOn(hold, low, down), far: light > 0 ? null : [7, down > 0.5 ? -9 : -11] });
    if (t < L.set) { drawSmallCake(g, Math.round(lerp(h[0] - 3, LG_YOU + 30, E(down))), Math.round(lerp(h[1] + 1, F - 8, E(down))), true); d.r(h[0] - 1, h[1] - 1, 3, 2, SAM_PAL.skin); }
    return;
  }
  const heed = letgoHeed(s, t, 'sam', LG_LAG.sam), said = letgoSaid(s, t), C = s.cup, last = s.id === 'two', bow = s.id === 'spring' && (a >= 0 || said && said.u > LG_LAG.sam);
  if (!C || t < C[0] || t >= C[3]) { put(bow ? 'bow' : idle, typeof heed === 'number' && heed > X ? 1 : -1, X); return; }
  // up from his side, tipped over the mug, back up, and down again
  const up = E((t - C[0]) / (C[1] - C[0])) * (1 - E((t - C[2] - 12) / (C[3] - C[2] - 12))), tip = clamp(Math.min(t - C[1], C[2] + 12 - t) / 12, 0, 1), jog = last && tip === 1 && t > C[1] + 50 && t % 40 < 18 ? (t >> 2) % 2 : 0; // (it is nearly empty: he shakes it)
  const h = drawPerson(g, 'sam', X, F, -1, { lean: up, near: [lerp(1, 13, up), lerp(-6, -16, up) + jog] });
  g.drawImage(letgoArtAll().flask[(12 - Math.round(tip * 3)) % 12], h[0] - 1 - Math.round(tip * 3) - 12, h[1] - 1 - Math.round(tip * 2) - 12); d.r(h[0], h[1] - 1, 3, 2, SAM_PAL.skin); d.r(h[0], h[1] + 1, 3, 1, SAM_PAL.skinD);
  const mug = LG_YOU + 7 + LG_CUP, lip = h[1] - 2;
  if (tip === 1) { if (!last || t < C[1] + 40) d.r(mug, lip, 1, F - 12 - lip, '#6a4428'); else { const u = (t - C[1]) % 26; if (u < 14) d.r(mug, lip + u * u * 0.05, 1, 2, '#6a4428'); } } // a stream, and at the end only drops
}
/** The board on the wall: one line, drawn a little further each year. It is the only reason anybody gives (user 2026-12-26: "Nothing
 *  explains why people are being fired"): it fell, letting Priya go turned it round, and so it never stopped. */
const LG_LINE = [[0, 0.46], [5, 0.54], [10, 0.47], [15, 0.55], [25, 0.06], [32, 0.36], [39, 0.64], [44, 0.86], [48, 1.75]]; // how far along, and how high
const LG_DRAWN = { good: [15, 15], first: [15, 25, 30], winter: [25, 32, 24], spring: [32, 39, 24], two: [39, 44, 20], turn: [44, 48, 502] }; // from, to, and when it starts
function drawProfit(g, s, t) {
  const d = painter(g), x = 182, y = 52, w = 58, h = 48, [a, b, at] = LG_DRAWN[s.id], end = Math.round(lerp(a, b, lgEase((t - (at || 0)) / (s.id === 'turn' ? 14 : 56)))), Y = (px) => { const i = Math.max(1, LG_LINE.findIndex((q) => q[0] >= px)), [x0, v0] = LG_LINE[i - 1], [x1, v1] = LG_LINE[i]; return [y + h - 9 - Math.round(lerp(v0, v1, (px - x0) / (x1 - x0)) * 26), v1 - v0]; };
  d.r(x - 1, y - 1, w + 2, h + 2, '#140c1c'); d.r(x, y, w, h, '#8a7860'); d.r(x + 2, y + 2, w - 4, h - 4, '#f4f0e4'); d.r(x + 2, y + 2, w - 4, 9, '#3a5a8a'); drawText(g, 'PROFIT', x + w / 2, y + 4, '#ffffff', { align: 'center' });
  for (let k = 0; k < 4; k++) d.r(x + 6, y + 16 + k * 8, w - 10, 1, '#d8d2c0'); d.r(x + 4, y + 13, 1, h - 18, '#8a8494'); d.r(x + 4, y + h - 6, w - 8, 1, '#8a8494');
  let was = Y(0)[0], col = '';
  for (let px = 0; px <= end; px++) { const [yy, dv] = Y(px); col = dv < -0.2 ? '#d8402e' : dv > 0.2 ? '#2e9a4a' : '#5a6a8a'; d.r(x + 6 + px, Math.min(yy, was), 2, Math.abs(yy - was) + 2, col); was = yy; }
  if (end > 17) { const up = col === '#2e9a4a', X = x + 6 + end; d.r(X - 2, was + (up ? 0 : 1), 5, 2, col); d.r(X + 1, was + (up ? 0 : -3), 2, 5, col); }
}
function drawSteam(g, x, y, t) { const d = painter(g); for (let q = 0; q < 3; q++) { const u = ((t + q * 22) % 66) / 66; g.globalAlpha = 0.5 * (1 - u); d.r(x + Math.round(Math.sin(u * 7 + q) * 1.5), y - Math.round(u * 11), 1, 2, '#ffffff'); } g.globalAlpha = 1; }
/** Snow, leaves or petals, past the windows. */
function drawSeasonBits(d, kind, t) {
  for (let q = 0; q < 64; q++) {
    const v = kind === 'snow' ? 0.32 + (q % 4) * 0.08 : 0.24 + (q % 3) * 0.09, x = (((q * 53 + 11) + Math.round(Math.sin(t / 26 + q) * 5) - (kind === 'snow' ? 0 : t * 0.3)) % W + W) % W, y = LG_WY + ((q * 31 + t * v) % LG_WH);
    if (kind !== 'snow' && q % 3) continue;
    const w = LG_WINDOWS.find((k) => x >= k && x < k + LG_WW - 1); if (w == null || Math.abs(x - w - LG_WW / 2) < 2) continue;
    d.r(x, y, kind === 'snow' ? 1 : 2, 1, kind === 'snow' ? '#ffffff' : kind === 'leaf' ? ['#f09a2e', '#d0601e', '#e8c050'][q % 3 + (q >> 2) % 3 > 2 ? 2 : (q >> 2) % 3] : (q >> 2) % 2 ? '#ffd0e2' : '#ec9ac0');
  }
}

/* ---------------- the fall ---------------- */
// the way down. Each is one screen tall, with a floor between them, open in the middle
const FALL_PAST = ['sky', 'snow', 'autumn', 'desert', 'forest', 'caves', 'hell'];
const FALL_SLAB = 14, FALL_PITCH = H + FALL_SLAB, FALL_FROM = -30, FALL_RAMP = 80, FALL_V0 = 0.9, FALL_LEN = LG_SHOTS.find((s) => s.id === 'fall').len;
const FALL_V1 = ((FALL_PAST.length - 1) * FALL_PITCH + 60 - FALL_FROM - FALL_RAMP * FALL_V0 / 2) / (FALL_LEN - FALL_RAMP / 2);
const fallAt = (u) => FALL_FROM + (u < FALL_RAMP ? FALL_V0 * u + (FALL_V1 - FALL_V0) * u * u / (2 * FALL_RAMP) : FALL_RAMP * (FALL_V0 + FALL_V1) / 2 + (u - FALL_RAMP) * FALL_V1);
/** Something waiting in each place, as a dim shape in that place's own dark. Nothing from the top floor. */
function fallShapes() {
  const three = makeCanvas(84, 62), q = ctx2d(three); // the hydra, put together
  q.drawImage(Spr.hydraBody.r, 18, 22); [[6, 6], [30, 0], [54, 8]].forEach(([x, y], i) => { q.drawImage(Spr.hydraHead[i % Spr.hydraHead.length][0].r, x, y); painter(q).line(x + 12, y + 16, 42, 36, '#3aa86a'); painter(q).line(x + 13, y + 16, 43, 36, '#3aa86a'); painter(q).line(x + 14, y + 16, 44, 36, '#3aa86a'); });
  return {
    sky: { art: [Spr.dragon.fly0.r, Spr.dragon.fly1.r].map((c) => silhouette(c, '#3f6cc0')), x: 26, y: 44, dx: 0.5 },
    snow: { art: [silhouette(Spr.golem.idle0.r, '#2e4c66')], x: 236, y: 78, dx: 0 },
    autumn: { art: [0, 1, 2].map((i) => silhouette(Spr.warlock[i].l, '#2c1830')), x: 44, y: 84, dx: 0 },
    desert: { art: [silhouette(three, '#8a4c2c')], x: 34, y: 82, dx: 0 },
    caves: { art: [0, 1, 2, 3].map((i) => silhouette(Spr.imp[i].r, '#54437a')), x: 52, y: 78, dx: 0 },
  };
}
function drawFalling(g, u) {
  const A = letgoArtAll(), d = painter(g), s = fallAt(u), mid = W / 2;
  for (let i = -1; i < FALL_PAST.length; i++) {
    const y = Math.round(i * FALL_PITCH - s), b = FALL_PAST[i], T = b ? BIOMES[b].tile : null;
    if (y >= H || y + FALL_PITCH <= 0) continue;
    if (b) {
      const lay = buildLayers(b), k = y / H, Z = A.shapes[b];
      g.save(); g.beginPath(); g.rect(0, y, W, H); g.clip();
      g.drawImage(lay.sky, 0, y); drawStrip(g, lay.far, 0.12, 700 + i * 300, y - 14 - k * 8);
      const waits = () => { if (Z) g.drawImage(Z.art[Math.floor(u / 9) % Z.art.length], Math.round(Z.x + (u - i * 60) * Z.dx), Math.round(y + Z.y - k * 4 + (Z.art.length > 1 ? Math.sin(u / 16) * 2 : 0))); };
      if (b === 'sky') waits(); // (behind the islands; the others stand in front of theirs)
      drawStrip(g, lay.mid, 0.3, 700 + i * 170, y - 14); if (b !== 'sky') waits();
      if (b === 'forest') { const lx = 84 + Math.sin(u / 22) * 16, ly = y + 112 + Math.sin(u / 13) * 6; for (const [r, a] of [[13, 0.16], [8, 0.26], [4, 0.5]]) { g.globalAlpha = a; d.disk(lx, ly, r, '#fff4b0'); } g.globalAlpha = 1; d.disk(lx, ly, 2, '#ffffff'); } // a friendly light
      drawStrip(g, lay.near, 0.55, 500 + i * 90, y - 14 + k * 14);
      g.restore();
    }
    // the floor under it, and its own doors hanging open
    const fy = y + H, hole = [mid - 48, mid + 48], top = T ? T.top : '#8a9ab4', fill = T ? T.fill : '#4a4658';
    for (const [x, w] of [[0, hole[0]], [hole[1], W - hole[1]]]) { d.r(x, fy, w, FALL_SLAB, fill); d.r(x, fy, w, 3, top); d.r(x, fy + FALL_SLAB - 2, w, 2, T ? T.fillD : '#2a2636'); }
    const nx = FALL_PAST[i + 1]; if (nx) g.drawImage(buildLayers(nx).sky, hole[0], 0, 96, FALL_SLAB, hole[0], fy, 96, FALL_SLAB);
    for (const x of [hole[0] - 2, hole[1] - 2]) { d.r(x, fy + 2, 4, 34, T ? T.fillD : '#2a2636'); d.r(x, fy + 2, 1, 34, fill); }
  }
  // daylight from the office, for as long as it reaches
  if (u < 120) for (let q = 0; q < 4; q++) { g.globalAlpha = 0.08 * (1 - u / 120); d.r(mid - 48 + q * 7, 0, 96 - q * 14, H, '#fff4c8'); }
  // streaks going up
  for (let q = 0; q < 16; q++) { const x = (q * 83 + 29) % W, len = 14 + (q * 7) % 22, y = H + 40 - ((u * (4 + q % 4) + q * 61) % (H + 80)); g.globalAlpha = 0.14 + (q % 3) * 0.06; d.r(x, y, 1, len, '#ffffff'); }
  g.globalAlpha = 1;
  // what fell with you, and you in the middle of it
  const come = 1 - Math.pow(1 - clamp(u / 90, 0, 1), 2), at = (art, x, y, k) => g.drawImage(art[((Math.floor(k) % 12) + 12) % 12], Math.round(x - art[0].width / 2), Math.round(y - art[0].height / 2)), drop = (y) => lerp(-60, y, come);
  at(A.desk, mid + 66 + Math.sin(u / 50) * 7, drop(64 + Math.sin(u / 58) * 9), u / 40);
  at(A.chair, mid - 62 + Math.sin(u / 39 + 2) * 8, drop(112 + Math.sin(u / 50) * 10), -u / 27);
  drawSmallCake(g, Math.round(mid + 34 + Math.sin(u / 29) * 4), Math.round(drop(126 + Math.sin(u / 36 + 1) * 7))); // (still the right way up, still lit)
  at(A.pot, mid + 28 + Math.sin(u / 33) * 6, drop(54 + Math.sin(u / 41 + 2) * 6), -u / 19); // (Priya's plant)
  at(A.hero, mid - 4 + Math.sin(u / 46) * 9, drop(86 + Math.sin(u / 70) * 5), u / 23);
  if (u > 170) drawLoosePage(d, mid - 22 + Math.sin(u / 26) * 26, lerp(-12, 46, (u - 170) / (FALL_LEN - 170)), u * 0.5);
  letterbox(g, 99);
}
/** The page that comes down after you: a sheet, seen flat, edge on and slanting by turns. It lands on your desk (77-scene.js). t 0: flat on. */
function drawLoosePage(d, x, y, t) {
  const k = Math.floor(t / 6) % 4; x = Math.round(x); y = Math.round(y);
  if (k === 0) { d.r(x - 5, y - 6, 10, 12, '#140c1c'); d.r(x - 4, y - 5, 8, 10, '#f4f0e0'); d.r(x - 4, y - 5, 8, 3, '#b83a3a'); d.r(x - 3, y, 6, 1, '#8a8470'); d.r(x - 3, y + 2, 5, 1, '#8a8470'); }
  else if (k === 2) { d.r(x - 7, y - 1, 14, 3, '#140c1c'); d.r(x - 6, y, 12, 1, '#ffffff'); }
  else for (const line of [true, false]) for (let i = 0; i < 9; i++) { // (all of its outline first, or each row would cover the one before)
    const yy = y + (k === 1 ? i : 8 - i) - 4;
    if (line) d.r(x - 6 + i, yy - 1, 6, 4, '#140c1c'); else d.r(x - 5 + i, yy, 4, 2, i < 3 ? '#b83a3a' : '#f4f0e0');
  }
}
function letterbox(g, t) { const h = Math.min(12, t); g.fillStyle = '#07050d'; g.fillRect(0, 0, W, h); g.fillRect(0, H - h, W, h); drawText(g, 'ESC  SKIP', W - 8, H - 9, '#6a6480', { align: 'right' }); }
