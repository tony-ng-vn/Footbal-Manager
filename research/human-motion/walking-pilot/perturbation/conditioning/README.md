# Did a straight knee trigger the ankle spikes?

The two selected failures show no early evidence for that explanation.
Both knees stayed more than 37 degrees from straight until the respective markers.
Task conditioning stayed close to the same-phase quiet and recovered walks.
The conditional damping test did not run.
No controller, model or scoring changes were made.

## Replay

Run from the repository root in the configured Cloud environment with Python assertions enabled.
The reference runs used revision f56db29e41e7d2e93ba1e8ee148b4a4e4e6d5989, Python 3.12.14, MuJoCo 3.3.7, NumPy 2.3.5 and one CPU.

```bash
source cloud/env.sh
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 MKL_NUM_THREADS=1
study=research/human-motion/walking-pilot/perturbation/conditioning
set -o pipefail
taskset -c 0 research/.venv/bin/python -B "$study/study.py" | cmp - "$study/results.json"
```

Use an allowed CPU index if CPU 0 is unavailable.
The [observer](study.py) reads the suspended [walker's](../../pilot.py) actual linear systems and MuJoCo's solved acceleration each tick.
It checks frozen file hashes and compares the eight ungated walks with the prior [load audit](../load-audit/results.json), including the outcome rows and contact traces.
The [measurements](results.json) retain the original loaded steps, progress, speed, slip, unsupported ticks, clipping, final balance and numerical validity fields.
The first run took 14.435 s and a second process produced identical bytes in 13.773 s.

## Test defined before the replay

The walker solves a square 33 by 33 system J for the generalized acceleration needed to track its movement targets.
It also solves the transpose of the first six columns of the 6 by 33 foot Jacobian B for an assumed ground reaction.
The observer uses NumPy singular value decomposition for J, that 6 by 6 system and the full B.
It reports the ratio of largest to smallest singular value as the condition number.
Linear coordinates use a 1 m reference and angular coordinates a 1 rad reference, leaving the numerical SI values unchanged.
These choices matter when comparing mixed linear and angular quantities.
Knee bend uses world-space hip, knee and ankle joint positions, with zero degrees at full extension.

A damping experiment required all of the following on the same tick before a marker.

- A knee is within 10 degrees of straight and its component in the weakest right singular vector has magnitude at least 0.3.
- The condition number of J is at least twice both matched controls at that tick.
- The component of requested acceleration along the weakest direction is at least half the total requested acceleration norm.

The observer computes that component as the absolute projection of the right-hand side onto the weakest left singular vector divided by the smallest singular value.
It checks the result against the requested acceleration projected onto the corresponding right singular vector.
These are diagnostic criteria for this comparison and are not universal stability limits.

## Evidence before the markers

The right-lead window contains ticks 1615 through 1642.
The left-lead window contains ticks 1720 through 1739.
Each tick lasts 2 ms.
The windows begin with the shoulder impulse and exclude the spike itself.
The same windows are used for the quiet and successful +5 N s comparisons.

| Measurement | Right lead, +15 N s | Left lead, -15 N s |
|---|---:|---:|
| Minimum bend, left and right in degrees | 37.81, 42.98 | 40.84, 38.15 |
| Smallest and largest J singular values across window | 0.07100, 2.85494 | 0.07183, 2.86842 |
| Peak condition of J | 40.213 | 39.908 |
| Largest same-tick ratio to the larger control | 1.0163 | 1.0000 |
| Peak condition of root reaction solve | 2.251 | 2.249 |
| Peak condition of full B | 2.428 | 2.433 |
| Peak weak-direction share of requested acceleration | 54.73% | 40.45% |

The peak weak-direction share alone would be misleading.
The left-lead successful walk also exceeded 50%.
The first case had a large projection while conditioning improved.
No pre-marker tick satisfied all three criteria.

## Requested and achieved motion

The solve residual is the norm of J times acceleration minus the task right-hand side, using the same Jacobian rate correction for both comparisons.
The requested acceleration satisfied this linear system within 5.54e-13 in both suspect windows.
Replacing it with MuJoCo's solved acceleration for the same interval gives a much larger residual.
The mixed norms below use the stated length and angle references.

| Lead and push in N s | Peak condition of J | Peak requested acceleration norm | Peak achieved residual | Ankle roll request / delivered at impact in Nm |
|---|---:|---:|---:|---:|
| Right, quiet | 40.21 | 38.66 | 8.30 | 6.70 / 6.70 |
| Right, +5 recovered | 40.21 | 527.33 | 681.43 | -131.31 / -55 |
| Right, -15 fall | 40.21 | 840.17 | 1033.98 | 419.66 / 55 |
| Right, +15 invalid height | 40.21 | 2501.25 | 2957.12 | -407.85 / -55 |
| Left, quiet | 40.87 | 28.34 | 8.00 | 8.53 / 8.53 |
| Left, +5 recovered | 38.85 | 1673.72 | 1547.17 | -125.81 / -55 |
| Left, -5 fall | 38.70 | 3106.25 | 7188.25 | 143.02 / 55 |
| Left, -15 solver reset | 39.91 | 2678.89 | 3674.75 | 412.50 / 55 |

Quiet values use the same reference tick as the push.
The ankle is on the opposite leg from the lead foot.
Both recoveries clipped ankle roll immediately, so clipping alone does not distinguish the failures.
In the two suspect windows the knee first clipped at ticks 1636 and 1734, and ankle pitch at 1637 and 1738.

### Last tick before each spike

| Tick and joint | Requested rad/s^2 | Solved rad/s^2 | Requested Nm | Delivered Nm |
|---|---:|---:|---:|---:|
| 1642 left knee | -919.17 | 540.38 | -312.20 | -180 |
| 1642 left ankle pitch | 1592.56 | -2345.00 | -198.91 | -120 |
| 1739 right knee | -569.15 | 694.77 | -374.11 | -180 |
| 1739 right ankle pitch | 950.52 | -2115.48 | -176.20 | -120 |

At the marker ticks themselves the opposite ankle pitch signs persisted.
Requested and solved accelerations were 2045.07 and -2369.28 rad/s^2 at tick 1643, then 1270.06 and -6797.13 rad/s^2 at tick 1740 in the other run.
These discrepancies show that satisfying the acceleration equations did not guarantee physically achievable motion.
They do not isolate a unique cause.

## Later conditioning

The first condition numbers of at least 1000 appeared at ticks 1781 and 1800, respectively 276 and 120 ms after the spikes.
Peak values before the first large pelvis displacement were approximately 1,176,940 and 56,416.
Both other falls also exceeded 1000 later in the run.
Neither quiet walk nor either recovery did so.
Late sensitivity may contribute to further divergence, but the timing does not support a nearly straight knee as the trigger for the initial ankle spikes.
These are selected deterministic cases, and the audit did not test damping as a remedy for later instability.
