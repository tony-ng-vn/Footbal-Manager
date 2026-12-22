# Does missing foot support explain the ankle spikes?

Reject the previous-load rule for the walking controller.
It changed both problem trajectories after their earliest ankle spikes, without recovering either walk.
The comparisons use two selected failures, two successful pushes, two other falls and two unpushed walks.
They do not estimate general recovery rates.

## Replay

Run from the repository root in the configured Cloud environment with assertions enabled.
These runs used f56db29e41e7d2e93ba1e8ee148b4a4e4e6d5989, Python 3.12.14, MuJoCo 3.3.7, NumPy 2.3.5 and one CPU.
Use an allowed CPU number if CPU 0 is unavailable.

```bash
source cloud/env.sh
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 MKL_NUM_THREADS=1
load=research/human-motion/walking-pilot/perturbation/load-audit
set -o pipefail
taskset -c 0 research/.venv/bin/python -B "$load/audit.py" | cmp - "$load/results.json"
taskset -c 0 research/.venv/bin/python -B "$load/paired.py" | cmp - "$load/paired.json"
taskset -c 0 research/.venv/bin/python -B "$load/sign.py" | cmp - "$load/sign.json"
```

The JSON files include field definitions and per-case measurements.
The scripts depend on the preserved [walking pilot](../../pilot.py), [placement experiment](../push.py) and [stability audit](../stability/README.md).
They inspect the suspended Python generator to recover its actual pre-clipping request.
Changing the implementation or running Python without assertions would undermine these comparisons.

## One intervention

The baseline uses the earlier adjusted lateral placement controller in both suspect cases and all controls.
If a foot carried less than 1 N on the last completed step, the experimental rule cancels that foot's planned support compensation for all hinge commands before applying the original torque limits.
Tick zero retains the original commands.
No load is reassigned to the other foot.
The controller gets no impact metadata or future contact measurements.
Physics and control both run at 500 Hz.

The trace compares the planned reaction with the measured ground reaction at the same tick.
Forces are summed over sole contacts.
Actual ankle pitch and roll reactions project only the sole's normal and friction constraint forces back to joint space.
Joint-limit forces are excluded.
The controller can use only the preceding tick's measured load.

## First ankle spikes in the unchanged baseline

| Measurement | Right lead, +15 N s | Left lead, -15 N s |
|---|---:|---:|
| Push tick | 1615 | 1720 |
| Sampled ankle | Left | Right |
| Spike tick | 1643 | 1740 |
| Planned vertical reaction in N | -290.457 | 55.636 |
| Last solved load in N | 817.635 | 774.296 |
| Current solved load in N | 721.481 | 0 |
| Virtual pitch reaction in Nm | 192.412 | 214.624 |
| Solved pitch reaction in Nm | 82.293 | 0 |
| Requested pitch torque in Nm | -167.624 | -204.943 |
| Delivered pitch torque in Nm | -120 | -120 |

With the right lead, the left foot still carried substantial load at the spike.
With the left lead, right ankle pitch torque was already saturated on tick 1739 while that foot carried 774.296 N.
The right foot first lost support on tick 1740.
The rule could respond to this loss only at tick 1741, when the foot regained contact.
Both problem runs showed large roll reaction errors and torque clipping at impact.
The two successful +5 N s controls also exceeded 10 Nm of reaction mismatch at impact and clipped roll torque.
The two quiet controls showed no such mismatch in the comparison windows.

## Always active and matched starts

The main audit compared eight pairs.
Each pushed run matched its own policy's quiet state byte for byte until the impact.
Both unpushed leads passed with four qualifying steps in the scoring window and zero clipping.
Maximum slip rose from 8.51 to 9.04 mm per foot.
The rule first changed motor commands at tick 797 and state at 798, before either disturbance.
The two arms therefore entered the impacts in different states.

The second comparison uses the same eight pairs and the same rule.
It starts the comparison from an ongoing walk by enabling the rule at the start of swing three, tick 1520, for every case including unpushed walks.
All six pushed pairs had identical integration states through the instant before impact.
Both baseline ankle markers reproduced exactly in the intervention arm.

| Matched comparison | Right lead, +15 N s | Left lead, -15 N s |
|---|---:|---:|
| Unchanged marker | -21.82385 rad/s pitch speed | -6797.12948 rad/s^2 pitch acceleration |
| First motor difference | Tick 1646 | Tick 1741 |
| Largest change at that tick | Left hip roll, 104.06 to -67.04 Nm | Right hip roll, 173.42 to -140.66 Nm |
| First state difference | Tick 1647 | Tick 1742 |
| Baseline invalidity | Negative height | Solver reset |
| Intervention outcome | Height crossing at 4.044 s | Height crossing at 4.236 s |

Both comparisons preserved two of six push passes, with no gains or losses, and two quiet passes per arm.
The rule removed both invalid outcomes and all nine displacement warnings in these trials.
Neither suspect case completed a qualifying forward step after impact.
In the matched comparison the -5 N s left-lead fall became a balanced stop after three loaded steps and 1.0731 m of progress.
It still exceeded 20 ms without support, so it remained a failure.

The proposed rule needed to act before both spikes and reduce each marker without harming controls or introducing instability.
It failed that condition, so the conditional fresh mirrored evaluation did not run.
The original [walking and support criteria](../README.md) and invalid-before-fall checks were retained.
The two 16-run comparisons reproduced byte for byte in independent processes.
Elapsed times were 24.639 and 24.681 seconds for the always-active comparison and 27.716 and 26.258 seconds for the matched comparison.

## Force sign and application point

The sign check repeated the same eight ungated walks without changing their commands.
The [controller](../../pilot.py) uses the [MuJoCo point Jacobian](https://mujoco.readthedocs.io/en/3.3.7/APIreference/APIfunctions.html#mj-jac) at each foot body origin, coincident with both ankle hinge origins in the [model](../../../../body/player.xml).
The linear and angular components use world-aligned axes, with positive z upward.
The reference points are the ankles, so the force and moment components must be compared at consistent points.
The virtual reaction is the force and moment the controller expects the ground to exert on the body.
It enters the inverse dynamics calculation and is never applied externally.

The pre-compensation demand D equals mass matrix times desired acceleration plus bias minus passive forces.
The controller solves for a wrench R using the first six generalized components of D and the weighted foot Jacobian B.
The observer checks these identities.

```text
B = w * J_left + (1 - w) * J_right
(B.T @ R)[:6] = D[:6]
Fz_left + Fz_right = w * Rz + (1 - w) * Rz = D[2]
```

The [sign measurements](sign.json) cover 24,956 retained ticks.
The maximum absolute difference between summed virtual vertical force and the independently recomputed free-root vertical demand was 4.66e-10 N.
The maximum scaled discrepancy across the root, split and vertical checks was 4.37e-16.
Both shares stayed in [0, 1] to a tolerance of 1e-12.
A net request below -0.000001 N asks the floor to pull downward, which this unilateral contact cannot supply.
The negative value comes from the net demand, with no negative share required.
The actual nonnegative sole loads are measured separately after the solver runs.

| Baseline case | First negative tick | Negative ticks in first 100 ms | Negative ticks in whole retained run |
|---|---:|---:|---:|
| Quiet, left lead | None | No push | 0/4150 |
| Quiet, right lead | None | No push | 0/4150 |
| Right lead, +15 N s, invalid height | 1640 | 10/50 | 273/2305 |
| Right lead, +5 N s, recovered | None | 0/50 | 0/4150 |
| Right lead, -15 N s, fall | 1849 | 0/50 | 69/1996 |
| Left lead, -15 N s, solver reset | 1743 | 11/50 | 136/1953 |
| Left lead, +5 N s, recovered | None | 0/50 | 0/4150 |
| Left lead, -5 N s, fall | 1732 | 4/50 | 188/2102 |

At tick 1640 the left share was one and the right share zero.
The requested sum was -9.326 N while the left sole carried 1247.993 N.
At tick 1643 the sum reached -290.457 N.
In the other case the right share was one at tick 1740 and the sum was still positive at 55.636 N.
It first became negative at tick 1743, requesting -63.666 N while the right sole carried 185.267 N.
The request therefore became negative 6 ms before one spike and 6 ms after the other.
The timing rules out negative vertical demand as a common trigger for both spikes.
The sign check was observational and did not test changing the requested reaction.

The counts exclude invalid ticks but include earlier warning ticks.
The JSON separates the period from the first displacement warning onward.
Extreme late requests in diverging trajectories are unreliable as physical force estimates.
The observer reproduced all eight baseline rows and produced identical output in two processes taking 18.924 and 19.107 seconds.
