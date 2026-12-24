# Picking up Job Quest on another device

State on 2026-12-23: `main` on GitHub has all local work. Two games came from one engine, and **since 2026-12-23 they are two
projects**. This one is the standalone game. The job search app has its own copy, history and rules in `C:\dev\job-quest-app` (local, not on GitHub yet).
Its files (`main/`, `renderer/app.js` and the rest of its page, the installer) are still here too until the user says to take them out. A fix to the
engine or `renderer/core.js` that both need goes in both by hand. (The game's engine has no hotbar or merchant any more, so the job tool's files here no longer match it: use the copy.)

* **The job tool** (the Windows installer). Latest GitHub release: pre-release **v0.2.0**
  (`Job.Quest.Setup.0.2.0.exe`), built from the `v0.2.0` tag. Engine work since then (gear aside, which is campaign
  only) isn't in a release yet. Installing a new version over an old one keeps the player's saves and API key (they live
  in the app's user data, which the installer leaves alone).
* **The standalone campaign** ("Climb out of unemployment hell", `renderer/standalone/`): 20 levels, 5 bosses, gear
  after each boss (live). The user is play testing it themself for now (2026-12-22). **Send a play test** below makes
  a zip anyone can run from nothing (no repo, no installer); rebuild it only when the user asks.

## Set up

0. Install **Git** and **Node.js** (this was built and tested with Node 24.14). Building the installer needs Windows.
1. `git clone https://github.com/njolly78/job-quest.git`, then `npm install` in the `job-quest` folder.
2. Set the commit identity in the clone (it is per-repo, so it does not come with the clone):
   `git config user.name njolly78` and `git config user.email 268055301+njolly78@users.noreply.github.com`.
3. `npm start` runs the Electron app. `npm test` runs the save, file and campaign checks.
4. Browser preview (no Electron): `node scripts/preview.js`, then
   * `http://127.0.0.1:5178/?dev` is the whole app with mock saves in localStorage, plus dev hooks.
   * `http://127.0.0.1:5178/game/dev.html` is the engine test harness (presets, god mode, every boss, …).
   * `http://127.0.0.1:5178/standalone/` is the standalone campaign (add `?dev` for the engine's dev hooks and
     `JQStandalone.clearUpTo(n)` to skip ahead). Its save lives in that address's localStorage.
   * In the Claude desktop app, `.claude/launch.json` starts it as `jobquest-preview` when this folder is open.
5. Open the `job-quest` folder in Claude Code and ask it to read this file first. The conversation and Claude's own
   notes from the first PC don't move over; this file and `SPEC.md` carry what matters.
6. The first `git push` from a new machine asks you to sign in to GitHub (a browser window opens).

## Where things are

* `SPEC.md`: the design. **§7 "Revision 2"** overrides the older sections; every change since has an entry there.
* `renderer/game/README.md`: engine API, events, controls and rules, dev hooks, testing.
* `GAME-PLAN.md`: the plan for the finished campaign (shorter, all drawn by hand): decided, proposed and open.
* `LEVEL-PLANS.md`: one plan for each hand-drawn level, written before it is built (Level 2 so far; a rough version of it is playable, SPEC 7.21).
* `BACKLOG.md`: ideas for later. `/backlog <idea>` in Claude Code adds one (`.claude/commands/backlog.md`).
* `IDEAS.md`: raw ideas to grill first. `/idea <idea>` adds one; `/idea` alone grills the oldest with the user and
  then promotes it to the backlog, parks it or drops it (`.claude/commands/idea.md`).
* `README.md`: the player's guide (install, API key, controls, saves).
* `DESIGN-RULES.md`: the one set of design rules, for fights, levels, story and jokes, and what breaks them today. Read it before changing anything. `CLASS-ANSWERS.md`: each class's answer to each
  recurring problem (rule §4.1), with the gaps still open. `LEVEL-DESIGN.md`: a review of how levels are built,
  measured on the campaign's 22 levels of the time, with lessons and ideas (draft, 2026-12-22).
* `STANDALONE-PLAN.md` and `renderer/standalone/`: Job Quest as a standalone web game (no job search): a 20-level
  campaign that climbs out of unemployment hell, sharing the one engine. `campaign-core.js` is the level list, saves
  and rules (tested by `scripts/test-campaign.js`); `campaign.js` is the page. It isn't part of the installer.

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
* Boss balance bot: copy `scripts/boss-bot.js` into `test-saves/` and follow the comment at its top
  (`__fight` for one fight, `__gearRow` for one class with each gear path).
* `exports/`: `npx electron scripts/enemy-guide.js` writes `exports/Job Quest - Enemy Guide.pdf`.
* `dist/`: `npm run dist` builds the installer. See **Publish a release** below.
* `dist-web/`: `npm run build-web` builds the standalone campaign as a static web page (rebuild the engine first).
  It isn't published on the web yet: that's the user's call.
* `exports/Job-Quest-Demo.zip`: `npm run demo-zip`, the same build as a demo.
* `exports/Job-Quest-Climb-playtest.zip`: `npm run playtest-zip` (see **Send a play test**).

## Send a play test (standalone campaign)

1. `npm test` must pass. Then `npm run playtest-zip`: it rebuilds the engine, builds `dist-web/` and zips it as
   `exports/Job-Quest-Climb-playtest.zip` (about 300 KB) with one `Job Quest - Climb` folder inside.
2. Send that one file (email attachment, Drive, chat). The tester unzips it (right-click → Extract All) and
   double-clicks `index.html`. It runs in Chrome or Edge straight from the folder: no install, no server, no internet,
   no API key. `HOW-TO-PLAY.txt` in the folder (source: `renderer/standalone/HOW-TO-PLAY.txt`) has the controls, how
   saves work and what to report.
3. The save lives in that browser's storage for local files. Esc, Saves, "Save to a file" makes a `.json` backup the tester can
   send back, and "Load from a file" opens one: ask for it with a bug report to see their exact state.
4. Checked 2026-12-20 from a fresh unzip in a brand-new browser profile (Electron's Chromium over `file://`): the
   game loads with no console errors, a new game starts, level 1 plays, and the save survives a reload and a browser
   restart. The Claude desktop app's browser pane can't test this: it opens local files in a sandbox with no storage.

## Publish a release

Versions follow SemVer 0.x for the alphas: the minor number for new features (0.2.0 → 0.3.0), the patch number for
fixes only (0.2.0 → 0.2.1). Every release so far is marked **Pre-release**.

1. `npm test` must pass. Then `npm version 0.X.0 --no-git-tag-version` (changes `package.json` and
   `package-lock.json`), and update the version in the first lines of this file.
2. `npm run dist` builds `dist/Job Quest Setup 0.X.0.exe` (a few minutes, about 124 MB). It isn't code-signed.
3. Commit ("Version 0.X.0"), then `git tag -a v0.X.0 -m "Job Quest 0.X.0 (alpha)"` and `git push origin main v0.X.0`.
4. Open https://github.com/njolly78/job-quest/releases/new?tag=v0.X.0 and fill in the title "Job Quest 0.X.0 (alpha)",
   the notes (same sections as v0.2.0: Install or update, Controls changed, What's new, Fixes) and tick **Pre-release**.
5. Drag the installer from `dist` onto "Attach binaries". File Explorer hides `.exe` by default, so the right file shows as
   "Job Quest Setup 0.X.0", type **Application**, about 124 MB. The small file that shows as "…0.X.0.exe" is the
   `.exe.blockmap`: leave it. The file is over GitHub's 100 MB repo limit, which is why it's attached to a release
   rather than committed. GitHub renames it `Job.Quest.Setup.0.X.0.exe`.
6. When the upload finishes, click **Publish release**. Check that the SHA-256 GitHub shows under Assets matches
   `certutil -hashfile "dist\Job Quest Setup 0.X.0.exe" SHA256`.

With the GitHub CLI installed, steps 4–6 can be one command instead:
`gh release create v0.X.0 "dist/Job Quest Setup 0.X.0.exe" --prerelease --title "Job Quest 0.X.0 (alpha)" --notes-file notes.md`.

## Open threads

* The balance pass of 2026-12-19 is done (SPEC §7.18): sharpening +25%, daily coin purse and 2× prices, and the
  flip volley kept at 3 arrows. Enemy attacks and shots are 10% slower (§7.17). Since 2026-12-23 enemy health no longer
  grows with the level: later levels add new moves instead (`FOE_TRICKS` in 50-entities.js). Bosses still grow
  (`hpScale`, about 2.2× at level 22); reviewing that is in `BACKLOG.md`, as are gamepad support and key rebinding.
* Real Claude API calls (job search, resume, cover letter) have not been tested with a live key yet.
* Everything in `BACKLOG.md` → Ideas, and the ideas waiting in `IDEAS.md`.
* The standalone campaign: v1 and gear for all five classes are built and live (STANDALONE-PLAN.md, SPEC §7.20 and
  after). It hasn't been played end to end by hand yet; the user is play testing it.
  Its levels 1–4 are in the Unemployment Hell area, which the job tool's levels never roll.
* Waiting on the user: whether ghost fights drag on with the ranger or rogue.
* Boss times with every gear path are measured (STANDALONE-PLAN.md, "Boss times with gear"): every path within about
  10% of no gear, except the ranger's 4th volley arrow, now fanned out at a second enemy. The rogue was the slowest
  class at the Lich (21–23 s); Up + special now throws the dagger up at 50° and it takes about 17 s (2026-12-22).
* Class design direction (user, 2026-12-22): each class gets its own answer to each recurring problem (a foe
  overhead, a shot coming, a shielded foe, a crowd...), with its own strengths and weaknesses, rather than stronger
  copies of one move. The rogue's upward throw is the first; `CLASS-ANSWERS.md` is the draft table, with 4 gaps,
  waiting for the user's review.
* Latest boss timings (bot, seconds to win; it never dodges): imp 4–6, hydra 6–8, golem 10–12, dragon 9–17,
  lich 12–23. Bosses have no weak spots since 2026-12-23 (SPEC §7), so the ranger
  now takes about 20 s on the golem.
* The bot never strikes down or uses the knight's or wizard's special, so Shield Drop, the charge's damage and Blink
  Burst have no boss timings.
