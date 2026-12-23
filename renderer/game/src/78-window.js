/* ==========================================================================
 * 78-window.js — the page's own windows, drawn by the game (user 2026-12-23: "windows like the one describing the phone
 * ringing after level 6 need to be in the style of the game to not break immersion"). The campaign's page used to lay web
 * boxes over the picture. Now it asks the game, and gets the answer as a promise:
 *   JQGame.showStory({ title, text, lines, biome, castle, ring, rest })  a scene of the climb over the World Map: the hero
 *       on the road through that land, and the text letter by letter. Resolves true when read, null if the map isn't open.
 *   JQGame.ask({ title, text, buttons: [{ id, label }], cancel, input: { label, max, placeholder }, dark })  a question.
 *       Resolves { id, value }. cancel: the button Esc stands for. dark: over black and the logo, before a game is loaded.
 * One is up at a time (the last in G.windows); it takes the keys and the mouse, and all else stands still.
 * ======================================================================== */
const STORY_FADE = 16; // frames to black, and out of it again
const ASK = { w: 236, pad: 12, row: 15, field: 124 };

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
  const buttons = (o.buttons && o.buttons.length ? o.buttons : [{ id: 'ok', label: 'OK' }]).slice(0, 3).map((b) => ({ id: b.id, label: String(b.label) }));
  const input = o.input ? { label: String(o.input.label || ''), max: o.input.max || 16, placeholder: String(o.input.placeholder || ''), value: '' } : null;
  return openWindow({ kind: 'ask', title: String(o.title || ''), text: String(o.text || ''), buttons, cancel: o.cancel || null, input, dark: !!o.dark });
}

/** A key for the window's text field, before the game's own keys see it (Z, X and M are letters here). True if it took it. */
function windowKey(e) {
  const w = topWindow(), f = w && w.input;
  if (!f || G.settings) return false;
  if (e.key === 'Enter') { if (!e.repeat) answerWindow(w, w.buttons[0].id); }
  else if (e.key === 'Backspace') f.value = Array.from(f.value).slice(0, -1).join('');
  else if (e.key && Array.from(e.key).length === 1) {
    const known = e.key === ' ' || Array.from(normText(e.key)).every((c) => FONT_BIG.glyphs[c]); // (only what the game can draw)
    if (known && Array.from(f.value).length < f.max) { f.value += e.key; Sound.sfx('mapStep'); } else Sound.sfx('clink');
  } else return e.key !== 'Tab' && !/^F\d+$/.test(e.key); // (arrows and the rest do nothing; Tab still leaves the game)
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
  else if (P.start || P.jump || P.attack) answerWindow(w, w.buttons[w.sel].id);
}
function windowClick(p) {
  const w = topWindow();
  if (w.kind === 'story') { storyNext(w); return; }
  const b = askLayout(w).buttons.find((q) => p.x >= q.x && p.x <= q.x + q.w && p.y >= q.y && p.y <= q.y + q.h);
  if (b) answerWindow(w, b.id);
}

function askLayout(w) {
  const lines = w.text ? wrapText(w.text, ASK.w - ASK.pad * 2, 'small') : [];
  const h = 24 + lines.length * 9 + (w.input ? 24 : 0) + 6 + ASK.row + 8;
  const x = (W - ASK.w) >> 1, y = w.dark ? Math.min(82, H - h - 10) : (H - h) >> 1, by = y + h - 8 - ASK.row;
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
    const cx = (w.rest ? 0 : w.t * 0.5) + 40, d = painter(g), ts = buildTileset(w.biome), off = Math.floor(cx) % TILE;
    drawLayerSet(g, w.biome, cx, WORLD_H - H);
    if (w.castle) drawStrip(g, buildCastleLayer(), 0.6, cx, -20);
    for (let x = -off; x < W + TILE; x += TILE) { g.drawImage(ts.top[(Math.floor((x + cx) / TILE) & 3) % 3], x, 148); g.drawImage(ts.fill[0], x, 164); }
    const set = buildHeroSprites(G.heroInfo.cls), pose = w.rest ? 'idle' + (Math.floor(G.t / 16) % 4) : 'run' + (Math.floor(G.t / 5) % RUN_FRAMES);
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
function drawWindow(g) {
  const w = topWindow();
  if (w) (w.kind === 'story' ? drawStory : drawAsk)(g, w);
}
