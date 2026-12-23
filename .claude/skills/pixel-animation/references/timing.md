# Timing

Contents: thinking in holds · move charts · hit pause · combo rhythm · tuning

## Thinking in holds

Set a duration for every frame. A move played at one constant speed feels like a metronome. The usual shape is *slow,
fast, very slow, medium*: a short load, a rushed strike, a long hold at full extension, a settle.

To convert: frames at 60 fps = milliseconds / 16.7. Keep gameplay timing (damage frames, cooldowns, hit pause) in game
frames, and let the art follow it. Then changing a drawing can never change the balance.

If you remove in-betweens, lengthen the ones left so the whole move takes the same time. A run of 8 frames at 80 ms and
its 4-frame version at 160 ms cover the ground at the same rate, and the shorter one often has more energy. When cutting a
run from 8 to 6, drop the two frames just after each foot lands; they add the least.

## Move charts

Starting points. Player numbers favour response; enemy numbers favour warning.

**Player light attack** (about 250 ms)
| Load | Smear | Hit, held | Settle |
|---|---|---|---|
| 0-33 ms | 16-33 ms | 100-150 ms | 80 ms |

**Player heavy or finisher** (about 450 ms)
| Load | Smear | Hit, held | Low hold | Settle |
|---|---|---|---|---|
| 80-120 ms | 16-33 ms | 100-150 ms | 80-150 ms | 80 ms |

**Enemy attack**: hold the wind-up 300-600 ms, longer for more damage. Strike fast. Leave 200-400 ms of recovery as the
player's opening. The wind-up pose must differ clearly from the idle and from the enemy's other wind-ups.

**Shot or spell**
| Release, with the projectile leaving | Follow-through | Reload | Ready |
|---|---|---|---|
| 50 ms | 100 ms | 100 ms | until the next shot |

If the shot must leave on the button press there is no room for a wind-up. Show the draw for the *next* shot during the
recovery, so a string of shots still has anticipation.

**Jump**
| Crouch, as it leaves the ground | Stretch up | Top | Fall | Landing squash |
|---|---|---|---|---|
| 33-50 ms | 80 ms | held | held | 80-120 ms |

The landing squash is a picture only. The player keeps full control during it.

**Idle**: 300-500 ms a frame, 1 to 2 seconds a loop. One pixel of travel is enough.

## Hit pause

Freezing both sides for a few frames as a hit lands is the cheapest source of weight. Use tiers, because if every hit
pauses the same, none feels heavy:

| Tier | Freeze at 60 fps | Screen shake |
|---|---|---|
| Quick | 2 | none |
| Light | 3 | none |
| Medium | 4-5 | 1 px |
| Heavy | 7-10 | 2 px |
| Boss-killing | 12-18 | your biggest |

- Shake the struck target a pixel side to side during the freeze. A still picture reads as lag.
- Put the first frame of the sound on the first frame of the freeze.
- Don't restart the freeze for every hit of a volley. Set a minimum gap or it stutters.
- **Keep reading the buttons.** Players press the next attack exactly when the freeze happens. If input is dropped then,
  the third hit of every combo goes missing and it feels like the game's fault, because it is.
- Particles that are meant to fly should start after the freeze, or be placed so their frozen first frame looks good.

## Combo rhythm

Three identical hits feel like one move repeated. Vary all three: silhouette (high, low, across), speed and weight. *Quick,
quick, heavy* works almost everywhere. Give the finisher the extra time by taking it from the openers, and the damage rate
stays the same.

End each hit in the pose where the next begins: a cut that finishes low leads into one that rises. During recovery, let the
character drift into the next hit's stance, so the player can see what is coming.

Buffer a press made during recovery, whatever its length, and fire it on the first possible frame. One press, one attack.

If one hit has a special payoff, only signal it when it is certain. An effect that depends on the target can't be promised
on the attacker beforehand.

## Tuning

- Change one hold at a time, by 2 frames, and play it.
- Too weak: lengthen the hit hold, then the pause, then enlarge the shape. Add frames last.
- Too slow: cut the load first, then the recovery. Protect the hold.
- Floaty: something moves at constant speed. Find it and give it a hold and a rush.
- Test at 1.25x speed with several enemies on screen. If it still reads, it will survive real play.
