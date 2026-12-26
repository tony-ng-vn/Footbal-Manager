# MJPC prediction horizon study

**Keep 120 ms for now.** All longer horizons improved average ankle tracking
and completed all four clean steps, up from two. All three also increased
falls on both familiar and fresh pushes. None met the joint decision rule.

| Horizon | Falls / 48 | Completed / 48 | 3D ankle RMSE | Paired settling change | Median plan | Plans over 20 ms |
|---|---:|---:|---:|---:|---:|---:|
| 120 ms | 10 | 13 | 14.00 cm | reference | 7.76 ms | 20 / 1200 |
| 200 ms | 15 | 12 | 13.30 cm | −17.6 ms | 12.65 ms | 98 / 1200 |
| 320 ms | 16 | 13 | 13.12 cm | −34.5 ms | 19.05 ms | 530 / 1200 |
| 480 ms | 14 | 17 | 13.09 cm | −43.9 ms | 25.83 ms | 970 / 1200 |

The table covers all pushes. Settling differences exclude failures on either
side of each pair (33, 32 and 32 common stable trials respectively). The
480 ms planner rescued two baseline falls but introduced six. Mean peak tilt
rose from 27.35° to 34.69° including falls. All observed falls occurred
when the impulse was along the step. The replay shows rightward 83_66 clean,
then a 23 N·s rescue and a 16 N·s regression at 480 ms.

| Horizon | Familiar falls / 32 | Familiar completed / 32 | Fresh falls / 16 | Fresh completed / 16 | Fresh ankle RMSE |
|---|---:|---:|---:|---:|---:|
| 120 ms | 4 | 7 | 6 | 6 | 12.79 cm |
| 200 ms | 8 | 7 | 7 | 5 | 12.29 cm |
| 320 ms | 8 | 8 | 8 | 5 | 12.09 cm |
| 480 ms | 6 | 12 | 8 | 5 | 12.07 cm |

The 480 ms completion gain was confined to familiar cases. Longer prediction
alone did not resolve balance. A next test could keep 120 ms and add a
terminal balance cost based on projected centre of mass relative to support.
Use fresh onsets and compare against both existing ankle error and falls.
This hypothesis remains untested. No gameplay integration or training.

Linux CPU run on top of b910c3b. 208 trials plus eight exact repeats took
187.89 s for 1166.4 simulated seconds, including individual frame file writes
and excluding rendering. Peak process RSS was 167 MiB. All previous 120 ms
physical metrics matched for the shared cases. All three recording checks
passed (original, scale study, horizon study). Experiment C coordination
checked at 38e33b92d94c68ce96c3c90715a6892daf056bcf with no pending orders.

## Local agent handoff

Read the [trial metrics](metrics.json), [paired report](report.py) and
[side-by-side replay](replay.mp4) without building the simulator. To extract
the evidence in a separate directory from a checkout with this repository as
origin, run the following. This preserves the current branch.

```bash
git fetch origin research/experiment-c-physical-imitation
dest=$(mktemp -d)
folder=research/human-motion/experiment-c/mpc/horizons
git archive FETCH_HEAD "$folder" | tar -x -C "$dest"
python3 "$dest/$folder/report.py"
echo "$dest/$folder"
```

## Protocol

Compare the [same controller](../README.md) at 120, 200, 320 and 480 ms.
Fix exploration at 1% because it had the fewest falls in the previous study.
The planner uses three threads, 12 candidate trajectories and three spline
knots. It still replans every 20 ms and applies corrections only during the
first 500 ms. The prediction window changes the spacing of the three knots
and the number of 2 ms steps per candidate. This holds sample count constant
and allows CPU time to rise. Beyond 500 ms the prediction continues with the
hand controller alone. Every run gets the same future reference and has to
react to an unannounced impulse.

Each horizon has four clean starts, 32 familiar disturbances and 16 fresh
disturbances. IDs encode clip / direction / case. Positive direction is left.
Both sides are derived from each of two recordings. Those cases share a body
and are correlated. Published cases 0–8 follow the [scale study](../README.md).
New cases 9–10 use ±16 N·s at 154 ms on grip .85 and 11–12 use ±20 N·s at
296 ms on grip .55. Odd cases push along the step, even against. Only
`horizon_ms` varies within a pair. Each row includes all 25 planning times.

Prefer greater stability or faster mean settling on pairs where both runs
settle. Require no increase in falls or mean 3D ankle RMSE and no decrease
in completed steps. Inspect the fresh set separately. Stability includes the
full final half-second. [Completion](../../README.md) additionally requires
a lead flight and ankle position within 12 cm at 450 ms. A negative
`settle_delta_ms` favors the longer horizon. `common` counts pairs included
in that difference. Gains and losses count changed completions against
120 ms. Late plans took more than 20 ms. The offline solver waited for each
plan so missed deadlines do not affect the recorded movements.

## Reproduce the physics

Use the [previous setup](../README.md) from the repository root including
the viewer dependencies and Python lab. Rebuild the native bridge because
the forecast length and buffer sizes now vary per trial.

```bash
source cloud/env.sh  # Codex Cloud only
./research/setup.sh
node research/mocap/inspect.mjs --export
C=research/human-motion/experiment-c
P=research/.venv/bin/python
bash "$C/mpc/build.sh"
$P "$C/horizons.py"
$P "$C/check.py" --horizons
python3 "$C/mpc/horizons/report.py" artifacts/experiment-c/horizons/metrics.json
MUJOCO_GL=egl $P "$C/replay.py" --horizons
```

Full 50 Hz recordings stay under ignored `artifacts/experiment-c/horizons/`.
Files use clip_direction_case_horizon.json. The runner checks the 36 familiar
and clean 120 ms rows against the previous measurement, excluding timing.
It checks equal ankle targets between horizons, pre-impact equality with
clean trials at matching friction, and exact frame repeats of case 9 on
the right for both clips at all four horizons. Physical equality checks
are strict and may flag platform-dependent floating-point differences.
