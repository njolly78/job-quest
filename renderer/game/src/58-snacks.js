/* ==========================================================================
 * 58-snacks.js — the thermos, the water cooler and the vending machines (user, 2026-12-23; GAME-PLAN.md "Health, snacks
 * and money"). They took the place of potions, bombs, tonics and the 1-4 hotbar.
 *  - THE THERMOS (the company's own: "You can use the company thermos as the flask") is health in a fight: 1 drink of 1 heart, and each upgrade adds 1 to both ("Each flask starts with 1 charge
 *    and heals 1 heart. Each time it is upgraded, it increases the number of hearts and charges by 1"). The hero
 *    stands still to drink; a hit stops it, and the drink is kept. The page says how far it is upgraded (JQGame.setKit).
 *  - THE WATER COOLER stands before a boss: it fills the hearts and the thermos, banks the coins picked up, and remembers
 *    the place if the player leaves. A TIME CLOCK is an ordinary checkpoint: it saves the place and fills nothing.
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
/** The hero steps up to it (not while a boss is after it: that would make every fight endless). */
function useCooler(p, seg) {
  const h = G.hero, thirsty = h.hearts < h.maxHearts || h.drinks < flaskTier();
  h.hearts = h.maxHearts; h.drinks = Math.max(h.drinks, flaskTier());
  if (thirsty) { Sound.sfx('gulp'); Sound.sfx('rest'); floatText(p.x, p.y - 44, 'REFILLED', '#a8e0ff'); p.glug = 60; }
  bankCoins(p.x, p.y - 34);
  if (!G.run || G.run.cleared || zoneIsCleared(seg)) return; // (a level already beaten is always played from its start)
  G.stash.place = { z: seg.zone.id, taken: G.entry.rt.coins.filter((c) => c.taken && c.i != null).map((c) => c.i), coins: G.run.coins, damage: G.run.damage, frames: G.run.frames };
  stashChanged();
}

/** Entering a level the player left from its water cooler: start there, with what they had done. */
function backToPlace(entry, seg) {
  const P = G.stash.place;
  if (!P || P.z !== seg.zone.id || zoneIsCleared(seg)) return null;
  const p = entry.rt.props.find((q) => q.type === 'cooler');
  if (!p) return null;
  p.on = true; p.near = true;
  for (const c of entry.rt.coins) if (P.taken.includes(c.i)) c.taken = true;
  Object.assign(G.run, { coins: P.coins, damage: P.damage, frames: P.frames });
  return { x: p.x, y: p.y };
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
/** A doughnut's heart: the ordinary one in gold. */
let goldHeartC = null;
function goldHeart() {
  if (goldHeartC) return goldHeartC;
  const s = Spr.heart[0].r, c = goldHeartC = makeCanvas(s.width, s.height), g = ctx2d(c);
  g.drawImage(s, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(255,196,40,0.72)'; g.fillRect(1, 1, s.width - 2, s.height - 2); g.globalCompositeOperation = 'source-over';
  return c;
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
  const d = painter(g), glug = p.glug > 0, OL = '#140c1c';
  d.r(x - 7, y - 32, 15, 16, OL); d.r(x - 4, y - 34, 9, 2, OL); d.r(x - 6, y - 31, 13, 14, '#7ac8f0'); d.r(x - 3, y - 33, 7, 2, '#5aa8d8');
  d.r(x - 5, y - 30, 2, 11, '#d8f4ff'); d.r(x + 5, y - 31, 2, 14, '#5aa8d8'); d.r(x - 6, y - 27, 13, 1, '#a8e0ff');
  for (let i = 0; i < (glug ? 4 : 1); i++) { const k = (G.t * (glug ? 0.5 : 0.12) + i * 5) % 13; d.r(x - 1 + ((i * 3) % 5), y - 18 - Math.floor(k), 2, 2, '#e8faff'); }
  d.r(x - 8, y - 16, 17, 16, OL); d.r(x - 7, y - 16, 15, 15, '#e8e4dc'); d.r(x - 7, y - 16, 2, 15, '#ffffff'); d.r(x + 6, y - 16, 2, 15, '#b8b4ac');
  d.r(x - 4, y - 13, 10, 6, '#8a8680'); d.r(x - 3, y - 12, 2, 3, '#e03a3a'); d.r(x + 2, y - 12, 2, 3, '#3a6ac8'); d.r(x - 4, y - 8, 10, 1, '#5a5650');
  d.r(x - 7, y - 2, 15, 1, '#a8a49c');
  if (p.on && G.t % 24 === 0) G.particles.push({ x: p.x + (Math.random() - 0.5) * 12, y: p.y - 30, vx: 0, vy: -0.3, life: 30, max: 30, c: '#c8f0ff', s: 1, g: 0 });
}

/* ---------------- the time clock: a checkpoint ----------------
 * (user 2026-12-24: "there could be an animation punching into the time clock maybe. Don't love it as it is now".) The hero's
 * card goes in, the stamp comes down on it with a clunk and the bell, the lamp turns green; it comes up stamped 5:01, like
 * everybody's, and goes in the rack with the cards of those who never clocked out. It never holds the hero up: only one who
 * is standing there holds the card out (heroPose). */
const PUNCH = { in: 9, out: 17, hold: 46, rack: 60, len: 24 }; // frames: the card in, up again, away to the rack, there; and the arm out
function punchIn(p) {
  const h = G.hero;
  p.punch = 0; p.fromX = clamp(h.x + h.w / 2 + h.face * 6 - p.x, -20, 20); p.fromY = h.y + 10 - p.y; h.punchT = G.t + PUNCH.len;
  Sound.sfx('fwip');
}
function updatePunch(p) {
  if (++p.punch === PUNCH.in) {
    Sound.sfx('punchIn'); shake(1.5);
    puff(p.x, p.y - 20, 5, '#c8d0e0', 2, 0.5); sparks(p.x, p.y - 30, 8, ['#fff0a0', '#ffffff', '#6af08a'], 1.8);
  }
  if (p.punch === PUNCH.out) floatText(p.x, p.y - 74, 'CHECKPOINT', '#fff0a0');
}
/** 5:01, 14 x 7: its colon still blinks. */
function drawFiveOhOne(d, X, Y, c) {
  d.r(X, Y, 4, 1, c); d.r(X, Y + 1, 1, 2, c); d.r(X, Y + 3, 4, 1, c); d.r(X + 3, Y + 4, 1, 2, c); d.r(X, Y + 6, 4, 1, c);
  if (G.t % 60 < 40) { d.r(X + 5, Y + 2, 1, 1, c); d.r(X + 5, Y + 4, 1, 1, c); }
  d.r(X + 7, Y, 4, 1, c); d.r(X + 7, Y + 1, 1, 5, c); d.r(X + 10, Y + 1, 1, 5, c); d.r(X + 7, Y + 6, 4, 1, c);
  d.r(X + 13, Y, 1, 7, c); d.r(X + 12, Y + 1, 1, 1, c);
}
/** On its post, stopped at 5:01, with a rack of cards beside it. Its lamp is red until the hero clocks in. */
function drawTimeClock(g, p, x, y) {
  const d = painter(g), OL = '#140c1c', t = p.on ? (p.punch == null ? PUNCH.rack : p.punch) : -1, on = t >= PUNCH.in, dip = t >= PUNCH.in && t < PUNCH.in + 5 ? 2 : 0, Y = y + dip;
  d.r(x - 3, y - 20, 6, 20, OL); d.r(x - 2, y - 20, 4, 19, '#5a6072'); d.r(x - 2, y - 20, 1, 19, '#8a92a8'); d.r(x - 8, y - 3, 16, 3, OL); d.r(x - 7, y - 3, 14, 2, '#7a8298'); d.r(x - 7, y - 3, 14, 1, '#a8b0c4');
  // the rack: old cards, brown with age, and the hero's on top once it is there
  d.r(x + 11, y - 42, 13, 23, OL); d.r(x + 12, y - 41, 11, 21, '#4a3a30'); d.r(x + 12, y - 41, 11, 1, '#6e5846');
  for (let i = 0; i < 4; i++) { const ry = y - 39 + i * 5, mine = !i && t >= PUNCH.rack; if (i || mine) { d.r(x + 14, ry - (mine ? 2 : i % 2), 7, 4 + (mine ? 1 : 0), mine ? '#fff8e0' : i === 2 ? '#a8926a' : '#8a7654'); d.r(x + 14, ry - (mine ? 2 : i % 2), 7, 1, mine ? '#5a7ab0' : '#6e5c40'); } d.r(x + 13, ry + 2, 9, 1, '#2e221c'); }
  // the clock
  d.r(x - 12, Y - 45, 24, 27, OL); d.r(x - 11, Y - 46, 22, 1, OL); d.r(x - 11, Y - 44, 22, 25, '#7a8498'); d.r(x - 11, Y - 45, 22, 1, '#b8c4d8'); d.r(x - 11, Y - 44, 1, 25, '#a8b4c8'); d.r(x + 9, Y - 44, 2, 25, '#4e5668');
  d.r(x - 9, Y - 43, 18, 11, OL); d.r(x - 8, Y - 42, 16, 9, on ? '#ffe9a8' : '#8a8468'); if (on) d.r(x - 8, Y - 42, 16, 1, '#fff8dc');
  drawFiveOhOne(d, x - 7, Y - 41, on ? '#3a2410' : '#2a2622');
  d.r(x - 3, Y - 49, 6, 4, OL); d.r(x - 2, Y - 48, 4, 3, on ? '#6af08a' : G.t % 70 < 40 ? '#e03a3a' : '#7a2028'); if (on) d.r(x - 1, Y - 48, 1, 1, '#e0ffe8');
  // the card, going in, standing in the mouth, and coming up again
  const card = (cx, cy, w, h, stamp) => {
    d.r(cx - 1, cy - 1, w + 2, h + 2, OL); d.r(cx, cy, w, h, '#fff8e0'); d.r(cx, cy, w, 2, '#5a7ab0');
    if (stamp) { for (let i = 0; i < 3; i++) d.r(cx + 2, cy + 4 + i * 2, w - 4, 1, '#d8cca8'); drawFiveOhOne(d, cx + ((w - 14) >> 1), cy + h - 9, '#d8323e'); }
    else if (h > 5) d.r(cx + 1, cy + 4, w - 2, 1, '#c8b88a');
  };
  if (t >= 0 && t < PUNCH.in) { const u = t / PUNCH.in, x0 = x + p.fromX, y0 = y + p.fromY; card(Math.round(lerp(x0, x - 3, u)), Math.round(lerp(y0, y - 38, u) - Math.sin(u * Math.PI) * 6), 6, 8); }
  if (t >= PUNCH.in && t < PUNCH.out) card(x - 3, Y - 31, 6, 4);
  d.r(x - 10, Y - 30, 20, 11, '#69728a'); d.r(x - 10, Y - 30, 20, 1, '#a8b4c8'); d.r(x - 7, Y - 28, 14, 3, OL); d.r(x - 6, Y - 25, 12, 1, '#b8c4d8'); d.r(x - 1, Y - 23, 3, 1, '#4e5668'); d.r(x, Y - 22, 1, 1, '#4e5668'); // the mouth
  if (t >= PUNCH.out && t < PUNCH.hold) { const u = Math.min(1, (t - PUNCH.out) / 7), h = Math.round(8 + 14 * u), w = Math.round(8 + 12 * u); card(x - (w >> 1), Math.round(Y - 34 - 34 * u + (t < PUNCH.out + 11 && u === 1 ? 2 : 0)), w, h, u === 1); }
  if (t >= PUNCH.hold && t < PUNCH.rack) { const u = (t - PUNCH.hold) / (PUNCH.rack - PUNCH.hold); card(Math.round(lerp(x - 10, x + 14, u)), Math.round(lerp(y - 68, y - 42, u) - Math.sin(u * Math.PI) * 8), Math.round(lerp(20, 7, u)), Math.round(lerp(22, 6, u))); }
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
