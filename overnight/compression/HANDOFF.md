# Hold the two-boot changes

The reviewed solver reverses a ball travelling across two closing boots.
The correct finite-mass result for the reported +10 m/s example is +0.791897 m/s.
The solver experiment fixes that sign and the unloaded neighbour, but still receives impossible contacts from its caller.
The separate caller experiment removes those support reactions and exposes a 24-impact step failure in 41 of 120 deliberately difficult cases.
Keep both changes out of the game.
The next decision is how to represent sustained compression once the surfaces genuinely meet, while retaining real later impacts.

Use [DEMO.md](DEMO.md) for the demonstration, [PHYSICS.md](PHYSICS.md) for the derivation and references, [REPRODUCE.md](REPRODUCE.md) for commands, [summary.json](summary.json) for checked counts and [feedback.json](feedback.json) for the failed and successful trials.

## What to preserve

The assigned worktree is $EXPERIMENT_CHECKOUT on t3/football-16-two-boots-and-a-trapped-ball.
The base and unchanged HEAD are fa0d8af952a83b95c6d4e3617247448be6d6aa90.
Only src/small-match/rules/compression.ts and tests/compression.test.ts are changed or added in the experiment's regular source tree.
The caller experiment is a distinct ignored copy under artifacts/phase1/compression/caller, loaded in memory at the normal module paths.
It changes only supports and removes its unused contact-history argument in src/small-match/rules/contact.ts, plus tests/support-reentry.test.ts.
It uses the pre-existing 1 nm roundoff allowance for all touching support candidates and leaves the 2 mm ankle and frame rules intact.
No changes to strike.ts, flight or sweep geometry, the event limit, frame law, motor, referee, unrelated files, installs, other checkouts or remote state.
The unrelated pre-existing .entire directory was left alone.
No commits, installation or publication.

| Configuration | Full patch against the base | SHA-256 of patch bytes |
| --- | --- | --- |
| Reference | Empty diff | e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855 |
| Solver | [compression-only.patch](compression-only.patch) | e6858459909888bc95b58fde99b18157a691ee59f85600ea40f34224a9290afb |
| Caller | [caller-only.patch](caller-only.patch) | 6275e44e9d6f15eb8057994eeb31e9de087328aeb04367ebc4db0d25e7f230ca |
| Both | [compression.patch](compression.patch) | 1f9dee4e3a3c5d732a3065b722328f6dcb90566139fa2eba61bae329d842e1a9 |

The [incremental caller patch](caller-after-compression.patch) after the solver is byte-identical to the standalone caller patch.
The four code and test content hashes and constituent file hashes are in [PATCHES.json](PATCHES.json).
All patches passed the cached base check, exact apply, exact reversal, both stacking orders and whitespace checks in [patch-check.txt](patch-check.txt).
No generated data belongs to any patch.

## Two distinct blockers

1. A foot that has already touched may leave a real gap.
On the exact [1176 incident](negative-1176.json), Home 10 is 0.658495 mm clear and separating at 0.116638 m/s.
Away 8 has only 0.576145 ms left.
Replaying its single impact alone leaves a minimum gap of 0.543666 mm across 1,024 intervals.
The reviewed solver applies 0.067780 N s to Home 10 on that supplied input.
The solver change raises it to 0.081047 N s.
Both versions of the changed caller instead record just the two reachable contacts.
This is the same isolated input in all four arms.
It is different from counting the contacts at step 1176 after each approach has evolved separately.

2. Removing that historical support across open space exposes a succession of real re-entries.
[The minimal reproducer](minimal-throw.mjs) starts 5 mm off the turf, ball x speed -6 m/s, zero spin, two passive boots closing at 4 m/s each and a 30 mm second gap.
At group four the old caller already admits the departing first boot across 1.730966 mm.
With corrected admission all 24 accepted groups are single impacts.
No simultaneous solver has run before the guard.
The next predicted hit on A is at 7.335347 ms, only 5.263496 microseconds after group 24, with 0.997986 ms left.
The ordinary public function throws before that event.
With a real third player arriving in the second example, 1.659277 ms remain when the guard prevents C's first touch.
Both events have an independently bracketed crossing.
Roster reversal and reversal of ends reproduce both failures.
The limit was neither raised nor bypassed.

[The complete incident archive](caller/incidents-both.json) has both pre-throw trajectories, including the timestamped ball, feet, impulse, torque inputs, work, callback and next proposed hit.
The other three arms are [reference](caller/incidents-reference.json), [solver](caller/incidents-solver.json) and [caller](caller/incidents-caller.json).
[The 25-row timeline](caller/times.csv) leaves the rejected impact's output blank.
The [independent ideal calculation](../receipts/pinch-plan.md) predicts event 24 at 7.333772 ms and inelastic collapse at 7.366563 ms in a one-dimensional idealization.
The actual event occurs at 7.330084 ms.
[All 24 comparisons](caller/time-check.log) are within 3.69 microseconds.
The separate calculation uses the exact pressure file digest and matched all 60 two-boot labels.
All 17 two-boot exceptions and the 13 successful 24-group outcomes are among its 30 cases predicting event 25 inside this step.
Drag, spin, rounding and contact tolerance prevent an exact identification with that idealization.
This explains the development sample and does not estimate match incidence.

## Four-way physical checks

The isolated response reuses the existing impact and frameImpulse kernels.
It returns normal compression work subject to a normal floor and recalculates total grip on the final friction disk.
Restitution for a mixed pair is shared in proportion to normal compression.
That choice is provisional and materially changes genuinely loaded mixed impacts.
No loaded rigid face lost its support.
The fixed-face numerical iteration allowance inside the solver was doubled after a convergence check.
The independent 24-impact limit in stepBall is unchanged.

| At the first physical group, in m/s | Reference | Solver | Caller | Both |
| --- | ---: | ---: | ---: | ---: |
| Passive pinch, initial +10 y | -2.062615 | +0.791897 | -2.062615 | +0.791897 |
| Powered pinch, initial +10 y | -5.193370 | +0.791897 | -5.193370 | +0.791897 |
| Perpendicular pinch, initial +3 x | -0.618785 | +0.237569 | -0.618785 | +0.237569 |
| Solo powered launch at 3 | +4.223549 | +4.223549 | +4.223549 | +4.223549 |
| Same with unloaded tangent or receding +6 | +3.353242 | +4.223549 | +3.353242 | +4.223549 |
| Same with opposed still finite boot | +1.809392 | +2.062793 | +1.809392 | +2.062793 |
| Same with +3.8 neighbour catching release | +3.353242 | +3.862159 | +3.353242 | +3.862159 |

The ball keeps +0.746870 m/s after turf for the passive ground pinch and +0.836788 m/s with initial rolling spin.
Each corrected symmetric contact takes 1.979742 N s in y from the ball and gives it to a foot.
The original passive example loses 243.869892 J despite its wrong slip direction.
The corrected one loses 245.772422 J.
A true rigid pin carries 7.5 N s.
In the live frame test the changed caller allows a later A hit at fraction 0.392789 after B at 0.384003.
B remains touching and contributes a second positive reaction.
There are four raw boot loads, two onsets and two supported frame groups.
The wall reaction remains nonzero at each group.
At the opposite extreme the free, separating and miss controls produce no touches.
The exact [control archive](caller/anchors-both.json) includes every signed impulse.

The 1 mm block demonstrates why timing matters.
When only 0.9 ms remains, the solver alone creates an extra A touch when B blocks.
With 6 ms left, the same wrong simultaneous A touch replaces a later real one.
Both changed-caller versions keep A, B in the short case and A, B, A in the longer case.
The last A is passive and arrives 1.684 ms after B.
No duplicate player timestamp or second powered swing was admitted.

## Matched 11v11 continuations

Both approaches use the reviewed stock geometry from step 1158 of the archived 83167 development opening.
The alternate label r9 denotes its incoming history only.
The harness reproduced 11 archived single contacts strictly before the cut, with the stock controller, ankle and referee.
Both prefix hashes and both 1158 input hashes match the saved states, and all 9 plus 19 groups of the two reference continuations match their ledgers.
The two original step 1160 inputs were also replayed directly in all four arms.
For the alternate approach only the ball component of that isolated 1160 input differs from the continuation because the stock sweep already ran at 1159.
The [isolated inputs](caller/tapes/burst-starts.json) are preserved separately.

Each continuation is 600 ms, 72 finite steps.
A raw contact is a real recorded strike or touch.
A passive repeat is another passive load on the same boot within 100 ms.
A new onset requires first observed contact or separation beyond the existing compliance or height limit that survives to the step boundary or re-closes on the observed path.
A discarded recoil excursion alone is counted as sustained loading.
An onset and a repeat can coincide.
The peak uses a half-open 100 ms window.
Every live load in these windows was passive.
There were zero unused passive constraints, subthreshold recorded proposals or duplicate player timestamps across the eight continuations.

| Approach | Arm | Raw | Instants | Onsets | Sustained | Passive repeats | Peak | Peak onsets | Joint groups | Supports across gaps over 1 nm |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Stock | Reference | 15 | 9 | 4 | 11 | 13 | 15 | 4 | 6 | 1 |
| Stock | Solver | 15 | 9 | 4 | 11 | 13 | 15 | 4 | 6 | 1 |
| Stock | Caller | 32 | 27 | 4 | 28 | 30 | 32 | 4 | 5 | 0 |
| Stock | Both | 32 | 27 | 4 | 28 | 30 | 32 | 4 | 5 | 0 |
| Alternate | Reference | 34 | 19 | 5 | 29 | 32 | 27 | 2 | 15 | 1 |
| Alternate | Solver | 35 | 19 | 4 | 31 | 33 | 27 | 2 | 16 | 2 |
| Alternate | Caller | 35 | 21 | 4 | 31 | 33 | 28 | 2 | 14 | 0 |
| Alternate | Both | 35 | 21 | 4 | 31 | 33 | 28 | 2 | 14 | 0 |

In the stock window the combined arm adds 19 loads at 1160 and loses two at 1165.
It has 17 more sustained loads and the same four onsets.
The first corrected return is 315.768 microseconds later.
In the alternate window Away 8 returns 456.242 microseconds after Home 10.
At 1161 Away 8 first hits at fraction zero and is still in contact when Home 10 arrives, producing one extra sustained load.
The changed path puts a later Away 8 touch in 1176 instead of 1177.
The net change is one more raw load, one fewer onset and two more sustained loads.
All 576 archived substeps independently matched observer-free stepBall replay in [the replay receipt](caller/paths/replay.jsonl).
Using 128 samples per segment in place of 32 left the histories, events, states and group digests unchanged.

The caller change only addresses passive support admission.
The existing chord can still issue a fresh hit before integrated contact.
The largest positive fresh gap in the combined alternate continuation was 27.341 micrometres and its largest absolute timing discrepancy was 58.749 microseconds.
Two wider development perturbations had no exact integrated crossing at all.
[The dense recheck](caller/refine.json) found minima of 0.684 and 0.197 nanometres using 65,536 samples and local refinement.
The measured sweeps should not be treated as continuous-time ground truth.

## Frozen starts and checks

The [preflight](preflight.txt) checked earlier research, the shared registry and project allocations for 9866000-9866999.
The protected acceptance range was unused.
[Protocol](PROTOCOL.md), [solver freeze](SOLVER-FREEZE.md), [separate caller plan](caller/PLAN.md) and [caller freeze](caller/FREEZE.md) record the selection and decision rules.
The initial four new solver tests failed on the reviewed source in [red.txt](red.txt).
Both new caller tests failed on the isolated solver before the caller change in [caller/red.txt](caller/red.txt).
The 21-entry feedback array records the baseline, twelve solver rounds and eight caller and verification rounds.

- The separately frozen 9866800-9866899 impacts passed 900/900, including 100 single-contact comparisons, spin, three to six contacts, rigid support, near-zero and mixed contacts.
All 900 roster reversals and physical mirrors agreed exactly.
There were 1,998 loaded constraints, 302 below the diagnostic 1e-7 N s threshold, 99 loaded rigid faces and eight reactions first induced on release.
The 600 rotated limiting controls passed separately.
The largest work discrepancy was 1.28e-13 J.
The 291 ball energy gains were paid for by the other masses.
- The fresh caller sample used 9866600-9866631 after freezing.
Each arm completed 640/640 order and end checks from 160 distinct inputs.
In reference, solver, caller and combined order the original orientations produced 476, 508, 1,532 and 1,532 loads.
All had 359 onsets.
The 1,056 additional raw contacts in the combination are additional sustained loads in aggregate.
There were 85, 149, 0 and 0 reactions by supports across open gaps, and 149, 0, 64 and 0 cases outside the physical residual tolerance.
Every short-window return control produced two real impacts and every long-window control produced three in the combined arm.
Twelve of the 32 stock-like inputs there used all 24 groups.
- The independent wider development checks include 120 terrestrial cases and 128 oblique or aligned low flights without a throw.
The later airborne moving-ball pressure grid deliberately probed additional widths and speeds.
The reviewed and solver arms finished 120/120 but each admitted open support in 82 cases.
The caller and combined arms each finished 79/120, with 17/60 two-boot exceptions and 24/60 third-boot exceptions.
All failures and partial steps remain in [the pressure archive](caller/pressure-both.json).
- The serial targeted regressions passed 81/81 on the reference, 90/90 on the solver, 83/83 on the caller and 92/92 on both.
The new solver passed tsc with no emit.
Both changes together passed the same TypeScript project through a compiler host with exactly two scratch overrides and zero diagnostics.
The long recording suite, a full match, browser capture and a full release suite were excluded from this bounded local experiment.

| Ordinary 12 s 11v11 prefix | Changed start | Arms | Raw | Peak in 100 ms | Joint groups |
| --- | --- | ---: | ---: | ---: | ---: |
| 9866400 | Reference direction | 2 | 16 | 3 | 0 |
| 9866401 | Reversed ends and exchanged teams | 2 | 9 | 1 | 0 |
| 9866900 | Reversed ends and exchanged two ability profiles | 2 | 10 | 2 | 0 |
| 9866901 | Same changes with teams exchanged | 2 | 8 | 2 | 0 |
| 9866950 | Reversed ends and exchanged two ability profiles | 4 | 14 | 2 | 0 |

Every ordinary arm finished 1,440 finite 120 Hz steps.
For each seed the frame and event hashes were identical across tested arms and to uninstrumented execution.
These are negative controls.
No improvement in football outcomes, incidence or real match performance can be inferred.

## Next decision and limits

Retain the independently useful solver evidence without shipping this patch.
A follow-up should model the interval of genuinely sustained compression, allow true separated returns at the correct times and preserve the independent third arrival.
Use one surface distance and normal for the finite-cylinder sweep and support admission.
Do not apply two competing edits to contact.ts.
The separate 38.947 mm falling squeeze is still a joint integration check for that work.
Rerun the 24-group trajectory, the timing pair, 1176, the two continuations and the fixed-frame controls before considering integration.
No new candidate was attempted after the guard failure.

All experiment jobs used the existing shared low-priority limiter, one at a time.
The [job log](cpu.jsonl) records exit statuses, UTC times and usage.
At the last full repeat the child CPU counter showed 77.90 s.
Some shell-wrapped commands underreport descendant CPU on this host.
Charging the larger of CPU and elapsed time after admission for each job gave 89.33 s through those repeats, leaving room under the original 120 s budget for packaging checks.
The [closing receipt](checks.json) records the subsequent snapshot.
Work started at 06:39:28 UTC on 2026-12-22.
No extension was needed.
The remote coordination ref remained 38e33b92d94c68ce96c3c90715a6892daf056bcf during the checks.
The [final manifest](MANIFEST.sha256) covers the local evidence except the mutable meter log and the manifest itself.
