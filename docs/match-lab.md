# Match Lab handoff

Run `npm run dev` and use `/?seed=42` on that server.
The root page opens on the same match.
Record the simulation commit, viewer commit, seed and tick when sharing a moment.
A seed only fixes the initial conditions within a given build.

## Interfaces

- Session 1 owns [the simulation](../src/small-match/index.ts).
  Match Lab calls `watch(seed)` once per new recording and uses its ordered frames and events.
  The same seed in `play(seed)` omits the inspector's private belief copies.
  Decisions in this match are hand-written.
- [Presentation](../src/match-view/view.ts) owns the page, camera, overlays and [playback](../src/match-view/timeline.ts).
  Only the ball cuts to a new placement at a restart.
  Event selection shows the first resulting observation, so a goal and kickoff can share a tick.
  Select the previous frame to see the decision leading into a contact.
- The [scene](../src/match-view/scene.ts) currently uses the existing lightweight `Cast`.
  Its gait, shadows and enlarged ball are visual aids.
  The inspector's boot marker is the recorded effective contact point.
  For the upcoming character, supply a reusable Three.js object and a way to pose it at an arbitrary replay time.
  Map simulation (x, y) to Three.js (x, 0, y), facing in radians from +x toward +y.
  Use player IDs for persistent instances.
  The character must leave root motion, effective boot contact and ball motion with Session 1.

## Shared checks

From the repo root in Bash, source `cloud/env.sh` and run `npm test`, `npm run build` and `npm run test:browser`.
Set `GAME_CHROMIUM` to a local Chromium executable when needed.
The browser test compares a strike, its player's decision and the full-time score to Node on the same build.
For development, read a detached snapshot via `window.__MATCH__.getState()`.
Do not compare scores across different simulation revisions as a test of determinism.
