# Level design review (2026-12-22)

*(This is a review of the old, generated levels, kept for its reasons. The rules for drawing a level are in `DESIGN-RULES.md`, section 6.)*

*(Level numbers here are from before 2026-12-24, when three levels became one and the campaign went from 22 to 20.)*

How the levels are built, what that does to play, and lessons to choose from. Measured on the standalone campaign's
22 levels (generated in the dev build, `?dev`); the job tool's levels come from the same generator, so the findings
apply to both.

**Built so far:** idea 2, teach-test-twist (2026-12-22, SPEC entry "Teach, test, twist, finale"). Each level's
sections are listed in `geo.sections` (column, hazard, stage) for the dev tools. Findings 2, 3 and 7 below describe
the levels before it. Still open: ideas 1, 3, 4 and 5. Level 1 still gets twists and a finale: idea 1 (the campaign
curve) is where it would become a gentler first level.

## How a level is made today

`generateGeo` (40-plan.js) walks left to right and drops random pieces from a weighted list: flat, step, hill,
stairs, pit, coin-arc pit, platforms, pillar, stacked platforms (and moving platforms with that modifier). Hazard
sections are spaced evenly through the level, 1-3 hazard types from the area, repeated up to 6 times each (x2 for
the doubled length). Enemies are dropped every 6-12 tiles on flat ground, but **never inside a hazard section or
near a checkpoint**. Checkpoint flags sit at the thirds.

## What the 22 levels look like

| | Levels 1-6 (hell, swamp) | Levels 7-15 (forest, desert, autumn) | Levels 16-21 (snow, sky) |
|---|---|---|---|
| Length | 202-260 tiles, 38-50 s of running | 160-272 tiles, 30-52 s | 204-268 tiles, 39-51 s |
| Enemies | 16-26 | 9-19 | 12-24 |
| Something every | 4.7-6.5 tiles | 5.4-8.6 tiles | 5.4-6.5 tiles |
| Longest quiet stretch | 15-28 tiles | 13-26 tiles | 13-22 tiles |
| Ground height range | 1-6 | 1-6 | 2-6 |

(Level 22, the Golden Castle, is a victory lap on purpose: 3 slimes, 135 coins.)

## Findings

1. **No difficulty curve across the climb.** Level 1 has 18 enemies, 8 pits and 6 crumbling-ledge sections; level 21
   has 12 enemies and 6 pits. Every level is about the same length and density. Hazard counts and elites ramp a
   little; nothing else does.
2. **No curve inside a level either: a metronome.** The same hazard comes back on a steady beat, built the same way
   each time. The 6th crumbling ledge is the 1st again. Level 15 is 14 rubble drops and 5 spike traps on that beat.
3. **Hazards and enemies never meet.** Enemies are kept out of hazard sections, so every hard moment is one thing
   at a time. Nothing ever asks "dodge the geyser *and* the goblin".
4. **Nothing a level is remembered by.** A level is its area plus random pieces. Two forest levels differ only in the
   dice; none has a moment you'd describe to someone.
5. **One path, along the ground.** Ground heights stay within 1-6 tiles; platforms are short side shelves for coins.
   There's no high route, no hidden spot, no choice. For a story about **climbing** out of hell, the levels barely
   climb.
6. **Enemies ignore the terrain.** They're placed by spacing alone: never a goblin on the far side of a pit, a bat
   over a gap or a Gatekeeper on a narrow bridge, where the ground would make them interesting.
7. **Checkpoints go by distance, not by danger.** The flags sit at the thirds, wherever the thirds fall.

## Lessons (from good action-platformers, Nine Sols among them)

- **Teach, test, twist, finale.** Show a new hazard once where it's safe (a coin to lure you, no pit under it), then
  test it, then combine it with something else, then the hardest version just before the exit. Players learn by
  doing, and the level gets a shape.
- **Tension and release.** Build up toward each checkpoint, then give a calm stretch right after it. A steady beat
  wears you out without ever peaking.
- **A checkpoint right before the hard part.** A death should cost a few seconds of retry, not a walk back. Nine Sols
  puts its save points before each big challenge and boss.
- **One set piece per level.** One memorable moment (a long lily-pad chain, a lava run, a Gatekeeper on a bridge)
  gives a level its identity.
- **Optional routes with a reward.** A harder high path with coins or a secret. Players who want more can take it;
  everyone else isn't blocked.
- **Places where each class shines.** Foes overhead, a gauntlet of shots, a shielded foe on a ledge: spots where the
  answers in `CLASS-ANSWERS.md` matter, so playing a different class feels different.
- **The level's shape tells the story.** The climb should climb: vertical sections, more of them higher up.

## Ideas to pick from (my order)

1. **A campaign difficulty curve** (small): fewer enemies and hazard sections on the first levels, one new thing at a
   time, building to the snow and sky. Level 1 becomes the tutorial it should be.
2. **Teach-test-twist for hazards** (medium): each hazard section gets a stage (first, test, combined, finale) by its
   place in the level. The first is safe and alone; later ones bring an enemy or a pit; the last before the exit is
   the hardest. Calm stretch after each checkpoint; the flag moves to just before a hard section.
3. **Enemies placed by the terrain** (medium): from mid-campaign, some enemies take a spot the terrain makes
   interesting (across a pit, over a gap, beside a hazard).
4. **One set piece per level** (larger): a hand-picked signature section for each of the 22 levels, in the level
   table, built by the generator.
5. **High routes and climbing** (larger): optional upper paths with a reward, and vertical stretches in the later
   areas.

1 and 2 change the most for the least work. 4 and 5 are the big ones; they're better after 1-3, once you've played
the new shape.
