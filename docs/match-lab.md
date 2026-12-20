# Match Lab handoff for the character and UI session

You now own the full game UI, including Match Lab.
Continue your character work and choose the visual direction.
The previous presentation session has finished.
Its [viewer](https://github.com/tony-ng-vn/Footbal-Manager/pull/22) through [playback benchmark](https://github.com/tony-ng-vn/Footbal-Manager/pull/27) changes are on main.
A [paste-ready prompt](match-lab-prompt.md) is available for the receiving session.

## Watch the same minute

Fetch `origin/main` and compare it with your branch while preserving your local changes.
In Bash, source `cloud/env.sh` from the repo root and run `npm run dev` if needed.
Use the existing Match Lab server.

| Path | What to look for on build `3f96a6d` |
| --- | --- |
| `/?seed=42` | Six players, two goals, one independent ball. The 60-second match starts automatically. Amber wins 1-0. |
| `/?seed=42&tick=916&player=home-8` | Amber #8 chooses to shoot at 45.80 seconds. Step forward once to see recovery. |
| `/?seed=42&tick=929&player=home-8&event=67&camera=Tactical` | The goal and Cobalt kickoff share a tick. Next event selects the kickoff without moving time. |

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

Find `new Cast({ playersOnly: true })`, `cast.group` and `cast.update(pose)` in [scene.ts](../src/match-view/scene.ts).
Other modes still use the [temporary cast](../src/players.ts).

- Reuse instances by player ID.
  Pitch `(x, y)` in metres maps to Three.js `(x, 0, y)`.
  The current mesh faces +x at rest and uses yaw `-facing`.
  Account for your rig's forward axis once.
- Derive poses from replay time, speed, facing and recorded boot state so backward seeks reproduce the same motion.
  The effective boot describes a contact point.
  The scene already draws one slightly enlarged ball.
- Session 1 owns movement, AI, contacts, scoring and restarts.
  Keep animation cosmetic and coordinate any new simulation fields with Session 1.

## Preserve the recording

The viewer calls [watch(seed)](../src/small-match/index.ts) once for [frames, events and copied beliefs](../src/small-match/model.ts).
The current decisions are hand-written.
Use whole observations for the score and decisions, fractional poses for drawing.
Follow recorded touches and crossings before cutting the ball to the new restart spot.
An event opens its first resulting frame.
Step back to see the preceding decision.

## Check the handoff

Run `npm test`, `npm run build` and `npm run test:browser`.
Set `GAME_CHROMIUM` to a local Chromium executable if needed.
Update [browser test selectors](../tests/browser.mjs) alongside a redesign.
Check desktop and phone playback, a crowded touch, a goal, backward seeking and replay exit.

Run [the one-minute check](../tools/bench-match-view.mjs) with `node tools/bench-match-view.mjs` before and after replacing the cast.
Append `--software` for SwiftShader.
On build `91349da`, headless Chrome 159 at 1280 by 800 on an M4 Pro measured 60 FPS with Metal and 24.4 FPS with SwiftShader.
Both are local playback measurements with temporary figures.
