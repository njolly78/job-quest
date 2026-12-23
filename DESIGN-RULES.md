# Job Quest design rules

Rules drawn from play-testing both games (the job tool and the standalone climb). Each one came from a real change;
the examples point to SPEC.md, mostly §7.13–7.21, where the numbers and the reasons are. Check new work against this
list before it is shown, and add a rule when a play test teaches a new one.

## 1. The player can read everything that can hurt them

1. **Every attack has a tell, about 0.5–1 s, that says when and where.** A pose alone is not a tell; show the weapon,
   the area, a "!" and a sound.
   *The bat stops, pulls back and screeches before a swoop; the warlock's staff glows; lava, geysers, flame jets and
   spikes warn 0.8–1.1 s ahead; the Gatekeeper's club is raised and swung with an arc; an imp squats with "!" before
   a pit leap.*
2. **Every enemy and hazard reads as what it is**, both its name and its job.
   *Name tags on first sight; office props on enemies; rolling logs are drawn at an angle, sawn end and trunk, because from
   the side a log is only a disc.*
3. **Nothing important is covered up.** Status shows on top, and overlays let the game show through.
   Banners have one fixed place at the top and never move because of where the hero is. Every window is drawn by the
   game in its own style, never a web box or a browser pop-up (user, 2026-12-23).
   *Stun stars above the health bar; see-through message boxes; the hurtbox covers the drawn head.*
4. **Every state change is announced:** STUNNED, OPEN!, BLOCKED, WEAK SPOT!, CHECKPOINT. A death names its killer.
5. **One screen, one idea.** Cards and menus show the few things needed to decide, as icons and short tags, not
   paragraphs. Labels never get cut off; shorten the words, not the font.
   *The World Map card rewrite; "Hotbar full. Use something first."; the Level Complete challenge labels.*
6. **A visual rule holds everywhere it applies.** Night is dark in the light too; the Golden Castle is never dark.

## 2. Fair before hard

1. **Never punish what the player couldn't see or control.**
   *0.5 s of standing still after a pit fall, so held keys don't drop you back in; keys let go when the window loses
   focus; landing grace after the ranger's flip; the coin over a thorn bush can be taken without touching it.*
2. **One attack, one heart.** A move that keeps touching you costs at most one heart.
3. **No hit-locks, either way.** The player can't stun-lock a foe into never attacking, and a foe can't chain hits on
   the player.
   *The Ghosting Ghost, little or boss, goes by its own clock: plain hits neither send it away nor stop its shot, and it can't be
   hit while faint. (It used to vanish at each hit, which made every fight hit and run, unfair to the slower classes.)*
4. **Everything required is reachable with normal moves:** normal gravity, any class.
5. **Hazards push you clear**, not hold you in them. *Lava throws you back out.* They do the same to enemies, so knocking or
   luring a foe into one is a play worth making.
6. **Forgiving, with stakes.** A checkpoint refills hearts; a pit costs one heart, not the run. A death brings back
   the enemies past the checkpoint, so that stretch has to be earned again.

7. **Harder means more to deal with, not more health** (user, 2026-12-23: "Difficulty should not increase by simply giving
   enemies higher health. It is increased by using more attacks, faster attacks, or adjusting playstyle"). Never ask for
   power the player can't have yet. Teach one new thing at a time, each with a tell and an answer.
   *Enemy health stays at Level 3's; from Level 4 on, foes learn a new move every level or two (`FOE_TRICKS`).*

## 3. Every class can win its own way

1. **Measure balance; don't guess.** Run the same fight with each class and compare times or hit rates.
   *Boss times per class led to the golem and hydra weak spots; the ranger's flip volley went from 0/15 to 15/15;
   the hydra fix took the rogue from 14/40 to 40/40.*
2. **Tools must be worth using.** If an ability's payoff is too short to act on, lengthen it before adding anything.
   *The charge stun went from 0.25–0.5 s to 1 s; a stunned Gatekeeper drops its shield; the charge stuns everything
   near the impact.*
3. **A strong tool gets a cost, not a removal:** cooldowns, end lag, or a commitment.
   *The monk's whiff end lag; the dash's 2 s cooldown; slower specials.*
4. **Trying something new is never punished.** Changing class is free, and growth carries over.
5. **Each class has its own answer to each recurring problem**, with its own strength and weakness, not a stronger or
   weaker copy of another class's move (user, 2026-12-22). When a class falls behind, give it its own answer rather
   than a bigger number on a shared one. The answers are tracked in `CLASS-ANSWERS.md`.
   *The rogue was slow on the floating Lich because its up-stab was a weaker up-slash; a double jab fixed the time but
   made it a lesser knight, so it got an upward dagger throw instead.*

## 4. Enemies act like they mean it

1. **No silly behaviour in view:** no teleporting, no hopping in place at nothing, no walking into pits by accident.
   *Bats glide back to their patrol path; imps hop down steps and leap pits with a wind-up.*
2. **Enemies never wall the player off.** Cap crowds, and keep enemies from piling up where the player must land.
   *At most 5 imps within 30 tiles; imps cross pits instead of gathering at the edge.*
3. **Big foes have an opening.** Every shielded or armoured foe has a time or a side where it can be hit, and the
   player is shown it. *The Gatekeeper is open while recovering, when stunned, and from behind.*

## 5. Limits make choices

1. **Caps keep decisions alive.** *5 of each item in one slot; first-clear rewards; coins once a day per level.*
2. **A refusal says why and costs nothing.** *"You can carry 5 Health Potion at most." and no coins are taken.*

## 6. Tone

1. **The game comes first; the satire is seasoning.** Office satire stays tongue-in-cheek and is never a lecture.
2. **Jokes are short.** Death quips are 4 words or fewer; bat buzzwords are one word.
3. **The standalone game never pretends to be the job tool.** It has nothing to do with real applications.

## 7. How changes are made

1. **Fix the cause, not the symptom.** Find out why before changing numbers.
   *The ghost boss had its own code path, separate from the enemy; the night smearing was a leftover draw mode; the
   imp's pit check only looked 20 px ahead.*
2. **Reproduce it first, then measure before and after**, with numbers such as hits, seconds, or falls out of
   trials.
3. **Test both sides of the line.** A fix must keep what should still happen and stop what shouldn't.
   *A step down vs a real pit; a front swing with and without a stun; chasing vs wandering imps.*
4. **One tunable, one named constant**, with the reason beside it, so a play test can tune it in one edit.
   *`STACK_MAX`, `STUN_MIN`/`STUN_MAX`, `IMP_CROUCH`, `IMP_LEAP_VX_MAX`, `INTERN_SPAN`.*
5. **Every change gets a SPEC entry** with what changed, why, and the player's words where they asked for it. Then
   build, run `node --check`, `npm test` and `npm run build-web`, and keep CRLF line endings.
6. **Challenge ideas.** Say no, or propose something better, when an idea fights these rules; then the user decides.
7. **Commit and push only on the user's OK.**
