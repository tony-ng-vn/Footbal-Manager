# Verification and reproduction

[Read the decision](HANDOFF.md) or [locate the exact impulses](REPLAY.md).
The mechanism was frozen after round 8 and before the delivery and pressure challenges.
The [protocol](protocol.md), [selection](selection.md), [source digests](freeze.sha256), [floor sensitivity plan](turf-plan.md) and [22 feedback records](feedback.json) show the order of decisions.
The later floor test refines the interpretation without selecting a different pose.

## Apply one source route

Use an isolated checkout at `fa0d8af952a83b95c6d4e3617247448be6d6aa90`.
The current study checkout already contains the changes.
Do not apply any of them again here.

| Starting state | Choose one patch | What it provides |
| --- | --- | --- |
| Reviewed base | [stance.patch](stance.patch) | All 65 files, including the exact 11-file feet and 18-file viewer prerequisites |
| Earlier complete [skinned.patch](../skinned.patch) already applied | [stance-increment.patch](stance-increment.patch) | All 36 additional files, including the placement hook, optional track, measurements, replay builder and tests |
| Same earlier viewer, minimal experiment only | [stance-core.patch](stance-core.patch) | Only the placement hook, stride track and seven core tests |

The two increments overlap and are alternatives.
Use `git apply --check --whitespace=error-all` on the chosen file before applying it.
No checkout, index or commit is needed to watch the saved HTML.
The full patch starts with all bytes of the earlier viewer patch, which starts with the frozen feet patch.
The [patch audit](patch-audit.json) records every file hash and the exact Git trees.
A temporary private index and object store applied and reversed the complete, stacked and core routes with strict whitespace checks.
The first two produced the same tree, `f62c6a07826e08b748b1725287324442ea42dbb1`.
The real index stayed unchanged.
No generated pages, motion files, fixtures or media are in the patches.

| Artifact | SHA-256 |
| --- | --- |
| Full source | `b33c7542b212bbea9d9b54be05d923e0d285bcb53a61cd8bd1d90c131bac2230` |
| Increment | `29ffd0d0a21e07bb7ce60f965163d816f09dca05cc77d83e767d8f673aa32f17` |
| Core | `c377b583348b80bac3f1e5c978a74e9c1840433ff3babfa80465873a3cface5f` |
| Diagnostic HTML | `86327e64060e9c818c8a8f39f2ff1aef2c6f0d3138542833109e4f5919ad359d` |
| Earlier complete lab | `f4f94fee9298cdd667ff3d6849989cf4a6aa241c5fbd6491b2ce6b1fa8648abb` |
| Frozen feet prerequisite | `3a0118596ed1c6371522a02dba4c9dc96265e4de3badd937fa5d2fd2668976e5` |

## Repeat the checks

The patch includes a portable source guide at `research/phase1/stance/README.md`.
It covers exporting the original fixed cases, running tests and building into a new external directory.
The reference runtime is Node 26.15.0 with the project's existing dependencies and generated motion.
The [input manifest](inputs/SHA256SUMS) fixes the two-foot archive, generated motion, previous marker and skin readings, archived exchanges and original pressure pose controls.
The last two inputs are required only for the separate pressure comparison.
The offline HTML contains everything it needs.

For the local overnight environment, use the repository root and the following commands individually, only with an available budget.
Each admitted job uses [the local runner](run.sh), agent-process with a 34 second limit and the existing shared low-priority limiter.
The [time accounting](timed.py) records the larger of elapsed time and child CPU inside the slot and removes its own temporary dependency link.
The guard leaves a reserve before the 95 CPU second cap.
The [ledger](cpu.jsonl) contains every charged job, including unsuccessful checks.
This cycle used one slot, no server, no installation, no parallel test workers, no hardware or software renderer and no browser.
The previous hardware assignment does not cover this new file.

```sh
S="$HOME/Downloads/Football-phase1/skinned/stance"
bash "$S/run.sh" core bash "$S/core-only.sh"
bash "$S/run.sh" regression bash "$S/regress.sh"
bash "$S/run.sh" offline python3 "$S/reproduce.py" offline
bash "$S/run.sh" controls node --single-threaded research/phase1/stance/controls.mjs "$S"
bash "$S/run.sh" stance python3 "$S/reproduce.py" stance
bash "$S/run.sh" geometry python3 "$S/reproduce.py" geometry
bash "$S/run.sh" pressure python3 "$S/reproduce.py" pressure
bash "$S/run.sh" roll python3 "$S/reproduce.py" roll
```

The commands above describe the runs already completed.
A new project should account for its own allocation instead of resetting this study's ledger.
[The reproducer](reproduce.py) uses a disposable output directory per group.
It checks the input and mechanism digests before comparing each rebuilt artifact byte for byte.
The archived comparison inputs are read-only.
[The collation script](report.py) cross-checks the routes, nearest faces, actual heights, chord sums, coverage and impulse counts across the saved files.
Run it as `bash "$S/run.sh" report python3 "$S/report.py"` to verify [the compact summary](summary.json) and [paired table](stance-window.csv) without generating new poses.
In that table, distance fields are in mm, the chord ends at the stated step and empty cells denote an unavailable plant or chord.
The flags named within0.01mm use a threshold of 0.01 mm.
The Kick blend column is an animation coefficient.
[The original export and offline rebuild](checks/rebuild-offline.log) matched the compressed traces, both CSV files, the plot, the entire HTML, its audit and the complete event index.
The [stance](checks/rebuild-stance.log), [geometry](checks/rebuild-geometry.log), [pressure](checks/rebuild-pressure.log) and [roll](checks/rebuild-roll.log) groups matched too.

[All 42 scoped tests and the project TypeScript check](checks/regress-final.log) passed.
This covers the original body tests, fixed export, skinned lab and 15 stance tests.
[Seven core tests](checks/core-only.log) also passed with a module guard that rejects other study imports.
The original full match suite was outside this experiment.
A single-file TypeScript invocation had missed the meshopt declaration.
The full project configuration restored it.

## Challenges and controls

- [The original sole probe](checks/baseline.log) retained its own guards.
  A byte comparison against the earlier owner's result differed on the Node version.
  [The independent field comparison](checks/version.log) found zero numerical differences.
  The original probe, controls, compressed inputs to failed comparisons and first attempts are under `history/`.
  The chronological logs named in the feedback are under `checks/`.
- [The first failed test](checks/red.log) reproduced the opposite-leg issue.
  In the first diagnostic I accidentally changed the previous stride endpoint while translating a detached comparison.
  Copying each point fixed this and left the baseline measurements unchanged.
  Use [the corrected diagnosis](diagnosis-corrected.json) and [corrected run](checks/cycle1-corrected.log).
  The earlier values remain identified in round 1.
- [The anchor tables for the right](anchor-Right.csv) and [left swing](anchor-Left.csv) contain 162 anchored rows each.
  Each row records fitting, goal, original and stride world landmarks, floor, reach, lock, angle and error.
  The field named weight is the animation Kick blend coefficient.
  It has no force interpretation.
  A separate [source check](checks/source.log) compared every actual skinned vertex to ordinary gait on the opposite leg and to the original on the requested leg.
- Forcing the unrolled base exactly to the recorded anchor introduced a release discontinuity of 0.718 / 0.757 mm.
  It improved one side and worsened the mirror.
  [That trial was rejected](checks/cycle3.log).
  The [landmark-only inverse](checks/cycle7.log) also caused a switch jump up to 1.146 mm and 2.48 degrees.
- Evaluating the ordinary mixer directly on fractional gait clocks against linearly interpolated ankles produced [480 Hz bounds of 5.319 / 5.247 mm](checks/cycle4.log).
  Interpolating the two rotations between the archived endpoints cut them to 1.729 / 1.583 mm.
  Interpolating at exactly zero had normalized a quaternion and changed a matrix by 3.5e-18.
  Exact keys now return the original values.
  [The single animator](checks/cycle8.log) reproduced the two-animator control across 42,284 matrices and 1,848,964 vertex comparisons.
- [The final motion and negative controls](stride-challenge.json) retained all 125 samples per side within 3 mm at 480 Hz.
  The upper limits were 9.169 / 9.160 mm.
  A 1 mm criterion loses three / four samples.
  A synthetic 2 m goal displacement in detached copies produces over 1,491 mm of reach deficit, zero covered endpoints and one failed chord per leg without stretching.
  A fixed pivot and a known 5 mm translation test the material calculation.
- [The full stance data](stride.json) include both actual skins' near-ground points, each held interval, movement on every chord, event errors, anatomical measures and unchanged matrices.
  [Switch probes](stride-switches.json) check both limits of every anchor and blend edge.
  [The separate floor partition](turf.json) retains all 31 chords, including every transition outside each tighter tolerance.
  It uses the original 3 mm material test.
  [The strict test](roll.json) also tightens the material itself.
- [Every delivery](deliveries.json) was tested after freezing, including the untouched wide misses, heel-first, late and repeated contacts.
  Both wrong-foot cases fail.
  [The point and shape calculation](checks/collision-fixed.log) shows why saving the measured ball is important.
  There are no visually corrected impulses.

## Stability and a different motion

The paired values below give the right swing then the left swing.
Joint speeds are peaks of local rotations between 120 Hz samples on the opposite limb over the whole recording.

| Opposite-leg measure | Original | Stride |
| --- | ---: | ---: |
| Knee peak in degrees per second | 1821.65 / 2092.68 | 723.99 / 672.41 |
| Foot peak in degrees per second | 789.02 / 836.97 | 889.26 / 877.92 |
| Least knee flexion in degrees | 3.555 / 3.555 | 15.137 / 17.624 |
| Largest extension as fraction of length | 0.99952 / 0.99952 | 0.99129 / 0.98820 |

Foot angular speed increased, as did some toe displacements just after release.
The restored knee stayed forward with minimum heading projection 0.9981.
No knee flipped, no leg length changed by 0.000004 mm or more and no boot breached the 0.1 mm penetration tolerance.
The largest sampled switch limit difference was about 0.000043 mm.
These continuity checks cannot establish comfortable acceleration.

[The first pressure pair](pair.json) holds the archived 9868503 active and stride cases on both sides with a second runner.
The four affected bounds went from 33.03 to 38.87 mm down to 1.50 to 1.89 mm.
[The archive-wide check](pressure.json) includes that pair.
Its 16 recorded examples contain 29 actor appearances but only 18 distinct trusted body paths.
Eight were ordinary controls.
Of the ten affected spans, nine were complete and one ended at the validity boundary.
The frozen change improved all ten lower bounds from 33.034 to 124.408 mm down to 0.802 to 1.887 mm.
Coverage rose from 290 to 294 of 294 affected samples and from 2,557 to 2,561 of 2,561 across all spans.
No new penetration, knee flip or unintended overlap appeared at tested events.
Peak ankle angular speed rose from 881 to 938 degrees per second.

[The pressure summary](checks/metrics.log) includes 980 unchanged archived control readings, 4,080 poses and 73,440 unchanged joint matrices.
Two impulses were excluded at or beyond the invalid boundary.
The 22 trusted impulses have unchanged struck-shoe gaps.
Eleven already have separation up to 12.24 mm.
These poses challenge generalization to a different run with an opponent, without providing a new independent match success rate.
The pressure code in the [increment](stance-increment.patch) reads observations and poses from the archive and checks each record remains identical.

## Offline verification limits

[The audit](offline.json) extracted the two assets from the 1,339,536-byte HTML, checked the module syntax and all 28 surface readings and summaries, and exercised 988 fresh versus reordered seek comparisons.
The headless pose bindings produced 1,976 evaluations, 22,724 matching matrices and 1,900,912 matching skinned vertices.
The script bundle itself was not run in a browser.
[The Node control check](checks/portable-controls.log) exercised the original source handlers with values read from the saved page, the real skinned poses and plain test controls.
It blocks the graphics module entirely.
Fourteen initializations and 259 pose evaluations covered all 28 event routes, four playback speeds, event jumps, scrubs, repeated touches, inspection and both support choices.
Sample time, ball centre and triangle gap agreed exactly.
The harness initially lacked two control properties, assumed a particular fragment order and expected an empty address after starting from a saved opening.
Those assumptions were fixed in the probe only.
The explicit pose selector retained the correct event across five simulated history write failures.
This does not verify the browser's file URL handling.
The [old cameras](projection.json) had no positive separating line for the two wrong-foot impulses.
The [fixed rear camera](rear.json) had at least 9.91 pixels of projected box margin over 14,820 paired configurations.
[The sight-line test](sight.json) checks both mirrored gaps against the player and sphere.
Hardware capture remains a separate assignment.

## Why this test allowed rolling

[Footskate Cleanup for Motion Capture Editing](https://graphics.cs.wisc.edu/Papers/2002/KSG02/cleanup.pdf) treats heel and forefoot constraints separately.
That motivated allowing a changing contact point and examining the release.
The leg-length adjustment in that work was excluded here.
[A force-plate study of nine experienced players](https://pubmed.ncbi.nlm.nih.gov/40328441/) observed greater support-foot rotation with sharper angled kicks at a stationary ball.
That supports testing swivelling and provides no acceptable slide threshold for these moving passes.
The controlling geometry remains the existing CMU fitting, boot mesh and exact archived poses.

## Integrity

[The final source audit](checks/patches-final.log) includes the portable Node control probe added after the first review patch.
That addition changed the source package only.
The original 29-file viewer, three-file mechanism, HTML and measured motion are unchanged.
[The package check](check.py) compares the prior delivery, input digests, source files, patch counts, recorded steps, summary values and local documentation links.
The mutable resource ledger and the two checksum command logs sit outside the static manifest.
From the saved directory, `shasum -a 256 -c SHA256SUMS` checks the local artifacts without the checkout.
The earlier build attempts and original negative controls are under `history/`.
The [compression receipt](history-receipt.txt) lists the uncompressed hashes for the larger historical files.
Only the top-level [Support study.html](<Support study.html>) is the current diagnostic.
