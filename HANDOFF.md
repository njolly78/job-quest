# Picking up Job Quest on another device

State on 2026-12-18: `main` on GitHub has all local work. The latest GitHub release is pre-release **v0.2.0**
(`Job.Quest.Setup.0.2.0.exe`), built from the `v0.2.0` tag. The friend had the 0.1.0 alpha. Installing a new version over
an old one keeps the player's saves and API key (they live in the app's user data, which the installer leaves alone).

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
* `BACKLOG.md`: ideas for later. `/backlog <idea>` in Claude Code adds one (`.claude/commands/backlog.md`).
* `IDEAS.md`: raw ideas to grill first. `/idea <idea>` adds one; `/idea` alone grills the oldest with the user and
  then promotes it to the backlog, parks it or drops it (`.claude/commands/idea.md`).
* `README.md`: the player's guide (install, API key, controls, saves).
* `STANDALONE-PLAN.md` and `renderer/standalone/`: Job Quest as a standalone web game (no job search): a 22-level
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
* Boss balance bot: copy `scripts/boss-bot.js` into `test-saves/` and follow the comment at its top.
* `exports/`: `npx electron scripts/enemy-guide.js` writes `exports/Job Quest - Enemy Guide.pdf`.
* `dist/`: `npm run dist` builds the installer. See **Publish a release** below.
* `dist-web/`: `npm run build-web` builds the standalone campaign as a static web page (rebuild the engine first).
  It isn't published anywhere yet: that's the user's call.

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

* The balance pass of 2026-12-19 is done (SPEC §7.18): enemy health capped at 3×, sharpening +25%, daily coin purse
  and 2× prices, and the flip volley kept at 3 arrows. Enemy attacks and shots are 10% slower (§7.17). Still open:
  gamepad support (there is none today, and no key rebinding).
* Real Claude API calls (job search, resume, cover letter) have not been tested with a live key yet.
* Everything in `BACKLOG.md` → Ideas, and the ideas waiting in `IDEAS.md`.
* The standalone campaign's v1 is built (2026-12-19) but not yet played end to end by hand; its next step is RPG
  growth (the backlog item). Its levels 1–4 are in the Unemployment Hell area (SPEC §7.20), which the job tool's
  levels never roll.
* Latest boss timings (bot, seconds to win; it never dodges): imp 4–6, hydra 6–10, golem 9–11, dragon about 16,
  lich 13–22 for every class. The golem and hydra take +1 from arrows and fireballs ("WEAK SPOT!").
