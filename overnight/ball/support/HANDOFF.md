# Ball contact follow-up

**Hold integration.**
The increase from 15 to 27 impulses per 100 ms follows the earlier path into the contest.
Both solvers reproduce both peaks from the corresponding saved starts.
The extra loads also reveal a shared problem with sustained contact.
Only two new per-boot impact episodes start in the busiest 100 ms, while the solver applies 27 passive impulses.
A separate elevated-contact patch classified 768 of 768 fresh aerial trials correctly, but two falling squeezes exceeded the 2 mm allowance for one step.
The worst retained overlap was 38.947 mm.
Keep this research isolated pending the coupled-contact check below.

## What to take

Use [ball.patch]($PHASE1/ball/support/ball.patch) only for the isolated evaluation of elevated contact.
It applies independently to fa0d8af952a83b95c6d4e3617247448be6d6aa90.
It contains exactly these three files.

- [src/small-match/rules/contact.ts]($EXPERIMENT_CHECKOUT/src/small-match/rules/contact.ts) brackets a flight crossing, rechecks actual reach and approach, and uses vertical support only over the upper face.
- [src/small-match/ankle.ts]($EXPERIMENT_CHECKOUT/src/small-match/ankle.ts) prevents an upper support from pushing a boot sideways and prevents the returning spring from chasing an overhead miss while the neutral boot is obstructed.
- [tests/boot-contact.test.ts]($EXPERIMENT_CHECKOUT/tests/boot-contact.test.ts) adds ten checks including a lifted dip, mirrored departure, genuine re-approach, a grazing miss, support and release.

[height-only.patch]($PHASE1/ball/support/height-only.patch) is a separate comparison on the same base.
It contains only contact.ts and four tests at the same test path.
It delays a glancing side check until the ball is low enough, excludes the top during that delayed check and guards against a departing raised ball.
It does not resolve upper support or curved grazes and shares the two pressure failures.
Do not stack these patches or apply either over the inherited R9 patch.
No change to compression.ts, movement, perception, referee, turf, the game default elsewhere or global solver limits is included.
No new event filter, teleport or duplicate impulse rule was added.

The uncommitted worktree is $EXPERIMENT_CHECKOUT on t3/phase-1-boot-and-ball-collisions.
The checkout matches ball.patch.
The old patch and [first handoff]($PHASE1/ball/HANDOFF.md) are intact one directory above this cycle.
The original test and research scripts that were loose in this checkout are preserved in r9/inherited with copies under r9.
The [variant generator]($PHASE1/ball/support/variants.mjs) and versions directory retain separate source pairs for the failed alternatives.
Leave .entire alone.
Read-only coordination was checked at 38e33b92d94c68ce96c3c90715a6892daf056bcf.
No remote writes, new checkout, installs, browser runs or subagents were used.

## Why the burst changed

Start with [burst-starts.json]($PHASE1/ball/support/burst-starts.json), [impulses.csv]($PHASE1/ball/support/impulses.csv), [results.json]($PHASE1/ball/support/results.json) and [feedback.json]($PHASE1/ball/support/feedback.json).
The eight stored inputs cover steps 1152, 1158, 1160 and 1161 under each approach.
Restoring the arrays as the original Map and Set reproduced every isolated step on stock, R9 and the selected patch.
For live continuations the engine plays the exact prefix, preserves hidden motor and referee state, then changes the solver at entry.
The physical input and prefix hashes match within each comparison.
The first test did both switch directions before changing behavior.
Switching at 9.600 or 9.650 s gives the same respective peak.
Switching inside at 9.675 s leaves 10 vs 10 or 30 vs 30 raw impulses through 10.250 s.

The table covers 9.650 through 10.250 s for 83167, home-10 against away-8.
Peak counts use a half-open 100 ms interval.
Totals, work and speed cover the entire 600 ms passage.

| Approach | Solver at switch | Peak | Raw | Instants | Onsets | Sum of impulse magnitudes in N s | Drive work in J | Ball energy change in J | Max outgoing m/s |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Stock | Stock or selected | 15 | 15 | 9 | 4 | 68.977 | 154.109 | 5.390 | 5.658 |
| Stock | R9 | 15 | 15 | 9 | 4 | 68.902 | 153.946 | 5.384 | 5.658 |
| R9 | Stock or selected | 27 | 34 | 19 | 5 | 151.803 | 276.239 | 4.369 | 5.089 |
| R9 | R9 | 27 | 34 | 19 | 5 | 151.758 | 276.182 | 4.367 | 5.089 |

The loads differ slightly between solvers on a given start.
The selected patch reproduces the stock raw traces on both starts exactly.
The CSV contains all 294 impulses from six solver choices on both starts, including simultaneous loads.
Joint kinetic energy appears on just the first row of each instant to avoid double counting.
Drive work is the sum of impulse dotted with prescribed foot velocity.
The separate travel column uses measured boot movement.
This checks the modeled driver and cannot establish human effort.
The ball energy includes spin.
No positive excess over that work bound above 0.00001 J appeared in either contest.

A new episode starts on first load or when a boot actually clears and re-engages.
Clearance must exceed the existing 2 mm band or the vertical boundary and survive the retained endpoint or close again continuously before it.
A private recoil excursion erased at the step boundary is counted separately.
At 64 and 256 samples per segment the onsets and releases agree.
These are sampled estimates.
Use the episodes field from [release.mjs]($PHASE1/ball/support/release.mjs) for this definition.
The older summary.episodes field also counts discarded excursions and gives 13 and 18 on the two diagonal traces.
Counting only releases retained beyond 1 um at step boundaries gives 3 and 5.

The stock peak at 9.657222 s has 4 onsets, 9 discarded recoil returns and 2 other sustained loads.
The R9 peak at 9.673267 s has 2 onsets, 13 discarded returns and 12 other sustained loads across 14 instants.
In that R9 window the ball slows from 4.885 to 2.329 m/s.
The impulses total 143.951 N s, drive work 257.416 J, energy change -3.736 J and spin energy change -0.044 J.
Across the full passages there are 4 outward rebounds each.
The angular velocity vector reverses direction by more than 90 degrees zero vs four times and vertical spin changes sign zero vs six times.
Opposed proximity lasts up to 50 vs 125 ms.
Both release by the retained samples at 9.725 and 9.825 s respectively.
Neither passage stalls below 0.05 m/s while near a boot.

## Causal tests

[First replay]($PHASE1/ball/support/first.json), [timing ablation]($PHASE1/ball/support/height.json), [closing ablation]($PHASE1/ball/support/closing.json), [combined]($PHASE1/ball/support/both.json), [planar search]($PHASE1/ball/support/plane.json) and [earlier retiming]($PHASE1/ball/support/cause.json) isolate the changes.
The original 12 s passages for 83167 and 2201 have 28 and 11 raw loads, peaks 15 and 2.
Height delay alone and the selected patch preserve both full sample hashes.
Changing passive versus powered selection alone or with height gives 29 and 10, peaks 15 and 1.
Both weak anchors return, but with 5.357 and 8.574 um remaining clearance.
R9's horizontal search alone reproduces both R9 sample hashes, 47 and 10 loads, peaks 27 and 1.
Retiming only step 376 by -0.098 microseconds produces a peak of 20.
Retiming through 932 already produces 27.
At 9.650 s the two incoming ball positions differ by 20.577 mm.

The separate early version restores both weak touches at fractions 0.826478733 and 0.499156927 without the early gap.
It changes 2201 from four strikes to three and alters all four fresh match histories.
Keep it separate.
The selected code still misses away-8 at 83167 tick 221 substep 5 and home-10 at 2201 tick 213 substep 2.

[Direct supports]($PHASE1/ball/support/chosen-dev-support.json) isolate proximity from force.
A prepared 3 m/s foot launches at 4.22355 m/s alone.
A tangent or a neighbour moving away at 6 m/s takes zero load, yet lowers the launch to 3.35324 m/s.
The existing restitution choice includes the unused passive constraint.
A genuinely opposed boot takes a second impulse and the ball leaves at 1.80939 m/s.
A stationary unloaded ball produces no impact.
A fixed loaded wall opposes a 3 m/s passive drive with about 7.5 N s and near-zero outgoing normal velocity.
With incoming spin 20 rad/s the wall leaves 0.535 rad/s, versus 16.342 rad/s without it.

In step 1160 of the R9 approach, away-8 is separating at 1.637 m/s with 1.999 mm clearance.
Removing that reaction and applying the opposite hit alone predicts re-contact in 0.467 of the remaining 0.511 ms.
Stock has a similar 1.034 mm gap, with 0.316 of 3.312 ms to contact.
Both anticipate a real crossing early.
The stock solver on the R9 approach also has two fresh gaps over 1 um.
No isolated nonclosing impulse, spent-swing reuse or powered event occurred in either burst.

[Box2D restitution guidance](https://box2d.org/documentation/md_simulation.html) motivated trying inelastic passive hits below 0.24 m/s, the existing compliance divided by DT.
The threshold is a local diagnostic.
The peaks remained 15 and 27.
The finite foot mass still allowed downward motion, giving 22 and 17 hits in 200 ms on centered 1 and 3 m/s drops, versus 2 and 3 with supported flight.
Removing only the allowance for prior loaded contacts increased the peaks to 33 and 28, and a 1 mm delayed wall from 3 to 20 hits.
See [compliance results]($PHASE1/ball/support/compliance.json).
[Erin Catto's solver notes](https://box2d.org/posts/2024/02/solver2d/) distinguish corrections to accumulated impulses from warm starting between steps.
This solver already revises each contribution against the others within an instant.
Only ankle offsets persist between steps.
The next test belongs in the separate coupled-solver experiment.

## Frozen validation and limits

[Freeze record]($PHASE1/ball/support/FREEZE.md) and [checksums]($PHASE1/ball/support/freeze.sha256) precede the first fresh run.
Seeds 9855800 through 9855803 were held out.
The earlier anchors, pressure cases and 9855600 through 9855603 were development data.
No tuning followed the freeze.

- [Generated trials]($PHASE1/ball/support/fresh-stress.json) include 384 descents and 384 spinning grazes.
  The selected implementation scored 418 true hits and 350 true misses.
  It recovered 105 missed descents and 9 missed grazes and removed 7 false hits.
  There were no extra strikes, mirror differences, split losses or gaps above 1 um in that panel.
  The smaller patch kept the 9 missed and 7 false grazes and had 152 premature gaps there.
  Of the other 768 trials, the selected code still misses all 332 expected weak catches and classifies 329 incoming contacts as powered where the passive comparison expects them to remain unspent.
- [Vertical controls]($PHASE1/ball/support/fresh-vertical.json) passed all 224 cases and their half turns.
  The 32 drops settled on the 0.12 m face after 81 separated bounce impulses.
  The 32 fractional withdrawals matched the remaining free fall within 4.6e-12 in position and vertical velocity.
  All 32 departing balls stayed unspent, versus 32 strikes on stock.
  Above-face, just outside the top, wide, tangent, stationary, mirrored, exit and upright checks are also recorded.
  Sustained cancellation of gravity while covered is recorded separately from discrete impacts.
  The footprint is flat and the boot has no vertical trajectory or rounded edge.
- [Moving feet]($PHASE1/ball/support/fresh-motor.json) used 72 game-engine continuations including mirrored and reordered cases.
  All histories match stock with 1010 raw loads, 176 onsets, a peak of 26 and 36 inherited early gaps.
  Four mirrored or reordered versions of one spin case ended near both feet after 500 ms.
  [Extending the same histories]($PHASE1/ball/support/withdrawal.json) gave zero new loads under continued pressure.
  Asking both players to withdraw produced five passive loads as the boots moved, then both feet cleared by 66.67 ms, exactly as on stock.
- [Prescribed pressure]($PHASE1/ball/support/fresh-squeeze.json) used 96 tapes with solo, receding and opposed feet.
  At starting heights 0, 0.06 and 0.12 m no additional retained overlap exceeded 2 mm.
  At 0.124 m the 24 tapes changed from 220 to 212 loads and 56 to 70 onsets with the same peak of 24 and no final two-foot stall.
  [Two failed returns]($PHASE1/ball/support/overlap-check.json) reached 38.947 and 25.054 mm at 75 ms.
  Both were within 2 mm on the next endpoint.
  The initial side hit returned the ball above the height cutoff while the feet continued inward.
  A later descent left more overlap than one step of ankle correction could remove.
  Both patches share this problem.
  A separate adversarial 3 m/s forced closure reached the 0.29 m ankle limit and 0.204 m overlap on all versions.
- [Four fresh 12 s openings]($PHASE1/ball/support/fresh-live.json) reversed the pitch and exchanged teams on odd seeds.
  The selected patch matched all stock samples, event streams and impulse hashes, with 38 impulses in 37 episodes, 19 strikes and peaks 1, 1, 2, 2.
  None of the 177 elevated starting substeps had an elevated impact.
  Those matches establish unchanged low play only.
  Seven fresh gaps over 1 um remain.
  Powered normal speed differs from measured travel by up to 10.566 m/s, compared with 10.442 on development.
  No passive mismatch or repeated powered spend was observed.
  The complete R9 instead had 49 loads and a peak of 8 in the third opening.

## Cost, verification and replay

[Cost tape]($PHASE1/ball/support/chosen-dev-cost.json) uses uninstrumented stepBall, a private spent set, five warm rotations and ten timed rotations.
All 2880 original step results matched, including 31 touching steps with 39 raw loads.
Median solver CPU per 2880 steps was 1.586 ms stock and 1.647 ms selected.
A second order gave 1.553 and 1.690 ms.
The deliberately concentrated 512-step near-boot air panel rose from 0.172 to 1.426 ms.
The selected code added 183 contacts and removed one whose closest approach still had 17.267 um clearance.
Treat the timings as local microbenchmarks.
No browser, long-match, frame-rate or full-suite claim is made.

The stock regression failed before implementation.
See [initial red]($PHASE1/ball/support/red.txt), [support release red]($PHASE1/ball/support/edge-red.txt), [curved miss red]($PHASE1/ball/support/false-red.txt), [lift red]($PHASE1/ball/support/dip-red.txt) and [slow escape red]($PHASE1/ball/support/spring-red.txt).
The [selected test run]($PHASE1/ball/support/chosen-tests.txt) passed 68 of 68 and the project TypeScript no-emit check exited zero.
[Application receipt]($PHASE1/ball/support/package.log) verifies clean index checks, application to pristine base files, byte equality and reverse checks.
The applied tests passed 10 of 10 and 4 of 4 respectively.
[Exact repeats]($PHASE1/ball/support/identical.txt) cover 17 fresh files and five development files, including full raw traces.
[Unobserved runs]($PHASE1/ball/support/unobserved.log) matched all 18 sample hashes without measurement hooks.
Earlier guard.log motor measurements are superseded by guard2.log because the first live guard probe omitted the changed recovery call.
All earlier variants shared the stock recovery code.
The corrected probe is frozen and independently checked.

Run from the isolated worktree only under the coordinator's current resource authorization.
The wrapper uses agent-process, the shared load and memory gate, one low-priority slot and a single Node thread.
Use new output labels to preserve the evidence.

```sh
export OUT=$PHASE1/ball/support
sh "$OUT/run.sh" receipt-tests sh "$OUT/review.sh" receipt
sh "$OUT/run.sh" receipt-starts node --single-threaded "$OUT/evaluate.mjs" receipt stock height closing both r9 chosen
sh "$OUT/run.sh" receipt-fresh sh "$OUT/fresh.sh" receipt-check
sh "$OUT/run.sh" receipt-freeze shasum -a 256 -c "$OUT/freeze.sha256"
sh "$OUT/run.sh" receipt-data python3 "$OUT/traces.py" verify
```

[Commands]($PHASE1/ball/support/jobs.log) and [resource ledger]($PHASE1/ball/support/usage.tsv) give the run history.
The ledger columns are job, elapsed seconds inside the slot, user CPU, system CPU, peak RSS bytes and exit status.
The ten largest raw files were compressed separately and byte checked.
Use traces.py expand through the same wrapper before replaying a script that reads an archived raw file.
See [manifest]($PHASE1/ball/support/trace-files.json) for the uncompressed checksums.
The old development tests are under test-sources or r9 and should not overwrite the current test file.
The present runner uses Node v26.15.0, the existing dependencies and no browser.

## Next integration check

Keep the official default unchanged.
Give the independent coupled-solver owner the two 1160 inputs and the full 1158 continuations.
Require a zero-load tangent and the 6 m/s receding neighbour to leave a solo launch unchanged while a genuinely loaded wall still resists.
Compare retained recoil and per-constraint normal impulse at the next step with all raw impulses, work, spin and time to clear preserved.
Recheck both falling returns and a newly reserved high-pressure trajectory before considering any integration.
Use a new integrated aerial match opportunity because the four short fresh openings never made an elevated contact.

## Session receipt

The cycle began 2026-12-22 at 05:52:29 UTC.
By 06:43:11 UTC the checks, patches, replays and archival were complete in 50 minutes 42 seconds of the 55 minute wall budget.
The measured jobs used about 94 of 150 CPU seconds including the measurement wrapper, with a peak child RSS of 466 MB.
The ledger excludes slot wait time, launcher overhead and ordinary file inspection.
No Team 5 job remained running at the process check.
The [final verification]($PHASE1/ball/support/verified.txt) checks all 77 frozen file hashes, both clean patch applications, the reverse check on the current worktree, 294 ledger rows, 22 byte comparisons after archival and the original inheritance.
