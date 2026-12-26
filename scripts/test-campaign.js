'use strict';
// Self-test for the standalone campaign (renderer/standalone/campaign-core.js) with the real engine's level maker:
// the campaign is the same every time, the climb goes up, levels open only in order, and saves are cleaned.
// Usage: node scripts/test-campaign.js

const assert = require('assert');
global.window = {};
require('../renderer/game/index.js');
const planZone = window.JQGame.planZone;
const K = require('../renderer/standalone/campaign-core.js');

let n = 0;
function ok(name, fn) { fn(); n++; console.log('  ok  ' + name); }

ok('13 levels: all five bosses in order, the castle last, unique ids', () => {
  assert.strictEqual(K.LEVELS.length, 13);
  const rounds = K.LEVELS.filter((L) => L.milestone === 'interview').map((L) => L.round);
  assert.deepStrictEqual(rounds, [1, 2, 3, 4, 5]);
  assert.strictEqual(K.LEVELS[12].milestone, 'offer');
  assert.strictEqual(new Set(K.LEVELS.map((L) => L.id)).size, 13);
});

ok('the climb only goes up: hell, swamp, forest, desert, autumn, snow, sky', () => {
  const order = ['hell', 'swamp', 'forest', 'desert', 'autumn', 'snow', 'sky'];
  const h = K.LEVELS.map((L) => order.indexOf(L.biome));
  assert(h.every((x) => x >= 0));
  for (let i = 1; i < h.length; i++) assert(h[i] >= h[i - 1], 'level ' + (i + 1) + ' is lower than the one before');
});

ok('Unemployment Hell is only for the campaign: the job tool\'s levels never roll it', () => {
  let prevZones = [];
  for (let seq = 0; seq < 400; seq++) {
    const p = planZone({ milestone: 'applied', round: 1, company: 'Co ' + seq, seq, seed: (seq * 2654435761) >>> 0, prevZones });
    assert.notStrictEqual(p.biome, 'hell', 'level ' + seq + ' rolled hell');
    prevZones = prevZones.concat([{ seq, biome: p.biome, modifiers: p.modifiers, challenge: p.challenge }]).slice(-3);
  }
  const forced = planZone({ milestone: 'applied', round: 1, company: 'X', seq: 3, biome: 'hell', prevZones: [] });
  assert.strictEqual(forced.biome, 'hell');
  assert(!forced.modifiers.includes('rain') && !forced.modifiers.includes('wind'), 'no weather underground');
});

ok('every chapter card starts on a level, the first at level 1', () => {
  assert.strictEqual(K.CHAPTERS[0].from, 1);
  for (const c of K.CHAPTERS) assert(c.from >= 1 && c.from <= 20 && c.title && c.text);
});

ok('a new game shows level 1 only; the zones use the set areas and the engine', () => {
  const s = K.newSave({ name: 'Avery', cls: 'wizard' });
  const z = K.zonesFor(s, planZone);
  assert.strictEqual(z.length, 1);
  assert.strictEqual(z[0].biome, 'hell');
  assert.strictEqual(z[0].title, 'Unemployment Hell, Basement 4');
  assert.strictEqual(z[0].cleared, false);
});

ok('the campaign is the same every time (same levels for every player)', () => {
  const s = K.newSave({ name: 'A', cls: 'knight' });
  for (const L of K.LEVELS) s.cleared[L.id] = { at: 1, bestTime: 30, bestCoins: 1, coinsTotal: 2, challengeMet: false };
  const a = JSON.stringify(K.zonesFor(s, planZone)), b = JSON.stringify(K.zonesFor(s, planZone));
  assert.strictEqual(a, b);
  const z = JSON.parse(a);
  assert.strictEqual(z.length, 13);
  z.forEach((x, i) => assert.strictEqual(x.biome, K.LEVELS[i].biome));
  assert.deepStrictEqual(z.filter((x) => x.boss && x.boss !== 'ghost').map((x) => x.boss), ['imp', 'hydra', 'golem', 'dragon', 'lich']);
});

ok('the hand-drawn levels: each can be finished, every coin and flag reached, by the slowest class, from anywhere', () => {
  for (const [id, map] of Object.entries(K.MAPS)) {
    assert(K.LEVELS.some((L) => L.id === id), id + ' is not a level');
    assert.deepStrictEqual(window.JQGame.checkMap(map).problems, [], id);
  }
});

ok('a redrawn level keeps its medal, but a best time and coins from the old one start over', () => {
  const s = K.cleanSave(Object.assign(K.newSave({ name: 'A', cls: 'knight' }), { cleared: { 'sa-01': { at: 5, bestTime: 20, bestCoins: 50, coinsTotal: 58, challengeMet: true } } }));
  const z = K.zonesFor(s, planZone)[0];
  assert(z.cleared && z.challengeMet && z.bestTime === null && z.bestCoins === 0);
  const r = K.recordClear(s, 'sa-01', { time: 60, coins: 10, coinsTotal: 30 });
  assert.strictEqual(r.firstClear, false);
  assert.strictEqual(s.cleared['sa-01'].bestTime, 60);
  assert.strictEqual(s.cleared['sa-01'].bestCoins, 10);
  assert.strictEqual(K.zonesFor(K.cleanSave(s), planZone)[0].bestTime, 60);
});

ok('the opening plays once: a new hero wakes up and picks a class; a save that beat level 1 has none', () => {
  const s = K.newSave({ name: 'A' }), intro = (x) => K.zonesFor(x, planZone)[0].intro;
  assert.deepStrictEqual(intro(s), { scene: true, pick: true });
  s.seen.wake = true;
  assert.deepStrictEqual(intro(K.cleanSave(s)), { scene: false, pick: true });
  s.seen.picked = true;
  assert.strictEqual(intro(K.cleanSave(s)), undefined);
  const old = K.newSave({ name: 'A' }); delete old.seen.wake; delete old.seen.picked;
  K.recordClear(old, 'sa-01', { time: 9 });
  assert.strictEqual(intro(K.cleanSave(old)), undefined);
});

ok('levels open in order: a locked level can\'t be recorded; beating one opens the next', () => {
  const s = K.newSave({ name: 'A', cls: 'knight' });
  assert.strictEqual(K.recordClear(s, 'sa-05', { time: 10 }), null);
  assert.strictEqual(K.recordClear(s, 'sa-03', { time: 10 }), null, 'a level that came out');
  assert.strictEqual(K.recordClear(s, 'nope', { time: 10 }), null);
  const r = K.recordClear(s, 'sa-01', { time: 42.37, coins: 12, coinsTotal: 30, challengeMet: true });
  assert.strictEqual(r.firstClear, true);
  assert.strictEqual(K.unlockedCount(s), 2);
  assert.deepStrictEqual(s.cleared['sa-01'].bestTime, 42.4);
  const again = K.recordClear(s, 'sa-01', { time: 50, coins: 3, challengeMet: false });
  assert.strictEqual(again.firstClear, false);
  assert.strictEqual(s.cleared['sa-01'].bestTime, 42.4);
  assert.strictEqual(s.cleared['sa-01'].challengeMet, true, 'a star stays once earned');
});

ok('no level asks for speed or for taking no damage (DESIGN-RULES 3.8)', () => {
  const s = K.newSave({ name: 'A', cls: 'knight' });
  for (const L of K.LEVELS) s.cleared[L.id] = { at: 1 };
  for (const z of K.zonesFor(s, planZone)) assert(['allcoins', 'allslots'].includes(z.challenge.type) && !('par' in z.challenge), z.id + ': ' + z.challenge.type);
});

ok('first-clear XP matches the job tool: 20 + coins (max 50) + boss 40 + challenge 25', () => {
  assert.strictEqual(K.firstClearXp(K.LEVELS[0], { coins: 80, challengeMet: false }).xp, 70);
  assert.strictEqual(K.firstClearXp(K.LEVELS[3], { coins: 10, challengeMet: true }).xp, 95);
});

ok('story cards: a chapter when its first level opens, the ending once, nothing after it', () => {
  const s = K.newSave({ name: 'A', cls: 'knight' });
  assert.strictEqual(K.pendingCard(s), null);
  for (let i = 0; i < 4; i++) K.recordClear(s, K.LEVELS[i].id, { time: 9 });
  assert.deepStrictEqual(K.pendingCard(s), { kind: 'chapter', index: 1 });
  s.seen.chapters.push(1);
  for (const L of K.LEVELS) K.recordClear(s, L.id, { time: 9 });
  assert.deepStrictEqual(K.pendingCard(s), { kind: 'ending' });
  s.seen.ending = true;
  assert.strictEqual(K.pendingCard(s), null);
});

ok('cleanSave keeps a good save and rejects junk', () => {
  const s = K.newSave({ name: 'Avery', cls: 'monk' });
  K.recordClear(s, 'sa-01', { time: 30, coins: 5 });
  s.relics.push('quill');
  const back = K.cleanSave(JSON.parse(JSON.stringify(s)));
  assert.deepStrictEqual(back, s);
  for (const bad of [null, 5, 'x', [], {}, { v: 2, hero: {} }, { v: 1 }]) assert.strictEqual(K.cleanSave(bad), null);
});

ok('a save from the 22 or the 20 levels: what it beat still counts, and it goes on from there', () => {
  const ids = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => ['sa-' + String(i + 1).padStart(2, '0'), { at: 1, bestTime: 30 }])), left = (n) => { const s = K.cleanSave({ v: 1, hero: { name: 'A', cls: 'monk' }, cleared: ids(n) }); return K.zonesFor(s, planZone).pop().id; };
  assert.strictEqual(left(2), 'sa-05'); // (the mailroom)
  assert.strictEqual(left(4), 'sa-05');
  assert.strictEqual(left(5), 'sa-07'); // (it beat the ghost already)
  assert.strictEqual(left(8), 'sa-09');
  assert.strictEqual(left(11), 'sa-12');
  assert.strictEqual(left(15), 'sa-18');
  assert.strictEqual(left(16), 'sa-20'); // (the third boss: the level put in front of it counts too)
  assert.strictEqual(left(19), 'sa-21');
  assert.strictEqual(Object.keys(K.cleanSave({ v: 1, hero: { name: 'A' }, cleared: ids(22) }).cleared).length, 13);
  const twenty = ids(9); delete twenty['sa-03']; delete twenty['sa-04'];
  const s20 = K.cleanSave({ v: 1, hero: { name: 'A', cls: 'monk' }, cleared: twenty });
  assert.strictEqual(K.clearedCount(s20), 5); assert.deepStrictEqual(K.cleanSave(JSON.parse(JSON.stringify(s20))), s20, 'carried over once');
});

ok('cleanSave trims bad fields and drops levels beaten out of order', () => {
  const raw = {
    v: 1, list: 13, hero: { name: '  A very long hero name indeed  ', cls: 'dragon' }, xp: -50, relics: ['quill', 7, '<b>', 'owl'],
    cleared: { 'sa-01': { at: 1, bestTime: 30 }, 'sa-03': { at: 1, bestTime: 30 }, 'sa-99': {} },
    settings: { muted: 'yes', musicVolume: 9 }, seen: { chapters: [3, 99, 'x'], ending: true },
  };
  const s = K.cleanSave(raw);
  assert.strictEqual(s.hero.name, 'A very long hero');
  const named = (name) => K.cleanSave({ ...raw, hero: { name } }).hero.name;
  assert.strictEqual(named('Sa\u200bm\u202e \n   Two'), 'Sam Two'); // (nothing hidden, and one space at a time)
  assert.strictEqual(named('x'.repeat(5000)).length, K.NAME_MAX);
  assert.strictEqual(named('\u{1F600}'.repeat(40)), '\u{1F600}'.repeat(K.NAME_MAX)); // (no half letters)
  assert.deepStrictEqual([named('   '), named(null), named({})], ['Hero', 'Hero', 'Hero']);
  assert.strictEqual(s.hero.cls, 'knight');
  assert.strictEqual(s.xp, 0);
  assert.deepStrictEqual(s.relics, ['quill', 'owl']);
  assert.deepStrictEqual(Object.keys(s.cleared), ['sa-01']);
  assert.deepStrictEqual(s.settings, { muted: false, musicVolume: 1, sfxVolume: 0.7, tv: 40, shake: 100, flash: 'full', tips: true });
  assert.strictEqual(K.cleanSave({ ...raw, settings: { crt: 'full' } }).settings.tv, 100); // (a save from before the slider)
  assert.deepStrictEqual(K.cleanSave({ ...raw, settings: { tv: 65, shake: 25, flash: 'soft', tips: false } }).settings, { muted: false, musicVolume: 0.5, sfxVolume: 0.7, tv: 65, shake: 25, flash: 'soft', tips: false });
  assert.deepStrictEqual(s.seen, { chapters: [0, 3], ending: false, wake: true, picked: true, flask: 1 });
});

ok('the thermos: one more drink and one more heart a drink, twice; the machines hold two snacks, then three, then four', () => {
  const s = K.newSave({ name: 'A', cls: 'knight' }), at = (n) => { for (const L of K.LEVELS.slice(0, n)) K.recordClear(s, L.id, { time: 9 }); return K.kitFor(s); };
  assert.deepStrictEqual(at(0), { flask: 1, snacks: ['doughnut', 'coffee'] });
  assert.strictEqual(at(2).flask, 1);
  assert.strictEqual(at(3).flask, 2);
  assert.deepStrictEqual(at(4).snacks, ['doughnut', 'coffee', 'jerky']);
  assert.deepStrictEqual(at(6).snacks, ['doughnut', 'coffee', 'jerky', 'energy']);
  assert.strictEqual(at(8).flask, 2);
  assert.strictEqual(at(9).flask, 3);
  assert.strictEqual(at(13).flask, 3);
});

ok('the purse: an old save\'s potions and bombs come back as coins, once; snacks, the kept place and the losses are cleaned', () => {
  const J = window.JQGame, was = J.getStash();
  J.setStash({ coins: 10, scrap: 3, smith: 1, hotbar: [{ id: 'potion', n: 2 }, null, { id: 'feather', n: 1 }, { id: 'nope', n: 9 }] });
  const a = J.getStash();
  assert.strictEqual(a.coins, 10 + 60 + 150);
  assert(!('hotbar' in a));
  J.setStash(a);
  assert.strictEqual(J.getStash().coins, a.coins);
  J.setStash({ snacks: { 'sa-02': ['jerky', 'jerky', 'pie'], '__proto__x!': ['coffee'], 'sa-03': 7 }, place: { z: 'sa-02', taken: [1, 1, 'x', 3], coins: 2, damage: -4, frames: 90.5 }, falls: { z: 'sa-02', n: 3 } });
  const b = J.getStash();
  assert.deepStrictEqual(b.snacks, { 'sa-02': ['jerky'] });
  assert.deepStrictEqual(b.place, { z: 'sa-02', at: -1, gone: [], posted: [], boss: false, taken: [1, 3], coins: 2, damage: 0, frames: 90 }); // (from before a level had several coolers)
  assert.deepStrictEqual(b.falls, { z: 'sa-02', n: 3, sent: false });
  J.setStash({ place: 'x', falls: [], snacks: [] });
  assert.deepStrictEqual([J.getStash().place, J.getStash().falls, J.getStash().snacks], [null, null, {}]);
  J.setStash(was);
});

ok('gear: a slot for each boss beaten, the amulet from the forge, hearts at hero levels 3, 5 and 7', () => {
  const s = K.newSave({ name: 'A', cls: 'knight' });
  assert.strictEqual(K.gearTier(s), 0);
  assert.strictEqual(K.BOSS_LEVEL_IDS.length, 5);
  assert.strictEqual(K.AMULET_LEVEL_ID, 'sa-13');
  for (const L of K.LEVELS.slice(0, 6)) K.recordClear(s, L.id, { time: 9 });
  assert.strictEqual(K.gearTier(s), 2, 'levels 4 and 6 are bosses');
  assert.strictEqual(K.hasAmulet(s), false);
  for (const L of K.LEVELS.slice(6, 7)) K.recordClear(s, L.id, { time: 9 });
  assert.strictEqual(K.hasAmulet(s), true);
  assert.deepStrictEqual([1, 2, 3, 4, 5, 6, 7, 9].map(K.levelHearts), [0, 0, 1, 1, 2, 2, 3, 3]);
  const g = K.gearFor(s);
  assert.deepStrictEqual({ tier: g.tier, amulet: g.amulet, refitCost: g.refitCost }, { tier: 2, amulet: true, refitCost: 40 });
});

ok('the engine takes level hearts on their own, with gear off (the hearts themselves are checked in the browser)', () => {
  const J = window.JQGame;
  assert.strictEqual(J.getGear(), null);
  assert.strictEqual(typeof J.setLevelHearts, 'function');
  J.setLevelHearts(2); J.setLevelHearts(9); J.setLevelHearts('x'); J.setLevelHearts(0); // no hero yet: nothing to do, no error
});

ok('gear choices are kept per class and cleaned; an older save without gear gets none chosen', () => {
  const s = K.newSave({ name: 'A', cls: 'knight' });
  s.gear.knight[0] = 'sturdy'; s.gear.ranger[1] = 'swift';
  const back = K.cleanSave(JSON.parse(JSON.stringify(s)));
  assert.deepStrictEqual(back.gear, s.gear);
  const raw = JSON.parse(JSON.stringify(s));
  raw.gear = { knight: ['signature', 'bogus', 7, null, 'swift', 'sturdy'], dragon: ['sturdy'], wizard: 'nope' };
  const c = K.cleanSave(raw);
  assert.deepStrictEqual(c.gear.knight, ['signature', null, null, null, 'swift']);
  assert.deepStrictEqual(c.gear.wizard, [null, null, null, null, null]);
  assert(!('dragon' in c.gear));
  delete raw.gear;
  assert.deepStrictEqual(K.cleanSave(raw).gear.monk, [null, null, null, null, null]);
});

ok('the job tool never gets gear: the engine starts with none; the campaign has it on', () => {
  assert.strictEqual(window.JQGame.getGear(), null);
  assert.strictEqual(K.GEAR_LIVE, true, 'gear is live in the campaign (user decision 2026-12-19)');
});

ok('the memos: one for each level, short enough for two lines, the weeks and the applications only ever going up', () => {
  assert.strictEqual(K.MEMOS.length, K.LEVELS.length);
  K.MEMOS.forEach((m, i) => {
    const was = K.MEMOS[i - 1] || { week: 0, sent: 0, back: 0 };
    assert(m.week > was.week && m.sent >= was.sent && m.back >= was.back && m.back <= m.sent, 'memo ' + (i + 1));
    assert(m.text.length <= (m.hand ? 58 : 120), 'memo ' + (i + 1) + ' is ' + m.text.length + ' letters');
  });
  const z = K.zonesFor(K.newSave({ name: 'A', cls: 'knight' }), window.JQGame.planZone)[0];
  assert.deepStrictEqual(z.memo, K.MEMOS[0]);
});

console.log(n + ' campaign checks passed.');
