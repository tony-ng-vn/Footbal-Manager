# External movement probes

The question is whether the game can use an independent movement as a timing and coordination reference.
Compare a complete single kick to a fitted human take, keeping the root path and capture timing intact.
Use the right toe's peak 3D speed as an alignment landmark.
Report preparation and recovery separately, and never infer ball speed or success from this landmark.
For other formats, inspect one small offline example per source.
Require a known clock, metric geometry, joint mapping, source rights and independent contact validation before treating any sample as physical evidence.

## Real kick

[human.mjs](human.mjs) decodes the existing [CMU 11_01 fit](../mocap/README.md) through the production inspection reader and all 22 rig joints.
The normal runtime kick derives from a different take, 10_01.
The conversion preserves the original root translation and timings, with one constant rotation about vertical to put net travel along positive X.
The output is 568 samples at 120 Hz, or 4.725 s between endpoints.
The right toe base peaks at sample 379 (3.158 s) at 18.23 m/s.
The left sole is approximately 1.3 cm above the fitted floor then.
This is a left-support candidate, with no independent pressure or ball data.
The [conversion notice](https://github.com/adventuring/mocap/blob/f80c3e254b375ed1ce5aa47cdcf62c46fb52a7cf/CMU/LICENSE-CMU-Mocap.txt) describes research and commercial project use.
Do not resell the recordings.
No new source footage or binary data are committed.

| Frames, end excluded | Mean hip horizontal speed m/s | Hip vertical excursion cm | Peak shoulder versus hip yaw degrees | Widest hand span m |
| --- | ---: | ---: | ---: | ---: |
| 240 to 336 | 1.48 | 9.2 | 10.7 | 0.94 |
| 336 to 379 | 2.73 | 11.4 | 18.8 | 1.17 |
| 379 to 420 | 0.82 | 18.2 | 42.4 | 1.15 |
| 420 to 540 | 0.32 | 9.9 | 42.6 | 0.83 |

Subtract the signed horizontal orientation of the hip joint pair from that of the upper arm origins, wrap and take the largest absolute value in the interval.
Measure span between wrist points in 3D.
The pelvis slowed sharply while the torso and hips continued rotating relative to each other.
The hands widened before the fastest swing and narrowed later.
A pose driven by instantaneous root speed alone will miss this lag.
A persistent turn and balance response through the support exchange is worth testing.
The fitted root height comes partly from foot clearance reconstruction and the retargeting errors documented in the mocap study can be substantial.
A single example cannot calibrate universal gains, establish actual torques or identify the precise impact frame.

## Other external examples tested

- **Generated footage.** [human-video.swift](human-video.swift) runs Apple's local Vision body detector.
  I inspected a one-frame-per-second contact sheet of the supplied 10 s, 24 fps Gemini clip.
  The player widens the stance before the ball arrives, turns through the reception and pursues the ball with the torso pitched forward.
  Vision at 4 Hz returned the pelvis and both ankle landmarks at confidence at least 0.5 in 40 of 40 samples and the hands in 39 and 37 respectively.
  These are normalized 2D observations.
  Detection confidence cannot distinguish a correct support foot from a left-right swap during the turn.
  The moving camera, unknown scale, synthetic motion and absent depth make this useful for staging and timing only.
  Nothing was uploaded.
- **Kimodo.** The pinned [SOMA example](https://github.com/nv-tlabs/kimodo/tree/e1c219c99b4b94ba48be1fb6a1cbc64ecee4c954/kimodo/assets/demo/examples/kimodo-soma-rp/05_root_path) is an existing generated slow forward walk with a path constraint, seed 42.
  I decoded 300 frames over 10 s, checked finite positions, and mapped the [30-joint order](https://github.com/nv-tlabs/kimodo/blob/e1c219c99b4b94ba48be1fb6a1cbc64ecee4c954/kimodo/skeleton/definitions.py) into the rig's 22 landmark slots.
  The hip traced 11.89 m horizontally and ranged 7.12 cm vertically.
  For each ankle or toe tagged continuously in contact across adjacent samples, median horizontal speed was 0.079 m/s and p95 was 0.178 m/s over 458 pairs.
  Off-contact pairs had median 2.22 m/s.
  Rolling feet can legitimately move these landmarks while planted.
  This establishes a way to test candidate motion and support labels, without assuming contact truth or compatible bind rotations.
- **AI4Animation.** I fetched the first 37,440 bytes of the pinned [DeepPhase dataset](https://github.com/sebastianstarke/AI4Animation/tree/98aff6c87d73e4af0cbf50df2586f58532475662/AI4Animation/SIGGRAPH_2022/PyTorch/PAE/Dataset).
  The [training reader](https://github.com/sebastianstarke/AI4Animation/blob/98aff6c87d73e4af0cbf50df2586f58532475662/AI4Animation/SIGGRAPH_2022/PyTorch/PAE/Network.py) specifies 60 Hz.
  Reshaping 120 rows to 26 triples yielded finite values throughout, RMS 0.106, with 76 of 78 channels varying.
  The numeric block alone has no explicit world root transform, boot-ball event stream or verified football action label.
  It cannot directly drive the rig.
  The educational and noncommercial data terms are a separate constraint.

These probes test existing model outputs or training data, not fresh Kimodo synthesis or DeepPhase training.
PyTorch, Kimodo and cached weights were unavailable in the local research environment.
The [licensing and hardware review](data.md) distinguishes project code, model and data terms.
No external learned model was added to the game.

## Repeat locally

Run from the experiment checkout with Node, the local macOS Swift toolchain and Python with NumPy.
The final script verifies pinned asset hashes and writes only ignored research outputs.
The video probe requires the original file and can be skipped when absent.

```sh
mkdir -p artifacts/foundation
node research/foundation/human.mjs
swift research/foundation/human-video.swift "$VIDEO" > artifacts/foundation/human-video.txt
python3 research/foundation/human-sources.py
```
