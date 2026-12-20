# Independent gaze in the playing footballer

The 3v3 match can now run with gaze independent of torso facing.
This is opt-in.
The ordinary game still uses the torso and the existing whole-body search for a lost ball or a restart outlet.
The [2v1 study](../anticipation/README.md) remains separate.
The [paired trial](results.md) ran its frozen gaze model through this same player in 2816 one-minute games.
Neither opponent profile showed a clear increase in direct receptions.
The learned controller stays in research.

## Run a minute

From the repository root with Node 24.13 or later, run this in Bash.

```bash
source cloud/env.sh
node --input-type=module <<'JS'
import { play, watch, trackBall } from './src/small-match/index.ts'
const game = watch(42, 60, { attention: trackBall })
const player = game.frames[20].beliefs.find(b => b.self.id === 'home-7')
console.log(player.self.facing, player.gaze, player.ball?.age)
console.log(play(42).events.length, game.events.length)
JS
```

The example follows the player's own estimated ball.
It is a reference policy for the new control, without trained weights.
Give the same option to `play` for an unobserved match.
Omit it to reproduce the ordinary match.
For one side or a custom controller use `makeBrain(support, { attention, observe })` in [the player](../../../src/small-match/player.ts).
Each call to the returned factory creates a separate player.
A `peripheral` option on `makeBrain` shifts the cosine threshold of the existing field of view.
Positive offsets narrow the cone.
The default offset is zero.
At the lower level, `makeSensor(memory, peripheral, gaze)` receives the offset separately from the current bearing.
The trial below used zero for every player.

## How the connection works

1. Each player starts looking along the torso.
   The previous request and current body orientation determine the next achievable gaze.
   The [turn limit](../../../src/small-match/perception/gaze.ts) is 400 degrees per second in world space and 105 degrees either side of the torso.
   These are research assumptions for combined eye and head direction.
2. The [match sensor](../../../src/small-match/perception/sight.ts) uses that direction for its existing speed-dependent field of view.
   It retains the same occlusion checks, expiry and estimates of unseen motion.
   A restart spot remains public.
   A gaze change provides no extra image.
3. The player acts from this belief using its ordinary pursuit, passing, support and receiving rules.
   The attention callback gets the belief and that player's own action.
   It returns a desired world bearing in radians for a later image, or `undefined` to return toward the body.
   It must leave the belief unchanged.
   A turn does not change the boot or guarantee a successful touch.
4. Each player's pending request and achieved direction travel with `playerMemory()`.
   Keep callbacks pure across players.
   Save any private recurrent policy state alongside the player when branching.
   The inspector gets an independent copy.

## Replay and rig contract

On an opted-in `watch` recording, use `frame.beliefs.find(b => b.self.id === player.id)?.gaze`.
It is the **achieved world angle used for this observation**.
The angle runs from pitch +x toward +y, exactly like `self.facing`.
Zero is a valid bearing.
The field is absent on ordinary recordings.
The [match replay](../../../src/body/match.ts) now interpolates that bearing across the angle seam.
The [character rig](../../../src/body/animation.ts) divides the turn between the head and upper spine.
Its limit is 1.32 radians, about 76 degrees in total.
A wider sight line can include eye movement that the rig does not show.
The animation never feeds back into the sensor.

Run the [headless rig check](check-rig.mjs) from the repository root after sourcing `cloud/env.sh`.

```bash
node --single-threaded research/receiver-scanning/integration/check-rig.mjs
```

The check takes two learned 3v3 recordings through the real replay and skeleton routines.
Only the movement file loader and kit painting use stand-ins for a browser.
For away #8 at tick 90 on seed 42, setting the recorded gaze to torso facing changed local head rotation by 51.46 degrees and upper spine rotation by 11.30 degrees.
On seed 77 at tick 64 the changes were 33.30 and 7.31 degrees.
Neither foot rotation changed.
Moving the spectator ball alone or removing the observer's ball estimate alone left all four rotations unchanged.
These checks cover pose playback at two instants.
They do not measure the accuracy of the eye direction or enable the model in ordinary matches.

## Inspect the trained player in a match

To reproduce the first changed movement request for each colour on the measured simulator, run the following commands.

```bash
source cloud/env.sh
bash research/receiver-scanning/integration/reproduce.sh inspect 42
```

The [inspector](inspect.ts) runs ball tracking and the learner from the same start.
It checks that the ball, all players and all boots are still identical before comparing the next motor request.
It stops at the first change in destination, facing or swing.
The two worlds can then diverge.
The optional age swaps in the [worked example](results.md#one-changed-run) are an offline explanation.
No live player receives another player's memory, a counterfactual observation or the true position used to measure error.

To use the current checkout, the following example passes a full learned recording to the existing Match Lab timeline.
Both modules run under Node.
The research model stays out of the spectator bundle.

```bash
node --input-type=module <<'JS'
import { watchTeam } from './research/receiver-scanning/integration/match.ts'
import { timeline } from './src/match-view/timeline.ts'
const view = timeline(watchTeam(42, 1, 'learned'))
view.seek(111)
const frame = view.replay.frames[view.clock.tick]
const player = frame.beliefs.find(b => b.self.id === 'away-8')
console.log(player.gaze, player.others.find(p => p.id === 'away-7'))
JS
```

The second argument is the candidate team, 0 for home or 1 for away.
Use `body`, `track` or `learned` as the third argument.
The opponent always looks along the torso.
Set the fourth argument to `true` for the unfamiliar support profile.
Use the observer's ID to match a belief to a player.
The resulting recording is for analysis or presentation only.

## Verify

```bash
node --test tests/small-gaze.test.ts tests/small-player.test.ts
node tests/small-runtime.mjs 42 77 79
```

Use `GAME_CHROMIUM` to select the local Chromium executable if the cloud default is unavailable.
The browser comparison includes one match using independent gaze.
The player tests cover a lost ball image, a blocked outlet, turning across the angle seam, default equivalence and a checkpoint inside a turn.
