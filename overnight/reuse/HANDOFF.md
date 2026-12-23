# Team 7 reuse handoff

Stopped for the Mac stability request.
No active research job remained at the process check.
The original 12 development rounds and frozen holdout are recorded in feedback.json and validation.json.
The interrupted independent repeat finished and matched byte for byte before the stop instruction.
Both SHA-256 values were 7946c24981dfc5bf4c218650fad9ea26583b0838b6483a6d4661fbe91162b3ab.
Final patch application, full suite, live WebGL and integration remain unchecked.
No runtime edits, new installs or commits.
The patch contains only research probes against fa0d8af952a83b95c6d4e3617247448be6d6aa90.

## Decision

Keep the existing analytic leg solve, two-foot sampling and archived visual correction.
On the pressured seed 83167, away-8 received at tick 190 substep 5 with the nearest opponent 1.82 m away closing at 4.03 m/s.
Stock plant locking reduced median drift from 1.353 to 0.129 m/s on shared grounded pairs but lost 282 of 893 grounded pairs.
The onset latch retained support with worse tail drift, and velocity projection produced 14 crossed samples.
On a 22-player command tape the median motor cost was 0.585 ms per simulated second and 3.541 ms with locked sampling, excluding gameplay decisions and rendering.
The installed [Three r187 CCD solver](https://github.com/mrdoob/three.js/blob/7e89746a687bb88271253698fa108b1dd59825d0/examples/jsm/animation/CCDIKSolver.js#L106-L252) is MIT and ran on the existing 22-joint rig with two extra solver markers.
Eight passes lost 76 of 925 reachable development targets at 10 mm versus analytic IK, including 24 of 168 on the cover turn.
The existing [MuJoCo 4.2.0 WASM](https://github.com/google-deepmind/mujoco/blob/de0e1b204e988a2a014e24dcf17883f272fc119c/wasm/README.md) is Apache-2.0 and ran with the separate 27-motor model.
Recovery rescued two lateral pushes but only one of four rotated pushes, with three falls in both conditions.
Keep it offline.

Four new seeds 9857100 through 9857103 with both pitch directions produced eight paired openings.
Private momentum improved forecasts from 4/8 to 8/8 when the hit selected the observation time.
Across 97 completed receive episodes both variants got 23 of 29 touches right with 10 false calls and six misses.
Four gains canceled four losses.
Archived correction brought 8/8 visible contacts within 20 mm versus 0/8 without it in headless mesh checks.
It uses future labels and cannot drive live contact.

## Read-only source leads

Adapt the [B-Human 2025 support and interception logic](https://github.com/bhuman/BHumanCodeRelease/blob/d89d603f0388208cecd1c3144b6e8eb92aef4a93/Src/Modules/MotionControl/WalkingEngine/WalkGenerators/InterceptBallProvider.cpp#L96-L158) conceptually given its [custom terms](https://github.com/bhuman/BHumanCodeRelease/blob/d89d603f0388208cecd1c3144b6e8eb92aef4a93/License.md) and robot sensors.
[Holden's latch](https://github.com/orangeduck/Motion-Matching/blob/57b7250e0d34a4e456a34d47e24c2f05fdcc711e/controller.cpp#L796-L875) has MIT code and separately restricted LAFAN1 data.
[MIT Cheetah swing](https://github.com/mit-biomimetics/Cheetah-Software/blob/c71c5a138d3e418cc833e94e25357ceea8955daa/common/src/Controllers/FootSwingTrajectory.cpp#L17-L35) and [BSD reactive stepping](https://github.com/machines-in-motion/reactive_planners/blob/d6d72a71ab6d71836eb5700b81f7071fac668ec5/src/dcm_vrp_planner.cpp#L155-L187) offer trajectory and timing ideas with different robot dynamics.
Reject direct import of [PhysicsFC](https://github.com/dongdong2222/PhysicsFC/blob/0f789ef1eff75ce364d5647fd24763789f4dfe95/README.md) due to NVIDIA research terms, Isaac Gym, weights and separate motion rights.
[HumanoidSoccer](https://github.com/TeleHuman/HumanoidSoccer/blob/e72e470230047dedaf66df0983f1d0ab746faeb5/exp/README.md) needs a 29-DoF G1 and ONNX with noncommercial terms.
[dm_control](https://github.com/google-deepmind/dm_control/blob/45eab8c8187dcc87cb460cceb336c6da6a363226/dm_control/locomotion/soccer/__init__.py#L47-L71) is an Apache-2.0 environment with a separate CMU motion dependency for humanoids.
None of these source leads was executed as a package.

## Later work on a safe machine

Use a shadow probe to check both swing paths against a privately predicted ball with current support, stride and release limits.
Measure false calls, missed contacts and slip on the full stream including turns before changing gameplay.
Record the achieved side and velocity at actual impact for replay.
This integration was not attempted.
The frozen protocol and per-round commands are in protocol.md and feedback.json.
With Node 26.15.0 and the existing pinned dependencies, set PHASE1_DEPS to the checkout containing node_modules and run from the repo root only after the stop is lifted.

```sh
node --import ./research/phase1/reuse/deps.mjs research/phase1/reuse/validate.mjs
```
