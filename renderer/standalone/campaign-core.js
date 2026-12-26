/* Job Quest, the standalone campaign (STANDALONE-PLAN.md, built 2026-12-19): the pure part, with no DOM and no
 * engine, so scripts/test-campaign.js can check it with plain node.
 * The hero wakes up in unemployment hell and climbs up and out: 13 levels in a set order, each level's area set by
 * its height on the climb. Beating a level opens the next. Nothing here knows about real job applications. */
(function (root) {
  'use strict';

  // the levels drawn by hand, by level id (maps.js); the rest come from the engine's generator
  const MAPS = (typeof module !== 'undefined' && module.exports ? require('./maps.js') : root.JQMaps) || {};

  const SAVE_KEY = 'jobquest.standalone.v1';
  const SAVE_VERSION = 1;
  const CLASS_IDS = ['knight', 'ranger', 'rogue', 'wizard', 'monk'];

  // [id, milestone, interview round, area, company]. An id stays with its level (saves are kept by it), so they skip: 3 and 4,
  // two made-up floors of hell, came out on 2026-12-24, when the ghost's level became the flooded mailroom. Milestones keep their job-search meaning inside the game:
  // applied = a run, response = the Ghosting Ghost hunt, interview = a boss keep, rejected = a forge, offer = the castle.
  // Thirteen since 2026-12-26 (GAME-PLAN.md, "The whole game, stage by stage"): seven of the generator's levels came out, and the
  // ids that stayed are not in order any more (8 is sa-18, 9 is sa-16).
  const LEVEL_TABLE = [
    ['sa-01', 'applied', 0, 'hell', 'Dead End Staffing'],
    ['sa-02', 'applied', 0, 'hell', 'Cubicle Kingdom Inc.'],
    ['sa-05', 'response', 0, 'hell', 'Read Receipt Ltd.'],
    ['sa-07', 'interview', 1, 'hell', 'Hold Music Corp.'],
    ['sa-09', 'applied', 0, 'forest', 'Synergy Grove'],
    ['sa-12', 'interview', 2, 'desert', 'Panel & Panel LLP'],
    ['sa-13', 'rejected', 0, 'autumn', 'Legacy Ruins Group'],
    ['sa-18', 'applied', 0, 'snow', 'No Reply Alpine'],
    ['sa-16', 'interview', 3, 'snow', 'Whiteboard Peak Systems'],
    ['sa-20', 'applied', 0, 'sky', 'Skyline Talent'],
    ['sa-19', 'interview', 4, 'sky', 'Cloud Nine Capital'],
    ['sa-21', 'interview', 5, 'sky', 'Final Round Partners'],
    ['sa-22', 'offer', 0, 'sky', 'Golden Offer Co.'],
  ];
  /** Every level the generator ever planned, in the order it planned them. It looks back at the ones before, so without the ones
   *  that came out every level still made by it would be made anew. */
  const OLD_TABLE = [
    ['sa-01', 'applied', 0, 'hell', 'Dead End Staffing'],
    ['sa-02', 'applied', 0, 'hell', 'Cubicle Kingdom Inc.'],
    ['sa-05', 'response', 0, 'hell', 'Read Receipt Ltd.'],
    ['sa-06', 'applied', 0, 'swamp', 'Swampwater Solutions'],
    ['sa-07', 'interview', 1, 'forest', 'Hold Music Corp.'],
    ['sa-08', 'rejected', 0, 'forest', 'Second Chance Forgeworks'],
    ['sa-09', 'applied', 0, 'forest', 'Synergy Grove'],
    ['sa-10', 'applied', 0, 'desert', 'Dry Spell Partners'],
    ['sa-11', 'response', 0, 'desert', 'Mirage Ventures'],
    ['sa-12', 'interview', 2, 'desert', 'Panel & Panel LLP'],
    ['sa-13', 'applied', 0, 'autumn', 'Legacy Ruins Group'],
    ['sa-14', 'rejected', 0, 'autumn', 'Grit & Anvil Co.'],
    ['sa-15', 'applied', 0, 'autumn', 'Old Guard Holdings'],
    ['sa-16', 'interview', 3, 'snow', 'Whiteboard Peak Systems'],
    ['sa-17', 'applied', 0, 'snow', 'Cold Outreach Inc.'],
    ['sa-18', 'response', 0, 'snow', 'No Reply Alpine'],
    ['sa-19', 'interview', 4, 'sky', 'Cloud Nine Capital'],
    ['sa-20', 'applied', 0, 'sky', 'Skyline Talent'],
    ['sa-21', 'interview', 5, 'sky', 'Final Round Partners'],
    ['sa-22', 'offer', 0, 'sky', 'Golden Offer Co.'],
  ];
  const BASEMENTS = 4;
  const LEVELS = LEVEL_TABLE.map(([id, milestone, round, biome, company], i) => ({
    id, n: i + 1, milestone, round, biome, company,
    // the bottom of the climb counts up through the basements (the engine names the other levels)
    name: i < BASEMENTS ? 'Unemployment Hell, Basement ' + (4 - i) : { 'sa-09': 'The Recruiter', 'sa-12': 'The Panel', 'sa-13': 'The Reorganization', 'sa-18': 'The Hiring Freeze' }[id] || '',
  }));
  const PLANNED = OLD_TABLE.concat([['sa-03', 'applied', 0, 'hell', 'Overtime Unlimited'], ['sa-04', 'applied', 0, 'hell', 'Recruit-O-Matic']])
    .map(([id, milestone, round, biome, company]) => ({ id, milestone, round, biome, company })).sort((a, b) => (a.id < b.id ? -1 : 1));

  /** Story cards: the opening, one for each new stretch of the climb (shown when its first level opens), the end. The game
   *  draws them as scenes in that stretch's land (JQGame.showStory); ring: a phone rings; castle: the Golden Castle behind. */
  const CHAPTERS = [
    { from: 1, title: 'UNEMPLOYMENT HELL', text: 'You wake up under a flickering fluorescent light, still in your office clothes. Your badge doesn\'t open anything anymore. Somewhere far above, someone is hiring. The only way is up.' },
    { from: 5, title: 'THE LOBBY PLANTS', text: 'Daylight, at last. Nobody has watered the plants behind the front desk, or cut them, for years. Somewhere in there, someone sounds very pleased to hear from you.' },
    { from: 6, title: 'THE DRY SPELL', text: 'Weeks without a word. The desert is full of opportunities that turn out to be mirages.' },
    { from: 7, title: 'THE FOOTHILLS', text: 'Ruins of companies that were once "like a family". The path starts to climb in earnest.' },
    { from: 8, title: 'THE COLD PEAKS', text: 'Up here they want you to solve problems on a whiteboard. In the snow. Without a marker.' },
    { from: 10, title: 'ABOVE THE CLOUDS', text: 'You can see the Golden Castle from here. So can everyone else in the final round.' },
    { from: 13, title: 'THE GOLDEN CASTLE', text: 'The gates are open. Inside, someone is holding a pen and an offer letter with your name on it.', castle: true },
  ];
  const ENDING = { title: 'JOB QUEST COMPLETE', text: 'You signed. Unemployment hell is a long way down now, and the hero who woke up there would hardly recognise you.' };

  /** The texts the engine shows instead of the job tool's (mount's `text` option). */
  const GAME_TEXT = {
    subtitle: 'CLIMB OUT OF UNEMPLOYMENT HELL',
    gateMessage: 'The gate is locked. Beat the last level to open the path.',
    gateLine: 'Beat the last level to open the path.',
    gateHint: 'Every level you beat adds the next one to this map.',
    gateAction: '',
  };
  const GAME_TEXT_DONE = {
    gateMessage: 'You made it out. The climb is complete.',
    gateLine: 'You made it out. The climb is complete.',
    gateHint: 'Replay any level, or start a new game from the menu.',
  };

  /** The memo at the end of each level (user's idea; GAME-PLAN.md, "The memo at the end of a level"), in the engine's
   *  75-results.js: [week, applications sent, replies, text, more]. Printed and correct at first, all but the same few lines; then
   *  a slip of the keys (~typed~, then struck out); then shorter; then by hand; the last one is signed with a name. Nobody in the
   *  game remarks on it. Two lines at most: 120 letters. */
  const MEMO = (place) => 'Our records show that you have left ' + place + '. Your effort has been noted and filed. Thank you for your patience.';
  const MEMOS = [
    [1, 0, 0, MEMO('Basement 4')],
    [2, 38, 0, MEMO('Basement 3')],
    [5, 91, 1, MEMO('Basement 2')],
    [9, 140, 3, MEMO('Basement 1')],
    [15, 188, 6, 'Our records show you have left the ~forset~ forest. Your effort has been noted and filed. Thank you for your patience.'],
    [23, 246, 9, 'You have left the panel. Your effort has been ~noticed~ noted and filed. Sorry about the wait.', { ps: 'If anyone has seen a red stapler.' }],
    [26, 271, 9, 'You have left the ruins. Noted and filed. ~Well~ ~done.~ Thank you for your patience.', { ps: 'Still looking for the stapler.' }],
    [33, 352, 11, 'You got past the ice. Noted and filed. Not many do.'],
    [36, 366, 12, 'Noted and filed. He has not read any of these.'],
    [41, 381, 14, 'You are nearly at the top. I keep your file out now.', { hand: true }],
    [44, 402, 14, 'It is quiet up here. You will see.', { hand: true }],
    [46, 404, 15, 'One more door. You do not have to open it.', { hand: true }],
    [47, 405, 16, 'Thank you for your patience. This time I mean it.', { hand: true, sign: 'Alan Ingram' }],
  ].map(([week, sent, back, text, more]) => Object.assign({ week, sent, back, text }, more));

  const chapterIndexFor = (n) => { let k = 0; CHAPTERS.forEach((c, i) => { if (n >= c.from) k = i; }); return k; };

  // ------------------------------------------------------------------ gear (STANDALONE-PLAN.md, "RPG growth")
  // Gear went live once all five classes had their sets (user decision 2026-12-19: "turn on"). Set this false to
  // hide it again; a page opened with ?gear still shows it then, for testing.
  const GEAR_LIVE = true;
  const GEAR_PATHS = ['sturdy', 'swift', 'signature'];
  const GEAR_SLOTS = 5;
  const GEAR_REFIT_COST = 40;
  const BOSS_LEVEL_IDS = LEVELS.filter((L) => L.milestone === 'interview').map((L) => L.id); // one gear slot each
  const AMULET_LEVEL_ID = LEVELS.find((L) => L.milestone === 'rejected').id; // the forge: the Rejection Amulet
  /** Gear slots earned: one for each boss beaten. */
  const gearTier = (s) => BOSS_LEVEL_IDS.filter((id) => s.cleared[id]).length;
  const hasAmulet = (s) => !!s.cleared[AMULET_LEVEL_ID];
  /** +1 heart at hero levels 3, 5 and 7. */
  const levelHearts = (heroLevel) => (heroLevel >= 3 ? 1 : 0) + (heroLevel >= 5 ? 1 : 0) + (heroLevel >= 7 ? 1 : 0);
  const emptyGear = () => Object.fromEntries(CLASS_IDS.map((c) => [c, Array(GEAR_SLOTS).fill(null)]));
  /** Each class's choice for each slot ('sturdy', 'swift', 'signature' or null); anything else is dropped. */
  function cleanGear(raw) {
    const g = emptyGear();
    if (!raw || typeof raw !== 'object') return g;
    for (const c of CLASS_IDS) {
      const a = Array.isArray(raw[c]) ? raw[c] : [];
      for (let i = 0; i < GEAR_SLOTS; i++) g[c][i] = GEAR_PATHS.includes(a[i]) ? a[i] : null;
    }
    return g;
  }
  /** What JQGame.setGear takes for this save. */
  const gearFor = (s) => ({ byClass: s.gear, tier: gearTier(s), amulet: hasAmulet(s), refitCost: GEAR_REFIT_COST });

  // ------------------------------------------------------------------ the thermos and the vending machines (the engine's
  // 58-snacks.js; user, 2026-12-23: "there are 3 sections", each upgrade one more drink and one more heart a drink)
  const FLASK_AFTER = ['sa-05', 'sa-16']; // out of the basements; and the third boss, before the last climb
  const SNACK_AFTER = { doughnut: null, coffee: null, jerky: LEVELS[3].id, energy: LEVELS[5].id }; // (the levels before the first two rest stops)
  const flaskTier = (s) => 1 + FLASK_AFTER.filter((id) => s.cleared[id]).length;
  /** What JQGame.setKit takes for this save. */
  const kitFor = (s) => ({ flask: flaskTier(s), snacks: Object.keys(SNACK_AFTER).filter((id) => !SNACK_AFTER[id] || s.cleared[SNACK_AFTER[id]]) });

  // ------------------------------------------------------------------ saves
  function newSave(hero) {
    const now = Date.now();
    return {
      v: SAVE_VERSION, list: LEVELS.length, createdAt: now, updatedAt: now,
      hero: { name: cleanName(hero && hero.name), cls: CLASS_IDS.includes(hero && hero.cls) ? hero.cls : 'knight' },
      xp: 0, relics: [], cleared: {}, stash: null, gear: emptyGear(),
      settings: { muted: false, musicVolume: 0.5, sfxVolume: 0.7, tv: 40, shake: 100, flash: 'full', tips: true },
      seen: { chapters: [0], ending: false, wake: false, picked: false, flask: 1 }, // (flask: the thermos the player has been told about)
      // (wake, picked: Level 1's opening, 77-scene.js)
    };
  }

  const NAME_MAX = 16; // letters in a hero's name (80-api.js heroName holds to the same)
  function cleanName(s) { return Array.from((typeof s === 'string' ? s : '').replace(/(?!\s)\p{C}/gu, '').replace(/\s+/g, ' ').trim()).slice(0, NAME_MAX).join('').trim() || 'Hero'; }
  const num = (x, lo, hi, d) => { const v = Number(x); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };

  /** What a game saved on the longer list (22 levels, then 20) has beaten on this one: every level up to the last one of them it beat.
   *  Null for a game saved on this list. */
  function carryOver(raw, c) {
    if (raw.list === LEVELS.length) return null;
    const out = {}; let top = -1;
    for (const [id] of OLD_TABLE) { if (!c[id] || typeof c[id] !== 'object') break; top = Math.max(top, LEVELS.findIndex((L) => L.id === id)); }
    LEVELS.slice(0, top + 1).forEach((L) => { out[L.id] = c[L.id] || { at: 1 }; });
    return out;
  }

  /** A save as read from the browser or an imported file, checked and trimmed; null if it isn't one. */
  function cleanSave(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    if (raw.v !== SAVE_VERSION || !raw.hero || typeof raw.hero !== 'object') return null;
    const s = newSave(raw.hero);
    s.createdAt = num(raw.createdAt, 0, 8.64e15, s.createdAt);
    s.updatedAt = num(raw.updatedAt, 0, 8.64e15, s.updatedAt);
    s.xp = Math.round(num(raw.xp, 0, 1e7, 0));
    s.relics = (Array.isArray(raw.relics) ? raw.relics : []).filter((r) => typeof r === 'string' && /^[a-z]{2,20}$/.test(r)).slice(0, 500);
    // cleared levels count only in order from level 1: a level can't be beaten before the one in front of it opens
    const c0 = raw.cleared && typeof raw.cleared === 'object' ? raw.cleared : {}, carried = carryOver(raw, c0), c = carried || c0;
    for (const L of LEVELS) {
      const e = c[L.id];
      if (!e || typeof e !== 'object') break;
      s.cleared[L.id] = {
        at: num(e.at, 0, 8.64e15, 0),
        // (kept, but shown nowhere: nothing in the game praises a quick clear)
        bestTime: e.bestTime == null ? null : Math.round(num(e.bestTime, 0.1, 86400, 0) * 10) / 10 || null,
        bestCoins: Math.round(num(e.bestCoins, 0, 9999, 0)),
        coinsTotal: Math.round(num(e.coinsTotal, 0, 9999, 0)),
        challengeMet: e.challengeMet === true,
        map: Math.round(num(e.map, 0, 9999, 0)),
      };
    }
    if (raw.stash && typeof raw.stash === 'object' && !Array.isArray(raw.stash)) s.stash = raw.stash; // the engine's setStash cleans it
    s.gear = cleanGear(raw.gear); // an older save has none: its earned slots are chosen on the map, free
    const st = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
    s.settings = { muted: st.muted === true, musicVolume: num(st.musicVolume, 0, 1, 0.5), sfxVolume: num(st.sfxVolume, 0, 1, 0.7),
      // (the picture: 76-settings.js; a save from before the slider has crt, one of three looks)
      tv: Math.round(num(st.tv, 0, 100, { off: 0, light: 40, full: 100 }[st.crt] ?? 40)), shake: Math.round(num(st.shake, 0, 100, 100)), flash: st.flash === 'soft' ? 'soft' : 'full', tips: st.tips !== false };
    const seen = raw.seen && typeof raw.seen === 'object' ? raw.seen : {};
    s.seen = {
      chapters: [...new Set((carried ? CHAPTERS.map((ch, k) => k).filter((k) => CHAPTERS[k].from <= clearedCount(s)) : Array.isArray(seen.chapters) ? seen.chapters : []).filter((k) => Number.isInteger(k) && k >= 0 && k < CHAPTERS.length).concat([0]))].sort((a, b) => a - b),
      ending: seen.ending === true && !!s.cleared[LEVELS[LEVELS.length - 1].id],
      // (a save from before the opening was made picked its class on the first page; it is past all this once it beat level 1)
      wake: seen.wake === true || !!s.cleared[LEVELS[0].id], picked: seen.picked === true || !!s.cleared[LEVELS[0].id],
      flask: Math.round(num(seen.flask, 1, 3, 1)),
    };
    return s;
  }

  // ------------------------------------------------------------------ progress
  const clearedCount = (s) => LEVELS.filter((L) => s.cleared[L.id]).length;
  /** How many levels are on the map: every beaten level and the next one. */
  const unlockedCount = (s) => Math.min(LEVELS.length, clearedCount(s) + 1);
  const isComplete = (s) => clearedCount(s) === LEVELS.length;

  /** Was this record set on the level as it is now? A redrawn level (its map's `v`) keeps its medal and star, but the
   *  best time and coins belonged to another level, so they start over. */
  const mapVersion = (L) => (MAPS[L.id] ? MAPS[L.id].v || 1 : 0);
  const sameMap = (L, c) => !!c && (c.map || 0) === mapVersion(L);

  /** The zones for JQGame.setWorld. `planZone` is JQGame.planZone: same input, same level, for every player. */
  function zonesFor(s, planZone) {
    const zones = [], plans = [], planOf = {}; // (plans: what the generator set, so drawing one level never reshuffles the ones after it)
    for (const L of PLANNED) {
      const old = Number(L.id.slice(3)) - 1, plan = planOf[L.id] = planZone({ milestone: L.milestone, round: L.round || 1, company: L.company, seq: old, biome: L.biome, prevZones: plans.map((z) => ({ seq: z.seq, biome: z.biome, modifiers: z.modifiers, challenge: z.challenge })) });
      plans.push({ seq: old, biome: plan.biome, modifiers: plan.modifiers || [], challenge: plan.challenge });
    }
    for (const L of LEVELS.slice(0, unlockedCount(s))) {
      const i = L.n - 1, c = s.cleared[L.id], plan = planOf[L.id], map = MAPS[L.id], best = sameMap(L, c) ? c : null;
      zones.push({
        id: L.id, seq: i, questId: 'campaign', company: L.company, milestone: L.milestone, round: L.round,
        seed: plan.seed >>> 0, biome: map ? L.biome : plan.biome, map, modifiers: map ? map.mods || [] : plan.modifiers || [], challenge: (map && map.challenge) || plan.challenge,
        boss: plan.boss || null, name: L.name || plan.name || '', title: L.name || undefined,
        memo: MEMOS[i],
        stairs: L.n === BASEMENTS ? 'EXIT' : undefined, // (over the last basement's stairs: 77-scene.js)
        intro: i === 0 && !(s.seen.wake && s.seen.picked) ? { scene: !s.seen.wake, pick: !s.seen.picked } : undefined,
        cleared: !!c, firstClearAt: c ? c.at : null, bestTime: best ? best.bestTime : null,
        bestCoins: best ? best.bestCoins : 0, coinsTotal: best ? best.coinsTotal : undefined, challengeMet: !!(c && c.challengeMet),
      });
    }
    return zones;
  }

  /** XP for a first clear, as the job tool gives it: 20, coins (up to 50), a boss 40, a met challenge 25. */
  function firstClearXp(L, evt) {
    const boss = L.milestone === 'interview';
    const coins = Math.min(50, Math.max(0, Math.round(Number(evt.coins) || 0)));
    const breakdown = [{ label: 'Level clear', xp: 20 }];
    if (coins > 0) breakdown.push({ label: 'Coins', xp: coins });
    if (boss) breakdown.push({ label: 'Boss defeated', xp: 40 });
    if (evt.challengeMet) breakdown.push({ label: 'Challenge met', xp: 25 });
    return { xp: breakdown.reduce((a, b) => a + b.xp, 0), breakdown, boss };
  }

  /** Record a level's result. Returns { firstClear, level } or null for an unknown or locked level. */
  function recordClear(s, zoneId, evt) {
    const idx = LEVELS.findIndex((L) => L.id === zoneId);
    if (idx < 0 || idx >= unlockedCount(s)) return null;
    const L = LEVELS[idx];
    const old = s.cleared[L.id], best = sameMap(L, old) ? old : null;
    const t = Number(evt.time);
    const time = Number.isFinite(t) && t > 0 ? Math.round(t * 10) / 10 : null;
    const coins = Math.max(0, Math.round(Number(evt.coins) || 0));
    s.cleared[L.id] = {
      at: old ? old.at : Date.now(),
      bestTime: best && best.bestTime && time ? Math.min(best.bestTime, time) : (best && best.bestTime) || time,
      bestCoins: Math.max(best ? best.bestCoins : 0, coins),
      coinsTotal: Math.round(Number(evt.coinsTotal) || 0) || (best ? best.coinsTotal : 0),
      map: mapVersion(L),
      challengeMet: !!(old && old.challengeMet) || !!evt.challengeMet,
    };
    if (idx === 0) s.seen.wake = s.seen.picked = true; // (past the opening for good)
    return { firstClear: !old, level: L };
  }

  /** Which story card should show now, if any: { kind: 'chapter', index } or { kind: 'ending' }. */
  function pendingCard(s) {
    if (isComplete(s)) return s.seen.ending ? null : { kind: 'ending' }; // after the end, no chapter cards
    const k = chapterIndexFor(unlockedCount(s));
    if (!s.seen.chapters.includes(k)) return { kind: 'chapter', index: k };
    return null;
  }

  function stats(s) {
    const done = LEVELS.filter((L) => s.cleared[L.id]);
    return {
      cleared: done.length, total: LEVELS.length,
      stars: done.filter((L) => s.cleared[L.id].challengeMet).length,
      relics: new Set(s.relics).size,
    };
  }

  const API = {
    MAPS, SAVE_KEY, SAVE_VERSION, CLASS_IDS, LEVELS, MEMOS, CHAPTERS, ENDING, GAME_TEXT, GAME_TEXT_DONE,
    newSave, cleanSave, cleanName, NAME_MAX, clearedCount, unlockedCount, isComplete, zonesFor, firstClearXp, recordClear,
    pendingCard, chapterIndexFor, stats,
    GEAR_LIVE, GEAR_PATHS, GEAR_REFIT_COST, BOSS_LEVEL_IDS, AMULET_LEVEL_ID, FLASK_AFTER, flaskTier, kitFor, gearTier, hasAmulet, levelHearts, cleanGear, gearFor,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JQCampaign = API;
})(typeof window !== 'undefined' ? window : this);
