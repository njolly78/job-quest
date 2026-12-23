/* Job Quest app core: constants and pure game-progress logic (no DOM).
 * Carried over from the old web tracker: deeds/XP, levels + titles, relics + roll(), streaks, bounties.
 * Everything is wrapped in an IIFE so nothing collides with the engine's globals. */
(function () {
  'use strict';

  const C = {};
  C.SAVE_VERSION = 1;

  // ------------------------------------------------------------------ classes
  C.CLASS_ORDER = ['knight', 'ranger', 'rogue', 'wizard', 'monk'];
  C.CLASSES = {
    knight: {
      name: 'Knight', color: '#c9d1d6', accent: '#ff5a36', hearts: 6, speed: 2, power: 5, range: 2,
      blurb: 'Slow and sturdy. Hits hard, raises a shield and shrugs off knockback.',
      attack: '3-swing combo, hit or miss: a wide slash (2 damage), a quick flat sweep (1) and an overhead chop (3). Hold attack and let go for a lunging stab: the knight drives forward with the sword straight out, 3 damage, a heavy shove (you stand still to charge it; a charge held 2 s goes off by itself)', special: 'Hold to raise a shield: blocks hits from the front, move at half speed; each block uses one of 3 guard pips, which refill 1 s after the last block; losing all 3 breaks the guard. Attack with the shield up for a shield charge: a short rush that shoves enemies aside', passive: 'Knockback resistant',
    },
    ranger: {
      name: 'Ranger', color: '#5fae5a', accent: '#c58b3c', hearts: 4, speed: 4, power: 2, range: 5,
      blurb: 'Fast and precise. Flips out of danger and clears the path from far away.',
      attack: 'Arrow, long range, 1 damage. Arrows stick in what they hit; the third to land in the same enemy bursts the other two, 1 more damage each. Hold attack and let go for a stagger arrow: faster, 2 damage, it flies through foes and stuns each a moment, and knocks a shield aside. Let go right as it flashes ready (while the arrow glints) for a perfect shot: 3 damage, twice the stun. A stagger arrow sticks like any arrow, and a perfect one landing as the third bursts the others bigger, at double damage', special: 'Flip volley: flip the way you hold (backward if you hold nothing), on the ground or in mid-air, out of harm\'s way and fire three arrows at the nearest foe ahead (short cooldown)', passive: 'None',
    },
    rogue: {
      name: 'Rogue', color: '#8a6fd1', accent: '#2a2a3a', hearts: 4, speed: 5, power: 2, range: 2,
      blurb: 'The fastest hero. Flips over trouble with a shadow double jump.',
      attack: 'Quick dagger swing, 1 damage (2 from behind: a backstab, once a second or so on each enemy; your dagger glints when one is ready). A hit shoves the enemy back and lets you slip past it for a moment. Hold attack and let go to throw a dagger through every enemy in its path; hold Up too to throw it up, at foes overhead', special: 'Dash through enemies: untouchable, it hits each foe you pass and leaves you behind it, turned to face it while it still looks the other way: attack right away to backstab (short cooldown)', passive: 'Shadow flip: the double jump dodges damage',
    },
    wizard: {
      name: 'Wizard', color: '#4c7fe0', accent: '#f2c230', hearts: 4, speed: 3, power: 4, range: 4,
      blurb: 'Frost, lightning and one big fireball. Blinks through danger, glides over gaps.',
      attack: 'Three spells in a row: a frost shard chills the enemy (1 damage, it slows), an ice lance freezes a chilled one solid (2 damage; it\'s held still a moment, and a boss gets a frost mark instead), then lightning strikes from the sky on the enemy your frost hit (2 damage where it lands, it stuns) and chains to enemies nearby (1 each). Lightning shatters a frozen enemy for 4. Up + attack sends lightning up at foes overhead; down + attack in the air drops an ice lance. Hold attack and let go for a great fireball: bigger, faster, 3 damage, a wider burst, and it leaves fire on the ground that burns past a shield', special: 'Blink: teleport about 3.5 tiles forward, dodging damage as you go', passive: 'Glide: hold jump while falling',
    },
    monk: {
      name: 'Monk', color: '#e08a3a', accent: '#7a3b1a', hearts: 5, speed: 4, power: 3, range: 1,
      blurb: 'Quick fists and an untouchable dash kick.',
      attack: '3-hit punch combo that only builds while every punch lands (the uppercut finisher does 3). Hold attack until you glow gold to take a counter stance: the next hit does no damage and you strike back with a counter-palm (3 damage, a stun), or hold up for a rising uppercut that launches the attacker. Let go unhit for a plain palm, or the uppercut with up held. Up + attack: the dragon palm launches a foe up with you; attack again in the air for jab, jab, axe kick', special: 'Dash kick: invulnerable while dashing and a moment after, and it hurts enemies. It cuts into your own punches', passive: 'None',
    },
  };

  // ------------------------------------------------------------------ deeds (XP table)
  // drop = chance of a relic; min = minimum rarity; forged = always a forged relic.
  C.DEEDS = {
    apply: { label: 'Sent an application', xp: 20, drop: 0.45 },
    response: { label: 'Heard back', xp: 40, drop: 0.7 },
    interview: { label: 'Landed an interview', xp: 80, drop: 1, min: 'rare' },
    offer: { label: 'Won an offer', xp: 300, drop: 1, min: 'legendary' },
    rejected: { label: 'Took a rejection and kept going', xp: 25, drop: 1, forged: true },
    network: { label: 'Reached out to someone', short: 'Reached out', xp: 15, drop: 0.35, quick: true },
    followup: { label: 'Sent a follow-up', short: 'Followed up', xp: 5, drop: 0.2, quick: true },
    prep: { label: 'Practised for an interview', short: 'Interview prep', xp: 15, drop: 0.3, quick: true },
    tailor: { label: 'Tailored a resume or cover letter', short: 'Tailored a resume', xp: 10, drop: 0.3, quick: true },
    clear: { label: 'Cleared a level', xp: 20, drop: 0.6 },
    challenge: { label: 'Met a level challenge', xp: 25, drop: 1 },
  };
  C.QUICK_DEEDS = ['network', 'followup', 'prep', 'tailor'];
  C.MILESTONE_DEED = { applied: 'apply', response: 'response', interview: 'interview', offer: 'offer', rejected: 'rejected' };

  // ------------------------------------------------------------------ relics (from the old tracker)
  C.RAR = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
  C.RARITY_ORDER = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'forged'];
  C.ITEMS = [
    { id: 'coin', n: 'Copper coin of courage', r: 'common', i: 'coin', f: 'Spent on the first step. Always worth it.' },
    { id: 'quill', n: 'Quill of first drafts', r: 'common', i: 'feather', f: 'Writes badly so you can edit well.' },
    { id: 'map', n: 'Map fragment', r: 'common', i: 'scroll', f: 'One piece of the road. More are out there.' },
    { id: 'lantern', n: "Traveller's lantern", r: 'common', i: 'lantern', f: 'Lights just enough path for today.' },
    { id: 'ikey', n: 'Iron key', r: 'common', i: 'key', f: 'Opens a door nobody else bothered to try.' },
    { id: 'nerve', n: 'Elixir of nerve', r: 'uncommon', i: 'potion', f: 'Drink before hitting send.' },
    { id: 'compass', n: 'Wayfinder compass', r: 'uncommon', i: 'compass', f: 'Points toward work worth doing.' },
    { id: 'signet', n: 'Silver signet', r: 'uncommon', i: 'ring', f: 'Seals a message that gets read.' },
    { id: 'referral', n: 'Scroll of referral', r: 'uncommon', i: 'scroll', f: 'Someone vouched for you. That matters.' },
    { id: 'sapphire', n: 'Sapphire of poise', r: 'rare', i: 'gem', f: 'Stays calm when the hard question comes.' },
    { id: 'owl', n: 'Owl feather of insight', r: 'rare', i: 'feather', f: 'You asked the good question at the end.' },
    { id: 'composure', n: 'Shield of composure', r: 'rare', i: 'shield', f: 'Small talk bounces right off.' },
    { id: 'gkey', n: 'Golden key', r: 'rare', i: 'key', f: 'Opens the second-round door.' },
    { id: 'egg', n: 'Dragon egg', r: 'epic', i: 'egg', f: 'Something big is about to hatch.' },
    { id: 'blade', n: 'Blade of the final round', r: 'epic', i: 'sword', f: 'Forged for the last conversation.' },
    { id: 'phoenix', n: 'Phoenix elixir', r: 'epic', i: 'potion', f: 'Rise again, every single time.' },
    { id: 'crown', n: 'Crown of the hired', r: 'legendary', i: 'crown', f: 'The quest is won. Long live the hero.' },
    { id: 'scale', n: 'Dragonscale of resolve', r: 'forged', i: 'scale', f: 'Every "no" adds a scale. Nothing gets through.' },
    { id: 'tempered', n: 'Tempered shield', r: 'forged', i: 'shield', f: 'Hammered harder each time. Stronger for it.' },
    { id: 'ember', n: 'Ember of grit', r: 'forged', i: 'gem', f: 'Still glowing. Still going.' },
  ];
  C.ITEM = Object.fromEntries(C.ITEMS.map((x) => [x.id, x]));

  // Rank titles by level, the same for every class. None may reuse a class name (knight, ranger, rogue, wizard, monk).
  C.TITLES = ['Squire of the Search', 'Wandering Applicant', 'Pathfinder', 'Seasoned Seeker', 'Guild Wayfarer', 'Banner Bearer', 'Champion of the Realm', 'Hero of the Realm'];

  // ------------------------------------------------------------------ quests
  C.STAGE_LABEL = { accepted: 'Accepted', applied: 'Applied', response: 'Heard back', interview: 'Interviewing', offer: 'Offer!', rejected: 'Rejected' };
  C.STAGE_TRACK = ['accepted', 'applied', 'response', 'interview', 'final'];
  C.MILESTONE_LABEL = { applied: 'Applied', response: 'Heard back', interview: 'Interview', offer: 'Offer', rejected: 'Rejected' };

  // ------------------------------------------------------------------ bounties
  C.BOUNTY_TYPES = {
    interview: { one: 'interview', many: 'interviews', verb: 'interview landed' },
    apply: { one: 'application', many: 'applications', verb: 'application sent' },
    response: { one: 'reply', many: 'replies', verb: 'reply heard back' },
    network: { one: 'person reached out to', many: 'people reached out to', verb: 'person reached out to' },
    offer: { one: 'offer', many: 'offers', verb: 'offer won' },
    streak: { one: 'day of streak', many: 'days of streak', verb: 'day of streak' },
  };

  // ------------------------------------------------------------------ world (ids match the engine)
  C.BIOMES = ['forest', 'caves', 'desert', 'snow', 'swamp', 'sky', 'autumn'];
  C.BIOME_NAME = { forest: 'Forest', caves: 'Caves', desert: 'Desert', snow: 'Snow Peaks', swamp: 'Swamp', sky: 'Sky Islands', autumn: 'Autumn Ruins' };
  C.MODIFIERS = ['night', 'rain', 'wind', 'movers', 'lowgrav'];
  // 'lowgrav' keeps its id in saves, but since SPEC 7.8 it means a Reorg Warlock that casts low-gravity spells.
  C.MODIFIER_NAME = { night: 'Night', rain: 'Rain', wind: 'Wind gusts', movers: 'Moving platforms', lowgrav: 'Reorg Warlock' };
  C.MODIFIER_HINT = { lowgrav: 'bends gravity' };
  /** "Reorg Warlock (bends gravity)", "Night", ... */
  C.modifierText = (id) => {
    const name = C.MODIFIER_NAME[id] || C.titleCase(id);
    return C.MODIFIER_HINT[id] ? `${name} (${C.MODIFIER_HINT[id]})` : name;
  };
  C.BOSS_BY_ROUND = ['imp', 'hydra', 'golem', 'dragon', 'lich'];
  C.BOSS_NAME = { imp: 'Phone Screen Imp', hydra: 'Panel Hydra', golem: 'Technical Golem', dragon: 'Hiring Manager Dragon', lich: 'Final Round Lich', ghost: 'Ghosting Ghost' };
  C.CHALLENGE_TEXT = { nodamage: 'Take no damage', allcoins: 'Collect every coin', speed: 'Beat par time' };
  C.ZONE_KIND = { applied: 'Run', response: 'Hunt', interview: 'Boss keep', offer: 'Golden castle', rejected: 'Forge' };

  // ------------------------------------------------------------------ helpers
  const pad = (n) => String(n).padStart(2, '0');
  C.dayKey = (t) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  C.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  C.seed32 = () => (Math.random() * 4294967296) >>> 0;
  C.titleCase = (s) => String(s || '').replace(/[-_]+/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase());
  C.pick = (arr, rnd = Math.random) => arr[Math.floor(rnd() * arr.length)];

  C.mulberry32 = function (a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  // ------------------------------------------------------------------ XP + levels
  C.xpTotal = (deeds) => deeds.reduce((a, d) => a + (Number(d.xp) || 0), 0);
  C.level = function (xp) {
    let l = 1, need = 100, base = 0;
    while (xp >= base + need) { base += need; l++; need = 100 * l; }
    return { l, base, need, into: xp - base };
  };
  C.title = (l) => C.TITLES[Math.min(l - 1, C.TITLES.length - 1)];

  C.streaks = function (deeds, sinceDay) {
    const days = new Set(deeds.map((d) => C.dayKey(d.at)).filter((k) => !sinceDay || k >= sinceDay));
    const step = (k, n) => { const d = new Date(`${k}T12:00`); d.setDate(d.getDate() + n); return C.dayKey(d); };
    let cur = 0;
    let k = C.dayKey(Date.now());
    if (!days.has(k)) k = step(k, -1);
    while (days.has(k)) { cur++; k = step(k, -1); }
    let best = 0, bestEnd = null;
    [...days].forEach((d) => {
      if (!days.has(step(d, -1))) {
        let n = 0, x = d, last = d;
        while (days.has(x)) { n++; last = x; x = step(x, 1); }
        if (n > best) { best = n; bestEnd = last; }
      }
    });
    return { cur, best, bestEnd, days };
  };

  C.owned = function (deeds) {
    const o = {};
    deeds.forEach((d) => { if (d.drop) o[d.drop] = (o[d.drop] || 0) + 1; });
    return o;
  };

  /** Relic roll, exactly as the old tracker's roll(), with optional overrides
   *  (chance, min rarity, forged) for zone clears and challenges. Returns an item id or ''. */
  C.roll = function (type, deeds, over) {
    const D = Object.assign({}, C.DEEDS[type], over || {});
    if (Math.random() > D.drop) return '';
    if (D.forged) {
      const f = C.ITEMS.filter((x) => x.r === 'forged');
      return f[Math.floor(Math.random() * f.length)].id;
    }
    const x = Math.random();
    let r = x < 0.6 ? 'common' : x < 0.88 ? 'uncommon' : x < 0.97 ? 'rare' : 'epic';
    if (D.min && C.RAR.indexOf(r) < C.RAR.indexOf(D.min)) r = D.min;
    const pool = C.ITEMS.filter((i) => i.r === r);
    const have = C.owned(deeds);
    const fresh = pool.filter((i) => !have[i.id]);
    const p = fresh.length && Math.random() < 0.7 ? fresh : pool;
    return p[Math.floor(Math.random() * p.length)].id;
  };

  // ------------------------------------------------------------------ bounties
  /** Progress for a bounty. Counts deeds logged since the bounty was posted. */
  C.bountyProgress = function (b, deeds, claims) {
    const k = Math.max(1, Math.round(Number(b.count) || 1));
    const since = Number(b.createdAt) || 0;
    let n, matching = [];
    if (b.type === 'streak') {
      const s = C.streaks(deeds, C.dayKey(since));
      n = s.best;
      matching = s.bestEnd ? [{ at: new Date(`${s.bestEnd}T12:00`).getTime(), streak: s.best }] : [];
    } else {
      matching = deeds.filter((d) => d.type === b.type && d.at >= since).sort((a, c) => a.at - c.at);
      n = matching.length;
    }
    const earned = b.repeat ? Math.floor(n / k) : (n >= k ? 1 : 0);
    const myClaims = claims.filter((c) => c.bountyId === b.id);
    const unclaimed = Math.max(0, earned - myClaims.length);
    const done = !b.repeat && earned >= 1;
    const toNext = done ? 0 : b.repeat ? k - (n % k) : Math.max(0, k - n);
    const pct = done ? 100 : Math.round((100 * (b.repeat ? n % k : Math.min(n, k))) / k);
    return { n, k, earned, unclaimed, toNext, pct, done, matching, claims: myClaims };
  };

  /** The deeds that prove the nth reward (1-based) of a bounty. */
  C.bountyProof = function (b, prog, nth) {
    if (b.type === 'streak') return prog.matching;
    const k = prog.k;
    const start = b.repeat ? (nth - 1) * k : 0;
    return prog.matching.slice(start, start + k);
  };

  // ------------------------------------------------------------------ saves
  C.defaultSettings = () => ({ model: 'claude-sonnet-5-5', muted: false, musicVolume: 0.5, sfxVolume: 0.7 });
  C.newSave = function (hero) {
    const now = Date.now();
    return {
      version: C.SAVE_VERSION,
      createdAt: now,
      updatedAt: now,
      hero,
      resume: null,
      board: [],
      quests: [],
      deeds: [],
      zones: [],
      bounties: [],
      claims: [],
      stash: { coins: 0, scrap: 0, smith: 0, hotbar: [null, null, null, null] }, // the in-game economy
      settings: C.defaultSettings(),
    };
  };

  // ------------------------------------------------------------------ zones
  /** Local stand-in for JQGame.planZone (used only when the engine doesn't provide it). */
  C.planZoneLocal = function ({ milestone, round, seq, seed, prevZones }) {
    const rnd = C.mulberry32((seed >>> 0) ^ 0x9e3779b9);
    const prev = prevZones && prevZones.length ? prevZones[prevZones.length - 1] : null;
    const biomes = C.BIOMES.filter((b) => !prev || b !== prev.biome);
    const biome = C.pick(biomes, rnd);
    const modifiers = [];
    if (seq >= 2) {
      const n = Math.floor(rnd() * 3);
      const pool = C.MODIFIERS.slice();
      for (let i = 0; i < n; i++) modifiers.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
    }
    const type = C.pick(['nodamage', 'allcoins', 'speed'], rnd);
    const challenge = type === 'speed' ? { type, par: 60 + Math.floor(rnd() * 5) * 15 } : { type };
    let boss = null;
    if (milestone === 'interview') boss = C.BOSS_BY_ROUND[Math.min(Math.max(1, round || 1), 5) - 1];
    if (milestone === 'response') boss = 'ghost';
    return { biome, modifiers, challenge, boss, seed: seed >>> 0 };
  };

  C.biomeName = (id) => C.BIOME_NAME[id] || C.titleCase(id) || 'Wilds';
  C.bossName = (id) => C.BOSS_NAME[id] || C.titleCase(id);

  /** "Forest of Applications", "Haunted Caves", "Desert Keep", ... */
  C.zoneTitle = function (z) {
    if (z.name) return z.name; // the engine's own name, as shown on the in-game name card
    const b = C.biomeName(z.biome);
    switch (z.milestone) {
      case 'applied': return `${b} of Applications`;
      case 'response': return `Haunted ${b}`;
      case 'interview': return `${b} Keep${z.round > 1 ? ` (round ${z.round})` : ''}`;
      case 'offer': return 'Golden Castle';
      case 'rejected': return `${b} Forge`;
      default: return b;
    }
  };
  C.zoneFullName = (z) => `${z.company || 'Unknown company'} \u2014 ${C.zoneTitle(z)}`;

  // ------------------------------------------------------------------ Claude pricing (estimates)
  C.MODEL_INFO = {
    'claude-sonnet-5-5': {
      name: 'Claude Sonnet 5.5', note: 'Recommended: fast, good quality, lower cost.',
      price: '$2 / $10 per million input / output tokens',
      scout: 'about $0.05\u20130.20 per job scout', tailor: 'about $0.02\u20130.08 per tailored resume', cover: 'about $0.01\u20130.05 per cover letter',
    },
    'claude-opus-5-5': {
      name: 'Claude Opus 5.5', note: 'Higher quality writing and ranking, about twice the cost.',
      price: '$4 / $20 per million input / output tokens',
      scout: 'about $0.10\u20130.40 per job scout', tailor: 'about $0.04\u20130.16 per tailored resume', cover: 'about $0.02\u20130.10 per cover letter',
    },
  };

  window.JQCore = C;
})();
