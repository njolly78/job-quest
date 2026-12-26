/* ==========================================================================
 * 59-printer.js — the printer, the mini boss of Basement 3 (GAME-PLAN.md, "The printer"; the user's idea 2026-12-23:
 * "a printer mini boss where you try to take the printoff out and it jams, then turns into a boss"). How it looks:
 * 59-printer-art.js.
 *
 * Asleep, your application is halfway out of it. Up takes it, and it sticks; pull, and pull again: it rips and the thing
 * stands up. A map places it with P and keeps it to its stretch with `fight` (41-maps.js); there is no closed room, but a
 * roller shutter (R) blocks the way on until it is beaten.
 *
 * Three attacks, each with its own tell, always in the same order so they can be learned:
 *   sheets  amber light blinking, the tray rattles: one low (jump it), then one high (crouch)
 *   drawer  it sits back and the bottom tray clicks: the drawer shoots out along the floor. Jump it, or land on it: it
 *           can't shut with you on it, so that is a free hit
 *   jam     red light, it shakes, your page sticks out: paper sprays all round it. Get clear, or pull the page (Up)
 * Green is READY, and only ever safe: asleep, or steaming with its lid up after an attack.
 * Shut, its case is armor and hits bounce off it (54-armor.js); without it, standing there and swinging won in 5 s. It is
 * open after every attack while it steams, while the drawer is out, and while it is jammed. Its own sheet batted back
 * hurts it any time.
 * Under half health it wastes less time (PRINTER_RUSH), joins two attacks, and shoots while it is jammed. It never hurts to
 * touch the machine itself.
 * ======================================================================== */

const PRINTER_HP = 28;            // (x hpScale) long enough to meet all three attacks before half health; measured per class: SPEC
const PRINTER_W = 34, PRINTER_H = 32;
const PRINTER_WIND = { sheet: 46, drawer: 48, jam: 64 }; // the tells, frames; never under half a second, even rushed
const PRINTER_REST = 54;          // it sits and steams after a move: the opening
const PRINTER_RUSH = 0.7;         // under half health the gaps between its attacks are cut to this. Never the tells: they stay as long
const PRINTER_REACH = 170;        // px: it walks up to the hero until it is this close, so nothing starts off the screen
const SHEET_SPEED = 2.3, SHEET_LOW = 8, SHEET_HIGH = 23.5; // px over the floor: a crouch is 20 tall at most, a hero 23 at least
const DRAWER_LONG = 84, DRAWER_SPEED = 6, DRAWER_OPEN = 60, DRAWER_STUCK = 50, DRAWER_TOP = 12; // px, frames it stays open, more with the hero on it
const JAM_TIME = 96, JAM_GAP = 6; // frames of spray, and between scraps; they land within 105 px
const PULL_PART = 0.15;           // the page pulled while it is jammed: this part of its health. A bonus, never needed
// and it is stunned this long, frames, every hit landing in full (user 2026-12-24: "make pulling the paper jam out
// stun/create vulnerable state for the printer to reward the interaction and risk"; it was 80, and 18% of its health)
const PRINTER_CHOKE = 140, PRINTER_COME_TO = 24; // (the last frames of it: it shakes itself awake, no longer slumped)
const PRINTER_ORDER = [[['sheet'], ['drawer'], ['jam']], [['sheet', 'drawer'], ['jam'], ['drawer', 'sheet'], ['jam']]]; // all three are met in the first round
const WRECK_HITS = 5;

// The start of the fight, for all to see (user 2026-12-26: "give 1 more second and telegraph the start of the fight better"): it gets up
// in silence; then the roar, with the bar filling, the boss music, and a gust that puts the hero back a step; then it paws at the floor.
const PRINTER_ROAR = 62, PRINTER_WAKE = 112; // frames after the last pull: the roar, and the end of it
const PRINTER_PAW = 60;                      // frames it paws before it comes on, once a fight
const PRINTER_GUST = 14, GUST_REACH = 72;    // frames the roar blows, and px in front of it
/** Getting up, but not roaring yet: the fight hasn't begun, so no bar and no boss music. */
const printerRising = (b) => b.id === 'printer' && b.state === 'wake' && b.st < PRINTER_ROAR;
const printerAsleep = (b) => b.state === 'sleep' || b.state === 'tug';
const printerJammed = (b) => b.state === 'jamWind' || b.state === 'jam';
/** Its lid is up or its drawer out: a hit does all its damage. */
const printerOpen = (b) => b.state === 'rest' || b.state === 'choke' || b.state === 'jam' || (b.state === 'drawer' && b.phase === 'open');
const printerAngry = (b) => b.hp <= b.maxHp / 2;
/** A wait of the printer's, in frames: shorter when it's angry. */
function printerT(b, n) { return Math.max(1, Math.round(foeT(n) * (printerAngry(b) ? PRINTER_RUSH : 1))); }

/** Pulled at, it isn't quite still any more (user 2026-12-26: "the transformation is a big surprise"): frames into its twitch, or -1.
 *  Every second and a half after the first pull, twice as often after the second. */
const PRINTER_STIR = [84, 44], STIR_LEN = 14, STIR_FIRST = 24;
function printerTwitch(b) {
  if (b.state !== 'sleep' || !b.tugs || b.st < STIR_FIRST) return -1;
  const k = (b.st - STIR_FIRST) % PRINTER_STIR[Math.min(b.tugs, 2) - 1];
  return k < STIR_LEN ? k : -1;
}

/** Take the page, or pull it. Three goes wake it (one on a retry); a swing at the sleeping machine counts as one. */
function pullPage(b) {
  const h = G.hero, px = b.x + b.w / 2 + b.face * (b.w / 2), py = b.y + 10;
  if (printerAsleep(b)) {
    if (b.state === 'tug') return;
    b.tugs++; h.vx = 0;
    if (b.tugs < 3) { bossSet(b, 'tug'); Sound.sfx(b.tugs === 1 ? 'web' : 'crack'); Sound.sfx('rattle'); shake(1); puff(px, py, 3, '#f4f0e0', 1, 0.4); return; }
    b.arena.met = true; bossSet(b, 'wake');
    Sound.sfx('web'); Sound.sfx('guardBreak'); shake(4); scraps(px, py, 10);
    h.vx = b.face * 2.4; h.vy = -2.2; h.onGround = false;
    return;
  }
  if (b.state !== 'jam') return; // (while it only shakes the page is still stuck: pulling it means standing in the spray)
  for (const p of G.projectiles) if (!p.friendly && p.kind === 'scrap') p.dead = true;
  bossTakeDamage(b, Math.ceil(b.maxHp * PULL_PART));
  Sound.sfx('guardBreak'); shake(6); hitstop(8); scraps(px, py, 18);
  if (!b.dying) { b.queue = []; bossSet(b, 'choke'); }
}
/** A hit on it. G.shotHit: the shot that did it, if one did (50-entities.js). */
function hitPrinter(b, dmg, dir, info) {
  if (!printerOpen(b) && !(G.shotHit && G.shotHit.reflected)) return armorCue(b, b, dir, info);
  bossTakeDamage(b, dmg, info); scraps(b.x + b.w / 2, b.y + 4, 3);
  return true;
}
/** Bits of paper thrown out. */
function scraps(x, y, n) {
  for (let i = 0; i < n; i++) G.particles.push({ x, y, vx: (Math.random() - 0.5) * 4, vy: -1 - Math.random() * 2.6, life: 50 + Math.random() * 40, max: 90, c: i % 3 ? '#f4f0e0' : '#c8c4b4', s: i % 2 ? 2 : 3, g: 0.05 });
}

/** The drawer as something to stand on: one moving platform, sunk while the drawer is in. */
function printerTray(rt) {
  if (!rt.tray) rt.movers.push((rt.tray = { type: 'drawer', x: 0, y: 0, w: 1, h: 8, dx: 0, dy: 0, sunk: true }));
  return rt.tray;
}
function drawerBox(b) { return { x: b.face < 0 ? b.x + 6 - b.ext : b.x + b.w - 6, y: b.arena.floorY - DRAWER_TOP, w: b.ext, h: DRAWER_TOP }; }

function printerNext(b) {
  const L = PRINTER_ORDER[printerAngry(b) ? 1 : 0];
  if (printerAngry(b) && !b.angry) { b.angry = true; b.queue = []; b.turn = b.jammed ? 0 : 1; } // (a strong class got here before it ever jammed: it jams now)
  if (!b.queue.length) b.queue = L[b.turn++ % L.length].slice();
  bossSet(b, b.queue.shift() + 'Wind');
}
/** A move is over: straight into the one joined to it, or a rest. */
function printerDone(b) { if (b.queue.length) printerNext(b); else bossSet(b, 'rest'); }

function updatePrinter(b, rt) {
  const h = G.hero, A = b.arena, hx = h.x + h.w / 2, bx = b.x + b.w / 2, live = h.dead === 0;
  const tray = printerTray(rt);
  b.st++; tray.dx = 0; tray.sunk = b.ext < 24;
  if (printerAngry(b) && !printerAsleep(b) && G.t % 14 === 0) puff(bx - b.face * 8, b.y + 2, 1, '#3a3444', 1.2, 1.1); // it smokes from half health on
  const look = () => { b.face = hx > bx ? 1 : -1; };
  switch (b.state) {
    case 'sleep': if (printerTwitch(b) === 1 && Math.abs(hx - bx) < PRINTER_REACH) Sound.sfx('rattle'); break;
    case 'tug': if (b.st > 20) bossSet(b, 'sleep'); break;
    case 'wake':
      if (b.st === PRINTER_ROAR) { Sound.sfx('roar'); shake(6); look(); scraps(bx + b.face * 16, b.y + 4, 14); }
      if (b.st > PRINTER_ROAR && b.st < PRINTER_ROAR + 30 && b.st % 6 === 0) shake(2);
      if (live && b.st >= PRINTER_ROAR && b.st < PRINTER_ROAR + PRINTER_GUST && (hx - bx) * b.face > 0 && Math.abs(hx - bx) < GUST_REACH) h.vx = b.face * 2.4;
      if (b.st > PRINTER_WAKE) bossSet(b, 'paw');
      break;
    case 'paw':
      look();
      if (b.st % 20 === 8) { Sound.sfx('dummy'); shake(1); puff(bx - b.face * 6, A.floorY, 4, '#c8b8a0', 1.6, 0.6); }
      if (b.st >= PRINTER_PAW) bossSet(b, 'walk');
      break;
    case 'walk': {
      look();
      const far = Math.abs(hx - bx);
      if (far > 74) b.x += b.face * (far > PRINTER_REACH ? 1.5 : 0.7) * FOE_SLOW;
      if (b.st % 16 === 0) { Sound.sfx('dummy'); puff(bx, A.floorY, 2, '#c8b8a0', 1, 0.4); }
      if (b.st > printerT(b, 40) && far < PRINTER_REACH) printerNext(b);
      break;
    }
    case 'sheetWind':
      if (b.st < 10) look();
      if (b.st % 8 === 0) Sound.sfx('click');
      if (b.st >= foeT(PRINTER_WIND.sheet)) bossSet(b, 'sheet');
      break;
    case 'sheet': {
      const gap = printerT(b, 38), list = printerAngry(b) ? [0, 1, 0] : [0, 1];
      list.forEach((high, i) => {
        if (b.st !== 1 + i * gap) return;
        spawnProj({ friendly: false, kind: 'sheet', x: bx + b.face * 18, y: A.floorY - (high ? SHEET_HIGH : SHEET_LOW), vx: b.face * SHEET_SPEED, vy: 0, dmg: 1, life: 190, move: bossMoveKey(b) + ':' + i });
        Sound.sfx('envelope');
      });
      if (b.st > (list.length - 1) * gap + 24) printerDone(b);
      break;
    }
    case 'drawerWind':
      if (b.st < 12) look();
      if (b.st === 1 || b.st === Math.round(foeT(PRINTER_WIND.drawer)) - 12) Sound.sfx('clink');
      if (b.st >= foeT(PRINTER_WIND.drawer)) { bossSet(b, 'drawer'); Sound.sfx('gate'); shake(3); b.stuck = 0; }
      break;
    case 'drawer': {
      const on = h.onMover === tray, was = b.ext;
      if (b.phase !== 'open' && b.phase !== 'in') {
        b.phase = 'out'; b.ext = Math.min(DRAWER_LONG, b.ext + DRAWER_SPEED);
        const Z = drawerBox(b);
        if (live && rectsOverlap(Z, heroHurtBox(h))) hurtHero(1, bx, { move: bossMoveKey(b), launch: { vx: b.face * 2.8, vy: -3 } });
        if (b.ext >= DRAWER_LONG || (b.face < 0 ? Z.x <= A.hx0 : Z.x + Z.w >= A.hx1)) { b.phase = 'open'; b.hold = 0; }
      } else if (b.phase === 'open') {
        b.hold++; if (on && b.stuck < DRAWER_STUCK) { b.stuck++; b.hold--; }
        if (b.hold > printerT(b, DRAWER_OPEN)) { b.phase = 'in'; Sound.sfx('gate'); }
      } else { b.ext = Math.max(0, b.ext - 3.5); if (on) tray.dx = -b.face * (was - b.ext); }
      if (b.phase === 'in' && b.ext <= 0) { b.phase = ''; printerDone(b); }
      break;
    }
    case 'jamWind':
      if (b.st % 14 === 1) Sound.sfx('rattle');
      if (b.st % 5 === 0) puff(bx, b.y, 1, '#6a6474', 1.4, 1);
      if (b.st >= foeT(PRINTER_WIND.jam)) { bossSet(b, 'jam'); b.jammed = true; Sound.sfx('spit'); }
      break;
    case 'jam':
      if (b.st % JAM_GAP === 1) {
        const n = Math.floor(b.st / JAM_GAP), k = ((n * 7) % 11) / 10; // every part of the circle in turn, never the same twice running
        spawnProj({ friendly: false, kind: 'scrap', x: bx, y: b.y - 2, vx: -2 + k * 4, vy: -3.3, grav: 0.12, dmg: 1, life: 160 });
        if (n % 2 === 0) Sound.sfx('fwip');
      }
      if (printerAngry(b) && b.st === 46) for (const s of [-1, 1]) spawnProj({ friendly: false, kind: 'sheet', x: bx + s * 18, y: A.floorY - SHEET_LOW, vx: s * SHEET_SPEED, vy: 0, dmg: 1, life: 190, move: bossMoveKey(b) + ':low' });
      if (b.st > JAM_TIME) printerDone(b);
      break;
    case 'choke': // stunned: slumped, smoking and sparking
      if (b.st % 6 === 0) puff(bx, b.y, 1, '#4a4454', 1.6, 1);
      if (b.st % 22 === 4) { sparks(bx - b.face * 10 + (b.st % 44 < 22 ? 0 : 14), b.y + 6, 6, ['#fff6c0', '#ffd060', '#7af8ff'], 1.8); Sound.sfx('crackle'); }
      if (b.st === PRINTER_CHOKE - PRINTER_COME_TO) Sound.sfx('rattle');
      if (b.st > PRINTER_CHOKE) bossSet(b, 'walk');
      break;
    case 'rest': if (b.st % 12 === 0) puff(bx - b.face * 10, b.y + 6, 1, '#d8d4e0', 0.8, 0.8); if (b.st > printerT(b, PRINTER_REST)) bossSet(b, 'walk'); break;
    default: break;
  }
  if (b.state !== 'drawer') { b.ext = Math.max(0, b.ext - 6); b.phase = ''; }
  b.x = clamp(b.x, A.hx0, A.hx1 - b.w); b.y = A.floorY - b.h;
  const Z = drawerBox(b); tray.x = Z.x; tray.y = Z.y; tray.w = Math.max(1, Z.w); tray.sunk = b.ext < 24;
}

/** What a swing at it asleep does (there's no fight yet, so the boss's own hit boxes aren't in play). */
function printerSleepHittables(b) {
  if (!printerAsleep(b)) return [];
  return [{ ref: b.ref, box: b, hit: (dmg, dir) => { armorCue(b, b, dir, { noWord: true }); pullPage(b); return 'armor'; } }];
}

/* How it ends (user 2026-12-24: "the printer causing the lava to rise was not super obvious": it fell through the floor out
 * of sight, once the hero was three shelves up the shaft). All of it is in view now, and each step brings on the next: the
 * wreck burns; when the hero is done with it the floor under it cracks and it drops through; the files down there go up
 * in a burst of flame; lava fills the hole; and only then does the shutter open, with the lava spilling out after the hero (56-rising.js). The hero is never held still: the
 * camera keeps both in view (updateCamera), and the heat pushes them off the part of the floor that goes. */
const WRECK_ALIGHT = 90;                 // frames until it is well alight
const WRECK_LEFT = 64, WRECK_WAIT = 300; // the floor goes when the hero walks this far off (px), or has let it be this long
const WRECK_CRACK = 48;                  // frames the floor cracks for before it goes
const WRECK_LESS = 45;                   // frames less it waits for every hit it has had
const WRECK_ASK = 45, WRECK_TWITCH = 80; // frames until it asks to be finished off, and between its last twitches
const HOLE_BOOM = 18, HOLE_FULL = 66;    // frames after that: the burst, and the lava up to the brim
const HOLE_WIDE = 2 * TILE;                // as Level 1's lava pits: the knight can't clear 3 with a plain running jump

/** Beaten: a wreck on fire and a flood of paper. No fanfare: what it does next says it. */
function printerBeaten(entry, b) {
  const rt = entry.rt, x = b.x + b.w / 2;
  rt.objectiveDone = true; G.fight = null;
  if (rt.tray) rt.tray.sunk = true;
  rt.wreck = { x, y: b.arena.floorY, w: 36, h: 18, hits: WRECK_HITS, wob: 0, ref: {}, loot: !zoneIsCleared(entry.seg), t: 0, quiet: 0, near: 1e9, sink: 0, fall: 0, vy: 0 };
  for (let i = 0; i < 3; i++) scraps(x + (i - 1) * 14, b.y, 26);
  Sound.sfx('flame'); shake(4);
  handOverStack(entry, rt.wreck);
}
/** Its charred pages, going up on the hot air: after the burst, and up both shafts ahead of the lava (56-rising.js). */
function burntPages(x, y, n, wide) {
  for (let i = 0; i < n; i++) {
    const px = x + (Math.random() - 0.5) * (wide || 0), vx = (Math.random() - 0.5) * 0.7, vy = -1.1 - Math.random() * 0.9, life = 90 + Math.random() * 60;
    G.particles.push({ x: px, y, vx, vy, life, max: 150, c: i % 2 ? '#b8a88c' : '#7a6a5c', s: 3, g: -0.003 }, { x: px + 2, y: y + 1, vx, vy, life: life * 0.7, max: 105, c: '#ff8a2a', s: 1, g: -0.003 });
  }
}
/** Where the floor under it will go: whole columns, as near under it as they come. */
const wreckHole = (w, len) => clamp(Math.round((w.x - HOLE_WIDE / 2) / TILE), 1, len - 3) * TILE;
/** The wreck, and the hole it leaves. Every frame.
 * Hitting it is what sends it through: it twitches, FINISH IT! hangs over it, and each hit opens the floor under it a little
 * more, red hot (user 2026-12-24: "players need to know to keep hitting the printer after it is defeated to activate the
 * lava"). Left alone, or walked away from, it still goes by itself, so nobody can be stuck here. */
function wreckStep(entry) {
  const rt = entry.rt, w = rt.wreck, h = G.hero, hx = h.x + h.w / 2;
  if (w) {
    w.t++; w.quiet++;
    const far = Math.abs(hx - w.x);
    w.near = Math.min(w.near, far);
    if (G.t % 10 === 0 && !w.fall) puff(w.x + (Math.random() - 0.5) * 20, w.y - w.h, 1, '#3a3444', 1, 1.2);
    if (!w.sink) {
      if (h.dead === 0 && w.t > 60 && (w.quiet > (w.hits ? WRECK_WAIT - (WRECK_HITS - w.hits) * WRECK_LESS : 8) || far > Math.max(WRECK_LEFT, w.near + 32))) {
        const x0 = wreckHole(w, entry.geo.len);
        w.sink = 1; w.x0 = x0; w.x1 = x0 + HOLE_WIDE; Sound.sfx('crumble'); shake(3);
      } else if (w.hits && w.quiet > 20 && w.t % WRECK_TWITCH === 0) { w.wob = w.t % (WRECK_TWITCH * 2) ? 5 : -5; scraps(w.x, w.y - w.h, 2); Sound.sfx('rattle'); } // (not quite dead)
    } else if (++w.sink <= WRECK_CRACK) {
      w.x += ((w.x0 + w.x1) / 2 - w.x) * 0.1;
      if (w.sink % 12 === 0) { Sound.sfx('rumble'); shake(2); puff(w.x0 + Math.random() * HOLE_WIDE, w.y, 3, '#c8b8a0', 1.4, 0.5); }
    } else {
      if (!rt.hole) {
        rt.hole = { x0: w.x0, x1: w.x1, y: w.y, t: 0, open: false, z: { type: 'lava', calm: true, x0: w.x0, x1: w.x1, y: WORLD_H, surf: WORLD_H + 6, phase: 0 } };
        Sound.sfx('shatter'); Sound.sfx('crumble'); shake(5); puff(w.x, w.y, 10, '#c8b8a0', 3, 0.6);
      }
      w.w = 28; w.vy += 0.5; w.fall += w.vy; // (crushed as it goes through)
      if (w.fall > 80) rt.wreck = null;
    }
  }
  const o = rt.hole;
  if (o && !o.open) {
    o.t++;
    const mid = (o.x0 + o.x1) / 2;
    if (o.t === HOLE_BOOM) { Sound.sfx('boom'); Sound.sfx('flame'); shake(8); burntPages(mid, o.y, 16, 30); sparks(mid, o.y - 6, 24, ['#ffd060', '#ff8a2a', '#e8501a'], 3.4); }
    if (o.t > HOLE_BOOM) o.z.surf = lerp(WORLD_H + 6, o.y + 4, Math.min(1, (o.t - HOLE_BOOM) / (HOLE_FULL - HOLE_BOOM)));
    if (o.t >= HOLE_FULL) {
      for (const q of rt.drops) if (!q.taken && q.x > o.x0 - 4 && q.x < o.x1 + 4 && Math.abs(q.y - o.y) < 24) q.x = hx < mid ? o.x0 - 8 : o.x1 + 8; // (what it dropped stays in reach)
      o.open = true; rt.hazards.push(o.z); rt.burnt = true; Sound.sfx('portcullis'); }
  }
  // off the part that goes: away from its middle, or back if the shutter is right behind them
  const Z = w && w.sink ? w : o && !o.open ? o : null;
  if (Z && h.dead === 0 && h.x + h.w > Z.x0 - 2 && h.x < Z.x1 + 2) {
    const S = entry.geo.shutter, dir = hx > (Z.x0 + Z.x1) / 2 && !(S && Z.x1 + 24 > S.c * TILE) ? 1 : -1;
    if (tileAtPx(h.x + (dir > 0 ? h.w + 2 : -2), h.y + h.h / 2) !== 1) h.x += dir * 1.4;
  }
}
/** The player left after it was beaten and has come back: the floor is as it left it. */
function printerGone(entry) {
  const rt = entry.rt, x0 = wreckHole({ x: rt.arena.spotX }, entry.geo.len), x1 = x0 + HOLE_WIDE, y = rt.arena.floorY;
  if (rt.tray) rt.tray.sunk = true;
  rt.hole = { x0, x1, y, t: HOLE_FULL, open: true, z: { type: 'lava', calm: true, x0, x1, y: WORLD_H, surf: y + 4, phase: 0 } };
  rt.hazards.push(rt.hole.z); rt.burnt = true; rt.shutLift = 1;
}
/** Furniture that stood where the hole is went down with the floor. */
function overHole(rt, dc) { const o = rt.hole; return !!o && dc.y === o.y && dc.x > o.x0 - 6 && dc.x < o.x1 + 6; }
/** Is this column's floor gone? (tileAtPx, groundYAt) */
function holeAt(rt, c) { return !!(rt.hole && rt.hole.open && c * TILE >= rt.hole.x0 && c * TILE < rt.hole.x1); }
/** Hitting the wreck: a little scrap, and the floor under it gives. */
function wreckHittables(rt) {
  const w = rt.wreck;
  if (!w || !w.hits || w.sink) return [];
  return [{ ref: w.ref, box: { x: w.x - w.w / 2, y: w.y - w.h, w: w.w, h: w.h }, hit: (dmg, dir) => {
    w.hits--; w.quiet = 0; w.wob = 8 * (dir || 1); Sound.sfx(w.hits ? 'clink' : 'shatter'); shake(2); scraps(w.x, w.y - w.h, 6);
    const x0 = wreckHole(w, G.entry.geo.len), done = WRECK_HITS - w.hits;
    Sound.sfx('crumble'); sparks(x0 + HOLE_WIDE * (0.2 + 0.6 * Math.random()), w.y, 4 + done * 2, ['#ffd060', '#ff8a2a', '#e8501a'], 1.4 + done * 0.3); puff(x0 + Math.random() * HOLE_WIDE, w.y, 3, '#c8b8a0', 1.4, 0.5);
    if (w.loot) spawnDrop(rt, w.hits % 2 ? 'coin' : 'scrap', w.x, w.y - w.h);
    return true;
  } }];
}
/** Run past on a replay, where the shutter is open from the start: it is gone by the time the lava wakes (56-rising.js). */
function wreckFalls(rt) { rt.wreck = null; Sound.sfx('crumble'); }

/* ---------------- the roller shutter ---------------- */
function shutterStep(entry, cleared) {
  const rt = entry.rt;
  if (!entry.geo.shutter) return;
  if (entry.geo.mini) wreckStep(entry);
  const was = rt.shutter;
  rt.shutter = !cleared && !(entry.geo.mini ? rt.burnt : entry.geo.guard ? !rt.enemies.some((e) => e.type === 'security' && !e.dead) : rt.objectiveDone); // (the mailroom's waits for the ghost)
  if (was && !rt.shutter && entry.geo.guard) { Sound.sfx('unlock'); Sound.sfx('portcullis'); }
  rt.shutLift = rt.shutter ? 0 : Math.min(1, (rt.shutLift || 0) + 0.02);
}
function drawShutter(g, entry, cx, cy) {
  const S = entry.geo.shutter;
  if (!S) return;
  const d = painter(g), x = S.c * TILE - cx, y = S.r0 * TILE - cy, all = (S.r1 - S.r0 + 1) * TILE, n = Math.round(all * (1 - (entry.rt.shutLift || 0) * 0.94));
  if (x < -TILE || x > W) return;
  d.r(x + 2, y, 12, n, '#140c1c');
  for (let q = n - 5; q > -5; q -= 5) { const t = Math.max(0, q); d.r(x + 3, y + t, 10, Math.min(4, q + 4 - t), '#7a8094'); d.r(x + 3, y + t, 10, 1, '#a8aec0'); }
  d.r(x + 1, y + n - 3, 14, 3, '#c8a04a');
}

/* ---------------- drawing: the hole. The machine itself and its wreck: 59-printer-art.js ---------------- */
/** Where it went through: a ragged hole, the glow from the files, the burst, and the lava that fills it. */
function drawHole(g, entry, cx, cy) {
  const o = entry.rt.hole;
  if (!o) return;
  const d = painter(g), x = Math.round(o.x0 - cx), n = o.x1 - o.x0, y = Math.round(o.y - cy), s = Math.round(o.z.surf - cy);
  if (x < -n - 20 || x > W + 20 || y > H) return;
  d.r(x, y, n, H - y, '#1c0a10');
  const k = Math.min(1, o.t / HOLE_BOOM);
  for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(255,110,30,' + (0.55 * k * (1 - i / 6)).toFixed(3) + ')'; g.fillRect(x, Math.max(y, H - (i + 1) * 9), n, Math.min(9, H - y)); }
  if (s < H) {
    d.r(x, s, n, H - s, '#e8501a');
    for (let q = 0; q < n; q += 2) { const up = Math.round(Math.sin(q * 0.3 + G.t * 0.07) * 1.2); d.r(x + q, s - 1 + up, 2, 4 - up, '#ff8a2a'); d.r(x + q, s - 1 + up, 2, 1, '#ffd060'); }
  }
  // the broken edge
  for (const [q, w2, h2] of [[0, 3, 6], [3, 3, 3], [n - 3, 3, 5], [n - 6, 3, 2]]) { d.r(x + q, y, w2, h2, '#4a1c20'); d.r(x + q, y, w2, 1, '#6a6474'); }
  const f = o.t - HOLE_BOOM;
  if (f >= 0 && f < 34) { // the burst
    const tall = Math.round(104 * Math.min(1, (f + 3) / 7) * (1 - Math.max(0, f - 12) / 24)), mx = x + n / 2;
    // tongues of flame, tallest in the middle, never the same two frames running
    for (const [half, part, col] of [[14, 1, '#e8501a'], [10, 0.78, '#ff8a2a'], [5, 0.55, '#ffd060']]) for (let q = -half; q < half; q += 2) {
      const u = (q + 1) / half, lick = 0.72 + 0.28 * Math.sin(q * 1.7 + f * 0.9 + half) * Math.sin(q * 0.6 - f * 0.5), hh = tall * part * (1 - u * u * 0.75) * lick, sway = Math.round(Math.sin(f * 0.35 + q * 0.2) * 1.5);
      if (hh > 2) { d.r(mx + q, y + 6 - hh * 0.6, 2, hh * 0.6, col); d.r(mx + q + sway, y + 6 - hh, 2, hh * 0.4 + 1, col); }
    }
  }
}
