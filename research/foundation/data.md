# Motion evidence and the backward gait gap

A player's feet need to support the next action while the player moves in a direction that can differ from their facing.
A smaller pose error alone cannot prove improved support.
Keep the source capture, retargeted pose, desired motion, resulting boot motion and observed ball response separate.

## What exists at fa0d8af9

- I decoded the headers in public/motion.
  The 22-bone [rig](../../src/body/rig.ts) uses metres, X left, Y up, Z forward, with toes, hands, shoulders and three spine joints.
  [actions.bin](../../public/motion/actions.bin) has Idle at 30 Hz, Walk and both sidesteps at 60 Hz, and Jog, Sprint and Kick at 120 Hz.
  Strides are 1.44, 1.04, 2.24 and 3.20 m respectively for walk, lateral, jog and sprint.
  [Capture](../../assets/footballer/capture.ts) and [bake](../../assets/footballer/bake.ts) construct in-place gaits from CMU 16_47, 83_55, 16_36 and 143_01, mirror a sidestep, fit kick 10_01 and generate idle.
  The fast trial was retimed.
  The GLBs and editable Blender character are alternate representations.
- [recordings.bin](../../public/motion/recordings.bin) stores separate 120 Hz inspection takes 83_66, 83_55, 10_01, 11_01 with 643, 707, 772, 568 frames and root travel.
  Neither two kick references nor mirroring the striking leg supplies measured ball contact.
  The prior local trial on experiment/local-motion-trial adds 14 short fitted CMU stops and turns under ignored artifacts/trial, separate from these shipped files.
  Its comparison and Body Lab videos are renders.
  The user's goal replay illustrates camera angles and movement timing, with unknown rig, scale, capture provenance and redistribution rights.
  No external footage was copied into this study.
- [Human motion research](../human-motion/README.md) contains a hand-fit dribble, CPU video estimates, calibration and alignment checks, physical shoulder recovery, scheduled walking and a robot comparison.
  See [A](../human-motion/experiment-a/README.md), [B](../human-motion/experiment-b/README.md), [C](../human-motion/experiment-c/README.md) and the open study PRs 109-112.
  On B's first rendered kick view, the archived [measurements](../human-motion/experiment-b/metrics.json) report 11.3 cm mean pose error and 15.7 cm ankle error.
  A hand-fit video or an automatic detection is unsuitable as a precise contact label.
  In C, CMU ankle pacing improved tracking but lost a completed step.
  [MuJoCo player](../body/player.xml) and [G1](../g1-reference/README.md) have their own mechanics and frames.
  The overnight review branch contains additional research patches and evidence, outside the runtime.
- Existing data support cyclic travel and a relatively prepared right-foot swing.
  Missing coverage includes braking or turning with either leg already loaded, crossing steps, high-speed backpedalling and diagonal recovery, feints, changing support before a moving reception, interrupted strikes, follow-up touches and contested landings.
  A procedural controller can interpolate a supported range of stride lengths or change which leg leads.
  The library has no evidence for extrapolating those to a high-speed pivot or a struck ball.

## Offline ablation with real backward walking

Does playing the same subject's forward gait backwards reduce disagreement with a real backward gait?
Use the same cycle selection and ankle-based alignment for each variant.
Prefer a direction change only if paired ankle error falls on both subjects and knee and hand errors do not increase.
Budget five small pinned BVHs processed sequentially with Three.js on CPU.
One additional stride-scaling check was exploratory after seeing the initial distances.

Run from the repository root with Node 24+ and installed viewer dependencies.

```sh
node research/foundation/walk.mjs
```

The [probe](walk.mjs) downloads about 7.4 MiB once and checks SHA-256 on every use.
The [inspector](../mocap/inspect.mjs) validates finite transforms and exports full Y-up markers and source times under ignored artifacts/foundation/walk.
Each BVH says 0.00833333 seconds per sample.
Scale to 0.884 m leg length, skip 40 opening frames, center on the hip midpoint and smooth pelvic yaw over 25 samples.
Use successive ascending crossings of left-minus-right ankle fore-aft displacement, duration 0.65 to 2 s, and mean signed speed at least 0.4 m/s in the labelled direction.
Resample to 60 phase bins and compare all pairs of accepted cycles.
Select the best circular offset by two-ankle 3D RMS distance separately per pair.
At that offset also score knees and wrists.
The printed summaries average RMS across pairs.
They are optimistic pose distances given perfect offline phase choice.
They do not measure world slip, corrections, forces or the gameplay controller.

| Take | Cycles | Mean signed speed (m/s) | Mean cycle (s) |
|---|---:|---:|---:|
| 136_20 forward | 3 | 1.049 | 1.400 |
| 136_25 backward | 7 | -0.541 | 1.671 |
| 136_26 backward | 6 | -0.599 | 1.554 |
| 141_19 forward | 10 | 1.386 | 0.727 |
| 141_31 backward | 2 | -0.977 | 0.933 |

| Target | Forward (cm) | Time reversed (cm) | Reversed with known stride (cm) | Real backward 136_25 (cm) |
|---|---:|---:|---:|---:|
| 136_25 | 19.17 | 9.05 | 7.82 | excluded self |
| 136_26 | 18.70 | 8.77 | 6.59 | 4.75 |
| 141_31 | 21.81 | 16.74 | 15.56 | 16.25 |

For 136_26, reversing reduced knee error from 9.42 to 4.59 cm and wrist error from 4.77 to 3.47 cm.
For 141_31 the corresponding changes were 10.73 to 8.44 cm and 13.41 to 13.32 cm.
Playback reversal captures useful ordering but leaves substantial error.
A real backward example transferred poorly to the other person at a different speed.
Subject, speed and possible source clock differences are confounded.
The unusually short 141_19 cycle warrants timing verification before use.
The second person is a separate comparison, not an untouched test for the exploratory stride condition.

The generated variation multiplies only fore-aft ankle target offset by the ratio of target to donor absolute speed times cycle duration.
It assumes exact intended stride length and evaluates a target path only.
It need not be reachable and must never stretch the skeleton.
Do not ship any of these captures on this evidence.
Next, estimate feasible stride from current speed and step time on disjoint subjects and reject corrections that break leg reach, plant continuity or recovery.
Fit small relationships between signed approach velocity, heading change, current support, step duration and next foothold.
Keep multiple feasible examples per input and abstain outside observed ranges.

## Acquisition decisions

Source checks distinguish source code, model checkpoints, motion data and meshes.
No paid inference, uploads, GPU training, model agreements or external asset redistribution were required.
Only the pinned CMU trials were newly executed here.
Unless stated, absolute spatial accuracy, ground contact reliability and local throughput remain unmeasured.

- [CMU conversion notice](https://github.com/adventuring/mocap/blob/f80c3e254b375ed1ce5aa47cdcf62c46fb52a7cf/CMU/LICENSE-CMU-Mocap.txt#L162-L176) and [local rights review](../mocap/locomotion.md) support commercial project use with no direct resale of the recordings.
  Keep attribution and verify release terms before external distribution.
  The data used in this project was obtained from mocap.cs.cmu.edu.
  The database was created with funding from NSF EIA-0196217.
  These are real captures converted to a different rig with inferred toe endpoints, no measured pressure and imperfect timing.
- [100STYLE retarget](https://github.com/orangeduck/100style-retarget) offers real BVH/FBX locomotion under CC BY 4.0, including commercial adaptation with credit and change notices.
  Do not import the noncommercial Geno mesh.
  Verify each BVH frame interval, bind axes and metre conversion before reusing the CPU importer.
  Best for gait variability.
  [LAFAN1](https://github.com/ubisoft/ubisoft-laforge-animation-dataset) is CC BY-NC-ND 4.0 and unsuitable for distributing adapted game clips.
- [SoccerKicks](https://github.com/nayariml/SoccerKicks) declares CC0 data and MIT helper code.
  It provides 38 dead-ball examples inferred from monocular video with 25 keypoints and SMPL rotations.
  CPU analysis of annotations is feasible.
  Verify per-video timestamps, projection, global scale, video rights and body model rights separately.
  Use approach and recovery order only until independent calibration.
  [SoccerTrack v2](https://github.com/AtomScott/SoccerTrack-v2) has CC BY 4.0 dataset and MIT code.
  Pitch tracks and action labels can inform approach distributions, with no anatomical boot or force measurements.
  Neither supplies validated body templates here.
- [AI4Animation](https://github.com/sebastianstarke/AI4Animation) demonstrates learned phase embeddings for football dribbling in DeepPhase.
  Its earlier multi-contact example is basketball.
  Research or education project terms and CC BY-NC 4.0 captures exclude unrestricted commercial reuse.
  Read the method, avoid importing Unity content or models.
  [Motion Matching](https://github.com/orangeduck/Motion-Matching) is MIT code.
  Inspect data permissions separately.
  [Learned Motion Matching](https://theorangeduck.com/media/uploads/other_stuff/Learned_Motion_Matching.pdf) addresses database scaling and memory at the cost of training.
  Neither algorithm supplies missing examples or guarantees feasible foot forces.
- [Kimodo](https://github.com/nv-tlabs/kimodo) is Apache-2.0 code.
  [SOMA-RP v1.1](https://huggingface.co/nvidia/Kimodo-SOMA-RP-v1.1) is marked commercial-ready under the NVIDIA Open Model License, unlike the [SMPL-X RP](https://huggingface.co/nvidia/Kimodo-SMPLX-RP-v1) research checkpoint.
  The [model license](https://huggingface.co/nvidia/Kimodo-SOMA-RP-v1.1/blob/main/LICENSE) distinguishes outputs from derivative models and disclaims NVIDIA ownership of outputs.
  Distributing the model requires the license and attribution notice.
  Check Cosmos terms where applicable and clear third-party SOMA assets separately.
  The [constraints](https://github.com/nv-tlabs/kimodo/blob/main/docs/source/user_guide/constraints.md) use metres and Y up.
  [Output](https://github.com/nv-tlabs/kimodo/blob/main/docs/source/user_guide/output_formats.md) has 30 Hz SOMA motion, 30 internal to 77 exported joints, root and four heel/toe contact labels.
  BVH converts metres to centimetres.
  Generation is kinematic, with no measured ball contact or pressure.
  Its roughly 17 GB full-GPU recommendation and NVIDIA test stack do not establish a local Mac workflow.
- [GVHMR](https://github.com/zju3dv/GVHMR) estimates camera and global SMPL poses.
  The [current license](https://raw.githubusercontent.com/zju3dv/GVHMR/main/LICENSE) requires advance registration for organizational or commercial projects and excludes commercial entertainment animation.
  Registered body assets and CUDA dependencies add barriers.
  The [Mac fork and WHAM review](../human-motion/experiment-b/TOOLS.md) documents separate restrictions.
  Preserve input presentation timestamps, inspect world axes and calibrate against a known floor before conversion.
  [DeepMotion](https://www.deepmotion.com/pricing-animate3d) is cloud video estimation, with personal noncommercial free use and tier-dependent output rates.
  Avoid uploads and assume no resale rights.
  Prefer the existing CPU MediaPipe test for rough timing only.
- [Physics-based soccer juggling](https://www.cs.ubc.ca/~van/papers/2022-SIGGRAPH-juggle/index.html) is evidence for combining skills under dynamic constraints.
  [MaskedMimic](https://research.nvidia.com/labs/par/project/maskedmimic.html) is relevant to tracking partial observations.
  Use these as research comparisons only.
  No rights, rig compatibility or 22-player budget have been established for their assets.
  Existing CPU MuJoCo is the lowest-friction local check for generated target feasibility.

## Validation before promotion

Retain source hash, version, permission, performer, skeleton, units, handedness, original times and full root transform.
Map anatomical axes and length ratios once, store target local rotations beside root motion and retain original and fitted trajectories.
Detect probable support using low and slow heel or toe intervals with separate entry and release thresholds and confidence.
Handle heel roll, multi-support and flight explicitly.
Check planted slip, toe contact timing, root speed, acceleration, limb reach, angular jumps, joint limits, self-intersections and visual mismatches before and after fitting.
Use known ball tracks only when the clocks and coordinate frames align.
Reject uncertain identities and impossible contacts.
Sweep speed, turn angle, entry phase and ball offset separately and jointly.
Reserve other actors and unseen action sequences before tuning.
Keep rejected clips and reasons in an offline manifest.
Only promote reproducible assets that improve matched held-out final poses without sacrificing physical outcomes or runtime budgets.
