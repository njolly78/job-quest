# Class answers (draft for review, 2026-12-22)

Design rule §3.5: each class has its own answer to each problem the game keeps posing, with its own strength and
weakness. This table is what the classes do **today**; **GAP** marks a cell where two classes share one approach or
a class has no real answer. Nothing below the table is built: it's a list of ideas to choose from.

## Who they are

| | Knight | Ranger | Rogue | Wizard | Monk |
|---|---|---|---|---|---|
| Identity | Slow and sturdy | Fast and precise, from range | The fastest; hit and run | Big area damage, slow to fire | Quick fists, combos |
| Hearts | 6 | 4 | 4 | 4 | 5 |
| Special | Shield charge (stuns all near the impact) | Flip volley (untouchable backflip, 3 arrows) | Thrown dagger (pierces; Up + special throws up) | Blink (teleport through danger) | Dash kick (untouchable) |
| Moves | Blocks with the shield; shrugs off knockback | Shoots up and down | Shadow double jump; slips past what it hits; backstab | Glides over gaps; casts up and down | Punches shots back; dive kick |

## The recurring problems

| Problem | Knight | Ranger | Rogue | Wizard | Monk |
|---|---|---|---|---|---|
| **A foe overhead** (bats, the Lich, the Dragon) | Jump + up-slash: 2 damage, wide arc | Shoots straight up from the ground | Steps back and throws up at 50°; Shadowstep follows | Casts fire straight up: 2 damage | Jump + up-palm: 2 damage, lifts the monk. **GAP:** the same jump-and-strike as the knight |
| **A shot coming at you** | Blocks it with the shield, sends it back | Flips out of it (untouchable) | **GAP:** no tool; out-runs it or double jumps | Blinks through it | Punches it back |
| **A shielded foe** (the Gatekeeper) | Charge stuns it and drops its shield | **GAP:** shoot from behind or above, like everyone | Get behind it: backstab for double damage | **GAP:** blink behind it, then the same as everyone | **GAP:** from above or behind, like everyone |
| **A crowd** (imps, slimes, summons) | Charge stuns everything near the impact | Volley; piercing arrows (gear) | Piercing dagger down the line | Fireball burst hits a group | Dash kick through them; flurry (gear) |
| **A fast swooper** (the bat's dive) | Block it, or swing as it comes | Shoot it on the way in | Slip past it | Blink away | Dash through it |
| **A gap or pit** | Plain jump; the slowest runner, so the shortest jump | Flip covers distance | Double jump | Glide | Dash kick across |

## Gaps and ideas (pick, change or drop)

1. **The rogue against shots.** Ideas: a thrown dagger knocks an enemy shot out of the air (the rogue's "parry at
   range": it costs the special's recharge); or the slip also works on shots, so a well-timed stab passes through
   one. The first keeps the rogue's ranged-and-quick identity; the second is riskier and more skilful.
2. **The monk against a foe overhead.** It's the knight's move with a lift. Ideas: the up-palm launches the monk
   higher (a rising strike, two hits on the way up), so the monk goes up to the foe instead of reaching; or a wall-
   kick up off walls. The knight keeps the wide, sure arc.
3. **The Gatekeeper for the ranger, wizard and monk.** Only the knight and rogue have a real answer. Ideas: an arrow
   to the Gatekeeper's feet staggers it (the ranger's precision); a fireball's burst behind it hits its back (the
   wizard's area); a monk's dash kick through it turns it around (the monk's speed).
4. **The knight and pits.** Every class jumps the same height, but the knight runs slowest, so it jumps shortest and
   has no extra move for gaps. That's a fair cost for the sturdiest class: keep it, unless play testing says it
   feels bad.

Before building any row: decide the answer, then measure it with the bot and by hand, like the rogue's throw.
