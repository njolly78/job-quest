---
description: Add a raw idea to IDEAS.md, or (with no text) grill the next one before it goes to the backlog
argument-hint: [idea]
---

The ideas list is `IDEAS.md` at the root of the Job Quest repo. An idea lives there until it has been grilled; only
ideas that survive the grilling move to `BACKLOG.md` (where `/backlog` adds them too).

## With text: `/idea <text>` — add it

Add this idea: $ARGUMENTS

1. Open `IDEAS.md`. If it's missing, create it with the same layout as now: a `# Job Quest ideas` title, a short note
   on how the list works, and the sections `## To grill`, `## Parked` and `## Dropped`.
2. Append one line at the end of `## To grill`: `- YYYY-MM-DD — <the idea, as one clear sentence>`.
   Use today's date. Keep the user's meaning and wording; only tidy spelling and make it a sentence.
   If the same idea is already in `IDEAS.md` or `BACKLOG.md`, don't add it again: say which line already covers it.
3. Don't grill it now and don't start building it. Reply in one line saying what was added and how many ideas are
   waiting to be grilled.

## With no text: `/idea` — grill the next idea

1. Take the oldest idea under `## To grill` (if there is none, say so and stop). Read enough of `SPEC.md`,
   `BACKLOG.md` and the engine (`renderer/game/src/`) to know how the idea would fit what is already built.
2. Grill the user on it, **one question at a time**, waiting for each answer. Ask the hard questions a game designer
   would, specific to this idea and this game, for example:
   - What problem does it solve, or what moment does it make better? What does the player feel?
   - How does it fit the job-search theme, and does it clash with something already built (SPEC sections, items,
     the economy, the forgiving rules)?
   - What is the smallest version worth building? What could go wrong (too easy, too hard, confusing, grindy)?
   - How would we know it works when testing in the harness?
   Push back on vague answers and point out conflicts you found. Five or six questions is usually enough; stop
   sooner if the answer is clear.
3. Sum up the idea as it now stands in one or two sentences, and give your verdict with a reason:
   **promote**, **park** (good, but not now) or **drop**. Ask the user to choose.
4. Do what they choose:
   - **Promote:** remove it from `IDEAS.md` and append it to the end of `## Ideas` in `BACKLOG.md` as
     `- [ ] YYYY-MM-DD — <the sharpened idea>` (today's date), in the same form `/backlog` uses.
   - **Park:** move it under `## Parked` with today's date and a few words on why.
   - **Drop:** move it under `## Dropped` with today's date and a few words on why.
5. Don't start building it, and change nothing else. Reply in one line saying where it went.
