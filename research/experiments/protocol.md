# Pass timing studies and decisions

See the [experiment guide](README.md) for commands and the shared research record.

## Timing pilot

Can a small pass timing model rescue more receptions than it costs on new starts, including unfamiliar defender reactions?
This is a bounded replication of [Experiment 002](../intelligence/stopping/protocol.md) with fewer practice openings.
It tests whether the original timing choices are useful on a small CPU budget.
It cannot identify why a player waited or establish the best controller for a match.

The [pilot](pilot.json) compares three policies with the same seed, hidden width, batch size, learning rate and epoch budget.
The direct model commits to one of 11 timings from the opening observation.
The snapshot model reuses that observation with a clock.
The repeated model can also see current motion every 100 ms.
The direct model has more output weights and different targets, so comparing these three does not isolate the value of another look.

1. Practice on 1,200 openings from 101000.
2. On 400 selection openings from 110000, choose each trained checkpoint by most receptions, then lowest loss and earliest epoch.
   Choose the configuration by receptions, then fewer losses against immediate play and finally declared order.
   Choose the best fixed delay on this same set, preferring the earliest tie.
3. Freeze the weights and fixed delay before checking 400 independent validation starts from 270000.
   Do not change the selection after this check.
4. Compare with starting immediately, always delaying 100 ms, the chosen fixed delay and the published five-response forecast.
   The forecast had 4,000 training openings and multiple opponent responses.
   It is a stronger reference with a different training budget.
5. Score 300000 through 301199 on the original mixture and 301200 through 301999 against unfamiliar 100, 300, 500 or 700 ms commitments.
   Every policy faces the same actual response, independent ball and six-second deadline.
   Count all starts, rescues, losses, clean receptions, delays and expiries.
   Require positive paired gains over immediate play in both groups with approximate 95% intervals above zero before claiming transfer.
   An absent interval cannot establish a gain.
   No result automatically changes gameplay.

The [saved pilot](results/timing-pilot/summary.json) tied all three candidates at 286 of 400 on selection.
The first listed direct model at epoch 24 tied immediate play at 299 of 400 on independent validation.
The chosen fixed delay was zero.

| Final group | Immediate | Wait 100 ms | Selected | Selected delays | Forecast | Forecast rescued / lost |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Original, 1,200 | 853 | 758 | 853 | 14 | 869 | 41 / 25 |
| Unfamiliar, 800 | 569 | 508 | 569 | 7 | 562 | 15 / 22 |

The selected model rescued zero and lost zero in each group.
The stronger forecast changed outcomes in both directions.
Its two-sided paired p-value against immediate play was 0.064 on the original group.
The approximate interval alone barely excluded zero.
After reviewing the pilot we added the exact test where available as a conservative check on small counts.
The decision about the selected model was unchanged.

### Pilot cost and recovery

On an Apple M4 Pro with Node 26.15.0, Python 3.12.13 and CPU PyTorch 2.8.0, both commands used the same plan and two simulation workers when needed.
Cold means the simulation cache was empty, with tools already installed.
These are single runs under shared machine load.

| Attempt | New physical trials | Reused rows | Collection | Run excluding HTML | Complete CLI | Child CPU | Largest child RSS |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Cold | 17,600 | 0 | 1.277 s | 5.60 s | 5.68 s | 7.51 s | 275 MiB |
| Cached | 0 | 1,600 | 0.013 s | 3.74 s | 3.78 s | 4.27 s | 265 MiB |

Use the [guide](README.md) to install the CPU environment.
Run `python3 research/experiments/run.py --replay` for the published final scores.
To measure fresh training in a clean checkout, run `"$py" research/experiments/run.py --validate-only --live`, then add `--repeat cached`.
These two measurements stop at validation and exclude the final scoring time in the table.
The original benchmark ran through final evaluation with identical frozen weights on both attempts.
A different fit cannot use the published final range.
For a full study with changed weights, use a [new plan and unused final range](README.md#run-a-new-study).
The cache only replaces simulation for training and selection.
Both original runs trained the networks and evaluated the frozen policy on live replays.
A separate `--repeat interrupted --max-seconds 2` attempt exited 124 after freezing.
Resuming through validation and then final evaluation reproduced the original checkpoints, decisions and group scores.
An earlier interrupted fit also resumed from one saved training epoch.
These repeats add no new statistical evidence.

After a recovery review we made an interrupted validation-only run stop at validation even if `--resume` omits the original flag.
An actual one-second interruption followed by a bare resume returned 299 of 400 with no final claim.
A separate review run recovered a missing page and a truncated page byte for byte without a second training attempt or a final claim.
The [method record](results/methods.json) associates the exact combined source and physics digests of the reviewed recovery changes with the published method.
The training, observations, selection, scoring and stored claims are unchanged.
Both published studies replayed with identical group scores and examples.
The separate source digest for training resumes remains strict.

### Cross-platform replay

At `3413a88` we repeated the pilot through validation in a local, offline Debian 13.8 x86-64 guest with one emulated CPU, Node 24.13.0 and Python 3.12.13.
Both research environments installed from cached packages.
The direct CPU smoke check passed in 53 seconds under emulation, beyond the full smoke script's 30-second research limit.
The hosted Codex environment and its graphics smoke remain unverified.

All 17,600 labels matched the Mac run.
Of 105,600 input values, 552 differed by up to 1.47e-15 and 54 still differed after float32 conversion.
The largest fitted weight difference was 2.39e-7.
The selected fits chose identical delays on all 1,600 training and selection starts and reproduced the same validation scores.
Using the published Mac weights, `python3 research/experiments/run.py --replay` reproduced every score and saved example on the 400 validation and 2,000 final starts without PyTorch.
Use the published weights for that comparison and keep the fitted weight check exact.

## Predicting the change in reception

The pilot's direct model waited on just 8 of 1,200 practice starts.
Of the 357 immediate misses, 91 could be rescued by some delay, including 28 that required at least two waits.
These counts diagnose missed opportunities in training.
The player cannot know which start would succeed.

The [paired target study](paired.json) changes only what the opening predictor learns.
For each of the 11 choices, subtract the outcome of starting now on the same opening and scale the difference to a target of 0 for a loss, 0.5 for a tie or 1 for a rescue.
Every label still contributes, unlike the earlier [disagreements-only test](../intelligence/stopping/protocol.md#diagnosis-and-follow-up-before-fresh-evaluation).
Earlier trees also learned differences.
Here both conditions use identical small networks, features, schedules and shuffled openings for each of three seeds.
Use the same checkpoint and candidate selection rules as the pilot, with direct controls first.
Only actual control of the pass counts in evaluation.

Start with validation only on 800 openings from 271000.
Continue to 700000 through 703999 only if the selected change model beats the strongest absolute model on selection receptions and rescues more passes than it costs on validation.
Otherwise keep these final seeds closed.
Passing this check would justify a larger test.

All six networks recovered zero passes and lost zero on selection, tying at 286 of 400.
The absolute models delayed 3, 14 and 59 times, and the change models delayed 23, 25 and 21 times.
All six began immediately on every one of the 23 misses that some delay would have rescued.
The first control won the tie and matched immediate play at 573 of 800 on validation.
The frozen forecast rescued 24 and lost 10 there.
The change model failed the continuation rule, so we did not open either final group.

## Learning from a demonstration

Can the same small opening predictor learn to wait on useful plays by copying the frozen forecast's first plan?
The [imitation study](imitation.json) compares direct outcome labels with a single demonstrated choice per opening, encoded as one positive target and ten negatives.
Use the forecast's first sighting only.
Do not use its later revisions or the outcome to construct the demonstration.
The demonstrator already learned from multiple opponent reactions, so imitation inherits that extra training history.
Measure actual receptions, not just agreement with the demonstrator.

Give both conditions the original 4,000 practice and 800 selection openings, 16 hidden units and 40 epochs.
Match initialization and shuffled opening order for seeds 17, 41 and 73.
Use the pilot's selection rule with direct controls first.
Inspect how many recoverable misses drew a delay on selection.
Freeze the winner before 1,600 independent validation openings from 275000.
Continue to 710000 through 716999 only when imitation wins on selection, beats its paired direct control on receptions for at least two seeds, and rescues more passes than it costs on validation.
Otherwise stop at validation.
An opening policy has eleven known alternatives per practice play.
Exploring those same alternatives again with reinforcement learning adds no observations to this comparison.

The first forecast plan delayed 152 of 800 times, rescued 20 passes and lost 11 on selection.
The three students matched 647, 649 and 647 plans.
Always going immediately would match 648.
The students waited on 5, 4 and 2 plays, missing all 56 opportunities to rescue a pass.
Every fit tied at 569 receptions.
The first direct control matched immediate play at 1,156 of 1,600 on validation.
Stop here and leave the 7,000 proposed final starts untouched.

## Does a simple estimate of movement help the student?

The forecast combines distances and velocities to estimate where a defender may be when the ball passes.
The [projection study](projection.json) tests one of those calculations using the existing [unopposed kick calibration](../intelligence/stopping/policies.ts).
Add a seventh input to the imitation network, the signed distance from the passing line in metres.
The control repeats the current distance in those units.
The alternative projects that distance forward at the current velocity until estimated pass arrival at the defender's depth.
Both use the same six raw inputs, demonstrations, training schedule, seven-input architecture and paired random seeds.
The estimate has no access to what actually happens after the first sighting.

We expect the estimate to help the student wait on more recoverable misses without giving up more successful passes.
Keep the same selection and checkpoint rules, with current distance first.
Open 4,000 primary and 3,000 unfamiliar starts from 720000 only if the projection wins on selection, beats the matched control on receptions for at least two of three seeds and rescues more than it loses on 1,600 validation openings from 277000.
Otherwise stop at validation.
Use the pilot's transfer criterion and report clean receptions separately.
Both models have exactly one sighting.

### Selection locked before the final comparison

All three projected fits reached 570 of 800 against 569 for their controls.
All three rescued the same opening, 110463.
This is a single rescue despite the agreement across seeds.
The first listed projected fit, seed 17 at epoch 39, rescued six and lost three on validation.
Its gain of 3 in 1,600 is uncertain.
The paired 95% interval runs from -0.18 to +0.56 percentage points.
It met the rule to continue.

After validation and before opening either final set, add the matched current-distance control at seed 17, epoch 40, as a descriptive comparison.
Keep immediate play as the primary reference and hold the selected policy fixed.
The two `best.json` files at `8c06515` have SHA-256 sums `c3836cae1d2cd056e2d7be74c3630f51eccdce301f35c51fe9d1660e94001706` and `5477b1bdba9d474f5a1e178fb0442ec0cd9ff9a9f19b36277c5e1cf982c6a015`, respectively.
Check the fitted weights, observations, selection and validation again after integration.
Require the approximate 95% interval to exclude zero in the positive direction and a two-sided exact paired p-value below 0.05 where available in both groups.
This extra check addresses small counts of changed outcomes.

### Final projection result

The two frozen fits reproduced the locked weights and the full selection and validation results.
Using the shared strike estimate changed the derived distance by at most 9e-16 metres on these 4,800 openings and left every training input unchanged at float32 precision.

| Held-out group | Immediate | Wait 100 ms | Current distance | Projected | Rescued / lost | Clean, immediate / projected | Forecast |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Original, 4,000 | 2,876 | 2,564 | 2,876 | 2,883 | 15 / 8 | 2,509 / 2,513 | 2,916 |
| Unfamiliar, 3,000 | 2,203 | 1,975 | 2,203 | 2,201 | 9 / 11 | 1,922 / 1,930 | 2,176 |

The current-distance control delayed 33 and 24 times and changed no reception outcomes from immediate play.
The [projected student](results/project-distance/summary.json) delayed 234 and 170 times.
Its paired changes were +0.175 percentage points (approximate 95% interval -0.06 to +0.41, exact p = 0.210) and -0.067 points (-0.36 to +0.23, p = 0.824).
Neither establishes an advantage.
The frozen forecast gained 40 on the original mix and lost 27 on unfamiliar reactions.
Keep both students out of gameplay.
Inspect the timing of defender contact on development plays before changing the supervision again.

Only the pilot and projection studies used new final groups.
The separate [strength study](../intelligence/power/protocol.md) shares openings with the first two validation sets and the [experience study](../experience/README.md).
The [earlier observation study](../intelligence/stopping/protocol.md#a-look-before-the-decision) shares openings with the attention study.
Do not pool those observations or count them as independent confirmation.

## Does a single delay help and hurt on the same opening?

The final groups used different openings as well as different defender reactions.
Isolate reaction time on the 800 development starts from 110000.
Compare the frozen projected student's first plan and the forecast's first plan with starting immediately.
Hold each plan and opening fixed across the five training commitments and four intermediate durations.
Count rescues, losses and clean receptions separately in each condition.
Check how often one opening has both a rescue and a loss, and inspect the first such pair in seed and reaction order.
Record the kick and first defender contact times.
Results are descriptive because each opening repeats, and these starts already influenced model selection.
If a delay has both effects, investigate what evidence could distinguish those responses before committing to the pass.
Otherwise inspect missed demonstrations first.
Use no final starts and make no change to either model.

### Contact results

The same delay both rescued and lost a pass on 5 of the student's 31 delayed openings and 68 of the forecast's 152.
These counts concern opposite effects against different responses on the same opening.
The forecast here keeps its first plan, with no later revisions.

| Policy and response | Receptions, now / delayed policy | Rescued / lost | Clean, now / delayed policy |
| --- | ---: | ---: | ---: |
| Student, five familiar | 2,896 / 2,896 | 2 / 2 | 2,556 / 2,561 |
| Student, four intermediate | 2,409 / 2,406 | 5 / 8 | 2,101 / 2,104 |
| Forecast, five familiar | 2,896 / 2,942 | 103 / 57 | 2,556 / 2,592 |
| Forecast, four intermediate | 2,409 / 2,368 | 51 / 92 | 2,101 / 2,100 |

On 110463, #8 kicked at 208 ms when starting now and 308 ms after a 100 ms delay.
Against a 600 ms run, #3 touched the immediate pass at 518 ms and the delayed pass went through cleanly.
Against a 300 ms run, the immediate pass went through cleanly and #3 touched the delayed pass at 636 ms.
This is the same opening that separated all three model pairs at selection.

We then checked all eleven options on the first contrasting pair for each policy.
On 110463 the first differing sighting came at 400 ms, yet starts at 200 and 300 ms each succeeded against both reactions.
On the forecast's first example, 110033, an immediate reaction required an immediate start, and a 300 ms run required waiting.
The first differing sighting came at 100 ms, too late to preserve both options.
A reversal alone therefore cannot tell us whether the passer needs a better common plan or earlier information.
Check for a shared successful option before training a new reader.
These are development diagnostics in this 2v1 drill.

Run `node research/experiments/contacts.ts` for the [contact comparison](contacts.ts), with times in seconds.
Compare its output with the [saved measurements](results/project-distance/contacts.json) or [replay the examples](README.md#compare-the-same-play-against-different-reactions).

### Can one plan keep all the successes?

Extend the two examples to every opening with a reversal.
For each such opening keep every one of its nine responses for which either immediate play or the original chosen delay succeeded.
Include responses on which both worked.
A replacement must preserve every one of those receptions.
Check all eleven starting times and use the [existing information bound](../intelligence/stopping/ceiling.ts) to separate three possibilities.

1. A single start succeeds for all those responses.
2. Preserving them all requires different starts, and the visible history can separate the responses in time.
3. Even a perfect planner using the visible history has to give up at least one success.

If the third case dominates, test earlier evidence or more alternatives before spending more training time on repeated sightings.
This is a hindsight check on selection plays, with no estimated performance on new starts.

| Conflicting openings | One shared start | Needs visible history | Cannot keep every success |
| --- | ---: | ---: | ---: |
| Projected student, 5 | 0 | 0 | 5 |
| Forecast's first plan, 68 | 0 | 3 | 65 |

On 110463, adding the 400 ms run to the earlier pair changes the answer.
Only an immediate start worked against it, while a 600 ms run required a delay.
The two versions were still identical when #8 had to choose.
A shared solution for two reactions can fail on the full set.

On 110413, the first forecast example where sight history could help, #3's velocity after 100 ms changed only for an immediate reaction.
That response allowed a 300 ms start.
Starting at 100 ms succeeded on every run from 300 to 800 ms.
The other two runs allowed no reception at any start.
This example shows an opportunity for a perfect reader.
It does not show that the trained player used it.

A separate calculation using physical branches and working backwards from the deadline reproduced all three counts for each policy.
Keep the current controller.
For this drill, first check whether another useful action or an earlier observation is physically available.
The bound concerns keeping every success, so it does not rule out smaller gains in average reception.
