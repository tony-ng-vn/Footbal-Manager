# Does shifting weight before withdrawal improve first touch?

Keep this controller in research.
It kept the support foot in contact and reduced slip, but the ball left faster on all four new passes.
Both withdrawals produced the same two usable receptions, for zero gains and zero losses.
Fixed stance produced three.

## Four new left-foot passes

Each speed and angle defines one launch.
Four separate right-foot mirrors reproduced every stored measurement after exchanging body names.
They check symmetry and add no independent evidence.

| Mean or count | Fixed | Original withdrawal | With weight shift |
| --- | ---: | ---: | ---: |
| Usable receptions | 3/4 | 2/4 | 2/4 |
| Intended boot made first contact | 4/4 | 4/4 | 4/4 |
| Triggered withdrawal at least 0.20 m/s at contact | 0/4 | 4/4 | 4/4 |
| Support force before withdrawal (N) | 368 | 368 | 383 |
| Support share before withdrawal | 50.0% | 50.0% | 52.0% |
| Support force before impact (N) | 368 | 563 | 651.5 |
| Support share before impact | 50.0% | 80.2% | 90.7% |
| Time without support contact (ms) | 0 | 196.5 | 0 |
| Support slip (mm) | 0.035 | 39.051 | 12.415 |
| Ball speed 100 ms after impact (m/s) | 1.325 | 1.182 | 1.274 |
| Horizontal ball distance from pelvis at 500 ms (m) | 0.607 | 0.541 | 0.520 |
| RMS motor torque (Nm) | 3.11 | 15.16 | 17.22 |
| Falls | 0 | 0 | 0 |

The original withdrawal first lost support after the 100 ms speed measurement on every pass.
The later loss cannot explain that earlier speed difference.
The shift kept a ground constraint throughout, which does not prove substantial load at every instant.

| Launch (m/s, degrees) | Shifted support share before cue | Original first loss after impact | Original to shifted outgoing speed (m/s) | What happened |
| --- | ---: | ---: | ---: | --- |
| 2.8, +9 | 93.9% | 214 ms | 0.471 to 0.652 | The shifted boot made five contact episodes over 32 loaded ticks. Only fixed stance was usable, with a small reverse velocity of 0.035 m/s along the pass. |
| 3.9, -14 | 64.8% | 216 ms | 0.954 to 1.097 | Both withdrawals caught the opposite boot and shin. The shifted trial loaded the player for 330 ticks despite ending just 0.20 m from the pelvis at 500 ms. |
| 4.7, +20 | 30.2% | 220 ms | 1.318 to 1.332 | Both withdrawals were usable. The shifted support share reached 88.1% before impact. |
| 5.3, -25 | 19.1% | 220 ms | 1.985 to 2.015 | Both withdrawals were usable. The shift removed 424 ms of total support absence. |

## Frozen comparison

The [original pilot](../README.md) supplies the free body, ball, 1.6 m launch distance, ideal observations, contact rules and torque limits.
All trials last 1.5 seconds at 500 Hz.
Only the shifted controller changes hip and ankle roll targets.
It starts on the first postlaunch observation of an approaching ball ahead of the toe.
It ramps both hips by 0.04 radians with opposite ankle roll over 140 ms, then releases over 350 ms starting 200 ms after the unchanged withdrawal cue.
The original and shifted withdrawals triggered at the same tick on each fresh pass.
The controller does not apply root forces or set ball or body motion.

Development used the old straight 3 and 5 m/s passes.
The first probe selected pitch joints by mistake and was discarded.
The script now checks the roll axes by joint name.
A 0.06 radian, 280 ms ramp initially unloaded support on the faster pass.
The 0.04 radian setting was frozen before the new launches.

A usable touch requires one intended-boot episode, at most 30 loaded ticks, release before 100 ms, no other player contact, pelvis separation at most 0.85 m at 500 ms, support slip below 50 mm and pelvis height at least 0.65 m throughout.
A gain converts an unusable original withdrawal into a usable shifted one with a triggered intended boot moving at least 0.20 m/s along the pass at impact.
Losing a usable reception or failing the motion threshold on a previously usable pass counts as a loss.
Before development, the decision rule required more gains than losses, four qualifying motions, at least five percentage points more mean support share both before the cue and before impact, less support absence, no falls, passing balance controls and matching mirrors.
The shift failed on gains and pre-cue loading.
Both shifted failures exceeded the 30-tick trap screen.
Treat these launches as development evidence in future studies.

## Controls and reproduction

All three quiet no-ball conditions matched the original minimum pelvis height of 0.969496 m and full quiet record.
Before fresh testing, the controller replayed the two original observed development passes without a physical ball.
Both motions stayed upright.
Original withdrawal lost support for 148 ms on each replay and shifted withdrawal lost none.
The shifted pelvis moved 59 and 24 mm toward support before the cues, but the corresponding support shares were 89.9% and 22.6%.
Pelvis motion alone is a poor test of loading.

Use checkout f56db29e41e7d2e93ba1e8ee148b4a4e4e6d5989 with the original pilot files present.
The script checks the original pilot.py hash, instruments its source in memory and checks all four original development comparator records.
It also reads the original metrics.json.
Run in Bash from the Cloud checkout root with an available CPU number in place of 0 if needed.

```bash
source cloud/env.sh
./research/setup.sh
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 MKL_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1
d=research/human-motion/receiving-pilot/support
set -o pipefail
taskset -c 0 research/.venv/bin/python "$d/shift.py" --dev
taskset -c 0 research/.venv/bin/python "$d/shift.py" | cmp - "$d/metrics.json"
```

A full Cloud run using MuJoCo 3.3.7 covered 37 trials and 55.5 simulated seconds in 16.299 elapsed seconds on one CPU.
Replay took 16.668 seconds and matched byte for byte.
These times exclude exploration.
The rigid boots and uncalibrated MuJoCo ball contacts limit transfer to the TypeScript match.

## Reading metrics.json

The cols field names the columns in each trial.
Fresh records start with speed in m/s, angle in degrees and side, followed by fixed, original and shifted trials.
Development records start with speed only.
Dry records contain the two withdrawal trials in development order.
Quiet gives minimum pelvis height in metres.
Null marks an unavailable or inapplicable value.

| Fields | Units and meaning |
| --- | --- |
| start, cue, hit, first | The first three fields give shift start, withdrawal cue and first positive player impulse in 2 ms ticks from launch. The last names the first body. |
| point, pre, out, along | These are contact point speed along the pass, incoming speed, outgoing speed and signed outgoing velocity along the pass in mm/s. Negative along indicates reversal at 100 ms. |
| pelvis, sole | These measure horizontal pelvis and 3D sole-center separation in mm at 500 ms. |
| Ns, bursts, ticks | These give normal impulse per body in milli-Newton-seconds, loaded episodes and total loaded ticks. |
| usable, moved | These record usability and the triggered intended-boot motion check before rounding. |
| Nq, Sq, Nh, Sh | These give force in N and share in thousandths before the cue and before impact respectively. |
| y, loss, air | These give pelvis displacement toward support in mm at the cue boundary, first missing ground constraint in signed ticks from own impact, and total missing ticks. |
| slip, z, rms | These give integrated tangential support slip in micrometres, minimum pelvis height in mm and RMS motor torque in Nm. |

Each 50 ms force window ends just before the earliest corresponding cue or impact across the matched trials.
Share divides total support normal force by summed force on both soles over that window.
Dry replays use the fixed ball trial for the impact reference.
