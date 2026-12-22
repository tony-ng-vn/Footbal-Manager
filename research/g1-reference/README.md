# G1 CPU reference, 2026-12-21

Can closed-loop control keep the original G1 upright and track a short command sequence under lateral loads?
This is local development evidence for one body on flat ground.
No training, game integration or human trials were performed.

## Reproduce from the repository root

```sh
~/.local/bin/agent-process run --name g1-assets --ttl 180 -- bash research/g1-reference/setup.sh
~/.local/bin/agent-process run --name g1-trials --ttl 120 -- artifacts/g1-reference/env/bin/python research/g1-reference/run.py
```

Use Python 3.12 and uv.
Setup pins the [official controller and scene](https://github.com/google-deepmind/mujoco_playground/blob/ed49b250021e827ef1bb296e66df6b1e80b2794f/rss2025/mujoco_playground/experimental/sim2sim/play_g1_joystick.py) and the [matching Menagerie meshes](https://github.com/google-deepmind/mujoco_menagerie/tree/1b86ece576591213e2b666ebf59508454200ca97/unitree_g1).
The manifest records local SHA-256 digests of all 39 downloads.
The isolated interpreter, cache, assets and results.json stay under ignored artifacts/g1-reference/.
Each run replaces results.json.
The paired trace assertion checks every step's position, velocity and control within a run.
The two rows per case are repeats, not independent samples.

## Method

Both controllers start from keyframe 1 with the same 29 position actuators, Euler physics at 500 Hz and no randomization.
Fixed holds the keyframe targets throughout.
The ONNX loop follows the linked reference observation order, previous action, 1.5 Hz phase, 50 Hz updates and 0.5 action scale.
Scripted commands replace the gamepad.
The thresholds below are exploratory engineering choices.

Walk at 0.8 m/s for three seconds, stop for two, then turn in place at +0.8 rad/s for two.
Use the last second of each segment at 50 Hz to measure mean pelvis-local forward velocity, mean planar speed and mean local gyro z.
Pass requires no fall and each error at most 0.2 in its respective units.
Also measure net horizontal pelvis displacement during the final stop second and world heading rate from unwrapped IMU heading during the final turn second.
A fall is the first pelvis height below 0.45 m or tilt over 60 degrees, timed to one 2 ms step.
Physics continues for timing parity.
Ignore all tracking metrics on fallen trials.
Slip is pre-integration horizontal speed at foot-floor contact points carrying over 5 N normal force through the first fall or end, weighted equally per contact sample.
It includes impacts and rolling transients.
Peak lateral speed samples run from push onset (1.5 s without push) through walking while upright.

Apply world Y force at the shoulder pitch link center of mass for 25 steps with xfrc_applied.
Positive loads push the right shoulder leftward and negative loads push the left shoulder rightward.
Magnitudes are 160 or 320 N for 50 ms, giving 8 or 16 N s.
This mirrors the load at the same clock time, without mirroring the gait or modeling another player's collision.
Initial times were 1.50 and 1.67 s.
After finding that fixed had already fallen, add 0.60 and 0.77 s as exploratory paired cases.
All original traces matched on rerun.

## Measured on Apple M4 Pro

Fixed fell at 1.218 s without a push and fell in all eight early cases.
Its eight late loads occurred after failure and cannot test recovery.
Unpushed pre-fall slip averaged 0.005 m/s with p95 0.015 over a short stationary interval.

Unpushed ONNX stayed upright with 0.842 m/s forward speed, 0.254 m/s stop speed, 0.227 m stop drift and 0.454 rad/s gyro yaw (0.482 rad/s world heading).
Slip averaged 0.074 m/s with p95 0.300.
It missed the stop and turn criteria.

| Push time (s) | -8 N s | +8 N s | -16 N s | +16 N s |
|---|---|---|---|---|
| 1.50 | upright | upright | fell 1.972 s | upright |
| 1.67 | upright | passed | fell 2.604 s | upright |
| 0.60 | upright | upright | upright | upright |
| 0.77 | fell 1.630 s | upright | fell 1.288 s | upright |

Only the marked ONNX case met all tracking thresholds.
All 34 repeated pairs matched exactly on this machine.
One serial worker with single-thread ONNX ran 34 seven-second trials per controller, including repeats and no reused rows.
Fixed took 5.268 s (45.2x real time) and ONNX took 9.356 s (25.4x).
Timers include stepping, diagnostics and hashing but exclude model loading and reset.
Different contact counts and shorter slip sampling after falls confound controller cost.
These timings do not establish 22-player throughput or cross-platform determinism.

## Interpretation and next test

Feedback produced walking and some disturbance tolerance on this robot.
The fixed posture is a weak baseline and cannot establish an advantage over a conventional balance controller.
The failures on one side may reflect gait phase.
Human mass distribution, joint axes, torque limits, foot geometry and sensors differ, so direct weight transfer is unsupported.
Reuse the command interface, contact measurements and paired disturbance harness.
Next compare conventional feedback and a human-specific policy on the same human body under identical actuator limits, with fresh phase-balanced pushes and stop drift measured before adding ball contact.
