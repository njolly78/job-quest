# Job Quest — build spec

A standalone Windows desktop game (Electron, NSIS installer) that turns a job search into a 16-bit fantasy side scroller. Built for one friend who is not on Claude. US job market. Desktop only (keyboard + mouse, no touch).

Two builders work in parallel on separate files. **Never edit a file owned by the other builder.** The integrator (lead) joins the work, tests and packages.

| Owner | Files |
|---|---|
| ENGINE builder | `renderer/game/**` only (engine, sprites, levels, enemies, bosses, audio, `renderer/game/dev.html` test harness) |
| APP builder | everything else: `package.json`, `main/**`, `renderer/index.html`, `renderer/app.css`, `renderer/app.js` (and any other `renderer/*.js` outside `game/`), `renderer/dev-mock.js`, `build/` assets, `README.md` |

Plain JavaScript (no TypeScript, no bundler, no framework) in the renderer: classic `<script>` tags, readable unminified code. The main process may use CommonJS + npm packages.

---

## 1. Product decisions (settled with the user — do not change)

- **Core loop: apply first, then play.** Real-world milestones unlock game content. Playing never replaces applying.
- **Revision 2 (§7) replaces the continuous world below with separate levels picked from a world map.**
- **Endless world (superseded by §7):** one continuous left-to-right world. Every logged real milestone appends a new **zone** to the right end. Free roam back through old zones. A **campfire** at the start of the newest uncleared zone is where each session starts. A **waystone** at every zone's start; interacting with any waystone opens a fast-travel menu (in-canvas) listing every zone.
- **World edge:** a locked gate with a job-board signpost: "Send an application to open the path." Interacting fires `gateInteract` (the app opens the Job Board).
- **Zone variety (keep it fresh):**
  - The **milestone** sets what happens in the zone:
    - `applied` → **Run**: platforming + enemies, exit at the end.
    - `response` (heard back) → **Hunt**: a hidden mini-boss "Ghosting Ghost" somewhere in the zone; defeating it opens the exit.
    - `interview` → **Boss keep**: platforming lead-in, then a boss arena. Boss by interview round (escalating roster, see §4).
    - `offer` → **Golden castle finale**: celebratory, light enemies, fanfare, crown pedestal at the end.
    - `rejected` → **Forge / training grounds**: short zone with training dummies and an anvil; always gives a "forged" relic (handled by the app).
  - The **company** gives the zone its name and banners: e.g. "Brightwater Labs — Forest of Applications". Banner colour derived from a hash of the company name.
  - The **biome** rotates so neighbouring zones never match: forest, caves, desert, snow peaks, swamp, sky islands, autumn ruins.
  - **Modifiers** (0 on the first 2 zones, then 0–2 random): night (lantern light radius around hero), rain, wind gusts (periodic horizontal push), moving platforms, low gravity.
  - **Enemies** (job-search monsters, biome-weighted): ATS Slime (patrols), Ghosting Ghost (floats, fades in/out), Auto-Reject Bot (walks, fires a "NO" stamp projectile), Buzzword Bat (swoops in sine waves), Lowball Goblin (hops, throws coins that hurt).
  - **Mini-challenge** per zone (one of: no damage, all coins, beat par time) → bonus relic roll when met on that zone's first clear.
- **Classes (distinct kits):**
  | Class | Hearts | Speed | Attack (X / J) | Special (Z / K) | Passive |
  |---|---|---|---|---|---|
  | Knight | 6 | slow | wide sword slash, 2 dmg | hold: shield block (frontal damage blocked, move at half speed; 3 guard pips that refill, guard breaks when they run out, see §7.1) | knockback resistant |
  | Ranger | 4 | fast | arrow, long range, 1 dmg, slow fire rate (~2.3 shots/s, user decision 2026-12-18) | triple-arrow volley (cooldown) | — |
  | Rogue | 4 | fastest | quick dagger stab, 1 dmg | throw dagger (short cooldown) | double jump |
  | Wizard | 4 | medium | fireball, 2 dmg, slower shot | blink: teleport ~3.5 tiles forward | glide: hold jump while falling |
  | Monk | 5 | fast | 3-hit punch combo | dash kick (invulnerable, damages) | — |
- **Difficulty: forgiving.** Unlimited lives. Losing all hearts → respawn at last checkpoint/waystone with full hearts. Falling in a pit → lose 1 heart, respawn at last safe ground. Nothing is ever lost.
- **Zone rewards: first clear only.** Real milestones give their XP when logged (app). First clear of a zone gives bonus XP + a relic roll (boss zones roll epic+). Replays are just for fun.
- **Art:** SNES-style 16-bit. Internal canvas **320×180**, scaled up by an integer factor, `image-rendering: pixelated`. All sprites and backgrounds drawn in code (pixel `fillRect` or sprite-string arrays + palettes). Characterful sprites with 2–4 frame animations, parallax backgrounds (3+ layers), dithered sky bands.
- **Sound:** generated chiptune via WebAudio: SFX (jump, hit, hurt, coin, attack per class, boss roar, level up, loot) **and** a looping music theme per biome + boss theme + finale fanfare. Mute and volume controls.
- **App UI around the game:** "retro game, clean app": pixel art only inside the game screen; job board, quest log, etc. are a clean modern UI that's easy to read.
- **Job search:** the friend's **own Anthropic API key** (entered in Settings, encrypted on disk with Electron `safeStorage`, never shipped in the build). Search only works once a key is added; without one, the board shows setup steps and a manual "add a posting" form.
- **Claude features:** find + rank jobs (web search), tailor resume, write cover letter, track applications. Resume loaded from **.docx or .pdf**. Tailored resume and cover letter export as **.docx**.
- **Models:** default `claude-sonnet-5-5`; Settings switch to `claude-opus-5-5` for higher quality at higher cost. Show a cost estimate in Settings: Sonnet 5.5 $2 / $10 per million input / output tokens; Opus 5.5 $4 / $20; web search $10 per 1,000 searches (about $0.01 each). Show "about $0.05–0.20 per job scout" type estimates, labelled as estimates.
- **Bounties:** the player writes their own (e.g. "$5 coffee per interview"). A bounty can name a **sponsor** (a friend who pays). When earned, "Copy claim message" puts a ready message on the clipboard, with proof (company, milestone, date), for the player to send to the sponsor. No networking/sharing.
- **Saves:** local only. 3 save slots. Autosave after every milestone, zone clear, deed, bounty change and settings change. Manual **Save** button. Rolling backups (last 5) per slot. Export / Import save file (file dialogs).
- **Packaging:** Electron + electron-builder **NSIS installer** (Start-menu shortcut, uninstaller). Unsigned (SmartScreen will warn: "More info" → "Run anyway"; document this in README).
- **Progression carried over from the old web tracker:** XP + levels + titles, relic vault (20 relics), daily streak, small deeds (networking, follow-up, interview prep, tailoring a resume).

---

## 2. Data model (save file) — shared contract

One JSON file per slot: `%APPDATA%/Job Quest/saves/slot{1..3}.json`, backups in `saves/backups/slot{n}-{timestamp}.json` (keep newest 5). Written atomically (write temp, rename).

```js
{
  version: 1,
  createdAt, updatedAt,               // ms timestamps
  hero: {
    name, cls,                        // cls: 'knight'|'ranger'|'rogue'|'wizard'|'monk'
    search: { roles, level, location, workStyle, skills, minSalary, avoid },
    // level: 'entry'|'mid'|'senior'|'any'; workStyle: 'remote'|'hybrid'|'onsite'|'any'
  },
  resume: { fileName, text, loadedAt } | null,
  board: [ Posting ],                 // scouted or manually added postings
  quests: [ Quest ],
  deeds: [ Deed ],                    // source of truth for XP, streak, relics
  zones: [ Zone ],                    // the world, in order
  bounties: [ Bounty ],
  claims: [ Claim ],
  settings: { model: 'claude-sonnet-5-5'|'claude-opus-5-5', muted: false, musicVolume: 0.5, sfxVolume: 0.7 }
}
// API key is NOT in the save. It lives in %APPDATA%/Job Quest/secrets.bin via safeStorage.

Posting = { id, title, company, location, url, salary, summary, posted, match /*0-100*/, why /*one line*/, source:'claude'|'manual', foundAt, status:'open'|'accepted'|'dismissed' }
Quest   = { id, postingId|null, company, role, url, stage:'accepted'|'applied'|'response'|'interview'|'offer'|'rejected', rounds /*interviews so far*/, contacts, notes, createdAt, updatedAt,
            history: [{ stage, at }], docs: [{ kind:'resume'|'cover', fileName, at }] }
Deed    = { id, type, at, questId, xp, drop /*relic id or ''*/, note }
            // types: apply, response, interview, offer, rejected, network, followup, prep, tailor, clear, challenge
Zone    = { id, seq, questId, company, milestone:'applied'|'response'|'interview'|'offer'|'rejected', round, seed,
            biome, modifiers:[...], challenge:{ type:'nodamage'|'allcoins'|'speed', par /*seconds, speed only*/ }, boss /*boss id or null*/,
            cleared:false, firstClearAt:null, bestTime:null }
Bounty  = { id, title, reward, sponsor /*'' if self*/, type:'interview'|'apply'|'response'|'network'|'offer'|'streak', count, repeat, createdAt }
Claim   = { id, bountyId, n, at, status:'claimed'|'delivered' }
```

---

## 3. Engine ↔ app contract (renderer)

The engine is loaded by `renderer/index.html` via `<script src="game/….js">` tags (ENGINE builder lists the exact files in `renderer/game/README.md`; the APP builder includes `game/index.js`, which must load the rest or be the single bundle of plain scripts — ENGINE builder: make `renderer/game/index.js` the **only** script the app needs to include, e.g. by keeping everything in a few files concatenated into it, or by having index.js define everything). It exposes one global:

```js
window.JQGame = {
  // Pure helper the APP calls when a milestone is logged, to design the new zone.
  // prevZones: existing zones (to avoid repeating the neighbour's biome, ramp modifiers).
  // Returns { biome, modifiers, challenge, boss, seed } — deterministic given seed.
  planZone({ milestone, round, company, seq, seed, prevZones }),

  // Draws a class preview sprite (idle animation frame t) onto a given canvas, scaled to fit, for character creation.
  drawHeroPreview(canvas, cls, t),

  // Mount on the app's <canvas>. Engine owns the loop, keyboard input while the canvas has focus, audio.
  mount(canvas, { onEvent }),

  setHero({ name, cls, level }),     // level = hero XP level, shown on HUD
  setWorld(zones),                   // full zone list (call after load and after every change)
  start(),                           // title screen → 'Press Start' → spawns at the campfire
  pause(), resume(), isPaused(),
  setAudio({ muted, musicVolume, sfxVolume }),
  focus(),                           // give keyboard focus back to the canvas
  destroy()
};

// Events the engine sends through onEvent(evt):
{ type:'ready' }
{ type:'started' }
{ type:'gateInteract' }                                   // player used the locked gate at the world edge
{ type:'zoneEntered', zoneId }
{ type:'zoneCleared', zoneId, firstClear, time /*s*/, coins, coinsTotal, damageTaken, challengeMet }
{ type:'bossDefeated', zoneId, boss }
{ type:'menu' }                                           // Esc pressed: app may show its menu / pause
```

The app owns XP, relics, loot popups and saving. The engine never writes saves. After a `zoneCleared` the app updates the zone (`cleared`, `bestTime`) and calls `setWorld(zones)`.

With zero zones the world is just the campfire, a short meadow, and the locked gate.

Controls (engine): ←/→ or A/D move, X/Space/W jump (↑ removed from jumping in Revision 2, see 7.12; X jumps and C attacks since 7.14), C or J attack, hold ↓ on the ground to duck, Z or K special, ↑ or E interact (waystones, gate, campfire), Esc pause/menu, M mute. Show a controls hint on the title screen and pause screen.

---

## 4. Engine details (ENGINE builder)

- Fixed-timestep loop (60 updates/s), render at rAF. Integer-scaled canvas; letterbox the remainder.
- Tile 16px. Each zone is 80–140 tiles long, generated deterministically from `zone.seed` (mulberry32 or similar). Ground heights, pits (≤2 tiles wide, always jumpable by the slowest class), one-way platforms, coins, enemies, checkpoints (waystone at zone start, flag mid-zone), exit arch at zone end with the company banner.
- World = concatenation of zones (plus a starting meadow at x=0 and the locked gate after the last zone). Only generate/hold geometry for the zones near the camera.
- Boss roster by interview round: 1 Phone Screen Imp (fast, teleports, small), 2 Panel Hydra (3 heads, each must be hit), 3 Technical Golem (slow, ground-pound shockwaves, weak-point when it stuns), 4 Hiring Manager Dragon (flies, fireball arcs), 5+ Final Round Lich (summons slimes, projectile rings; scale HP by round beyond 5). Each has an HP bar and name card on entry, and a distinct attack pattern. The Ghosting Ghost hunt mini-boss: hides, appears near the player, fades out when hit.
- HUD: hearts, coins this zone, zone name card on entry, challenge goal (small), boss HP bar.
- Modifiers implemented as described in §1 (night = dark overlay with a light circle around hero and torches).
- Particles (dust on landing, hit sparks, coin sparkles), screen shake on boss hits, hit-stop on heavy hits.
- Title screen: "JOB QUEST" logo in pixel letters, hero sprite, parallax, "Press Start" (Enter/Space/click).
- Audio: WebAudio square/triangle/noise channels. One looping theme per biome (short 8–16 bar loops are fine), boss theme, finale fanfare. Start audio only after the first key press/click.
- `renderer/game/dev.html`: standalone harness that mounts the engine with sample zones (one of each milestone, several biomes/modifiers) and logs events — so the engine can be tested in a plain browser with no Electron.
- Performance: must run smoothly in a 1280×720 window on a modest laptop.

---

## 5. App details (APP builder)

### Main process (`main/`)
- `main.js`: BrowserWindow 1280×800 (min 960×640), `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, preload. Dark title bar. Block navigation; open external links only via `shell.openExternal` for `https:` URLs. No remote content in the renderer (CSP: `default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob: data:`).
- `preload.js`: `contextBridge.exposeInMainWorld('jq', {...})` with small, validated IPC methods:
  - saves: `listSlots()`, `load(slot)`, `save(slot, data)`, `listBackups(slot)`, `restoreBackup(slot, name)`, `exportSave(slot)` (save dialog), `importSave(slot)` (open dialog, validate JSON shape).
  - settings/key: `hasApiKey()`, `setApiKey(key)` (validated `sk-ant-` prefix, stored via `safeStorage.encryptString`), `clearApiKey()`, `testApiKey()` (cheap call: `client.models.list()`).
  - claude: `scoutJobs({search, knownUrls, model})`, `tailorResume({resumeText, posting, model})`, `coverLetter({resumeText, posting, heroName, model})` — all run in main, return plain JSON, report progress via an event channel (`onClaudeProgress`).
  - files: `pickResume()` → `{fileName, text}` (mammoth for .docx, pdf-parse for .pdf), `saveDocx({suggestedName, doc})` (build with the `docx` npm package, save dialog), `openExternal(url)`, `copyText(text)` (Electron clipboard).
- `claude.js` — Anthropic TypeScript/JS SDK `@anthropic-ai/sdk` (load the `claude-api` skill before writing this file and follow it; never guess SDK usage):
  - Client: `new Anthropic({ apiKey })` with the decrypted key.
  - **Scout:** step 1 `messages.create` with `tools: [{ type: 'web_search_20260318', name: 'web_search', max_uses: 6, user_location: {type:'approximate', country:'US', ...} }]`, prompt built from `hero.search` (never send the hero name or resume), asking for real, currently open US postings with direct links, skipping `knownUrls`. Handle `pause_turn` by continuing. Step 2 `messages.parse` (no tools) with a zod schema via `output_config.format` to turn step 1's text into `{ jobs: [{title, company, location, url, salary, summary, posted, match, why}] }`, `match` 0–100 scored against the search settings. Keep only `https://` URLs. Up to 10 jobs.
  - **Tailor resume:** structured output (zod) `{ name, contact, summary, skills:[...], experience:[{title, org, dates, bullets:[...]}], education:[...], extras:[...] }` from the real resume text + posting. Instruct: never invent experience, employers, dates, degrees or metrics; only reorder, rephrase and emphasise what's in the resume.
  - **Cover letter:** structured `{ greeting, paragraphs:[...], signoff }`, under 350 words, truthful to the resume.
  - Models: `claude-sonnet-5-5` default, `claude-opus-5-5` option. Adaptive thinking (omit `thinking`). Effort: `medium` for scout, `high` for writing. Enable server-side refusal fallbacks as the skill describes (`fallbacks: "default"` with its beta). Always check `stop_reason` (refusal, max_tokens) before reading content. Typed error handling (auth, rate limit, credit balance too low, connection) mapped to friendly messages.
- `saves.js`: atomic writes, backups rotation, schema check + migration hook on `version`.

### Renderer (`renderer/index.html`, `app.css`, `app.js`)
- Layout: top bar (hero name, class icon, level + title, XP bar, streak, Save button with "Saved 12s ago", slot name). Main area: game canvas (16:9) on the left/top; a side panel with tabs on the right (stacks below the game under ~1100px wide): **Job Board, Quests, Deeds, Bounties, Vault, Resume Forge, Settings**. Clean modern UI (e.g. Inter/system font, generous spacing, a dark theme that frames the game well). Keyboard focus returns to the game when the canvas is clicked; typing in panels never moves the hero.
- First run: slot picker → **character creation**: name, class cards (live `JQGame.drawHeroPreview` animation + stat bars + kit description), search settings (roles, level, location, remote/hybrid/on-site, skills, min salary, avoid). Editable later from Settings ("Edit hero sheet").
- **Job Board:** "Scout with Claude" (disabled with a setup link when no key), progress text while it runs, result cards (title, company, location, salary, match % bar, why, "Open posting", Accept quest, Not for me). Manual "Add a posting" form. Note that postings can close; check before applying.
- **Quests:** each quest card shows stage track (accepted → applied → heard back → interview (n) → offer / rejected), dates, contacts, notes, posting link, buttons for the next real milestones. Logging a milestone: adds Deed (XP per table below), calls `JQGame.planZone` and appends a Zone, autosaves, toast "New zone unlocked: {company} — {zone name}", `JQGame.setWorld`. Accepting a quest gives no zone; **applied** is the first zone.
- **Deeds:** quick buttons (reached out +15, followed up +5, interview prep +15, tailored a resume +10), streak calendar strip, chronicle list with "Strike" (delete deed).
- XP table: apply 20, response 40, interview 80, offer 300, rejected 25, network 15, followup 5, prep 15, tailor 10, zone first clear 20 + coins (cap 50) + 40 if boss zone, challenge bonus 25. Levels: need 100×level XP to go from level→level+1. Titles: Squire of the Search, Wandering Applicant, Pathfinder, Seasoned Seeker, Guild Wayfarer, Banner Bearer, Champion of the Realm, Hero of the Realm (renamed 2026-12-18 from Knight Errant, Guild Ranger and Banner Knight so no rank title reuses a class name).
- Relics (20) and drop rules carried over exactly from the old tracker (see `legacy/index.html` ITEMS, roll()): commons–legendary + 3 "forged" from rejections; interview → rare+, offer → legendary crown, rejection → forged; zone first clear → 60% roll (boss zones epic+); challenge met → guaranteed roll. Loot popup (HTML dialog) with the relic drawn as pixel art or the legacy SVG icons.
- **Bounties:** create/edit/delete (title, reward, sponsor optional, trigger type, count, repeats). Progress bars; "Claim" → Claim record; for sponsor bounties also "Copy claim message", e.g. "Hey {sponsor}! Job Quest bounty earned: '{title}' — {reward}. Proof: interview with {company} on {date}. 🎉" (plain text), and "Mark delivered".
- **Resume Forge:** load resume (.docx/.pdf), shows extracted text (editable). Pick a quest → "Tailor resume" / "Write cover letter" → preview → "Save as .docx". Records doc on the quest and offers +10 XP "tailor" deed.
- **Settings:** API key (paste, test, clear; link to console.anthropic.com and a 3-step guide), model choice with cost estimates, audio (mute, music, sfx), saves (3 slots, Save now, backups list + restore, export, import), edit hero sheet.
- Autosave rules in §1. "Saved" indicator. Never lose data on crash: save is atomic.
- `renderer/dev-mock.js`: if `window.jq` is missing (plain browser), define a mock using localStorage and canned Claude responses so the whole renderer can be tested in a normal browser. index.html loads it first; it does nothing inside Electron.
- Escape every string from postings/Claude/user before inserting as HTML (or use textContent).

### Packaging
- `package.json` scripts: `start` (electron .), `dist` (electron-builder --win nsis). electron-builder config: appId `com.jobquest.game`, productName "Job Quest", NSIS with Start-menu + desktop shortcut, `oneClick: false`, `allowToChangeInstallationDirectory: true`. App icon: generate a 256×256 pixel-art icon PNG/ICO into `build/` with a small node script (no network assets).
- `README.md`: how to install, SmartScreen note, getting an Anthropic API key (console.anthropic.com → API keys; pay-as-you-go), controls, where saves live.

---

## 6. Definition of done (per builder)
- ENGINE: `renderer/game/dev.html` opened in a browser shows title → world with sample zones; all 5 classes playable; every milestone type, biome, modifier, enemy and boss appears; events fire; no console errors.
- APP: `renderer/index.html` opened in a plain browser (via dev-mock) runs the full flow with a stub `JQGame` if the engine isn't there yet (guard every call with `window.JQGame?.`); `npm start` launches Electron; `npm run dist` builds the installer. No console errors.

---

## 7. Revision 2 (play-test feedback, 2026-12-18) — overrides anything above it contradicts

### 7.1 Knight guard break (ENGINE)
- **Reworked 2026-12-18 (user request):** the guard has **3 pips**. Each blocked hit uses one. **2 s after the last blocked hit they refill at 1 pip per second** (also while the shield is knocked away). Blocking the hit that uses the last pip → guard break. (Was: 3 blocked hits within any 3-second window.)
- Guard break: the shield is knocked away, the knight is **staggered for 1.0 s** (can't move, attack or block; dizzy stars over the helmet, white flash, small knockback), then **can't raise the shield for 3 s** more (shield icon greyed with a cooldown ring).
- Telegraph it: 3 small shield pips above the knight while blocking or refilling; each blocked hit cracks one; the pip refilling blinks over the helmet and fills from the bottom in the HUD. After a break the shield comes back with the pips that refilled meanwhile (2 of 3 at the 4 s mark). A "crack" SFX on each block after the first, a heavier "break" SFX on guard break.
- The third hit itself is still blocked; the stagger starts after it. Boss attacks and projectiles count; contact damage from walking into an enemy counts.

### 7.2 Separate levels + world map (ENGINE, app wiring)
- **No more continuous world.** Each zone is a **separate level**. Same per-zone generation, rules and content as before (milestone type, company banners, biome, modifiers, enemies, bosses, mini-challenge), but each is played on its own from its left edge to its exit.
- **World Map screen** (in canvas, SNES overworld style): after the title screen, and whenever a level ends or is left.
  - Every zone is a node along a winding path in zone order, over biome-tinted terrain that matches each node's biome. Many zones → the map scrolls or pages smoothly; it must stay readable with 50+ zones.
  - Node icon by milestone: applied = flag, response = ghost, interview = tower with the boss's face, offer = golden castle, rejected = anvil. A cleared node shows a gold marker; a met challenge shows a star.
  - The hero sprite stands on the selected node and walks between nodes (←/→ or A/D, ↑/↓ where the path turns). Enter / Space / X enters the level.
  - An info card for the selected node: company, level name, kind, biome, modifiers, challenge, boss, cleared or not, best time, coins best.
  - The path ends at the **locked gate** node with the signpost "Send an application to open the path." Selecting it fires `gateInteract`.
  - The cursor starts on the newest uncleared level (or the last level if all are cleared). A campfire decorates the start of the map.
  - When `setWorld` adds a zone while the map is showing, the new node appears with a short "New level unlocked!" animation and the cursor moves to it.
- **Inside a level:** hearts start full; checkpoint flags work as before; waystones and the in-level fast-travel menu are removed (the map replaces them). Pause screen (Esc) offers Resume and **Return to map** (Q or Backspace, or clicking it). Dying respawns at the last checkpoint as before.

### 7.3 Level complete screen (ENGINE + APP)
- When a level is completed, the engine emits `zoneCleared` (unchanged fields) and shows a **"LEVEL COMPLETE!"** congratulations screen in pixel style over the level: fanfare, a big banner with the company name and level name, then animated tallies one after another — coins collected (x of total, coin-count-up SFX), time (vs par if a speed challenge), damage taken, challenge met or missed (star stamp) — then the **rewards panel**.
- The rewards panel shows what the app sends via `JQGame.showRewards(r)`:
  `r = { firstClear, xp, breakdown:[{label, xp}], relic:{id, name, rarity} | null, levelUp:{level, title} | null, totalXp }`
  - e.g. breakdown: "Level clear +20", "Coins +14", "Boss defeated +40", "Challenge met +25". Count the XP up line by line; if a relic was found, reveal it (pixel icon by rarity colour, name); if the hero levelled up, a "LEVEL UP! Level 6 · Banner Knight" flourish.
  - Replays: the app sends `{firstClear:false, xp:0, breakdown:[], relic:null, levelUp:null}` → the panel says "Replay — no new rewards" plus "New best time!" if the engine sees one.
  - If `showRewards` hasn't arrived within 1.5 s of the tallies finishing, show the screen without the rewards panel (and add it if it arrives later).
- "Press Enter to continue" (Enter / Space / X / click) → back to the World Map with the node now marked cleared. Emit `resultsClosed`.
- The **app no longer shows its HTML loot popup for zone clears or challenges**: the relic appears on this screen instead. Milestone loot popups (logged from Quests) stay as they are.

### 7.4 Contract changes (§3 additions)
New engine API:
```js
JQGame.showRewards(r)      // see 7.3; ignored if no results screen is showing for that zone
JQGame.toMap()             // leave the current level (if any) and show the World Map
JQGame.playZone(zoneId)    // enter that level directly (from the title, map or another level)
```
New / changed events:
```js
{ type:'mapOpened' }
{ type:'zoneEntered', zoneId }           // now: a level was entered from the map or playZone
{ type:'levelExited', zoneId, reason:'map'|'complete' }
{ type:'zoneCleared', zoneId, firstClear, time, coins, coinsTotal, damageTaken, challengeMet, newBestTime }
{ type:'resultsClosed', zoneId }
{ type:'gateInteract' }                  // now: the gate node on the map was selected
```
`firstClear` is decided by the zone's `cleared` flag as last given in `setWorld`.

### 7.5 App changes (APP)
- On `zoneCleared`: compute rewards exactly as now (first clear 20 + coins capped 50 + 40 boss zone + 25 challenge, relic rolls as now), record deeds, update the zone, autosave, `setWorld`, then call `JQGame.showRewards(...)` with the breakdown, relic `{id, name, rarity}` from the deed drops (pick the best one if two dropped; the rest still go into the vault), `levelUp` if the hero's level rose, and `totalXp`. No HTML loot popup for these.
- Replace the "Now in…" strip with: "World map" / "Playing: {company} — {level name}" / "Level complete".
- In the Quests panel, list each quest's levels (zones) with a **Play** button → `JQGame.playZone(zoneId)` and focus the game; show cleared ✓, challenge ★ and best time.
- The pause strip (on `menu`) gets **Return to map** → `JQGame.toMap()`.
- `gateInteract` → open the Job Board (as now).

### 7.6 Every class gets a way to avoid damage (ENGINE, app text)
| Class | Evade | Details |
|---|---|---|
| Knight | Shield (Z/K, hold) | as before + guard break (7.1) |
| Wizard | Blink (Z/K) | as before; invulnerable during the blink (about 0.2 s) |
| Monk | Dash kick (Z/K) | as before; invulnerable while dashing |
| Rogue | **Shadow flip** = the mid-air second jump | the double jump becomes a smoke-puff flip with **0.35 s of invulnerability**; still one per airtime |
| Ranger | **Flip volley** (Z/K) — replaces the plain volley | leap **~3 tiles toward the held direction, or backward when no direction is held** (user decision 2026-12-18), in an arc, **invulnerable for the flip (about 0.4 s)**, and fire the triple-arrow volley forward at the top of the flip; cooldown about 1.8 s (was 1.2 s; see 7.13); can't backflip into a pit edge without warning (it's a normal jump arc, so pits still apply) |
- Invulnerable frames show a clear visual (afterimage / smoke / flash) so the player learns the timing.
- The app's class cards and tooltips (core.js CLASSES text) must describe each class's evade.

### 7.7 More projectiles, enemy variety, environmental hazards (ENGINE)
Fairness rules for everything below: every threat is telegraphed (wind-up pose, flash, shake, dust, warning marker) and dodgeable by the slowest class; the knight's shield blocks frontal projectiles; difficulty ramps gently with zone `seq` and boss round; difficulty stays forgiving (§1).

**More projectiles from existing enemies**
- ATS Slime: occasionally spits a gunk blob in a short arc.
- Buzzword Bat: drops "jargon" bombs when passing over the hero (small burst on impact). It shouts a buzzword when it drops one and every few seconds nearby: about 45 of them (SYNERGY!, DEEP DIVE!, CIRCLE BACK!, PER MY LAST EMAIL!…; more added 2026-12-19 on user request), picked at random, never the same twice in a row.
- Ghosting Ghost: tosses a slow "read receipt" orb that homes weakly, then fades.
- Auto-Reject Bot and Lowball Goblin: as now, plus a 2-shot burst in later zones.
- Every boss gains one extra projectile pattern (e.g. Imp: fan of 5 sparks; Hydra: heads fire in sequence; Golem: falling rocks after a ground pound; Dragon: strafing fireball rain; Lich: rotating orb ring that expands).

**New enemies** (biome-weighted, mixed into the tables)
- Spam Wisp: hovers at range, fires a 3-envelope spread every ~2.5 s.
- Gatekeeper: shielded guard that blocks frontal hits; vulnerable from behind, from above, or right after its telegraphed overhead strike.
- Unpaid Intern Imps: tiny fast hoppers in packs of 3, 1 HP each. At most 5 imps within 30 tiles (1.5 screens) either side of a pack (2026-12-19): a pack that would go over shrinks to 2, or another of the biome's enemies takes its place.
- Red Tape Spider: drops from the ceiling on a thread (caves, ruins, keeps); shoots a web that slows the hero briefly.
- Job Scam Mimic: looks like a coin chest; twitches when you get close, then bites. Gives a coin burst when defeated.
- **Elite variants** from zone seq 6 on (about 25% of enemies, more later): gold-trimmed palette swap with a title ("Senior ATS Slime"), +1–2 HP, faster fire rate, slightly bigger.

**Environmental hazards by biome** (each level draws 1–3 from its biome, placed by the seeded generator)
- Caves: **falling stalactites** (shake and dust sprinkle, then drop when the hero passes beneath; shatter on impact) and crumbling ledges.
- Forest: rolling logs down slopes; thorn bushes (touch damage).
- Desert: quicksand (slow sink, jump out) and dust devils (push the hero sideways, carry projectiles).
- Snow peaks: falling icicles, slippery ice floors, rolling snowballs that grow.
- Swamp: poison gas geysers (timed bursts) and sinking lily-pad platforms.
- Sky islands: lightning strikes (warning marker on the ground first) and crumbling cloud platforms.
- Autumn ruins: collapsing pillars / falling rubble and pop-up spike traps.
- Interview keeps (any biome): wall flame jets on a timer; swinging blades in later rounds.
- Forge (rejected): ember drips and a lava trough with timed hops.
- The map info card lists the level's hazards and its new enemies.
- Update dev.html with presets for each hazard and each new enemy, and an "elite" toggle.

### 7.8 Low gravity comes from an enemy: the Reorg Warlock (ENGINE + app text) — replaces the global low-gravity modifier
- Low gravity is no longer a level-wide condition with no cause. The modifier id `lowgrav` stays in saved data for compatibility, but it now means **"a Reorg Warlock haunts this level"** (display name "Reorg Warlock"). Old saves with `lowgrav` get warlocks, not permanent low gravity.
- **Reorg Warlock** (new enemy, any biome; 1–2 per level when the modifier is present, from the middle of the level on):
  - A robed caster in a purple-and-grey corporate-wizard palette, floating on a perch, holding a staff topped with an org-chart rune.
  - **Gravity spell:** a telegraphed cast (about 1 s: raises the staff, runes circle it, rising chant SFX), then a purple ripple spreads across the screen. For about 6 s, gravity is light: the jump-height factor from the earlier request (about 1.4×, gravity factor about 0.72), with slower falls, floating dust and debris, a faint purple tint, and the music filtered or pitched slightly. Enemies, coins in motion and projectiles float too.
  - The spell recasts every 8–10 s while the warlock is alive and on screen or near it. It ends at once, with a "snap back" whoosh, when the warlock is defeated.
  - **The warlock itself:** 3 HP (elite 4). After each hit it blinks to a new perch nearby. Its only direct attack is a slow drifting rune orb. It's meant to be chased down, not to be a damage race.
- **Level design rule:** every required jump and every coin must be reachable with **normal gravity**. The level generator's reachability checks use normal gravity only (in 40-plan, remove the low-gravity gap/step allowance). The spell changes how jumps and dodges feel and is a reason to deal with the warlock; it is never needed to finish a level or meet a challenge.
- **HUD:** while the spell is active, a feather icon with a draining timer ring sits in the modifier icon row. The intro card says "A Reorg Warlock bends gravity here. Defeat it to set things right." The map info card lists "Reorg Warlock (bends gravity)".
- This supersedes the earlier "first-jump sparkle" note; the cast and ripple do that job.
- App: core.js `C.MODIFIER_NAME.lowgrav` → "Reorg Warlock", plus any tooltip text that says "Low gravity".

### 7.9 Drop down through platforms (ENGINE + app help text)
- Standing on a thin one-way platform (tile type 2, `geo.plat`) or a moving platform: **↓ + Jump** drops the hero through it. That is the only trigger: holding ↓ alone ducks (7.14) and never drops (user decision, 2026-12-18). Solid ground never drops.
- The hero ignores that platform's top for about 12 frames so they fall cleanly, and can still land on a lower platform after that. Coyote time doesn't fire a jump off a platform you just dropped through.
- Visual and sound: a small dust puff and a soft "fwip" SFX.
- Every class can do it. It doesn't use the double jump, the glide or a cooldown. The knight can drop while shielding.
- No conflict with the down attack (↓ + attack in the air, 7.12): dropping is ↓ + Jump while standing.
- Level design: a few levels may place coins or a shortcut under stacked platforms to teach it, but nothing required may depend on dropping down unless an obvious way back up exists.
- App: add "↓ + Jump: drop down through a platform" to every controls list (pause card, help panel, class cards if they list controls).

### 7.10 Boss health resets when the hero dies (ENGINE) — overrides the old "keep remaining HP" rule
- When the hero dies (hearts reach 0) during a boss fight, the boss returns to **full health** and its starting state: phase 1, all Hydra heads back, summons cleared, and the Ghosting Ghost hidden again. In code: the death path (respawnAtCheckpoint → endFight) builds a fresh boss instead of calling resetBossKeepHp.
- Leaving the arena without dying (where that is possible) keeps the old behaviour: the boss keeps its remaining HP. Only a death resets it.
- To keep it forgiving: every boss arena has a checkpoint flag right outside its door, the hero respawns there with full hearts, and the walk back to the arena takes a few seconds, not a re-run of the level.
- During the respawn fade, the boss's health bar refills, with the message "{Boss name} regains its strength."
- Mid-fight deaths aren't counted against anything except the level's "take no damage" challenge, as before.
- dev.html: a "die now" button in the boss presets to test it.

### 7.11 Boss fight intro (ENGINE) — user request 2026-12-18
- Every keep boss (Imp, Hydra, Golem, Dragon, Lich) opens with a 3–5 s cinematic. As soon as the hero is fully through the arena door: the hero walks in on its own (~1 s), the gate slams shut behind them (dust, rumble, small shake), the boss name card slides in and the boss health bar fills, the boss **roars** (white flash, expanding rings, strong camera shake that settles), then **FIGHT!** and control returns. Letterbox bars frame it.
- No control and no damage during the intro; enemy projectiles are cleared when it starts. Boss music starts with the roar.
- Length: about 4.3 s the first time per visit to the level, 3 s on a retry after a death in that fight.
- In a cleared keep (replay) the gate doesn't close, as before; the rest of the intro still plays.
- The Ghosting Ghost hunt has no arena or gate, so it keeps its name card only.

### 7.12 Up and down attacks (ENGINE + app help text) — approved by the user 2026-12-18
- **↑ + attack** strikes upward, standing or in the air. ↑ is no longer a jump key (user request 2026-12-18): Space and W jump; ↑ aims and uses signs and the anvil. Knight: an overhead arc (2 dmg). Rogue: an upward stab. Monk: a rising palm strike straight overhead (2 dmg; its own move, not the combo's forward uppercut; the dragon palm since 2026-12-22, below). Ranger: an arrow straight up. Wizard: a fireball straight up. Every class has its own up pose (weapon raised overhead) and down pose (weapon pointed at the ground; the ranger turns the bow flat, the monk's dive drives one leg straight down).
- **↓ + attack in mid-air** strikes downward. Melee (knight, rogue, monk dive kick) **bounces** the hero up off whatever it hits, so bounces can chain; the rogue gets its shadow flip back. Ranger and wizard shoot straight down and get a small upward kick (slows the fall, can't hover).
- Downward hits count as "from above", so they get past the Gatekeeper's shield.
- ↓ + attack on the ground is a normal attack; ↓ + Jump still drops through platforms.

### 7.13 Balance changes — user requests 2026-12-18
- **Levels are 2x as long** (`LEVEL_SCALE` in 40-plan.js): applied 192–280 tiles, ghost hunts 220–280, interviews 200–248 plus the arena, offers 200–232, the forge 160. Twice the hazard sections at the same spacing, enemies and coins scale with length, and a checkpoint flag at each third (two flags) instead of one in the middle. The speed challenge's par is worked out from the current length every time a level loads (saved pars predate this), and `JQGame.parTime(milestone, seed)` gives the app the same number.
- **Attacks break enemy shots** where they meet (sparks + clink): any melee swing, including up/down strikes and the monk's dash kick, breaks shots it touches (a down strike bounces off them); the hero's arrows, fireballs and thrown daggers cancel out against a shot they hit. Explosions and the golem's ground shockwaves can't be broken.
- Getting hit interrupts: the attack in progress is cancelled and the monk's combo starts over (all classes).
- Monk combo: it only builds while punches connect. A punch that hits nothing starts the combo over, so the 2-damage finisher needs two landed jabs first (user choice over slowing the jabs).
- Night and cave darkness is 30% darker away from light (what shows through is cut to 70%); light sources are unchanged.
- Class special cooldowns +50%: ranger 1.2 → 1.8 s, rogue dagger 0.4 → 0.6 s, wizard blink 0.75 → ~1.1 s, monk dash 0.67 → 1 s. The knight's shield has no cooldown (its guard pips, 7.1).
- The rogue's thrown dagger flies flat at mid-body height with a taller hitbox, so it hits short enemies (slimes, mimics) as reliably as the wizard's fireball.
### 7.14 Hurtbox, duck and key layout — user requests 2026-12-18
- **Hurtbox covers the head.** The collision box stops at the neck, so a shot could pass through a drawn head. Hits now count from the top of each class's head (helmet, hood, headband, or the wizard's hat band): 5–7 px above the collision box (`HEAD_TOP` in 50-entities.js). The wizard's hat tip and the knight's plume still don't count. Used for shots, enemy and boss contact and hazards (`heroHurtBox`).
- **Duck:** hold ↓ on the ground. Every class has a crouch pose (body 5 px lower, knees forward, weapon low). You stop but can turn. The hurtbox drops 5 px, so shots at head height pass over; shots at chest height still hit. Attacking stands you up; ↓ + Jump on a thin platform still drops through.
- **Keys:** X jumps and C attacks. Space and W still jump, J still attacks, Z/K stay the special. Pause card, app key strip, dev page and READMEs list the new keys.

### 7.15 Combat changes — user requests 2026-12-18
- **One attack, one heart.** A move that touches the hero again and again takes at most one heart, or one guard pip when blocked: each boss state, each hydra head's bite (wind, lunge, hold, pull back), the hydra's Panel Q&A volley. Moves are keyed (`hurtHero` `opts.move`) and remembered for 3 s. A counted block also absorbs other touches for 0.5 s.
- **Knight guard** starts refilling 1 s after the last block (was 2 s), then 1 pip per second.
- **Enemy shots:** the rogue's blade breaks them, the monk's punches deflect them back (as the hero's), the knight's sword, arrows and fireballs pass through them. The knight's shield still reflects. Bombs break shots in their blast. (Supersedes "attacks break enemy shots" in 7.13.) **2026-12-19 (user report):** a shot sent back (the knight's shield or the monk's punches) hits for 2, like a heavy attack, plus sharpening; it was 1, which fell far behind attacks as enemy health grows.
- **Rogue reach +10%:** stab 16 → 18 px, up stab and down stab reach 10% further.
- **Ranger flip in the air:** the flip volley also works in mid-air as a quicker, flatter flip-dash (24 frames, 2.1 px/f, a small hop), still invulnerable and still firing three arrows. The whole flip is invulnerable, and landing from it gives 12 frames (0.2 s) of grace, so rolling into an enemy doesn't hurt at once.
- **Rogue hit and run:** the forward stab is now a small swing arc from chest height down and out to the side (18 px reach, covers down to the feet, so slimes and interns are caught). Any rogue blade hit that lands on an enemy shoves it about a tile (knockback 3) and lets the rogue slip past for 12 frames (0.2 s), in which touching an enemy doesn't hurt (shots and attacks still do). A forward swing at an enemy that faces away is a BACKSTAB: double damage (Gatekeepers too). Why: the stab did 3x the throw's damage per second, but standing next to enemies made it too risky, so the throw was used instead.
- **Level Complete challenge row:** short labels (No damage, Every coin, Beat par) so the big font fits; any value too wide drops to the small font instead of being cut.
- **Melee knockback:** every melee hit pushes the enemy at least `MELEE_MIN_KB` (1.8): walkers slide about 11 px, fliers shift about 5 px.
- **Text shots never mirror:** the Auto-Reject Bot's "NO" stamp reads "NO" in both directions (it read "ON" flying left).
- **Hazards easier to spot:** thorn bushes are dark brambles with long red-tipped spikes and a dark red outline; quicksand is darker with a rim, swirls and bubbles; spike traps show a steel plate with holes while down, and the holes glow before they strike.

- **Bounced lobs keep their arc (2026-12-18):** a shot with gravity sent back by the knight's shield or the monk's punches pops up (at least 2.4 px/frame) and keeps falling, so it flies back in an arc; straight shots still go back straight.
- **The Golden Castle is never dark (2026-12-18):** the offer level never rolls the caves biome or the Night modifier, and an older save's offer level that has them plays fully lit (no night, no cave gloom; the app's level list hides its Night tag).
- **Boss weaknesses to shots (2026-12-18):** the Technical Golem and the Panel Hydra take +1 damage from arrows and fireballs (not the ranger's flip volley); the first such hit in a fight shows "WEAK SPOT!". Why: a bot that fights each boss with each class (it closes in, jumps, aims up and uses specials but never dodges) found the ranger and wizard took about twice as long as the melee classes on the golem (only hurt during its 3.5 s stun) and the wizard on the hydra. A +1 for every boss overshot: the dragon and the lich float out of melee reach, so shots already led there (the wizard beat the dragon in 7 s vs 16). Time to win, averaged over two fights, after: imp 4-6 s, hydra 6-10 s, golem 9-11 s (was 11 melee, 19-20 ranged), dragon 16 s for every class, lich 13-22 s. The bot is test-saves/boss-bot.js (dev only, not in git).
- **Main menu button (2026-12-18):** the top bar has a Main menu button next to Save. It saves, then shows the save slots to pick another hero or save; if the save fails it stays in the game and says so. Settings, Saves, "Switch hero / slot" does the same.
- **Arrows hit the Unpaid Intern Imp (2026-12-18):** the arrow's hit box was 3 px tall at chest height, so it passed 1.5 px over the 8 px imp unless it hopped. It is now 7 px tall around the shaft, fired 2 px lower (the sprite is drawn on the box's middle row). Ranger arrows, wizard fireballs and the rogue's thrown dagger all hit a grounded imp, slime, spider, bat, bot, goblin and mimic from 40-120 px (the Gatekeeper still blocks shots from the front).
- **The ranger's flip volley aims (2026-12-18):** fired from high in the flip, the old level fan (vy -1.3, 0, +1.3) flew over ground enemies: 3 of 15 arrows hit from a ground flip, 0 of 15 from an air flip. The three arrows now fly side by side (3 px apart) at the nearest enemy or boss part ahead, within 210 px and a forward cone; with none, they fan forward and down onto the ground. Now 15 of 15 against slimes, goblins, bots and bats at 50-170 px, from the ground and the air, and all three hit a hydra head.
- **Bats no longer teleport (2026-12-18):** a patrolling bat was put on its patrol path every frame, so after a swoop or a knockback it snapped back, up to 37 px in one frame. It now glides to the path (at most 1.2 px a frame each way; the path itself moves at most 0.72, so normal flight is unchanged), and a finished swoop re-centres the patrol where the bat is. Fliers (bat, ghost, wisp) are now knocked back with a short slide (about 3 x kb over a few frames) instead of an instant 5-10 px shift. Measured: largest move in a frame 37 -> 2.5 px, on the frame of a hit 11 -> 3 px.
- **Panel Hydra fairer for the rogue (2026-12-18):** the rogue's slip after a hit now covers bosses too (boss contact skips the hero while slipping or shield-charging, as enemy contact already did), so stabbing a head no longer means taking a heart from touching it. The low head rests 5 px lower (25 px above the floor, was 30), so a swing or thrown dagger from the ground always reaches it: rogue 14/40 -> 40/40 for both (knight 39 -> 40, wizard 17 -> 40, monk 22 -> 40, ranger 0 -> 31). Each head's lunge reaches at most 100 px from where it rests (HYDRA_REACH), so a ranged hero who keeps back, about the arena's left 80 px, is out of reach of the bites and only has the spit shots to dodge (0 bites in 30 s at 40 px from the wall vs 13 at 140 px).
- **Monk whiff endlag:** a punch that hits nothing (no enemy, breakable or shot) holds the monk overextended, then pulling back, with a puff of air at the fist; the next punch, dash kick or aimed strike waits until 20 frames (1/3 s) after the missed punch began (a connecting punch can follow after 8). Mashing at the air drops from ~15 to 6 punches in 2 s; punching an enemy keeps the full combo speed.
- **Change class on the World Map:** Z (or clicking "Z HERO" in the top bar) opens a hero picker with all five classes (animated, hearts, the class tip; the current one marked NOW). Picking one swaps the hero at once, shows "NOW PLAYING: <CLASS>", and sends `{ type: 'heroChanged', cls }`; the app saves it to `hero.cls` (the same field the hero sheet edits) and toasts "Now playing as a <class>."
- **Knight's shield charge on the HUD:** a cooldown bar labelled Z+C under the guard pips, like the other classes' specials (1.5 s).
- **Specials 20% slower to recharge:** ranger flip 1.8 -> 2.2 s, rogue throw 0.6 -> 0.7 s, wizard blink 1.1 -> 1.4 s, monk dash 1.0 -> 1.2 s, then 2 s (too powerful: it is invulnerable and hits for 2). The knight's guard is unchanged (it refills 1 s after the last block).
- **Wizard fireball burst:** where a fireball hits (an enemy, a wall or the floor) it bursts: 1 damage (+ the smith's bonus) to everything else in a 30 x 24 px blast centred on what it hit. It does not break enemy shots (ranged attacks still pass through them).
- **Rogue dagger pierces:** the thrown dagger flies on through every enemy in its path, hitting each once; walls still stop it.
- **Knight shield charge:** attack while holding the shield up. The knight rushes forward shield-first (3.4 px/f for up to 16 frames, about 4 tiles), and stops at the first enemy it meets: 1 damage, a big shove (about 1.5 tiles), then 0.2 s where touching enemies can't hurt. Contact can't hurt during the rush, and shots from the front are still blocked (as any block, they use guard pips). 1.5 s cooldown of its own; walls stop it. A Gatekeeper's shield blocks it from the front.
- **Hazard warnings (longer, clearer; cycle lengths unchanged):** lava warns 1 s ahead (was 0.67 s): the surface swells, glows and bubbles harder with rising sparks, then flashes white with a "!". Geysers warn 1.1 s ahead (was 0.83 s): the vent rattles and a faint column shows where the gas will rise, with a "!". Flame jets warn 0.9 s ahead (was 0.67 s): the nozzle glows hotter and a faint strip shows how far the flame will reach, with a "!". Spike traps show their tips 0.83 s ahead (was 0.67 s), then rattle, the holes flash and a "!" shows. Falling stalactites, icicles and rubble shake for 0.83 s (was 0.6 s) with a flashing mark on the ground where they will land and a "!" at head height. Rolling logs and snowballs rumble for 1 s (was 0.67 s) with a "!". Swinging blades and dust devils are always moving and visible, so they are unchanged.
- **Held keys:** the engine also lets go of every key when the page is hidden (a browser tab switch, which may not blur the window) and when it gets focus back, so a key released meanwhile can't stay held.
- **Coins:** no two coins sit closer than 12 px (a coin that would overlap one already placed is left out). The coin over a thorn bush floats 46 px up (was 34), so it is only picked up with your feet 24+ px off the ground, well clear of the spikes: any jump from 1 to 3½ tiles before it collects it safely.
- **Fixes found while writing the enemy guide:** an enemy shot that hurt the hero now disappears (a stray comment had swallowed that line, so slow homing shots could hit twice); the Final Round Lich's first ring after its intro now fires; the Panel Hydra pauses longer after a Panel Q&A volley, as intended.

### 7.16 Economy and rest stops — user request 2026-12-18 (engine: 58-economy.js, 66-town.js)
- **Breakables** (vase, box: 1 hit; crate, barrel: 2 hits; looks per biome) on flat ground about every 7–19 tiles, away from hazards, checkpoints, enemies and arenas. Drop table: scrap 50%, coin 30%, heart 20%, rolled at the break.
- **Breakables twinkle (2026-12-18):** a small plus-shaped sparkle shows on each breakable for 18 frames every 130 (about 2 s), at a different spot each time, each on its own timing, so it reads as something to smash.
- **Daily restock (2026-12-18):** a level's breakables refill once a day (local date). Broken ones stay broken, drawn as a low pile of shards, when the level is replayed that day; a new day brings them all back. This allows some farming by replaying levels (about 8 breakables a level, roughly 4 scrap) without infinite farming. Saved as `stash.looted = { day, z: { zoneId: [indexes] } }`, cleaned on load (valid date, ids of letters, digits and `_ . : -`, at most 500 levels, indexes 0-99).
- **Currencies:** coins (every coin picked up also goes in the purse) and **scrap** (new). Both show at the top right of the HUD.
- **Blacksmith:** +1 damage on every hit for 10 scrap, then 5 more each time (10, 15, 20, ...). Permanent, saved.
- **Enemy health** × (1 + 0.1 × level number), bosses included; hurt enemies show a health bar.
- **Hotbar** (keys 1–4; stacks of 9): Health Potion 15c (+3 hearts), Grand Elixir 40c (all hearts), Swift Tonic 25c (+35% speed 15 s), Whetstone 30c (+1 damage 20 s), Iron Ward 45c (5 s invulnerable), Bomb 20c (thrown lob, 4 damage blast). Consumables only for now (equipment may come later on top of the hotbar and scrap; relics fill the gear role).
- **Rest stops** after every 5th level on the map: town, inn, farm, camp in turn, named per kind. 2–5 villagers (farmer, elder, child, guard, bard, innkeeper, scholar, traveler) with 8 lines each, said in a speech bubble when the hero comes near; not interactive. A blacksmith (5 variants) at the anvil and a merchant (5 variants, own stock and prices) at the stall: ↑/E opens a menu (↑↓ choose, C/Enter confirm, Esc leave). Walk east to leave. Never dark. Text layout: speech bubbles rise above the hero's ↑ prompt, the shop shows the chosen item's description on its own line (and how many you carry), the map card shows the merchant's wares as icons with prices, and a long town name in the map's top bar gives way before the cleared tally.
- **Save:** `data.stash = { coins, scrap, smith, hotbar: [null | { id, n }] × 4 }`, cleaned by main/saves.js on load; the app passes it with `setStash` and saves the engine's `stash` events.

### 7.17 Enemy attacks and shots 10% slower — user request 2026-12-18
- The game felt a little too fast. Slowing the whole loop to 54 updates a second was tried first and felt choppy (54 updates on a 60 Hz screen), so it was dropped; only enemies' and bosses' attacks slow down (`FOE_SLOW = 0.9`, `foeT`, `foeLerp` in 50-entities.js).
- **Shots:** every enemy and boss shot takes 0.9 of a step each frame (`p.ts`): speed, gravity, homing turn, orbits and lifetime all scale, so a shot keeps its path and range but flies 10% slower. A shot the hero sends back (shield, monk) becomes the hero's and moves at full speed. The hero's own shots are unchanged.
- **Attack timing:** wind-ups and telegraphs, the gaps between shots in a volley, attack and recovery lengths and the pauses between attacks take `foeT(n) = round(n / 0.9)` frames (about 11% longer) for every enemy and boss: enemy cooldowns through `cdMul`, plus each boss state's timings and the Panel Hydra's head timers. Drawing that follows a boss's clock (the imp's "!", the dragon's breath pose, the lich's ring telegraph) is scaled to match.
- **Attack movement:** a lunge or dash that is the attack itself moves at 0.9 speed: the imp's dash, the dragon's swoop and strafe, the bat's swoop (with its curve kept), the spider's drop, the hydra's bite and pull-back.
- **Unchanged:** walking, patrolling and flying about, the golem's jump, the mimic's leap, the goblin's hop, the warlock's blink, the ghost's fade after a hit, hazards, and everything the hero does.
- Checked in the dev harness: a bot's aim takes 40 frames (was 36) and its stamp flies 1.98 px a frame (was 2.2). Every interview boss went through all its attacks with no errors, and every enemy shot fired used the slower step.

### 7.18 Balance pass — user choice 2026-12-19 (overrides the numbers in 7.16)
Measured first: a level holds about 54 coins and 8 breakables (about 4 scrap), and has about 18 enemies. A rest stop comes every 5 levels. Each logged milestone adds a level, and active job seekers may log 100 or more.
- **Enemy health** (`hpScale`, 58-economy.js): +10% a level up to level 10 (2×), then +2% a level, stopping at 3× (level 60). Bosses too. Was +10% a level with no limit: 11× at level 100, so the final-round lich had about 620 health by level 300.
- **Sharpening** is +25% of each attack's own damage per upgrade (`SMITH_PCT`, `heroDmg`), on melee, shots, the fireball burst and bombs. Was a flat +1 a hit, which multiplied the 1-damage attacks (rogue, ranger, monk jabs) about 6× after 5 upgrades against about 3.5× for the 2-damage ones (knight, wizard), and counted once per arrow in the flip volley. Damage and enemy health can now be fractions (quarters); hit numbers show one decimal. Costs are unchanged (10, 15, 20, ...). The whetstone stays +1 for 20 s, and the boss weak spot stays +1.
- **Coins go in the purse once a day per level** (`stash.looted.c = { zoneId: [coin indexes] }`, kept with the breakables' daily restock and cleaned the same way by main/saves.js, indexes 0-299). On a replay the same day, banked coins show faded and still count for the level and its "every coin" challenge, but pay nothing; the first one picked up in a run says why. The mimic's coin burst always pays. Before, every replay paid every coin again, so coins could be farmed without limit.
- **Prices doubled:** potion 30, elixir 80, tonic 50, whetstone 60, ward 90, bomb 40. Merchant discounts doubled too (Orla: potion 24, elixir 70; Gus: bomb 32, whetstone 52; Zara: tonic 40). Without farming, a rest stop's worth of levels (about 270 coins) buys about 9 potions.
- **The ranger's flip volley stays at 3 arrows:** with the +25% sharpening it no longer gains +3 damage per upgrade.
- The smith menu and the map's rest-stop card show the bonus as a percentage ("DAMAGE +50%").

### 7.19 Death screen and the Angel Feather — backlog, built 2026-12-19 (engine: 62-death.js)
- **Death screen** (replaces the automatic respawn): with no hearts left, the hero fades out over 50 frames, the level freezes (the speed challenge's clock stops) and a menu opens over it, "YOU FELL / Heroes always get back up." Keys are ignored for its first 24 frames, so attacks mashed while falling don't pick anything. ↑/↓ choose, C/Enter/Space confirm, Q returns to the map, or click an option. The selected option's line below says what it does.
  - **Try again from the last flag:** full hearts at the last checkpoint flag, after a short fade. In a boss fight the boss starts over at full health, its bar refilling during the fade (7.10 as before).
  - **Use Angel Feather (n):** full hearts right where the hero fell (after a pit: the last safe ground), 2 s invulnerable, enemy shots cleared. A boss fight carries on and the boss keeps the damage done. Uses one feather; once per visit to a level. When there is none, or one was used already in this level, the option is greyed out and choosing it says why.
  - **Return to map:** leaves the level. Coins, scrap and items are kept.
- **Angel Feather** (hotbar item `feather`, in main/saves.js's item list): 150 coins at Pip the Peddler, 140 at Madame Orla. It sits in the hotbar like other items (stacks of 9) but is used only from the death screen; pressing its key says so and keeps it.
- The SteelSkin Potion from the same backlog idea is not built yet.

### 7.20 The standalone campaign, v1 — user request, built 2026-12-19 (`renderer/standalone/`, STANDALONE-PLAN.md)
- **A second way to play, for people who aren't job hunting:** a web page that shares the one engine. It never touches the job tool's saves, and the job tool gets no "play anything" mode (§1: apply first, then play). Not in the installer (`package.json` excludes `renderer/standalone/**`); `npm run build-web` makes `dist-web/` for a static host.
- **Story:** the hero wakes up in unemployment hell and climbs up and out. Tongue-in-cheek satire; at its core a side-scrolling adventure RPG. Opening card, a one-line chapter card when each new stretch of the climb opens (swamp, forest, desert, foothills, peaks, sky, castle), and a "JOB QUEST COMPLETE" card after the Golden Castle with level, stars, relics and best times.
- **22 levels in a set order**, the same for every player (`planZone` with fixed inputs): runs, ghost hunts, the five interview bosses in order (levels 7, 12, 16, 19, 21), two forges, the Golden Castle last. Each level's area is set by its height on the climb: caves (levels 1–4, named "Unemployment Hell, Basement 4" up to 1), swamp, forest, desert, autumn ruins, snow peaks, sky islands. Rest stops come after every 5th level, as in the job tool.
- **Levels open by beating the one before.** The map shows every beaten level and the next; the locked gate says "Beat the last level to open the path" (and "The climb is complete" at the end). Replays are free.
- **Rewards as the job tool's first clears** (20 XP, coins up to 50, a boss 40, a met challenge 25, relic rolls with `core.js`); hero level and title from XP. Name and class are picked at the start; the class can be switched on the map as before.
- **Saves** in the browser's localStorage (`jobquest.standalone.v1`), checked by `cleanSave` (levels count only in order from level 1). "Save to file" and "Load from file" move a save between browsers; "New game" starts over after a confirm.
- **Engine additions for it** (the job tool passes none of them, so it is unchanged): `mount`'s `text` option and `setText` (title subtitle, gate texts), `planZone`'s `biome` option, a zone's optional `title`.
- **Fixes found while building it (both games):** the World Map is at least a screen wide (with one level, the right half was black); the title screen's controls line said "X ATTACK" (X jumps, C attacks since 7.14).
- **The office-worker look (2026-12-19, user request):** in the campaign every class is the same person, an office worker in a white shirt, black tie, slacks and short dark hair, with the class's gear on top: the knight's helmet, sword and shield; a green feathered cap, quiver and bow for the ranger; the rogue's hood, mask and dagger (no scarf); the wizard's hat and staff (no robe or beard); the monk's headband and hand wraps. Switching weapon on the map switches class and keeps the person. Engine: `setHeroLook('office')`; the class gear is drawn by shared pieces, and the classic look (the job tool) is pixel-for-pixel unchanged (all 120 frames checked).
- **The Unemployment Hell area (2026-12-19, decision 5 of STANDALONE-PLAN.md):** levels 1–4 are in an area of their own instead of the caves. Worn grey office carpet over red rock with ember veins; behind, a red cavern with hanging fluorescent tubes (a few dead), rows of cubicles, filing-cabinet stacks and cubicle walls with sticky notes, over a lava river of floating unread applications. Props on the ground: filing cabinets (some with a drawer open), water coolers, paper stacks, office chairs, dead potted plants. Rising embers, a dim light (gloom 0.3, the caves are 0.5), no rain or wind, archive boxes to break. Hazards: lava troughs, ember drips, crumbling ledges; foes lean to Auto-Reject Bots and ATS Slimes, with Unpaid Intern Imps as the featured new foe. Its own slow, low music. On the World Map the hell levels sit on red rock with little filing cabinets, water coolers and cubicle walls (the office touches the user asked for). Engine: `biome: 'hell'` in `planZone` and zones; it is not in the rotation (`BIOME_IDS`), so the job tool never rolls it (tested over 400 levels).
- Next steps (BACKLOG.md): RPG growth as gear you can see (the office look is its base: pieces then appear as they're earned). Minor puzzle rooms wait in IDEAS.md.

### 7.21 Play-test fixes — user reports 2026-12-19 (both games)
- **Reflected shots** hit for 2 plus sharpening (was 1); see 7.15.
- **Buzzword Bat** has about 45 buzzwords, at random; see 7.7.
- **Enemy name tags:** the first time each kind of enemy comes on screen in a level, its name floats over it for 3 s ("ATS SLIME", "SENIOR UNPAID INTERN IMP" for an elite; the old elite title text is gone). Tags that would overlap stack upward. The Job Scam Mimic is named only once it springs. The rolling logs and snowballs get the same tag ("ROLLING LOGS").
- **Job props on the enemies:** the ATS Slime has a swallowed resume with a red reject mark in its jelly; the Buzzword Bat wears a red necktie; the Lowball Goblin holds up one penny (its offer); the Unpaid Intern Imp is bigger (16x16 art, the same 8x8 hitbox) with a white collar, lanyard badge and someone's coffee; the Red Tape Spider is a stack of forms tied with red tape and a wax seal; the Job Scam Mimic has a green "$" sticker where the lock should be. The Bot (NO stamp), Wisp (envelope), Gatekeeper and Warlock read well already.
- **Lava throws you clear:** touching a lava trough is a hot-foot bounce (a heart, flung up and over its nearer edge; it was a pit fall back to safe ground; while invulnerable you still bounce out). A lava eruption launches the hero up and out the same way, and an ember drip knocks the hero up and away. Every class alike (the knight's sure footing doesn't help).
- **Swamp water:** a swamp water section is now one of three, picked per section: one pad over 2 tiles (as before), a pad chain (4 or 6 tiles of water in a row, a pad every 2 tiles; pads sink, so keep hopping), or open pools (2 or 3 pools of 2 tiles with no pads, between grassy islands 2 tiles wide). Water is a pit, so padless water stays a jumpable 2 tiles. The level checker accepts a pad chain and counts pads as standing room for coins (190 levels checked, none failed). Existing swamp levels are laid out anew.
- **Attack wind-ups:** the Buzzword Bat stops, pulls up and back, flashes "!" and screeches for ~0.5 s before a swoop (it had no tell). The Reorg Warlock's staff glows with "!" before each rune bolt (it had none). The Lowball Goblin's throw tell is 22 frames (was 14). Every other attack already had one.
- **The Ghosting Ghost ghosts you:** when hit, it fades out at once (untouchable), drifts away and comes back see-through and out of reach until its read-receipt orb is out, then can be hit again. Every hit does it (the first version allowed one fade per 4 s, and a ranger could land 5 hits with no orb between: reported again 2026-12-19), except while its eyes glow (those hits land and the orb still comes). It is back ~1.6 s after a fade. So there is always an orb between two fades: in tests with every class swinging nonstop, never more than one hit between orbs. On the first level its ghosts don't attack, as before. A tough ghost takes longer: a 6-health ghost lasts ~5 s against the knight or wizard and ~11–17 s against the 1-damage ranger and rogue.
- **The knight's shield charge stuns:** for 1 s, however far the rush (first 0.25–0.5 s by distance; raised to 1 s at the user's request, "needs to last longer to take advantage of it"); a stunned enemy is frozen mid-attack and harmless to touch, with three stars circling over its head (above its health bar, drawn after it, with a dark edge; a name tag lifts above them). Not elites or bosses, except the Gatekeeper, which is stunned even when the charge hits its shield ("STUNNED"), so the knight can get behind it.
- **The World Map stops at a rest stop:** after a clear, when a rest stop comes right after the level just beaten, the hero walks there instead of past it to the new level (the "NEW LEVEL UNLOCKED!" banner still names the new level).
- **Village gates:** each rest stop has a wooden gate in a palisade at both ends: closed on the west edge, open on the east with an arrow sign, where you walk out.
- **Night looks like night inside the light:** the backdrop has a night version: every layer shaded deep blue, with stars and a moon where the sun was (the moon shines through the dark; caves and Unemployment Hell get the shade only). It fades in and out with the night. Lights keep a touch of the dark at night, so the hero's light reads as a lantern, not a patch of daylight.
- **A moment to stand after a fall:** after falling into a pit (a heart lost, back on safe ground) the hero ignores every key for 0.5 s, so a held direction doesn't walk them back into the same hole. Not after a fall on the last heart (that is death).
- **See-through message boxes:** the message box at the bottom of the screen (tips, the faded-coins note, warnings) is drawn at under half strength so the level shows through; its text stays solid, with a dark outline.
- **The death screen names the killer:** under YOU FELL, "TAKEN OUT BY" and the name of what took the last heart (the enemy with its elite title, its shot, the boss, the hazard, or "A bottomless pit"), then a quip for it in quotes, 4 words or fewer (user request): the Auto-Reject Bot "Did not meet requirements.", the Ghosting Ghost "Left on read.", the pit "Gap in your resume.", lava "Burned out.", and so on for every enemy, boss and hurting hazard (62-death.js). The hit records it: `hurtHero`'s `by`, else whatever is being updated (`G.cause`, or the boss).
- **The Ghosting Ghost boss can't be hit as it reappears:** after a hit it fades, comes back see-through and out of reach, and opens fire at once (it used to float toward you for ~2 s first, so you could hit it every time it came back). Once its first shot is out it can be hit. Its first appearance is as before. In tests with four classes swinging nonstop, every hit had a shot before it.
- **The shield charge stuns a small area:** where the shield hits, every enemy within 24 px of the impact is stunned too (stun only, no damage), not just the one hit; a ring of dust shows it. The same stun length and exemptions (elites and bosses, except the Gatekeeper).
- **Imps and drops:** an imp hops down a step toward a hero below it (it used to treat any drop as a pit and hop in place at the edge). It checks every column its hop can reach for a pit or water (it looked only 20 px ahead, so a long hop still landed in pits). Chasing the hero, it squats ~0.5 s ("!" over it, trembling) and leaps for the far side, aimed to land ~10 px past the edge (clears ~6 tiles; wider, it falls in), so none pile up at the edge where the hero lands; wandering, it never hops into one. A Coin Goblin whose hop would land in a pit throws instead.
- **RPG growth, step 1 (standalone game only; off until all five classes have their gear):** each boss beaten opens a gear slot (body, hands, legs, the class's item, the back); each slot's piece comes in three versions, chosen per class on the map (Sturdy: hearts, longer grace after a hit, stronger potions; Swift: speed, special recharge, jump, an extra air jump; Signature: the class's own move). Built: Sturdy and Swift for every class, the knight's Signature (the charge stuns within 32 px, hits for 2, 4 guard pips, shield-sent shots hit for 3, Shield Drop) and the knight's pieces drawn in each version's colours. The Rejection Amulet (the second forge) gives every class Last Stand: once a level, the hit that would take the last heart leaves 1. +1 heart at hero levels 3, 5 and 7. A blacksmith refits any choice for 40 coins. Engine `57-gear.js`, `JQGame.setGear`; the job tool never calls it. Plan: STANDALONE-PLAN.md.
- **RPG growth, step 2: every class's gear (standalone game only; live for players, user decision 2026-12-19):** the ranger, rogue, wizard and monk have their Signature sets and all five classes their drawings. Ranger: a 4th volley arrow at a second enemy, arrows pierce the first enemy, volley recharges in 1.7 s, arrows slow for 1 s, Eagle Eye (arrows curve toward the nearest enemy ahead). Rogue: dagger recharges in 0.5 s, 0.4 s slip, triple backstab, two daggers, Shadowstep (special while a dagger flies takes you to it). Wizard: burst a third bigger, blinking leaves a burst, blink recharges in 1.1 s, a fireball bursts and bounces back once off a wall or floor, Arc (a hit jumps to one more enemy within 48 px). Monk: finisher after 1 landed jab, punched-back shots hit for 3, dash kick recharges in 1.6 s, a landed punch stuns 0.25 s (once a second per enemy), Flurry (the finisher is three blows: 1, 1, 2). Signature colours: knight gold, ranger leaf green, rogue violet, wizard magenta, monk saffron. **Level hearts work with gear off** (JQGame.setLevelHearts, sent by the campaign always), and **Last Stand comes back at a checkpoint respawn**.
- **Close combat without touch damage (user report 2026-12-22: "it's too hard for the monk and rogue to do up close damage without taking damage from collision"):** the user asked whether to drop touch damage and make foes solid; kept, since touch is the only threat from simple walkers and solid foes pin you against walls and pits. Measured with a test player that holds toward the foe and attacks: the knight and monk lost about a heart a fight (a hit shoved the foe back ~1 px a frame, the hero walked in at ~2), and the rogue's slip-past ended while it was still inside the foe its stab carried along. Changes: (1) **recoil**, as in Hollow Knight: a forward melee hit that lands on a foe on the ground pushes the hero back a step (knight 2.2 px a frame, ~7 px; the monk's finisher and palms 1.8, its jabs 1.0; none against bosses, where it pushed the knight off a boss it should stay on, and none for the rogue, whose hit lets it slip through); (2) the monk's jabs reach 18 px (were 15; the rogue's swing is 18); (3) the rogue's and monk's forward hits start mid-body, so they hit a foe the hero overlaps; (4) the rogue's slip lasts until it's clear of the foe, up to 18 frames longer. Result against slimes, imps, interns and goblins: the knight 0 hearts pressing in; the rogue 0, pressing or waiting for reach; the monk 0 waiting for reach, but still about 1 when it swings from out of reach (the miss has its endlag, user decision 2026-12-18, and the foe walks into it; slowing the monk during the endlag didn't help, so it was left out). Boss times (4 runs of the Imp, 1 of the Golem and the Lich) are within run-to-run noise. Flying foes, rerun with a player that strikes up: every class kills bats and wisps losing at most a third of a heart; ghosts cost the monk, ranger and rogue about 1 heart, the knight and wizard none, so no new jump attacks were added.
- **The monk's dragon palm (user request 2026-12-22: "the monk's up attack just feels weak"; the user picked it from a comparison):** the old rising palm was a 2 px hop that the jump cut clipped to almost nothing, as narrow as the rogue's up-stab (8 px wider than the body), 30 px tall and active 6 frames. Up + attack now springs the monk about 2 tiles up (35 px from the ground) palm first, hitting all the way up (frames 1-14) in a box 14 px wider than the body, 2 damage, each foe once, with a chi burst on the palm and a gold trail; recharge 0.43 s. In the air it lifts once per jump (landing resets it), so it can't climb forever. Checked: two bats overhead, offset either side, both hit; monk boss times in line with before (Imp ~4.5 s, the Dragon 11.3 s, the Lich 9-13 s). Closes gap 2 in CLASS-ANSWERS.md.
- **The training room (dev harness only; user request 2026-12-22: "can we build a test stage for me to evaluate changes?"; "remove click interactions. Should be keyboard only"):** in `renderer/game/dev.html`, `Y` turns a fresh level into a flat room, 24 tiles long and walled at both ends, with nothing else in it. Foes go in from the keyboard: still dummies (99 health, no attacks, they slide under knockback and can be stunned and launched) or live ones, any type, elite or not. Killed foes come back after 1 s, `R` brings them all back, `H` draws hit areas, the hero can be made unhurtable, and `5`–`9` change class. A readout over the room shows damage a second over the last 3 s, the current string of hits and its best, the last hit and the total; `/` shows the key list in the game. Players never see it (`G.training` is only set by the harness), and in the room the level's coin counter, challenge, title card and tips are hidden.
- **The rogue turns after its dash to backstab (user report 2026-12-22: "rogue's special does not turn around to backstab"):** when the dash ends with a foe it passed still standing behind it (within 48 px), the rogue turns to face it, and for 20 frames (1/3 s) holding the dash's direction doesn't turn it away again. Each foe passed also loses the rogue for those 20 frames: it keeps facing where the rogue came from (goblins turned round within 4 frames, so their backstab never landed). Bosses don't lose it. Checked: a swing 3 or 12 frames after the dash backstabs (2 damage) a goblin, intern, slime, bot and Gatekeeper, holding the dash direction or not; 40 frames after, a goblin has turned and takes 1.
- **Hit areas match the animations (user report 2026-12-22: "hit boxes and animations should match. The knight's charge attack does not seem to make sense"; "the ranger's charge attack animation doesn't look quite right either"):** checked every melee attack of the knight, rogue and monk with its hit area drawn over the frame in the middle of its hit window (dev harness: set `G.debugBoxes = []` and each melee hit area is drawn in red for a few frames, the hero's hurt box in green). Fixed: (1) the knight's charged stab is now a lunge (pose `lunge`): after a 4-frame wind-up the knight drives forward 3 px a frame for 5 frames with the sword straight out, and the hit area is the blade, 20 px past the body, where it used to be a 32 px line from a slash frame; (2) the knight's backhand showed the wind-up frame (sword behind) while it hit in front; it now shows the sword out front. The rest already matched. The ranger draws properly: a low stance, the bow arm out in front and a little down so the grip is on the row the arrow flies from, the string and arrow pulled back to the chest (`rcharge0/1`); a shot shows the bow just loosed (`rloose`), since the arrow leaves on its first frame; the perfect glint sits on the arrowhead. The old pose held the bow up behind the head.
- **The rogue's thrown dagger is a kunai (user request 2026-12-22: "less like a tanto flipping through the air and more like a kunai or actual dagger flying straight"):** a 14 px kunai (ring pommel, wrapped grip, leaf blade) that no longer spins: it points the way it flies, with a thin streak behind it. Its hit area is unchanged.
- **Charges can be held at most 2 s (user decision 2026-12-22: "charge attacks should have a max hold time. 2s to start"; "have it fire. The Monk's counter stance should be balanced by a max hold time"):** CHARGE_MAX_HOLD = 120 frames from the press, then the charged move goes off by itself (a charge not yet ready lapses); holding on does nothing more until a fresh press. The monk's counter stance ends then too, in a plain palm, so it can be armed for 1.5 s at most. Checked: all five classes fire at 2.0 s, once; a monk still holding when a slime touches it after the cap takes the hit.
- **The ranger's perfect release (user request 2026-12-22: "specific timing can increase damage"; the user approved the proposal):** letting go of a stagger arrow within 8 frames (about 0.13 s) of the ready flash looses a perfect one: 3 damage (not 2) and a 2/3 s stun (not 1/3), a white streak, "PERFECT!" and a chime; the Gatekeeper's shield is knocked aside the same 0.9 s either way. While the window is open, a white glint shows on the drawn arrow. Holding longer gives the normal stagger arrow, so a miss costs only the bonus. Checked: let go 0 or 7 frames after the flash, 3 damage and 40 frames of stun; 8 or 20 frames after, 2 and 20.
- **The knight's three-swing combo; the monk's finisher hits harder (user decision 2026-12-22: "The knight should have a 3 swing combo regardless of if it hits or not. The monk's combo can be stronger but require more skill"):** X pressed again soon after a swing moves on, hit or miss: a wide slash (2), a quick backhand (1, as tall as the slash, a little shorter) and an overhead chop (3, a heavy shove and a step in, a long recovery); a pause, an aimed strike or the charged stab starts it over. The monk's combo still only builds while every punch lands, and its uppercut finisher now does 3 (was 2). On a dummy, pressing X as soon as allowed, freeze frames included: the knight 4.8 damage a second (its single slash was ~4.3), the monk 6.1 (4.9 before the finisher change), the rogue 4.3. Boss times hold: with a shorter backhand the knight's Lich fights ran ~15 s against ~12.5, so the backhand was made as tall as the slash (back to ~12.6).
- **The dragon palm launches (user request 2026-12-22: "can we make the monk's uppercut be a combo start?"; the user picked the launcher):** a light foe the dragon palm hits (slimes, bots, goblins, interns; bats and wisps) goes straight up beside the rising monk, stunned and harmless (0.75 s, refreshed by each hit); a flier rises and falls the same way and stops at the height it was launched from. X in the air then follows with jab, jab (each hit keeps the monk and the foe up a moment) and an axe kick that slams the foe down (2 damage): 6 damage in all. The next punch is ready 0.2 s after the launch. The Gatekeeper, the mimic, spiders, warlocks, elites and bosses aren't lifted (the palm hits them as before), and a ghost fades out of reach when hit, as always. The palm's hit area now reaches down to the monk's feet, so it catches a slime or a bat beside it as it springs. Checked: the full combo lands on slimes, bots, goblins, interns, bats and wisps with no hearts lost, pressing X as soon as allowed or 4 frames later; monk boss times hold (the Imp 2.2-3.9 s, was ~4.5; the Dragon 11.3 s; the Lich ~13.7 s).
- **Freeze frames don't chain (user report 2026-12-22: the monk's dash kick through a crowd "creates a noticeable frame rate lag"):** it hit and killed each foe on a different frame, and each hit and kill froze the game 3-4 frames: 20 frozen frames in 35 through five slimes (frame time stayed under 8 ms; the stutter was the freezes). A small freeze (a hit, a kill, a burst) is now skipped if a freeze ran within 8 frames; getting hurt, a guard break and a counter always freeze. Five slimes: 8 frozen frames, all five still hit.
- **Charge attacks step 5: the monk's counter stance (both games, 2026-12-22):** hold attack until ready (0.5 s; the monk holds its fist drawn back) and the monk is armed while it glows. The first hit from either side that a shield could stop does no damage: the monk turns to it and strikes a counter-palm (3 damage, a big shove, a 2/3 s stun on what it hits, then 0.4 s untouchable), "COUNTER!"; a shot it can punch back goes back. The stance then ends and arming again takes a fresh press (which throws a jab first). What a shield can't stop (quicksand, crushers, webs, the Golem's slams) still lands. Letting go armed and unhit throws a palm (2 damage, 20 px reach); with Up the rising palm, Down in the air the dive. Checked with a "turtle" bot that only holds X and counters: it beat the Imp with no hearts lost but took 16.9 s (the normal bot 4.3 s, 1 heart); it never beat the Golem (no counters, 45 hearts lost) or the Lich (84 counters, 40 hearts lost) in 2 minutes. So holding X is a slow, safe way through the first boss and a losing plan after it, like the knight's shield.
- **Charge attacks step 4: the ranger's stagger arrow (both games, 2026-12-22):** hold attack and let go (ready at 0.7 s; the ranger holds its bow drawn). A faster arrow (8 px a frame, the arrow 6) for 2 damage that pierces and stuns each foe it hits for 1/3 s with a big shove, trailing a gold streak; aimed up or down like the arrow. On a Gatekeeper's shield it does no damage but knocks the shield aside for 0.9 s ("OPEN!"), like the knight's charge: the ranger's own answer to it (a plain arrow then lands). Elites shrug off the stun, as with the knight's charge.
- **The take-off and landing squat (user request 2026-12-22: "jumps should have a few frames to crouch and jump instead of just jumping like mario, same with landing"):** the user chose the look only, after being told a real crouch delay makes jumps feel late (Hollow Knight, Celeste and Nine Sols leave the ground on the press). The hero still leaves the ground on the frame jump is pressed; it's drawn squatting (knees bent, arms out) for the first 3 frames of the rise, and for 4 frames after a landing (7 after a fall faster than 3.5 px a frame, which a full jump is). Nothing waits on it: you can move, jump and attack through it.
- **Charging stances (user request 2026-12-22, "add the pose"):** the user read the charge as starting only after the knight's swing (its glow showed at 0.3 s, as the 0.33 s swing ended). That order is the genre's (Zelda's spin attack, Hollow Knight's nail arts, Mega Man's buster: the attack on the press, the charge after); what those games add is a pose you can read from the hero's body. Now, once the swing ends and the charge is building, a hero on the ground holds a charging stance (and steps in it at the half-speed walk): the knight crouches with the sword drawn back low at the hip, the wizard raises the staff overhead, the rogue raises its dagger overhead to throw (the monk's fist drawn back and the ranger's bow drawn wait for their charges). In the air the jump and fall poses stay.
- **Charge attacks step 3: the knight's stab and the wizard's great fireball (both games, 2026-12-22):** hold attack and let go. The **knight** (standing still, ready at 0.7 s) thrusts straight ahead: 32 px of reach (the slash reaches ~24), 3 damage, a heavy shove, with a half step into it; the Gatekeeper's shield still stops it from the front (the knight's answer there is the shield charge). The **wizard** (ready at 0.9 s) casts a great fireball: twice the size, 4.2 px a frame (the fireball 2.8), 3 damage, a burst 1.6 times as wide, aimed up or down like the fireball; where it bursts with ground within 4 tiles below it leaves a 28 px fire patch for 1.5 s that burns whatever stands in it for 1 every 0.5 s. The patch burns from underfoot, past the Gatekeeper's shield: the wizard's own answer to it (3 damage, where the plain fireball does none from the front). The boss bot doesn't charge, so boss times are unchanged.
- **The rogue's swap (charge attacks step 2, both games, user decision 2026-12-22):** the rogue's special (C) is a **dash-through stab**: 3 tiles in 10 frames toward the held direction (else the way it faces), untouchable for 16 frames, 1 damage to each foe it passes with a small shove, cutting shots; it stops short at the end, right behind what it passed, ready to backstab. 0.8 s recharge (0.55 s with the Signature body, which used to speed up the throw). It cuts the rogue's own swing short. The **dagger throw moved to holding attack** (the rogue's charged move, ready at 0.35 s), aimed up with Up as before, with its own 0.7 s recharge (the charge holds just short of ready until it's back). Twin daggers and Shadowstep (C while a dagger flies) stay on the throw. The HUD shows the throw's recharge under the dash's ("HOLD X"). Boss times in CLASS-ANSWERS.md.
- **Jumping after a pit fall (user report 2026-12-22):** the half-second stand-still after falling into a pit blocked every key, so a jump pressed during it was thrown away and holding it didn't count. Now only jump gets through: a held direction still can't walk you back into the hole.
- **Charge attacks, step 1: the shared part (both games; CLASS-ANSWERS.md plan, user decision 2026-12-22):** tapping attack is unchanged (it fires on the press). Holding it on glows from 0.3 s and is ready at 0.7 s (rogue 0.17 s and 0.35 s; wizard ready at 0.9 s): a chime, sparks, a turning gold ring and a white flash of the hero. Letting go when ready sets off the class's charged move, aimed by Up (or Down in the air). While charging the hero walks at half speed (the knight stands still) and can jump. A hit, the special, the knight's shield, a dash or flip, or a fall into a pit cancels it; it needs a fresh press. No class has a charged move yet (CHARGE_MOVES), so nothing changes in play until steps 2-5.
- **Hollow Knight-style keys (both games; user request 2026-12-22):** arrows move, **Z jumps, X attacks, C is the special**; Space also jumps. The left-hand set is A/D move, **W/S up and down**, Space jump, J attack, K special: W used to be a jump key, which left that hand no way to aim up or throw the rogue's dagger up. Menus follow the actions (any of Enter, Z, X, Space or E confirms; C or Esc backs out of the hero picker). Every place that names a key moved with it: the HUD's special label (C; the knight's charge C+X), the map's "C HERO" button and hero picker, the death screen, the pause screen's controls list, the class tips, the title screen, the job tool's key strip, both games' help lines, README, HOW-TO-PLAY.txt and the engine README.
- **Teach, test, twist, finale (both games' levels; LEVEL-DESIGN.md, user decision 2026-12-22):** each hazard section gets a stage by its place in the level. A hazard's first section teaches: a gentler version (two drops, not three; one lily pad, not a chain; the narrowest quicksand, ice and thorns; slower rollers and lightning), with 4 calm tiles after it. Its second tests, as built before. Later ones twist, in turn guarded (one of the area's everyday enemies waits on the flat ground just past the section) or doubled (two sections back to back). The level's last section is the finale: its first hazard, doubled and guarded, in a spot kept free near the end, then 6 calm tiles (guarded only when a terrain piece leaves it short of room). A checkpoint flag due within 24 tiles of a twist or the finale waits and goes right before it. The Golden Castle keeps plain sections. Checked: all 22 campaign levels and 76 job-tool preset levels (every hazard and new foe) pass `verifyLevelGeo`; 20 of the 21 campaign levels with hazards end on a finale (levels 13 and 17 on a guarded section).
- **The rogue throws up:** Up + special throws the dagger up and forward at 50° (the twin daggers at 43° and 57°); the plain throw still flies level. The rogue's own answer to a foe overhead, where the other melee classes jump and strike up: step back and throw, and with Shadowstep follow it up. The rogue took 21-23 s at the Lich against 12-17 s for the other classes (it floats out of reach most of the fight, and the rogue's up-stab hits for 1 where the knight's and monk's hit for 2); now 16.7 s (bot; STANDALONE-PLAN.md, "Boss times with gear").
- **The ranger's 4th volley arrow fans out:** with the Signature body, the flip volley's 4th arrow goes at the next enemy ahead (or wide of the volley with none), not at the same target. Boss times with gear (STANDALONE-PLAN.md) showed it alone took the Lich from 14 s to 10 s; now it's 12.1 s against 12.6 s with no gear, and in a group it still lands a hit on a second enemy.
- **The Gatekeeper's shield stops angled shots:** a shot gets past the shield "from above" only when it comes down steeply (more down than sideways) onto the top of it. Any shot falling faster than 1.5 px a frame used to count, so the ranger's flip volley, angled down at its target, went straight through (3 of 3 arrows hit from the shield side; now 0). From behind, and straight down from above, shots still hit.
- **A sent-back shot keeps about its own speed:** the shield (and the monk's punches) send a shot back 15% faster than it came, between 1.2 and 3.2 px a frame, level-ish, the way the hero faces. A shot moving slower than 1.2 sideways used to come back at a flat 2.5: the little Ghosting Ghost's orb came in at 0.8 and left at 2.5. Measured now: that orb 0.81 → 1.2, the boss's orbs 1.17 → 1.35, a stamp 1.98 → 2.28, a coin 2.0 → 1.8 (a lobbed shot counts only its sideways speed).
- **The shield charge smashes breakables:** a crate, barrel, vase or box the knight's charge runs into breaks in one go, and the rush keeps going (a crate takes 2 hits and the charge hits for 1, so it used to stop dead on the crate and only wobble it).
- **A lower short hop:** letting go of jump early keeps 1.2 of the upward speed (was 2.4), so a quick tap is a lower hop and an up-attack from it lands closer to the ground. Measured: a 1-frame tap rises 7 px (was 14), 3 frames 18 (was 24), 5 frames 27 (was 33); a full jump is unchanged at 55, so every level's jumps still work.
- **A rest stop shows once the level before it is beaten:** in the campaign, the stop after level 15 used to appear as soon as level 15 opened. Now it appears when 15 is beaten (the hero walks into it), or when a later level is on the map already, as in the job tool, which lists all its levels.
- **A shield bash pins a little Ghosting Ghost:** the knight's charge (or its area stun) stuns a little ghost that could be hit, and it stays solid and hittable for the whole 1 s stun instead of fading away; when the stun wears off it ghosts you as usual (fades, drifts off, comes back with its orb), so it can't be kept pinned. A ghost already faded or out of reach isn't stunned. The boss is unchanged.
- **Enemies come back with the checkpoint:** after a death, TRY AGAIN rebuilds every enemy placed past the checkpoint, fresh and where it started; those placed before it stay as they were. A fall into a pit (not the last heart) changes nothing.
- **A stunned Gatekeeper drops its shield:** while stunned it takes the shield-down pose (as when recovering after a strike), "OPEN!" shows over the stars, and hits from the front land. The charge's own impact is still blocked by the raised shield. The impact pushes it ~9 px back, so step in to swing.
- **The Gatekeeper's club shows:** drawn live (it was cut off overhead and hidden behind the shield): at its side while it walks, hauled up behind its head in the wind-up (trembling at the top), swung over the shield and slammed down in front with a white arc over the strike's reach, and left in the ground while it recovers or is stunned.
- **At most 5 of each item, in one slot:** each consumable stacks to 5 (was 9 a slot, and a 10th opened another slot, so one item could fill the hotbar). A merchant refuses a 6th ("You can carry 5 Health Potion at most."), coins kept. Saves with an item in two slots are merged into one, capped at 5 (engine `STACK_MAX` and `main/saves.js` alike).
- **A clearer World Map card:** the level's name, then one row of tags (the area, the boss with its face or the hunt, and each modifier with its icon; with little room a modifier shows its icon alone), a hazards line behind a warning sign and a NEW-foes line, each only when there are any (no more "No modifiers", "Hazards: none", "Foes: the usual"). On the right, a small block: cleared or not, best time by a clock, best coins by a coin, and the challenge beside its star (gold once earned).
- **A clearer rest-stop card:** laid out like the level card: the name, a row of tags (the kind of stop and its area, the blacksmith's first name by an anvil, the merchant's by a bag), the wares as icons with prices; on the right the purse (coins, scrap) and the blacksmith's damage bonus, each by its icon.
- **Rolling logs read:** the source is a woodpile held by a stake (a snowdrift for snowballs), the next log wobbling on top before it goes; rolling logs show their rings.

