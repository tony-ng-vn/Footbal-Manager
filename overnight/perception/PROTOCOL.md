# A receiver's reading of an incoming pass

This is a local experiment on fa0d8af952a83b95c6d4e3617247448be6d6aa90.
The question is whether private observation history can reject a single bad ball position without missing a real deflection under pressure.
The baseline is the ordinary 20 Hz two-position measurement in makeSensor, the unchanged squadBrain and the six physical steps in stream.
Only the ball track update varies between policies.
There are no gameplay changes to the fixture, brain, visibility, runner tracker, contacts or motor.
An invented observation error is a stress test of the current exact observer.
It is not evidence that this noise occurs during normal matches.

## Comparison

First reproduce the missed home-5 observation of home-10 at tick 252 on seed 2201.
Recheck the single ball y error of +0.20 m at tick 200 on 2201 and 83167 for numbers 4, 5, 6 and 8 on each team.
Count both-visible, neither and changed visibility separately.
Start with a two-interval velocity estimate and record subsequent single changes from actual failures.

Use matched visible histories for an isolated observation error, a clean pass and a persistent turn whose first deviation looks like the error.
Use a separate deflection with a visible challenge and test a gap after an anomaly.
Age a newly hidden teammate and check the first return and the long-gap reset.
Perturb unseen positions and raw velocities separately.
Require equality of private beliefs and requests in these negative controls.
Use the engine's own feedback for played cases, including justTouched, recovering, bootSwing and the achieved body state.
Synthetic sight sequences are partial diagnostics only.
Measure physical travel and first contacts in separate played branches.
For matched observation replays keep the original decisions in charge of physics.

Score Euclidean error in metres of the ball rolled forward 250 ms from the private belief.
Score at the error and the next two images, also reporting the first image alone.
Measure how long until a real change is reflected in the perceived lateral velocity (at least half the new component in the correct direction).
Report misses separately.
Count action changes versus the clean request, consecutive action switches and target shifts over 1 m, distinguish a restored choice from a new error, and measure achieved distance and first touch separately.
Preserve substep times and report any ambiguous or unmatched pairs rather than scoring a missing belief as zero error.

Use the historical openings and seeds 9859000 through 9859015 for development.
Reserve 9859100 through 9859131 for one frozen paired evaluation with varied observations, mirrored sides and a closing opponent.
The private tracker must not read later images, raw velocity, hidden positions, pressure labels or the evaluation outcome.
Reject any candidate with a hidden-information difference, a missed confirmed clear turn or more than one extra visible image of delay on the sustained controlled turn.
Prefer lower mean noisy forecast error, then fewer request changes, with clean and turn errors and physical losses reported separately.
Require improvement over baseline on noise and no larger than 5 cm mean clean forecast regression for a proposal.
A clean-play regression or a loss of a real touch requires scrutiny even if other scores improve.
This small correlated study cannot support default adoption or a general match advantage.
Freeze the selected method and inputs before the independent evaluation.
Use one low-priority worker per run with a 600 second cap, up to 30 CPU minutes total for the short probes and checks.

## Development amendment before validation

Round four still delayed two of 47 paired views of a physical direction change in the two historical openings.
The striker had disappeared 200 ms earlier in both cases.
Test one additional mechanism against round four.
Use the last actually observed position and the existing running speed bound to include a recently hidden player's possible reach.
Preserve the open-pass noise score, immediate response at a visible boot and pressured first touches.
Prefer fewer delayed physical changes subject to those constraints and report the cost of mistakes beside a hidden runner.
The hidden challenge omits the nearby player for exactly the first divergent image, then restores that player.
The two historical openings remain development data.
No reserved openings have been evaluated.

## Frozen procedure

Select the private reach reader called memory from round five.
The controlled tracks use an independent ground roll for the approach and a piecewise lateral displacement for the turn.
On tick 5 the observation error or the sustained change has magnitude 0.08 to 0.28 m, with either sign.
A visible challenge and a one-image missing teammate place the same plausible foot beside the line.
For the gap condition the ball itself is screened on tick 6.
Also report a small 0.03 m disturbance and a repeated two-frame error as stress cases outside the single-error design.
Keep these stress cases separate from selection.

On all 32 reserved seeds use paired clean and perturbed three-player passages, with the direct sensor and the selected reader.
Start with the ball already moving, retain live decisions and the marked pitch, and change only the receiver's image at tick 5.
Count a reception if the receiver supplies the first physical touch or strike within 1.6 s.
Report defender distance, the action at the error, switches and paired action differences over five observations.
Report displacement at the first sampled change of planted foot on the clean trajectory and at 250 and 500 ms, independent of the request.
Report clean body differences and gains and losses in first touch.
The two arms use the same opening, and each arm feeds its own achieved body, boot, recent contacts and recovery back to the next decision.

On the first four held-out seeds also replay 16 seconds of clean 11v11, two with ends reversed.
Match every frame and event to the original match with its coaches before using the fixed-plan replay.
Use separate copies of the selected observer to change raw ball velocity, other players' raw velocities, one rear player's position and the position of the hidden ball.
Require exact private belief and intent equality at every decision.
Check the age and last-seen projection of a newly hidden teammate, estimate error immediately before rediscovery, immediate position correction and the long-gap velocity reset.
Compare 250 ms forecasts on three fresh observations with no intervening new touch or restart before the endpoint.
For an observed turn require a single actual impulse since the previous sample, a speed at least 1.5 m/s both ways and a change of at least 45 degrees.
Count detection at half the velocity change projected onto its measured direction.
Report unresolved next images and the number of distinct physical events behind the observer counts.

On the first 16 held-out seeds also take the first qualifying 11v11 reception per opening during 16 seconds.
The player must have offered support in the last 24 ticks and be asking to receive a teammate's pass after three consecutive fresh ball images.
The nearest defender must be within 5 m and closer than 100 ms ago.
Measure the two seconds after one plus or minus 0.20 m ball y error with no coaching changes.
Reverse ends every two seeds and alternate the error sign every four, crossing both with the kickoff side.
Report missing opportunities, unmatched pre-intervention trajectories and visibility changes separately.
These nested probes share openings with the controlled tests.
Do not pool them as independent evidence.

## Coaching correction

The first run stopped at a coach adjustment on tick 280 before the program emitted results.
The fixed-plan assumption failed.
Retain the reader and every scoring and case-selection rule.
For isolated observer comparisons apply only the native match's public coach changes at their actual ticks before deciding.
Assert equality of all frames and events against that match.
For played interventions use the native match directly and report adjustments in both branches.
Treat 9859100 through 9859131 as diagnostic after that correction.
Use untouched 9859200 through 9859231 for confirmation, with the same relative subsets and end reversals.
