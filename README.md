# Football Manager

A web-based Football Manager game built around three core pillars:

- **Smooth simulation engine:** Headless, deterministic match and season simulation with realistic defending, pressing, and balanced attributes.
- **Stylized 3D match viewer:** Clean, readable 3D pitch rendered in the browser so you can watch the match unfold in real time.
- **Simple controls and manager guidance:** One-click core screens, separate in-possession and out-of-possession shapes, tactical tradeoff previews, and clear post-match coaching feedback.

[Design roadmap](docs/ROADMAP.md) · [Agent handoffs](docs/HANDOFF.md) · [Cloud tools](cloud/README.md)

## Match Lab · Motion preview

Watch four scripted 24-second loops in a shared 3D viewer. They exercise playback and inspection while we design physics and human decisions. There is no simulated match, scoring or tactical AI yet.

In the prepared cloud environment, run from the repository root.

```bash
source /workspace/Footbal-Manager/cloud/env.sh
./cloud/maintain.sh
npm run dev
```

Elsewhere, use Node 24 or newer, `npm ci` and `npm run dev`. The viewer needs WebGL 2. Select 11v11, 1v1, 2v2 or 5v5. Space pauses or resumes, → steps one tick, R restarts, C switches cameras, and F3 opens the inspector. Drag the timeline to pause and seek. In Inspect, restart with a seed or track an individual player. The time display repeats each loop. The inspector shows cumulative ticks.

- `npm test` runs the headless checks. `npm run build` type-checks and bundles the viewer.
- `npm run test:browser` starts a temporary local Vite server, tests Chromium using SwiftShader and saves captures to `artifacts/`. Set `GAME_CHROMIUM` for a different local Chromium executable.
- In development, `window.__MATCH__` exposes `getState()`, `pause()`, `resume()`, `step(ticks)`, `restart(seed)` and `loadScenario(id)`. Scenario IDs are `full`, `duel`, `cover` and `small`. State is a detached snapshot at the last whole tick. The view interpolates between ticks.

## Ball Physics Lab

Open **Ball Lab →** from Match Lab or visit `/ball.html` on the same Vite server. Pick a swing, drag the contact point or change the sliders, then press **Kick**. Changing a setting previews a new shot. Try moving the point outside the ball to miss, or use **Bending** and **Overhead** to see sideways drift. Presets keep the selected surface and crosswind.

Space plays or pauses, ← and → step, R resets and C cycles cameras. Drag the timeline to seek or choose 0.25× for slow motion. The dashed forecast and bounce rings show the recorded path ahead. Range is horizontal displacement from the start. Height is clearance under the ball.

### Cloud handoff

From the prepared repo run `source cloud/env.sh`, then `npm run dev`. Verify with `npm test`, `npm run build` and `npm run test:browser`. Keep tests focused on physical behavior, reproducible replay and one browser path that checks the rendered trail. Avoid fixing provisional tuning values in assertions.

- `src/physics/shot.ts` records a stationary 0.43 kg ball struck at (−30, 0) m. Tick zero captures impact. Recording ends at rest, the first sample reaching a pitch edge, or 20 seconds. Replay samples the recording at 120 Hz. In development, `window.__BALL__` exposes `getState()` (a detached snapshot), `pause()`, `resume()`, `step(ticks)` and `seek(tick)`.
- The lab uses a moving point with effective striking mass. Offsets are transverse to the swing. Right and up are positive in the contact map. A radial offset of 11 cm or more misses. Positive azimuth and crosswind point toward the near touchline. Launch speed and spin follow from contact impulses.
- Drag, spin lift, friction, rebound and rolling coefficients are provisional. Wind acts during flight. Bounce rings mark the first sample after each rebound. The viewer enlarges the ball for visibility. Posts and nets are visual only. This rig runs separately from scripted Match Lab playback. Full-body biomechanics remain a separate design discussion.

## Body and learning research

See the [headless balance experiment](research/README.md) for setup, training data and compute costs. It runs separately from the viewer and Ball Lab.
