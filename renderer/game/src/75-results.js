/* ==========================================================================
 * 75-results.js — the end of a level (SPEC 7.3): an office memo (user's idea, 2026-12-23; GAME-PLAN.md, "The memo at the
 * end of a level"). The fanfare, CLEARED stamped on it, the tallies one after another as typed lines, then the rewards
 * the app sends through JQGame.showRewards(r). Enter / Space / X / click goes back to the map.
 * What it says comes with the zone: memo: { week, sent, back, text, hand?, ps?, sign? } (campaign-core.js, MEMOS). In
 * the text, ~word~ is typed and then struck out; hand: from there on it is written, not typed.
 * ======================================================================== */

const RARITY_COLOR = { common: '#c8c8d0', uncommon: '#6ad86a', rare: '#5aa0ff', epic: '#b07af0', legendary: '#ffd060', forged: '#ff8a3a' };
const MEMO_TEXT = 'Our records show that you have left %. Your effort has been noted and filed. Thank you for your patience.';
const MEMO_UP = 16, MEMO_STAMP = 24; // the page slides up; then the stamp comes down on it
const RESULTS_WAIT = 90; // 1.5 s after the tallies before showing the screen without rewards

function startResults(o) {
  const ch = o.challenge || {};
  const tallies = [
    { kind: 'coins', label: 'COINS', target: o.coins, total: o.coinsTotal, good: o.coinsTotal > 0 && o.coins >= o.coinsTotal, bonus: o.first ? CLEAR_BONUS : 0 }, // (58-snacks.js)
    { kind: 'time', label: 'TIME', text: fmtTime(o.time) + (ch.type === 'speed' ? '  PAR ' + fmtTime(ch.par || 0) : ''), good: ch.type === 'speed' ? o.met : null, best: o.newBestTime && o.hadBest },
    { kind: 'damage', label: 'DAMAGE TAKEN', target: o.damage, good: o.damage === 0 },
    { kind: 'challenge', label: 'CHALLENGE', text: CHALLENGE_SHORT[ch.type] || 'None', good: o.met },
  ];
  const finds = G.entry && findsHere(G.entry.geo); // (59-secrets.js: only where there is something to find)
  if (finds) tallies.push({ kind: 'finds', label: 'LOST PROPERTY', text: finds.got + ' / ' + finds.total, good: finds.got >= finds.total });
  for (const t of tallies) {
    t.dur = t.kind === 'coins' ? Math.min(48, Math.max(1, t.target) * 3) + 14 : t.kind === 'damage' ? Math.min(30, t.target * 6) + 14 : t.kind === 'challenge' ? 40 : 26;
  }
  G.results = Object.assign({}, o, {
    memo: Object.assign({ week: 0, text: MEMO_TEXT.replace('%', o.seg.title), sign: 'A.I.' }, o.seg.zone.memo), mt: 0, // (mt: frames the page has been up)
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
  R.timeline = rewardsTimeline(clean);
  if (R.phase === 'wait') beginRewards(R);
  return true;
}

function rewardsTimeline(rw) {
  const tl = { lines: [], total: 0 };
  let t = 8;
  if (!rw.firstClear) { tl.replay = t; t += 40; tl.total = t; return tl; }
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
  if (R.delay > 0) { R.delay--; if (go) R.delay = 0; if (!R.delay) Sound.sfx('swoosh'); return; }
  if (++R.mt === MEMO_STAMP) Sound.sfx('stamp');
  if (go) {
    if (R.mt < MEMO_STAMP) { R.mt = MEMO_STAMP; Sound.sfx('stamp'); }
    R.said = 9999; // (the whole text at once)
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
    if (T.kind === 'time' && T.best && R.tt === 16) Sound.sfx('stamp');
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

/* -- the page -- */
const INK = '#2a2036', INK_SOFT = '#7a6e62', INK_GOOD = '#1e7a42', INK_BAD = '#a83a3a', INK_PEN = '#2c46a0', PAPER = '#f2ead6';
const MEMO_X = 26, MEMO_Y = 4, MEMO_W = 268, MEMO_H = 172;
const PAPER_RARITY = { common: '#6a6478', uncommon: '#1e7a42', rare: '#2a5ab8', epic: '#7a3ac0', legendary: '#a86a08', forged: '#b84a14' };

/** The memo's text in lines: [[{ t, x, cut }]], cut: struck out. */
function memoLines(text, maxW) {
  const lines = [[]]; let x = 0;
  for (const w of String(text).split(/\s+/)) {
    const cut = w.length > 2 && w[0] === '~' && w.endsWith('~'), t = cut ? w.slice(1, -1) : w, tw = textWidth(t);
    if (x && x + tw > maxW) { lines.push([]); x = 0; }
    lines[lines.length - 1].push({ t, x, cut }); x += tw + 4;
  }
  return lines;
}
/** In somebody's handwriting: blue, and not quite on the line. */
function drawHand(g, str, x, y, n, font) {
  str = String(str);
  for (let i = 0; i < str.length && i < (n == null ? 999 : n); i++) {
    if (str[i] === ' ') { x += 3; continue; }
    drawText(g, str[i], x, y + [0, 0, 1, 0, -1, 0, 1][(i * 5 + str.length) % 7], INK_PEN, { font }); x += textWidth(str[i], font) + 1;
  }
  return x;
}
/** A rubber stamp: a box of big letters, a little askew and not inked all over. scale: 1 or 2. */
const STAMPS = new Map();
function stampArt(text, col, scale) {
  const key = text + col + scale;
  if (STAMPS.has(key)) return STAMPS.get(key);
  const w = textWidth(text, 'big') * scale + 6 + scale * 4, h = 7 * scale + 6 + scale * 2, lean = Math.round(w / 14);
  const flat = makeCanvas(w, h), q = ctx2d(flat), d = painter(q);
  d.r(0, 0, w, h, col); q.clearRect(scale, scale, w - scale * 2, h - scale * 2);
  drawText(q, text, 3 + scale * 2, 3 + scale, col, { font: 'big', scale });
  for (let i = 0; i < w * h / 16; i++) q.clearRect((i * 37 + i * i * 3) % w, (i * 23 + (i >> 2) * 7) % h, 1, 1); // (where the ink didn't take)
  const c = makeCanvas(w, h + lean), o = ctx2d(c);
  for (let x = 0; x < w; x++) o.drawImage(flat, x, 0, 1, h, x, lean - Math.round(x * lean / w), 1, h);
  STAMPS.set(key, c);
  return c;
}
/** e: frames since it came down: big for a moment, then in place. x, y: its middle. */
function drawStamp(g, text, x, y, col, scale, e) {
  if (e < 0) return;
  const c = stampArt(text, col, scale), k = e < 3 ? 1.6 : e < 5 ? 1.25 : 1;
  g.globalAlpha = e < 5 ? 0.6 : 0.86;
  g.drawImage(c, Math.round(x - c.width * k / 2), Math.round(y - c.height * k / 2), Math.round(c.width * k), Math.round(c.height * k));
  g.globalAlpha = 1;
}
/** After an interview's boss: the posting, clipped to the corner, with that round stamped on it. */
function drawMemoPosting(g, x, y, R) {
  const d = painter(g);
  d.r(x + 2, y + 2, 50, 37, 'rgba(20,12,28,0.35)'); d.r(x, y, 50, 37, '#fffaf0'); d.r(x, y, 50, 9, '#a83a3a');
  drawText(g, 'NOW HIRING', x + 25, y + 2, '#ffffff', { align: 'center' }); drawText(g, '1 POSITION', x + 25, y + 12, INK, { align: 'center' });
  d.r(x + 6, y - 4, 1, 12, '#8a96ac'); d.r(x + 10, y - 4, 1, 10, '#8a96ac'); d.r(x + 7, y - 5, 3, 1, '#c8d2e4'); d.r(x + 7, y + 8, 2, 1, '#8a96ac'); // a paper clip
  drawStamp(g, 'ROUND ' + (R.seg.round || 1), x + 26, y + 27, '#1e7a42', 1, R.mt - MEMO_STAMP);
}

function renderResults(g) {
  const R = G.results;
  if (!R || R.delay > 0) return;
  const M = R.memo, up = clamp(R.mt / MEMO_UP, 0, 1), k = 1 - (1 - up) * (1 - up), d = painter(g);
  g.fillStyle = 'rgba(8,6,20,' + (0.72 * up).toFixed(3) + ')'; g.fillRect(0, 0, W, H);
  g.save(); g.translate(0, Math.round((1 - k) * H));
  const px = MEMO_X, py = MEMO_Y, x0 = px + 12, x1 = px + MEMO_W - 12;
  d.r(px + 3, py + 3, MEMO_W, MEMO_H, 'rgba(0,0,0,0.4)'); d.r(px, py, MEMO_W, MEMO_H, PAPER); d.r(px, py, MEMO_W, 1, '#fffaf0'); d.r(px, py + MEMO_H - 1, MEMO_W, 1, '#c8bca0'); d.r(px + MEMO_W - 1, py, 1, MEMO_H, '#d8ccb0');
  for (const hy of [30, 90, 150]) { d.r(px + 3, py + hy - 2, 4, 4, '#3a3444'); d.r(px + 3, py + hy - 2, 4, 1, '#1a1424'); } // punched, for the file
  drawText(g, 'MEMO', x0, 10, INK, { font: 'big', scale: 2 });
  d.r(x0, 28, x1 - x0, 1, INK);
  const field = (label, val, x, y, w) => { drawText(g, label, x, y, INK_SOFT); drawText(g, fitText(val, w, 'small'), x + textWidth(label) + 4, y, INK); };
  const who = G.heroInfo.name || 'Hero', long = who + ', former employee';
  field('TO:', textWidth(long) <= 96 ? long : who, x0, 32, 96); field('FROM:', 'Office of the CEO', x0, 40, 86);
  field('DATE:', (M.week ? 'Week ' + M.week + ', ' : '') + '5:01 PM', x0 + 112, 32, 90); field('RE:', R.seg.title + (R.how === 'forge' ? ', armor forged' : ''), x0 + 112, 40, 118);
  d.r(x0, 48, x1 - x0, 1, INK);
  const said = Math.max(R.said || 0, (R.mt - MEMO_UP) * 3); let n = said;
  if (M.hand) wrapText(M.text, x1 - x0 - 10, 'small').forEach((ln, i) => { if (n > 0) drawHand(g, ln, x0, 53 + i * 8, n); n -= ln.length; });
  else memoLines(M.text, x1 - x0).forEach((ln, i) => { for (const w of ln) { if (n > 0) { const t = w.t.slice(0, n); drawText(g, t, x0 + w.x, 53 + i * 8, INK); if (w.cut) d.r(x0 + w.x - 1, 55 + i * 8, textWidth(t) + 2, 1, INK); } n -= w.t.length; } });
  drawMemoTallies(g, d, R, x0);
  if (!R.noPanel && R.rewards && R.phase !== 'tally' && R.phase !== 'wait') drawRewardsPanel(g, R);
  // the foot: how the search is going, who signs it, and who never sees it
  d.r(x0, 148, x1 - x0, 1, '#c8bca0');
  if (M.week) drawText(g, 'Week ' + M.week + '. ' + (M.sent || 'No') + (M.sent === 1 ? ' application. ' : ' applications. ') + (M.back || 'No') + (M.back === 1 ? ' reply.' : ' replies.'), x0, 151, INK);
  const sx = drawHand(g, M.sign, x0, 158, 99, 'big');
  if (M.ps) drawText(g, 'P.S. ' + M.ps, sx + 10, 160, INK);
  drawText(g, 'cc: the CEO (in a meeting)', x0, 168, INK_SOFT);
  if (R.canClose) { if (G.t % 40 < 26) drawText(g, 'Z →', x1, 168, INK_BAD, { align: 'right' }); } else drawText(g, 'Z: SKIP', x1, 168, '#a89c8a', { align: 'right' });
  drawStamp(g, R.how === 'crown' ? 'HIRED' : 'CLEARED', x0 + 156, 16, '#c0283a', 2, R.mt - MEMO_STAMP);
  if (R.seg.milestone === 'interview') drawMemoPosting(g, 262, 5, R);
  g.restore();
}

/** Coins, time, damage, the challenge and what was found, as typed lines. */
function drawMemoTallies(g, d, R, x0) {
  const step = R.tallies.length > 4 ? 15 : 18, right = x0 + 116;
  R.tallies.forEach((T, i) => {
    if (i > R.ti) return;
    const active = i === R.ti && R.phase === 'tally', y = 73 + i * step;
    let val = T.text || '', col = T.good ? INK_GOOD : INK;
    if (T.kind === 'coins') val = (active ? T.shown || 0 : T.target) + ' / ' + T.total;
    else if (T.kind === 'damage') { val = String(active ? T.shown || 0 : T.target); if (!T.good) col = INK_BAD; } else if (T.good === false && T.kind === 'time') col = INK_BAD;
    else if (T.kind === 'challenge' && !T.good) col = INK_SOFT;
    const lw = textWidth(T.label), big = textWidth(val, 'big') <= 112 - lw, vw = textWidth(val, big ? 'big' : 'small');
    drawText(g, T.label, x0, y + 1, INK_SOFT);
    for (let q = x0 + lw + 4; q < right - vw - 3; q += 3) d.p(q, y + 5, '#b8ac94');
    drawText(g, val, right, y + (big ? -1 : 1), col, { align: 'right', font: big ? 'big' : 'small' });
    if (T.kind === 'time' && T.best) drawStamp(g, 'NEW BEST', x0 + 46, y + 4, '#2a5ab8', 1, active ? R.tt - 16 : 99);
    if (T.bonus && (!active || R.tt >= 10)) drawText(g, 'First clear +' + T.bonus, x0, y + 8, INK_GOOD);
    if (T.kind === 'challenge' && (!active || R.tt >= 6)) {
      const s = active ? Math.max(1, 3 - Math.floor(R.tt / 3)) : 1, star = (T.good ? Spr.star : Spr.starDim).r;
      if (T.good) g.drawImage(star, 0, 0, star.width, star.height, x0 + lw + 5 - (s - 1) * 3, y - 1 - (s - 1) * 3, star.width * s, star.height * s);
      drawText(g, T.good ? 'Met' : 'Missed', x0, y + 8, T.good ? INK_GOOD : INK_SOFT);
    }
  });
}

function drawRewardsPanel(g, R) {
  const rw = R.rewards, tl = R.timeline, rt = R.rt;
  const px = 168, py = 72, pw = 114;
  if (!rw.firstClear) {
    if (rt >= tl.replay) {
      drawText(g, 'REPLAY', px + pw / 2, py + 16, INK, { align: 'center', font: 'big' });
      drawText(g, 'Rewards are for', px + pw / 2, py + 29, INK_SOFT, { align: 'center' }); drawText(g, 'the first clear.', px + pw / 2, py + 37, INK_SOFT, { align: 'center' });
    }
    return;
  }
  const n = rw.breakdown.length, step = n > 4 || (n > 3 && rw.relic && rw.levelUp) ? 7 : 8;
  rw.breakdown.forEach((b, i) => {
    const t0 = tl.lines[i];
    if (rt < t0) return;
    const k = clamp((rt - t0) / 14, 0, 1);
    const y = py + 2 + i * step;
    drawText(g, fitText(b.label, 88, 'small'), px, y, INK);
    drawText(g, '+' + Math.round(b.xp * k), px + pw, y, INK_GOOD, { align: 'right' });
  });
  const ys = py + 4 + n * step;
  if (rt >= tl.sum) {
    g.fillStyle = '#b8ac94'; g.fillRect(px, ys - 2, pw, 1);
    const k = clamp((rt - tl.sum) / 10, 0, 1);
    drawText(g, 'TOTAL', px, ys + 2, INK);
    drawText(g, '+' + Math.round(rw.xp * k) + ' XP', px + pw, ys + 1, INK, { align: 'right', font: 'big' });
  }
  let y = ys + 13;
  if (tl.relic != null && rt >= tl.relic) {
    const e = rt - tl.relic;
    if (e < 16) {
      // the reveal: a flash of light
      const r = 3 + e;
      g.fillStyle = e % 4 < 2 ? '#ffffff' : RARITY_COLOR[rw.relic.rarity]; g.fillRect(px + 6 - r / 2, y + 6 - r / 2, r, r);
    } else {
      drawRelicIcon(g, px, y, rw.relic.rarity, G.t);
      drawText(g, 'RELIC FOUND! ' + rw.relic.rarity.toUpperCase(), px + 16, y + 1, PAPER_RARITY[rw.relic.rarity] || INK);
      drawText(g, fitText(rw.relic.name, pw - 18, 'small'), px + 16, y + 8, INK);
    }
    y += 16;
  }
  if (tl.levelUp != null && rt >= tl.levelUp) {
    const e = rt - tl.levelUp;
    const s = e < 10 ? 2 : 1;
    const wob = e < 30 ? Math.round(Math.sin(e * 0.6) * 1.5) : 0;
    drawText(g, 'LEVEL UP!', px + pw / 2, y + wob, '#ffd060', { align: 'center', font: 'big', scale: s, outline: '#3a2008' });
    if (e >= 10) drawText(g, fitText('Level ' + rw.levelUp.level + ' · ' + rw.levelUp.title, pw, 'small'), px + pw / 2, y + 9, INK, { align: 'center' });
    if (e % 6 === 0 && e < 50) for (let i = 0; i < 3; i++) G.particles.push({ x: G.cam.x + px + 10 + Math.random() * (pw - 20), y: G.cam.y + y + 4, vx: (Math.random() - 0.5), vy: -0.8 - Math.random(), life: 30, max: 30, c: ['#fff0a0', '#7af8ff', '#ffffff'][i], s: 1, g: 0.03 });
  }
}
