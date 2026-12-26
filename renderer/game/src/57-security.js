/* ==========================================================================
 * 57-security.js — Security (user, 2026-12-26: "Maybe give a more challenging enemy and add a break area"). A machine on
 * wheels in the cap of the guard who walked Walt out in the opening. It has his job now, and nobody says so.
 *
 * It keeps the staff elevator in Level 1, behind a glass partition (`I` in a drawn map), so the hero sees it at work before it
 * sees them. Later it is an ordinary foe.
 *
 * It is a steel drum, so hits bounce off (54-armor.js) until one of its own attacks leaves it open. It has two, picked by how
 * far off the hero is, and one answer does for both: get out of the way, then hit it while it's stuck.
 *   close by   the baton goes up, waits, and comes down: the end sticks in the floor
 *   far off    it backs up, revs, and charges till it hits a wall: it sits there dizzy
 * It never turns once it has started either, and nothing stops it, pushes it or holds it still (standsFirm). A blocked charge
 * leaves it dizzy too, for less long. Its one lens says what it is doing: white looking, amber about to, red now.
 * ======================================================================== */

const SEC_CLOSE = 42, SEC_FAR = 62;           // px from the hero's middle to its own: nearer than this the baton, further than this the charge
const SEC_HIGH = 80;                          // how far up or down it still sees the hero
const SEC_TELL = 36, SEC_SLAM = 8, SEC_STUCK = 84, SEC_REACH = 25; // frames up, coming down, stuck; px it reaches in front
const SEC_REV = 48, SEC_SPEED = 3.1, SEC_RUN = 22 * TILE;          // frames of revving; px a frame; how far it goes with nothing to hit
const SEC_DIZZY = 112, SEC_BLOCKED = 78, SEC_SPENT = 70;           // frames open: hit a wall, was blocked, ran out of floor
const SEC_UP = 26, SEC_REST = 34;             // frames getting back up (it can't hurt anybody yet), and before it starts the next one
const SEC_ROLL = 0.5, SEC_ROUND = 0.6;        // px a frame: after the hero, and on its rounds

/** Nothing holds this foe still or moves it: an elite (but not the Gatekeeper), or Security. */
const standsFirm = (e) => (e.elite && e.type !== 'keeper') || e.type === 'security';
/** Can it be hurt? From the moment the baton comes down, or it hits the wall, until it has pulled itself together. */
const securityOpen = (e) => e.state === 'slam' || e.state === 'stuck' || e.state === 'dizzy';
const securityHarmful = (e) => !securityOpen(e) && e.state !== 'up';

function securityDaze(e, frames) {
  e.state = 'dizzy'; e.st = foeT(frames); e.warn = 0;
  Sound.sfx('boom'); shake(4); hitstop(3);
  const x = e.face > 0 ? e.x + e.w : e.x;
  sparks(x, e.y + 8, 12, ['#ffffff', '#fff0a0', '#c8d0e0'], 2.6); puff(x, e.y + e.h, 6, '#c8b8a0', 2, 0.6);
}

function updateSecurity(e, h, dx, dy) {
  const ex = e.x + e.w / 2, far = Math.abs(dx);
  e.vy = Math.min(e.vy + gravityNow(), 5);
  const sees = h.dead === 0 && far < 20 * TILE && Math.abs(dy) < SEC_HIGH && clearLine(ex, e.y + 6, h.x + h.w / 2, h.y + 6);
  switch (e.state) {
    case 'raise':
      e.vx = 0; e.warn = e.st;
      if (--e.st <= 0) { e.state = 'slam'; e.st = SEC_SLAM; e.strikeT = 0; e.move = {}; Sound.sfx('sword'); }
      break;
    case 'slam': {
      e.vx = 0; e.strikeT++;
      const box = { x: e.face > 0 ? e.x + e.w - 2 : e.x - SEC_REACH + 2, y: e.y - 4, w: SEC_REACH, h: e.h + 4 };
      if (h.dead === 0 && rectsOverlap(box, heroHurtBox(h))) hurtHero(1, ex, { move: e.move });
      if (e.strikeT === 3) { Sound.sfx('clink'); Sound.sfx('land'); shake(3); const tx = ex + e.face * 24; sparks(tx, e.y + e.h - 1, 7, ['#ffffff', '#fff0a0'], 1.8); puff(tx, e.y + e.h, 5, '#c8b8a0', 1.8, 0.5); }
      if (--e.st <= 0) { e.state = 'stuck'; e.st = foeT(SEC_STUCK); }
      break;
    }
    case 'stuck': // tugging at it
      e.vx = 0;
      if (e.st % 22 === 0) { Sound.sfx('rattle'); puff(ex + e.face * 24, e.y + e.h, 2, '#c8b8a0', 1, 0.4); }
      if (--e.st <= 0) { e.state = 'up'; e.st = SEC_UP; Sound.sfx('fwip'); }
      break;
    case 'rev':
      e.vx = -e.face * 0.22; e.warn = e.st;
      if (e.st % 9 === 0) { puff(ex + e.face * 6, e.y + e.h, 2, '#c8b8a0', 1.6, 0.5); Sound.sfx('rattle'); }
      if (--e.st <= 0) { e.state = 'rush'; e.x0 = e.x; Sound.sfx('dash'); }
      break;
    case 'rush':
      e.vx = e.face * SEC_SPEED * FOE_SLOW;
      if (e.t % 3 === 0) puff(ex - e.face * 7, e.y + e.h, 1, '#e8e0d0', 1.2, 0.3);
      if (e.onGround && (groundYAt(ex + e.face * 14) == null || hazardOnFloor(ex + e.face * 14, e.y + e.h))) { e.vx = 0; securityDaze(e, SEC_SPENT); } // (an edge: it brakes, and rocks there)
      else if (Math.abs(e.x - e.x0) > SEC_RUN) { e.vx = 0; securityDaze(e, SEC_SPENT); }
      break;
    case 'dizzy':
      e.vx *= 0.9;
      if (--e.st <= 0) { e.state = 'up'; e.st = SEC_UP; Sound.sfx('fwip'); }
      break;
    case 'up':
      e.vx = 0;
      if (--e.st <= 0) { e.state = 'walk'; e.st = 0; e.cd = Math.round(SEC_REST * e.cdMul); }
      break;
    default:
      e.st = 0;
      if (!sees) { // on its rounds
        e.vx = SEC_ROUND * e.face; e.cd = Math.max(e.cd, 24); e.seen = false;
        break;
      }
      if (!e.seen) { e.seen = true; e.cd = Math.max(e.cd, 46); Sound.sfx('click'); floatText(ex, e.y - 12, '!', '#ffffff', true); } // it has noticed: a moment before it does anything
      if (sign(dx) && sign(dx) !== e.face) { if (++e.turnT > 10) { e.face = -e.face; e.turnT = 0; } } else e.turnT = 0;
      const shown = onScreen(ex, -6); // (nothing starts where the player can't see it)
      e.vx = (far > SEC_CLOSE - 8 && far < SEC_FAR) || !shown ? SEC_ROLL * e.face : 0; // (it closes the last of the way, or waits to be further off)
      if (--e.cd > 0 || !e.onGround || e.turnT) break;
      if (far <= SEC_CLOSE && Math.abs(dy) < 34) { e.state = 'raise'; e.st = e.raiseLen = foeT(SEC_TELL); e.vx = 0; Sound.sfx('fwip'); }
      else if (far >= SEC_FAR && shown) { e.state = 'rev'; e.st = foeT(SEC_REV); e.vx = 0; Sound.sfx('rumble'); }
  }
  const was = e.vx, hit = moveX(e, e.vx);
  moveY(e, e.vy, false);
  if (e.state === 'rush' && hit) { e.vx = -e.face * 1.3; securityDaze(e, SEC_DIZZY); }
  else if (e.onGround && !sees && (e.state === 'walk' || e.state === 'idle')) {
    const fx = e.face > 0 ? e.x + e.w + 2 : e.x - 2;
    if (hit || tileAtPx(fx, e.y + e.h + 4) === 0 || hazardAhead(e)) e.face = -e.face;
  } else if (e.onGround && was && e.state !== 'rush' && tileAtPx(was > 0 ? e.x + e.w + 1 : e.x - 1, e.y + e.h + 4) === 0) e.x -= was; // (never off an edge by itself)
  if (e.y > WORLD_H + 20) e.dead = true;
}
/** The hero's shield, or the monk's counter, met the charge. */
function securityBlocked(e) { if (e.state === 'rush') { e.vx = -e.face * 1.8; securityDaze(e, SEC_BLOCKED); } }

/** Beaten: it comes apart, and the cap is left lying there. */
function securityDown(e) {
  const rt = G.entry && G.entry.rt, x = e.x + e.w / 2;
  for (let i = 0; i < 16; i++) G.particles.push({ x: x + (Math.random() - 0.5) * 12, y: e.y + 6 + Math.random() * 12, vx: (Math.random() - 0.5) * 3.4, vy: -1.4 - Math.random() * 2, life: 40 + Math.random() * 20, max: 60, c: ['#8a94a8', '#5a6478', '#c8d0e0', '#2a2a36'][i % 4], s: i % 3 ? 2 : 3, g: 0.14 });
  Sound.sfx('shatter'); shake(4);
  if (rt && e.def) rt.props.push({ type: 'guardCap', x, y: e.y + e.h, def: e.def, t: 0, ref: {} });
}

/* ---------------- drawing ---------------- */
/** His cap: navy, a gold badge, the peak to the front. x: its middle, y: the bottom of the band. */
function drawGuardCap(d, x, y, f) {
  const at = (a, w) => (f > 0 ? x + a : x - a - w + 1);
  d.r(at(-6, 13), y - 5, 13, 3, '#1f2a48'); d.r(at(-5, 11), y - 6, 11, 1, '#33456e'); d.r(at(-5, 11), y - 2, 11, 2, '#0e1424');
  d.r(at(5, 6), y - 1, 6, 1, '#0c101c'); d.r(at(5, 5), y - 2, 5, 1, '#33456e'); d.r(at(1, 2), y - 5, 2, 3, '#f0c040'); d.r(at(1, 1), y - 5, 1, 1, '#fff0a0');
}
const SEC_LENS = { white: ['#e8f4ff', '#8ab8d8'], amber: ['#ffc040', '#a86a10'], red: ['#ff4a3a', '#8a1a14'], off: ['#4a5264', '#2a3040'] };
/** 26 x 32, its wheels on the bottom row but one; the arm and the baton are drawn live. */
function securitySprites() {
  const body = (lens, wheel, cap) => makeSprite(26, 32, (d) => {
    const [L, LD] = SEC_LENS[lens];
    for (const x of [6, 15]) { d.disk(x + 2, 28, 3, '#23232e'); d.disk(x + 2, 28, 1, '#7a8298'); const [px, py] = [[2, 26], [4, 28], [2, 30], [0, 28]][wheel]; d.p(x + px, py, '#c8d0e0'); }
    d.r(5, 24, 16, 3, '#3a4252'); d.r(5, 24, 16, 1, '#5a6478');
    d.r(5, 12, 16, 12, '#8a94a8'); d.r(5, 12, 3, 12, '#b8c2d4'); d.r(5, 12, 1, 12, '#dce4f0'); d.r(18, 12, 3, 12, '#5a6478'); d.r(5, 23, 16, 1, '#4a5264'); // the drum
    d.r(6, 9, 14, 3, '#a8b2c4'); d.r(7, 8, 12, 1, '#c8d0e0'); d.r(17, 9, 3, 3, '#6a7488'); // its head
    d.r(9, 12, 12, 4, '#14141e'); d.r(15, 12, 4, 4, LD); d.r(16, 12, 3, 3, L); if (lens !== 'off') d.p(16, 12, '#ffffff'); // the lens
    d.r(8, 18, 6, 4, '#1f2a48'); d.r(8, 18, 6, 1, '#33456e'); d.r(10, 19, 2, 2, '#f0c040'); // his badge, stuck on
    d.r(15, 19, 4, 1, '#4a5264'); d.r(15, 21, 4, 1, '#4a5264'); d.p(6, 14, '#5a6478'); d.p(6, 21, '#5a6478');
    if (cap === 'on') drawGuardCap(d, 13, 9, 1); else drawGuardCap(d, 15, 12, 1); // (knocked down over its eye)
  });
  const set = {};
  for (const lens of ['white', 'amber', 'red']) set[lens] = [0, 1, 2, 3].map((w) => body(lens, w, 'on'));
  set.off = [body('off', 0, 'on')]; set.dizzy = [body('off', 0, 'down')];
  return set;
}

function drawSecurity(g, e, x, y, pick) {
  if (!Spr.security) Spr.security = securitySprites();
  const st = e.state, open = st === 'stuck' || st === 'dizzy', el = e.elite ? 1 : 0;
  const lens = st === 'raise' || st === 'rev' ? (e.t % 8 < 5 ? 'amber' : 'white') : st === 'rush' || st === 'slam' ? 'red' : st === 'dizzy' ? 'dizzy' : st === 'stuck' ? 'off' : st === 'up' ? (e.t % 6 < 3 ? 'off' : 'white') : 'white';
  const set = Spr.security[lens], spin = st === 'rev' ? e.t >> 1 : Math.floor((e.x * e.face) / 3), wheel = set.length > 1 ? ((spin % 4) + 4) % 4 : 0;
  const jx = st === 'rev' ? (G.t % 4 < 2 ? 1 : 0) - e.face : st === 'stuck' ? (e.st % 22 > 15 ? (G.t % 4 < 2 ? 1 : 0) : 0) : 0, lean = st === 'rush' ? e.face : 0;
  const X = x + (e.w >> 1) - 13 + jx, Y = y + e.h - 31 - el * 2;
  if (st === 'rush') { g.globalAlpha = 0.35; g.drawImage(pick(set[wheel]), X - e.face * 7, Y); g.globalAlpha = 1; }
  drawBaton(g, e, x + (e.w >> 1) + jx, y - el, true);
  g.drawImage(pick(set[wheel]), X + lean, Y + (st === 'dizzy' && e.st > 100 ? 1 : 0));
  drawBaton(g, e, x + (e.w >> 1) + jx, y - el, false);
  if (st === 'dizzy') drawStunStars(g, { x: e.x, y: e.y - 6, w: e.w, stunT: e.st }, e.x - x, e.y - y);
  if (open && G.t % 20 < 12) drawText(g, 'VULNERABLE!', x + e.w / 2, y - (st === 'dizzy' ? 32 : 18), '#a0ffa0', { align: 'center', outline: '#140c1c' });
}
/** Its arm and the baton: held low on its rounds, up behind the cap for the blow, down in the floor after it. far: the part
 *  that goes behind the drum. */
function drawBaton(g, e, cx, y, far) {
  const st = e.state, f = e.face || 1, d = painter(g), O = '#140c1c';
  let a = 2.5; // from straight up, toward the way it faces
  if (st === 'raise') { const p = clamp(1 - e.st / Math.max(1, e.raiseLen || 36), 0, 1), u = Math.min(1, p * 1.7); a = 2.5 - 3.2 * (1 - (1 - u) * (1 - u)); if (p > 0.6) a += Math.sin(G.t * 1.7) * 0.05; }
  else if (st === 'slam') a = -0.7 + 2.75 * clamp(e.strikeT / 3, 0, 1);
  else if (st === 'stuck') a = 2.05 + (e.st % 22 > 15 ? Math.sin(G.t * 1.6) * 0.05 : 0);
  else if (st === 'rush') a = 1.5; else if (st === 'dizzy') a = 2.9 + Math.sin(G.t * 0.1) * 0.1;
  const back = Math.sin(a) < 0; // (behind the cap at the top of its swing)
  if (back !== far) return;
  const sx = cx + f * 7, sy = y + 10, dx = Math.sin(a) * f, dy = -Math.cos(a), hx = sx + dx * 6, hy = sy + dy * 6;
  if (st === 'slam') { // the arc of the blow
    g.globalAlpha = 0.8 * (1 - clamp((e.strikeT - 3) / 6, 0, 1));
    for (let q = -0.7; q <= Math.min(a, 2.05); q += 0.07) d.r(Math.round(sx + Math.sin(q) * f * 21), Math.round(sy - Math.cos(q) * 21), 2, 2, q > a - 0.6 ? '#ffffff' : '#ffb0a0');
    g.globalAlpha = 1;
  }
  const rod = (r0, r1, w, c) => { for (let r = r0; r <= r1; r += 0.5) d.r(Math.round(sx + dx * r - (w - 1) / 2), Math.round(sy + dy * r - (w - 1) / 2), w, w, c); };
  rod(0, 6, 5, O); rod(6, 20, 5, O); rod(0, 6, 3, '#6a7488'); rod(7, 20, 3, st === 'raise' && G.t % 8 < 4 ? '#7a4a18' : '#33333f');
  for (let r = 8; r <= 19; r++) d.p(Math.round(sx + dx * r - dy * f), Math.round(sy + dy * r + dx * f), '#6a6a7a'); // the light along it
  d.r(Math.round(hx) - 2, Math.round(hy) - 2, 5, 5, O); d.r(Math.round(hx) - 1, Math.round(hy) - 1, 3, 3, '#b8c2d4'); // the grip
  if (st === 'stuck') { const tx = Math.round(sx + dx * 21), ty = Math.round(sy + dy * 21); d.r(tx - 5, ty + 2, 4, 1, '#140c1c'); d.r(tx + 2, ty + 2, 5, 1, '#140c1c'); d.r(tx - 3, ty + 3, 2, 1, '#140c1c'); d.r(tx + 4, ty + 3, 1, 2, '#140c1c'); } // cracks in the floor
}

/** One tile of an office partition (`I`): glass in a metal frame. top, foot: its ends. */
function drawGlass(g, x, y, top, foot) {
  const d = painter(g);
  g.globalAlpha = 0.16; d.r(x + 3, y, 10, 16, '#a8dcf0'); g.globalAlpha = 0.5;
  for (let q = 0; q < 5; q++) d.r(x + 10 - q, y + 2 + q * 2, 1, 2, '#e8faff'); for (let q = 0; q < 3; q++) d.r(x + 6 - q, y + 8 + q * 2, 1, 2, '#e8faff');
  g.globalAlpha = 1;
  for (const q of [1, 12]) { d.r(x + q, y, 3, 16, '#140c1c'); d.r(x + q + 1, y, 1, 16, '#8a94a8'); }
  if (top) { d.r(x, y, 16, 4, '#140c1c'); d.r(x + 1, y + 1, 14, 2, '#a8b2c4'); d.r(x + 1, y + 1, 14, 1, '#dce4f0'); } else { d.r(x + 2, y, 12, 1, '#5a6478'); }
  if (foot) { d.r(x, y + 12, 16, 4, '#140c1c'); d.r(x + 1, y + 13, 14, 2, '#6a7488'); }
}
/** The break area by the elevator: a small table, and the chair the guard had, his jacket still over it and his coffee
 *  gone cold. */
function drawBreakTable(d, x, y) {
  const O = '#140c1c';
  d.r(x - 12, y - 13, 25, 4, O); d.r(x - 11, y - 12, 23, 2, '#b8b0a0'); d.r(x - 11, y - 12, 23, 1, '#e0dacc'); d.r(x - 1, y - 9, 3, 8, O); d.r(x, y - 9, 1, 8, '#7a8298'); d.r(x - 6, y - 2, 13, 2, O); d.r(x - 5, y - 2, 11, 1, '#7a8298');
  d.r(x + 3, y - 19, 7, 7, O); d.r(x + 4, y - 18, 5, 6, '#e8e4dc'); d.r(x + 4, y - 18, 5, 1, '#2e1c12'); d.r(x + 10, y - 17, 2, 4, O); d.p(x + 10, y - 16, '#e8e4dc'); d.r(x + 5, y - 15, 3, 2, '#33456e'); // the mug: no steam
  d.r(x - 9, y - 14, 8, 2, '#d8d0b8'); d.r(x - 9, y - 14, 8, 1, '#f4f0e0'); d.r(x - 8, y - 14, 5, 1, '#8a8470'); // a newspaper, folded
}
function drawGuardChair(d, x, y) {
  const O = '#140c1c';
  d.r(x + 3, y - 21, 5, 15, O); d.r(x + 4, y - 20, 3, 13, '#2a2a36'); d.r(x - 6, y - 9, 13, 4, O); d.r(x - 5, y - 8, 11, 2, '#44445a'); d.r(x - 5, y - 8, 11, 1, '#5c5c76');
  d.r(x - 1, y - 5, 3, 4, O); d.r(x, y - 5, 1, 3, '#7a8298'); d.r(x - 6, y - 2, 13, 2, O); d.r(x - 5, y - 2, 11, 1, '#7a8298');
  d.r(x + 1, y - 22, 9, 14, O); d.r(x + 2, y - 21, 7, 12, '#33456e'); d.r(x + 2, y - 21, 7, 2, '#4a5e8c'); d.r(x + 2, y - 21, 1, 12, '#4a5e8c'); d.r(x + 7, y - 19, 2, 10, '#24324f'); d.r(x + 4, y - 17, 2, 2, '#f0c040'); d.r(x + 1, y - 10, 2, 3, '#33456e'); // the jacket
}
