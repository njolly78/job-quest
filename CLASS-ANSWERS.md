# Class answers (draft for review, 2026-12-22)

Design rule §4.1: each class has its own answer to each problem the game keeps posing, with its own strength and
weakness. This table is what the classes do **today**; **GAP** marks a cell where two classes share one approach or
a class has no real answer. Nothing below the table is built: it's a list of ideas to choose from.

## Who they are

| | Knight | Ranger | Rogue | Wizard | Monk |
|---|---|---|---|---|---|
| Identity | Slow and sturdy | Fast and precise, from range | The fastest; hit and run | Big area damage, slow to fire | Quick fists, combos |
| Hearts | 6 | 4 | 4 | 4 | 5 |
| Special | Shield charge (stuns all near the impact) | Flip volley (untouchable backflip, 3 arrows) | Dash-through stab (untouchable, ends behind the foe; since 2026-12-22) | Blink (teleport through danger) | Dash kick (untouchable) |
| Moves | Blocks with the shield; shrugs off knockback | Shoots up and down | Shadow double jump; slips past what it hits; backstab; hold attack to throw a piercing dagger (Up: throw up) | Glides over gaps; casts up and down | Punches shots back; dive kick |

## The recurring problems

| Problem | Knight | Ranger | Rogue | Wizard | Monk |
|---|---|---|---|---|---|
| **A foe overhead** (bats, the Lich, the Dragon) | Jump + up-slash: 2 damage, wide arc | Shoots straight up from the ground | Steps back and throws up at 50°; Shadowstep follows | Lightning straight up the staff: 2 damage to everything in the column | The dragon palm: springs ~2 tiles up to the foe, hitting all the way up (2 damage); once more in the air per jump |
| **A shot coming at you** | Blocks it with the shield, sends it back | Flips out of it (untouchable) | Dashes through it (untouchable; the blade cuts it) | Blinks through it | Punches it back |
| **A shielded foe** (the Gatekeeper) | Charge stuns it and drops its shield | A stagger arrow knocks the shield aside, then shoot | Dashes past the shield, then backstabs for double damage | A great fireball's fire patch burns it from underfoot, past the shield | **GAP:** from above or behind, like everyone |
| **A crowd** (imps, slimes, summons) | Charge stuns everything near the impact | Volley; piercing arrows (gear) | Piercing dagger down the line | The lightning chains; the great fireball's burst hits a group | Dash kick through them; flurry (gear) |
| **A fast swooper** (the bat's dive) | Block it, or swing as it comes | Shoot it on the way in | Slip past it | Blink away | Dash through it |
| **A gap or pit** | Plain jump; the slowest runner, so the shortest jump | Flip covers distance | Double jump | Glide | Dash kick across |

## Gaps and ideas (pick, change or drop)

1. **The rogue against shots.** Ideas: a thrown dagger knocks an enemy shot out of the air (the rogue's "parry at
   range": it costs the special's recharge); or the slip also works on shots, so a well-timed stab passes through
   one. The first keeps the rogue's ranged-and-quick identity; the second is riskier and more skilful.
2. **The monk against a foe overhead.** It's the knight's move with a lift. Ideas: the up-palm launches the monk
   higher (a rising strike, two hits on the way up), so the monk goes up to the foe instead of reaching; or a wall-
   kick up off walls. The knight keeps the wide, sure arc. **Built 2026-12-22 (the user: the up attack "feels weak"):**
   the dragon palm, the first idea, one hit per foe on the way up.
3. **The Gatekeeper for the ranger, wizard and monk.** Only the knight and rogue have a real answer. Ideas: an arrow
   to the Gatekeeper's feet staggers it (the ranger's precision); a fireball's burst behind it hits its back (the
   wizard's area); a monk's dash kick through it turns it around (the monk's speed).
4. **The knight and pits.** Every class jumps the same height, but the knight runs slowest, so it jumps shortest and
   has no extra move for gaps. That's a fair cost for the sturdiest class: keep it, unless play testing says it
   feels bad.

Before building any row: decide the answer, then measure it with the bot and by hand, like the rogue's throw.

## Plan: charge attacks and the rogue's swap (built 2026-12-22, all five classes; see Build order)

Holding attack (X) charges a heavy move: each class gets its own, and the charges answer gaps 1, 2 and 3 above.
The rogue also swaps two moves, so that the special key (C) is every class's escape.

### The shared rules

- **Tapping is unchanged.** The normal attack still fires on the press. Keep holding X and the charge glows from
  0.3 s and is ready at 0.7 s (the rogue 0.17 s and 0.35 s; the wizard ready at 0.9 s). Today's quick attacks, the
  monk's combo and the up and down strikes play exactly as now.
- **Ready shows on the hero:** motes drawn in while it builds, then a chime, a spark burst, a turning ring of gold
  lights and a white flash of the hero every 0.4 s. Letting go before ready adds nothing to the attack already made.
- **Charging costs something:** the hero walks at half speed (the knight stands still) and can still jump.
  Getting hit cancels the charge.
- **Up and down aim the charge** where it makes sense (the rogue's throw, the ranger's arrow, the wizard's spell).
- **Gear still counts:** each class's Signature pieces also boost its charged move, as the list below says.
- **The knight has no clash with the shield charge.** That's C held, then X. The charged stab is X held alone.

### Each class

| Class | Charged move (hold X) | Answers | Notes |
|---|---|---|---|
| Knight | **Charged stab:** a 2-tile thrust, 3 damage, heavy knockback | Reach without moving | Stands still while charging: the sturdy class pays in speed |
| Ranger | **Stagger arrow:** pierces, and staggers what it hits: knocks a Gatekeeper's shield aside for a moment, pushes back what it passes | Gap 3 | The pierce gear keeps everyday arrows piercing; this is the aimed shot |
| Rogue | **Thrown dagger** (moved here from the special; hold Up to throw up at 50°, as now) | Foes overhead (kept) | The shortest charge (0.3 s), since it's the rogue's ranged tool |
| Wizard | *(a meteor since 2026-12-24, over the Gatekeeper's shield: SPEC 7.21, the Storm)* **Great fireball:** bigger, faster, wider burst, and leaves a short fire patch where it lands | Gap 3 (the burst behind a Gatekeeper hits its back) | The longest charge (0.8 s) |
| Monk | **Counter stance:** an enemy hit during it does no damage and sets off a heavy counter-palm; releasing unhit does a normal palm | Defense with its own skill: the knight blocks, the monk counters | Not on "hold C": too close to the knight's block |

### The rogue's swap

- **C becomes the dash-through stab:** dart about 3 tiles forward, untouchable, hitting each foe passed and ending
  behind them, so the next stab is a backstab. Recharge about 0.8 s. It answers gap 1 (shots: dash through them)
  and gap 3 (the Gatekeeper: end up behind it).
- **The throw moves to hold X** and keeps its own recharge (0.7 s). Throwing and dashing no longer share one.
- **Shadowstep becomes the signature combo:** C while a dagger flies takes you to it; otherwise C dashes.
- **The rogue's gear changes with it:**
  - The body piece "the thrown dagger recharges faster" applies to the dash instead.
  - Twin daggers and Shadowstep stay on the throw.
  - The slip and backstab pieces are unchanged; the dash makes them stronger.
- **Also to update:** the HUD's special label, the class tip, the player guide and HOW-TO-PLAY.txt, the
  once-a-session rogue tip ("hold Up and hold attack to throw up"), and DESIGN-RULES §4.1.
- **Boss timings:** the boss bot throws with the special. Teach it the held throw and the dash, then re-time all
  bosses with and without gear. The Lich (16.7 s with no gear today) is the one to watch.

### Build order

1. **Built 2026-12-22:** the shared charge: hold timer, glow, half speed, release, cancel on hit. It does nothing in
   play until a class gets its move (CHARGE_MOVES in 50-entities.js). Checked: taps of 1 to 17 frames, the monk's
   combo and aimed taps play frame for frame the same in all five classes; ready, early release, aim, half speed (the
   knight still) and cancel by the special and by a hit all work.
2. **Built 2026-12-22:** the rogue's swap. The dash covers exactly 3 tiles (10 frames) and stops short, 0-13 px
   behind what it passed; the Gatekeeper's shield blocks its hit from the front, and the backstab after it hits for
   2. The throw is the charged move (ready at 0.35 s; the charge waits for the throw's own 0.7 s recharge). Boss
   times with no gear, before → after: imp 4.2 → 5.2 s, hydra 6.7 → 8.0, golem 11.6 → 11.3, dragon 16.8 → 17.8,
   Lich 16.7 → 19.7 (4 fights, 18.0-22.4); with Signature gear the Lich 11.3 → 12.3 s and 1 heart lost. A 0.6 s
   throw recharge didn't change the Lich (20.9 s), so it's the charge and the half-speed walk, not the throw rate.
   The bot doesn't dodge with the dash, so hearts lost overstate it.
3. **Built 2026-12-22:** the knight's stab and the wizard's great fireball. Checked: the stab hits at 32 px and
   misses at 36; the great fireball is 16 px, 4.2 px a frame, 3 damage, and its fire patch lands under the target and
   burns 3 times. Against a Gatekeeper from the front: the plain fireball 0, the great fireball 3 (the patch burns
   from underfoot, past the shield), the knight's stab 0 (its answer stays the shield charge).
4. **Built 2026-12-22:** the ranger's stagger arrow (it reuses the knight's stun, so no new Gatekeeper state was
   needed). Checked: a plain arrow does 0 to a Gatekeeper's front; the stagger arrow knocks its shield aside for 54
   frames, and a plain arrow then lands; through two slimes in a row it hits each for 2 and stuns each 20 frames.
5. **Built 2026-12-22:** the monk's counter stance (armed while ready, 0.5 s; the check sits in hurtHero, so it
   catches every hit a shield could stop, from either side). Checked: armed, a slime's touch does no damage and takes
   3 plus a 40-frame stun, from the front or behind (the monk turns); charging but not yet armed, the touch costs a
   heart; let go unhit, the palm does 2; after a counter it must be armed again. A bot that only holds X beat the Imp
   with no hearts lost but four times slower, and lost to the Golem and the Lich.

Each step is measured with the bot and by hand before the next.

### Open questions

- **From the start, or earned?** Charges could open at the first boss, so the first levels teach only the basics.
- **Does the job-search game get them too?** It shares the engine, so by default yes.
