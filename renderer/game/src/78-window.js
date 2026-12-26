/* ==========================================================================
 * 78-window.js — the page's own windows, drawn by the game (user 2026-12-23: "windows like the one describing the phone
 * ringing after level 6 need to be in the style of the game to not break immersion"). The campaign's page used to lay web
 * boxes over the picture. Now it asks the game, and gets the answer as a promise:
 *   JQGame.showStory({ title, text, lines, biome, castle, ring, rest })  a scene of the climb over the World Map: the hero
 *       on the road through that land, and the text letter by letter. Resolves true when read, null if the map isn't open.
 *   JQGame.ask({ title, text, buttons: [{ id, label }], cancel, input: { label, max, placeholder, value }, list, dark })  a
 *       question; list: the buttons one under the other, as a menu (the campaign's SAVES).
 *       Resolves { id, value }. cancel: the button Esc stands for. dark: over black and the logo, before a game is loaded.
 *   openItem({ item, title, done })  something important received (the game's own, not the page's): a big window with the thing
 *       itself, what it does and how to use it (user 2026-12-24: "Cut to large window -> thermos received!").
 * One is up at a time (the last in G.windows); it takes the keys and the mouse, and all else stands still.
 * ======================================================================== */
const STORY_FADE = 16; // frames to black, and out of it again
const ITEM_HOLD = 45;  // frames before a key closes it: nobody should mash past it
const ASK = { w: 236, pad: 12, row: 15, field: 124, list: 130 };

const topWindow = () => G.windows[G.windows.length - 1] || null;
function openWindow(o) {
  const w = Object.assign({ t: 0, sel: 0, closing: 0 }, o);
  clearInput();
  G.windows.push(w);
  focusCanvas();
  if (w.ring) { Sound.sfx('ring'); } else Sound.sfx('menuSelect');
  return new Promise((resolve) => { w.resolve = resolve; });
}
function closeWindow(w, answer) {
  G.windows = G.windows.filter((q) => q !== w);
  clearInput();
  w.resolve(answer);
  if (w.done) w.done(answer);
}
function openItem(o) {
  const w = openWindow(Object.assign({ kind: 'item' }, o));
  Sound.sfx('unlock');
  return w;
}

function showStoryImpl(o) {
  if (G.state !== 'map' || G.fade || G.windows.length || !G.mounted) return Promise.resolve(null);
  o = o || {};
  return openWindow({ kind: 'story', title: String(o.title || ''), text: String(o.text || ''), rows: (o.lines || []).map(String).slice(0, 5), biome: BIOMES[o.biome] ? o.biome : 'forest', castle: !!o.castle, ring: !!o.ring, rest: !!o.rest, lt: 0 });
}
function askImpl(o) {
  if (!G.mounted) return Promise.resolve(null);
  o = o || {};
  if (G.state === 'play' || G.state === 'map') pause(); // (as the settings do: afterwards the pause screen is there)
  const buttons = (o.buttons && o.buttons.length ? o.buttons : [{ id: 'ok', label: 'OK' }]).slice(0, o.list ? 5 : 3).map((b) => ({ id: b.id, label: String(b.label) }));
  const input = o.input ? { label: String(o.input.label || ''), max: o.input.max || 16, placeholder: String(o.input.placeholder || ''), value: String(o.input.value || '') } : null;
  return openWindow({ kind: 'ask', title: String(o.title || ''), text: String(o.text || ''), buttons, cancel: o.cancel || null, input, list: !!o.list, dark: !!o.dark });
}

/** A key for the window's text field, before the game's own keys see it (Z, X and M are letters here). True if it took it. */
function windowKey(e) {
  const w = topWindow(), f = w && w.input;
  if (!f || G.settings) return false;
  if (e.key === 'Enter') { if (!e.repeat) answerWindow(w, w.buttons[w.sel].id); }
  else if (/^Arrow/.test(e.key)) { // (the arrows choose the button Enter presses; letters all go in the field)
    const n = w.buttons.length;
    if (n > 1) { w.sel = (w.sel + (/Left|Up/.test(e.key) ? n - 1 : 1)) % n; Sound.sfx('menuMove'); }
    return true;
  }
  else if (e.key === 'Backspace') f.value = Array.from(f.value).slice(0, -1).join('');
  else if (e.key && Array.from(e.key).length === 1) {
    const known = e.key === ' ' || Array.from(normText(e.key)).every((c) => FONT_BIG.glyphs[c]); // (only what the game can draw)
    if (known && Array.from(f.value).length < f.max) { f.value += e.key; Sound.sfx('mapStep'); } else Sound.sfx('clink');
  } else return e.key !== 'Tab' && !/^F\d+$/.test(e.key); // (the rest do nothing; Tab still leaves the game)
  w.typedAt = G.t;
  return true;
}
function answerWindow(w, id) {
  Sound.sfx(id === w.cancel ? 'menuMove' : 'menuSelect');
  closeWindow(w, { id, value: w.input ? w.input.value.trim() : undefined });
}

const storyChars = (w) => Math.floor(w.lt * 0.8);
const storyRead = (w) => storyChars(w) >= w.text.length;
function storyNext(w) {
  if (w.closing || w.t < STORY_FADE * 2) return; // (a key still down from the map doesn't skip it)
  if (!storyRead(w)) { w.lt = 9999; return; }
  w.closing = 1; Sound.sfx('menuMove');
}
function updateWindow(P) {
  const w = topWindow();
  w.t++;
  if (w.kind === 'item') {
    if (w.t > ITEM_HOLD && (P.start || P.jump || P.attack || P.interact || P.pause)) { Sound.sfx('menuSelect'); closeWindow(w, true); }
    return;
  }
  if (w.kind === 'story') {
    if (w.closing) { if (++w.closing > STORY_FADE * 2) closeWindow(w, true); return; }
    if (w.t > STORY_FADE * 2) w.lt++;
    if (!storyRead(w) && w.lt % 5 === 1) Sound.sfx('mapStep');
    if (P.pause) w.lt = 9999;
    if (P.start || P.jump || P.attack || P.interact || P.right || P.pause) storyNext(w);
    return;
  }
  if (w.input) return; // (windowKey)
  const n = w.buttons.length;
  if (P.left || P.up) { w.sel = (w.sel + n - 1) % n; Sound.sfx('menuMove'); }
  else if (P.right || P.down) { w.sel = (w.sel + 1) % n; Sound.sfx('menuMove'); }
  if (P.pause && w.cancel) answerWindow(w, w.cancel);
  else if (w.t < (w.wait || 0)) return; // (a second tap of the key that asked is no answer)
  else if (P.start || P.jump || P.attack) answerWindow(w, w.buttons[w.sel].id);
}
function windowClick(p) {
  const w = topWindow();
  if (w.kind === 'story') { storyNext(w); return; }
  if (w.kind === 'item') { if (w.t > ITEM_HOLD) closeWindow(w, true); return; }
  const b = askLayout(w).buttons.find((q) => p.x >= q.x && p.x <= q.x + q.w && p.y >= q.y && p.y <= q.y + q.h);
  if (b) answerWindow(w, b.id);
}

function askLayout(w) {
  const lines = w.text ? wrapText(w.text, ASK.w - ASK.pad * 2, 'small') : [];
  const all1 = w.list ? w.buttons.length * (ASK.row + 3) - 3 : ASK.row; // (the buttons' height)
  const h = 24 + lines.length * 9 + (w.input ? 24 : 0) + 6 + all1 + 8;
  const x = (W - ASK.w) >> 1, y = w.dark ? Math.min(82, H - h - 10) : (H - h) >> 1, by = y + h - 8 - all1;
  if (w.list) return { x, y, h, lines, buttons: w.buttons.map((b, i) => ({ id: b.id, label: b.label, x: (W - ASK.list) >> 1, y: by + i * (ASK.row + 3), w: ASK.list, h: ASK.row })) };
  const ws = w.buttons.map((b) => textWidth(b.label) + 18), all = ws.reduce((a, b) => a + b, 0) + (ws.length - 1) * 8;
  let bx = Math.round((W - all) / 2);
  const buttons = w.buttons.map((b, i) => { const r = { id: b.id, label: b.label, x: bx, y: by, w: ws[i], h: ASK.row }; bx += ws[i] + 8; return r; });
  return { x, y, h, lines, buttons };
}
function drawAsk(g, w) {
  const L = askLayout(w), d = painter(g);
  if (w.dark) {
    g.fillStyle = '#07050d'; g.fillRect(0, 0, W, H);
    const logo = buildLogo(); g.drawImage(logo, Math.round((W - logo.width) / 2), 18);
    drawText(g, gameText('subtitle'), W / 2, 22 + logo.height, '#a8a0c8', { align: 'center' });
  } else { g.fillStyle = 'rgba(8,6,20,0.55)'; g.fillRect(0, 0, W, H); }
  panel(g, L.x, L.y, ASK.w, L.h, '#1e1830', '#f0e0b0');
  if (w.icon) { g.imageSmoothingEnabled = false; for (const x of [L.x + ASK.pad, L.x + ASK.w - ASK.pad - w.icon.width]) g.drawImage(w.icon, x, L.y + 6); }
  drawText(g, w.title.toUpperCase(), W / 2, L.y + 8, '#fff0a0', { align: 'center', font: 'big' });
  let y = L.y + 22;
  L.lines.forEach((ln) => { drawText(g, ln, W / 2, y, '#d8d0ff', { align: 'center' }); y += 9; });
  if (w.input) {
    const f = w.input, fx = L.x + ASK.w - ASK.pad - ASK.field;
    y += 5;
    drawText(g, f.label.toUpperCase(), fx - 8, y + 4, '#ffffff', { align: 'right' });
    d.r(fx, y, ASK.field, 13, G.focused ? '#7af8ff' : '#4a4280'); d.r(fx + 1, y + 1, ASK.field - 2, 11, '#0e0c18');
    const shown = f.value || (G.focused ? '' : 'CLICK TO TYPE');
    if (shown) drawText(g, shown, fx + 5, y + 3, f.value ? '#ffffff' : '#8a84a0', { font: f.value ? 'big' : 'small' });
    else drawText(g, f.placeholder, fx + 9, y + 4, '#5a5478');
    const cx = fx + 5 + (f.value ? textWidth(f.value, 'big') + (/ $/.test(f.value) ? 0 : 1) : 0);
    if (G.focused && ((G.t - (w.typedAt || 0)) % 40 < 24)) d.r(cx, y + 2, 1, 9, '#fff0a0');
  }
  L.buttons.forEach((b, i) => {
    const on = i === w.sel;
    d.r(b.x, b.y, b.w, b.h, on ? '#fff0a0' : '#4a4280'); d.r(b.x + 1, b.y + 1, b.w - 2, b.h - 2, on ? '#6a4a10' : '#2a2444');
    d.r(b.x + 1, b.y + 1, b.w - 2, 1, 'rgba(255,255,255,0.18)');
    drawText(g, b.label.toUpperCase(), b.x + b.w / 2, b.y + 5, on ? '#fff0a0' : '#b8b0d8', { align: 'center' });
  });
}

function drawStory(g, w) {
  // the map goes to black, the scene comes out of it, and the same on the way back
  const F = STORY_FADE, t = w.closing || w.t, inScene = w.closing ? t < F : t >= F;
  const dark = clamp(t < F ? t / F : 2 - t / F, 0, 1);
  if (inScene) {
    const cx = (w.rest ? 0 : w.t * 1.2) + 40, d = painter(g), ts = buildTileset(w.biome), off = Math.floor(cx) % TILE;
    drawLayerSet(g, w.biome, cx, WORLD_H - H);
    if (w.castle) drawStrip(g, buildCastleLayer(), 0.6, cx, -20);
    for (let x = -off; x < W + TILE; x += TILE) { g.drawImage(ts.top[(Math.floor((x + cx) / TILE) & 3) % 3], x, 148); g.drawImage(ts.fill[0], x, 164); }
    const set = buildHeroSprites(G.heroInfo.cls), pose = w.rest ? 'idle' + (Math.floor(G.t / 16) % 4) : 'run' + runFrame(cx, G.heroInfo.cls);
    g.drawImage(set[pose][Math.floor(G.t / 8) % 2][0], 144 - HERO_PAD, 148 - 31 - HERO_PAD);
    drawVignette(g);
    d.r(0, 0, W, 12, '#07050d'); d.r(0, H - 12, W, 12, '#07050d');
    const lines = wrapText(w.text, 256, 'small'), h = 14 + lines.length * 10 + (w.rows.length ? 5 + w.rows.length * 9 : 0) + 6;
    drawText(g, w.title, W / 2, 18, '#fff0a0', { align: 'center', font: 'big', outline: '#140c1c' });
    panel(g, 22, 31, W - 44, h, '#1e1830', '#f0e0b0');
    let left = storyChars(w), y = 39;
    lines.forEach((ln) => { if (left > 0) drawText(g, ln.slice(0, left), 32, y, '#ffffff'); left -= ln.length + 1; y += 10; });
    if (storyRead(w)) {
      w.rows.forEach((ln, i) => drawText(g, '★ ' + ln, 32, y + 4 + i * 9, '#f0c040'));
      if (G.t % 40 < 26) drawText(g, 'Z →', W - 28, 31 + h - 8, '#fff0a0', { align: 'right' });
    }
  }
  g.fillStyle = 'rgba(7,5,13,' + dark.toFixed(3) + ')'; g.fillRect(0, 0, W, H);
}
/** The thermos, close up. 34 x 62, x and y its top left. */
function drawBigThermos(d, x, y) {
  const O = '#140c1c';
  d.r(x + 7, y, 20, 13, O); d.r(x + 8, y + 1, 18, 11, '#3a4458'); d.r(x + 8, y + 1, 18, 1, '#8a9ab8'); d.r(x + 10, y + 2, 3, 9, '#7a88a4'); d.r(x + 23, y + 2, 2, 10, '#262e40'); d.r(x + 8, y + 8, 18, 1, '#262e40'); // the cup, for a lid
  d.r(x + 9, y + 13, 16, 3, O); d.r(x + 10, y + 13, 14, 2, '#8a96ac');
  d.r(x + 3, y + 15, 28, 47, O); d.r(x + 5, y + 14, 24, 2, O);
  d.r(x + 4, y + 17, 26, 44, '#a8b4c8'); d.r(x + 5, y + 16, 24, 1, '#c8d2e4'); d.r(x + 6, y + 18, 3, 42, '#f0f6ff'); d.r(x + 10, y + 18, 1, 42, '#d0daea'); d.r(x + 24, y + 17, 3, 44, '#8290aa'); d.r(x + 27, y + 17, 3, 44, '#5e6c86');
  d.r(x + 4, y + 27, 26, 14, '#d83a4a'); d.r(x + 4, y + 27, 26, 1, '#ff8a94'); d.r(x + 6, y + 28, 3, 12, '#ff7a86'); d.r(x + 27, y + 27, 3, 14, '#8a1e2c'); d.r(x + 4, y + 40, 26, 1, '#8a1e2c'); // the company's band
  d.r(x + 13, y + 30, 8, 8, '#fff0d0'); d.r(x + 15, y + 32, 4, 4, '#d83a4a'); d.r(x + 16, y + 30, 2, 8, '#fff0d0');
  d.r(x + 8, y + 46, 20, 10, '#e8dcb0'); d.r(x + 8, y + 46, 20, 1, '#fff8dc'); d.r(x + 8, y + 55, 20, 1, '#b8a878'); d.r(x + 7, y + 48, 1, 6, '#e8dcb0'); // a strip of tape, and whose it was
  d.r(x + 4, y + 59, 26, 2, '#5e6c86');
}
const ITEMS = {
  thermos: { draw: (g, d, x, y) => { drawBigThermos(d, x - 17, y - 31); drawText(g, 'SAM', x + 1, y + 17, '#4a3a5c', { align: 'center' }); },
    more: () => (flaskTier() < FLASK_TIERS ? '(UPGRADEABLE)' : ''), does: () => (flaskTier() > 1 ? 'Holds ' + flaskTier() + ' drinks. Each one gives back ' + flaskTier() + ' hearts.' : 'Holds 1 drink. It gives back 1 heart.'),
    key: 'V', verb: 'TO DRINK', how: ['Stand still for it: a hit stops you.', 'Water coolers fill it up again.'] },
  // things found (59-secrets.js): what they are, never what they are for
  stapler: { title: 'Red stapler found!', draw: (g, d, x, y) => drawBigStapler(d, x - 26, y - 17), more: () => '', does: () => 'Somebody will be missing this.', how: ['Kept with your things.'] },
  // (the first anybody sees: Level 1 has no vending machine. The two hearts are the ones that have just joined the row)
  doughnut: { title: 'Doughnut found!', draw: (g, d, x, y) => { drawBigDoughnut(g, x, y); for (const q of [-46, 37]) g.drawImage(icedHeart(), x + q, y - 5); }, more: () => '', does: () => '2 extra hearts on top of yours.', how: ['They last until you beat this level,', 'and come back if you die.'] },
};
/** The stapler, close up. 52 x 34, x and y its top left. */
function drawBigStapler(d, x, y) {
  const O = '#140c1c';
  d.r(x, y + 26, 52, 8, O); d.r(x + 1, y + 27, 50, 6, '#5e6c86'); d.r(x + 1, y + 27, 50, 2, '#a8b4c8'); d.r(x + 4, y + 25, 9, 2, O); d.r(x + 5, y + 26, 7, 1, '#e8f0ff'); // the base, and the plate the staples fold on
  d.r(x + 38, y + 13, 12, 14, O); d.r(x + 39, y + 14, 10, 13, '#7a88a4'); d.r(x + 39, y + 14, 2, 13, '#c8d2e4'); d.r(x + 42, y + 18, 4, 4, O); d.r(x + 43, y + 19, 2, 2, '#c8d2e4'); // the hinge
  d.r(x + 2, y + 15, 40, 6, O); d.r(x + 3, y + 16, 38, 4, '#8a96ac'); d.r(x + 3, y + 16, 38, 1, '#dce6f4'); // the magazine
  d.r(x + 5, y + 2, 40, 14, O); d.r(x + 1, y + 6, 6, 10, O); d.r(x + 43, y + 5, 7, 12, O); d.r(x + 9, y, 30, 3, O); // the arm
  d.r(x + 6, y + 3, 38, 12, '#d8283a'); d.r(x + 2, y + 7, 5, 8, '#d8283a'); d.r(x + 43, y + 6, 6, 10, '#d8283a'); d.r(x + 10, y + 1, 28, 2, '#d8283a');
  d.r(x + 10, y + 1, 26, 1, '#ffb0b4'); d.r(x + 7, y + 3, 32, 2, '#ff6a72'); d.r(x + 9, y + 4, 12, 1, '#ffffff'); d.r(x + 3, y + 12, 46, 3, '#8a1626'); d.r(x + 2, y + 8, 2, 4, '#ff6a72');
}
function drawItem(g, w) {
  const I = ITEMS[w.item], d = painter(g), u = Math.min(1, w.t / 10), x = 24, y = 10, ww = W - 48, h = H - 20, mx = W / 2, my = 76;
  if (w.t < 5) { g.fillStyle = SCREEN.flash === 'soft' ? 'rgba(200,190,230,0.35)' : 'rgba(255,255,255,0.9)'; g.fillRect(0, 0, W, H); return; } // the cut
  g.fillStyle = 'rgba(8,6,20,0.8)'; g.fillRect(0, 0, W, H);
  const hh = Math.round(h * u), yy = y + ((h - hh) >> 1);
  panel(g, x, yy, ww, hh, '#1e1830', '#f0c040');
  if (u < 1) return;
  // light turning slowly behind it
  g.save(); g.beginPath(); g.rect(x + 2, y + 25, ww - 4, 83); g.clip();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + w.t * 0.006, b = a + 0.26;
    g.fillStyle = i % 2 ? 'rgba(255,214,110,0.10)' : 'rgba(255,214,110,0.17)';
    g.beginPath(); g.moveTo(mx, my); g.lineTo(mx + Math.cos(a) * 190, my + Math.sin(a) * 190); g.lineTo(mx + Math.cos(b) * 190, my + Math.sin(b) * 190); g.closePath(); g.fill();
  }
  g.restore();
  for (let i = 0; i < 4; i++) d.disk(mx, my, 40 - i * 7, 'rgba(255,224,140,0.07)');
  drawText(g, w.title.toUpperCase(), mx, y + 8, '#fff0a0', { align: 'center', font: 'big', scale: 2, outline: '#140c1c' });
  I.draw(g, d, mx, my + Math.round(Math.sin(w.t * 0.05) * 2));
  for (let i = 0; i < 5; i++) { const k = (w.t + i * 23) % 60, a = i * 2.4 + Math.floor((w.t + i * 23) / 60), sx = Math.round(mx + Math.cos(a) * 34), sy = Math.round(my + Math.sin(a) * 28); if (k < 18) { const r = k < 6 || k > 12 ? 1 : 2; d.r(sx - r, sy, r * 2 + 1, 1, '#ffffff'); d.r(sx, sy - r, 1, r * 2 + 1, '#ffffff'); } }
  let ty = y + 111;
  const say = I.does(), more = I.more(), sw = textWidth(say) + (more ? 5 + textWidth(more) : 0), sx0 = Math.round(mx - sw / 2);
  drawText(g, say, sx0, ty, '#ffffff'); if (more) drawText(g, more, sx0 + textWidth(say) + 5, ty, '#8af0a8'); ty += 12;
  if (!I.key) ty += 6; else {
  const kw = 13, vw = textWidth(I.verb), line = 'PRESS', lw = textWidth(line), all = lw + 5 + kw + 5 + vw; let kx = Math.round(mx - all / 2);
  drawText(g, line, kx, ty + 3, '#fff0a0'); kx += lw + 5;
  const down = w.t % 70 > 50 ? 1 : 0; d.r(kx, ty - 1, kw, 13, '#140c1c'); d.r(kx + 1, ty + down, kw - 2, 10, '#e8e2d0'); d.r(kx + 1, ty + 9 + down, kw - 2, 2 - down, '#a8a08a'); drawText(g, I.key, kx + 7, ty + 2 + down, '#2a2036', { align: 'center' }); kx += kw + 5;
  drawText(g, I.verb, kx, ty + 3, '#fff0a0'); ty += 16;
  }
  I.how.forEach((q, i) => drawText(g, q, mx, ty + i * 9, '#c8c0e8', { align: 'center' }));
  if (w.t > ITEM_HOLD && G.t % 40 < 26) drawText(g, 'Z →', x + ww - 8, y + h - 10, '#fff0a0', { align: 'right' });
}
function drawWindow(g) {
  const w = topWindow();
  if (w) (w.kind === 'story' ? drawStory : w.kind === 'item' ? drawItem : drawAsk)(g, w);
}
