# Reach 13. Dry square delivery

**Keep for integration review.**
The frozen change removed all 304 earlier false positives and made zero direct-arrival promises on 12,092 unreachable final marks.
It timed 21,010 of 22,468 reachable marks within 0.25 s (93.51%).
The other 1,458 were declined, all at or within 0.05 mm of the measured stop.
No timing error on an accepted mark exceeded 0.020011 s.
The ball can stop short of the chosen aim while a runner still meets it earlier.

This is a local perception experiment.
It is uncommitted, unpublished and unmerged.
No changes to the motor, contact solver, strike, turf, referee, decisions.ts, other controllers or prior studies.
The earlier handoff, first patch, trial and red tests remain in the parent folder unchanged.

## Source and patch

Worktree `$EXPERIMENT_CHECKOUT`.
Branch `t3/football-13-can-the-receiver-really-get`, HEAD `fa0d8af952a83b95c6d4e3617247448be6d6aa90`.
Local assignment reach 13.
The last read of coordination was `38e33b92d94c68ce96c3c90715a6892daf056bcf`.
No order addressed this assignment.
There were no remote writes.
The pre-existing untracked .entire directory was left alone.

Use [reach.patch](reach.patch) once, or use the two component patches together.
Do not layer the earlier stopped-study patch under this patch.
The full patch SHA-256 is `5d16dc217f8f1e22fdd3a076ff1470bf8b86cdcbb273ba922a2a77329a7eac1f`.
[Core and tests](core-and-tests.patch) excludes [the player guard](player-guard.patch) for separate conflict review.
The two parts depend on each other for safe scoring and type checking.
The only overlap with receiver work is the hunk around chooseKick / consider in src/small-match/player.ts, lines 198-209 on this base.
Preserve the other branch's receive and approach logic.
Do not drop the guard when reconciling changes.
No decisions.ts changes.

- src/small-match/perception/reach.ts owns the bounded table, times, available meeting lane and defender crossing.
- src/small-match/player.ts skips an unavailable meeting or missing time before calling the value function.
- src/eleven/offers.ts uses the existing rejected-cost convention for an impossible offer.
- src/eleven/match.ts requires an actual arrival at the threatened depth for a proposed run.
- tests/pass-reach.test.ts adds six focused regression tests.
- research/phase1/reach contains README.md, deliveries.ts, cost.ts, contact.ts and prefix.ts.

## What changed

The [standard impact](https://github.com/tony-ng-vn/Footbal-Manager/blob/fa0d8af952a83b95c6d4e3617247448be6d6aa90/src/physics/strike.ts) launches a stationary square ball.
The [match turf](https://github.com/tony-ng-vn/Footbal-Manager/blob/fa0d8af952a83b95c6d4e3617247448be6d6aa90/src/small-match/turf.ts) supplies every subsequent measurement at DT.
The [real contact path](https://github.com/tony-ng-vn/Footbal-Manager/blob/fa0d8af952a83b95c6d4e3617247448be6d6aa90/src/small-match/rules/contact.ts) rounds impacts and uses the fractional remainder of the first step.
This motivated an independent second measurement through stepBall and explicit near-stop uncertainty.
There is no second friction or drag law.
The match does not import research code.

The query interpolates distances at equal ticks between neighbouring 0.1 m/s swings.
It searches for first arrival by binary search.
A third measured endpoint estimates the local curvature of range with swing.
Tracks are lazy and bounded to 121 grid entries including zero, up to the motor's 12 m/s maximum.
The empirical safety allowance is five parts per million of range, with a five-micrometre minimum.
It is not a proof of a bound under other physics.
A planner only knows a requested speed, independent of later execution.

A missing passTime is undefined.
For a reachable direct aim the existing direct fallback is preserved, including for short carries.
For an overlong aim the latter half of the available lane is searched in eighths through the last moving point.
The same 0.2 s recognition delay plus estimated runner arrival must fit.
A defender can step back to the stopping area, but no player can cross a nonexistent continuation.
A coach still counts a player already behind the line separately from predicting a future delivery.
The full match is the timed caller.
Untimed drill preferences and the previously observed incoming-ball forecast are unchanged.
The archived receiving-glance probe loads its pinned archive and was left alone.

## Selection and falsification

See [protocol](PROTOCOL.md), [all feedback](feedback.json), [frozen files](frozen.sha256), [audit](audit.json) and [trial records](rounds).
The first two array entries are historical and refer to the parent folder.
Each subsequent decision preceded the next change.
The trial scripts use the original source through local read-only links.
The corrected focused-test subtotal in round 7 supersedes the counting slip in round 6.

| Same development marks | False positives / 3010 | Hits / 5630 | False negatives |
| --- | --- | --- | --- |
| Old formula | 3010 | 3432 | 0 |
| Nearest speed | 304 | 4860 | 430 |
| Equal-time linear interpolation | 136 | 5526 | 104 |
| Corrected endpoint | 0 | 5446 | 184 |
| Fixed 0.2 mm margin | 0 | 5130 | 500 |
| Proportional uncertainty | 0 | 5264 | 366 |

Linear interpolation fixed 230 of 304 prior errors but introduced 62 new false positives.
The unguarded correction cleared the preset grid yet overpromised at 78 of 480 one-micrometre-beyond challenges.
On 720 development launches across six starting phases, the worst positive relative error was about 1.25 ppm.
The fixed margin cost too many weak passes (1,910/2,150 hits).
The proportional margin raised that to 2,040/2,150.
No data in the independent allocations were used for tuning.

[Audit](audit.json) reproduces the 11 m/s swing, 15.486348 m/s launch and 37.686263 m dry stop at the 7.80833 s sample.
The old time for 40 m was 5.911345 s.
The new estimate declined 40 m and matched all 11 shorter crossing samples, including 18 m in 1.8417 s, 30 m in 4.0167 s, 35 m in 5.55 s and 37 m in 6.6667 s.
The old value at 18 m was already close (1.8270 s).
The old value at 37 m was 5.2345 s.

## Independent results

Freeze time was 05:53:49 UTC.
The original gate was zero false promises plus at least 90% within 0.25 s over all measured positives, including every rejection.
The two holdouts have 240 seeds each, two angles and both standard impact and real stepBall starts.
Repeated distances on the same 960 paths per holdout are correlated.
The measured time is the first 120 Hz sample crossing a mark, measured from contact.
The empty test pitch is wide enough for every angle to reach rest.

| Set and path | Timely / reachable | False positives / unreachable | False negatives |
| --- | --- | --- | --- |
| [Development stress](stress.json) | 7006 / 7504 | 0 / 4016 | 498 |
| [Validation](validate.json) direct | 10500 / 11238 | 0 / 6042 | 738 |
| Validation contact sweep | 10494 / 11238 | 0 / 6042 | 744 |
| [Final](final.json) direct | 10504 / 11234 | 0 / 6046 | 730 |
| Final contact sweep | 10506 / 11234 | 0 / 6046 | 728 |
| Final extra random marks | 9688 / 9688 | 0 / 1832 | 0 |
| Final one micrometre either side | 0 / 960 | 0 / 960 | 960 |
| Final including both extras | 30698 / 33116 | 0 / 14884 | 2418 |

Validation 9863200-9863439 reached 93.41%, or 92.60% including extras.
Final 9863500-9863739 reached 93.51%, or 92.70% including extras.
On the final primary grid the old estimator hit 13,792 and overpromised every unreachable mark.
Across timing and rejection there were 19,742 rescues and 432 losses against the old rule.
The candidate timed all accepted positives within tolerance.
Its primary median absolute error was zero, p95 was 0.00644 s and maximum was 0.02001 s.
All 960 exact stops were rejected and another 498 marks 0.05 mm before rest were rejected.
The final rate within 1 cm of rest was just 3,198/4,656 (68.69%).
Outside that band it was 17,812/17,812.
The physical reference and sweep stops differed by up to 0.0671 mm on this final set.

An [additional diagnostic](challenge.json) after freezing used all 120 speed midpoints in five starting phases.
It accepted all 600 marks 0.5 mm inside the stop, rejected all 600 marks 1 micrometre past it, and declined all 1,200 marks at rest or only 1 micrometre inside.
That extreme panel alone scores 600/1800 reachable hits.
It is separate from the two preregistered panels and shows the price of numerical caution.
In another 180 cases over three bearings, two directions, ten lane lengths and three runner speeds, the 126 accepted early meetings fitted both measured ball time and the runner estimate.
A marker at each accepted point was a threat.
All 54 rejected runs were too late by that same movement estimate.
For example a stationary runner 40 m away could meet at 28.265 m after 3.622 s.
This is a reach test, not a guarantee that a controller will take possession.

## Live contact and transfer

The [one-player drill](contact.json) changed only the swing cue and used the real motor and stream.
Home-8 contacted the ball at tick 10, substep 2, fraction 0.7164 (0.522637 s).
With a 0.25 s cue, 11 m/s was available and the ball stopped after 37.68624 m.
With a 0.35 s cue the same request produced 7.5 m/s and only 20.94042 m.
At 20 m the late ball took 4.62736 s, versus 2.13333 s using requested swing and 4.63333 s using achieved swing.
At 0.40 and 0.45 s cues power fell to 4.5 and 1.5 m/s.
The last three of eight cases opened with passive contact and had 2, 6 and 6 impulses.
Those cases have no isolated stop claim.

[Matched summaries](verified.json) cover 15 s per fixture, 301 frames each.
Every starting hash matched between versions.
In each version the replay with the release-time meter matched all 3,010 frames including events and frame hits across development and independent fixtures.
All 53 stock and 50 candidate independent strikes matched the spent-swing meter.
Pass strikes below requested speed were 6/32 stock and 3/32 candidate.
The first subsequent contact was with a teammate in 12/15 stock versus 10/14 candidate validation passes and 13/17 versus 14/18 final passes.
The candidate had three unresolved independent next contacts and 12 of 44 distinct activated pass choices without a matching pass strike before cutoff, versus two unresolved and 7 of 39 for stock.
A next contact is not control.
A censored choice is not necessarily a miss.
This does not demonstrate better tactics or fewer turnovers.

[Final candidate](candidate-final.json) seed 9863740 home-6 chose at tick 110 and struck at tick 119, substep 0, fraction 0.8334.
The request was 9.793 m/s but achieved swing was 3 m/s, launching at 4.675 m/s.
Away-8 struck next at 6.927 s.
An achieved stationary square 3 m/s strike would launch at 4.224 m/s.
The live collision also depends on incident velocity and geometry.
[Development baseline](base-develop.json) seed 2201 home-10 at tick 213, substep 5, fraction 0 requested 5.181 m/s and attained 2 m/s.
That contact does not recur at the same tick after the earlier choices change.
The development anchors are not acceptance cases.

## Cost, checks and next step

[Cost](cost.json) used seven alternating batches of 131,072 matched warm queries, including rejected queries.
The median was 46.60 ns per call versus 10.10 ns.
A cold fill of 120 positive speeds took 12.71 ms.
The first independent matches used 1,387.456 versus 1,269.400 ms CPU total, about 9.3% more.
The warm alternated repeats in [validation](warm-validate.json) and [final](warm-final.json) used 3,653.655 versus 3,479.118 ms CPU over 32 pairs.
This is 5.02% extra, about 0.0182 ms per 20 Hz tick on this Mac.
All repeated final frame, event and coaching hashes matched their own version.
These are different subsequent game paths and single-machine timings.
Recheck the overhead with the combined branches.

The run resumed at 05:42:24 UTC on 2026-12-22 and completed in about 20 wall minutes.
The [CPU log](cpu.tsv) records about 31 CPU seconds of limited commands, below the 90 s budget.
Use [run](run) for the single low-priority admission slot and memory/load checks.
Node was 26.15.0, single threaded with one V8 pool slot, and tests used concurrency 1.
The focused TypeScript check covered all four study scripts, six new tests and their imported production dependencies.
104 distinct tests passed across [27](focused-2.log), [46](guards-final.log), [23](transfer.log) and [8](recording.log).
The recording test used the existing dependency installation read-only via a temporary link, removed afterward.
There was no installation, full suite, browser, build, long match, other-surface validation or shared-branch integration.

Run these commands from the stated worktree with the folder containing this handoff as OUT.

```sh
lab=research/phase1/reach
"$OUT/run" node --single-threaded --v8-pool-size=1 "$lab/deliveries.ts" audit
"$OUT/run" node --single-threaded --v8-pool-size=1 "$lab/deliveries.ts" validate
"$OUT/run" node --single-threaded --v8-pool-size=1 "$lab/deliveries.ts" final
"$OUT/run" node --single-threaded --v8-pool-size=1 "$lab/contact.ts"
"$OUT/run" node --single-threaded --v8-pool-size=1 "$lab/cost.ts"
"$OUT/run" node --single-threaded --v8-pool-size=1 "$lab/prefix.ts" final
"$OUT/run" node --single-threaded --v8-pool-size=1 "$OUT/stock/$lab/prefix.ts" final
"$OUT/run" node --single-threaded --v8-pool-size=1 "$OUT/timing.mjs" final
"$OUT/run" node --single-threaded --v8-pool-size=1 "$OUT/challenge.mjs"
"$OUT/run" node --single-threaded --v8-pool-size=1 --test --test-concurrency=1 tests/pass-reach.test.ts
```

The archived stock helper uses identical prefix.ts and the original source paths.
The remaining exact commands and trial inputs are in cpu.tsv and feedback.json.
[Patch checks](patch-check.log) verified application against the original source, file equality and all frozen hashes.
The [six new tests](from-patch.log) passed on that applied copy.
The repeated grid and the fresh patched copy produced the exact same final JSON SHA-256 `8e5d6239ffbffc0b4d72a326825b908540fb51ba0626930db31205fcff3904aa`.

**Next integration check.**
Reconcile only the player guard with receiver work.
Repeat the square and swept contacts against any new turf law, then check the same coach and crossing cases with the receiver and decision patches together.
If any parameters change, use fresh groups for a new acceptance decision.
Do not infer successful receipt from a clean time estimate.
