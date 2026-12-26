/* ==========================================================================
 * 55-bosses.js — interview bosses (escalating roster) + the Ghosting Ghost
 * hunt mini-boss. Each boss: state machine, hit boxes, contact boxes, draw.
 * ======================================================================== */

function makeBoss(id, arena, round) {
  const b = { id, arena, round: round || 1, t: 0, st: 0, state: 'intro', flash: 0, face: -1, dead: false, dying: 0, intro: 100, alpha: 1, ref: {} };
  const ax0 = arena.ax0, ax1 = arena.ax1, fy = arena.floorY;
  switch (id) {
    case 'imp': Object.assign(b, { w: 14, h: 18, hp: 14, x: ax1 - 50, y: fy - 22 }); break;
    case 'hydra': {
      Object.assign(b, { w: 44, h: 36, x: ax1 - 52, y: fy - 36 });
      // the low head rests within reach of a swing from the ground (was fy - 30: only the knight's tall slash reached it)
      const bx = b.x + 10, rests = [[bx - 46, fy - 25], [bx - 58, fy - 62], [bx - 34, fy - 94]];
      b.heads = rests.map(([rx, ry], i) => ({ i, hp: 5, maxHp: 5, alive: true, rx, ry, x: rx, y: ry, state: 'idle', st: 0, open: false, flash: 0, ref: {}, w: 18, h: 14 }));
      b.cd = foeT(60);
      break;
    }
    case 'golem': Object.assign(b, { w: 40, h: 44, hp: 12, x: ax1 - 64, y: fy - 44, vy: 0, pounds: 0 }); break;
    case 'dragon': Object.assign(b, { w: 44, h: 28, hp: 18, x: ax1 - 80, y: fy - 120, cycle: 0 }); break;
    case 'lich': Object.assign(b, { w: 22, h: 36, hp: 20 + Math.max(0, (round || 5) - 5) * 5, x: (ax0 + ax1) / 2, y: fy - 90, cycle: 0 }); break;
    case 'ghost': Object.assign(b, { w: 24, h: 24, hp: GHOST_HP, x: arena.spotX - 12, y: arena.spotY - 12, state: 'hidden', alpha: 0, intro: 0, guarded: false }); break;
    case 'printer': Object.assign(b, { w: PRINTER_W, h: PRINTER_H, hp: PRINTER_HP, x: arena.spotX - PRINTER_W / 2, y: fy - PRINTER_H, state: 'sleep', intro: 0, tugs: arena.met ? 2 : 0, turn: 0, queue: [], ext: 0, phase: '', hold: 0, stuck: 0 }); break; // (59-printer.js)
    default: break;
  }
  // health grows 10% a level like the other enemies (user request 2026-12-18)
  const sc = hpScale(G.level ? G.level.seq : 0);
  if (b.heads) { for (const hd of b.heads) { hd.hp = hd.maxHp = Math.round(hd.maxHp * sc); } b.hp = b.heads.reduce((s, hd) => s + hd.hp, 0); }
  else b.hp = Math.round(b.hp * sc);
  b.maxHp = b.heads ? b.heads.reduce((s, hd) => s + hd.maxHp, 0) : b.hp;
  return b;
}

// the hunt's ghost: its health, and how long it chases each visit, frames; it flickers for the last GHOST_WARN of them
// It was too hard on its first day on the clock (user 2026-12-23: "ghosting ghost boss is tough. Even i'm struggling with
// it"): it now shoots twice, not three times, then hangs spent for GHOST_SPENT frames at chest height, where every class
// reaches it, and it hurts to touch only while it chases
const GHOST_HP = 16, GHOST_CHASE = 110, GHOST_SPENT = 80;
// every state change is a new move: the shots and contact of one move take at most one heart (hurtHero opts.move)
function bossSet(b, state, st) { b.state = state; b.st = st || 0; b.moveN = (b.moveN || 0) + 1; }
function bossMoveKey(b) { return 'b' + b.id + ':' + (b.moveN || 0); }

function bossTakeDamage(b, dmg, info) {
  b.hp = Math.max(0, b.hp - dmg);
  b.flash = 8;
  Sound.sfx('bossHit'); shake(2);
  if (info && info.burst) floatText(b.x + b.w / 2, b.y - 16, dmg, '#ffb830', true); // (the ranger's arrows bursting: quillHit)
  else floatText(b.x + b.w / 2, b.y - 4, dmg, '#fff0a0', true);
  if (b.hp <= 0) startBossDeath(b);
}

function startBossDeath(b) {
  if (b.dying || b.dead) return;
  b.dying = 100; b.state = 'dying';
  Sound.sfx('bossDie'); shake(8); hitstop(10);
  // clear hostile projectiles
  for (const p of G.projectiles) if (!p.friendly) p.dead = true;
}

/** List of hit boxes the hero can damage for this boss. */
function bossHittables(b) {
  if (b.dead || b.dying || b.state === 'hidden' || (b.id === 'printer' && (printerAsleep(b) || b.state === 'wake'))) return [];
  if (b.state === 'intro') return [{ ref: b.ref, box: b, hit: () => { sparks(b.x + b.w / 2, b.y + b.h / 2, 3, ['#ffffff']); return true; } }];
  if (b.id === 'hydra') {
    return b.heads.filter((hd) => hd.alive).map((hd) => ({
      ref: hd.ref, boss: b, part: hd, box: { x: hd.x, y: hd.y, w: hd.w, h: hd.h },
      hit: (dmg, dir, kb, heavy, info) => {
        hd.hp = Math.max(0, hd.hp - dmg); hd.flash = 8; b.flash = 4;
        b.hp = b.heads.reduce((s, x) => s + x.hp, 0);
        Sound.sfx('bossHit'); shake(2); floatText(hd.x + 9, hd.y - (info && info.burst ? 16 : 4), dmg, info && info.burst ? '#ffb830' : '#fff0a0', true);
        if (hd.hp <= 0) {
          hd.alive = false; hd.state = 'dead'; sparks(hd.x + 9, hd.y + 7, 14, ['#ffffff', '#3aa86a', '#fff0a0'], 2.5);
          Sound.sfx('kill'); hitstop(6); shake(4);
          if (b.heads.every((x) => !x.alive)) startBossDeath(b);
        }
        return true;
      },
    }));
  }
  if (b.id === 'ghost' && (b.alpha < 0.6 || b.state === 'fade' || b.state === 'gone' || b.guarded)) return [];
  return [{
    ref: b.ref, boss: b, box: b,
    hit: (dmg, dir, kb, heavy, info) => {
      if (b.id === 'golem' && b.state !== 'stun') return armorCue(b, b, dir, info); // (54-armor.js)
      if (b.id === 'ghost') {
        // (every hit used to count 1 and send it away, so the ranger won in 8 s and the knight in 15; it goes by its clock
        // now, and damage counts: updateBoss's ghost)
        bossTakeDamage(b, dmg, info);
        sparks(b.x + b.w / 2, b.y + b.h / 2, 6, ['#ffffff', '#c4c4ec', '#3a8af0']);
        if (b.hp <= 0) floatText(b.x + b.w / 2, b.y - 14, 'GHOSTED NO MORE!', '#e0e0ff', true);
        return true;
      }
      if (b.id === 'imp' && b.alpha < 0.5) return false;
      if (b.id === 'printer') return hitPrinter(b, dmg, dir, info);
      bossTakeDamage(b, dmg, info);
      return true;
    },
  }];
}

/** Boxes that hurt the hero on contact. */
function bossContacts(b) {
  if (b.dead || b.dying || b.state === 'intro' || b.state === 'hidden') return [];
  switch (b.id) {
    // each head's bite (wind, lunge, hold, pull back) is one move: one heart at most (user report 2026-12-18)
    case 'hydra': return [{ x: b.x + 6, y: b.y + 8, w: b.w - 8, h: b.h - 8 }].concat(b.heads.filter((hd) => hd.alive).map((hd) => ({ x: hd.x + 2, y: hd.y + 2, w: hd.w - 4, h: hd.h - 4, move: hd.state !== 'idle' ? hd.move : null })));
    case 'golem': return b.state === 'stun' ? [] : [{ x: b.x + 4, y: b.y + 6, w: b.w - 8, h: b.h - 6 }];
    case 'printer': return []; // (only what it throws hurts, never the machine)
    case 'ghost': return b.state === 'chase' ? [{ x: b.x + 3, y: b.y + 3, w: b.w - 6, h: b.h - 6 }] : [];
    case 'imp': return b.alpha > 0.5 ? [{ x: b.x + 1, y: b.y + 2, w: b.w - 2, h: b.h - 2 }] : [];
    default: return [{ x: b.x + 4, y: b.y + 4, w: b.w - 8, h: b.h - 8 }];
  }
}

function updateBoss(b) {
  if (b.dead) return;
  b.t++;
  if (b.flash > 0) b.flash--;
  dropQuills(b); if (b.heads) b.heads.forEach(dropQuills);
  const h = G.hero, A = b.arena;
  const hx = h.x + h.w / 2, hy = h.y + h.h / 2;
  const bx = b.x + b.w / 2, by = b.y + b.h / 2;

  if (b.dying) {
    b.dying--;
    if (b.dying % 7 === 0) { sparks(b.x + Math.random() * b.w, b.y + Math.random() * b.h, 10, ['#ffffff', '#fff0a0', '#ff8a3a'], 3); Sound.sfx('hit'); shake(4); }
    if (b.id === 'ghost') b.alpha = b.dying / 100;
    if (b.dying === 0) { b.dead = true; b.deadAt = G.t; sparks(bx, by, 40, ['#ffffff', '#fff0a0', '#ffc040', '#ff6a3a'], 4); onBossDefeated(b); }
    return;
  }
  if (b.state === 'intro') {
    if (--b.intro <= 0) bossSet(b, b.id === 'hydra' ? 'fight' : b.id === 'golem' ? 'walk' : b.id === 'dragon' ? 'fly' : b.id === 'lich' ? 'ring' : 'idle', b.id === 'lich' ? 0 : 40); // the lich's ring fires at st 30, so it starts from 0
    b.face = hx > bx ? 1 : -1;
    if (b.id === 'hydra') updateHydraHeads(b, false);
    if (b.id === 'dragon') { b.x = lerp(b.x, A.ax1 - 90, 0.03); b.y = A.floorY - 110 + Math.sin(b.t * 0.05) * 6; }
    return;
  }

  switch (b.id) {
    case 'imp': {
      if (b.state === 'idle' && !b.begun) { b.begun = true; b.st = -60; } // (a second more before his first move: DESIGN-RULES 5.7)
      b.st++;
      if (b.state === 'idle') {
        b.face = hx > bx ? 1 : -1;
        b.y = A.floorY - b.h - 4 + Math.sin(b.t * 0.15) * 3;
        if (b.st > foeT(36)) { const r = Math.random(); bossSet(b, r < 0.36 ? 'dashWind' : r < 0.7 ? 'tpOut' : 'fanWind'); }
      } else if (b.state === 'dashWind') {
        b.face = hx > bx ? 1 : -1;
        b.x += Math.sin(b.t) * 0.8;
        if (b.st > foeT(24)) { bossSet(b, 'dash'); b.vx = 4.2 * FOE_SLOW * b.face; Sound.sfx('dash'); }
      } else if (b.state === 'dash') {
        b.x += b.vx;
        if (b.t % 2 === 0) G.particles.push({ x: bx, y: by, vx: 0, vy: 0, life: 12, max: 12, c: '#ff6a5a', s: 3, g: 0 });
        if (b.x < A.ax0 + 4 || b.x + b.w > A.ax1 - 4) { b.x = clamp(b.x, A.ax0 + 4, A.ax1 - 4 - b.w); bossSet(b, 'tired'); shake(2); }
      } else if (b.state === 'tpOut') {
        b.alpha = 1 - b.st / foeT(18);
        if (b.st >= foeT(18)) {
          const side = Math.random() < 0.5 ? -1 : 1;
          b.x = clamp(hx + side * (50 + Math.random() * 40) - b.w / 2, A.ax0 + 8, A.ax1 - 8 - b.w);
          b.y = Math.random() < 0.5 ? A.floorY - b.h - 4 : A.floorY - b.h - 56;
          bossSet(b, 'tpIn'); puff(b.x + b.w / 2, b.y + b.h / 2, 10, '#ff8a8a', 2, 1);
        }
      } else if (b.state === 'tpIn') {
        b.alpha = b.st / foeT(18); b.face = hx > bx ? 1 : -1;
        if (b.st >= foeT(18)) { b.alpha = 1; bossSet(b, 'ring'); }
      } else if (b.state === 'ring') {
        b.face = hx > bx ? 1 : -1;
        if (b.st % foeT(14) === 1 && b.st < foeT(40)) {
          const d = Math.hypot(hx - bx, hy - by) || 1;
          spawnProj({ friendly: false, kind: 'ring', x: bx, y: by - 4, vx: ((hx - bx) / d) * 2.2, vy: ((hy - by) / d) * 2.2, dmg: 1, life: 140, ghostly: true });
          Sound.sfx('ring');
        }
        if (b.st > foeT(48)) bossSet(b, 'tired');
      } else if (b.state === 'fanWind') {
        // Revision 2: a fan of 5 sparks (telegraph: the imp glows and sparks gather)
        b.face = hx > bx ? 1 : -1;
        if (b.st % 4 === 0) G.particles.push({ x: bx + (Math.random() - 0.5) * 24, y: by + (Math.random() - 0.5) * 24, vx: 0, vy: 0, life: 10, max: 10, c: '#ffd060', s: 2, g: 0, home: { x: bx, y: by } });
        if (b.st === foeT(30)) {
          const a0 = Math.atan2(hy - by, hx - bx), sp = 1.7 + Math.min(0.4, (b.round - 1) * 0.1);
          for (let i = -2; i <= 2; i++) spawnProj({ friendly: false, kind: 'spark', x: bx, y: by, vx: Math.cos(a0 + i * 0.3) * sp, vy: Math.sin(a0 + i * 0.3) * sp, dmg: 1, life: 160, ghostly: true });
          Sound.sfx('fireball');
        }
        if (b.st > foeT(44)) bossSet(b, 'tired');
      } else if (b.state === 'tired') {
        b.y = Math.min(A.floorY - b.h, b.y + 2);
        if (b.st > foeT(50)) bossSet(b, 'idle');
      }
      break;
    }
    case 'hydra': updateHydraHeads(b, true); break;
    case 'golem': {
      b.st++;
      b.vy = Math.min((b.vy || 0) + 0.25, 6);
      b.y += b.vy;
      if (b.y + b.h >= A.floorY) {
        const landing = b.vy > 2 && b.state === 'jump';
        b.y = A.floorY - b.h; b.vy = 0;
        if (landing) {
          bossSet(b, 'pound'); b.pounds++;
          Sound.sfx('shock'); shake(7); hitstop(3);
          for (const dir of [-1, 1]) spawnProj({ friendly: false, kind: 'shock', x: bx + dir * 24, y: A.floorY - 5, vx: 2.4 * dir, vy: 0, dmg: 1, life: 200 });
          // Revision 2: the pound shakes rocks loose from the ceiling (marked on the floor first)
          const n = 2 + (b.round >= 4 ? 1 : 0), xs = [];
          for (let k = 0; k < 12 && xs.length < n; k++) {
            const rx = xs.length === 0 ? clamp(hx, A.ax0 + 16, A.ax1 - 16) : A.ax0 + 16 + Math.random() * (A.ax1 - A.ax0 - 32);
            if (xs.every((o) => Math.abs(o - rx) > 40)) xs.push(rx);
          }
          xs.forEach((rx, k) => spawnProj({ friendly: false, kind: 'rock', x: rx, y: A.floorY - 150, vx: 0, vy: 0, grav: 0.22, dmg: 1, life: 260, warn: foeT(46 + k * 12), markY: A.floorY }));
          puff(bx, A.floorY, 16, '#c8b8a0', 4, 2);
        }
      }
      if (b.state === 'walk') {
        b.face = hx > bx ? 1 : -1;
        b.x = clamp(b.x + 0.35 * b.face, A.ax0 + 2, A.ax1 - b.w - 2);
        if (b.t % 30 === 0) shake(1);
        if (b.st > foeT(100)) bossSet(b, 'raise');
      } else if (b.state === 'raise') {
        b.x += Math.sin(b.t * 1.3) * 0.5;
        if (b.st > foeT(40)) { bossSet(b, 'jump'); b.vy = -4.2; }
      } else if (b.state === 'pound') {
        if (b.st > foeT(34)) { if (b.pounds >= 3) { bossSet(b, 'stun'); b.pounds = 0; floatText(bx, b.y - 10, 'STUNNED!', '#ff8aa0', true); } else bossSet(b, 'raise'); }
      } else if (b.state === 'stun') {
        if (b.t % 10 === 0) G.particles.push({ x: bx + Math.cos(b.t * 0.2) * 12, y: b.y - 4, vx: 0, vy: -0.2, life: 16, max: 16, c: '#fff0a0', s: 2, g: 0 });
        if (b.st > foeT(210)) bossSet(b, 'walk');
      }
      break;
    }
    case 'dragon': {
      b.st++;
      const cx = (A.ax0 + A.ax1) / 2;
      if (b.state === 'fly') {
        const tx = cx + Math.sin(b.t * 0.018) * 100 - b.w / 2, ty = A.floorY - 112 + Math.sin(b.t * 0.036) * 14;
        b.x = lerp(b.x, tx, 0.05); b.y = lerp(b.y, ty, 0.05);
        b.face = hx > bx ? 1 : -1;
        if (b.st > foeT(110)) { b.cycle++; bossSet(b, ['land', 'volley', 'swoopWind', 'strafeUp'][b.cycle % 4]); }
      } else if (b.state === 'volley') {
        b.face = hx > bx ? 1 : -1;
        b.y += Math.sin(b.t * 0.1) * 0.3;
        if (b.st % foeT(24) === foeT(12) && b.st < foeT(80)) {
          const mx = b.face > 0 ? b.x + b.w : b.x, my = b.y + 8;
          spawnProj({ friendly: false, kind: 'dfire', x: mx, y: my, vx: clamp((hx - mx) / 55, -3, 3), vy: -1.6, grav: 0.1, dmg: 1, life: 160 });
          Sound.sfx('fireball');
        }
        if (b.st > foeT(90)) bossSet(b, 'fly');
      } else if (b.state === 'swoopWind') {
        b.face = hx > bx ? 1 : -1;
        b.y -= 0.4;
        if (b.st > foeT(30)) { bossSet(b, 'swoop'); b.vx = 3.2 * FOE_SLOW * b.face; Sound.sfx('roar'); }
      } else if (b.state === 'swoop') {
        b.x += b.vx;
        b.y = lerp(b.y, A.floorY - b.h - 10, foeLerp(0.08));
        if (b.x < A.ax0 - 10 || b.x + b.w > A.ax1 + 10) { b.x = clamp(b.x, A.ax0 - 10, A.ax1 + 10 - b.w); bossSet(b, 'fly'); }
      } else if (b.state === 'strafeUp') {
        // Revision 2: climb to the far side, then strafe across raining fireballs (shadows mark them)
        if (b.st === 1) { b.side = hx > cx ? -1 : 1; Sound.sfx('roar'); }
        b.x = lerp(b.x, b.side < 0 ? A.ax0 + 4 : A.ax1 - b.w - 4, 0.06); b.y = lerp(b.y, A.floorY - 134, 0.06);
        b.face = -b.side;
        if (b.st > foeT(50)) { bossSet(b, 'strafe'); b.vx = -b.side * 1.6 * FOE_SLOW; }
      } else if (b.state === 'strafe') {
        b.x += b.vx; b.y = A.floorY - 134 + Math.sin(b.t * 0.1) * 3;
        if (b.st % foeT(22) === foeT(6)) {
          spawnProj({ friendly: false, kind: 'dfire', x: bx, y: b.y + b.h, vx: 0, vy: 0.8, grav: 0.06, dmg: 1, life: 200, markY: A.floorY });
          Sound.sfx('fireball');
        }
        if ((b.vx > 0 && b.x + b.w >= A.ax1 - 4) || (b.vx < 0 && b.x <= A.ax0 + 4) || b.st > foeT(300)) bossSet(b, 'fly');
      } else if (b.state === 'land') {
        b.y = Math.min(A.floorY - b.h, b.y + 2.5);
        if (b.y >= A.floorY - b.h && b.st < foeT(200)) { if (b.st % 50 === 0) { Sound.sfx('roar'); shake(3); } }
        b.face = hx > bx ? 1 : -1;
        if (b.st > foeT(190)) bossSet(b, 'fly');
      }
      break;
    }
    case 'lich': {
      b.st++;
      const P = [A.ax0 + 30, (A.ax0 + A.ax1) / 2 - b.w / 2, A.ax1 - 30 - b.w];
      b.face = hx > bx ? 1 : -1;
      if (b.state === 'tpOut') {
        b.alpha = 1 - b.st / foeT(20);
        if (b.st >= foeT(20)) {
          let nx; do { nx = P[Math.floor(Math.random() * 3)]; } while (Math.abs(nx - b.x) < 10);
          b.x = nx; b.y = A.floorY - (Math.random() < 0.5 ? 92 : 64);
          bossSet(b, 'tpIn');
        }
      } else if (b.state === 'tpIn') {
        b.alpha = b.st / foeT(20);
        if (b.st >= foeT(20)) { b.alpha = 1; b.cycle++; bossSet(b, ['ring', 'bolts', 'spiral', 'summon', 'low'][b.cycle % 5]); }
      } else if (b.state === 'ring') {
        b.y += Math.sin(b.t * 0.08) * 0.3;
        if (b.st === foeT(30)) {
          const n = 10 + Math.min(4, Math.max(0, b.round - 5)), gap = Math.floor(Math.random() * n);
          for (let i = 0; i < n; i++) {
            if (i === gap || i === (gap + 1) % n) continue;
            const a = (i / n) * Math.PI * 2;
            spawnProj({ friendly: false, kind: 'orb', x: bx, y: by, vx: Math.cos(a) * 1.3, vy: Math.sin(a) * 1.3, dmg: 1, life: 220, ghostly: true });
          }
          Sound.sfx('summon');
        }
        if (b.st > foeT(90)) bossSet(b, 'tpOut');
      } else if (b.state === 'spiral') {
        // Revision 2: a rotating ring of orbs that expands outward (one slot is always open)
        b.y += Math.sin(b.t * 0.08) * 0.3;
        if (b.st === foeT(30)) {
          const n = 9, gap = Math.floor(Math.random() * n), dir = Math.random() < 0.5 ? -1 : 1;
          for (let i = 0; i < n; i++) {
            if (i === gap) continue;
            spawnProj({ friendly: false, kind: 'orb', x: bx, y: by, vx: 0, vy: 0, dmg: 1, life: 210, ghostly: true, orbit: { cx: bx, cy: by, a: (i / n) * Math.PI * 2, va: 0.022 * dir, r: 8, vr: 0.75 } });
          }
          Sound.sfx('summon');
        }
        if (b.st > foeT(100)) bossSet(b, 'tpOut');
      } else if (b.state === 'bolts') {
        if (b.st % foeT(16) === foeT(8) && b.st < foeT(56)) {
          const d = Math.hypot(hx - bx, hy - by) || 1;
          spawnProj({ friendly: false, kind: 'skull', x: bx, y: by - 6, vx: ((hx - bx) / d) * 2, vy: ((hy - by) / d) * 2, dmg: 1, life: 160, ghostly: true });
          Sound.sfx('spit');
        }
        if (b.st > foeT(70)) bossSet(b, 'tpOut');
      } else if (b.state === 'summon') {
        if (b.st === foeT(30)) {
          const adds = (G.fight && G.fight.entry.rt.enemies.filter((e) => e.summoned && !e.dead).length) || 0;
          for (let i = 0; i < Math.min(2, 3 - adds); i++) {
            const sx = A.ax0 + 30 + Math.random() * (A.ax1 - A.ax0 - 60);
            const e = makeEnemy({ type: 'slime', x: 0, y: A.floorY - 60 }, sx);
            e.summoned = true;
            e.hp = e.maxHp = Math.max(1, Math.round(e.maxHp / FOE_HP_MUL)); // (its adds keep their health: the fight is tuned to it)
            if (G.fight) G.fight.entry.rt.enemies.push(e);
            puff(sx, A.floorY - 60, 10, '#7af07a', 2, 1);
          }
          Sound.sfx('summon');
        }
        if (b.st > foeT(60)) bossSet(b, 'tpOut');
      } else if (b.state === 'low') {
        b.y = lerp(b.y, A.floorY - b.h - 6, 0.06);
        if (b.st > foeT(130)) bossSet(b, 'tpOut');
      } else if (b.state === 'idle') {
        if (b.st > foeT(30)) bossSet(b, 'tpOut');
      }
      break;
    }
    case 'ghost': {
      // on a clock, as the little ones (user 2026-12-23): appears, shoots, chases, flickers, fades, gone; hits don't change it
      b.st++;
      if (b.state === 'hidden') {
        if (b.t % 20 === 0) G.particles.push({ x: b.x + b.w / 2 + (Math.random() - 0.5) * 30, y: b.y + b.h / 2 + (Math.random() - 0.5) * 20, vx: 0, vy: -0.2, life: 40, max: 40, c: '#c4c4ec', s: 2, g: 0 });
        if (Math.abs(hx - bx) < 100 && Math.abs(hy - by) < 120) { appearNear(b); b.firstShow = true; }
      } else if (b.state === 'appear') {
        b.alpha = Math.min(1, b.st / foeT(40));
        // back after a hit (guarded): it opens fire at once instead of chasing first, and stays out of reach until the
        // first shot is out (user report 2026-12-19: "still able to hit the ghosting ghost the moment it reappears")
        if (b.st >= foeT(40)) bossSet(b, 'shoot'); // every visit opens with its shots
      } else if (b.state === 'chase') {
        const d = Math.hypot(hx - bx, hy - by) || 1, go = b.flash > 0 ? 0 : 1; // (a hit stops it a moment)
        b.x += ((hx - bx) / d) * 0.8 * go; b.y += ((hy - 6 - by) / d) * 0.6 * go + Math.sin(b.t * 0.08) * 0.4;
        b.face = hx > bx ? 1 : -1;
        if (b.st > GHOST_CHASE) { bossSet(b, 'fade'); leaveTicks(b); }
      } else if (b.state === 'shoot') {
        if (b.st === foeT(12) || b.st === foeT(36)) {
          const d = Math.hypot(hx - bx, hy - by) || 1;
          spawnProj({ friendly: false, kind: 'typing', x: bx, y: by, vx: ((hx - bx) / d) * 1.7, vy: ((hy - by) / d) * 1.7, dmg: 1, life: 150, ghostly: true });
          Sound.sfx('spit');
          b.guarded = false; // its attack is out: it can be hit again
        }
        if (b.st > foeT(48)) bossSet(b, 'spent');
      } else if (b.state === 'spent') {
        // the opening: it sags to the hero's height and pants, harmless
        b.y += clamp(hy - 14 - b.y, -0.8, 0.8); b.face = hx > bx ? 1 : -1;
        if (b.st % 16 === 0) G.particles.push({ x: bx - b.face * 8, y: b.y + 4, vx: -b.face * 0.4, vy: -0.4, life: 18, max: 18, c: '#9ad8ff', s: 2, g: 0.03 });
        if (b.st > GHOST_SPENT) bossSet(b, 'chase');
      } else if (b.state === 'fade') {
        b.alpha = Math.max(0, 1 - b.st / 30);
        if (b.st >= 30) bossSet(b, 'gone');
      } else if (b.state === 'gone') {
        // (it waits while the hero is out of its clearing: the fight doesn't follow into the next enemies)
        if (b.st >= foeT(70) && hx > A.hx0 - 16 && hx < A.hx1 + 16) appearNear(b);
      }
      break;
    }
    case 'printer': updatePrinter(b, G.entry.rt); break;
    default: break;
  }
  // keep inside arena horizontally (the ghost, its clearing)
  if (b.id === 'ghost') b.x = clamp(b.x, A.hx0, A.hx1 - b.w);
  if (A.ax0 != null && b.id !== 'ghost') b.x = clamp(b.x, A.ax0 - 20, A.ax1 + 20 - b.w);

  // contact damage (not while the rogue slips past after a hit, or the knight's shield charge rushes in, as with enemies)
  if (h.dead === 0 && h.slipT === 0 && h.chargeT === 0) {
    for (const box of bossContacts(b)) {
      if (rectsOverlap(box, heroHurtBox(h))) { const r = hurtHero(1, box.x + box.w / 2, { move: box.move !== undefined ? box.move : bossMoveKey(b) }); if (r === 'blocked' && b.id === 'imp') { b.vx = -b.vx; } break; }
    }
  }
}

function appearNear(b) {
  const h = G.hero;
  const A = b.arena, hc = h.x + h.w / 2;
  let side = Math.random() < 0.5 ? -1 : 1;
  if (hc + side * 90 < A.hx0 || hc + side * 90 > A.hx1) side = -side; // (from inside its clearing)
  b.x = hc + side * (60 + Math.random() * 30) - b.w / 2;
  b.y = clamp(h.y - 14 - Math.random() * 12, 20, WORLD_H - 70); // (low enough for a level shot: it was 24-44 over)
  b.alpha = 0; b.face = -side;
  if (b.firstShow) b.guarded = true; // every return after the first: see 'appear'
  bossSet(b, 'appear');
  Sound.sfx('boo');
}

/** How far a hydra head's lunge reaches from where it rests (user request 2026-12-18): a ranger or wizard who keeps
 *  back, about the arena's left 80 px, is out of reach of the bites and only has the spit shots to dodge. */
const HYDRA_REACH = 100;

function updateHydraHeads(b, active) {
  const h = G.hero;
  const hx = h.x + h.w / 2, hy = h.y + h.h / 2;
  const A = b.arena;
  if (active && --b.cd <= 0) {
    const free = b.heads.filter((hd) => hd.alive && hd.state === 'idle');
    let extra = 0; // a Panel Q&A volley buys the hero a longer pause before the next head acts
    if (free.length) {
      const alive = b.heads.filter((x) => x.alive);
      if (free.length === alive.length && alive.length >= 2 && Math.random() < 0.28) {
        // Revision 2: the panel answers in turn: every head spits, one after another (one move: one heart at most)
        const key = 'hyq' + (b.moveSeq = (b.moveSeq || 0) + 1);
        alive.forEach((x, k) => { x.state = 'spit'; x.st = foeT(34 + k * 16); x.move = key; });
        floatText(b.x + b.w / 2, b.y - 30, 'PANEL Q&A!', '#bfe8ff');
        extra = alive.length * 16;
      } else {
        const hd = free[Math.floor(Math.random() * free.length)];
        hd.move = 'hy' + (b.moveSeq = (b.moveSeq || 0) + 1);
        if (Math.random() < 0.55) { hd.state = 'wind'; hd.st = foeT(30); }
        else { hd.state = 'spit'; hd.st = foeT(26); }
      }
    }
    b.cd = foeT(50 + Math.floor(Math.random() * 30) - (3 - b.heads.filter((x) => x.alive).length) * 8 + extra);
  }
  for (const hd of b.heads) {
    if (hd.flash > 0) hd.flash--;
    const bob = Math.sin(b.t * 0.06 + hd.i * 2) * 3;
    switch (hd.state) {
      case 'idle': hd.x = lerp(hd.x, hd.rx, 0.1); hd.y = lerp(hd.y, hd.ry + bob, 0.1); hd.open = false; break;
      case 'wind':
        hd.x = lerp(hd.x, hd.rx + 10, 0.1); hd.y = lerp(hd.y, hd.ry - 6, 0.1); hd.open = b.t % 8 < 4;
        if (--hd.st <= 0) { hd.state = 'lunge'; hd.st = foeT(16); hd.tx = clamp(hx - 9, Math.max(A.ax0 + 4, hd.rx - HYDRA_REACH), A.ax1 - 30); hd.ty = clamp(hy - 7, A.floorY - 70, A.floorY - 18); Sound.sfx('roar'); }
        break;
      case 'lunge':
        hd.x = lerp(hd.x, hd.tx, foeLerp(0.25)); hd.y = lerp(hd.y, hd.ty, foeLerp(0.25)); hd.open = true;
        if (--hd.st <= 0) { hd.state = 'hold'; hd.st = foeT(46); shake(2); }
        break;
      case 'hold': hd.open = false; if (--hd.st <= 0) { hd.state = 'retract'; hd.st = foeT(30); } break;
      case 'retract': hd.x = lerp(hd.x, hd.rx, foeLerp(0.08)); hd.y = lerp(hd.y, hd.ry, foeLerp(0.08)); if (--hd.st <= 0) hd.state = 'idle'; break;
      case 'spit':
        hd.open = hd.st < foeT(12); hd.x = lerp(hd.x, hd.rx, 0.1); hd.y = lerp(hd.y, hd.ry + bob, 0.1);
        if (hd.st === foeT(10)) {
          const sx = hd.x, sy = hd.y + 7, d = Math.hypot(hx - sx, hy - sy) || 1;
          spawnProj({ friendly: false, kind: 'question', x: sx, y: sy, vx: ((hx - sx) / d) * 1.8, vy: ((hy - sy) / d) * 1.8, dmg: 1, life: 170, ghostly: true, move: hd.move });
          Sound.sfx('spit');
        }
        if (--hd.st <= 0) hd.state = 'idle';
        break;
      case 'dead':
        hd.x = lerp(hd.x, hd.rx + 20, 0.05); hd.y = lerp(hd.y, A.floorY - 14, 0.05); break;
      default: break;
    }
  }
}

function drawBoss(g, b, ox, oy) {
  if (b.dead) return;
  if (b.state === 'hidden') return;
  const flashOn = (b.flash > 0 && b.flash % 2) || (b.dying && b.dying % 6 < 3);
  const pick = (spr) => (flashOn ? (b.face < 0 ? spr.fl : spr.fr) : b.face < 0 ? spr.l : spr.r);
  const x = Math.round(b.x - ox), y = Math.round(b.y - oy);
  g.globalAlpha = clamp(b.alpha, 0, 1);
  switch (b.id) {
    case 'imp': {
      const f = b.state === 'dash' || b.state === 'dashWind' ? 2 : b.state === 'ring' || b.state === 'fanWind' ? 3 : Math.floor(b.t / 8) % 2;
      g.drawImage(pick(Spr.imp[f]), x - 6, y - 7);
      if (b.state === 'ring' && b.t % 12 < 6) drawText(g, 'RING!', x + 7, y - 14, '#5af0f8', { align: 'center', outline: '#0a3040' });
      if (b.state === 'fanWind' && b.st < foeT(30) && b.t % 8 < 5) drawText(g, '!', x + 7, y - 14, '#ffe040', { align: 'center', outline: '#3a0a14' });
      break;
    }
    case 'hydra': {
      const d = painter(g);
      // necks: chain of circles from the body to each head
      const nx0 = b.x + 14, ny0 = b.y + 16;
      for (const hd of b.heads) {
        const segs = 7;
        for (let i = 0; i <= segs; i++) {
          const t = i / segs;
          const cx = lerp(nx0, hd.x + 14, t), cy = lerp(ny0, hd.y + 9, t) + Math.sin(t * Math.PI) * -8;
          d.disk(Math.round(cx - ox), Math.round(cy - oy), 4, '#140c1c');
        }
        for (let i = 0; i <= segs; i++) {
          const t = i / segs;
          const cx = lerp(nx0, hd.x + 14, t), cy = lerp(ny0, hd.y + 9, t) + Math.sin(t * Math.PI) * -8;
          d.disk(Math.round(cx - ox), Math.round(cy - oy), 3, hd.alive ? ['#3aa86a', '#2e8a9a', '#8a5ac8'][hd.i] : '#4a5a52');
        }
      }
      g.drawImage(flashOn ? Spr.hydraBody.fr : Spr.hydraBody.r, x - 2, y - 4);
      for (const hd of b.heads) {
        const spr = Spr.hydraHead[hd.i][hd.alive ? (hd.open ? 1 : 0) : 2];
        const hx = Math.round(hd.x - ox) - 2, hy = Math.round(hd.y - oy) - 1;
        g.drawImage(hd.flash > 0 && hd.flash % 2 ? spr.fl : spr.l, hx, hy);
        if (hd.alive) {
          // panel accessories (heads face left): glasses / headset / bow tie
          if (hd.i === 0) { d.r(hx + 11, hy + 4, 5, 4, '#140c1c'); d.r(hx + 12, hy + 5, 3, 2, '#bfe8ff'); d.r(hx + 16, hy + 5, 3, 1, '#140c1c'); }
          if (hd.i === 1) { d.r(hx + 8, hy + 1, 9, 1, '#140c1c'); d.r(hx + 15, hy + 2, 3, 5, '#140c1c'); d.r(hx + 7, hy + 12, 8, 1, '#140c1c'); }
          if (hd.i === 2) { d.r(hx + 11, hy + 14, 6, 3, '#e03a3a'); d.r(hx + 13, hy + 15, 2, 1, '#ffb0b0'); }
          // pips
          for (let k = 0; k < hd.maxHp; k++) d.r(hx + 4 + k * 3, hy - 5, 2, 2, k < hd.hp ? '#ff6a7a' : '#3a2030');
        }
      }
      break;
    }
    case 'golem': {
      const pose = b.state === 'raise' || b.state === 'jump' ? 'raise' : b.state === 'pound' ? 'pound' : b.state === 'stun' ? 'stun' : (Math.floor(b.t / 20) % 2 ? 'idle1' : 'idle0');
      g.drawImage(pick(Spr.golem[pose]), x - 6, y - 10);
      if (b.state === 'stun') {
        const glow = 4 + Math.sin(b.t * 0.3) * 2;
        g.fillStyle = 'rgba(255,90,120,0.35)';
        g.fillRect(x + b.w / 2 - glow - 4, y + 18 - glow, 8 + glow * 2, 8 + glow * 2);
        if (b.t % 30 < 20) drawText(g, 'WEAK POINT!', x + b.w / 2, y - 20, '#ff8aa0', { align: 'center', outline: '#3a0a14' });
      }
      break;
    }
    case 'dragon': {
      const pose = b.state === 'land' && b.y >= b.arena.floorY - b.h - 1 ? 'land' : b.state === 'volley' && b.st % foeT(24) > foeT(6) && b.st % foeT(24) < foeT(18) ? 'breath' : (Math.floor(b.t / 9) % 2 ? 'fly1' : 'fly0');
      g.drawImage(pick(Spr.dragon[pose]), x - 11, y - 12);
      break;
    }
    case 'lich': {
      const f = b.state === 'ring' || b.state === 'summon' || b.state === 'bolts' || b.state === 'spiral' ? 2 : Math.floor(b.t / 14) % 2;
      g.drawImage(pick(Spr.lich[f]), x - 6, y - 6);
      if ((b.state === 'ring' || b.state === 'spiral') && b.st < foeT(30)) { g.strokeStyle = '#b07af0'; g.beginPath(); g.arc(x + b.w / 2, y + b.h / 2, foeT(30) - b.st, 0, Math.PI * 2); g.stroke(); }
      break;
    }
    case 'ghost': {
      if (b.guarded) g.globalAlpha = Math.min(g.globalAlpha, 0.55); // see-through while out of reach
      else if (b.state === 'chase' && b.st > GHOST_CHASE - GHOST_WARN && Math.floor(b.st / 4) % 2) g.globalAlpha *= 0.65; // about to go
      g.drawImage(pick(Spr.bigGhost[Math.floor(b.t / 14) % 2]), x - 4, y - 4);
      break;
    }
    case 'printer': drawPrinter(g, b, x, y, flashOn); break;
    default: break;
  }
  g.globalAlpha = 1;
}
