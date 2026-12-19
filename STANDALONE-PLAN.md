# Plan: Job Quest as a standalone game

Status: **v1 built 2026-12-19** (`renderer/standalone/`, SPEC §7.20), with the recommended answers to decisions 1–3
and 5: a web page, the Job Quest name and joke, 22 levels, the caves as the bottom of the climb for now. Tested with
the dev hooks and `scripts/test-campaign.js`; not yet played end to end by hand. Differences from the plan below:
the hero picks a class on a setup screen after the opening card (not the map's picker), and the engine also takes
a level `title` so the first four levels are the basements of unemployment hell. Added the same day: the
office-worker hero look (`setHeroLook('office')`, SPEC §7.20), the base for RPG growth.

## Goal

A second way to play the same game, for people who aren't job hunting: a fixed campaign where beating a level opens
the next one, instead of real applications opening the path. It shares the one engine (`renderer/game/`) with the job
tool, so every engine fix and feature lands in both.

**Why it's worth it, and when it isn't.** The engine is the expensive part and it's already separate: the job tool
only feeds it a list of levels, the rewards after each clear, the hero and the saves. A standalone version replaces
those four jobs with a small campaign script. It's worth doing only if other people are meant to play it. If it's for
fun alone, polishing the job tool for its one real player pays off more.

## Rules that don't change

- **The job tool never gets a "play anything" mode.** Its settled rule is "apply first, then play" (SPEC §1). The
  standalone game is a separate page and save; nothing in it touches the job tool's saves.
- **One engine, no copy.** A copied engine drifts and every fix has to be made twice.

## First version (v1)

A web page that runs in any browser (the engine already does; the dev harness proves it). No installer, no server,
no API key, no network.

- **The campaign:** 22 levels in a set order, made with the existing level maker (`planZone`) from a fixed seed, so
  every player gets the same campaign. The job-search arc becomes the campaign's shape, and **the story is the
  climb**: the hero wakes up in unemployment hell and climbs up and out (user decision 2026-12-19). Each level's area
  is set by its place in the climb instead of rotating, so going up is something you see, not just read:

  | Levels | What | Area (height) |
  |---|---|---|
  | 1–4 | Runs (applied) | Caves: unemployment hell, the bottom |
  | 5 | Hunt: the Ghosting Ghost (heard back) | Swamp: the first daylight |
  | 6 | Run | Swamp |
  | 7 | Boss keep, round 1: Phone Screen Imp | Forest |
  | 8 | Forge (rejected): a forged relic, a breather | Forest |
  | 9–11 | Runs and a hunt | Forest, then desert |
  | 12 | Boss keep, round 2: Panel Hydra | Desert |
  | 13–15 | Runs and a forge | Autumn ruins: the foothills |
  | 16 | Boss keep, round 3: Technical Golem | Snow peaks |
  | 17–18 | Run and a hunt | Snow peaks |
  | 19 | Boss keep, round 4: Hiring Manager Dragon | Sky islands |
  | 20 | Run | Sky islands |
  | 21 | Boss keep, round 5: Final Round Lich | Sky islands |
  | 22 | The Golden Castle, then the ending | Above the clouds |

  This needs no engine change: the campaign script sets each level's area, as the dev harness already does. The
  satire stays tongue-in-cheek; the game underneath is a side-scrolling adventure RPG.
  **The bottom is the weak spot:** no area looks like an office hell yet, so v1's levels 1–4 are the caves under a
  hell name. A real "Unemployment Hell" area (cubicle caverns, a lava river of unread applications, office
  furniture in the rock) is new art; see decision 5.
  Rest stops (shops and the blacksmith) come after every 5th level, as now: after 5, 10, 15 and 20.
  Company names come from a fixed list of made-up companies. The existing difficulty ramp (enemy health and elites
  rising with level number) already fits a campaign of this length.
- **Unlocking:** the map shows every level up to the first one not yet beaten. Beating it adds the next with the
  existing "NEW LEVEL UNLOCKED!" banner. Replays stay free, as now.
- **Rewards:** the same as the job tool's first-clear rewards (level clear 20 XP, coins up to 50, a boss 40, a met
  challenge 25, relic rolls), using `renderer/core.js` for XP, levels, titles and relics as it is.
- **The hero:** pick a class and a name on first start (the engine's hero picker on the map already swaps class).
- **Saves:** one save in the browser (localStorage): cleared levels, best times, stars, XP, relics and the coin,
  scrap and item stash. Export and import as a file, so clearing the browser isn't the end of a save.
- **An opening card and an ending card:** two short text-and-picture screens. The opening: the hero wakes up in
  unemployment hell, and the only way is up. The ending plays after the Golden Castle with "JOB QUEST COMPLETE",
  time played and stars.
- **Chapter cards:** a one-line card the first time you reach a new area ("You smell fresh air. The swamp, at
  least, is above ground."), so the climb is told as well as seen. Five or six lines in all.

## Engine changes (small, behind options; the job tool keeps today's behavior)

- `mount(canvas, { onEvent, gate: { title, line, action } })`: the locked gate's text. Today it says "Send an
  application to open the path" and "ENTER: open the Job Board"; the campaign's says "Beat the last level to open
  the path" and has no action.
- The title screen's "A JOB SEARCH ADVENTURE" line becomes an option too.
- Nothing else in the engine needs to change for v1.

## Files

- `renderer/standalone/index.html`, `campaign.js` (the level list, unlocking, rewards, saves), `standalone.css`.
  They load `../game/index.js` and `../core.js`, so the browser preview serves them at
  `http://127.0.0.1:5178/standalone/` with no build step.
- `scripts/build-web.js`: copies the page, the engine and core into `dist-web/` for hosting.
- `package.json`: keep `renderer/standalone/**` out of the job tool's installer.
- `scripts/test-campaign.js` (added to `npm test`): the campaign is the same every time, unlocks only in order,
  and the save cleaner drops bad data.

## How we'll know it works

- In the browser: start fresh, beat level 1, check level 2 unlocks and nothing past it; reload and check the save;
  export, clear, import. Use the dev hooks to clear levels quickly and reach the ending.
- Play levels 1, 7, 12 and 22 by hand for difficulty.
- The job tool's checks still pass, and its gate and title still read as before.

## Not in v1 (later backlog items)

- **Office touches on the world map** (user request 2026-12-19): filing cabinets, water coolers and cubicle walls as
  map decorations around the bottom of the climb (the hell levels), tying in with the "Unemployment Hell" area.
  Office props inside levels, or across the whole map, are bigger art jobs for the backlog.
- **A world map that visibly rises.** Today the map's path winds left to right; in v1 the climb shows through the
  areas and the chapter cards. A map that climbs upward is an engine change for later.
- **RPG growth, the step right after v1** (`BACKLOG.md`, grilled 2026-12-19): today hero levels and relics change
  nothing in play. The hero wakes up as an office worker and picks a weapon (the class, with its core kit and
  dodge); each boss gives a big gear piece you can see, hero levels give small steps; growth is shared so switching
  class is free. First the knight's full set as a prototype; then settle how gear and the blacksmith fit together.
- An installer version, achievements, more than one save, sharing a run, a hard mode.
- Publishing the page anywhere (GitHub Pages, itch.io): your call, after v1 works.

## Decisions for you

1. **Web page first, or an installer like the job tool?** I recommend web: nothing to install, easiest to share.
2. **Keep the name and the job-market joke?** I recommend yes: the monsters, bosses and jokes are the game's
   personality, and anyone who has job hunted gets them. A rename would mean redoing the title and many texts.
3. **22 levels?** Long enough for all five bosses with breathers. A guess at play time is 1.5 to 2.5 hours; we'll
   know after playing it.
4. ~~Opening and ending cards in v1, the full storyline after?~~ **Decided 2026-12-19: the climb is in v1.** In a
   fixed campaign it's cheap (no old saves to re-skin).
5. **The bottom of the climb: caves under a hell name in v1, or a new "Unemployment Hell" area first?** I recommend
   the caves for v1 and the new area right after: it's the story's opening image and worth doing well, but it's a
   whole area of new art and shouldn't hold up finding out whether the campaign is fun.

Estimated size: the engine options are about an hour's work; the campaign page, saves and cards are the bulk, a
solid session; testing and docs another session.
