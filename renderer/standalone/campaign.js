/* Job Quest, the standalone campaign: the page. Drives the shared engine (window.JQGame) the way the job tool's
 * app.js does, but levels open by beating the one before, not by real job-search steps (STANDALONE-PLAN.md).
 * Uses ../core.js (window.JQCore) for XP, hero levels and titles, and relic rolls, unchanged. */
(function () {
  'use strict';

  const K = window.JQCampaign, C = window.JQCore;
  const engine = () => window.JQGame;
  const $ = (id) => document.getElementById(id);
  let save = null, mounted = false, cardOpen = false;
  const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });

  // ------------------------------------------------------------------ saving in the browser
  function loadSave() {
    try { return K.cleanSave(JSON.parse(localStorage.getItem(K.SAVE_KEY) || 'null')); } catch (err) { return null; }
  }
  function persist() {
    if (!save) return;
    save.updatedAt = Date.now();
    try {
      localStorage.setItem(K.SAVE_KEY, JSON.stringify(save));
    } catch (err) {
      console.warn('Job Quest: saving in the browser failed', err);
      note('Saving in this browser failed. Use "Save to file" to keep your progress.');
    }
  }

  function note(text) {
    const el = $('note');
    el.textContent = text; el.hidden = false;
    clearTimeout(note.t); note.t = setTimeout(() => { el.hidden = true; }, 6000);
  }

  // ------------------------------------------------------------------ the engine
  const heroLevel = () => C.level(save.xp).l;
  function call(name, ...args) {
    const g = engine();
    if (!g || typeof g[name] !== 'function') return undefined;
    try { return g[name](...args); } catch (err) { console.error('JQGame.' + name + ' failed:', err); return undefined; }
  }
  const syncHero = () => call('setHero', { name: save.hero.name, cls: save.hero.cls, level: heroLevel() });
  const syncWorld = () => call('setWorld', K.zonesFor(save, engine().planZone));
  // gear (STANDALONE-PLAN.md "RPG growth"): off until every class has its set, or with ?gear for testing. The engine
  // asks for a slot's choice on the map when one is earned and not chosen yet.
  const gearOn = () => K.GEAR_LIVE || /[?&]gear\b/.test(location.search);
  // the level hearts (+1 at hero levels 3, 5, 7) are sent whether gear is on or not (user request 2026-12-19)
  const syncGear = () => { call('setLevelHearts', K.levelHearts(heroLevel())); call('setGear', gearOn() ? K.gearFor(save) : null); };

  function mountEngine() {
    if (mounted) return true;
    const g = engine();
    if (!g || typeof g.mount !== 'function') { $('placeholder').hidden = false; return false; }
    g.mount($('game'), { onEvent, text: K.GAME_TEXT });
    mounted = true;
    return true;
  }
  function mountGame() {
    if (!mountEngine()) return;
    syncGear();
    syncHero();
    syncWorld();
    if (save.stash) call('setStash', save.stash);
    call('setAudio', save.settings);
    call('setScreen', save.settings);
    if (K.isComplete(save)) call('setText', K.GAME_TEXT_DONE);
    call('start');
    call('focus');
  }

  function onEvent(evt) {
    if (!evt || typeof evt !== 'object' || !save) return;
    try {
      switch (evt.type) {
        case 'heroChanged':
          if (K.CLASS_IDS.includes(evt.cls)) { save.hero.cls = evt.cls; persist(); }
          break;
        case 'sceneSeen': save.seen.wake = true; persist(); break;
        case 'classPicked': save.seen.picked = true; if (K.CLASS_IDS.includes(evt.cls)) save.hero.cls = evt.cls; persist(); break;
        case 'gearPicked':
          // a slot's version chosen (after a boss, or a refit at a blacksmith; the engine took any coins)
          if (gearOn() && K.CLASS_IDS.includes(evt.cls) && K.GEAR_PATHS.includes(evt.path) && Number.isInteger(evt.slot) && evt.slot >= 0 && evt.slot < K.gearTier(save)) {
            save.gear[evt.cls][evt.slot] = evt.path; persist();
          }
          break;
        case 'stash':
          if (evt.stash && typeof evt.stash === 'object') { save.stash = evt.stash; persist(); }
          break;
        case 'audio':
          if (typeof evt.muted === 'boolean') save.settings.muted = evt.muted;
          if (Number.isFinite(evt.musicVolume)) save.settings.musicVolume = Math.min(1, Math.max(0, evt.musicVolume));
          if (Number.isFinite(evt.sfxVolume)) save.settings.sfxVolume = Math.min(1, Math.max(0, evt.sfxVolume));
          persist();
          break;
        case 'screen': // the picture's settings (T, or the settings menu)
          for (const k of ['tv', 'shake', 'flash', 'tips']) if (evt[k] !== undefined) save.settings[k] = evt[k];
          persist();
          break;
        case 'zoneCleared':
          onCleared(evt);
          break;
        case 'mapOpened':
          // a story card waits for the map: the next stretch of the climb, or the ending
          setTimeout(maybeShowCard, 700);
          break;
        default:
          break;
      }
    } catch (err) {
      console.error('Error handling game event', evt.type, err);
    }
  }

  /** Rewards for a level, as the job tool gives them for a first clear (renderer/app.js onZoneCleared). */
  function onCleared(evt) {
    const r = K.recordClear(save, evt.zoneId, evt);
    if (!r) return;
    if (!r.firstClear) {
      persist();
      syncWorld();
      call('showRewards', { firstClear: false, xp: 0, breakdown: [], relic: null, levelUp: null, totalXp: save.xp });
      return;
    }
    const before = heroLevel();
    const x = K.firstClearXp(r.level, evt);
    let over = x.boss ? { min: 'epic' } : null;
    if (r.level.milestone === 'rejected') over = { drop: 1, forged: true }; // a forge always gives a forged relic
    const drops = [];
    const roll = (type, o) => { const id = C.roll(type, save.relics.map((d) => ({ drop: d })), o); if (id) { drops.push(id); save.relics.push(id); } };
    roll('clear', over);
    if (evt.challengeMet) roll('challenge', null);
    save.xp += x.xp;
    persist();
    syncWorld(); // the next level appears on the map with "NEW LEVEL UNLOCKED!"
    const after = heroLevel();
    call('showRewards', {
      firstClear: true, xp: x.xp, breakdown: x.breakdown, relic: bestRelic(drops),
      levelUp: after > before ? { level: after, title: C.title(after) } : null, totalXp: save.xp,
    });
    if (after > before) syncHero();
    syncGear(); // a boss opens a gear slot, the second forge gives the amulet, a level can give a heart
    if (K.isComplete(save)) call('setText', K.GAME_TEXT_DONE);
  }

  function bestRelic(ids) {
    let best = null;
    for (const id of ids) {
      const it = C.ITEM[id];
      if (it && (!best || C.RARITY_ORDER.indexOf(it.r) > C.RARITY_ORDER.indexOf(best.r))) best = it;
    }
    return best ? { id: best.id, name: best.n, rarity: best.r === 'forged' ? 'legendary' : best.r } : null;
  }

  // ------------------------------------------------------------------ story cards
  /** Shown by the game itself, as scenes (JQGame.showStory). It says null if the map isn't open any more: next time, then. */
  async function maybeShowCard() {
    if (cardOpen || !save) return;
    cardOpen = true;
    try {
      while (call('gearPickOpen')) await wait(600); // after the new gear is chosen
      for (let p = K.pendingCard(save); p; p = K.pendingCard(save)) {
        const s = save, ending = p.kind === 'ending', ch = ending ? K.ENDING : K.CHAPTERS[p.index];
        const o = { title: ch.title, text: ch.text, ring: ch.ring, castle: ending || ch.castle, rest: ending, biome: ending ? 'sky' : K.LEVELS[ch.from - 1].biome };
        if (ending) {
          const st = K.stats(s), mins = Math.floor(st.bestTimeSum / 60), secs = Math.floor(st.bestTimeSum % 60);
          o.lines = [
            `${s.hero.name}, level ${heroLevel()} ${C.title(heroLevel())}`,
            `Stars: ${st.stars} of ${st.total}`,
            `Relics found: ${st.relics} of ${C.ITEMS.length}`,
            `Your best times add up to ${mins} min ${String(secs).padStart(2, '0')} s`,
          ];
        }
        const read = await call('showStory', o);
        if (!read || save !== s) break;
        if (ending) s.seen.ending = true; else s.seen.chapters.push(p.index);
        persist();
      }
    } finally { cardOpen = false; }
  }

  // ------------------------------------------------------------------ a new game: a name, then straight into Level 1,
  // which opens with the hero waking up and lets them try every class before picking one (game/src/77-scene.js; user
  // request 2026-12-23)
  async function newGame() {
    if (!mountEngine()) return;
    const a = await call('ask', {
      title: 'Who are you?', text: 'It has been a long day at the office. You\'ll choose how to fight once you\'re in there.', dark: true,
      input: { label: 'Your name', max: 16, placeholder: 'HERO' }, buttons: [{ id: 'go', label: 'Close your eyes for a minute' }],
    });
    if (!a) return;
    save = K.newSave({ name: a.value });
    persist();
    mountGame();
    call('playZone', K.LEVELS[0].id);
  }

  /** A yes or no in the game's own window; the browser's if the game didn't load. */
  async function sure(title, text, yes, no) {
    if (!mounted) return window.confirm(text);
    const a = await call('ask', { title, text, buttons: [{ id: 'no', label: no }, { id: 'yes', label: yes }], cancel: 'no' });
    return !!a && a.id === 'yes';
  }

  // ------------------------------------------------------------------ the menu: save file, load file, new game
  function saveToFile() {
    if (!save) { note('There is no game to save yet.'); return; }
    persist();
    const blob = new Blob([JSON.stringify(save, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'job-quest-campaign-' + save.hero.name.replace(/[^A-Za-z0-9_-]+/g, '-').toLowerCase() + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    note('Saved to a file. Use "Load from file" to continue from it, in this browser or another.');
  }

  function loadFromFile(file) {
    if (!file) return;
    if (file.size > 2e6) { note('That file is too big to be a Job Quest save.'); return; }
    file.text().then(async (txt) => {
      let s = null;
      try { s = K.cleanSave(JSON.parse(txt)); } catch (err) { s = null; }
      if (!s) { note('That file isn\'t a Job Quest campaign save.'); return; }
      const msg = `Load ${s.hero.name} (${K.clearedCount(s)} of ${K.LEVELS.length} levels beaten)? This replaces the game saved in this browser.`;
      if (save && !(await sure('Load this game?', msg, 'Load it', 'Keep mine'))) return;
      save = null; // or leaving the page (pagehide) would write the old game back over the loaded one
      localStorage.setItem(K.SAVE_KEY, JSON.stringify(s));
      location.reload();
    });
  }

  async function startOver() {
    if (save && !(await sure('Start a new game?', 'The game saved in this browser will be replaced. Use "Save to file" first if you want to keep it.', 'Start over', 'Keep playing'))) return;
    save = null; // or leaving the page (pagehide) would save the old game again
    localStorage.removeItem(K.SAVE_KEY);
    location.reload();
  }

  // ------------------------------------------------------------------ start
  function boot() {
    if (!K || !C) { $('placeholder').hidden = false; return; }
    // the hero woke up in unemployment hell in office clothes: every class is the same office worker with its gear
    call('setHeroLook', 'office');
    $('btnSettings').onclick = () => { if (save && mounted) call('openSettings'); };
    $('btnSave').onclick = saveToFile;
    $('btnLoad').onclick = () => $('fileIn').click();
    $('fileIn').onchange = (e) => { loadFromFile(e.target.files[0]); e.target.value = ''; };
    $('btnNew').onclick = startOver;
    window.addEventListener('pagehide', persist);
    save = loadSave();
    if (save) mountGame();
    else newGame();
  }

  // for testing in the browser (?dev): read the save, or jump ahead
  window.JQStandalone = {
    get save() { return save; },
    clearUpTo(n) {
      // dev only: mark levels 1..n beaten without playing them (no rewards)
      for (let i = 0; i < Math.min(n, K.LEVELS.length); i++) {
        const L = K.LEVELS[i];
        if (!save.cleared[L.id]) save.cleared[L.id] = { at: Date.now(), bestTime: 60, bestCoins: 0, coinsTotal: 0, challengeMet: false };
      }
      persist(); syncWorld(); syncGear();
      if (K.isComplete(save)) call('setText', K.GAME_TEXT_DONE);
    },
    syncGear() { syncGear(); },
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
