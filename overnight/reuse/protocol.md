# Team 7 - reuse, before collecting results

The owner is t3/phase-1-open-source-controller-research at fa0d8af952a83b95c6d4e3617247448be6d6aa90.
Only research/phase1/reuse and this exchange folder belong to the study.
Use a single low-priority Node process through the shared two-slot runner for each job, no GPU, training or installations.
Each job has a 600 second cap.
Plan for about 45 minutes of wall time for the source audit and short probes, under 120 CPU seconds for numerical tests, and no full matches.
The worktree list, active processes, tracked research and shared holdout ledger showed no conflicting team 7 allocation.
This is a motion feasibility study with no fitted parameters or changes to any timing study.

## Question and data

Can we reuse the two feet in the bundled tracks to produce grounded, reachable samples at match speed without predicting an outcome?
The current match motor and ball are the authority.
The one effective boot has no joint or sole so an anatomical slip score for it is undefined.
Use the same unlocked Body Lab channels on the same roots as the paired kinematic baseline.
First change only sampleBoots' lock flag.
Check the original engine and existing replay adapter separately from this online shadow.
An eligible interval is a pair of adjacent 120 Hz samples with the same nonzero motor plant and root speeds at least 0.25 m/s.
At pitch heading zero the left foot is -Y.
Measure the lower of heel and forefoot support landmarks in the actual rig, unrolled to a virtual flat sole as in the motion baker.
For both ends within 10 mm of the surface, measure horizontal base travel per second.
Report common-ground pairs, coverage gains and losses, missing or unreachable ground, ankle target errors and peak foot speed.
Use exact whole-body roots from replaying the motor at 120 Hz under the original 20 Hz intents and compare all shared tick endpoints.
No future sight, contact, replay pose or validation data may enter movement.
Events and opponent distances are labels for scoring only.

Development windows are seed 83167 away-8 at 9-12 s and home-2 at 9-11 s, and 2201 home-10 at 9-14.25 s.
Retain 83167/221/5 and 2201/213/2 as diagnostic anchors, never as tuning targets.
Use 9857000-9857001 for additional development if required.
For a harder change of motion, reverse the pitch ends or use a different commanded motion.
After choosing and freezing, use seeds 9857100-9857103, both ends, for one fresh evaluation and an exact repeat.
Choose the first non-kickoff touch of a receiver after a teammate's strike up to 15 s, count misses or absence, and report nearest-opponent distance and closing speed without filtering results on them.
Use the two seconds preceding and half second after that encounter where available.
The reserved range 9841000-9841099 stays untouched.
Changed ends and adjacent physics steps are dependent.

## Decision

Keep an online candidate for a later integration experiment only if common-pair median support speed falls by at least half against unlocked tracks, grounded coverage loses no more than two percentage points, p95 horizontal ankle error is at most 10 mm and no trace has a nonfinite result or root divergence.
Report the other foot's motion and gap to the recorded ball at actual instants as falsification, without manufacturing a touch.
Never equate geometric overlap to an impulse or possession.
If the unlocked median is already zero, require a reduction in the common-pair 95th percentile instead.
Test the default Three.js CCD solver on the same rig if a correction is needed, score its target error, orientation and cost, then refine from evidence.
Compare an alternative motion, a no-motion or no-lock control, repeatability and a 22-player cost separately from one recovery.
If kinematic checks leave dynamic stability uncertain, compare the existing MuJoCo standing and measured-velocity step controls with identical impulses, then change direction.
Require more stable rescues than losses, stable quiet and identical starts to consider it an offline reference.
No result here authorizes runtime use, asset imports or inferred contact labels.

## After round 1 and before the IK test

Try the installed CCDIKSolver with one pass for context.
Use the exact same current sample, R1 lock goal, hip transform and both leg lengths.
Use one additional non-deforming world marker per ankle in a separate solver skeleton.
Keep only nontrivial goals 5 mm or more from unlocked and with at least a 1 mm reach margin, defined before inspecting solver error.
Score full 3D ankle residual, cases over 10 mm, and orientation drift without manual compensation.
Also score the sole after restoring the requested orientation, so that loss of orientation alone cannot reject the solver.
A new iterative solver must meet the same 10 mm p95, preserve the base solver's in-tolerance goals and recover at least one failure or reduce cost.
If residuals exceed 10 mm, try eight iterations once as a separate upper effort condition.
Use the tested result to locate the next change.

## After round 3 and before changing release

Evaluate a separate contact-edge lock with the same flat sole, 2 mm source contact threshold, 124 mm or 1.05 rad release limits and 100 ms return as the existing ordinary release.
Acquire only on a low transition, disengage if the source leaves the ground or departs the anchor, preserve the source lift, and wait for a new transition before relocking.
Test against the common unlocked reference.
This is a kinematic alternative inspired by the state machine in Holden's controller, without its binary database, learned model or exact spring implementation.
Use the original rule including the coverage guard and expose high speed tails.

## After round 4 and before the velocity test

Retain the edge variant, but measure the anchor's distance to the hip projected over the existing 0.10 s release interval instead of its distance to the raw clip.
Use the replay adapter's 0.40 m outer reach, 0.10 m hip width offset on each side from bind pose, current facing and current achieved XY velocity.
The velocity is measured after the body's interactions and speed cap.
Leave the 1.05 rad yaw limit unchanged.
No new height target, ball input, controller privilege or root correction.
A win still needs the original rule.
Even a pass is a diagnostic if a new slide tail, foot crossing or unplayable ball gap appears.

## After round 5 and before the archive check

Retain the viewer's original strip, radius, 22 joints, ball, visible geometry and actual event timestamps.
Compare passing the recorded impulses to the presentation adapter against emptying just that event array.
Keep the same ordinary step reconstruction in both.
Measure signed minimum distance from the posed boot triangles to the displayed sphere and a separate horizontal landmark bound at those instants.
Count gains and losses within an exploratory absolute 20 mm surface gap and check reverse order.
Do not call a retrospective pose a predictive controller.

## Before dynamic checks

Use the existing browser-recovery.ts with the default single-thread MuJoCo WASM build and the unchanged player.xml.
Set both arms to grip 0.85 and settle for 516 ms.
Check quiet and the existing +/-29.5 N s lateral reference, then rotate that fixed magnitude forward and backward 20 degrees if both reference pushes are rescued.
Use exactly the same states immediately after the push in fixed and step trials.
Observe 5 s at 500 Hz using observeRecovery's actual stability rule, combined loaded slip, muscular effort proxy and time with both soles below 20 N.
Repeat a reset exactly and separate the smaller sample from any population claim.
These are stationary tests without ball, observer or running momentum.

## Before benchmarking

Replay the 22 starters' 12 s sequence for seed 83167 with all original intents, using the same pitch and gait state.
Compare the unmodified stock motor with that motor plus all 22 existing or alternative two-foot queries, excluding setup, rendering, ball, coaching and decisions.
Require identical final roots and deterministic outputs.
Use three warmups then nine rounds with rotating order.
Report median main-thread CPU and median and p95 wall ms per simulated second.
Do not subtract timing for work that might be optimized away in a future build.
Run the existing MuJoCo controller separately at 500 Hz after a settled 29.5 N s lateral impulse.
One warmup then three repeats of 22 sequential independent one-second runs on a reset model.
Exclude initialization, settling and the initial push.
This measures the cost of the lab, without interplayer coupling or an equivalent match task.

## Timing feasibility before freeze

The B-Human intercept source checks an incoming ball estimate against step phase and opposite-foot alternatives.
The direct online gap makes the next question whether the game already has enough private information to time an intercept.
At exactly two decisions before each selected contact, compare the project's receptionTime and roll against the same estimate with self velocity zeroed.
Both predictors get only the receiver's private ball estimate and self state from that tick.
Withhold the ball as a negative control and require abstention.
Never provide the time of the labelled event to the predictor.
Record absolute time and XY errors against the actual event, sight age and action.
A tentative timing window needs absolute error at most 50 ms and centre error at most 165 mm, one decision and the sum of the ball and Body Lab landmark radii.
Count wins and losses over the zero-self-velocity control.
To consider a later online probe, require a majority of attempts inside both bounds and more gains than losses.
This screens an estimate on selected hits and gives no evidence on false positives or contact success.
Use the 83167 development receiver, plus the predeclared optional development fixtures 9857000 and 9857001.
For each fresh fixture choose the first passive touch by a different teammate after a strike without another player or stoppage intervening.
A kick-off can be the pass, but a kick-off itself and touches by its taker do not qualify as receptions.
Do not filter on pressure, age, action, quality or forecast availability.

## Before scanning the entire request stream

Use all 22 players in complete streaks of receive requests from the first 15 s of 83167, 2201, 9857000 and 9857001.
The first private forecast in each streak whose lead lies in [0.05,0.20] s is the one proposed contact.
No reply means abstention.
Compare to the first passive touch by the same player during that streak, using the actual decision tick and fractional event time.
Count calls with no matching touch or outside the error limits as false, and observed receptions without a correct call as misses.
Do not censor earlier complete false episodes.
An episode still open at the last observable decision is right-censored.
Use the same 50 ms and 165 mm thresholds.
To advance as an offline scheduling hint require more paired correct gains than losses, no additional false calls and greater than half of touched episodes correctly forecast.
Repeat the same frozen analysis on the fresh fixture group.

## Freeze

The release variants failed the difficult development windows.
The optional development cases did not supersede that result.
Keep all variants as diagnostics, including CCD at eight passes.
The remaining positive candidate is time and place estimation with measured self-motion as a planning hint, with the unmodified archived adapter as the separate display reference.
Report pooled and direction-specific schedule results.
Do not promote under inconsistent direction results.
Use the original 9857100-9857103 paired validation and no more development or inference adjustments after this point.
