---
name: pixel-animation
description: Design, draw, time, review and fix 16-bit style pixel-art animation for games - idles, walks and runs, jumps, melee, ranged and magic attacks, hit reactions, smears, trails and impact effects - whether the sprites are drawn by hand, generated, or drawn in code on a canvas. Use this whenever someone wants a sprite to move or move better, including when they only describe a feeling, such as an attack that feels weak, floaty, clunky, stiff or unreadable, a walk that slides or looks awkward, a character that looks flat or faces both ways, or a request for more weight, punch, snap, juice or variety. Also use it to review a sprite sheet or to pick frame counts and timings.
---

# Pixel animation

At 16 to 48 pixels tall there is no room for subtlety. A move reads because of a few bold poses, uneven timing and clean
shapes, not because of many frames. Most "make it feel better" requests are solved by changing a pose, a hold or a shape,
not by adding in-betweens.

## Start by looking, not drawing

When something already exists, film it before changing anything: capture every frame of the move at game speed and lay
the frames side by side (`scripts/filmstrip.js` does this for any canvas game). Problems that are invisible in motion are
obvious in a strip, and they are often not what was reported. "The punch feels weak" has turned out to be an arm drawn
entirely behind the body. "The archer feels clunky" was legs frozen in a pose while the character moved at full speed.

Then compare against the best move the game already has. That is the bar, and it keeps the style consistent.

For each move, ask in this order. Stop at the first "no", because later fixes can't rescue an earlier failure.

1. **Can you see it?** Fill the key pose with one flat colour. Is the action still clear? Is the limb or weapon outside
   the body's outline, or lost inside it?
2. **Which way does it face?** Head in profile, weight, leading hand and loose parts (hair, cloth) should all agree. A
   symmetrical stance with the arms down says nothing.
3. **Is there one held extreme?** Some frame, usually the hit, must stay on screen clearly longer than its neighbours.
4. **Do cause and effect land together?** The release pose, the projectile, the damage, the sound and the flash belong on
   the same frame.
5. **Does it connect?** Each move should end near where the next begins. A weapon that jumps from aimed to resting in one
   frame looks like a glitch.
6. **Is the picture honest?** Trails and weapons should not reach past what they can hit, and a resting pose should not
   look like an attack.

## Rules that conflict, and which one wins

Film theory and game feel disagree. These are the settlements.

- **Wind-up.** Theory says every action needs anticipation. On a *player* move it is input lag. Give the player at most a
  frame or two before a light attack or jump does something, and put the weight into the held finish and the follow-through
  instead. Or start the motion on the button press and draw the wind-up while it is already under way, as with a crouch
  frame shown as the jump leaves the ground. Heavy and charged moves may have a real wind-up, because the player chose it.
  On *enemies* do the opposite: long, distinct wind-ups are how the player learns to dodge.
- **Smoothness.** More frames make motion smoother, not stronger. Add an in-between only when the strip shows a gap the
  eye can't bridge.
- **Realism.** If it looks right when zoomed in on one frame, it is probably too subtle at game speed. Push the pose further.
- **Responsiveness beats all of it.** Control should come back early even if the picture is still finishing. Let effects
  and trails outlast the body's movement, and let dodges cut into recovery.

## Workflow

1. **Lock the base sprite**: proportions, palette, light direction. Every later change multiplies by the frame count.
2. **Pick the key poses only**: usually start, extreme, end. Block them in as flat shapes.
3. **Time the key poses** in the game, with holds, before drawing anything else. If it doesn't feel right with three
   poses, more won't fix it.
4. **Add a smear** where the motion covers a big arc in a frame or two, then the settle.
5. **Add detail** last, checking that clusters stay together from frame to frame.
6. **Layer the extras** (dust, sparks, trails, cloth) separately from the body, so the silhouette stays clean and they can
   run on their own clock.
7. **Film it again**, in every situation it can happen: standing, moving, in the air, facing the other way, interrupted,
   and chained into the next move. Most leftovers live in the transitions.

When the choice is a matter of taste, draw two to four real options and show them side by side in the game rather than
describing them. Say which you would pick and why. Expect the person's own idea to beat yours, and try it properly.

## Timing at a glance

Uneven timing is the biggest single lever. Hold the extremes, rush the middle. These are starting points, to be tuned by eye:

| Action | Frames | Each frame | At 60 fps |
|---|---|---|---|
| Idle | 2-4 | 300-500 ms | 18-30 |
| Walk | 4-8 | 80-150 ms | 5-9 |
| Run | 4-8 | 50-100 ms | 3-6 |
| Player light attack, before the hit | 0-2 | 16-50 ms | 1-3 |
| Smear | 1 (2 for a huge arc) | 16-50 ms | 1-3 |
| Hit pose, held | 1-2 | 120-200 ms | 7-12 |
| Settle or recovery | 1-2 | 80-120 ms | 5-7 |
| Hit pause: light, heavy | freeze | 30-65 ms, 100-165 ms | 2-4, 6-10 |

Read `references/timing.md` for full move-by-move charts, hit pause tiers and combo rhythm.

## Drawing it at low resolution

- **Clusters, not specks.** Lone pixels flicker when a loop plays. Dotted trails read as noise; draw a trail as one solid
  crescent, thick at the leading edge and thin at the tail, bright for two or three frames, then fading.
- **Keep volumes constant.** If the head is 9 pixels wide in one frame it is 9 in the next, unless you are squashing on purpose.
- **Squash and stretch** by 1 or 2 pixels for a frame or two, on landings and launches. Armour should pose, not wobble.
- **Outline what crosses the body.** A sword over armour or an arm over a tunic needs a dark edge or a shade between them.
- **Contrast beats quantity for effects.** Shards that vanish into a white flash need a dark outline, a bigger size and a
  longer life than the flash, not more of them.
- **Resize the strike, not the hero.** Bigger fists, blades and arcs are cheap. Bigger bodies mean new hitboxes, jumps and levels.
- **Sub-pixel motion**: when a whole pixel is too big a step, as in breathing, change the colours along an edge or
  highlight instead of moving it.

Read `references/moves.md` before drawing any specific move. It has pose-by-pose recipes for idles and stances, walks and
runs, jumps, melee, bows, magic, hit reactions and effects, with the mistakes each one attracts.

If the sprites are drawn in code (canvas rectangles, a paper-doll of parts), also read `references/code-drawn.md`. It
covers frame margins, sharing poses between characters, walking legs under an attacking body, and tying steps to distance.

## Checking the result

- `node scripts/audit-sheet.js sheet.png --frame 48x48` reports, frame by frame, stray pixels, colour counts, foot
  position drift and size changes. Treat its output as places to look: a smear should change size, an idle shouldn't.
- Measure anything you claim. If the change was meant to be looks only, confirm that hit frames, reach and damage are the
  same as before. If speed changed, time a kill before and after and say what it cost.
- Say what you could not judge. Stills show poses and spacing; the feel in motion needs someone at the controls. Tell them
  exactly what to try and what to look for.

## Borrowing from other games

Study how a game solves a problem (where the weapon is held, how long the hit hangs) and apply the principle to the
project's own characters. Don't copy its designs, sprites or signature moves. Check claims about it against a source or a
capture, because memory of why a game feels good is often wrong.
