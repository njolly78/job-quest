/* ==========================================================================
 * 59-orgchart.js — Level 7, the Reorganization (LEVELS-4-8.md). ROUGH, 2026-12-26. The boxes of an org chart, hung from their lines,
 * and they keep being moved. A bell rings and an outline shows where each will go; ORG_WARN frames later they go, with whoever stands
 * on them. They hang from lines you can see, so they belong here (DESIGN-RULES 6.11).
 *
 * In a map: `org: [{ w, slots: [[col, height], …], names: [one a box], rest?, flee? }, …]`. The box of names[i] starts in slots[i] and
 * goes on to the next slot, the last one to the first. Fewer names than slots leaves some empty. flee: a name whose box is
 * reorganized the moment the hero comes near it, once ('{hero}' is the hero's own name). Letters: 'a' a Reorg Warlock, 'F' the forge,
 * 'Y' its anvil. A sign can have look 'tag'.
 * ======================================================================== */

const ORG_REST = 150, ORG_WARN = 60, ORG_MOVE = 56, ORG_NEAR = 74; // frames, and px

function makeOrg(geo, rt) {
  rt.org = (geo.org || []).map((q, gi) => {
    const o = { def: q, t: gi * 40, n: 0, fled: false };
    o.boxes = q.names.map((name, i) => { const [c, k] = q.slots[i], m = { type: 'box', x: c * TILE, y: surfY(k), w: q.w * TILE, h: 10, dx: 0, dy: 0, name: String(name).replace('{hero}', ((G.heroInfo && G.heroInfo.name) || 'you')).toUpperCase(), i }; rt.movers.push(m); return m; });
    return o;
  });
}

/** Where box i is after n moves: a slot's [col, height]. */
function orgSlot(o, i, n) { const S = o.def.slots; return S[(i + n) % S.length]; }

function updateOrg(entry) {
  const h = G.hero;
  for (const o of entry.rt.org || []) {
    const rest = o.def.rest || ORG_REST, near = o.boxes.some((m) => onScreen(m.x + m.w / 2, 40) && Math.abs(m.y - G.cam.y - H / 2) < H * 0.75);
    if (o.def.flee && !o.fled && o.t < rest) { const m = o.boxes.find((q) => q.name === o.def.flee.replace('{hero}', (G.heroInfo && G.heroInfo.name) || 'you').toUpperCase()); if (m && h.onGround && h.onMover !== m && Math.abs(h.x + 5 - m.x - m.w / 2) < ORG_NEAR && Math.abs(h.y + h.h - m.y) < 64) { o.fled = true; o.t = rest; } }
    if (o.t === rest && near) { Sound.sfx('chime'); }
    if (o.t === rest + ORG_WARN && near) Sound.sfx('gate');
    const u = clamp((o.t - rest - ORG_WARN) / ORG_MOVE, 0, 1), e = u * u * (3 - 2 * u);
    for (const m of o.boxes) {
      const [c0, k0] = orgSlot(o, m.i, o.n), [c1, k1] = orgSlot(o, m.i, o.n + 1), x = lerp(c0, c1, e) * TILE, y = lerp(surfY(k0), surfY(k1), e);
      m.dx = x - m.x; m.dy = y - m.y; m.x = x; m.y = y;
    }
    if (++o.t > rest + ORG_WARN + ORG_MOVE) { o.t = 0; o.n++; }
  }
}

function drawOrg(g, entry, cx, cy) {
  const d = painter(g);
  for (const o of entry.rt.org || []) {
    const S = o.def.slots, w = o.def.w * TILE, top = Math.round(surfY(Math.max(...S.map((s) => s[1])) + 4) - cy), rest = o.def.rest || ORG_REST, warn = o.t >= rest && o.t < rest + ORG_WARN;
    const xs = S.map((s) => s[0] * TILE - cx + w / 2), a = Math.min(...xs), b = Math.max(...xs); if (b < -80 || a > W + 80) continue;
    d.r(a, top, b - a + 2, 2, '#3a2c3a'); d.r((a + b) / 2, top - 40, 2, 40, '#3a2c3a'); // the line they all report to
    for (const m of o.boxes) {
      const x = Math.round(m.x - cx), y = Math.round(m.y - cy); if (x > W + 4 || x + w < -4) continue;
      d.r(x + w / 2, Math.max(-2, top), 2, Math.max(0, y - Math.max(-2, top)), '#3a2c3a');
      d.r(x, y, w, 15, '#140c1c'); d.r(x + 1, y + 1, w - 2, 13, '#e8dcc0'); d.r(x + 1, y + 1, w - 2, 2, '#fff8e4'); d.r(x + 1, y + 11, w - 2, 3, m.name === ((G.heroInfo && G.heroInfo.name) || 'you').toUpperCase() ? '#c84a4a' : '#8a6a4a');
      drawText(g, m.name.slice(0, Math.floor((w - 6) / 6)), x + w / 2, y + 4, '#3a2430', { align: 'center' });
    }
    if (warn && o.t % 16 < 11) for (const m of o.boxes) { // where it will be
      const [c1, k1] = orgSlot(o, m.i, o.n + 1), x = Math.round(c1 * TILE - cx), y = Math.round(surfY(k1) - cy); if (x > W || x + w < 0) continue;
      for (let q = 0; q < w; q += 6) { d.r(x + q, y - 1, 3, 1, '#ffe08a'); d.r(x + q, y + 15, 3, 1, '#ffe08a'); } for (let q = 0; q < 16; q += 6) { d.r(x - 1, y + q, 1, 3, '#ffe08a'); d.r(x + w, y + q, 1, 3, '#ffe08a'); }
    }
  }
}

/** A luggage tag, in the rubble. */
function drawTag(g, x, y) {
  const d = painter(g); for (const [a, b, c] of [[-14, 7, 9], [-4, 10, 11], [8, 6, 9]]) { d.r(x + a, y - b, c, b, '#140c1c'); d.r(x + a + 1, y - b + 1, c - 2, b - 1, '#7a6a5e'); d.r(x + a + 1, y - b + 1, c - 2, 1, '#a89888'); }
  d.r(x - 1, y - 22, 12, 9, '#140c1c'); d.r(x, y - 21, 10, 7, '#f0c860'); d.p(x + 1, y - 18, '#140c1c'); d.r(x + 3, y - 19, 6, 1, '#6a4a2a'); d.r(x + 3, y - 17, 4, 1, '#6a4a2a'); d.r(x - 4, y - 18, 4, 1, '#c84a4a');
}
