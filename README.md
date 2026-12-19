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
