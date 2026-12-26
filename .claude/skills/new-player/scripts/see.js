/* Plays Job Quest without a browser and saves what is on the screen as numbered pictures, for judging it like a new player.
 *   const see = require('.../new-player/scripts/see.js');
 *   see.open('sa-02', { out: 'C:/.../look', beaten: ['sa-01'], cls: 'knight' });   // the level, as a player first meets it
 *   see.shot(); see.hold('right'); see.run(90); see.let(); see.press('up'); see.shot(); see.done();
 * Pictures are only numbered, and a name in the code never gets into one: a name gives things away. done() prints the sounds
 * between one picture and the next, for the captions. The rest of the game is there too: see.G, see.D, see.J, see.K. */
'use strict';
const zlib = require('zlib'), fs = require('fs'), noop = () => {}, missing = new Set();
const cols = new Map();
function col(s) {
  if (typeof s !== 'string') return [255, 0, 255, 1]; let c = cols.get(s); if (c) return c;
  if (s[0] === '#') { const h = s.slice(1), f = h.length < 5 ? [...h].map((x) => x + x).join('') : h; c = [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16)); c.push(f.length > 6 ? parseInt(f.slice(6, 8), 16) / 255 : 1); }
  else { const m = /rgba?\(([^)]+)\)/.exec(s); c = m ? m[1].split(',').map(Number) : [0, 0, 0, 1]; if (c.length < 4) c.push(1); }
  cols.set(s, c); return c;
}
function canvas(w, h) {
  const c = { _w: w || 320, _h: h || 180, style: {}, tabIndex: 0, hasAttribute: () => true, setAttribute: noop, addEventListener: noop, removeEventListener: noop, focus: noop, appendChild: noop, getBoundingClientRect: () => ({ left: 0, top: 0, width: 960, height: 540 }) };
  const alloc = () => { if (global.MUTE && c.px && c.px.length === c._w * c._h * 4) return; c.px = new Uint8ClampedArray(c._w * c._h * 4); };
  Object.defineProperty(c, 'width', { get: () => c._w, set: (v) => { c._w = Math.max(1, v | 0); alloc(); } }); Object.defineProperty(c, 'height', { get: () => c._h, set: (v) => { c._h = Math.max(1, v | 0); alloc(); } }); alloc();
  let st = { fillStyle: '#000', strokeStyle: '#000', globalAlpha: 1, globalCompositeOperation: 'source-over', sx: 1, sy: 1, tx: 0, ty: 0, clip: null }, stack = [], rects = [];
  const put = (i, r, g, b, a) => { const p = c.px, op = st.globalCompositeOperation; if (op === 'source-over') { if (a >= 1) { p[i] = r; p[i + 1] = g; p[i + 2] = b; p[i + 3] = 255; return; } if (a <= 0) return; const da = p[i + 3] / 255, oa = a + da * (1 - a); p[i] = (r * a + p[i] * da * (1 - a)) / oa; p[i + 1] = (g * a + p[i + 1] * da * (1 - a)) / oa; p[i + 2] = (b * a + p[i + 2] * da * (1 - a)) / oa; p[i + 3] = oa * 255; }
    else if (op === 'source-in') { p[i] = r; p[i + 1] = g; p[i + 2] = b; p[i + 3] = p[i + 3] * a; } else if (op === 'source-atop') { p[i] = r * a + p[i] * (1 - a); p[i + 1] = g * a + p[i + 1] * (1 - a); p[i + 2] = b * a + p[i + 2] * (1 - a); } else if (op === 'destination-out') p[i + 3] *= 1 - a; else if (op === 'lighter') { p[i] += r * a; p[i + 1] += g * a; p[i + 2] += b * a; p[i + 3] = Math.max(p[i + 3], a * 255); } else if (op === 'multiply') { p[i] *= 1 - a + a * r / 255; p[i + 1] *= 1 - a + a * g / 255; p[i + 2] *= 1 - a + a * b / 255; } else if (op === 'screen') { for (const [z, v] of [[0, r], [1, g], [2, b]]) p[i + z] += (255 - p[i + z]) * v / 255 * a; } else missing.add('op ' + op); };
  const box = (x, y, w, h) => { let x0 = x * st.sx + st.tx, y0 = y * st.sy + st.ty, x1 = (x + w) * st.sx + st.tx, y1 = (y + h) * st.sy + st.ty; if (x1 < x0) [x0, x1] = [x1, x0]; if (y1 < y0) [y0, y1] = [y1, y0]; return [Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1)]; };
  const cut = ([a, b, e, f]) => { const k = st.clip; return [Math.max(0, a, k ? k[0] : 0), Math.max(0, b, k ? k[1] : 0), Math.min(c._w, e, k ? k[2] : 1e9), Math.min(c._h, f, k ? k[3] : 1e9)]; };
  const g = {
    canvas: c, fillRect(x, y, w, h) { if (global.MUTE) return; const f = st.fillStyle, [x0, y0, x1, y1] = cut(box(x, y, w, h)); if (f && f.stops) { for (let q = y0; q < y1; q++) for (let k = x0; k < x1; k++) { const [r, gg, b, a] = f.at((k + 0.5 - st.tx) / st.sx, (q + 0.5 - st.ty) / st.sy); put((q * c._w + k) * 4, r, gg, b, a * st.globalAlpha); } return; } const [r, gg, b, a] = col(f), A = a * st.globalAlpha; for (let q = y0; q < y1; q++) for (let k = x0; k < x1; k++) put((q * c._w + k) * 4, r, gg, b, A); },
    clearRect(x, y, w, h) { const [x0, y0, x1, y1] = cut(box(x, y, w, h)); for (let q = y0; q < y1; q++) c.px.fill(0, (q * c._w + x0) * 4, (q * c._w + Math.max(x0, x1)) * 4); },
    drawImage(im, ...a) { let sx = 0, sy = 0, sw = im._w, sh = im._h, dx, dy, dw, dh; if (a.length === 2) [dx, dy, dw, dh] = [a[0], a[1], sw, sh]; else if (a.length === 4) [dx, dy, dw, dh] = a; else [sx, sy, sw, sh, dx, dy, dw, dh] = a; if (!im.px || !dw || !dh || global.MUTE) return; const B = box(dx, dy, dw, dh), [x0, y0, x1, y1] = cut(B), fx = st.sx < 0, fy = st.sy < 0, bw = B[2] - B[0], bh = B[3] - B[1];
      for (let q = y0; q < y1; q++) { let v = (q + 0.5 - B[1]) / bh; if (fy) v = 1 - v; const Y = Math.floor(sy + v * sh); if (Y < 0 || Y >= im._h) continue; for (let k = x0; k < x1; k++) { let u = (k + 0.5 - B[0]) / bw; if (fx) u = 1 - u; const X = Math.floor(sx + u * sw); if (X < 0 || X >= im._w) continue; const i = (Y * im._w + X) * 4, al = im.px[i + 3]; if (al || st.globalCompositeOperation === 'source-in') put((q * c._w + k) * 4, im.px[i], im.px[i + 1], im.px[i + 2], al / 255 * st.globalAlpha); } } },
    getImageData(x, y, w, h) { const d = new Uint8ClampedArray(w * h * 4); for (let q = 0; q < h; q++) for (let k = 0; k < w; k++) { const X = x + k, Y = y + q; if (X < 0 || Y < 0 || X >= c._w || Y >= c._h) continue; const i = (Y * c._w + X) * 4, o = (q * w + k) * 4; d[o] = c.px[i]; d[o + 1] = c.px[i + 1]; d[o + 2] = c.px[i + 2]; d[o + 3] = c.px[i + 3]; } return { width: w, height: h, data: d }; },
    createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
    putImageData(im, x, y) { for (let q = 0; q < im.height; q++) for (let k = 0; k < im.width; k++) { const X = x + k, Y = y + q; if (X < 0 || Y < 0 || X >= c._w || Y >= c._h) continue; const i = (q * im.width + k) * 4, o = (Y * c._w + X) * 4; for (let z = 0; z < 4; z++) c.px[o + z] = im.data[i + z]; } },
    save() { stack.push(Object.assign({}, st)); }, restore() { if (stack.length) { const p = stack.pop(); Object.assign(st, p); } }, translate(x, y) { st.tx += x * st.sx; st.ty += y * st.sy; }, scale(x, y) { st.sx *= x; st.sy *= y; }, setTransform(a, b, q, d, e, f) { st.sx = a; st.sy = d; st.tx = e; st.ty = f; }, resetTransform() { st.sx = st.sy = 1; st.tx = st.ty = 0; },
    beginPath() { rects = []; }, rect(x, y, w, h) { rects.push(box(x, y, w, h)); }, clip() { if (rects[0]) { const r = rects[0], k = st.clip; st.clip = k ? [Math.max(k[0], r[0]), Math.max(k[1], r[1]), Math.min(k[2], r[2]), Math.min(k[3], r[3])] : r; } },
    createLinearGradient: (x0, y0, x1, y1) => grad((x, y) => ((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / ((x1 - x0) ** 2 + (y1 - y0) ** 2 || 1)), createRadialGradient: (x0, y0, r0, x1, y1, r1) => grad((x, y) => (Math.hypot(x - x1, y - y1) - r0) / (r1 - r0)), measureText: () => ({ width: 6 }), createPattern: () => ({}),
  };
  const P = new Proxy(g, { get(t, k) { if (k in t) return t[k]; if (k in st) return st[k]; if (typeof k === 'string') missing.add(k); return noop; }, set(t, k, v) { st[k] = v; return true; } });
  c.getContext = () => P; return c;
}
function grad(at) { const G = { stops: [], addColorStop(o, c) { G.stops.push([o, col(c)]); }, at(x, y) { const t = Math.max(0, Math.min(1, at(x, y))), s = G.stops; for (let i = 1; i < s.length; i++) if (t <= s[i][0]) { const u = (t - s[i - 1][0]) / (s[i][0] - s[i - 1][0] || 1); return s[i][1].map((v, z) => s[i - 1][1][z] + (v - s[i - 1][1][z]) * u); } return s[s.length - 1][1]; } }; return G; }
const T = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
function png(c, file) { const w = c._w, h = c._h, raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let z = 0; z < 3; z++) raw[y * (w * 3 + 1) + 1 + x * 3 + z] = c.px[(y * w + x) * 4 + z]; const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), o = Buffer.alloc(b.length + 8); o.writeUInt32BE(d.length, 0); b.copy(o, 4); let k = 0xffffffff; for (const v of b) k = T[(k ^ v) & 255] ^ (k >>> 8); o.writeUInt32BE((k ^ 0xffffffff) >>> 0, b.length + 4); return o; }; const H = Buffer.alloc(13); H.writeUInt32BE(w, 0); H.writeUInt32BE(h, 4); H[8] = 8; H[9] = 2; fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', H), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))])); }
global.window = { JQ_DEV: true, addEventListener: noop, removeEventListener: noop, devicePixelRatio: 1 };
global.document = { createElement: () => canvas(), addEventListener: noop, removeEventListener: noop, hidden: false, activeElement: null, fullscreenEnabled: false };
global.requestAnimationFrame = () => 1; global.cancelAnimationFrame = noop;
const path = require('path'), ROOT = path.join(__dirname, '..', '..', '..', '..', 'renderer');
require(process.env.JQ_ENGINE || path.join(ROOT, 'game', 'index.js'));
const K = require(path.join(ROOT, 'standalone', 'campaign-core.js')), J = window.JQGame, D = window.JQGameDev, G = D.G, cv = canvas(960, 540); document.activeElement = cv;
const heard = [], KEYS = ['left', 'right', 'up', 'down', 'jump', 'attack', 'special', 'pause']; let out = null, n = 0, sounds = [], on = false;
if (D.Sound && D.Sound.sfx) { const was = D.Sound.sfx; D.Sound.sfx = (name, ...a) => { if (sounds[sounds.length - 1] !== name) sounds.push(name); return was(name, ...a); }; }
/** id null: the opening. beaten: levels already done. from: the first picture's number, so that several scenes can be taken at once. */
function open(id, o) {
  o = Object.assign({ cls: 'knight', name: 'Sidney', beaten: [] }, o); out = o.out || out; if (o.from) n = o.from - 1; if (!out) throw new Error('see.open: say where the pictures go (out)'); fs.mkdirSync(out, { recursive: true });
  if (on) J.destroy(); on = true; J.mount(cv, { onEvent() {} });
  const s = K.newSave({ name: o.name, cls: o.cls }); for (const l of o.beaten) s.cleared[l] = { at: 1 };
  if (id) s.seen.wake = s.seen.picked = true; else J.setHeroLook('office');
  J.setHero({ name: o.name, cls: o.cls, level: 1 + o.beaten.length }); J.setKit(K.kitFor(s)); J.setWorld(K.zonesFor(s, J.planZone)); J.start(); J.playZone(id || K.LEVELS[0].id); D.step(2);
  return G;
}
const run = (k) => { if (k > 0) D.step(k); }; // 60 is a second. (Only the last frame of a step is drawn, and drawing is the slow part: step in jumps, not one at a time)
const hold = (...k) => k.forEach((q) => D.hold(q, true)), let_ = (...k) => (k.length ? k : KEYS).forEach((q) => D.hold(q, false));
const press = (k, t) => { D.hold(k, true); run(t || 2); D.hold(k, false); run(1); };
/** The whole screen, three times its size. */
function shot() { D.step(1); const c = canvas(960, 540), g = c.getContext(); g.drawImage(G.bctx.canvas, 0, 0, 320, 180, 0, 0, 960, 540); const f = String(++n).padStart(2, '0') + '.png'; png(c, path.join(out, f)); heard.push(f + '  heard since the last: ' + (sounds.join(', ') || 'nothing')); sounds = []; return f; }
function done() { console.log(heard.join('\n')); process.exit(0); }
module.exports = { open, run, hold, let: let_, press, shot, done, get count() { return n; }, G, D, J, K, canvas, png };
