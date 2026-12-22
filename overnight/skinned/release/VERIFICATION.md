# Verification and reproduction

[Start with the result and viewing controls](HANDOFF.md).
Use the [guide](guide.json) for the movie and [feedback history](feedback.json) for all eleven rounds.
The [protocol](protocol.md) and [initial checks](checks/baseline.log) record the limits and the exact starting evidence.

## Scope

The local release work started on 22 December 2026 at 10:13:47 UTC.
The deadline was 11:31:47 UTC.
This cycle used the existing isolated checkout at `$EXPERIMENT_CHECKOUT`.
HEAD is `fa0d8af952a83b95c6d4e3617247448be6d6aa90`.
Only `research/phase1/release` contains the new source.
This exchange folder holds generated pages, media, evidence, automation and patches.
The original [player](../HANDOFF.md), [stance](../stance/HANDOFF.md), [recording](../../feet/follow-through/HANDOFF.md) and [hardware route](../../watch/HANDOFF.md) are controls.
The support evidence already contains its own test and source history.
There was no new run of the game, seed, live duel, 11v11 validation, publication or shared install.

## Choose one source route

| Starting tree | Apply | Checked result |
| --- | --- | --- |
| Reviewed base fa0d8af | [Complete patch](stance-release.patch) | 91 paths with the exact frozen 65-file prefix |
| After [the saved stance patch](../stance/stance.patch) | [Increment only](stance-release-increment.patch) | 26 new source and test files |

The current checkout already has the changes.
The full patch contains the previous 11-file feet change, the skinned viewer, the support study and this one increment.
The new increment touches no gameplay source.
The HTML input template contains placeholders.
No compiled page, captured image, movie, generated bundle, private path or dependency installation is part of that increment.

The [patch builder](patches.py) verified the reviewed base, source digests and prefix bytes first.
It used a private index and temporary object directory, strict whitespace checks and forward and reverse application.
Both routes produced tree `4eeac9d7d0d75ff27a9b207861b664172d56f33c`.
Both reversed to the reviewed base.
The private tree is an identity check and is not a published commit.
The [audit](patch-audit.json) contains the real index checksum, file digests and patch sizes.
The real index stayed byte-identical during this test.

## Reproduction

The new README inside the increment gives the individual Node invocations.
Work from the project root with the reviewed dependencies already available.
Set FEET to the directory containing the original [trace archive](../stance/inputs/traces.json.gz) and out to a fresh folder outside the repository.
Use the approved single-slot wrapper for each command.
No server, local installation or network fetch is required to build or open the file.

~~~sh
B=research/phase1/release
trace="$FEET/traces.json.gz"
node --single-threaded "$B/pack.mjs" "$trace" "$out/Stance.html"
node --single-threaded "$B/timeline.mjs" "$trace" "$out/timeline.json" "$out/repeat.json"
node --single-threaded "$B/controls.mjs" "$out/Stance.html" "$out/timeline.json" "$out/controls.json"
node --single-threaded "$B/frustum.mjs" "$trace" "$out/frustum.json"
~~~

Node 26.15.0 and the existing Vite build produced one embedded module.
The packer checks the archive, existing actions binary, inspection digest, script syntax, content policy, HTML references and bundle dependencies.
[Two builds](checks/preflight.log) matched the same 1,343,086 bytes.
The [frozen manifest](before-capture.sha256) identifies the source, timeline and page at capture.
The subsequent guide exporter and README do not enter the built module.
[The targeted suite](checks/regress.log) passed 45 tests, including a false marker change of 1 mm and a false guide shift of 10 mm.
Project TypeScript also passed.
The [command list](regress.sh) sets single test concurrency.

## What failed and what changed

1. The [existing moving cameras](prior.json) displaced the fixed point by at least 114.49 pixels over the plant.
   The close-up now locks to the existing anchor with a real 40 cm reference.
2. The [first tight framing](angles1.json) lost the entering stride boot by 25.76 pixels at step 108.
   Widening the view from 52 to 62 cm left 24.75 pixels for the shoe and 29.64 for the sphere.
   The [revised angle](wider.json) shows a 5.38 pixel gap at the impulse.
   Its [mirrored test](mirror.json) shows 5.10 pixels.
   The camera ray between the nearest shoe point and the sphere is clear on each side.
3. The initial [normal-speed cut](frustum.json) kept only 5 of 34 full spheres in frame per side.
   The [flight comparison](follow.json) checked both sides of the runner against all player triangles.
   The existing Player Lab tracking camera from the support side retains all 68 normal-speed ball frames.
   The [first edit](rounds/first-cut/timeline.json) remains separate.
4. The candidate fails the unplanned toe test on both sides.
   The signed skin gap reverses while the original impulse, ball path and its timing stay fixed.
   No cleanup was applied to either pose.

The [final camera check](frustum-final.json) includes all 330 film frames, 303 halfway samples inside moving shots and 1,588 extra viewpoints in source time, each tested on both models in four viewport shapes.
The 17,768 projected subjects met their camera-specific bounds.
The fixed plant, high miss and opposite-toe cameras remained stationary.
Every boot and guide stayed in its required region.
On the film support view the minimum margins are 33.80 pixels for the boot and 37.72 for the ruler.
The [additional check](all-guides.json) tested 698,544 finite rays from eight panel shapes to all tick centres and corners against the six recorded ball paths at one-eighth steps.
It found no intersection.
Those are interpolated checks of existing recordings.

## Independent time and geometry checks

The [repeat run](repeat.json) compared 14,520 bone matrices and 1,269,840 skinned boot points with the frozen stance samplers on the 330-frame edit.
Both maximum errors were zero.
All 330 signatures agreed in a second forward pass, reverse order and a fixed permutation.
All 24 cold visits to cut endpoints and key frames agreed.
The [controls check](controls1.json) used the HTML's embedded data and the source event handlers with headless Three poses and no drawing context.
It covered six case reloads, 32 playback windows, the full edit and all 330 backward seeks.
The data came from the same archived 120 Hz runners and independent delivery integrations.
No raw frame or fraction was replaced by the nearest video time.

## Hardware

The shared [wrapper](run.sh) registered each job with agent-process, a 39 second TTL, the shared limiter at priority 16 and single-worker settings.
It attached the existing dependencies temporarily and removed only the link it created.
The [admission ledger](cpu.jsonl) charges the larger of wall and child CPU time for each admitted job.
The [preflight](checks/preflight.log) verified VideoToolbox hardware encode and decode without making a movie.
The [capture log](checks/hardware1.log) records zero active temporary captures before launch and after shutdown.
The owner's Chrome process remained separate.
The slot was released after one private browser and no retry.

The [hardware receipt](hardware-1.json) records one offline Chrome file context, Apple M4 Pro Metal, enabled WebGL, no external request or console error, and no software graphics fallback.
The inherited guard watched load, pressure, thermal conditions, time and child CPU.
The capture guard measured 19.82 seconds of wall time, 8.79 CPU seconds at its last sample and a peak 1,182 MiB resident set.
Each pane had an independent 22-bone skeleton and the same 13,451-vertex geometry.
Only the selected skeleton rendered in each viewport.
The observer checked the opaque depth-writing grass and player, the pitch contact shadows and the actual skinned world vertices.
Across 725 observed poses, including 660 film views, the largest world-point error was 1.03e-12 mm over 50,750 checks.
Ball centre and camera errors were zero.
All 71 triangle witness readings agreed to better than 1e-12 mm.
Direct file reload recovered the mirrored wrong-foot instant.
The 1200 by 750, 1024 by 576 and 390 by 844 viewports had no reported overflow.
The phone-sized check used desktop Chrome.
Other browsers and physical phones remain untested.

The [video capture](capture.sh) sampled the page's film slider and encoded with h264_videotoolbox, allow_sw 0 and require_sw 0.
The [decoder run](checks/decode.log) required and verified hardware decoding.
It delivered 330 pictures and checked 330 presentation timestamps.
The four empty sample markers contained no video data.
The [packet check](checks/guide.log) also matched each presentation time and duration to the source map.
All fourteen saved decoded frames were inspected, including both ends of the hold.
The [luma evidence](film/luma.csv) samples all nine ticks in both panes for each of 120 macro frames.
Even the [weakest tick](film/visibility.json) was 100 luma units above the brighter of the two grass samples eight pixels away.
This is a legibility check, with no physical conclusion from pixels.

The [final checks](final-check.json) record time, accounting, unchanged source and prior outputs, document links and deliverable hashes.
Verify the durable files with [SHA256SUMS](SHA256SUMS).
Do not rerun capture without a newly authorized exclusive hardware slot.
