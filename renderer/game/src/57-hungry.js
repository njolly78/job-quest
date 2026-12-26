/* ==================== The hungry slime (a rough version, one of them: Level 1's first slime) ====================
 * (user 2026-12-26: "we don't currently have a reason for killing all the enemies in a level", then "we could just have a cut
 * scene showing a slime eating a coin off the ground", then "Yes, in play".) It waits until it and the coins by it are all on
 * the screen, slides over them and swallows them one by one, a little bigger for each, and they float about inside it. Beat it
 * and they pop out and fly to the hero. They are the level's own coins (they count for "collect every coin"), so however it goes,
 * lava or a pit too, they come back. In a map it is the letter z, with its coins on the same floor beside it. */
const HUNGRY_REACH = 7 * TILE, HUNGRY_WAIT = 14; // px to a coin it wants; frames it has been on the screen before it goes
const HUNGRY_SPEED = 1, HUNGRY_GULP = 16;        // px a frame on its way to one; frames it stops to swallow it
const HUNGRY_NEAR = 44, HUNGRY_LONG = 420;       // px: a hero this close sets it off; frames before it gives up
/** The coins it can get at, the nearest first. */
function hungryMeal(e, rt) {
  const x = e.x + e.w / 2, foot = e.y + e.h, d = (c) => Math.abs(c.x - x);
  return rt.coins.filter((c) => !c.taken && !(c.in && coinInside(c, rt)) && c.vx == null && d(c) < HUNGRY_REACH && c.y < foot && c.y > foot - TILE).sort((a, b) => d(a) - d(b));
}
/** One frame of its meal. False when there is nothing (left) to eat: it is a slime like the others. */
function hungryStep(e) {
  if (e.meal === 'done') return false;
  const rt = G.entry.rt, h = G.hero, x = e.x + e.w / 2;
  if (e.gulp > 0) { e.gulp--; walkerPhysics(e, 0); return true; }
  const left = hungryMeal(e, rt), c = left[0];
  e.mealT = (e.mealT || 0) + 1;
  if (!c || e.mealT > HUNGRY_LONG) { e.meal = 'done'; return false; }
  if (e.st === 0) e.face = c.x > x ? 1 : -1;
  if (e.meal !== 'eat') {
    const on = (l, r) => l > G.cam.x + 2 && r < G.cam.x + W - 2, seen = !G.card && on(e.x, e.x + e.w) && left.every((q) => on(q.x - 4, q.x + 4));
    walkerPhysics(e, 0);
    e.seen = seen ? (e.seen || 0) + 1 : 0; e.mealT = 0;
    if (e.seen > HUNGRY_WAIT || e.flash > 0 || Math.abs(h.x + h.w / 2 - x) < HUNGRY_NEAR) e.meal = 'eat';
    return true;
  }
  walkerPhysics(e, HUNGRY_SPEED);
  if (Math.abs(e.x + e.w / 2 - c.x) <= 3 && e.onGround) {
    c.in = e; (e.belly = e.belly || []).push(c); e.gulp = HUNGRY_GULP;
    e.x -= 1; e.w += 2; e.y -= 2; e.h += 2; // (as big as it looks)
    Sound.sfx('gulp');
  }
  return true;
}
/** Is this coin still inside? Beaten or fallen, its slime lets go of it, and it flies to the hero (updateCoins). A slime that is there
 *  afresh after a death hasn't eaten yet: the coin is where it lay. */
function coinInside(c, rt) {
  const e = c.in;
  if (!e.dead && rt.enemies.includes(e)) return true;
  c.in = null;
  if (e.dead) {
    const i = e.belly.indexOf(c), n = e.belly.length;
    c.x = e.x + e.w / 2; c.y = e.y + 4; c.magnet = 0; c.vx = (i - (n - 1) / 2) * 1.3; c.vy = -3.4 - (i % 2) * 0.6;
    if (i === 0) Sound.sfx('loot');
  }
  return false;
}
/** Placeholder art: the slime with one, two or three coins' worth of room, standing, squashed and stretched. */
function fatSlime(n, pose) {
  const S = (Spr.fatSlime = Spr.fatSlime || {}), key = n + ':' + pose;
  return S[key] || (S[key] = makeSprite(28, 24, (d) => {
    const rx = [7, 9, 10][n - 1] + [0, 1, -1][pose], top = 22 - [12, 14, 16][n - 1] + [0, 2, -1][pose], ry = 6, cx = 14, cy = top + ry;
    d.ellipse(cx, cy, rx, ry, '#36b89a'); d.r(cx - rx, cy, rx * 2 + 1, 23 - cy, '#36b89a');
    d.r(cx - rx + 1, top + 5, rx * 2 - 1, 17 - top, '#7fe6cc'); // clear, so the coins show
    d.r(cx - rx, 22, rx * 2 + 1, 1, '#22806a'); d.r(cx + rx, cy, 1, 22 - cy, '#28927a');
    d.r(cx - rx + 3, top + 1, 3, 1, '#b4f4e0');
    d.r(cx - rx + 1, top + 3, rx * 2 - 1, 2, '#26304a'); d.r(cx - rx + 1, top + 3, rx * 2 - 1, 1, '#3a4868');
  }));
}
function drawFatSlime(g, e, x, y, pick) {
  const n = Math.min(3, e.belly.length), pose = e.gulp > 0 ? (e.gulp > HUNGRY_GULP / 2 ? 1 : 2) : e.st > 0 ? 1 : [0, 1, 0, 2][Math.floor(e.t / 8) % 4];
  const cx = x + e.w / 2, foot = y + e.h, top = foot - 1 - [12, 14, 16][n - 1] + [0, 2, -1][pose], span = [7, 9, 10][n - 1] - 2;
  g.drawImage(pick(fatSlime(n, pose)), Math.round(cx - 14), foot - 23);
  if (e.flash > 0 && e.flash % 2) return;
  const at = [[0], [-4, 4], [-6, 0, 6]][n - 1];
  at.forEach((dx, i) => g.drawImage(Spr.coin[(Math.floor(e.t / 9) + i) % 4].r, Math.round(cx + dx - 4), foot - 10 - (n === 3 && i === 1 ? 2 : 0) + Math.round(Math.sin(e.t * 0.09 + i * 2))));
  const led = Math.floor(e.t / 3) % (span * 2); // its light, going to and fro
  g.fillStyle = '#ff3a3a'; g.fillRect(Math.round(cx - span + (led < span ? led : span * 2 - led) * 2), top + 3, 2, 1);
}
