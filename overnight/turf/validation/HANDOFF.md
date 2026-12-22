# Turf validation on the review snapshot

**Keep the numerical correction as a new simulator revision.**
It closes all six lab versus match range gaps and changes seeded replays.
Restoring only the old settling calculation recovered the original hashes in all 12 short matches.
The current engine and the patch cannot share an assumption of identical regenerated play.
There is no evidence here that one produces better football.

## Frozen delivery

The worktree is $EXPERIMENT_CHECKOUT at fa0d8af952a83b95c6d4e3617247448be6d6aa90.
The validation copy of [turf.patch](turf.patch) is self-contained and byte-identical to the first patch.
Its SHA-256 is bc002bea0cf22eda06ab6b48827e6e9075fa8df6b5faaa755cc6d5b799bc44d4.
It contains src/physics/motion.ts, src/small-match/turf.ts, tests/turf.test.ts and five scripts in research/phase1/turf.
The original motion module now owns the existing match slide and roll calculation and one surface table.
The match entry point re-exports that same advance function.
The old lab applied drag first and treated grip used to resist drag as lost rolling time.
The old match also delegated the remainder of a landing to that calculation.
There were no changes to boot impulses, contact search, AI, archived records or prerequisites.

[Freeze](frozen.txt) and [final verification](frozen-final.txt) matched.
The patch passed git apply --check --cached against the clean review index and git apply --check --reverse against the exercised files, with no index or checkout changes.
The physics role was complete on remote coordination 38e33b92d94c68ce96c3c90715a6892daf056bcf with no open turf instruction.
No commits, publication, installs, other checkouts or browser work were used.
Validation started at 05:43 UTC on 22 December 2026 under LOW-LOAD.md.
The measured tests and comparisons used about 19 CPU seconds against 55 available, one low-priority job at a time.
[Costs](costs.txt) exclude slot wait, orchestration and document editing.

## Numerical evidence

The first [handoff](../HANDOFF.md), [protocol](../PROTOCOL.md) and [feedback](../feedback.json) remain intact.
The initial halt and missing comparisons described there predate this authorized validation cycle.
The original 12 audit rows reproduced exactly and both new tests failed before the edit.
The dry 15 m/s roll now stops at 62.996436 m in both paths, down from 66.143373 m in the lab.
The original match rows, 735 ground states and 1,470 air or rebound controls were preserved.
The independent rolling and spin-up references cover three surfaces and refinements from 120 to 1,920 Hz.
At 120 Hz the worst range errors were 0.01051 mm rolling and 0.05180 mm sliding.
The settling error gate went from 84 failures in 105 prescribed cases to zero, with 105 bounces and 30 misses preserved.
These tests check internal consistency under the chosen friction and drag parameters.
Real turf calibration is unverified.

## Match compatibility

[The paired recordings](football-pairs.txt) cover 3v3 and both 11v11 directions, 15 seconds each, on two development and two held-out seeds.
The number of samples is small and the two orientations share an opening.
All 12 recorded replay or sample hashes changed between engines.
The candidate reproduced byte-identically across Node 24.13.0 and 26.15.0 on the same Mac.
Each runtime passed 25 of 25 focused tests.
See [runtime comparisons](runtimes.txt), [Node 24 tests](node24-test.log) and [Node 26 tests](focused.log).

| Paired prefix measure | Development 83167 and 2201 | Held 9860900 and 9860901 |
| --- | --- | --- |
| Original replay hashes retained | 0/6 | 0/6 |
| Hashes recovered by restoring only settling calls | 6/6 | 6/6 |
| Ball separation over 0.11 m in a sampled frame | 6/6 | 2/6 |
| Ordered event identities changed excluding time and position | 6/6 | 2/6 |
| Ordered strike identities changed | 3/6 | 2/6 |
| Any sampled control changed | 6/6 | 3/6 |
| Score changed at 15 s | 1/6 | 0/6 |

On the two counterfactual arms, each free interval was also advanced with identical inputs through the other calculation.
All 37,474 ground, 2,496 other air and 25 rebound calls matched, including signed zero.
Only 452 settling calls differed, counting forecasts and repeated calls as well as accepted paths.
Splitting the old flight at touchdown and using the old match's ordinary ground rule for the remainder reproduced the correction to at most 7.12e-15 in the state-vector checks.
The in-memory observer preserved both sets of uninstrumented hashes, including the 11v11 event and rotation hashes.
See [development trace](summary-dev.txt) and [held trace](summary-held-with-sweep.txt).

The initial single-interval rotation explanation [failed](summary-held-failure.txt) on 9860900 in 3v3 at tick 51 substep 0.
The search uses the predicted free endpoint even if a boot arrives first.
A 3.53e-9 m endpoint change moved home-7's touch by -0.329 ns, 3.512 ms after away-9 and before the predicted landing at 4.396 ms.
Restoring only the predicted position restored the entire original physical step.
Restoring only velocity and spin left the corrected step intact.
Integrating all four contacts reproduced both angular records exactly.
See [isolated sweep](sweep-copy.json) and the retained [observation error](sweep-observation.txt).
This explains the divergence without validating the continuous accuracy of the chord search.

In 83167 3v3 the home score changed from 0-0 to 1-0.
After away-7 last touched the ball, it crossed at 12.3645864 s, tick 247 substep 1 fraction 0.750368, x=16.11 m, y=1.358015 m.
The [independent crossing check](goal.json) found 0.532 m of clearance to the post after accounting for the radius.
A segment ending 1 micrometre short did not score.
Away restarted at 12.4 s.
No full-match scoring inference follows.

## Older callers and scientific history

- The [standard](labels-dev.json) and [longer mirrored](labels-held.json) 2v1 groups each used 64 openings at waits 0 and 8.
  All 256 first contacts and discrete labels held, while all second-contact records and terminal hashes changed.
  Reception totals held at 102/128 and 99/128.
  On the longer group the second touch came a median 2.130 ms later.
- A separate [timing comparison](timing-pairs.jsonl) over 128 disjoint development starts and all 11 waits found one lost reception in 1,408 pairs and no gains.
  The 128 expired outcomes and all clean labels held.
  Full and branched calls agreed within each engine.
  The ordinary group went from 338 to 337 receptions in 704 choices and the unfamiliar group held at 296 in 704.
  These are paired development results, not a rescore of an archived policy.
- On [9860124](loss-pairs.txt), wait 0 and defender run 0, home-8 released the same ball at 0.503858663 s.
  After two away-3 contacts, home-7's recovery shifted from 4.049441405 to 4.050052232 s, across the tick 81 boundary.
  The rebound speed increased from 3.2000 to 3.7305 m/s.
  Control by home-7 at tick 85 became a loose ball through tick 120.
  The mirror repeated this result.
  A two-tick delay or either 0.1 m defender shift gave away-3 control in both engines.
- [Crossed space forecasts](caller-pairs.json) used each version of the first moving observation with both versions of race().
  All 128 numerical queries changed in each comparison.
  Changing both inputs and calculation moved 52 far-player first times in each of the still and coast modes and two in reach.
  No forecast winner changed.
  The one actual control change was the same 9860124 loss.
- All twelve Ball Lab presets by surface changed trajectory, with identical launches, peaks, bounce ticks and end categories.
  The dry Ground pass changed from 28.349 to 28.010 m.
  Both Body Lab shots matched through 145 steps and first diverged at settling, steps 153 and 156.
  At five seconds the offsets were 0.042 and 0.047 m.
  The body, touches and missed kick stayed identical in these [three cases](body-pairs.txt).
- The [source audit](pins.jsonl) shows that the published timing-pilot and project-distance physics pin and experiment-003 memory and space pins already differed at the review base.
  The aggregate batch physics fingerprint changes again from cd1111d2 to 5a530e7e.
  The possession.ts hook hash continues to match because it omits the dependent motion source.
  The boot-window motion hash matched the review base and changes with this patch.
  Its [unchanged pilot](pilot-pairs.txt) reproduced the archived summary byte for byte in both engines, yet 17/44 contact timings and 6/22 wait records changed with no plan or success flips.
  Keep original engines, input sets, receipts and scores together.
  Never update the old pins to accept different inputs.

## Reproduction and next check

Run from the assigned repository root under the shared limiter, using a fresh job label each time.
The frozen [protocol](PROTOCOL.md) and [round array](feedback.json) name the probes, failures and controls.
The read-only [baseline loader](../original.mjs) loads exactly the two runtime files from fa0d8af by git show and leaves the other files in the same worktree.
The script rejects another HEAD.
The saved baseline prefixes and possessions also matched a pre-edit recording.
Results below go to stdout.

```sh
T=$PHASE1/turf
V=$T/validation
L=research/phase1/turf
sh "$V/run.sh" check-original node --single-threaded --v8-pool-size=1 --import "$T/original.mjs" "$L/prefixes.mjs" --validation
sh "$V/run.sh" check-current node --single-threaded --v8-pool-size=1 "$L/prefixes.mjs" --validation
sh "$V/run.sh" check-trace node --single-threaded --v8-pool-size=1 "$V/trace.mjs" --validation
sh "$V/run.sh" check-sweep node --single-threaded --v8-pool-size=1 "$V/sweep.mjs"
sh "$V/run.sh" check-goal node --single-threaded --v8-pool-size=1 "$V/goal.mjs"
sh "$V/run.sh" check-tests node --single-threaded --v8-pool-size=1 --test --test-concurrency=1 --test-isolation=none tests/{motion,turf,possession,ball-replay,strike}.test.ts simulation-engine/branch.test.ts
```

The coordinator should check versioned replay handling and run the combined project suite against the selected integration head.
No browser, full match, typecheck, broad suite, training or combined peer-patch run is claimed.
