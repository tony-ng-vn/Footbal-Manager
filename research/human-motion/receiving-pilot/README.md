# Can a player cushion a rolling pass by withdrawing one foot?

Keep the fixed stance as the baseline.
On four new passes and their mirrors, withdrawal produced zero qualifying wins, two losses and six neutral results.
Usable receptions fell from four to two.
This offline MuJoCo pilot used checkout f56db29e41e7d2e93ba1e8ee148b4a4e4e6d5989.

## What happened

Each row describes the same result on both sides.
The angles shown are for the left boot and change sign for the right boot.
Speeds are in m/s and the two outgoing speeds are measured 100 ms after the first player impulse.

| Launch | Angle in degrees | Fixed | Withdrawal | Observation |
| --- | ---: | ---: | ---: | --- |
| 2.5 | -7 | 0.284 | 0.568 | Both controllers produced repeated contacts with the intended boot. |
| 3.6 | 12 | 0.847 | 0.711 | Both touches were clean, but the reduction was below 0.30. |
| 4.4 | -18 | 1.439 | 1.322 | The opposite shin and foot intervened after withdrawal. |
| 5.6 | 23 | 2.241 | 1.858 | The boot moved at 0.198 m/s and the ball was 0.870 m from the pelvis at half a second. |

Neither controller fell in 1.5 seconds.
Withdrawal raised mean support slip from 0.035 to 38.125 mm and mean motor RMS torque from 3.109 to 14.996 Nm.
The support sole lost ground contact for up to 376 ms in total per trial.
Test weight transfer and continuous support on new passes before considering match transfer.
The mirrored cases check symmetry and supply no independent replication.

## Protocol fixed before scoring

Subtract the withdrawal speed from the fixed speed, using the full 3D velocity magnitude.
A clean touch loads only the intended foot in a single continuous episode lasting at most 30 ticks and ending before 100 ms.
Check the whole trial for repeated contacts.
More than 30 loaded ticks flag a possible trap, including intermittent loading.
A usable reception requires a clean touch, horizontal ball distance from the pelvis at most 0.85 m after 500 ms, opposite sole slip below 0.05 m and pelvis height at least 0.65 m throughout.
A miss fails.
The half-second window and radius come from [receiving research](../../contact/receiving.md).
This measure does not establish possession.

A win requires two clean touches, a usable withdrawal, a speed reduction of at least 0.30 m/s and actual contact point motion along the pass of at least 0.20 m/s on withdrawal.
A loss means speed rose by at least 0.30 m/s or withdrawal lost a usable fixed reception.
All other pairs are neutral.
Advance only with at least five wins in eight pairs, wins on both sides, more wins than losses and no withdrawal falls.
These thresholds are exploratory.

The budget covered one CPU, two straight left-foot development passes at 3 and 5 m/s, three settings, controls, eight fresh pairs and a replay.
The first setting unloaded support and caught a shin.
The second missed the motion threshold.
The third was frozen before testing the new speeds and angles.

## Dynamics and data

The script appends a free solid sphere in memory to the unchanged research/body/player.xml model.
It uses the 0.11 m radius and 0.43 kg mass from src/physics/types.ts.
MuJoCo runs at 500 Hz with inherited contact defaults and no calibrated turf drag or ball deformation.
The TypeScript match has a separate 120 Hz solver.
The ball starts in pure roll 1.6 m upstream of the nominal toe encounter toward -x, with positive angles toward +y.
After launch, physics alone updates its motion.

Both controllers use the clipped joint torques from body.py with ball coordinates excluded.
The fixed controller holds the initial joint targets.
Withdrawal reuses the smooth knee bend and counter-rotation from recovery.py.
It triggers once when current ball motion predicts arrival at the toe plane within 95 ms and lateral error below 15 cm.
The knee bend and withdrawal targets rise to 0.29 and 0.095 radians over 140 ms, hold for 40 ms and return over 200 ms.
Sensing is ideal and instantaneous.
Only hinge targets change.

In metrics.json, dev and fresh rows contain launch speed, angle, intended side, speed difference, verdict, fixed trial and withdrawal trial.
Earlier rows contain bend, withdrawal, cue horizon in seconds and the two development withdrawals in order.
Scores use unrounded values.

| Fields | Meaning |
| --- | --- |
| cue, hit, last | These are zero-based 2 ms ticks for the trigger and first and last loaded contacts. |
| first, Ns | These identify the first body and the summed positive normal impulse in N s per player body. |
| bursts, ticks | These count contact episodes and loaded steps across bodies. |
| point | This is the first contact point velocity projected along the pass before resolving the collision. |
| pre, out, end | These give speed in m/s just before impact, 100 ms later and at trial end. |
| pelvis, sole | These give horizontal pelvis and 3D sole-center distances in m at 500 ms. |
| minZ, minCos | These track minimum pelvis height and chest alignment with vertical. |
| slip, air | These give integrated mean tangential support contact speed in m using transfer/footing.py and ticks without support contact. |
| rms | This is root mean square torque in Nm across motors and ticks. |
| slower, faster | These count changes of at least 0.30 m/s before applying touch criteria. |

## Reproduce and validate

In Cloud, run these commands from the repository root in Bash.
Replace 0 with an allowed CPU number if needed.

```bash
source cloud/env.sh
./research/setup.sh
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 MKL_NUM_THREADS=1
d=research/human-motion/receiving-pilot
set -o pipefail
taskset -c 0 research/.venv/bin/python "$d/pilot.py" | cmp - "$d/metrics.json"
```

Pass `--dev` to the script for controls and development only, omitting the comparison to the full JSON.
The 29 trials covered 43.5 simulated seconds in 9.191 elapsed seconds and 9.188 CPU seconds.
The replay took 8.949 seconds and produced identical JSON.
Timings go to stderr.
Pinned dependencies matter for byte comparison and other platforms may round differently.

Assertions check free joints, motor mapping and limits, per-step ball momentum against gravity and contact impulses, simulator warnings and equal no-ball balance.
The unimpeded 5 m/s pass aimed 1 m wide finished at 4.999548 m/s without a cue or player contact.
The pass aimed 0.23 m across hit the right foot without triggering the left and failed the clean-touch test.
