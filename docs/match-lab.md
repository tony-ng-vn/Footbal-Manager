# Match Lab viewing and integration checks

Use the [handoff](HANDOFF.md) for ownership and the [bootstrap prompt](match-lab-prompt.md) when joining ongoing work.
The [viewer](https://github.com/tony-ng-vn/Footbal-Manager/pull/22) through [playback benchmark](https://github.com/tony-ng-vn/Footbal-Manager/pull/27) established this workflow.

## Watch the same minute

Compare your published head with the current main while preserving your local changes.
In Bash, source `cloud/env.sh` from the repo root and run `npm run dev` if needed.
Use the existing Match Lab server.

| Path | Check on build `18497c1` |
| --- | --- |
| `/?seed=42` | Six players and one ball complete a minute at 1-1. |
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
  [Scene](../src/match-view/scene.ts) owns lighting, shadows, the display ball and a fallback map.

## Connect the new character

At `18497c1` the 3v3 scene still uses the temporary cast.
Check [the existing integration branch](https://github.com/tony-ng-vn/Footbal-Manager/commit/6f6dba1e381267eb5eaf1a518bfcfe09b0e4349f) before starting new scene work.
Use the [existing adapter](../src/body/match.ts) at the player group in [scene.ts](../src/match-view/scene.ts).
[Body Lab](body-lab.md) owns the rig, motion data, export process and recording credits.
The runtime uses a generated skinned mesh and local action samples.
The GLBs and Blender file are exports.
Show an explicit, recoverable failure if required motion is missing.
Keep the overhead map available without WebGL and preserve the same independent ball and match controls.

- Reuse instances by player ID.
  Pitch `(x, y)` in metres maps to Three.js `(x, 0, y)`.
  The [temporary mesh](../src/players.ts) faces +x at rest and uses yaw `-facing`.
  Account for your rig's forward axis once.
- Derive poses from replay time, speed, facing and recorded boot state so backward seeks reproduce the same motion.
  The effective boot describes a contact point.
  The scene already draws one slightly enlarged ball.
- Preserve the physics events and optional frame impacts when drawing between observations.
  Coordinate additional replay data with the physics and integration owners.
  Keep the sandbox controller out of match playback.

## Preserve the recording

The viewer calls [watch(seed)](../src/small-match/index.ts) once for [frames, events and copied beliefs](../src/small-match/model.ts).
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

Run [the one-minute check](../tools/bench-match-view.mjs) with `node tools/bench-match-view.mjs` before and after replacing the cast.
Append `--software` for SwiftShader.
On build `91349da`, headless Chrome 159 at 1280 by 800 on an M4 Pro measured 60 FPS with Metal and 24.4 FPS with SwiftShader.
Both are local playback measurements with temporary figures.
