# E. Technical art review of fa0d8af, seed 83167

Broadcast makes the attack readable.
The biggest animation gap I could reproduce is how a player prepares to move.
I would fix that before changing the contact solver.
Paths below are relative to the supplied source archive.

## Findings

1. The match rig loses two weight shifts.
   The white receiver in the real clip at 7.44-8.64 s opens his stance and inclines his torso before collecting.
   In pass/006-012 the spreading legs and backswing read more clearly than the transfer of body weight.
   In 462 opening player samples, the animator received zero acceleration every time, even when 251 speed changes exceeded 1 m/s^2 in magnitude.
   The match adapter never sets the input to spine pitch (src/body/controller.ts:50-54, src/body/match.ts:115-141, src/body/animation.ts:195-198).
   Archive.frame omits intents, disabling the preparation term while braking still works (src/eleven/recording.ts:174-198,224-236, src/body/match.ts:36-48).
   Supplying only tick 64's recorded intents raised pressing home-7's brace weight from 0.017 to 0.081 with identical motion.
   Derive acceleration from recorded speeds and pass through preparation cues, then check a press and a reception.

2. Wide loses the ball against paint.
   At open/050 it projects to (641,403) on the halfway stripe, 2.58 px across versus a 2.82 px spot.
   Paired.jpg compares full-pitch Wide with a tighter, oblique real camera.
   At 8 s and 720p the real receiver is about 47 px tall versus roughly 11 px for nearby Wide players.
   Broadcast is the default and keeps the shot, keeper and goal together (eleven.html:55-56, src/eleven-view/camera.ts:25-37,70-107).
   Consider reusing the Tactical locator at small projected sizes instead of enlarging the sphere (src/match-view/camera.ts:78-91, src/match-view/ground.ts:71-78, src/match-view/grounding.ts:45-52, src/eleven-view/view.ts:290-293).

3. Tactical keeps the ball ring clear but can mislead about movement.
   In duel/010-011 blue 8's label jumps 27 px in 150 ms during a reception.
   A runner at 6 m/s covers only 7 px here (src/small-match/model.ts:19, src/small-match/movement.ts:100-110).
   Labels are pushed radially and separated afresh each frame (src/eleven-view/shape.ts:36-67).
   A short line back to the shirt would preserve identity and deterministic seeking.

## Claims rejected or limited

- No evidence of pervasive skating or missed contact.
  Red 10's left shoe shifts 56 px in pass/012-014, consistent with a stationary plant after fitting camera motion to the centre circle.
  This assumes fixed shoe height and cannot resolve stud slip.
  The strike at tick 52546.4804 falls between 013 and 014, where red 10 and blue 8 overlap in projection.
  Four separate opening impacts measured 1.5-3.7 mm nearest Wide shoe gaps, effectively zero at close detail, with the support sole at turf level (src/body/contacts.ts:149-183, src/body/animation.ts:226-271, research/contact/surface.ts:39-56).
  These checks cannot establish contact side in physics or validate the later pass.
- The upright keeper steps across in goal/068-070.
  Handling is absent (src/body/match.ts:49-56, docs/HANDOFF.md:165).
  The cut to midfield in 071 does not prove live playback skips the goal.
  Paused seeks skip the 1.1 s crossing hold (src/eleven-view/view.ts:83-98,348-357,397-402).
  Stall samples once per second and includes 12 touches and seven strikes.
  Neither sequence measures live frame pacing.

## Reproduction

The probes use the existing capture and same-seed event log (../capture.mjs:4-15, ../sample.mjs:12-15,46).
The replay probe used only the first 161 snapshots.

```sh
cd /private/tmp/fm-independent.4WaIcvkI
env/bin/python E-sheets.py
env/bin/python E-track.py
node E-probe.mjs
v=/tmp/fm-review/real/0bfacc_0.mp4
ffprobe -hide_banner "$v"
ffmpeg -y -v error -threads 2 -i "$v" -vf "select='not(mod(n,50))',scale=480:270,tile=3x5" -frames:v 1 -q:v 2 E-real.jpg
ffmpeg -y -v error -ss 8 -threads 2 -i "$v" -frames:v 1 -vf scale=1280:720 -q:v 2 E-real-8.jpg
ffmpeg -y -v error -ss 7.44 -threads 2 -i "$v" -vf "select='not(mod(n,2))',crop=444:236:1260:500,tile=4x4" -frames:v 1 -q:v 2 E-real-touch.jpg
```
