/* ==========================================================================
 * 80-api.js — input, fixed-timestep loop, camera, state machine and the
 * public window.JQGame API (SPEC §3).
 * ======================================================================== */

const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  // Hollow Knight style (user request 2026-12-22): arrows, Z jump, X attack, C special; Space jumps too. The left-hand
  // set is WASD, Space, J attack and K special: W is Up (it was a jump key, which left that hand no way to aim up)
  KeyZ: 'jump', Space: 'jump',
  KeyX: 'attack', KeyJ: 'attack', KeyC: 'special', KeyK: 'special',
  KeyE: 'interact', Escape: 'pause', KeyM: 'mute', KeyT: 'crt', Enter: 'start', NumpadEnter: 'start',
  KeyQ: 'quit', Backspace: 'quit',
  KeyV: 'drink', KeyL: 'drink', // the thermos: next to C, and next to K for the left-hand set (58-snacks.js)
};
const KEY_FALLBACK = { ' ': 'Space', Spacebar: 'Space', Esc: 'Escape', Left: 'ArrowLeft', Right: 'ArrowRight', Up: 'ArrowUp', Down: 'ArrowDown' };

const IN = { held: {}, pressed: {} };
function clearInput() { IN.held = {}; IN.pressed = {}; }

function actionFor(e) {
  let code = e.code;
  if (!code || !KEYMAP[code]) {
    const k = KEY_FALLBACK[e.key] || (e.key && e.key.length === 1 ? 'Key' + e.key.toUpperCase() : e.key);
    code = k;
  }
  return KEYMAP[code] || null;
}

const H_ = {}; // bound DOM handlers

function onKeyDown(e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  Sound.unlock();
  if (windowKey(e)) { e.preventDefault(); e.stopPropagation(); return; } // (typing in a window: 78-window.js)
  const a = actionFor(e);
  if (!a) return;
  e.preventDefault();
  e.stopPropagation();
  if (G.autoPaused) { onFocus(); if (a === 'pause') return; } // a key that reaches the game means it has the keyboard
  if (a === 'mute') {
    if (!e.repeat) {
      Sound.toggleMute();
      // optional event so the app can remember the choice in the save
      emit(Object.assign({ type: 'audio' }, Sound.volumes)); // delivered by the next update step
    }
    return;
  }
  if (a === 'crt') { // the TV look: T steps through light, full and off (the settings menu has the whole slider)
    if (!e.repeat) { SCREEN.tv = SCREEN.tv === 0 ? TV_NAMES.light : SCREEN.tv < 70 ? TV_NAMES.full : TV_NAMES.off; G.crtShown = 90; emitScreen(); }
    return;
  }
  if (!e.repeat) IN.pressed[a] = true;
  IN.held[a] = true;
}
function onKeyUp(e) {
  const a = actionFor(e);
  if (!a) return;
  e.preventDefault();
  IN.held[a] = false;
}
function onBlur() {
  G.focused = false;
  clearInput();
  if ((G.state === 'play' || G.state === 'map') && !G.paused) { G.autoPaused = true; Sound.setDuck(true); }
}
function onFocus() {
  G.focused = true;
  clearInput(); // a key let go while the game wasn't listening must not stay held (keys still down repeat anyway)
  if (G.autoPaused) { G.autoPaused = false; if (!G.paused) Sound.setDuck(false); }
}
function canvasPoint(e) {
  const r = G.canvas.getBoundingClientRect();
  const dpr = G.canvas.width / Math.max(1, r.width);
  const px = (e.clientX - r.left) * dpr, py = (e.clientY - r.top) * dpr;
  const v = G.view || { dx: 0, dy: 0, scale: 1 };
  return { x: (px - v.dx) / v.scale, y: (py - v.dy) / v.scale };
}
function onPointerDown(e) {
  Sound.unlock();
  try { G.canvas.focus({ preventScroll: true }); } catch (err) { G.canvas.focus(); }
  if (G.windows.length && !G.settings) { onFocus(); windowClick(canvasPoint(e)); return; }
  if (G.state === 'title' && !G.settings) { if (G.armed) IN.pressed.start = true; return; }
  const p = canvasPoint(e);
  if (G.settings) { settingsClick(p); return; }
  if (G.paused) {
    for (const b of pauseButtons()) {
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
        choosePause(b.id);
        return;
      }
    }
    return;
  }
  if (G.autoPaused) { onFocus(); return; } // this click just gives the game its focus back (even if the browser never says so)
  if (G.death) {
    if (G.death.t < DEATH_INPUT_DELAY) return;
    const hit = deathButtons().findIndex((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
    if (hit >= 0) { G.death.sel = hit; chooseDeath(deathRows()[hit]); }
    return;
  }
  if (G.state === 'map') mapClick(p);
  else if (G.state === 'results') IN.pressed.click = true;
}

/* ---------------- loop ---------------- */
function frame(now) {
  if (!G.mounted) return;
  G.raf = requestAnimationFrame(frame);
  if (G.last == null) G.last = now;
  const dt = Math.min(250, now - G.last);
  G.last = now;
  G.acc += dt;
  let steps = 0;
  while (G.acc >= STEP_MS && steps < 5) {
    try { update(); } catch (err) { console.error('[JQGame] update error', err); }
    G.acc -= STEP_MS; steps++;
  }
  if (steps >= 5) G.acc = 0;
  Sound.tick();
  try { render(); } catch (err) { console.error('[JQGame] render error', err); }
}

function pickMusic() {
  if (G.state === 'title') return 'title';
  if (G.state === 'map') return 'map';
  const seg = G.level;
  if (!seg) return 'map';
  if (G.scene && G.scene.id === 'fall') return letgoSong(); // (an ordinary office, and then only wind: 77-letgo.js)
  const I = G.fight && G.fight.intro;
  if (G.fight && G.fight.boss && !G.fight.boss.dying && G.fight.boss.state !== 'hidden' && !(I && I.t < I.roarAt) && !printerRising(G.fight.boss)) return 'boss';
  if (seg.milestone === 'offer' && G.entry && G.hero && G.hero.x > G.entry.geo.castleFrom) return 'finale';
  if (seg.milestone === 'rejected' && !(G.entry && G.entry.geo.map && G.hero && Math.abs(G.hero.x - G.entry.geo.exitX) + Math.abs(G.hero.y - G.entry.geo.exitY) > 260)) return 'forge'; // (in a drawn map only by the forge itself)
  if (isTown(seg)) return 'map';
  if (G.entry && G.entry.rt.lines && G.entry.rt.lines.two) return G.entry.rt.lines.quiet ? null : 'office'; // (on hold, and then not: 59-lines.js)
  return seg.biome || 'forest';
}

function approach(v, target, step) { return v < target ? Math.min(target, v + step) : Math.max(target, v - step); }

/** Title → Press Start → the World Map. */
function beginGame() {
  G.started = true;
  Sound.sfx('menuSelect');
  emit({ type: 'started' });
  openMap({});
}

/** A button of the pause screen (pauseButtons). */
function choosePause(id) {
  if (id === 'settings') openSettings();
  else if (id === 'map') toMapImpl();
  else if (G.pauseMenu.some((m) => m.id === id)) emit({ type: 'pauseMenu', id }); // (the page answers, with a window: 78-window.js)
  else { resume(); Sound.sfx('pause'); }
}

const NO_INPUT = { held: {}, pressed: {} };

/** A name card or the map's banner is in the banners' place: a message waits its turn. */
function bannerBusy() { return !!(G.card || G.bossCard || (G.state === 'map' && G.map && G.map.banner)); }
function tickCards() {
  for (const k of ['message', 'card', 'bossCard', 'fightBanner']) { const c = G[k]; if (c && !(k === 'message' && bannerBusy())) { c.t++; if (c.t >= c.len) G[k] = null; } }
}

function update() {
  G.t++;
  const P = IN.pressed;
  if (G.gateCooldown > 0) G.gateCooldown--;
  const done = () => { IN.pressed = {}; flushEvents(); };

  // fades: a fade with a midpoint action (entering a level) freezes everything until it fires
  if (G.fade) {
    const f = G.fade;
    f.t++;
    if (f.mid && f.t >= (f.peak || 1)) { const cb = f.mid; f.mid = null; cb(); }
    if (G.fade === f && f.t >= f.len) G.fade = null;
    if (G.fade && G.fade.mid) return done();
  }

  if (G.settings) { updateSettings(P); return done(); } // (76-settings.js: it takes the keys; all else stands still)

  if (G.windows.length) { updateWindow(P); return done(); } // (78-window.js: the same)

  if (G.state === 'title') {
    if (G.armed && (P.start || P.jump || P.attack)) beginGame();
    else if (P.pause) emit({ type: 'menu' });
    return done();
  }

  // pause handling (map and levels)
  if (G.paused || G.autoPaused) {
    if (G.paused) {
      const btns = pauseButtons(), n = btns.length;
      G.pauseSel = Math.min(G.pauseSel || 0, n - 1);
      if (P.left || P.up) { G.pauseSel = (G.pauseSel + n - 1) % n; Sound.sfx('menuMove'); }
      else if (P.right || P.down) { G.pauseSel = (G.pauseSel + 1) % n; Sound.sfx('menuMove'); }
      if (P.pause) choosePause('resume');
      else if (P.quit && G.level && G.state === 'play') toMapImpl();
      else if (P.start || P.jump || P.attack) choosePause(btns[G.pauseSel].id);
    }
    return done();
  }

  // the gear picker (57-gear.js) takes the keys while it is open; the map or the town keeps moving behind it
  if (G.gearPick) {
    updateGearPick(P);
    if (G.state === 'map') { updateMap({}); tickCards(); Sound.music('map'); } else if (G.state === 'play') stepLevel(NO_INPUT);
    return done();
  }
  // a gear slot earned and not chosen yet (a boss beaten, or a class not played since): choose it on the map
  if (G.state === 'map' && G.gear && G.map && !G.map.picker && !G.map.walk && !G.map.banner && !G.fade && missingGearSlot(G.heroInfo.cls) >= 0) {
    openGearPick('earn');
    return done();
  }

  if (G.state === 'map') {
    // the hero picker takes the keys while it is open (the map keeps animating behind it)
    if (G.map && G.map.picker) { updateHeroPicker(P); updateMap({}); tickCards(); Sound.music('map'); return done(); }
    if (P.special && G.map && !G.fade) { openHeroPicker(); return done(); }
    if (P.pause) { G.paused = true; G.pauseSel = 0; Sound.setDuck(true); Sound.sfx('pause'); emit({ type: 'menu' }); return done(); }
    updateMap(P);
    tickCards();
    Sound.music('map');
    return done();
  }

  if (G.state === 'results') {
    updateResults(P);
    if (G.state === 'results') stepLevel(NO_INPUT);
    return done();
  }

  // the death screen (62-death.js): it takes the keys and the level stays frozen behind it
  if (G.death && G.state === 'play') {
    updateDeath(P);
    tickCards();
    return done();
  }
  // the blacksmith's or a vending machine's menu: it takes the keys (Esc closes it); a town keeps moving, a level waits
  if (G.shop && G.state === 'play') {
    updateShop(P);
    if (isTown(G.level)) stepLevel(NO_INPUT);
    return done();
  }
  if (G.scene) { updateScene(P); stepLevel(NO_INPUT); return done(); } // (77-scene.js: Esc skips it)
  // playing a level
  if (P.pause) {
    G.paused = true; G.pauseSel = 0; Sound.setDuck(true); Sound.sfx('pause');
    emit({ type: 'menu' });
    return done();
  }
  stepLevel(IN);
  return done();
}

/** One fixed step of the level being played (also runs, without input, under the results screen). */
function stepLevel(inp) {
  const entry = G.entry;
  if (!entry || !G.hero) return;
  if (G.hitstop > 0) { // (the pause after a hit: no step runs, but an attack or jump press is kept for the next: heldPress)
    G.hitstop--;
    if (G.state === 'play') for (const a of HELD_PRESSES) if (inp.pressed[a]) G.hero.heldPress[a] = true;
    return;
  }
  G.hitList = null;
  G.activeList = activeEntries();
  updateMovers(entry);
  const live = G.state === 'play';
  if (G.fight && G.fight.intro) inp = introInput(G.fight.intro); // boss intro: the hero walks in on its own
  G.interactTarget = live && G.hero.dead === 0 && G.hero.onGround ? findInteract() : null;
  if (G.interactTarget && (inp.pressed.interact || inp.pressed.up) && G.hero.dead === 0) {
    doInteract(G.interactTarget);
    inp.pressed.up = false; inp.pressed.interact = false;
  }
  if (G.run && G.run.climb) updateClimb(); else updateHero(inp); // (up the stairs out of a basement: 77-scene.js)
  if (!G.entry) return; // the hero's step can end the level (never today, but stay safe)
  updateEntry(entry);
  updateSpecials(entry);
  updateProjectiles();
  updateParticles();

  // the Reorg Warlock's spell runs out on its own after ~6 s
  if (G.spell && --G.spell.t <= 0) endSpell(false);
  if (G.ripple && ++G.ripple.t >= 40) G.ripple = null;
  if (G.bossRefill && ++G.bossRefill.t >= G.bossRefill.len) G.bossRefill = null;

  // modifiers
  const seg = G.level;
  G.fx.night = approach(G.fx.night, G.mods.night ? 1 : 0, 0.02);
  G.fx.rain = approach(G.fx.rain, G.mods.rain ? 1 : 0, 0.02);
  G.fx.cave = approach(G.fx.cave || 0, biomeGloom(seg, true), 0.02);
  G.fx.spell = approach(G.fx.spell || 0, G.spell ? 1 : 0, 0.05);
  // no gusts in a boss room (user request 2026-12-22: "don't have gust modifiers on boss rooms"): during a boss fight,
  // or with the hero inside a boss arena (or in its doorway, 2 tiles short)
  const ar = G.entry && G.entry.rt.arena, hxm = G.hero ? G.hero.x + G.hero.w / 2 : 0;
  // (the ghost's clearing counts, hx0 to hx1)
  const bossRoom = !!G.fight || !!(ar && ar.ax0 != null && hxm >= ar.ax0 - 2 * TILE && hxm <= ar.ax1) || !!(ar && ar.hx0 != null && hxm >= ar.hx0 && hxm <= ar.hx1);
  if (G.mods.wind && !bossRoom) {
    const cyc = Math.floor(G.t / 300), ph = G.t % 300;
    const dir = hashStr(seg.key + ':' + cyc) & 1 ? 1 : -1;
    const s = ph >= 170 ? clamp(Math.min((ph - 170) / 20, (300 - ph) / 20), 0, 1) : 0;
    G.windPush = live ? PHYS.windPush * dir * s : 0;
    if (ph === 170 && live) { Sound.sfx('wind'); floatText(G.hero.x + G.hero.w / 2, G.hero.y - 16, dir > 0 ? 'GUST →' : '← GUST', '#e0f0ff'); }
    if (s > 0.3 && G.t % 2 === 0) G.ambient.push({ x: dir > 0 ? -12 : W + 2, y: 10 + Math.random() * 160, vx: dir * (4 + Math.random() * 2), vy: 0, life: 120, c: '#ffffff', s: 1, streak: 8 + Math.floor(Math.random() * 8), wob: 0 });
  } else G.windPush = 0;
  // while gravity is light: floating dust and debris
  if (G.spell && G.t % 5 === 0) G.ambient.push({ x: Math.random() * W, y: H + 2, vx: (Math.random() - 0.5) * 0.2, vy: -0.35 - Math.random() * 0.3, life: 500, c: G.t % 15 === 0 ? '#8a7a6a' : '#d8c8ff', s: G.t % 15 === 0 ? 2 : 1, wob: Math.random() * 6 });

  // ambient particles
  spawnAmbient(G.ambient, seg.biome, G.t);
  for (const a of G.ambient) { a.x += a.vx; a.y += a.vy; a.life--; }
  G.ambient = G.ambient.filter((a) => a.life > 0 && a.x > -40 && a.x < W + 40 && a.y > -20 && a.y < H + 20);
  if (G.bg.mix < 1) G.bg.mix = Math.min(1, G.bg.mix + 1 / 45);

  updateCamera();
  updateWeather(Math.round(G.cam.x), Math.round(G.cam.y));
  if (G.run && !G.run.cleared && !G.scene) G.run.frames++;
  tickCards();
  Sound.music(pickMusic());
}

function updateCamera() {
  const h = G.hero, c = G.cam;
  let tx;
  const b = G.fight && G.fight.boss;
  const rt = G.fight && G.fight.entry.rt;
  const hx = h.x + h.w / 2, R = G.entry && G.entry.rt, Q = R && (R.wreck || (R.hole && !R.hole.open && R.hole)), wx = Q ? (Q.z ? (Q.x0 + Q.x1) / 2 : Q.x) : 0;
  if (b && b.id !== 'ghost' && rt && rt.arena && hx > rt.arena.ax0 - 8 && hx < rt.arena.ax1 + 8) tx = rt.arena.ax0 - TILE;
  else if (b && b.id === 'printer') tx = clamp((hx + b.x + b.w / 2) / 2 - W / 2, hx - W + 60, hx - 60); // both of them in view, the hero always
  else if (Q && Math.abs(hx - wx) < W - 60) tx = clamp((hx + wx) / 2 - W / 2, hx - W + 60, hx - 60); // (and its end, 59-printer.js)
  else {
    const s = R && R.spill; // (lava over the floor behind them: it stays in view, 56-rising.js)
    c.look = lerp(c.look, s && s.z.state === 'spill' ? (hx > s.mid ? -28 : 28) : h.face * 34, s ? 0.06 : 0.03);
    tx = hx - W / 2 + c.look;
  }
  tx = clamp(tx, 0, G.world.totalPx - W);
  c.x += (tx - c.x) * 0.12;
  if (Math.abs(tx - c.x) < 0.05) c.x = tx;
  const ty = clamp(h.y + h.h - 122, 0, WORLD_H - H);
  c.y += (ty - c.y) * 0.08;
  c.shake = c.shake > 0.25 ? c.shake * 0.86 : 0;
}

/* ---------------- rendering entry ---------------- */
function render() {
  const g = G.bctx;
  g.imageSmoothingEnabled = false;
  if (G.state === 'title') { renderTitle(g); drawVignette(g); }
  else if (G.state === 'map') { renderMap(g); drawVignette(g); }
  else if (G.scene && G.scene.id === 'fall') drawFall(g); // (77-letgo.js: it hides the level)
  else if (G.entry && G.hero) {
    renderWorld(g);
    drawVignette(g); // (under the hearts, coins and messages, so they stay clear)
    if (G.fight && G.fight.intro) drawIntroBars(g, G.fight.intro);
    if (G.scene) drawScene(g);
    if (G.state === 'results') {
      renderResults(g);
      if (!G.results || G.results.delay <= 0) drawParticles(g, Math.round(G.cam.x), Math.round(G.cam.y));
    } else { renderHUD(g); drawMoveCard(g); if (G.training) drawTraining(g); drawShop(g); drawDeath(g); }
  } else { g.fillStyle = '#07050d'; g.fillRect(0, 0, W, H); }
  if (G.gearPick && (G.state === 'map' || G.state === 'play')) drawGearPick(g);
  if ((G.paused || G.autoPaused) && !G.settings && !G.windows.length) renderPause(g);
  renderFade(g);
  drawWindow(g);
  if (G.settings) drawSettings(g);
  if (G.crtShown > 0) { G.crtShown--; drawText(g, 'TV LOOK: ' + pct(SCREEN.tv), W / 2, 24, '#fff0a0', { align: 'center', outline: '#140c1c' }); } // (just switched)
  blit();
}

/** The picture darkens a little toward its edges and corners (user request 2026-12-23: "add a slight graphical vignette to
 *  the borders of the game"). VIGNETTE: how dark the very corners get, 0 to 1. */
const VIGNETTE = 0.42;
let vignetteArt = null;
function drawVignette(g) {
  if (!vignetteArt) {
    vignetteArt = makeCanvas(W, H);
    const q = ctx2d(vignetteArt), im = q.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const u = Math.abs((x + 0.5) / W - 0.5) * 2, v = Math.abs((y + 0.5) / H - 0.5) * 2;
      const d = clamp((Math.pow(Math.pow(u, 3) + Math.pow(v, 3), 1 / 3) - 0.68) / 0.58, 0, 1), i = (y * W + x) * 4;
      im.data[i] = 7; im.data[i + 1] = 4; im.data[i + 2] = 14; im.data[i + 3] = Math.round(255 * VIGNETTE * d * d * (3 - 2 * d));
    }
    q.putImageData(im, 0, 0);
  }
  g.drawImage(vignetteArt, 0, 0);
}

/** The canvas gets exactly the screen pixels it is shown on. px: that size, when the browser says (device-pixel-content-box).
 *  Worked out from the page's size it can be one off, as the browser snaps the box to whole pixels its own way; the picture
 *  was then squeezed or stretched by that one row, and a single scan line in it came out wrong (user report 2026-12-23: "1
 *  scan line is bugged in the middle"). */
function resizeBacking(px) {
  const c = G.canvas;
  if (!c) return;
  const r = c.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  let w = px ? px.inlineSize : Math.round(r.width * dpr), h = px ? px.blockSize : Math.round(r.height * dpr);
  if (!w || !h) { w = c.width || W; h = c.height || H; }
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  G.ctx.imageSmoothingEnabled = false;
}

/* The CRT TV look (user request 2026-12-23: "is there a way to create a slight blur between "pixels" to get more of the CRT
 * TV look?", "give an option for off, light, and full. Make light the standard"). blur: how far each pixel bleeds into its
 * neighbours, sideways only, as a TV's beam did, in game pixels; lines: how dark the gap between rows gets; glow: bright
 * areas spilling over; mask: the coloured dots of the screen. The blur, glow and mask are done on a strip as wide as the
 * picture on screen but only the game's 180 rows high, so they are cheap; then it is stretched and the lines laid over.
 * "light" is 40 on the settings menu's slider and "full" is 100 (user request 2026-12-23: "allow the player to determine
 * how much CRT filter is applied"); crtLook works out the strengths in between, 0 being off.
 * Rows under CRT_LINES_MIN screen pixels tall can't show an even line, so a small window gets the blur alone. */
const CRT_LOOKS = { off: null, light: { blur: 0.25, lines: 0.3, glow: 0.14, mask: 0 }, full: { blur: 0.32, lines: 0.55, glow: 0.26, mask: 0.16 } };
const CRT_LINES_MIN = 3;
function crtLook(tv) {
  if (!(tv > 0)) return null;
  const L = CRT_LOOKS.light, F = CRT_LOOKS.full, at = TV_NAMES.light, out = {};
  for (const k of Object.keys(L)) out[k] = tv <= at ? (L[k] * tv) / at : L[k] + ((F[k] - L[k]) * (tv - at)) / (100 - at);
  return out;
}
const crtCache = {};
/** The picture's settings (SCREEN, 76-settings.js); each is optional. crt: one of the old three names, for tv. */
function setScreen(o) {
  if (!o) return;
  if (Object.prototype.hasOwnProperty.call(TV_NAMES, o.crt)) SCREEN.tv = TV_NAMES[o.crt];
  if (Number.isFinite(o.tv)) SCREEN.tv = clamp(Math.round(o.tv), 0, 100);
  if (Number.isFinite(o.shake)) SCREEN.shake = clamp(Math.round(o.shake), 0, 100);
  if (o.flash === 'full' || o.flash === 'soft') SCREEN.flash = o.flash;
  if (typeof o.tips === 'boolean') SCREEN.tips = o.tips;
}
function crtLines(g, scale, a) {
  const k = scale + ':' + a;
  if (crtCache.linesKey !== k) {
    const c = makeCanvas(4, scale), x = ctx2d(c);
    for (let y = 0; y < scale; y++) { const d = Math.abs((y + 0.5) / scale - 0.5) * 2; x.fillStyle = 'rgba(0,0,0,' + (a * d * d).toFixed(3) + ')'; x.fillRect(0, y, 4, 1); }
    crtCache.linesKey = k; crtCache.lines = g.createPattern(c, 'repeat');
  }
  return crtCache.lines;
}
function crtStrip(look, dw, scale) {
  if (!crtCache.strip || crtCache.strip.width !== dw) { crtCache.strip = makeCanvas(dw, H); crtCache.glow = makeCanvas(W / 4, H / 4); }
  const s = crtCache.strip, g = s.getContext('2d'), b = look.blur * scale;
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.imageSmoothingEnabled = false;
  g.drawImage(G.buf, 0, 0, W, H, 0, 0, dw, H);
  g.globalAlpha = 0.5; g.drawImage(G.buf, 0, 0, W, H, b, 0, dw, H);
  g.globalAlpha = 0.34; g.drawImage(G.buf, 0, 0, W, H, -b, 0, dw, H);
  g.globalAlpha = 0.25; g.drawImage(G.buf, 0, 0, W, H, b / 2, 0, dw, H);
  const q = crtCache.glow.getContext('2d'); q.imageSmoothingEnabled = true; q.drawImage(G.buf, 0, 0, W, H, 0, 0, W / 4, H / 4);
  g.imageSmoothingEnabled = true; g.globalCompositeOperation = 'screen'; g.globalAlpha = look.glow; g.drawImage(crtCache.glow, 0, 0, W / 4, H / 4, 0, 0, dw, H);
  if (look.mask && scale >= CRT_LINES_MIN) {
    if (!crtCache.mask) { const c = makeCanvas(3, 1), x = ctx2d(c); ['#ff5050', '#50ff50', '#5a5aff'].forEach((q2, i) => { x.fillStyle = q2; x.fillRect(i, 0, 1, 1); }); crtCache.mask = g.createPattern(c, 'repeat'); }
    g.globalCompositeOperation = 'overlay'; g.globalAlpha = look.mask; g.fillStyle = crtCache.mask; g.fillRect(0, 0, dw, H);
  }
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  return s;
}
function blit() {
  const c = G.canvas, g = G.ctx;
  const cw = c.width, ch = c.height;
  let scale = Math.floor(Math.min(cw / W, ch / H));
  if (scale < 1) scale = Math.min(cw / W, ch / H);
  const dw = Math.round(W * scale), dh = Math.round(H * scale);
  const dx = Math.floor((cw - dw) / 2), dy = Math.floor((ch - dh) / 2);
  G.view = { dx, dy, scale };
  g.imageSmoothingEnabled = false;
  g.fillStyle = '#07050d';
  if (dx > 0) { g.fillRect(0, 0, dx, ch); g.fillRect(dx + dw, 0, cw - dx - dw, ch); }
  if (dy > 0) { g.fillRect(0, 0, cw, dy); g.fillRect(0, dy + dh, cw, ch - dy - dh); }
  const look = scale >= 2 ? crtLook(SCREEN.tv) : null;
  if (!look) { g.drawImage(G.buf, 0, 0, W, H, dx, dy, dw, dh); return; }
  g.drawImage(crtStrip(look, dw, scale), 0, 0, dw, H, dx, dy, dw, dh);
  if (scale >= CRT_LINES_MIN) { g.save(); g.translate(dx, dy); g.fillStyle = crtLines(g, scale, look.lines); g.fillRect(0, 0, dw, dh); g.restore(); }
}

/* ---------------- public API ---------------- */
/** Texts a host can replace with mount(canvas, { text: { ... } }) (the standalone campaign, 2026-12-19).
 *  The job tool passes none and keeps these. An empty gateAction hides that line. */
const GAME_TEXT = {
  subtitle: 'A JOB SEARCH ADVENTURE',
  gateMessage: 'The gate is locked. Send an application to open the path.',
  gateLine: 'Send an application to open the path.',
  gateHint: 'Every real milestone you log adds a new level to this map.',
  gateAction: 'ENTER: open the Job Board',
};
let gameTextNow = Object.assign({}, GAME_TEXT);
function gameText(key) { return gameTextNow[key] != null ? gameTextNow[key] : GAME_TEXT[key]; }

function mount(canvas, opts) {
  if (!canvas || !canvas.getContext) throw new Error('JQGame.mount: a <canvas> element is required');
  if (G.mounted) unmountDom();
  gameTextNow = Object.assign({}, GAME_TEXT);
  const tx = opts && opts.text && typeof opts.text === 'object' ? opts.text : {};
  for (const k of Object.keys(GAME_TEXT)) if (typeof tx[k] === 'string') gameTextNow[k] = tx[k].slice(0, 80);
  G.pauseMenu = (opts && Array.isArray(opts.pauseMenu) ? opts.pauseMenu : []).slice(0, 1).map((m) => ({ id: String(m.id), label: String(m.label) }));
  G.canvas = canvas;
  G.ctx = canvas.getContext('2d');
  G.onEvent = opts && typeof opts.onEvent === 'function' ? opts.onEvent : null;
  G.buf = makeCanvas(W, H);
  G.bctx = ctx2d(G.buf);
  buildMonsterSprites(); buildPropSprites(); buildExtraSprites(); buildHeroSprites(G.heroInfo.cls);
  if (!canvas.hasAttribute('tabindex')) canvas.tabIndex = 0;
  canvas.style.imageRendering = 'pixelated';
  H_.kd = onKeyDown; H_.ku = onKeyUp; H_.bl = onBlur; H_.fo = onFocus; H_.pd = onPointerDown; H_.wb = onBlur;
  canvas.addEventListener('keydown', H_.kd);
  canvas.addEventListener('keyup', H_.ku);
  canvas.addEventListener('blur', H_.bl);
  canvas.addEventListener('focus', H_.fo);
  canvas.addEventListener('pointerdown', H_.pd);
  window.addEventListener('blur', H_.wb);
  // the page can be hidden without a blur (a browser tab switch): let go of every key then too, or a key
  // released meanwhile stays held and the hero keeps walking (user report 2026-12-18)
  H_.vis = () => { if (document.hidden) onBlur(); };
  document.addEventListener('visibilitychange', H_.vis);
  if (typeof ResizeObserver !== 'undefined') {
    G.ro = new ResizeObserver((es) => { const e = es[es.length - 1], px = e && e.devicePixelContentBoxSize; resizeBacking(px && px[0]); });
    try { G.ro.observe(canvas, { box: 'device-pixel-content-box' }); } catch (err) { G.ro.observe(canvas); } // (Safari can't say)
  }
  else { H_.rs = () => resizeBacking(); window.addEventListener('resize', H_.rs); }
  resizeBacking();
  if (!G.worldSet) applyWorld(G.zones);
  G.mounted = true; G.last = null; G.acc = 0;
  G.focused = document.activeElement === canvas;
  G.raf = requestAnimationFrame(frame);
  Promise.resolve().then(() => { emit({ type: 'ready' }); flushEvents(); });
}

function unmountDom() {
  const c = G.canvas;
  if (G.raf) cancelAnimationFrame(G.raf);
  G.raf = null;
  if (c) {
    c.removeEventListener('keydown', H_.kd); c.removeEventListener('keyup', H_.ku);
    c.removeEventListener('blur', H_.bl); c.removeEventListener('focus', H_.fo);
    c.removeEventListener('pointerdown', H_.pd);
  }
  window.removeEventListener('blur', H_.wb);
  if (H_.vis) document.removeEventListener('visibilitychange', H_.vis);
  if (H_.rs) window.removeEventListener('resize', H_.rs);
  if (G.ro) { G.ro.disconnect(); G.ro = null; }
  G.mounted = false;
}

/** The name the player typed, as the game can use it: nothing hidden in it, single spaces, and 16 letters at the most (as campaign-core.js
 *  has it), so that it fits in every window that says it (user 2026-12-26: "Make sure it's an inputted name with a character limit"). */
const NAME_MAX = 16;
const heroName = (n) => Array.from(String(n).replace(/(?!\s)\p{C}/gu, '').replace(/\s+/g, ' ').trim()).slice(0, NAME_MAX).join('').trim() || 'Hero';
function setHero(o) {
  o = o || {};
  const prevLevel = G.heroInfo.level;
  const cls = CLASS_DEFS[o.cls] ? o.cls : G.heroInfo.cls;
  G.heroInfo = { name: o.name != null ? heroName(o.name) : G.heroInfo.name, cls, level: Math.max(1, Math.floor(Number(o.level) || G.heroInfo.level || 1)) };
  buildHeroSprites(cls);
  if (G.hero) {
    if (G.hero.cls !== cls) {
      const h = G.hero, nh = makeHero(cls, h.x + h.w / 2, h.y + h.h);
      nh.face = h.face; nh.safe = h.safe; nh.drinks = h.drinks; nh.temp = h.temp; G.hero = nh;
      puff(nh.x + nh.w / 2, nh.y + 8, 12, '#ffffff', 2, 1);
    }
    // inside a level (not on the results screen, which shows its own LEVEL UP)
    if (G.heroInfo.level > prevLevel && G.state === 'play') {
      Sound.sfx('levelup');
      floatText(G.hero.x + G.hero.w / 2, G.hero.y - 14, 'LEVEL UP! LV ' + G.heroInfo.level, '#fff0a0', true);
      sparks(G.hero.x + G.hero.w / 2, G.hero.y + 8, 16, ['#fff0a0', '#ffffff', '#7af8ff'], 2.5);
    }
  } else if (G.heroInfo.level > prevLevel && G.state === 'map' && G.map) {
    Sound.sfx('levelup');
    mapSparks(G.map.hx, G.map.hy - 20, 16, ['#fff0a0', '#ffffff', '#7af8ff']);
  }
}

function setWorld(zones) {
  G.zones = Array.isArray(zones) ? zones.filter((z) => z && typeof z === 'object').map((z, i) => Object.assign({}, z, { id: z.id != null ? z.id : 'zone' + i })) : [];
  // trust the app's cleared flags once it has caught up
  for (const z of G.zones) if (z.cleared) G.localCleared.delete(z.id);
  for (const id of [...G.localCleared]) if (!G.zones.some((q) => q.id === id)) G.localCleared.delete(id);
  for (const id of [...G.localStars]) if (!G.zones.some((q) => q.id === id)) G.localStars.delete(id);
  applyWorld(G.zones);
}

function start() {
  G.armed = true;
  if (G.state !== 'play' && G.state !== 'map' && G.state !== 'results') G.state = 'title';
}

/** JQGame.toMap(): leave the current level (if any) and show the World Map. */
function toMapImpl() {
  G.paused = false; G.autoPaused = false; Sound.setDuck(false);
  if (G.state === 'map') return true;
  if (G.state === 'results') { closeResults(); return true; }
  if (G.state === 'title') {
    if (!G.started) { G.started = true; emit({ type: 'started' }); }
    openMap({});
    return true;
  }
  const id = exitLevel('map');
  openMap({ focusId: id });
  Sound.sfx('warp');
  return true;
}

/** JQGame.playZone(id): enter that level directly (from the title, the map or another level). */
function playZoneImpl(zoneId) {
  const seg = segById(zoneId);
  if (!seg) return false;
  if (G.state === 'title' && !G.started) { G.started = true; emit({ type: 'started' }); }
  if (G.state === 'results' && G.results) {
    const id = G.results.seg.zone.id;
    G.results = null;
    exitLevel('complete');
    emit({ type: 'resultsClosed', zoneId: id });
  } else if (G.level) exitLevel('map');
  G.paused = false; G.autoPaused = false; Sound.setDuck(false);
  G.fade = null;
  enterLevel(seg);
  return true;
}

function pause() { if ((G.state === 'play' || G.state === 'map') && !G.paused) { G.paused = true; G.pauseSel = 0; Sound.setDuck(true); } }
function resume() { G.paused = false; G.autoPaused = false; Sound.setDuck(false); }
// Only an explicit pause (Esc or pause()) counts. Losing keyboard focus also freezes the game
// ("click the game to continue"), but that clears itself when the canvas gets focus back.
function isPaused() { return !!G.paused; }
function setAudio(o) { Sound.set(o || {}); }
function focusCanvas() { if (G.canvas) { try { G.canvas.focus({ preventScroll: true }); } catch (e) { G.canvas.focus(); } } }

// Everything a mounted session owns; destroy() puts G back to this so a later mount() starts clean.
function freshState() {
  return {
    canvas: null, ctx: null, buf: null, bctx: null, onEvent: null, mounted: false, raf: null, last: null, acc: 0, view: null, ro: null,
    zones: [], segs: [], worldSet: false, cache: new Map(), localCleared: new Set(), localStars: new Set(),
    level: null, entry: null, world: null, map: null, results: null, pendingUnlock: null,
    heroInfo: { name: 'Hero', cls: 'knight', level: 1 }, hero: null,
    cam: { x: 0, y: WORLD_H - H, shake: 0, look: 0 },
    hitstop: 0, particles: [], projectiles: [], ambient: [], rain: [],
    state: 'title', armed: false, started: false, paused: false, autoPaused: false, focused: false,
    message: null, card: null, bossCard: null, fightBanner: null, fade: null,
    events: [], scene: null, settings: null, windows: [], pauseMenu: [], pauseSel: 0, run: null, fight: null, checkpoint: null, gearPick: null, // (G.gear and G.levelHearts stay: the page sets them)
    mods: { night: false, rain: false, wind: false, movers: false, lowgrav: false },
    spell: null, ripple: null, bossRefill: null, lockHero: false,
    windPush: 0, fx: { night: 0, rain: 0, wind: 0, cave: 0, spell: 0 }, lightning: 0,
    bg: { cur: 'forest', prev: null, mix: 1 },
    interactTarget: null, hitList: null, activeList: null, gateCooldown: 0, god: false,
    stash: emptyStash(), shop: null, towns: [], curBoss: null,
  };
}

function destroy() {
  unmountDom();
  Sound.destroy();
  clearInput();
  Object.assign(G, freshState());
}

window.JQGame = {
  planZone: (opts) => planZoneImpl(opts),
  drawHeroPreview: (canvas, cls, t) => drawHeroPreviewImpl(canvas, cls, t),
  mount,
  setHero,
  setWorld,
  start,
  pause,
  resume,
  isPaused,
  setAudio,
  setScreen, // { tv: 0-100, shake: 0-100, flash: 'full' | 'soft', tips }, or { crt: 'off' | 'light' | 'full' }
  openSettings: () => { openSettings(); focusCanvas(); },
  // the page's windows (78-window.js): each gives a promise of the answer
  showStory: (o) => showStoryImpl(o),
  ask: (o) => askImpl(o),
  focus: focusCanvas,
  destroy,
  // Revision 2 (SPEC 7.4)
  showRewards: (r) => showRewardsImpl(r),
  toMap: () => toMapImpl(),
  playZone: (zoneId) => playZoneImpl(zoneId),
  // the economy (user request 2026-12-18): the app saves the stash and hands it back after loading.
  // The engine reports every change with a { type: 'stash', stash } event.
  setStash: (s) => { G.stash = cleanStash(s); },
  getStash: () => JSON.parse(JSON.stringify(G.stash)),
  // the heroes' look: 'classic' (default, the job tool) or 'office' (the standalone campaign); any time, mount or not
  setGear: (o) => setGearImpl(o), // the campaign's gear (57-gear.js); null turns it off
  /** A hand-drawn map's problems (none: []), and its size, for the campaign's tests (41-maps.js). */
  checkMap: (map) => { const g = checkedMap(map); return { len: g.len, coins: g.coins.length, foes: g.enemies.length, problems: g.problems }; },
  setKit: (o) => setKitImpl(o), // { flask: 1-3, snacks: [ids] }: the thermos's upgrades, the machines' snacks (58-snacks.js)
  setLevelHearts: (n) => setLevelHeartsImpl(n), // the campaign's +1 heart at hero levels 3, 5, 7 (0-3), gear or not
  getGear: () => (G.gear ? JSON.parse(JSON.stringify(G.gear)) : null),
  gearPickOpen: () => !!G.gearPick || !!(G.gear && G.state === 'map' && missingGearSlot(G.heroInfo.cls) >= 0), // open, or about to
  setHeroLook: (look) => { setHeroLook(look); if (G.heroInfo) buildHeroSprites(G.heroInfo.cls); },
  // the host's texts (title subtitle, the locked gate), as mount's `text` option; only the keys given change
  setText: (tx) => {
    if (!tx || typeof tx !== 'object') return;
    for (const k of Object.keys(GAME_TEXT)) if (typeof tx[k] === 'string') gameTextNow[k] = tx[k].slice(0, 80);
  },
};

// Optional test hooks for renderer/game/dev.html (only when window.JQ_DEV is set before loading).
if (window.JQ_DEV) {
  window.JQGameDev = {
    G, Sound, verifyJumpPhysics, verifyLevelGeo, zoneLengthFor, planExtras, BIOMES, BOSS_INFO, HAZARD_INFO, ENEMY_INFO, BIOME_HAZARDS, BIOME_FOES, NEW_FOES,
    tileAt: (x, y) => tileAtPx(x, y),
    // a hero frame (the 32x32 drawing alone, without the built sprite's HERO_PAD margin; facing right) and the hero's hurtbox, for checking hitboxes against the art
    // the built sprite (48x48, outlined) and the list of poses, for judging the art
    heroSprite: (cls, pose, tick) => (buildHeroSprites(cls)[pose] || buildHeroSprites(cls).idle0)[tick || 0][0],
    heroPoses: () => HERO_FRAME_NAMES.slice(),
    heroFrame(cls, pose) { const c = makeCanvas(32, 32); drawHeroFrame(ctx2d(c), cls, pose, 0); return c; },
    hurtBox: () => (G.hero ? heroHurtBox(G.hero) : null),
    // economy and towns
    SNACKS, SMITHS, smithCost,
    // the sprite sheet (for docs such as the enemy guide)
    Spr, ENEMY_DEFS, PROJ_SIZE, REFLECTABLE, BREAKABLE, snackIcon, breakableSprite,
    textWidth, wrapText, fitText, VILLAGERS, TOWN_NAMES,
    // charge attacks (50-entities.js): a test can put a move in CHARGE_MOVES before the class moves are built
    CHARGE_TIME, CHARGE_MOVES,
    give(o) { o = o || {}; if (o.scrap) G.stash.scrap += o.scrap; if (o.coins) G.stash.coins += o.coins; stashChanged(); return JSON.parse(JSON.stringify(G.stash)); },
    // a snack for nothing in the level being played, or taken away again
    snack(id, on) { if (!G.level || !SNACKS[id]) return; const z = G.level.zone.id; if (on === false) { G.stash.snacks[z] = snacksIn(z).filter((s) => s !== id); if (id === 'doughnut') G.hero.temp = 0; stashChanged(); } else if (!snacksIn(z).includes(id)) giveSnack(z, id); },
    flask(n) { setKitImpl({ flask: n }); if (G.hero) G.hero.drinks = flaskTier(); },
    resetStash() { G.stash = emptyStash(); stashChanged(); },
    towns: () => G.towns.map((t) => ({ id: t.zone.id, name: t.town.name, kind: t.town.kind, afterLevel: t.idx + 1, smith: SMITHS[t.town.smith].name, villagers: t.town.villagers.slice() })),
    gotoTown(k) { const t = G.towns[k || 0]; if (t) playZoneImpl(t.zone.id); return !!t; },
    openShop(kind) { if (kind === 'machine' && G.level) { openMachine(); return true; } if (G.level && G.level.town) { openShop(kind); return true; } return false; },
    gotoZone(i) { const seg = G.segs[i]; if (seg) playZoneImpl(seg.zone.id); },
    // run n fixed updates immediately and draw once (lets tests run while the page is throttled)
    step(n) { for (let i = 0; i < (n || 1); i++) { update(); Sound.tick(); } render(); return G.t; },
    gotoX(px) { const h = G.hero; if (!h) return; h.x = px; h.y = 0; h.vy = 0; },
    toExit() { if (!G.entry) return; const ex = G.entry.geo.exitX; if (ex != null) this.gotoX(ex - 40); },
    toArena() { const rt = G.entry && G.entry.rt; if (rt && rt.arena && rt.arena.ax0 != null) this.gotoX(rt.arena.ax0 - 3 * TILE); else if (rt && rt.arena) this.gotoX(rt.arena.spotX - 30); },
    heal() { if (G.hero) G.hero.hearts = G.hero.maxHearts; },
    god(on) { G.god = on !== false; },
    die() { const h = G.hero; if (h && h.dead === 0 && G.state === 'play') { h.hearts = 0; if (G.run) G.run.damage++; heroDown(); } },
    // the death screen: pick 'retry', 'restart' or 'map' (as if chosen with the keys)
    deathChoose(id) { if (G.death) chooseDeath(id); return G.death ? { note: G.death.note } : null; },
    clearNow(how) { if (G.level && G.state === 'play') clearZone(G.level, how || 'exit'); },
    press(action, frames) { IN.pressed[action] = true; IN.held[action] = true; setTimeout(() => { IN.held[action] = false; }, (frames || 6) * STEP_MS); },
    // hold() also presses the key every frame it's called; noPress holds it like a finger left down (charge attacks)
    hold(action, on, noPress) { IN.held[action] = !!on; if (on && !noPress) IN.pressed[action] = true; },
    damageBoss(n) { if (G.fight) { const b = G.fight.boss; if (b.heads) b.heads.forEach((hd) => { if (hd.alive) { hd.hp = 0; hd.alive = false; hd.state = 'dead'; } }); b.hp = Math.max(0, b.hp - (n || 999)); if (b.hp <= 0) startBossDeath(b); } },
    hurtBoss(n) { if (G.fight) { const b = G.fight.boss; if (b.heads) { const hd = b.heads.find((q) => q.alive); if (hd) { hd.hp = Math.max(1, hd.hp - (n || 3)); } b.hp = b.heads.reduce((a, q) => a + q.hp, 0); } else b.hp = Math.max(1, b.hp - (n || 3)); } },
    // spawn an enemy dx px in front of the hero (on the floor; fliers at mid-body height)
    spawnEnemy(type, dx, elite) {
      const h = G.hero; if (!h || !G.entry) return null;
      const x = h.x + h.w / 2 + (dx || 70) * h.face, fly = (ENEMY_DEFS[type] || {}).fly;
      const e = makeEnemy({ type, x, y: fly ? h.y + 6 : h.y + h.h, elite: !!elite }, 0);
      G.entry.rt.enemies.push(e); return e;
    },
    // the training room (63-training.js): training() turns the level being played into it
    training: () => trainingRoom(),
    trainingSpawn: (type, opts) => trainingSpawn(type, opts),
    trainingRespawn: () => trainingRespawnAll(),
    trainingClear: () => trainingClear(),
    trainingHealth: (mul) => trainingHealth(mul), // (foe health in the room: 0 as the game, else x ENEMY_DEFS')
    trainingResetStats: () => trainingResetStats(),
    trainingStats: () => trainingStats(),
    trainingAutoRespawn(on) { if (G.training) G.training.respawn = !!on; },
    rank: (n) => setRank(n), // the hero's promotion, 0 to 5, or null for the game as it is (57-promotions.js)
    trainingSel(sel) { G.trainSel = sel || null; }, // what the harness has chosen, shown in the room (drawTraining)
    // draw hit areas over the game (70-render.js, drawDebugBoxes): melee hit areas and friendly shots in red, foes'
    // bodies in orange, the hero's hurt box in green
    showHitAreas(on) { G.debugBoxes = on ? [] : null; },
    skipIntro() { const I = G.fight && G.fight.intro; if (I) { G.fight.boss.intro = 1; I.t = I.len - 1; } },
    castSpell() { const e = G.entry && G.entry.rt.enemies.find((q) => q.type === 'warlock' && !q.dead); if (e) castGravity(e); return !!e; },
    state() {
      const h = G.hero, seg = G.level;
      return {
        state: G.state, paused: isPaused(),
        level: seg ? { id: seg.zone.id, idx: seg.idx, biome: seg.biome, milestone: seg.milestone, mods: [...seg.mods], len: seg.len, hazards: (G.entry.rt.hazards || []).map((z) => z.type), enemies: G.entry.rt.enemies.filter((e) => !e.dead).map((e) => e.type + (e.elite ? '*' : '')) } : null,
        hero: h ? { x: Math.round(h.x), y: Math.round(h.y), hearts: h.hearts, temp: h.temp, drinks: h.drinks, cls: h.cls, onGround: h.onGround, dead: h.dead } : null,
        fight: G.fight ? { boss: G.fight.boss.id, hp: G.fight.boss.hp, maxHp: G.fight.boss.maxHp, state: G.fight.boss.state, intro: G.fight.intro ? G.fight.intro.t + '/' + G.fight.intro.len : null } : null,
        boss: G.entry && G.entry.rt.boss ? { id: G.entry.rt.boss.id, hp: G.entry.rt.boss.hp, maxHp: G.entry.rt.boss.maxHp, state: G.entry.rt.boss.state, dead: G.entry.rt.boss.dead } : null,
        run: G.run ? { coins: G.run.coins, total: G.run.coinsTotal, dmg: G.run.damage, frames: G.run.frames, cleared: G.run.cleared } : null,
        map: G.map && G.state === 'map' ? { sel: G.map.sel, nodes: G.map.nodes.length, selId: G.map.nodes[G.map.sel].id, walking: !!G.map.walk } : null,
        results: G.results ? { phase: G.results.phase, canClose: G.results.canClose, rewards: !!G.results.rewards, noPanel: G.results.noPanel } : null,
        spell: G.spell ? G.spell.t : 0,
        death: G.death ? { t: G.death.t, sel: G.death.sel, inFight: G.death.inFight } : null,
      };
    },
  };
}
