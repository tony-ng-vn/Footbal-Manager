# Can a support run survive an uncertain touch?

This is an 11v11 prototype, local to Team 3.
The baseline is the unchanged engine at fa0d8af952a83b95c6d4e3617247448be6d6aa90.
The only gameplay variable is how a runner chooses a support target from private observations.
The existing sensor, pursuit, control estimate, coaching, physical constraints, ball, referee and intent contract stay in force.

## Before measuring

First reproduce the two one-second displacements of home-2 at 9, 10 and 11 s on 83167, the speed minimum, the target shift and the first cover request.
Compare actual positions and requests separately.
Use a first attempt and at least three measured revisions driven by observed failures.
Start with short retention of a reachable destination during a continuing support action.
Check the existing blind, onside, restart and challenge paths, plus a visible loss and a transient observation under reversed ends.
Do not infer a turnover from the desired direction, possession estimate or last touch alone.

## Paired measures

Use the first 36 s of each opening, 20 Hz requests and six physical steps per request.
Identify isolated support starts with at least 3 m/s actual speed, at least 2.5 m to the target, alignment within 45 degrees, more than 5 m from the ball and at least 3 m from other players.
Follow each for one second, then permit another start for that player.
Count a cancellation if the requested point goes at least 0.5 m behind the runner along the original intended direction before coming within 1 m of the original target while still supporting.
Count changes to a different job separately.
Report actual displacement projected onto the initial direction at one second, and progress before a cancellation.
Compare matched fixture-level changes as well as the pooled counts.
In open play the two runs may stop sharing a game state.
Measure the anchor separately from a common prefix if earlier choices diverge.

A true loss requires a new opposite-team control event after a previous control in the same live passage.
For outfielders supporting one second beforehand, measure the time after that loss to request defence and to recover 2 m towards their own goal relative to the loss frame.
Cap at 2 s and count censored cases.
Keep adverse cases, report how many losses occurred and do not pair different losses by ordinal.
Check matched private inputs as well as autonomous results.
A decision may never read the scored control events, viewer data or another player's private knowledge.

## Budget and selection

Use 83167, 2201 and 9853000-9853005 for development, including reversed ends, exchanged plans, exchanged role assignments and a changed press or width.
Use 9853100-9853103 for a separate frozen validation check.
Reserve 9853200-9853211 for final evaluation, each with both orientations and either a narrower, deeper opponent or a wider, more direct opponent.
These are short paired openings, not full matches or a human study.
Do not adjust gameplay after viewing the frozen groups.
Keep to one worker in the shared limiter, 600 s per job and up to 30 CPU minutes for simulations and checks.

Prioritize an improvement in pooled cancellation rate and no reduction in mean achieved projection over the development panel.
Reject persistence past a new job, restart, recently seen offside constraint or clear private danger.
Require no more than 0.20 s extra mean recovery time on either recovery measure.
Prefer the smallest mechanism meeting these conditions.
Check the same criteria after freezing, with per-opponent and paired-seed breakdowns, repeats, a negative control and a real turnover trace.
A miss or sparse evidence means a research handoff only.
The audit's wider real-tracking, full-match and blinded observer acceptance criteria remain separate.

## Matched intervention added after round 4, before freezing

To separate selection from execution, take the first qualifying start for each outfielder in each baseline opening without checking its outcome.
Replay the original prefix, keep the first request and change only that player's controller from the next tick.
Use the same one-second measures and report improvements and losses.
For every eligible control change, also start an individual intervention one second before the loss for each supporter.
Report changes in the winner or confirmation time separately.
For identical confirmed losses measure the same two recovery times and the difference in upfield position at the loss.
Both versions see identical sensory inputs up to the split.
Warm the new private memory on the same earlier sights.
The split is a research control, never part of the game.
The first development replay on round 4 was exploratory.
Use the same paired procedure for the frozen check.
