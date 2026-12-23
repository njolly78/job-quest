'use strict';
// Save slots on disk: atomic writes, rolling backups, schema check + migration hook.
// Pure Node (no Electron imports) so it can be tested with plain `node`.

const fs = require('fs');
const path = require('path');

const CURRENT_VERSION = 1;
const SLOTS = [1, 2, 3];
const MAX_BACKUPS = 5;
const BACKUP_EVERY_MS = 10 * 60 * 1000; // at most one rolling backup per 10 minutes of play
const MAX_SAVE_BYTES = 25 * 1024 * 1024;
const CLASSES = ['knight', 'ranger', 'rogue', 'wizard', 'monk'];
const MODELS = ['claude-sonnet-5-5', 'claude-opus-5-5'];
const BACKUP_RE = /^slot([1-3])-(\d{13})\.json$/;
// the in-game economy (2026-12-18): hotbar items the engine knows
const ITEM_IDS = ['potion', 'elixir', 'tonic', 'whetstone', 'ward', 'bomb', 'feather'];
const ITEM_STACK_MAX = 5; // the most of one item (the engine's STACK_MAX in 58-economy.js)

/** Today's daily-restock record, by level: { day: 'YYYY-MM-DD', z: { zoneId: [breakables broken] },
 *  c: { zoneId: [coins banked in the purse] } }. Matches cleanLooted() in the engine (58-economy.js). */
function cleanIdxMap(m, max) {
  const o = {};
  if (!isPlainObject(m)) return o;
  for (const k of Object.keys(m).slice(0, 500)) {
    if (!/^[A-Za-z0-9_.:-]{1,80}$/.test(k) || k === '__proto__' || k === 'constructor' || k === 'prototype' || !Array.isArray(m[k])) continue;
    o[k] = [...new Set(m[k].map((n) => Math.floor(Number(n))).filter((n) => n >= 0 && n < max))];
  }
  return o;
}
function cleanLooted(l) {
  const o = { day: '', z: {}, c: {} };
  if (!isPlainObject(l)) return o;
  if (typeof l.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(l.day)) o.day = l.day;
  o.z = cleanIdxMap(l.z, 100);
  o.c = cleanIdxMap(l.c, 300);
  return o;
}

// Migration hook: MIGRATIONS[n] upgrades a version-n save to version n+1 (mutating it).
// Add entries here when the save format changes, and bump CURRENT_VERSION.
const MIGRATIONS = {
  // 1: (data) => { data.newField = []; },
};

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}
function str(v, max = 20000) {
  if (v === null || v === undefined) return '';
  return String(v).slice(0, max);
}
function num(v, def = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : def;
}
const pct100 = (v, def) => Math.min(100, Math.max(0, Math.round(num(v, def))));
function objArray(v) {
  return Array.isArray(v) ? v.filter(isPlainObject) : [];
}

function defaultSettings() {
  return { model: MODELS[0], muted: false, musicVolume: 0.5, sfxVolume: 0.7, tv: 40, shake: 100, flash: 'full', tips: true };
}

/**
 * Check the shape of a save, run migrations, fill defaults.
 * Returns { ok:true, data } or { ok:false, error }.
 * Unknown fields are kept so newer engine/app fields survive a round trip.
 */
function validateSave(input) {
  if (!isPlainObject(input)) return { ok: false, error: 'This is not a Job Quest save file.' };
  let data;
  try {
    data = JSON.parse(JSON.stringify(input)); // deep copy, drops functions/undefined
  } catch {
    return { ok: false, error: 'The save could not be read.' };
  }
  const version = data.version === undefined ? 1 : data.version;
  if (!Number.isInteger(version) || version < 1) return { ok: false, error: 'The save has an unknown version.' };
  if (version > CURRENT_VERSION) {
    return { ok: false, error: 'This save was made by a newer version of Job Quest. Update the game to open it.' };
  }
  data.version = version;
  while (data.version < CURRENT_VERSION) {
    const step = MIGRATIONS[data.version];
    if (typeof step !== 'function') return { ok: false, error: `No upgrade path from save version ${data.version}.` };
    step(data);
    data.version += 1;
  }

  if (!isPlainObject(data.hero)) return { ok: false, error: 'The save has no hero.' };
  const hero = data.hero;
  hero.name = str(hero.name, 60).trim() || 'Hero';
  if (!CLASSES.includes(hero.cls)) hero.cls = 'knight';
  const s = isPlainObject(hero.search) ? hero.search : {};
  hero.search = {
    ...s,
    roles: str(s.roles, 400),
    level: ['entry', 'mid', 'senior', 'any'].includes(s.level) ? s.level : 'any',
    location: str(s.location, 200),
    workStyle: ['remote', 'hybrid', 'onsite', 'any'].includes(s.workStyle) ? s.workStyle : 'any',
    skills: str(s.skills, 800),
    minSalary: s.minSalary === '' || s.minSalary === null || s.minSalary === undefined ? '' : Math.max(0, Math.round(num(s.minSalary, 0))),
    avoid: str(s.avoid, 400),
  };

  if (data.resume !== null && data.resume !== undefined) {
    if (!isPlainObject(data.resume) || typeof data.resume.text !== 'string') data.resume = null;
    else {
      data.resume.fileName = str(data.resume.fileName, 260);
      data.resume.text = str(data.resume.text, 100000);
      data.resume.loadedAt = num(data.resume.loadedAt, Date.now());
    }
  } else data.resume = null;

  for (const key of ['board', 'quests', 'deeds', 'zones', 'bounties', 'claims']) {
    if (data[key] !== undefined && !Array.isArray(data[key])) return { ok: false, error: `The save's ${key} list is damaged.` };
    data[key] = objArray(data[key]);
  }
  for (const d of data.deeds) {
    d.xp = Math.max(0, Math.round(num(d.xp, 0)));
    d.at = num(d.at, Date.now());
    d.type = str(d.type, 40);
    d.drop = str(d.drop, 40);
  }
  for (const q of data.quests) {
    if (!Array.isArray(q.history)) q.history = [];
    if (!Array.isArray(q.docs)) q.docs = [];
    q.rounds = Math.max(0, Math.round(num(q.rounds, 0)));
  }
  for (const z of data.zones) {
    if (!Array.isArray(z.modifiers)) z.modifiers = [];
    if (!isPlainObject(z.challenge)) z.challenge = { type: 'nodamage' };
  }

  // the economy: purse coins, scrap, blacksmith upgrades and the 1-4 hotbar: at most 5 of each item, in one slot
  // (2026-12-19; was 9 a slot. The engine's STACK_MAX, 58-economy.js, is the same; a second slot of an item is merged.)
  const sh = isPlainObject(data.stash) ? data.stash : {};
  const count = (v, max) => Math.min(max, Math.max(0, Math.floor(num(v, 0))));
  const bar = Array.isArray(sh.hotbar) ? sh.hotbar : [];
  const hotbar = [null, null, null, null];
  for (let i = 0; i < 4; i++) {
    const it = bar[i];
    if (!isPlainObject(it) || !ITEM_IDS.includes(it.id) || count(it.n, ITEM_STACK_MAX) <= 0) continue;
    const first = hotbar.find((x) => x && x.id === it.id);
    if (first) first.n = Math.min(ITEM_STACK_MAX, first.n + count(it.n, 999));
    else hotbar[i] = { id: it.id, n: count(it.n, ITEM_STACK_MAX) };
  }
  data.stash = {
    coins: count(sh.coins, 999999), scrap: count(sh.scrap, 999999), smith: count(sh.smith, 99),
    hotbar,
    looted: cleanLooted(sh.looted),
  };

  const st = isPlainObject(data.settings) ? data.settings : {};
  const def = defaultSettings();
  data.settings = {
    ...st,
    model: MODELS.includes(st.model) ? st.model : def.model,
    muted: typeof st.muted === 'boolean' ? st.muted : def.muted,
    musicVolume: Math.min(1, Math.max(0, num(st.musicVolume, def.musicVolume))),
    sfxVolume: Math.min(1, Math.max(0, num(st.sfxVolume, def.sfxVolume))),
    // the picture (the game's settings menu); a save from before the slider has crt, one of three looks
    tv: pct100(st.tv, { off: 0, light: 40, full: 100 }[st.crt] ?? def.tv), shake: pct100(st.shake, def.shake),
    flash: st.flash === 'soft' ? 'soft' : 'full', tips: st.tips !== false,
  };
  data.createdAt = num(data.createdAt, Date.now());
  data.updatedAt = num(data.updatedAt, data.createdAt);
  return { ok: true, data };
}

function levelFromXp(xp) {
  let l = 1, need = 100, base = 0;
  while (xp >= base + need) { base += need; l++; need = 100 * l; }
  return l;
}

function sleepSync(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/** Write a file atomically: temp file + fsync + rename over the target. */
function writeAtomic(file, text) {
  const tmp = `${file}.${process.pid}.${Math.random().toString(36).slice(2, 8)}.tmp`;
  const fd = fs.openSync(tmp, 'w');
  try {
    fs.writeSync(fd, text);
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  // Windows can briefly lock the target (antivirus, indexer): retry the rename.
  let lastErr;
  for (let i = 0; i < 6; i++) {
    try {
      fs.renameSync(tmp, file);
      return;
    } catch (e) {
      lastErr = e;
      if (!['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) break;
      sleepSync(40 * (i + 1));
    }
  }
  try { fs.unlinkSync(tmp); } catch { /* ignore */ }
  throw lastErr;
}

function createSaves(baseDir) {
  const savesDir = path.join(baseDir, 'saves');
  const backupDir = path.join(savesDir, 'backups');
  const backedUpThisSession = new Set();

  function ensureDirs() {
    fs.mkdirSync(backupDir, { recursive: true });
  }
  function checkSlot(slot) {
    if (!SLOTS.includes(slot)) throw new Error('Unknown save slot.');
  }
  function slotFile(slot) {
    checkSlot(slot);
    return path.join(savesDir, `slot${slot}.json`);
  }

  function listBackups(slot) {
    checkSlot(slot);
    ensureDirs();
    return fs.readdirSync(backupDir)
      .map((name) => {
        const m = BACKUP_RE.exec(name);
        if (!m || Number(m[1]) !== slot) return null;
        let size = 0;
        try { size = fs.statSync(path.join(backupDir, name)).size; } catch { /* ignore */ }
        return { name, at: Number(m[2]), size };
      })
      .filter(Boolean)
      .sort((a, b) => b.at - a.at);
  }

  function pruneBackups(slot) {
    const list = listBackups(slot);
    for (const b of list.slice(MAX_BACKUPS)) {
      try { fs.unlinkSync(path.join(backupDir, b.name)); } catch { /* ignore */ }
    }
  }

  /** Copy the current slot file into backups (if it exists). Returns the backup name or null. */
  function backupNow(slot) {
    const file = slotFile(slot);
    if (!fs.existsSync(file)) return null;
    ensureDirs();
    let at = Date.now();
    const existing = new Set(listBackups(slot).map((b) => b.at));
    while (existing.has(at)) at += 1;
    const name = `slot${slot}-${at}.json`;
    fs.copyFileSync(file, path.join(backupDir, name));
    backedUpThisSession.add(slot);
    pruneBackups(slot);
    return name;
  }

  function maybeBackup(slot, force) {
    const file = slotFile(slot);
    if (!fs.existsSync(file)) return null;
    const newest = listBackups(slot)[0];
    const due = force || !backedUpThisSession.has(slot) || !newest || Date.now() - newest.at >= BACKUP_EVERY_MS;
    if (!due) return null;
    try {
      JSON.parse(fs.readFileSync(file, 'utf8')); // never rotate a damaged file into the backups
    } catch {
      return null;
    }
    return backupNow(slot);
  }

  function readJson(file) {
    const stat = fs.statSync(file);
    if (stat.size > MAX_SAVE_BYTES) throw new Error('The save file is too large.');
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  }

  function summary(slot) {
    const file = slotFile(slot);
    if (!fs.existsSync(file)) return { slot, exists: false };
    try {
      const v = validateSave(readJson(file));
      if (!v.ok) return { slot, exists: true, corrupt: true, error: v.error };
      const d = v.data;
      const xp = d.deeds.reduce((a, x) => a + (x.xp || 0), 0);
      return {
        slot, exists: true, heroName: d.hero.name, cls: d.hero.cls, xp, level: levelFromXp(xp),
        quests: d.quests.length, zones: d.zones.length, updatedAt: d.updatedAt,
      };
    } catch (e) {
      return { slot, exists: true, corrupt: true, error: 'The save file is damaged.' };
    }
  }

  function listSlots() {
    ensureDirs();
    return SLOTS.map(summary);
  }

  /** Load a slot. If the main file is damaged, fall back to the newest good backup. */
  function load(slot) {
    const file = slotFile(slot);
    ensureDirs();
    if (!fs.existsSync(file)) return { data: null };
    let mainError;
    try {
      const v = validateSave(readJson(file));
      if (v.ok) return { data: v.data };
      mainError = v.error;
    } catch (e) {
      mainError = 'The save file is damaged.';
    }
    for (const b of listBackups(slot)) {
      try {
        const v = validateSave(readJson(path.join(backupDir, b.name)));
        if (v.ok) return { data: v.data, recoveredFrom: b.name, warning: mainError };
      } catch { /* try the next one */ }
    }
    const err = new Error(mainError || 'The save could not be loaded.');
    err.code = 'ESAVECORRUPT';
    throw err;
  }

  function save(slot, data, { forceBackup = false } = {}) {
    const v = validateSave(data);
    if (!v.ok) throw new Error(v.error);
    const out = v.data;
    out.updatedAt = Date.now();
    const text = JSON.stringify(out, null, 2);
    if (Buffer.byteLength(text) > MAX_SAVE_BYTES) throw new Error('The save is too large to write.');
    ensureDirs();
    const backup = maybeBackup(slot, forceBackup);
    writeAtomic(slotFile(slot), text);
    return { savedAt: out.updatedAt, backup, data: out };
  }

  function restoreBackup(slot, name) {
    checkSlot(slot);
    const m = typeof name === 'string' ? BACKUP_RE.exec(name) : null;
    if (!m || Number(m[1]) !== slot) throw new Error('Unknown backup.');
    const file = path.join(backupDir, name);
    if (!fs.existsSync(file)) throw new Error('That backup no longer exists.');
    const v = validateSave(readJson(file));
    if (!v.ok) throw new Error(v.error);
    // Keep the current state as a backup before replacing it.
    return save(slot, v.data, { forceBackup: true });
  }

  /** Parse + validate text from an imported file, then write it into the slot (backing up the old one). */
  function importText(slot, text) {
    checkSlot(slot);
    if (typeof text !== 'string' || Buffer.byteLength(text) > MAX_SAVE_BYTES) throw new Error('That file is too large to be a save.');
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error('That file is not a Job Quest save (it is not valid JSON).');
    }
    const v = validateSave(parsed);
    if (!v.ok) throw new Error(v.error);
    return save(slot, v.data, { forceBackup: true });
  }

  function exportText(slot) {
    const file = slotFile(slot);
    if (!fs.existsSync(file)) throw new Error('This slot has no save yet.');
    return fs.readFileSync(file, 'utf8');
  }

  return {
    savesDir, backupDir, listSlots, load, save, listBackups, restoreBackup, backupNow, importText, exportText, slotFile,
  };
}

module.exports = { createSaves, validateSave, writeAtomic, levelFromXp, CURRENT_VERSION, SLOTS, MAX_BACKUPS, BACKUP_EVERY_MS, MODELS, CLASSES };
