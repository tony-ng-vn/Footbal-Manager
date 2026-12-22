# Could the ground provide the requested pitch moment?

At both first ankle reversals the answer depends on which load is held fixed.
The controller's requested vertical load was too small even with any horizontal force allowed by friction.
The actual solved vertical load was much larger and could support the requested pitch with a different horizontal force.
The actual force and contact point together produced less pitch than requested.

## Geometry at the first reversal

Both samples precede ankle pitch motor clipping by 4 ms.
The [original budget](../README.md) defines a reversal as opposite signs with both acceleration magnitudes above 100 rad/s^2.
Each foot had a single active ground contact in these samples.
World axes are forward, left and up.
The reference point is the ankle hinge origin and the signed pitch axis rotates with the body.
The [measurements](results.json) record both in world coordinates along with the contact positions, forces and projected moments.

| Measurement | Left ankle, tick 1635 | Right ankle, tick 1736 |
|---|---:|---:|
| Push and lead | +15 N s, right | -15 N s, left |
| Ankle height in mm | 94.02 | 98.52 |
| Requested force xyz in N | -34.98, -355.04, 474.93 | 76.46, 331.99, 405.55 |
| Friction margin in N | 46.93 | 4.03 |
| Requested pitch in Nm | 95.338 | 98.199 |
| Pitch with that exact force in Nm | 38.007 | 17.101 |
| Pitch range at requested vertical load in Nm | 1.315 to 74.074 | 0.101 to 63.179 |
| Excess over the upper limit in Nm | 21.265 | 35.020 |
| Solved force xyz in N | 86.70, -42.37, 1207.46 | -91.55, -183.52, 905.31 |
| Pitch with the actual force in Nm | 87.712 | 83.026 |
| Pitch range at solved vertical load in Nm | 3.342 to 188.323 | 0.226 to 141.035 |

With one point, a fixed force determines the pitch exactly.
At the actual vertical loads, horizontal forces of approximately (5.46, -0.48) N and (-291.27, -77.15) N would reproduce the respective requested pitch moments.
Their magnitudes of 5.49 and 301.31 N fit within friction limits of 1026.34 and 769.52 N.
These are mathematical examples, never applied forces.
They show that a single pitch component is attainable with those loads, without establishing full force and moment compatibility.

## Moment calculation

For contact point p, ankle origin o and world pitch axis e, define c as the cross product of e and (p - o).
The pitch moment is the dot product of c with the ground-on-foot force.
This keeps the contribution of both horizontal force components at the measured ankle height.
The script checks that the summed moment agrees with the projection of the solved contact constraint rows within 1e-7 Nm.

The model uses [three-dimensional elliptic contacts](https://mujoco.readthedocs.io/en/3.3.7/computation/index.html#contact) with no contact torque, a nonnegative normal and friction coefficient 0.85.
For a fixed vertical load N at a single point, the exact pitch interval is N times the vertical component of c, plus or minus 0.85 N times the length of its horizontal component.

For multiple points, subtract a common horizontal reference from every c and apply the friction inequality to each remaining term.
The script takes the smallest lower endpoint and largest upper endpoint over the points, scaled by total normal load.
For fixed total force, the reference is the mean horizontal component of c and its dot product with the total horizontal force is added back.
For vertical load alone the reference is zero.
These are necessary bounds for the current contact set.
Passing the bounds alone does not prove a feasible distribution of all contact forces.

Neither quiet walk nor the right-lead +5 N s recovery exceeded the fixed-force bounds at the matched ticks.
The left-lead +5 N s recovery requested 27.96 Nm when its exact force permitted 7.93 Nm.
It remained inside the wider vertical-load interval, whose upper limit was 28.72 Nm.
A mismatch with the fixed-force bound also occurred in a successful walk.

## One conditional change

The baseline is the frozen adjusted walk from the [load study](../../../load-audit/README.md).
The intervention projects only the virtual pitch moment onto the fixed-force bounds before recomputing the hinge commands.
If the requested force exceeds the friction disk it uses the wider fixed-normal-load bounds.
Feet with no active point, no load share or negative requested load retain the old commands.
The controller uses current geometry and the requested force and moment.
It receives no solved force, impact metadata or future state.
The original motor limits apply and only the physics solver produces ground reactions.

Changing the pitch assumption independently leaves an uncompensated moment in the floating-base equations.
The largest such imbalance in the from-reset comparison was 13.59 Nm in quiet walking and up to 15.15 Nm in the successful pushes.
The two failed runs reached roughly 247587 and 1443 Nm, so their late dynamics warrant particular caution.

### From reset

Both quiet walks and both +5 N s recoveries still passed, with zero unsupported ticks and final balance.
The projection first changed commands on tick 1107 and integration state on tick 1108, before either push.
Each pushed trial matched its own quiet counterpart through the pre-impact state.
Different controller arms already had different states by impact.

| Projected case | Loaded steps | Progress in m | Mean m/s | Max slip in mm | Motor RMS / peak in Nm | Clipped ticks |
|---|---:|---:|---:|---:|---:|---:|
| Quiet, each lead | 4 | 1.456 | 0.436 | 8.60 | 20.50 / 129.00 | 0 |
| Right lead +5 | 3 | 1.128 | 0.439 | 9.08 | 20.44 / 135.38 | 6 |
| Left lead +5 | 3 | 1.073 | 0.455 | 10.80 | 20.75 / 153.74 | 7 |
| Right lead +15 | 0 | 0.334 | Incomplete | 462.38 | 36.51 / 200 | 329 |
| Left lead -15 | 0 | -0.468 | Incomplete | 86.83 | 42.80 / 200 | 255 |

The two baseline numerical failures became height crossings at 4.338 and 3.948 s, with no large pelvis jumps.
Neither recovered.
For failed runs, travel stops at termination and effort spans unequal durations.
Quiet progress is measured from tick 1230 and pushed progress from impact.

### Matched starts

To isolate the initial-state difference, [the second comparison](paired.py) enables the same rule from the third swing at tick 1520 for every case.
The [paired measurements](paired.json) reproduce all six baseline rows, including effort.
All four pushed pairs have byte-identical integration states through the instant before impact.
The first motor difference preceded the baseline reversal by 4 ms on the right lead and 28 ms on the left lead.

| Projected case | First motor change tick | Loaded steps | Progress in m | Max slip in mm | Unsupported ms | RMS / peak in Nm | Clipped ticks | Peak root imbalance in Nm |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Quiet, each lead | 1830 | 4 | 1.457 | 8.57 | 0 | 20.48 / 129.13 | 0 | 7.28 |
| Right lead +5 | 1831 | 3 | 1.128 | 9.05 | 0 | 20.42 / 135.57 | 6 | 7.28 |
| Left lead +5 | 1721 | 3 | 1.073 | 10.77 | 0 | 20.73 / 153.74 | 7 | 15.15 |
| Right lead +15 | 1633 | 0 | 0.999 | 384.70 | 554 | 49.58 / 200 | 405 | 422.05 |
| Left lead -15 | 1722 | 0 | -0.661 | 86.85 | 420 | 43.42 / 200 | 267 | 1443.60 |

The four successful controls retained balance with at least 365 N per foot in the final half second.
Both stronger pushes ended in falls with other body parts touching the ground at some point.
Neither projected failure triggered a numerical stop or jump warning.
The baseline failed the height validity check on the right lead and reset after an acceleration warning on the left.
These comparisons show no new recovery and no lost success in the selected cases.
Reject the pitch-only change because it leaves large uncompensated moments and fails to recover either walk.
The evidence does not isolate the cause of the original failures or estimate general recovery rates.

## Replay

Run from the repository root in configured Cloud Bash with assertions enabled and the earlier walking research files in place.
The Cloud checkout was f56db29e41e7d2e93ba1e8ee148b4a4e4e6d5989 with Python 3.12.14, MuJoCo 3.3.7 and NumPy 2.3.5.
Choose an allowed CPU number if CPU 0 is unavailable.

```bash
source cloud/env.sh
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 MKL_NUM_THREADS=1
f=research/human-motion/walking-pilot/perturbation/conditioning/budget/feasibility
set -o pipefail
taskset -c 0 research/.venv/bin/python -B "$f/check.py" | cmp - "$f/results.json"
taskset -c 0 research/.venv/bin/python -B "$f/paired.py" | cmp - "$f/paired.json"
```

Each suite ran 12 trials and reproduced byte-identical JSON in a second process.
The first suite took 36.865 and 37.274 seconds after correcting a NumPy integer serialization error.
The matched suite took 30.061 and 29.649 seconds.
The [main script](check.py) reads the existing controller generator's local variables, so the checks depend on the archived implementation.
The JSON headers define the columns and use a 2 ms tick.
