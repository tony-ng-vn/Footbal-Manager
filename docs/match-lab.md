# Match Lab handoff

Run `npm run dev` and use `/?seed=42` on that server.
The root page opens on the same match.
Record the simulation commit, viewer commit, seed and tick when sharing a moment.
A seed only fixes the initial conditions within a given build.

## Watching

Broadcast follows the ball and surrounding players.
Tactical is a fixed overhead view with shirt numbers.
Wide shows the whole pitch at an angle and is the default for reduced motion.
Choose a camera or press C to cycle and F for full screen where supported.
Open Highlights with H to replay the last five seconds or choose a moment already seen.
Play full reel jumps ahead to all shots and goals, or changes of control in a match without attempts.
Press Escape to return early.
Replays return to the original clock and pause state unless you seek to a different time.
Select a player or open Inspect to pause, step through events and change the seed.
Use Copy frame link to reopen the same tick, camera, player and selected event.
For a clean paused view use just the seed and tick, such as `/?seed=42&tick=916`.
Share the build as well as the URL since event numbers can change between revisions.
Sustained slow playback lowers the 3D buffer resolution.
Pause to inspect at full detail.

## Interfaces

- Session 1 owns [the simulation](../src/small-match/index.ts).
  Match Lab calls `watch(seed)` once per new recording and uses its ordered frames and events.
  The same seed in `play(seed)` omits the inspector's private belief copies.
  Decisions in this match are hand-written.
- [Presentation](../src/match-view/view.ts) owns the page, camera, overlays and [playback](../src/match-view/timeline.ts).
  Playback follows the recorded touch and crossing positions between observations.
  At a restart the ball cuts from the crossing to the new spot while the players keep moving.
  Event selection shows the first resulting observation, so a goal and kickoff can share a tick.
  With Session 1's simulation at `5c7b960`, `/?seed=42&tick=929&player=home-8&event=67&camera=Tactical` opens the goal.
  Select the previous frame to see the decision leading into a contact.
- The [scene](../src/match-view/scene.ts) currently uses the existing lightweight `Cast`.
  Only the figures come from the cast.
  The scene draws one ball, its visibility outline and directional shadows.
  Gait is cosmetic and the display radius is slightly enlarged for readability.
  The inspector's boot marker is the recorded effective contact point.
  The replacement character adapter should expose a Three.js `group` and an `update(pose)` method like the existing cast.
  [Pose](../src/match-view/timeline.ts) supplies fractional ticks, interpolated positions, facing, speed, ball and effective boots.
  Reconstruct the same pose on backward seeks and after pauses without advancing a private clock.
  Map simulation (x, y) to Three.js (x, 0, y), facing in radians from +x toward +y.
  Use player IDs for persistent instances.
  The character must leave root motion, effective boot contact and ball motion with Session 1.

## Shared checks

From the repo root in Bash, source `cloud/env.sh` and run `npm test`, `npm run build` and `npm run test:browser`.
Set `GAME_CHROMIUM` to a local Chromium executable when needed.
The browser test compares a strike, its player's decision and the full-time score to Node on the same build.
For development, read a detached snapshot via `window.__MATCH__.getState()`.
Do not compare scores across different simulation revisions as a test of determinism.
