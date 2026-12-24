/* ==========================================================================
 * 54-armor.js — hits bounce off armor (user request 2026-12-23: "attacks should bounce off armor and have a visual cue
 * and sound as well"; DESIGN-RULES 5.4). One bounce for everything armored: the Gatekeeper's shield from the front, the
 * Technical Golem until it's stunned, the printer while it's shut. No damage gets through.
 *
 * An armored target's hit() returns armorCue(...), which is 'armor' and has already shown and sounded it. What hit it
 * then bounces: a swing throws the hero back a step (armorRecoil), an arrow or a dagger glances off and tumbles away,
 * ice and rock break on it, a meteor bursts against it (glanceOff). Nothing sticks to it, freezes it or pushes it about.
 * ======================================================================== */

const ARMOR_STOP = 3;      // freeze frames: a knock, less than a hit that lands (HIT_TIERS: up to 7)
const ARMOR_GAP = 6;       // frames between two cues on one target, so a flurry rings and doesn't buzz
const ARMOR_WORD = 50;     // and between two BLOCKEDs over it
const ARMOR_FLASH = 11;    // frames the flash on the plate lasts
const ARMOR_RECOIL = { knight: 2.2, monk: 1.8, ranger: 1.6, wizard: 1.6 }; // px a frame at first (startRecoil): 7-9 px in all. Not the rogue:
                           // it slips past what it hits (ROGUE_SLIP), and any step back held it under the club (3 hearts a Gatekeeper became 6)
const ZAP_KEEPER = 45;     // frames a lightning strike on the Gatekeeper's shield stuns it. Ice used to freeze it through the shield (beaten in
                           // 3 s); without that the wizard took 22 s. This gives 10, among the others' 5-11 (54 gives 3 again)
const GLANCE_LIFE = 34;    // frames a glanced arrow tumbles before it's gone
const ARMOR_COLS = ['#ffffff', '#c8e0ff', '#7a9ad0']; // steel blue: damage is white, gold or red, so this can't be read as a hit

/** The cue: a ring of steel, a bright curved flash where it struck, sparks thrown back at the attacker. o: whose armor;
 *  box: its body; dir: the way the attack was going; G.hitAt: where it struck, if the attack said. Returns 'armor'. */
function armorCue(o, box, dir, info) {
  info = info || {};
  if (info.under || (o.armorT != null && G.t - o.armorT < ARMOR_GAP)) return 'armor'; // (a fire patch licking at it says nothing)
  o.armorT = G.t;
  const at = G.hitAt || { x: dir > 0 ? box.x : box.x + box.w, y: box.y + Math.min(box.h / 2, 16) };
  const x = clamp(at.x, box.x, box.x + box.w), y = clamp(at.y, box.y + 2, box.y + box.h - 2);
  G.armorHits = (G.armorHits || []).filter((q) => G.t - q.t < ARMOR_FLASH); G.armorHits.push({ x, y, dir, t: G.t });
  for (let i = 0; i < 10; i++) G.particles.push({ x, y, vx: -dir * (0.8 + Math.random() * 2.6), vy: 0.5 - Math.random() * 2.8, life: 12 + Math.random() * 12, max: 24, c: ARMOR_COLS[i % 3], s: i % 4 ? 1 : 2, g: 0.13 });
  Sound.sfx('armor'); hitstop(ARMOR_STOP); shake(1);
  if (!info.noWord && !(G.t - o.armorWordT <= ARMOR_WORD)) { floatText(box.x + box.w / 2, box.y - 4, 'BLOCKED', '#c8e0ff'); o.armorWordT = G.t; }
  return 'armor';
}

/** The swing bounces: a step back on the ground, a nudge in the air. A dash or a charge carries on, and a down strike
 *  already springs off whatever it meets (pogo). */
function armorRecoil(h) {
  if (!ARMOR_RECOIL[h.cls] || h.dashT > 0 || h.chargeT > 0 || h.pogoT > 0) return;
  if (h.onGround) startRecoil(h, h.atkKind === 'punch1' || h.atkKind === 'punch2' ? MONK_JAB_RECOIL : ARMOR_RECOIL[h.cls]);
  else h.vx = -h.face * 1.5;
}

/** A shot bounces. */
function glanceOff(p, t, dir, cx, cy) {
  if (p.kind === 'firepatch' || p.kind === 'shock' || p.kind === 'boom') { (p.hitRefs = p.hitRefs || new Set()).add(t.ref); return; }
  if (p.kind === 'fire') { // it bursts against the plate: what stands by it is caught, and a great one still leaves its fire on the ground
    sparks(cx, cy, 8, ['#ffa030', '#ff5a1a', '#fff0a0'], 2.2); fireBurst(cx - dir * 4, cy, t.ref, p.big); p.dead = true; return;
  }
  if (p.kind === 'boulder') { boulderLand(cx, t.box.y + t.box.h - 2, t.ref); p.dead = true; return; }
  if (p.kind === 'stone' || p.kind === 'ice') {
    if (G.hero) { G.hero.stormRef = t.ref; G.hero.stormAt = G.t; } // (the string's lightning still knows where to strike)
    for (let i = 0; i < (p.kind === 'ice' ? 9 : 6); i++) G.particles.push({ x: cx, y: cy, vx: -dir * (0.6 + Math.random() * 2), vy: -0.4 - Math.random() * 2, life: 20 + Math.random() * 12, max: 32, c: p.kind === 'ice' ? (i % 2 ? '#bfe8ff' : '#7ac8ff') : i % 2 ? '#f0d0a0' : '#b98a5c', s: 2, g: 0.14 });
    p.dead = true; return;
  }
  p.spent = true; p.life = GLANCE_LIFE; p.fade = 14; p.t = 0; p.light = false;
  p.pierce = false; p.stagger = p.perfect = p.quill = false;
  p.vx = -dir * (1 + Math.random() * 0.8); p.vy = -2.2 - Math.random() * 0.7;
}
/** A glanced shot's flight: up, over and gone. It touches nothing. */
function spentStep(p, gm) {
  p.vy += 0.2 * gm; p.x += p.vx; p.y += p.vy;
  if (--p.life <= 0 || tileAtPx(p.x + p.w / 2, p.y + p.h / 2) === 1) p.dead = true;
}

/** The flash on the plate: a curve of light bulging at the attacker, and a glint where it struck. Over the foes. */
function drawArmorHits(g, cx, cy) {
  if (!G.armorHits || !G.armorHits.length) return;
  const d = painter(g);
  for (const q of G.armorHits) {
    const k = G.t - q.t; if (k < 0 || k >= ARMOR_FLASH) continue;
    const x = Math.round(q.x - cx), y = Math.round(q.y - cy), c = k < 4 ? '#ffffff' : k < 8 ? '#c8e0ff' : '#7a9ad0', H2 = 9 - Math.floor(k / 4);
    for (let i = -H2; i <= H2; i++) d.r(x - q.dir * (4 - Math.round((i * i) / 18)) - (k < 4 ? 1 : 0), y + i, k < 4 ? 3 : k < 8 ? 2 : 1, 1, c);
    if (k < 6) { const n = 7 - k; d.r(x - q.dir * 5 - n, y, n * 2 + 1, 1, '#ffffff'); d.r(x - q.dir * 5, y - n, 1, n * 2 + 1, '#ffffff'); }
  }
}
