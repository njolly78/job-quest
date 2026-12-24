/* ==========================================================================
 * 57-gear.js — RPG growth for the standalone campaign (STANDALONE-PLAN.md, "RPG growth: gear for every class").
 * Each boss beaten opens a gear slot (1 body, 2 hands, 3 legs, 4 the class's item, 5 the back); each slot's piece
 * comes in three versions, chosen per class: Sturdy (survive more), Swift (move and recover faster) and Signature
 * (the class's own move gets better). The Rejection Amulet (the second forge) gives every class a Last Stand, once
 * a level, back again at a checkpoint respawn. Hero levels 3, 5 and 7 give a heart each (JQGame.setLevelHearts, sent
 * with gear off too). Off unless the page calls JQGame.setGear: the job tool never does, so it plays as before. Every
 * number and line is in the tables below (DESIGN-RULES 8.3). All five classes are built (2026-12-19).
 * ======================================================================== */

const GEAR_PATHS = ['sturdy', 'swift', 'signature'];
const GEAR_PATH_NAME = { sturdy: 'STURDY', swift: 'SWIFT', signature: 'SIGNATURE' };
const GEAR_SLOTS = ['BODY', 'HANDS', 'LEGS', 'ITEM', 'BACK'];
const GEAR_REFIT_COST = 40; // coins to change a choice at a blacksmith (user decision 2026-12-19: coins, not scrap)
const LAST_STAND_INV = 90;

// Sturdy and Swift: the same for every class, slot by slot
const GEAR_SHARED = {
  sturdy: [
    { hearts: 1, line: '+1 heart' },
    { invPlus: 30, line: 'After a hit, untouchable 0.5 s longer' },
    { hearts: 1, line: '+1 heart' },
    { flaskPlus: 1, line: 'Each drink heals 1 more heart' },
    { hearts: 1, line: '+1 heart' },
  ],
  swift: [
    { speed: 0.08, line: 'Run 8% faster' },
    { spCd: 0.85, line: 'Your special recharges 15% faster' },
    { jump: 1.04, line: 'Jump a little higher' },
    { speed: 0.08, line: 'Run 8% faster' },
    { airJump: 1, line: 'One extra jump in the air' },
  ],
};
// Signature: each class's own move gets better (STANDALONE-PLAN.md has the table). The special recharges are
// multipliers on SPECIAL_CD (ranger 130 frames, rogue 48, wizard 82, monk 120), so they stack with Swift's.
// The rogue's body piece made the thrown dagger recharge faster until 2026-12-22, when the dash became its special.
const GEAR_SIGNATURE = {
  knight: [
    { burstR: 32, line: 'The charge stuns all within 32 px (was 24)' },
    { chargeDmg: 2, line: 'The shield charge hits for 2 (was 1)' },
    { guard: 1, line: '4 guard pips (was 3)' },
    { reflectDmg: 3, line: 'Shots your shield sends back hit for 3 (was 2)' },
    { shieldDrop: true, line: 'Your down strike lands with a shockwave that stuns' },
  ],
  ranger: [
    { volleyN: 4, line: 'The flip volley fires a 4th arrow, at a second enemy' },
    { pierceN: 1, line: 'Arrows go through the first enemy they hit' },
    { spCd: 0.77, line: 'The flip volley recharges in 1.7 s (was 2.2)' },
    { arrowSlow: 60, line: 'An arrow slows the enemy it hits for 1 s' },
    { seek: 0.06, line: 'Eagle Eye: your arrows curve toward the nearest enemy' },
  ],
  rogue: [
    { spCd: 0.7, line: 'The dash recharges in 0.55 s (was 0.8)' },
    { slipLen: 24, line: 'After a hit, you slip past for 0.4 s (was 0.2)' },
    { backstabMul: 3, line: 'A backstab does triple damage (was double)' },
    { twinDagger: true, line: 'You throw two daggers, one above the other' },
    { shadowstep: true, line: 'Shadowstep: special while a dagger flies takes you to it' },
  ],
  wizard: [
    { burstMul: 1.33, line: "The meteor's burst is a third bigger" },
    { blinkBurst: true, line: 'Blinking leaves a fire burst where you stood' },
    { spCd: 0.8, line: 'The blink recharges in 1.1 s (was 1.4)' },
    { fireBounce: 1, line: 'A piece of the meteor bounces on ahead and bursts again' },
    { arc: true, line: "Arc: a meteor's hit jumps to one more enemy within 48 px" },
  ],
  monk: [
    { quickFinish: true, line: 'The finisher comes after 1 landed jab (was 2)' },
    { reflectDmg: 3, line: 'Shots you punch back hit for 3 (was 2)' },
    { spCd: 0.8, line: 'The dash kick recharges in 1.6 s (was 2)' },
    { punchStun: 15, line: 'A landed punch stuns for 0.25 s (once a second per enemy)' },
    { flurry: true, line: 'Flurry: your finisher hits three times' },
  ],
};
const GEAR_NAMES = {
  knight: [
    ['Iron Breastplate', 'Light Mail', "Knight's Cuirass"],
    ['Iron Gauntlets', 'Riding Gloves', "Charger's Gauntlets"],
    ['Iron Sabatons', 'Courier Boots', "Knight's Greaves"],
    ['Iron Tower Shield', 'Buckler', 'Dragon-Scale Shield'],
    ['Iron Mantle', "Traveler's Cape", 'Banner Cape'],
  ],
  ranger: [
    ['Studded Jerkin', 'Scout Vest', "Warden's Jerkin"],
    ['Hide Bracers', 'Archer Gloves', 'Fletcher Bracers'],
    ['Hide Boots', 'Trail Runners', "Stalker's Boots"],
    ['Yew Longbow', 'Recurve Bow', 'Hawkwing Bow'],
    ['Oilskin Cloak', 'Leaf Cloak', "Warden's Cloak"],
  ],
  rogue: [
    ['Padded Jacket', 'Silk Vest', 'Shadow Jacket'],
    ['Leather Wraps', 'Quick Gloves', "Cutpurse's Gloves"],
    ['Hobnail Boots', 'Soft Boots', 'Silent Boots'],
    ['Heavy Knives', 'Balanced Knives', 'Twin Fangs'],
    ['Wool Scarf', 'Silk Scarf', 'Shadow Scarf'],
  ],
  wizard: [
    ['Quilted Robe', 'Light Robe', 'Arcane Robe'],
    ['Warded Gloves', 'Deft Gloves', 'Spellweave Gloves'],
    ['Thick Boots', 'Skimmer Boots', 'Starstep Boots'],
    ['Oak Staff', 'Willow Wand-Staff', 'Stormglass Staff'],
    ['Warded Mantle', 'Drifting Mantle', 'Starfield Mantle'],
  ],
  monk: [
    ['Quilted Gi', 'Light Gi', 'Master\'s Gi'],
    ['Iron Bracers', 'Cloth Bracers', 'Tiger Bracers'],
    ['Weighted Trousers', 'Running Wraps', 'Crane Trousers'],
    ['Iron Knuckle Wraps', 'Silk Wraps', 'Dragon Wraps'],
    ['Long Sash', 'Wind Sash', 'Flurry Sash'],
  ],
};
const SHIELD_DROP_R = 32; // the knight's Shield Drop: stuns within this many px of where the down strike lands

/** One option's data: { name, line, fx, built }. */
function gearOption(cls, slot, path) {
  const names = GEAR_NAMES[cls], sig = GEAR_SIGNATURE[cls];
  const fx = path === 'signature' ? (sig ? sig[slot] : null) : GEAR_SHARED[path][slot];
  const name = names ? names[slot][GEAR_PATHS.indexOf(path)] : GEAR_PATH_NAME[path][0] + GEAR_PATH_NAME[path].slice(1).toLowerCase() + ' ' + GEAR_SLOTS[slot].toLowerCase();
  return { name, line: fx ? fx.line : 'Not built yet', fx: fx || {}, built: !!fx };
}

/** The paths that count for a class: its choices for each earned slot (null: not chosen yet). */
function gearPathsFor(cls) {
  const G_ = G.gear;
  if (!G_) return [];
  const own = G_.byClass[cls] || [];
  return Array.from({ length: G_.tier }, (_, i) => (GEAR_PATHS.includes(own[i]) ? own[i] : null));
}

const GEAR_FX_NONE = {
  hearts: 0, invPlus: 0, flaskPlus: 0, speed: 0, spCd: 1, jump: 1, airJump: 0, // Sturdy and Swift
  burstR: 0, chargeDmg: 0, guard: 0, reflectDmg: 0, shieldDrop: false, // knight (reflectDmg: the monk's too)
  volleyN: 0, pierceN: 0, arrowSlow: 0, seek: 0, // ranger
  slipLen: 0, backstabMul: 0, twinDagger: false, shadowstep: false, // rogue
  burstMul: 0, blinkBurst: false, fireBounce: 0, arc: false, // wizard
  quickFinish: false, punchStun: 0, flurry: false, // monk
};
const GEAR_FX_MUL = new Set(['spCd', 'jump']); // these multiply; the counts below add; every other number takes the largest
const GEAR_FX_ADD = new Set(['hearts', 'invPlus', 'flaskPlus', 'speed', 'airJump', 'guard']);
let gearFxCache = {};
/** Everything a class's chosen gear adds up to (GEAR_FX_NONE with no gear). An unchosen slot gives nothing. */
function gearFx(cls) {
  if (!G.gear) return GEAR_FX_NONE;
  if (gearFxCache[cls]) return gearFxCache[cls];
  const f = Object.assign({}, GEAR_FX_NONE);
  gearPathsFor(cls).forEach((path, slot) => {
    if (!path) return;
    const o = gearOption(cls, slot, path).fx;
    for (const k of Object.keys(o)) {
      if (k === 'line' || !(k in f)) continue;
      const v = o[k];
      if (typeof v === 'boolean') f[k] = f[k] || v;
      else if (GEAR_FX_MUL.has(k)) f[k] *= v;
      else if (GEAR_FX_ADD.has(k)) f[k] += v;
      else f[k] = Math.max(f[k], v);
    }
  });
  return (gearFxCache[cls] = f);
}
function heroFx() { return G.hero ? gearFx(G.hero.cls) : GEAR_FX_NONE; }
function maxHeartsFor(cls) { return (CLASS_DEFS[cls] || CLASS_DEFS.knight).hearts + (G.levelHearts || 0) + gearFx(cls).hearts; }
function guardMax(h) { return GUARD_MAX + (h && h.cls === 'knight' ? gearFx('knight').guard : 0); }
function specialCd(cls) { return Math.round((SPECIAL_CD[cls] || 0) * gearFx(cls).spCd * (snackOn('energy') ? ENERGY_CD : 1)); } // (58-snacks.js)

/**
 * JQGame.setGear(o): o = { byClass: { knight: ['sturdy', null, ...], ... }, tier: 0-5, amulet, refitCost } or null
 * (no gear: the job tool, or the campaign before gear is live). The hero's hearts and guard follow at once; a raised
 * heart cap fills the new hearts.
 */
function setGearImpl(o) {
  const before = heartsBefore();
  const amuletBefore = !!(G.gear && G.gear.amulet);
  if (!o || typeof o !== 'object') G.gear = null;
  else {
    const byClass = {};
    for (const cls of Object.keys(CLASS_DEFS)) {
      const a = o.byClass && Array.isArray(o.byClass[cls]) ? o.byClass[cls] : [];
      byClass[cls] = Array.from({ length: GEAR_SLOTS.length }, (_, i) => (gearPathOk(a[i]) ? a[i] : null));
    }
    G.gear = {
      byClass, tier: clamp(Math.floor(Number(o.tier) || 0), 0, GEAR_SLOTS.length), amulet: o.amulet === true,
      refitCost: Number.isFinite(o.refitCost) ? Math.max(0, Math.round(o.refitCost)) : GEAR_REFIT_COST,
    };
  }
  gearFxCache = {};
  const drawn = {};
  if (G.gear) for (const cls of Object.keys(CLASS_DEFS)) drawn[cls] = gearPathsFor(cls);
  const changed = setHeroGearPaths(drawn);
  if (amuletBefore !== !!(G.gear && G.gear.amulet)) for (const k of Object.keys(HeroSprites)) { delete HeroSprites[k]; delete HeroFlash[k]; }
  if (G.heroInfo && (changed || !HeroSprites[G.heroInfo.cls])) buildHeroSprites(G.heroInfo.cls);
  heartsFollow(before);
}

/** JQGame.setLevelHearts(n): +n hearts (0-3) from hero levels 3, 5 and 7. Separate from gear, so it works while
 *  gear is off (user request 2026-12-19). The job tool never calls it. */
function setLevelHeartsImpl(n) {
  const before = heartsBefore();
  G.levelHearts = clamp(Math.floor(Number(n) || 0), 0, 3);
  heartsFollow(before);
}
function heartsBefore() { return G.hero ? { max: G.hero.maxHearts, cls: G.hero.cls } : null; }
/** The hero's heart cap and guard follow a change at once; new hearts come full. */
function heartsFollow(before) {
  const h = G.hero;
  if (!h) return;
  const max = maxHeartsFor(h.cls);
  if (before && before.cls === h.cls && max > before.max) h.hearts += max - before.max;
  h.maxHearts = max; h.hearts = Math.min(h.hearts, max);
  h.guard = Math.min(h.guard, guardMax(h));
}
function gearPathOk(p) { return GEAR_PATHS.includes(p); }

/** The first earned slot the current class hasn't chosen for, or -1. */
function missingGearSlot(cls) { return gearPathsFor(cls).indexOf(null); }

/* ---------------- the Rejection Amulet: Last Stand ---------------- */
/** Once a level, the hit that would take the last heart leaves one instead. True if it saved the hero. */
function lastStand(h) {
  if (!G.gear || !G.gear.amulet || !G.run || G.run.lastStand) return false;
  G.run.lastStand = true;
  h.hearts = 1; h.inv = Math.max(h.inv, LAST_STAND_INV);
  floatText(h.x + h.w / 2, h.y - 16, 'LAST STAND', '#ff9ab8', true);
  sparks(h.x + h.w / 2, h.y + 6, 18, ['#ffffff', '#ff9ab8', '#f0c040'], 2.6);
  G.fade = G.fade || { t: 0, len: 16, color: '#ffffff', peak: 3 };
  Sound.sfx('levelup'); shake(3);
  return true;
}

/* ---------------- the knight's Shield Drop ---------------- */
/** The knight's down strike lands with a shockwave: every enemy near the feet is stunned (Signature, back slot). */
function shieldDrop(h) {
  const cx = h.x + h.w / 2, cy = h.y + h.h - 2;
  for (const ent of G.activeList || []) for (const e of ent.rt.enemies) {
    if (e.dead) continue;
    const nx = clamp(cx, e.x, e.x + e.w), ny = clamp(cy, e.y, e.y + e.h);
    if (Math.hypot(nx - cx, ny - cy) <= SHIELD_DROP_R) stunEnemy(e, STUN_MAX);
  }
  for (let k = 0; k < 2; k++) G.particles.push({ ring: true, x: cx, y: cy, vx: 0, vy: 0, r: 4 + k * 6, vr: 2.2, life: 12, max: 12, c: k ? '#f0c040' : '#ffffff' });
  puff(cx, cy, 10, '#e8e0d0', 2.6, 0.5);
  shake(3); Sound.sfx('clink');
}

/* ---------------- the picker: a new piece, or a refit at the blacksmith ---------------- */
/**
 * mode 'earn': the first earned slot this class hasn't chosen for; free, and it must be chosen (Esc does nothing).
 * mode 'refit': any earned slot; up/down picks the slot, a change costs G.gear.refitCost coins (free for a slot not
 * chosen yet), Esc leaves.
 */
function openGearPick(mode, slot) {
  const h = G.hero, cls = h ? h.cls : (G.heroInfo && G.heroInfo.cls) || 'knight';
  const paths = gearPathsFor(cls);
  if (!paths.length) return;
  const s = clamp(slot == null ? Math.max(0, paths.indexOf(null)) : slot, 0, paths.length - 1);
  G.gearPick = { mode, cls, slot: s, sel: Math.max(0, GEAR_PATHS.indexOf(paths[s] || 'signature')), t: 0, note: '', noteT: 0, good: true };
  if (h) h.vx = 0;
  Sound.sfx(mode === 'earn' ? 'levelup' : 'menuSelect');
}

function updateGearPick(P) {
  const k = G.gearPick, paths = gearPathsFor(k.cls);
  k.t++; if (k.noteT > 0) k.noteT--;
  if (k.t < 12) return; // a moment to look before a held key picks
  if (k.mode === 'refit') {
    if (P.pause || P.quit) { G.gearPick = null; Sound.sfx('menuMove'); return; }
    if (P.up || P.down) {
      k.slot = (k.slot + (P.up ? paths.length - 1 : 1)) % paths.length;
      k.sel = Math.max(0, GEAR_PATHS.indexOf(paths[k.slot] || 'signature')); Sound.sfx('menuMove');
    }
  }
  if (P.left) { k.sel = (k.sel + 2) % 3; Sound.sfx('menuMove'); }
  if (P.right) { k.sel = (k.sel + 1) % 3; Sound.sfx('menuMove'); }
  if (P.attack || P.start || P.jump || P.interact) chooseGear(k);
}

function chooseGear(k) {
  const path = GEAR_PATHS[k.sel], cur = gearPathsFor(k.cls)[k.slot];
  const note = (t, good) => { k.note = t; k.noteT = 150; k.good = good; Sound.sfx(good ? 'coin' : 'clink'); };
  if (path === cur) { if (k.mode === 'refit') note('You already wear that one.', false); else G.gearPick = null; return; }
  const cost = k.mode === 'refit' && cur ? G.gear.refitCost : 0;
  if (cost > G.stash.coins) { note('A refit costs ' + cost + ' coins. You have ' + G.stash.coins + '.', false); return; }
  if (cost) { G.stash.coins -= cost; stashChanged(); }
  G.gear.byClass[k.cls][k.slot] = path;
  const o = gearOption(k.cls, k.slot, path);
  setGearImpl(Object.assign({}, G.gear)); // effects, hearts and drawing follow
  emit({ type: 'gearPicked', cls: k.cls, slot: k.slot, path, cost });
  if (G.hero) { sparks(G.hero.x + G.hero.w / 2, G.hero.y + 6, 14, ['#ffffff', '#f0c040', '#7af8ff'], 2.2); }
  if (k.mode === 'refit') { note('Refitted: ' + o.name + (cost ? ' (-' + cost + ' coins)' : '') + '.', true); return; }
  Sound.sfx('forge');
  const next = missingGearSlot(k.cls);
  if (next >= 0) openGearPick('earn', next); else G.gearPick = null;
}

/** The hero in a given option, for the picker: one idle frame, cached. */
const gearPreviewCache = {};
function gearPreview(cls, slot, path) {
  const paths = gearPathsFor(cls).slice(); paths[slot] = path;
  const key = cls + ':' + paths.join(',') + ':' + (G.gear && G.gear.amulet ? 1 : 0);
  if (gearPreviewCache[key]) return gearPreviewCache[key];
  const c = makeCanvas(32, 32);
  heroGearPreview = { cls, paths };
  try { drawHeroFrame(ctx2d(c), cls, 'idle0', 0); } finally { heroGearPreview = null; }
  outlineCanvas(c, '#140c1c');
  return (gearPreviewCache[key] = c);
}

function drawGearPick(g) {
  const k = G.gearPick;
  if (!k) return;
  const d = painter(g), paths = gearPathsFor(k.cls);
  g.fillStyle = 'rgba(10,6,20,0.62)'; g.fillRect(0, 0, W, H);
  const pw = 300, ph = 158, px = (W - pw) / 2, py = 10;
  panel(g, px, py, pw, ph, '#1e1830', '#f0c040');
  const top = k.mode === 'earn' ? 'NEW GEAR · ' + GEAR_SLOTS[k.slot] : 'REFIT GEAR · ' + GEAR_SLOTS[k.slot] + '  (' + (k.slot + 1) + ' OF ' + paths.length + ')';
  drawText(g, top, px + 8, py + 5, '#f0c040');
  drawText(g, k.mode === 'earn' ? 'Choose one' : 'Choose a version', px + 8, py + 13, '#ffffff', { font: 'big' });
  // the three versions, side by side
  const cw = 92, gap = 4, cx0 = px + (pw - (cw * 3 + gap * 2)) / 2, cy = py + 30, ch = 96;
  GEAR_PATHS.forEach((path, i) => {
    const x = cx0 + i * (cw + gap), sel = k.sel === i, o = gearOption(k.cls, k.slot, path), tint = gearTint(k.cls, k.slot, path);
    const wearing = paths[k.slot] === path;
    d.r(x, cy, cw, ch, sel ? '#fff0a0' : '#140c1c'); d.r(x + 1, cy + 1, cw - 2, ch - 2, sel ? '#3a3050' : '#241e36');
    d.r(x + 1, cy + 1, cw - 2, 3, tint.m); d.r(x + 1, cy + 3, cw - 2, 1, tint.d);
    drawText(g, GEAR_PATH_NAME[path], x + cw / 2, cy + 7, sel ? '#fff0a0' : '#b8b0d8', { align: 'center' });
    const img = gearPreview(k.cls, k.slot, path);
    g.drawImage(img, 0, 0, 32, 32, x + cw / 2 - 24, cy + 12, 48, 48);
    drawText(g, fitText(o.name, cw - 6, 'small'), x + cw / 2, cy + 62, '#ffffff', { align: 'center' });
    wrapText(o.line, cw - 8, 'small').slice(0, 3).forEach((l, j) => drawText(g, l, x + 4, cy + 71 + j * 7, o.built ? '#c8f0d0' : '#8a84a0'));
    if (wearing) drawText(g, 'WEARING', x + cw - 3, cy + 7, '#a0ffa0', { align: 'right' });
  });
  const fy = py + ph - 11;
  if (k.noteT > 0) drawText(g, fitText(k.note, pw - 16, 'small'), px + 8, fy, k.good ? '#a0ffa0' : '#ff9a9a');
  else if (k.mode === 'earn') drawText(g, '< > choose   C take it   (change it later at a blacksmith)', px + 8, fy, '#8a84a0');
  else {
    const cost = paths[k.slot] ? G.gear.refitCost : 0;
    drawText(g, 'UP/DN slot  < > choose  C refit ' + (cost ? '(' + cost + ' coins)' : '(free)') + '  ESC leave', px + 8, fy, '#8a84a0');
    drawText(g, G.stash.coins + ' COINS', px + pw - 8, py + 5, '#fff4b0', { align: 'right' });
  }
}
