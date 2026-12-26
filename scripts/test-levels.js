'use strict';
// Plays the hand-drawn levels without a screen, for the level rules a drawing can't prove (DESIGN-RULES.md, section 6).
// (That each can be finished, with a tile to spare on every jump you have to make, is in test-campaign.js: checkMapGeo.)
// Usage: node scripts/test-levels.js

const assert = require('assert');
const noop = () => {};
// a canvas and a page that take everything and draw nothing
function context(canvas) {
  const own = { canvas };
  const pixels = (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });
  const known = {
    createImageData: (w, h) => pixels(w, h), getImageData: (x, y, w, h) => pixels(w, h), measureText: () => ({ width: 6 }), createPattern: () => ({}),
    createLinearGradient: () => ({ addColorStop: noop }), createRadialGradient: () => ({ addColorStop: noop }),
  };
  return new Proxy(own, { get: (t, k) => (k in t ? t[k] : known[k] || noop), set: (t, k, v) => { t[k] = v; return true; } });
}
function canvas() {
  const c = { width: 320, height: 180, style: {}, tabIndex: 0, hasAttribute: () => true, setAttribute: noop, addEventListener: noop, removeEventListener: noop, focus: noop,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 960, height: 540 }) };
  c.getContext = () => c.own || (c.own = context(c));
  return c;
}
global.window = { JQ_DEV: true, addEventListener: noop, removeEventListener: noop, devicePixelRatio: 1 };
global.document = { createElement: canvas, addEventListener: noop, removeEventListener: noop, hidden: false, activeElement: null, fullscreenEnabled: false };
global.requestAnimationFrame = () => 1;
global.cancelAnimationFrame = noop;
require('../renderer/game/index.js');
const K = require('../renderer/standalone/campaign-core.js');
const J = window.JQGame, D = window.JQGameDev, G = D.G;

let n = 0;
function ok(name, fn) { fn(); n++; console.log('  ok  ' + name); }

const errors = [];
console.error = (...a) => { errors.push(a.map((x) => (x && x.stack) || String(x)).join(' ')); };
const screen = canvas();
document.activeElement = screen;
J.mount(screen, { onEvent: noop });
J.setHero({ name: 'T', cls: 'knight', level: 1 });
const save = K.newSave({ name: 'T', cls: 'knight' });
save.seen.wake = save.seen.picked = true; // (the opening is over)
for (const L of K.LEVELS) save.cleared[L.id] = { at: 1 };
J.setKit(K.kitFor(save));
J.setWorld(K.zonesFor(save, J.planZone));
J.start();

ok('a checkpoint is safe: 12 seconds beside each one, and nothing reaches the hero (6.4)', () => {
  const hits = [];
  for (const id of Object.keys(K.MAPS)) {
    J.playZone(id); D.step(5);
    for (const p of G.entry.geo.checkpoints.slice()) {
      J.playZone(id); D.step(5);
      const h = G.hero;
      h.x = p.x - h.w / 2; h.y = p.y - h.h; h.vx = h.vy = 0; D.step(2);
      const had = h.hearts;
      let t = 0;
      while (t < 720 && h.hearts >= had) { D.step(1); G.message = null; t++; }
      if (t < 720) hits.push(id + ', the checkpoint at col ' + Math.floor(p.x / 16) + ': ' + (h.lastHitBy || 'something') + ' after ' + (t / 60).toFixed(1) + ' s');
    }
  }
  assert.deepStrictEqual(hits, []);
});

ok('a secret room is plain wall until it is hit; the thing in it is kept, and the wall stays open after that', () => {
  let rooms = 0;
  for (const id of Object.keys(K.MAPS)) for (let i = 0; ; i++) {
    J.setStash({}); J.playZone(id); D.step(5);
    const q = G.entry.rt.secrets[i];
    if (!q) break;
    rooms++;
    const h = G.hero, crack = q.s.cracks[0].c, side = crack === q.s.c0 ? -1 : 1, foot = q.s.spot.y; // (which side of the room its wall is on)
    const beside = () => { h.x = (crack + side) * 16 + 3; h.y = foot - h.h; h.vx = h.vy = 0; h.face = -side; };
    beside(); D.hold(side < 0 ? 'right' : 'left', true); D.step(60); D.hold(side < 0 ? 'right' : 'left', false);
    assert(!q.open && Math.abs(h.x + 5 - (crack + side) * 16 - 8) < 10, id + ': walked through the wall');
    for (let t = 0; t < 40 && !q.open; t++) { D.hold('attack', t === 0); D.step(1); }
    assert(q.open, id + ': one attack did not open it');
    h.x = q.s.spot.x - 5; h.y = foot - h.h; D.step(12); // (past the blow's hitstop)
    assert(G.stash.found.some((k) => k === q.s.item || k === q.s.item + '@' + id), id + ': the ' + q.s.item + ' was not kept');
    D.step(90); D.hold('jump', true); D.step(1); D.hold('jump', false); D.step(5);
    J.playZone(id); D.step(5);
    assert(G.entry.rt.secrets[i].open && G.entry.rt.secrets[i].taken, id + ': shut again');
  }
  assert(rooms > 0);
  J.setStash({});
});

ok('no errors while playing', () => assert.deepStrictEqual(errors, []));

console.log(n + ' level checks passed');
process.exit(0);
