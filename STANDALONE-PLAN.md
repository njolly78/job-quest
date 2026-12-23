# Plan: Job Quest as a standalone game

Status: **v1 built 2026-12-19** (`renderer/standalone/`, SPEC §7.20), with the recommended answers to decisions 1–3
and 5: a web page, the Job Quest name and joke, 22 levels, the caves as the bottom of the climb for now. Tested with
the dev hooks and `scripts/test-campaign.js`; not yet played end to end by hand. Differences from the plan below:
the hero picked a class on a setup screen after the opening card (since 2026-12-23: a wake-up scene and class stands inside Level 1, SPEC §7.20), and the engine also takes
a level `title` so the first four levels are the basements of unemployment hell. Added the same day: the
office-worker hero look (`setHeroLook('office')`, SPEC §7.20), the base for RPG growth, and the Unemployment Hell
area for levels 1–4 (decision 5's second half, with the office touches on the world map).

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
  | 1–4 | Runs (applied) | Unemployment Hell, the bottom (the caves until the area was built) |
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
  **The bottom was the weak spot:** v1 first used the caves under a hell name. **Built 2026-12-19:** a real
  "Unemployment Hell" area (cubicle caverns, a lava river of unread applications, office furniture in the rock,
  SPEC §7.20); decision 5.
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

- ~~Office touches on the world map~~ **Done 2026-12-19** with the Unemployment Hell area: the hell levels sit on
  red rock with filing cabinets, water coolers and cubicle walls, and the levels themselves have office props.
  Office touches across the whole map (above the hell levels) would be a backlog item.
- **A world map that visibly rises.** Today the map's path winds left to right; in v1 the climb shows through the
  areas and the chapter cards. A map that climbs upward is an engine change for later.
- **RPG growth, the step right after v1** (`BACKLOG.md`, grilled 2026-12-19): today hero levels and relics change
  nothing in play. The hero wakes up as an office worker and picks a weapon (the class, with its core kit and
  dodge); each boss gives a big gear piece you can see, hero levels give small steps; growth is shared so switching
  class is free. First the knight's full set as a prototype; then settle how gear and the blacksmith fit together.
- An installer version, achievements, more than one save, sharing a run, a hard mode.
- Publishing the page anywhere (GitHub Pages, itch.io): your call, after v1 works.

## RPG growth: gear for every class (2026-12-19; all five classes built and live)

**Goal:** the hero visibly grows, in the player's own way. Each boss adds a piece of gear you can see, and you choose
one of three versions of it. Hero levels add small steps in between.

**Decided with the user (2026-12-19):**
- **+1 heart at hero levels 3, 5 and 7.** A full climb earns about 2,000 XP (about hero level 7). The levels in
  between give only the new title.
- **The knight's shield charge is in the starting kit.** Each class starts with its whole core kit; gear adds to it
  and never gates the class's main moves.
- **All five classes get their sets before gear ships.** There's no stopgap. The knight's set is built first, as the
  test that the system plays well.
- **Every piece comes in three options**, for customization.
- **Each class keeps its own choices.**
- **Changing a choice costs coins at a rest stop's blacksmith** (scrap is too scarce for it).
- **Last Stand is an amulet for every class**, and each class's tier 5 is its own, distinct piece.

### How it works

- **Gear tier = bosses beaten (0–5)**, worked out from the save's cleared levels (7, 12, 16, 19, 21). Older saves
  get their tier at once and can't disagree with it.
- **Each tier is a slot:** 1 body, 2 hands, 3 legs, 4 the class's item (the shield, bow, daggers, staff or hand
  wraps), 5 the back. Every class has its own drawing of each slot, so 25 drawings in all.
- **Three paths at every tier, the same three for every class:**
  - **Sturdy:** survive more.
  - **Swift:** move and recover faster.
  - **Signature:** the class's own move gets better.

  The path also sets the piece's colours: steel for Sturdy, light blue for Swift, the class's own colour and gold for
  Signature. You can read a hero's build at a glance, and there are 25 drawings, not 75.
- **Each class keeps its own choices** (user decision), so a ranger can be Swift where the knight is Sturdy. The save
  gains one field, `gearPaths`: up to 5 choices for each class.
- **You choose when you earn a piece.** The reward screen after a boss shows the three options, each drawn on your
  hero.
  - **The first time you play a class at a tier,** the same picker asks for its choices, free, so trying a class
    still costs nothing (DESIGN-RULES 3.4). It asks when you switch to the class, or at the next rest stop if you
    skip it; until then that class uses Signature.
  - **Changing a choice you've made costs 40 coins a slot at a rest stop's blacksmith** (user decision: coins, not
    scrap). That's a little more than a potion, so a choice carries weight but is never a trap.
- **Gear never raises damage across the board.** Sharpening at the blacksmith stays the one way to do that. A
  Signature option may change one move's numbers (the knight's charge hitting for 2), never every attack.
- **Each option is felt in the first fight after you take it** (DESIGN-RULES 3.2). Its line on the reward screen
  says what it does, with a number.

### Sturdy and Swift (the same for every class)

| Tier, slot | Sturdy | Swift |
|---|---|---|
| 1 body | +1 heart | runs 8% faster |
| 2 hands | after a hit, untouchable 0.5 s longer | the special recharges 15% faster |
| 3 legs | +1 heart | jumps 8% higher (a bonus only: nothing required needs it, DESIGN-RULES 2.4) |
| 4 item | potions heal 1 more heart | runs 8% faster |
| 5 back | +1 heart | one extra jump in the air |

All Sturdy gives +3 hearts. With the level hearts that's +6 (the knight 6 → 12); the cost is giving up every Swift
and Signature option. The numbers are first guesses and will be tuned in play.

### Signature (one line per class)

| Tier | Knight | Ranger | Rogue | Wizard | Monk |
|---|---|---|---|---|---|
| 1 | the charge's area stun reaches 32 px (was 24) | the flip volley fires a 4th arrow, at a second enemy (fanned out wide with none) | the thrown dagger recharges in 0.5 s (was 0.7) | the fireball's burst is a third bigger | the finisher comes after 1 landed jab (was 2) |
| 2 | the charge hits for 2 (was 1) | arrows go through the first enemy they hit | the slip after a hit lasts 0.4 s (was 0.2) | blinking leaves a burst where you were | shots punched back hit for 3 (was 2) |
| 3 | 4 guard pips (was 3) | the flip volley recharges in 1.7 s (was 2.2) | a backstab does triple damage (was double) | the blink recharges in 1.1 s (was 1.4) | the dash kick recharges in 1.6 s (was 2) |
| 4 | shots sent back by the shield hit for 3 (was 2) | an arrow slows what it hits for 1 s (it acts every other frame) | throws two daggers, one above the other | a fireball that hits a wall or floor bursts, then bounces back once | a landed punch stuns for 0.25 s, at most once a second per enemy (so the combo can't pin it) |
| 5 | **Shield Drop:** down + attack in the air plunges until it lands, stunning everything within 32 px of where it lands or of the foe it bounces off | **Eagle Eye:** arrows curve toward the nearest enemy ahead (within 140 px) | **Shadowstep:** special while a thrown dagger flies takes you to it | **Arc:** a fireball's hit jumps to one more enemy within 48 px, for 1 | **Flurry:** the finisher is three blows: 1, 1, then the 2-damage uppercut |

### The amulet: Last Stand for every class

**The Rejection Amulet** ("rejected, but not out"): once per level, a hit that would take your last heart leaves you
on 1 instead, with a flash and "LAST STAND". Every class gets it, outside the five slots. It's the reward for the
second forge (level 14, the rejection level), so it lands before the snow peaks and the last three bosses. The
user asked for Last Stand as an amulet for every class; the forge is my pick for where it comes from. It's drawn as
a small pendant on the tie.

### Engine and campaign changes

As built (2026-12-19):
- `JQGame.setGear({ byClass, tier, amulet, refitCost })`, or `null` for none. The job tool never calls
  it, so it plays and looks as it does today. `renderer/game/src/57-gear.js` holds the tables (`GEAR_SHARED` for
  Sturdy and Swift, `GEAR_SIGNATURE` and `GEAR_NAMES` per class), the effects, Last Stand, Shield Drop and the
  picker; the drawings are in `20-heroes.js`. Each class has its own body piece (the knight's breastplate, the
  ranger's jerkin, the rogue's jacket, the wizard's robe, the monk's gi) and back piece (a cape, or the rogue's
  scarf and the monk's sash); the item recolours the class's weapon. Colours: steel (Sturdy), teal (Swift), and each
  class's own for Signature (knight gold, ranger leaf green, rogue violet, wizard magenta, monk saffron).
- `JQGame.setLevelHearts(n)`: the hearts from hero levels 3, 5 and 7, separate from gear, so they work while gear
  is off (user request 2026-12-19). The campaign always sends them.
- Last Stand is once a level, and comes back at a checkpoint respawn (TRY AGAIN), a fresh start from the flag (user
  request 2026-12-19). The feather revives in place and doesn't reset it.
- The picker: the three versions side by side, each drawn on your hero, with its name and line; left/right and C.
  It opens on the map whenever an earned slot has no choice for the current class (after a boss, or after switching
  to a class not played since), free; story cards wait for it. At a rest stop the blacksmith has a "Refit gear"
  button: up/down picks the slot, 40 coins a change, free for a slot not chosen yet.
- The save gains `gear` (each class's five choices). The tier (bosses beaten), the amulet (the second forge, level
  14) and the level hearts are worked out from the save, so older saves get their slots and choose on the map.
- On in the campaign (`GEAR_LIVE` in `campaign-core.js`, turned on 2026-12-19 once every class had its set). Set
  it false to hide gear again; `?gear` on the page still shows it then, for testing.
- `scripts/test-campaign.js`: the tier, the amulet level and the level hearts; choices kept per class and cleaned;
  older saves; the job tool's engine starts with no gear.

### Build order

1. The system, Sturdy and Swift, the reward picker and the refit row, with the **knight's** five drawings and
   Signature line. You play levels 7–12 with the knight; we tune.
2. The other four classes: their drawings and Signature lines, each checked with the dev hooks (built 2026-12-19;
   boss times not measured yet).
3. Gear goes live in the campaign only when all five are done, and the user turns it on (`GEAR_LIVE`). Turned on
   2026-12-19, before the boss-time check; that check is still to do, in play.

### How we'll know it works

- Each option is checked on its own with the dev hooks, with numbers: hearts, speeds, recharge times, the Signature
  effects, and the once-per-level saves firing once.
- Boss times for each class with each path on arrival. A boss should still take about as long as today with any
  path, and no path should be clearly best: if everyone would pick it, it's tuned down.
- All three options of each piece are drawn on all five classes. They must read apart at play size, and the hero
  must still read as the class.

### Boss times with gear (measured 2026-12-20, `scripts/boss-bot.js` `__gearRow`)

Each boss with the slots you have on arrival, all of one path, the bot's average of 4-5 fights. Seconds to win /
hearts lost. The bot never dodges, so hearts lost is "how much it hurts", not "would you die".

| Boss (slots) | Class | No gear | All Sturdy | All Swift | All Signature |
|---|---|---|---|---|---|
| Hydra (1) | knight | 6.2 / 1.6 | 5.9 / 1.8 | 5.8 / 2.0 | 5.9 / 2.0 |
| | ranger | 8.3 / 1.8 | 7.2 / 1.6 | 6.7 / 2.0 | 7.7 / 2.0 |
| | rogue | 7.5 / 1.8 | 6.0 / 0.8 | 7.4 / 1.8 | 6.3 / 1.2 |
| | wizard | 7.1 / 2.0 | 6.8 / 2.4 | 6.2 / 1.6 | 7.0 / 2.0 |
| | monk | 7.0 / 2.8 | 7.1 / 3.0 | 8.1 / 3.6 | 6.7 / 3.0 |
| Golem (2) | knight | 11.4 / 3.0 | 11.2 / 3.0 | 11.4 / 3.0 | 11.3 / 3.0 |
| | ranger | 10.1 / 2.0 | 10.3 / 2.3 | 10.5 / 1.5 | 9.9 / 2.3 |
| | rogue | 11.5 / 2.0 | 11.5 / 2.2 | 11.5 / 2.2 | 11.5 / 1.0 |
| | wizard | 10.6 / 3.0 | 10.5 / 3.0 | 10.6 / 3.0 | 10.5 / 3.0 |
| | monk | 11.5 / 3.6 | 11.3 / 3.0 | 11.7 / 4.2 | 11.6 / 4.0 |
| Dragon (3) | knight | 17.3 / 2.0 | 17.3 / 2.0 | 16.7 / 4.0 | 17.3 / 2.0 |
| | ranger | 9.9 / 1.0 | 9.9 / 1.0 | 14.0 / 0.0 * | 9.1 / 1.0 |
| | rogue | 16.1 / 0 | 16.1 / 0 | 16.2 / 0 | 16.1 / 0 |
| | wizard | 16.2 / 2.0 | 16.2 / 2.0 | 16.7 / 2.0 | 16.2 / 2.0 |
| | monk | 15.1 / 2.0 | 15.1 / 2.0 | 16.3 / 3.0 | 15.1 / 2.0 |
| Lich (4) | knight | 16.1 / 7.0 | 17.3 / 6.6 | 15.1 / 6.6 | 16.4 / 6.8 |
| | ranger | 14.1 / 4.3 | 12.1 / 2.8 | 12.8 / 2.5 | **10.1 / 2.3** |
| | rogue | 22.7 / 5.0 | 21.0 / 5.8 | 21.1 / 4.5 | 21.8 / 6.8 |
| | wizard | 18.7 / 4.8 | 17.4 / 3.3 | 16.6 / 4.5 | 16.1 / 3.5 |
| | monk | 16.1 / 7.6 | 15.3 / 5.8 | 14.0 / 6.2 | 12.5 / 5.2 |

\* The Dragon fight is the same every run (9.9 s every time with no gear, 14.0 s every time with Swift): the bot
lands in a worse rhythm, not a gear effect.

What it says:
- **Hydra, Golem, Dragon:** every path within about 10% of no gear. Nothing to tune.
- **Lich:** the same setup varies a lot (the monk, 12-22 s), so 20% gaps can be noise; split out piece by piece,
  neither monk piece helps on its own. The one real outlier is the **ranger's 4-arrow volley**: alone it takes the
  Lich from 14 s to about 10 s (3 of 4 fights ~9.7 s); the volley's faster recharge alone does nothing (14.0 s).
- **Sturdy does its job:** at the Lich it roughly halves the share of hearts used (ranger 1.06 to 0.46 of its
  hearts, wizard 1.19 to 0.54, monk 1.52 to 0.83) without slowing the fight.
- **Swift barely changes boss fights.** Its worth is in the levels (running, jumping), which the bot doesn't measure.

**Fix (user decision 2026-12-20): the 4th volley arrow fans out.** The 3 arrows go at the nearest foe as before; the
4th goes at the next foe ahead, or wide of the volley with none. Re-measured: the Lich with only that piece 12.1 s
against 12.6 s with no gear (was 11.6 against 14.1); all Signature 12.8 s. In a group it still pays: a slime with a
bat above it, or two slimes in a row, take 3 + 1 (3 + 0 without the piece); one slime alone takes 3 either way.

**Fix (2026-12-22): the rogue throws up.** The rogue took 21-23 s at the Lich with any gear, against 12-17 s for
every other class. Every class deals the Lich the same damage; the rogue landed it slower because the Lich floats out
of reach most of the fight, a jump has time for about one swing near its top, and the knight's and monk's up-strikes
hit for 2 where the rogue's hit for 1. A double-jab up-stab fixed the time (about 15 s) but made the rogue a weaker
knight; the user chose its own answer instead: **Up + special throws the dagger up and forward at 50°** (twin daggers
at 43° and 57°), so the rogue steps back and throws, and Shadowstep can follow it up. The up-stab stays one hit.
Re-measured (bot taught to step back and throw): no gear 16.7 s over 8 fights (14.0-19.8), 4.8 hearts lost; Sturdy
19.0, Swift 18.4, Signature 11.3 (both daggers go up and recharge faster; the monk's Signature is 12.5, the ranger's
12.8). Other bosses unchanged: imp 4.2, hydra 6.7, golem 11.6, dragon 16.8.

### Settled in round 2 (2026-12-19)

1. Path choices: **each class keeps its own** (user).
2. Changing a choice: **coins at the blacksmith** (user), **40 coins a slot** (my pick); a class's first choices are
   free.
3. Tier 5: **Last Stand becomes the Rejection Amulet for every class** (user), from the second forge (my pick); each
   class's tier-5 Signature is now its own distinct move (my picks, in the table).

Estimated size: the system, the pickers and the knight's set are a solid session or two; each other class is about
half a session (five drawings in three colours, five effects, tests). All five come to about four sessions.

## Decisions for you

1. **Web page first, or an installer like the job tool?** I recommend web: nothing to install, easiest to share.
2. **Keep the name and the job-market joke?** I recommend yes: the monsters, bosses and jokes are the game's
   personality, and anyone who has job hunted gets them. A rename would mean redoing the title and many texts.
3. **22 levels?** Long enough for all five bosses with breathers. A guess at play time is 1.5 to 2.5 hours; we'll
   know after playing it.
4. ~~Opening and ending cards in v1, the full storyline after?~~ **Decided 2026-12-19: the climb is in v1.** In a
   fixed campaign it's cheap (no old saves to re-skin).
5. ~~The bottom of the climb: caves under a hell name in v1, or a new "Unemployment Hell" area first?~~ **Done:**
   the caves for v1, and the new area built right after (2026-12-19).

Estimated size: the engine options are about an hour's work; the campaign page, saves and cards are the bulk, a
solid session; testing and docs another session.
