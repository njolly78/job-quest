/* ==========================================================================
 * 76-settings.js — the settings menu (user request 2026-12-23: "new save settings - allow the player to determine how
 * much CRT filter is applied as well as a few other key settings"). Opened from the pause screen, or by the page with
 * JQGame.openSettings(). Everything behind it stands still but stays in view, so a change to the picture shows at once.
 * The page keeps the choices: each change sends { type: 'screen', tv, shake, flash, tips } or { type: 'audio', ... }.
 * ======================================================================== */

/** tv: how strong the TV look is, 0 to 100 (80-api.js, crtLook); shake: how far the screen shakes, 0 to 100 (shake());
 *  flash: 'full' or 'soft' white flashes; tips: do signs and tips speak up by themselves. */
const SCREEN = { tv: 40, shake: 100, flash: 'full', tips: true };
const TV_NAMES = { off: 0, light: 40, full: 100 }; // the three looks it had before the slider (and T's three stops)

const canFullscreen = () => typeof document !== 'undefined' && !!document.fullscreenEnabled;
const isFullscreen = () => typeof document !== 'undefined' && !!document.fullscreenElement;
function toggleFullscreen() {
  try {
    const p = isFullscreen() ? document.exitFullscreen() : (G.canvas.parentElement || G.canvas).requestFullscreen();
    if (p && p.catch) p.catch(() => {});
    if (p && p.then) p.then(() => focusCanvas(), () => {});
  } catch (err) { /* the browser said no: nothing changes */ }
}

const emitScreen = () => emit(Object.assign({ type: 'screen' }, SCREEN));
const emitAudio = () => emit(Object.assign({ type: 'audio' }, Sound.volumes));
const pct = (n) => (n > 0 ? n + '%' : 'OFF');
// each row: a label, what it shows, change(dir) for left and right; bar(): 0 to 1 for a slider, set(k) for a click on it
const SETTING_ROWS = [
  { label: 'TV LOOK', value: () => pct(SCREEN.tv), bar: () => SCREEN.tv / 100, set: (k) => { SCREEN.tv = Math.round(k * 20) * 5; emitScreen(); }, change: (n) => { SCREEN.tv = clamp(SCREEN.tv + n * 10, 0, 100); emitScreen(); }, help: 'Scan lines, glow and blur, like an old TV.' },
  { label: 'MUSIC', value: () => pct(Math.round(Sound.volumes.musicVolume * 100)), bar: () => Sound.volumes.musicVolume, set: (k) => { Sound.set({ musicVolume: Math.round(k * 20) / 20, muted: false }); emitAudio(); }, change: (n) => { Sound.set({ musicVolume: Math.round(clamp(Sound.volumes.musicVolume + n * 0.1, 0, 1) * 100) / 100, muted: false }); emitAudio(); }, help: 'How loud the music is.' },
  { label: 'SOUND EFFECTS', value: () => pct(Math.round(Sound.volumes.sfxVolume * 100)), bar: () => Sound.volumes.sfxVolume, set: (k) => { Sound.set({ sfxVolume: Math.round(k * 20) / 20, muted: false }); emitAudio(); }, change: (n) => { Sound.set({ sfxVolume: Math.round(clamp(Sound.volumes.sfxVolume + n * 0.1, 0, 1) * 100) / 100, muted: false }); emitAudio(); }, help: 'How loud hits, jumps and foes are.' },
  { label: 'SCREEN SHAKE', value: () => pct(SCREEN.shake), bar: () => SCREEN.shake / 100, set: (k) => { SCREEN.shake = Math.round(k * 4) * 25; shake(3); emitScreen(); }, change: (n) => { SCREEN.shake = clamp(SCREEN.shake + n * 25, 0, 100); shake(3); emitScreen(); }, help: 'How hard big hits shake the picture.' },
  { label: 'FLASHES', value: () => SCREEN.flash.toUpperCase(), change: () => { SCREEN.flash = SCREEN.flash === 'full' ? 'soft' : 'full'; emitScreen(); }, help: 'Soft dims the white flash of lightning and roars.' },
  { label: 'TIPS', value: () => (SCREEN.tips ? 'ON' : 'OFF'), change: () => { SCREEN.tips = !SCREEN.tips; emitScreen(); }, help: 'Off: a sign speaks only when you press Up at it.' },
  { label: 'FULL SCREEN', show: canFullscreen, value: () => (isFullscreen() ? 'ON' : 'OFF'), change: toggleFullscreen, help: 'Fill the whole monitor.' },
  { label: 'BACK', back: true, help: 'Changes are saved as you make them.' },
];
const settingRows = () => SETTING_ROWS.filter((r) => !r.show || r.show());

function openSettings() {
  if (G.settings) return;
  if (G.state === 'play' || G.state === 'map') pause();
  G.settings = { sel: 0 };
  Sound.setDuck(false); // (so the volume you hear is the one you're setting)
  Sound.sfx('menuSelect');
}
function closeSettings() {
  if (!G.settings) return;
  G.settings = null;
  if (G.paused || G.autoPaused) Sound.setDuck(true);
  Sound.sfx('menuMove');
}
function updateSettings(P) {
  const S = G.settings, rows = settingRows();
  S.sel = Math.min(S.sel, rows.length - 1);
  if (P.pause || P.quit) { closeSettings(); return; }
  if (P.up) { S.sel = (S.sel + rows.length - 1) % rows.length; Sound.sfx('menuMove'); }
  if (P.down) { S.sel = (S.sel + 1) % rows.length; Sound.sfx('menuMove'); }
  const r = rows[S.sel], go = P.start || P.jump || P.attack;
  if (r.back) { if (go) closeSettings(); return; }
  if (P.left || P.right) { r.change(P.left ? -1 : 1); Sound.sfx('menuMove'); }
  else if (go && !r.bar) { r.change(1); Sound.sfx('menuSelect'); }
}

const SET_BOX = { x: 46, y: 22, w: 228, row: 14, top: 22 };
const SET_BAR = { x: 118, w: 70 }; // (from the box's left edge)
function settingsHeight() { return SET_BOX.top + settingRows().length * SET_BOX.row + 14; }
function settingsClick(p) {
  const B = SET_BOX, rows = settingRows(), i = Math.floor((p.y - B.y - B.top) / B.row);
  if (p.x < B.x || p.x > B.x + B.w || p.y < B.y || p.y > B.y + settingsHeight()) { closeSettings(); return; }
  const r = rows[i];
  if (!r || p.y < B.y + B.top) return;
  G.settings.sel = i;
  if (r.back) { closeSettings(); return; }
  if (r.bar) { const k = (p.x - B.x - SET_BAR.x) / SET_BAR.w; if (k < -0.1 || k > 1.1) return; r.set(clamp(k, 0, 1)); } else r.change(1);
  Sound.sfx('menuMove');
}
function drawSettings(g) {
  const B = SET_BOX, rows = settingRows(), h = settingsHeight(), d = painter(g);
  g.fillStyle = 'rgba(8,6,20,0.35)'; g.fillRect(0, 0, W, H);
  panel(g, B.x, B.y, B.w, h, '#1e1830', '#7af8ff');
  drawText(g, 'SETTINGS', B.x + B.w / 2, B.y + 6, '#ffffff', { align: 'center', font: 'big' });
  rows.forEach((r, i) => {
    const y = B.y + B.top + i * B.row, on = i === Math.min(G.settings.sel, rows.length - 1);
    if (on) d.r(B.x + 4, y - 2, B.w - 8, B.row - 2, '#3a3068');
    drawText(g, r.label, B.x + 12, y + 1, on ? '#fff0a0' : '#d8d0ff');
    if (r.back) return;
    if (r.bar) {
      const x = B.x + SET_BAR.x, k = Math.round(r.bar() * SET_BAR.w);
      d.r(x - 1, y + 1, SET_BAR.w + 2, 6, '#140c1c'); d.r(x, y + 2, SET_BAR.w, 4, '#4a4280'); d.r(x, y + 2, k, 4, on ? '#7af8ff' : '#6a9ac0');
      d.r(x + clamp(k - 1, 0, SET_BAR.w - 3), y, 3, 8, '#ffffff');
    }
    const v = r.value() + (r.bar && r.label !== 'TV LOOK' && r.label !== 'SCREEN SHAKE' && Sound.muted ? ' (M)' : '');
    if (r.bar) drawText(g, v, B.x + B.w - 8, y + 1, '#ffffff', { align: 'right' });
    else drawText(g, '← ' + v + ' →', B.x + SET_BAR.x + SET_BAR.w / 2, y + 1, '#ffffff', { align: 'center' });
  });
  drawText(g, rows[Math.min(G.settings.sel, rows.length - 1)].help, B.x + B.w / 2, B.y + h - 11, '#a8a0c8', { align: 'center' });
}
