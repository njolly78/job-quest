/* ==========================================================================
 * 75-results.js — the LEVEL COMPLETE! screen (SPEC 7.3): fanfare, banner,
 * tallies one after another, then the rewards the app sends through
 * JQGame.showRewards(r). Enter / Space / X / click goes back to the map.
 * ======================================================================== */

const RARITY_COLOR = { common: '#c8c8d0', uncommon: '#6ad86a', rare: '#5aa0ff', epic: '#b07af0', legendary: '#ffd060', forged: '#ff8a3a' };
const RESULTS_WAIT = 90; // 1.5 s after the tallies before showing the screen without rewards

function startResults(o) {
  const ch = o.challenge || {};
  const tallies = [
    { kind: 'coins', label: 'COINS', target: o.coins, total: o.coinsTotal, good: o.coinsTotal > 0 && o.coins >= o.coinsTotal },
    { kind: 'time', label: 'TIME', text: fmtTime(o.time) + (ch.type === 'speed' ? '  PAR ' + fmtTime(ch.par || 0) : ''), good: ch.type === 'speed' ? o.met : null, best: o.newBestTime && o.hadBest },
    { kind: 'damage', label: 'DAMAGE TAKEN', target: o.damage, good: o.damage === 0 },
    { kind: 'challenge', label: 'CHALLENGE', text: CHALLENGE_SHORT[ch.type] || 'None', good: o.met },
  ];
  for (const t of tallies) {
    t.dur = t.kind === 'coins' ? Math.min(48, Math.max(1, t.target) * 3) + 14 : t.kind === 'damage' ? Math.min(30, t.target * 6) + 14 : t.kind === 'challenge' ? 40 : 26;
  }
  G.results = Object.assign({}, o, {
    t: 0, delay: o.how === 'crown' ? 80 : o.how === 'forge' ? 36 : 24,
    tallies, ti: 0, tt: 0, phase: 'tally', waitT: 0, noPanel: false,
    rewards: null, rt: 0, rtTotal: 0, canClose: false,
  });
  G.state = 'results';
  G.message = null; G.card = null;
  if (G.hero) { G.hero.vx = 0; G.hero.atkT = 0; G.hero.blocking = false; }
  Sound.music('fanfare');
}

/** JQGame.showRewards(r): ignored unless a results screen is showing. */
function showRewardsImpl(r) {
  const R = G.results;
  if (!R || !r || typeof r !== 'object' || R.rewards) return false;
  const num = (v) => (Number.isFinite(Number(v)) ? Math.round(Number(v)) : 0);
  const str = (v, n) => String(v == null ? '' : v).slice(0, n || 60);
  const clean = {
    firstClear: !!r.firstClear,
    xp: Math.max(0, num(r.xp)),
    breakdown: (Array.isArray(r.breakdown) ? r.breakdown : []).filter((b) => b && typeof b === 'object').slice(0, 6).map((b) => ({ label: str(b.label, 40), xp: num(b.xp) })),
    relic: r.relic && typeof r.relic === 'object' && r.relic.name ? { id: str(r.relic.id, 40), name: str(r.relic.name, 40), rarity: RARITY_COLOR[r.relic.rarity] ? r.relic.rarity : 'common' } : null,
    levelUp: r.levelUp && typeof r.levelUp === 'object' && Number(r.levelUp.level) > 0 ? { level: num(r.levelUp.level), title: str(r.levelUp.title, 40) } : null,
    totalXp: Math.max(0, num(r.totalXp)),
  };
  if (!clean.xp && clean.breakdown.length) clean.xp = clean.breakdown.reduce((a, b) => a + b.xp, 0);
  R.rewards = clean;
  R.timeline = rewardsTimeline(clean, R);
  if (R.phase === 'wait') beginRewards(R);
  return true;
}

function rewardsTimeline(rw, R) {
  const tl = { lines: [], total: 0 };
  let t = 8;
  if (!rw.firstClear) { tl.replay = t; t += 40; if (R.newBestTime && R.hadBest) { tl.best = t; t += 30; } tl.total = t; return tl; }
  for (let i = 0; i < rw.breakdown.length; i++) { tl.lines.push(t); t += 20; }
  tl.sum = t; t += 18;
  if (rw.relic) { tl.relic = t; t += 56; }
  if (rw.levelUp) { tl.levelUp = t; t += 56; }
  tl.total = t;
  return tl;
}

function beginRewards(R) { R.phase = 'rewards'; R.rt = 0; R.noPanel = false; }

function finishTallies(R) { R.ti = R.tallies.length; R.tt = 0; R.phase = 'wait'; R.waitT = 0; if (R.rewards) beginRewards(R); }

function updateResults(P) {
  const R = G.results;
  if (!R) return;
  R.t++;
  const go = P.start || P.jump || P.attack || P.interact || P.click;
  if (R.delay > 0) { R.delay--; if (go) R.delay = 0; return; }
  if (go) {
    if (R.canClose) { closeResults(); return; }
    // first press: skip the animations
    if (R.phase === 'tally') finishTallies(R);
    if (R.phase === 'rewards') { R.rt = R.timeline.total; }
    if (R.phase === 'wait') { R.noPanel = true; R.canClose = true; }
  }
  if (R.phase === 'tally') {
    const T = R.tallies[R.ti];
    R.tt++;
    if (T.kind === 'coins' || T.kind === 'damage') {
      const shown = Math.min(T.target, Math.floor(R.tt / 3));
      if (R.tt % 3 === 0 && R.tt / 3 <= T.target && T.target > 0) Sound.sfx('tally');
      T.shown = shown;
    } else if (R.tt === 6) Sound.sfx(T.kind === 'challenge' ? (T.good ? 'starStamp' : 'clink') : 'tally');
    if (T.kind === 'time' && T.best && R.tt === 16) Sound.sfx('coin');
    if (R.tt >= T.dur) { R.ti++; R.tt = 0; if (R.ti >= R.tallies.length) finishTallies(R); }
  } else if (R.phase === 'wait') {
    R.waitT++;
    if (R.waitT >= RESULTS_WAIT && !R.canClose) { R.noPanel = true; R.canClose = true; }
  } else if (R.phase === 'rewards') {
    const tl = R.timeline, prev = R.rt;
    R.rt = Math.min(tl.total, R.rt + 1);
    const at = (k) => k != null && prev < k && R.rt >= k;
    tl.lines.forEach((k, i) => { if (at(k) && R.rewards.breakdown[i].xp) Sound.sfx('tally'); });
    if (at(tl.sum)) Sound.sfx('coin');
    if (at(tl.relic)) Sound.sfx('loot');
    if (at(tl.levelUp)) Sound.sfx('levelup');
    if (at(tl.best)) Sound.sfx('starStamp');
    if (R.rt >= tl.total) { R.phase = 'done'; R.canClose = true; }
  }
}

function closeResults() {
  const R = G.results;
  if (!R) return;
  const id = R.seg.zone.id;
  G.results = null;
  exitLevel('complete');
  emit({ type: 'resultsClosed', zoneId: id });
  openMap({ focusId: id, stampId: R.first ? id : null, star: R.met });
}

/* ---------------- drawing ---------------- */
function drawRelicIcon(g, x, y, rarity, t) {
  const d = painter(g), c = RARITY_COLOR[rarity] || RARITY_COLOR.common;
  d.r(x + 3, y, 1, 3, '#c8b890'); d.r(x + 8, y, 1, 3, '#c8b890'); d.r(x + 4, y - 1, 4, 1, '#c8b890');
  d.tri(x + 6, y + 2, x + 1, y + 7, x + 11, y + 7, '#140c1c');
  d.tri(x + 6, y + 13, x + 1, y + 7, x + 11, y + 7, '#140c1c');
  d.tri(x + 6, y + 3, x + 2, y + 7, x + 10, y + 7, c);
  d.tri(x + 6, y + 12, x + 2, y + 7, x + 10, y + 7, shade(c, -0.3));
  d.r(x + 4, y + 5, 2, 1, '#ffffff'); d.p(x + 5, y + 4, '#ffffff');
  if (t % 40 < 6) d.p(x + 8, y + 6, '#ffffff');
}

function renderResults(g) {
  const R = G.results;
  if (!R || R.delay > 0) return;
  const k = clamp(R.t / 20, 0, 1);
  g.fillStyle = 'rgba(8,6,20,' + (0.78 * k).toFixed(3) + ')'; g.fillRect(0, 0, W, H);
  // banner
  const by = Math.round(8 - (1 - k) * 40);
  const ribbon = R.seg.color || '#c8a060';
  g.fillStyle = shade(ribbon, -0.45); g.fillRect(18, by + 2, W - 36, 30);
  g.fillStyle = ribbon; g.fillRect(22, by, W - 44, 30);
  g.fillStyle = shade(ribbon, 0.35); g.fillRect(22, by, W - 44, 1);
  drawText(g, 'LEVEL COMPLETE!', W / 2, by + 3, '#fff0a0', { align: 'center', font: 'big', scale: 2, outline: '#3a2008' });
  const sub = R.how === 'crown' ? 'THE CROWN IS YOURS!  ' : R.how === 'forge' ? 'ARMOUR FORGED!  ' : '';
  drawText(g, fitText(sub + R.seg.company + ' - ' + R.seg.title, W - 60, 'small'), W / 2, by + 21, '#ffffff', { align: 'center', outline: '#140c1c' });
  if (R.t % 8 === 0 && R.t < 200) { for (let i = 0; i < 2; i++) G.particles.push({ x: G.cam.x + 24 + Math.random() * (W - 48), y: G.cam.y + by + 30, vx: (Math.random() - 0.5) * 0.6, vy: 0.4 + Math.random() * 0.6, life: 60, max: 60, c: ['#fff0a0', '#ff8aa0', '#7af8ff', '#a0ff8a'][i + (R.t % 3)], s: 2, g: 0.01 }); }
  // tallies
  const tx = 14, ty = 46, tw = R.noPanel ? W - 28 : 146;
  panel(g, tx, ty, tw, 96, '#1e1830', '#7a6ab0');
  R.tallies.forEach((T, i) => {
    if (i > R.ti) return;
    const active = i === R.ti && R.phase === 'tally';
    const y = ty + 7 + i * 22;
    const appear = active ? clamp(R.tt / 6, 0, 1) : 1;
    g.globalAlpha = appear;
    drawText(g, T.label, tx + 8, y, '#b8b0d8');
    let val = '', col = '#ffffff';
    if (T.kind === 'coins') { val = (active ? T.shown || 0 : T.target) + ' / ' + T.total; col = T.good ? '#fff0a0' : '#fff4b0'; g.drawImage(Spr.coin[Math.floor(G.t / 6) % 4].r, tx + tw - 10 - textWidth(val, 'big') - 12, y + 6); }
    else if (T.kind === 'damage') { val = String(active ? T.shown || 0 : T.target); col = T.good ? '#a0ffa0' : '#ffb0b8'; }
    else if (T.kind === 'time') { val = T.text; col = T.good === false ? '#ffb0b8' : T.good ? '#a0ffa0' : '#ffffff'; }
    else { val = T.text; col = T.good ? '#fff0a0' : '#a8a0c0'; }
    // the value in the big font; one too wide for it drops to the small font rather than being cut short
    if (textWidth(val, 'big') <= tw - 60) drawText(g, val, tx + tw - 10, y + 7, col, { align: 'right', font: 'big' });
    else drawText(g, fitText(val, tw - 52, 'small'), tx + tw - 10, y + 9, col, { align: 'right' });
    if (T.kind === 'time' && T.best && (!active || R.tt >= 16)) drawText(g, 'NEW BEST!', tx + 8, y + 9, '#7af8ff');
    if (T.kind === 'challenge' && (!active || R.tt >= 6)) {
      const s = active ? Math.max(1, 3 - Math.floor(R.tt / 3)) : 1;
      const star = T.good ? Spr.star : Spr.starDim;
      g.drawImage(star.r, 0, 0, star.r.width, star.r.height, tx + 8 + textWidth('CHALLENGE', 'small') + 6 - (s - 1) * 3, y - 1 - (s - 1) * 3, star.r.width * s, star.r.height * s);
      drawText(g, T.good ? 'MET!' : 'MISSED', tx + 8, y + 9, T.good ? '#fff0a0' : '#8a84a0');
    }
    g.globalAlpha = 1;
  });
  // rewards
  if (!R.noPanel && R.rewards && R.phase !== 'tally' && R.phase !== 'wait') drawRewardsPanel(g, R);
  else if (!R.noPanel && R.phase === 'wait') { panel(g, 166, 46, 140, 96, '#1e1830', '#4a4070'); drawText(g, 'REWARDS' + '...'.slice(0, 1 + Math.floor(R.waitT / 12) % 3), 236, 88, '#8a84a0', { align: 'center' }); }
  // continue
  if (R.canClose && G.t % 60 < 42) drawText(g, 'PRESS ENTER TO CONTINUE', W / 2, 152, '#ffffff', { align: 'center', font: 'big', outline: '#140c1c' });
  else if (!R.canClose) drawText(g, 'ENTER: SKIP', W / 2, 155, '#6a6488', { align: 'center' });
  drawText(g, 'BACK TO THE WORLD MAP', W / 2, 165, '#a8a0c0', { align: 'center' });
}

function drawRewardsPanel(g, R) {
  const rw = R.rewards, tl = R.timeline, rt = R.rt;
  const px = 166, py = 46, pw = 140, ph = 96;
  panel(g, px, py, pw, ph, '#1e1830', '#fff0a0');
  drawText(g, 'REWARDS', px + pw / 2, py + 5, '#fff0a0', { align: 'center' });
  if (!rw.firstClear) {
    if (rt >= tl.replay) {
      drawText(g, 'REPLAY', px + pw / 2, py + 26, '#ffffff', { align: 'center', font: 'big' });
      drawText(g, 'No new rewards.', px + pw / 2, py + 38, '#b8b0d8', { align: 'center' });
      drawText(g, 'Rewards are for the first clear.', px + pw / 2, py + 46, '#8a84a0', { align: 'center' });
    }
    if (tl.best != null && rt >= tl.best) {
      const s = rt - tl.best < 8 ? 2 : 1;
      drawText(g, 'NEW BEST TIME!', px + pw / 2, py + 64, '#7af8ff', { align: 'center', font: 'big', scale: s, outline: '#0a2a3a' });
      drawText(g, fmtTime(R.time), px + pw / 2, py + 78, '#ffffff', { align: 'center' });
    }
    return;
  }
  const n = rw.breakdown.length, step = n > 4 ? 7 : 8;
  rw.breakdown.forEach((b, i) => {
    const t0 = tl.lines[i];
    if (rt < t0) return;
    const k = clamp((rt - t0) / 14, 0, 1);
    const y = py + 15 + i * step;
    drawText(g, fitText(b.label, 88, 'small'), px + 8, y, '#d8d0ff');
    drawText(g, '+' + Math.round(b.xp * k), px + pw - 8, y, '#a0ffa0', { align: 'right' });
  });
  const ys = py + 17 + n * step;
  if (rt >= tl.sum) {
    g.fillStyle = '#4a4070'; g.fillRect(px + 8, ys - 2, pw - 16, 1);
    const k = clamp((rt - tl.sum) / 10, 0, 1);
    drawText(g, 'TOTAL', px + 8, ys + 1, '#fff0a0');
    drawText(g, '+' + Math.round(rw.xp * k) + ' XP', px + pw - 8, ys, '#fff0a0', { align: 'right', font: 'big' });
  }
  let y = ys + 12;
  if (tl.relic != null && rt >= tl.relic) {
    const e = rt - tl.relic;
    if (e < 16) {
      // the reveal: a flash of light
      const r = 3 + e;
      g.fillStyle = e % 4 < 2 ? '#ffffff' : RARITY_COLOR[rw.relic.rarity]; g.fillRect(px + 14 - r / 2, y + 6 - r / 2, r, r);
    } else {
      drawRelicIcon(g, px + 8, y, rw.relic.rarity, G.t);
      drawText(g, 'RELIC FOUND! ' + rw.relic.rarity.toUpperCase(), px + 24, y + 1, RARITY_COLOR[rw.relic.rarity]);
      drawText(g, fitText(rw.relic.name, pw - 30, 'small'), px + 24, y + 8, '#ffffff');
    }
    y += 16;
  }
  if (tl.levelUp != null && rt >= tl.levelUp) {
    const e = rt - tl.levelUp;
    const s = e < 10 ? 2 : 1;
    const wob = e < 30 ? Math.round(Math.sin(e * 0.6) * 1.5) : 0;
    drawText(g, 'LEVEL UP!', px + pw / 2, y + wob, '#fff0a0', { align: 'center', font: 'big', scale: s, outline: '#3a2008' });
    if (e >= 10) drawText(g, fitText('Level ' + rw.levelUp.level + ' · ' + rw.levelUp.title, pw - 12, 'small'), px + pw / 2, y + 9, '#7af8ff', { align: 'center' });
    if (e % 6 === 0 && e < 50) for (let i = 0; i < 3; i++) G.particles.push({ x: G.cam.x + px + 10 + Math.random() * (pw - 20), y: G.cam.y + y + 4, vx: (Math.random() - 0.5), vy: -0.8 - Math.random(), life: 30, max: 30, c: ['#fff0a0', '#7af8ff', '#ffffff'][i], s: 1, g: 0.03 });
  }
}
