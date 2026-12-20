# Can anticipation cut the receiver's losses tenfold?

This follow-up belongs to the receiver session on branch `research/receiver-scanning`, under `research/receiver-scanning/anticipation/`.
The starting point is 75eb33a and the original 2v1 simulation.
All earlier results are development evidence.
The other sessions own gameplay, player animation and the general match runner.
Use one low-priority CPU worker at a time for data generation and a single thread for fitting.
No cloud allocation is needed.

## What tenfold means

The original learned player kept 72.78% on the standard panel.
A tenfold increase in that probability is impossible.
The primary question is whether the new receiver loses at most one pass for every ten the previous learner loses on the same fresh starts.
Keep the original binary retention endpoint, horizon, motor, contact solver, kick and defender rules.
Report rescued and spoiled passes, total losses for each arm and the paired interval for the old loss rate minus ten times the new loss rate.
Require a positive lower 95% bound on this last difference for a tenfold claim.
Report standard and difficult vision separately.
Treat a positive retention difference with lower 95% bound above zero as a smaller improvement.

Measure the contribution of attention separately.
Compare each learned receiver with tracking the ball under its own movement controller.
For an attention-specific tenfold claim require the new net gain to be at least ten times the positive old gain on standard vision, using a paired interval for the difference.
Report how often a look costs a possession that tracking would have kept and how often pressure goes unobserved before the contest.
Never reward either measure.
Also measure error in anticipating the incoming line from available sightings.
A change in a diagnostic, runtime or model size is not a tenfold improvement in football outcomes.

## Controlled development

The existing receiver moves toward the ball before the strike, waits for observed ball motion to adjust the approach line and estimates its course from recent changes in position.
Its only use for pressure is a small shift in the boot target.
Test earlier visual evidence of the likely passing line, estimates using more than two sightings and the ability to move with the first touch.
Vary one mechanism at a time and include complete current information as a reference.
Test whether the same cue can mislead the player when the passer approaches off centre.
Never expose the true kick direction, power, reaction, seed, opponent style, future contact or world position of a hidden player to an actor.
The true scene stays with the physical simulation, the observation boundary and the evaluator.
Only the explicit complete-information comparison may use exact current kinematics.
Do not optimize a scan count, direction, schedule or duration.

Use new development openings from 55000000 through 55019999.
Inspect failures before increasing sample size.
At most 500,000 exploratory plays for controller design, then at most 2 million practice rollouts across three independent fits.
Check for a usable value of attention under the new movement before committing the training budget.
If a superior movement largely removes the need to scan, report that directly.

## Separate starts

Reserve 55100000 through 55399999 for training, 55400000 through 55499999 for selection and 55500000 through 55599999 for independent validation.
Record the selection rule and freeze the candidate before validation.
Use first 55600000 for standard confirmation, 55700000 for combined narrow, coarse and delayed vision, and 55800000 through 55999999 for changes in opponents, run-up and pass conditions.
Use at least 12,000 fresh paired standard starts and at least 4,000 per stress condition.
Repeated variants of one start do not increase the independent sample count.
Use paired differences over openings with approximate 95% intervals as in the [original analysis](../stats.ts).
Keep an audit of all changed conditions, failed gates and models.
No repeated selection on validation or confirmation.

## Movement gate

Initial development included small sweeps of approach distance, lateral bias, following speed and braking margin.
The larger controlled check uses seeds 55010000 to 55012999.
Use the same starts across the standard, combined, off-centre, faster and cutting panels.
Change the approach by up to 25 mm perpendicular to the original line for off-centre passes and let physical contact decide the new trajectory.
Measure initial cross-track error at the receiver's original x using the free flight line just after the strike.
The forecast may use only the opening image.
Use old gaze throughout the movement comparison.
Compare the new receiver with components removed one at a time and with tracking, fixed and complete information.
Train a new gaze model only if both standard and combined movement improvements have positive lower paired limits and either panel shows a positive lower limit over tracking for both learned and complete information.

The [gate](results/gate.json) passed with the previous learned gaze.
The new controller retained 2976 of 3000 standard passes versus 2170 for the old controller.
Tracking with the new movement kept 2939.
Under combined visual limits the corresponding counts were 2896, 1385 and 2800.
Scanning gained 208 against a cutting defender but lost 27 on faster passes.
On off-centre approaches, 83 rescues and 82 losses almost cancelled.
All five rows use the same opening seeds.

The standard setup aligns the passer precisely with the kick.
On those starts the mean error at the receiver's original x was 0.631 m for aiming at home and just 0.012 m for the visible approach.
Off centre the latter rose to 0.424 m.
Test a further case in which the passer begins on the centre line regardless of the chosen direction.
This removes the predictive opening cue while preserving actual physical contact.
Keep those results separate from standard confirmation.

[Controlled soccer clips](https://www.jstage.jst.go.jp/article/jjpehss/53/1/53_0478/_article) support testing information available before foot contact.
[Research on cue reliability](https://doi.org/10.1080/02640414.2020.1845494) suggests checking whether a movement cue remains useful as its reliability changes.
[Pass prediction from tracking and video](https://openaccess.thecvf.com/content/CVPR2022W/CVSports/papers/Honda_Pass_Receiver_Prediction_in_Soccer_Using_Video_and_Players_Trajectories_CVPRW_2022_paper.pdf) includes cases where a kick disagrees with the player's running direction.
These sources motivate the controls.
They do not establish the accuracy of the synthetic cue or the time constants of the movement model.

## Training and freezing

Use 10,000 fresh starts per fit from 55100000, 55200000 and 55300000 and independent exploration and fit seeds 113, 127 and 151.
Allocate the four training conditions (standard, combined, fast, oblique) with an independent seeded draw per opening.
Use the previous paired rollout method with the new movement.
Expose only observed motion, estimated arrival, uncertainty, signed direction in the receiver's body frame and short memories of previous views.
No panel label or clock goes to the model.
Use the same actions and decision interval.
Compare a depth-four tree, a depth-six tree and a nine-tree forest by retention on 1200 selection openings per condition from 55400000, spaced 10000 apart.
Prefer the simplest family within 0.20 percentage points of the best mean across all three fits.
Use the seed with the highest selection total within that family, resolving ties by seed order.
Freeze all three fits from the chosen family.

On 2000 new openings per condition from 55500000 at the same spacing, require a positive pooled lower paired limit over tracking and no loss beyond one point against the old gaze with the same movement on either standard or combined starts.
If the new gaze fails this validation, retain the old gaze with the new movement as the main challenger and publish the failed validation.
No new fitting after opening independent validation.
Always compare with the previous whole receiver, ball tracking on both movement controllers, the fixed early look, random gaze, complete information and the prior learned gaze under the new movement.
The primary challenge and attention comparisons remain separate.

## Frozen model

Training used 529,968 simulated plays on 30,000 different openings.
Only 4997 of the 469,968 shoulder trials rescued a pass and 15,170 spoiled one compared with tracking after the same prefix.
The [selection results](results/selection.json) show 13,522, 13,572 and 13,819 retained passes respectively for the two trees and the forest, summed over fits on the same 4800 openings.
The simpler alternatives fell outside the allowance of 28.8.
The forest won in each training run.
Seed 127 kept 4623 of 4800 and is the frozen challenger for independent validation.
The [checkpoint](results/model.json) includes all three forest fits.

## Validation and confirmation plan

On the 8000 validation starts, the selected candidate rescued 218 passes and spoiled 96 versus tracking with the same movement.
The pooled gain was 1.53 points with a paired interval from 1.09 to 1.96.
It retained one more than the previous gaze on standard starts and four fewer under combined limits, both inside the specified tolerance.
The [validation](results/validation.json) passed.
Use forest 127 with the revised movement for confirmation, including every stress test, without tuning.

Use 12,000 starts each for standard and combined limits.
Use 4000 each for a cutting defender, a following defender, the short fast pass, the sprinting passer, slower gaze, an off-centre approach, the uninformative opening and a half-turn of the whole field.
Keep that order, starting at 55800000 with a spacing of 10000.
For the uninformative opening start the passer directly behind the stationary ball and have them approach the contact point from there.
The first image cannot reveal the chosen side, but subsequent motion can.
As a sensitivity check, extend the retention requirement from 0.6 to 1.2 s on 4000 new standard starts from 55900000, allowing another 0.6 s on the trial clock.

Pair every arm on each opening and check strike events match, including their time and speed.
Use an independent random gaze sequence per start.
Cross old and new gaze with both receiving plans, and include all three frozen fits under the new movement.
Report how much of the gain survives with gaze disabled, with the previous gaze and with only the gaze changed.
Also remove the pressure response, while continuing to run the candidate and tracking policies.
This tests whether a look helps simply because it changes ball observations.
The primary tests are standard and combined under the original horizon.
All other contrasts are descriptive.

## Confirmation

The primary results are [standard](results/standard.json) and [combined](results/combined.json).
Both are independent of all earlier passes.
The reported loss factor is the ratio of failures to retain per attempt, including unsuccessful receptions.
The two paired tests pass for the whole player.
They do not support a tenfold improvement in the contribution of gaze.
On standard passes the previous player had 3254 failures and the revised player had 94.
With new movement and previous gaze there were 126 failures.
Putting only the new gaze on the original movement increased failures to 3422.
On combined starts the corresponding counts were 6531, 387, 482 and 7049.

Each output records 13 arms.
The fields old and oldTrack use the original movement with original learned gaze or tracking.
The field gazeOnly uses the new gaze with the original movement, while previous keeps the old gaze with the revised movement.
All remaining arms use the revised movement.
The fields centred and centredTrack remove the pressure adjustment, and fit127 is the frozen candidate.
A positive retention contrast favours the first arm.
The loss test uses old failures minus ten times new failures per 100 starts.
The gaze test uses the new learned advantage over tracking minus ten times the old advantage over tracking.
A negative original advantage has no positive factor interpretation.

## Exploratory attention checks

The candidate turned in all 12,000 standard starts and in all 12,000 combined starts.
A different sequence of learnt commands could still work without looking at the current scene.
Test whether feedback matters on 4000 further openings per panel from 55910000 (standard), 55920000 (combined) and 55930000 (cutting).
Use gaze commands from 2000 unrelated donor starts per panel from 55940000, 55950000 and 55960000, replayed twice in order.
Track the ball once the donor commands run out.
Also randomize only the requested side of each nonzero command and drop stale defender memories in matched learned and tracking trials.
Compare a reflected hidden defender on the same standard openings.
Require identical evidence and choices until one side becomes visible.
Count how often the player asks to look the other way after finding a defender or an empty shoulder.
Use at most 100,000 simulated plays for these exploratory checks, without fitting or changing any policy.

The [feedback checks](results/feedback.json) used 82,000 plays.
On the combined panel the first implementation of the memory control dropped every sample whose age was positive.
That also dropped new observations delayed by the sensor and left only six starts with any sighting of the defender.
The control now discards an estimate only when no new defender sample is delivered.
The corrected arm saw the defender in 3005 starts, exactly as often as the unrestricted arm.
All other arms on the combined panel and both other panels were unchanged.
An interval for copied commands pairs the two recipients of each donor before estimating uncertainty.
Results for actively responding to sightings are exploratory and conditional on these policies.

## Contact model replication

The shared match solver changed after confirmation.
Use the original simulator at 252d4c4 for exact historical reproduction.
The updated solver at 3b386ee changes some post-contact trajectories.
Compare frozen players on the same fresh starts with the original solver and the new one, using the new match's recovery and yielding ankle state in the second run.
Use four panels of 4000 starts from 56000000, 56010000, 56020000 and 56030000 for standard, combined, cutting and concealed passes.
Run the previous player, original gaze with revised movement, tracking, random gaze, a fixed look, the frozen candidate and complete information.
Use no more than 224,000 plays and one low-priority CPU worker.
Compare the paired retention gains under both solvers, their difference and the original tenfold test on these smaller panels.
Report any reversal.
This is a transfer check only.
No new selection or fitting.

Main advanced again before the replication began.
Include a third arm at a3c46b2 with the updated ground motion, stationary ball clearance and swing rearming.
Keep the same players, openings and tests as above.
This adds 112,000 plays, for a total cap of 336,000.
All comparisons across solvers are paired by opening.
Use no physics or sight adjustments in response to replication results.
