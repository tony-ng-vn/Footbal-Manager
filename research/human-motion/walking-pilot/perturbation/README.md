# Lateral pushes while walking

The original 0.45 m/s walking pilot still requests its scheduled stop at 5.8 s.
The comparison changes only the lateral placement target of the swinging foot.
Both controllers use the same player model, motor limits, free root and floor.
Neither controller receives impulse metadata.

## Replay the placement test

Run from the repository root with assertions enabled in the configured Cloud environment.
The reference runs used Python 3.12.14, MuJoCo 3.3.7, NumPy 2.3.5 and one CPU.

```bash
source cloud/env.sh
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 MKL_NUM_THREADS=1
study=research/human-motion/walking-pilot/perturbation
out=$(mktemp)
research/.venv/bin/python -B "$study/push.py" > "$out" && cmp "$out" "$study/results.json"
rm "$out"
```

The script checks the original model, pilot and metrics hashes.
Each row of results.json holds the push tick, lead, signed impulse, number of matched states and both outcome arrays.
The schema gives the fields, units and failure codes.
Ticks last 2 ms.
The four unpushed controls reproduce selected original metrics.
The adjusted and original controls have identical integration states through the entire unpushed trial.
Pushed trials match the unpushed state through the instant before impact.
The measured whole-body lateral momentum change must match the requested impulse within 1e-8 N s.

## Experiment

The harness applies a lateral impulse to the chest at the right shoulder through the existing body.push helper.
Positive impulses point left.
All pushes start with one foot loaded.
Each direction, lead and magnitude of 5, 15 and 30 N s was tested at 2.46 and 2.78 s in development.
The frozen comparison used separate times of 3.23 and 3.44 s.
The 100 runs include 48 development runs, 48 held-out runs and four controls.
A second Cloud process produced byte-identical results.

The adjustment estimates lateral error from the measured center of mass relative to the plan, including 0.32 s of velocity error.
Outside a 12 mm deadband it targets half that error, up to 90 mm.
Remaining swing time further limits the correction.
The foot follows a smooth quintic target during swing, with no new correction in the final 100 ms.
Contact freezes the offset until another swing.
The intervention changes neither the planned center of mass nor support timing.

Success requires three alternating loaded forward landings from swings begun after impact.
Each foot must lift for at least 40 ms, clear 1 cm, travel at least 3 cm and finish at least 3 cm ahead of the opposite foot.
The landing must sustain 100 N for 60 ms starting within 100 ms of touchdown.
Forward travel to the stop command must reach 0.6 m and average at least 0.30 m/s.
The player must stay above the 0.65 m fall threshold without other ground support, with at most 20 ms unsupported and under 5 cm integrated force-weighted slip per sole.
The final half-second requires pelvis height at least 0.85 m, speed at most 0.05 m/s, chest tilt at most 8 degrees and both feet loaded to at least 100 N.
Torque clipping is recorded separately and the motor limits always apply.

## Result

Both approaches passed the same six of 24 held-out pushes.
All six were at 5 N s.
None of the 15 or 30 N s trials passed.
The original controller recorded 18 pelvis-height crossings.
The frozen adjusted score recorded 17 height crossings and one solver reset.
One of the 17 crossings was a jump below ground from above the fall threshold.
The adjusted outcome is six passes, 16 other height crossings and two numerical failures out of 24.
The replay below distinguishes these two failures without changing any archived outcome.
The adjusted left-lead trial at 3.44 s with -15 N s triggered a MuJoCo acceleration warning.
The harness was updated to discard the invalid step and stop scoring at that warning without modifying either policy.
No trial failed solely because of a threshold on a completed walk.

Every push clipped at least one motor on the impact tick, including successful recoveries.
The adjusted controller increased the number of held-out slip failures from 13 to 16.
These deterministic timings on one flat-ground body do not establish general robustness.
The experiment gives no evidence for replacing the original walker with this placement rule.

## Shoulder impulse and timestep diagnostic

The frozen pair outcomes above are unchanged.
The diagnostic reads the archive, records which commands were clipped and separates numerical failures from physical height crossings.
It uses the original step, progress, balance and slip criteria.
Torque clipping remains a diagnostic and does not determine a pass.

Run the following in the same shell as the placement test.

```bash
out=$(mktemp)
research/.venv/bin/python -B "$study/diagnostic.py" > "$out" && cmp "$out" "$study/diagnostic.json"
rm "$out"
```

The 40 cases use a 3.44 s push onset.
The main comparison changes only the delivery of the same signed impulse at the right shoulder.
One instantaneous push is paired with 25 equal impulses at 2 ms intervals over a 50 ms window.
This is a sequence of small impulses, with the last at 48 ms.
The script checks applied lateral momentum, pre-impact state history and actuator output.
It compares matching 2 ms single-impact results to archived fields and holds every motor command for 2 ms when using finer physics steps.
It reads the original generator's requested torque before clipping through its suspended frame.
This instrumentation depends on the archived Python implementation.
The early motor rows include motor index, first clipping delay, first consecutive burst length, total clipped ticks, first requested and delivered torque and the largest signed request by magnitude in the first 50 ms.
The schema in diagnostic.json maps motor indices to joints.
Each control tick is 2 ms regardless of physics timestep.
The script records later clipping separately to avoid interpreting extreme commands during a fall as the initial cause.
A second independent Cloud process reproduced the output byte for byte.

### Initial clipping and continued walking

At 2 ms with left lead and +5 N s the right ankle roll requested -125.81 Nm and delivered -55 Nm on impact.
Its first clipped burst lasted 14 ms with nine clipped ticks overall.
At -5 N s that motor requested +143.02 Nm and delivered +55 Nm.
Its first burst lasted 20 ms with 143 clipped ticks overall.
At +15 N s the trunk roll, right hip roll and right ankle roll requested +199.10, -321.29 and -393.98 Nm against limits of 160, 200 and 55 Nm respectively.
At -15 N s the trunk roll and right ankle roll requested -214.70 and +412.50 Nm.

Both profiles produced the same two successes out of eight original-gait pushes across both leads and directions.
The two instantaneous successes completed three loaded alternating forward steps after impact and progressed 1.073 m at 0.455 m/s before the scheduled stop.
They clipped on impact, while the matched distributed pushes succeeded without clipping.
In the failed 5 N s distributed cases the first clipped motor was the stance knee at 38 ms.
Eliminating immediate clipping did not rescue either case.
These tests cannot establish whether increasing torque limits would help.

### Numerical interpretation

The original and adjusted left-lead controls without pushes and with an instantaneous +5 N s passed at 2, 1 and 0.5 ms physics steps.
The adjusted -15 N s left-lead case produced an acceleration warning at 3.906 s with the 2 ms step.
At 1 and 0.5 ms it crossed the pelvis-height threshold instead.
All used the same 500 Hz controller.
Removing the reset did not restore walking.

The archive field in diagnostic.json gives two labels per pair in results.json order.
P is a pass, T a threshold-only miss on a completed trajectory, F a recorded pelvis height below 0.65 m but at or above ground, D an acceleration warning, and X a below-ground height.
Across all 50 trials per controller, including development and controls, the original has 14 P, 35 F and one D.
The adjusted controller has 14 P, 34 F, one D and one X.
There are no T cases.
An F means a recorded crossing under the original criterion.
It does not prove every earlier sample was physically faithful.

### Did a physical fall precede the two held-out numerical failures?

Neither adjusted replay produced a measured pelvis height below 0.65 m before the invalid sample.
Both exactly reproduced their archived end tick and minimum height at the stored precision.
The replay keeps the two failures in the denominator.

- Right lead, +15 N s at 3.230 s.
  The first displacement warning occurred at tick 2304, 4.608 s, with pelvis height 1.237786 m and a 0.286241 m translation in 2 ms.
  At tick 2305, 4.610 s, the sampled height jumped to -6.068803 m.
  The earlier minimum was 0.693128 m.
  The impossible sample was the first recorded height below the fall threshold.
- Left lead, -15 N s at 3.440 s.
  The first displacement warning occurred at tick 1945, 3.890 s, with pelvis height 0.920642 m and a 0.106109 m translation in 2 ms.
  At tick 1953, 3.906 s, the pre-step height was 190.208841 m and the solver reported unstable acceleration at degree of freedom zero and reset the clock.
  The minimum before that tick was 0.908195 m.
  The preceding sample was already at 5.671691 m, so even the samples before a solver warning need scrutiny.

For future runs, check numerical validity before assigning a fall.
Mark the current tick invalid on a solver acceleration warning, clock discontinuity, nonfinite integration state or negative pelvis height.
Record a separate warning on the first 3D pelvis displacement above 0.10 m in a 2 ms tick.
That jump threshold is a conservative review flag for this model and timestep.
Count a prior fall only when a sampled valid height was below 0.65 m.
Do not infer a crossing by interpolating through an invalid sample.
These extra checks were applied only to the two suspect held-out trials.
They leave the original 6/24 pass counts and all frozen results intact.

```bash
out=$(mktemp)
research/.venv/bin/python -B "$study/anomaly.py" > "$out" && cmp "$out" "$study/anomaly.json"
rm "$out"
```
