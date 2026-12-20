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
