# Sprites drawn in code

For games that draw characters from parts on a canvas, instead of loading sprite sheets.

## Structure

- Describe a pose as data: body height, each foot's offset and lift, a named position for each arm, a named weapon angle,
  and a lean. Drawing code reads the pose. New moves become new data, not new drawing code.
- Draw back to front: loose parts behind, far arm, far leg, near leg, torso, head, near arm, weapon.
- Build each frame once into its own small canvas, outline it, mirror it, and cache it. Never redraw parts every tick.
- **Leave a margin.** Draw in the original coordinates inside a larger canvas, with 8 or more spare pixels on every side,
  and shift by the margin where it is placed. Raised weapons and wide swings then don't get cut off, and the body doesn't move.
- Light everything from one side with 4 or 5 named tones per material: deep shadow, shadow, base, light, highlight.

## Shared and personal poses

Share a pose table between characters, and let each override entries by name. Personality lives in the overrides: the idle,
the walk's arms, the strikes. When a shared pose changes, film every character that uses it. When a weapon's resting angle
changes, check crouching, jumping, falling, landing and being hurt too, because they usually have their own copies.

## Legs

Give each leg a table over the cycle, and run the other leg half a cycle later:

```js
// [knee, foot, lift, tilt] in pixels ahead of the hip; tilt 1 = toe up (landing), -1 = heel up (pushing off)
const LEG = [[3, 5, 0, 1], [3, -1, 0, 0], [-2, -7, 0, -1], [-3, -8, 2, -1], [-3, -7, 4, -1], [3, -3, 3, -1], [5, 3, 3, 0], [5, 7, 2, 1]];
const near = LEG[i], far = LEG[(i + 4) % 8];
```

While a foot is down (lift 0) it must go back exactly as far each frame as the ground does: here 5, -1, -7, so 6 px a frame,
with the frame picked every 6 px of travel. Any other spacing skates. The fourth frame has both feet lifted: that is what
makes it a run. Draw a well-lifted leg thin, thigh and then shin, with light between the legs, or it reads as baggy trousers.
Shade the far leg down and light the front edge of the near one.

Draw thigh and shin row by row, sliding from hip to knee to foot. Tell the near and far leg apart by the order they are
drawn, not by comparing positions: the feet pass through the same spot.

Step the cycle by distance: `stride += Math.abs(vx)`, `frame = Math.floor(stride / 6) % 8`, and set `stride = 0` when still.

## Arms in a run

Give the arms a table too, five steps from back to front, `[elbow x, y, hand x, y]`, and pick the step from the leg cycle:
`SWING = [0, 0, 1, 3, 4, 4, 3, 1]`, the far arm half a cycle later. Holding the end steps for two frames gives the ease. On the back swing the elbow goes furthest back and the hand stays
forward of it, near the hip: with the hand furthest back the arm is one stiff line. What
the hands carry has its own five steps (the blade's angle, the shield's reach, the staff's foot). If the body leans by
sliding rows, draw arms and weapons with the slide taken back out, so a sword stays in one piece.

## Attacking while moving

If a character keeps its speed while attacking, a full-body attack pose makes it skate. Combine the attack's upper body
with the walk's legs, building one frame for each attack pose and walk step. Choose the combined one when it is on the
ground and moving.

## Leaning

After drawing a frame, slide the rows above the waist forward, the head by the full lean and the chest by half. It is cheap
and convincing up to about 2 pixels. Beyond that, long straight objects such as blades show a kink. Skip it for robes.

## Trails

Draw swing trails at run time, over the sprite, from an angle to an angle. One solid crescent, thickness growing from the
tail to the head, a palette of three tones per character, bright for 2 or 3 frames and then thinner and darker:

```js
for (let a = from; a <= to; a += 0.8 / radius) {
  const along = (a - from) / (to - from), thick = Math.max(1, Math.round((fading ? max / 2 : max) * along));
  for (let j = 0; j < thick; j++) plot(cx + Math.cos(a) * (radius - j), cy + Math.sin(a) * (radius - j), j < 2 ? WHITE : TONE);
}
```

## Keep the art out of the rules

Choose the pose from the game's state, never the other way round. Then a change to the art can be checked by confirming
that the code for damage, reach and timing has no differences. Follow these when the picture depends on an event:

- Particles spawned from a drawing function run once per drawn frame, not per game tick. Spawn them in the update step, or
  work their positions out from the clock.
- Seed looping scenery by its place in the world, not on the screen, or it jumps when the camera scrolls.
- Check the game's own particle rules before reusing them. Gravity meant for sparks will pull down smoke.

## Softening the picture

A light old-TV look can be added where the small picture is scaled up, without touching the art. Bleed each pixel sideways
only, darken the gap between rows, and add a faint glow. Do the sideways work on a strip as wide as the screen but only as
tall as the original picture, then stretch it. Rows need at least 3 screen pixels for even lines. Make it a setting.
