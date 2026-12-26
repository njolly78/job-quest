/* ==========================================================================
 * 58-snacks.js — the thermos, the water cooler and the vending machines (user, 2026-12-23; GAME-PLAN.md "Health, snacks
 * and money"). They took the place of potions, bombs, tonics and the 1-4 hotbar.
 *  - THE THERMOS (the company's own: "You can use the company thermos as the flask") is health in a fight: 1 drink of 1 heart, and each upgrade adds 1 to both ("Each flask starts with 1 charge
 *    and heals 1 heart. Each time it is upgraded, it increases the number of hearts and charges by 1"). The hero
 *    stands still to drink; a hit stops it, and the drink is kept. The page says how far it is upgraded (JQGame.setKit).
 *  - THE WATER COOLER is the checkpoint, the only kind there is, and it stands where the hero has earned a rest: past a hard
 *    fight, a mini boss or a long climb (user 2026-12-26: "watercoolers are our souls-like bonfires", "We're essentially building
 *    safe areas"). It fills the hearts and the thermos, banks the coins picked up, and remembers the place if the player leaves.
 *    Before a boss it is a SAFE AREA: the cooler, a vending machine and a bench, always all three and only there.
 *  - THE VENDING MACHINE stands at a level's start and beside its water cooler. A snack costs coins and lasts until that
 *    level is beaten, through every death: one of each a level, from either machine ("I want to ensure players have tools
 *    to beat bosses they get stuck on"). After FALLS_FREE losses to a boss, one comes down the mail tube for nothing.
 * Kept in the stash (58-economy.js): snacks { level id: [ids] }, place, falls.
 * ======================================================================== */

/* ---------------- tuning ---------------- */
const FLASK_TIERS = 3;     // it holds as many drinks as its tier, and each heals as many hearts
// A drink is a choice (user: "Make sure there is a drinking animation so people need to choose when to use it"): the hero
// stands still while the thermos goes up, the hearts come at DRINK_AT, and it is still down on its way for a moment after.
// Another press, or holding the key, takes the next one straight from there ("multiple drinks in a row dark souls style").
const DRINK_UP = 10, DRINK_AT = 30, DRINK_LEN = 40; // frames: at the mouth, the hearts, free again
const DRINK_BUF = 14;      // a press this long before the hero can drink still counts
const SNACK_PRICE = 100;   // coins, every snack (a level's first clear pays for one: CLEAR_BONUS)
const CLEAR_BONUS = 100;
const DOUGHNUT_HEARTS = 2, COFFEE_SPEED = 1.1, COFFEE_JUMP = 1.049 /* 10% higher */, JERKY_PCT = 0.25, ENERGY_CD = 0.75;
const FALLS_FREE = 5;
/** In the order the machines show them. */
const SNACKS = {
  doughnut: { name: 'Doughnut', line: '2 extra hearts on top of yours' },
  coffee: { name: 'Coffee', line: 'Run faster and jump higher' },
  jerky: { name: 'Jerky', line: 'Your attacks hit 25% harder' },
  energy: { name: 'Energy Drink', line: 'Your special is ready 25% sooner' },
};
const SNACK_IDS = Object.keys(SNACKS);
const FREE_ORDER = ['doughnut', 'jerky', 'coffee', 'energy']; // (what helps most against a boss first)

/** JQGame.setKit({ flask: 1-3, snacks: [ids] }): how far the thermos is upgraded, and which snacks the machines hold. */
function setKitImpl(o) {
  o = o || {};
  const before = flaskTier();
  if (o.flask != null) G.flask = clamp(Math.floor(Number(o.flask) || 1), 1, FLASK_TIERS);
  if (Array.isArray(o.snacks)) G.snacksOpen = SNACK_IDS.filter((id) => o.snacks.includes(id));
  if (G.hero && flaskTier() > before) G.hero.drinks += flaskTier() - before;
}

/* ---------------- the thermos ---------------- */
function flaskTier() { return G.flask || 1; }
function flaskHeal() { return flaskTier() + heroFx().flaskPlus; } // (Sturdy gear: 57-gear.js)

/** The hero's step while it drinks (h.drinkT: frames since it started), or the press that starts one. Gives back the input
 *  the rest of the step sees. */
function drinkStep(h, inp) {
  const full = h.hearts >= h.maxHearts;
  if (h.drinkBuf > 0) h.drinkBuf--;
  if (inp.pressed.drink) {
    if (h.drinkT > 0) h.drinkMore = true;
    else if (h.drinks <= 0 || full) { Sound.sfx('clink'); floatText(h.x + h.w / 2, h.y - 12, full ? 'HEARTS FULL' : 'EMPTY', '#a8c8e0'); } else h.drinkBuf = DRINK_BUF;
  }
  if (h.drinkT === 0 && h.drinkBuf > 0 && h.onGround && h.atkT === 0 && h.dashT === 0 && h.backflip === 0 && h.chargeT === 0 && h.stagger === 0 && h.hurtT <= 8 && !(h.freezeT > 0)) {
    h.drinkBuf = 0; h.drinkT = 1; h.drinkMore = false; h.drinkKeep = {}; h.vx = 0;
    cancelCharge(h); Sound.sfx('gulp');
  }
  if (h.drinkT === 0) return inp;
  if (!h.onGround) { h.drinkT = 0; return inp; } // (the floor went: the drink is kept)
  h.drinkT++;
  if (h.drinkT === DRINK_AT) drinkUp(h);
  if (h.drinkT >= DRINK_AT && (h.drinkMore || inp.held.drink) && h.drinks > 0 && h.hearts < h.maxHearts) { // the next one, the thermos still up
    h.drinkT = DRINK_UP; h.drinkMore = false; h.drinkKeep = {}; Sound.sfx('gulp');
  }
  if (h.drinkT > DRINK_LEN - 10) for (const a of HELD_PRESSES) if (inp.pressed[a]) h.drinkKeep[a] = true; // a press near the end counts after it
  if (h.drinkT < DRINK_LEN) return { held: {}, pressed: {} };
  h.drinkT = 0;
  return { ...inp, pressed: { ...inp.pressed, ...h.drinkKeep } };
}
function drinkUp(h) {
  const was = h.hearts, cx = h.x + h.w / 2;
  h.drinks--; h.hearts = Math.min(h.maxHearts, h.hearts + flaskHeal());
  Sound.sfx('rest');
  floatText(cx, h.y - 12, '+' + (h.hearts - was) + ' HEART' + (h.hearts - was > 1 ? 'S' : ''), '#ff9aaa');
  for (let i = 0; i < 10; i++) G.particles.push({ x: cx + (Math.random() - 0.5) * 12, y: h.y + 14, vx: 0, vy: -0.6 - Math.random() * 0.6, life: 30, max: 30, c: i % 2 ? '#7ac8f0' : '#d8f4ff', s: 1, g: 0 });
}
/** The hero's pose while it drinks (HERO_POSES drink0-2): the thermos up, tipped, tipped further, down again. */
function drinkPose(h) { return h.drinkT < DRINK_UP || h.drinkT > DRINK_AT + 3 ? 'drink0' : h.drinkT % 12 < 6 ? 'drink1' : 'drink2'; }

/** The first time it would help, once a session: which key it is. */
function drinkTip(h) {
  if (G.tipDrink || !SCREEN.tips || h.dead > 0 || h.drinks <= 0 || G.message || G.card || h.hearts > Math.max(1, h.maxHearts / 2)) return;
  G.tipDrink = true;
  showMessage('Tip: press V to drink from your thermos. You stand still for a moment, and a hit stops you.', 260);
}

/** Take hearts from the hero: a doughnut's go first. */
function loseHearts(h, n) {
  const extra = Math.min(h.temp, n);
  h.temp -= extra; h.hearts = Math.max(0, h.hearts - (n - extra));
}

/* ---------------- snacks ---------------- */
function snacksIn(zoneId) { return (G.stash && G.stash.snacks[zoneId]) || []; }
/** Is this snack working in the level being played? */
function snackOn(id) { return !!G.level && snacksIn(G.level.zone.id).includes(id); }
function snacksOpen() { return G.snacksOpen || ['doughnut', 'coffee']; }
/** A fresh start or a retry: the doughnut's hearts are back. */
function freshTemp(h) { h.temp = snackOn('doughnut') ? DOUGHNUT_HEARTS : 0; }

function giveSnack(zoneId, id) {
  G.stash.snacks[zoneId] = snacksIn(zoneId).concat([id]);
  stashChanged();
  const h = G.hero;
  if (!h || !G.level || G.level.zone.id !== zoneId) return;
  if (id === 'doughnut') h.temp = DOUGHNUT_HEARTS;
  floatText(h.x + h.w / 2, h.y - 14, SNACKS[id].name.toUpperCase() + '!', '#fff0a0', true);
  sparks(h.x + h.w / 2, h.y + 6, 12, ['#ffffff', '#fff0a0', '#ffb060'], 2);
}

/** A level is beaten: its snacks are eaten, and there's no place to keep in it. */
function levelDone(zoneId) {
  const s = G.stash;
  delete s.snacks[zoneId];
  if (s.place && s.place.z === zoneId) s.place = null;
  if (s.falls && s.falls.z === zoneId) s.falls = null;
}

/* ---------------- coins picked up in a level ---------------- */
/** In hand until the exit or a water cooler, so grabbing the first few and starting over pays nothing. A death keeps them. */
function pocketCoins(n) {
  if (G.run && !G.run.cleared && !isTown(G.run.seg)) G.run.held += n; else addCoins(n);
}
function bankCoins(x, y) {
  const n = G.run ? G.run.held : 0;
  if (!n) return;
  G.run.held = 0; addCoins(n);
  if (x != null) { floatText(x, y, '+' + n + (n > 1 ? ' COINS' : ' COIN'), '#fff4b0'); Sound.sfx('coin'); }
}

/* ---------------- the water cooler ---------------- */
const coolersIn = (rt) => rt.props.filter((q) => q.type === 'cooler');
/** The hero steps up to it (not while a boss is after it: that would make every fight endless). */
function useCooler(p, seg) {
  const h = G.hero, thirsty = h.hearts < h.maxHearts || h.drinks < flaskTier(), rt = G.entry.rt;
  h.hearts = h.maxHearts; h.drinks = Math.max(h.drinks, flaskTier());
  if (thirsty) { Sound.sfx('gulp'); Sound.sfx('rest'); floatText(p.x, p.y - 44, 'REFILLED', '#a8e0ff'); p.glug = 60; }
  bankCoins(p.x, p.y - 34);
  if (!G.run || G.run.cleared || zoneIsCleared(seg)) return; // (a level already beaten is always played from its start)
  G.stash.place = { z: seg.zone.id, at: coolersIn(rt).indexOf(p), gone: G.entry.geo.enemies.map((d, i) => (p.gone && p.gone.has(d) ? i : -1)).filter((i) => i >= 0), posted: [...rt.posted], boss: !!(rt.boss && rt.boss.dead),
    taken: rt.coins.filter((c) => c.taken && c.i != null).map((c) => c.i), coins: G.run.coins, damage: G.run.damage, frames: G.run.frames };
  stashChanged();
}
/** What is beaten already when the hero first gets to a cooler: it stays beaten. What they beat after it is back after a death. */
function foesGone(entry) { return new Set(entry.rt.enemies.filter((e) => e.dead && e.def).map((e) => e.def).concat(entry.geo.enemies.filter((d) => !entry.rt.enemies.some((e) => e.def === d)))); }

/** Entering a level the player left from a water cooler: start there, with what they had done. (A place kept before there were
 *  several to a level doesn't say which: start over.) */
function backToPlace(entry, seg) {
  const P = G.stash.place, rt = entry.rt;
  if (!P || P.z !== seg.zone.id || zoneIsCleared(seg) || !(P.at >= 0)) return null;
  const p = coolersIn(rt)[P.at];
  if (!p) return null;
  p.on = true; p.near = true; p.gone = new Set((P.gone || []).map((i) => entry.geo.enemies[i]).filter(Boolean));
  for (const e of rt.enemies) if (p.gone.has(e.def)) e.dead = true;
  for (const c of rt.coins) if (P.taken.includes(c.i)) c.taken = true;
  for (const i of P.posted || []) if (entry.geo.slots && entry.geo.slots[i]) rt.posted.add(i);
  if (P.boss) bossGone(entry);
  resetRise(rt, p.y); shutHatch(entry, p.y);
  Object.assign(G.run, { coins: P.coins, damage: P.damage, frames: P.frames, slots: rt.posted.size });
  return { x: p.x, y: p.y, gone: p.gone };
}
/** The boss was beaten before the player left, so it is still beaten (a mini boss, or the mailroom's ghost). */
function bossGone(entry) {
  const rt = entry.rt;
  if (!rt.boss) return;
  rt.boss.dead = true; rt.objectiveDone = true;
  if (rt.boss.id === 'printer') printerGone(entry); // (59-printer.js)
}

/** Coins a map leaves lying in set places, and a death past them puts back: hearts ('+' in a drawn map). */
function setHearts(geo) { return (geo.hearts || []).map((p) => ({ kind: 'heart', x: p.x, y: p.y, vx: 0, vy: 0, t: 30, taken: false, set: true })); }
/** Back at a checkpoint: the set hearts taken since it are there again, so a retry has the same help. */
function heartsBack(rt) {
  for (const c of G.run ? G.run.heartsTaken : []) rt.drops.push(Object.assign(c, { taken: false, vx: 0, vy: 0, x: c.x0, y: c.y0 }));
  if (G.run) G.run.heartsTaken = [];
}

/* ---------------- stuck on a boss ---------------- */
function countFall() {
  const b = G.fight && G.fight.boss, z = G.level && G.level.zone.id;
  if (!b || b.dead || b.dying || !z) return;
  const F = G.stash.falls && G.stash.falls.z === z ? G.stash.falls : (G.stash.falls = { z, n: 0, sent: false });
  F.n++;
  stashChanged();
}
/** After FALLS_FREE losses to it, a snack in a mail capsule, once for each boss. Nobody says who sent it. */
function sendCapsule() {
  const F = G.stash.falls, z = G.level.zone.id, cp = G.checkpoint;
  if (!F || F.z !== z || F.sent || F.n < FALLS_FREE || !cp) return;
  F.sent = true;
  const id = FREE_ORDER.find((s) => snacksOpen().includes(s) && !snacksIn(z).includes(s));
  stashChanged();
  if (!id) return;
  G.entry.rt.drops.push({ kind: 'capsule', id, x: cp.x + 34, y: cp.y - 96, vx: 0, vy: 1, t: -30, taken: false });
  Sound.sfx('tube');
}

/* ---------------- the machine's window ---------------- */
/** Which level a machine sells for: the one it stands in, or in a rest stop (and on the map, which shows a rest stop's
 *  snacks with no level loaded) the next one to beat. */
function machineZone() {
  if (G.state !== 'map' && G.level && !isTown(G.level)) return G.level.zone.id;
  const next = G.segs.find((s) => !zoneIsCleared(s));
  return next ? next.zone.id : null;
}
function openMachine() {
  G.shop = { kind: 'machine', zone: machineZone(), sel: 0, t: 0, note: '', noteT: 0, noteGood: true };
  G.hero.vx = 0;
  Sound.sfx('menuSelect');
}
/** Asks first (user 2026-12-24: "create a confirmation window on vending machine selections"); sure: the answer was yes. */
function buySnack(id, sure) {
  const s = G.shop, st = G.stash;
  if (!s.zone) { shopNote('Out of order. The machine in a level still works.', false); Sound.sfx('clink'); return; }
  if (snacksIn(s.zone).includes(id)) { shopNote('Sold out: one of each a level. It lasts until you beat it.', false); Sound.sfx('clink'); return; }
  if (st.coins < SNACK_PRICE) { shopNote('You need ' + SNACK_PRICE + ' coins. You have ' + st.coins + '.', false); Sound.sfx('clink'); return; }
  if (!sure) {
    const text = SNACKS[id].line + '. It lasts until you beat ' + (isTown(G.level) ? 'your next level' : 'this level') + '. It costs ' + SNACK_PRICE + ' coins, and you would have ' + (st.coins - SNACK_PRICE) + ' left.';
    openWindow({ kind: 'ask', title: 'Buy the ' + SNACKS[id].name + '?', text, buttons: [{ id: 'buy', label: 'Buy it' }, { id: 'no', label: 'Not now' }], cancel: 'no', icon: snackIcon(id).c, wait: 12 }) // (78-window.js)
      .then((a) => { if (a && a.id === 'buy' && G.shop === s) buySnack(id, true); });
    return;
  }
  st.coins -= SNACK_PRICE;
  giveSnack(s.zone, id);
  shopNote(SNACKS[id].name + ': lasts until you beat the level, deaths and all.', true);
  Sound.sfx('vend');
}

function drawMachineMenu(g) {
  const s = G.shop, st = G.stash, rows = shopRows(), pw = 232, ph = 48 + rows.length * 13, px = (W - pw) / 2, py = 34, d = painter(g);
  g.fillStyle = 'rgba(10,6,20,0.55)'; g.fillRect(0, 0, W, H);
  panel(g, px, py, pw, ph, '#1e1830', '#7ac8f0');
  drawText(g, 'VENDING MACHINE', px + 8, py + 6, '#ffffff', { font: 'big' });
  const co = String(st.coins);
  drawText(g, co, px + pw - 8, py + 8, '#fff4b0', { align: 'right' });
  g.drawImage(purseIcon().c, px + pw - 18 - textWidth(co, 'small'), py + 7);
  const seg = isTown(G.level) && s.zone ? segById(s.zone) : null;
  drawText(g, fitText(seg ? 'For your next level: ' + seg.company : 'One of each a level. It lasts until you beat it.', pw - 16, 'small'), px + 8, py + 18, '#a8d8f0');
  const had = snacksIn(s.zone), open = snacksOpen();
  let y = py + 30;
  rows.forEach((id, i) => {
    const sel = s.sel === i;
    if (sel) { d.r(px + 5, y - 2, pw - 10, 13, '#3a3050'); d.r(px + 5, y - 2, 1, 13, '#fff0a0'); }
    if (id === 'leave') { drawText(g, 'LEAVE', px + 22, y + 2, sel ? '#fff0a0' : '#b8b0d8'); return; }
    const gone = had.includes(id), dim = gone || !open.includes(id);
    g.globalAlpha = dim ? 0.4 : 1;
    g.drawImage(snackIcon(id).c, px + 9, y - 1);
    drawText(g, SNACKS[id].name, px + 22, y + 2, sel ? '#ffffff' : '#d8d0ff');
    drawText(g, SNACKS[id].line, px + 76, y + 2, '#c8c0e0');
    g.globalAlpha = 1;
    drawText(g, gone ? 'YOURS' : String(SNACK_PRICE), px + pw - 9, y + 2, gone ? '#a0ffa0' : st.coins >= SNACK_PRICE ? '#fff4b0' : '#a87070', { align: 'right' });
    y += 13;
  });
  if (s.noteT > 0) drawText(g, fitText(s.note, pw - 16, 'small'), px + 8, py + ph - 9, s.noteGood ? '#a0ffa0' : '#ff9a9a');
  else drawText(g, 'UP/DOWN choose   X buy   ESC leave', px + 8, py + ph - 9, '#6a6488');
}

/* ---------------- drawing ---------------- */
/** 10x10 icons: the machines' window, the readout, the capsule. */
function snackIcon(id) {
  return econSprite('snack|' + id, 8, 9, (d, x, y) => {
    switch (id) {
      case 'doughnut': d.disk(x + 4, y + 4, 4, '#d8954a'); d.disk(x + 4, y + 3, 3, '#ff8ab8'); d.r(x + 3, y + 3, 2, 2, '#2a1a20'); d.p(x + 1, y + 2, '#fff0a0'); d.p(x + 6, y + 2, '#8af0ff'); d.p(x + 3, y + 1, '#ffffff'); d.p(x + 6, y + 5, '#ffffff'); break;
      case 'coffee': d.r(x + 1, y + 2, 6, 7, '#f0ece0'); d.r(x + 1, y + 1, 6, 1, '#8a5a3a'); d.r(x, y + 2, 8, 1, '#ffffff'); d.r(x + 1, y + 5, 6, 2, '#8a5a3a'); d.p(x + 3, y, '#c8c0b0'); d.p(x + 5, y, '#c8c0b0'); break;
      case 'jerky': d.r(x + 1, y + 1, 3, 7, '#8a3a24'); d.r(x + 4, y + 2, 3, 6, '#6a2a1a'); d.r(x + 1, y + 1, 1, 6, '#c8603a'); d.r(x + 5, y + 3, 1, 3, '#a84a2a'); d.p(x + 3, y + 8, '#6a2a1a'); break;
      case 'energy': d.r(x + 2, y, 4, 1, '#c8d0e0'); d.r(x + 1, y + 1, 6, 7, '#2ab86a'); d.r(x + 1, y + 1, 1, 7, '#8af0b0'); d.r(x + 2, y + 8, 4, 1, '#c8d0e0'); d.r(x + 4, y + 2, 1, 2, '#fff0a0'); d.r(x + 3, y + 4, 2, 1, '#fff0a0'); d.r(x + 3, y + 5, 1, 2, '#fff0a0'); break;
      default: d.r(x, y, 8, 9, '#ff00ff');
    }
  });
}
/** A doughnut's heart: iced pink, sprinkles and all (user 2026-12-26). Pale, so that it can't be taken for a red one. */
let icedHeartC = null;
function icedHeart() {
  if (icedHeartC) return icedHeartC;
  const s = Spr.heart[0].r, c = icedHeartC = makeCanvas(s.width, s.height), g = ctx2d(c), d = painter(g);
  g.drawImage(s, 0, 0);
  const im = g.getImageData(0, 0, s.width, s.height), p = im.data;
  for (let i = 0; i < p.length; i += 4) if (p[i + 3] && p[i] > 120) { const lit = p[i + 1] > 120; p[i] = 255; p[i + 1] = lit ? 255 : 156; p[i + 2] = lit ? 255 : 208; }
  g.putImageData(im, 0, 0);
  d.p(4, 3, '#fff0a0'); d.p(6, 2, '#5ac8f0'); d.p(3, 4, '#ff5a9a'); d.p(5, 5, '#ffffff');
  return c;
}
/** The doughnut, close up. 46 x 40, x and y its middle. */
function drawBigDoughnut(g, x, y) {
  const d = painter(g), O = '#140c1c', ring = (rx, ry, c, dy) => d.ellipse(x, y + (dy || 0), rx, ry, c);
  ring(23, 19, O); ring(22, 18, '#a86428'); ring(22, 16, '#d8954a', -1); ring(20, 14, '#ff8ab8', -3); ring(19, 11, '#ffa8cc', -5);
  ring(8, 6, O, -2); ring(7, 5, '#6a3a18', -2); ring(7, 4, '#1e1830', -1);
  [[-15, -5, '#fff0a0'], [-11, -11, '#5ac8f0'], [-3, -14, '#ffffff'], [6, -13, '#8af0a8'], [13, -8, '#fff0a0'], [15, -1, '#ffffff'], [10, 5, '#5ac8f0'], [1, 7, '#fff0a0'], [-8, 5, '#ffffff'], [-14, 1, '#8af0a8']].forEach(([a, b, c], i) => d.r(x + a, y + b, i % 2 ? 1 : 3, i % 2 ? 3 : 1, c));
}

/** The company thermos: brushed steel, a red band with the company's mark, its cup for a lid. 8 x 12. */
function drawThermos(d, x, y, full) {
  const OL = '#140c1c';
  d.r(x + 1, y, 6, 3, OL); d.r(x + 2, y, 4, 2, '#3a4458'); d.r(x + 2, y, 1, 2, '#7a88a4');
  d.r(x, y + 2, 8, 10, OL); d.r(x + 1, y + 3, 6, 8, full ? '#a8b4c8' : '#6a7080'); d.r(x + 1, y + 3, 1, 8, full ? '#f0f6ff' : '#8a90a0'); d.r(x + 6, y + 3, 1, 8, full ? '#6a7890' : '#4a5060');
  d.r(x + 1, y + 5, 6, 3, full ? '#d83a4a' : '#7a3a44'); d.r(x + 3, y + 6, 2, 1, '#fff0d0');
}

/** Bottom left: the thermos and its drinks, and over it the snacks working in this level. */
function drawKit(g) {
  const h = G.hero, d = painter(g), y = H - 16, max = Math.max(flaskTier(), h.drinks);
  d.r(4, y - 2, 14, 16, '#140c1c'); d.r(5, y - 1, 12, 14, h.drinks > 0 ? '#2a2440' : '#1e1a2c');
  drawThermos(d, 7, y, h.drinks > 0);
  drawText(g, 'V', 20, y - 1, h.drinks > 0 ? '#c8b8e0' : '#5a5470', { outline: '#140c1c' });
  for (let i = 0; i < max; i++) { d.r(20 + i * 6, y + 7, 5, 5, '#140c1c'); d.r(21 + i * 6, y + 8, 3, 3, i < h.drinks ? '#7ac8f0' : '#3a3450'); }
  if (G.level) snacksIn(isTown(G.level) ? machineZone() : G.level.zone.id).forEach((id, i) => g.drawImage(snackIcon(id).c, 4 + i * 12, y - 14));
}

/** A water cooler, twice the size of an office one's picture: nobody should walk past it. */
function drawCooler(g, p, x, y) {
  drawWallClock(g, x, y, !(G.entry && G.entry.geo.map));
  const d = painter(g), glug = p.glug > 0, OL = '#140c1c';
  d.r(x - 7, y - 32, 15, 16, OL); d.r(x - 4, y - 34, 9, 2, OL); d.r(x - 6, y - 31, 13, 14, '#7ac8f0'); d.r(x - 3, y - 33, 7, 2, '#5aa8d8');
  d.r(x - 5, y - 30, 2, 11, '#d8f4ff'); d.r(x + 5, y - 31, 2, 14, '#5aa8d8'); d.r(x - 6, y - 27, 13, 1, '#a8e0ff');
  for (let i = 0; i < (glug ? 4 : 1); i++) { const k = (G.t * (glug ? 0.5 : 0.12) + i * 5) % 13; d.r(x - 1 + ((i * 3) % 5), y - 18 - Math.floor(k), 2, 2, '#e8faff'); }
  d.r(x - 8, y - 16, 17, 16, OL); d.r(x - 7, y - 16, 15, 15, '#e8e4dc'); d.r(x - 7, y - 16, 2, 15, '#ffffff'); d.r(x + 6, y - 16, 2, 15, '#b8b4ac');
  d.r(x - 4, y - 13, 10, 6, '#8a8680'); d.r(x - 3, y - 12, 2, 3, '#e03a3a'); d.r(x + 2, y - 12, 2, 3, '#3a6ac8'); d.r(x - 4, y - 8, 10, 1, '#5a5650');
  d.r(x - 7, y - 2, 15, 1, '#a8a49c');
  if (p.on && G.t % 24 === 0) G.particles.push({ x: p.x + (Math.random() - 0.5) * 12, y: p.y - 30, vx: 0, vy: -0.3, life: 30, max: 30, c: '#c8f0ff', s: 1, g: 0 });
}

/* ---------------- a place to rest: the clock over the cooler, and the bench ---------------- */
/** 5:01, 14 x 7: its colon still blinks. */
function drawFiveOhOne(d, X, Y, c) {
  d.r(X, Y, 4, 1, c); d.r(X, Y + 1, 1, 2, c); d.r(X, Y + 3, 4, 1, c); d.r(X + 3, Y + 4, 1, 2, c); d.r(X, Y + 6, 4, 1, c);
  if (G.t % 60 < 40) { d.r(X + 5, Y + 2, 1, 1, c); d.r(X + 5, Y + 4, 1, 1, c); }
  d.r(X + 7, Y, 4, 1, c); d.r(X + 7, Y + 1, 1, 5, c); d.r(X + 10, Y + 1, 1, 5, c); d.r(X + 7, Y + 6, 4, 1, c);
  d.r(X + 13, Y, 1, 7, c); d.r(X + 12, Y + 1, 1, 1, c);
}
/** The office clock over a cooler, stopped at 5:01 like every other, and the warm light of a break room under it. Where there is
 *  no wall to hang it on it has a post of its own. dim: over a desk (`K` in a map's deco), with no light of its own. */
function drawWallClock(g, x, y, post, dim) {
  const d = painter(g), O = '#140c1c';
  if (!dim) for (let q = 0; q < 58; q += 2) { g.globalAlpha = 0.075 * (1 - q / 80); d.r(x - 12 - Math.round(q * 0.34), y - 58 + q, 24 + Math.round(q * 0.34) * 2, 2, '#ffd890'); }
  g.globalAlpha = 1;
  if (post) { d.r(x - 13, y - 56, 3, 56, O); d.r(x - 12, y - 56, 1, 56, '#7a8298'); d.r(x - 16, y - 2, 9, 2, O); }
  d.r(x - 11, y - 62, 22, 15, O); d.r(x - 10, y - 61, 20, 13, '#7a8498'); d.r(x - 10, y - 61, 20, 1, '#b8c4d8'); d.r(x - 9, y - 60, 18, 11, O); d.r(x - 8, y - 59, 16, 9, '#ffe9a8');
  drawFiveOhOne(d, x - 7, y - 58, '#3a2410');
}

const BENCH_REACH = 13, BENCH_WAIT = 110; // px from its middle; frames of standing still before the hero sits down
/** The hero stands still by a bench: they sit. Any key gets them up again at once, and it does nothing else (user 2026-12-26). */
function benchStep(h, inp) {
  const b = G.entry && !G.fight && G.entry.rt.props.find((p) => p.type === 'bench' && heroNear(p.x, p.y, BENCH_REACH, 8));
  const busy = !b || !h.onGround || Math.abs(h.vx) > 0.05 || h.atkT > 0 || h.hurtT > 0 || h.drinkT > 0 || h.stagger > 0 || h.blocking || h.dashT > 0
    || Object.keys(inp.held).some((k) => inp.held[k]) || Object.keys(inp.pressed).some((k) => inp.pressed[k]);
  h.sitT = busy ? 0 : (h.sitT || 0) + 1;
  if (h.sitT === BENCH_WAIT) { h.face = 1; Sound.sfx('land'); }
}
const sitting = (h) => h.sitT >= BENCH_WAIT;
/** A wooden bench, low enough to sit on: 32 px wide, its seat 4 up. */
function drawBench(g, p, x, y) {
  const d = painter(g), O = '#140c1c';
  for (const q of [-12, 9]) { d.r(x + q - 1, y - 15, 5, 15, O); d.r(x + q, y - 14, 3, 13, '#4a5062'); d.r(x + q, y - 14, 1, 13, '#7a8298'); }
  for (const q of [15, 11]) { d.r(x - 16, y - q - 1, 32, 5, O); d.r(x - 15, y - q, 30, 3, '#9a6a3c'); d.r(x - 15, y - q, 30, 1, '#c8945a'); }
  d.r(x - 16, y - 6, 32, 5, O); d.r(x - 15, y - 5, 30, 3, '#a87444'); d.r(x - 15, y - 5, 30, 1, '#d8a468');
}

/** A vending machine: what it still holds is lit, a snack already had leaves its coil dark. */
function drawMachine(g, p, x, y) {
  const d = painter(g), OL = '#140c1c', zone = G.level ? machineZone() : null, had = snacksIn(zone), open = snacksOpen(), hum = G.t % 210 < 4;
  d.r(x - 13, y - 41, 27, 41, OL); d.r(x - 12, y - 40, 25, 39, '#a8324a'); d.r(x - 12, y - 40, 2, 39, '#d85a6a'); d.r(x + 11, y - 40, 2, 39, '#6a1a30');
  d.r(x - 10, y - 38, 21, 5, hum ? '#c8b070' : '#fff0a0'); for (let i = 0; i < 5; i++) d.r(x - 8 + i * 4, y - 37, 2, 3, '#a8324a');
  d.r(x - 10, y - 31, 15, 22, OL); d.r(x - 9, y - 30, 13, 20, hum ? '#1a2436' : '#2a3a5a');
  SNACK_IDS.forEach((id, i) => {
    const bx = x - 9 + (i % 2) * 7, by = y - 30 + (i >> 1) * 10, there = zone && open.includes(id) && !had.includes(id);
    d.r(bx, by + 9, 6, 1, '#6a7a9a');
    if (there) { d.r(bx, by, 6, 9, '#4a6a9a'); g.drawImage(snackIcon(id).c, 2, 1, 6, 9, bx, by, 6, 9); } else { d.r(bx, by, 6, 9, '#141a28'); for (let q = 0; q < 3; q++) d.r(bx + 1 + q * 2, by + 5, 1, 3, '#3a4460'); }
  });
  d.r(x + 6, y - 30, 4, 6, '#3a1420'); d.r(x + 7, y - 29, 2, 1, '#6af08a'); d.r(x + 7, y - 27, 2, 2, '#c8b8a0'); d.r(x + 7, y - 21, 2, 4, OL); d.r(x + 7, y - 20, 1, 2, '#f0c040');
  d.r(x - 9, y - 7, 17, 5, OL); d.r(x - 8, y - 6, 15, 1, '#4a4a5a');
}

/** What fell down the tube: a brass capsule with a snack in it. */
function drawCapsule(g, c, x, y) {
  const d = painter(g);
  d.r(x - 6, y - 11, 12, 15, '#140c1c'); d.r(x - 5, y - 10, 10, 13, '#c8e8f0'); g.drawImage(snackIcon(c.id).c, x - 5, y - 9);
  d.r(x - 5, y - 10, 10, 2, '#d8a040'); d.r(x - 5, y + 1, 10, 2, '#d8a040'); d.r(x - 5, y - 10, 10, 1, '#fff0a0'); d.r(x - 4, y - 7, 1, 7, '#ffffff');
}
