# Real movement sample for measurement only

The [SkillCorner sample](https://github.com/SkillCorner/opendata/tree/4340d274572876239c154c90bc507a9b3250a656/data/bodypose) is a single counterattack in the second half of a Brisbane Roar versus Perth Glory game on 2024-12-21.
The [manifest](https://github.com/SkillCorner/opendata/blob/4340d274572876239c154c90bc507a9b3250a656/data/bodypose/MANIFEST.json) reports 309 poses in time and 143637 joint observations.
Use that phase as a stress test for the measurement, never as a general human distribution or clean ground truth.
Use only aggregate anonymous measurements from the open SkillCorner sample, not an animation of a named player.
Keep the raw data out of patches and do not download multi-gigabyte archives.
Use 25 Hz pose time rather than the 10 Hz tracking frame index.
Track which detections and joints exist on each sample.
The source describes uncertainty and relative vertical positions.
Use body-relative axes, several frames of continuity, coordinate-convention checks and a missing-data sensitivity test.
Do not infer absolute foot clearance, force, gaze, exact ball contact, pressure awareness or mental state from joint estimates.

Hypothesis for follow-up: among sustained runs, a change of travel direction may precede or lag a change of torso orientation.
Compare matching entry speeds and travel directions in a rendered player with comparable intervals of the observed athletes.
Include the ambiguity from left-right assignments, occlusions, interpolation, 25 versus 20 Hz sampling and the single phase.
Inspect duration, spatial support and opposing hypotheses before accepting a comparison.

## First verification

The exact public file is [sample_1925299_phase406.jsonl.gz](https://raw.githubusercontent.com/SkillCorner/opendata/4340d274572876239c154c90bc507a9b3250a656/data/bodypose/sample_1925299_phase406.jsonl.gz).
It occupies 1,926,895 bytes, SHA-256 eb10f537c5c3b3c80018d5670f16cb788b14a3529d0be0b36a077bd1b41aeb4a.
The time span is 12.32 s between first and last samples, with 4,953 observed player poses across 21 footballers and 143,637 joint estimates.
Twenty detected rows have no available joints.
Eighteen player tracks have a continuous 5 s interval.
The median reported p90_mae_cm is 12.62 cm for the left ankle, 12.48 cm for the right and 15.08 cm for the left big toe.
This is the median of the provider's uncertainty estimates.
It is not a recomputed error against hidden true positions.
A boot that is a few millimetres off the ball cannot be judged with this source.
The file is a local input only.
The verifier pose-input.py checks frame continuity, timestamps, joint totals and file digest.
The anonymous recount is pose-input.json.
