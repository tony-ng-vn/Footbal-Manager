# Movement evidence manifest

Use the links below in a full checkout or open the file on GitHub and choose Download raw file.
All nine review films are included as ordinary MP4 files.
The [checksums](SHA256SUMS) cover these films, the saved numerical evidence, natural passage metadata and the principal source assets.
Verify from the repository root with (cd review && shasum -a 256 -c SHA256SUMS).
See [REVIEW.md](../REVIEW.md) for the commands and exact reference revisions.

## Watch

| Film | Time | Source and interpretation |
| --- | ---: | --- |
| [Character comparison](video/mesh.mp4) | 15.8 s | Production actor and grounded experiment. Brake and redirect at 0 s, receive and attempt to carry at 5 s, then moving strike with CMU 11_01. |
| [Character comparison at quarter speed](video/mesh-slow.mp4) | 63.1 s | Same samples with slower presentation. Recreate with ffmpeg -i mesh.mp4 -vf setpts=4*PTS -pix_fmt yuv420p mesh-slow.mp4 in a fresh output directory. |
| [11v11 Broadcast](video/broadcast.mp4) | 12 s | Seed 42, original motor and grounded forecast. Both have the previous direction-aware gait. Autonomous outcomes and tracking cameras can diverge. |
| [Joint views](video/film-normal.mp4) | 20.8 s | Same three drills plus home-9. Reconstructed segments from final joint coordinates, with a fixed lower view. |
| [Slow joint overlays](video/film-slow-overlay.mp4) | 83.0 s | Orange denotes motor support. It does not certify ground contact. |
| [A/B/C](video/comparison.mp4) | 36.8 s | Historical continuous drill with current-at-the-time, explicit selection and motion matching. Scripted ball path. |
| [Backward gait](video/normal.mp4) and [slow version](video/slow.mp4) | 10.4 and 37.2 s | Longest retreat, largest adverse change and a strike from seed 83167. Use the gait review page for synchronized source samples. |
| [Body Lab kick](video/body-kick.mp4) | 7.8 s | Body Lab inspection, separate from autonomous play. |

Additional prior evidence includes [physical walking](../research/human-motion/evidence/walking/walk.mp4), [balance](../research/human-motion/experiment-c/mpc/balance/replay.mp4) and [recovery planning](../research/human-motion/experiment-c/mpc/windows/search.mp4).
See the [prior studies](../research/human-motion/README.md), [body transfer](../research/body/transfer/README.md), [contact research](../research/contact/README.md) and [overnight source catalog](../overnight/SOURCES.md).
Links inside archived records describe their original trees and may require the full overnight parent.

## Inputs

- [Rig](../src/body/rig.ts), [procedural kit and player](../src/body/footballer.ts), [Blender source](../assets/footballer/footballer.blend), [standard GLB](../public/models/footballer.glb) and [tactical GLB](../public/models/footballer-tactical.glb).
  The player uses a 22-joint skeleton with Y up.
- [Runtime clips](../public/motion/actions.bin) contain Idle, Walk, Jog, Sprint, SideLeft, SideRight and Kick.
  [Capture](../assets/footballer/capture.ts) and [bake](../assets/footballer/bake.ts) include CMU 16_47, 83_55, 16_36, 143_01 and 10_01, generated idle and reflection.
  See [inventory](../research/foundation/data.md) for retiming and rights.
- [Inspection recordings](../public/motion/recordings.bin) preserve four 120 Hz examples, 83_66, 83_55, 10_01 and 11_01.
  [Human extraction](../research/foundation/human.mjs) reconstructs the comparison from 11_01.
- The A/B/C importer retrieves 16_08, 16_57, 16_37 through 16_44, 16_51 through 16_54 and two kick references.
  Use [get.mjs](../research/trial/get.mjs) and [bake.mjs](../research/trial/bake.mjs).
  The 14 turn and stop clips supplement the game's actions in that trial only.
  See the [CMU conversion and licensing notes](../research/mocap/README.md).
  Raw external takes, generated cache files and toolchains are excluded.
- [Passage metadata](natural/moves.json) and [paired inputs](natural/inputs.tsv) belong to the alternate 12cfcf7f tree.
  Match filenames by appending .bvh to each clip name.
  The original artifacts/natural cache was outside Git.
- [Human probes](../research/foundation/human.md) describe the pinned Kimodo example, DeepPhase input sample and local Apple Vision command.
  The supplied Gemini video is private synthetic reference material and is excluded.
  The original is required to reproduce those particular 2D detections.
  A substitute local video exercises the tool but will produce different results.

## Saved runs

[Measurements](measurements) are historical snapshots rather than continuously updated benchmark claims.
The gait study uses [paired CSV](measurements/results.csv), base and final drills and broadcast timing files.
[Turn traces](measurements/turn.json), [controlled forecasts](measurements/forecast.json), [live first-hit results](measurements/live.jsonl) and [causal replays](measurements/causes.json) retain failed cases.
The [grounded comparison](measurements/ground-results.json) and [repeat](measurements/verified-ground.json) contain 48 summaries each.
The files round1, round2, round3 and release are intermediate diagnostics with different sample sets.
[Whole-body measures](measurements/coordination.log) compare the fitted reference, historical actor and candidate.
[Trial costs](measurements/final-bench.jsonl) and [quality](measurements/quality.json) use [trial definitions](../research/trial/README.md).
The profile, browser, node and search files accompany the [compute study](../research/foundation/compute/README.md).
