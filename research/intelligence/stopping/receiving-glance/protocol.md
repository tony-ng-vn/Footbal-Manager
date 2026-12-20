# Does looking inside before receiving a ball help the next pass?

A glance can reveal an outlet or a rival sooner.
It can also lose sight of the ball or an option behind the receiver.
Test both effects before considering any change to the player.

## Keep the incoming play fixed

Use [the receiving glance](https://github.com/tony-ng-vn/Footbal-Manager/commit/4d0273017e74dd2d06c6bae9e62080e8775479d8) and its [immediate parent](https://github.com/tony-ng-vn/Footbal-Manager/commit/356cf8e22269e303346fb2deef01e34242e87a97).
Only the focal receiver gets the newer controller.
Use the parent's 11v11 engine, offside, movement, boot and ball solver in both arms.
Keep the other 21 players on their ordinary parent controllers.
Exclude subsequent changes to defending, attention after a dribble and the approach to a rolling ball.

Use the [same opening design](../release-time/fixtures.ts) with the reference squad and one unfamiliar opponent, both assignments of sides and opponent press of 0.64 or 0.86.
Hold the plans fixed for this comparison using the native match stream without sideline changes.
Use development seeds 78700000 through 78700007 with four 60 s fixtures per seed.
Use one low-priority CPU worker, with a limit of 30 minutes.
No training, validation or confirmation starts.

For each focal player, take their first eligible decision through second 54 of the parent match.
Require an open-play receive intention for which the new controller's own shoulder check returns a bearing.
This requires a fresh ball, 0.25 to 0.8 s of estimated approach and a turn of at least 90 degrees between the ball and the centre of the attacking goal.
Use the original function in a separate source copy with an extra export.
Never require a subsequent turn, sighting, touch, strike or reception.
Record fixtures without a trigger and distinguish balls whose last impulse was a teammate's pass from all other approaches.
Keep related plays grouped by opening.

## Distinguish seeing from doing

1. Feed both ordinary sensors and their private memories the same successive physical inputs from kickoff.
   Only parent actions move the reference match.
   Check that both private views and intentions agree through the chosen decision.
   A requested look first affects the next observation.
2. Compare at that next observation (50 ms) and after five observations (250 ms) on the fixed parent path.
   Count the teammates and rivals seen fresh by only one arm, in both directions.
   Split a new sighting from a refresh of a remembered track by checking the other arm at that instant.
   Count gaining and losing the fresh ball separately.
   Omit snapshots after a stoppage and report how many were available.
3. For each snapshot, ask the stock kick chooser which teammates it would consider from each private view.
   Record recipient IDs through its ordinary scoring callback in an isolated diagnostic call.
   The callback cannot choose an action for the match.
   This measures eligibility given the remembered ball, distance, recency and perceived offside line.
   A missing ball supplies no options.
   A candidate need not be visible now, open, reachable, preferred or playable yet.
4. For each opportunity replay from kickoff with only that receiver switched to the newer controller.
   Verify the same opening and full match history through the trigger, including all players' observations, intentions, boots and events.
   Require the same physical inputs at the next observation and the same private view there as in the fixed-path comparison.
   Run a separate unchanged replay as a control.
   Stop the comparison on any mismatch.

## Count both gains and losses

Measure from the eligible receive decision.
Exclude events already delivered with that decision.
Keep every triggered opportunity, including those that never reach the player.

* Time the first uncontested physical pass strike by the receiver within three seconds.
  End the window at a whistle, another player's touch, strike or control, or the receiver's first different powered action.
  A passive touch by the receiver keeps the window open.
  Report simultaneous contests separately and do not credit a strike tied with a whistle.
  Use the engine scorer's time tolerance within the same delivery batch.
* The primary paired measure is the change in time to that strike, capped at three seconds.
  A missing strike contributes the cap only to this measure.
  Report strikes gained and lost separately and compare actual delays only when both arms struck.
  Report the first pass swing request and whether the player made contact as additional checks.
* Require the existing [direct reception rule](../../../small-match/evaluation/events.ts) within two seconds of that strike.
  Report gained and lost direct receptions per incoming opportunity.
  A later turnover, a different powered action or a different receiver can matter even when a total count stays flat.

Report results separately by press with per-seed counts.
Record whether a paired timing change came from a changed strike time, an added strike or a lost one.
A quicker strike alone does not show better passing.
This comparison tests the whole receiving policy, including repeated glances and changes to teammates' visibility.
It cannot isolate the contribution of one defender sighting.

## Feasibility decision

Require opportunities on at least six of eight openings per press and a difference in fresh sightings or eligible teammates on at least two openings per press to justify a larger visibility study.
Require paired strikes on at least six openings per press before interpreting their conditional timing.
Otherwise report the observations and the coverage gap.
These thresholds do not select a controller.
Any larger study needs a separate plan and fresh allocations.
