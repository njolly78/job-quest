# Moves, pose by pose

Contents: stances and idles · walks and runs · jumps · melee · thrown and shot · magic · hit reactions · effects · living scenery

Directions assume the character faces right. Pixel sizes assume a character about 24 to 32 pixels tall.

## Stances and idles

The idle is the pose people see most, so it carries the character. A sturdy guard, a low crouch and an upright scholar
should be tellable apart as black shapes.

- Plant the feet apart with a visible gap between them. Feet together and arms down makes any character a post.
- Keep the weapon clear of the body: carried low and across, or out to one side, held where its whole length shows. A
  weapon in the hand furthest from the front has room to be seen and still crosses to the front.
- A resting weapon must not look like the attack. If the strike is level, carry it angled down.
- A shield belongs on the leading arm. On the back it reads as a pack. If it only blocks when raised, make the carried
  version clearly smaller and lower than the raised one.
- With no weapon, the body has to give the direction: leading palm out, other fist drawn back at the hip with the elbow
  behind, weight forward, hair ties and belt ends trailing at the back.
- In profile, keep the back of the head plain. A lit ear or a stray highlight there reads as a second face.
- Breathing: 1 pixel down for the head and chest on the exhale, feet fixed. A blink every few loops.

## Walks and runs

Eight frames, one foot always half a cycle behind the other. Six is a good economy, four is the minimum: contact (low) and
passing (high), for each leg.

| Frame | Name | Near leg | Body |
|---|---|---|---|
| 1 | Contact | heel lands ahead, toe up | dropping |
| 2 | Down | foot flat, knee takes the weight | lowest |
| 3 | Passing | under the body, other knee drives past | rising |
| 4 | Push | behind, heel up, on the toe | highest |
| 5-8 | the same, legs swapped | | |

- Bend the knees. Straight legs sliding apart and together look like scissors.
- Arms swing against the legs, bent at the elbow, and what they hold goes with them. One arm pose held through the cycle
  makes the top half float along on busy legs, however good the legs are. Keep tall things (a staff's gem, a bow) ahead of
  the face: swing the foot of a staff, not its head.
- For a fighter, keep the ready stance through the run: hands up, weapon where it stands at rest, and a few pixels of movement
  round that. A full sprinter's swing looks frantic, most of all with a shield or a long blade. Hold the biggest,
  brightest thing (a shield) stillest of all.
- Show where every arm ends. A sleeve going behind the body with no hand on it reads as something trailing. Bring the hand out
  where it shows, or hide the whole arm.
- Move the rest of the top half a little as well: the chest turns a pixel with the shoulders, the head settles a pixel as the
  weight comes down, and plumes and tails drag as the body rises.
- Lean the upper body 1 or 2 pixels into a run, and shift the hips with it. If only the chest moves, the legs look unhooked.
  Robed or armoured characters often look better upright.
- Keep feet inside a robe's hem, at about half the normal stride.
- Legs that looked fine together look like sticks once they part. Thicken them by a pixel, enlarge the boots, set the hips
  close together, and lift the feet less than you would expect.
- The head should not trace a smooth wave. A sharper up and down has more life. One pixel is enough at 16 tall, one or two at 32.
- A run leans further, strides longer and has a frame with both feet off the ground: contact, down, push, air.
- **Advance the walk by distance covered, not by a clock.** Otherwise the feet slide whenever speed changes. Reset to the
  first step when the character stops.

## Jumps

Crouch, stretch, open at the top, reach for the ground, squash. For a player, leave the ground on the button press and show
the crouch while already rising. Cloth and hair go the opposite way to the movement: down on the way up, up on the way down.

## Melee

Four beats: load, smear, hit held, settle.

- **Load**: the weapon goes opposite to the strike. One frame is enough for a quick attack, and it still needs that one.
- **Smear**: one frame where the weapon becomes its whole path, a fan or crescent in one or two flat colours. Never two
  smears in a row unless the arc is enormous.
- **Hit**: full reach, a wide stance, the whole body leaning in, the other arm thrown back. Make the fist, blade or arm
  slightly longer here than at rest.
- **Settle**: overshoot by a pixel, then return. Loose parts arrive a frame or two late.
- **Trail**: one solid crescent along the arc, brightest as it lands. Match its outer edge to the real hit area.
  Straight strikes (a plunge, a dive kick) get a tapering spike behind them: a U-shaped arc under a character reads as a
  bubble. Draw the weapon over its trail, never under it.
- **Streaks belong to whatever moves.** A shot's streak is drawn by the shot. Hung on the character, it slides off the
  arrow as soon as they run.

Draw the striking limb *outside* the body. In a side view a cross thrown with the far arm disappears unless it is drawn
past the chest with a big fist on it. Check this in a flat-colour silhouette.

By weapon: heavy blades hold their finish low, near the ground. Daggers get short loads and turns of the body for variety.
Fists need a burst at the knuckles, since there is no blade to follow. An uppercut's fist travels up *ahead* of the face,
never in front of it.

## Thrown and shot

- The projectile leaves on the release pose. If a staff thrusts five frames after the bolt has gone, the bolt seems to
  come from nowhere.
- A bow has a smear too: the string's path from full draw as one pale wedge, for two or three frames, with the drawing hand
  thrown back. Add a pixel or two of recoil and a streak behind the arrow for its first few frames.
- Run one connected motion through the whole reload: snap, follow-through, hand to the quiver, next arrow on the string.
  Keep the bow up throughout.
- Vary a string of shots by stance: upright, then low with the bow tilted, then a full draw stepped into.
- If the shooter can move while shooting, the legs must keep walking under the shot. See `code-drawn.md`.

## Magic

Give each spell its own shape, colour and direction, so they are told apart without reading. Show the cast: a staff raised
high and driven down fills a delay that would otherwise feel like lag. Warn before a delayed strike with its own dark
shape a few frames early (two frames are too few to notice, four work). A status effect needs a visible state on the target,
and using it up needs a visible change.

## Hit reactions

Flash the target one flat colour for one or two frames, knock it off its line, and give it a pose that isn't its idle. Tie
the strength of flash, push and pause to the damage. Use a different sound and spark for blocked hits.

## Effects

- Draw effects above the thing they must be seen against, outline them darkly if it is bright, and let them outlive it.
- Three to eight pixels of debris for a small hit. Save showers for kills.
- **Big pieces**: small jagged shapes turned in quarter turns stay crisp. Free rotation blurs pixel art. One bounce, then lie still.
- **Dust**: small, bigger, gone. Three frames.
- Reserve one colour for one meaning, and don't use it for anything else.

## Living scenery

- **Smoke** leaves small and quick, then slows, swells, curls, leans with the wind and thins. Give each puff a lit top and a
  shaded underside. Check that it isn't sharing gravity with the sparks: smoke that falls looks like dripping water.
- **Fire** is the reverse: wide at the base, pinched and quick at the tip, drawn straight ahead, not from key poses.
- Loops running side by side should have different lengths, or start at different points, so they don't pulse together.
