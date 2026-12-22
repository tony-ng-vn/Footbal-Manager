# Boot and ball contact review

**Keep the finite cylinder as the geometry candidate and hold gameplay integration.**

Both disputed falling balls reached the moving rim at their independently predicted times of 25.175 and 26.834 ms.
Each produced one simultaneous event with two passive impulses and a real rebound.
The earlier 38.947 and 25.054 mm figures remain valid horizontal projections for the old test.
At those same endpoints the sphere actually had 20.756 and 28.781 mm of air above the finite boot.
The [geometry results]($PHASE1/ball/rounded/RESULTS.md) include both complete paths and all six disagreements with the old tests.

The combined prototype passed 156/156 held-out sweeps, 528/528 swing choices and 192/192 goal-line, post and shifted-flight checks.
These are paired controls, including mirrors and repeated standing cases.
The remaining failure is decisive.
In 9871850 step 42 a previously loaded boot received 6.723 N s while 0.134796 mm clear and opening at 2.421 m/s.
A single isolated hit by the opposing boot predicts a real return 19.947 microseconds later.
The earlier-load allowance still admits the boot immediately.

## What to review

The [main patch]($PHASE1/ball/rounded/ball.patch) contains the tested combined prototype and both new test files.
The [geometry-only patch]($PHASE1/ball/rounded/geometry-only.patch) omits the weak-swing fallback but includes refined ground timing.
The [standalone passive correction]($PHASE1/ball/rounded/passive-catch.patch) changes only ground catches lost to a non-closing virtual swing and includes its own two tests.
All three apply independently to fa0d8af952a83b95c6d4e3617247448be6d6aa90.
Do not stack them.
The [patch manifest]($PHASE1/ball/rounded/patches.json) records the exact digests.

The isolated fallback restores both 83167 tick 221 substep 5 and 2201 tick 213 substep 2 without spending a swing.
The resulting velocity and spin match a direct passive impact at the true incident state.
It recovered all 144 fresh weak ground catches and preserved all tested positive incoming and standing kicks.
It still inherits stock ground departures, raised misses, later chord error and changed gameplay.
Keep it for independent comparison.

The [remaining failures and match effects]($PHASE1/ball/rounded/LIMITS.md) explain why none of the patches is ready to merge.
The two archived prefixes still give 15 and 27 raw impulses in 100 ms, with four and two distinct contact onsets.
From kickoff, full ground retiming took 83167 from the first history to the second.
A separate development run reached the 0.29 m ankle limit and retained 8.587 mm of penetration.
All 88 fresh motor trials stayed within 2 mm, but eight reactions crossed a positive gap.
Two of three fresh live histories gained a later strike, and none of the three stock histories had an elevated impact.
The measured match-input collision cost increased 17 to 18 percent, from about 0.52 to 0.62 microseconds per call.
Close elevated controls cost about eleven times stock.

## Next acceptance test

Start with the [six exact achieved inputs]($PHASE1/ball/rounded/witnesses.json), especially 9871301 step 33 and 9871850 step 42.
Run the [public contact reconstruction]($PHASE1/ball/rounded/public-check.mjs) and compare the [isolated return times]($PHASE1/ball/rounded/returns.json).
A method for handling sustained compression must distinguish real support from a boot that has already separated and can be reached later.
Require zero new open-space reactions, no missed return and no exception on the original 30 mm asymmetric pinch at the unchanged 24-impact guard.
Then verify both saved 1158 and 1160 starts, the negative ankle-limit case, the tangent handover, the changed passing outcomes and new opposing runs.
Keep the [separate caller experiment]($PHASE1/compression/caller/PLAN.md) independent.

## Checkout and verification

The uncommitted [review worktree]($EXPERIMENT_CHECKOUT) remains on t3/phase-1-boot-and-ball-collisions at the reviewed base.
It matches the main patch.
The four intended paths are [contact.ts]($EXPERIMENT_CHECKOUT/src/small-match/rules/contact.ts:130), [ankle.ts]($EXPERIMENT_CHECKOUT/src/small-match/ankle.ts:15), [finite-boot.test.ts]($EXPERIMENT_CHECKOUT/tests/finite-boot.test.ts) and [passive-catch.test.ts]($EXPERIMENT_CHECKOUT/tests/passive-catch.test.ts).
The geometry uses the existing radius, boot top and ball centre for sweep, normal closure, joint supports, release, yielding and recovery.
The ball still advances independently.
The shared compression solver, frame solver, flight, turf, impact response and 24-impact guard are unchanged.

The [first handoff]($PHASE1/ball/HANDOFF.md), [support handoff]($PHASE1/ball/support/HANDOFF.md) and prior patches remain intact.
The previous two uncommitted sources and diff are in [inherited]($PHASE1/ball/rounded/inherited).
The prior loose [flat test file]($PHASE1/ball/rounded/inherited/checkout/boot-contact.test.ts) was moved intact and rerun without editing.
All 77 frozen support hashes and 94 current freeze paths were verified.
The original flat version passes all 68 of its focused checks.
The original ten flat tests give four passes and six recorded geometric disagreements on the cylinder.

The combined worktree passed [69 focused checks]($PHASE1/ball/rounded/unified-adjacent.txt), the geometry alternative passed [67]($PHASE1/ball/rounded/precise-adjacent.txt), and the standalone alternative passed [60]($PHASE1/ball/rounded/catch-adjacent.txt).
The full project no-emit typecheck and both alternative source typechecks passed.
The complete project test suite and browser were outside this local experiment.
Forty-eight repeat outputs were byte-identical.
All 15 uninstrumented sample and event pairs and three direct game imports matched.

The four measured cycles, controls, failed attempts and predeclared confirmation are in [feedback.json]($PHASE1/ball/rounded/feedback.json).
See [reproduction instructions]($PHASE1/ball/rounded/REPRODUCE.md), [full validation]($PHASE1/ball/rounded/validation.json), [the audit]($PHASE1/ball/rounded/audit.txt) and [resource ledger]($PHASE1/ball/rounded/usage.tsv).
Work began at 07:20:41 UTC on 2026-12-22 and the receipt audit finished around 08:12 UTC, within the 90-minute limit.
The metered workload used about 94 CPU seconds of the 155-second allowance, including failed probes and repeat checks.
All compute used the shared low-priority slot in short single-threaded jobs.
The read-only coordination branch was rechecked at 38e33b92d94c68ce96c3c90715a6892daf056bcf.
No installation, other checkout, subagent, publication, commit or remote write occurred.
