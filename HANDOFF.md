# Picking up Job Quest on another device

State on 2026-12-18: `main` on GitHub has all local work. The latest GitHub release is pre-release **v0.2.0**
(`Job.Quest.Setup.0.2.0.exe`), built from the `v0.2.0` tag. The friend had the 0.1.0 alpha. Installing a new version over
an old one keeps the player's saves and API key (they live in the app's user data, which the installer leaves alone).

## Set up

1. `git clone https://github.com/njolly78/job-quest.git`, then `npm install`.
2. Set the commit identity in the clone (it is per-repo, so it does not come with the clone):
   `git config user.name njolly78` and `git config user.email 268055301+njolly78@users.noreply.github.com`.
3. `npm start` runs the Electron app. `npm test` runs the save and file checks.
4. Browser preview (no Electron): `node scripts/preview.js`, then
   * `http://127.0.0.1:5178/?dev` is the whole app with mock saves in localStorage, plus dev hooks.
   * `http://127.0.0.1:5178/game/dev.html` is the engine test harness (presets, god mode, every boss, …).
   * In the Claude desktop app, `.claude/launch.json` starts it as `jobquest-preview` when this folder is open.

## Where things are

* `SPEC.md`: the design. **§7 "Revision 2"** overrides the older sections; every change since has an entry there.
* `renderer/game/README.md`: engine API, events, controls and rules, dev hooks, testing.
* `BACKLOG.md`: ideas for later. `/backlog <idea>` in Claude Code adds one (`.claude/commands/backlog.md`).
* `README.md`: the player's guide (install, API key, controls, saves).

## Editing rules

* Engine source is `renderer/game/src/*.js`. `node renderer/game/build.js` concatenates it into
  `renderer/game/index.js`: rebuild after every engine edit and commit both. Top-level names must be unique across
  the source files (they share one scope).
* Engine files use CRLF line endings: keep them.
* Plain JavaScript, no bundler or framework in the renderer.
* The player's Claude API key is stored encrypted (Electron safeStorage) and never goes in saves, logs or the repo.

## Not in git (make them again)

* `test-saves/`: `node scripts/make-test-save.js [class]` writes a fictional save with every biome and every boss.
  Load it with Settings → Saves → Import.
* Boss balance bot: copy `scripts/boss-bot.js` into `test-saves/` and follow the comment at its top.
* `exports/`: `npx electron scripts/enemy-guide.js` writes `exports/Job Quest - Enemy Guide.pdf`.
* `dist/`: `npm run dist` builds the installer (about 124 MB, over GitHub's file limit, so attach it to a Release
  in the browser).

## Open threads

* Balance ideas offered but not chosen yet: cap enemy HP growth (now +10% per level with no cap); make the smith's
  sharpening +25% instead of +1; raise shop prices; cut the ranger's flip volley to 2 arrows if it proves too strong;
  gamepad support (there is none today, and no key rebinding).
* Real Claude API calls (job search, resume, cover letter) have not been tested with a live key yet.
* Everything in `BACKLOG.md` → Ideas.
* Latest boss timings (bot, seconds to win; it never dodges): imp 4–6, hydra 6–10, golem 9–11, dragon about 16,
  lich 13–22 for every class. The golem and hydra take +1 from arrows and fireballs ("WEAK SPOT!").
