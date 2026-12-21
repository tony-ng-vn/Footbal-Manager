# Experiment C follow-up · MuJoCo MPC on our player

**Decision for the local orchestrator — keep the conventional baseline.** The
upstream planner runs on our player. The smallest exploration scale gained one
completion and kept the same four falls. The gain crossed the 12 cm cutoff by
only 1.1 mm. Larger scales improved average tracking while increasing falls.
This is a controller study on familiar cases, with no gameplay change.

See the [prediction horizon comparison](horizons/README.md) for the next study on this same body.
See the [predictive balance study](balance/README.md) for a fixed 120 ms test with a terminal support penalty.
See the [correction windows and trailing-foot search](windows/README.md) for the recovery follow-up.

## Read the cloud results without a build

From another checkout fetch the research branch. This leaves the working tree alone.

```bash
git fetch origin research/experiment-c-physical-imitation
handoff=$(mktemp -d)
git archive FETCH_HEAD research/human-motion/experiment-c/mpc | tar -x -C "$handoff"
cd "$handoff/research/human-motion/experiment-c/mpc"
python3 report.py
```

Alternatively use the [trial data](metrics.json), [comparison movie](comparison.mp4)
and [report](report.py) directly. Run `python3 report.py` in this directory for
the summary using only the standard library. The movie compares hand, CMU blend
and MJPC on rightward 83_66 at normal speed. Each 16.2 s chapter shows clean,
10 and 23 N·s along the step. Chapters use 1%, 2.5% and 5% sampling noise.
Gold marks the reference ankle. The 5% planner survives the stronger push here
but falls on the smaller one. Check the complete matrix before generalizing.

| Controller | Clean completed / 4 | Pushed completed / 32 | Falls / 32 | Gains / losses vs hand | Mean 3D ankle RMSE cm | Plan median / p95 ms |
|---|---:|---:|---:|---:|---:|---:|
| Hand | 0 | 6 | 4 | — | 15.58 | — |
| CMU timing blend | 2 | 5 | 4 | 1 / 2 | 13.83 | — |
| mpc10 (1%) | 2 | 7 | 4 | 1 / 0 | 14.60 | 7.42 / 16.46 |
| mpc25 (2.5%) | 4 | 7 | 7 | 4 / 3 | 13.01 | 7.38 / 17.34 |
| mpc50 (5%) | 3 | 7 | 9 | 6 / 5 | 11.59 | 7.53 / 16.40 |

All fall counts and means in the table use pushed cases. All other pushed
trials settled. Completion also requires a qualifying lead flight and the ankle
within 12 cm at 450 ms. In `83_55/1/3` hand missed by 14.97 cm, mpc10 by
11.89 cm and blend by 11.53 cm. At 1% all four 23 N·s along-step pushes still
caused falls. No 1% step completed on low grip. The 5% planner rescued one of
these strong pushes but also fell in six cases that hand survived. One
hypothesis is that a 120 ms horizon overlooks loss of support after landing.
Test a longer horizon at a fixed CPU budget on fresh cases before changing the
controller or the physics engine. Do not infer 22-player or Mac performance.

## What ran

[Experiment C](../README.md) defines the body, physics, reference crops, cue,
scoring and metrics. We reused its planned hand step with the same unannounced
shoulder impulse and original feedback at 500 Hz. The previous blend remains
a separate comparator. The [upstream sampling planner](https://github.com/google-deepmind/mujoco_mpc/tree/ff572a21e7c2bf9fda62e1862a758da7e9a8719b/mjpc/planners/sampling)
optimizes **additive torque** around the hand controller. Our task replaces the
stock humanoid tracking task, which assumes another rig and fixed clips. No
weights, training, reset to a reference pose or privileged push schedule.

* Every 20 ms for the first 500 ms, forecast 12 candidate three-knot splines
  over 60 physics steps on three workers. Apply the chosen spline between plans,
  clipping final commands to the original limits. The original feedback finishes
  the five-second observation. Each scale is the Gaussian standard deviation
  as a fraction of each motor's half range, not a hard torque cap.
* The planner receives current state and the future normalized ankle path.
  Quadratic residuals cover three ankle errors divided by .08 m, two horizontal
  chest-up components divided by .20, pelvis height deficit below .94 m divided
  by .05 m, and three pelvis velocities divided by 1.5 m/s. The reference
  specifies a single lead swing. No second step or full-body imitation.
* `bridge.cc` uses a private prediction model with the same XML, grip and
  priority plus a cost sensor. It forecasts the sampled Python hinge commands
  with live ankle levelling and fore-aft feedback. Keep those terms synchronized
  with recovery.py. MJPC callbacks are process-global during optimization.
  Use one trial at a time in a dedicated process. Keep the 2 ms step and 27
  unit-gear motors. The CMake build seeds upstream sampling per tick and candidate
  and clears solver warm starts between predictions for reproducibility.
* One standing check, 180 paired motion rows and 16 noisy or missing input rows
  give 197 records. Eight exact 50 Hz repeats brought total simulated time to
  1,107 s in 110.91 s wall time excluding final serialization and rendering.
  Peak process RSS was 696 MiB including JSON serialization. Among 800 plans per
  pushed configuration, 5, 14 and 13 calls respectively exceeded the 20 ms
  interval. No real-time deadline guarantee. Physical metrics reproduced for
  all 77 original rows. Timing varies. The three settings share the same cases
  and deterministic noise schedule. Treat those cases as development evidence.
* IDs are clip / direction / case / mode. Direction +1 means left, −1 right.
  Case 0 is clean. Odd/even pairs are along/against. Cases 1–2 use 10 N·s at
  92 ms, 3–4 use 10 at 236 ms, 5–6 use 23 at 92 ms and 7–8 repeat 1–2 with
  grip .30 instead of .85. The signed push field uses positive left.
  `plan_ms` contains each planner call, `policy_us` averages control over the
  entire trial and `max_delta_Nm` is peak absolute requested correction.
  Missing/noise cases use the degraded input for control and clean scoring.

## Rebuild and regenerate raw trajectories

From the repository root with Node 24 dependencies installed, uv, git, CMake
and a C++17 compiler. Verified on Linux CPU, MuJoCo 3.3.7 and Python 3.12.
The macOS library path is untested. FFmpeg and EGL are only needed for Linux
rendering. The build fetches pinned MJPC and Abseil sources into ignored
artifacts. No edits to their checkouts or changes to the Python environment
beyond the existing body lab setup.

```bash
source cloud/env.sh  # Codex Cloud only
./research/setup.sh
node research/mocap/inspect.mjs --export
C=research/human-motion/experiment-c
P=research/.venv/bin/python
bash "$C/mpc/build.sh"
$P "$C/run.py" --mpc
$P "$C/check.py" --mpc
$P "$C/mpc/report.py" artifacts/experiment-c/mpc/metrics.json
for mode in mpc10 mpc25 mpc50; do
  MUJOCO_GL=egl $P "$C/replay.py" --compare "$mode"
done
```

The branch carries every trial metric and the viewing copy. The 83 MiB
`artifacts/experiment-c/mpc/motion.json` with all 50 Hz frames and the two
CMU inputs are regenerated locally. Floating-point results may differ across
builds. Checks cover identical references, actuator bounds, replay geometry,
push causality, nonzero corrections, repeated recordings and missing inputs.

Coordination last checked at 38e33b92d94c68ce96c3c90715a6892daf056bcf.
No outstanding Experiment C orders. Follow-up to 53f71a7 on draft PR #110.
