---
name: new-player
description: Judge a moment, level, boss, scene, sign, item or screen of Job Quest the way somebody seeing it for the first time would, and the way a seasoned souls-like reviewer would. Use this whenever the question is whether something makes sense, reads clearly, is confusing, strange, surprising, unfair or explained enough ("would a new player get this?", "does this make sense?", "is it just strange?", "is that obvious?"), before calling any new enemy, secret, story beat or tutorial finished, and when a level is being signed off.
---

# New player

The people who make a game can't see it for the first time. They know why the printer stands up, so to them it is clear.
Reading the code and the plan makes this worse, and by the time you are asked, you have read both. So don't judge it
yourself. Show it to somebody who has seen nothing, ask open questions, and compare what they say with what was meant.

## The steps

1. **Pick one moment.** One fight, one room, one scene. A whole level is five or six of these, one at a time.

2. **Write down what should be understood, before asking anybody.** Three to five plain sentences, each marked:
   - **now**: has to be clear while it happens (what hurts, what to do, what caused what)
   - **later**: meant to be a mystery for the moment (who sent it, why it happens to people)

   Without this list, every answer looks fine. Anything story-related takes its sentence from `GAME-PLAN.md`; if the reason
   doesn't fit in one plain sentence, that is the first finding.

3. **Take the pictures.** `scripts/see.js` plays the game with no browser and saves the screen as numbered PNGs. Put them in
   an empty folder outside the project.
   - Start with what a player has already seen by then, a handful of pictures from the opening on. They don't arrive blank.
   - Then the moment itself, closely: before, the cause, every step of the change, after.
   - Leave the hero as the game has them. Making them safe for the picture makes them blink, and both reviewers took it for a bug.
   - Step in jumps (`run(30)`), and take separate scenes in separate processes at once. Drawing is the slow part.

4. **Write the captions**, one line a picture: what is heard and what the player pressed. Nothing else. Leave out every name
   that isn't on the screen, and every "because". A caption that says "the printer wakes" has already answered the question.
   Save each beside its picture (`15.txt` for `15.png`), to be read together. In one file, read first, a "roar" near the end
   gave away that something would attack.

5. **Ask somebody blind.** A subagent isn't: it is handed the last seven or so things the user said, and so is one started by
   another subagent; a general-purpose one gets the saved notes too (all checked 2026-12-26). What works is a new session in a
   folder with nothing in it but the pictures and captions:
   - Put them in `C:\dev\first-look` (the user's choice), after clearing out the last lot, which are only copies.
   - `start_session`: fresh, `cwd` that folder, no worktree, a title that says nothing ("First look at some screenshots"), and a
     `background` that says only that it is blind on purpose. Start one only when the user has asked for this check.
   - First question, before it opens anything: what were you told about any game? The first one knew the name "Job Quest" and
     the title of one other session, and nothing about the scene. If it knows more, stop and say so.
   - Never say what is being tested, what you think, or that somebody found it strange.

   For the reviewer (viewpoint 2), who judges fairness and not surprise, a subagent will do. Use an Explore agent, and don't
   count what it says about anything the user has just been discussing.

6. **Compare, and report** in the form below. Then propose the smallest change that fixes the worst one, and wait for a yes.

## Viewpoint 1: the first-timer

Plays a few games a year. Hasn't read anything about this one. Doesn't know genre habits, and says so when lost.

Ask, in this order, after each stretch of pictures:

1. What is happening here? Tell it as a story.
2. Why did that happen? What makes you think so? How sure are you, out of 10?
3. What would you do next?
4. Was there anything you didn't expect? Looking back, was there something that hinted at it?
5. What do you think you are meant to be wondering about?
6. Which things on the screen did you not know what to make of?

"How sure" and "what makes you think so" matter most. A right answer at 3 out of 10 is a guess, not something that reads.
**The mark is 7 out of 10** (`DESIGN-RULES.md` 8.8): what happened, why, and what they would do next, each right and at least that sure.
Below it, the thing isn't clear yet. "Later" items don't need the mark.

## Viewpoint 2: the souls-like reviewer

In the spirit of Iron Pineapple's videos: has played hundreds of these, the good and the terrible, is patient with odd ideas,
and is funny about what is unfair or tedious. This is our own reading of how somebody like that judges a game. It is never
his opinion, so don't write it as a quote from him or put his name to a verdict.

1. If this killed you, whose fault was it? Could you see it coming the first time?
2. Can you tell when it can be hurt and when it can't, by looking?
3. Is there a lazy way to win: one safe spot, one move over and over?
4. Is the surprise earned? A good one makes you say "of course" a second later.
5. What would you show your viewers, because it is good? What would you make fun of?
6. How long is the walk back after a death, and is it still fun the fourth time?

He knows the genre too well to notice what a newcomer misses. Don't use him in place of the first-timer.

## Reading the answers

- **Surprise is good, random is not.** The test is the second after: can they say what set it off? "I pulled the page and it got
  angry" is a cause. "Then it was a monster" is not.
- **Strange once, then a rule.** Something odd is fine the first time if it happens the same way each time after. Check that the signs
  are the same as last time, down to the color and the sound.
- **A sound with nothing on screen to make it** is noise. So is a prop that looks important and does nothing.
- **A wrong idea held with confidence is worse than no idea.** Report those first.
- **"Later" items that they wondered about are working.** Don't fix them. "Later" items they never noticed are only a problem
  if this was the last chance to.
- **Explain what they wondered about, and only that** (rule 7.8). Go through their answers to 5 and 6. Something nobody asked about needs no
  reason, however odd it seems to us: two first-timers listed everything that puzzled them, and neither mentioned the coins.
- **For a foe with something you want** (rule 5.6), the answer to look for is in 3: do they go after it without being told to?
- **For the start of a boss fight** (rule 5.7): can they say which picture it began in?
- **Don't fix it with a sign or a line of text** unless showing it has failed. See `DESIGN-RULES.md`, sections 2 and 7.

## The report

Short. No scores.

```
**The moment:** what was shown, in a line
| Should be clear | What they thought | |
|---|---|---|
| (from the list) | in their words, how sure | clear / guessed / missed / wrong |
**Mysteries that are working:** ...
**The worst one:** what goes wrong in a new player's head, in two sentences
**Smallest fix:** one change, and why that one
```

## What this can't do

It is a stand-in. An agent looks at still pictures, reads every word, and never gets bored or misses a jump. Real people skip text,
look at the wrong corner and don't hear the sound. So it finds what is unclear even to somebody paying attention, and says
nothing about whether it is fun. Before a level is called done, one real person who hasn't seen it, playing for ten minutes
with nobody helping, is worth more than all of this. Say so in the report when it matters.
