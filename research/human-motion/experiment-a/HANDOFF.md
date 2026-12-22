# Experiment A · local orchestration handoff

Branch `research/human-motion-a`, [draft PR 109](https://github.com/tony-ng-vn/Footbal-Manager/pull/109).
Supersedes the incorrect right-foot mapping in c2bbe16 and b608eee. Research only. No production changes or shared motion assets.
Fetch and inspect from a local checkout without changing its working branch.

```bash
git fetch origin refs/heads/research/human-motion-a
git rev-parse FETCH_HEAD
git show FETCH_HEAD:research/human-motion/experiment-a/HANDOFF.md
git worktree add --detach ../football-experiment-a FETCH_HEAD
cd ../football-experiment-a
npm ci
node research/human-motion/experiment-a/evaluate.mjs
npm run dev -- --port 5176
```

Use Node 24. See [README](README.md) for the viewer and conventions.
Choose a fit, pause and seek frame 13 (12.483 s) just before impact. Choose Behind player to inspect the cut.
Load the original recording locally for reference. The repository carries
the manual observations and synthetic renders only. The original MOV and
reference composites stay outside Git.

![Replay and rear views before, during and after the cut](poses.jpg)

Left column shows the replay angle. Right column shows initial travel
from behind, with cyan on the left ankle and orange on the right.
The white ring marks the simulated ball through occlusion.
The right foot supports, then the left pushes across to the right.
Earlier work confused overlap in the image with anatomical identity.
Use the new motion.json and metrics.json together. Discard earlier side
annotations, fitted parameters, results and contact labels for comparisons.

## Three repeated fits after correcting the foot tracks

Mean errors in pixels on 454 × 245 images after pelvis registration.
Indices 0, 3, 6, 9 were excluded from optimization but reviewed in
development. The 12.48 observation uses the 12.4833 sample. Unfitted
means zero parameter changes with the corrected leg mapping.

| Fit | Knees at 12.48 | Knees across clip | Excluded knees | Head and ankles | Ball |
| --- | ---: | ---: | ---: | ---: | ---: |
| Unfitted | 13.65 | 13.09 | 12.52 | 12.77 | 5.38 |
| 1 · Wide bounds | 5.65 | 8.98 | 10.42 | 8.86 | 5.88 |
| 2 · Restricted | 6.77 | 9.23 | 10.77 | 8.95 | 5.70 |
| 3 · Knee priority | 6.12 | 8.99 | 10.63 | 9.10 | 5.85 |

Preserved attempt 3 as the export for continuity. Attempt 1 now scores
slightly better on knees. Attempt 3 saturates the width, twist, knee
turn and splay bounds. No fit establishes true 3D motion. The ball
observation error is higher than the unfitted baseline. All three cuts
have the same anatomical side and direction. See README for visual cues
and the updated sensitivity results.

## Reuse and verification

- `fits.json` stores the fitted changes to the original procedural stride.
  `study.mjs` exposes run({fit:fits.restricted}) and the other variants.
  `metrics.json` stores all attempts and checks. `motion.json` is attempt 3.
  Run evaluate.mjs to compare regenerated values with committed outputs.
- Optional refit from this directory with Python 3.11+ and SciPy 1.17.0
  in an isolated environment. Run `python3 fit.py`, then `node evaluate.mjs`.
  Numerical optimizers may differ across platforms. Inspect any diff before
  regenerating the exports with `node evaluate.mjs --write`.
- [SciPy least_squares](https://github.com/scipy/scipy/blob/v1.17.0/scipy/optimize/_lsq/least_squares.py)
  ([BSD](https://github.com/scipy/scipy/blob/v1.17.0/LICENSE.txt)) handles
  bounded robust fitting offline. The worker evaluates the actual JS rig
  over the entire sequence. Ball data never enter the loss.
  [Three.js CCDIKSolver](https://github.com/mrdoob/three.js/blob/dev/examples/jsm/animation/CCDIKSolver.js)
  handles chain targets. The existing two-link bend already solves this
  subproblem. [MuJoCo](https://github.com/google-deepmind/mujoco) is relevant
  for a separate dynamics check. No new engine is needed for this fit.
- Next decision for orchestration: compare the three experiments at common
  timestamps using the same manual knees and ankles. Check a second touch
  with frozen parameters and an independent camera calibration before
  transferring anything. Review the mismatch between improved leg alignment
  and worse ball separation.
