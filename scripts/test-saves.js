'use strict';
// Self-test for main/saves.js (plain node, no Electron): atomic writes, backup rotation,
// corrupt-file recovery, import validation, migration guard.
// Usage: node scripts/test-saves.js

const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const { createSaves, validateSave, MAX_BACKUPS } = require('../main/saves');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jq-saves-'));
const s = createSaves(dir);
let passed = 0;
function ok(name, fn) {
  fn();
  passed += 1;
  console.log(`  ok  ${name}`);
}

function sample(name = 'Ada') {
  return {
    version: 1,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    hero: { name, cls: 'wizard', search: { roles: 'Data analyst', level: 'entry', location: 'Columbus, OH', workStyle: 'hybrid', skills: 'SQL', minSalary: 60000, avoid: '' } },
    resume: null,
    board: [], quests: [], deeds: [{ id: 'd1', type: 'apply', at: Date.now(), questId: 'q1', xp: 20, drop: 'coin', note: '' }],
    zones: [], bounties: [], claims: [],
    settings: { model: 'claude-sonnet-5-5', muted: false, musicVolume: 0.5, sfxVolume: 0.7 },
  };
}

try {
  ok('empty slots list', () => {
    const list = s.listSlots();
    assert.strictEqual(list.length, 3);
    assert(list.every((x) => x.exists === false));
  });

  ok('load of an empty slot returns null data', () => {
    assert.strictEqual(s.load(1).data, null);
  });

  ok('save writes the slot file atomically (no temp files left)', () => {
    const r = s.save(1, sample());
    assert(r.savedAt > 0);
    assert.strictEqual(r.backup, null, 'first save has nothing to back up');
    const names = fs.readdirSync(s.savesDir);
    assert(names.includes('slot1.json'));
    assert(!names.some((n) => n.endsWith('.tmp')), 'temp file left behind');
    const back = JSON.parse(fs.readFileSync(s.slotFile(1), 'utf8'));
    assert.strictEqual(back.hero.name, 'Ada');
  });

  ok('listSlots summarises a saved slot', () => {
    const one = s.listSlots()[0];
    assert.strictEqual(one.exists, true);
    assert.strictEqual(one.heroName, 'Ada');
    assert.strictEqual(one.cls, 'wizard');
    assert.strictEqual(one.xp, 20);
    assert.strictEqual(one.level, 1);
  });

  ok('second save this session makes a backup of the previous file', () => {
    const r = s.save(1, sample('Ada II'));
    assert(r.backup && /^slot1-\d{13}\.json$/.test(r.backup), `unexpected backup ${r.backup}`);
    const prev = JSON.parse(fs.readFileSync(path.join(s.backupDir, r.backup), 'utf8'));
    assert.strictEqual(prev.hero.name, 'Ada');
  });

  ok('a third quick save does not make another backup (rate limited)', () => {
    const r = s.save(1, sample('Ada III'));
    assert.strictEqual(r.backup, null);
  });

  ok(`backup rotation keeps the newest ${MAX_BACKUPS}`, () => {
    for (let i = 0; i < 8; i++) s.save(1, sample(`Ada v${i}`), { forceBackup: true });
    const list = s.listBackups(1);
    assert.strictEqual(list.length, MAX_BACKUPS);
    for (let i = 1; i < list.length; i++) assert(list[i - 1].at > list[i].at, 'not sorted newest first');
  });

  ok('restoreBackup brings an older state back and backs up the current one', () => {
    const before = s.listBackups(1);
    const oldest = before[before.length - 1];
    const oldName = JSON.parse(fs.readFileSync(path.join(s.backupDir, oldest.name), 'utf8')).hero.name;
    const r = s.restoreBackup(1, oldest.name);
    assert.strictEqual(r.data.hero.name, oldName);
    assert.strictEqual(JSON.parse(fs.readFileSync(s.slotFile(1), 'utf8')).hero.name, oldName);
  });

  ok('restoreBackup rejects path tricks and other slots', () => {
    assert.throws(() => s.restoreBackup(1, '../slot1.json'));
    assert.throws(() => s.restoreBackup(1, 'slot2-1234567890123.json'));
    assert.throws(() => s.restoreBackup(4, 'slot4-1234567890123.json'));
  });

  ok('a damaged slot file falls back to the newest good backup', () => {
    fs.writeFileSync(s.slotFile(1), '{ this is not json');
    const r = s.load(1);
    assert(r.data && r.recoveredFrom, 'expected recovery from a backup');
    assert(s.listSlots()[0].corrupt, 'summary should flag the damaged file');
  });

  ok('import validation: rejects non-JSON, wrong shapes and newer versions', () => {
    assert.throws(() => s.importText(2, 'hello'), /not valid JSON/);
    assert.throws(() => s.importText(2, '[]'), /not a Job Quest save/);
    assert.throws(() => s.importText(2, JSON.stringify({ version: 1 })), /no hero/);
    assert.throws(() => s.importText(2, JSON.stringify({ ...sample(), quests: 'nope' })), /damaged/);
    assert.throws(() => s.importText(2, JSON.stringify({ ...sample(), version: 99 })), /newer version/);
    assert.strictEqual(s.listSlots()[1].exists, false, 'failed imports must not write anything');
  });

  ok('import accepts a good save and fills defaults', () => {
    const minimal = { version: 1, hero: { name: 'Bo', cls: 'monk' } };
    const r = s.importText(2, JSON.stringify(minimal));
    assert.strictEqual(r.data.hero.name, 'Bo');
    assert.deepStrictEqual(r.data.quests, []);
    assert.strictEqual(r.data.settings.model, 'claude-sonnet-5-5');
    assert.strictEqual(r.data.hero.search.workStyle, 'any');
  });

  ok('validateSave keeps unknown fields and clamps settings', () => {
    const v = validateSave({ ...sample(), extra: { keep: true }, settings: { model: 'gpt', musicVolume: 7, muted: 'yes' } });
    assert(v.ok);
    assert.deepStrictEqual(v.data.extra, { keep: true });
    assert.strictEqual(v.data.settings.model, 'claude-sonnet-5-5');
    assert.strictEqual(v.data.settings.musicVolume, 1);
    assert.strictEqual(v.data.settings.muted, false);
    assert.strictEqual(v.data.settings.tv, 40); // an older save gets the standard TV look
    assert.strictEqual(validateSave({ ...sample(), settings: { crt: 'off' } }).data.settings.tv, 0);
    assert.strictEqual(validateSave({ ...sample(), settings: { crt: 'huge', tv: 900, shake: 'x' } }).data.settings.tv, 100);
  });

  ok('validateSave cleans the economy stash', () => {
    const v = validateSave({ ...sample(), stash: { coins: -5, scrap: '12', smith: 3.7, hotbar: [{ id: 'potion', n: 40 }, { id: 'sword', n: 1 }, { id: 'bomb', n: 0 }, { id: 'ward', n: 2 }, { id: 'elixir', n: 1 }] } });
    assert(v.ok);
    assert.deepStrictEqual(v.data.stash, { coins: 0, scrap: 12, smith: 3, hotbar: [{ id: 'potion', n: 5 }, null, null, { id: 'ward', n: 2 }], looted: { day: '', z: {}, c: {} } });
    // at most 5 of an item, in one slot (2026-12-19): an older save's second slot of the same item is merged into the first
    const dup = validateSave({ ...sample(), stash: { hotbar: [{ id: 'potion', n: 4 }, { id: 'bomb', n: 2 }, { id: 'potion', n: 3 }, null] } });
    assert.deepStrictEqual(dup.data.stash.hotbar, [{ id: 'potion', n: 5 }, { id: 'bomb', n: 2 }, null, null]);
    const empty = validateSave(sample());
    assert.deepStrictEqual(empty.data.stash, { coins: 0, scrap: 0, smith: 0, hotbar: [null, null, null, null], looted: { day: '', z: {}, c: {} } });
    // the Angel Feather (2026-12-19) is a hotbar item like the others
    const fe = validateSave({ ...sample(), stash: { hotbar: [null, { id: 'feather', n: 2 }, null, null] } });
    assert.deepStrictEqual(fe.data.stash.hotbar, [null, { id: 'feather', n: 2 }, null, null]);
  });

  ok('validateSave keeps today\'s broken breakables and drops bad entries', () => {
    const z = JSON.parse('{"tbzf4bu":[3,1,3,"2",-1,140,2.6],"bad key!":[1],"__proto__":[1],"towns":"x"}');
    const v = validateSave({ ...sample(), stash: { looted: { day: '2026-12-18', z } } });
    assert(v.ok);
    assert.deepStrictEqual(v.data.stash.looted, { day: '2026-12-18', z: { tbzf4bu: [3, 1, 2] }, c: {} });
    assert.strictEqual(Object.getPrototypeOf(v.data.stash.looted.z), Object.prototype);
    const bad = validateSave({ ...sample(), stash: { looted: { day: 'today', z: [] } } });
    assert.deepStrictEqual(bad.data.stash.looted, { day: '', z: {}, c: {} });
  });

  ok('validateSave keeps today\'s banked coins and drops bad entries', () => {
    const c = JSON.parse('{"tbzf4bu":[0,5,5,"7",-2,299,300,1.9],"bad key!":[1],"__proto__":[2],"towns":3}');
    const v = validateSave({ ...sample(), stash: { looted: { day: '2026-12-19', z: {}, c } } });
    assert(v.ok);
    assert.deepStrictEqual(v.data.stash.looted, { day: '2026-12-19', z: {}, c: { tbzf4bu: [0, 5, 7, 299, 1] } });
    assert.strictEqual(Object.getPrototypeOf(v.data.stash.looted.c), Object.prototype);
    const bad = validateSave({ ...sample(), stash: { looted: { day: '2026-12-19', c: [1, 2] } } });
    assert.deepStrictEqual(bad.data.stash.looted, { day: '2026-12-19', z: {}, c: {} });
  });

  ok('exportText returns the slot file; unknown slots throw', () => {
    assert(JSON.parse(s.exportText(2)).hero.name === 'Bo');
    assert.throws(() => s.exportText(3), /no save/);
    assert.throws(() => s.save(0, sample()), /Unknown save slot/);
  });

  console.log(`\n${passed} save checks passed.`);
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
