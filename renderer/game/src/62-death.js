/* ==========================================================================
 * 62-death.js - the death screen and the Angel Feather (backlog, built 2026-12-19)
 * When the hero falls, it fades out, the level freezes, and a menu offers:
 *  - TRY AGAIN: back to the last checkpoint flag with full hearts. A boss fight starts over (SPEC 7.10).
 *  - USE ANGEL FEATHER: rise where you fell (on the last safe ground after a pit) with full hearts. A boss keeps
 *    the damage done. Uses one feather from the hotbar; once per visit to a level.
 *  - RETURN TO MAP.
 * Keys: up/down choose, C / Enter / Space confirm, Q returns to the map. A click on an option picks it.
 * ======================================================================== */
const DEATH_ANIM = 50;        // frames the hero fades out before the menu opens
const DEATH_INPUT_DELAY = 24; // the menu ignores keys this long, so attacks mashed while falling don't pick
const FEATHER_INV = 120;      // frames (2 s) nothing can hurt the hero after a feather revive

function featherCount() { return G.stash.hotbar.reduce((n, s) => n + (s && s.id === 'feather' ? s.n : 0), 0); }

/** Why the feather can't be used right now, or '' if it can. */
function featherBlock() {
  if (G.run && G.run.featherUsed) return 'You already used a feather in this level.';
  if (!featherCount()) return 'You have no Angel Feather. Merchants at rest stops sell them.';
  return '';
}

function deathRows() { return ['retry', 'feather', 'map']; }

/**
 * A line for whatever took the last heart, shown under its name (user request 2026-12-19: "Death message should be
 * more interesting"; then "Keep it to 4 words or less"). Enemies by type (elites share their type's line), bosses and
 * hazards by name, and the pit. Keep each at 4 words or fewer.
 */
const FOE_QUIPS = {
  slime: 'Filtered out by keyword.',
  bat: 'Lacked synergy.',
  ghost: 'Left on read.',
  bot: 'Did not meet requirements.',
  goblin: 'Offer rescinded.',
  wisp: 'Marked as spam.',
  keeper: 'Stopped at reception.',
  intern: 'Paid in exposure.',
  spider: 'Lost in paperwork.',
  mimic: 'It was a scam.',
  warlock: 'Position eliminated.',
};
const NAMED_QUIPS = {
  // bosses
  'Phone Screen Imp': 'The call dropped.',
  'Panel Hydra': 'Zero callbacks.',
  'Technical Golem': 'Failed the whiteboard.',
  'Hiring Manager Dragon': 'Not a culture fit.',
  'Final Round Lich': 'They hired internally.',
  'Ghosting Ghost': 'Left on read.',
  // hazards
  'Falling stalactites': 'The deal fell through.',
  'Crumbling ledges': 'The opportunity crumbled.',
  'Rolling logs': 'Lost in the pipeline.',
  'Thorn bushes': 'A thorny reference check.',
  Quicksand: 'Stuck in the process.',
  'Dust devils': 'Blown off.',
  'Falling icicles': 'Given the cold shoulder.',
  'Rolling snowballs': 'Snowed under.',
  'Poison gas geysers': 'A toxic workplace.',
  'Lightning strikes': 'Hiring freeze.',
  'Falling rubble': 'Restructured.',
  'Spike traps': 'A sharp no.',
  'Wall flame jets': 'Fired.',
  'Swinging blades': 'Cut in layoffs.',
  'Ember drips': 'Got burned.',
  'Lava trough': 'Burned out.',
  'A bottomless pit': 'Gap in your resume.',
};
function deathQuip(by) {
  if (!by) return '';
  if (NAMED_QUIPS[by]) return NAMED_QUIPS[by];
  for (const t of Object.keys(FOE_QUIPS)) if (ENEMY_INFO[t] && by.endsWith(ENEMY_INFO[t].name)) return FOE_QUIPS[t];
  return '';
}

function openDeath() {
  const b = G.fight && G.fight.boss;
  // by: what took the last heart (hurtHero / pitFall record it; user request 2026-12-19)
  G.death = { t: 0, sel: 0, note: '', noteT: 0, inFight: !!(b && !b.dead && !b.dying), by: (G.hero && G.hero.lastHitBy) || '' };
  G.card = null; G.bossCard = null; G.fightBanner = null; G.message = null; // the screen is the menu's
  Sound.setDuck(true);
}

function closeDeath() { G.death = null; Sound.setDuck(false); }

function updateDeath(P) {
  const D = G.death;
  D.t++;
  if (D.noteT > 0) D.noteT--;
  if (D.t < DEATH_INPUT_DELAY) return;
  const rows = deathRows();
  if (P.quit) { chooseDeath('map'); return; }
  if (P.up || P.left) { D.sel = (D.sel + rows.length - 1) % rows.length; Sound.sfx('menuMove'); }
  if (P.down || P.right) { D.sel = (D.sel + 1) % rows.length; Sound.sfx('menuMove'); }
  if (P.attack || P.start || P.jump || P.interact) chooseDeath(rows[D.sel]);
}

function chooseDeath(row) {
  const D = G.death;
  if (!D) return;
  if (row === 'feather') {
    const why = featherBlock();
    if (why) { D.note = why; D.noteT = 150; Sound.sfx('clink'); return; }
    closeDeath();
    featherRevive();
    return;
  }
  closeDeath();
  Sound.sfx('menuSelect');
  if (row === 'map') { toMapImpl(); return; }
  // try again: a boss fight starts over, so show its bar refilling while the screen fades (SPEC 7.10)
  const b = G.fight && G.fight.boss;
  if (b && !b.dead && !b.dying) {
    const info = BOSS_INFO[b.id] || {};
    G.bossRefill = { t: 0, len: 110, name: info.name || 'The boss', from: b.hp / Math.max(1, b.maxHp) };
  }
  G.fade = { t: 0, len: 44, color: '#000000', peak: 18, mid: respawnAtCheckpoint };
}

/** The Angel Feather: full hearts where the hero fell, and the fight (if any) carries on. */
function featherRevive() {
  const h = G.hero, bar = G.stash.hotbar;
  const i = bar.findIndex((s) => s && s.id === 'feather');
  if (i < 0) return;
  bar[i].n--;
  if (bar[i].n <= 0) bar[i] = null;
  stashChanged();
  if (G.run) G.run.featherUsed = true;
  if (h.y >= WORLD_H - 2) { const s = h.safe; h.x = s.x - h.w / 2; h.y = s.y - h.h; } // fell in a pit: the last safe ground
  h.dead = 0; h.hearts = h.maxHearts; h.inv = FEATHER_INV; h.hurtT = 0; h.vx = 0; h.vy = -1.5;
  h.onMover = null; h.dashT = 0; h.backflip = 0; h.chargeT = 0; h.stagger = 0; h.shieldCd = 0; h.guard = guardMax(h);
  h.guardWait = 0; h.guardRegen = 0; h.slowT = 0; h.sinkT = 0; h.dropT = 0;
  G.projectiles = G.projectiles.filter((p) => p.friendly); // a moment's peace
  const cx = h.x + h.w / 2, cy = h.y + h.h / 2;
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    G.particles.push({ x: cx, y: cy, vx: Math.cos(a) * 1.6, vy: Math.sin(a) * 1.6 - 0.6, life: 34, max: 34, c: k % 2 ? '#ffffff' : '#fff0a0', s: 2, g: -0.02 });
  }
  sparks(cx, cy, 16, ['#ffffff', '#fff0a0', '#ffd060'], 2.4);
  floatText(cx, h.y - 14, 'REVIVED!', '#fff0a0', true);
  Sound.sfx('rest'); Sound.sfx('whoosh');
}

/** The options as boxes (drawn, and clickable). */
function deathButtons() {
  const w = 200, x = (W - w) / 2;
  return deathRows().map((id, i) => ({ id, x, y: 70 + i * 19, w, h: 15 }));
}

function deathLabel(id) {
  if (id === 'retry') return 'TRY AGAIN FROM THE LAST FLAG';
  if (id === 'feather') return 'USE ANGEL FEATHER (' + featherCount() + ')';
  return 'RETURN TO MAP';
}

function deathNote(id) {
  const D = G.death;
  if (id === 'retry') return D.inFight ? 'The fight starts over: the boss is back to full health.' : 'Full hearts, back at the last checkpoint flag.';
  if (id === 'feather') return featherBlock() || (D.inFight ? 'Rise right here with full hearts. The boss keeps the damage you did.' : 'Rise right here with full hearts. Once per level.');
  return 'Leave the level. Your coins, scrap and items are kept.';
}

function drawDeath(g) {
  const D = G.death;
  if (!D) return;
  const k = clamp(D.t / 20, 0, 1);
  g.fillStyle = 'rgba(8,6,20,' + (0.84 * k).toFixed(3) + ')'; g.fillRect(0, 0, W, H);
  if (k < 0.3) return;
  const ready = D.t >= DEATH_INPUT_DELAY;
  drawText(g, 'YOU FELL', W / 2, 16, '#ff8a9a', { align: 'center', font: 'big', scale: 2, outline: '#140c1c' });
  if (D.by) {
    const lbl = 'TAKEN OUT BY ', name = D.by.toUpperCase(), lw = textWidth(lbl, 'small'), x0 = Math.round(W / 2 - (lw + textWidth(name, 'small')) / 2);
    drawText(g, lbl, x0, 40, '#a8a0c8');
    drawText(g, name, x0 + lw, 40, '#ffd890', { outline: '#140c1c' });
    const quip = deathQuip(D.by);
    if (quip) wrapText('"' + quip + '"', 290, 'small').slice(0, 2).forEach((ln, i, a) => drawText(g, ln, W / 2, (a.length > 1 ? 50 : 53) + i * 8, '#d8d0ff', { align: 'center' }));
    else drawText(g, 'Heroes always get back up.', W / 2, 52, '#d8d0ff', { align: 'center' });
  } else drawText(g, 'Heroes always get back up.', W / 2, 46, '#d8d0ff', { align: 'center' });
  const blocked = featherBlock();
  deathButtons().forEach((b, i) => {
    const sel = ready && D.sel === i, off = b.id === 'feather' && !!blocked;
    panel(g, b.x, b.y, b.w, b.h, sel ? '#3a3050' : '#221c38', sel ? '#fff0a0' : off ? '#4a4460' : '#7a70a0');
    if (b.id === 'feather') { if (off) g.globalAlpha = 0.45; g.drawImage(itemIcon('feather').c, b.x + 6, b.y + 3); g.globalAlpha = 1; }
    drawText(g, deathLabel(b.id), b.x + b.w / 2, b.y + 5, off ? '#7a7490' : sel ? '#fff0a0' : '#ffffff', { align: 'center' });
  });
  const note = D.noteT > 0 ? D.note : ready ? deathNote(deathRows()[D.sel]) : '';
  if (note) wrapText(note, 260, 'small').slice(0, 2).forEach((ln, i) => drawText(g, ln, W / 2, 132 + i * 8, D.noteT > 0 ? '#ff9a9a' : '#c8c0e0', { align: 'center' }));
  if (ready && G.t % 60 < 44) drawText(g, 'UP/DOWN CHOOSE   C OR ENTER CONFIRM   Q MAP', W / 2, 162, '#8a84a0', { align: 'center' });
}
