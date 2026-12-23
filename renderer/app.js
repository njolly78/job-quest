/* Job Quest app controller: state, saving, screens, game wiring, milestones, loot.
 * Talks to the main process only through window.jq (preload) and to the engine only
 * through guarded window.JQGame calls. */
(function () {
  'use strict';

  const C = window.JQCore;
  const UI = window.JQUI;
  const h = UI.h;
  const jq = window.jq;
  const engine = () => window.JQGame || null;

  const App = {
    slot: null,
    data: null,
    hasKey: false,
    tab: 'board',
    lastSavedAt: 0,
    dirty: false,
    saveError: '',
    busy: {}, // claude op -> true
    progress: {}, // claude op -> latest progress text
    appInfo: null,
    gameMounted: false,
    currentZoneId: null,
    playState: null, // null (title screen) | 'map' | 'playing' | 'complete' | 'town'
    townName: '',
    mock: !!(jq && jq.__mock),
  };
  window.JQApp = App;

  // ================================================================== engine calls (always guarded)
  function gameCall(name, ...args) {
    const g = engine();
    if (!g || typeof g[name] !== 'function') return undefined;
    if (name !== 'mount' && name !== 'drawHeroPreview' && name !== 'planZone' && !App.gameMounted) return undefined;
    try {
      return g[name](...args);
    } catch (err) {
      console.error(`JQGame.${name} failed:`, err);
      return undefined;
    }
  }
  App.gameCall = gameCall;
  /** True when the loaded engine offers this API (the revision-2 calls are optional so older engines still work). */
  function gameHas(name) {
    const g = engine();
    return !!g && typeof g[name] === 'function';
  }
  App.gameHas = gameHas;

  function heroLevel() {
    return C.level(C.xpTotal(App.data ? App.data.deeds : [])).l;
  }
  function syncHero() {
    if (!App.data) return;
    gameCall('setHero', { name: App.data.hero.name, cls: App.data.hero.cls, level: heroLevel() });
  }
  function syncWorld() {
    if (!App.data) return;
    gameCall('setWorld', JSON.parse(JSON.stringify(App.data.zones)));
  }
  /** The in-game economy (coins, scrap, smith upgrades, hotbar) lives in the save; the engine reports changes. */
  function syncStash() {
    if (!App.data) return;
    gameCall('setStash', App.data.stash ? JSON.parse(JSON.stringify(App.data.stash)) : null);
  }
  function syncAudio() {
    if (!App.data) return;
    const s = App.data.settings;
    gameCall('setAudio', { muted: !!s.muted, musicVolume: Number(s.musicVolume), sfxVolume: Number(s.sfxVolume) });
  }
  function syncScreen() {
    if (App.data) { const { tv, shake, flash, tips } = App.data.settings; gameCall('setScreen', { tv, shake, flash, tips }); }
  }
  App.syncAudio = syncAudio;
  App.syncScreen = syncScreen;
  App.syncHero = syncHero;

  App.focusGame = function () {
    const canvas = document.getElementById('game');
    if (App.gameMounted && engine() && typeof engine().focus === 'function') gameCall('focus');
    else if (canvas) canvas.focus();
  };

  // ------------------------------------------------------------------ hero preview sprites
  const previews = new Set(); // { canvas, getCls }
  App.registerPreview = function (canvas, getCls) {
    const p = { canvas, getCls };
    previews.add(p);
    return () => previews.delete(p);
  };
  function drawFallbackHero(canvas, cls, t) {
    const ctx = canvas.getContext('2d');
    const info = C.CLASSES[cls] || C.CLASSES.knight;
    const w = canvas.width, hh = canvas.height;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, w, hh);
    const s = Math.max(1, Math.floor(Math.min(w, hh) / 16));
    const ox = Math.floor((w - 10 * s) / 2), oy = Math.floor((hh - 14 * s) / 2) + (Math.floor(t * 2) % 2 ? s : 0) * 0;
    const bob = Math.floor(t * 2.5) % 2;
    const px = (x, y, ww, hh2, c) => { ctx.fillStyle = c; ctx.fillRect(ox + x * s, oy + (y + bob) * s, ww * s, hh2 * s); };
    px(3, 0, 4, 4, '#f1c9a0'); // head
    px(2, 0, 6, 1, info.accent);
    px(2, 4, 6, 5, info.color); // body
    px(1, 5, 1, 3, info.color);
    px(8, 5, 1, 3, info.color);
    px(3, 9, 2, 4, '#3b3f55');
    px(5, 9, 2, 4, '#3b3f55');
    px(4, 2, 1, 1, '#222');
    px(6, 2, 1, 1, '#222');
  }
  App.drawPreview = function (canvas, cls, t) {
    const g = engine();
    if (g && typeof g.drawHeroPreview === 'function') {
      try {
        g.drawHeroPreview(canvas, cls, t);
        return;
      } catch (err) {
        console.error('JQGame.drawHeroPreview failed:', err);
      }
    }
    drawFallbackHero(canvas, cls, t);
  };
  let lastPreview = 0;
  function previewLoop(now) {
    if (now - lastPreview > 110) {
      lastPreview = now;
      const t = now / 1000;
      for (const p of previews) {
        if (!p.canvas.isConnected) { previews.delete(p); continue; }
        if (p.canvas.offsetParent === null) continue; // hidden
        App.drawPreview(p.canvas, p.getCls(), t);
      }
    }
    requestAnimationFrame(previewLoop);
  }
  requestAnimationFrame(previewLoop);

  // ================================================================== saving
  let inFlight = null;
  let saveAgain = false;
  let saveTimer = null;

  async function doSave() {
    if (!App.data || !App.slot) return true;
    if (inFlight) {
      saveAgain = true;
      return inFlight;
    }
    inFlight = (async () => {
      let ok = true;
      do {
        saveAgain = false;
        App.dirty = false;
        renderSaveStatus('saving');
        let res;
        try {
          res = await jq.save(App.slot, App.data);
        } catch (err) {
          res = { ok: false, error: { message: String(err && err.message) } };
        }
        if (!res || !res.ok) {
          ok = false;
          App.dirty = true;
          App.saveError = (res && res.error && res.error.message) || 'Could not save.';
          UI.toast(`Could not save: ${App.saveError}`, { kind: 'error' });
          break;
        }
        App.saveError = '';
        App.lastSavedAt = res.savedAt || Date.now();
      } while (saveAgain);
      renderSaveStatus();
      return ok;
    })();
    try {
      return await inFlight;
    } finally {
      inFlight = null;
    }
  }
  /** Save right away (queued behind any save in flight). */
  App.saveNow = function () {
    clearTimeout(saveTimer);
    return doSave();
  };
  /** Mark changed and save shortly (for typing in notes etc.); does not re-render. */
  App.touch = function () {
    App.dirty = true;
    renderSaveStatus();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(doSave, 900);
  };
  /** Change committed: re-render, sync the engine if asked, autosave. */
  App.commit = function (opts) {
    const o = opts || {};
    App.dirty = true;
    if (o.world) syncWorld();
    if (o.hero !== false) syncHero();
    App.render();
    return App.saveNow();
  };

  // ================================================================== screens
  function setScreen(name) {
    for (const id of ['screen-slots', 'screen-create', 'screen-main']) {
      document.getElementById(id).hidden = id !== `screen-${name}`;
    }
    App.screen = name;
    document.body.dataset.screen = name;
  }

  async function showSlots() {
    if (Object.values(App.busy).some(Boolean)) App.cancelClaude();
    if (App.gameMounted) {
      gameCall('destroy');
      App.gameMounted = false;
    }
    App.slot = null;
    App.data = null;
    setScreen('slots');
    const list = document.getElementById('slotList');
    UI.replace(list, h('div.empty', 'Loading saves…'));
    const res = await jq.listSlots();
    if (!res || !res.ok) {
      UI.replace(list, h('div.empty.error-text', `Could not read the save folder: ${(res && res.error && res.error.message) || 'unknown error'}`));
      return;
    }
    const last = Number(localStorage.getItem('jq:lastSlot')) || 0;
    UI.clear(list);
    for (const s of res.slots) list.appendChild(slotCard(s, s.slot === last));
    const foot = document.getElementById('slotsFoot');
    foot.textContent = App.mock
      ? 'Browser preview: saves are kept in this browser only.'
      : 'Saves stay on this computer. Each slot keeps its last 5 backups.';
    const first = list.querySelector('.btn-primary');
    if (first) first.focus();
  }
  App.showSlots = showSlots;

  function slotCard(s, isLast) {
    const title = `Slot ${s.slot}`;
    if (!s.exists) {
      return h('div.slot.empty-slot',
        h('div.slot-art', '+'),
        h('div', h('h2', `${title} \u2014 empty`), h('div.meta', 'Start a new hero here.')),
        h('div.slot-actions', h('button.btn.btn-primary', { type: 'button', on: { click: () => startCreate(s.slot) } }, 'New hero')));
    }
    if (s.corrupt) {
      return h('div.slot',
        h('div.slot-art', '!'),
        h('div', h('h2', `${title} \u2014 needs repair`), h('div.meta.error-text', s.error || 'This save file is damaged.'),
          h('div.meta', 'Loading will try your newest backup.')),
        h('div.slot-actions',
          h('button.btn.btn-primary', { type: 'button', on: { click: () => openSlot(s.slot) } }, 'Try to load'),
          newHeroButton(s)));
    }
    const art = h('canvas', { width: 64, height: 64, 'aria-hidden': 'true' });
    App.registerPreview(art, () => s.cls);
    const cls = C.CLASSES[s.cls] ? C.CLASSES[s.cls].name : 'Hero';
    return h('div.slot',
      art,
      h('div',
        h('h2', s.heroName),
        h('div.meta', `${cls} \u00b7 Level ${s.level} ${C.title(s.level)}`),
        h('div.meta', `${UI.plural(s.quests, 'quest', 'quests')} \u00b7 ${UI.plural(s.zones, 'level', 'levels')} \u00b7 saved ${UI.ago(s.updatedAt)}${isLast ? ' \u00b7 last played' : ''}`)),
      h('div.slot-actions',
        h('button.btn.btn-primary', { type: 'button', on: { click: () => openSlot(s.slot) } }, 'Continue'),
        newHeroButton(s)));
  }

  function newHeroButton(s) {
    return h('button.btn', {
      type: 'button',
      on: {
        click: async () => {
          const yes = await UI.confirm({
            title: `Start a new hero in slot ${s.slot}?`,
            body: `This replaces ${s.heroName ? `${s.heroName}'s` : 'the'} save in this slot. The old save is kept as a backup you can restore from Settings.`,
            ok: 'Start new hero',
            danger: true,
          });
          if (yes) startCreate(s.slot);
        },
      },
    }, 'New hero');
  }

  async function openSlot(n) {
    const res = await jq.load(n);
    if (!res || !res.ok) {
      UI.toast((res && res.error && res.error.message) || 'Could not load that save.', { kind: 'error' });
      return;
    }
    if (!res.data) {
      startCreate(n);
      return;
    }
    if (res.recoveredFrom) {
      UI.toast('Your save file was damaged, so the newest good backup was loaded.', { kind: 'gold', timeout: 8000 });
    }
    App.slot = n;
    App.data = res.data;
    App.lastSavedAt = Number(res.data.updatedAt) || 0;
    App.dirty = false;
    App.saveError = '';
    App.currentZoneId = null;
    App.playState = null;
    App.lastScout = null;
    localStorage.setItem('jq:lastSlot', String(n));
    enterMain();
  }

  function startCreate(slot) {
    setScreen('create');
    const root = document.getElementById('screen-create');
    window.JQPanels.heroForm(root, {
      mode: 'create',
      hero: null,
      onCancel: () => showSlots(),
      onSubmit: async (hero) => {
        App.slot = slot;
        App.data = C.newSave(hero);
        App.currentZoneId = null;
        App.playState = null;
        App.lastScout = null;
        localStorage.setItem('jq:lastSlot', String(slot));
        const ok = await App.saveNow();
        if (!ok) return;
        enterMain();
        UI.toast(`Welcome, ${hero.name}! Send a real application to open the path.`, { kind: 'gold', timeout: 7000 });
      },
    });
  }

  App.openHeroSheet = function () {
    const wasPaused = gameCall('isPaused') === true;
    gameCall('pause');
    const back = () => {
      setScreen('main');
      if (!wasPaused) gameCall('resume');
    };
    setScreen('create');
    const root = document.getElementById('screen-create');
    window.JQPanels.heroForm(root, {
      mode: 'edit',
      hero: App.data.hero,
      onCancel: () => {
        back();
        App.render();
      },
      onSubmit: (hero) => {
        App.data.hero = hero;
        back();
        App.commit({ hero: true });
        UI.toast('Hero sheet saved.', { kind: 'good' });
      },
    });
  };

  // ================================================================== main screen
  function enterMain() {
    setScreen('main');
    buildTopbar();
    buildStrip();
    window.JQPanels.buildTabs(document.getElementById('tabs'), document.getElementById('panelBody'));
    App.showTab(App.tab || 'board', { focus: false });
    mountGame();
    renderSaveStatus();
    refreshKey();
  }

  function mountGame() {
    const canvas = document.getElementById('game');
    const placeholder = document.getElementById('gamePlaceholder');
    const g = engine();
    if (App.gameMounted) {
      syncHero();
      syncWorld();
      syncStash();
      syncAudio();
      syncScreen();
      return;
    }
    if (!g || typeof g.mount !== 'function') {
      console.warn('Job Quest: window.JQGame is missing (renderer/game/index.js not found or failed to load). Showing the placeholder.');
      placeholder.hidden = false;
      return;
    }
    try {
      g.mount(canvas, { onEvent: onGameEvent });
      App.gameMounted = true;
      placeholder.hidden = true;
      syncHero();
      syncWorld();
      syncStash();
      syncAudio();
      syncScreen();
      gameCall('start');
    } catch (err) {
      console.error('The game engine failed to start:', err);
      placeholder.hidden = false;
    }
  }

  // ------------------------------------------------------------------ top bar
  let topEls = null;
  function buildTopbar() {
    const bar = document.getElementById('topbar');
    const art = h('canvas', { width: 48, height: 48, 'aria-hidden': 'true' });
    App.registerPreview(art, () => (App.data ? App.data.hero.cls : 'knight'));
    topEls = {
      name: h('div.hero-name'),
      sub: h('div.hero-sub'),
      xpFill: h('i'),
      xpLeft: h('span'),
      xpRight: h('span'),
      streak: h('b'),
      streakLabel: h('span'),
      relics: h('b'),
      status: h('div.save-status', { role: 'status' }),
      saveBtn: h('button.btn', { type: 'button', title: 'Save now (Ctrl+S)', on: { click: manualSave } }, UI.icon('save'), 'Save'),
      // back to the save slots to change hero or save (user request 2026-12-18); it saves first
      menuBtn: h('button.btn', { type: 'button', title: 'Save, then go back to the save slots to pick another hero or save', on: { click: toMainMenu } }, UI.icon('home'), 'Main menu'),
    };
    UI.replace(bar,
      h('div.hero-chip', art, h('div', topEls.name, topEls.sub)),
      h('div.xp', h('div.xp-text', topEls.xpLeft, topEls.xpRight), h('div.bar', { role: 'progressbar', 'aria-label': 'Progress to the next level' }, topEls.xpFill)),
      h('div.top-stats',
        h('span.top-stat.streak', { title: 'Days in a row with at least one deed' }, UI.icon('flame'), h('span', topEls.streak, topEls.streakLabel)),
        h('span.top-stat', { title: 'Relics found' }, UI.icon('gem', '', 'var(--rare)'), h('span', topEls.relics, ' relics'))),
      h('div.spacer'),
      h('div.save-box', topEls.status, topEls.saveBtn, topEls.menuBtn));
  }

  /** Save, then show the save slots. If the save fails, stay here so nothing is lost. */
  async function toMainMenu() {
    const ok = await App.saveNow();
    if (!ok) { UI.toast('Could not save, so you are staying in this game. Try Save again first.', { kind: 'error' }); return; }
    showSlots();
  }
  App.toMainMenu = toMainMenu;

  async function manualSave() {
    const ok = await App.saveNow();
    if (ok) UI.toast('Game saved.', { kind: 'good' });
  }
  App.manualSave = manualSave;

  function renderTop() {
    if (!topEls || !App.data) return;
    const d = App.data;
    const xp = C.xpTotal(d.deeds);
    const L = C.level(xp);
    const cls = C.CLASSES[d.hero.cls] || C.CLASSES.knight;
    topEls.name.textContent = d.hero.name;
    UI.replace(topEls.sub, `${cls.name} \u00b7 Level ${L.l} \u00b7 `, h('b', C.title(L.l)));
    topEls.xpFill.style.width = `${Math.round((100 * L.into) / L.need)}%`;
    topEls.xpFill.parentElement.setAttribute('aria-valuenow', String(Math.round((100 * L.into) / L.need)));
    topEls.xpLeft.textContent = `${xp} XP`;
    topEls.xpRight.textContent = `${L.into} / ${L.need} to level ${L.l + 1}`;
    const S = C.streaks(d.deeds);
    topEls.streak.textContent = String(S.cur);
    topEls.streakLabel.textContent = '-day streak';
    const owned = Object.keys(C.owned(d.deeds)).length;
    topEls.relics.textContent = `${owned}/${C.ITEMS.length}`;
  }

  function renderSaveStatus(state) {
    if (!topEls) return;
    const el = topEls.status;
    el.classList.toggle('error', !!App.saveError);
    let text;
    if (state === 'saving') text = 'Saving…';
    else if (App.saveError) text = 'Not saved \u2014 retry';
    else if (App.dirty) text = 'Unsaved changes';
    else text = App.lastSavedAt ? `Saved ${UI.ago(App.lastSavedAt)}` : 'Not saved yet';
    UI.replace(el, text, h('span.slot-name', `Slot ${App.slot || '?'}${App.mock ? ' (browser)' : ''}`));
  }
  setInterval(() => { if (App.screen === 'main') renderSaveStatus(); }, 5000);

  // ------------------------------------------------------------------ game strip (where + controls + pause menu)
  let stripEls = null;
  function buildStrip() {
    const strip = document.getElementById('gameStrip');
    stripEls = {
      where: h('div.where', { 'aria-live': 'polite' }),
      keys: h('div.keys', { 'aria-label': 'Controls' }),
      paused: h('div.paused-bar', { hidden: true }),
      toMap: h('button.btn.btn-small', { type: 'button', hidden: true, on: { click: returnToMap } }, 'Return to map'),
      keysFor: '',
    };
    UI.replace(strip, stripEls.where, stripEls.keys, stripEls.paused);
    UI.replace(stripEls.paused,
      h('strong', 'Paused'),
      h('button.btn.btn-small.btn-primary', { type: 'button', on: { click: () => { hidePaused(); gameCall('resume'); App.focusGame(); } } }, 'Resume'),
      stripEls.toMap,
      h('button.btn.btn-small', { type: 'button', on: { click: manualSave } }, 'Save now'),
      h('button.btn.btn-small', { type: 'button', on: { click: () => App.showTab('board') } }, 'Job Board'),
      h('button.btn.btn-small', { type: 'button', on: { click: () => App.showTab('settings') } }, 'Settings'));
    renderWhere();
  }

  /** The key hints follow what is on screen: the World Map has its own controls. */
  function renderKeys() {
    if (!stripEls) return;
    const onMap = App.playState === 'map' && gameHas('toMap');
    const mode = onMap ? 'map' : 'level';
    if (stripEls.keysFor === mode) return;
    stripEls.keysFor = mode;
    const key = (k) => h('kbd', k);
    const fs = App.mock ? null : h('span', key('F11'), ' full screen');
    if (onMap) {
      UI.replace(stripEls.keys,
        h('span', key('\u2190'), key('\u2192'), ' choose a level'),
        h('span', key('Enter'), ' play'),
        h('span', key('M'), ' mute'),
        fs);
    } else {
      UI.replace(stripEls.keys,
        h('span', key('\u2190'), key('\u2192'), ' move'),
        h('span', key('Z'), ' jump'),
        h('span', key('\u2193'), ' duck'),
        h('span', key('\u2193'), '+', key('Z'), ' drop down'),
        h('span', key('X'), ' attack'),
        h('span', key('\u2191'), key('\u2193'), '+', key('X'), ' aim up / down'),
        h('span', key('C'), ' special'),
        h('span', key('1'), '\u2013', key('4'), ' items'),
        h('span', key('E'), ' interact'),
        h('span', key('Esc'), ' pause'),
        h('span', key('M'), ' mute'),
        fs);
    }
  }

  let pausedTimer = null;
  function showPaused() {
    if (!stripEls) return;
    // "Return to map" only makes sense inside a level, and only if the engine has a map.
    stripEls.toMap.hidden = !gameHas('toMap') || App.playState === 'map';
    stripEls.paused.hidden = false;
    clearInterval(pausedTimer);
    pausedTimer = setInterval(() => {
      const p = gameCall('isPaused');
      if (p === false) hidePaused();
    }, 400);
  }
  function hidePaused() {
    clearInterval(pausedTimer);
    if (stripEls) stripEls.paused.hidden = true;
  }

  function returnToMap() {
    hidePaused();
    if (!gameHas('toMap')) return;
    gameCall('toMap');
    if (gameCall('isPaused') === true) gameCall('resume');
    App.focusGame();
  }
  App.returnToMap = returnToMap;

  /** Enter a level directly (Quests panel "Play"). */
  App.playZone = function (zoneId) {
    if (!gameHas('playZone') || !App.gameMounted) {
      UI.toast('This version of the game cannot jump straight to a level.', { kind: 'bad' });
      return;
    }
    if (!App.data.zones.some((z) => z.id === zoneId)) return;
    hidePaused();
    gameCall('playZone', zoneId);
    if (gameCall('isPaused') === true) gameCall('resume');
    App.focusGame();
  };

  function worldSummary(zones) {
    const open = zones.filter((x) => !x.cleared).length;
    return `${UI.plural(zones.length, 'level', 'levels')}${open ? ` \u00b7 ${open} not yet cleared` : ' \u00b7 all cleared'}`;
  }

  function renderWhere() {
    if (!stripEls || !App.data) return;
    renderKeys();
    const zones = App.data.zones;
    const z = zones.find((x) => x.id === App.currentZoneId);
    const st = App.playState;
    const sub = (text) => h('span.where-sub', text);
    if (st === 'town') {
      UI.replace(stripEls.where, `Resting at ${App.townName}`, sub('Sharpen your weapon with scrap at the smith; spend coins at the merchant.'));
    } else if (st === 'complete' && z) {
      UI.replace(stripEls.where, 'Level complete', sub(C.zoneFullName(z)));
    } else if ((st === 'playing' || st === 'complete') && z) {
      UI.replace(stripEls.where, `Playing: ${C.zoneFullName(z)}`);
    } else if (!zones.length) {
      UI.replace(stripEls.where, st === 'map' ? 'World map' : 'Your world map', sub('Just a campfire and a locked gate so far. Log a real application to open the path.'));
    } else if (st === 'map') {
      UI.replace(stripEls.where, 'World map', sub(worldSummary(zones)));
    } else {
      UI.replace(stripEls.where, 'Your world map', sub(worldSummary(zones)));
    }
  }

  // ------------------------------------------------------------------ tabs
  App.showTab = function (name, opts) {
    App.tab = name;
    window.JQPanels.select(name, opts && opts.focus !== false);
  };
  App.pulseTab = function (name) {
    const t = document.querySelector(`.tab[data-tab="${name}"]`);
    if (!t) return;
    t.classList.remove('pulse');
    void t.offsetWidth;
    t.classList.add('pulse');
  };

  App.render = function () {
    if (App.screen !== 'main' || !App.data) return;
    renderTop();
    renderWhere();
    window.JQPanels.render();
  };

  // ================================================================== engine events
  function onGameEvent(evt) {
    if (!evt || typeof evt !== 'object') return;
    try {
      switch (evt.type) {
        case 'ready':
        case 'started':
          break;
        case 'gateInteract':
          App.showTab('board', { focus: false });
          App.pulseTab('board');
          UI.toast('The gate is locked. Send a real application to open the path!', { kind: 'gold' });
          break;
        case 'mapOpened':
          App.playState = 'map';
          App.currentZoneId = null;
          renderWhere();
          break;
        case 'townEntered':
          App.playState = 'town';
          App.townName = String(evt.name || 'a rest stop');
          App.currentZoneId = null;
          renderWhere();
          break;
        case 'heroChanged':
          // the player picked another class on the World Map: keep it in the save (the engine already swapped it)
          if (C.CLASSES[evt.cls] && evt.cls !== App.data.hero.cls) {
            App.data.hero = { ...App.data.hero, cls: evt.cls };
            App.commit({ hero: false });
            UI.toast(`Now playing as a ${C.CLASSES[evt.cls].name}.`, { kind: 'good' });
          }
          break;
        case 'stash':
          // coins, scrap, the smith's upgrades or the hotbar changed: keep them in the save
          if (evt.stash && typeof evt.stash === 'object') { App.data.stash = evt.stash; App.touch(); }
          break;
        case 'zoneEntered':
          App.playState = 'playing';
          App.currentZoneId = evt.zoneId || null;
          renderWhere();
          break;
        case 'levelExited':
          // After a completed level the results screen may still be up; 'resultsClosed' / 'mapOpened' end it.
          if (!(evt.reason === 'complete' && App.playState === 'complete')) {
            App.playState = 'map';
            App.currentZoneId = null;
          }
          renderWhere();
          break;
        case 'zoneCleared':
          onZoneCleared(evt);
          // Only engines with a results screen (showRewards) hold the "Level complete" state.
          if (gameHas('showRewards')) {
            App.playState = 'complete';
            App.currentZoneId = evt.zoneId || App.currentZoneId;
          }
          renderWhere();
          break;
        case 'resultsClosed':
          App.playState = 'map';
          App.currentZoneId = null;
          renderWhere();
          break;
        case 'bossDefeated': {
          UI.toast(`You defeated the ${C.bossName(evt.boss)}!`, { kind: 'gold' });
          break;
        }
        case 'menu':
          showPaused();
          break;
        case 'screen': // the picture's settings (T, or the game's settings menu), remembered in the save as mute is
          for (const k of ['tv', 'shake', 'flash', 'tips']) if (evt[k] !== undefined) App.data.settings[k] = evt[k];
          App.touch(); if (App.tab === 'settings') window.JQPanels.render();
          break;
        case 'mute':
        case 'audio': {
          // Optional (not in the core contract): the engine reports an in-game mute (M key)
          // so the choice is remembered in the save.
          const s = App.data.settings;
          if (typeof evt.muted === 'boolean') s.muted = evt.muted;
          if (Number.isFinite(evt.musicVolume)) s.musicVolume = Math.max(0, Math.min(1, evt.musicVolume));
          if (Number.isFinite(evt.sfxVolume)) s.sfxVolume = Math.max(0, Math.min(1, evt.sfxVolume));
          App.touch();
          if (App.tab === 'settings') window.JQPanels.render();
          break;
        }
        default:
          break;
      }
    } catch (err) {
      console.error('Error handling game event', evt && evt.type, err);
    }
  }

  /** Exposed so the integrator can simulate engine events while testing. */
  App.handleGameEvent = onGameEvent;

  /**
   * A level was completed (SPEC 5 + 7.5). Rewards are for the first clear only:
   * level clear 20 + coins (max 50) + 40 for a boss level, + 25 for a met challenge, relic rolls as before.
   * Record the deeds, update the zone, autosave + setWorld, then hand the results to the engine's
   * LEVEL COMPLETE screen (showRewards). Older engines without that screen get toasts and the loot popup.
   */
  function onZoneCleared(evt) {
    const z = App.data.zones.find((x) => x.id === evt.zoneId);
    if (!z) return;
    const screen = gameHas('showRewards');
    const t = Number(evt.time);
    if (Number.isFinite(t) && t > 0) {
      const rounded = Math.round(t * 10) / 10;
      z.bestTime = z.bestTime ? Math.min(z.bestTime, rounded) : rounded;
    }
    const got = Math.max(0, Math.round(Number(evt.coins) || 0));
    z.bestCoins = Math.max(Number(z.bestCoins) || 0, got);
    if (Number.isFinite(Number(evt.coinsTotal)) && Number(evt.coinsTotal) > 0) z.coinsTotal = Math.round(Number(evt.coinsTotal));
    if (evt.challengeMet) z.challengeMet = true; // the star stays once earned; the +25 is first clear only

    if (z.cleared) {
      App.commit({ world: true });
      if (screen) {
        gameCall('showRewards', { firstClear: false, xp: 0, breakdown: [], relic: null, levelUp: null, totalXp: C.xpTotal(App.data.deeds) });
      } else {
        UI.toast(`Cleared ${C.zoneFullName(z)} again${Number.isFinite(t) ? ` in ${Math.round(t)}s` : ''}. Rewards are for the first clear only.`);
      }
      return;
    }

    z.cleared = true;
    z.firstClearAt = Date.now();
    const levelBefore = heroLevel();
    const bossZone = z.milestone === 'interview' || (!!z.boss && z.boss !== 'ghost');
    const coins = Math.min(50, got);
    const xp = 20 + coins + (bossZone ? 40 : 0);
    let over = bossZone ? { min: 'epic' } : null;
    if (z.milestone === 'rejected') over = { drop: 1, forged: true }; // the forge always gives a forged relic
    // With the results screen the relic and level-up are shown in the game, not in HTML popups/toasts.
    const quiet = { silent: true, noLoot: screen, noLevelToast: screen };
    if (!screen) returnFocusAfterLoot = true;
    const breakdown = [{ label: 'Level clear', xp: 20 }];
    if (coins > 0) breakdown.push({ label: 'Coins', xp: coins });
    if (bossZone) breakdown.push({ label: 'Boss defeated', xp: 40 });
    const deeds = [App.addDeed('clear', {
      xp, questId: z.questId, note: C.zoneFullName(z), rollOver: over, from: `First clear: ${C.zoneFullName(z)}`, ...quiet,
    })];
    if (evt.challengeMet) {
      const ch = C.CHALLENGE_TEXT[z.challenge && z.challenge.type] || 'Challenge';
      deeds.push(App.addDeed('challenge', {
        questId: z.questId,
        note: `${ch} \u2014 ${C.zoneFullName(z)}`,
        from: `Challenge met: ${ch}`,
        ...quiet,
      }));
      breakdown.push({ label: 'Challenge met', xp: deeds[1].xp });
    }
    const totalGain = deeds.reduce((a, d) => a + d.xp, 0);
    App.commit({ world: true });

    if (screen) {
      const levelAfter = heroLevel();
      gameCall('showRewards', {
        firstClear: true,
        xp: totalGain,
        breakdown,
        relic: bestRelic(deeds.map((d) => d.drop)),
        levelUp: levelAfter > levelBefore ? { level: levelAfter, title: C.title(levelAfter) } : null,
        totalXp: C.xpTotal(App.data.deeds),
      });
    } else {
      UI.toast(`Level cleared! +${xp} XP${evt.challengeMet ? ` \u00b7 challenge met +${totalGain - xp} XP` : ''}`, { kind: 'gold' });
    }
  }

  /** The best of several relic drops, as { id, name, rarity } (forged counts as the top rarity), or null. */
  function bestRelic(ids) {
    let best = null;
    for (const id of ids) {
      const it = id && C.ITEM[id];
      if (!it) continue;
      if (!best || C.RARITY_ORDER.indexOf(it.r) > C.RARITY_ORDER.indexOf(C.ITEM[best].r)) best = id;
    }
    return best ? { id: best, name: C.ITEM[best].n, rarity: C.ITEM[best].r } : null;
  }
  App.bestRelic = bestRelic;

  // ================================================================== deeds, loot, level-ups
  function unclaimedByBounty() {
    const m = {};
    for (const b of App.data.bounties) m[b.id] = C.bountyProgress(b, App.data.deeds, App.data.claims).unclaimed;
    return m;
  }

  /**
   * Add a deed (XP, relic roll). opts: { questId, xp, note, rollOver, from, silent, drop, noLoot, noLevelToast }
   * silent: no "+XP" toast. noLoot: no loot popup (the relic still goes into the vault).
   * noLevelToast: no level-up toast (the caller shows the level-up itself).
   * Returns the deed. Caller commits.
   */
  App.addDeed = function (type, opts) {
    const o = opts || {};
    const D = C.DEEDS[type];
    if (!D) throw new Error(`Unknown deed ${type}`);
    const before = heroLevel();
    const bountiesBefore = unclaimedByBounty();
    const drop = o.drop !== undefined ? o.drop : C.roll(type, App.data.deeds, o.rollOver);
    const deed = {
      id: C.uid(), type, at: Date.now(), questId: o.questId || null,
      xp: o.xp !== undefined ? o.xp : D.xp, drop: drop || '', note: o.note || '',
    };
    App.data.deeds.push(deed);
    const after = heroLevel();
    if (!o.silent) UI.toast(`+${deed.xp} XP \u00b7 ${D.label}`, { kind: 'good' });
    if (after > before && !o.noLevelToast) {
      setTimeout(() => UI.toast(`Level up! You are now level ${after}: ${C.title(after)}.`, { kind: 'gold', timeout: 6000 }), 400);
    }
    if (deed.drop && !o.noLoot) App.showLoot(deed.drop, o.from || D.label);
    const bountiesAfter = unclaimedByBounty();
    for (const b of App.data.bounties) {
      if ((bountiesAfter[b.id] || 0) > (bountiesBefore[b.id] || 0)) {
        setTimeout(() => {
          UI.toast(`Bounty earned: ${b.title} \u2014 ${b.reward}`, { kind: 'gold', action: { label: 'View', fn: () => App.showTab('bounties') } });
        }, 700);
      }
    }
    return deed;
  };

  /** Strike a deed from the chronicle. */
  App.strikeDeed = function (id) {
    const i = App.data.deeds.findIndex((d) => d.id === id);
    if (i < 0) return;
    App.data.deeds.splice(i, 1);
    App.commit();
    UI.toast('Struck from the chronicle. Quests and levels are unchanged.');
  };

  // ------------------------------------------------------------------ loot dialog (queued)
  const lootQueue = [];
  let returnFocusAfterLoot = false;
  App.showLoot = function (itemId, from, view) {
    if (!C.ITEM[itemId]) return;
    lootQueue.push({ itemId, from, view: !!view });
    const dlg = document.getElementById('lootDialog');
    if (!dlg.open) showNextLoot();
  };
  function showNextLoot() {
    const next = lootQueue.shift();
    const dlg = document.getElementById('lootDialog');
    if (!next) {
      if (returnFocusAfterLoot && App.screen === 'main') App.focusGame();
      returnFocusAfterLoot = false;
      return;
    }
    const it = C.ITEM[next.itemId];
    document.getElementById('lootFrom').textContent = next.view ? 'From your vault' : `Loot! ${next.from || ''}`;
    UI.replace(document.getElementById('lootArt'), UI.icon(it.i, '', `var(--${it.r})`));
    document.getElementById('lootName').textContent = it.n;
    const chip = document.getElementById('lootRarity');
    chip.textContent = it.r;
    chip.style.color = `var(--${it.r})`;
    chip.style.borderColor = `var(--${it.r})`;
    document.getElementById('lootFlavor').textContent = it.f;
    document.getElementById('lootOk').textContent = next.view ? 'Close' : 'Into the vault';
    UI.openDialog(dlg);
    document.getElementById('lootOk').focus();
  }
  document.getElementById('lootOk').addEventListener('click', () => document.getElementById('lootDialog').close());
  document.getElementById('lootDialog').addEventListener('close', () => setTimeout(showNextLoot, 120));

  // ================================================================== quests + milestones
  App.findQuest = (id) => App.data.quests.find((q) => q.id === id);

  function newQuest(fields) {
    const now = Date.now();
    return {
      id: C.uid(),
      postingId: fields.postingId || null,
      company: String(fields.company || '').trim().slice(0, 120) || 'Unknown company',
      role: String(fields.role || '').trim().slice(0, 160),
      url: UI.httpsUrl(fields.url),
      stage: 'accepted',
      rounds: 0,
      contacts: '',
      notes: String(fields.notes || '').slice(0, 4000),
      createdAt: now,
      updatedAt: now,
      history: [{ stage: 'accepted', at: now }],
      docs: [],
    };
  }

  App.acceptPosting = function (postingId) {
    const p = App.data.board.find((x) => x.id === postingId);
    if (!p) return null;
    p.status = 'accepted';
    const q = newQuest({ postingId: p.id, company: p.company, role: p.title, url: p.url });
    App.data.quests.unshift(q);
    App.commit();
    UI.toast(`Quest accepted: ${q.company}. Apply for real, then log it in Quests.`, {
      kind: 'good', action: { label: 'Open Quests', fn: () => App.showTab('quests') },
    });
    return q;
  };

  App.addQuest = function (fields, alreadyApplied) {
    const q = newQuest(fields);
    App.data.quests.unshift(q);
    if (alreadyApplied) {
      App.logMilestone(q.id, 'applied');
    } else {
      App.commit();
      UI.toast(`Quest added: ${q.company}.`, { kind: 'good' });
    }
    return q;
  };

  App.removeQuest = function (id) {
    const i = App.data.quests.findIndex((q) => q.id === id);
    if (i < 0) return;
    const [q] = App.data.quests.splice(i, 1);
    if (q.postingId) {
      const p = App.data.board.find((x) => x.id === q.postingId);
      if (p && p.status === 'accepted') p.status = 'dismissed';
    }
    App.commit();
    UI.toast(`Quest removed. Its XP and levels stay on your map.`);
  };

  function planZone(args) {
    let plan = null;
    const g = engine();
    if (g && typeof g.planZone === 'function') {
      try {
        plan = g.planZone(args);
      } catch (err) {
        console.error('JQGame.planZone failed, using the local planner:', err);
      }
    }
    if (!plan || typeof plan !== 'object' || !plan.biome) plan = C.planZoneLocal(args);
    return plan;
  }

  function makeZone(q, milestone) {
    const zones = App.data.zones;
    const seq = zones.length ? Math.max(...zones.map((z) => Number(z.seq) || 0)) + 1 : 0;
    const seed = C.seed32();
    const round = milestone === 'interview' ? q.rounds : 0;
    const plan = planZone({ milestone, round, company: q.company, seq, seed, prevZones: JSON.parse(JSON.stringify(zones)) });
    return {
      id: C.uid(),
      seq,
      questId: q.id,
      company: q.company,
      milestone,
      round,
      seed: Number.isFinite(plan.seed) ? plan.seed >>> 0 : seed,
      biome: plan.biome,
      modifiers: Array.isArray(plan.modifiers) ? plan.modifiers : [],
      challenge: plan.challenge && typeof plan.challenge === 'object' ? plan.challenge : { type: 'nodamage' },
      boss: plan.boss || null,
      name: typeof plan.name === 'string' ? plan.name.slice(0, 80) : '',
      cleared: false,
      firstClearAt: null,
      bestTime: null,
    };
  }

  /** Log a real milestone on a quest: deed + XP + relic roll, a new level (zone), autosave. */
  App.logMilestone = function (questId, stage) {
    const q = App.findQuest(questId);
    if (!q || !C.MILESTONE_DEED[stage]) return;
    const snapshot = JSON.parse(JSON.stringify(q));
    const now = Date.now();
    if (stage === 'interview') q.rounds = (q.rounds || 0) + 1;
    q.stage = stage;
    q.updatedAt = now;
    q.history.push({ stage, at: now });
    const type = C.MILESTONE_DEED[stage];
    const label = q.role ? `${q.company} \u2014 ${q.role}` : q.company;
    const deed = App.addDeed(type, { questId: q.id, note: label, from: `${C.DEEDS[type].label} (${q.company})`, silent: true });
    const zone = makeZone(q, stage);
    App.data.zones.push(zone);
    App.commit({ world: true });
    const extra = stage === 'rejected' ? ' A forge level awaits.' : stage === 'offer' ? ' The golden castle rises!' : '';
    UI.toast(`+${deed.xp} XP \u00b7 New level unlocked: ${C.zoneFullName(zone)}.${extra}`, {
      kind: 'gold',
      action: { label: 'Undo', fn: () => undoMilestone(q.id, snapshot, deed.id, zone.id) },
    });
  };

  function undoMilestone(questId, snapshot, deedId, zoneId) {
    const i = App.data.quests.findIndex((q) => q.id === questId);
    if (i >= 0) App.data.quests[i] = snapshot;
    App.data.deeds = App.data.deeds.filter((d) => d.id !== deedId);
    App.data.zones = App.data.zones.filter((z) => z.id !== zoneId);
    if (App.currentZoneId === zoneId) App.currentZoneId = null;
    App.commit({ world: true });
    UI.toast('Undone. The milestone, its XP and its level were removed.');
  }

  // ================================================================== Claude
  App.refreshKey = refreshKey;
  async function refreshKey() {
    try {
      const res = await jq.hasApiKey();
      App.hasKey = !!(res && res.ok && res.hasKey);
    } catch {
      App.hasKey = false;
    }
    App.render();
  }

  if (jq && typeof jq.onClaudeProgress === 'function') {
    jq.onClaudeProgress((p) => {
      if (!p || !p.op) return;
      App.progress[p.op] = String(p.text || '');
      window.JQPanels.progress(p.op);
    });
  }

  App.cancelClaude = async function () {
    try { await jq.cancelClaude(); } catch { /* ignore */ }
  };

  App.knownUrls = function () {
    const urls = new Set();
    for (const p of App.data.board) if (p.url) urls.add(p.url);
    for (const q of App.data.quests) if (q.url) urls.add(q.url);
    return [...urls];
  };

  App.scout = async function () {
    if (App.busy.scout) return;
    App.busy.scout = true;
    App.progress.scout = 'Starting…';
    App.render();
    const model = App.data.settings.model;
    const forData = App.data;
    let res;
    try {
      res = await jq.scoutJobs({ search: App.data.hero.search, knownUrls: App.knownUrls(), model });
    } catch (err) {
      res = { ok: false, error: { message: String(err && err.message) } };
    }
    App.busy.scout = false;
    App.progress.scout = '';
    if (App.data !== forData) return; // the player switched saves meanwhile
    if (!res || !res.ok) {
      const e = (res && res.error) || {};
      if (e.code === 'auth' || e.code === 'no_key') refreshKey();
      if (e.code !== 'cancelled') {
        UI.toast(e.message || 'Scouting failed.', { kind: 'error' });
        App.lastScout = { error: e.message || 'Scouting failed.', at: Date.now() };
      }
      App.render();
      return;
    }
    const now = Date.now();
    const known = new Set(App.knownUrls());
    let added = 0;
    for (const j of res.jobs || []) {
      if (!UI.httpsUrl(j.url) || known.has(j.url)) continue;
      known.add(j.url);
      App.data.board.push({
        id: C.uid(), title: j.title, company: j.company, location: j.location, url: j.url, salary: j.salary,
        summary: j.summary, posted: j.posted, match: Math.max(0, Math.min(100, Math.round(Number(j.match) || 0))), why: j.why,
        source: 'claude', foundAt: now, status: 'open',
      });
      added++;
    }
    App.lastScout = { added, cost: res.cost, searches: res.usage && res.usage.searches, at: now };
    App.commit();
    UI.toast(added ? `Claude found ${UI.plural(added, 'new posting', 'new postings')}.` : 'No new postings this time. Try broadening your hero sheet.', { kind: added ? 'good' : undefined });
  };

  // ================================================================== keyboard isolation + shortcuts
  // Typing in the panels must never reach the game: stop key events from bubbling out of the UI.
  function isolateKeys(el) {
    for (const type of ['keydown', 'keyup', 'keypress']) el.addEventListener(type, (e) => e.stopPropagation());
  }
  ['topbar', 'panel', 'gameStrip', 'screen-create', 'screen-slots', 'lootDialog', 'confirmDialog', 'toasts']
    .forEach((id) => { const el = document.getElementById(id); if (el) isolateKeys(el); });

  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 's') {
      e.preventDefault();
      if (App.screen === 'main') manualSave();
    }
  }, true);

  // Clicking the game gives it keyboard focus.
  const canvas = document.getElementById('game');
  canvas.addEventListener('mousedown', () => setTimeout(App.focusGame, 0));
  canvas.addEventListener('focus', () => hidePaused());

  // Flush the save before the window closes (Electron asks first).
  if (jq && typeof jq.onBeforeClose === 'function') {
    jq.onBeforeClose(async () => {
      try {
        if (App.data && App.slot) await App.saveNow();
      } finally {
        jq.closeReady();
      }
    });
  }
  window.addEventListener('beforeunload', () => {
    if (App.mock && App.data && App.slot && App.dirty) jq.save(App.slot, App.data);
  });

  // ================================================================== boot
  async function boot() {
    if (!jq) {
      document.body.textContent = 'Job Quest could not start: the app bridge is missing.';
      return;
    }
    if (App.mock) document.body.appendChild(h('div.dev-badge', 'Browser preview \u00b7 mock data'));
    try {
      const info = await jq.getAppInfo();
      if (info && info.ok) App.appInfo = info;
    } catch { /* ignore */ }
    showSlots();
  }
  boot();
})();
