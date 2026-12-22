# Supporting runs after an offer expires

Keep the stock game.
All six spatial alternatives failed at least one development requirement.
There is no runtime patch for integration.
Revision 4 cut the return from 1.19 m to 0.51 m in one open lane, but the frozen challenger reduced the pooled quiet return rate by only about 6% on four new seeds.
The most useful finding was that a runner ignoring the turnover still arrived just 0.10 s later.
The [portable study](run-review.patch) includes the probes, tests, immutable scoring fixtures, six independent experimental diffs and [reproduction guide](README.md).
It adds only files under research/phase1/intent/run-review.
The earlier intent.patch and the working controller represent two different earlier experiments.
Neither is this study's r5.

## A false pass on the cover test

On 2201, home-10 lost settled control to away-7 at 23.983333 s.
At tick 480 home-6 was still supporting with a 0.30 s old ball observation.
On the first clear sight at 482 he asked to press.
The body entered the 5 m radius at 485, 0.266667 s after the loss.
The runner contributed 0.555 m relative to standing still.
See [the private sequence](stock-dev-cover.json).

I repeated the prefix exactly, then gave the motor the preceding support request from tick 482 onward.
The game continued to calculate home-6's new decisions, but the control discarded them.
The motor never received a defensive request, yet home-6 entered at 487 after 0.366667 s and still contributed 0.555 m.
It would pass an entry test allowing 0.20 s delay.
The [negative control and missed arrivals](audit.json) include the prefix and private observation hashes, actual positions, requests and entry events.

For the next integration check, pair the same loss, runner and pre-cue motion.
Where the runner was still supporting and now sees the opponent clearly controlling the ball, require a press, cover or chase request on the cue or either of the next two decision ticks as well as useful physical closing.
Require a controller blindly replaying support to fail.
Keep missing sightings, earlier defensive responses and regains separate.
Judge the continuing-run arm on a still-open lane and reject a player who ignores a visible blocker.
Test the combination on new starts before making it an acceptance rule.

## What caused the return

The [diagnosis](diagnosis.json) covers every historical quiet return.
Only 15 of 36 were continuous support over all 41 samples.
Twelve of those lost an offer and ten changed or dropped an offer at a scheduled refresh.
The sets overlap.
Four were entirely cover.
A quiet screen cannot exclude every tactical reason to move.

- In 2201, [home-2](stock-dev-stale.json) lost the first offer at tick 334 when the ball observation aged to 0.50 s.
  [Home-5](stock-dev-pass.json) lost it at 911 before its scheduled 914 renewal.
  The estimated teammate distance had passed 3 m after a pass.
  The runner was almost still at 920 and scanned from 934.
  [Home-4](stock-dev-renewal.json) did lose an offer at renewal at 974, just as the ball advanced and the role moved.
- On 83167, [home-2](stock-dev-contest.json) retargeted at 185 before expiry at 186.
  He requested cover at 208 during an unsettled passage.
  That 171.46 degree turn was never a required correction.
- On 2204, [away-8](stock-dev-open.json) was 2.88 m from an open offer at 847.
  The target moved to his current feet, another offer appeared, the sight aged and the next fresh sight at 863 prompted a different run.
  With support throughout, he moved 3.64 m in and 1.19 m back through 174.4 degrees.
  The [shorter passing lane](r4-dev-open.json) reduced the return to 0.51 m after a 3.11 m approach.
  Only one sample met all the stringent stop, space and sight conditions.
  The [2202 home-5 route](stock-dev-risk.json) had a projected risk of 0.73 at tick 619 and the new lane was safer.
- The [pressure probe](observation.json) added one marker to the final raw sight in a shadow decision at 845.
  At the same 1.671 m distance a hidden marker left both belief and request unchanged.
  A visible marker at the expected stop changed the requested displacement from zero to 2.332 m with the identical seen ball.
  This was a one-observation test, without a new body on the pitch.

## Measured revisions

The [protocol](protocol.md), [chosen branches](branches.md), [feedback](feedback.json), [ranking plan](analysis-plan.md), [selection lock](selection-lock.json), [challenge lock](challenge-lock.json) and [paired results](review.json) separate development from selection and the held-out check.
Development used 2201-2205 and 83167, selection used 9853400-9853405 and the frozen challenge used 9853500-9853503.
A return means a quiet 3 to under 5 m one-second approach followed by at least 1 m back at 135 degrees or more.
The other turn check requires both one-second legs in the speed band and a turn of at least 60 degrees.
An assisted entry requires the runner to get within 5 m of the moving ball and contribute positive distance over the stationary starting spot.
Censored chances stay in the denominator.

| Revision | One change | Development returns | Support starts | Assisted cover | Selection returns |
| --- | --- | --- | --- | --- | --- |
| Stock | The game is unchanged. | 36/203 | 1037 | 4/16 | 28/204 |
| r1 | Compare the planted stopping point at renewal. | 17/140 | 902 | 3/13 | 18/180 |
| r2 | Compare it only near the prior offer. | 21/198 | 1106 | 5/23 | 22/212 |
| r3 | From stock, brake inside a viable offer area. | 15/190 | 1003 | 4/20 | 33/209 |
| r4 | Accept the latter half of the passing lane too. | 25/254 | 993 | 1/6 | 15/181 |
| r5 | Keep going while useful forward room remains. | 20/228 | 1030 | 5/18 | 23/243 |
| r6 | From r4, ease toward the role edge. | 30/226 | 1028 | 4/12 | 26/208 |

The first revision removed 31% of quiet opportunities and delayed the same home-6 entry by 1.35 s in [its replay](r1-dev-cover.json).
It also failed the existing test for finding an angle around a screen.
Revision 3 passed the development quiet checks but reversed the gain on selection.
Revision 4 alone passed all five single-passage checks, then lost ten of sixteen at-risk cover opportunities in free play.
Revision 6 still returned 1.002177 m on the open example.
The ordinary control estimator, private vision, interception search, ball, rules, movement and original offer clock stayed unchanged in all revisions.
A stopping point estimated from planted acceleration cannot predict exact flight and planting.

## Frozen challenge

The eligible pooled leader r5 had 43/471 quiet returns across development and selection against r4's 40/435 and stock's 64/407.
The margin over r4 was only 0.065 percentage points.
The choice was for falsification only.
It had already failed development.
The source SHA-256 was 7f467e45254edb7d752ba81b5270e9a67fc300656dd85ba6c50aa52182e6d2ee.

| Opponent and policy | Quiet returns | Median rate by seed | Quiet turns | Entries | Assisted | Median assisted | Fast support ticks | Support starts | Arrivals |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Compact stock | 31/301 | 11.23% | 17/93 | 7/16 | 7/16 | 0.358 s | 33341 | 1166 | 419 |
| Compact r5 | 30/303 | 7.79% | 27/78 | 6/24 | 5/24 | 0.583 s | 36987 | 1315 | 485 |
| Advanced stock | 33/284 | 12.53% | 13/65 | 7/12 | 6/12 | 0.558 s | 40931 | 1447 | 460 |
| Advanced r5 | 30/281 | 10.68% | 21/68 | 9/19 | 7/19 | 0.592 s | 40810 | 1455 | 498 |

Each opponent improved on two seeds and worsened on two.
The pooled quiet return rate moved from 64/585 to 60/584, a relative reduction of about 6%.
Neither opponent halved the median.
The two-leg quiet turn and assisted entry rates worsened for each opponent.
The four seeds are shared across both ends and both plans.
These first minutes establish no full-match result.

Against the compact opponent 144 support starts had the same observable prefix, 28 arrivals were retained, two lost and none gained.
The two losses were away-8 on 9853501 at tick 76 played both ways.
Stock got within 1 m at tick 88 and reached 0.753 m from the original point.
Revision 5 asked to settle at ticks 81-90, came no closer than 1.216 m in the first second and remained outside 1 m through tick 116.
Changing only away-8 reproduced the loss in both orientations.
Against the advanced opponent all 24 arrivals were retained on 154 matched starts, with none gained.
A missed original target is not necessarily a missed pass.

The free-play turnover keys shared only two events in compact and none in advanced.
No pair had assisted success in both versions.
The aggregate decline from 13/28 to 12/43 cannot identify a per-player delay.
The separate 13 first at-risk runner interventions retained all six assisted successes with none gained, but only one changed the requested point.
The preselected first arrivals and cancellations missed the two adverse cases above.
Both the aligned and unmatched counts matter.

## Reproduction and limits

The worktree is $EXPERIMENT_CHECKOUT on t3/phase-1-purposeful-runs-and-decisions at fa0d8af952a83b95c6d4e3617247448be6d6aa90.
The last read-only coordination SHA was 38e33b92d94c68ce96c3c90715a6892daf056bcf.
All eight previous tactics assignments had completion reports, with no unanswered order for this study.
The prior working decisions.ts and support test still match the original round 10 files and the earlier intent.patch still matches round 5.
No commit, new runtime patch, publication, browser, dependency installation, full match or final-range attempt was made.

The [commands](README.md) run from the repository root with Node 26.15.0, one low-priority job and the shared admission guard.
The [source notes](../../SOURCES.md) suggested checking arrival separately from expiry and varying visible pressure while holding the ball sight fixed.
The [HELIOS intention](https://github.com/helios-base/helios-base/blob/master/src/player/intention_receive.cpp) and [FIFA exercise](https://www.fifatrainingcentre.com/en/practice/talent-coach-programme/position-specific-training/individual-actions-developing-central-midfielders.php) were used through those supplied notes, without a browser or imported code.
See the [stock decision path]($EXPERIMENT_CHECKOUT/artifacts/run-review/stock/src/eleven/decisions.ts) and the [study guide](README.md) for the primary simulation sources.

The [application receipt](application.json) verifies the patch against a clean temporary baseline index, reversal to the exact base tree and byte-identical restoration.
All twelve held-out report, support and summary files matched from fresh restored source.
The loss audit and one-observation check also repeated exactly.
The [verification receipt](verification.json) lists the fourteen hashes, the two retained inputs, test totals and type-check settings.
These repeats check reproducibility on already inspected data.
The [restored checks](verified-tests.tap) passed 51/51.
Across the other five rejected alternatives, [119/120 shape checks](shape-rest.tap) passed, with the r1 failure preserved.
Scoped strict TypeScript checks passed on stock and all six experimental decision paths.
The project release suite and physical hardware were outside this offline study.

Work began at 06:01:51 UTC on 2026-12-22 and resumed after a capacity interruption at 06:19:51 UTC under a revised 07:24:51 UTC deadline.
The [serial ledger](cpu.jsonl) charged 123.02 s through the final feedback entry against 160 CPU seconds, with an allowance left for wrapper costs.
The [resume note](resume.md) explains how the earlier receipts were counted.
The independent final range 9841000-9841099 is untouched.
The historical, selection and challenge starts here must now be treated as inspected.
