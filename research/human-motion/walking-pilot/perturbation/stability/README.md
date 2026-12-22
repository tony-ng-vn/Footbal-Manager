# Numerical stability of the walking push trials

The smaller physics steps removed both known invalid outcomes on this sample.
Both trajectories still crossed the fall threshold, and their joint motion remained extreme.
No additional walk recovered.
The original walking, perturbation and stopping files, motor limits and gameplay are unchanged.

## Replay

Use the project Cloud environment from the repository root with assertions enabled.
The recorded runs used revision f56db29e41e7d2e93ba1e8ee148b4a4e4e6d5989, Python 3.12.14, MuJoCo 3.3.7, NumPy 2.3.5 and one CPU.

```bash
source cloud/env.sh
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 MKL_NUM_THREADS=1
audit=research/human-motion/walking-pilot/perturbation/stability
set -o pipefail
taskset -c 0 research/.venv/bin/python -B "$audit/study.py" | cmp - "$audit/results.json"
```

Use an allowed CPU index if CPU 0 is unavailable.
The script emits measurements on stdout and case timings on stderr.
Two independent Cloud processes produced identical measurement bytes.
The complete suites took 175.397 and 174.568 seconds respectively.
The script checks the frozen dependencies, matched integration states through the pre-push instant, applied lateral momentum and the original 2 ms replay measurements.
The results file includes a schema, raw per-trial outcomes and selected samples of the two suspect trajectories.
Use the original [push study](../README.md) for the walking criteria and the [archive](../results.json) for all original measurements.

## Audit at 2 ms

We replayed all 24 held-out pushes for each controller and four matched unpushed controls.
A solver warning, inconsistent clock, nonfinite integration state or negative pelvis height takes precedence over the height test on the same tick.
A pelvis displacement greater than 0.10 m per 2 ms is a separate warning.
The threshold scales with the physics step, equivalent to 50 m/s.
A warning flags a trajectory for review without changing the original score.
The archive includes a below-ground height in its minimum but excludes a solver reset tick.
The status column applies the validity check independently of that archive convention.

| Held-out outcome | Original | Adjusted |
|---|---:|---:|
| Walk recovered | 6/24 | 6/24 |
| Height below 0.65 m without an invalid tick | 18/24 | 16/24 |
| Numerically invalid | 0/24 | 2/24 |
| Other gate failure | 0/24 | 0/24 |
| Separate unpushed controls passed | 2/2 | 2/2 |

All nine displacement warnings occurred in the two invalid adjusted cases.
The right-lead run had two warnings and a negative height at 4.610 s.
The left-lead run had seven warnings and a solver acceleration warning with a clock reset at 3.906 s.
These counts include the invalid samples.
Neither had a valid measured fall before invalidity.
The largest single-tick displacement in the other 34 height crossings was 0.02327 m.
Their height readings pass this numerical screen, which cannot establish physical plausibility throughout each trajectory.

## What changed first

The trace records the first crossings of six thresholds chosen before the audit.
Times below are 500 Hz tick indices in the original trajectories.
Contact normal is the largest force at a single contact point.
Limit excess is the greatest hinge excursion outside its configured range.

| Event | Right lead, +15 N s | Left lead, -15 N s |
|---|---:|---:|
| Shoulder impulse | 1615 | 1720 |
| Absolute hinge speed above 20 rad/s | 1643 | 1741 |
| Absolute hinge acceleration above 5000 rad/s^2 | 1648 | 1740 |
| Joint limit exceeded by 0.05 rad | 1647 | 1744 |
| Penetration above 5 mm | 1656 | 1764 |
| Contact normal above 2000 N | 1813 | 1763 |
| Energy rise beyond motor work above 5 J in one step | 1862 | 1810 |
| First large pelvis movement | 2304 | 1945 |
| Invalid tick | 2305, negative height | 1953, acceleration warning and clock reset |

Neither unpushed counterpart crossed any of the six thresholds in its matched trace window.
For the right lead, the left ankle pitch speed reached -21.82 rad/s 56 ms after impact.
The maximum contact normal at that time was 721 N, penetration was 0.35 mm and joint limits had not been exceeded.
For the left lead, right ankle pitch acceleration reached -6797 rad/s^2 after 40 ms during a tick with no contacts.
The large forces later in the runs cannot explain these observations on timing alone.
Both trajectories had two clipped motors on the impulse tick.
The reported first crossings describe the six additional diagnostic markers.
They do not establish the root cause.

| Maximum before the first jump | Right lead, +15 N s | Left lead, -15 N s |
|---|---:|---:|
| Hinge speed in rad/s | 2317.62 | 487.28 |
| Hinge acceleration in rad/s^2 | 48774755 | 244960 |
| Penetration in mm | 75.36 | 39.49 |
| Limit excess in rad | 3.513 | 1.355 |
| Point contact normal in N | 3753511 | 18725 |
| Joint limit constraint in Nm | 86719 | 4233 |
| Generalized hinge constraint in Nm | 256393 | 4233 |
| Solver iterations | 14 | 10 |

The Newton solver used a 100-iteration limit, tolerance 1e-8, line-search limit 50 and default flags.
Neither case exhausted the iteration budget before the first jump.
At tick 2303 the right-lead mechanical energy was about 1.241 MJ against 13.16 kJ of accumulated signed actuator work.
At tick 1943 the left-lead values were 150.73 kJ and 4.27 kJ.
Mechanical energy combines kinetic and gravitational potential energy at the start of each step.
Signed work accumulates delivered joint torque times hinge displacement from the post-impulse state.
The per-step residual subtracts actuator work from the change in energy.
It also reflects passive, contact, constraint and integration effects.
Positions, velocities and energy are sampled before integration, while acceleration, forces and iterations refer to the interval starting at that sample.

## Fixed physics steps with 500 Hz control

Each matched group contains the same ten pushed cases and four unpushed controls.
The controller updates every 2 ms, holding torque constant for one, two or four physics steps.
The subset deliberately includes the two known failures, four other height crossings and four successful pushed walks.
It is a sensitivity check on selected cases.

| Physics step | Pushed passes | Height crossings | Invalid | Jump warnings | Controls passed |
|---|---:|---:|---:|---:|---:|
| 2 ms | 4/10 | 4 | 2 | 9 | 4/4 |
| 1 ms | 4/10 | 6 | 0 | 0 | 4/4 |
| 0.5 ms | 4/10 | 6 | 0 | 0 | 4/4 |

The right-lead case crossed 0.65 m at 4.130 s with 1 ms steps and 3.9375 s with 0.5 ms steps.
The left-lead case crossed at 4.380 s and 4.128 s respectively.
At 0.5 ms their peak hinge speeds were still 180.22 and 161.04 rad/s, with limit excesses of 1.311 and 0.885 rad.
Neither crossed the 5 J energy residual threshold at 0.5 ms.
This fixed per-step energy threshold is easier to satisfy with a shorter step.
The changing fall times and large joint excursions warrant further investigation before choosing a gameplay timestep.

All four unpushed controls completed four qualifying steps between the reference tick at 2.460 s and the stop, with no unsupported samples.
Across 2, 1 and 0.5 ms respectively, progress in this interval was 1.45726, 1.45727 and 1.45727 m, with mean speed between 0.43630 and 0.43631 m/s.
The lowest sustained landing load changed from 631.71 to 615.59 to 615.16 N.
The largest integrated slip per foot changed from 8.51 to 8.56 to 8.57 mm.
These values refer to the scoring window for steps and progress, and the full trial for slip.

Each successful pushed trial at all three rates completed three loaded alternating forward steps after impact.
Progress to the scheduled stop was 1.073 to 1.128 m at 0.439 to 0.455 m/s.
Slip stayed below 19 mm per foot.
The final half-second minimum foot load exceeded 365 N and maximum pelvis speed stayed below 0.0055 m/s.

### Matched elapsed time

The timings below sum eight full 8.3 s trials per setting, four controls and four successful recoveries.
They include Python instrumentation and scoring.
Early terminations are excluded from this cost comparison.

| Physics step | First process | Independent repeat |
|---|---:|---:|
| 2 ms | 16.785 s | 16.079 s |
| 1 ms | 27.770 s | 26.716 s |
| 0.5 ms | 49.399 s | 49.483 s |

Mean wall time was 1.66 times the 2 ms baseline at 1 ms and 3.01 times the baseline at 0.5 ms.
These are single-body research timings and do not predict browser performance.
