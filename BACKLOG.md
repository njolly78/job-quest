# Job Quest backlog

Ideas for later. Add one with `/backlog <idea>` in Claude Code, opened in this repo (`.claude/commands/backlog.md`); newest at the bottom of **Ideas**.
Rawer ideas go to `IDEAS.md` with `/idea <idea>`, and reach this list only after `/idea` has grilled them.
When an idea gets built, move it to **Done** with the date.

## Ideas

- [ ] 2026-12-18 — A two-phase final boss for "offer accepted" in the Golden Castle.
- [ ] 2026-12-18 — More variety in the music themes for different areas.
- [ ] 2026-12-18 — Give the Golden Castle a final boss (pick from the ideas offered); once it's beaten, play a treasure room cutscene and then a "JOB QUEST COMPLETE" victory screen. (Builds on the two-phase final boss idea above.)
- [ ] 2026-12-18 — Unlockable items from completing stages that give buffs to speed, jump, health, etc. when equipped.
- [ ] 2026-12-18 — Give each of the hydra's heads its own attack: one lunges, one shoots a projectile, and the third does something else.
- [ ] 2026-12-18 — Make going to the job board on the World Map actually enter an area where the player can see the job options brought in from Claude.
- [ ] 2026-12-19 — Standalone game only (STANDALONE-PLAN.md), right after v1: RPG growth as gear you can see. The hero wakes up as an office worker (white shirt, black tie, slacks) and picks a weapon, which sets the class and brings its core kit, dodge included. Each boss on the climb gives a big gear piece; hero levels give small steps (+1 heart) in between. Growth is shared, so changing weapon changes class with gear at the same tier and trying a class costs nothing; the class decides which pieces and what they do. First version: the knight's full set as a prototype, the other classes unchanged until theirs exist. Then decide how gear and the blacksmith's sharpening fit together. (Grilled with /idea. The office-worker look with each class's full gear is built, 2026-12-19: growth means drawing a piece only once it's earned.)
- [ ] 2026-12-23 — Make the campaign shorter, about 13 levels, every one drawn by hand like Level 1 (Nate decided 2026-12-23; the plan and what it touches are in `GAME-PLAN.md`).
- [ ] 2026-12-23 — Key remapping and controller support (there is neither today).
- [ ] 2026-12-23 — Check flying enemies against the melee classes (knight, rogue, monk): are they still a little unfair?
- [ ] 2026-12-23 — Make the demo a real demo: end it after Level 1 with a "to be continued" screen. `npm run demo-zip` makes the full game under another name today. Nate to decide: build this, or drop the demo zip.
- [ ] 2026-12-23 — Review boss health growth: bosses still gain health by level (`hpScale`, about 2.2× base at Level 22) while other enemies don't (DESIGN-RULES: harder means more to deal with, not more health). Play a late boss first; if it drags, cap the growth and give the boss a new move instead. Nate to decide.
- [x] 2026-12-24 — The wizard needs a rework: "The spells aren't inspiring, flashy, or cool" (Nate). (Built the same day, SPEC 7.21: the Storm, with an element for each attack and a wind double jump.) Three directions were put to him: the Storm (the same frost, freeze and lightning, each cast far bigger: crystals bursting out of the air, a pillar of ice, a forking bolt, a meteor for the held attack; recommended), the Conjurer (orbs that circle him and are thrown together), Office magic (paper storms, sprinklers, the strip lights).
- [x] 2026-12-24 — No moving platforms in the swamp: they don't make sense there (Nate). The five were in the old Level 5, which became the mailroom; the one swamp level left (Level 4) has none, and Level 3 was drawn without them.
- [ ] 2026-12-24 — The printer's end: the hero finishes it with one last big hit of their own class's weapon, which sends it through the floor. (Nate asked if a baseball bat would be too close to Office Space; the answer was yes, and this was proposed instead. Not confirmed.)
- [ ] 2026-12-24 — Increase the enemy pool: enemies introduced later have more health, to balance against damage increases, and some have unblockable attacks, shown by a red flash or glowing red eyes.

## Done

- [x] 2026-12-19 — Play-test fixes (SPEC 7.21): reflected shots hit for 2; more buzzwords; enemy name tags and job props (bigger intern); lava throws you clear; longer swamp water with and without pads; attack wind-ups (bat, warlock, goblin); the Ghosting Ghost can't be hit-locked; the knight's charge stuns; the map stops at a rest stop; village gates; readable rolling logs.
- [x] 2026-12-18 — Breakables twinkle every couple of seconds so it's clear they can be broken.
- [x] 2026-12-18 — Shots thrown in an arc that bounce off the knight's shield (or the monk's punches) fly back in an arc, with gravity.
- [x] 2026-12-18 — The Golden Castle is never a night or dark stage (from the final boss idea).
- [x] 2026-12-23 — Two extra hearts on top of your own (SteelSkin Potion, 2026-12-18): it is the doughnut now.
- [x] 2026-12-23 — The thermos, water coolers, time clocks and vending machines, in place of potions, bombs and the four item slots (GAME-PLAN "Health, snacks and money").
- [x] 2026-12-18 — The Health Potion heals 3 hearts (from the consumables idea).
- [x] 2026-12-19 — A death screen: try again from the last flag, use an Angel Feather, or return to the world map (SPEC 7.19).
- [x] 2026-12-19 — Job Quest as a standalone web game, v1: a 22-level campaign climbing out of unemployment hell, sharing the engine (STANDALONE-PLAN.md, SPEC 7.20).
- [x] 2026-12-19 — The Angel Feather: sold at rest stops, used from the death screen to rise where you fell with full hearts, once per level; a boss keeps its damage (from the consumables idea).
- [x] 2026-12-23 — The monk's special should interrupt the combo and be usable at all times (mid-swing and mid-recovery), and the same should apply to every hero with a dash or movement skill: the rogue's dash-through, the ranger's flip volley and the wizard's blink; each special's own cooldown still applies (Nate confirmed). (Built 2026-12-23.)
- [x] 2026-12-23 — The monk's kick should have invulnerability for a brief moment after it ends: ending the kick inside an enemy always costs a hit, with nothing the player can do about it (check the rogue's dash-through for the same problem). (Built 2026-12-23.)
- [x] 2026-12-23 — An opening scene / tutorial for a new hero (SPEC 7.20: the wake-up scene, the Lost & Found, and Level 1 drawn by hand).
- [x] 2026-12-23 — A "restart level" button on the death screen (SPEC 7.19).
- [x] 2026-12-23 — The page around the standalone game matches it: the game fills the page, and the saves are on its pause screen (SPEC 7.20).
