# Where this comes from

Not needed to use the skill. Read it to check a claim or to go deeper.

## Read in full or in large part, December 2026

- [The 12 animation principles adapted for pixel art](https://www.sprite-ai.art/guides/animation-principles), Sprite AI:
  timing as the main lever, uneven holds, duration tables, pushing poses past "about right".
- [How to animate pixel art](https://www.sprite-ai.art/guides/how-to-animate-pixel-art), Sprite AI: idle, walk, run,
  attack and jump basics, body height through a walk.
- [Pixelblog 8](https://www.slynyrd.com/blog/2018/8/19/pixelblog-8-intro-to-animation),
  [9](https://www.slynyrd.com/blog/2018/9/8/pixelblog-9-melee-attacks),
  [50](https://www.slynyrd.com/blog/2024/5/24/pixelblog-50-human-walk-cycle) and
  [53](https://www.slynyrd.com/blog/2024/11/25/pixelblog-53-punches-and-kicks), Raymond Schlitter: key poses over
  in-betweens, which run frames to drop, stance, smears, overshoot, and wind-up as input lag.
- [12 principles for game animation](https://www.gamedeveloper.com/game-platforms/12-principles-for-game-animation),
  Christopher Totten: the principles adapted to response and collision, wind-up shown after the move has begun.
- [Pixel art combat FX guide](https://gamineai.com/blog/pixel-art-combat-fx-hitstop-smear-frames-impact-timing-2026),
  GamineAI: hit pause ranges, effect restraint, sound on the first frozen frame.
- [Sub-pixel animation](https://someanimatorwannabe.substack.com/p/animator-techniques-sub-pixel-animation), Bradley
  Oberg: moving colour, not pixels.
- [Creating a character sprite](https://old.yachtclubgames.com/2020/03/creating-a-shovel-knight-character-sprite/), Yacht
  Club Games: choosing an idle that says who the character is.
- [How to make pixel art for games](https://sorceress.games/blog/how-to-make-pixel-art-for-games-sprite-ready),
  Sorceress: mostly a tool walkthrough; one shared palette across every frame.

Not reviewed: "The secrets to good Pixel Art animation!" by Pixel Overload, a video that could not be read as text.

## From practice

The rest was learned by building and fixing five heroes in a side-scroller, with a player reporting what felt wrong:
filming moves in strips, limbs hidden behind bodies, projectiles leaving before the pose, legs skating under a moving
shooter, steps tied to distance, thicker legs once they part, where to hold a weapon at rest, trails matched to reach,
quick-quick-heavy strings, buffered input during hit pause, shards that outlive the flash, and smoke that must not fall.

The millisecond charts in `timing.md` blend both. Treat them as places to start, not as measurements of any shipped game.
