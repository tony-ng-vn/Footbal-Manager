# Turf handoff, stopped for Mac stability

Local candidate only, no commit or publication.
The user stopped computation at 05:38 UTC after about 11 minutes wall time.
No turf process was active at the stop.
Do not resume local computation without clearance.
Worktree is $EXPERIMENT_CHECKOUT at fa0d8af952a83b95c6d4e3617247448be6d6aa90.
Coordination physics was read at 38e33b92d94c68ce96c3c90715a6892daf056bcf with no open turf order.

The lab deducted grip used against drag from rolling time even during pure roll.
The match used the lab for an entire airborne call, including its settling remainder.
The patch moves the match ground calculation into src/physics/motion.ts and re-exports advance through src/small-match/turf.ts.
It includes tests/turf.test.ts and the probes under research/phase1/turf.
No solver, AI, historical result or source pin was edited.

## Completed evidence

The original audit matched all 12 lines byte for byte.
Both added tests failed before the edit and passed afterward.
All 25 focused tests passed on Node 26.15.0.
All six lab ranges now equal the prior match ranges, including a dry 15 m/s roll at 62.996435725 m instead of 66.143372861 m.
The 735 ground and 1470 air or rebound control hashes were unchanged.
All 120 analytic cases passed with maximum 120 Hz range errors of 0.01051 mm rolling and 0.05180 mm sliding.
Nine interrupted solver strikes matched exactly and all 12 free split errors decreased on refinement.
The independent landing test reduced settling failures from 84/105 to zero, with 105 rebounds and 30 misses preserved.
See PROTOCOL.md, feedback.json, red.log, round1.log, range-before.txt, range-after.txt, reference-summary.txt, splits.jsonl and landing-after.txt for details and commands.
These are numerical checks, not measured turf calibration.

## Incomplete integration checks

The four measured rounds are complete.
Only baseline 15-second replay hashes and 128 baseline 2v1 outcomes were captured, with a successful original-source loader recheck.
No candidate prefix hash comparison, candidate 2v1 label comparison, frozen validation, final rerun, full suite, typecheck or patch application check ran.
The patch was exported from the exercised files without testing the packaged diff.
Do not infer replay parity or unchanged historical labels.
The 2v1 loop, Body Lab, Ball Lab and older research import motion.ts directly.
The historical timing-pilot and project-distance fingerprints already differ from this baseline.
The batch runner, experiment-003 memory and space probes include motion.ts in their fingerprints.
Preserve original sources and results for replay and treat new outcomes as a separate method.

On an approved stable host, compare stdout from node research/phase1/turf/prefixes.mjs against prefixes-before.jsonl and the possession.mjs probe against possession-before.jsonl by seed and wait.
Use the assigned base and candidate separately with the same Node version.
After freezing, compare both versions with --validation for the reserved fresh cases in PROTOCOL.md.
Review any mismatch before integration.
