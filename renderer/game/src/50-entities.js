/* ==========================================================================
 * 50-entities.js — hero classes + kits, projectiles, enemies, particles.
 * Entity positions are the top-left of the hitbox in world px.
 * ======================================================================== */

const CLASS_DEFS = {
  knight: { name: 'Knight', hearts: 6, speed: 1.4 },
  ranger: { name: 'Ranger', hearts: 4, speed: 1.9 },
  rogue: { name: 'Rogue', hearts: 4, speed: 2.2 },
  wizard: { name: 'Wizard', hearts: 4, speed: 1.6 },
  monk: { name: 'Monk', hearts: 5, speed: 1.9 },
};
// +50% on 2026-12-18 (user request): ranger 72, rogue 24, wizard 45, monk 40 before
// the rogue's hit and run (user request 2026-12-18): a blade hit that lands lets the rogue slip past for a moment
// (touching an enemy doesn't hurt) and shoves the enemy about a tile away; a forward swing from behind is a backstab
const ROGUE_SLIP = 12, ROGUE_KB = 3, BACKSTAB_MUL = 2;
/* A foe backstabbed can't be backstabbed again for BACKSTAB_CD frames (user report 2026-12-22: "Rogue can spam backstab
 * too much, maybe make it have an internal cooldown", then "Just make it a per-enemy backstab cooldown": with the dash,
 * 70-96% of its hits were backstabs, one or two after every dash). No "BACKSTAB!" over it now, only its damage in red;
 * the rogue's dagger glints while a swing would backstab (backstabReady, drawHero). */
const BACKSTAB_CD = 72;
/** The rogue's swing (the stab's hit area: meleeHit) would land on the back of a foe whose backstab is ready. */
function rogueStabBox(h) { return { x: h.face > 0 ? h.x + h.w / 2 : h.x - 18, y: h.y + 3, w: 18 + h.w / 2, h: h.h }; }
function backstabOpen(t, h) {
  return !!(t.enemy && t.face && t.face === Math.sign(t.box.x + t.box.w / 2 - (h.x + h.w / 2)) && !(t.enemy.backAt != null && G.t - t.enemy.backAt < BACKSTAB_CD));
}
function backstabReady(h) {
  if (!h || h.cls !== 'rogue' || h.dead) return false;
  const box = rogueStabBox(h);
  return hittables().some((t) => backstabOpen(t, h) && rectsOverlap(box, t.box));
}
// the slip lasts until the rogue is clear of the foe, up to ROGUE_SLIP_MORE frames longer (user report 2026-12-22: the
// stab's shove carries the foe along ahead of the rogue, so the slip often ended with the rogue still inside it)
const ROGUE_SLIP_MORE = 18;
// the thrown dagger: its speed, and Up + special's angle above level (radians; 50 degrees reaches a foe floating
// 2-4 tiles up from 2-3 tiles away) and the twin daggers' fan either side of it
const DAGGER_SPEED = 4.6, DAGGER_UP_ANGLE = 0.87, DAGGER_TWIN_FAN = 0.12;
// The rogue's swap (CLASS-ANSWERS.md plan, step 2, user decision 2026-12-22): the special is a dash-through stab, so
// every class's special is its escape; the dagger throw moved to holding attack (a charged move) with its own recharge.
// The dash: ROGUE_DASH_LEN frames at ROGUE_DASH_SPEED (~3 tiles), untouchable for ROGUE_DASH_EVADE frames, hitting each
// foe it passes once for 1 with a small shove (so the rogue ends up behind it, ready to backstab) and cutting shots.
const ROGUE_DASH_LEN = 10, ROGUE_DASH_SPEED = 4.8, ROGUE_DASH_EVADE = 16, ROGUE_DASH_KB = 0.6, ROGUE_THROW_CD = 43;
// the turn after the dash (user report 2026-12-22: "rogue's special does not turn around to backstab"): when the dash
// ends with a foe it passed still standing behind it (within ROGUE_TURN_RANGE px), the rogue turns to face it, and for
// ROGUE_TURN_LOCK frames (1/3 s) holding the dash's direction doesn't turn it away again, so the next swing is the
// backstab (the foe still faces where the rogue came from). Pressing toward the foe, or letting go, changes nothing.
const ROGUE_TURN_RANGE = 48, ROGUE_TURN_LOCK = 20;
// The shadow flip (the rogue's mid-air jump) is untouchable for FLIP_SAFE frames, at most once in FLIP_SAFE_CD, counted
// from the flip (user 2026-12-23, "Yes, add it": it came back at every landing, so jumping and flipping without pause
// left the rogue untouchable 78-99% of the time). In between it still jumps as high, but as a plain flip: no smoke, no
// afterimages. A wisp of smoke at the feet shows it's ready again.
const FLIP_SAFE = 21, FLIP_SAFE_CD = 60;
function rogueTurnBack(h) {
  const hc = h.x + h.w / 2;
  let best = null, bd = ROGUE_TURN_RANGE;
  for (const t of hittables()) {
    if ((!t.enemy && !t.boss) || !h.hitIds.has(t.ref)) continue;
    const dx = t.box.x + t.box.w / 2 - hc;
    if (Math.sign(dx) !== -h.face || Math.abs(dx) > ROGUE_TURN_RANGE) continue;
    // each foe passed loses the rogue a moment: it keeps facing where the rogue came from (updateEnemy); bosses don't
    if (t.enemy && t.face) { t.enemy.faceLock = ROGUE_TURN_LOCK; t.enemy.lockFace = -h.face; }
    if (Math.abs(dx) <= bd) { bd = Math.abs(dx); best = t; }
  }
  if (!best) return;
  h.face = -h.face; h.turnLock = ROGUE_TURN_LOCK;
  puff(hc, h.y + h.h - 2, 4, '#3a2a5a', 0.8, 0);
}
const JUMP_CUT = 1.2; // the upward speed kept when jump is let go early (sets the short hop)
// the take-off and landing squat (user request 2026-12-22; the user chose the look only, so jumping and moving never wait
// on it): frames drawn squatting as the hero leaves the ground, and after landing (longer from a big fall)
const TAKEOFF_SQUAT = 3, LAND_SQUAT = 4, LAND_SQUAT_BIG = 7;
const BAT_GLIDE = 1.2; // the most a patrolling bat moves toward its path in a frame
// attack wind-ups (user report 2026-12-19: "enemies should have more wind up / indication of attacks"), in frames
// before FOE_SLOW: the bat's pull-back before a swoop, the warlock's glowing staff before a rune, the goblin's throw
const BAT_WINDUP = 26, WARLOCK_WINDUP = 22, GOBLIN_WINDUP = 22;
// Enemy and boss attacks and shots play 10% slower (user request 2026-12-18: the game felt a little too fast; slowing
// the whole loop to 54 updates/s was choppy). Each attack runs like a slow-motion copy of itself: wind-ups, shot gaps,
// recoveries and the pauses between attacks take foeT(n) frames instead of n, an attack's own lunge or dash moves at
// FOE_SLOW of its speed, and an enemy shot advances FOE_SLOW of a step each frame (p.ts), so it keeps its path and range.
// Walking, patrolling and flying about are unchanged, and so are hazards and the hero's own shots.
const FOE_SLOW = 0.9;
function foeT(n) { return Math.round(n / FOE_SLOW); }
/** An easing factor k per frame, slowed to match (lerp toward a target at FOE_SLOW of the pace). */
function foeLerp(k) { return 1 - Math.pow(1 - k, FOE_SLOW); }
// a monk punch that hits nothing recovers slower (user request 2026-12-18): the next punch waits MONK_WHIFF_CD frames
// from the start of the missed one (a connecting punch can follow after 8), so mashing at the air is ~3 punches/s, not 7
const MONK_WHIFF_CD = 20;
const FLIP_LAND_GRACE = 12; // frames the ranger stays untouchable after a flip lands (user request 2026-12-18)
// special cooldowns in frames; 20% longer since 2026-12-18 (were ranger 108, rogue 36, wizard 68, monk 60).
// The monk's dash kick is 2 s (user request 2026-12-18: too powerful at 1.2 s; it is invulnerable and hits for 2)
// The rogue's is its dash since 2026-12-22 (0.8 s; the throw's own recharge is ROGUE_THROW_CD).
const SPECIAL_CD = { knight: 0, ranger: 130, rogue: 48, wizard: 82, monk: 120 };
// the knight's shield charge (user request 2026-12-18): attack while holding the shield up. A short rush with the
// shield in front that stops at the first enemy it meets: 1 damage and a big shove (about 1.5 tiles), then a moment
// where touching it can't hurt. Contact can't hurt during the rush; shots from the front are still blocked.
// CHARGE_CD is its own cooldown (the guard pips are untouched).
const CHARGE_LEN = 16, CHARGE_SPEED = 3.4, CHARGE_CD = 90;
// the shield charge stuns what it hits (user request 2026-12-19): 1 s, however far the rush (it was 0.25-0.5 s by
// distance; then "needs to last longer to take advantage of it. Increase to 1s"). Set STUN_MIN lower to bring back a
// shorter stun after a short rush. Not elites (or bosses), except the Gatekeeper: stunned even on its shield, and its
// shield drops. A stunned enemy is frozen mid-attack and harmless to touch, with stars swirling over its head.
const STUN_MIN = 60, STUN_MAX = 60;
function chargeStun(h) {
  const full = CHARGE_LEN * CHARGE_SPEED;
  return Math.round(STUN_MIN + (STUN_MAX - STUN_MIN) * clamp(Math.abs(h.x - (h.chargeX0 ?? h.x)) / full, 0, 1));
}
/**
 * The charge's impact stuns every enemy within SHIELD_BURST_R px of it, not just the one it hit (user request
 * 2026-12-19: "should hit in a small aoe to hit multiple enemies at once"). Stun only, no damage; the same exemptions
 * (stunEnemy). A ring of dust shows the area.
 */
const SHIELD_BURST_R = 24;
function shieldBurst(h, frames) {
  const cx = h.x + h.w / 2 + h.face * 10, cy = h.y + h.h / 2, R = heroFx().burstR || SHIELD_BURST_R; // (gear: 57-gear.js)
  for (const ent of G.activeList || []) for (const e of ent.rt.enemies) {
    if (e.dead) continue;
    const ex = clamp(cx, e.x, e.x + e.w), ey = clamp(cy, e.y, e.y + e.h); // the nearest point of its box
    if (Math.hypot(ex - cx, ey - cy) <= R) stunEnemy(e, frames);
  }
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    G.particles.push({ x: cx, y: cy, vx: Math.cos(a) * 1.9, vy: Math.sin(a) * 1.2, life: 12, max: 12, c: k % 2 ? '#ffe040' : '#e8e0d0', s: 1, g: 0 });
  }
}
function stunEnemy(e, frames) {
  if (!frames || e.dead || standsFirm(e)) return; // (57-security.js)
  if (e.type === 'ghost') {
    // a little Ghosting Ghost bashed by the shield stays solid and hittable through the stun, then goes
    // back to its clock when it wears off (user request 2026-12-19: "ghosting ghost should remain tangible when shield bashed",
    // "specifically the little ones"; the boss is unchanged). Only if it could be hit: faded, it is out of reach
    if (e.alpha <= 0.6) return;
    e.bashed = true; e.alpha = 1;
  }
  e.stunT = Math.max(e.stunT || 0, frames); e.warn = 0;
}
// the wizard's fireball bursts where it hits (user request 2026-12-18): 1 damage to everything else in a small blast
const FIRE_BURST_W = 30, FIRE_BURST_H = 24;

/* ---------------- particles ---------------- */
function puff(x, y, n, col, spread, up) {
  for (let i = 0; i < n; i++) {
    G.particles.push({ x, y, vx: (Math.random() - 0.5) * (spread || 1.6), vy: -Math.random() * (up || 0.8), life: 18 + Math.random() * 10, max: 28, c: col || '#e8e0d0', s: Math.random() < 0.4 ? 2 : 1, g: 0.02 });
  }
}
function sparks(x, y, n, cols, speed) {
  cols = cols || ['#ffffff', '#fff0a0', '#ffc040'];
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = (speed || 2) * (0.4 + Math.random());
    G.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 0.5, life: 14 + Math.random() * 12, max: 26, c: cols[i % cols.length], s: 1, g: 0.08 });
  }
}
function floatText(x, y, text, col, big) {
  G.particles.push({ x, y, vx: 0, vy: -0.6, life: 50, max: 50, text: typeof text === 'number' ? dmgLabel(text) : String(text), c: col || '#ffffff', big: !!big, g: 0.01 });
}
function shake(amount) { G.cam.shake = Math.max(G.cam.shake, (amount * SCREEN.shake) / 100); } // (the settings menu: 76-settings.js)
/* Hitstop (freeze frames). A small one (under HITSTOP_BIG: a hit, a kill, a burst) is skipped if a freeze ran within
 * HITSTOP_GAP frames, unless it's the same frame (user report 2026-12-22: the monk's dash kick through a crowd "creates
 * a noticeable frame rate lag": it hits and kills each foe on a different frame, and the freezes chained, 20 frozen
 * frames in 35 with five slimes). Getting hurt, a guard break and a counter always freeze. */
const HITSTOP_BIG = 5, HITSTOP_GAP = 8;
function hitstop(frames) {
  if (frames < HITSTOP_BIG && G.t !== G.stopAt && G.t < (G.stopEnd || -99) + HITSTOP_GAP) return;
  G.hitstop = Math.max(G.hitstop, frames); G.stopAt = G.t; G.stopEnd = Math.max(G.stopEnd || 0, G.t + frames);
}

/* ---------------- collision helpers ---------------- */
function boxSolid(x, y, w, h) {
  // true if the box overlaps any solid (type 1) tile
  for (let px = x; px < x + w; px += 8) {
    for (let py = y; py < y + h; py += 8) if (tileAtPx(px, py) === 1) return true;
    if (tileAtPx(px, y + h - 1) === 1) return true;
  }
  for (let py = y; py < y + h; py += 8) if (tileAtPx(x + w - 1, py) === 1) return true;
  return tileAtPx(x + w - 1, y + h - 1) === 1;
}

/* Off a sinking lily pad: up to PAD_STEP px down, whoever stands on it steps up onto the next pad or the bank as they walk
 * into it (user 2026-12-23: pads "should still be a hazard, just a minor one"). A pad is down about 6 px (9 into a gust of wind) by the time a run
 * has crossed it, so without this a run went in under the next pad. Deeper than that, it takes a jump. */
const PAD_STEP = 11;
const onPad = (e) => !!(e.onMover && e.onMover.type === 'lily');
function moveX(e, dx) {
  if (!dx) return false;
  e.x += dx;
  if (onPad(e)) {
    const x = dx > 0 ? e.x + e.w - 0.01 : e.x, foot = e.y + e.h, top = Math.floor((foot - 2) / TILE) * TILE;
    if (tileAtPx(x, foot - 2) === 1 && foot - top <= PAD_STEP && !boxSolid(e.x, top - e.h, e.w, e.h)) { e.y = top - e.h; e.onMover = null; return false; }
  }
  const ys = [e.y + 1, e.y + e.h / 2, e.y + e.h - 2];
  if (dx > 0) {
    const rx = e.x + e.w;
    for (const y of ys) if (tileAtPx(rx - 0.01, y) === 1) { e.x = Math.floor((rx - 0.01) / TILE) * TILE - e.w; return true; }
  } else {
    for (const y of ys) if (tileAtPx(e.x, y) === 1) { e.x = (Math.floor(e.x / TILE) + 1) * TILE; return true; }
  }
  return false;
}

function moveY(e, dy, useMovers) {
  const prevBottom = e.y + e.h;
  const oneWay = !(e.dropT > 0); // the hero is dropping through a platform (SPEC 7.9)
  e.y += dy;
  e.onGround = false;
  const xs = [e.x + 1, e.x + e.w / 2, e.x + e.w - 1];
  if (dy >= 0) {
    const by = e.y + e.h;
    for (const x of xs) {
      const t = tileAtPx(x, by - 0.01);
      const top = Math.floor((by - 0.01) / TILE) * TILE;
      if (t === 1 || (oneWay && t === 2 && prevBottom <= top + 0.5)) { e.y = top - e.h; e.vy = 0; e.onGround = true; e.onMover = null; return; }
    }
    if (useMovers && oneWay) {
      for (const m of activeMovers()) {
        if (m.sunk) continue;
        if (e.x + e.w > m.x && e.x < m.x + m.w && prevBottom <= m.y + (m.type === 'lily' && onPad(e) ? PAD_STEP : 1.5) && e.y + e.h >= m.y) {
          e.y = m.y - e.h; e.vy = 0; e.onGround = true; e.onMover = m; return;
        }
      }
    }
    e.onMover = null;
  } else {
    for (const x of xs) if (tileAtPx(x, e.y) === 1) { e.y = (Math.floor(e.y / TILE) + 1) * TILE; e.vy = 0; return; }
  }
}

/* ---------------- hero ---------------- */
// The knight's guard (SPEC 7.1, reworked 2026-12-18): 3 pips, one used per blocked attack; 1 s after the last block
// they refill at 1 per second. Using the last pip breaks the guard.
const GUARD_MAX = 3;
const GUARD_REGEN_WAIT = 60;  // 1 s after the last blocked hit before a pip comes back (was 2 s; user 2026-12-18)
// One attack, one heart (user 2026-12-18): a move that touches the hero again and again (a hydra head's bite and
// hold, a volley of shots from one move) takes at most one heart or one guard pip. Callers pass opts.move, a key
// for that one move; the key is remembered for MOVE_MEMORY frames.
const MOVE_MEMORY = 180;
const BLOCK_COOL = 30; // after a counted block, touches in the next 0.5 s are absorbed for free

// The box that takes hits (user report 2026-12-18: a shot passed through the wizard's head). The collision box
// (h.y) stops at the neck; each class's head is drawn above it, so hits count from HEAD_TOP px above the box: the
// top of the helmet, hood or headband, or the wizard's hat band (the hat's tip and the knight's plume don't count).
// Ducking (hold Down on the ground) lowers the head DUCK_DROP px, and the box with it, so shots at head height pass.
const HEAD_TOP = { knight: -5, ranger: -6, rogue: -6, wizard: -7, monk: -5 };
const DUCK_DROP = 5;
function heroHurtBox(h) {
  const top = (HEAD_TOP[h.cls] || -5) + (h.duck ? DUCK_DROP : 0);
  return { x: h.x, y: h.y + top, w: h.w, h: h.h - top };
}
const GUARD_REGEN_STEP = 60;  // then 1 pip per second
function guardStep() { return snackOn('energy') ? Math.round(GUARD_REGEN_STEP * ENERGY_CD) : GUARD_REGEN_STEP; } // (58-snacks.js)
function shieldChargeCd() { return Math.round(CHARGE_CD * heroFx().spCd * (snackOn('energy') ? ENERGY_CD : 1)); }
const GUARD_STAGGER = 60;     // 1 s stagger on a guard break
const GUARD_COOLDOWN = 240;   // stagger + 3 s before the shield can be raised again

function makeHero(cls, x, y) {
  const def = CLASS_DEFS[cls] || CLASS_DEFS.knight;
  return {
    cls, x: x - 5, y: y - 18, w: 10, h: 18, vx: 0, vy: 0, face: 1, onGround: false, onMover: null,
    coyote: 0, jumpBuf: 0, airJumps: 0, hearts: maxHeartsFor(cls), maxHearts: maxHeartsFor(cls), // (gear and level hearts: 57-gear.js)
    inv: 0, hurtT: 0, atkT: 0, atkLen: 1, atkKind: '', atkCd: 0, spCd: 0, combo: 0, comboT: 0, punchLanded: false,
    blocking: false, dashT: 0, blinkT: 0, gliding: false, flipT: 0, flipLen: 18, flipDir: 1, hitIds: new Set(),
    windT: 0, evadeT: 0, duck: false, drinkT: 0, drinkBuf: 0, drinkMore: false, drinkKeep: {}, drinks: flaskTier(), temp: 0, movesHit: new Map(), backflip: 0, flipVx: 0, volleyAt: 0, flipGrace: 0, slipT: 0, chargeT: 0, chargeCd: 0, pogoT: 0, stagger: 0, shieldCd: 0, guard: guardMax({ cls }), guardWait: 0, guardRegen: 0, blockCool: 0, flashT: 0,
    dropT: 0, slowT: 0, sinkT: 0, surface: null, pwrT: 0, pwrReady: false, readyT: 0, holdT: 0, relAtk: 0, atkBuf: 0, heldPress: {}, aimHeld: '', counterHit: false, turnLock: 0, recoilT: 0, recoilV: 0, throwCd: 0, flipCd: 0, dived: false, takeoffT: 0, landT: 0,
    animT: 0, stride: 0, dead: 0, runDust: 0, safe: { x, y }, wasGround: false, fallPeak: 0,
  };
}

function heroCenter() { const h = G.hero; return { x: h.x + h.w / 2, y: h.y + h.h / 2 }; }

/** Gravity right now: light while a Reorg Warlock's spell is active (SPEC 7.8). */
function gravityMul() { return G.spell ? PHYS.lowGrav : 1; }
function gravityNow() { return PHYS.g * gravityMul(); }

/** Is the hero standing on something thin it can drop through (one-way tile or moving platform)? */
function onThinFloor(h) {
  if (!h.onGround) return false;
  if (h.onMover) return true;
  const fy = h.y + h.h + 1;
  const a = tileAtPx(h.x + 1, fy), b = tileAtPx(h.x + h.w - 1, fy);
  return a !== 1 && b !== 1 && (a === 2 || b === 2);
}

// after a fall into a pit the hero stands still for 0.5 s, whatever is held (user request 2026-12-19: "players
// holding the direction keys can accidentally fall back down the same hole"). Not after the last heart (death).
const PIT_FREEZE = 30;

/* ---- charge attacks: the shared part (CLASS-ANSWERS.md plan, step 1, user decision 2026-12-22) ----
 * Tapping attack is unchanged: the attack fires on the press. Keep holding and, CHARGE_TIME[cls][0] frames after the
 * press, the hero starts charging (a glow builds; it walks at half speed, the knight stands still; jumping still
 * works). At CHARGE_TIME[cls][1] it's ready (a flash and a chime). Letting go when ready sets off the class's charged
 * move, CHARGE_MOVES[cls](h, aim), aimed by Up, or Down in the air; letting go earlier adds nothing. Taking a hit,
 * the special, the knight's shield, a dash or flip, or a fall into a pit cancels it, and it needs a fresh press.
 * Every class has one (plan steps 2-5): the rogue's throw, the knight's stab, the wizard's great fireball, the ranger's
 * stagger arrow, and the monk's counter stance (armed while ready: hurtHero turns a hit into its counter-palm). */
const CHARGE_TIME = { knight: [18, 42], ranger: [18, 42], rogue: [10, 21], wizard: [18, 54], monk: [14, 30] }; // [glow, ready]
const CHARGE_MOVES = { rogue: rogueThrow, knight: knightStab, wizard: greatFireball, ranger: staggerArrow, monk: monkPalm };
// a charge can't be ready while its move is recharging: CHARGE_WAIT[cls](h) true holds it just short of ready
const CHARGE_WAIT = { rogue: (h) => h.throwCd > 0 };
function chargeTime(h) { return CHARGE_TIME[h.cls] || CHARGE_TIME.knight; }
/** Is the hero charging (holding attack past the glow point)? */
function heroCharging(h) { return h.pwrT >= chargeTime(h)[0]; }
function cancelCharge(h) { h.pwrT = 0; h.pwrReady = false; h.readyT = 0; }
// the ranger's perfect release (user request 2026-12-22: "specific timing can increase damage"): letting go within
// PERFECT_WINDOW frames of the ready flash (0.2 s; 8 frames until 2026-12-23, "give the perfect charge a slightly bigger
// window") looses a perfect stagger arrow (staggerArrow, perfect)
const PERFECT_WINDOW = 12;
const PERFECT_GOLD = '#ffc830';
const PERFECT_LEAD = 30; // (the approach ring's frames before the window, 70-render.js: half a second to see it coming)
function perfectRelease(h) { return h.cls === 'ranger' && h.pwrReady && h.readyT < PERFECT_WINDOW; }
// the longest a charge can be held (user decision 2026-12-22: "charge attacks should have a max hold time. 2s to
// start"): CHARGE_MAX_HOLD frames from the press, then the move goes off by itself if it was ready (else it lapses);
// holding on does nothing more until a fresh press. The monk's counter stance ends then too, in a plain palm.
const CHARGE_MAX_HOLD = 120;
const RELEASE_BUF = 20; // (frames a let-go-early attack waits for the last attack's recovery: h.relAtk, handleAttack)
/* An attack press is kept until the hero can attack again and ATK_BUF frames more: pressed while the last attack is
 * still recovering, however long that is, or during a hit's pause (hitstop, which runs no hero step), it comes out as
 * soon as the hero can attack (one press, one attack: a second press only renews it) (user report 2026-12-22: "3rd
 * keypress needs buffer. The window to read it is too small and misses inputs"; a press during the recovery was
 * dropped, and one during the pause after the second hit, just when the third is pressed, was never read at all). */
const ATK_BUF = 10;
function updateCharge(h, inp, ctrl) {
  if (!CHARGE_MOVES[h.cls] || heroRank() < 1 || h.bare || inp === NO_INPUT || inp.frozen || !ctrl || h.chargeT > 0 || h.dashT > 0 || h.backflip > 0 || h.blocking || inp.pressed.special) { cancelCharge(h); return; }
  if (inp.pressed.attack) { h.pwrT = 1; h.pwrReady = false; h.holdT = 1; return; }
  if (h.pwrT === 0) return;
  if (inp.held.attack && ++h.holdT < CHARGE_MAX_HOLD) {
    if (h.pwrT < chargeTime(h)[1]) h.pwrT++;
    if (h.pwrReady) h.readyT++; // frames since the ready flash (the ranger's perfect window)
    if (h.pwrT >= chargeTime(h)[1] && !h.pwrReady && !(CHARGE_WAIT[h.cls] && CHARGE_WAIT[h.cls](h))) {
      h.pwrReady = true; h.readyT = 0; Sound.sfx('chargeReady');
      sparks(h.x + h.w / 2, h.y + h.h / 2, 8, ['#ffffff', '#fff0a0'], 1.4);
    }
    return;
  }
  // let go (or held to CHARGE_MAX_HOLD)
  const ready = h.pwrReady, perfect = perfectRelease(h), charging = heroCharging(h);
  cancelCharge(h);
  // let go while charging but before ready: a plain attack, as soon as the last one allows (user request 2026-12-22:
  // "a failed charge attack should still release a regular attack if the button is lifted mid charge"); a tap let go
  // before the glow has had its attack on the press
  if (!ready) { if (charging && !inp.held.attack) h.relAtk = RELEASE_BUF; return; }
  const aim = inp.held.up ? 'up' : inp.held.down && !h.onGround ? 'down' : '';
  h.hitIds = new Set();
  CHARGE_MOVES[h.cls](h, aim, perfect);
}
// a chasing Unpaid Intern Imp at a pit crouches IMP_CROUCH frames, then leaps for the far side: up at IMP_LEAP_VY,
// across at what lands it ~10 px past the edge, at most IMP_LEAP_VX_MAX (clears ~6 tiles on the level)
const IMP_CROUCH = 30, IMP_LEAP_VY = 4.4, IMP_LEAP_VX_MAX = 3.2;
/**
 * The first pit (or water: no ground) within `reach` px of x, the way `face` points: { near, far, farY }, in px from x
 * (far: where the ground comes back, or null if not within 200 px; farY: that ground's top), or null.
 */
function pitAhead(x, face, reach) {
  for (let s = 6; s <= reach; s += 6) {
    if (groundYAt(x + face * s) != null) continue;
    let f = s;
    while (f < s + 200 && groundYAt(x + face * f) == null) f += 2;
    return f < s + 200 ? { near: s, far: f, farY: groundYAt(x + face * f) } : { near: s, far: null, farY: null };
  }
  return null;
} // (NO_INPUT, the empty input, is in 80-api.js)

/* Presses made during a hit's pause (hitstop) are kept in h.heldPress and count on the hero's next step as if made then
 * (ATK_BUF: the user report), so they start a charge, fill the attack buffer, or jump. */
const HELD_PRESSES = ['attack', 'jump', 'special'];
/* How a swing or a cast slows the feet, on the ground and going forward (user 2026-12-24: "the rogue's attacks are too fluid.
 * He has no movement pauses in any swing. It should be more fluid than the knight, but it should interrupt movement at least
 * a little", then "same with wizard" and "the ranger should also slow down at least while shooting"): they kept their full speed through every one, sliding along in the attack's pose. The
 * knight's feet are planted for his whole swing (PLANTED_KINDS); these only catch, and pick up again before it is over, but
 * for the last of the string, which plants. [until this frame of it, the share of the speed], in order; '3' is the string's
 * third. The ranger only slows to a walk while he shoots, a little more for the third. Going back, or in the air, nothing is slowed, and a jump or a dash still gets out of it at any moment. */
const SWING_HITCH = {
  rogue: { stab: [[5, 0.2], [8, 0.6]], stab3: [[2, 0.2], [5, 1.2], [11, 0]], ustab: [[6, 0.2]], throw: [[5, 0.4]] }, // (the third: caught, driven in, planted)
  wizard: { cast: [[5, 0.25], [9, 0.6]], cast3: [[12, 0]], ubolt: [[10, 0]], gcast: [[12, 0]] },
  ranger: { shoot: [[10, 0.45], [15, 0.7]], shoot3: [[12, 0.25], [18, 0.6]], ushoot: [[10, 0.45]] },
};
const HITCH_BRAKE = 0.9; // px a frame, each frame: how hard the feet catch
function swingHitch(h, move) {
  const by = h.atkT > 0 && h.onGround && SWING_HITCH[h.cls];
  const steps = by && ((h.combo === 3 && by[h.atkKind + '3']) || by[h.atkKind]);
  if (!steps) return 1;
  const el = h.atkLen - h.atkT, s = steps.find((q) => el < q[0]);
  if (el <= 1) h.hitchDir = h.face; // (the way it was aimed: the ranger and wizard turn round as they back off, and that is still backing off)
  return s && move === h.hitchDir ? s[1] : 1;
}
function updateHero(inp) {
  const h = G.hero;
  if (HELD_PRESSES.some((a) => h.heldPress[a])) {
    inp = { ...inp, pressed: { ...inp.pressed } };
    for (const a of HELD_PRESSES) if (h.heldPress[a]) inp.pressed[a] = true;
    h.heldPress = {};
  }
  // the stand-still after a pit fall (PIT_FREEZE) blocks everything but jump: a held direction can't walk you back into
  // the hole, but a jump pressed during it counts at once (user report 2026-12-22: "after falling into a pit and
  // respawning, I cannot immediately jump, but I can move" - the press was thrown away, and holding didn't count)
  h.aimHeld = inp.held.up ? 'up' : inp.held.down && !h.onGround ? 'down' : ''; // (monkCounter: a hit lands outside the hero's step)
  crackStep(h); flingStep(h); // (57-promotions.js)
  if (h.freezeT > 0) { h.freezeT--; inp = { held: { jump: inp.held.jump }, pressed: { jump: inp.pressed.jump }, frozen: true }; }
  if (h.dead > 0) {
    // the hero fades out, then the death screen opens (62-death.js); h.dead stays at 1 until an option is picked
    if (h.dead > 1) h.dead--;
    else if (!G.death) openDeath();
    return;
  }
  inp = drinkStep(h, inp); drinkTip(h); benchStep(h, inp); // (58-snacks.js)
  const def = CLASS_DEFS[h.cls];
  const grav = gravityNow();
  // (the rogue's slip holds while it's still inside a foe, ROGUE_SLIP_MORE frames at most)
  if (h.slipT === 1 && h.slipMore > 0 && G.entry && G.entry.rt.enemies.some((e) => enemyHarmful(e) && rectsOverlap(e, heroHurtBox(h)))) { h.slipMore--; h.slipT = 2; }
  for (const k of ['windT', 'inv', 'hurtT', 'atkCd', 'spCd', 'comboT', 'coyote', 'jumpBuf', 'flipT', 'blinkT', 'evadeT', 'flashT', 'dropT', 'slowT', 'blockCool', 'pogoT', 'flipGrace', 'slipT', 'chargeCd', 'throwCd', 'takeoffT', 'landT']) if (h[k] > 0) h[k]--;
  if (h.flipCd > 0 && --h.flipCd === 0 && h.dead === 0) for (const s of [-1.3, -1, 1, 1.3]) G.particles.push({ x: h.x + h.w / 2 + s * 8, y: h.y + h.h - (s % 1 ? 2 : 5), vx: s * 0.15, vy: -0.4, life: 22, max: 22, c: s % 1 ? '#6a6484' : '#b8b0d4', s: 2, g: 0 }); // (the shadow flip is ready)
  if (h.atkT > 0) h.atkT--;
  if (h.stagger > 0) h.stagger--;
  if (h.shieldCd > 0) h.shieldCd--;
  // guard pips refill: wait 1 s after the last blocked hit, then 1 per second (also while knocked away)
  if (h.guard < guardMax(h)) {
    if (h.guardWait > 0) h.guardWait--;
    else if (++h.guardRegen >= guardStep()) { h.guard++; h.guardRegen = 0; }
  } else h.guardRegen = 0;
  h.animT++;
  h.stride = h.onGround && Math.abs(h.vx) > 0.3 ? h.stride + Math.abs(h.vx) : 0; // the walk's step, by the ground covered (RUN_LEG)
  const ctrl = h.hurtT <= 8 && h.stagger === 0;
  const move = ctrl ? (inp.held.right ? 1 : 0) - (inp.held.left ? 1 : 0) : 0;
  // Space / W jump. The up arrow doesn't: it aims attacks upward and uses signs and the anvil (user request 2026-12-18).
  const jumpPressed = ctrl && inp.pressed.jump;
  const jumpHeld = inp.held.jump;
  h.surface = h.onGround ? hazardSurfaceAt(h) : null;
  const sand = h.surface === 'sand', ice = h.surface === 'ice';

  // ---- knight block (hold special); not while staggered or while the shield is knocked away
  h.blocking = h.cls === 'knight' && ctrl && !h.bare && inp.held.special && h.atkT === 0 && h.shieldCd === 0;
  // ---- duck: hold Down on the ground (user request 2026-12-18). Stops you; you can still turn around.
  const wasDuck = h.duck;
  h.duck = ctrl && h.onGround && inp.held.down && !h.blocking && h.atkT === 0 && h.dropT === 0;
  if (h.duck && !wasDuck) puff(h.x + h.w / 2, h.y + h.h, 3, '#e8e0d0', 1.2, 0.2);
  if (h.stagger > 0 && h.animT % 9 === 0) G.particles.push({ x: h.x + h.w / 2 + (Math.random() - 0.5) * 10, y: h.y - 2, vx: 0, vy: -0.3, life: 14, max: 14, c: '#fff0a0', s: 1, g: 0 });
  // ---- charge attacks: hold attack (the shared part; see CHARGE_TIME)
  updateCharge(h, inp, ctrl);

  // ---- knight shield charge: attack while the shield is up (overrides movement)
  if (h.cls === 'knight' && h.chargeT === 0 && h.blocking && ctrl && inp.pressed.attack && h.chargeCd === 0 && h.atkCd === 0) {
    h.chargeT = CHARGE_LEN; h.chargeCd = shieldChargeCd(); h.hitIds = new Set(); h.chargeX0 = h.x;
    Sound.sfx('dash'); puff(h.x + h.w / 2, h.y + h.h, 5, '#e8e0d0', 1.6, 0.4);
  }
  if (h.chargeT > 0) {
    h.chargeT--; h.blocking = true; h.duck = false;
    h.vx = CHARGE_SPEED * h.face; h.vy = 0;
    if (h.animT % 3 === 0) G.particles.push({ x: h.x + h.w / 2, y: h.y + 8, vx: 0, vy: 0, life: 10, max: 10, ghost: { cls: h.cls, pose: 'sp0', face: h.face }, gx: h.x, gy: h.y });
    if (h.onGround && h.animT % 2 === 0) puff(h.x + h.w / 2 - h.face * 4, h.y + h.h, 1, '#e8e0d0', 1, 0.3);
    const shieldBox = { x: h.face > 0 ? h.x + h.w - 2 : h.x - 10, y: h.y + 1, w: 12, h: h.h - 2 };
    smashBreakables(shieldBox, h.face); // crates and pots don't stop the rush (58-economy.js)
    if (meleeHit(shieldBox, heroFx().chargeDmg || 1, 5, true)) {
      // the shield meets someone: the rush ends there, the enemy is sent flying, and everyone close by is stunned too
      shieldBurst(h, chargeStun(h));
      h.chargeT = 0; h.vx = -h.face * 0.8; h.slipT = ROGUE_SLIP; shake(2); Sound.sfx('clink');
    } else if (moveX(h, h.vx)) { h.chargeT = 0; shake(1.5); Sound.sfx('clink'); }
    moveY(h, 0.01, true);
    return finishHero(h, inp);
  }

  if (rushStep(h, inp, ctrl)) return finishHero(h, inp); // (the knight's fourth press: 57-promotions.js)

  // ---- monk dash kick and the rogue's dash-through stab (override movement)
  if (h.dashT > 0) {
    h.dashT--;
    const rogue = h.cls === 'rogue';
    h.vx = (rogue ? ROGUE_DASH_SPEED : 5) * h.face; h.vy = 0;
    if (h.animT % 2 === 0) G.particles.push({ x: h.x + h.w / 2, y: h.y + 8, vx: 0, vy: 0, life: 10, max: 10, ghost: { cls: h.cls, pose: rogue ? 'atk1' : 'kick', face: h.face, tint: rogue ? 'smoke' : undefined }, gx: h.x, gy: h.y });
    if (rogue) meleeHit({ x: h.x - 4, y: h.y + 1, w: h.w + 8, h: h.h - 2 }, 1, ROGUE_DASH_KB, false); // the whole body: each foe it passes
    else meleeHit({ x: h.face > 0 ? h.x : h.x - 12, y: h.y + 4, w: h.w + 12, h: 12 }, 2, 3, true);
    const hit = moveX(h, h.vx);
    if (hit) h.dashT = 0;
    // the rogue stops short at the end, right behind what it passed (at full speed it slid ~2 more tiles, out of reach)
    if (rogue && h.dashT === 0) { h.vx = h.face * 0.6; rogueTurnBack(h); }
    moveY(h, 0.01, true);
    return finishHero(h, inp);
  }

  // ---- drop down through a one-way or moving platform (SPEC 7.9): Down + Jump only
  const thin = onThinFloor(h);
  let dropped = false;
  if (ctrl && thin && inp.held.down && jumpPressed) {
    h.dropT = PHYS.dropFrames; h.onGround = false; h.onMover = null; h.coyote = 0; h.jumpBuf = 0;
    h.y += 1; h.vy = Math.max(h.vy, 0.6);
    puff(h.x + h.w / 2, h.y + h.h, 5, '#e8e0d0', 1.6, 0.2);
    Sound.sfx('fwip');
    dropped = true;
  }

  // ---- horizontal movement
  if (h.backflip > 0) {
    // ranger flip: committed leap (toward the held direction, or backward), facing as it started
    h.backflip--;
    h.vx = h.flipVx;
    if (h.flipLen - h.flipT === h.volleyAt && h.volleyAt > 0) { fireVolley(h); h.volleyAt = 0; }
    if (h.onGround && h.backflip < h.flipLen - 4) h.backflip = 0;
  } else {
    // a heavy finisher plants the feet (PLANTED_KINDS); any other knight or monk swing on the ground ignores the held
    // direction toward where it faces, as in Dead Cells: only the swing's own step (swingStep) carries the hero in
    const planted = h.atkT > 0 && h.onGround && (PLANTED_KINDS.has(h.atkKind) || (move === h.face && SHOVE[h.cls] && SHOVE_KINDS.has(h.atkKind)));
    const hitch = swingHitch(h, move);
    const maxSp = def.speed * hitch * (1 + heroFx().speed) * (snackOn('coffee') ? COFFEE_SPEED : 1) * (h.blocking ? 0.5 : 1) * (heroCharging(h) ? (h.cls === 'knight' ? 0 : 0.5) : 1) * (h.slowT > 0 ? 0.55 : 1) * (sand ? 0.4 : 1) * (planted ? 0 : 1);
    const acc = (h.onGround ? PHYS.accel : PHYS.airAccel) * (ice ? 0.3 : sand ? 0.6 : 1);
    if (h.turnLock > 0) h.turnLock--; // (the rogue's turn after its dash: rogueTurnBack)
    // a landed hit's recoil (startRecoil): only walking on toward the foe is held off; stepping back works as ever
    // (it runs on while nothing or forward is held, a swing's step forward too: holding back takes over)
    if (h.recoilT > 0 && (!move || move === h.face)) { h.recoilT--; h.vx = (h.recoilV * (h.recoilT + 1)) / RECOIL_FRAMES; }
    else if (move && !h.duck) {
      if (h.recoilT > 0) h.recoilT = 0; // stepping back (or away): the hero's own move takes over
      const v = h.vx * move; // speed along the input direction
      if (v < maxSp) h.vx = move * Math.min(maxSp, v + acc);
      else h.vx = move * Math.max(maxSp, v - (ice ? 0.04 : hitch < 1 ? HITCH_BRAKE : 0.3)); // bleed off extra speed (after a dash/knockback, or into a swing)
      if ((h.atkT === 0 || h.cls === 'ranger' || h.cls === 'wizard') && !(h.turnLock > 0 && move === -h.face)) { if (!h.blocking || h.face === 0) h.face = move; }
    } else {
      if (move && h.duck) h.face = move;
      const fr = h.onGround ? (ice ? 0.04 : PHYS.friction) : PHYS.friction * 0.5;
      h.vx = Math.abs(h.vx) <= fr ? 0 : h.vx - Math.sign(h.vx) * fr;
    }
  }

  // ---- jumping
  if (jumpPressed && !dropped) h.jumpBuf = PHYS.buffer;
  if (!dropped && h.jumpBuf > 0 && (h.onGround || h.coyote > 0) && h.dropT === 0) {
    h.vy = -PHYS.jumpV * heroFx().jump * (snackOn('coffee') ? COFFEE_JUMP : 1) * (sand ? 0.85 : 1) * (h.slowT > 0 ? 0.9 : 1); h.onGround = false; h.onMover = null; h.coyote = 0; h.jumpBuf = 0;
    h.sinkT = 0; h.takeoffT = TAKEOFF_SQUAT; // drawn squatting for a moment as it leaves the ground (no delay)
    Sound.sfx('jump');
    puff(h.x + h.w / 2, h.y + h.h, 4, sand ? '#e8c880' : '#e8e0d0', 1.2, 0.4);
  } else if (!dropped && jumpPressed && h.cls === 'rogue' && h.airJumps > 0 && !h.onGround && h.coyote === 0) {
    // shadow flip: the rogue's mid-air second jump, 0.35 s of invulnerability (SPEC 7.6) once a second (FLIP_SAFE_CD)
    h.vy = -PHYS.dblJumpV; h.airJumps--; h.flipT = h.flipLen = 21; h.flipDir = 1; h.jumpBuf = 0;
    const safe = h.flipCd === 0;
    if (safe) { h.evadeT = Math.max(h.evadeT, FLIP_SAFE); h.flipCd = FLIP_SAFE_CD; }
    Sound.sfx(safe ? 'shadowflip' : 'jump');
    if (!safe) puff(h.x + h.w / 2, h.y + h.h, 4, '#e8e0d0', 1.2, 0.3);
    else for (let i = 0; i < 10; i++) G.particles.push({ x: h.x + h.w / 2 + (Math.random() - 0.5) * 12, y: h.y + 4 + Math.random() * 14, vx: (Math.random() - 0.5) * 1.2, vy: (Math.random() - 0.5) * 0.8, life: 22 + Math.random() * 10, max: 32, c: i % 3 ? '#4a4458' : '#8a84a0', s: 2 + (i % 2), g: -0.01 });
  } else if (!dropped && jumpPressed && h.cls === 'wizard' && !h.bare && h.airJumps > 0 && !h.onGround && h.coyote === 0) windJump(h); // (51-storm.js)
  else if (!dropped && jumpPressed && h.airJumps > 0 && !h.onGround && h.coyote === 0) {
    // an extra jump in the air (Swift gear, back slot: 57-gear.js)
    h.vy = -PHYS.dblJumpV; h.airJumps--; h.jumpBuf = 0;
    Sound.sfx('jump');
    puff(h.x + h.w / 2, h.y + h.h, 6, '#c8ecff', 1.6, 0.2);
  }
  // variable jump height (not after a bounce). Letting go keeps only JUMP_CUT of the rise (user request 2026-12-19: was
  // 2.4; a lower short hop makes up-attacks in the air easier to land). A full jump is unchanged.
  // (the monk's dragon palm rises on its own: the cut used to clip its hop to almost nothing)
  if (!jumpHeld && h.vy < -JUMP_CUT && h.backflip === 0 && h.pogoT === 0 && !(h.atkKind === 'upalm' && h.atkT > 0) && !h.juggle && !(h.windT > 0)) h.vy = -JUMP_CUT;

  // ---- gravity / glide
  h.vy += grav;
  h.gliding = false;
  if (h.onGround) h.soaked = false;
  if (h.cls === 'wizard' && jumpHeld && h.vy > 0.7 && !h.onGround && h.backflip === 0 && !h.soaked) { // (soaked: a burst pipe, 59-mailroom.js)
    h.vy = 0.7; h.gliding = true;
    if (h.animT % 6 === 0) G.particles.push({ x: h.x + h.w / 2 + (Math.random() - 0.5) * 10, y: h.y + h.h, vx: 0, vy: 0.3, life: 20, max: 20, c: '#e8f6fa', s: 1, g: 0 });
  }
  h.vy = Math.min(h.vy, PHYS.maxFall * (G.spell ? PHYS.lowFall : 1));

  // ---- attacks / specials
  // the knight's Shield Drop (Signature gear, back slot): the down strike plunges until it lands, then shieldDrop
  if (h.cls === 'knight' && h.atkKind === 'dslash' && h.atkT > 0 && !h.onGround && heroFx().shieldDrop) { h.atkT = Math.max(h.atkT, 2); h.vy = Math.max(h.vy, 3.2); }
  // downward strikes end when the hero lands (the monk's dive lands with a thump)
  if (h.onGround && h.atkT > 0 && (h.atkKind === 'dslash' || h.atkKind === 'dstab' || h.atkKind === 'dive')) {
    if (h.atkKind === 'dive') { puff(h.x + h.w / 2, h.y + h.h, 8, '#e8e0d0', 2, 0.3); shake(2); }
    if (h.atkKind === 'dslash' && h.cls === 'knight' && heroFx().shieldDrop) shieldDrop(h); // Signature gear, back slot
    h.atkT = 0;
  }
  if (ctrl && !h.bare) handleAttack(h, inp);
  else if (h.bare && inp.pressed.attack && !(h.bareT > G.t)) { h.bareT = G.t + 90; floatText(h.x + h.w / 2, h.y - 10, 'NO WEAPON', '#d8d0ff'); }

  // ---- move + collide
  const wasGround = h.onGround;
  let ext = (G.windPush || 0) + (h.push || 0);
  h.push = 0;
  if (h.onMover && h.dropT === 0) { h.x += h.onMover.dx; }
  moveX(h, h.vx + ext);
  if (h.onMover && h.vy >= 0 && h.dropT === 0) {
    // stick to the moving platform
    const m = h.onMover;
    if (h.x + h.w > m.x && h.x < m.x + m.w && !m.sunk) { h.y = m.y - h.h; h.vy = 0; h.onGround = true; }
    else moveY(h, h.vy, true); // (it clears onMover; it needs it first, for the step off a pad: PAD_STEP)
  } else moveY(h, h.vy, true);

  if (!wasGround && !h.onGround) h.fallPeak = Math.max(h.fallPeak, h.vy);
  if (!wasGround && h.onGround) {
    if (h.fallPeak > 2.5) { puff(h.x + h.w / 2, h.y + h.h, 6, '#e8e0d0', 2.2, 0.5); Sound.sfx('land'); }
    // a landing squat, longer after a big fall (only drawn: nothing waits on it)
    if (h.fallPeak > 1) h.landT = h.fallPeak > 3.5 ? LAND_SQUAT_BIG : LAND_SQUAT;
    h.fallPeak = 0; h.airPalm = false; h.dived = false; h.juggle = false;
    if (h.backflip > 0 && h.backflip < h.flipLen - 4) h.backflip = 0;
    // landing from the ranger's flip: a moment of grace, so rolling into an enemy doesn't hurt at once
    if (h.flipGrace > 0 && h.backflip === 0) { h.evadeT = Math.max(h.evadeT, FLIP_LAND_GRACE); h.flipGrace = 0; }
  }
  // a flip that outlasts its spin (off a ledge, or from high in the air) stays untouchable until it lands
  if (h.flipGrace > 0 && !h.onGround && h.backflip === 0) h.evadeT = Math.max(h.evadeT, 1);
  if (h.onGround) { h.coyote = PHYS.coyote; h.airJumps = (h.cls === 'rogue' || h.cls === 'wizard' ? 1 : 0) + heroFx().airJump; }

  // quicksand: slow sink; jumping gets you out. Sinking all the way costs a heart (forgiving).
  if (h.onGround && hazardSurfaceAt(h) === 'sand') {
    h.sinkT++;
    if (h.animT % 8 === 0) puff(h.x + h.w / 2 + (Math.random() - 0.5) * 8, h.y + h.h, 1, '#d8b060', 0.6, 0.3);
    if (h.sinkT === 1) Sound.sfx('sand');
    if (h.sinkT > SINK_TIME) { h.sinkT = 0; hurtHero(1, h.x + h.w / 2 - h.face * 6, { blockable: false, by: HAZARD_INFO.quicksand }); h.vy = -4; }
  } else if (h.sinkT > 0) h.sinkT = Math.max(0, h.sinkT - 4);

  // running dust
  // (dust off the back foot as it pushes off: runFrame's third frame of each step)
  const step = runFrame(h.stride, h.cls); if (h.onGround && Math.abs(h.vx) > 1.2 && step % 4 === 2 && step !== h.runDust) puff(h.x + h.w / 2 - Math.sign(h.vx) * 7, h.y + h.h, 1, ice ? '#e0f0ff' : '#d8d0c0', 0.6, 0.3);
  h.runDust = step;

  return finishHero(h, inp);
}

function finishHero(h) {
  // evade visuals: afterimages so the timing of the invulnerable frames can be learned (SPEC 7.6)
  if (h.evadeT > 0 && h.dashT === 0 && h.animT % 3 === 0) {
    G.particles.push({ x: h.x + h.w / 2, y: h.y + 8, vx: 0, vy: 0, life: 12, max: 12, ghost: { cls: h.cls, pose: heroPose(h), face: h.face, tint: h.cls === 'rogue' ? 'smoke' : 'flash' }, gx: h.x, gy: h.y });
    if (h.cls === 'rogue') G.particles.push({ x: h.x + h.w / 2 + (Math.random() - 0.5) * 8, y: h.y + 10, vx: 0, vy: -0.2, life: 18, max: 18, c: '#5a5468', s: 2, g: 0 });
  }
  // remember safe ground (both feet on solid, level ground, not near a pit or a hazard)
  if (h.onGround && !h.onMover) {
    const fy = h.y + h.h + 2;
    const l = tileAtPx(h.x - 6, fy), r = tileAtPx(h.x + h.w + 6, fy);
    if (l === 1 && r === 1 && !hazardUnsafeAt(h.x + h.w / 2)) h.safe = { x: h.x + h.w / 2, y: h.y + h.h };
  }
  // fell into a pit
  if (h.y > WORLD_H + 24) pitFall(); else if (wentUnder(h)) pitFall(HAZARD_INFO.flood);
  return h;
}

/* The flip volley aims (user report 2026-12-18: fired from high in the flip, the old level fan of three flew over
 * ground enemies; 3 of 15 arrows hit from a ground flip, 0 of 15 from an air flip). The three arrows fly side by
 * side at the nearest foe ahead (enemies and the boss, within VOLLEY_RANGE and a forward cone), so a hit is usually
 * all three. With no foe ahead they fan forward and down onto the ground a few tiles out. */
const VOLLEY_SPEED = 5.6, VOLLEY_RANGE = 210, VOLLEY_GAP = 3, VOLLEY_SPREAD = 0.008, VOLLEY_SPREAD_FREE = 0.2, VOLLEY_FREE_ANGLE = 0.35;

/** The angles to the foes ahead in reach, nearest first (enemies and the boss's parts). */
function volleyTargets(h, sx, sy) {
  const boxes = [];
  if (G.entry) for (const e of G.entry.rt.enemies) if (!e.dead && e.hp > 0) boxes.push(e);
  if (G.fight && G.fight.boss && G.fight.boss.state !== 'intro') for (const t of bossHittables(G.fight.boss)) boxes.push(t.box);
  const found = [];
  for (const b of boxes) {
    const fx = (b.x + b.w / 2 - sx) * h.face, ty = b.y + b.h / 2 - sy; // fx: distance ahead
    if (fx < 4 || fx > VOLLEY_RANGE || Math.abs(ty) > fx * 1.5 + 16) continue;
    found.push({ d: Math.hypot(fx, ty), a: Math.atan2(ty, fx) });
  }
  return found.sort((p, q) => p.d - q.d).map((t) => t.a);
}
function volleyTarget(h, sx, sy) { const t = volleyTargets(h, sx, sy); return t.length ? t[0] : null; }

function fireVolley(h) {
  const cx = h.x + h.w / 2, sx = cx + h.face * 8, sy = h.y + 7;
  Sound.sfx('volley');
  const aims = volleyTargets(h, sx, sy), aim = aims.length ? aims[0] : null;
  const a = aim == null ? VOLLEY_FREE_ANGLE : clamp(aim, -1.2, 1.2), spread = aim == null ? VOLLEY_SPREAD_FREE : VOLLEY_SPREAD;
  const shoot = (ang, ox, oy) => spawnProj({ friendly: true, kind: 'arrow', volley: true, x: sx + ox, y: sy + oy, vx: Math.cos(ang) * VOLLEY_SPEED * h.face, vy: Math.sin(ang) * VOLLEY_SPEED, dmg: 1, life: 40 });
  for (const k of [-1, 0, 1]) shoot(a + k * spread, -Math.sin(a) * k * VOLLEY_GAP * h.face, Math.cos(a) * k * VOLLEY_GAP);
  // the ranger's Signature body adds a 4th arrow, fanned out: at the next foe ahead, or wide of the volley with none,
  // so it helps against a group but rarely adds to one boss (user decision 2026-12-20: at 3 + 1 on one target, the
  // 4th arrow took the Lich from 14 s to 10 s)
  if (heroFx().volleyN === 4) shoot(aims.length > 1 ? clamp(aims[1], -1.2, 1.2) : a + (a > 0.6 ? -VOLLEY_FAN : VOLLEY_FAN), 0, 0);
}
const VOLLEY_FAN = 0.45; // the lone 4th arrow's angle off the volley (radians), when there's no second foe

/** The ranger's Eagle Eye (Signature back): an arrow turns a little each frame toward the nearest foe ahead of it
 *  (within SEEK_RANGE and a forward cone), keeping its speed. */
const SEEK_RANGE = 140;
function seekTurn(p) {
  const cx = p.x + p.w / 2, cy = p.y + p.h / 2, sp = Math.hypot(p.vx, p.vy) || 1, ux = p.vx / sp, uy = p.vy / sp;
  let best = null, bd = Infinity;
  for (const t of hittables()) {
    if (!t.enemy && !t.boss) continue;
    if (p.hitRefs && p.hitRefs.has(t.ref)) continue;
    const tx = t.box.x + t.box.w / 2 - cx, ty = t.box.y + t.box.h / 2 - cy, d = Math.hypot(tx, ty);
    if (d > SEEK_RANGE || d < 1 || (tx * ux + ty * uy) / d < 0.5) continue; // ahead, within 60 degrees
    if (d < bd) { bd = d; best = Math.atan2(ty, tx); }
  }
  if (best == null) return;
  let cur = Math.atan2(p.vy, p.vx), dd = best - cur;
  while (dd > Math.PI) dd -= Math.PI * 2;
  while (dd < -Math.PI) dd += Math.PI * 2;
  cur += clamp(dd, -p.seek, p.seek);
  p.vx = Math.cos(cur) * sp; p.vy = Math.sin(cur) * sp;
}

/** The wizard's Arc (Signature back): a fireball's hit jumps to the nearest other enemy within ARC_R, for 1. */
const ARC_R = 48;
function arcJump(from) {
  const fx = from.box.x + from.box.w / 2, fy = from.box.y + from.box.h / 2;
  let best = null, bd = ARC_R;
  for (const t of hittables()) {
    if (!t.enemy || t.ref === from.ref || t.enemy.dead) continue;
    const d = Math.hypot(t.box.x + t.box.w / 2 - fx, t.box.y + t.box.h / 2 - fy);
    if (d <= bd) { bd = d; best = t; }
  }
  if (!best) return;
  const tx = best.box.x + best.box.w / 2, ty = best.box.y + best.box.h / 2;
  best.hit(heroDmg(1), Math.sign(tx - fx) || 1, 1.5, false, {});
  for (let i = 0; i <= 8; i++) { // a crackling line between them
    const k = i / 8;
    G.particles.push({ x: lerp(fx, tx, k) + (Math.random() - 0.5) * 4, y: lerp(fy, ty, k) + (Math.random() - 0.5) * 4, vx: 0, vy: 0, life: 10, max: 10, c: i % 2 ? '#c8f0ff' : '#7af8ff', s: 2, g: 0 });
  }
  sparks(tx, ty, 6, ['#ffffff', '#7af8ff'], 1.8);
}

/**
 * The rogue's dagger throw: its charged move since 2026-12-22 (hold attack, let go; it was the special). It flies flat
 * at mid-body height with a box as tall as the fireball's reach, so it hits short enemies (slimes, mimics) as reliably
 * as the wizard's fireball, and pierces: on through every enemy in its path, hitting each once (2026-12-18). Aimed up,
 * it flies up and forward (DAGGER_UP_ANGLE): the rogue's own answer to foes overhead (2026-12-22). The Signature
 * knives throw two: one above the other, or fanned a little apart going up. Recharges in ROGUE_THROW_CD.
 */
function rogueThrow(h, aim) {
  const cx = h.x + h.w / 2, twin = heroFx().twinDagger;
  h.throwUp = aim === 'up'; // (the pose's)
  h.throwCd = ROGUE_THROW_CD; h.atkT = h.atkLen = 10; h.atkKind = 'throw'; Sound.sfx('throw');
  const dagger = (x, y, vx, vy) => spawnProj({ friendly: true, kind: 'dagger', x, y, w: 9, h: 10, vx, vy, dmg: 1, life: 56, spin: true, pierce: true });
  if (aim === 'up') {
    for (const a of twin ? [DAGGER_UP_ANGLE - DAGGER_TWIN_FAN, DAGGER_UP_ANGLE + DAGGER_TWIN_FAN] : [DAGGER_UP_ANGLE]) dagger(cx + h.face * 4, h.y + 2, Math.cos(a) * DAGGER_SPEED * h.face, -Math.sin(a) * DAGGER_SPEED);
  } else for (const dy of twin ? [3, 14] : [9]) dagger(cx + h.face * 6, h.y + dy, DAGGER_SPEED * h.face, 0);
}

/* The knight's charged stab (charge attacks step 3, 2026-12-22): a thrust straight ahead, 3 damage and a heavy shove;
 * reach where the slash is wide; the knight stands still to charge it; it always goes level.
 * Since 2026-12-22 (user report: hit areas and animations should match; the stab "does not seem to make sense": its hit
 * area reached 32 px past the body while the frame showed ~10 px of blade) it's a lunge: after a 4-frame wind-up the
 * knight drives forward (KNIGHT_LUNGE_V px a frame for KNIGHT_LUNGE_LEN frames, ~14 px) with the sword straight out, and
 * the hit area is the blade itself, KNIGHT_STAB_BLADE px past the body, moving with the knight: about the old reach. */
const KNIGHT_STAB_BLADE = 20, KNIGHT_LUNGE_V = 3, KNIGHT_LUNGE_LEN = 5, KNIGHT_STAB_DMG = 3, KNIGHT_STAB_KB = 5;
function knightStab(h) {
  h.atkT = h.atkLen = 18; h.atkKind = 'cstab'; h.atkCd = 22; h.hitIds = new Set(); h.combo = 0; Sound.sfx('sword');
}

/* The wizard's great fireball (charge attacks step 3, 2026-12-22): bigger (16 px), faster (4.2 px a frame), 3 damage, a
 * burst GREAT_FIRE_BURST times as wide, and where it bursts over the ground it leaves a fire patch that burns what stands
 * in it for 1 every FIRE_PATCH_TICK frames for FIRE_PATCH_LIFE frames. Since the Storm (2026-12-24) it is a meteor: let go
 * level it falls out of the sky onto the first foe ahead (callMeteor); aimed up or down it goes that way off the staff. */
const GREAT_FIRE_SPEED = 4.2, GREAT_FIRE_DMG = 3, GREAT_FIRE_SIZE = 16, GREAT_FIRE_BURST = 1.6;
const FIRE_PATCH_W = 28, FIRE_PATCH_LIFE = 90, FIRE_PATCH_TICK = 30, FIRE_PATCH_REACH = 64;
function greatFireball(h, aim) {
  const cx = h.x + h.w / 2, s = GREAT_FIRE_SIZE;
  h.atkT = h.atkLen = 16; h.atkCd = 32; Sound.sfx('fireball'); Sound.sfx('flame');
  const base = { friendly: true, kind: 'fire', big: true, w: s, h: s, dmg: GREAT_FIRE_DMG, life: 80, light: true };
  if (aim === 'up' || aim === 'down') {
    const up = aim === 'up';
    h.atkKind = up ? 'ucast' : 'dcast';
    spawnProj(Object.assign(base, { vert: true, x: cx + h.face * 4, y: up ? h.y - 9 : h.y + h.h + 8, vx: 0, vy: up ? -GREAT_FIRE_SPEED : GREAT_FIRE_SPEED }));
    if (!up) recoil(h);
  } else {
    h.atkKind = 'gcast'; // (not 'cast': that one's look goes by its place in the string)
    callMeteor(h, cx); // (51-storm.js)
  }
}
/* The ranger's stagger arrow (charge attacks step 4, 2026-12-22): an aimed heavy shot, faster (8 px a frame, the arrow
 * 6), 2 damage, piercing, that staggers what it hits: a short stun (STAGGER_STUN) and a big shove. A Gatekeeper hit on
 * its shield takes no damage but has the shield knocked aside for STAGGER_KEEPER frames ("OPEN!"), like the knight's
 * charge: the ranger's own answer to it. Aimed up or down like the arrow. Elites shrug off the stun (stunEnemy). */
const STAGGER_ARROW_SPEED = 8, STAGGER_ARROW_DMG = 2, STAGGER_STUN = 20, STAGGER_KEEPER = 54, STAGGER_KB = 4;
// a perfect release (PERFECT_WINDOW): 3 damage and twice the stun, with a white streak and a gold "PERFECT!"
const PERFECT_ARROW_DMG = 3, PERFECT_STUN = 40;
function staggerArrow(h, aim, perfect) {
  const cx = h.x + h.w / 2;
  h.combo = 3; h.comboT = 0; // (it looks like the string's heavy shot, and the next press starts a new string)
  h.atkT = h.atkLen = 14; h.atkCd = 26; Sound.sfx('arrow'); Sound.sfx('fwip');
  if (perfect) { Sound.sfx('chargeReady'); floatText(cx, h.y - 12, 'PERFECT!', PERFECT_GOLD, true); sparks(cx + h.face * 8, h.y + 9, 8, [PERFECT_GOLD, '#fff0a0'], 1.8); }
  const base = { friendly: true, kind: 'arrow', stagger: true, perfect: !!perfect, pierce: true, dmg: perfect ? PERFECT_ARROW_DMG : STAGGER_ARROW_DMG, life: 50 };
  if (aim === 'up' || aim === 'down') {
    const up = aim === 'up';
    h.atkKind = up ? 'ushoot' : 'dshoot';
    spawnProj(Object.assign(base, { x: cx + h.face * (up ? 5 : 3), y: up ? h.y - 4 : h.y + h.h + 4, w: 4, h: 12, vx: 0, vy: up ? -STAGGER_ARROW_SPEED : STAGGER_ARROW_SPEED }));
    if (!up) recoil(h);
  } else {
    h.atkKind = 'shoot';
    spawnProj(Object.assign(base, { x: cx + h.face * 8, y: h.y + 9, vx: STAGGER_ARROW_SPEED * h.face, vy: 0 }));
  }
}

/* The monk's counter stance (charge attacks step 5, 2026-12-22): hold attack until ready (0.5 s, the shortest after the
 * rogue's) and the monk is armed. The first hit that would land while armed, from either side, does no damage: the monk
 * turns to it and strikes a counter-palm (COUNTER_*: 3 damage, a big shove, a stun on what it hits, then a moment
 * untouchable) and the stance ends; arming again takes a fresh press. A shot the monk can punch back is sent back.
 * What a shield can't stop (quicksand, a crusher, a web) still lands. Letting go armed and unhit throws a plain palm
 * (PALM_*): 2 damage, a shove; up gives the rising palm, down in the air the dive. */
const COUNTER_DMG = 3, COUNTER_KB = 5, COUNTER_STUN = 40, COUNTER_INV = 24, COUNTER_REACH = 26, PALM_DMG = 2, PALM_KB = 3.5, PALM_REACH = 20;
function monkPalm(h, aim) {
  if (aim === 'up' || aim === 'down') { aimedAttack(h, aim); return; }
  h.combo = 0; h.atkT = h.atkLen = 14; h.atkKind = 'palm'; h.atkCd = 18; Sound.sfx('punch');
  h.vx = h.face * 1.0;
}
/* The monk's up attack, the dragon palm (user request 2026-12-22: "the monk's up attack just feels weak"; it was a
 * 2 px hop that the jump cut clipped, as narrow as the rogue's up-stab and active 6 frames). It springs about 2 tiles
 * up (DRAGON_RISE) palm first and hits all the way up (frames 1 to DRAGON_HIT_END) in a box DRAGON_SIDE px wider than
 * the body each side, 2 damage. In the air it lifts once per jump (DRAGON_AIR_RISE; h.airPalm resets on landing), so
 * it can't climb forever. */
const DRAGON_LEN = 22, DRAGON_CD = 26, DRAGON_RISE = 4.4, DRAGON_AIR_RISE = 3.2, DRAGON_HIT_END = 14, DRAGON_SIDE = 7;

/* The dragon palm is a launcher (user request 2026-12-22: "can we make the monk's uppercut be a combo start?"; the user
 * picked the launcher). A foe it hits is knocked straight up beside the rising monk and held there, stunned (harmless,
 * JUGGLE_STUN): a walker is thrown up at LAUNCH_VY (about the monk's own rise); a flier rises the same way (e.jugVy),
 * then hovers at the top until the stun ends. Heavy foes (the Gatekeeper, the mimic), elites and bosses aren't lifted.
 * Then X in the air is the air combo: jab, jab (each hit keeps the monk and the foe up a moment: JUGGLE_HOP, JUGGLE_FOE_VY)
 * and the third press is an axe kick that slams the foe down (AXE_*, 2 damage). Landing ends the juggle. */
const LAUNCH_VY = 4.6, JUGGLE_STUN = 45, JUGGLE_HOP = 1.6, JUGGLE_FOE_VY = 1.8, JUGGLE_WINDOW = 45, JUGGLE_NEXT = 12;
const AXE_LEN = 18, AXE_CD = 22, AXE_DMG = 2, AXE_SLAM_VY = 5, AXE_STUN = 30;
const LIFTABLE = new Set(['slime', 'bot', 'goblin', 'intern']); // walkers light enough to throw (not the keeper or the mimic)
function isFlier(e) { return !WALKERS.has(e.type) && e.type !== 'spider' && e.type !== 'warlock'; }
// once launched, a foe can't be launched again until it has been back on its feet, unstunned, for RELAUNCH_FREE frames
// (user report 2026-12-22: "what prevents monk players from spamming uppercut to extend the stun"; nothing did: up +
// attack over and over kept a slime, goblin or bot stunned 100% of 10 s, never free for more than a frame). The dragon
// palm still hits it meanwhile (2 damage and a shove), so the full launch, jab, jab, axe kick stays and the loop ends.
const RELAUNCH_FREE = 60;
/** The dragon palm lifts a foe: true if it went up (and the air combo is on). */
function launchFoe(e, h) {
  if (e.dead || standsFirm(e) || e.elite) return false;
  if (e.launched && !(e.freeT >= RELAUNCH_FREE)) return false;
  e.launched = true;
  if (LIFTABLE.has(e.type)) { e.vy = -LAUNCH_VY; e.vx = h.face * 0.3; e.st = 0; }
  else if (isFlier(e)) { e.kvx = 0; e.kvy = 0; e.jugVy = -LAUNCH_VY; e.jugFloor = e.y; }
  else return false;
  stunEnemy(e, JUGGLE_STUN);
  return true;
}
/** An air jab in the juggle keeps the foe (and the monk) up. */
function juggleHit(e, h) {
  if (e.dead || !(e.stunT > 0)) return;
  if (LIFTABLE.has(e.type)) { e.vy = Math.min(e.vy, -JUGGLE_FOE_VY); e.vx = h.face * 0.3; }
  else if (isFlier(e)) { e.kvx = h.face * 0.2; e.jugVy = -JUGGLE_FOE_VY; }
  e.stunT = Math.max(e.stunT, 30);
}
/** The axe kick slams the foe down. */
function slamFoe(e, h) {
  if (e.dead || e.type === 'security') return;
  if (LIFTABLE.has(e.type)) { e.vy = AXE_SLAM_VY; e.vx = h.face * 0.5; }
  else if (isFlier(e)) { e.kvx = h.face * 0.3; e.kvy = 3; e.jugVy = undefined; }
  stunEnemy(e, AXE_STUN);
}

/** A hit lands on the armed monk: no damage, and it strikes back the way the player holds (h.aimHeld; user request
 *  2026-12-23: "give the monk the ability to choose direction of attack coming out of holding x. If I hold the up arrow
 *  key, I want him to upper cut out of that state"; the counter used to be the palm whatever was held): up, the rising
 *  uppercut, which launches as it always does; down in the air, the dive kick; else the counter-palm. Each does
 *  COUNTER_DMG and turns to whoever struck, so holding left or right to walk can't make it miss them. */
function monkCounter(h, fromX) {
  const cx = h.x + h.w / 2;
  h.face = fromX < cx ? -1 : 1;
  cancelCharge(h);
  // untouchable for a moment, by evadeT (as a dodge), not inv: inv blinks the sprite as if hurt and hid the palm
  h.evadeT = Math.max(h.evadeT, COUNTER_INV); h.flashT = 8;
  h.hitIds = new Set();
  if (h.aimHeld) { aimedAttack(h, h.aimHeld); h.counterHit = true; }
  else { h.combo = 0; h.atkT = h.atkLen = 16; h.atkKind = 'cpalm'; h.atkCd = 18; }
  Sound.sfx('block'); Sound.sfx('punch'); hitstop(5); shake(2);
  sparks(cx + h.face * 10, h.y + 10, 12, ['#ffffff', '#fff0a0', '#ffb060'], 2.4);
  floatText(cx, h.y - 12, 'COUNTER!', '#ffd060', true);
}

/** A great fireball's fire patch, on the first thing to stand on under (x, y) within FIRE_PATCH_REACH px: the ground, a
 *  platform or a moving one, which carries it (user report 2026-12-23: it only knew the ground, so a foe hit up on a
 *  platform burned the floor under it, or nothing). Shifted or cut short so it doesn't burn on past an edge. */
function firePatch(x, y) {
  let gy = Math.floor(y);
  for (let k = 0; k < TILE && tileAtPx(x, gy) !== 0; k++) gy--; // (burst inside a tile: up to its top)
  if (tileAtPx(x, gy) !== 0) return;
  const last = y + FIRE_PATCH_REACH;
  while (gy <= last && tileAtPx(x, gy) === 0) gy++;
  let on = null, top = gy;
  for (const m of activeMovers()) if (!m.sunk && x >= m.x && x <= m.x + m.w && m.y >= y - 4 && m.y < top) { on = m; top = m.y; }
  if (top > last) return;
  const edge = (s) => { let n = 0; while (n < FIRE_PATCH_W && (on ? x + s * (n + 1) >= on.x && x + s * (n + 1) <= on.x + on.w : tileAtPx(x + s * (n + 1), top + 1) !== 0 && tileAtPx(x + s * (n + 1), top - 1) === 0)) n++; return n; };
  const l = edge(-1), r = edge(1), half = FIRE_PATCH_W / 2;
  const a = Math.min(l, Math.max(half, FIRE_PATCH_W - r)), b = Math.min(r, FIRE_PATCH_W - a);
  spawnProj({ friendly: true, kind: 'firepatch', x: x + (b - a) / 2, y: top - 4, w: Math.max(8, a + b), h: 8, vx: 0, vy: 0, dmg: 1, life: FIRE_PATCH_LIFE, ghostly: true, pierce: true, on });
}

/** The rogue's Shadowstep (Signature back): special while a thrown dagger flies takes the rogue to it. */
function shadowstep(h) {
  const ds = G.projectiles.filter((p) => p.friendly && p.kind === 'dagger' && !p.dead);
  if (!ds.length) return false;
  const p = ds[0], tx0 = p.x + p.w / 2 - h.w / 2, ty0 = clamp(p.y + p.h / 2 - h.h / 2, -8, WORLD_H);
  // the spot: where the dagger is, else the hero's own height there, else a little higher (never into the ground),
  // backing off toward the hero until it's free
  let tx = tx0, ty = ty0, ok = false;
  const back = Math.sign(h.x - tx0) || -h.face;
  for (let k = 0; k < 16 && !ok; k++, tx += back * 4) {
    for (const y of [ty0, h.y, ty0 - 6, h.y - 8]) if (!boxSolid(tx, y, h.w, h.h)) { ty = y; ok = true; break; }
    if (ok) break;
  }
  if (!ok) return false;
  G.particles.push({ x: h.x + h.w / 2, y: h.y + 8, vx: 0, vy: 0, life: 18, max: 18, ghost: { cls: h.cls, pose: 'sp1', face: h.face, tint: 'flash' }, gx: h.x, gy: h.y });
  puff(h.x + h.w / 2, h.y + 9, 8, '#3a2a5a', 1.6, 0);
  h.x = tx; h.y = ty; h.vx = 0; h.vy = Math.min(h.vy, 0); h.onMover = null;
  h.evadeT = Math.max(h.evadeT, 14); h.airJumps = Math.max(h.airJumps, 1);
  for (const q of ds) q.dead = true;
  puff(h.x + h.w / 2, h.y + 9, 8, '#3a2a5a', 1.6, 0); sparks(h.x + h.w / 2, h.y + 9, 8, ['#b8a0ff', '#ffffff'], 1.6);
  Sound.sfx('blink');
  return true;
}

// the rogue's, wizard's and ranger's strings are only a look (heroPose): presses within STRING_GAP frames of the last
// one's recovery go on to its next hit, 1, 2, 3, then over again; the damage is the same
const STRING_GAP = 14;
/* The wizard's string, an element a hit (the Storm, user 2026-12-24; its looks: 51-storm.js):
 *  1, EARTH, a slab of rock slammed ahead (fast, straight, 1 damage): it staggers a foe for STONE_STUN frames;
 *  2, ICE, a spinning star (a little slower, 2 damage): what it hits is frozen solid for FREEZE_FRAMES (a pillar of ice
 *     round it; a foe is held still and harmless, as stunned; a boss is only marked);
 *  3, LIGHTNING out of the sky onto the foe he last hit (if it's still about, within LIGHTNING_REACH px), else the first
 *     foe along his facing line (where a shot would go), else the floor BOLT_MISS px ahead. It strikes BOLT_CALL frames
 *     after the cast: a storm cloud gathers over the target meanwhile and, for the last BOLT_SHADOW, a dark purple shadow
 *     of the very bolt shows. Only its foot hurts: BOLT_DMG to everything within BOLT_AOE px of where it lands, stunning
 *     BOLT_STUN; then, if it struck a foe, it chains: an arc to every other foe within CHAIN_R px (one frozen solid,
 *     CHAIN_ICE_R) with no wall between, CHAIN_DMG each. A foe frozen solid, struck or chained, shatters: +SHATTER_DMG, a
 *     heavy hit, ice bursting off.
 * On one foe a string does 1, 2, 4, as it did when the first two were a frost shard that chilled and a lance that froze only
 * what was chilled (2026-12-22: "Ice + lightning shatter is a strong idea. Fire just doesn't fit in as well"). Before that it
 * went through fire to soak then lightning to conduct, and a horizontal beam. Fire is the held attack's: the meteor. */
const STONE_SPEED = 5, STONE_STUN = 14, ICE_SPEED = 4.2, FREEZE_FRAMES = 70;
// the first hit's recovery (user report 2026-12-22: "Wizard seems quite slow"; every cast was 32 frames, and a goblin
// took 1.37 s, the slowest of the five)
const STONE_CD = 20;
// the ranger's arrow (user 2026-12-23: "we can decrease the ranger's attack speed slightly to increase weight of attacks";
// it was 26): the extra frames hold the follow-through and the next arrow on the string
const ARROW_CD = 30;
// the string's three shots: quick, quick, heavy (the same 90 frames in all, so the same 2 shots a second)
const ARROW_CDS = [27, 27, 36];
const LIGHTNING_REACH = 200, BOLT_CALL = 10, BOLT_LIFE = 12, BOLT_MISS = 56;
// (the shadow: 2 frames, then 3, "add 1 more frame to the lightning bolt shadow. I can't quite separate it from the
// bolt"; then 4 and darker)
const BOLT_SHADOW = 4;
const BOLT_DMG = 2, BOLT_STUN = 24, BOLT_AOE = 14, CHAIN_R = 48, CHAIN_ICE_R = 110, CHAIN_DMG = 1, SHATTER_DMG = 2;
function frozenSolid(o) { return !!o && G.t < (o.frozenUntil || 0); }
/** The slab or the star of ice hit t. */
function stormHit(t, kind, dir, cx, cy) {
  const o = t.enemy || t.boss, h = G.hero;
  if (kind === 'stone') stoneBreak(cx, cy, dir);
  if (h && o && !o.dead) { h.stormRef = t.ref; h.stormAt = G.t; } // (the lightning's target: lightningTarget)
  if (kind !== 'ice') return;
  if (!o || o.dead) { icePillar(t, false); return; }
  const held = !!t.enemy && !standsFirm(o); // (an elite can't be held still: stunEnemy)
  if (!frozenSolid(o)) icePillar(t, held);
  o.frozenUntil = G.t + FREEZE_FRAMES;
  if (t.enemy) { t.enemy.slowT = 0; stunEnemy(t.enemy, FREEZE_FRAMES); }
}
/** What the lightning strikes: the foe he last hit, else the first along the facing line, else nothing. */
function lightningTarget(h, cx) {
  if (h.stormRef && G.t - (h.stormAt || 0) < 240) {
    const t = hittables().find((q) => q.ref === h.stormRef);
    if (t && Math.abs(t.box.x + t.box.w / 2 - cx) <= LIGHTNING_REACH) return t;
  }
  return firstAhead(h, cx, LIGHTNING_REACH, AIM_BAND);
}
/** The first thing to hit along the hero's facing line, within reach px and band px of its level, no wall between. */
function firstAhead(h, cx, reach, band) {
  const y = h.y + 7;
  let best = null, bd = Infinity;
  for (const t of hittables()) {
    const b = t.box, dx = (b.x + b.w / 2 - cx) * h.face;
    if (dx < 0 || dx > (t.far || reach) || dx >= bd || b.y > y + band || b.y + b.h < y - band) continue;
    let clear = true;
    for (let s = 6; s < dx; s += 6) if (tileAtPx(cx + h.face * s, y) === 1) { clear = false; break; }
    if (clear) { bd = dx; best = t; }
  }
  return best;
}
function callLightning(h, cx) {
  const t = lightningTarget(h, cx);
  let tb;
  if (t) tb = { x: t.box.x, y: t.box.y, w: t.box.w, h: t.box.h };
  else {
    // a miss strikes the first floor (or platform) below the wizard's chest, BOLT_MISS px ahead, else level with its feet
    const x = cx + h.face * BOLT_MISS; let bot = h.y + h.h;
    if (tileAtPx(x, h.y + 4) === 0) for (let yy = h.y + 4; yy <= h.y + h.h + 64; yy++) if (tileAtPx(x, yy) !== 0) { bot = yy; break; }
    tb = { x: x - 5, y: bot - 16, w: 10, h: 16 };
  }
  // (a marker that follows the target and calls the bolt down when it runs out: boltCallStep; spawnProj takes the middle)
  spawnProj({ friendly: true, kind: 'boltcall', x: tb.x + tb.w / 2, y: tb.y - 6, vx: 0, vy: 0, dmg: 0, life: BOLT_CALL, ghostly: true, light: true, face: h.face, ref: t ? t.ref : null, tb, seed: G.t });
  stormCloud(tb.x + tb.w / 2);
}
/* While the lightning is called the wizard raises its staff, then at STAFF_SLAM frames drives it into the ground (a
 * thud, dust and violet sparks at its foot, the gem crackling), and the bolt lands BOLT_CALL - STAFF_SLAM frames later
 * (user request 2026-12-22: "wizard's lightning seems to come out slow/delayed compared to the attack speed of the other
 * 2 attacks ... It's okay to be slower, but the player needs visual feedback that the spell is casting"). */
const STAFF_SLAM = 5;
function staffFx(p) {
  const h = G.hero;
  if (!h || h.cls !== 'wizard' || h.atkKind !== 'cast' || h.combo !== 3 || !(h.atkT > 0)) return;
  const el = BOLT_CALL - p.life, fx = h.x + h.w / 2 + h.face * 7, gy = h.y + h.h;
  if (el === STAFF_SLAM) {
    puff(fx, gy - 1, 6, '#b8a890', 1.4, 0.8); sparks(fx, gy - 2, 8, ['#ffffff', '#b08aff', '#fff07a'], 1.8);
    G.particles.push({ ring: true, x: fx, y: gy - 1, vx: 0, vy: 0, r: 2, vr: 1.6, life: 7, max: 7, c: '#b08aff' });
    Sound.sfx('dummy');
  }
  // raised, the gem flares (a growing ring round it, up and behind the head); planted, it crackles, sparks rising
  if (el < STAFF_SLAM && el % 2 === 0) G.particles.push({ ring: true, x: h.x + h.w / 2 + h.face * 4, y: h.y - 19, vx: 0, vy: 0, r: 1 + el * 0.6, vr: 0.5, life: 4, max: 4, c: el % 4 ? '#ffffff' : '#5af0f8' });
  if (p.t % 2 === 0) {
    const gx = el >= STAFF_SLAM ? fx : h.x + h.w / 2 + h.face * 4, gyy = el >= STAFF_SLAM ? h.y - 2 : h.y - 19;
    G.particles.push({ x: gx + (Math.random() - 0.5) * 4, y: gyy + (Math.random() - 0.5) * 4, vx: 0, vy: -0.3, life: 6, max: 6, c: Math.random() < 0.5 ? '#ffffff' : '#b08aff', s: 1, g: 0 });
  }
}
function boltCallStep(p) {
  staffFx(p);
  const t = p.ref != null ? hittables().find((q) => q.ref === p.ref) : null;
  if (t) { p.tb = { x: t.box.x, y: t.box.y, w: t.box.w, h: t.box.h }; p.x = t.box.x + t.box.w / 2 - p.w / 2; p.y = t.box.y - 6 - p.h / 2; }
  if (p.t % 2 === 0) G.particles.push({ x: p.x + p.w / 2 + (Math.random() - 0.5) * 8, y: p.y + p.h / 2 + (Math.random() - 0.5) * 4, vx: 0, vy: 0, life: 4, max: 4, c: Math.random() < 0.5 ? '#ffffff' : '#b08aff', s: 1, g: 0 });
  if (--p.life > 0) return;
  p.dead = true;
  strikeLightning(p);
}
/* The bolt lands: BOLT_DMG round its foot (BOLT_AOE), then it jumps from the foe it struck to every other within CHAIN_R.
 * It used to jump from bare floor too, 72 px, through walls, drawn as a few dots (user 2026-12-23: "the wizard's lightning
 * bolt will hit in 1 spot but damage an enemy far away from it"). */
/** No solid block between two points (px). */
function clearLine(ax, ay, bx, by) {
  const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 4);
  for (let i = 1; i < n; i++) if (tileAtPx(lerp(ax, bx, i / n), lerp(ay, by, i / n)) === 1) return false;
  return true;
}
function strikeLightning(p) {
  const b = p.tb, x = b.x + b.w / 2, top = b.y - 2, bot = b.y + b.h + 2, iy = b.y + b.h * 0.6;
  spawnProj({ friendly: true, kind: 'bolt', x, y: (top + bot) / 2, w: 10, h: bot - top, vx: 0, vy: 0, dmg: 0, life: BOLT_LIFE, ghostly: true, light: true, face: p.face, seed: p.seed });
  Sound.sfx('stormBolt'); shake(2); G.lightning = Math.max(G.lightning || 0, 3); // (a flash of the screen)
  boltFoot(x, bot);
  sparks(x, bot - 1, 10, ['#ffffff', '#fff07a', '#b08aff'], 2.4);
  G.particles.push({ ring: true, x, y: iy, vx: 0, vy: 0, r: 2, vr: 2, life: 6, max: 6, c: '#d8b8ff' });
  const box = { x: x - BOLT_AOE, y: b.y - 4, w: BOLT_AOE * 2, h: b.h + 8 }, struck = new Set();
  for (const t of hittables()) if (rectsOverlap(box, t.box) && zapHit(t, BOLT_DMG, x, 'medium')) struck.add(t.ref);
  if (!struck.size) return;
  for (const t of hittables()) {
    if (struck.has(t.ref)) continue;
    const tx = t.box.x + t.box.w / 2, ty = t.box.y + t.box.h / 2;
    if (Math.hypot(tx - x, ty - iy) > (frozenSolid(t.enemy || t.boss) ? CHAIN_ICE_R : CHAIN_R)) continue;
    if (!clearLine(x, iy, tx, ty) && !clearLine(x, b.y, tx, t.box.y)) continue; // (middles, or tops over a step)
    if (zapHit(t, CHAIN_DMG, x, 'light')) arcLine(x, iy, tx, ty);
  }
}
/* The wizard aimed up: a bolt out of the raised staff, straight up, through everything over it for SKY_BOLT_H px or to the
 * first solid block (platforms don't stop it). It hits as the string's lightning does (zapHit: the stun, and it shatters
 * a frozen foe) without the chain. The hit area is the drawn bolt's, SKY_BOLT_W wide, and starts at the wizard's head. */
const SKY_BOLT_AT = 2, SKY_BOLT_H = 120, SKY_BOLT_W = 20, SKY_GEM = 20;
function skyBolt(h) {
  const x = h.x + h.w / 2 + h.face * 4, foot = h.y - SKY_GEM;
  let top = foot;
  while (top > foot - SKY_BOLT_H && tileAtPx(x, top - 2) !== 1) top -= 2;
  spawnProj({ friendly: true, kind: 'bolt', sky: true, x, y: (top + foot) / 2, w: 10, h: Math.max(2, foot - top), vx: 0, vy: 0, dmg: 0, life: BOLT_LIFE, ghostly: true, light: true, face: h.face, seed: G.t });
  Sound.sfx('stormBolt'); shake(1.5); G.lightning = Math.max(G.lightning || 0, 3);
  stormFx({ storm: 'burst', x, y: foot, life: 7, c: '#ffffff', c2: '#b08aff' });
  sparks(x, foot, 8, ['#ffffff', '#fff07a', '#b08aff'], 2);
  const box = { x: x - SKY_BOLT_W / 2, y: top, w: SKY_BOLT_W, h: h.y + 4 - top };
  for (const t of hittables()) if (rectsOverlap(box, t.box) && zapHit(t, BOLT_DMG, x, 'medium')) sparks(x, clamp(t.box.y + t.box.h / 2, top, foot), 6, ['#ffffff', '#fff07a', '#b08aff'], 2);
}
/** A lightning hit (the bolt's foot or its chain): it stuns, and shatters a foe frozen solid. */
function zapHit(t, dmg, fromX, tier) {
  const o = t.enemy || t.boss, shat = frozenSolid(o);
  const res = t.hit(heroDmg(dmg) + (shat ? SHATTER_DMG : 0), Math.sign(t.box.x + t.box.w / 2 - fromX) || 1, 0.5, false, { stun: BOLT_STUN, zap: true });
  if (res === false) return false;
  if (res === 'armor') return true; // (54-armor.js)
  // (it uses up the ice on it; on a boss that was only a mark: "the mark is good for bosses. It is consumed on lightning hit")
  if (shat) {
    o.frozenUntil = 0;
    const fx = t.box.x + t.box.w / 2, fy = t.box.y + t.box.h / 2;
    sparks(fx, fy, 10, ['#ffffff', '#bfe8ff', '#7ac8ff'], 3.4);
    iceShatter(t.box, o.iceFloor != null);
    Sound.sfx('shatter');
  }
  hitWeight(t, shat ? 'heavy' : tier);
  return true;
}
/* The ice block bursts (user, 2026-12-22, on the shatter: "the particles got lost under the flash"): a white flash
 * the block's shape for 4 frames, then ICE_CHUNKS large shards from across it, flung out and up, tumbling (a quarter
 * turn every few frames, kept to whole pixels), outlined dark so they read over the bolt's white and violet, bouncing
 * once off the floor and outlasting the bolt (chunk particles: updateParticles, drawParticles). */
const ICE_CHUNKS = 11;
const ICE_SHARDS = [ // pixel masks: X ice, H highlight
  ['..XX..', '.XHXX.', 'XHXXXX', 'XXXXX.', '.XXX..'],
  ['XXX.', 'HXXX', 'XXXX', '.XX.'],
  ['.XXX.', 'XHXXX', 'XXXX.', '.XX..', '..X..'],
  ['...XX...', '..XHXX..', '.XHXXXX.', 'XHXXXXXX', '.XXXXXX.', '..XXXX..', '...XX...'],
];
function iceShatter(b, standing) {
  const w = b.w + 14, h = b.h + 24, cx = b.x + b.w / 2, top = standing ? b.y + b.h - h : b.y + b.h / 2 - h / 2;
  G.particles.push({ flashBox: true, x: cx - w / 2, y: top + 6, w, h: h - 6, vx: 0, vy: 0, life: 3, max: 3 });
  for (let i = 0; i < 2; i++) G.particles.push({ ring: true, x: cx, y: b.y + b.h / 2, vx: 0, vy: 0, r: 6 + i * 6, vr: 3, life: 10, max: 10, c: i ? '#7ac8ff' : '#ffffff' });
  for (let i = 0; i < ICE_CHUNKS; i++) {
    const u = (i + 0.5) / ICE_CHUNKS, x = cx + (u - 0.5) * w, y = top + h * (0.15 + ((i * 5) % 7) / 9);
    const out = (u - 0.5) * 2; // -1 at the left edge, 1 at the right
    G.particles.push({ chunk: ICE_SHARDS[i % ICE_SHARDS.length], x, y, vx: out * 3.2 + (Math.random() - 0.5) * 0.8, vy: -1.6 - Math.random() * 1.8,
      g: 0.2, rot: i, spin: (out >= 0 ? 1 : -1) * (3 + (i % 3)), life: 46, max: 46, bounced: false });
  }
}
/** The lightning's jump from one foe to the next: a jagged bolt lying on its side (drawParticles). */
function arcLine(ax, ay, bx, by) {
  G.particles.push({ zap: [bx - ax, by - ay], seed: G.t + ':' + Math.round(bx), x: ax, y: ay, vx: 0, vy: 0, g: 0, life: 14, max: 14 });
  sparks(bx, by, 6, ['#ffffff', '#fff07a', '#b08aff'], 1.8);
}
/** The bolt's jagged path (screen px) from the top of the screen down to (mx, by); it forks anew each `fork`. */
function boltPath(mx, by, seed, fork, top) { // (top: where it starts, else the top of the screen)
  const pts = [[mx, top == null ? Math.min(0, by - 40) : top]];
  for (let i = 1, py = pts[0][1]; py < by; i++) {
    py = Math.min(by, py + 7);
    const r = (hashStr(seed + ':' + i + ':' + fork) >>> 0) % 7;
    pts.push([py >= by ? mx : mx + r - 3, py]);
  }
  return pts;
}
/** Draws a bolt path wd px wide, colour(i) for segment i. */
function drawBoltPath(g, pts, wd, colour) {
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i], n = Math.max(1, by - ay);
    g.fillStyle = colour(i);
    for (let s = 0; s < n; s++) g.fillRect(Math.round(lerp(ax, bx, s / n)) - (wd >> 1), ay + s, wd, 1);
  }
}
/** Frozen foes glint (the string's setup, at a glance; drawSpellState too). */
function spellStateFx() {
  for (const t of hittables()) {
    const o = t.enemy || t.boss, b = t.box;
    if (!o) continue;
    if (frozenSolid(o) && G.t % 3 === 0) G.particles.push({ x: b.x + Math.random() * b.w, y: b.y + Math.random() * b.h, vx: 0, vy: 0, life: 10, max: 10, c: Math.random() < 0.5 ? '#ffffff' : '#bfe8ff', s: 1, g: 0 });
  }
}
/* The ranger's arrows build up in a foe (user requests 2026-12-22: the ranger's attacks "don't feel varied"; then "Enemies
 * should build up arrows until they burst at 3. Currently the ranger has a different animation for that burst arrow,
 * but the game won't know if it bursts until it hits"): every plain arrow that hits a foe sticks in it (shown as a
 * shaft), and the one that lands with QUILL_MAX already there bursts them, 1 damage each, each flashing white and
 * popping, its damage gold, with a medium hit's weight. They fall out QUILL_LIFE frames after the last one landed.
 * Nothing on the bow or the arrow says which one will burst: it's the foe that shows how many it has.
 * On a boss too, and on each of the hydra's heads by itself (user 2026-12-24: "the printer boss doesn't show arrow buildup
 * with the ranger"): it only ever counted on ordinary foes, so the ranger fought every boss without it. */
const QUILL_MAX = 2, QUILL_LIFE = 150;
const QUILL_PERFECT_MUL = 2;
/** The arrows fall out, a while after the last one landed. */
function dropQuills(e) { if (e.quills && e.quills.length && G.t - e.quillT > QUILL_LIFE) e.quills = []; }
function quillHit(e, p, cx, cy, boss) { // boss: what to hit, when e is a boss or a part of one (hittables)
  if (e.dead || e.dying || e.alive === false) return;
  const vert = !p.vx && !!p.vy, dir = vert ? Math.sign(p.vy) : Math.sign(p.vx) || 1;
  const qs = (e.quills = e.quills || []);
  if (qs.length < QUILL_MAX) {
    const k = qs.length ? 3 : 0; // (the second sits a little apart from the first)
    qs.push(vert ? { vert, dir, dx: clamp(cx - e.x + k, 2, e.w - 2), dy: dir > 0 ? 2 : e.h - 2 } : { vert, dir, dx: dir > 0 ? 2 : e.w - 2, dy: clamp(cy - e.y - k, 2, e.h - 2) });
    e.quillT = G.t;
    return;
  }
  // a perfect power shot landing as the third arrow sets the burst off bigger, at QUILL_PERFECT_MUL the damage (user
  // request 2026-12-22: "Have ranger's perfectly charged power shot cause the 3 arrow burst to explode bigger with
  // double damage", "boost the burst as the 3rd arrow only"); the power shot sticks like an arrow as the first or second
  const boost = !!p.perfect, mul = boost ? QUILL_PERFECT_MUL : 1;
  for (const q of qs) {
    const qx = e.x + q.dx, qy = e.y + q.dy;
    puff(qx, qy, boost ? 10 : 5, '#ffffff', boost ? 2.6 : 1.6, 0.3); sparks(qx, qy, boost ? 16 : 8, ['#ffffff', '#ffe070', '#c8a060'], boost ? 3.4 : 2.2);
    if (boost) G.particles.push({ ring: true, x: qx, y: qy, vx: 0, vy: 0, r: 2, vr: 1.8, life: 9, max: 9, c: '#ffe070' });
  }
  if (boost) G.particles.push({ ring: true, x: e.x + e.w / 2, y: e.y + e.h / 2, vx: 0, vy: 0, r: 4, vr: 2.4, life: 11, max: 11, c: '#ffffff' });
  const n = qs.length; e.quills = [];
  const info = { burst: true, big: boost };
  if (boss) boss.hit(heroDmg(1) * n * mul, dir, 0, false, info); else enemyHit(e, heroDmg(1) * n * mul, vert ? 0 : dir, boost ? 1.5 : 0.5, false, info);
  hitWeight(boss || { enemy: e }, boost ? 'heavy' : 'medium');
  Sound.sfx(boost ? 'boom' : 'hit');
}
/* The movement specials (the monk's dash kick, the rogue's dash, the ranger's flip, the wizard's blink) cut into anything
 * the hero is doing: a swing, its recovery, the monk's missed punch (user request 2026-12-23: "monk's special should
 * interrupt the combo and be useable at all times. That should apply to all heroes with dashes or movement skills",
 * "cooldown still applies. mid swing and recovery"). The rest of the swing is dropped, with any press waiting behind it,
 * and the string starts over. The ranger's and wizard's shot has already gone, so its recovery runs on: cutting in
 * must not make them shoot faster. */
function cutString(h) { h.atkT = 0; h.atkKind = ''; h.combo = 0; h.comboT = 0; h.atkBuf = 0; h.relAtk = 0; h.recoilT = 0; }
/* The kick is untouchable KICK_SAFE frames after it ends, and touching a foe doesn't hurt until it is clear of it
 * (ROGUE_SLIP_MORE frames more at most), as after the rogue's hits (user request 2026-12-23: "the monk's kick should have
 * invulnerablity for a brief moment after the kick ends. If someone ends the kick inside an enemy, they always take a hit
 * without being able to do anything about it"; it was 2 frames). */
const KICK_LEN = 14, KICK_SAFE = 14;
function stringNext(h) { return h.comboT > 0 && h.combo < 3 ? h.combo + 1 : 1; }
// The monk has one dive kick a jump (h.dived: set as it bounces him off something, cleared as he lands; user 2026-12-23:
// "monk down attack in the air looks to be spammable", then "down spam for the monk is still happening" once it only
// waited 20 frames between bounces). It snapped him straight back down, so mashing hit every 15 frames for as long as he
// liked: 7.6 damage a second to the ground combo's 4.8, from safely overhead. After the bounce, down + attack is a punch.
function handleAttack(h, inp) {
  const cx = h.x + h.w / 2;
  if (h.relAtk > 0) h.relAtk--;
  if (inp.pressed.attack) h.atkBuf = h.atkCd + ATK_BUF; else if (h.atkBuf > 0) h.atkBuf--;
  const press = h.atkBuf > 0 || h.relAtk > 0;
  if (press && h.atkCd === 0 && h.dashT === 0 && h.backflip === 0 && h.chargeT === 0) {
    h.relAtk = 0; h.atkBuf = 0;
    h.hitIds = new Set();
    const aim = inp.held.up ? 'up' : inp.held.down && !h.onGround && !h.dived ? 'down' : '';
    if (aim) aimedAttack(h, aim);
    else switch (h.cls) {
      case 'knight': {
        // the three-swing combo (KNIGHT_COMBO): slash, sweep, overhead chop, hit or miss; a pause starts it over
        h.combo = h.comboT > 0 && h.combo < 3 ? h.combo + 1 : h.comboT > 0 && h.combo === 3 && knightRank(h) >= 2 && h.onGround ? 4 : 1;
        if (h.combo === 4) { startRush(h); break; } // (promotions: 57-promotions.js)
        const s = knightSwing(h, h.combo);
        h.atkT = h.atkLen = s.len; h.atkKind = s.kind; h.atkCd = s.cd; h.comboT = s.cd + KNIGHT_COMBO_GAP; Sound.sfx('sword');
        swingStep(h); // (melee push: a step into the swing)
        break;
      }
      case 'ranger':
        h.combo = stringNext(h); h.atkT = h.atkLen = h.combo === 3 ? 18 : 15; h.atkKind = 'shoot'; h.atkCd = ARROW_CDS[h.combo - 1]; h.comboT = h.atkCd + STRING_GAP; Sound.sfx('arrow'); if (h.combo === 3) Sound.sfx('fwip'); // (ARROW_CDS)
        // (the second leaves from the low bow, unless on the move, where the bow stays up)
        spawnProj({ friendly: true, kind: 'arrow', x: cx + h.face * 8, y: h.y + (h.combo === 2 && h.onGround && Math.abs(h.vx) <= 0.3 ? 11 : 9), vx: 6 * h.face, vy: 0, dmg: 1, life: 42, quill: true, third: h.combo === 3 }); // (quill: it sticks in what it hits: quillHit)
        break;
      case 'rogue': h.combo = stringNext(h); h.atkT = h.atkLen = 10; h.atkKind = 'stab'; h.atkCd = 11; h.comboT = 11 + STRING_GAP; Sound.sfx('dagger'); break;
      case 'wizard':
        // the string: rock, ice, lightning (STONE_SPEED: the notes there). The rock recovers in STONE_CD, the others in 32
        h.combo = stringNext(h); h.atkT = h.atkLen = 14; h.atkKind = 'cast'; h.atkCd = h.combo === 1 ? STONE_CD : 32; h.comboT = h.atkCd + STRING_GAP;
        if (h.combo === 1) { Sound.sfx('stoneCast'); spawnProj({ friendly: true, kind: 'stone', x: cx + h.face * 10, y: h.y + 7, vx: STONE_SPEED * h.face, vy: 0, dmg: 1, life: 40 }); if (h.onGround) puff(cx + h.face * 12, h.y + h.h, 5, '#c8ac84', 2, 0.8); }
        else if (h.combo === 2) { Sound.sfx('iceCast'); spawnProj({ friendly: true, kind: 'ice', x: cx + h.face * 12, y: h.y + 7, vx: ICE_SPEED * h.face, vy: 0, dmg: 2, life: 48 }); }
        else { Sound.sfx('crackle'); callLightning(h, cx); }
        break;
      case 'monk':
        // the combo only builds while punches connect: a punch that hit nothing starts it over (user decision
        // 2026-12-18, so mashing at the air never reaches the 2-damage finisher)
        h.combo = h.comboT > 0 && h.combo < 3 && h.punchLanded ? h.combo + 1 : 1;
        if (h.combo === 2 && heroFx().quickFinish) h.combo = 3; // Signature gi: the finisher after one landed jab
        h.punchLanded = false;
        h.atkT = h.atkLen = h.combo === 3 ? 16 : 11; h.atkKind = 'punch' + h.combo;
        h.atkCd = h.combo === 3 ? 22 : 8; h.comboT = 30; Sound.sfx('punch');
        // Flurry (Signature sash): the finisher is three blows, a jab, a jab and the uppercut (1, 1, 2)
        if (h.combo === 3 && heroFx().flurry) { h.atkKind = 'flurry'; h.atkT = h.atkLen = 22; h.atkCd = 28; }
        // (the flurry hops on its uppercut; uppHop: the uppercut thrown from the ground still pushes, meleeHit)
        h.uppHop = h.combo === 3 && h.onGround && h.atkKind !== 'flurry';
        if (h.uppHop) h.vy = -2;
        swingStep(h); // (melee push: a step into the punch)
        // in the air combo after the dragon palm, the third press is the axe kick (slamFoe)
        if (h.combo === 3 && h.juggle && !h.onGround) { h.atkKind = 'axe'; h.atkT = h.atkLen = AXE_LEN; h.atkCd = AXE_CD; h.juggle = false; Sound.sfx('dash'); }
        break;
      default: break;
    }
  }
  // the rogue's Shadowstep: while a thrown dagger flies, special goes to it (instead of throwing another)
  if (inp.pressed.special && h.cls === 'rogue' && (heroFx().shadowstep || heroRank() >= 2) && h.backflip === 0 && shadowstep(h)) inp.pressed.special = false;
  if (inp.pressed.special && h.spCd === 0 && h.backflip === 0) { // (it cuts any swing short: cutString)
    switch (h.cls) {
      case 'ranger':
        h.spCd = specialCd('ranger'); cutString(h);
        {
          // flip volley (SPEC 7.6): leap toward the held direction (backward when nothing is held),
          // invulnerable, and fire the volley the way the hero faces at the top of the flip. On the
          // ground a high leap of ~3 tiles; in the air a quicker, flatter flip-dash (user request 2026-12-18).
          // Untouchable for the whole flip and FLIP_LAND_GRACE frames after it lands.
          const held = (inp.held.right ? 1 : 0) - (inp.held.left ? 1 : 0);
          const dir = held || -h.face;
          const ground = h.onGround || h.coyote > 0;
          const len = ground ? 28 : 24;
          h.backflip = h.flipT = h.flipLen = len; h.flipDir = dir === h.face ? 1 : -1; h.volleyAt = ground ? 13 : 10;
          h.flipVx = dir * (ground ? 1.75 : 2.1);
          h.vy = ground ? -4.2 : Math.min(h.vy, -2.4);
          h.vx = h.flipVx; h.onGround = false; h.onMover = null; h.coyote = 0; h.jumpBuf = 0; h.dropT = 0;
          h.evadeT = Math.max(h.evadeT, len);
          h.flipGrace = len + 40; // the landing grace applies if it lands within 40 frames of the flip ending
          Sound.sfx('backflip');
          puff(cx, ground ? h.y + h.h : h.y + h.h / 2, 6, '#e8e0d0', 1.6, ground ? 0.5 : 0);
        }
        break;
      case 'rogue': {
        // the dash-through stab (ROGUE_DASH_*): toward the held direction, else the way it faces
        const held = (inp.held.right ? 1 : 0) - (inp.held.left ? 1 : 0);
        if (held) h.face = held;
        h.spCd = specialCd('rogue'); h.dashT = ROGUE_DASH_LEN; h.evadeT = Math.max(h.evadeT, ROGUE_DASH_EVADE);
        cutString(h); h.hitIds = new Set(); Sound.sfx('shadowflip');
        // (the slip from the start, not only from its first hit: a dash that stopped just as it reached a foe hadn't hit it
        // yet, and was hurt 5 frames later)
        h.slipT = Math.max(h.slipT, ROGUE_DASH_LEN + ROGUE_SLIP); h.slipMore = ROGUE_SLIP_MORE;
        puff(cx, h.y + h.h / 2, 6, '#3a2a5a', 1.4, 0);
        break;
      }
      case 'wizard': blink(h); break;
      case 'monk': {
        // toward the held direction, as the rogue's: mid-swing the monk can't turn, and an escape would have gone forward
        const held = (inp.held.right ? 1 : 0) - (inp.held.left ? 1 : 0);
        if (held) h.face = held;
        cutString(h); h.atkCd = Math.min(h.atkCd, KICK_LEN); // (ready to punch as the kick ends)
        h.spCd = specialCd('monk'); h.dashT = KICK_LEN; h.evadeT = Math.max(h.evadeT, KICK_LEN + KICK_SAFE); h.hitIds = new Set(); Sound.sfx('dash');
        h.slipT = Math.max(h.slipT, KICK_LEN + KICK_SAFE); h.slipMore = ROGUE_SLIP_MORE;
        break;
      }
      default: break;
    }
  }
  // melee hit windows
  if (h.atkT > 0) {
    const el = h.atkLen - h.atkT; // frames elapsed
    if (h.atkKind === 'slash' && el >= 5 && el <= 12) {
      meleeHit(h.face > 0 ? { x: h.x + h.w - 2, y: h.y - 8, w: 26, h: 28 } : { x: h.x - 24, y: h.y - 8, w: 26, h: 28 }, 2, 3.2, true);
    } else if (h.atkKind === 'slash2' && el >= 2 && el <= 7) {
      // the knight's sweep (user reports 2026-12-22: the backhand looked like fencing, a spin slash wasn't wanted, "it
      // needs to feel unique though"): a quick, light cut flat across the front, as tall as the slash. It reaches as
      // far as the slash, BACKHAND_REACH past the body (the backhand's 22 from mid-body missed goblins and interns
      // after the slash's bigger push).
      meleeHit({ x: h.face > 0 ? h.x + h.w / 2 : h.x - BACKHAND_REACH, y: h.y - 8, w: BACKHAND_REACH + h.w / 2, h: 28 }, 1, 1.6, false); // (the sweep's crescent: flat at the waist, rising at the front to chest height; at the waist only, it missed bats, wisps and the floating Lich, 16.9 s on average, not 14.6)
    } else if (h.atkKind === 'chop' && el >= 8 && el <= 13) {
      // the overhead chop: the sword comes down from over the head onto the front, heavy. Its hit area is the drawn arc's
      // front half (user request 2026-12-22: "3rd knight attack should have a taller hitbox based on the slash"; it was
      // 34 px tall and reached past the arc): from over the helmet (the arc's top) down
      // to the flash on the ground in front, and out to the arc's far edge, CHOP_REACH px from the hero's middle
      const cx = h.x + h.w / 2;
      meleeHit({ x: h.face > 0 ? cx - 3 : cx - CHOP_REACH, y: h.y - CHOP_ARC_R - 1, w: CHOP_REACH + 3, h: h.h + CHOP_ARC_R + 4 }, 3, 4, true);
      if (el === 10) groundBreak(h, cx + h.face * (CHOP_ARC_R - 4)); // (promotions)
      if (el === 8) { h.vx = h.face * 1.0; shake(2); } // (shake was 1: the finisher lands harder)
      if (el === 10 && h.onGround) puff(cx + h.face * (CHOP_ARC_R - 6), h.y + h.h - 1, 6, '#d8ccb0', 1.8, 0.6); // (the blade meets the ground: dust)
    } else if (h.atkKind === 'cstab' && el >= 4 && el <= 9) {
      // the knight's charged stab: the lunge drives the knight forward; the hit area is the blade (KNIGHT_STAB_*)
      if (el < 4 + KNIGHT_LUNGE_LEN) h.vx = h.face * KNIGHT_LUNGE_V;
      // (+ h.vx: the knight moves after this, so the blade is drawn where the knight is about to be)
      // (its reach and damage grow at rank 4, and it launches what it hits: stabHit, 57-promotions.js)
      stabHit(h, { x: (h.face > 0 ? h.x + h.w - 2 : h.x - stabReach(h)) + h.vx, y: h.y + 3, w: stabReach(h) + 2, h: 10 });
    } else if (h.atkKind === 'stab' && el >= 2 && el <= 6) {
      // the rogue's swing: a small arc from chest height down and out to the side, so it also catches enemies at
      // the rogue's feet (user request 2026-12-18). Reach 18 px (10% longer than the old 16 px stab).
      meleeHit(rogueStabBox(h), 1, ROGUE_KB, false); // (from mid-body: it hits a foe the rogue overlaps)
    } else if (h.atkKind.startsWith('punch') && el >= 2 && el <= 6) {
      const upper = h.atkKind === 'punch3';
      const box = upper ? { x: h.face > 0 ? h.x + h.w - 4 : h.x - 12, y: h.y - 10, w: 16, h: 24 } : { x: h.face > 0 ? h.x + h.w / 2 : h.x - MONK_JAB_REACH, y: h.y + 3, w: MONK_JAB_REACH + h.w / 2, h: 10 };
      if (meleeHit(box, upper ? MONK_FINISHER_DMG : 1, upper ? 3.5 : 1.2, upper)) h.punchLanded = true;
    } else if (h.atkKind === 'flurry') {
      // three blows, each its own hit: forward jabs at 2-4 and 8-10, the uppercut at 14-17
      if (el === 8 || el === 14) h.hitIds = new Set();
      const fwd = { x: h.face > 0 ? h.x + h.w / 2 : h.x - MONK_JAB_REACH, y: h.y + 3, w: MONK_JAB_REACH + h.w / 2, h: 10 };
      if (el >= 2 && el <= 4) { if (meleeHit(fwd, 1, 1.0, false)) h.punchLanded = true; }
      else if (el >= 8 && el <= 10) { if (meleeHit(fwd, 1, 1.0, false)) h.punchLanded = true; }
      else if (el >= 14 && el <= 17) { if (meleeHit({ x: h.face > 0 ? h.x + h.w - 4 : h.x - 12, y: h.y - 10, w: 16, h: 24 }, 2, 3.5, true)) h.punchLanded = true; if (el === 14) { Sound.sfx('punch'); if (h.onGround) h.vy = -2; } }
      if (el === 8) Sound.sfx('punch');
    } else if (h.atkKind.startsWith('punch') && el === 7 && !h.punchLanded) {
      // the punch whiffed: endlag. He stays overextended, then pulls back; no punch or aimed strike
      // until it ends (about a third of a second from the start of the missed punch)
      h.atkCd = Math.max(h.atkCd, MONK_WHIFF_CD - 7);
      h.atkKind = 'whiff'; h.atkT = h.atkLen = MONK_WHIFF_CD - 7;
      puff(h.x + h.w / 2 + h.face * 16, h.y + 8, 2, '#d8d0c8', 0.8, 0.3);
    } else if (h.atkKind === 'ubolt') {
      if (el === SKY_BOLT_AT) skyBolt(h);
    } else if (h.atkKind === 'uslash' && el >= 2 && el <= 11) {
      // the arc sweeps from behind, over the helmet, to the front: it also catches what the hop rises past
      meleeHit({ x: h.x - 11, y: h.y - 24, w: h.w + 22, h: 36 }, 2, 2.4, true);
    } else if (h.atkKind === 'ustab' && el >= 1 && el <= 6) {
      meleeHit({ x: h.x - 4 + h.face * 3, y: h.y - 28, w: h.w + 8, h: 36 }, 1, ROGUE_KB, false);
    } else if (h.atkKind === 'cpalm' && el >= 1 && el <= 6) {
      // the monk's counter-palm: a heavy open palm straight out, body high (COUNTER_*)
      meleeHit({ x: h.face > 0 ? h.x + h.w - 2 : h.x - COUNTER_REACH, y: h.y - 2, w: COUNTER_REACH + 2, h: h.h + 2 }, COUNTER_DMG, COUNTER_KB, true);
    } else if (h.atkKind === 'palm' && el >= 2 && el <= 6) {
      meleeHit({ x: h.face > 0 ? h.x + h.w - 2 : h.x - PALM_REACH, y: h.y + 2, w: PALM_REACH + 2, h: 14 }, PALM_DMG, PALM_KB, true);
    } else if (h.atkKind === 'axe' && el >= 4 && el <= 10) {
      // the axe kick: the heel comes down in front, from over the head to below the feet
      meleeHit({ x: h.face > 0 ? h.x + h.w / 2 : h.x - 20, y: h.y - 10, w: 20 + h.w / 2, h: h.h + 20 }, AXE_DMG, 1, true);
      if (el === 4) { h.vy = Math.max(h.vy, 1.5); shake(2); }
    } else if (h.atkKind === 'upalm' && el >= 1 && el <= DRAGON_HIT_END) {
      // the dragon palm hits all the way up, wider than the body (each foe once)
      // (from over the head down to the feet: a launcher has to catch a slime or a bat beside the monk as it springs)
      meleeHit({ x: h.x - DRAGON_SIDE + h.face * 2, y: h.y - 24, w: h.w + DRAGON_SIDE * 2, h: h.h + 26 }, h.counterHit ? COUNTER_DMG : 2, 3.5, true);
      if (el % 2 === 0) G.particles.push({ x: h.x + h.w / 2 + (Math.random() - 0.5) * 8, y: h.y + h.h - 2, vx: 0, vy: 0.3, life: 12, max: 12, c: el % 4 ? '#ffd060' : '#fff0a0', s: 2, g: 0 });
    } else if (h.atkKind === 'dslash' && el >= 3 && !h.onGround) {
      if (meleeHit({ x: h.x - 4, y: h.y + h.h - 4, w: h.w + 8, h: 19 }, 2, 1.5, true)) pogo(h);
    } else if (h.atkKind === 'dstab' && el >= 2 && !h.onGround) {
      if (meleeHit({ x: h.x - 2, y: h.y + h.h - 4, w: h.w + 4, h: 18 }, 1, 1.2, false)) pogo(h);
    } else if (h.atkKind === 'dive' && el >= 1 && !h.onGround) {
      if (meleeHit({ x: h.x - 3, y: h.y + h.h - 6, w: h.w + 6, h: 14 }, h.counterHit ? COUNTER_DMG : 2, 2, true)) pogo(h);
    }
  }
}

/**
 * Up + attack strikes upward (on the ground too, though the up arrow also jumps); Down + attack in mid-air
 * strikes downward and bounces off whatever it hits (user request 2026-12-18). Ranged classes shoot straight
 * up or down; a downward shot kicks the hero up a little. Down + Jump still drops through platforms.
 */
function aimedAttack(h, aim) {
  const cx = h.x + h.w / 2, up = aim === 'up';
  h.counterHit = false; // (monkCounter sets it: the counter's damage and stun)
  switch (h.cls) {
    case 'knight': h.combo = 0; h.atkT = h.atkLen = up ? 18 : 24; h.atkKind = up ? 'uslash' : 'dslash'; h.atkCd = up ? 24 : 20; Sound.sfx('sword'); break;
    case 'rogue': h.atkT = h.atkLen = up ? 10 : 18; h.atkKind = up ? 'ustab' : 'dstab'; h.atkCd = 11; Sound.sfx('dagger'); break;
    case 'monk':
      // the dragon palm (DRAGON_*): springs up palm first, hitting all the way up
      if (up) {
        h.combo = 0; h.atkT = h.atkLen = DRAGON_LEN; h.atkKind = 'upalm'; h.atkCd = DRAGON_CD; Sound.sfx('punch'); Sound.sfx('dash');
        if (h.onGround || h.coyote > 0) { h.vy = -DRAGON_RISE; h.onGround = false; h.onMover = null; h.coyote = 0; h.takeoffT = TAKEOFF_SQUAT; puff(h.x + h.w / 2, h.y + h.h, 5, '#e8e0d0', 1.4, 0.4); }
        else if (!h.airPalm) { h.vy = Math.min(h.vy, -DRAGON_AIR_RISE); h.airPalm = true; }
      }
      else { h.atkT = h.atkLen = 30; h.atkKind = 'dive'; h.atkCd = 18; h.vy = Math.max(h.vy, 4.2); h.vx = h.face * 1.2; Sound.sfx('dash'); }
      break;
    case 'ranger':
      h.atkT = h.atkLen = 12; h.atkKind = up ? 'ushoot' : 'dshoot'; h.atkCd = ARROW_CD; Sound.sfx('arrow');
      // from where the sprite holds the arrow (a little in front of centre)
      spawnProj({ friendly: true, kind: 'arrow', x: cx + h.face * (up ? 5 : 3), y: up ? h.y - 4 : h.y + h.h + 4, w: 4, h: 10, vx: 0, vy: up ? -6 : 6, dmg: 1, life: 42, quill: true });
      if (!up) recoil(h);
      break;
    case 'wizard':
      // up, lightning out of the staff (skyBolt, on frame SKY_BOLT_AT); down, a boulder (boulderLand): the string's own magic, fire
      // being the great fireball's (user 2026-12-23: "does it make sense for the wizard's up attack to be a fireball?")
      h.atkT = h.atkLen = 14; h.atkKind = up ? 'ubolt' : 'drock'; h.atkCd = 32;
      if (!up) {
        Sound.sfx('stoneCast');
        spawnProj({ friendly: true, kind: 'boulder', vert: true, x: cx + h.face * 3, y: h.y + h.h + 8, vx: 0, vy: ICE_SPEED, grav: 0.06, dmg: 2, life: 64, face: h.face });
        recoil(h);
      }
      break;
    default: break;
  }
}

/** A downward shot pushes the hero up a little (slows a fall; can't hover). */
function recoil(h) { if (!h.onGround) { h.vy = Math.min(h.vy, -2.2); h.pogoT = 6; } }

/** A downward strike connected: bounce off it. */
function pogo(h) {
  if (h.cls === 'knight' && h.atkKind === 'dslash' && heroFx().shieldDrop) shieldDrop(h); // a Shield Drop onto a foe shakes the rest too
  h.vy = -4.8; h.pogoT = 14; h.coyote = 0; h.onGround = false;
  if (h.cls === 'rogue') h.airJumps = Math.max(h.airJumps, 1); // the shadow flip comes back
  if (h.cls === 'monk') h.dived = true;
  h.atkT = 0; h.atkCd = Math.min(h.atkCd, 6); // chain bounces
  Sound.sfx('land');
  puff(h.x + h.w / 2, h.y + h.h + 2, 5, '#ffffff', 1.4, 0.2);
}

function blink(h) {
  const dist = 56;
  let tx = h.x + dist * h.face;
  // back off until the destination is free
  let ok = false;
  for (let k = 0; k < 14; k++) {
    if (!boxSolid(tx, h.y, h.w, h.h)) { ok = true; break; }
    tx -= 4 * h.face;
  }
  if (!ok || Math.abs(tx - h.x) < 8) { Sound.sfx('clink'); h.spCd = 10; return; }
  if (heroFx().blinkBurst) { fireBurst(h.x + h.w / 2, h.y + h.h / 2, null); sparks(h.x + h.w / 2, h.y + 9, 8, ['#ffa030', '#ff5a1a', '#fff0a0'], 2); } // Signature gloves
  // he goes as a gust (51-storm.js), an afterimage where he was
  blinkGust(h.x + h.w / 2, tx + h.w / 2, h.y - 1, h.face);
  G.particles.push({ x: h.x + h.w / 2, y: h.y + 8, vx: 0, vy: 0, life: 20, max: 20, ghost: { cls: h.cls, pose: 'sp1', face: h.face, tint: 'flash' }, gx: h.x, gy: h.y });
  h.x = tx; h.vy = Math.min(h.vy, 0); h.blinkT = 12; h.evadeT = Math.max(h.evadeT, 12);
  cutString(h);
  h.spCd = specialCd('wizard'); h.atkT = h.atkLen = 12; h.atkKind = 'blink';
  Sound.sfx('blink');
}

/** The monk's Signature wraps: a landed punch stuns for a moment, at most once a second per enemy (so the combo
 *  can't pin it: DESIGN-RULES 1.4). */
function punchStun(h, t) {
  const n = heroFx().punchStun, e = t.enemy;
  if (h.cls === 'monk' && (h.atkKind === 'cpalm' || (h.counterHit && (h.atkKind === 'upalm' || h.atkKind === 'dive'))) && e) return COUNTER_STUN;
  if (!n || h.cls !== 'monk' || !e || !(h.atkKind.startsWith('punch') || h.atkKind === 'flurry')) return 0;
  if (e.punchStunAt != null && e.t - e.punchStunAt < 60) return 0;
  e.punchStunAt = e.t;
  return n;
}

/** Apply a melee hitbox to every hittable thing (each once per swing). */
/* Melee recoil (user report 2026-12-22: "it's too hard for the monk and rogue to do up close damage without taking
 * damage from collision"): a hit shoves the foe back about 1 px a frame, but the hero walks at about 2, so holding
 * forward through a combo walked the hero into what it had just hit. As in Hollow Knight, a forward hit that lands on
 * the ground now pushes the hero back a step (MELEE_RECOIL[cls] px a frame, against the held direction; about 7 px
 * for the knight). The rogue has none: its hit lets it slip through the foe instead (ROGUE_SLIP), so it can backstab. */
// (the monk's jabs push it back less, MONK_JAB_RECOIL: the full recoil pushed it out of reach, so the next jab whiffed)
const MELEE_RECOIL = { knight: 2.2, monk: 1.8 }, MONK_JAB_RECOIL = 1.0;
// The recoil holds for RECOIL_FRAMES frames, easing off, whatever is held (user report 2026-12-22: holding toward a foe
// while attacking walked the hero into it: the one-frame push was undone by the held direction within 2-3 frames, so
// the knight, monk and rogue lost a heart or two every 5 s against a slime, goblin or bot, and the knight's damage on a
// slime fell from 13 to 2). About 10 px for the knight, 8 for the monk's finisher, 4.5 for its jabs. As in Hollow Knight.
const RECOIL_FRAMES = 8;
// (a negative speed is a step forward: swingStep)
function startRecoil(h, speed) { h.recoilV = -h.face * speed; h.recoilT = RECOIL_FRAMES; h.vx = h.recoilV; }
/* Melee push, beat 'em up style (user decisions 2026-12-22: "melee attacks should move the character forward and knock
 * the enemy back", then "move more towards dead cells beat 'em up style" in place of a sweet-spot distance; it replaces
 * the knight's recoil off close hits, and the hero's recoil off any foe that moves). For the knight and the monk on the
 * ground, the hero and the foe travel forward together through a combo:
 * - every swing steps the hero forward (SWING_STEP: ~4 px for the knight, ~3 for the monk over 8 frames), unless a foe
 *   is already within STEP_CLEAR px in front, or a direction is held (the hero's own move takes over);
 * - every hit slides the foe a fixed SHOVE px (e.shove, over ~10 frames; a wall stops it), a little more than the step,
 *   and a finisher (FINISHERS) FINISH_SHOVE, out of reach, to end the string;
 * - a foe that doesn't move (a Gatekeeper's shield took the hit) bounces the hero back instead (MELEE_RECOIL).
 * The rogue keeps its slip through the foe (ROGUE_SLIP); bosses and the monk's air combo aren't pushed. */
// (user report 2026-12-22: "beat em up push is almost nonexistent": a hit moved a foe 0-17 px, a jab ~5, as the foe
// walked straight back in while it was pushed; now it can't for SHOVE_HOLD frames, and the step and push are bigger:
// the knight was 0.9 a frame and 8 px, the monk 0.7 and 6, the finishers 24 and 20)
// (a bigger, faster push, 18 and 10 px, the chop 48, 40% a frame, held 20, was tried on 2026-12-22 and rolled back the
// same day: it was asked for while the training room's dummies weren't pushed at all, a bug, shoveStep)
const SWING_STEP = { knight: 1.8, monk: 1.4 }, STEP_CLEAR = 6, SHOVE_HOLD = 16;
// (the finishers pushed 36 and 30 px: "It makes following up difficult", user report 2026-12-22)
const SHOVE = { knight: 14, monk: 8 }, FINISH_SHOVE = { knight: 26, monk: 22 }, SHOVE_RATE = 0.25;
const SHOVE_KINDS = new Set(['slash', 'slash2', 'chop', 'punch1', 'punch2', 'punch3', 'flurry', 'palm', 'cpalm']);
const FINISHERS = new Set(['chop', 'punch3', 'palm', 'cpalm']);
/** The gap from the hero's front to a foe's near side (negative: the foe overlaps the hero, or is behind it). */
function gapAhead(h, e) { return h.face > 0 ? e.x - (h.x + h.w) : h.x - (e.x + e.w); }
function swingStep(h) {
  if (!h.onGround || !SWING_STEP[h.cls] || !G.entry) return;
  const near = (e) => !e.dead && gapAhead(h, e) < STEP_CLEAR && gapAhead(h, e) > -(e.w + h.w) && e.y < h.y + h.h && e.y + e.h > h.y;
  if (G.entry.rt.enemies.some(near)) return;
  // (nor into a boss, which isn't pushed: the knight's steps walked it into the Lich)
  const b = G.fight && G.fight.boss;
  if (b && !b.dead && (b.heads ? b.heads.some((p) => p.alive && near(p)) : near(b))) return;
  startRecoil(h, -SWING_STEP[h.cls]);
}
/** A melee hit slides a foe back (shoveFoe), SHOVE_RATE of what's left each frame; a wall stops it. (Also the training
 *  room's dummies: user report 2026-12-22, they never moved, as the push replaced the knockback they slid under.) */
function shoveStep(e) {
  if (!e.shove) return;
  const s = Math.abs(e.shove) < 0.5 ? e.shove : e.shove * SHOVE_RATE, sx0 = e.x;
  // (a wall stopping it pushes the hero back instead, as a cornered fighter does: the knight ended up inside a slime)
  if (isFlier(e)) e.x += s;
  else if (moveX(e, s)) { const h = G.hero; if (h && h.onGround && h.recoilT === 0 && gapAhead(h, e) < STEP_CLEAR + 4 && Math.sign(e.shove) === h.face) startRecoil(h, MELEE_RECOIL[h.cls] || 1.8); e.shove = 0; }
  e.shoveMoved = e.x - sx0;
  if (e.shove) { e.shove -= s; if (Math.abs(e.shove) < 0.05) e.shove = 0; }
}
function shoveFoe(e, h) {
  if (e.type === 'security') return;
  // (away from the hero, whichever side it's on)
  const dir = Math.sign(e.x + e.w / 2 - (h.x + h.w / 2)) || h.face;
  e.shove = dir * (FINISHERS.has(h.atkKind) ? FINISH_SHOVE[h.cls] : SHOVE[h.cls]);
  e.shoveT = SHOVE_HOLD; e.shoveDir = dir; // (it can't walk back in meanwhile: updateEnemy)
  if (isFlier(e)) e.kvx = 0; else e.vx = 0; // (the shove replaces the hit's own knockback)
}
// the heavy finishers plant the hero's feet until the swing ends (the knight's chop, 26 frames, let the hero walk a
// tile into the foe while it recovered; the monk's uppercut likewise), and so does the monk's missed jab ('whiff': a
// jab thrown just out of reach missed, and its 13-frame recovery walked the monk into the foe, 5-9 hearts every 15 s)
const PLANTED_KINDS = new Set(['chop', 'punch3', 'whiff']);
// the monk's jab reaches MONK_JAB_REACH px past its body (was 15; the rogue's swing 18, the knight's 24)
const MONK_JAB_REACH = 18; // (its box, and the rogue's swing, start mid-body, so they hit a foe the hero overlaps)
const RECOIL_KINDS = new Set(['slash', 'slash2', 'chop', 'punch3', 'flurry', 'palm', 'cpalm']);
/* The knight's three-swing combo (user decision 2026-12-22: "The knight should have a 3 swing combo regardless of if it
 * hits or not. The monk's combo can be stronger but require more skill"). Each press within KNIGHT_COMBO_GAP frames of
 * the last swing's recovery moves on: slash (2), sweep (1, quick; the backhand until 2026-12-22), overhead chop (3, heavy, a long recovery); a
 * pause starts it over. 6 damage in 62 frames, ~5.8 a second, hit or miss (the single slash was 2 every 24, 5 a second);
 * the monk's combo, 1 + 1 + 2 in 38 frames (~6.3 a second), only builds while every punch lands. */
const KNIGHT_COMBO = [
  { kind: 'slash', len: 18, cd: 18 },
  { kind: 'slash2', len: 12, cd: 14 }, // (the sweep; the backhand until 2026-12-22)
  { kind: 'chop', len: 26, cd: 30 },
];
const KNIGHT_COMBO_GAP = 16;
/* Hit weight (user requests 2026-12-22: after research into attack animation, the knight's string paused 3, 2 and 7
 * frames, the chop shaking the screen, and the struck foe shook; then "hits should feel weighty across the board with
 * bigger hits hitting harder"). Every hero hit has a tier: the game pauses (hitstop) for its frames, the struck foe
 * shakes side to side through the pause (drawEnemy), and the bigger ones shake the screen. Street Fighter V scales its
 * pauses alike (8, 12 and 15 for light, medium and heavy, at a slower pace). A small pause is skipped within
 * HITSTOP_GAP frames of the last (hitstop), so a volley or a flurry doesn't stutter. Each tier: [pause, screen shake]. */
const HIT_TIERS = { quick: [2, 0], light: [3, 0], medium: [4, 1], heavy: [7, 2] };
/** A melee hit's tier: the strings' finishers, the charged and special blows are heavy; the openers light. */
function meleeTier(h, heavy) {
  switch (h.atkKind) {
    case 'slash2': return 'quick'; // the knight's sweep
    case 'slash': case 'uslash': case 'dslash': case 'punch1': case 'punch2': case 'ustab': case 'dstab': return 'light';
    case 'stab': return h.combo === 3 ? 'medium' : 'light'; // the rogue's third cut, the lunge
    case 'upalm': case 'dive': return h.counterHit ? 'heavy' : 'medium';
    case 'palm': return 'medium';
    case 'chop': case 'cstab': case 'punch3': case 'cpalm': case 'axe': return 'heavy';
    case 'flurry': return h.atkLen - h.atkT >= 14 ? 'heavy' : 'light'; // its jabs, then its uppercut
    default: return heavy ? 'medium' : 'light';
  }
}
/** A shot's tier: the ranger's arrows quick (its third in a row, and a stagger arrow, more), the perfect arrow and the
 *  great fireball heavy, the fireball light (the third in a row more); a fire patch's burn ticks have none. */
function shotTier(p) {
  if (p.kind === 'firepatch') return null;
  if (p.kind === 'fire') return p.big ? 'heavy' : p.third ? 'medium' : 'light'; // (the third of a string, as the others')
  if (p.kind === 'stone' || p.kind === 'ice') return 'light'; // (the wizard's; its lightning: zapHit)
  if (p.kind === 'boulder') return 'medium';
  if (p.perfect) return 'heavy';
  if (p.stagger) return 'medium';
  return p.third ? 'light' : 'quick';
}
function hitWeight(t, tier, more = 0) { // (more: a promoted knight's chop)
  if (!tier) return;
  const [stop, screen] = HIT_TIERS[tier];
  hitstop(stop + more); if (screen) shake(screen + more / 2);
  if (t && t.enemy && G.stopAt === G.t) { t.enemy.shookAt = G.t; t.enemy.shookLen = G.hitstop; } // (the pause ran: hitstop)
}
const BACKHAND_REACH = 24; // the second hit's reach past the body, as the slash's
const CHOP_REACH = 31, CHOP_ARC_R = 27; // (the chop's arc, 70-render.js: radius CHOP_ARC_R from the hero's middle, 3 px thick, plus a pixel; a 23 px arc and a 27 px reach, the first try, slowed the knight's Lich fights: 5 of 8 over 17 s)
// the monk's combo finisher (the uppercut) does 3 (was 2), so the combo that needs every punch to land stays ahead of
// the knight's that doesn't: measured on a dummy, freeze frames included, the knight 4.8 a second, the monk 4.9 at 2
const MONK_FINISHER_DMG = 3;
function meleeHit(box, dmg, kb, heavy) {
  const h = G.hero;
  let landed = false, bounced = false, armored = false; // (bounced: a foe hit didn't move, so the hero recoils: shoveFoe)
  if (G.debugBoxes) G.debugBoxes = G.debugBoxes.filter((b) => G.t - b.t <= 6), G.debugBoxes.push({ x: box.x, y: box.y, w: box.w, h: box.h, t: G.t, kind: h.atkKind || (h.dashT > 0 ? 'dash' : '') }); // (dev: the hit-area audit)
  // enemy shots (user request 2026-12-18): the rogue's blade breaks them, the monk's punches deflect them, the knight's
  // sword passes through. Touching one counts as a hit, so a down strike bounces off it.
  let any = h.cls === 'rogue' ? breakShots(box) > 0 : h.cls === 'monk' ? deflectShots(box, h.face) > 0 : false;
  for (const t of hittables()) {
    if (h.hitIds.has(t.ref)) continue;
    if (!rectsOverlap(box, t.box)) continue;
    h.hitIds.add(t.ref);
    // backstab: the rogue's forward swing at an enemy that faces away does double damage, once in BACKSTAB_CD on that foe
    const back = h.cls === 'rogue' && h.atkKind === 'stab' && backstabOpen(t, h);
    const hp0 = t.enemy ? t.enemy.hp : 0;
    const sx = clamp(h.face > 0 ? box.x + box.w - 4 : box.x + 4, t.box.x, t.box.x + t.box.w);
    G.hitAt = { x: sx, y: box.y + box.h / 2 };
    const res = t.hit(heroDmg(dmg) * (back ? heroFx().backstabMul || BACKSTAB_MUL : 1), h.face, kb, heavy, { melee: true, back, fling: launching(h) && !!t.enemy && flies(t.enemy), fromAbove: h.y + h.h <= t.box.y + 6, stun: h.chargeT > 0 ? chargeStun(h) : punchStun(h, t) });
    G.hitAt = null;
    if (res === 'armor') { // it bounced off (54-armor.js, which has shown it): no weight, no push, and the hero is thrown back
      any = armored = true;
      if (h.cls === 'rogue') { h.slipT = heroFx().slipLen || ROGUE_SLIP; h.slipMore = ROGUE_SLIP_MORE; }
      continue;
    }
    if (res !== false) {
      any = true; if (t.enemy) landed = true; // (a boss gives no recoil: it pushed the knight off bosses it should stay on)
      // melee push (shoveFoe): the foe slides back a step, or, if the hit didn't land on it (a shield), the
      // hero bounces back
      // (the monk's uppercut hops it off the ground before it lands, so it counts as on the ground: it never pushed,
      // the foe got only the hit's own knockback, 13-23 px, and walked back; user report 2026-12-22)
      if (t.enemy && (h.onGround || (h.atkKind === 'punch3' && h.uppHop)) && SHOVE[h.cls] && SHOVE_KINDS.has(h.atkKind) && t.enemy.jugVy === undefined) {
        if (t.enemy.hp < hp0 && !t.enemy.dead) shoveFoe(t.enemy, h);
        else if (t.enemy.hp >= hp0) bounced = true;
      }
      // the monk's launcher and air combo (launchFoe, juggleHit, slamFoe)
      if (t.enemy && h.cls === 'monk') {
        if (h.atkKind === 'upalm') {
          if (launchFoe(t.enemy, h)) { h.juggle = true; h.combo = 0; h.punchLanded = true; h.comboT = JUGGLE_WINDOW; h.atkCd = Math.min(h.atkCd, JUGGLE_NEXT); }
        } else if (h.juggle && !h.onGround && (h.atkKind === 'punch1' || h.atkKind === 'punch2')) { juggleHit(t.enemy, h); h.vy = Math.min(h.vy, -JUGGLE_HOP); }
        else if (h.atkKind === 'axe') slamFoe(t.enemy, h);
      }
      if (back) { t.enemy.backAt = G.t; Sound.sfx('kill'); } // (its damage shows red: enemyHit)
      // hit and run: slip past for a moment. Bosses too (user report 2026-12-18: the Panel Hydra was nearly
      // impossible for the rogue, whose short swing has to touch a head to hit it)
      if (h.cls === 'rogue') { h.slipT = heroFx().slipLen || ROGUE_SLIP; h.slipMore = ROGUE_SLIP_MORE; }
      sparks(sx, box.y + box.h / 2, heavy ? 8 : 5);
      hitWeight(t, back ? 'heavy' : meleeTier(h, heavy), rankWeight(h)); // (the pause, the foe's shake, the screen's: HIT_TIERS)
    }
  }
  if (armored) armorRecoil(h);
  else if (bounced && h.onGround && MELEE_RECOIL[h.cls]) {
    if (RECOIL_KINDS.has(h.atkKind)) startRecoil(h, MELEE_RECOIL[h.cls]);
    else if (h.atkKind === 'punch1' || h.atkKind === 'punch2') startRecoil(h, MONK_JAB_RECOIL);
  }
  return any;
}

/** Which charging stance a class holds (20-heroes.js HERO_POSES charge*). */
function chargePose(cls) { return cls === 'wizard' || cls === 'rogue' ? 'wcharge' : cls === 'ranger' ? 'rcharge' : 'charge'; }

/** The pose to draw: heroPoseBase's, or while the ranger or wizard shoots on the move, the same on the walk's legs. */
function heroPose(h) {
  const p = heroPoseBase(h);
  if (!h.onGround || Math.abs(h.vx) <= 0.3 || !MOVING_SHOTS[h.cls] || !MOVING_SHOTS[h.cls].includes(p)) return p;
  return p + '_r' + runFrame(h.stride, h.cls);
}
function heroPoseBase(h) {
  if (h.dead > 0) return 'hurt';
  if (h.hurtT > 8 || h.stagger > 0) return 'hurt';
  if (h.drinkT > 0) return drinkPose(h); // (58-snacks.js)
  if (sitting(h)) return h.sitT % 260 > 252 || h.sitT > BENCH_WAIT + 900 ? 'sit1' : 'sit0'; // (on a bench: 58-snacks.js; left there long enough, they nod off)
  if (h.dashT > 0) return h.cls === 'rogue' ? 'atk1' : 'kick';
  if (h.chargeT > 0) return h.cls === 'knight' ? 'krush' : 'sp0';
  if (h.backflip > 0) return 'flip0';
  if (h.blocking) return 'sp0';
  if (h.atkT > 0) {
    const el = h.atkLen - h.atkT;
    switch (h.atkKind) {
      // the combo strings (20-heroes.js, HERO_POSES bhand0..rreach): each hit its own poses, each ending where the
      // next starts. h.combo is the hit's place in the string (the rogue, wizard and ranger count it here for the look
      // only: STRING_GAP)
      // (the knight's: wound back, one smear frame over the top, the cut, held with the plume swung forward, the
      // follow-through low; ksmear1, katkhold)
      case 'slash': return el < 4 ? 'atk0' : el === 4 ? 'ksmear1' : el <= 7 ? 'atk1' : el <= 11 ? 'katkhold' : 'bhand0';
      // the sweep: drawn back past the hip, cut flat across the front at the waist (the plume streaming back), held a
      // moment, then over the shoulder for the chop
      case 'slash2': return el < 2 ? 'hsweep0' : el <= 5 ? 'hsweep1' : el <= 7 ? 'hsweep1h' : 'bhand2';
      case 'chop': return el < 7 ? 'uatk' : el === 7 ? 'ksmear2' : el < 10 ? 'atk1' : 'chop1'; // overhead, a smear down the front, brought down, the blade at the ground
      case 'shoot': { const s = h.combo === 2 ? '2' : h.combo === 3 ? '3' : ''; if (el < 3) return 'rsnap' + s; if (el < (s === '3' ? 11 : 9)) return 'rloose' + s; return 'rreach'; } // the string snaps, follow-through, a hand to the quiver (then rnock, below: RANGER_SHOT)
      case 'volley': return el < 5 ? 'atk0' : 'sp1';
      case 'stab': return h.combo === 2 ? (el < 2 ? 'rcut0' : 'rcut1') : h.combo === 3 ? (el < 2 ? 'atk0' : 'rlunge') : el < 1 ? 'rwind' : 'atk1';
      case 'cstab': return el < 4 ? 'charge0' : 'lunge'; // coiled, then driven out
      case 'rush': return h.rushT > 0 ? 'krush' : 'sp0'; // (behind the shield, then settling on it)
      case 'throw': return (el < 3 ? 'rfling' : 'rflung') + (h.throwUp ? 'u' : ''); // the arm flung out, empty: the dagger leaves on frame 0
      // (the wizard's: the staff thrusts as the shard leaves it, then drops low; whips up as the lance leaves; is raised and
      // driven down. The shots leave on frame 0, and the staff used to thrust at frame 5, after they had gone)
      case 'cast': return h.combo === 2 ? (el < 2 ? 'atk1' : 'wsweep') : h.combo === 3 ? (el < STAFF_SLAM ? 'wraise' : 'wslam') : el < 9 ? 'atk1' : 'wtwirl';
      case 'blink': return 'sp1';
      case 'punch1': return el < 2 ? 'mchamber' : 'mjab';
      case 'palm': case 'cpalm': return el < (h.atkKind === 'palm' ? 2 : 1) ? 'mchamber' : 'mpalm'; // (out as it starts to hit)
      case 'whiff': return el < 6 ? 'mjab' : 'mchamber'; // overextended, then pulling back
      case 'punch2': return el < 2 ? 'mjab' : 'punch2'; // the lead hand still out, then the cross
      case 'punch3': return el < 2 ? 'squat' : 'upper'; // a crouch, then up (it hits from frame 2)
      case 'flurry': return el < 6 ? 'mjab' : el < 12 ? 'punch2' : el < 14 ? 'squat' : 'upper'; // jab, jab, uppercut
      case 'uslash': return el < 2 ? 'atk0' : el === 2 ? 'ksmear1' : 'kup'; // wound back, a smear over the helmet, held high in front
      case 'ustab': return el < 1 ? 'rup0' : el < 7 ? 'rup1' : 'rcut0'; // sunk, driven up on the toes, the arm easing
      case 'ushoot': return el < 3 ? 'bup0' : 'bup1'; // (loosed on frame 0: the string's snap, then follow-through, no arrow on it)
      case 'ubolt': return el < SKY_BOLT_AT ? 'wdip' : 'wsky';
      case 'ucast': return 'wsky';
      case 'gcast': return el < 3 ? 'wfire0' : el < 10 ? 'wfire1' : 'wtwirl'; // both arms thrown out, kicked back on the heels
      case 'upalm': return el < 1 ? 'squat' : 'upper'; // the string's uppercut, rising (a flat raised palm didn't read as one)
      case 'dslash': return 'thrust';
      case 'dstab': return el < 2 ? 'thrust' : 'rdrop';
      case 'dshoot': return el < 3 ? 'bdn0' : 'bdn1';
      case 'drock': case 'dcast': return 'wdown';
      case 'dive': return 'stomp';
      case 'axe': return el < 4 ? 'upper' : 'stomp'; // the leg goes up, then the heel comes down
      default: return 'atk1';
    }
  }
  if (h.flipT > 0) return 'flip0';
  if (h.duck && h.onGround) return 'duck';
  // charging (after the swing that the press set off): the charging stance on the ground, stepping as it walks
  if (heroCharging(h) && h.onGround) return chargePose(h.cls) + (Math.abs(h.vx) > 0.3 ? Math.floor(h.animT / 8) % 2 : 0);
  // the take-off and landing squat (TAKEOFF_SQUAT, LAND_SQUAT)
  if ((!h.onGround && h.takeoffT > 0 && h.vy < 0) || (h.onGround && h.landT > 0)) return 'squat';
  if (h.windT > 0 && !h.onGround) return 'wdown'; // (riding the wind: windJump)
  if (!h.onGround) { if (h.gliding) return 'glide'; return h.vy < 0 ? 'jump' : 'fall'; }
  if (h.cls === 'ranger' && (h.atkCd > 0 || h.comboT > 0) && h.atkKind === 'shoot') return h.combo === 1 ? 'rnock2' : h.combo === 2 ? 'rnock3' : 'rnock'; // the next arrow on the string until it can be shot, and a moment more
  if (Math.abs(h.vx) > 0.3) return 'run' + runFrame(h.stride, h.cls);
  return 'idle' + (Math.floor(h.animT / 16) % 4);
}

/** The knight's shield is knocked away: 1 s stagger, then 3 s without a shield (SPEC 7.1). */
function guardBreak(h, dir) {
  h.stagger = GUARD_STAGGER; h.shieldCd = GUARD_COOLDOWN; h.guard = 0; h.guardWait = GUARD_REGEN_WAIT; h.guardRegen = 0; h.blocking = false; h.flashT = 12;
  h.vx = dir * 1.8; h.vy = -1.8; h.atkT = 0;
  Sound.sfx('guardBreak'); shake(4); hitstop(6);
  const cx = h.x + h.w / 2;
  sparks(cx + h.face * 9, h.y + 8, 14, ['#ffffff', '#c8d0e0', '#f0c040'], 2.6);
  for (let i = 0; i < 6; i++) G.particles.push({ x: cx + h.face * 8, y: h.y + 6 + i * 2, vx: -dir * (0.4 + Math.random()) * -1, vy: -1.5 - Math.random() * 1.5, life: 30, max: 30, c: i % 2 ? '#a8b0c8' : '#e0e6f4', s: 2, g: 0.15 });
  floatText(cx, h.y - 12, 'GUARD BREAK!', '#ffd060', true);
}

/**
 * Who is hurting the hero, for the death screen's "taken out by" (user request 2026-12-19). opts.by names it; else the
 * enemy, boss or hazard being updated right now (G.cause, set around their updates in 60-world.js and 56-hazards.js).
 */
function causeNow() {
  if (G.cause) return G.cause;
  if (G.curBoss) return (BOSS_INFO[G.curBoss.id] || {}).name || null;
  return null;
}
function foeCause(e) { return e.title || (e.title = enemyTitle(e.type, e.elite)); }
const PIT_CAUSE = 'A bottomless pit';

/** Damage the hero. Returns 'blocked', true (hurt), 'slowed' or false (ignored). */
function hurtHero(dmg, fromX, opts) {
  const h = G.hero;
  opts = opts || {};
  if (!h || h.dead > 0 || G.state !== 'play' || G.lockHero) return false;
  if (h.inv > 0 || h.evadeT > 0 || h.dashT > 0 || G.god) return false;
  if (G.fight && G.fight.intro) return false; // the boss intro cinematic: no damage
  const cx = h.x + h.w / 2;
  // one attack, one heart: a move that already took a heart or a guard pip does nothing more
  const move = opts.move || null;
  if (move) {
    if (h.movesHit.size > 24) for (const [k, t] of h.movesHit) if (G.t - t > MOVE_MEMORY) h.movesHit.delete(k);
    const at = h.movesHit.get(move);
    if (at != null && G.t - at <= MOVE_MEMORY) return h.blocking && opts.blockable !== false && sign(fromX - cx) === h.face ? 'blocked' : false;
  }
  // the monk armed in its counter stance: the hit is turned into a counter-palm (monkCounter)
  if (h.cls === 'monk' && h.pwrReady && opts.blockable !== false && !opts.slow) {
    if (move) h.movesHit.set(move, G.t);
    monkCounter(h, fromX);
    return 'blocked';
  }
  const dir = fromX < cx ? 1 : -1; // direction to push the hero
  if (h.blocking && opts.blockable !== false && sign(fromX - cx) === h.face) {
    sparks(cx + h.face * 9, h.y + 8, 6, ['#ffffff', '#c8d0e0', '#f0c040']);
    h.vx = dir * 0.8;
    if (h.blockCool > 0) return 'blocked'; // the same hit touching again: absorbed, not counted
    h.blockCool = BLOCK_COOL;
    if (move) h.movesHit.set(move, G.t);
    h.guard = Math.max(0, h.guard - 1); h.guardWait = GUARD_REGEN_WAIT; h.guardRegen = 0;
    if (h.guard <= 0) guardBreak(h, dir); // the hit that empties the guard is still blocked; the stagger follows
    else Sound.sfx(h.guard === 1 ? 'crack' : 'block');
    return 'blocked';
  }
  if (opts.slow) {
    h.slowT = Math.max(h.slowT, opts.slow);
    floatText(cx, h.y - 10, 'TANGLED!', '#f0f0f0');
    Sound.sfx('web');
    return 'slowed';
  }
  dmg = Math.min(dmg, 1); // one attack never takes more than one heart
  if (move) h.movesHit.set(move, G.t);
  loseHearts(h, dmg); h.drinkT = 0; h.drinkBuf = 0; // (a drink is stopped, and kept: 58-snacks.js)
  if (G.run) G.run.damage += dmg;
  h.lastHitBy = opts.by || causeNow();
  h.inv = 80 + heroFx().invPlus; h.hurtT = 18;
  const kb = h.cls === 'knight' ? 0.3 : 1;
  h.vx = dir * 2.4 * kb; h.vy = -2.6 * (h.cls === 'knight' ? 0.6 : 1);
  // a hazard can throw the hero clear instead (lava, ember drips: user request 2026-12-19, "hitting lava should have
  // a knockback, not just do damage"); the same for every class, the knight's sure footing doesn't help here
  if (opts.launch) { h.vx = opts.launch.vx; h.vy = opts.launch.vy; h.onGround = false; }
  h.dashT = 0; h.backflip = 0; h.chargeT = 0; cancelCharge(h);
  // a hit interrupts: the swing in progress is cancelled and the monk's combo starts over (user report 2026-12-18:
  // the monk's near-constant punches carried on through hits, so they hardly showed)
  h.atkT = 0; h.combo = 0; h.comboT = 0; h.recoilT = 0; // (the knockback, not the recoil, moves the hero now)
  Sound.sfx('hurt'); shake(3); hitstop(5);
  sparks(cx, h.y + 8, 6, ['#ff6a6a', '#ffffff']);
  if (h.hearts <= 0 && !lastStand(h)) heroDown(); // (the Rejection Amulet: 57-gear.js)
  return true;
}

/** The hero has no hearts left: it fades out, then the death screen offers try again, the level's start or the map
 *  (62-death.js). Trying again in a boss fight resets the boss (SPEC 7.10). */
function heroDown() {
  const h = G.hero;
  h.dead = DEATH_ANIM; h.vx = 0; h.vy = 0; h.drinkT = 0;
  countFall(); // (58-snacks.js)
  sparks(h.x + h.w / 2, h.y + 8, 16, ['#ffffff', '#ffb0b8', '#e83a4a'], 2.5);
  G.message = null;
}

function pitFall(cause) {
  const h = G.hero;
  if (G.run) G.run.damage += 1;
  loseHearts(h, 1); h.drinkT = 0;
  h.lastHitBy = cause || PIT_CAUSE;
  Sound.sfx('hurt');
  if (h.hearts <= 0 && !lastStand(h)) { heroDown(); h.y = WORLD_H; return; }
  const s = h.safe;
  h.x = s.x - h.w / 2; h.y = s.y - h.h; h.vx = 0; h.vy = 0; h.inv = 70; h.onMover = null; h.backflip = 0; h.dropT = 0;
  h.freezeT = PIT_FREEZE; h.dashT = 0; h.chargeT = 0; h.jumpBuf = 0; cancelCharge(h); // stand still a moment (see PIT_FREEZE)
  G.fade = { t: 0, len: 24, color: '#000000', peak: 8 };
  floatText(s.x, s.y - 26, '-1 ♥', '#ff8a9a');
}

function respawnAtCheckpoint() {
  const h = G.hero, cp = G.checkpoint || { x: 2 * TILE + 8, y: surfY(3) };
  h.x = cp.x - h.w / 2 + 12; h.y = cp.y - h.h; h.vx = 0; h.vy = 0; h.dead = 0;
  h.hearts = h.maxHearts; h.inv = 90; h.hurtT = 0; h.onMover = null; h.dashT = 0; h.backflip = 0; h.chargeT = 0; cancelCharge(h);
  h.drinks = cp.drinks != null ? cp.drinks : flaskTier(); h.drinkT = 0; h.drinkBuf = 0; freshTemp(h); // (the drinks it had there: 58-snacks.js)
  h.stagger = 0; h.shieldCd = 0; h.guard = guardMax(h); h.guardWait = 0; h.guardRegen = 0; h.evadeT = 0; h.flipGrace = 0; h.flipCd = 0; h.dived = false; h.slipT = 0; h.slowT = 0; h.sinkT = 0; h.dropT = 0;
  h.safe = { x: cp.x + 12, y: cp.y };
  const wasFight = !!G.fight;
  endFight(false, true);
  if (G.entry) heartsBack(G.entry.rt);
  if (wasFight && G.entry) sendCapsule();
  respawnFoesPast(G.entry, cp.x, cp.y, cp.gone); // the stretch ahead is fresh again
  if (G.entry) { resetRise(G.entry.rt, cp.y); resetHatch(G.entry, cp.y); } // (56-rising.js: the lava waits for the climb again)
  if (G.run) G.run.lastStand = false; // and the Rejection Amulet's Last Stand comes back (user request 2026-12-19)
  G.projectiles = G.projectiles.filter((p) => p.friendly);
  if (wasFight && G.bossRefill) showMessage(G.bossRefill.name + ' regains its strength.', 180);
  Sound.sfx('rest');
  puff(h.x + h.w / 2, h.y + h.h, 10, '#ffffff', 2, 1);
}

/* ---------------- projectiles ---------------- */
const PROJ_SIZE = {
  // the arrow's hit box is 7 px tall around its 1 px shaft (was 3), so it catches the 8 px Unpaid Intern Imp on the
  // ground (user report 2026-12-18: the arrow passed 1.5 px over it unless it hopped)
  arrow: [10, 7], dagger: [7, 7], fire: [9, 9], firepatch: [28, 8], stamp: [14, 9], coin: [6, 6], ring: [8, 10], question: [8, 10], typing: [12, 7],
  skull: [8, 8], orb: [6, 6], dfire: [9, 9], shock: [14, 10], gunk: [7, 7], jargon: [8, 8], boom: [24, 16], receipt: [8, 8],
  envelope: [8, 6], web: [9, 9], rune: [7, 7], spark: [6, 6], rock: [10, 10],
  sheet: [13, 5], scrap: [7, 6], stone: [13, 10], ice: [11, 10], boulder: [14, 14], bolt: [10, 18], boltcall: [8, 8], // (the wizard's)
};
// projectiles the knight's shield turns back
const REFLECTABLE = new Set(['stamp', 'coin', 'ring', 'question', 'typing', 'skull', 'orb', 'dfire', 'gunk', 'jargon', 'receipt', 'envelope', 'rune', 'spark', 'sheet', 'scrap']);
// enemy shots that can be broken or deflected (user request 2026-12-18): the rogue's blade breaks them, the monk's
// punches send them back, the knight's sword and ranged shots pass through them. Explosions and shockwaves can't be.
const BREAKABLE = new Set([...REFLECTABLE, 'web', 'rock']);

/** Send an enemy shot back the way it came, as the hero's (the knight's shield, the monk's punches). */
/** The wizard's fireball bursts where it lands: 1 damage (with the smith's bonus) to everything else in a small blast. */
function fireBurst(x, y, skipRef, big) {
  // a third bigger with the wizard's Signature robe; a great fireball's (big) GREAT_FIRE_BURST times that, and it leaves
  // a fire patch on the ground below
  const m = (heroFx().burstMul || 1) * (big ? GREAT_FIRE_BURST : 1), bw = FIRE_BURST_W * m, bh = FIRE_BURST_H * m;
  if (big) { firePatch(x, y); meteorBlast(x, y); }
  const box = { x: x - bw / 2, y: y - bh / 2, w: bw, h: bh };
  for (const t of hittables()) {
    if (t.ref === skipRef || !rectsOverlap(box, t.box)) continue;
    t.hit(heroDmg(1), Math.sign(t.box.x + t.box.w / 2 - x) || 1, 1.5, false, {});
  }
  for (let i = 0; i < 2; i++) G.particles.push({ ring: true, x, y, vx: 0, vy: 0, r: 3 + i * 5, vr: 1.3, life: 10, max: 10, c: i ? '#ff8a2a' : '#ffd060' });
  // a splash of embers flung out and falling, and a quick bright flash (user request 2026-12-22: "give it a little
  // explosion splash")
  G.particles.push({ ring: true, x, y, vx: 0, vy: 0, r: 1, vr: 2.4, life: 5, max: 5, c: '#fff0a0' });
  for (let i = 0; i < 12; i++) {
    const a = Math.random() * Math.PI * 2, s = 1 + Math.random() * 1.8;
    G.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 0.8, life: 14 + (i % 4) * 3, max: 23, c: ['#fff0a0', '#ffd060', '#ff8a2a', '#ff5a1a'][i % 4], s: i % 3 ? 1 : 2, g: 0.1 });
  }
  puff(x, y, 4, '#6a5a5a', 1.2, 0.6);
}

function reflectShot(p, face) {
  // it goes back about as fast as it came (user report 2026-12-19: a slow ghost orb, 0.8 px a frame, came back at a
  // flat 2.5, three times as fast). Its speed as it arrived, counting the enemy-shot slowdown and an orbit's spin.
  const ts0 = p.ts || 1, o = p.orbit;
  const came = (o ? Math.hypot(o.vr, o.r * o.va) : p.grav ? Math.abs(p.vx) : Math.hypot(p.vx, p.vy)) * ts0;
  const sp = clamp(came * REFLECT_SPEEDUP, REFLECT_MIN_SPEED, REFLECT_MAX_SPEED);
  p.orbit = null; p.homing = 0; p.fade = 0; p.warn = 0; p.move = null;
  p.friendly = true; p.ts = 1;
  // a lobbed shot (one with gravity) goes back in an arc: popped up, still falling (user request 2026-12-18);
  // a straight shot goes back level-ish, the way the hero faces
  if (p.grav) { p.vx = face * sp; p.vy = -Math.max(2.4, Math.abs(p.vy) * 0.6); p.life = 120; }
  else { p.vy = o ? 0 : clamp(-Math.abs(p.vy) * 0.5, -sp * 0.5, 0); p.vx = face * Math.sqrt(Math.max(0, sp * sp - p.vy * p.vy)); p.life = Math.max(60, Math.ceil(150 / sp)); }
  // a sent-back shot hits as hard as a heavy attack (2, plus sharpening): timing a block or a punch is worth it
  // (it was 1, user report 2026-12-19: "reflected projectiles do very little damage compared to attacks")
  p.dmg = Math.max(REFLECT_DMG, p.dmg || 1); p.reflected = true;
}
const REFLECT_DMG = 2;
// a sent-back shot's speed: 15% quicker than it came, between 1.2 (so a slow orb still gets somewhere) and 3.2 px a frame
const REFLECT_SPEEDUP = 1.15, REFLECT_MIN_SPEED = 1.2, REFLECT_MAX_SPEED = 3.2;

/** The monk's punches deflect enemy shots they touch (user request 2026-12-18): back the way they came,
 *  away from the monk. Returns how many. */
function deflectShots(box, face) {
  const h = G.hero, hx = h.x + h.w / 2;
  let n = 0;
  for (const p of G.projectiles) {
    if (p.dead || p.friendly || p.warn > 0 || !BREAKABLE.has(p.kind) || !rectsOverlap(box, p)) continue;
    const away = Math.sign(p.x + p.w / 2 - hx) || face;
    reflectShot(p, away);
    p.vx = away * Math.max(Math.abs(p.vx), 2.5);
    if (heroFx().reflectDmg) p.dmg = Math.max(p.dmg, heroFx().reflectDmg); // the monk's Signature bracers
    const ix = (Math.max(box.x, p.x) + Math.min(box.x + box.w, p.x + p.w)) / 2, iy = (Math.max(box.y, p.y) + Math.min(box.y + box.h, p.y + p.h)) / 2;
    sparks(ix, iy, 6, ['#ffffff', '#ffd060', '#ffb060'], 1.8);
    n++;
  }
  if (n) { Sound.sfx('block'); hitstop(2); }
  return n;
}

/** Break every enemy shot touching `box` (the rogue's blade), with sparks where they meet.
 *  Returns how many broke. */
function breakShots(box) {
  let n = 0;
  for (const p of G.projectiles) {
    if (p.dead || p.friendly || p.warn > 0 || p === box || !BREAKABLE.has(p.kind) || !rectsOverlap(box, p)) continue;
    const ix = (Math.max(box.x, p.x) + Math.min(box.x + box.w, p.x + p.w)) / 2;
    const iy = (Math.max(box.y, p.y) + Math.min(box.y + box.h, p.y + p.h)) / 2;
    p.dead = true; n++;
    sparks(ix, iy, 7, ['#ffffff', '#fff0a0', '#c8d0e0'], 1.8);
    puff(ix, iy, 2, '#e0e0f0', 0.8, 0.2);
  }
  if (n) Sound.sfx('clink');
  return n;
}

/* Aim assist, at launch only (user request 2026-12-22: "ranged fighters should get a very slight aim assist to their
 * projectiles", the rogue's daggers too): a level shot (an arrow, a fireball, a thrown dagger; not one aimed up or down,
 * nor the flip volley, which aims already) tilts toward a foe ahead within AIM_RANGE px whose middle is within AIM_BAND
 * px of its line, by at most AIM_MAX radians (about 6 degrees: 10 px at 100 px), and never at one behind a wall. It
 * takes the foe nearest the line, not the nearest, so it doesn't pull a shot off the one aimed at. It doesn't steer in
 * flight: that is the ranger's Eagle Eye (seekTurn), a Signature reward. */
const AIM_KINDS = new Set(['arrow', 'fire', 'dagger', 'stone', 'ice']), AIM_RANGE = 140, AIM_BAND = 12, AIM_MAX = 0.1;
function aimAssist(p) {
  const cx = p.x + p.w / 2, cy = p.y + p.h / 2, dir = Math.sign(p.vx);
  if (!dir) return;
  let best = null, bestDy = Infinity;
  for (const t of hittables()) {
    if (!t.enemy && !t.boss) continue;
    const dx = (t.box.x + t.box.w / 2 - cx) * dir, dy = t.box.y + t.box.h / 2 - cy;
    if (dx < 8 || dx > AIM_RANGE || Math.abs(dy) > AIM_BAND || Math.abs(dy) >= bestDy) continue;
    // (in sight: no wall tile on the line to it)
    let clear = true;
    for (let s = 6; s < dx && clear; s += 6) if (tileAtPx(cx + dir * s, cy + (dy * s) / dx) === 1) clear = false;
    if (clear) { best = { dx, dy }; bestDy = Math.abs(dy); }
  }
  if (!best) return;
  const a = clamp(Math.atan2(best.dy, best.dx), -AIM_MAX, AIM_MAX), sp = Math.abs(p.vx);
  p.vx = Math.cos(a) * sp * dir; p.vy = p.aimVy = Math.sin(a) * sp; // (aimVy: the fireball's weave keeps it)
}
function spawnProj(p) {
  const sz = PROJ_SIZE[p.kind] || [6, 6];
  p.w = p.w || sz[0];
  p.h = p.h || sz[1];
  p.x -= p.w / 2; p.y -= p.h / 2;
  p.t = 0;
  if (p.ts == null) p.ts = p.friendly ? 1 : FOE_SLOW; // enemy shots run 10% slower (FOE_SLOW)
  // the hero's Signature gear on its shots (57-gear.js): the ranger's arrows, the wizard's fireballs
  if (p.friendly && G.hero && !p.reflected) {
    const fx = heroFx();
    if (p.kind === 'arrow' && G.hero.cls === 'ranger') { p.pierceN = fx.pierceN; p.slow = fx.arrowSlow; p.seek = fx.seek; }
    if (p.kind === 'fire' && G.hero.cls === 'wizard') { p.bounces = fx.fireBounce; p.arc = fx.arc; }
    if (AIM_KINDS.has(p.kind) && p.vy === 0 && !p.vert && !p.volley) aimAssist(p);
  }
  if (!p.friendly && p.move == null && G.curBoss) p.move = bossMoveKey(G.curBoss);
  if (!p.friendly && !p.by) p.by = causeNow(); // whose shot it is (the death screen names it)
  G.projectiles.push(p);
  return p;
}

function boomAt(x, y) {
  spawnProj({ friendly: false, kind: 'boom', x, y: y - 6, vx: 0, vy: 0, dmg: 1, life: 12, ghostly: true });
  sparks(x, y - 4, 10, ['#ffffff', '#ffd060', '#e8602a'], 2.2);
  puff(x, y - 2, 6, '#c8b8d8', 1.8, 1);
  Sound.sfx('boom');
}

function updateProjectiles() {
  const h = G.hero, gm = gravityMul();
  spellStateFx(); // (the wizard's frozen and soaked foes)
  for (const p of G.projectiles) {
    if (p.dead) continue;
    if (p.warn > 0) {
      // telegraphed drop (golem rocks): a marker on the ground, dust from above, then it falls
      p.warn--;
      if (p.warn % 6 === 0) G.particles.push({ x: p.x + p.w / 2 + (Math.random() - 0.5) * 8, y: p.y + 4, vx: 0, vy: 1.2, life: 26, max: 26, c: '#b8a890', s: 1, g: 0.05 });
      continue;
    }
    p.t++;
    if (p.spent) { spentStep(p, gm); continue; } // (glanced off armor: 54-armor.js)
    // ts: how much of a step this shot takes each frame (FOE_SLOW for enemy shots). Speeds stay in px per full step,
    // so position, gravity, homing, orbits and lifetime all scale by ts and the shot keeps its path and range.
    const ts = p.ts || 1;
    if (p.orbit) {
      const o = p.orbit; o.a += o.va * ts; o.r += o.vr * ts;
      p.x = o.cx + Math.cos(o.a) * o.r - p.w / 2; p.y = o.cy + Math.sin(o.a) * o.r - p.h / 2;
    } else {
      if (p.grav) p.vy += p.grav * gm * ts;
      // (the fireball weaves; a level one's weave rides on its aim assist's tilt, p.aimVy)
      if (p.kind === 'fire' && !p.grav) { if (p.vert) p.vx = Math.sin(p.t * 0.25) * 0.5; else p.vy = (p.aimVy || 0) + Math.sin(p.t * 0.25) * 0.5; }
      // the stagger arrow leaves a short gold streak, so it reads apart from the plain arrow
      if (p.kind === 'stone' || p.kind === 'ice' || p.kind === 'boulder') { const ice = p.kind === 'ice'; if (ice || p.t % 2 === 0) G.particles.push({ x: p.x + p.w / 2 - p.vx, y: p.y + Math.random() * p.h, vx: -p.vx * 0.08, vy: (Math.random() - 0.5) * 0.7, life: 14, max: 14, c: ice ? (p.t % 2 ? '#bfe8ff' : '#ffffff') : p.t % 4 ? '#c8ac84' : '#8a6a48', s: p.t % 3 ? 1 : 2, g: ice ? 0.02 : 0.08 }); }
      if (p.kind === 'fire' && p.big && p.vert) emberTrail(p);
      if (p.stagger && (p.perfect || p.t % 2 === 0)) G.particles.push({ x: p.x + p.w / 2 - p.vx * 0.5, y: p.y + p.h / 2 - p.vy * 0.5, vx: 0, vy: 0, life: p.perfect ? 12 : 8, max: p.perfect ? 12 : 8, c: p.perfect ? (p.t % 3 ? '#ffffff' : '#bfe8ff') : p.t % 4 ? '#ffe070' : '#ffffff', s: 2, g: 0 });
      if (p.homing > 0 && h && h.dead === 0) {
        // weak homing (the Ghosting Ghost's read receipt)
        p.homing -= ts;
        const want = Math.atan2(h.y + h.h / 2 - (p.y + p.h / 2), h.x + h.w / 2 - (p.x + p.w / 2));
        const sp = Math.hypot(p.vx, p.vy) || 1;
        let cur = Math.atan2(p.vy, p.vx), d = want - cur;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        const turn = (p.turn || 0.02) * ts;
        cur += clamp(d, -turn, turn);
        p.vx = Math.cos(cur) * sp; p.vy = Math.sin(cur) * sp;
      }
      if (p.seek > 0 && p.t > 3) seekTurn(p); // the ranger's Eagle Eye
      if (p.accel) { const k = ts === 1 ? p.accel : Math.pow(p.accel, ts); p.vx *= k; p.vy *= k; }
      p.x += p.vx * ts; p.y += p.vy * ts;
    }
    if (p.kind === 'boltcall') { boltCallStep(p); continue; }
    if (p.fall && meteorStep(p)) continue; // (the wizard's meteor, still coming down)
    if (p.kind === 'bolt') {
      if (p.sky && h && h.atkKind === 'ubolt' && h.atkT > 0) { const foot = h.y - SKY_GEM; p.x = h.x + h.w / 2 + h.face * 4 - p.w / 2; p.h = Math.max(2, foot - p.y); } // (it stays on the staff)
      if (--p.life <= 0) p.dead = true; continue;
    } // (only a look: strikeLightning did the harm)
    const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
    if ((p.life -= ts) <= 0) {
      p.dead = true;
      if (p.kind === 'fire') sparks(cx, cy, 6, ['#ffa030', '#ff5a1a']);
      if (p.kind === 'ice') iceMiss(cx, cy);
      if (p.kind === 'stone') stoneBreak(cx, cy, Math.sign(p.vx));
      if (p.kind === 'jargon') boomAt(cx, cy);
      continue;
    }
    if (p.kind === 'shock') {
      // ground shockwave: follows the floor, dies at walls
      if (tileAtPx(cx + Math.sign(p.vx) * 8, cy) === 1 || tileAtPx(cx, p.y + p.h + 2) !== 1) { p.dead = true; puff(cx, p.y + p.h, 6, '#c8b8a0', 2, 1); continue; }
      if (p.t % 3 === 0) puff(cx, p.y + p.h, 1, '#c8b8a0', 1, 1.2);
      // (a great fireball aimed down bursts on a platform's top too; every other shot passes through platforms)
    } else if (!p.ghostly && (tileAtPx(cx, p.kind === 'rock' || p.kind === 'jargon' ? p.y + p.h : cy) === 1 || (((p.kind === 'fire' && p.big && p.vert) || p.kind === 'boulder') && p.vy > 0 && tileAtPx(cx, p.kind === 'boulder' ? p.y + p.h : cy) !== 0))) {
      p.dead = true; if (p.friendly) crackShot(p, cx, cy); // (59-secrets.js)
      if (p.kind === 'jargon') { boomAt(cx, p.y + p.h); continue; }
      if (p.kind === 'rock') { puff(cx, p.y + p.h, 8, '#a89880', 2.4, 1.2); sparks(cx, p.y + p.h, 5, ['#d8c8b0', '#8a7a6a'], 1.6); Sound.sfx('shatter'); continue; }
      if (p.kind === 'gunk') { puff(cx, cy, 5, '#f0683a', 1.6, 0.6); continue; }
      if (p.kind === 'boulder') { boulderLand(cx, cy, null); continue; }
      if (p.kind === 'stone') { stoneBreak(cx, cy, Math.sign(p.vx)); continue; }
      if (p.kind === 'ice') { iceMiss(cx - Math.sign(p.vx) * 8, cy); continue; }
      sparks(cx, cy, 4, p.friendly ? ['#ffffff', '#ffd060'] : ['#ff8a6a', '#ffffff']);
      if (p.kind === 'fire' && p.friendly) fireBurst(cx, cy, null, p.big); // a fireball bursts on walls and floors too
      if (p.kind === 'coin') Sound.sfx('clink');
      if (p.kind === 'fire' && p.friendly && p.bounces > 0) {
        // the wizard's Signature staff: it bursts, then bounces back once (off a floor or ceiling going up or down,
        // off a wall going sideways), stepping back out of the tile first
        p.bounces--; p.dead = false; p.x -= p.vx * ts; p.y -= p.vy * ts;
        if (Math.abs(p.vy) > Math.abs(p.vx)) p.vy = -p.vy; else p.vx = -p.vx;
        p.hitRefs = null; p.life = Math.max(p.life, 50);
      }
      continue;
    }
    if (p.fade && p.life < p.fade * 0.5) continue; // faded out: harmless
    if (p.friendly) {
      // a great fireball's fire patch burns again every FIRE_PATCH_TICK frames, flickering
      if (p.kind === 'firepatch') {
        if (p.on) { p.x += p.on.dx; p.y = p.on.y - 8; if (p.on.sunk) { p.dead = true; continue; } } // (carried by a moving platform)
        if (p.t % FIRE_PATCH_TICK === 0) p.hitRefs = null;
        if (p.t % 4 === 0) G.particles.push({ x: p.x + Math.random() * p.w, y: p.y + 2, vx: 0, vy: -0.5, life: 14, max: 14, c: Math.random() < 0.5 ? '#ffd060' : '#ff6a2a', s: 1, g: -0.01 });
      }
      for (const t of hittables()) {
        if (p.dead) break;
        if (p.hitRefs && p.hitRefs.has(t.ref)) continue;
        if (!rectsOverlap(p, t.box)) continue;
        // "from above" (past the Gatekeeper's shield) only when it comes down steeply onto the top of the target: the
        // flip volley, angled down at its target, used to count and went straight through (user report 2026-12-19)
        const above = p.vy > 1.5 && p.vy > Math.abs(p.vx) * 1.2 && cy < t.box.y + 8;
        // a fire patch burns from underfoot: it pushes out from its middle, and a shield held up front doesn't stop it
        // (the wizard's answer to the Gatekeeper, CLASS-ANSWERS.md)
        const patch = p.kind === 'firepatch';
        const dir = patch ? Math.sign(t.box.x + t.box.w / 2 - cx) || 1 : Math.sign(p.vx) || p.face || 1;
        // the ranger's stagger arrow stuns what it hits (a Gatekeeper's shield is knocked aside for longer)
        const stun = p.stagger ? (t.enemy && t.enemy.type === 'keeper' ? STAGGER_KEEPER : p.perfect ? PERFECT_STUN : STAGGER_STUN) : p.kind === 'stone' ? STONE_STUN : p.kind === 'boulder' ? BOULDER_STUN : 0;
        const kb = p.kind === 'fire' ? 2 : p.kind === 'ice' ? 0.6 : p.kind === 'stone' ? 1 : p.kind === 'boulder' ? 1.4 : patch ? 0.5 : p.stagger ? STAGGER_KB : 1;
        G.hitAt = { x: cx, y: cy };
        G.shotHit = p; // (the printer takes all of its own sheet batted back: 59-printer.js)
        const res = t.hit(heroDmg(p.dmg), dir, kb, p.dmg >= 2, { fromAbove: above, under: patch, stun });
        G.shotHit = G.hitAt = null;
        if (res === false) continue;
        if (res === 'armor') { glanceOff(p, t, dir, cx, cy); if (p.spent) break; continue; }
        if (p.kind === 'stone' || p.kind === 'ice') stormHit(t, p.kind, dir, cx, cy); // (the wizard's string: STONE_SPEED)
        if (p.kind === 'boulder') boulderLand(cx, t.box.y + t.box.h - 2, t.ref);
        if ((p.quill || p.stagger) && (t.enemy || t.boss)) quillHit(t.enemy || t.part || t.boss, p, cx, cy, t.boss ? t : null); // (the power shot counts too: QUILL_PERFECT_MUL)
        // the burst centres on what it hit, so an enemy right behind is caught too
        if (p.kind === 'fire') {
          sparks(cx, cy, 10, ['#ffa030', '#ff5a1a', '#fff0a0'], 2.5); fireBurst(t.box.x + t.box.w / 2, t.box.y + t.box.h / 2, t.ref, p.big);
          if (p.arc) arcJump(t); // the wizard's Arc
        } else sparks(cx, cy, 4);
        hitWeight(t, shotTier(p)); // (HIT_TIERS: the fireball paused 3 frames as ever; arrows, none till now)
        if (p.slow && t.enemy) { t.enemy.slowT = Math.max(t.enemy.slowT || 0, p.slow); } // the ranger's Signature bow
        if (p.pierce) { (p.hitRefs = p.hitRefs || new Set()).add(t.ref); continue; }
        if (p.pierceN > 0) { p.pierceN--; (p.hitRefs = p.hitRefs || new Set()).add(t.ref); continue; } // the ranger's Signature gloves
        p.dead = true;
      }
      if (p.landed) { // (the meteor's one frame on the ground)
        if (!p.dead) { fireBurst(cx, cy, null, true); p.dead = true; }
        if (p.bounces > 0) meteorPiece(cx, cy, Math.sign(p.vx) || 1);
      }
    } else if (h && h.dead === 0 && rectsOverlap(p, heroHurtBox(h))) {
      if (p.kind === 'web') { const r = hurtHero(0, cx, { slow: 90 }); if (r) p.dead = true; continue; }
      const r = hurtHero(p.dmg || 1, cx, { blockable: REFLECTABLE.has(p.kind), move: p.move, by: p.by });
      // the knight's shield (or the ward) sends it back; a shot that hurts the hero is used up (shockwaves and blasts stay)
      if (r === 'blocked' && (h.blocking || REFLECTABLE.has(p.kind))) {
        reflectShot(p, h.face);
        if (h.blocking && heroFx().reflectDmg) p.dmg = Math.max(p.dmg, heroFx().reflectDmg); // the knight's Signature shield
      } else if (r) p.dead = p.kind === 'shock' || p.kind === 'boom' ? p.dead : true;
    }
  }
  G.projectiles = G.projectiles.filter((p) => !p.dead);
}

function drawProjectile(g, p, ox, oy) {
  const x = Math.round(p.x - ox), y = Math.round(p.y - oy);
  const right = p.vx >= 0;
  const blit = (spr, dx, dy) => g.drawImage(right ? spr.r : spr.l, x + (dx || 0), y + (dy || 0));
  const d = painter(g);
  if (p.warn > 0) {
    // ground marker for a telegraphed drop
    const mx = x + Math.round(p.w / 2), my = Math.round(p.markY - oy);
    const on = p.warn % 10 < 6;
    d.r(mx - 7, my - 1, 15, 2, on ? '#ff5a4a' : '#ffd0a0'); d.r(mx - 4, my - 3, 9, 1, on ? '#ffb0a0' : '#ff5a4a');
    return;
  }
  if (p.markY != null && p.kind !== 'rock') {
    const mx = x + Math.round(p.w / 2), my = Math.round(p.markY - oy);
    g.globalAlpha = 0.5; d.r(mx - 5, my - 1, 11, 2, '#140c1c'); g.globalAlpha = 1;
  }
  if (p.fade && p.life < p.fade) g.globalAlpha = clamp(p.life / p.fade, 0.1, 1);
  switch (p.kind) {
    case 'arrow': {
      if (p.friendly && Math.abs(p.vy) > 4 && Math.abs(p.vx) < 1 && p.t <= 6) { // aimed up or down: its streak as it leaves the bow
        const len = 4 + p.t * 3, my = p.vy < 0 ? y + p.h : y - len, mx = x + (p.w >> 1);
        d.r(mx - 1, my, 3, len, p.t > 3 ? '#d8b060' : '#ffe9a0'); d.r(mx, my, 1, len, '#ffffff');
      }
      if (p.vy) { g.save(); g.translate(x + p.w / 2, y + p.h / 2); g.rotate(p.spent ? p.t * (right ? 0.5 : -0.5) : Math.atan2(p.vy, p.vx) - (right ? 0 : Math.PI)); g.drawImage(right ? Spr.arrow.r : Spr.arrow.l, -6, -2); g.restore(); }
      else blit(Spr.arrow, -1, Math.round(p.h / 2) - 2); // the shaft (sprite row 2) on the box's middle row
      break;
    }
    case 'dagger': {
      // the kunai flies point first, turned to its flight, a thin streak behind it (Spr.kunai)
      g.save(); g.translate(x + Math.floor(p.w / 2), y + Math.floor(p.h / 2)); g.rotate(p.spent ? p.t * (right ? 0.5 : -0.5) : Math.atan2(p.vy || 0, p.vx || 0) - (right ? 0 : Math.PI));
      if (!p.spent) { g.globalAlpha *= 0.5; g.fillStyle = '#bfc8e0'; g.fillRect(right ? -14 : 7, 0, 7, 1); g.globalAlpha /= 0.5; }
      g.drawImage(right ? Spr.kunai.r : Spr.kunai.l, -7, -2); g.restore();
      break;
    }
    case 'fire': {
      const spr = Spr.fireball[Math.floor(p.t / 4) % 2];
      if (p.big) drawMeteor(g, p, x, y, ox, oy); // (51-storm.js)
      else blit(spr, -1, -1);
      break;
    }
    case 'stone': drawSlab(g, p, x, y, right); break; // (the wizard's: 51-storm.js)
    case 'boulder': drawBoulder(g, p, x, y); break;
    case 'ice': drawIceStar(g, p, x, y); break;
    case 'boltcall': {
      // the lightning being called: a crackle over the target (the particles), then, BOLT_SHADOW frames before it
      // strikes, a dark purple shadow of the very bolt (the same path: boltPath; user request 2026-12-22: "A purpleish
      // shadow can appear in the shape of the lightning bolt 1-2 frames before it strikes")
      if (p.life > BOLT_SHADOW || !p.tb) break;
      const b = p.tb, top = b.y - 2, bx = Math.round(b.x + b.w / 2 - 5 - ox) + 5, by = Math.round(top - oy) + b.h + 4;
      g.globalAlpha = 0.75; drawBoltPath(g, boltPath(bx, by, p.seed, 0), 5, () => '#3a1a78'); g.globalAlpha = 1;
      break;
    }
    case 'bolt': {
      drawStormBolt(g, p, x + Math.round(p.w / 2), y + p.h, p.sky ? y : null); // (51-storm.js)
      break;
    }
    case 'firepatch': {
      // low flames along the patch, flickering, dying down over its last third
      const k = clamp(p.life / (FIRE_PATCH_LIFE / 3), 0, 1);
      for (let i = 0; i < p.w; i += 2) {
        const fh = Math.max(1, Math.round((2 + ((i * 7 + p.t) % 5)) * k));
        d.r(x + i, y + p.h - fh, 2, fh, (i + Math.floor(p.t / 3)) % 3 ? '#ff6a2a' : '#ffd060');
      }
      d.r(x, y + p.h - 1, p.w, 1, '#a02a1a');
      break;
    }
    case 'stamp': g.drawImage(Spr.stamp.r, x - 1, y); break; // never mirrored: it reads "NO" both ways (user report 2026-12-18)
    case 'coin': g.drawImage(Spr.badCoin[Math.floor(p.t / 4) % 2].r, x - 1, y - 1); break;
    case 'ring': blit(Spr.ringWave, -1, -1); break;
    case 'question': g.drawImage(Spr.question.r, x - 1, y - 1); break;
    case 'typing': g.drawImage(Spr.typing.r, x - 1, y - 1); break;
    case 'skull': g.drawImage(Spr.skull.r, x - 1, y - 1); break;
    case 'orb': g.drawImage(Spr.orb.r, x - 1, y - 1); break;
    case 'dfire': blit(Spr.dragonFire[Math.floor(p.t / 4) % 2], -1, -1); break;
    case 'gunk': g.drawImage(Spr.gunk[Math.floor(p.t / 5) % 2].r, x - 1, y - 1); break;
    case 'jargon': g.drawImage(Spr.jargon.r, x - 1, y - 1); break;
    case 'receipt': g.drawImage(Spr.receipt[Math.floor(p.t / 8) % 2].r, x - 1, y - 1); break;
    case 'envelope': blit(Spr.envelope, -1, -1); break;
    case 'sheet': d.r(x - 1, y - 1, 15, 7, '#140c1c'); d.r(x, y, 13, 5, '#ffffff'); d.r(x + 2, y + 1, 7, 1, '#9a94a8'); d.r(x + 2, y + 3, 9, 1, '#9a94a8'); break; // (the printer's: 59-printer.js)
    case 'scrap': { const t = Math.floor(p.t / 5) % 2; d.r(x - 1, y - 1 + t, 9, 8 - t * 2, '#140c1c'); d.r(x, y + t, 7, 6 - t * 2, '#ffffff'); d.r(x + 1, y + 2, 4, 1, '#9a94a8'); break; }
    case 'web': g.drawImage(Spr.web.r, x - 1, y - 1); break;
    case 'rune': g.drawImage(Spr.rune[Math.floor(p.t / 6) % 2].r, x - 1, y - 1); break;
    case 'spark': g.drawImage(Spr.spark[Math.floor(p.t / 3) % 2].r, x - 1, y - 1); break;
    case 'rock': g.drawImage(Spr.rock.r, x - 1, y - 1); break;
    case 'boom': {
      const k = p.t / 12, r = 4 + k * 9;
      d.disk(x + 12, y + 8, Math.round(r), k < 0.5 ? '#fff0a0' : '#e8602a');
      d.disk(x + 12, y + 8, Math.max(1, Math.round(r - 4)), k < 0.5 ? '#ffffff' : '#ffd060');
      if (k < 0.6) drawText(g, '!?#', x + 12, y + 1, '#3a1a4a', { align: 'center' });
      break;
    }
    case 'shock': {
      const f = Math.floor(p.t / 3) % 2;
      d.r(x + 2, y + 4 - f, 10, 6 + f, '#c8b8a0'); d.r(x + 4, y + 1 - f, 6, 4, '#e8dcc8'); d.r(x, y + 8, 14, 2, '#8a7a6a');
      break;
    }
    default: break;
  }
  g.globalAlpha = 1;
}

/* ---------------- enemies ---------------- */
/* Foe health is twice ENEMY_DEFS' (user request 2026-12-22: "either increase enemy health or decrease hero damage so not
 * everything dies in 1 hit"; health, not damage: hero damage is whole numbers whose light and heavy hits differ, the
 * sharpening adds a quarter of it, and the bosses are tuned to it). A first-level slime takes the knight's whole string
 * (2 + 1 + 3: it dies on the chop), the monk's (on the uppercut), two fireballs or four arrows. Bosses are not changed. */
const FOE_HP_MUL = 2;
// The first levels' foes have EASY_HP less (by level: weakest hits), and never under 2 (user 2026-12-23: "Enemies are a
// little too strong for level 1 & 2. Decrease by ~2 hits"). Not a boss's helpers (their fights are tuned apart), nor the
// training room.
const EASY_HP = [2, 2];
/* From the third level on a foe's health stays put (user 2026-12-23: "enemies after stage 3 are too strong for not being
 * able to get equipment or sharpen. Difficulty should not increase by simply giving enemies higher health. It is increased
 * by using more attacks, faster attacks, or adjusting playstyle"). It grew 10% a level: a bot took 6 weakest hits in Level
 * 3, 8 in Level 4 and 11 in Level 10. Later levels are harder in two ways instead: foes attack more often (the ramp in
 * makeEnemy; their tells never get shorter), and they learn FOE_TRICKS, one at a time, by level number, each with its
 * tell and its answer:
 *   lunge     the slime squats, then springs at a hero close by      step back or jump it, then hit it as it lands
 *   backhop   the goblin hops away from a hero close by, then throws  follow it, or push it to a wall
 *   dive2     the bat pulls up and dives a second time                stay ready, or hit it as it pulls up
 *   burst     the bot's second stamp, the goblin's second coin        don't rush in after the first
 *   bite2     the mimic snaps twice                                   back off until its lid drops open
 *   backswing the Gatekeeper raises its club again                    get behind it; OPEN! comes after the second
 *   letters5  the wisp sends five envelopes, not three                go through a gap, or break them
 *   high      the bot's second stamp flies at jumping height          duck it
 *   orb2      the ghost sends a second read receipt                   save a move for it
 *   globs2    the slime spits two globs, near and far                 stand between them
 *   quickturn the Gatekeeper turns round sooner                       one blow from behind, then move */
const FOE_TRICKS = { lunge: 4, backhop: 4, dive2: 5, burst: 5, bite2: 6, backswing: 7, letters5: 7, high: 8, orb2: 9, globs2: 10, quickturn: 11 }; // (spread over 20 levels until 2026-12-26: 4 to 16)
function foeTrick(e, id) { return e.seq + 1 >= FOE_TRICKS[id]; }
const LUNGE_TELL = 28, LUNGE_REACH = 44, BACKHOP_REACH = 38, BACKSWING_TELL = 28;
function easyHp(hp, seq) { return EASY_HP[seq] && !G.fight && !G.training ? Math.max(Math.min(hp, 2), hp - EASY_HP[seq]) : hp; }
// one-hit foes die to any hero hit, from every class, every time (user rule 2026-12-22: "1 shot enemies MUST be 1 shot
// by all classes every time", then "it doesn't mean that they have 1 hp, it just means that the weakest attack should
// do damage equal or greater than their health"): their health grows with the level as every foe's does, but never
// past the hero's weakest hit as it is now (weakestHit: a 1-damage attack with the blacksmith's sharpening), and the
// training room's health keys leave them be. An elite is a different case ("elites are a different case"): it keeps
// its own, tougher health. (They had been 2 to 6, so a 1-damage arrow, dagger or frost shard took two or more, and deep
// enough even the knight's slash did.) Other foes' health counts weakest hits too: a first-level slime is 4.
const ONE_HIT = new Set(['bat', 'intern']);
function weakestHit() { return heroDmg(1); }
function oneHitFoe(e) { return ONE_HIT.has(e.type) && !e.elite; }
const ENEMY_DEFS = {
  slime: { w: 14, h: 10, hp: 2 },
  ghost: { w: 12, h: 12, hp: 2, fly: true },
  bot: { w: 12, h: 14, hp: 3 },
  bat: { w: 12, h: 8, hp: 1, fly: true },
  goblin: { w: 12, h: 15, hp: 2 },
  wisp: { w: 12, h: 12, hp: 2, fly: true },
  keeper: { w: 14, h: 18, hp: 3 },
  intern: { w: 8, h: 8, hp: 1 },
  spider: { w: 12, h: 10, hp: 2, fly: true },
  mimic: { w: 16, h: 12, hp: 3 },
  warlock: { w: 14, h: 20, hp: 3, fly: true },
  security: { w: 18, h: 24, hp: 6 }, // (57-security.js)
};
const FLIER_KB = 0.75, FLIER_KB_DECAY = 0.75; // a flier's knockback: first-frame speed per kb, then it eases off
const MELEE_MIN_KB = 1.8; // knockback floor for melee hits: walkers slide ~11 px, fliers shift ~5 px
const WALKERS = new Set(['slime', 'bot', 'goblin', 'keeper', 'intern', 'mimic', 'security']);
// the Buzzword Bat's vocabulary (more of it, user request 2026-12-19); picked at random, never the same twice in a row
const BUZZWORDS = [
  'SYNERGY!', 'ROCKSTAR!', 'NINJA!', 'LEVERAGE!', 'DISRUPT!', 'CIRCLE BACK!', 'BANDWIDTH!', 'PIVOT!', 'GO-GETTER!', '10X!',
  'SYNERGIZE!', 'DEEP DIVE!', 'MOVE THE NEEDLE!', 'LOW-HANGING FRUIT!', 'PARADIGM SHIFT!', 'THOUGHT LEADER!',
  'BEST PRACTICES!', 'ALIGNMENT!', 'SELF-STARTER!', 'FAST-PACED!', 'TAKE IT OFFLINE!', 'BOIL THE OCEAN!',
  'ACTION ITEMS!', 'VALUE-ADD!', 'HOLISTIC!', 'SCALABLE!', 'KPIS!', 'OKRS!', 'PING ME!', 'PER MY LAST EMAIL!',
  'ALL HANDS!', 'CORE COMPETENCY!', 'BLUE-SKY!', 'GROWTH MINDSET!', 'WE\'RE A FAMILY!', 'UNICORN!', 'GAME CHANGER!',
  'HUSTLE!', 'OPEN DOOR POLICY!', 'WEAR MANY HATS!', 'QUICK SYNC!', 'LEAN IN!', 'PASSION!', 'TOUCH BASE!',
];
let lastBuzz = -1;
function buzzword() {
  let i = Math.floor(Math.random() * BUZZWORDS.length);
  if (i === lastBuzz) i = (i + 1) % BUZZWORDS.length;
  lastBuzz = i;
  return BUZZWORDS[i];
}

function makeEnemy(def, ox) {
  const D = ENEMY_DEFS[def.type] || ENEMY_DEFS.slime;
  const elite = !!def.elite;
  const w = D.w + (elite ? 2 : 0), hh = D.h + (elite ? 2 : 0);
  const x = ox + def.x - w / 2, y = D.fly ? def.y - hh / 2 : def.y - hh;
  const seq = G.level ? G.level.seq || 0 : 0;
  const ramp = 1.15 - 0.45 * clamp(seq / 12, 0, 1); // shorter gaps between attacks in later levels, all the way up the climb (it was 0.3 by the 13th)
  const scaled = (D.hp + (elite ? 1 : 0)) * FOE_HP_MUL; // (the same at every level: FOE_TRICKS)
  const hp = ONE_HIT.has(def.type) && !elite ? Math.min(scaled, weakestHit()) : easyHp(scaled, seq); // (ONE_HIT)
  return {
    type: def.type, w, h: hh, x, y, vx: 0, vy: 0, face: -1, hp, maxHp: hp, elite, seq, cdMul: ((elite ? 0.75 : 1) * ramp) / FOE_SLOW, // cdMul stretches the gaps between attacks (FOE_SLOW)
    t: Math.floor(Math.random() * 200), state: 'idle', st: 0, st2: 0, flash: 0, dead: false,
    cd: foeT(60 + Math.floor(Math.random() * 60) + (def.pack || 0) * 9), cd2: foeT(def.type === 'warlock' ? 60 : 90 + Math.floor(Math.random() * 90)),
    alpha: 1, home: { x, y }, ground: def.ground || def.y, onGround: false, ref: {}, warn: 0, turnT: 0,
  };
}

function enemyHarmful(e) {
  if (e.dead) return false;
  if (e.stunT > 0) return false; // stunned by the knight's charge
  if (e.type === 'ghost') return e.alpha > 0.6;
  if (e.type === 'mimic') return e.state === 'bite';
  if (e.type === 'warlock') return e.state !== 'blink';
  if (e.type === 'security') return securityHarmful(e);
  return true;
}

function enemyHit(e, dmg, dir, kb, heavy, info) {
  if (e.dead) return false;
  if (e.dummy) return dummyHit(e.dummy, dmg, dir, info || {}); // (a practice dummy)
  if (e.type === 'ghost' && e.alpha <= 0.6) return false;
  if (e.type === 'warlock' && e.state === 'blink') return false;
  info = info || {};
  // (stunned, its shield is down as in 'recover': user request 2026-12-19, "stunning the gatekeeper should make him drop
  // his shield", so front hits land while the stars circle)
  if (e.type === 'keeper' && e.state !== 'recover' && !(e.stunT > 0) && dir === -e.face && !info.fromAbove && !info.under) {
    // frontal hit on the Gatekeeper's shield: get behind it, hit it from above, or wait for its strike
    if (info.zap) info.stun = Math.max(info.stun, ZAP_KEEPER); // (steel carries it: the wizard's own way past the shield)
    if (info.stun) { Sound.sfx('clink'); sparks(e.face > 0 ? e.x + e.w : e.x, e.y + 8, 5, ['#ffffff', '#c8d0e0']); stunEnemy(e, info.stun); floatText(e.x + e.w / 2, e.y - 4, 'STUNNED', '#ffe040'); e.vx = dir * 1.2; e.st = 6; return true; } // the knight's charge: get behind it now
    e.vx = dir * 0.6; e.st = 6;
    return armorCue(e, e, dir, info); // (54-armor.js)
  }
  if (e.type === 'security') { if (!securityOpen(e)) return armorCue(e, e, dir, info); kb = 0; } // (a steel drum, till it is stuck)
  if (info.stun) stunEnemy(e, info.stun);
  if (e.type === 'mimic' && (e.state === 'closed' || e.state === 'idle')) { e.state = 'twitch'; e.st = 14; }
  if (info.melee) kb = Math.max(kb, MELEE_MIN_KB); // every melee hit pushes a little (user request 2026-12-18)
  e.hp -= dmg; e.flash = 8;
  if (G.training) trainingHit(dmg); // (the dev harness's training room counts it)
  floatText(e.x + e.w / 2, e.y - 2, dmg, info.back ? '#ff4a4a' : info.burst ? '#ffe070' : info.zap ? '#d8b8ff' : '#ffffff', info.big); // (a backstab's in red, the ranger's arrows bursting gold, the wizard's lightning through water violet)
  if (e.type === 'security') e.vx = 0;
  else if (WALKERS.has(e.type)) { e.vx = dir * kb * 0.8; e.vy = e.type === 'mimic' ? 0 : -1.2; e.st = 10; }
  // fliers slide back over a few frames (about 3 x kb in all) instead of jumping there at once (user report 2026-12-18)
  else if (e.type !== 'spider' && e.type !== 'warlock') e.kvx = (e.kvx || 0) + dir * kb * FLIER_KB;
  Sound.sfx('hit');
  if (e.hp <= 0 && info.fling) { e.hp = 0.25; e.doomed = true; } // (sent flying: it dies where it lands, flingStep)
  else if (e.hp <= 0) foeDies(e);
  else if (e.type === 'warlock') warlockBlink(e);
  return true;
}
function foeDies(e) {
  e.dead = true;
  Sound.sfx('kill');
  sparks(e.x + e.w / 2, e.y + e.h / 2, 12, ['#ffffff', '#fff0a0', '#b0f0ff'], 2.2);
  puff(e.x + e.w / 2, e.y + e.h / 2, 8, '#ffffff', 2, 1);
  hitstop(3);
  if (e.type === 'mimic') coinBurst(e);
  if (e.type === 'security') securityDown(e);
  if (e.type === 'warlock' && G.spell && G.spell.src === e) endSpell(true);
}

/**
 * The Ghosting Ghost fades on a clock, whatever is done to it (user report 2026-12-23: "ghosting ghost should fade in and
 * out based on timing/clock rather than hit. Otherwise, it's just hit and run which is unfair for some classes"). It used
 * to vanish at every hit (2026-12-19: "can be chained with attacks too easily. Any competent person will never see an
 * attack", "can still be hitlocked"), which left the classes that hit once and wait with one blow a visit. The clock keeps
 * that fixed too: each solid spell opens with its read-receipt orb, and hits can't stop the orb or put off the fade.
 * One round is GHOST_CYCLE frames: solid (two full strings of any class), flickering for GHOST_WARN at the end of it,
 * fading out, faint and out of reach, then fading back in. It hurts to touch only while it can be hit.
 */
const GHOST_CYCLE = 300, GHOST_SOLID = 150, GHOST_WARN = 36, GHOST_FADE = 24, GHOST_BACK = 270;
function ghostAlpha(ph) {
  return ph < GHOST_SOLID ? 1 : ph < GHOST_SOLID + GHOST_FADE ? 1 - ((ph - GHOST_SOLID) / GHOST_FADE) * 0.85 : ph < GHOST_BACK ? 0.15 : 0.15 + ((ph - GHOST_BACK) / (GHOST_CYCLE - GHOST_BACK)) * 0.85;
}

/* A checkpoint is safe (DESIGN-RULES 6.4, drawn levels only): nobody hunts a hero who stands by one, and nobody walks up to
 * it. A foe that was hit in the last CALM_MAD frames is the exception, so it is no place to shoot from for nothing. Level 3's
 * wisps used to hit a hero who had only stopped at the checkpoint, every four seconds. */
const CALM_REACH = 56, CALM_MAD = 240;      // px each side of the checkpoint; frames a foe stays angry
const WISP_SIGHT = 120, WISP_ROAM = 56;     // px from a drawn level's wisp's own spot: where it sees the hero, how far it drifts (it was 220 from wherever it was, and 160)
/** The checkpoint that x and `feet` are by, if any. */
function calmAt(x, feet) {
  const geo = G.entry && G.entry.geo;
  if (!geo || !geo.map || G.fight) return null;
  for (const p of geo.checkpoints) if (Math.abs(x - p.x) < CALM_REACH && feet > p.y - 72 && feet < p.y + 10) return p;
  return null;
}

function walkerPhysics(e, speed) {
  e.vy = Math.min(e.vy + gravityNow(), 5);
  if (e.st > 0) { e.st--; e.vx *= 0.9; }
  else e.vx = speed * e.face;
  const hitWall = moveX(e, e.vx);
  moveY(e, e.vy, false);
  // (only when walking: standing at a ledge to aim, it used to turn its back on the hero and fire the wrong way)
  if (speed && e.onGround && e.st === 0) {
    const fx = e.face > 0 ? e.x + e.w + 2 : e.x - 2;
    if (hitWall || tileAtPx(fx, e.y + e.h + 4) === 0 || hazardAhead(e)) e.face = -e.face;
  }
  if (e.y > WORLD_H + 20) e.dead = true;
}

/** Aim a projectile from (x, y) at the hero with the given speed and angle offset. */
function aimAt(x, y, speed, off) {
  const h = G.hero;
  const a = Math.atan2(h.y + h.h / 2 - y, h.x + h.w / 2 - x) + (off || 0);
  return { vx: Math.cos(a) * speed, vy: Math.sin(a) * speed };
}

/** The Job Scam Mimic's coin burst: coins pop out and fly to the hero (they count as bonus coins). */
function coinBurst(e) {
  const entry = G.level && G.cache.get(G.level.key);
  if (!entry) return;
  const n = e.elite ? 8 : 6;
  for (let i = 0; i < n; i++) entry.rt.coins.push({ x: e.x + e.w / 2, y: e.y + 2, taken: false, magnet: 0, vx: (Math.random() - 0.5) * 3, vy: -2.5 - Math.random() * 2 });
  if (G.run) G.run.coinsTotal += n;
  floatText(e.x + e.w / 2, e.y - 10, '+' + n + ' COINS', '#fff0a0');
  Sound.sfx('loot');
}

/* ---- Reorg Warlock: the gravity spell (SPEC 7.8) ---- */
const SPELL_FRAMES = 360;
function castGravity(e) {
  G.spell = { t: SPELL_FRAMES, max: SPELL_FRAMES, src: e };
  G.ripple = { x: e.x + e.w / 2, y: e.y + e.h / 2, t: 0, out: true };
  Sound.sfx('ripple'); Sound.setWarp(true);
  floatText(e.x + e.w / 2, e.y - 12, 'GRAVITY BENDS!', '#d8b0ff', true);
}
function endSpell(snap) {
  if (!G.spell) return;
  G.spell = null;
  Sound.setWarp(false);
  if (snap) {
    Sound.sfx('whoosh');
    const h = G.hero;
    if (h) { floatText(h.x + h.w / 2, h.y - 16, 'GRAVITY RESTORED', '#ffffff'); G.ripple = { x: h.x + h.w / 2, y: h.y + 8, t: 0, out: false }; }
  }
}
function warlockBlink(e) {
  e.state = 'blink'; e.st = 26;
  const from = { x: e.x + e.w / 2, y: e.y + e.h / 2 };
  // pick a new perch nearby, over solid ground, inside the level
  let best = null;
  for (let k = 0; k < 12 && !best; k++) {
    const side = (k + G.t) % 2 ? 1 : -1;
    const nx = clamp(e.home.x + e.w / 2 + side * (40 + Math.random() * 50), 3 * TILE, G.world.totalPx - 3 * TILE);
    const gy = groundYAt(nx);
    if (gy != null && gy > 60) best = { x: nx - e.w / 2, y: gy - 56 - Math.random() * 10 - e.h / 2 };
  }
  if (best) e.blinkTo = best;
  sparks(from.x, from.y, 10, ['#b07af0', '#ffffff', '#7a5aa8'], 1.8);
  Sound.sfx('blink');
}

function updateEnemy(e) {
  const x0 = e.x;
  if (e.still) trainingStill(e); else updateEnemyBody(e); // (still: a training-room dummy, 63-training.js)
  dropQuills(e);
  // a pushed foe (shoveFoe) can't walk or lunge back toward the hero for SHOVE_HOLD frames: its own move that way is undone
  if (e.shoveT > 0) { e.shoveT--; const own = e.x - x0 - (e.shoveMoved || 0); if (own && Math.sign(own) === -e.shoveDir) e.x -= own; }
  e.shoveMoved = 0;
  e.freeT = e.stunT > 0 ? 0 : (e.freeT || 0) + 1; // frames since its last stun ended (launchFoe: RELAUNCH_FREE)
  // a foe the rogue's dash passed keeps looking the way the rogue came from a moment (rogueTurnBack), so the backstab
  // works on foes that turn quickly too (goblins turned within 4 frames)
  if (e.faceLock > 0) { e.faceLock--; e.face = e.lockFace; }
}
function updateEnemyBody(e) {
  if (e.dead) return;
  e.t++;
  if (e.flash > 0) { e.flash--; e.madT = CALM_MAD; } else if (e.madT > 0) e.madT--; // (hit a moment ago: it comes for the hero wherever they stand)
  if (e.warn > 0) e.warn--;
  if (e.kvx) { e.x += e.kvx; e.kvx *= FLIER_KB_DECAY; if (Math.abs(e.kvx) < 0.05) e.kvx = 0; }
  if (e.kvy) { e.y += e.kvy; e.kvy *= FLIER_KB_DECAY; if (Math.abs(e.kvy) < 0.05) e.kvy = 0; } // a flier launched or slammed by the monk
  shoveStep(e);
  if (e.stunT > 0) {
    // stunned by the knight's charge: frozen mid-attack (its timers wait), sliding to a stop under its knockback
    e.stunT--;
    // (a bashed ghost's clock runs on through the stun, so it can't be kept pinned: DESIGN-RULES 1.4)
    if (e.bashed && e.stunT <= 0) e.bashed = false;
    if (!(ENEMY_DEFS[e.type] || {}).fly && e.type !== 'spider') {
      e.vy = Math.min(e.vy + gravityNow(), 5); e.vx *= 0.85;
      if (moveX(e, e.vx)) e.vx = 0;
      moveY(e, e.vy, false);
      if (e.y > WORLD_H + 20) e.dead = true;
    } else if (e.jugVy !== undefined) {
      // a flier launched by the monk's dragon palm rises and falls like a thrown walker, with the monk, and stops at the
      // height it was launched from (it has no floor to land on) until the stun ends
      e.y += e.jugVy; e.jugVy = Math.min(5, e.jugVy + gravityNow());
      if (e.y > e.jugFloor) { e.y = e.jugFloor; e.jugVy = 0; }
    }
    if (e.stunT <= 0) e.jugVy = undefined;
    return;
  }
  // slowed by the ranger's Signature bow: it acts every other frame (moves, attacks and timers at half speed)
  if (e.slowT > 0) {
    e.slowT--;
    if (e.slowT % 8 === 0) G.particles.push({ x: e.x + Math.random() * e.w, y: e.y + Math.random() * e.h, vx: 0, vy: -0.3, life: 14, max: 14, c: '#9ad8ff', s: 1, g: 0 });
    if (e.slowT % 2) return;
  }
  const h = G.hero;
  const ex = e.x + e.w / 2, ey = e.y + e.h / 2, real = h.x + h.w / 2;
  // (at a checkpoint the hero is as good as far away, to a foe they haven't hit: calmAt)
  const hx = !(e.madT > 0) && calmAt(real, h.y + h.h) ? ex + (real < ex ? -9999 : 9999) : real, hy = h.y + h.h / 2;
  const dx = hx - ex, dy = hy - ey;
  // (an elite's title now shows as its name tag, drawEnemyTags in 58-economy.js)
  switch (e.type) {
    case 'slime': {
      if (e.def && e.def.hungry && hungryStep(e)) break; // (57-hungry.js)
      if (e.lungeCd > 0) e.lungeCd--;
      if (e.state === 'coil') {
        e.face = dx > 0 ? 1 : -1;
        walkerPhysics(e, 0);
        e.warn = e.st2;
        if (--e.st2 <= 0) { e.state = 'spring'; e.vy = -3; e.vx = e.face * 2 * FOE_SLOW; e.onGround = false; Sound.sfx('jump'); }
      } else if (e.state === 'spring') {
        e.vy = Math.min(e.vy + gravityNow(), 5);
        if (moveX(e, e.vx)) e.vx = 0;
        moveY(e, e.vy, false);
        if (e.onGround) { e.state = 'walk'; e.vx = 0; e.st = foeT(30); e.lungeCd = Math.round(130 * e.cdMul); } // spent: hit it now
        if (e.y > WORLD_H + 20) e.dead = true;
      } else if (e.state === 'spit') {
        e.face = dx > 0 ? 1 : -1;
        walkerPhysics(e, 0);
        e.warn = e.st2;
        if (--e.st2 <= 0) {
          spawnProj({ friendly: false, kind: 'gunk', x: ex + e.face * 6, y: e.y + 2, vx: e.face * clamp(Math.abs(dx) / 50, 0.8, 1.8), vy: -2.6, grav: 0.15, dmg: 1, life: 150 });
          if (foeTrick(e, 'globs2')) spawnProj({ friendly: false, kind: 'gunk', x: ex + e.face * 6, y: e.y + 2, vx: e.face * clamp(Math.abs(dx) / 50, 0.8, 1.8) * 1.7, vy: -2.6, grav: 0.15, dmg: 1, life: 150 });
          Sound.sfx('spit'); e.state = 'walk'; e.cd = Math.round((200 + Math.random() * 60) * e.cdMul); e.warn = 0;
        }
      } else {
        walkerPhysics(e, 0.45);
        if (foeTrick(e, 'lunge') && !(e.lungeCd > 0) && e.st === 0 && e.onGround && Math.abs(dx) < LUNGE_REACH && Math.abs(dy) < 24 && !pitAhead(ex, dx > 0 ? 1 : -1, 46)) { e.state = 'coil'; e.st2 = foeT(LUNGE_TELL); break; }
        if (--e.cd <= 0) {
          if (e.seq >= 1 && Math.abs(dx) < 110 && Math.abs(dy) < 40 && e.onGround) { e.state = 'spit'; e.st2 = foeT(30); }
          else e.cd = foeT(30);
        }
      }
      break;
    }
    case 'bot': {
      if (e.def && e.def.busy && !e.woken) { // at work in the mailroom, stamping what goes by: it doesn't look up till it is hit or passed
        e.face = 1; walkerPhysics(e, 0); e.face = 1;
        if (e.hp < e.maxHp || e.flash > 0 || (dx > 14 && Math.abs(dy) < 40)) { e.woken = true; e.cd = 50; }
        break;
      }
      if (e.state === 'aim' || e.state === 'aim2') {
        e.vx = 0; e.face = dx > 0 ? 1 : -1;
        walkerPhysics(e, 0);
        if (e.cd < foeT(18)) e.warn = e.cd;
        if (--e.cd <= 0) {
          spawnProj({ friendly: false, kind: 'stamp', x: ex + e.face * 10, y: e.state === 'aim2' && foeTrick(e, 'high') ? e.y - 10 : e.y + 6, vx: 2.2 * e.face, vy: 0, dmg: 1, life: 140 });
          Sound.sfx('stamp');
          // later zones: a 2-shot burst
          if (e.state === 'aim' && (foeTrick(e, 'burst') || e.elite)) { e.state = 'aim2'; e.cd = foeT(16); }
          else { e.state = 'walk'; e.cd = Math.round(150 * e.cdMul); }
        }
      } else {
        walkerPhysics(e, 0.35);
        if (--e.cd <= 0 && Math.abs(dx) < 150 && Math.abs(dy) < 48) { e.state = 'aim'; e.cd = foeT(36); }
      }
      break;
    }
    case 'goblin': {
      e.face = dx > 0 ? 1 : -1;
      e.vy = Math.min(e.vy + gravityNow(), 5);
      if (e.state === 'throw') {
        e.warn = e.st2;
        if (--e.st2 <= 0) {
          spawnProj({ friendly: false, kind: 'coin', x: ex + e.face * 6, y: e.y + 2, vx: e.face * clamp(Math.abs(dx) / 55, 1, 2.4), vy: -3.2, grav: 0.15, dmg: 1, life: 160 });
          Sound.sfx('coinThrow');
          if (!e.burst && (foeTrick(e, 'burst') || e.elite)) { e.burst = true; e.st2 = foeT(12); } // second coin of the burst
          else { e.burst = false; e.state = 'idle'; }
        }
      } else if (foeTrick(e, 'backhop') && e.onGround && e.state !== 'hop' && !(e.st > 0) && e.t > (e.backAt || 0) && Math.abs(dx) < BACKHOP_REACH && Math.abs(dy) < 30 && !pitAhead(ex, -e.face, 50)) {
        // away from the hero, still facing them, and a throw soon after it lands
        e.vy = -3.2; e.vx = -e.face * 1.5; e.state = 'hop'; e.alt = true; e.cd = foeT(34); e.backAt = e.t + Math.round(170 * e.cdMul);
        Sound.sfx('jump');
      } else if (--e.cd <= 0 && Math.abs(dx) < 170 && Math.abs(dy) < 80 && e.onGround) {
        e.alt = !e.alt;
        // (a hop that would land in a pit becomes a throw: it hops to reposition, and needn't cross to hit you)
        if (e.alt && pitAhead(ex, e.face, 1.1 * (7.2 / Math.max(0.05, gravityNow())) + e.w + 6)) e.alt = false;
        if (e.alt && hazardOnFloor(ex + e.face * 1.1 * (7.2 / Math.max(0.05, gravityNow())), e.y + e.h)) e.alt = false; // (or in a hazard)
        if (e.alt) { e.vy = -3.6; e.vx = e.face * 1.1; e.state = 'hop'; }
        else { e.state = 'throw'; e.st2 = foeT(GOBLIN_WINDUP); }
        e.cd = Math.round(90 * e.cdMul);
      }
      if (e.onGround && e.state === 'hop' && e.vy >= 0) { e.vx = 0; e.state = 'idle'; }
      const hit = moveX(e, e.vx);
      if (hit) e.vx = 0;
      const air = !e.onGround;
      moveY(e, e.vy, false);
      if (air && e.onGround) { e.vx = 0; if (e.state === 'hop') e.state = 'idle'; }
      if (e.y > WORLD_H + 20) e.dead = true;
      break;
    }
    case 'bat': {
      if (e.state === 'windup') {
        // the swoop's tell (user report 2026-12-19: "the bat rushes you without warning"): it stops, pulls up and
        // back from the hero, flashes "!" and screeches, then dives at where the hero is when it ends
        e.warn = e.st; e.face = dx > 0 ? 1 : -1;
        e.y -= 0.35; e.x -= e.face * 0.25;
        if (--e.st <= 0) {
          const d = Math.hypot(dx, dy) || 1, sp = 2.4 * FOE_SLOW;
          e.vx = (dx / d) * sp; e.vy = (dy / d) * sp; e.state = 'swoop'; e.st = foeT(50); e.cd = foeT(120);
          Sound.sfx('swoosh');
        }
      } else if (e.state === 'swoop') {
        e.x += e.vx; e.y += e.vy; e.vy -= 0.06 * FOE_SLOW * FOE_SLOW; // the swoop in slow motion: same curve
        if (--e.st <= 0 || e.y < e.home.y - 4) {
          if (foeTrick(e, 'dive2') && !e.dived && Math.abs(dx) < 110 && dy > 6 && h.dead === 0) { e.dived = true; e.state = 'windup'; e.st = foeT(BAT_WINDUP); Sound.sfx('screech'); }
          else { e.dived = false; e.state = 'return'; }
        }
      } else if (e.state === 'return') {
        e.y += (e.home.y - e.y) * 0.05; e.x += Math.sign(e.home.x - e.x) * 0.6;
        // back to patrolling: centre the patrol so its path passes where the bat is now (no jump)
        if (Math.abs(e.y - e.home.y) < 2) { e.state = 'fly'; e.home.x = e.x - Math.sin(e.t * 0.02) * 36; }
      } else {
        // glide along the patrol path rather than being put on it each frame: after a swoop or a knockback the bat
        // flies back to it instead of teleporting there (user report 2026-12-18). The path itself moves at most
        // 0.72 px a frame each way, so these caps leave normal flight unchanged.
        const tx = e.home.x + Math.sin(e.t * 0.02) * 36, ty = e.home.y + Math.sin(e.t * 0.09) * 8;
        if (Math.abs(e.kvx || 0) < 0.3) e.x += clamp(tx - e.x, -BAT_GLIDE, BAT_GLIDE); // let a knockback show first
        e.y += clamp(ty - e.y, -BAT_GLIDE, BAT_GLIDE);
        e.face = Math.cos(e.t * 0.02) > 0 ? 1 : -1;
        // jargon bomb when passing over the hero (telegraphed: the bat flashes and shouts, then drops it)
        if (e.bombT > 0) {
          e.warn = e.bombT;
          if (--e.bombT === 0) {
            spawnProj({ friendly: false, kind: 'jargon', x: ex, y: e.y + e.h, vx: 0, vy: 0.4, grav: 0.12, dmg: 1, life: 200 });
            Sound.sfx('spit'); e.cd2 = Math.round(170 * e.cdMul);
          }
        } else if (e.seq >= 1 && --e.cd2 <= 0 && Math.abs(dx) < 16 && dy > 24 && dy < 130) { e.bombT = foeT(16); floatText(ex, e.y - 6, buzzword(), '#e0b8ff'); }
        else if (--e.cd <= 0 && Math.abs(dx) < 90 && dy > 10 && dy < 90) {
          e.state = 'windup'; e.st = foeT(BAT_WINDUP); e.face = dx > 0 ? 1 : -1;
          if (Math.abs(ex - G.cam.x - W / 2) < W / 2 + 10) Sound.sfx('screech');
        }
      }
      if (e.t % 240 === 0 && Math.abs(dx) < 200) floatText(ex, e.y - 6, buzzword(), '#e0b8ff');
      break;
    }
    case 'ghost': {
      const ph = e.t % GHOST_CYCLE;
      e.alpha = ghostAlpha(ph);
      if (e.alpha <= 0.6 && Math.abs(dx) < 56 && Math.abs(dy) < 60) {
        // faint, it backs away from a hero close by, so it doesn't turn solid on top of them
        e.x -= (Math.sign(dx) || 1) * 0.6; e.y += (e.home.y - 14 - e.y) * 0.03; e.face = dx > 0 ? 1 : -1;
        break;
      }
      if (Math.abs(dx) < 140 && Math.abs(dy) < 100) { e.x += Math.sign(dx) * 0.35; e.y += Math.sign(dy) * 0.2; e.face = dx > 0 ? 1 : -1; }
      else { e.x += Math.sin(e.t * 0.015) * 0.3; e.y = e.home.y + Math.sin(e.t * 0.05) * 6; }
      // "read receipt" orb: the eyes glow, then a slow, weakly homing orb that fades out
      if (e.glowT > 0) {
        e.warn = e.glowT;
        if (--e.glowT === 0 && e.alpha > 0.9) {
          const v = aimAt(ex, ey, 0.9);
          spawnProj({ friendly: false, kind: 'receipt', x: ex, y: ey, vx: v.vx, vy: v.vy, homing: 100, turn: 0.022, dmg: 1, life: 170, fade: 40, ghostly: true });
          Sound.sfx('boo');
        }
      } else if (e.seq >= 1 && ph < 140 && Math.abs(dx) < 150 && Math.abs(dy) < 100) {
        // the orb opens each solid spell; an elite sends a second one later in it (and every one, once it has learned orb2)
        const spell = Math.floor(e.t / GHOST_CYCLE) * 2 + ((e.elite || foeTrick(e, 'orb2')) && ph >= 78 ? 1 : 0);
        if (e.orbAt !== spell) { e.orbAt = spell; e.glowT = foeT(24); }
      }
      break;
    }
    case 'wisp': {
      // in a drawn level it guards the spot it was put in: it sees the hero come near that, and stays by it (WISP_SIGHT)
      const post = e.def && e.def.post, roam = post ? WISP_ROAM : 160;
      const near = (post && !(e.madT > 0) ? Math.abs(hx - e.home.x) < WISP_SIGHT : Math.abs(dx) < 220) && Math.abs(dy) < 130;
      if (near) {
        const side = ex < hx ? -1 : 1;
        const tx = clamp(hx + side * 90, e.home.x - roam, e.home.x + roam), ty = clamp(hy - 34, e.home.y - 30, e.home.y + 24);
        e.x += clamp(tx - ex, -0.6, 0.6); e.y += clamp(ty - ey, -0.5, 0.5) + Math.sin(e.t * 0.1) * 0.3;
        e.face = dx > 0 ? 1 : -1;
        if (e.state === 'charge') {
          e.warn = e.st;
          if (--e.st <= 0) {
            for (const off of foeTrick(e, 'letters5') ? [-0.6, -0.3, 0, 0.3, 0.6] : [-0.28, 0, 0.28]) { const v = aimAt(ex, ey, 1.5, off); spawnProj({ friendly: false, kind: 'envelope', x: ex, y: ey, vx: v.vx, vy: v.vy, dmg: 1, life: 160, ghostly: true }); }
            Sound.sfx('envelope'); e.state = 'idle'; e.cd = Math.round(150 * e.cdMul);
          }
        } else if (--e.cd <= 0) { e.state = 'charge'; e.st = foeT(24); }
      } else { e.y += (e.home.y + Math.sin(e.t * 0.05) * 5 - e.y) * 0.05; e.x += (e.home.x - e.x) * 0.01; e.state = 'idle'; }
      break;
    }
    case 'keeper': {
      e.vy = Math.min(e.vy + gravityNow(), 5);
      const near = Math.abs(dx) < 150 && Math.abs(dy) < 50;
      if (e.state === 'raise') {
        e.vx = 0; e.warn = e.st;
        if (--e.st <= 0) { e.state = 'strike'; e.st = foeT(10); e.strikeT = 0; Sound.sfx('sword'); shake(1); }
      } else if (e.state === 'strike') {
        e.vx = 0; e.strikeT = (e.strikeT || 0) + 1; // drawKeeperClub's swing
        const box = { x: e.face > 0 ? e.x + e.w - 2 : e.x - 20, y: e.y - 2, w: 22, h: e.h + 2 };
        if (h.dead === 0 && rectsOverlap(box, heroHurtBox(h))) hurtHero(1, ex);
        if (--e.st <= 0) {
          if (foeTrick(e, 'backswing') && !e.swung && Math.abs(dx) < 60) { e.swung = true; e.state = 'raise'; e.st = e.raiseLen = foeT(BACKSWING_TELL); }
          else { e.swung = false; e.state = 'recover'; e.st = foeT(54); }
        }
      } else if (e.state === 'recover') {
        e.vx *= 0.8;
        if (e.t % 14 === 0) G.particles.push({ x: ex + e.face * 3, y: e.y + 1, vx: e.face * 0.3, vy: -0.4, life: 16, max: 16, c: '#8ad0ff', s: 1, g: 0.03 });
        if (--e.st <= 0) { e.state = 'walk'; e.cd = foeT(30); }
      } else {
        // walks slowly and turns to face the hero after a short delay (so you can get behind it)
        if (near) { if (sign(dx) !== e.face) { if (++e.turnT > (foeTrick(e, 'quickturn') ? 26 : 40)) { e.face = -e.face; e.turnT = 0; } } else e.turnT = 0; }
        if (e.st > 0) { e.st--; e.vx *= 0.9; } else e.vx = (near ? 0.3 : 0.22) * e.face;
        if (--e.cd <= 0 && near && sign(dx) === e.face && Math.abs(dx) < 34 && Math.abs(dy) < 24) { e.state = 'raise'; e.st = e.raiseLen = foeT(34 * Math.max(0.8, e.cdMul * FOE_SLOW)); }
      }
      const hitWall = moveX(e, e.vx);
      moveY(e, e.vy, false);
      if (e.onGround && (e.state === 'walk' || e.state === 'idle') && e.st === 0) {
        const fx = e.face > 0 ? e.x + e.w + 2 : e.x - 2;
        if (hitWall || tileAtPx(fx, e.y + e.h + 4) === 0 || hazardAhead(e)) { e.face = -e.face; e.turnT = 0; }
      }
      if (e.y > WORLD_H + 20) e.dead = true;
      break;
    }
    case 'intern': {
      e.vy = Math.min(e.vy + gravityNow(), 5);
      if (e.state === 'crouch') {
        // the pit leap's wind-up: it squats, trembling, "!" over it, then springs at the far side
        e.vx = 0; e.warn = e.st2;
        if (--e.st2 <= 0) {
          e.state = 'leap'; e.vy = -IMP_LEAP_VY; Sound.sfx('jump');
          const g0 = Math.max(0.05, gravityNow()), drop = e.leapY != null ? e.leapY - (e.y + e.h) : 0; // + = lower landing
          const disc = IMP_LEAP_VY * IMP_LEAP_VY + 2 * g0 * drop;
          const t = disc > 0 ? (IMP_LEAP_VY + Math.sqrt(disc)) / g0 : (2 * IMP_LEAP_VY) / g0;
          e.vx = e.face * Math.min(IMP_LEAP_VX_MAX, Math.max(1, e.leapDist / t)); // too far: it falls short, into the pit
        }
      } else if (e.onGround) {
        e.vx *= 0.7;
        if (e.state === 'leap') e.state = '';
        if (--e.cd <= 0) {
          const chase = Math.abs(dx) < 170 && Math.abs(dy) < 60;
          e.face = chase ? (dx > 0 ? 1 : -1) : (Math.random() < 0.5 ? -1 : 1);
          e.vy = -2.6 - Math.random() * 0.8; e.vx = e.face * (chase ? 1.4 : 0.5);
          e.cd = Math.round((24 + Math.random() * 22) * e.cdMul);
          // a pit (or water) anywhere its hop could land (user reports 2026-12-19: a step down toward the hero is not a
          // pit; a hop carries ~40-50 px, so looking 20 px ahead let them hop in). Wandering, it stays put. Chasing, it
          // crouches ~0.5 s and leaps for the far side ("give the enemies with jump a longer wind up jump to get over
          // the pit"); a pit too wide to clear, it falls into, so none pile up on the edge where the hero lands
          const air = (2 * Math.abs(e.vy)) / Math.max(0.05, gravityNow()), reach = Math.abs(e.vx) * air + e.w;
          const pit = pitAhead(ex, e.face, reach + 6);
          if (pit && chase) {
            e.vx = 0; e.vy = 0; e.state = 'crouch'; e.st2 = foeT(IMP_CROUCH);
            e.leapDist = (pit.far != null ? pit.far : pit.near + 80) + 10; e.leapY = pit.farY;
          } else if (pit || (!chase && hazardOnFloor(ex + e.face * reach * 0.8, e.y + e.h))) e.vx = 0; // (chasing, it hops right into a hazard)
        }
      }
      if (e.st > 0) e.st--;
      if (moveX(e, e.vx)) e.vx = -e.vx * 0.5;
      moveY(e, e.vy, false);
      if (e.y > WORLD_H + 20) e.dead = true;
      break;
    }
    case 'spider': {
      const topY = e.home.y, lowY = e.ground - 30 - e.h / 2;
      if (e.state === 'idle') {
        e.y = topY + Math.sin(e.t * 0.05) * 2;
        if (e.cd > 0) e.cd--;
        else if (Math.abs(dx) < 40 && dy > 0) { e.state = 'twitch'; e.st = foeT(20); Sound.sfx('skitter'); }
      } else if (e.state === 'twitch') {
        e.warn = e.st; e.x = e.home.x + Math.sin(e.t * 1.7);
        if (--e.st <= 0) { e.state = 'drop'; e.x = e.home.x; }
      } else if (e.state === 'drop') {
        e.y = Math.min(lowY, e.y + 3 * FOE_SLOW);
        if (e.y >= lowY) { e.state = 'hang'; e.st = foeT(100); }
      } else if (e.state === 'hang') {
        e.y = lowY + Math.sin(e.t * 0.08) * 2; e.face = dx > 0 ? 1 : -1;
        const k = foeT(100) - e.st;
        if (k === foeT(26) || k === foeT(66)) e.webT = foeT(14);
        if (e.webT > 0) {
          e.warn = e.webT;
          if (--e.webT === 0) { spawnProj({ friendly: false, kind: 'web', x: ex + e.face * 6, y: ey, vx: e.face * 1.8, vy: clamp(dy / 60, -0.6, 0.6), dmg: 0, life: 120 }); Sound.sfx('spit'); }
        }
        if (--e.st <= 0) e.state = 'climb';
      } else if (e.state === 'climb') {
        e.y -= 1;
        if (e.y <= topY) { e.y = topY; e.state = 'idle'; e.cd = Math.round(90 * e.cdMul); }
      }
      break;
    }
    case 'mimic': {
      e.vy = Math.min(e.vy + gravityNow(), 5);
      if (e.state === 'idle' || e.state === 'closed') {
        e.state = 'closed';
        if (e.cd > 0) e.cd--;
        else if (Math.abs(dx) < 44 && Math.abs(dy) < 30) { e.state = 'twitch'; e.st = foeT(30); Sound.sfx('rattle'); }
        if (e.t % 60 === 0) G.particles.push({ x: e.x + 4 + Math.random() * 8, y: e.y + 2, vx: 0, vy: -0.2, life: 16, max: 16, c: '#fff4b0', s: 1, g: 0 });
      } else if (e.state === 'twitch') {
        e.warn = e.st; e.face = dx > 0 ? 1 : -1;
        if (--e.st <= 0) { e.state = 'bite'; e.vy = -3; e.vx = e.face * 1.7; e.st = 40; Sound.sfx('bite'); }
      } else if (e.state === 'bite') {
        if ((e.onGround && e.st < 34) || --e.st <= 0) {
          e.vx = 0;
          if (foeTrick(e, 'bite2') && !e.bitten && Math.abs(dx) < 60) { e.bitten = true; e.state = 'twitch'; e.st = foeT(24); Sound.sfx('rattle'); }
          else { e.bitten = false; e.state = 'rest'; e.st = foeT(60); }
        }
      } else if (e.state === 'rest') {
        e.vx *= 0.8;
        if (--e.st <= 0) { e.state = 'closed'; e.cd = foeT(60); }
      }
      if (moveX(e, e.vx)) e.vx = 0;
      moveY(e, e.vy, false);
      if (e.y > WORLD_H + 20) e.dead = true;
      break;
    }
    case 'warlock': {
      const near = Math.abs(dx) < 260 && Math.abs(dy) < 150; // on screen or near it
      e.face = dx > 0 ? 1 : -1;
      if (e.state === 'blink') {
        e.alpha = e.st > 13 ? (e.st - 13) / 13 : (13 - e.st) / 13;
        if (e.st === 13 && e.blinkTo) { e.x = e.blinkTo.x; e.y = e.blinkTo.y; e.home = { x: e.x, y: e.y }; e.blinkTo = null; sparks(e.x + e.w / 2, e.y + e.h / 2, 10, ['#b07af0', '#ffffff'], 1.8); }
        if (--e.st <= 0) { e.state = 'idle'; e.alpha = 1; }
      } else if (e.state === 'cast') {
        e.warn = e.st;
        e.y = e.home.y + Math.sin(e.t * 0.3);
        if (--e.st <= 0) { castGravity(e); e.state = 'idle'; e.cd2 = foeT(480 + Math.random() * 120); }
      } else {
        e.y = e.home.y + Math.sin(e.t * 0.05) * 3;
        if (near) {
          if (--e.cd2 <= 0) { if (!G.spell) { e.state = 'cast'; e.st = foeT(60); Sound.sfx('chant'); } else e.cd2 = foeT(60); }
          // a rune bolt, now with a tell: the staff glows and "!" flashes first (2026-12-19)
          if (e.runeT > 0) {
            e.warn = e.runeT;
            if (--e.runeT === 0) {
              const v = aimAt(ex, ey, 0.8);
              spawnProj({ friendly: false, kind: 'rune', x: ex + e.face * 6, y: e.y + 4, vx: v.vx, vy: v.vy, dmg: 1, life: 240, ghostly: true });
              Sound.sfx('rune'); e.cd = Math.round(170 * e.cdMul);
            }
          } else if (e.state !== 'cast' && --e.cd <= 0 && Math.abs(dx) < 190) e.runeT = foeT(WARLOCK_WINDUP);
        }
      }
      break;
    }
    case 'security': updateSecurity(e, h, dx, dy); break; // (57-security.js)
    default: break;
  }
  // contact damage
  if (enemyHarmful(e) && h.dead === 0 && h.slipT === 0 && h.chargeT === 0 && rectsOverlap(e, heroHurtBox(h))) {
    const r = hurtHero(1, ex);
    if (r === 'blocked' && e.type === 'security') securityBlocked(e);
    else if (r === 'blocked') {
      e.vx = -Math.sign(dx) * 2.5; e.st = 12;
      if (!WALKERS.has(e.type) && e.type !== 'spider' && e.type !== 'warlock') e.x -= Math.sign(dx) * 10;
    }
  }
}

/** Which frame of its walk a foe on foot is in, from the ground it has covered (FOE_STEP); -1 when it isn't walking. */
function foeStep(e) {
  if (!e.onGround || e.stunT > 0 || Math.abs(e.vx) <= 0.05) return -1;
  return ((Math.floor((e.x * (e.face || 1)) / FOE_STEP_PX) % 4) + 4) % 4;
}
function drawEnemy(g, e, ox, oy) {
  if (e.dead) return;
  // (struck by the knight's string, it shakes side to side through the hit pause, less and less: meleeHit)
  const jolt = G.hitstop > 0 && e.shookAt === G.stopAt && e.shookLen ? (G.hitstop % 2 ? 1 : -1) * Math.ceil((2 * G.hitstop) / e.shookLen) : 0;
  const x = Math.round(e.x - ox) + jolt, y = Math.round(e.y - oy);
  const left = e.face < 0;
  const el = e.elite ? 1 : 0; // elite sprites carry a 1 px gold trim
  const pick = (spr) => {
    const s = e.elite ? eliteSprite(spr) : spr;
    return e.flash > 0 && e.flash % 2 ? (left ? s.fl : s.fr) : left ? s.l : s.r;
  };
  switch (e.type) {
    case 'slime': {
      if (e.belly) { drawFatSlime(g, e, x, y, pick); break; } // (57-hungry.js)
      const spit = e.state === 'spit';
      if (e.state === 'coil') { g.drawImage(pick(Spr.slime[2]), x - 2 + (G.t % 4 < 2 ? 1 : 0), y + e.h - 11 - el, 18, 11); break; } // squashed flat, about to spring
      const f = spit ? (e.st2 % 8 < 4 ? 2 : 0) : e.st > 0 ? 1 : [0, 1, 0, 2][Math.floor(e.t / 8) % 4];
      g.drawImage(pick(Spr.slime[f]), x - 1, y + e.h - 16 - el);
      const led = Math.floor(e.t / 3) % 10;
      const lx = x - 1 + 3 + (led < 5 ? led : 9 - led) * 2;
      g.fillStyle = spit ? '#ffffff' : '#ff3a3a'; g.fillRect(lx + el, y + e.h - 16 + [8, 9, 7][f], 2, 1);
      break;
    }
    case 'bot':
      g.drawImage(pick(Spr.bot[e.state === 'aim' || e.state === 'aim2' || (e.stampT > 0 && !e.woken) ? 2 : foeStep(e) < 0 ? 0 : 3 + foeStep(e)]), x - 2, y + e.h - 16 - el);
      if (e.state === 'aim2' && foeTrick(e, 'high') && !(e.stunT > 0)) { g.fillStyle = G.t % 6 < 3 ? '#ffffff' : '#ff4a3a'; g.fillRect(x + e.w / 2 + e.face * 9 - 2, y - 12, 5, 5); } // the next stamp, held up high: duck
      break;
    case 'goblin': g.drawImage(pick(Spr.goblin[e.state === 'throw' ? 2 : !e.onGround ? 1 : e.cd < 10 ? 1 : 0]), x - 2, y + e.h - 18 - el); break;
    case 'bat': g.drawImage(pick(Spr.bat[Math.floor(e.t / 6) % 2]), x - 3, y - 3); break;
    case 'ghost': {
      const ph = e.t % GHOST_CYCLE, warn = !(e.stunT > 0) && ph >= GHOST_SOLID - GHOST_WARN && ph < GHOST_SOLID && Math.floor(ph / 4) % 2;
      g.globalAlpha = clamp(warn ? 0.65 : e.alpha, 0.1, 1); // see-through while out of reach; a flicker says it is about to go
      g.drawImage(pick(Spr.ghost[Math.floor(e.t / 12) % 2]), x - 2, y - 2);
      if (e.glowT > 0) { const d = painter(g); d.r(x + 2, y - 3, 3, 2, '#3a8af0'); d.r(x + 7, y - 3, 3, 2, '#3a8af0'); }
      g.globalAlpha = 1;
      break;
    }
    case 'wisp': g.drawImage(pick(Spr.wisp[e.state === 'charge' ? 2 : Math.floor(e.t / 7) % 2]), x - 2, y - 2); break;
    case 'keeper': {
      const stun = e.stunT > 0; // stunned: the shield drops (the recover pose), "OPEN!" over the stars
      const f = stun ? 'recover' : e.state === 'raise' ? 'raise' : e.state === 'strike' ? 'strike' : e.state === 'recover' ? 'recover' : foeStep(e) < 0 ? 'walk0' : 'step' + foeStep(e);
      g.drawImage(pick(Spr.keeper[f]), x - 3, y + e.h - 22 - el);
      drawKeeperClub(g, e, x, y - el, stun);
      if ((e.state === 'recover' || stun) && G.t % 20 < 12) drawText(g, 'VULNERABLE!', x + e.w / 2, y - (stun ? 24 : 10), '#a0ffa0', { align: 'center', outline: '#140c1c' });
      break;
    }
    case 'intern': {
      const ix = x + e.w / 2 - (e.face < 0 ? 10 : 6), iy = y + e.h - 16 - el; // 16x16 art, body over the 8x8 hitbox, cup ahead
      if (e.state === 'crouch' && !(e.stunT > 0)) g.drawImage(pick(Spr.intern[0]), ix - 1 + (G.t % 4 < 2 ? 1 : 0), iy + 4, 18, 12); // squatting to leap
      else g.drawImage(pick(Spr.intern[e.onGround ? 0 : 1]), ix, iy);
      break;
    }
    case 'spider': {
      const d = painter(g);
      const topY = Math.round(e.home.y - 70 - oy);
      d.r(x + Math.round(e.w / 2), topY, 1, y - topY + 1, e.state === 'twitch' && e.t % 4 < 2 ? '#ffffff' : '#d8d0e0');
      g.drawImage(pick(Spr.spider[e.webT > 0 ? 2 : e.state === 'drop' || e.state === 'climb' || e.state === 'twitch' ? Math.floor(e.t / 3) % 2 : Math.floor(e.t / 14) % 2]), x - 2, y - 1);
      break;
    }
    case 'mimic': {
      const f = e.state === 'bite' || e.state === 'rest' ? 'open' : e.state === 'twitch' && e.t % 6 < 3 ? 'twitch' : 'closed';
      const jig = e.state === 'twitch' ? Math.round(Math.sin(e.t * 1.9)) : 0;
      g.drawImage(pick(Spr.mimic[f]), x - 1 + jig, y + e.h - 14 - el);
      break;
    }
    case 'warlock': {
      g.globalAlpha = clamp(e.alpha, 0, 1);
      g.drawImage(pick(Spr.warlock[e.state === 'cast' || e.runeT > 0 ? 2 : Math.floor(e.t / 16) % 2]), x - 2, y - 3);
      g.globalAlpha = 1;
      if (e.state === 'cast') {
        // runes circle the raised staff
        const d = painter(g), sx = x + e.w / 2 + e.face * 7, sy = y - 4;
        for (let i = 0; i < 4; i++) { const a = e.t * 0.2 + (i * Math.PI) / 2, r = 6 + (60 - e.st) * 0.1; d.r(sx + Math.cos(a) * r, sy + Math.sin(a) * r * 0.6, 2, 2, i % 2 ? '#d8b0ff' : '#8a5ad8'); }
      }
      break;
    }
    case 'security': drawSecurity(g, e, x, y, pick); break;
    default: break;
  }
  // telegraph: blinking "!" over enemies about to attack
  if (e.warn > 0 && e.warn % 6 < 4) drawText(g, '!', x + e.w / 2, y - 9, '#ffe040', { align: 'center', outline: '#3a0a14' });
}

/**
 * The Gatekeeper's club (user report 2026-12-19: "gatekeeper attacks don't show a weapon being swung"). Drawn live so
 * it can move: held down at its side while it walks; hauled up behind its head in the wind-up, trembling at the top;
 * swung over the shield and slammed down in front in the strike, with a white arc over the strike's reach; left in the
 * ground while it recovers or is stunned (its open moments). The angle is from straight up, toward the way it faces.
 */
function drawKeeperClub(g, e, x, y, stun) {
  const d = painter(g), face = e.face || 1;
  const px = x + e.w / 2 - face, py = y + 5; // the shoulder
  let a, arc = 0;
  const ease = (t) => 1 - (1 - t) * (1 - t);
  if (e.state === 'raise' && !stun) {
    const len = Math.max(1, e.raiseLen || 34), p = clamp(1 - e.st / len, 0, 1);
    a = 2.6 - 3.5 * ease(Math.min(1, p * 1.4)); // up from the side to behind the head
    if (p > 0.72) a += Math.sin(G.t * 1.7) * 0.06; // trembling, about to come down
  } else if (e.state === 'strike' && !stun) {
    const k = clamp((e.strikeT || 0) / 3, 0, 1); // the swing takes 3 frames, then the club lies where it hit
    a = -0.9 + 2.95 * k; arc = 1 - clamp(((e.strikeT || 0) - 3) / 6, 0, 1);
  } else if (e.state === 'recover' || stun) a = 2.05; // in the ground in front
  else a = 2.75 + Math.sin(e.t * 0.08) * 0.05; // at its side
  const dx = Math.sin(a) * face, dy = -Math.cos(a);
  if (arc > 0) {
    // the swing's arc, over the strike's reach
    g.globalAlpha = 0.75 * arc;
    for (let s = -0.9; s <= Math.min(a, 2.05); s += 0.08) {
      const ax = px + Math.sin(s) * face * 19, ay = py - Math.cos(s) * 19;
      d.r(Math.round(ax), Math.round(ay), 2, 2, s > a - 0.5 ? '#ffffff' : '#c8d8ff');
    }
    g.globalAlpha = 1;
  }
  for (let r = 2; r <= 11; r++) d.r(Math.round(px + dx * r), Math.round(py + dy * r), 2, 2, '#6a4422'); // the handle
  const hx = Math.round(px + dx * 14), hy = Math.round(py + dy * 14);
  d.r(hx - 3, hy - 3, 7, 7, '#140c1c'); d.r(hx - 2, hy - 2, 5, 5, '#8a8a9a'); d.r(hx - 2, hy - 2, 5, 1, '#c8c8d8'); // the iron head
  d.p(hx - 3, hy, '#c8c8d8'); d.p(hx + 3, hy, '#c8c8d8'); d.p(hx, hy - 3, '#c8c8d8'); d.p(hx, hy + 3, '#c8c8d8'); // studs
}

/**
 * Stunned (the knight's charge): three stars circling over its head. Drawn after the health bar and above it, a dark
 * edge round each, so the bar doesn't hide them (user report 2026-12-19: "the health bar of enemies covers up the
 * swirling stun stars").
 */
/** The wizard's setup on a foe: frozen solid, a pillar of ice round it (glints too: spellStateFx), blinking in its last half
 *  second. An elite can't be held still (stunEnemy), so it carries the mark, as a boss does. */
function drawSpellState(g, e, ox, oy) {
  if (e.dead || !frozenSolid(e) || (e.frozenUntil - G.t < 30 && G.t % 6 < 3)) return;
  if (standsFirm(e)) drawFrostMark(g, e, e.x + e.w + 5, e.y + 2, ox, oy); else drawFrozen(g, e, ox, oy);
}
/** The frost mark (user request 2026-12-22, of bosses: "make sure the mark appears visually too"): a snowflake, white and
 *  pulsing in a blue glow (what the lightning shatters), centred on (wx, wy) in the world; a boss carries it over its head,
 *  a frozen elite beside its head. It blinks in its last half second. */
function drawFrostMark(g, o, wx, wy, ox, oy) {
  if (!frozenSolid(o) || (o.frozenUntil - G.t < 30 && G.t % 6 < 3)) return;
  const cx = Math.round(wx - ox), cy = Math.round(wy - oy), r = 4;
  const flake = (dx, dy, col) => {
    g.fillStyle = col; g.fillRect(cx - r + dx, cy + dy, 2 * r + 1, 1); g.fillRect(cx + dx, cy - r + dy, 1, 2 * r + 1);
    for (let i = 1; i < r; i++) for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.fillRect(cx + sx * i + dx, cy + sy * i + dy, 1, 1);
  };
  { g.globalAlpha = 0.3 + 0.2 * Math.sin(G.t * 0.3); g.fillStyle = '#7ac8ff'; for (let i = -r - 2; i <= r + 2; i++) { const w = r + 2 - Math.abs(i); g.fillRect(cx - w, cy + i, 2 * w + 1, 1); } g.globalAlpha = 1; }
  flake(1, 1, '#1a3a6a'); // (a dark shadow, so it reads on any sky)
  flake(0, 0, '#ffffff');
  { g.fillStyle = '#7ac8ff'; for (const [dx, dy] of [[-r, -1], [-r, 1], [r, -1], [r, 1], [-1, -r], [1, -r], [-1, r], [1, r]]) g.fillRect(cx + dx, cy + dy, 1, 1); }
}
/** The ranger's arrows stuck in a foe (quillHit): a shaft out of the side it came from, red fletching at the end. */
function drawQuills(g, e, ox, oy) {
  if (e.dead || e.dying || e.alive === false || (e.alpha ?? 1) < 0.5 || !e.quills || !e.quills.length) return;
  const jolt = G.hitstop > 0 && e.shookAt === G.stopAt && e.shookLen ? (G.hitstop % 2 ? 1 : -1) * Math.ceil((2 * G.hitstop) / e.shookLen) : 0;
  for (const q of e.quills) {
    const sx = Math.round(e.x - ox) + q.dx + jolt, sy = Math.round(e.y - oy) + q.dy;
    if (q.vert) { // (an arrow shot up sticks out below, one shot down out of the top)
      g.fillStyle = '#c8a060'; g.fillRect(sx, q.dir > 0 ? sy - 5 : sy + 1, 1, 5);
      g.fillStyle = '#e04040'; g.fillRect(sx - 1, q.dir > 0 ? sy - 6 : sy + 6, 3, 1);
    } else {
      g.fillStyle = '#c8a060'; g.fillRect(q.dir > 0 ? sx - 5 : sx + 1, sy, 5, 1);
      g.fillStyle = '#e04040'; g.fillRect(q.dir > 0 ? sx - 6 : sx + 6, sy - 1, 1, 3);
    }
  }
}
function drawStunStars(g, e, ox, oy) {
  if (e.dead || !(e.stunT > 0) || frozenSolid(e)) return; // (frozen solid by the wizard: the ice block shows it)
  const d = painter(g), cx = Math.round(e.x + e.w / 2 - ox), cy = Math.round(e.y - oy) - 14;
  if (cx < -20 || cx > W + 20) return;
  const stars = [];
  for (let i = 0; i < 3; i++) {
    const a = G.t * 0.18 + (i * Math.PI * 2) / 3;
    stars.push({ x: Math.round(cx + Math.cos(a) * 9), y: Math.round(cy + Math.sin(a) * 3), front: Math.sin(a) > 0 });
  }
  stars.sort((p, q) => p.front - q.front); // the near ones over the far ones
  for (const s of stars) {
    const c = s.front ? '#fff060' : '#d8b830';
    d.r(s.x - 3, s.y - 1, 7, 3, '#140c1c'); d.r(s.x - 1, s.y - 3, 3, 7, '#140c1c'); // a dark edge
    d.r(s.x - 2, s.y, 5, 1, c); d.r(s.x, s.y - 2, 1, 5, c); d.r(s.x - 1, s.y - 1, 3, 3, c); d.p(s.x, s.y, '#ffffff');
  }
}
