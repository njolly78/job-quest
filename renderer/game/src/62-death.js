/* ==========================================================================
 * 62-death.js - the death screen (backlog, built 2026-12-19)
 * When the hero falls, it fades out, the level freezes, and a menu offers:
 *  - TRY AGAIN: back to the last checkpoint with full hearts, and the drinks the hero had when it got there
 *    (58-snacks.js). A boss fight starts over (SPEC 7.10).
 *  - RESTART THE LEVEL: from its start, as if just entered (backlog 2026-12-22, built 2026-12-23).
 *  - RETURN TO MAP.
 * Keys: up/down choose, C / Enter / Space confirm, Q returns to the map. A click on an option picks it.
 * ======================================================================== */
const DEATH_ANIM = 50;        // frames the hero fades out before the menu opens
const DEATH_INPUT_DELAY = 24; // the menu ignores keys this long, so attacks mashed while falling don't pick

function deathRows() { return ['retry', 'restart', 'map']; }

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
  security: 'Escorted from the building.',
};
const NAMED_QUIPS = {
  // bosses
  'Phone Screen Imp': 'The call dropped.',
  'Panel Hydra': 'Zero callbacks.',
  'Technical Golem': 'Failed the whiteboard.',
  'Hiring Manager Dragon': 'Not a culture fit.',
  'Final Round Lich': 'They hired internally.',
  'Ghosting Ghost': 'Left on read.',
  'The Printer': 'Out of order.',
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
  'Rising lava': 'Never moved up.',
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
  closeDeath();
  Sound.sfx('menuSelect');
  if (row === 'map') { toMapImpl(); return; }
  if (row === 'restart') { const id = G.level.zone.id; G.fade = { t: 0, len: 44, color: '#000000', peak: 18, mid: () => { G.stash.place = null; stashChanged(); playZoneImpl(id); } }; return; }
  // try again: a boss fight starts over, so show its bar refilling while the screen fades (SPEC 7.10)
  const b = G.fight && G.fight.boss;
  if (b && !b.dead && !b.dying) {
    const info = BOSS_INFO[b.id] || {};
    G.bossRefill = { t: 0, len: 110, name: info.name || 'The boss', from: b.hp / Math.max(1, b.maxHp) };
  }
  G.fade = { t: 0, len: 44, color: '#000000', peak: 18, mid: respawnAtCheckpoint };
}

/** The options as boxes (drawn, and clickable). */
function deathButtons() {
  const w = 200, x = (W - w) / 2;
  return deathRows().map((id, i) => ({ id, x, y: 72 + i * 18, w, h: 15 }));
}

function deathLabel(id) {
  if (id === 'retry') return 'TRY AGAIN';
  if (id === 'restart') return 'RESTART THE LEVEL';
  return 'RETURN TO MAP';
}

function deathNote(id) {
  const D = G.death;
  if (id === 'retry') return D.inFight ? 'Back at the water cooler. The boss is at full health again.' : G.checkpoint && G.checkpoint.gone ? 'Full hearts, back at the last water cooler.' : 'Full hearts, back at the start.';
  if (id === 'restart') return 'Back to the very start: every foe returns and the clock starts over.' + lossNote();
  const s = G.stash, z = G.level && G.level.zone.id;
  return (s.place && s.place.z === z ? 'Leave the level. You\'ll start from the water cooler when you come back.' : 'Leave the level.') + lossNote();
}
/** What leaving or starting over costs, if anything: the coins not banked yet (58-snacks.js). */
function lossNote() { const n = G.run ? G.run.held : 0; return n ? ' You lose the ' + n + (n > 1 ? ' coins' : ' coin') + ' not banked yet.' : ''; }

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
  deathButtons().forEach((b, i) => {
    const sel = ready && D.sel === i;
    panel(g, b.x, b.y, b.w, b.h, sel ? '#3a3050' : '#221c38', sel ? '#fff0a0' : '#7a70a0');
    drawText(g, deathLabel(b.id), b.x + b.w / 2, b.y + 5, sel ? '#fff0a0' : '#ffffff', { align: 'center' });
  });
  const note = D.noteT > 0 ? D.note : ready ? deathNote(deathRows()[D.sel]) : '';
  if (note) wrapText(note, 260, 'small').slice(0, 2).forEach((ln, i) => drawText(g, ln, W / 2, 139 + i * 8, D.noteT > 0 ? '#ff9a9a' : '#c8c0e0', { align: 'center' }));
  if (ready && G.t % 60 < 44) drawText(g, 'UP/DOWN CHOOSE   X OR ENTER CONFIRM   Q MAP', W / 2, 162, '#8a84a0', { align: 'center' });
}
