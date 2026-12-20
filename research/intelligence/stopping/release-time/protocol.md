# When does a pass actually leave the boot?

The [earlier sighting study](../motion-window/README.md) estimated the space beside the pass 250 ms after asking for a swing.
The full-pitch controller already estimates the time to prepare while choosing a pass.
Does that estimate locate the strike, and how often is there a strike to predict?

## Comparison

Keep the entire match fixed.
Vary only the time used to predict contact for the same planned pass.

* At the original choice, compare the controller's preparation estimate with a fixed 250 ms after that choice.
* At the first ordinary request for a swing, compare a fresh calculation of the same estimate with 250 ms after that request.
  This second estimate is diagnostic.
  The original controller keeps its choice.
* For context, report the minimum time to build the requested boot speed from rest while planted and aligned.
  A partial swing can already strike the ball.

For each clock report mean absolute error in milliseconds against the time of the first qualifying pass strike.
Report signed error as predicted minus observed time.
A positive error means the ball left earlier than predicted.
Compare each estimate against a fixed horizon starting at the same instant.
Separate the time between choice and request from the time between request and strike.
Keep all requests in the coverage counts, including attempts without a strike.

## Match conditions

Use the [native 11v11 source](https://github.com/tony-ng-vn/Footbal-Manager/tree/356cf8e22269e303346fb2deef01e34242e87a97/src/eleven) after the extension for a newly planted swing and before the receiving glance.
This is a separate engine revision from the earlier sighting study.
Keep the [same eligibility and opening design](../motion-window/protocol.md#compare-private-observations).
Use 60 seconds of adaptive play, both side assignments and opposing press initially 0.64 or 0.86.
The two instructions belong to the same unfamiliar squad.
Do not pass future observations, decisions, coaching changes or physical outcomes to a player.

The original match supplies the coaching changes.
In a second, identical run apply each change at its original decision tick after checking the previous value.
Record the raw decisions and motor steps in that run.
Require exact agreement in all 22 players' private views, intents, physical frames, events and frame impacts at every tick.
Stop on a mismatch.
Load the original module for play.
Expose its private preparation function only in a separate file in the disposable archive, with identical source bytes and one appended export.

## Include the misses

Use the [existing outlet boundary and pressure score](../../outlet/outlet.ts).
An aim at most 13 m from the privately observed ball is short.
Pressure is positive when a nearby rival is recent enough to contribute to the [release features](../../../small-match/release/policy.ts).
Report all requests, short requests, pressured requests, their intersection and longer pressured requests separately.
These groups overlap.

1. Count all new open-play pass choices through second 57, including approaches that do not lead to a swing.
   Read the commitment from the stock brain's existing player memory in the measurement replay.
   A second copy of the squad module in the disposable archive redirects only its brain factory import to an observer that supplies that memory.
   Group by distance and pressure at the choice.
   Record whether the same commitment requests a swing within one second, including immediately.
   Count no request by that deadline and distinguish starts already in motion.
2. For the timing comparison keep all eligible requests through second 57.
   Group by distance and pressure at the request, when pressure may have changed.
   Report the time since the choice, the predicted delay and the outcome, including misses.
   Repeated requests count here, even for an earlier choice.
   Do not add these counts to the first group.
3. Use the motor's own preparation counter to find the first aligned, planted step of the held request.
   Measure to the start of that step at 120 Hz, before the first strike, interruption or one-second limit.
   Stop tracking when the same request ends.
   Report missing plants and strikes explicitly.
   A missing event has no observed delay.
   Do not replace it with the timeout or zero.

## Attribution

A choice begins when the native brain first returns that aim object.
Following an approach into the swing retains that object.
A different choice can use the same coordinates, so do not key by position.
Apply the original estimate to the body and observed ball at the choice using that commitment's fixed aim and requested swing speed.
Record the age of the ball observation.

* Start with the next delivered batch of events.
  A strike may occur exactly at the request time.
  An event delivered with the decision precedes it.
* Allow one second to strike before another player's control, a different first strike or a stoppage.
  Record the first contact in the event list separately.
  Count the passer's pass in the first group of strikes, including a simultaneous kick by a rival.
  Use the same reporting batch and a time tolerance of 0.00000001 s to identify ties.
  Keep these shared contacts out of the error comparison.
* Match the emitted strike by player, reporting batch and physical substep to a new entry in the solver's spent set.
  Keep ambiguous transitions unknown.
  An entry in that set alone never establishes a strike.
* Use the first powered request for a commitment for the error comparison.
  The same request must continue through contact, with a unique observed swing, no preceding touch, other simultaneous impulse, frame contact or whistle at the strike.
  For the original choice also exclude an intervening touch, strike, frame impact, other player's control or stoppage on the approach.
  Count exclusions separately.
* Report how often the achieved boot speed is below the requested speed, with a tolerance of 0.000001 m/s.
  Both boot and ball speeds are in m/s.
  A continuous request need not produce a continuously accelerating foot.

## Limits and decision

Use development seeds 78600000 through 78600007, one low-priority CPU worker, at most 30 minutes.
All four fixtures from one seed stay together.
Do not train or open validation or confirmation ranges.
Report each press separately.

For each clock defer a larger comparison unless at least six of eight openings per press have a qualifying measured strike.
Require at least one sub-full-speed strike in each press before investigating partial swings as an explanation for early contact.
Use these thresholds for feasibility only.
Any further comparison needs a separate plan and fresh starts.
A forecast here is conditional on a strike.
It cannot establish a gain in pass completion, a benefit from changing a controller or the effect of a shoulder check.
