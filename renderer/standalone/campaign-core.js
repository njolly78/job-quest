/* Job Quest, the standalone campaign (STANDALONE-PLAN.md, built 2026-12-19): the pure part, with no DOM and no
 * engine, so scripts/test-campaign.js can check it with plain node.
 * The hero wakes up in unemployment hell and climbs up and out: 22 levels in a set order, each level's area set by
 * its height on the climb. Beating a level opens the next. Nothing here knows about real job applications. */
(function (root) {
  'use strict';

  // the levels drawn by hand, by level id (maps.js); the rest come from the engine's generator
  const MAPS = (typeof module !== 'undefined' && module.exports ? require('./maps.js') : root.JQMaps) || {};

  const SAVE_KEY = 'jobquest.standalone.v1';
  const SAVE_VERSION = 1;
  const CLASS_IDS = ['knight', 'ranger', 'rogue', 'wizard', 'monk'];

  // [milestone, interview round, area, company]. Milestones keep their job-search meaning inside the game:
  // applied = a run, response = the Ghosting Ghost hunt, interview = a boss keep, rejected = a forge, offer = the castle.
  const LEVEL_TABLE = [
    ['applied', 0, 'hell', 'Dead End Staffing'],
    ['applied', 0, 'hell', 'Cubicle Kingdom Inc.'],
    ['applied', 0, 'hell', 'Overtime Unlimited'],
    ['applied', 0, 'hell', 'Recruit-O-Matic'],
    ['response', 0, 'swamp', 'Read Receipt Ltd.'],
    ['applied', 0, 'swamp', 'Swampwater Solutions'],
    ['interview', 1, 'forest', 'Hold Music Corp.'],
    ['rejected', 0, 'forest', 'Second Chance Forgeworks'],
    ['applied', 0, 'forest', 'Synergy Grove'],
    ['applied', 0, 'desert', 'Dry Spell Partners'],
    ['response', 0, 'desert', 'Mirage Ventures'],
    ['interview', 2, 'desert', 'Panel & Panel LLP'],
    ['applied', 0, 'autumn', 'Legacy Ruins Group'],
    ['rejected', 0, 'autumn', 'Grit & Anvil Co.'],
    ['applied', 0, 'autumn', 'Old Guard Holdings'],
    ['interview', 3, 'snow', 'Whiteboard Peak Systems'],
    ['applied', 0, 'snow', 'Cold Outreach Inc.'],
    ['response', 0, 'snow', 'No Reply Alpine'],
    ['interview', 4, 'sky', 'Cloud Nine Capital'],
    ['applied', 0, 'sky', 'Skyline Talent'],
    ['interview', 5, 'sky', 'Final Round Partners'],
    ['offer', 0, 'sky', 'Golden Offer Co.'],
  ];
  const LEVELS = LEVEL_TABLE.map(([milestone, round, biome, company], i) => ({
    id: 'sa-' + String(i + 1).padStart(2, '0'), n: i + 1, milestone, round, biome, company,
    // the bottom of the climb counts up through the basements (the engine names the other levels)
    name: i < 4 ? 'Unemployment Hell, Basement ' + (4 - i) : '',
  }));

  /** Story cards: the opening, one for each new stretch of the climb (shown when its first level opens), the end. The game
   *  draws them as scenes in that stretch's land (JQGame.showStory); ring: a phone rings; castle: the Golden Castle behind. */
  const CHAPTERS = [
    { from: 1, title: 'UNEMPLOYMENT HELL', text: 'You wake up under a flickering fluorescent light, still in your office clothes. Your badge doesn\'t open anything anymore. Somewhere far above, someone is hiring. The only way is up.' },
    { from: 5, title: 'FIRST DAYLIGHT', text: 'You smell fresh air. The swamp is damp, but at least it\'s above ground. Something out here read your message and never replied.' },
    { from: 7, title: 'THE FOREST OF FIRST CALLS', text: 'Phones ring somewhere in the trees. One of them is for you. Please hold.', ring: true },
    { from: 10, title: 'THE DRY SPELL', text: 'Weeks without a word. The desert is full of opportunities that turn out to be mirages.' },
    { from: 13, title: 'THE FOOTHILLS', text: 'Ruins of companies that were once "like a family". The path starts to climb in earnest.' },
    { from: 16, title: 'THE COLD PEAKS', text: 'Up here they want you to solve problems on a whiteboard. In the snow. Without a marker.' },
    { from: 19, title: 'ABOVE THE CLOUDS', text: 'You can see the Golden Castle from here. So can everyone else in the final round.' },
    { from: 22, title: 'THE GOLDEN CASTLE', text: 'The gates are open. Inside, someone is holding a pen and an offer letter with your name on it.', castle: true },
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

  const chapterIndexFor = (n) => { let k = 0; CHAPTERS.forEach((c, i) => { if (n >= c.from) k = i; }); return k; };

  // ------------------------------------------------------------------ gear (STANDALONE-PLAN.md, "RPG growth")
  // Gear went live once all five classes had their sets (user decision 2026-12-19: "turn on"). Set this false to
  // hide it again; a page opened with ?gear still shows it then, for testing.
  const GEAR_LIVE = true;
  const GEAR_PATHS = ['sturdy', 'swift', 'signature'];
  const GEAR_SLOTS = 5;
  const GEAR_REFIT_COST = 40;
  const BOSS_LEVEL_IDS = LEVELS.filter((L) => L.milestone === 'interview').map((L) => L.id); // one gear slot each
  const AMULET_LEVEL_ID = LEVELS.filter((L) => L.milestone === 'rejected')[1].id; // the second forge: the Rejection Amulet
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

  // ------------------------------------------------------------------ saves
  function newSave(hero) {
    const now = Date.now();
    return {
      v: SAVE_VERSION, createdAt: now, updatedAt: now,
      hero: { name: cleanName(hero && hero.name), cls: CLASS_IDS.includes(hero && hero.cls) ? hero.cls : 'knight' },
      xp: 0, relics: [], cleared: {}, stash: null, gear: emptyGear(),
      settings: { muted: false, musicVolume: 0.5, sfxVolume: 0.7, tv: 40, shake: 100, flash: 'full', tips: true },
      seen: { chapters: [0], ending: false, wake: false, picked: false }, // (wake, picked: Level 1's opening, 77-scene.js)
    };
  }

  function cleanName(s) { const t = String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, '').trim().slice(0, 16); return t || 'Hero'; }
  const num = (x, lo, hi, d) => { const v = Number(x); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };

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
    const c = raw.cleared && typeof raw.cleared === 'object' ? raw.cleared : {};
    for (const L of LEVELS) {
      const e = c[L.id];
      if (!e || typeof e !== 'object') break;
      s.cleared[L.id] = {
        at: num(e.at, 0, 8.64e15, 0),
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
      chapters: [...new Set((Array.isArray(seen.chapters) ? seen.chapters : []).filter((k) => Number.isInteger(k) && k >= 0 && k < CHAPTERS.length).concat([0]))].sort((a, b) => a - b),
      ending: seen.ending === true && !!s.cleared[LEVELS[LEVELS.length - 1].id],
      // (a save from before the opening was made picked its class on the first page; it is past all this once it beat level 1)
      wake: seen.wake === true || !!s.cleared[LEVELS[0].id], picked: seen.picked === true || !!s.cleared[LEVELS[0].id],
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
    const zones = [], plans = []; // (plans: what the generator set, so drawing one level never reshuffles the ones after it)
    for (let i = 0; i < unlockedCount(s); i++) {
      const L = LEVELS[i], c = s.cleared[L.id];
      const plan = planZone({ milestone: L.milestone, round: L.round || 1, company: L.company, seq: i, biome: L.biome, prevZones: plans.map((z) => ({ seq: z.seq, biome: z.biome, modifiers: z.modifiers, challenge: z.challenge })) });
      plans.push({ seq: i, biome: plan.biome, modifiers: plan.modifiers || [], challenge: plan.challenge || { type: 'nodamage' } });
      const map = MAPS[L.id], best = sameMap(L, c) ? c : null;
      zones.push({
        id: L.id, seq: i, questId: 'campaign', company: L.company, milestone: L.milestone, round: L.round,
        seed: plan.seed >>> 0, biome: plan.biome, map, modifiers: map ? map.mods || [] : plan.modifiers || [], challenge: (map && map.challenge) || plan.challenge || { type: 'nodamage' },
        boss: plan.boss || null, name: L.name || plan.name || '', title: L.name || undefined,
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
      bestTimeSum: Math.round(done.reduce((a, L) => a + (s.cleared[L.id].bestTime || 0), 0)),
      relics: new Set(s.relics).size,
    };
  }

  const API = {
    MAPS, SAVE_KEY, SAVE_VERSION, CLASS_IDS, LEVELS, CHAPTERS, ENDING, GAME_TEXT, GAME_TEXT_DONE,
    newSave, cleanSave, cleanName, clearedCount, unlockedCount, isComplete, zonesFor, firstClearXp, recordClear,
    pendingCard, chapterIndexFor, stats,
    GEAR_LIVE, GEAR_PATHS, GEAR_REFIT_COST, BOSS_LEVEL_IDS, AMULET_LEVEL_ID, gearTier, hasAmulet, levelHearts, cleanGear, gearFor,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.JQCampaign = API;
})(typeof window !== 'undefined' ? window : this);
