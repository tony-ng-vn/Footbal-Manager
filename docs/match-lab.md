# Match Lab viewing and integration checks

Use the [handoff](HANDOFF.md) for ownership.
The [viewer](https://github.com/tony-ng-vn/Footbal-Manager/pull/22) through [playback benchmark](https://github.com/tony-ng-vn/Footbal-Manager/pull/27) established this workflow.

## Watch the autonomous match

Use Node 24 or later and `npm ci` for a new checkout.
Run `npm run match` to open [the live game](http://127.0.0.1:5188/eleven.html?seed=83167).
The launch link selects a match in which both teams create chances.
Without a seed, the viewer and headless tools use the development fixture 20261220.
The reference fixture uses original athletes and coaching profiles inspired by Manchester City in 2022/23 and Liverpool in 2019/20.
Use the seed button to restart or create another match.
Space toggles play, C changes camera, R replays the recent passage, and I pauses for a selected player's information and request.
Behind goal switches ends when the ball enters the opposite final third and holds that angle through midfield.
Tactical fits the pitch between the controls and labels each shirt in its kit colour.
The white ring surrounds the live ball.
Select a number to open that player's view.
Inspect shows the current observation time beside the role.
Follow the last contact to the request in force, then use **Aim chosen at** to see the earlier information behind a pass.
The reason for that pass uses sighting ages at the time of the choice.
The visibility list belongs to the displayed observation.
Shift and the left or right arrow step between recorded decisions during inspection.
A played pass requires an actual physical contact.
Match settings and recorded controls must leave simulation time independent of frame rate.

By default, a paused match keeps recording in a hidden tab so you can jump ahead sooner when you return.
To limit background work for one match, add `park=1` to the link.
Try `http://127.0.0.1:5188/eleven.html?seed=83167&tick=481&park=1` after starting `npm run match`.
With this option, a hidden, paused match waits between packets once two more match minutes are playable with camera padding.
That covers 3.75 seconds at 32x. A jump beyond the prepared part can take longer.
Returning to the tab, pressing Play or seeking resumes recording. Active play and pending seeks keep recording.
Restarting the same seed keeps the option. A new seed uses the default. Back restores the option from the link.

Use `node tools/play-match.ts --seed 20261220 --seconds 300` for an opening or omit the duration for both halves.
For simulation edits, `npm run test:eleven -- --worker-only` compares the opening 30 seconds of the Chromium worker with Node, including ordered events, frame impacts, coach changes and the live-ball stall check.
Add `--seed=83167` to change the opening.
This skips rendering, controls, inspection and buffering. Run `npm run test:eleven` to cover those as well.
Run `npm run test:eleven -- --full` for browser and headless parity, plus `npm run bench:eleven -- --seed=83167` to measure the opening example on a supported GPU.
Label software rendering separately.
Follow the [observer review](observer.md), including an unfamiliar seed, a changed instruction and an explanation of an unexpected passage.
[Handoff](HANDOFF.md#full-match-integration) lists owners, data flow and limitations.

### Export a short replay

Run `node tools/play-match.ts --seed 20261220 --seconds 60 --record opening.json.gz` for a compressed recording.
Use a `.json` suffix for uncompressed output. Both formats support up to 60 seconds.
Recording time and peak memory include writing the file. Omit `--record` to time simulation alone.

### Check a single observation

Choose a fresh sighting in Inspect and use the match tick, the observer ID and the other player's ID.
This offline Node 24 check runs the same fixture twice and omits one sighting in the second run.
It uses Node's experimental module mocks in this process only.
For example, at `a76f9c1` the full-back reconsidered an infield pass after missing one observation of the number seven.

```sh
node --experimental-test-module-mocks tools/check-eleven-sight.mjs --seed 20261220 --tick 1194 --observer away-2 --hide away-7
```

The check rejects an unseen player and any masking that changes another sightline at that tick.
It verifies the earlier match, other observers, ball, bodies and other simultaneous decisions before comparing the next four seconds.
An empty `first` object means no measured divergence.
Use a fresh observation for a new build because the same players might never meet there.

## Watch the same minute

Compare your published head with the current main while preserving your local changes.
In Bash, source `cloud/env.sh` from the repo root and run `npm run dev` if needed.
Use the existing Match Lab server.

| Path | Check on build `2fa2186` |
| --- | --- |
| `/?seed=42` | Six autonomous players and one ball complete a minute at 1-1. |
| `/?layout=full&seed=42&tick=160&camera=Wide` | The scripted 11v11 preview shows the same rig on the full pitch. |
| `/?seed=42&tick=326&player=away-8` | Away 8 chooses to shoot at 16.30 seconds. |
| `/?seed=42&tick=337&player=away-8&event=30&camera=Tactical` | Next event moves from the goal to kickoff at the same tick. |

Share the commit with each frame link.
Scores and event numbers can change with the simulation.

## What is already built

- [Page](../index.html) and [routing](../src/lab.ts) share the root with the 2v1 drill, timing experiments and motion previews.
  Keep these and Ball Lab reachable.
- [Controls](../src/match-view/view.ts) and [styles](../src/match-view/style.css) keep the score and clock visible.
  Selecting a player opens the hidden inspector with beliefs, intentions, physical state and a frame link.
- [Cameras](../src/match-view/camera.ts) include Broadcast, Tactical and Wide.
  C cycles views and F toggles fullscreen.
- [Playback](../src/match-view/timeline.ts) supports seeking, speed changes and instant replay.
  H offers recent moments or the full highlights reel.
  Escape restores the original match position and pause state.
- [Ground](../src/match-view/ground.ts) builds the pitch, goals and stands.
  The 3v3 viewer loads either the [3D scene](../src/match-view/scene.ts) or the [overhead map](../src/match-view/map.ts).
  Both use the same [pitch dimensions and markings](../src/match-view/pitch.ts).
  [The shared stage](https://github.com/tony-ng-vn/Footbal-Manager/blob/2fa218648317a67827bb862e0c0814df64d9513d/src/match-view/stage.ts) provides lighting, shadows and one display ball.

## Check character integration

[PR 52](https://github.com/tony-ng-vn/Footbal-Manager/pull/52) connected the shared skinned players to both views.
It supersedes the earlier `feat/match-footballers` integration.
Use the [existing adapter](../src/body/match.ts) and [Body Lab notes](body-lab.md) for the rig, fitted motion, export process and recording credits.
The runtime generates the mesh in Three.js and reads the local action samples.
The GLBs and Blender file are exports.

- Reuse instances by player ID and prepare the recording once.
  Pitch `(x, y)` maps to Three.js `(x, 0, y)` in metres.
  Sample pose from absolute replay time so backward seeks reproduce the skeleton.
- Measure the boot against the physical ball at recorded contact time.
  Check the display radius on the tested build before judging visible overlap.
  [PR 58](https://github.com/tony-ng-vn/Footbal-Manager/pull/58) uses the physical radius of 0.11 m.
  The effective boot gives one contact point, without a measured anatomical foot.
  Keep the sandbox controller out of match playback.
- Verify the visible error and reload path when required motion is missing.
  Without WebGL the 3v3 map should preserve event selection, score and clock.
  Keep the full-size motion preview separate from autonomous play.

## Preserve the recording

The 3v3 viewer calls [watch(seed)](../src/small-match/index.ts) once for [frames, events and copied beliefs](../src/small-match/model.ts).
The current decisions are hand-written.
Use whole observations for the score and decisions, fractional poses for drawing.
Follow recorded touches and crossings before cutting the ball to the new restart spot.
An event opens its first resulting frame.
Step back to see the preceding decision.

## Check the handoff

Run `npm test`, `npm run build`, `npm run test:browser` and `npm run test:body`.
Set `GAME_CHROMIUM` to a local Chromium executable if needed.
Update [browser test selectors](../tests/browser.mjs) alongside a redesign.
Check desktop and phone playback, a crowded touch, a goal, backward seeking and replay exit.

Run [the one-minute check](../tools/bench-match-view.mjs) with `node tools/bench-match-view.mjs` before and after changes to presentation.
Append `--software` for SwiftShader.
On build `91349da`, headless Chrome 159 at 1280 by 800 on an M4 Pro measured 60 FPS with Metal and 24.4 FPS with SwiftShader.
Both are local playback measurements with temporary figures.
