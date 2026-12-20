# Match Lab handoff

Run `npm run dev` and open `/?seed=42` on that server.
This is the existing Match Lab.
The default view plays a minute of autonomous 3v3 with temporary figures and hand-written decisions.

## Watch and share

- Broadcast follows play, Tactical shows the team shape and Wide keeps the pitch in a fixed view.
  Press C to cycle and F for full screen where supported.
  Reduced motion defaults to Wide.
- Press H to replay the last five seconds or choose a moment already seen.
  Play full reel includes the whole match's shots and goals, or changes of control if there are no attempts.
  Escape returns to the original clock and pause state.
- Select a player or open Inspect to pause, step through events, change the seed or copy a frame link.
  The link includes the player, camera and event.
  Share the commit too because the same seed can produce different matches across builds.

The shared build at `91349da` includes Session 1's `2cf0ecb` and viewer branch `feat/match-frame-links` at `56ec853`.
The five comparison seeds (1, 42, 77, 79, 319) replayed identically after Session 1's update at `63d55e0`.
Open `/?seed=42&tick=916&player=home-8` to see Amber #8 decide to shoot.
One step later the player is recovering.
At `/?seed=42&tick=929&player=home-8&event=67&camera=Tactical` the goal and Cobalt kickoff share a frame.
The next event selects the kickoff without moving the clock.

## Integration boundaries

- Session 1 owns [the simulation](../src/small-match/index.ts), root motion, contacts and ball physics.
  [Match Lab](../src/match-view/view.ts) calls `watch(seed)` once per recording for frames, beliefs and ordered events.
  [Playback](../src/match-view/timeline.ts) interpolates through recorded touches and crossings.
  The ball cuts to the restart spot while players keep moving.
  Event selection opens the first resulting observation.
- The character team supplies the rig and animation.
  Replace the temporary `Cast` in [the scene](../src/match-view/scene.ts) with a Three.js `group` and `update(pose)`.
  Reuse instances by player ID and derive the pose from fractional ticks, position, facing, speed and effective boots.
  Seeking backward must reproduce the pose.
  Map (x, y) to (x, 0, y) with facing in radians from +x toward +y.
  Gait is cosmetic.
  The scene draws the only ball, slightly enlarged for visibility.

## Checks

In Bash, source `cloud/env.sh` and set `GAME_CHROMIUM` to a local Chromium executable if necessary.
Run `npm test`, `npm run build` and `npm run test:browser`.
Run `node tools/bench-match-view.mjs` separately for a full minute at 1280 by 800.
Use `--software` for SwiftShader and keep those results separate.
The check reports the renderer, buffer sizes, animation frame timing and observed ticks while checking the score against Node.
It excludes recording time.
Slow playback can lower rendering resolution until paused.

On build `91349da`, headless Chrome 159 on an Apple M4 Pro averaged 60 FPS with Metal and 24.4 FPS with SwiftShader.
Those are local animation frame rates, measured in separate runs with the temporary figures.
Both runs ended 1-0.
Repeat before and after swapping the character assets on the same machine.
