# Level plans

One plan for each hand-drawn level, written before it is built. The story and the order of the levels are in `GAME-PLAN.md`; the rules
every level follows are in `DESIGN-RULES.md`. Level 1 is built; Levels 2 and 3 are in, with their real art except for the extras listed under Level 2 (`renderer/standalone/maps.js`).

## Level 2, Basement 3: Records

Planned 2026-12-23. The printer mini boss, the mail slots, the lava chase, the mail tube and show-don't-tell were agreed with the user;
the layout, numbers and details here are proposed.

**In one line:** you print your application, the printer attacks, beating it sets the floor on fire, and you climb out posting
applications as you go.

**What the player should feel:** I did that. Then: go, go, go. Then: did any of those even arrive?

**How it differs from Level 1:** Level 1 is three floors walked in an S. This one is a shaft, climbed. About 46 tiles wide and 75 tall.

```
   floor 3   |  last slot, stairwell, EXIT     |   calm
             |---------------------------------|
   shaft 2   |  the long climb, lava behind    |   the hardest part
             |---------------------------------|
   floor 2   |  <-- the stacks: slime, mimic   |   breather
             |---------------- hatch ----------|
   shaft 1   |  the short climb, lava behind   |   learn the chase
             |---------------------------------|
   floor 1   |  landing --> PRINTER --> slot 1 |   the fight
```

### Beat by beat

| | What happens | New here | What it shows |
|---|---|---|---|
| **1. Landing** | You come up the stairs into Records. Quiet. A camera over the door turns to look. Water cooler | The camera, the mail tube on the wall | Older, yellowed copies of the posting under the new one |
| **2. The printer** | Your page is halfway out. Up takes it, it jams, you pull, it wakes. An open stretch, 26 tiles, with two low shelves | The mini boss (`GAME-PLAN.md`, "The printer") | A phone rings and nobody answers it as the light goes red |
| **3. The stack** | Your own page comes out, crumpled and torn. Then hundreds of clean copies. The wreck is on fire, and so is the paper round it. X FINISH IT! hangs over it, and every hit cracks the floor under it wider (or leave it: it goes by itself). It drops through, the files below go up in a burst of flame and lava fills the hole. Then the shutter opens, and the lava spills over the brim and runs along the floor after you (built 2026-12-24, after the user's play-tests: the link was "not super obvious", then it was not enough of "an initial threat"). Time clock. The first mail slot is on the flat with nothing near it: walk past, and a fan of pages flies in and shoots up the tube | Mail slots | Where the tons of applications come from |
| **4. Shaft 1** | The lava has the whole floor behind you. Burning pages float up past you, a rumble, the strip lights flicker, and two seconds later it starts to rise. Wide shelves, no enemies, two slots | The rising lava, easy | The Loudspeaker: "APPLICATIONS ARE READ IN THE ORDER RECEIVED. DO NOT RUN." |
| **5. The hatch** | You climb through and it slams shut under you. The lava thumps against it. Time clock | | |
| **6. The stacks** | Going left between shelves of files. A slime swallows a page as you post it: beat it, and the page flies out and into the slot by itself. Then a row of slots and one gold box, twitching: the Job Scam Mimic. The hatch behind you glows redder all the time | The mimic; the slime's trick | Typing it all in again; the offer that is too good. Different names on the slots, one tube |
| **7. Shaft 2** | Time clock, then the hatch blows. The long climb: shelves, then crumbling shelves (from Level 1), then ember drips, each alone first and then two together (the very first drip is on floor 2, where nothing is after you). A bot or two off the route, by the side slots, never on a shelf you have to land on. Three slots off to the side | Nothing: all of it has been taught | The tube runs beside you, and your pages overtake you |
| **8. The top** | The lava stops a floor below. One slot is left, by the exit, and one page: the crumpled one. In it goes | | The camera turns. The sign buzzes and the door opens. Nothing comes back down the tube |

**Why the crumpled page matters:** it is the only one of the hundreds that is really yours. In Level 13 it is on the assistant's desk, taped
back together. That is how they knew you.

### The rising lava

- **It warns first:** glow, rumble, flickering lights, about two seconds, every time it starts.
- **It isn't instant death.** One heart, the same hot bounce as the lava in Level 1, and it holds still for a second and a half so it can't catch you twice.
- **Speed: 1.25 tiles a second.** Measured in the rough version: every class can stop 1.7 seconds on every shelf and still stay ahead, by
  2.7 tiles at the nearest in shaft 1 and 4 in shaft 2.
- **One burn, one heart,** until you have landed again. And you can hear it: it bubbles faster the nearer it is.
- **It keeps up.** If you are far ahead it hurries until its glow shows at the bottom again. It never goes faster than that near you. A quick
  climber still gets a lead of 7 to 13 tiles.
- **Drawing the climb:** gaps are one tile at most, a crumbling shelf lets you jump straight on from where you land and has no drip over it, and
  nobody stands where you have to land.
- **It burns enemies too.**
- **After a death** you are back at the last time clock, and it waits until you start to climb.

### Mail slots

- Walk or jump past one and it takes its pages by itself. No button and no stopping, so it works in the chase.
- **Twelve on the way, three off it.** The three are the detours for a quick player, and the level's challenge is POST EVERY APPLICATION.
- **They pay nothing.** No coins, no hearts. That is the joke, and nobody says it.
- Built 2026-12-24. On the way: 1 on floor 1, 2 in shaft 1, 4 on floor 2, 4 in shaft 2, 1 at the top (NOW HIRING, TOP FLOOR, the job on the posting in Level 1).
  Off it, all in shaft 2: CLOUD NINE CAPITAL, SKYLINE TALENT, HARBOR FOODS. All three with the lava behind you are close, but every class can do it without stopping.

### Enemies

Slimes and bots from Level 1, and one new one, the mimic. No fliers: the first are in Level 3. Nobody stands where you have to land during the
chase. The shredders are only scenery here; they get their turn in Level 10.

### After a fall

The pencil drawing where you start again: the printer with an arrow at its page, or the lava with an arrow pointing up.

### What the game has, and what has to be made

- **Has:** maps as tall as we like, shelves, crumbling shelves, ember drips, the stairwell exit, slimes, bots, the mimic, the lava's bounce, a mini
  boss in an open stretch with no walls (the Ghosting Ghost).
- **To make:** the printer; the rising lava; mail slots and the tube; the hatch; the water cooler (before the printer) and the time clock as checkpoint; the turning camera; the drawings; the
  new challenge.
- **Fixed:** the check that proves a map can be finished topped out at 63 rows. It still only checks that a jump can be made, not that there is time
  for it with lava behind you; that has to be timed.

### Building it, in this order

1. **A rough version:** the map in plain blocks, the rising lava, and the printer with its three attacks but simple art. Is the chase fair for every
   class, and is the fight fun? If not, change it here, while it is cheap. **Built 2026-12-23** (numbers in SPEC.md): the chase measures fair; whether
   the fight is fun is for the user to say.
2. **The slots and the tube,** then the hatch, the slime's trick and the mimic.
3. **The looks:** printer art, the camera, the water coolers, the drawings, the lighting.
4. **A new player, watched and not helped:** do they pull the page? Do they look back at the lava? Do they notice where the pages go?

## What Levels 1 and 2 still need

The user, 2026-12-24: "let's get levels 1-3 really solid first". Looked over on screen that day.

**Level 1.** Done that day: the staff elevator works; Sam's empty desk, with the coffee still warm; the posting before the stairs; beach posters
where there were windows (there is no daylight in Basement 4); Sam walks off to the right before you can move; the loudspeaker calls you by
name, with the light on you alone; the small cake on your desk, its candle lit; the first secret area, with the red stapler in it; the memo at
the end of the level (every level has one). **Nothing left on the list.** Not yet played by the user since.

**Level 2.** It plays from start to finish, but it is still the rough version. Done 2026-12-24: the mail slots and the tube, the printer handing
over your crumpled page and the stack, the printer saying PAPER JAM, and pulling the page out stunning it. Still to do, in this order:
1. The slime that eats a page.
2. (The printer's real art: done 2026-12-24.) The phone on the wall, the camera, older copies of the posting, shelves of files on floor 2.

## Level 3, Basement 2: the mailroom

**A rough version was built 2026-12-24** (numbers in SPEC.md 7.21), 183 tiles wide, not yet played by the user. Whether it is fun, and too long, is for them to say.
Its real art was done the same day: the tube, the clerk's desk, the vents and gas, the crates, the water and the walls.
The layout and details below were proposed, not decided. From `GAME-PLAN.md`: a flooded mailroom, unread letters, sinking crates, gas, the Ghosting Ghost from the
first screen, Spam Wisps, the first automatic rejections, no stamp.

**In one line:** the fire you started set off the sprinklers, the mailroom is under water, and everything you posted is floating in it, unread.

**What the player should feel:** Oh no, those are mine. Then: something is watching me. Then: it saw it, and it still isn't going to answer.

**How it differs:** Level 1 is walked in an S and Level 2 is climbed. This one goes along and down: from a dry landing into the water, across it, and up
out of it at the far end. About 180 tiles wide and 33 tall. Slower and quieter than Level 2: nothing chases you, something follows you.

```
 landing                                                             exit
 ======\                                                          /======
        \  sorting hall     the crossing        dead letters     /
         ======= ~crate~ ==== ~crate~ ~vent~ == [cooler] GHOST ==
         ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
```

| | What happens | New here | What it shows |
|---|---|---|---|
| **1. Landing** | Smoke follows you up the stairs. The sprinklers cough, then come on, and the water starts to run down the steps ahead. Behind a frosted window a pale shape looks at you, and is gone. Vending machine | | Your fire did this |
| **2. The sorting hall** | A burst pipe pours onto dry floor, and past it a vent blows gas under two coins: both are met here first, where nothing can go wrong (since 2026-12-24). The mail tube ends here, over the water. Your pages drop out of it one by one and float off. An Auto-Reject Bot stamps each one that passes without looking up. It has its back to you: a free first hit | Gas; burst pipes |  Where the applications went |
| **3. The first crate** | A mail crate floats over a gap with solid ground close on both sides. Stand on it and it sinks, slowly | Sinking crates | |
| **4. Spam** | One Spam Wisp, over flat ground, low. Then one that meets you on the ground after a crate. Each keeps to its own spot | The first flier | Your inbox: plenty of mail, none of it for you |
| **5. The vent** | Time clock. A pipe under the water bubbles, then blows gas: a short hop. The third and last wisp, on the dry ground after it | | |
| **6. The crossing** | Crates and vents, two at a time and never three, and no wisps: from here it is only you and the dark. Over the first crate of each wide stretch a pipe has burst, so nobody flies across. The lights ahead go out one after another as the shape passes under them, and come back on behind it | Nothing: all of it has been taught | It is waiting for you |
| **7. Dead letters** | Water cooler and vending machine. Pigeonholes to the ceiling, all full. The Ghosting Ghost, in an open stretch, as it is now | The ghost | Each time it fades, two small ticks are left hanging in the air: it was read |
| **8. The way up** | One pigeonhole has your name on it. The letter in it says "Dear [NAME]" | | The first rejection, and nobody wrote it |

**No moving platforms** (user 2026-12-24: they "don't make a lot of sense" in the swamp). What moves here floats, and sinks when you stand on it.

**The game had:** water, sinking pads (the crates are these, drawn again), gas, wisps, bots, the ghost and its fight. **Made for it:** the sprinklers, the pages from the
tube, the crates' and the mailroom's art, the shape in the window, the lights going out, the ticks, the letter.

**Fair, from the start:** wisps low enough for a knight to hit from the ground, and never over a crate you have to land on. Water costs a heart and puts you back
on the last dry ground, as now.

**Where it went:** the old Levels 3 and 4 (two more made-up floors of hell) came out, and the ghost moved here from Level 5. The thermos grows after this level
now. The game has 20 levels.
