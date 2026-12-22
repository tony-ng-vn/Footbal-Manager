# Held result on the frozen inputs

The mechanical checks passed.
Keep the candidate under a distinct simulator version.
The movement screen failed for both opponents.
The contact data leave reception safety unresolved.

Twelve new starts supplied the independent sample.
Each played at both ends against the same two away plans for one minute, giving 48 matched contexts with one stock and one joint path in each.
The four additional context pairs were exact repeat checks only.
The first 12 starts are now used and the other 88 remain sealed.
The [selection rules](panel.md), [seal](lock.json) and [ledger](opened.jsonl) precede the observations they govern.
The [full report](panel.json), [every context](contexts.csv), [physical exposure](exposure.json) and [independent cross-check](fractions.json) keep the adverse results.

## What the comparison measures

At each support call, both versions see the same observer's belief, assigned role, direction, coach instruction and prior phase on one played path.
An exact arithmetic calculation labels whether the supplied area centre truly crosses the tactical cushion.
An offer or a clearance can mask a changed comparison.
A different request can also leave the next physical state unchanged.
The same analysis on the other version's path checks whether the result depends on which path supplied the observations.
Both analyses include the same starts and many of the same early decisions.
Do not add the two counts as independent observations.

| Measure | Stock path | Joint path |
| --- | ---: | ---: |
| Reproduced outfield role requests | 1,009,437 | 1,009,222 |
| Nonnegative depth with a usable line | 266,162 | 259,682 |
| Exact equalities | 61,801 | 58,730 |
| Old false checks, all at equality | 16,224 | 15,783 |
| Incorrect joint signs | 0 | 0 |
| Genuine excess preserved | 3,050 | 2,452 |
| Corrected comparisons hidden by local offers | 5,436 | 5,649 |
| Corrected checks visible outside overrides | 10,788 | 10,134 |
| Different delivered commands | 10,375 | 9,909 |
| No following tick | 8 | 6 |
| Single-command continuations | 10,367 | 9,903 |
| Any body displacement difference | 9,755 | 9,177 |
| At least 1 mm difference | 6,152 | 5,469 |
| At least 1 cm difference | 4,158 | 3,544 |
| Interventions with a contact somewhere on that tick | 573 | 549 |
| Affected player's own immediate contact | 0 | 0 |
| Altered immediate contacts, ball positions or events | 0 | 0 |

All 12 starts showed corrected checks in both analyses.
The largest measured one-tick displacement difference was 2.625 cm.
No eligible observation had exactly zero depth.
The unchanged negative-depth predicate had no discrepancy in 190,108 original-path and 191,877 joint-path opportunities.
The independently constructed negative-depth counterexamples in [the probes](MECHANICS.md) still stand.

| Context | Stock observations | False checks corrected | True excess preserved | Changed commands | At least 1 cm |
| --- | ---: | ---: | ---: | ---: | ---: |
| Compact, positive home direction | 65,240 | 3,391 | 52 | 2,125 | 801 |
| Compact, negative home direction | 67,146 | 3,720 | 107 | 2,472 | 906 |
| Advanced, positive home direction | 66,909 | 4,522 | 1,246 | 2,788 | 1,142 |
| Advanced, negative home direction | 66,867 | 4,591 | 1,645 | 2,990 | 1,309 |

The [first changed request on the first advanced start](exposure.json) is home-9 at tick 60 on 9841000, positive direction.
The centre is exactly on the cushion even though the stock comparison shows 3.552713678800501e-15 m of excess.
The change in requested destination is 1.4 m.
The player's next position changes by only 5.07e-6 m.
The same-input one-tick trial has no contact.
The first larger recorded example on the compact original path is home-9 at tick 83.
There the destination changes by 1.3821 m and the next position changes by 1.9324 cm.
These observations separate the tactical sign, command and physical outcome.

## Why this cannot establish receiving or covering safety

The detached factual replay matched 12,283 intervals on the original path and 11,904 on the joint path, including 813 and 736 physical contact events.
In the alternative-request trials the supporting runner had no own contact during the six steps at risk.
In the following three seconds, 316 original and 240 joint substituted requests preceded a touch by that same player in the actual play.
Those links reduce to just 51 and 44 distinct touch events.
None of these first subsequent contacts was a strike.
There were 9,399 and 9,061 full windows without a touch, 192 and 149 earlier whistles, and 460 and 453 recording cutoffs.
Later touches are associated observations only.
The new state can affect other players and future decisions after the first tick.

The two prespecified development swing controls caught 126 changed contact records in 961 trials.
That shows the instrument could detect an effect while leaving the held receiver question unanswered.
Python independently verified the exact signs of all 32,007 changed comparisons and 928 fixed unchanged examples.
It also checked the 20,270 available one-tick distances and 7,408 actual contact clocks across both paths.
The 14 last-frame commands remained censored.
The saved controls, risks and unaltered calls are included in the compressed data.

## Divergence and adverse outcomes

A line change was the first observable difference in 45 contexts.
The other three began with a settling remainder on the same input.
All three of those cases came from compact play, two positive and one negative direction.
Each engine's own read-only advance observer found zero differences on the same ground-only, airborne miss and continuing-rebound inputs.
The original path supplied 335,978 ground, 11,861 air and 118 continuing-rebound calls.
The joint path supplied 334,716 ground, 12,264 air and 126 continuing-rebound calls.
The changed 3,288 and 3,176 landing evaluations include predictions and repeated sweeps.
They cannot be counted as real touches.

All 48 pass strikes within the still-identical prefixes kept their next contact outcome class.
After divergence all 48 event sequences eventually differed in kind, actor, team, action or restart.
The next different player's contact after a pass is just a physical contact.
It provides no assurance of subsequent control.

| Next different player or stopping condition | Stock compact | Joint compact | Stock advanced | Joint advanced |
| --- | ---: | ---: | ---: | ---: |
| Pass strikes | 302 | 309 | 307 | 308 |
| Teammate | 243 | 235 | 231 | 246 |
| Opponent | 51 | 71 | 65 | 60 |
| Whistle | 0 | 0 | 3 | 0 |
| Cutoff | 8 | 3 | 8 | 2 |

Across all contexts, 21 lost teammate contacts by count, 20 gained and seven were unchanged.
The number of pass strikes changed in 43 contexts.
A difference in contact counts therefore mixes a different number of attempts and different histories.
The only goal occurred in the old advanced reversed opening 9841009 at 58.694833347201 s.
Away-9 struck at 57.3538387701751 s.
The original ball crossed at x = 52.61 m, y = -0.4642817975 m.
Joint ended 0-0.
The first support split was away-11 at tick 29, positions diverged at tick 30, and the ball differed at tick 66.
The goal occurred much later.
The data do not establish that the early support change caused the lost goal or that the game miscounted a crossing.

## Counterexample to a one-number acceptance rule

The old commitment proxy registers a quiet reversal if an isolated 3 to under 5 m incoming leg is followed by at least 1 m in a direction 135 degrees or more away.
The quiet turn test keeps both legs at the original speed band and uses a 60 degree threshold.
A timely entry requires reaching within 5 m of the ball within three seconds of confirmed loss and before the next regain or stoppage.
The assisted check additionally requires a smaller gap than remaining stationary.
It can credit a runner who was already moving, so it cannot establish the cause.

| Diagnostic | Stock compact | Joint compact | Stock advanced | Joint advanced |
| --- | ---: | ---: | ---: | ---: |
| Isolated turns | 130/399 | 141/447 | 117/421 | 130/458 |
| Quiet turns | 62/242 | 84/288 | 56/214 | 72/260 |
| Quiet returns | 122/1,045 | 112/1,090 | 103/850 | 94/936 |
| Median return rate per start | 11.61% | 10.43% | 12.66% | 10.81% |
| Settled losses | 129 | 125 | 114 | 142 |
| Already within 5 m | 66 | 70 | 59 | 68 |
| At risk | 63 | 55 | 55 | 74 |
| Censored | 20 | 12 | 16 | 20 |
| Missed | 23 | 23 | 15 | 16 |
| Timely entries | 20/63 | 20/55 | 24/55 | 38/74 |
| Assisted entries | 19/63 | 16/55 | 22/55 | 30/74 |
| Median successful assisted time in seconds | 1.092 | 0.754 | 0.429 | 0.483 |

Both opponents retained at least 80 percent of exposure.
Neither halved the median quiet return rate and both quiet turn rates increased.
Against compact, a lower quiet return rate and a faster median among successful responses coincided with a decline in assisted entries from 30.16% to 29.09%.
The matched loss rule found zero identical prior frames with corresponding losses out of 243 stock and 267 joint losses.
The 0.20 s matched delay is unknown.
These diagnostic results reject movement acceptance without showing that the numerical repair is a worse controller.
A changed sequence does not permit pairing losses by ordinal.

For this revision supersede raw turn counts as the numerical test with exact comparisons on the same private view.
Use the achieved movement and real event record when assessing the effect.
Keep the movement and cover screens as adverse checks and the lack of matched responses visible.
