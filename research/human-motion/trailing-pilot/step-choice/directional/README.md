# Directional step choice at f56db29

## Validity first

All 420 pushes, six quiet starts and four repeat quartets were valid (1720 closed-loop runs, zero excluded).
MuJoCo 3.3.7 took 479 s for simulation with two CPU workers and one math thread each.
No warnings, clock/reset errors, nonfinite states or accelerations, invalid loads, sole friction mismatches or actual torque violations were detected.
The script records warning callbacks and counters, checks integration state and time each tick and checks solved torque and contacts after step2.
Any invalid quartet is excluded from comparison and withholds the decision.
For C and D the request time matched R and cumulative integration-state and control hashes agreed with both references through step1 at the request, or throughout without one.
Each complete trace and cost array matched its selected reference exactly.
Repeat indices 0, 70, 198 and 383 matched including final digests.
All 210 mirrored pairs matched in status, times and routes, with scores and costs within 1e-6 absolute.
All six quiet starts stayed stable without requests and are separate from push results.

## Reject D

Require more stable starts at 8 s than each reference, no stable losses or new falls against any, valid numerics and stable quiet trials.
There were no moving survivors or first falls after 5 s, so stable gains/losses equal falls rescued/introduced at both horizons.
U counts starts stable under either S or R, the hindsight ceiling for these selectors.
Neither was stable on 254 pushes.

Body grip | Stable S R C D | U | D vs S +/- | D vs R +/- | D vs C +/-
---|---|---:|---|---|---
O .85 | 20 28 30 26 | 30 | 6/0 | 2/4 | 0/4
O .55 | 20 26 28 24 | 28 | 4/0 | 2/4 | 0/4
O .30 | 20 22 24 22 | 24 | 2/0 | 2/2 | 0/2
X .85 | 20 28 30 26 | 30 | 6/0 | 2/4 | 0/4
X .55 | 20 24 26 22 | 26 | 2/0 | 2/4 | 0/4
X .30 | 20 26 28 24 | 28 | 4/0 | 2/4 | 0/4
All 420 | 120 154 166 144 | 166 | 24/0 | 12/22 | 0/22

D preserved all standing successes and added 18 at 34.45 Ns and six at 39.45 Ns, ten at -10 degrees and 14 at zero.
D and C both rescued 12 against R at 24.45 Ns and +10 degrees.
D stood on all 84 pushes at 29.45 Ns and lost 22 R and C successes there (two at -20, ten at -10 and ten at zero).
Stable S/R/C/D counts by increasing magnitude were 72/72/72/72, 48/36/48/48, 0/22/22/0, 0/18/18/18 and 0/6/6/6.
No policy succeeded at +30 degrees.

Of 108 pushes without a request, 72 stayed stable.
Of 312 requests both took 144 steps, both declined 36 and D alone declined 132.
D had lateral score <=1 on 144 requests and declined another 24 with a larger rear score, all at +30 degrees.
No fallback occurred.
At O .85 and 29.45 Ns straight lateral, D saw lateral/forward/rear .988/0/.010 at push and fell at 1806 ms while R and C stabilized.
At -10 degrees .973/.159/0 likewise led to a fall at 2018 ms.
At 34.45 Ns straight lateral 1.156/0/.010 selected R and saved a standing fall at 1320 ms.
These are model errors in predicting when stepping helps, not proof of a unique physical cause.

## Common exposure

Means over pushed starts use identical ticks for all four arms from push to earliest fall or 8 s, excluding the crossing tick.
Values within each cell follow S/R/C/D.

Body grip | Slip mm | Unsupported ms | RMS Nm
---|---|---|---
O .85 | 9.04/37.49/35.78/23.52 | 0/6.17/5.94/3.66 | 17.23/23.06/22.28/20.37
O .55 | 12.03/72.80/68.68/44.49 | .29/31.14/29.77/15.31 | 17.22/22.57/21.87/20.43
O .30 | 34.56/296.13/272.70/184.38 | 5.94/86.34/78.46/51.14 | 17.36/26.54/25.80/22.51
X .85 | 9.03/37.75/35.99/23.86 | .06/8.29/8.06/7.71 | 17.31/23.35/22.52/20.54
X .55 | 12.00/75.90/71.93/46.28 | .23/32.06/30.97/15.71 | 17.33/22.65/21.89/20.43
X .30 | 33.56/292.02/267.43/172.64 | 6.06/84.69/76.57/49.54 | 17.45/26.79/25.95/22.57
All | 18.37/135.35/125.42/82.53 | 2.10/41.45/38.30/23.85 | 17.32/24.16/23.38/21.14

D cost more than S and less than C and R on all three means.
Slip integrates tangential efc_vel speed weighted by each sole contact's solved mj_contactForce normal over both soles at 500 Hz, zero without load.
Unsupported time counts combined load below 20 N and RMS covers all actual unit-gear motor torques.
Matched exposure omits later costs of surviving.

## Frozen method

S uses body.control, R original Recovery, C the hash-verified parent Choice and D one directional rule at the first R request before step2.
D uses the previous tick's sole contacts above 1 N, falling back to R without support.
For each bounding edge it projects current whole-body angular momentum about the COM plus orbital momentum onto the outward pivot direction.
Axis inertia sums world-axis principal inertia projections and parallel-axis terms about the ground line.
The score divides positive outward momentum by sqrt(2 I m g height), with height the rise to vertical under rigid rotation.
At or beyond the edge positive outward momentum scores infinity and other momentum zero, the inward-distance limit at fixed momentum.
Only a lateral score strictly above one and both fore-aft scores keeps R, otherwise S replaces R immediately and stays latched.
Unit checks cover signs, the edge limit and inertia via parallel-axis shift and independent cross products.
An axis-aligned contact envelope, one-tick lag and fixed rigid pivot neglect articulation, support changes and sliding.
No label, grip or push metadata enters the decision.
O uses player.xml and X the supplied longer thigh and shorter shin with checked XML, masses, initial pose and actuator arrays.
One onset, related bodies, dependent mirrors and single pushes limit inference beyond this grid.

## Reproduction and grid.txt

Run from the repository root with the parent pilot files present.

```bash
source cloud/env.sh
./research/setup.sh
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 MKL_NUM_THREADS=1
d=research/human-motion/trailing-pilot/step-choice/directional
research/.venv/bin/python -B "$d/test.py"
research/.venv/bin/python -B "$d/report.py"
```

The second command reads ignored scratch records and verifies mirrors before compressing.
Each body/grip block gives five rows at 19.45 to 39.45 Ns by 5 and seven columns at -30 to +30 degrees by 10, then Q for quiet.
Each push represents both mirrored shoulders at 506 ms with lateral magnitude times cosine and backward magnitude times sine.
Each token begins with S then R status pairs at 5/8 s followed by C then D routes.
F means pelvis ever below .65 m, S requires no fall and final 500 ms tilt <=8 degrees, pelvis >=.85 m and speed <=.20 m/s, otherwise M.
Route - means no request, R or U takes R and V or S takes standing.
Remaining fields are unsigned big-endian base 64 integers using digits, uppercase, lowercase, hyphen and underscore in order.
Read two characters each for S end, R end and request in 2 ms ticks from push, then three each for lateral, forward and rear scores in thousandths.
Dots mean absent and stars infinity.
