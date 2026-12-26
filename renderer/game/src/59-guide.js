/* ==========================================================================
 * 59-guide.js — Level 5, the Recruiter (LEVELS-4-8.md). ROUGH, 2026-12-26. A friendly light goes ahead through the wood, waits, and
 * rests only over branches that hold. The wood gets darker, and halfway, in the middle of a sentence, it goes out.
 *
 * In a map: 'y' a branch that holds (a shelf with pale moss on it, which can be seen in the dark: no jump needs guessing), '~' one that
 * doesn't, ',' thorns. `guide: { path: [[col, height, says?], …], gloom: [from, to, how dark], dark, day: [from, to] }`: it is lit at
 * `from`, gets darker up to `to`, and after the light has gone it is `dark` until `day`. trunks: [[col, from, to], …], behind it all.
 * ======================================================================== */

const GUIDE_WAIT = 78, GUIDE_SPEED = 2.6; // px: how near the hero has to be before it goes on; and how fast it goes
const GUIDE_TYPE = 3, GUIDE_CUT = 40;     // frames a letter, when it is about to go out; and the quiet after

function updateGuide(entry) {
  const D = entry.geo.guide, rt = entry.rt, h = G.hero; if (!D) return;
  const L = rt.guide = rt.guide || { i: 0, x: D.path[0][0] * TILE + 8, y: surfY(D.path[0][1]), t: 0, say: null, sayT: 0, said: -1, out: 0, gone: false };
  L.t++; if (L.gone) { L.out++; return; }
  const P = D.path[L.i], tx = P[0] * TILE + 8, ty = surfY(P[1]), dx = tx - L.x, dy = ty - L.y, far = Math.hypot(dx, dy), last = L.i === D.path.length - 1;
  if (far > 3) { L.x += (dx / far) * Math.min(far, GUIDE_SPEED); L.y += (dy / far) * Math.min(far, GUIDE_SPEED); if (L.t % 3 === 0) G.particles.push({ x: L.x, y: L.y, vx: 0, vy: 0.2, life: 22, max: 22, c: '#ffe08a', s: 1, g: 0 }); }
  const hx = h.x + h.w / 2, near = Math.abs(hx - tx) < GUIDE_WAIT && Math.abs(h.y - ty) < 70;
  if (far <= 3 && P[2] && L.said < L.i && near) { L.said = L.i; L.say = P[2]; L.sayT = 0; Sound.sfx('chime'); }
  if (L.say) {
    L.sayT++;
    if (last && L.said === L.i) { if (L.sayT % (GUIDE_TYPE * 2) === 0 && L.sayT < L.say.length * GUIDE_TYPE) Sound.sfx('murmur'); if (L.sayT >= L.say.length * GUIDE_TYPE) { L.gone = true; L.say = null; Sound.sfx('click'); puff(L.x, L.y, 8, '#8a8494', 2, 0.5); } return; }
    if (L.sayT > 150) L.say = null;
  }
  if (!last && far <= 3 && near && (h.onGround || h.y < ty) && (!P[2] || L.sayT > 50 || !L.say)) L.i++;
  while (L.i < D.path.length - 1 && !L.say && hx > D.path[L.i + 1][0] * TILE && Math.abs(h.y - surfY(D.path[L.i + 1][1])) < 50) L.i++; // (left behind)
}

/** How dark it is where the hero is, 0 to 1 (drawNight's amount). */
function gloomAt(entry) {
  const D = entry && entry.geo.guide; if (!D) return 0;
  const L = entry.rt.guide, x = (G.hero.x + 5) / TILE, up = clamp((x - D.gloom[0]) / (D.gloom[1] - D.gloom[0]), 0, 1), day = clamp((x - D.day[0]) / (D.day[1] - D.day[0]), 0, 1);
  const lit = up * D.gloom[2], a = L && L.gone ? lerp(lit, D.dark, clamp(L.out / 30, 0, 1)) : lit;
  return a * (1 - day);
}

/** Over the dark: the moss, which shines a little, and the light. */
function drawGuide(g, entry, cx, cy) {
  const geo = entry.geo, D = geo.guide, d = painter(g), dim = gloomAt(entry);
  for (const [c, row] of geo.moss || []) {
    const x = c * TILE - cx, y = row * TILE - cy; if (x < -16 || x > W || y < -8 || y > H) continue;
    for (let q = 0; q < 4; q++) { const k = (c * 5 + q * 7) % 4; d.r(x + q * 4 + (k & 1), y - 1 + (k > 2 ? 1 : 0), 3, 2, dim > 0.3 ? (k % 2 ? '#9ad8b0' : '#7ab89a') : (k % 2 ? '#c8e8b0' : '#a8d098')); if (k === 1) d.r(x + q * 4 + 1, y + 1, 1, 3, dim > 0.3 ? '#5a9a80' : '#8ab880'); }
  }
  const L = D && entry.rt.guide; if (!L || L.gone) return;
  const n = D.path[Math.min(D.path.length - 1, L.i + 1)], lean = Math.max(0, Math.sin(L.t * 0.07)) * 7, a = Math.atan2(surfY(n[1]) - L.y, n[0] * TILE + 8 - L.x);
  const x = Math.round(L.x + (L.say ? 0 : Math.cos(a) * lean) - cx), y = Math.round(L.y + Math.sin(L.t * 0.05) * 3 + (L.say ? 0 : Math.sin(a) * lean) - cy); // (it leans the way it wants you to go)
  if (x < -30 || x > W + 30) return;
  g.globalAlpha = 0.16; d.disk(x, y, 17, '#ffd870'); g.globalAlpha = 0.3; d.disk(x, y, 9, '#ffe490'); g.globalAlpha = 1; d.disk(x, y, 4, '#fff4c0'); d.disk(x, y, 2, '#ffffff');
  if (L.say) drawSay(g, x, y - 12, D.path.length - 1 === L.i ? L.say.slice(0, Math.ceil(L.sayT / GUIDE_TYPE)) : L.say, clamp(Math.min(L.sayT / 6, (156 - L.sayT) / 12), 0, 1) || (D.path.length - 1 === L.i ? 1 : 0));
}

/** Something said, in a bubble with its tail at x, y. */
function drawSay(g, x, y, text, a) {
  if (a <= 0 || !text) return; const d = painter(g), lines = wrapText(text, 116, 'small'), tw = Math.max(...lines.map((l) => textWidth(l, 'small'))) + 8, th = lines.length * 7 + 5, bx = clamp(x - (tw >> 1), 2, W - tw - 2), by = Math.max(24, y - th - 4);
  g.globalAlpha = a; d.r(bx, by, tw, th, '#140c1c'); d.r(bx + 1, by + 1, tw - 2, th - 2, '#f8f0e0'); [5, 3, 1].forEach((w, i) => { d.r(x - (w >> 1) - 1, by + th - 1 + i, w + 2, 1, '#140c1c'); d.r(x - (w >> 1), by + th - 1 + i, w, 1, '#f8f0e0'); });
  lines.forEach((l, i) => drawText(g, l, bx + 4, by + 3 + i * 7, '#2a2030')); g.globalAlpha = 1;
}

/** The trees the branches grow from. */
function drawTrunks(g, geo, cx, cy) {
  const d = painter(g), dim = geo.guide ? gloomAt(G.entry) : 0;
  if (dim > 0.02) { g.globalAlpha = Math.min(0.86, dim * 2); d.r(0, 0, W, H, '#10241f'); g.globalAlpha = Math.min(0.5, dim); for (let q = 0; q < 9; q++) d.r(((q * 53 - Math.round(cx * 0.4)) % 420 + 420) % 420 - 40, 0, 9 + (q % 3) * 5, H, '#0a1916'); g.globalAlpha = 1; } // (inside the wood: no sky)
  for (const [c, a, b] of geo.trunks || []) {
    const x = c * TILE - cx, y0 = Math.round(surfY(a) - cy), y1 = Math.round(surfY(b) - cy); if (x < -70 || x > W + 60 || y1 > H + 30 || y0 < -10) continue;
    for (let q = 0; q < 5; q++) { const k = (c * 7 + q * 5) % 6; d.disk(x + 8 + (q - 2) * 15, y1 + 4 + k, 15 - (q % 2) * 3, q % 2 ? '#1c4434' : '#173a2e'); }
    const t = Math.max(0, y1), u = Math.min(H, y0); d.r(x - 3, t, 22, u - t, '#241a1e'); d.r(x - 1, t, 18, u - t, '#3a2a28'); d.r(x + 2, t, 4, u - t, '#4a3630');
    for (let k = Math.floor((t + cy) / 19) * 19; k < u + cy; k += 19) if (k - cy > t && k - cy < u - 5) d.r(x + 6 + ((k * 3) % 7), k - cy, 2, 5, '#2a1e20');
  }
}

/** A visitor's badge on a cord, caught on a twig. */
function drawBadge(g, x, y) {
  const d = painter(g); d.r(x - 1, y - 30, 2, 30, '#4a3630'); d.r(x - 1, y - 30, 9, 2, '#4a3630'); d.r(x + 6, y - 28, 1, 9, '#c84a4a'); d.r(x + 9, y - 28, 1, 9, '#c84a4a'); d.r(x + 6, y - 28, 4, 1, '#c84a4a');
  d.r(x + 2, y - 20, 12, 14, '#140c1c'); d.r(x + 3, y - 19, 10, 12, '#f0ece0'); d.r(x + 3, y - 19, 10, 3, '#3a7ac8'); d.r(x + 6, y - 15, 4, 4, '#a06a4a'); d.r(x + 6, y - 15, 4, 1, '#2a1c20'); d.r(x + 5, y - 10, 6, 1, '#4a4454');
}
