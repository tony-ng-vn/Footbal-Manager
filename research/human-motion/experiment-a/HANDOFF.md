# Experiment A · local orchestration handoff

Branch `research/human-motion-a`, [draft PR 109](https://github.com/tony-ng-vn/Footbal-Manager/pull/109).
Original fit c2bbe16. Research only. No production changes or shared motion assets.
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
Choose a fit, pause and seek frame 13 (12.483 s) for the reported problem.
Load the original recording locally for reference. The repository carries
the manual observations and synthetic renders only. The original MOV and
reference composites stay outside Git.

![Opening fit and three attempts at sample 13](poses.jpg)

Top row shows original and attempt 1. Bottom row shows attempts 2 and 3.
The near supporting leg was too folded and the far knee too high.
The front replay around 8.7–8.9 s and side replay around 12.48 s suggest
a right touch. This anatomical assignment remains an inference.
The earlier score omitted knees and could miss this problem.

## Three runs

All values below are mean distances in 454 × 245 image pixels after
pelvis registration. Four timestamps (indices 0, 3, 6, 9) were excluded
from the optimizer. We reviewed and selected on this clip, so these are
development checks only. Overlapping or unclear knees have null marks.
The 12.48 s observation is compared to the nearest 120 Hz sample.

| Fit | Both knees at 12.48 | Knees across clip | Knees on excluded frames | Head and ankles | Ball |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original | 12.85 | 13.78 | 14.85 | 12.21 | 20.16 |
| 1 · Wide bounds | 3.95 | 11.04 | 11.79 | 9.95 | 21.38 |
| 2 · Restricted | 6.32 | 11.52 | 12.62 | 10.14 | 21.36 |
| 3 · Knee priority | 3.51 | 10.45 | 11.22 | 10.45 | 22.53 |

1. The first solver reached the allowed hip twist and lateral sway limits.
2. Tightening both ranges and increasing the regularization penalty reduced
   that dependence but lost some knee alignment.
3. Doubling knee residuals under those ranges gave the lowest knee errors.
   This is the exported choice for the leg question. The starting stance
   width adjustment, swing lift and knee splay reach their bounds. Inspect
   the original alongside it. Ball error increases by 2.37 px across the
   clip despite a better match around the flagged touch. The 4 cm offset
   still causes a late hit. Balance and true depth remain unverified.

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
