# Player Lab controller handoff

Keep the current Three.js rig, CMU motion, boot phase and visible glance.
Across eight sustained speed-matched pairs, suppressing the glance reduced shoulder error by a median **2.805 degrees**, below the 10 degree screen.
Six pairs improved and two worsened.
No game supplied reliable paired turn timing, and neither 2201 receiver had a comparable sustained run before the actual touch.
The evidence supports a test of how the existing controller handles a moving destination.
It does not support a replacement.

## What to test next

All five rearward stock 2201 runs already had rearward movement requests.
The mesh followed those requests, with a median shoulder offset from the mesh of 5.620 degrees.
In all 125 observations from those runs, the destination stayed inside the 1 to 6 m distance range used by [runFacing](https://github.com/tony-ng-vn/Footbal-Manager/blob/fa0d8af952a83b95c6d4e3617247448be6d6aa90/src/eleven/decisions.ts#L287-L320).
During 1.2 s the player travelled a median 3.595 m and the destination advanced a median 3.586 m along the run.
A nearby target can keep moving, so the current gap alone may make a long support or cover run look like a short shuffle.

Compare a fixed target and a moving target with the same remaining gap, especially with the ball to the side.
First calculate a candidate heading without applying it, using only the player's recent private requests and progress.
Test whether persistent movement should contribute to the existing distance blend.
Preserve the turn, view, collision and boot constraints.
Check both shoulders, genuine backpedals and stationary targets with the ball ahead and behind.
Reject improvements that lose visibility, contact, arrival, or comparable speed and direction coverage.
The [full comparison and integration check](MEASUREMENTS.md) give the controls, counts, sources of uncertainty and rejection criteria.

## Evidence and limits

Credit goes to [SkillCorner](https://github.com/SkillCorner/opendata/blob/4340d274572876239c154c90bc507a9b3250a656/data/bodypose/README.md) for the one 12.32 s counterattack used in every comparison.
The official Player Lab match, timeline, skinned cast and motion assets provided 8,822 posed player observations per game.
The comparison uses actual world-space bones on a common 20 Hz grid.
The 25 Hz pose clock and 10 Hz tracking clock are handled separately.
Only aggregate evidence is saved.
No absolute foot plant, contact, gaze or intent is inferred from the sample.

Only 30.82% of the stock 2201 and reference quiet speed distributions overlapped.
Matching 45 reference windows against 23 game windows yielded eight pairs, with median speed mismatch 0.073 m/s across eight reference and five game tracks.
No sustained 2201 pair survived simultaneous matching on speed, signed travel direction and relative ball sector.
The game differences below are median within-pair changes in absolute shoulder-to-travel angle, game minus reference.
Parentheses give usable pair counts.
The two durations and different games select different runs.

| Game | 1.2 s matched on speed | 0.6 s matched on speed, travel and ball | Reliable paired turn timings |
| --- | ---: | ---: | ---: |
| [Stock 2201](stock.json) | +66.782 deg (8) | +17.126 deg (13) | 0 |
| [Frozen Joint 2201](joint.json) | +46.281 deg (6) | +22.944 deg (12) | 0 |
| [Stock reversed 2202](reversed.json) | +0.484 deg (2) | +1.193 deg (18) | 0 |
| [Stock exchanged plans 9869000](exchanged.json) | +24.176 deg (2) | +10.421 deg (15) | 0 |

Joint and stock used their own approved streams, events and observation hashes.
There is no paired ranking of the two games.
Only three of eight sustained stock pairs had full knee cycles on both sides.
The upper-arm result changed sign when measured relative to the body.
The reversed and exchanged games were reserved until the [comparison freeze](freeze.log).
The [later request analysis](attribution.md) is exploratory.
Neither variation supplied a sustained rearward run, and moving targets also occurred in forward-facing runs.
Further independent reference phases are needed before changing play.

## Deliverables and checks

Use **[pose-complete.patch](pose-complete.patch)** alone.
It contains the 12 frozen comparison files under research/phase1/pose plus two independent request audit files under research/phase1/pose-requests.
The earlier pose.patch is its exact prefix and remains as the freeze record.
The complete SHA-256 is 9acdc07b33e4ac3ae2a00b0ae66472e0d7e5307e0908728ad13cc68cc97f9667.
The [patch check](pack-final.log) verified the exact base in a temporary index, a reverse check, whitespace and a byte-identical disposable application of all [14 files](complete.sha256).
The isolated checkout already has these uncommitted files.

The [22 focused tests](all-tests.log) passed.
The [independent audit](audit-complete.log) confirms the source hashes, game streams, observation counts, missing support, request accounting and byte-identical fresh-process repeats for stock, Joint and the stock request check.
The [feedback log](feedback.json) contains the baseline, 12 development passes, validation losses and follow-up checks.
See [corrections](corrections.md), [protocol](protocol.md), [primary references and CMU credit](SOURCES.md) and [input digests](digests.log).
No earlier research, runtime code, fixtures or tracked files changed.
No browser, GPU, installation, commit, publication, full suite or human perception test was used.

## Reproduce in the isolated checkout

The branch is t3/phase-1-open-source-controller-research at fa0d8af952a83b95c6d4e3617247448be6d6aa90.
Run only one command at a time under the shared budget, with new output names on any repeat.
The [launcher](measure.sh) selects Node 24.13.0 in single-threaded mode, the pinned external inputs and the [shared limiter](run.sh).
It reads Three.js 0.187.0 from PHASE1_DEPS, defaulting to the existing checkout at $HOME/Desktop/Footbal-Manager.
Joint uses the exact frozen Joint.patch applied to disposable copies with process-local imports.
No shared game file is patched.

```sh
cd $EXPERIMENT_CHECKOUT
OUT=$PHASE1/reuse/pose
D=research/phase1/pose
R=research/phase1/pose-requests
bash "$OUT/measure.sh" review-tests --test --test-concurrency=1 --test-isolation=none "$R/requests.test.mjs" "$D/pose.test.mjs"
bash "$OUT/measure.sh" review-stock "$D/compare.mjs" "$OUT/review-stock.json" original 0
bash "$OUT/measure.sh" review-joint "$D/compare.mjs" "$OUT/review-joint.json" joint 0
bash "$OUT/measure.sh" review-reversed "$D/compare.mjs" "$OUT/review-reversed.json" original 2
bash "$OUT/measure.sh" review-exchanged "$D/compare.mjs" "$OUT/review-exchanged.json" original 3
bash "$OUT/measure.sh" review-target "$R/requests.mjs" "$OUT/review-target.json" "$OUT/review-stock.json" 0
bash "$OUT/measure.sh" review-target-reversed "$R/requests.mjs" "$OUT/review-target-reversed.json" "$OUT/review-reversed.json" 2
bash "$OUT/measure.sh" review-target-exchanged "$R/requests.mjs" "$OUT/review-target-exchanged.json" "$OUT/review-exchanged.json" 3
bash "$OUT/run.sh" review-patch python3 -B "$OUT/pack-complete.py"
bash "$OUT/run.sh" review-saved python3 -B "$OUT/verify-complete.py"
```

The last command audits the saved evidence, including the original repeat files.
New review outputs can be compared byte for byte with the corresponding saved files.

## Scope and cost

The measurement started at 11:58:26 UTC on 2026-12-22 and the handoff was assembled by 12:48 UTC, before the 13:12 UTC deadline.
The [command ledger](cpu.log) records 54.55 CPU seconds through the final coordination check, including launcher overhead and failed queue attempts, out of 65 seconds.
It separates user and system CPU from elapsed time, which includes the shared slot queue.
The first two baseline attempts expired before admission and were retained in [corrections](corrections.md).
After admission, commands had a 26 s CPU cap and a 30 s wall alarm under the single low-priority slot.
The last read-only [coordination check](coord-final.log) still showed 38e33b92d94c68ce96c3c90715a6892daf056bcf and no new order addressed to this work.
