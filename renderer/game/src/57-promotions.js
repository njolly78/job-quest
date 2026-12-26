/* ==========================================================================
 * 57-promotions.js — the hero's rank, 0 to 5 (GAME-PLAN.md, "Promotions"; user, 2026-12-24: "Promotions should make the
 * combos look and feel more dangerous. We can add more color, make things move faster, create bigger impacts", "1st boss
 * could pick up charge attacks, then extending combos?"). To try out, not in the campaign yet: G.rank is set only by the
 * dev harness (keys 3 and 4). Unset, everything is as rank 1: the charge attack, and the looks and timings from before.
 *   0  no charge attack, plain gray steel          3  Ground Breaker: the chop cracks the floor ahead
 *   1  the charge attack (every class)             4  the charged stab reaches further and sends foes flying; X held
 *                                                     through the rush goes straight into it
 *   2  the knight's fourth press, Shield Rush;     5  the crack runs both ways and twice as far; blue fire on the blade
 *      the rogue's Shadowstep (57-gear.js had it)
 * ======================================================================== */

const RANK_NAMES = ['NOT HIRED YET', 'APPLICANT', 'CANDIDATE', 'SHORTLISTED', 'FINALIST', 'PREFERRED CANDIDATE'];
const RANK_MOVES = {
  knight: ['X X X', 'HOLD X: STAB', 'X X X X: RUSH', 'CHOP CRACKS FLOOR', 'STAB LAUNCHES', 'CRACK BOTH WAYS'],
  rogue: ['X X X', 'HOLD X: DAGGER', 'C: GO TO DAGGER', '', '', ''],
};
function heroRank() { return G.rank == null ? 1 : G.rank; }
function knightRank(h) { return h.cls === 'knight' ? heroRank() : 1; }
/** The dev harness's keys. n: 0 to 5, or null for the game as it is. */
function setRank(n) {
  G.rank = n == null ? null : clamp(Math.round(n), 0, 5);
  const h = G.hero;
  if (!h || G.rank == null) return G.rank;
  cancelCharge(h); h.combo = 0; h.comboT = 0;
  floatText(h.x + h.w / 2, h.y - 14, RANK_NAMES[G.rank], '#bfe8ff', true);
  return G.rank;
}
function rankLine() { const c = G.hero ? G.hero.cls : 'knight', m = (RANK_MOVES[c] || [])[heroRank()]; return heroRank() + ' ' + RANK_NAMES[heroRank()] + (m ? ', ' + m : ''); }

/* ---- the knight's string by rank: frames until the next press. The time comes out of the recoveries, never a wind-up (the
 * slash cuts on frame 5, the chop on 8). From rank 2 the string's long recovery is the rush's, so the chop's is shorter. */
const RANK_SWINGS = { slash: [18, 18, 18, 17, 17, 16], slash2: [14, 14, 14, 14, 13, 12], chop: [30, 30, 20, 20, 19, 18], rush: [0, 0, 36, 34, 32, 30] };
const RANK_CHOP_WEIGHT = [0, 0, 0, 1, 1, 2]; // (frames on top of the chop's pause, HIT_TIERS)
function knightSwing(h, n) {
  const s = KNIGHT_COMBO[n - 1], cd = RANK_SWINGS[s.kind][knightRank(h)];
  return { kind: s.kind, cd, len: s.kind === 'slash' ? cd : s.kind === 'chop' && knightRank(h) > 2 ? Math.max(20, 28 - knightRank(h)) : Math.min(s.len, s.kind === 'chop' ? 26 : cd) };
}
function rankWeight(h) { return h.atkKind === 'chop' ? RANK_CHOP_WEIGHT[knightRank(h)] : h.atkKind === 'cstab' && knightRank(h) >= 4 ? 2 : 0; }

/* ---- Shield Rush, the fourth press: RUSH_LEN frames at RUSH_SPEED (about 3 tiles) behind the shield. Small foes are carried
 * along on it and stunned at the end; a boss, an elite or a Gatekeeper stops it, and so do a wall and an edge. A jump gets
 * out of it (DESIGN-RULES 4.5). Rank 4: X still held as it ends goes straight into the charged stab. */
const RUSH_LEN = 14, RUSH_SPEED = 3.6, RUSH_SETTLE = 9, RUSH_DMG = 2, RUSH_HOLD = 4, RUSH_STAB_CD = 32;
function startRush(h) {
  h.atkKind = 'rush'; h.atkT = h.atkLen = RUSH_LEN + RUSH_SETTLE; h.atkCd = RANK_SWINGS.rush[knightRank(h)]; h.comboT = h.atkCd;
  h.rushT = RUSH_LEN; h.carry = [];
  Sound.sfx('dash'); puff(h.x + h.w / 2 - h.face * 6, h.y + h.h, 7, '#e8e0d0', 2, 0.4);
}
const rushCarries = (e) => !e.dead && !e.elite && !e.dummy && e.type !== 'keeper' && e.type !== 'security';
/** One frame of the rush, in place of the hero's own movement; false once it is over. */
function rushStep(h, inp, ctrl) {
  if (h.atkKind !== 'rush' || h.atkT === 0 || !(h.rushT > 0)) return false;
  if (!ctrl || inp.pressed.jump || !h.onGround) { endRush(h, 'out', inp); return false; }
  h.rushT--; h.blocking = true; h.duck = false; h.slipT = Math.max(h.slipT, 2);
  h.vx = RUSH_SPEED * h.face; h.vy = 0;
  if (h.animT % 3 === 0) G.particles.push({ x: h.x + h.w / 2, y: h.y + 8, vx: 0, vy: 0, life: 10, max: 10, ghost: { cls: h.cls, pose: 'krush', face: h.face }, gx: h.x, gy: h.y });
  if (h.animT % 2 === 0) puff(h.x + h.w / 2 - h.face * 5, h.y + h.h, 1, '#e8e0d0', 1.2, 0.3);
  const box = { x: h.face > 0 ? h.x + h.w - 2 : h.x - 10, y: h.y + 1, w: 12, h: h.h - 2 };
  smashBreakables(box, h.face);
  const had = new Set(h.hitIds), met = hittables().filter((t) => !had.has(t.ref) && rectsOverlap(box, t.box));
  let stop = false;
  meleeHit(box, RUSH_DMG, 4, true);
  for (const t of met) {
    if (!h.hitIds.has(t.ref)) continue;
    if (!t.enemy) stop = stop || !!(G.fight && G.fight.boss); // (a boss; a crate or a pot doesn't stop him)
    else if (rushCarries(t.enemy)) h.carry.push(t.enemy);
    else if (!t.enemy.dead) stop = true;
  }
  const foot = h.y + h.h + 2, lead = (h.face > 0 ? h.x + h.w : h.x) + h.vx;
  if (tileAtPx(lead, foot) === 0 && !activeMovers().some((m) => !m.sunk && lead > m.x && lead < m.x + m.w && Math.abs(m.y - h.y - h.h) < 3)) stop = true;
  else if (moveX(h, h.vx)) stop = true;
  moveY(h, 0.01, true);
  h.carry = h.carry.filter(rushCarries);
  h.carry.forEach((e, i) => {
    const at = h.face > 0 ? h.x + h.w + RUSH_HOLD + i * 6 : h.x - RUSH_HOLD - e.w - i * 6, dx = at - e.x;
    e.vx = 0; e.kvx = 0; e.shove = 0; stunEnemy(e, 6);
    if (dx * h.face > 0 && moveX(e, dx)) stop = true; // (against a wall: it is pinned there)
  });
  if (stop || h.rushT === 0) endRush(h, stop ? 'hit' : 'end', inp);
  return true;
}
function endRush(h, how, inp) {
  const carried = h.carry || [];
  h.rushT = 0; h.carry = [];
  if (how === 'out') { h.atkT = 0; h.atkCd = Math.min(h.atkCd, 12); return; }
  h.atkT = RUSH_SETTLE; h.vx = how === 'hit' ? -h.face * 0.8 : h.face * 0.5; h.slipT = Math.max(h.slipT, ROGUE_SLIP);
  shieldBurst(h, chargeStun(h));
  const x = h.x + h.w / 2 + h.face * 12, y = h.y + h.h / 2;
  G.particles.push({ ring: true, x, y, vx: 0, vy: 0, r: 4, vr: 2.4, life: 9, max: 9, c: '#ffffff' });
  if (knightRank(h) >= 3) sparks(x, y, 8, ['#ffe9a0', '#ffffff'], 2.4);
  shake(2.5); Sound.sfx('clink');
  if (knightRank(h) >= 4 && inp.held.attack) { cancelCharge(h); knightStab(h); h.atkCd = RUSH_STAB_CD; h.flashT = 6; return; } // (what it carried is still on the shield)
  for (const e of carried) if (!e.dead) { shoveFoe(e, h); stunEnemy(e, chargeStun(h)); }
}

/* ---- rank 4, the launch (user 2026-12-26: "rank 4 seems minimal compared to the other promotions"; it was only the held
 * fourth press, and a slime, a goblin, a bot, a mimic, an intern or a bat was dead before it came, 6 times in 6). Now every charged stab, out of
 * the rush or on its own, is a lance of light STAB_LANCE px long that does STAB_LAUNCH_DMG and sends small foes flying: what
 * they hit takes FLING_DMG and flies on too, slower, and a wall costs them CRASH_DMG. One the stab would have killed dies
 * where it lands instead (doomed); it can't hurt anybody on the way. Elites, Gatekeepers and bosses only take the hit. */
const STAB_LANCE = 34, STAB_LAUNCH_DMG = 4, FLING_V = 7, FLING_AIR = 0.965, FLING_SLIDE = 0.86, FLING_LEN = 55, FLING_DMG = 2, CRASH_DMG = 1;
function stabReach(h) { return knightRank(h) >= 4 ? STAB_LANCE : KNIGHT_STAB_BLADE; }
function stabDmg(h) { return knightRank(h) >= 4 ? STAB_LAUNCH_DMG : KNIGHT_STAB_DMG; }
const flies = (e) => rushCarries(e) && e.type !== 'warlock' && e.type !== 'spider';
function launching(h) { return h.atkKind === 'cstab' && h.atkT > 0 && knightRank(h) >= 4; }
/** The stab's hit (handleAttack), and what it launches. */
function stabHit(h, box) {
  const had = new Set(h.hitIds), hit = meleeHit(box, stabDmg(h), KNIGHT_STAB_KB, true);
  if (!hit || !launching(h)) return;
  for (const t of hittables()) if (t.enemy && h.hitIds.has(t.ref) && !had.has(t.ref) && flies(t.enemy)) fling(h, t.enemy, FLING_V, h.hitIds);
  const x = h.face > 0 ? box.x + box.w : box.x, y = box.y + 5;
  G.particles.push({ ring: true, x, y, vx: 0, vy: 0, r: 4, vr: 3.4, life: 8, max: 8, c: '#bfe8ff' });
  for (let i = -4; i <= 4; i++) G.particles.push({ x, y: y + i, vx: h.face * (5.5 - Math.abs(i) * 0.7), vy: i * 0.55, life: 11, max: 11, c: i % 2 ? '#ffffff' : '#6ab8ff', s: 2, g: 0 });
  shake(3); Sound.sfx('boom');
}
function fling(h, e, v, hit) {
  e.vx = 0; e.kvx = 0; e.shove = 0; if (WALKERS.has(e.type)) e.vy = -2.6;
  stunEnemy(e, 12); (h.flung = h.flung || []).push({ e, dir: h.face, v, t: 0, hit });
}
function flingStep(h) {
  if (!h.flung || !h.flung.length) return;
  for (const f of h.flung.slice()) {
    const e = f.e;
    if (e.dead) { f.over = true; continue; }
    f.t++; e.vx = 0; e.kvx = 0; e.shove = 0; stunEnemy(e, 12);
    const cy = e.y + e.h / 2, wall = moveX(e, f.dir * f.v);
    f.v *= e.onGround && f.t > 6 ? FLING_SLIDE : FLING_AIR;
    for (let i = 0; i < 3; i++) G.particles.push({ x: e.x + e.w / 2 - f.dir * i * 3, y: cy + (i - 1) * 4, vx: -f.dir * 0.4, vy: 0, life: 9, max: 9, c: ['#6ab8ff', '#ffffff', '#2f7ae0'][i], s: 2, g: 0 });
    for (const t of hittables()) {
      if (f.hit.has(t.ref) || t.ref === e.ref || !rectsOverlap(e, t.box)) continue;
      f.hit.add(t.ref);
      if (t.hit(heroDmg(FLING_DMG), f.dir, 2, true, { fling: !!t.enemy && flies(t.enemy) }) === false) continue;
      sparks(t.box.x + t.box.w / 2, cy, 9, ['#ffffff', '#bfe8ff'], 2.4); shake(2.5); hitstop(4); Sound.sfx('punch');
      if (t.enemy && flies(t.enemy)) fling(h, t.enemy, Math.max(4, f.v * 0.85), f.hit);
      f.v *= 0.75;
    }
    if (wall) {
      f.over = true; shake(4); hitstop(4); Sound.sfx('boom');
      G.particles.push({ ring: true, x: f.dir > 0 ? e.x + e.w : e.x, y: cy, vx: 0, vy: 0, r: 3, vr: 3, life: 9, max: 9, c: '#ffffff' });
      puff(f.dir > 0 ? e.x + e.w : e.x, cy, 12, '#d8d0c4', 2.6, 0.8);
      if (!e.doomed) enemyHit(e, heroDmg(CRASH_DMG), -f.dir, 2, true, {});
    } else if (f.t >= FLING_LEN || (f.t > 8 && f.v < 1.2)) f.over = true;
    if (f.over && e.doomed && !e.dead) foeDies(e);
  }
  h.flung = h.flung.filter((f) => !f.over);
}

/* ---- Ground Breaker: where the chop's blade meets the floor a crack runs on along it, CRACK_TILES by rank, and stops at a
 * wall or an edge. 1 damage to what stands on it, once, and not to what the chop itself hits; small foes hop. */
const CRACK_TILES = [0, 0, 0, 3, 3, 6], CRACK_STEP = 6, CRACK_DMG = 1, CRACK_LIFE = 100;
function groundBreak(h, x) {
  const n = CRACK_TILES[knightRank(h)];
  if (!n || !h.onGround || h.onMover) return;
  h.cracks = (h.cracks || []).filter((k) => k.t < CRACK_LIFE);
  for (const dir of knightRank(h) >= 5 ? [h.face, -h.face] : [h.face]) h.cracks.push({ x, y: h.y + h.h, dir, left: n * TILE, hit: h.hitIds, t: 0, pts: [x] });
  sparks(x, h.y + h.h - 3, 8, ['#ffe9a0', '#ffffff'], 2.4); Sound.sfx('stoneCast');
}
function crackStep(h) {
  if (!h.cracks || !h.cracks.length) return;
  for (const k of h.cracks) {
    k.t++;
    if (k.left <= 0) continue;
    const x0 = k.x;
    for (let i = 0; i < CRACK_STEP && k.left > 0; i++) {
      const nx = k.x + k.dir;
      if (tileAtPx(nx, k.y + 2) === 0 || tileAtPx(nx, k.y - 3) === 1) { k.left = 0; break; }
      k.x = nx; k.left--;
    }
    k.pts.push(k.x);
    puff(k.x, k.y - 1, 2, '#c8d0e0', 1.4, 0.8);
    const box = { x: Math.min(x0, k.x) - 2, y: k.y - 13, w: Math.abs(k.x - x0) + 4, h: 13 };
    if (G.debugBoxes) G.debugBoxes.push({ x: box.x, y: box.y, w: box.w, h: box.h, t: G.t, kind: 'crack' });
    for (const t of hittables()) {
      if (k.hit.has(t.ref) || !rectsOverlap(box, t.box)) continue;
      k.hit.add(t.ref);
      if (t.hit(heroDmg(CRACK_DMG), k.dir, 2, false, {}) !== false && t.enemy && rushCarries(t.enemy) && WALKERS.has(t.enemy.type)) t.enemy.vy = -2.4;
    }
  }
  h.cracks = h.cracks.filter((k) => k.t < CRACK_LIFE);
}
/** The crack: slabs of floor tipped up at its head, a blue light in it while it is new, then a dark mark that closes. */
function drawCracks(g, h, cx, cy) {
  for (const k of h.cracks || []) {
    const y = Math.round(k.y - cy), old = k.t > 16, n = k.pts.length;
    for (let i = 1; i < n; i++) {
      if (k.t > CRACK_LIFE - 30 && (i * 7 + 3) % 30 > CRACK_LIFE - k.t) continue; // (it closes in pieces)
      const a = Math.round(Math.min(k.pts[i - 1], k.pts[i]) - cx), w = Math.max(1, Math.round(Math.abs(k.pts[i] - k.pts[i - 1]))), j = (i * 5) % 3;
      g.fillStyle = '#140c1c'; g.fillRect(a, y + (j ? 0 : 1), w, 2); g.fillRect(a + (w >> 1), y + 2, 1, 1 + j);
      if (!old) { g.fillStyle = k.t < 8 ? '#ffffff' : '#7ac8ff'; g.fillRect(a, y + (j ? 0 : 1), w, 1); }
      const age = k.t - i, up = age < 0 ? 0 : age < 4 ? 3 + j * 2 : age < 9 ? 2 + j : 0; // (each slab jumps as the crack passes it)
      for (let c = 0; c < 6 && up; c++) { // a shard, leaning the way the crack runs
        const hi = Math.round((up + 3) * (c < 4 ? (c + 1) / 4 : (6 - c) / 3)), px = k.dir > 0 ? a + c : a + 5 - c;
        g.fillStyle = '#140c1c'; g.fillRect(px, y - hi - 1, 1, hi + 1);
        if (c > 0 && c < 5 && hi > 1) { g.fillStyle = c < 3 ? '#c8d8ec' : '#7c86a0'; g.fillRect(px, y - hi, 1, hi); }
      }
    }
  }
}

/* ---- the look of the knight's swings by rank. Everything stays inside blue: red and amber are the foes' warnings
 * (DESIGN-RULES 2.6), and gold is only ever a spark. [body, edge as it fades, inner edge, middle] */
const RANK_TRAILS = [
  ['#a8aebc', '#8c92a2', '#666c7c', '#dcdfe6'], null, ['#a8dcff', '#6ab8ff', '#2f7ae0', '#ffffff'], ['#a8dcff', '#6ab8ff', '#2f7ae0', '#ffffff'],
  ['#98d4ff', '#4a9cf8', '#2464d0', '#ffffff'], ['#8ad8ff', '#3a90ff', '#1c50c8', '#ffffff'],
];
const RANK_THICK = [-3, 0, 1, 2, 3, 3], RANK_TAIL = [0.5, 0, -0.35, -0.35, -0.5, -0.5]; // (px of thickness; how much further back the crescent starts. Never further out: it is the hit area)
function rankTrail(h) { return RANK_TRAILS[knightRank(h)] || undefined; }
/** The charged stab from rank 2: a sheath of blue light round the blade, longer lines behind him, and at 5 fire along it. */
function stabLook(d, h, el, edge, y0) {
  const r = knightRank(h), P = rankTrail(h);
  if (r < 2 || el > 9) return;
  const fade = el > 7, len = KNIGHT_STAB_BLADE - 1, thick = fade ? 1 : [0, 0, 2, 3, 6, 6][r];
  for (let i = len - 5; r >= 4 && i < STAB_LANCE; i++) { // (rank 4: the light runs on past the steel, to the end of its hit area)
    const u = (STAB_LANCE - i) / (STAB_LANCE - len + 5), w = Math.round((fade ? 1 : 4) * u), px = edge + h.face * i;
    d.r(px, y0 - w, 1, w * 2 + 1, P[fade ? 2 : 1]); if (!fade) d.r(px, y0 - (w >> 1), 1, (w >> 1) * 2 + 1, '#ffffff');
  }
  for (let i = 1; i < len; i++) { // (a lance: thick at the hand, closing on the blade's point)
    const px = edge + h.face * i, w = Math.round(thick * Math.pow(1 - i / len, 0.6));
    for (let k = 0; k < w; k++) { const c = fade || k === w - 1 ? P[2] : k === 0 ? P[0] : P[1]; d.p(px, y0 - 3 - k, c); d.p(px, y0 + 3 + k, c); }
  }
  for (let i = 0; i < (r >= 4 ? 4 : 2); i++) d.r(edge - h.face * (24 + i * 3) - 5, y0 - 7 + i * 5, 11, 1, P[i % 2 ? 2 : 1]);
  if (r >= 5) for (let i = 0; i < 5; i++) blueFlame(d, edge + h.face * (3 + i * 4), y0 - 3 - Math.round(thick * Math.pow(1 - (3 + i * 4) / len, 0.6)), i, fade);
}
/** One lick of blue fire, its foot at x, y: wide and light at the foot, a dark tip. */
function blueFlame(d, x, y, i, faint) {
  const tall = (faint ? 2 : 4) + ((i * 7 + (G.t >> 1) * 3) % 4);
  for (let k = 0; k < tall; k++) { const u = k / tall, w = u < 0.4 ? 3 : u < 0.75 ? 2 : 1; d.r(x - (w >> 1), y - k, w, 1, u < 0.3 && !faint ? '#e8f8ff' : u < 0.65 ? '#7ad4ff' : '#2f7ae8'); }
}
/** One of his crescents, on frames from to to of the swing and fading after fadeAt. trail and d: drawHero's. */
function knightTrail(trail, d, h, el, from, to, fadeAt, cx, cy, rx, ry, a0, a1, thick) {
  const r = knightRank(h), start = a0 + RANK_TAIL[r] * Math.sign(a1 - a0);
  if (r >= 4 && el >= from && el <= to + 2) trail(cx, cy, rx - 2, ry - 2, a0 + (a1 - a0) * (el > to ? 0.45 : 0.15), a1, h.face, (el > to ? thick - 2 : thick + 3) * 2, true, ['', '#2f6ad8', '#1c3f98']); // (its afterimage: a dark band inside it, which goes last)
  if (el < from || el > to) return;
  trail(cx, cy, rx, ry, start, a1, h.face, Math.max(2, thick + RANK_THICK[r]), el > fadeAt, rankTrail(h));
  if (r < 5) return;
  for (let i = 0; i < 7; i++) { // blue fire off its outer edge, licking up
    const a = start + (a1 - start) * (0.35 + i * 0.1);
    blueFlame(d, Math.round(cx + Math.cos(a) * rx * h.face), Math.round(cy + Math.sin(a) * ry), i, el > fadeAt);
  }
}
