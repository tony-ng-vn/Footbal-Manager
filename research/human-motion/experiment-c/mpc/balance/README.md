# Predictive balance at 120 ms

**Keep the 120 ms baseline without the terminal penalty.** The same 18 of 64
pushes led to falls under every setting. No setting rescued a fall. All three
lost two completed steps and increased average ankle tracking error.

| Weight | Falls / 64 | Completed / 64 | Mean 3D ankle RMSE | Paired settling change | Median plan |
|---|---:|---:|---:|---:|---:|
| 0 | 18 | 17 | 13.61 cm | reference | 7.87 ms |
| 0.1 | 18 | 15 | 13.74 cm | +0.7 ms | 7.80 ms |
| 1 | 18 | 15 | 13.89 cm | −2.3 ms | 7.94 ms |
| 10 | 18 | 15 | 13.97 cm | +28.8 ms | 7.88 ms |

The table covers all pushes, with settling measured on the same 46 stable
pairs. On the 48 familiar pushes every configuration fell 10 times. On
the 16 new pushes every configuration fell eight times, always when pushed
along the step. Fresh mean error rose from 12.44 cm to 12.55, 12.70 and
12.74 cm respectively. All four settings completed four fresh steps and
two of the four clean steps.

The lost completions were both leftward 83_55 steps. For case 3 the ankle
miss at 450 ms went from 11.89 cm to 12.80, 13.36 and 13.93 cm. For case
12 it went from 11.70 cm to 13.27, 14.29 and 14.62 cm. Both remained stable
but crossed the 12 cm completion cutoff.

### Follow-up for the local orchestrator

A post-run check of 50 Hz frames found the first pelvis crossing below 65 cm
between 1.62 and 2.54 s after cue across all 72 falls. The predictive correction
window ended at 0.50 s. Loss of balance may have begun earlier. This observation
does not identify the cause. Next, test the duration of feedback while keeping
the horizon fixed, with fresh paired pushes and separate reporting of motion
accuracy and planning time. The current controller can only attempt one step.
Do not promote any tested penalty to gameplay.

The Linux CPU run on e425460 took 177.17 s for 1,512 simulated seconds,
including per-trial frame writes and excluding rendering. Peak RSS was
165.5 MiB. All 52 shared baseline results matched the prior physical metrics.
Eight fresh repeats matched exactly at 50 Hz. Checks passed for ankle requests,
motor limits, recorded geometry and pre-impact equality with clean trials at
matching friction. Experiment C coordination checked at
38e33b92d94c68ce96c3c90715a6892daf056bcf with no pending orders.

## Retrieve the cloud evidence

The [metrics](metrics.json) contain all 272 trial rows, including individual
planning times and the list of eight repeated trial IDs. The
[replay](replay.mp4) shows the same rightward 83_66 step at normal speed in
four panels. The chapters show a clean step, a familiar 23 N·s push and a new
18 N·s push. Gold marks the requested ankle position.

Use these commands from a local checkout to read the report without checking
out another branch or installing simulation dependencies.

```bash
git fetch origin research/experiment-c-physical-imitation
dest=$(mktemp -d)
mpc=research/human-motion/experiment-c/mpc
git archive FETCH_HEAD "$mpc/balance" "$mpc/horizons/report.py" | tar -x -C "$dest"
python3 "$dest/$mpc/horizons/report.py" "$dest/$mpc/balance/metrics.json"
echo "$dest/$mpc/balance"
```

## What changed

The [horizon study](../horizons/README.md) found that longer predictions
reduced tracking error while increasing falls. Here the horizon stays at
120 ms with the same 1% sampling noise, three spline knots, 12 candidates,
20 ms planning interval and 500 ms correction window. Each candidate
forecasts the existing balance feedback plus its own torque corrections.
No future disturbances are disclosed to the controller.

At the last predicted state, estimate the lateral capture point as
`COM_y + velocity_y * sqrt(COM_z / gravity)` using the whole body's centre
of mass and velocity. Compare it with the span from the leftmost to the
rightmost active sole contact on the ground. Inside that interval the error
is zero. Outside, use the distance to the nearest boundary. With neither
foot touching, assign 25 cm of error as a provisional flight penalty.
This is a one-dimensional inverted-pendulum approximation. It ignores
fore-aft stability, friction limits, contact force distribution and any
later change of support.

The [MJPC bridge](../bridge.cc) adds one terminal residual equal to
`sqrt(61 * weight) * error / 0.08 m`. MJPC averages the quadratic cost
over 61 states, so this compensates for evaluating the extra term only at
the endpoint. Weight zero keeps the original nine residuals. The other
settings use weights 0.1, 1 and 10. The weight changes the planner's
ranking of torque proposals. The simulator still integrates the same
27 motors, contacts and joint constraints.

## Paired protocol

Each setting sees two CMU clips, both directions and 17 starts per
clip and direction. Trial IDs are clip / direction / case. The direction
is positive for left. Case 0 is clean. Cases 1–12 are all 48 pushes
from the horizon study. The fresh set has 16 pushes. Cases 13–14 use
18 N·s at 124 ms with grip .85 and 15–16 use 14 N·s at 262 ms with grip
.45. Odd cases push along the step and even cases push against it.
Delays are relative to the cue. All cases use the same physical body.
Mirrored starts and repeated motions are correlated.

Require fewer falls, no increase in mean 3D ankle RMSE over the first
450 ms and no fewer [completed steps](../../README.md). Check fresh
outcomes separately. Completion requires a qualifying flight, landing,
ankle error at most 12 cm at 450 ms and a stable finish. A stable trial
can still miss its target. The paired report counts fall rescues and new
falls separately from gains and losses of completions. Settling differences
include only pairs that both stabilized. Negative values favor the candidate.
Planning latency is measured during synchronous offline runs.

## Reproduce

Use the [lab prerequisites](../README.md) and rebuild the native library
to pick up the changed task and interface. From the repository root run

```bash
source cloud/env.sh  # Codex Cloud only
./research/setup.sh
node research/mocap/inspect.mjs --export
C=research/human-motion/experiment-c
P=research/.venv/bin/python
bash "$C/mpc/build.sh"
$P "$C/horizons.py" --balance
$P "$C/check.py" --balance
python3 "$C/mpc/horizons/report.py" artifacts/experiment-c/balance/metrics.json
MUJOCO_GL=egl $P "$C/replay.py" --balance
```

The 50 Hz raw frames are regenerated in ignored
`artifacts/experiment-c/balance/clip_direction_case_weight.json`.
Each frame separates requested motion, motor commands and simulated pose.
The runner checks the previous 52 baseline measurements exactly except
timing. Different builds may produce small numerical differences that
trigger this check. The replay requires EGL and FFmpeg on Linux.
