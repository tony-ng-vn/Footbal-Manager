# G1 paired CPU audit, 2026-12-21

The unpushed robot stayed upright but failed two of three commands.
Contact caused four falls in the original 16 cases, zero additional full-sequence failures and one change from failure to success.
Of the 12 pushed survivors, 11 passed walking, two passed stopping and two passed turning.
The original 15 failures cannot all be attributed to contact.

## Comparison

We changed only the shoulder pulse within each pair and retained the [original criteria](README.md).
A loss means an unpushed pass became a failure, and a rescue means the reverse.
Count a new fall independently of command success.
Use final-second tracking only for survivors.
All unpushed runs survived.
A single deterministic reset supplies each plan's control, so the 16 comparisons do not represent 16 independent starts.

Fresh pulses used both signs of 8 and 16 N s at 0.940, 1.274, 1.960 and 2.294 seconds.
The times within each pair differ by about half a gait cycle.
We reversed shoulders and forces and tested both yaw signs, keeping the release's initial gait phase.
These are mirrored commands and loads, not a reflection of the full body state.
The late pulse can overlap the scoring window of a three-second task.
Isolated commands lasted three seconds from reset.
Braking ended after the original walk and stop, and combined trials added the original two-second turn in either direction.

| Fresh task | Unpushed reading | Unpushed pass | Pushed passes / 16 | New falls | Losses | Rescues |
|---|---|---|---|---|---|---|
| Walk | 0.842 m/s | yes | 11 | 2 | 5 | 0 |
| Hold zero from reset | 0.164 m/s | yes | 7 | 0 | 9 | 0 |
| Walk then stop | 0.254 m/s stop | no | 1 | 3 | 0 | 1 |
| Turn positive | 0.501 rad/s | no | 3 | 2 | 0 | 3 |
| Turn negative | -0.503 rad/s | no | 4 | 0 | 0 | 4 |
| Combined positive | 0.454 rad/s | no | 0 | 3 | 0 | 0 |
| Combined negative | -0.426 rad/s | no | 0 | 3 | 0 | 0 |

The three combined falls occurred at 2.098, 2.916 and 3.394 seconds after negative 16 N s loads at 0.940, 1.960 and 2.294 seconds respectively.
They are the same events in both turn directions and braking because the commands only diverge later.
The first two also occurred during walk alone.
Positive turn alone fell twice under positive loads, so the walking asymmetry does not establish a universally weaker side.
Passing from rest does not establish braking ability, and under-turning persists even without prior walking.
Isolated and combined turns differ in duration and gait history, so their difference cannot isolate a single cause.

## Release and scoring audit

The [release callback](https://github.com/google-deepmind/mujoco_playground/blob/ed49b250021e827ef1bb296e66df6b1e80b2794f/rss2025/mujoco_playground/experimental/sim2sim/play_g1_joystick.py) uses keyframe 1 and Euler steps of 2 ms with action updates every tenth callback, first at 18 ms.
All 29 actuator joint addresses match the position and velocity slices in order.
The 103 float32 inputs are local IMU velocity, local gyro, projected gravity, physical command, joint offsets, joint velocities, previous raw action, then cosines and sines of phases starting at zero and pi.
Phase advances at 1.5 Hz through zero commands.
Targets add half the action to the bent-knee pose.
The [gamepad](https://github.com/google-deepmind/mujoco_playground/blob/ed49b250021e827ef1bb296e66df6b1e80b2794f/rss2025/mujoco_playground/experimental/sim2sim/gamepad_reader.py) applies forward, lateral and yaw scales of 1.5, 0.8 and 2*pi before observation.
Scripted 0.8 m/s and +/-0.8 rad/s commands already use physical units.

An independent callback implementation matched all 17 original ONNX position, velocity and control hashes and tracking metrics against both repeats.
The earlier initial file also shares all 18 distinct traces with the expanded results.
All 39 asset checksums passed.
No deployment mismatch was found.
The release supplies no pass criteria.
The local 0.2 tolerances measure tracking under this protocol.

The offset pelvis IMU measures local planar speed, which differs from world horizontal pelvis origin speed.
Unpushed braking still fails at 0.256 m/s world speed with 0.227 m net drift.
The sole original success at 1.67 seconds and +8 N s scored 0.187 locally but 0.205 in world speed.
Local gyro z also differs from heading change.
Unpushed combined positive yaw measured 0.482 rad/s by world heading, still below 0.600.
In the fresh positive sequence at 0.940 seconds and -8 N s, gyro read 0.568 while heading read 0.601.
These are sensitivity checks only.
Yaw alone cannot certify turning in place, as the unpushed positive sequence drifted 0.342 m in the last turn second.
Fall detection retains the original pre-step tilt and post-step height convention, with up to one step of timing offset.

## Next human test

Make one change by requiring a matched no-contact run for every command history and start before interpreting recovery.
Report new falls, lost passes and rescues separately, and retain world drift and heading beside sensor readings.
Compare controllers on identical human joint limits and starts.
The G1 results do not establish human performance.

## Reproduction

Run from the repository root with the original environment and results present.

```sh
~/.local/bin/agent-process run --name g1-paired --ttl 120 -- nice -n 15 artifacts/g1-reference/env/bin/python -Bu research/g1-reference/paired.py
```

One low-priority serial worker with single-thread ONNX took 10.07 seconds excluding model loading.
It simulated 17 replays and 119 fresh-plan rows including seven controls, reusing no simulated rows across plans.
The positive combined control repeats the original baseline.
Generated evidence is in artifacts/g1-reference/followup/paired.json.
Original JSON files remain unchanged.
