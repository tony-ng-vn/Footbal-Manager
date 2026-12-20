# Receiver scanning protocol

This is a research drill on the small-match motor and contact solver at d09dee4.
No change to gameplay is proposed.
All starts, including bad kicks, count once.
The opening is the pairing unit across players, conditions on the same seeds, and training runs.

## Before fitting

Development used seeds 47000000 through 47002599.
A body turn alone was inconclusive.
Stepping forward only with a sighting lost to stepping forward unconditionally.
A moving target and responsive kick made the passes less consistent.
Keep the stronger proactive receiver and an identical, pre-aimed pass for every arm.
The sprinting run-up sometimes produced an unpowered nudge before a strike.
Keep that run-up for a stress test.
Trials with varying marking distances and lane coverage replace a mark that always stood 2.5 m away.
A coarse peripheral sample used to overwrite a more reliable trajectory.
The regression test covers the resulting false swerve.

Use [gate.ts](gate.ts) on 5000 new starts from 47010000.
Before training, require a positive lower paired 95% limit for retention from one initial shoulder look versus ball tracking, and from using the pressure side versus reversing it with the same look.
A sustained look away must have a negative upper limit.
When the first-touch response is disabled, the estimated benefit of the initial look must shrink.
Show all arms, including fixed foot offsets and a longer approach.
Failure stops fitting pending a documented diagnosis.
Use these starts only to decide whether attention is worth studying.

## Endpoints

The main endpoint and sole practice return is a binary retained reception.
A reception needs a strike from the passer, a subsequent receiver touch and control within one second of that touch.
Control uses the small-match thresholds for sustained proximity and relative speed.
Count retention if the receiver has control again or still has it 600 ms after first control without another player's intervening touch.
The 4.5 s clock runs from the opening.
A defender control or pitch exit ends the trial.
Count a defender touch before the receiver as an interception, even if the ball later reaches the receiver.
Also separate clean receptions, actual defender control and quick control within 350 ms of the first touch.
Post-impact speed and separation 200 ms later are conditional on obtaining the measurement.
Report retention both per opening and conditional on reception.

Only gaze differs across the five main arms.
A 5 Hz command can request either shoulder or track the estimated ball.
The receiver can keep, reverse or replace the command until their own first touch.
After contact all arms use the same ball-tracking request.
Count a requested excursion reaching 60 degrees from the ball and its return within 30 degrees before either contestant touches it.
Report separately how many completed turns actually lost ball visibility.
Use true bearing only for measurement.
Do not use gaze, ball visibility, defender sightings, future state or a movement label as reward.

The [gate passed](results/gate.json) before fitting.
The early look saved 139 and lost 81 retained receptions.
With no steering it saved one and lost one.
An unconditional deeper approach did not beat the tracking comparison.
All 60000 runs took 18.87 wall seconds locally with one low-priority Node process.

## Practice and model comparison

Use three disjoint sets of 6000 openings starting at 47100000, 47120000 and 47140000.
Use independent exploration and fit seeds 17, 41 and 73.
Compare a context-free return, a shallow decision tree and a small forest on 3000 validation starts from 47200000.
Retain the simpler method within 0.25 percentage points of the best three-run mean on validation.
A validation result can motivate a diagnosis, never a change to already opened test panels.
Keep the first fit and disclose any additional comparisons.
Do not train on fixed strategy labels or on results from the pre-training check.

The collector replays each legal prefix and changes just the current 200 ms command.
It tries both shoulders and centre, then tracks the ball for the rest of each comparison.
The same continuation is used for every action.
Subsequent choices are unrestricted in validation and evaluation.
The collector mixes tracking and random prefixes so it visits off-centre states.
The input history also records recent empty views.
A common scorer evaluates both directions in reflected coordinates.
If neither advantage is positive, track.
If both are equally positive, choose positive yaw (the right shoulder when facing the passer).
With the defender initially hidden, the opening provides no side cue.
A preferred first side in this symmetric setting cannot by itself demonstrate learning.

Use the top validation fit of the selected family for a single inspectable player, breaking ties by seed order.
Report every fit separately on the same confirmation starts.
The main comparison is retention against tracking on 12000 new starts beginning at 47300000.
Require a gain of at least one point with a positive paired 95% lower bound to claim a useful effect in this drill.
Separately require a positive lower bound against the early fixed look to claim an advantage over that rule.
Treat all other endpoints and subgroups as diagnostics.
Use new 4000-start panels beginning at 47400000, 47500000, 47600000, 47700000 and 47800000 for cutting across, following behind, shorter faster passes, slower gaze, and the sprinting passer respectively.
Do not change any policy after seeing these panels.
Keep the models offline independent of threshold outcomes.

## Frozen before confirmation

The [validation comparison](results/validation.json) selected the nine-tree forest.
The depth-six tree fell 23 successes behind in 9000 validation decisions across fits, just outside the simplicity margin of 22.5.
The 9000 outcomes share 3000 starts.
Use seed 41 as the representative [checkpoint](results/model.json).
Do not change it based on the magnitude or direction of the confirmation contrast.
A one-command limit, randomized side, a schedule copied from unrelated validation starts, disabled steering and removal of unseen defender tracks are diagnostic interventions on the primary panel.
Include a second random control that requests one look at a random time.
Record whether an empty first view changes the next shoulder chosen.
Split the primary panel by opening visibility and by the visible gap between ball and passer (below 1.5 m, 1.5 to 2 m, above 2 m).
A difference in any of these subsets is descriptive.

## Exploratory checks after confirmation

Slower gaze improved possession while rarely taking the ball out of sight.
On 4000 new starts from 47900000, suppress only peripheral defender sightings and leave ball sampling intact.
Apply that intervention to both the learned and tracking arms at both slew rates.
For the direction check, reflect only the defender and its initial facing, keeping the same passer, ball and receiver.
When both initial views hide the defender and the player turns immediately, compare an opposite excursion by 800 ms between a sighting and an empty view at 200 ms.
Keep each reflected pair as one observation.

The response moves the intended boot centre by at most 25 mm.
Use 4000 further openings from 48000000 to vary this command across zero, half, nominal and twice its size on both sides of each comparison.
The sweep checks dependence on this one control parameter.
It does not establish human precision.
No fits or model selections followed the confirmation or these diagnostics.

## Stronger controls after the replay review

These are follow-up diagnostics.
The five original arms, all model parameters and all selection decisions stay frozen.
Separate the net difference on the original panel into cases where both arms received, cases where one arm alone received and cases where neither did.
The common-reception subset depends on both outcomes and is descriptive.

Use the original 3000 validation starts to pick the strongest fixed pair of opposite looks.
The first command is the existing fixed look.
Vary the second command from 400 to 1200 ms in 200 ms steps.
On ties choose the earlier command.
Also try a simple response that skips the second command when the marker is already in memory.
Select its timing separately by the same validation rule.
These additional controls have no role in training.
Test on 6000 new starts beginning at 48100000.

On the first 4000 of these fresh starts, separately set the passer gap to 1.25 m and 2.55 m while preserving the initial ball, receiver, target line and defender.
Keep every pair.
Count any second excursion by 800 ms and the initial and 200 ms requests before the strike.
This distinguishes a different starting decision from a later reaction to the pass.
Compare the frozen player with tracking in both situations.

## Sensitivity to the sensor

The default sensor has a sharp centre, a wide periphery and immediate measurements.
These choices may favour a 25 mm touch adjustment and short glances.
Hold all weights and physical rules fixed.
Replay 4000 more starts from 48200000 with the standard lens, a 55 degree peripheral half-angle, a coarser 20 mm central grid, and a two-tick visual delay, separately and then together.
Give every limited-vision arm in each comparison the same sensor.
For the delay, let the receiver see the opening pose before movement starts.
Thereafter, deliver observations 100 ms late and extrapolate using their original timestamps.
Keep self motion, achieved gaze and touch sensation current.
Measure blindness at image capture.
These are sensitivity tests, with no claim that any setting reproduces human vision.
