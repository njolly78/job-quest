# Job Quest — game engine (`renderer/game/`)

A 16-bit style side-scroller drawn entirely in code (no image, font or sound files, no network).
It renders at 320×180 and is integer-scaled with letterboxing onto the app's `<canvas>`.

## Files

| File | What it is |
| --- | --- |
| `index.js` | **The only file the app includes.** Built bundle that defines `window.JQGame` synchronously when it loads. Plain ES2019 script, no modules, works under `file://`. Committed — do not edit by hand. |
| `build.js` | `node renderer/game/build.js` concatenates `src/*.js` (in name order) into one IIFE (`'use strict'`) and escapes every non-ASCII character as `\uXXXX`, so the bundle works whatever charset it is served with. |
| `src/00-core.js` | Constants (320×180, 16 px tiles, 14 rows), physics constants, seeded RNG (mulberry32 + FNV hash), colour and canvas helpers, Bayer dithering, banner colour from company name. |
| `src/01-font.js` | Two pixel fonts (5×7 and 3×5) and the text renderer (outline, align, wrap, fit). |
| `src/10-audio.js` | WebAudio chiptune: pulse/triangle/noise voices, ~45 SFX, procedurally composed looping themes (title, 7 biomes, boss, forge, golden-castle finale) and a one-shot fanfare. Starts only after the first key press or click. |
| `src/20-heroes.js` | The 5 hero classes as paper-doll pixel art, drawn in a 32x32 frame inside a 48x48 sprite so poses can reach 8 px past it (HERO_PAD; the body is unchanged), lit from the front: main tones plus DD (deep shadow), D, M and L (lit) in HERO_PAL (idle, an 8-frame run built from RUN_LEG and stepped by the ground covered, a class's own version of a pose in HERO_CLASS_POSES, jump, fall, attacks and each class's three-hit combo string, every hit its own poses, ending where the next starts, specials, hurt, glide, kick…), plus `drawHeroPreview`. |
| `src/21-monsters.js` | Enemies (ATS Slime, Ghosting Ghost, Auto-Reject Bot, Buzzword Bat, Lowball Goblin), the 5 interview bosses, the hunt ghost, projectiles. |
| `src/22-props.js` | Exit arch, portcullis, start post, signs, dummies, anvil, forge, pedestal + crown, torches, hearts, class icons; animated flames and banners. |
| `src/23-sprites2.js` | Revision 2 sprites: the new enemies, hazard parts, World Map icons (flag, tower, castle, anvil, gate, sign), stars, medal, boss faces, modifier icons, shield icons. |
| `src/30-biomes.js` | 7 biomes (forest, caves, desert, snow, swamp, sky, autumn) plus Unemployment Hell (`hell`, the standalone campaign's only, never rolled): palettes, enemy weights, ambient particles, decorations; tilesets; boss names; zone titles. |
| `src/31-layers.js` | Dithered skies and 3 parallax layers per biome, the golden-castle backdrop, ambient particles. |
| `src/40-plan.js` | `planZone` and the deterministic level generator (one level per zone, hazard sections, stacked platforms, the water cooler and vending machine outside each boss arena), plus `verifyJumpPhysics` and `verifyLevelGeo`. |
| `src/41-maps.js` | Levels drawn by hand (the standalone campaign's, `renderer/standalone/maps.js`): the letters, a map turned into a level's geometry, and the check that the slowest class can finish it. A map can be taller than 14 rows; the world is as tall as its map (`setWorldRows`). |
| `src/50-entities.js` | Hero movement and class kits, damage/respawn rules, projectiles, enemy AI and drawing. |
| `src/54-armor.js` | Hits bouncing off armor: the flash, the ring, the hero thrown back, arrows tumbling away. An armored target's `hit()` returns `armorCue(...)`. |
| `src/55-bosses.js` | Boss state machines (Imp, Hydra, Golem, Dragon, Lich, hunt Ghost). |
| `src/58-economy.js` | The economy: breakable vases, crates, boxes and barrels with a drop table (scrap 50%, coin 30%, heart 20%), the saved stash (purse coins, scrap, blacksmith upgrades, snacks), the daily breakable restock, hero damage with the smith's +25% (`heroDmg`), enemy health scaling (`hpScale`, up to 3×), enemy health bars. |
| `src/58-snacks.js` | The company thermos (drinking, its upgrades), the water cooler and the time clocks, the vending machines and their four snacks, coins in hand until they are banked, the place kept at a cooler, the capsule after five losses to a boss; and how all of it is drawn. |
| `src/66-town.js` | Rest stops after every 5th level (town, inn, farm, camp): layout and buildings, 2–5 villagers with up to 8 speech-bubble lines each, 5 blacksmiths, a vending machine, the smith's menu, the map's town node and card. |
| `src/56-hazards.js` | Biome hazards (stalactites, crumbling ledges, rolling logs, quicksand, ice, geysers, lily pads, lightning, blades, lava…): placement, update, collision, drawing. |
| `src/56-rising.js` | Lava that climbs after the hero in a drawn map (`rise`), and the hatch that shuts on it. |
| `src/59-printer.js` | The printer, Level 2's mini boss (map letter `P`): waking it, its attacks, its case, the wreck, the roller shutter. Rough art. |
| `src/59-slots.js` | Level 2's mail slots and tube: posting, the pages in flight, the stack. |
| `src/59-mailroom.js` | Level 3's flooded mailroom: crates, flood water, vents, the clerk, the lights, the ghost's ticks, the pigeonholes. Rough art. |
| `src/60-world.js` | Levels: zones → levels (`buildSegs`), entering and leaving a level, runtime state, fights (boss full reset when the hero tries again after a death), clears, interactions, `setWorld` handling. |
| `src/62-death.js` | The death screen (try again, restart the level, return to map). |
| `src/63-training.js` | The training room (dev harness only, `G.training`): the level being played turned into a flat walled room, dummies that stand still, live foes, respawning, the damage readout and the on-screen key list. |
| `src/65-map.js` | The World Map: terrain, path, level nodes, info card, hero walking between nodes, "New level unlocked!", the gate to the Job Board. |
| `src/70-render.js` | All drawing inside a level: parallax, tiles, props, hazards, night lighting, rain, the Reorg Warlock's spell, HUD, name cards, pause and title screens. |
| `src/75-results.js` | The Level Complete screen: tallies, the rewards panel (from `showRewards`), relic reveal, level up. |
| `src/76-settings.js` | The settings menu (pause screen, or `openSettings`): TV look, sound, screen shake, flashes, tips, full screen. |
| `src/77-scene.js` | The campaign's opening: the hero waking up, the Lost & Found's class stands, the card of each class's moves (`RACK_MOVES`: keep it true when a move changes) and the gate that commits. |
| `src/78-window.js` | The windows a page asks for, drawn by the game: story scenes over the map (`showStory`), questions, a name field and menus (`ask`). |
| `src/80-api.js` | Keyboard input, fixed 60 Hz loop and state machine (title → map → level → results), camera, music choice, and the public `window.JQGame` API. |
| `dev.html` | Stand-alone test harness (see below). |

After changing anything in `src/`, run `node renderer/game/build.js` and commit the new `index.js`.

## API (`window.JQGame`)

```js
planZone({ milestone, round, company, seq, seed, prevZones, biome })
  // -> { biome, modifiers, challenge, boss, seed, name }   (pure, deterministic; `biome` sets the area instead of
  //    rotating it, for the standalone campaign's climb. `biome: 'hell'` is Unemployment Hell, the campaign's
  //    bottom: it is never in the rotation, so only a host that asks for it gets it)
parTime(milestone, seed)          // speed-challenge par in seconds, from the level's current length (2x since 2026-12-18)
drawHeroPreview(canvas, cls, t)   // idle animation; t = integer frame counter, or seconds (fractional)
mount(canvas, { onEvent, text, pauseMenu })  // engine owns the loop, keyboard (only while the canvas has focus) and audio.
                                  // text (optional): { subtitle, gateMessage, gateLine, gateHint, gateAction } replace
                                  // the title's "A JOB SEARCH ADVENTURE" and the locked gate's job-board lines
                                  // ('' hides gateAction). The job tool passes none.
                                  // pauseMenu (optional): [{ id, label }], one button of the page's own on the pause
                                  // screen (the campaign's SAVES); choosing it sends { type: 'pauseMenu', id }
setText(text)                     // the same texts, changed later (only the keys given)
setHeroLook(look)                 // 'classic' (default) or 'office': every class as the same office worker (white
                                  // shirt, black tie, slacks) with its class gear on top (the standalone campaign).
                                  // Any time, before or after mount; drawHeroPreview uses it too
setHero({ name, cls, level })     // class change swaps the hero in place; a higher level plays a level-up flourish
setWorld(zones)                   // full zone list; call after load and after every change. A zone's optional
                                  // `title` replaces the engine's level name (the campaign's hell basements)
start()                           // title screen shows "Press Start"; Enter/Space/click opens the World Map
pause(), resume(), isPaused()
showRewards({ firstClear, xp, breakdown: [{ label, xp }], relic: { id, name, rarity } | null,
              levelUp: { level, title } | null, totalXp })
                                  // fills the Level Complete screen's rewards panel (call it from zoneCleared)
toMap()                           // leave the level (or the results screen) and show the World Map
playZone(zoneId)                  // enter that level from anywhere; false for an unknown id
setAudio({ muted, musicVolume, sfxVolume })   // volumes 0..1
setScreen({ tv, shake, flash, tips })   // the picture: TV look 0..100 (40 the standard), shake 0..100, flash 'full' | 'soft', tips true | false; each optional (the old { crt: 'off' | 'light' | 'full' } still works)
openSettings()                    // the settings menu, over whatever is showing
ask({ title, text, buttons, cancel, input, list, dark })   // a question in a window of the game's (78-window.js); a promise
                                  // of { id, value }. list: the buttons one under the other, as a menu
showStory({ title, text, lines, biome, castle, ring, rest })   // a story scene over the World Map; a promise of true when read
checkMap(map)                     // what's wrong with a hand-drawn map (41-maps.js); problems: [] if nothing
setStash({ coins, scrap, smith, snacks, place, falls }) // the economy from the save; call after load. An old save's hotbar comes back as coins
setKit({ flask: 1-3, snacks: [ids] })         // how far the thermos is upgraded, and what the machines hold (58-snacks.js)
getStash()                                    // a copy of the current stash
focus()                           // give keyboard focus back to the canvas
destroy()                         // stops the loop and audio, removes every listener, resets all state
```

`mount → destroy → mount` on the same canvas is supported (the app does this when switching save slots).
`drawHeroPreview` only uses a per-class sprite cache; it never touches the mounted game.

### Events (`onEvent(evt)`)

```js
{ type: 'ready' }                       // after mount (next microtask)
{ type: 'started' }                     // player pressed start on the title screen
{ type: 'mapOpened' }                   // the World Map is showing
{ type: 'gateInteract' }                // chose the gate at the end of the map (at most once per second)
{ type: 'zoneEntered', zoneId }
{ type: 'townEntered', townId, name, kind }   // a rest stop ('town'|'inn'|'farm'|'camp'); leaving sends levelExited
{ type: 'heroChanged', cls }           // the player picked another class on the World Map (C): save it; the engine already swapped
{ type: 'stash', stash }                // coins, scrap, smith upgrades, snacks, the place kept at a cooler or today's broken breakables changed: save it (setStash shape)
{ type: 'levelExited', zoneId, reason } // reason: 'map' (left early) or 'complete'
{ type: 'zoneCleared', zoneId, firstClear, time, coins, coinsTotal, damageTaken, challengeMet, newBestTime }
{ type: 'resultsClosed', zoneId }       // the player closed the Level Complete screen
{ type: 'bossDefeated', zoneId, boss }  // boss: 'imp'|'hydra'|'golem'|'dragon'|'lich', or 'ghost' for a hunt
{ type: 'menu' }                        // Esc: the game is now paused
{ type: 'pauseMenu', id }               // the page's own button on the pause screen (mount's pauseMenu)
{ type: 'audio', muted, musicVolume, sfxVolume }   // optional: player pressed M
{ type: 'screen', tv, shake, flash, tips }   // a picture setting changed (T, or the settings menu): save it
{ type: 'sceneSeen', id }               // a zone with intro: { scene: true } finished (or skipped) its opening scene
{ type: 'classPicked', cls }            // a zone with intro: { pick: true }: the hero left the Lost & Found with a class
```

Events are queued and delivered after each update step, so handlers may call `setWorld`, `setHero`, etc. directly.
The engine never saves anything. `zoneCleared.firstClear` is true when the zone was not already `cleared`;
replays report `firstClear: false`. Until the app writes `cleared: true` back through `setWorld`, the engine
remembers the clear locally so the same run is not reported twice.

After `zoneCleared` the Level Complete screen tallies coins, time, damage and the challenge. If `showRewards`
has not arrived within 1.5 s the screen goes on without the rewards panel and adds it when it arrives.
Enter/Space/Z/X/E/click closes it (`levelExited` reason `'complete'`, then `resultsClosed`, then `mapOpened`).

### The economy and towns (2026-12-18)

- **Breakables** sit on flat ground about every 7–19 tiles (vase and box break in 1 hit, crate and barrel in 2). Each drops
  scrap (50%), a coin (30%) or a heart (20%), rolled when it breaks. Drops pop out and drift to the hero.
  **Daily restock:** a level's breakables refill once a day (local time). The ones broken today stay broken, as a low
  pile of shards, when the level is replayed, so players can farm a little by replaying levels but not forever.
  Recorded in `stash.looted = { day: 'YYYY-MM-DD', z: { zoneId: [breakable indexes] } }`;
  a new day empties it. Dev: set `JQGameDev.G.lootDay = 'YYYY-MM-DD'` to pretend it's another day.
- **Coins**: a level pays its coins every time it is played. They are in hand (`run.held`, shown as +n) until the exit or its water cooler banks them (`stash.coins`): a death keeps them, leaving or starting over doesn't. A first clear pays 100 more (`CLEAR_BONUS`).
- **Scrap** buys blacksmith sharpening: +25% of each attack's own damage per sharpening (melee and shots; damage can be
  a fraction, shown to one decimal), costing 10 scrap, then 15, 20, ...
- **The thermos** (V or L): as many drinks as its tier (1 to 3), each healing as many hearts. The hero stands still for 40 frames: the hearts come at frame 30 (`DRINK_AT`), and a press or a
  held key then takes the next drink 20 frames later. A hit stops a drink and keeps it. Full at a level's start and at a water cooler; a time clock fills nothing, and a retry has the drinks it was
  reached with. At full hearts it only says so.
- **Water cooler** (prop `cooler`, one a level, before its boss): fills hearts and thermos each time the hero steps up, but not during a fight; banks the coins; and in a level not beaten yet
  keeps the place (`stash.place`), so leaving and coming back starts there. RESTART THE LEVEL forgets it.
- **Vending machines** (prop `machine`; from Level 2, at the start and by the cooler; one in each rest stop, for the next level to beat): 100 coins a snack, one of each a level, lasting until that
  level is beaten, deaths and all (`stash.snacks`). Doughnut: 2 extra hearts, lost first, back after a death. Coffee: speed x1.1, jump height x1.1. Jerky: +25% of an attack's own damage, as one
  sharpening. Energy drink: specials, the shield charge and the guard come back in 75% of the time.
- **Stuck:** after five losses to the same boss (`stash.falls`), the next retry drops a mail capsule with a free snack, once.
- **Set hearts** (`geo.hearts`, a map's `+`; one past each clock in generated basements): they wait while the hero's hearts are full, and a death brings back the ones taken since the checkpoint.
- **Enemy and boss health** is multiplied by `hpScale(seq)`: +10% a level up to level 10 (2×), then +2% a level, at
  most 3× (from level 60). Rounded. Hurt enemies show a health bar. Regular foes also have twice their listed health
  (FOE_HP_MUL, 50-entities.js), so most take a string to kill; bosses and the Lich's summoned slimes don't.
- **Standing balance rule: one-hit enemies.** Bats and interns (ONE_HIT) die to the first hit of every class, every
  time: their health never goes past the hero's weakest hit as it is now (weakestHit(): a 1-damage attack with the
  blacksmith's sharpening, so 1, then 1.25, 1.5, ..., and jerky's, which lasts the level). Their health grows with
  the level like any foe's, but is capped there, and the training room's health keys leave it alone. Elites are a
  different case: an elite bat or intern keeps its own, tougher health. Every other foe's health counts weakest hits
  (a first-level slime is 4). Any change to hero damage or foe health must keep this true.
- **Rest stops**: one after every 5th level on the map (town, inn, farm, camp in turn). 2–5 villagers walk about and say one
  of their lines when you come near (not interactive). Use ↑/E at the anvil for the blacksmith
  (5 variants: names, looks and lines) and at the vending machine. Walk off the east edge to return to the map.
  Towns are not zones: they are built from the level list (`id` `__town_<k>`) and are never cleared or saved.

### Zone fields the engine reads

`id, seq, company, milestone ('applied'|'response'|'interview'|'offer'|'rejected'), round, seed, biome,
modifiers, challenge {type, par}, boss, cleared, challengeMet, bestTime, bestCoins` (the last three only for the
map's info card and star). Missing `biome`, `seed` or `modifiers` are planned on the fly
(deterministically) so older or hand-made saves still load.

## How `planZone` decides

Everything comes from one seeded RNG (`seed`, or a hash of `company|milestone|round|seq` when no seed is given),
so the same inputs always give the same zone. `prevZones` is sorted by `seq`; the last one is "the neighbour".

* **Biome:** any of the 7 except the neighbour's biome, preferring biomes not used in the last 3 zones.
* **Modifiers:** none for the first two zones. After that 0, 1 or 2 from night, rain, wind, movers, lowgrav,
  ramping slowly towards more over the next 8 zones; offer and rejected zones get at most 1; caves never get
  rain or wind; the neighbour's modifiers are avoided when possible.
* **Challenge:** no-damage, all-coins or par-time, never the same type as the neighbour; rejected zones never get
  no-damage. Par = knight's non-stop run time × 1.6 + slack per zone type, rounded up to 5 s.
* **Boss:** interview → by round (1 Phone Screen Imp, 2 Panel Hydra, 3 Technical Golem, 4 Hiring Manager Dragon,
  5+ Final Round Lich, HP +5 per round past 5); response → `'ghost'` (the Ghosting Ghost hunt); otherwise `null`.
* **name:** an engine-side title such as "Dunes of Applications" or "Keep of the Panel Hydra" (extra field;
  the app may ignore it).

Zone layouts are generated from `zone.seed`: 80 tiles (forge) up to 140 tiles. Pits are at most 2 tiles wide.

## Zone types

| Milestone | Zone | Clears when |
| --- | --- | --- |
| applied | a run to the exit arch with the company banner | reaching the arch |
| response | haunted hunt: the Ghosting Ghost waits in its own clearing halfway through (26 flat tiles, three platforms, a flag before it, no foes within 12 tiles, no gusts, the ground faded to purple with dead trees until it is beaten), on a clock (two shots, spent, a chase, gone); the exit is barred until it is caught | ghost caught, then the arch |
| interview | boss keep: the arena locks, boss name card + HP bar; dying resets the boss to full health (respawn at the flag outside the door); leaving without dying keeps its HP | boss defeated, then the arch |
| offer | golden castle finale, coin shower, crown on a pedestal, fanfare + fireworks | touching the pedestal |
| rejected | training grounds with dummies, a forge and an anvil | using the anvil ("ARMOUR FORGED!") |

Cleared zones can be replayed freely (the keep doesn't lock); rewards are the app's job (first clear only).

## Controls and rules

Hollow Knight-style keys (2026-12-22): V or L drink · ←/→ or A/D move · ↑/↓ or W/S up and down · Z/Space jump (hold for higher; ↑ and W don't jump) · hold ↓ on the ground to duck · ↓ + Jump drop through a
thin or moving platform (the only way to drop) · X/J attack (hold ↑ or, in the air, ↓ to aim) · C/K special · ↑/E use (signs, the anvil) · Esc pause (also sends `menu`);
paused in a level, Q/Backspace or the button returns to the map · M mute. On the map: ←/→ choose, Enter/Space/Z/X
play, C (or clicking "C HERO" in the top bar) opens the hero picker: ←/→ choose, Enter/X pick, Esc/C back; picking
swaps the class at once and sends `heroChanged`. Losing keyboard focus freezes the game with "click the game to continue"; that is not an explicit pause,
so `isPaused()` stays false.

Forgiving rules: unlimited lives; a pit costs one heart and returns you to the last safe ground; a water cooler refills hearts and drinks.
Losing all hearts fades the hero out (50 frames), freezes the level and opens the death screen (`src/62-death.js`;
keys are ignored for its first 24 frames): **Try again** (back to the last checkpoint with full hearts; a boss fight starts over),
**Restart the level** (from its start, as if just entered) or **Return to map**. ↑/↓ choose, X/Z/Enter/Space confirm, Q map, or click an option. The speed challenge's clock stops
while the menu is open.

| Class | Hearts | Speed (px/frame) | Attack | Special (C) |
| --- | --- | --- | --- | --- |
| Knight | 6 | 1.4 | 3-swing combo, hit or miss (each swing steps it ~10 px forward and each hit pushes the foe 14 px back, the chop 26, and a pushed foe can't walk back in for 16 frames, beat 'em up style, so knight and foe travel forward together; forward held during a swing is ignored; a hit that doesn't move the foe, a shield or a wall, bounces the knight back instead; the chop plants its feet, and its hit area is its arc, from over the helmet to the ground in front; the down strike's blade is the usual 12 px, with a slash arc under the feet showing its reach): wide slash (2 dmg), flat sweep (1, quick; drawn back past the hip, then cut flat across the front at the waist and up to the chest, reaching as far as the slash), overhead chop (3, heavy, long recovery); each swing's trail is a solid crescent, thick at its leading edge, bright for 2 frames then fading, with one smear frame before the slash and the chop land; the hit pause scales, 3, 2 and 7 frames, the struck foe shaking through it (every class's hits do: see Hit weight below), ~4.8 dmg/s on a dummy; a pause starts it over; hold attack and let go (ready at 0.7 s, standing still) for a lunging stab: ~15 px forward with the blade 20 px out (about the old 32 px reach), 3 dmg, heavy shove | hold: shield, blocks and reflects frontal hits, half speed; knockback resistant. Guard of 3 pips: each block uses one; 1 s after the last block they refill at 1/s. Out of pips = guard break: 1 s stagger, then no shield for 3 s. Attack with the shield up: shield charge, a ~4-tile rush that stops at the first enemy (1 dmg, shoves it ~1.5 tiles, 0.2 s grace; 1.5 s cooldown) |
| Ranger | 4 | 1.9 | arrow, 1 dmg, long range, 2 shots/s in a string of quick, quick, heavy (ARROW_CDS 27, 27, 36 frames; aimed up or down 30): upright, low with the bow canted over, then a full draw stepped into (all 1 dmg; the third pauses a frame longer as it hits); every arrow (straight, up or down, and the stagger arrow; not the volley) sticks in the foe it hits, up to 2 (shown as shafts, falling out 2.5 s after the last landed), and the third to land in that foe bursts them, 1 dmg each (white flash, sparks, the damage in gold, a medium hit's weight): it counts arrows in the foe, not shots in a row, so nothing on the shot says it will burst; a perfect stagger arrow landing as the third bursts them bigger at double damage (2 each: shockwave rings, a boom, a heavy hit's weight, the number big) (tap, then hold: the tap's arrow and the press's stick, the stagger arrow lands about 0.7 s after the second, well inside the 2.5 s); hold attack and let go (ready at 0.7 s) for a stagger arrow: 8 px/frame, 2 dmg, pierces, stuns each foe it hits for 1/3 s with a big shove; on a Gatekeeper's shield it does no damage but knocks the shield aside for 0.9 s ("OPEN!"); aims up and down like the arrow; let go within 12 frames of the ready flash (the ring flashes gold) for a perfect one (cued ahead: a ring closes in on the ranger over the last half second and lands as the window opens; solid white with a star on the arrowhead in the window, dim gold after): 3 dmg, 2/3 s stun, a white streak, "PERFECT!" | flip volley: flips ~3 tiles toward the held direction (backward if none), invulnerable, fires three arrows side by side at the nearest foe ahead (enemies or the boss, within ~13 tiles; with none, they fan forward and down) (2.2 s cooldown); in the air, a flatter flip-dash that also fires; 0.2 s grace after landing |
| Rogue | 4 | 2.2 | dagger swing, 1 dmg, a small arc from chest height down to the feet, 18 px reach; 2 dmg from behind (backstab: at most once in 1.2 s on each foe; the dagger's tip glints while a swing would backstab, and its damage shows red, no "BACKSTAB!"); a hit shoves the enemy ~1 tile and lets the rogue slip past for 0.2 s, longer while still inside the foe (up to 0.5 s; touch can't hurt, bosses too); double jump is a shadow flip, untouchable for 0.35 s once a second (FLIP_SAFE_CD; a plain flip in between); hold attack and let go (charged, ready at 0.35 s) to throw a dagger that flies flat at body height and pierces every enemy in its path (its own 0.7 s recharge), or up and forward at 50° with ↑ held | dash-through stab (2026-12-22): ~3 tiles in 10 frames toward the held direction, untouchable, 1 dmg to each foe passed with a small shove, cuts shots, ends behind the foe turned to face it, the foe still looking away for 1/3 s, so an attack then is a backstab (0.8 s cooldown); cuts the rogue's own swing short |
| Wizard | 4 | 1.6 | a string of three spells: a frost shard, 5 px/frame, 1 dmg, ready again in 20 frames (the lance and the lightning 32), chills for 1.5 s (a foe slows; an ice crust round its feet); then an ice lance, 4.2 px/frame, 2 dmg, which freezes a chilled foe solid for 70 frames (a block of ice round it; a foe is held still and harmless, as stunned; an elite or a boss only carries the mark: a snowflake over a boss's head, beside an elite's, small and pale while chilled, big, white and pulsing in a blue glow once frozen, hidden while a boss is faded out of reach) and chills one that isn't; then lightning from the sky, 10 frames after the cast (the wizard swings its staff up and back over its head, the gem flaring, and at 5 frames drives it into the ground: a thud, dust and violet sparks at its foot, the gem crackling; a crackle over the target, then a dark purple shadow of the very bolt for the last 4 frames), onto the foe the frost last hit if it's within 200 px, else the first foe along the facing line (within the aim band, not past a wall), else the floor 56 px ahead: only the bolt's foot hurts, 2 dmg to everything within 14 px of it, stunning 24 frames, a medium hit (the slight shake), then, if it struck a foe, it chains, an arc to every other foe within 48 px of it with no wall between, for 1; a foe frozen solid, struck or chained, shatters for +2 (4 for the target) with a heavy hit, and any lightning hit uses up the frost on a foe, a boss's mark too; the fireball's burst (the aimed and great fireballs) throws a splash of embers; hold attack and let go (ready at 0.9 s) for a great fireball: 16 px, 4.2 px/frame, 3 dmg, a burst 1.6x as wide, and a 28 px fire patch on the ground below or on the platform under the burst (within 4 tiles; it rides a moving one) that burns for 1 every 0.5 s for 1.5 s, from underfoot (past the Gatekeeper's shield); aims up and down; ↑ + attack is lightning up the staff (2 dmg to everything in a column 20 px wide, 120 px up, stopped by solid blocks), ↓ + attack in the air an ice lance straight down (2 dmg, freezes or chills as the string's); fire is the great fireball's alone | invulnerable blink 3.5 tiles (~1.4 s cooldown); hold jump while falling to glide |
| Monk | 5 | 1.9 | 3-hit combo (third hit 3 dmg, was 2: ~6.1 dmg/s when every punch lands; jabs reach 18 px); a missed punch, or getting hit, starts the combo over, and a missed punch has endlag: he stays overextended until 1/3 s after it started (no punch, dash kick or aimed strike), so mashing at the air is ~3 punches/s instead of ~7; hold attack (ready at 0.5 s) for the counter stance: while it glows, the first hit from either side that a shield could stop does no damage, and the monk turns and strikes a counter-palm (3 dmg, kb 5, 2/3 s stun, then 0.4 s untouchable; shots it can punch back go back); with up held the counter is the rising uppercut instead, with down held in the air the dive (3 dmg each, same stun and safety, h.aimHeld), always turned to the attacker; arming again takes a fresh press; let go unhit for a palm (2 dmg, 20 px reach), or up/down for the rising palm or the dive | invulnerable dash kick, 2 dmg (2 s cooldown), untouchable 14 frames after it (KICK_SAFE) and safe to touch foes until clear of them; every movement special (kick, dash, flip, blink) cuts into a swing or its recovery (cutString) |

Aim assist (the ranger's arrows, the wizard's fireballs, the rogue's daggers): a level shot tilts at launch, at most ~6 degrees, toward a foe ahead within 140 px whose middle is within 12 px of its line, the one nearest the line, never one behind a wall (`aimAssist`). It doesn't steer in flight (that is Eagle Eye, the ranger's Signature reward). A bat up to 12 px off the line is hit (was ~4 for an arrow).

Charge attacks: let go once the charge is ready for the charged move; let go while charging (past the glow) but before it's ready for a plain attack (the press already gave one, so a short tap is unchanged), fired as soon as the last attack's recovery allows (RELEASE_BUF 20 frames).
Attack input buffer: an attack press is kept until the hero can attack again and 10 frames more (ATK_BUF), so a press during
the last attack's recovery, however long, comes out as soon as it ends; one press, one attack (mashing doesn't queue extra
swings). Presses during a hit's pause (hitstop, which runs no hero step) are kept and count on the next step (h.heldPress:
attack, jump, special), so they also start a charge: hold through a cast or a swing to charge the next attack.

Wind gusts don't blow in a boss room: during a boss fight, or with the hero in a boss arena or 2 tiles from its door.

Hit weight (every class): each hero hit pauses the game, shakes the struck foe through the pause and, if bigger, shakes the screen, by tier (HIT_TIERS, 50-entities.js): quick 2 frames (the knight's sweep, arrows), light 3 (the openers: slash, jabs, cuts, fireballs, aimed strikes), medium 4 and a light screen shake (each string's third hit when it isn't a finisher: the rogue's lunge, the ranger's and wizard's third shot; the monk's palm and launcher, a stagger arrow), heavy 7 and a bigger shake (the knight's chop and charged stab, the monk's uppercut, counter-palm and axe kick, a backstab, the perfect arrow, the great fireball). The monk's jabs push a foe 8 px, its uppercut 22.

Aimed attacks (every class, each with its own up and down pose): ↑ + attack strikes upward (standing or in the air;
↑ is not a jump key; the monk's is the dragon palm: it springs ~2 tiles up, hitting all the way, and lifts once more per jump in the air; it launches light foes (slimes, bots, goblins, interns, bats, wisps) up with it, stunned, and X in the air then does jab, jab, axe kick, which slams the foe down: 6 damage in all; a launched foe can be launched again only after 1 s back on its feet, so up + attack can't stun-lock it); planted feet on the uppercut finisher and a missed jab;
↓ + attack in mid-air strikes downward. Knight, rogue and monk (dive kick) bounce off what they hit and can
chain bounces; the ranger and wizard shoot straight down and get a small upward kick. Downward hits count as
"from above" (they get past the Gatekeeper's shield).

Boss keeps open with a 3–5 s intro: the hero walks in, the gate slams, the boss roars and the camera shakes,
then FIGHT! (about 4.3 s, or 3 s on a retry after a death; no control and no damage until then).

The Reorg Warlock (only in levels with the `lowgrav` modifier) casts light gravity for ~6 s; hitting it while
casting, or defeating it, ends the spell early. The HUD feather glows with a draining ring while it lasts.

Physics: gravity 0.3, jump 5.9 (apex 55 px), platforms ≤ 3 tiles up, steps ≤ 2 tiles. Knight jump reach over a
pit (landing one tile higher): 50 px normal, 38 px into a wind gust, 95 px under the warlock's spell; a 2-tile pit needs
22 px. `JQGameDev.verifyJumpPhysics()` (dev only) recomputes this for every class.

## Testing

* **Plain browser:** open `renderer/game/dev.html` (works from `file://`). If a browser blocks local scripts,
  serve the renderer folder with `node scripts/preview.js` and open `http://127.0.0.1:5178/game/dev.html`
  (add `?world=campaign` to open on the campaign's 20 levels). Heroes have the campaign's office look.
* The harness mounts the engine exactly like the app, logs every event, and has: a class picker with live
  `drawHeroPreview` canvases, world presets (every milestone; interview rounds 1–6; every modifier; every biome;
  empty world; one level per hazard; one level per new enemy), an "Elite enemies" toggle,
  start/pause/resume/mute, "Log milestone" (appends a planned zone like the app does), `playZone()`, `toMap()`,
  "Mark all cleared", god mode, "Defeat boss", "Hurt boss", "Die now", "Warlock casts", a planZone determinism +
  biome check, and the jump-physics table. It answers `zoneCleared` the way the app does (marks the zone cleared,
  calls `setWorld`, then `showRewards` with a sample breakdown, sometimes a relic or a level up; untick "Send
  showRewards" or tick "3 s late" to test the waiting screen). The "Economy and towns" panel adds scrap and coins,
  makes the thermos bigger, gives or takes any snack, resets the stash, and jumps to a rest stop or opens its smith or a vending machine.
* **Training room** (keyboard only; the game uses none of these keys): `Y` turns a fresh level into a flat room walled
  at both ends with nothing in it (`B` next biome), `5`–`9` change class, `F`/`G` pick a foe, `N` how many, `1`
  standing still (a dummy with 99 health that never attacks; ghosts and warlocks always act) or fighting back, `2`
  elite, `-`/`=` foe health (as in the game, dummies 99; or 1x to 4x the base for every foe, the game's being 2x;
  the foes in the room come back with it), `P` puts them in, `R` brings them all back, `O` clears them, `0` resets the numbers, `H` draws hit areas
  (red: what the hero hits with, orange: foes' bodies, green: the hero's hurt box), `U` killed foes come back after
  1 s, `I` the hero can't be hurt, `/` the key list in the game. Over the room: damage a second (last 3 s), the
  current string of hits (it ends after 1 s without one) and its best, the last hit and the total.
* **Enemy guide:** `npx electron scripts/enemy-guide.js` writes `exports/Job Quest - Enemy Guide.pdf`: every enemy,
  boss and enemy shot with the game's own sprites. The text is in `scripts/enemy-guide-data.js`; update it when
  enemies change (`--html` also keeps the page, for checking the layout).
* Dev hooks exist only when `window.JQ_DEV = true` is set before `index.js` loads (`window.JQGameDev`:
  `step(n)`, `gotoZone(i)`, `gotoX(px)`, `toExit()`, `toArena()`, `god()`, `die()`, `deathChoose('retry' | 'restart' | 'map')`, `clearNow()`, `damageBoss()`,
  `hurtBoss()`, `skipIntro()`, `spawnEnemy(type, dx)`, `castSpell()`, `hold()`, `state()`, `tileAt()`, …). The app never sets it; the browser preview of the
  whole app sets it when opened as `http://127.0.0.1:5178/?dev`.
