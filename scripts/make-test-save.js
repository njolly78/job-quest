#!/usr/bin/env node
/*
 * Builds a test save full of sample (fictional) job applications, so the world already
 * has a varied run of zones to play: runs, ghost hunts, all five interview bosses,
 * a forge and the golden castle. Every biome and every boss is in it at least once
 * (biomes are steered by trying seeds until the planner picks the one still missing).
 *
 *   node scripts/make-test-save.js [class] [out-file]
 *
 * class: knight | ranger | rogue | wizard | monk (default knight)
 * Load it in the game with Settings → Saves → Import.
 *
 * Uses the app's own core.js (XP table, relic rolls) and the engine's own planZone,
 * then checks the result with main/saves.js validateSave.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { validateSave } = require('../main/saves');

const root = path.join(__dirname, '..');
const cls = (process.argv[2] || 'knight').toLowerCase();
const out = process.argv[3] || path.join(root, 'test-saves', `job-quest-test-save-${cls}.json`);
if (!['knight', 'ranger', 'rogue', 'wizard', 'monk'].includes(cls)) {
  console.error('Class must be knight, ranger, rogue, wizard or monk.');
  process.exit(1);
}

// Load the app core and the engine in a sandbox (both are plain browser scripts).
const win = { JQ_DEV: true }; // for JQGameDev's lists of biomes and bosses
const ctx = vm.createContext({ window: win, self: win, console, Math, Date, JSON, setTimeout, clearTimeout });
vm.runInContext(fs.readFileSync(path.join(root, 'renderer/core.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'renderer/game/index.js'), 'utf8'), ctx);
const C = win.JQCore;
const G = win.JQGame;
if (!C || !G || !win.JQGameDev) throw new Error('Could not load core.js or the engine.');
const ALL_BIOMES = Object.keys(win.JQGameDev.BIOMES);
const ALL_BOSSES = Object.keys(win.JQGameDev.BOSS_INFO);

const DAY = 24 * 60 * 60 * 1000;
const now = Date.now();
const at = (daysAgo, hour = 10) => {
  const d = new Date(now - daysAgo * DAY);
  d.setHours(hour, Math.floor(Math.random() * 60), 0, 0);
  return Math.min(d.getTime(), now - 60 * 1000);
};
let n = 0;
const uid = () => `t${(++n).toString(36)}${Math.random().toString(36).slice(2, 7)}`;

// Sample applications (fictional companies). Each event: [daysAgo, stage].
const APPS = [
  { company: 'Brightwater Labs', role: 'Data Analyst', location: 'Columbus, OH (hybrid)', salary: '$68k–78k',
    events: [[13, 'applied'], [10, 'response'], [7, 'interview'], [4, 'interview'], [1, 'offer']] },
  { company: 'Copperleaf Health', role: 'Business Analyst', location: 'Remote (US)', salary: '$70k',
    events: [[12, 'applied'], [9, 'response'], [6, 'interview'], [3, 'rejected']] },
  { company: 'Northwind Freight', role: 'Operations Analyst', location: 'Chicago, IL', salary: '',
    events: [[11, 'applied'], [8, 'response'], [6, 'interview'], [5, 'interview'], [3, 'interview'], [2, 'interview'], [0, 'interview']] },
  { company: 'Sunfield Bank', role: 'Reporting Analyst', location: 'Dallas, TX', salary: '$62k–70k',
    events: [[9, 'applied'], [5, 'rejected']] },
  { company: 'Bluepine Software', role: 'Junior Data Analyst', location: 'Remote (US)', salary: '',
    events: [[2, 'applied']] },
];

const data = {
  version: 1,
  createdAt: at(14, 9),
  updatedAt: now,
  hero: {
    name: 'Test Hero', cls,
    search: { roles: 'Data analyst, business analyst', level: 'entry', location: 'Columbus, OH', workStyle: 'any', skills: 'SQL, Excel, Tableau', minSalary: 55000, avoid: '' },
  },
  resume: null,
  board: [],
  quests: [],
  deeds: [],
  zones: [],
  bounties: [],
  claims: [],
  // some coins and scrap to try the town blacksmith and merchant with
  stash: { coins: 160, scrap: 25, smith: 0, hotbar: [{ id: 'potion', n: 2 }, { id: 'bomb', n: 3 }, null, null] },
  settings: { model: 'claude-sonnet-5-5', muted: false, musicVolume: 0.5, sfxVolume: 0.7 },
};

// A sponsor bounty like the one from the original tracker, posted before the first interview.
data.bounties.push({ id: uid(), title: "Into the dragon's den", reward: '$5 gift card', sponsor: 'Guild Master', type: 'interview', count: 1, repeat: true, createdAt: at(14, 8) });
data.bounties.push({ id: uid(), title: 'Ten letters sent', reward: 'Treat myself to a nice coffee', sponsor: '', type: 'apply', count: 10, repeat: false, createdAt: at(14, 8) });

// Two open postings on the board, so it isn't empty.
for (const p of [
  { title: 'Data Analyst I', company: 'Lakeshore Logistics', location: 'Remote (US)', salary: '$60k–68k', match: 82, why: 'Entry-level, SQL and Excel heavy, remote.' },
  { title: 'Junior BI Analyst', company: 'Redmaple Insurance', location: 'Columbus, OH', salary: '', match: 74, why: 'Tableau focus, local, salary not listed.' },
]) {
  data.board.push({ id: uid(), ...p, url: '', summary: 'Sample posting for testing.', posted: '', source: 'manual', foundAt: at(1), status: 'open' });
}

// Build quests, then replay every milestone in time order exactly like App.logMilestone.
const timeline = [];
for (const a of APPS) {
  const created = at(a.events[0][0] + 1, 9);
  const q = { id: uid(), postingId: null, company: a.company, role: a.role, url: '', stage: 'accepted', rounds: 0, contacts: '', notes: `Sample application for testing. ${a.location}${a.salary ? ` · ${a.salary}` : ''}`, createdAt: created, updatedAt: created, history: [{ stage: 'accepted', at: created }], docs: [] };
  data.quests.push(q);
  a.events.forEach(([daysAgo, stage], i) => timeline.push({ q, stage, at: at(daysAgo, 10 + i) }));
}
timeline.sort((x, y) => x.at - y.at);

for (const ev of timeline) {
  const { q, stage } = ev;
  if (stage === 'interview') q.rounds += 1;
  q.stage = stage;
  q.updatedAt = ev.at;
  q.history.push({ stage, at: ev.at });
  const type = C.MILESTONE_DEED[stage];
  data.deeds.push({ id: uid(), type, at: ev.at, questId: q.id, xp: C.DEEDS[type].xp, drop: C.roll(type, data.deeds), note: `${q.company} \u2014 ${q.role}` });

  const seq = data.zones.length;
  const round = stage === 'interview' ? q.rounds : 0;
  // steer toward a biome not used yet: try seeds until the planner picks it (it never repeats the previous
  // zone's biome and never puts the Golden Castle in the caves, so some steps can't have it; a later one will)
  const prevZones = JSON.parse(JSON.stringify(data.zones));
  const used = new Set(data.zones.map((z) => z.biome));
  const missing = ALL_BIOMES.filter((b) => !used.has(b));
  let plan = null;
  for (let tries = 0; tries < 3000; tries++) {
    const p = G.planZone({ milestone: stage, round, company: q.company, seq, seed: C.seed32(), prevZones });
    if (!plan) plan = p;
    if (!missing.length || missing.includes(p.biome)) { plan = p; break; }
  }
  data.zones.push({
    id: uid(), seq, questId: q.id, company: q.company, milestone: stage, round,
    seed: plan.seed >>> 0, biome: plan.biome, modifiers: plan.modifiers || [], challenge: plan.challenge || { type: 'nodamage' },
    boss: plan.boss || null, name: plan.name || '', cleared: false, firstClearAt: null, bestTime: null,
  });
}

// A few small deeds on recent days for the streak.
for (const [daysAgo, type] of [[6, 'network'], [4, 'prep'], [3, 'followup'], [1, 'tailor'], [0, 'network']]) {
  data.deeds.push({ id: uid(), type, at: at(daysAgo, 16), questId: '', xp: C.DEEDS[type].xp, drop: C.roll(type, data.deeds), note: '' });
}
data.deeds.sort((x, y) => x.at - y.at);

// every biome and every boss must be in it
const haveBiomes = new Set(data.zones.map((z) => z.biome)), haveBosses = new Set(data.zones.map((z) => z.boss).filter(Boolean));
const lackB = ALL_BIOMES.filter((b) => !haveBiomes.has(b)), lackX = ALL_BOSSES.filter((b) => !haveBosses.has(b));
if (lackB.length || lackX.length) throw new Error(`The save is missing biomes [${lackB}] or bosses [${lackX}]; run it again.`);

const v = validateSave(data);
if (!v.ok) throw new Error(`The generated save failed validation: ${v.error}`);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(v.data, null, 2));

const xp = C.xpTotal(v.data.deeds);
console.log(`Wrote ${path.relative(root, out)}`);
console.log(`Hero: ${v.data.hero.name} (${cls}), ${xp} XP, level ${C.level(xp).l}, ${v.data.quests.length} applications, ${v.data.zones.length} zones`);
console.log(`Biomes: ${ALL_BIOMES.map((b) => `${b} ${v.data.zones.filter((z) => z.biome === b).length}`).join(', ')}`);
console.log(`Bosses: ${ALL_BOSSES.map((b) => `${b} ${v.data.zones.filter((z) => z.boss === b).length}`).join(', ')}`);
v.data.zones.forEach((z, i) => console.log(`  ${String(i + 1).padStart(2)}. ${z.company} \u2014 ${z.name}  [${z.milestone}${z.round ? ` r${z.round}` : ''}, ${z.biome}${z.modifiers.length ? `, ${z.modifiers.join('+')}` : ''}${z.boss ? `, boss: ${z.boss}` : ''}]`));
