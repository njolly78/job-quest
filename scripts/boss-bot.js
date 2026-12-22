// Dev-only balance bot (not shipped): fights a boss with a class in the dev harness and times it.
// Use: copy this file into test-saves/, open http://127.0.0.1:5178/game/dev.html (node scripts/preview.js), then in the console:
//   (0, eval)(await fetch("/__test-saves/boss-bot.js", { cache: "no-store" }).then((r) => r.text()));
//   __fight("golem", "ranger", 60 * 120)   // -> { s: seconds to win, hearts: hearts lost (the bot never dodges) }
// Bosses: imp, hydra, golem, dragon, lich, ghost. Classes: knight, ranger, rogue, wizard, monk.
// Gear (2026-12-20): __gearRow("lich", 4, "ranger", 4) times a class with no gear and with all Sturdy, all Swift and
// all Signature in the slots you'd have at that boss (hydra 1, golem 2, dragon 3, lich 4), `runs` fights each:
//   -> { none: { s, hearts, lives }, sturdy: ..., swift: ..., signature: ... }  (lives: hearts lost / max hearts)
// One class per console call keeps each call under ~25 s. Lich fights vary a lot run to run; use 4+ runs.
// The bot never strikes down or uses the knight's or wizard's special, so Shield Drop, the charge's damage and Blink
// Burst aren't measured. The rogue (since 2026-12-22) throws by holding attack until ready and dashes through a boss
// level with it and close; it never dashes to dodge.
(() => {
  const D = window.JQGameDev, G = D.G;
  const KEYS = ['left', 'right', 'up', 'down', 'jump', 'attack', 'special'];
  const loadPreset = (p) => { const sel = document.getElementById('preset'); sel.value = p; sel.dispatchEvent(new Event('change')); document.getElementById('load').click(); D.step(2); };
  const hitBoxes = (b) => {
    if (b.dead || b.dying || b.state === 'hidden') return [];
    if (b.heads) return b.heads.filter((x) => x.alive).map((x) => ({ x: x.x, y: x.y, w: x.w, h: x.h }));
    if ((b.alpha ?? 1) < 0.5) return [];
    return [{ x: b.x, y: b.y, w: b.w, h: b.h }];
  };
  const target = (b) => { const hs = hitBoxes(b); if (!hs.length) return null; const h = G.hero, hx = h.x + h.w / 2, hy = h.y + h.h / 2; hs.sort((p, q) => Math.hypot(p.x + p.w / 2 - hx, p.y + p.h / 2 - hy) - Math.hypot(q.x + q.w / 2 - hx, q.y + q.h / 2 - hy)); return hs[0]; };
  const bot = (b, cls) => {
    const h = G.hero, A = b.arena, want = {}, tg = target(b);
    const hx = h.x + h.w / 2, hy = h.y + h.h / 2, ranged = cls === 'ranger' || cls === 'wizard';
    let goal = (A.ax0 + A.ax1) / 2;
    if (tg) {
      const tx = tg.x + tg.w / 2, ty = tg.y + tg.h / 2, dx = tx - hx, dy = ty - hy, side = dx >= 0 ? 1 : -1, above = dy < -24;
      // the rogue with its dagger ready steps back from a foe overhead to throw up at it (2026-12-22; the throw is a held
      // attack since the rogue's swap, with its own recharge h.throwCd)
      // (it starts charging while the throw still recharges, as a player can: the charge waits for it)
      const upThrow = cls === 'rogue' && above && h.throwCd < 22;
      goal = upThrow ? tx - side * 40 : above ? tx : ranged ? tx - side * 90 : tx - side * (tg.w / 2 + h.w / 2 + (cls === 'knight' ? 12 : 6));
      goal = Math.max(A.ax0 + 8, Math.min(A.ax1 - 8, goal));
      const m = goal - hx;
      if (Math.abs(m) > 3) want[m > 0 ? 'right' : 'left'] = true; else if (h.face !== side && (!above || upThrow)) want[side > 0 ? 'right' : 'left'] = true;
      const facing = h.face === side;
      if (above) {
        if (Math.abs(dx) < 16) {
          if (!ranged && h.onGround) want.jump = true;
          if (!ranged && !h.onGround) want.jump = h.vy < 0;
          if (ranged || (!h.onGround && h.vy > -2.5)) { want.up = true; if (h.atkCd === 0) want.attack = true; }
        } else if (!ranged && dy > -60 && Math.abs(dx) < 40 && h.onGround) want.jump = true;
      } else {
        const reach = ranged ? 200 : tg.w / 2 + h.w / 2 + (cls === 'knight' ? 26 : cls === 'rogue' ? 20 : 16);
        if (facing && Math.abs(dx) < reach && Math.abs(dy) < 26 && h.atkCd === 0) want.attack = true;
      }
      if (cls === 'rogue') {
        // the throw: hold attack until the charge is ready, then let go (with Up held to throw up). A held attack needs a
        // fresh press to start charging, so let go for a frame first if attack was already down.
        const upShot = upThrow && facing && Math.abs(dx) > 22 && Math.abs(dx) < 70;
        const lvlShot = !above && facing && h.throwCd < 22 && Math.abs(dy) < 10 && Math.abs(dx) < 160;
        if (h.pwrReady) { want.attack = false; want.up = upShot || above; }
        else if (h.pwrT > 0 && (upShot || lvlShot)) { want.attack = true; if (upShot) want.up = true; }
        else if (upShot || lvlShot) { want.attack = !lastAttack; if (upShot) want.up = true; }
      }
      if (h.spCd === 0 && facing) {
        if (cls === 'ranger' && Math.abs(dx) < 180 && Math.abs(dy) < 100) want.special = true;
        // the rogue's dash-through stab (its special since 2026-12-22): through a foe level with it and close
        if (cls === 'rogue' && Math.abs(dy) < 14 && Math.abs(dx) < 40 && !h.pwrT) want.special = true;
        if (cls === 'monk' && Math.abs(dy) < 14 && Math.abs(dx) < 70) want.special = true;
      }
    } else { const m = goal - hx; if (Math.abs(m) > 3) want[m > 0 ? 'right' : 'left'] = true; }
    // (the rogue keeps attack down while charging: held, not pressed again, or the charge would start over)
    for (const k of KEYS) D.hold(k, !!want[k], k === 'attack' && cls === 'rogue' && lastAttack && h.pwrT > 0);
    lastAttack = !!want.attack;
  };
  let lastAttack = false;
  const enterFight = (bossId, cls) => {
    loadPreset(bossId === 'ghost' ? 'milestones' : 'bosses');
    const idx = G.segs.findIndex((s) => s.boss === bossId);
    JQGame.setHero({ name: 'Avery', cls, level: 3 }); D.gotoZone(idx); D.step(5); G.card = null; G.message = null;
    for (const e of G.entry.rt.enemies) { e.dead = true; e.hp = 0; }
    const h = G.hero;
    if (bossId === 'ghost') {
      const b = G.entry.rt.boss; h.x = b.arena.spotX - 60; h.y = b.y - 10; h.vy = 0;
      let f0 = 0; while (b.state === 'hidden' && f0++ < 300) D.step(1); f0 = 0; while (G.fight && G.fight.intro && f0++ < 600) D.step(1);
      b.arena = Object.assign({}, b.arena, { ax0: b.arena.spotX - 160, ax1: b.arena.spotX + 160 }); return b;
    }
    const A = G.entry.geo.arena; h.x = A.x0 + 20; h.y = A.floorY - h.h - 2; h.vy = 0; D.step(3);
    let f = 0; while (!G.fight && f++ < 600) { D.hold('right', true); D.step(1); } D.hold('right', false);
    f = 0; while (G.fight && (G.fight.intro || G.fight.boss.state === 'intro') && f++ < 600) D.step(1);
    return G.fight && G.fight.boss;
  };
  window.__fight = (bossId, cls, maxFrames) => {
    const b = enterFight(bossId, cls); if (!b) return null;
    const h = G.hero; h.maxHearts = 99; h.hearts = 99; let f = 0, lost = 0;
    while (!b.dead && !b.dying && f < maxFrames) { bot(b, cls); D.step(1); f++; if (h.hearts < 99) { lost += 99 - h.hearts; h.hearts = 99; } }
    for (const k of KEYS) D.hold(k, false);
    return { s: b.dead || b.dying ? f / 60 : maxFrames / 60, hearts: lost };
  };
  const HEARTS = { knight: 6, ranger: 4, rogue: 4, wizard: 4, monk: 5 };
  window.__gearRow = (bossId, tier, cls, runs) => {
    const out = {};
    for (const path of ['none', 'sturdy', 'swift', 'signature']) {
      const byClass = {}; byClass[cls] = path === 'none' ? [] : Array(tier).fill(path);
      JQGame.setGear(path === 'none' ? null : { byClass, tier });
      let s = 0, hl = 0;
      for (let i = 0; i < runs; i++) { const r = window.__fight(bossId, cls, 60 * 150); s += r.s; hl += r.hearts; }
      const max = HEARTS[cls] + (path === 'sturdy' ? [0, 2, 4].filter((k) => k < tier).length : 0); // Sturdy body, legs, back
      out[path] = { s: +(s / runs).toFixed(1), hearts: +(hl / runs).toFixed(1), lives: +(hl / runs / max).toFixed(2) };
    }
    JQGame.setGear(null);
    return out;
  };
})();
