# Job Quest design rules

One set, for everything in the game: fights, levels, story and jokes. Put together 2026-12-23 from the earlier list, the game plan, the level
review and the notes on what the user has asked for.

- **When two rules pull against each other, the earlier section wins.** Fair beats clear, clear beats hard, and all of them beat a joke. *(new)*
- ***(new)*** marks a rule that is proposed and not agreed yet. The rest are agreed or already how the game is built.
- Numbers and reasons are in `SPEC.md`. What breaks these rules today is listed at the end.

## 1. Fair

1. **Never punish what the player couldn't see or control.** Keys held through a fall don't walk you back into the pit.
2. **Everything that hurts warns first:** half a second to a second, showing when and where. A pose isn't enough. Show the weapon or the spot,
   and make a sound.
3. **One attack, one heart.** However long it touches you, it takes one, and nothing more until you have had a moment to move.
4. **Nobody gets locked.** A foe can't chain hits on you, and you can't pin a foe so it never attacks.
5. **Hazards throw you clear.** They hurt foes too, so knocking one in is a play worth making.
6. **Ordinary moves are enough.** Any class can do everything required, with no gear, no bonus and no trick, and with time to do it.
7. **Falling costs a little.** A pit is a heart. A death is a short walk from the last checkpoint with full hearts, and the foes after it are back.
8. **Trying something is free.** Changing class costs nothing. A refusal says why and takes nothing.

## 2. Clear

1. **Things look like what they are,** and like what they do. *A rolling log is drawn at an angle, because from the side it is only a circle.*
2. **Nothing important is covered up.** Messages have one place, at the top, and never move. Every window is drawn by the game, in its style.
3. **Play is told plainly.** STUNNED, VULNERABLE, BLOCKED, CHECKPOINT. A death names its killer. (Story is the opposite: 7.1.)
4. **One screen, one idea.** Icons and a few words. If a label doesn't fit, shorten the words, not the letters.
5. **A sign means one thing everywhere.** A water cooler always fills you up, and always means a boss is next. Anything that comes alive shows it
   the same way: it runs unplugged, its light turns red, and the light becomes an eye. *(the second sign: user, 2026-12-26, on the printer)*
6. **Green means safe.** Amber is about to, red is danger. Never warn with green, and nothing green hurts. Bosses are the exception: everything in a boss fight is taken as dangerous, so the Lich keeps its green.
7. **Every hit answers:** a sound, a flash, and something moves. Heavier hits answer more. *(new as a rule; the game does it)*

## 3. Hard in the right way

1. **Harder means more to deal with, not more health.** New attacks, more of them, closer together, or a foe that makes you play differently. Speed
   up the gaps, never the warning: 1.2 still holds in the last level. *(the last sentence is new)*
2. **One new thing at a time.** Meet it alone and safe, then for real, then mixed with something you know. A boss is enough by itself: no gusts
   in boss rooms.
3. **Never ask for power the player can't have yet.**
4. **Timing is a bonus.** A move works without it and is better with it. Good timing is never the whole trick.
5. **No lazy plan wins.** Try every boss by only swinging, by standing in one spot, and by shooting from across the room. *(new)*
6. **Small things die in one hit.** Bats and interns fall to every class's weakest hit, every time. Elites are the exception.
7. **Limits make choices.** One of each snack a level, and standing still to drink. Never a limit by the calendar: play as much as you like, today.
8. **Reward looking round, never rushing.** No prize, star or best score for a fast clear or for taking no damage. Rewards are for finding things and
   following the story. *(user, 2026-12-26)*

## 4. Five classes, five ways

1. **Each class has its own answer to each problem,** with its own strength and weakness, never a better or worse copy of another's. If one falls
   behind, give it its own answer before a bigger number. The answers are in `CLASS-ANSWERS.md`.
2. **Every class can win everything.** Measure it: the same fight, all five, times and hearts.
3. **A move has to be worth using.** If the payoff is too short to act on, lengthen it before adding anything.
4. **A strong move gets a cost, not a removal:** a wait, a slow finish, or a commitment.
5. **Attacking slows your feet.** On the ground, every swing, shot or cast catches them, most of all the last of a string. How much is part of the
   class: the knight and the monk dig in, the rogue hitches, the ranger drops to a walk. A jump or a dash always gets you out, and so does backing
   away, except from a heavy finisher (the knight's chop, the monk's uppercut). *(your call, 2026-12-24)*

## 5. Enemies and bosses

1. **They act like they mean it.** No hopping at nothing, no popping into place on screen, no walking into pits by accident.
2. **They never wall you off.** No crowd where you have to pass, and nobody standing where you have to land.
3. **Big ones have an opening,** and you are shown it.
4. **Attacks bounce off armor.** None of the hit gets through, and you see it, hear it and feel it: a curved flash on the plate, a ring of steel that nothing
   else makes, and the swing or the shot thrown back. The same on everything armored. There is always an opening, and it is shown.
5. **You see everything a boss does before it is half beaten.** The second half looks different, not only faster. *(new)*
6. **Give a reason to fight, not a prize for killing everything.** Some foes take something you want, and you see them do it. Beating them always
   gives it back, however they go: a pit, lava, or your own death first. Never all of them, and running past is always allowed. *(user, 2026-12-26; Level 1's first slime)*
7. **You can tell when a boss fight starts.** The roar, the health bar and the music come together, and then there is time to step back before the
   first attack. *(user, 2026-12-26, on the printer)*

## 6. Levels

*Agreed 2026-12-24, from drawing Levels 1 to 3. "Your call" means it comes from something the user said about a level. `npm test` checks 4 and 6 in
every hand-drawn level.*

**Its shape**

1. **A level has a shape:** teach, test, twist, finale.
2. **One level, one sentence.** Before drawing it, write what happens, what the player should feel, and how it differs from the level before. If
   it takes two sentences, it is two levels.
3. **One moment you would tell a friend about** in every level.
4. **A checkpoint is safe, and the hard part starts just past it.** Stand there as long as you like and nothing reaches you. Dying costs about half
   a minute, no more.
5. **Two kinds of trouble at once, never three.** Each has been met alone first, somewhere safe (3.2).

**The ground**

6. **A jump you have to make leaves a tile to spare.** The slowest class, with a plain jump, can take off anywhere in the last tile and still land.
   Tighter jumps belong on side routes.
7. **When the player can't stop, the ground is kind.** With something chasing: easy gaps, clear landings, somewhere to stand, and nothing they are
   seeing for the first time.
8. **You see where you will land before you jump.** What you stand on is the clearest thing on the screen, with nothing busy behind it.
9. **A side route pays, and leads back.** No dead ends, and no walking back over a floor you have finished. *(your call, on the elevator)*
10. **A class's own moves are a shortcut, not a way out.** A glide or a second jump can save time. It never skips a gate, a checkpoint or
    what the level is about.

**The place**

11. **Everything belongs there.** Each platform, hazard and pickup is something that place would have, and it works the way it looks. *No platforms
    drifting over a swamp, no elevator marked broken that runs, no heart on the floor for no reason.* *(your calls)*
12. **You see what started it, and it comes for you.** A big threat has its cause on screen, one step bringing on the next, and it arrives. It
    doesn't lie there waiting to be walked into. *(your calls, on the printer and the lava)*
13. **The climb climbs.** You go up out of hell, and the levels should feel like it.

**Drawing one**

14. **Plain blocks first, art last.** All five classes are timed through it, and the user plays it, while it is still cheap to change.

**Secrets** *(new, 2026-12-24; the secret areas are your call, how they work is proposed)*

15. **Secrets come in many kinds, with one sign: light where there shouldn't be any.** A closed door, a pile of rubble, a cracked wall: whatever that
    place would have (rule 11). Light leaks out of every one, so somebody who has found one can spot the next. *(the kinds are your call; the light is proposed)*
16. **Nobody needs a secret.** It is a few steps off the way through, and what is in it belongs to somebody and matters later.

## 7. Story and jokes

1. **Show, don't tell.** Story happens in the level while you play, on the walls and in ordinary parts of the game. Never only in a menu, a
   memo or the death screen: people skip those. Music is flavoring. If it can happen while you are playing, it doesn't need a cut scene.
2. **No clue is ever necessary.** Every secret has several, and missing any one of them spoils nothing.
3. **Every step happens because of the last one.** "So" or "but", never "and then". *(new)*
4. **What is planted comes back,** a little changed each time, and pays off. If it leads nowhere, cut it.
5. **Jokes support the story; they aren't the story.** It works with every joke taken out. At most one in a scene, better in the background. Nobody
   in the game knows it is funny, and nobody explains it.
6. **Keep it short.** Four words for a death line, one for a bat.
7. **It is a game, not a job search.** It never asks about real applications. The app that does is a separate project.
8. **Explain what players wonder about, and leave the rest alone.** A printer that comes alive needs a reason. Coins don't. Somebody who knows
   nothing (8.8) tells us which is which. *(user, 2026-12-26: "do we even need to explain the coins")*

## 8. How we change things

1. **Fix the cause, not the symptom.** Make it happen first, then find out why.
2. **Measure before and after,** in hits, seconds or falls, with every class. Check what should have stopped and what should have stayed.
3. **One number, one name,** with its reason beside it, so it can be tuned in one edit.
4. **Say no.** When an idea fights these rules, say so and offer something better. Then the user decides.
5. **Write it down:** a SPEC entry with what changed, why, and the user's own words. Then build, `node --check`, `npm test`, `npm run build-web`. Keep
   the CRLF line endings.
6. **Only on the user's OK:** committing, pushing, and rebuilding the play-test zip.
7. **One level at a time, one of each thing.** Levels are finished in order. Anything new goes in one place first and is polished there until it works;
   only then is it copied anywhere else. *(user, 2026-12-26)*
8. **Show it to somebody who knows nothing.** They can say what happened, why, and what they would do next, and are at least 7 out of 10 sure. The
   `new-player` skill does this. Before a level is finished, a real person plays it too. *(user, 2026-12-26)*

## Where the game breaks these today

Checked in the code and in tests, 2026-12-23; the wizard's (3.5) 2026-12-24. None of it is fixed yet.
The level rules (6) were tested against Levels 1 to 3 on 2026-12-24, and what broke them was fixed the same day (SPEC.md, "Levels 2 and 3 brought up to the level rules").

| Rule | What breaks it | Suggested |
|---|---|---|
| 1.2 | Five warnings are under half a second: the goblin and the warlock (0.40 s), the wisp and the Phone Screen Imp's dash (0.45 s), the bat (0.48 s) | Bring all five up to half a second |
| 2.5 | The Job Scam Mimic (Level 2) comes alive with a twitch, and none of the printer's signs *(2026-12-26)* | Give the box a small light that turns red, and make that its eye, when Level 2 is polished |
| 5.7 | The Phone Screen Imp and the lich fire 0.7 and 0.6 s after their opening ends. The ghost has a name card and no roar *(measured 2026-12-26)* | A second more for the first attack of those two. The ghost is the quiet one: see how it reads to somebody new first |
| 3.7 | Crates and vases still refill once a day by the clock | Refill on every play, as coins do now |
| 3.1 | Bosses still gain health every level, to about 2.2 times at Level 22. Other foes stopped | Flat health, and a new move for the later ones |
| 3.5 | The wizard beats the printer from across the room in 14-20 s, for two or three of its four hearts | Make it close in on somebody who stays far off |
| 4.2 | The ranger was nearly twice as slow on bosses, because its arrows never built up on them. Fixed 2026-12-24: the printer takes it 21-23 s, to the others' 11-23. The golem hardly changed (it can only be hit while it is stunned) | Time the golem again with all five |

*Where the new ones come from:* 2.6 and 3.5, and the first version of 5.4, are lessons from Iron Pineapple's videos: [a safe spot spoils a
boss](https://www.youtube.com/watch?v=4VyfUq2ZHBE&t=7801s), [plates you can see](https://www.youtube.com/watch?v=ggIUsLzAHfc&t=3603s) against [not knowing if it
is armor](https://www.youtube.com/watch?v=ggIUsLzAHfc&t=3285s), and [green orbs that hurt](https://www.youtube.com/watch?v=xO2V210-0hE&t=4727s). 5.5 and 6.7 also come from building the printer and the lava climb.
