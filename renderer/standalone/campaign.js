/* Job Quest, the standalone campaign: the page. Drives the shared engine (window.JQGame) the way the job tool's
 * app.js does, but levels open by beating the one before, not by real job-search steps (STANDALONE-PLAN.md).
 * Uses ../core.js (window.JQCore) for XP, hero levels and titles, and relic rolls, unchanged. */
(function () {
  'use strict';

  const K = window.JQCampaign, C = window.JQCore;
  const engine = () => window.JQGame;
  const $ = (id) => document.getElementById(id);
  let save = null, mounted = false, cardOpen = false;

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

  function mountGame() {
    const g = engine();
    if (!g || typeof g.mount !== 'function') { $('placeholder').hidden = false; return; }
    g.mount($('game'), { onEvent, text: K.GAME_TEXT });
    mounted = true;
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
        case 'screen': // the TV look (T)
          if (['off', 'light', 'full'].includes(evt.crt)) { save.settings.crt = evt.crt; persist(); }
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
  function maybeShowCard() {
    if (cardOpen || !save) return;
    if (call('gearPickOpen')) { setTimeout(maybeShowCard, 600); return; } // after the new gear is chosen
    const p = K.pendingCard(save);
    if (!p) return;
    if (p.kind === 'ending') {
      const st = K.stats(save);
      const mins = Math.floor(st.bestTimeSum / 60), secs = st.bestTimeSum % 60;
      showCard(K.ENDING.title, K.ENDING.text, [
        `${save.hero.name}, level ${heroLevel()} ${C.title(heroLevel())}`,
        `Stars: ${st.stars} of ${st.total}`,
        `Relics found: ${st.relics} of ${C.ITEMS.length}`,
        `Your best times add up to ${mins} min ${String(secs).padStart(2, '0')} s`,
      ], 'Back to the map', () => { save.seen.ending = true; persist(); });
    } else {
      const ch = K.CHAPTERS[p.index];
      showCard(ch.title, ch.text, null, 'Continue', () => { save.seen.chapters.push(p.index); persist(); });
    }
  }

  function showCard(title, text, lines, button, onClose) {
    cardOpen = true;
    $('cardTitle').textContent = title;
    $('cardText').textContent = text;
    const list = $('cardStats');
    list.textContent = '';
    (lines || []).forEach((l) => { const li = document.createElement('li'); li.textContent = l; list.appendChild(li); });
    list.hidden = !(lines && lines.length);
    const btn = $('cardBtn');
    btn.textContent = button;
    btn.onclick = () => {
      $('card').hidden = true; cardOpen = false;
      if (onClose) onClose();
      if (mounted) call('focus');
      setTimeout(maybeShowCard, 50);
    };
    $('card').hidden = false;
    btn.focus();
  }

  // ------------------------------------------------------------------ a new game: the opening, then name and class
  function newGame() {
    const ch = K.CHAPTERS[0];
    showCard(ch.title, ch.text, null, 'Begin', () => showSetup());
  }

  function showSetup() {
    const wrap = $('classes');
    wrap.textContent = '';
    let pick = 'knight';
    const canvases = [];
    K.CLASS_IDS.forEach((cls) => {
      const info = C.CLASSES[cls];
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'cls'; b.dataset.cls = cls;
      const cv = document.createElement('canvas'); cv.width = 32; cv.height = 32;
      canvases.push([cv, cls]);
      const name = document.createElement('span'); name.textContent = info.name;
      b.append(cv, name);
      b.onclick = () => { pick = cls; render(); };
      wrap.appendChild(b);
    });
    function render() {
      wrap.querySelectorAll('.cls').forEach((b) => b.classList.toggle('on', b.dataset.cls === pick));
      const info = C.CLASSES[pick];
      $('clsInfo').textContent = `${info.name}: ${info.blurb} ${info.hearts} hearts.`;
    }
    render();
    // drawHeroPreview takes seconds as a fraction (4 idle steps a second), as the job tool passes them; a whole
    // number would count as one step, so a step every screen refresh made the heroes twitch
    let raf = 0;
    const tick = () => { const t = performance.now() / 1000 + 0.0001; canvases.forEach(([cv, cls]) => call('drawHeroPreview', cv, cls, t)); raf = requestAnimationFrame(tick); };
    tick();
    $('setup').hidden = false;
    $('heroName').focus();
    $('setupForm').onsubmit = (e) => {
      e.preventDefault();
      cancelAnimationFrame(raf);
      save = K.newSave({ name: $('heroName').value, cls: pick });
      persist();
      $('setup').hidden = true;
      mountGame();
    };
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
    file.text().then((txt) => {
      let s = null;
      try { s = K.cleanSave(JSON.parse(txt)); } catch (err) { s = null; }
      if (!s) { note('That file isn\'t a Job Quest campaign save.'); return; }
      const msg = `Load ${s.hero.name} (${K.clearedCount(s)} of ${K.LEVELS.length} levels beaten)? This replaces the game saved in this browser.`;
      if (save && !window.confirm(msg)) return;
      save = null; // or leaving the page (pagehide) would write the old game back over the loaded one
      localStorage.setItem(K.SAVE_KEY, JSON.stringify(s));
      location.reload();
    });
  }

  function startOver() {
    if (save && !window.confirm('Start a new game? The game saved in this browser will be replaced. Use "Save to file" first if you want to keep it.')) return;
    save = null; // or leaving the page (pagehide) would save the old game again
    localStorage.removeItem(K.SAVE_KEY);
    location.reload();
  }

  // ------------------------------------------------------------------ start
  function boot() {
    if (!K || !C) { $('placeholder').hidden = false; return; }
    // the hero woke up in unemployment hell in office clothes: every class is the same office worker with its gear
    call('setHeroLook', 'office');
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
