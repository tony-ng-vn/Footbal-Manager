# Experiment C · Can a demonstrated step survive a shoulder push?

See the [MJPC follow-up and local agent handoff](mpc/README.md) for three planner configurations on this same test.

**Keep the hand clock as baseline.** On the same 75 kg, free-root [player](../../body/player.xml),
using CMU ankle progress improved mean tracking but lost one completed step overall.
This is partial imitation of one outward swing. The player doesn't bring the other leg
across, walk, choose a new support foot after impact or reproduce a full clip.

## Reproduce from the repository root

Use the existing Node 24 viewer install (run `npm ci` if absent), Python 3.12 and uv.
The [body lab](../../README.md) pins MuJoCo 3.3.7 and NumPy in its own environment.
First use downloads digest-checked BVHs from GitHub. Rendering additionally uses EGL
and FFmpeg with libx264 and drawtext.

```bash
source cloud/env.sh
./research/setup.sh
node research/mocap/inspect.mjs --export
P=research/.venv/bin/python
C=research/human-motion/experiment-c
$P research/body/evaluate.py
$P "$C/run.py"
$P "$C/check.py"
$P "$C/summary.py"
MUJOCO_GL=egl $P "$C/replay.py"
```

Open `artifacts/experiment-c/replay.mp4`. Half speed, front view, anatomical right
toward screen left. Compare clean, 10 and 23 N·s along the step at 92 ms.
Gold shows the intended ankle. Only the offline renderer loads recorded poses.
Keep generated recordings and sources local under ignored artifacts.

## What changed

The original [recovery](../../body/recovery.py) reproduced 10/12 stable pushes
versus 4/12 with fixed stance, including eight stable steps. That test starts
standing and lets measured balance trigger a step. Here both policies get a planned
cue at 400 ms and a lead side. This bypasses the trigger. Neither gets a push signal.
Both use the same hip, knee and ankle program, posture feedback, torque limits,
gravity, joint stops and 500 Hz contact solver. Only the controller clock changes.

* Hand uses elapsed time. Blend averages elapsed time and 370 ms times the running
  maximum of normalized outward ankle progress clipped to [0,1]. The hand program
  finishes extending by 370 ms. Both see a preprocessed future reference.
* Development used quiet starts. Direct progress alone reduced lateral error but
  fell on 83_55 in a cue-at-reset probe. Freeze the half blend before pushes.
* Test two clips × two directions × eight pushes. At 92 ms use ±10 and ±23 N·s,
  also ±10 at 236 ms and ±10 at 92 ms on lower grip. Use ground priority from
  [footing](../../body/transfer/footing.py) for both 0.85 and 0.30. Apply the
  existing right-shoulder impulse through the mass matrix. The only imposed
  velocity change is the disturbance. Simulate five seconds after cue.
* Prefer the blend only for lower mean 3D ankle RMSE without fewer completions.
  Completion requires stable finish, a qualifying lead flight in the first second
  and ≤12 cm ankle error at 450 ms. Flight uses the existing 40 ms, 1 cm clearance,
  3 cm horizontal test. A fall is pelvis below 65 cm. Stable requires no fall and
  final 500 ms with tilt ≤8°, pelvis ≥85 cm and speed ≤0.20 m/s. Standing only
  requires stability. These are provisional thresholds. Mirrored cases and repeated
  hand trajectories across clips are paired diagnostics, not independent samples.

## Findings on f56db29

| Pushed cases, mean unless counted | Hand | Blend |
|---|---:|---:|
| Stable / 32 | 28 | 28 |
| Fell / 32 | 4 | 4 |
| Completed / 32 | 6 | 5 |
| Ankle RMSE, 3D / lateral, cm | 15.58 / 8.92 | 13.83 / 6.68 |
| Hinge target RMSE, rad | .0476 | .0478 |
| Peak torso tilt including falls, degrees | 20.81 | 20.35 |
| Settling time from impulse, stable cases, s | 1.13 | 1.00 |
| Larger foot contact travel, cm | 6.83 | 6.06 |
| Neither sole touching, ms | 27.75 | 40.00 |
| RMS motor torque, N·m | 13.85 | 13.79 |
| Feedback call, µs | 14.58 | 14.78 |

One paired completion gained and two lost. All falls followed 23 N·s **along**
the step, on both clips and sides. Against the step the player often stayed
upright while missing the target. Both clean blend directions completed 83_66.
On rightward 83_55 the ankle missed by 14.1 cm despite settling. The timing
change cannot independently adjust height, reach or fore-aft motion.
Extra unsupported time also argues against treating this as natural gait.
Next test foot placement feedback from measured balance and ankle error on fresh
pushes before attempting a second plant or a kick. No gameplay or team inference.

Tracking covers cue through 450 ms, comparing ankle to normalized reference and
27 hinges to current controller targets. Travel integrates mean tangential speed
at active sole contacts for 500 ms. Support uses the same window. Settling starts
at the first continuously stable sample after the planned swing through the end,
relative to impulse (cue for clean), null if unstable. Torque and peak tilt span
five seconds. Effort is a proxy. Missing the middle 14% of samples or adding
seed-42 independent 1 cm Gaussian coordinate noise preserved clean completion
class on both right steps. Clean / gap / noise RMSE was 12.5 / 12.6 / 12.6 cm
and 12.8 / 12.9 / 13.1 cm respectively, scored against clean references.
No combined corruption and push claim.

Cloud AMD EPYC 9V45, four CPU quota, 16 GiB limit, ~30 GiB free disk, no visible
NVIDIA device. 77 runs plus two exact 50 Hz recording repeats took 32.11 s
for 426.6 simulated seconds (13.3× with diagnostics and frame collection,
excluding final JSON serialization and rendering). Peak process RSS including
serialization ~281 MiB. Controller timing includes stance and excludes preprocessing.
No neural inference, paid compute or training. Each clip's first pushed blend
recording repeated exactly in this environment.

## Handoff for video and replay

Run `$P "$C/run.py" --reference path/to/step.json` to write a separate
`artifacts/experiment-c/external/` suite. The two generated CMU JSON files
are examples. Supply **one cropped outward lead swing**, with reliable endpoints,
in anatomical coordinates. Use a right-handed world with +X left, +Y up, +Z
initial forward, calibrated floor and metric scale. No pixel input.

* Required metadata includes source, kind (observed, inferred or simulated),
  axes `left,up,forward`, units `m,s`, calibration description, leg_m (hip to
  knee plus knee to ankle), lead (left or right) and frames. Split sources
  with different provenance. Each frame has increasing `t` in seconds,
  `root` pelvis XYZ and `joints` mapping body names to XYZ origins, including
  `right_foot` or `left_foot` for the ankle. Use null for unknown values.
  Optional contacts map anatomical sides to booleans, ball is XYZ, confidence
  is [0,1] and sigma_m is positional uncertainty. Only the lead ankle drives
  timing. Skip null or low-confidence (<.5) samples, interpolate linearly,
  reject retained gaps over 200 ms. Missing endpoints shorten the crop.
* Reuse [marker calibration](../../body/retarget.py) after skipping the first
  250 ms. Crop 83_55 at 2.60–3.70 s and 83_66 at 3.00–3.75 s on that clock.
  Translate ankle displacement onto the physical ankle, scale to leg length,
  normalize lateral range to 36 cm and time to 450 ms, mirror lateral motion
  for the other side. Height and forward travel are evaluation targets only.
* Join metrics.json rows to motion.json trials by ID. Paths encode clip,
  direction (+1 left, −1 right), case (0 clean, then HELD order) and policy.
  Frames separate requested ankle and hinge radians, applied torque and simulated
  body positions. Corruption rows record the sensor input goal and score against the clean reference. Native qpos
  uses forward/left/up, root quaternion wxyz then hinge radians in listed order.
  Support and slip arrays are left then right. Push signs use positive left.

## Reuse decision

[MoCapAct](https://github.com/microsoft/MoCapAct) experts require dm_control's
CMU humanoid and matching snippets. Both sidesteps appear in the
[ALL index](https://github.com/google-deepmind/dm_control/blob/main/dm_control/locomotion/tasks/reference_pose/cmu_subsets.py),
outside LOCOMOTION_SMALL. Hugging Face model API requests for microsoft/mocapact-models
and facebook/metamotivo-S-1 returned proxy 403 even on retry. Expert availability
and CPU performance remain unverified. [Meta Motivo](https://github.com/facebookresearch/metamotivo)
uses HumEnv. Neither supplies compatible 27-motor torques directly.
[PhysicsFC](https://github.com/dongdong2222/PhysicsFC) and [PHC](https://github.com/ZhengyiLuo/PHC)
document Isaac Gym stacks and separate assets. [Soccer](https://github.com/google-deepmind/dm_control/tree/main/dm_control/locomotion/soccer)
provides an environment and [MJPC](https://github.com/google-deepmind/mujoco_mpc)
a planner. Neither establishes a ready sidestep expert here. Try native-body
inference first when weights are accessible. A learned policy for this exact
rig would need adaptation or training. GPU requirements for that remain unmeasured.

Experiment C only. Coordination checked at 38e33b92d94c68ce96c3c90715a6892daf056bcf.
No outstanding Experiment C orders. Preserve the gameplay and presentation boundaries.

The data used in this project was obtained from mocap.cs.cmu.edu. The database
was created with funding from NSF EIA-0196217. See [conversion and rights](../../mocap/README.md).
