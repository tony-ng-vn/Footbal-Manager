# One minute of autonomous 3v3

This is a replay audit, registered against the shared model at da6d83b before inspecting integrated play.
The question is whether six players can sustain inspectable football through contacts, goals and restarts.
A scoreless game can pass.
The audit never changes a decision, replays a kick in isolation or supplies a desired outcome to the simulator.

## Panel and timing

Use development seeds 1 through 12 in order, with even and odd openings equally represented.
Reserve seeds 5000 and above for the coordinator.
Keep every requested seed in the denominator, including exceptions.
Call the injected engine twice per seed for 60 seconds, sequentially on one worker.
Compare all recorded frames and events, including decisions, to the first snapshot.
Count identical ball paths across different seeds separately.
Measure wall time for the engine calls separately from end-to-end evaluation, including checks and the repeat.
Count complete, verified minutes explicitly.
For timing summaries use five runs of the same panel and report median and range.
These are local headless costs under shared machine load.

## Acceptance

Every requested game must pass the following checks.
Report the first offending time for each defect so it can be replayed.

- Check the requested seed, exact repeat, ticks 0 through 1200 at 20 Hz, three stable player identities per side and one finite ball with nonnegative clearance.
  Check six corresponding decisions and boots, readable reasons, finite state and requested swings in 0 to 12 m/s.
- Check chronological events within the minute, known actors, matching sides and control backed by that player's last contact in this phase.
  A contact must be close to that player's boot and reachable from the sampled ball.
  Allow 0.75 m from the swept boot for a 0.21 m contact radius, sub-tick motion and sampling error.
  A strike must have a positive swing request for its action in the driving interval.
- Reject gross discontinuities above 12 m/s for runner displacement or 40 m/s for live ball displacement.
  Allow runner centres up to 1.5 m outside the field for approaches and a ball radius outside for line decisions.
  Exclude ball relocation on a logged restart from travel.
- Reconstruct the score at every tick from goal events, checking the attacking end and goal mouth.
  Verify kickoff after a goal, the restart beneficiary and type after an exit, a stationary restart ball and release by the designated taker.
  An incident at the time limit may be unfinished.
- Require a strike and at least 1 m of ball travel outside relocations.
  Fail a continuous restart wait of 12 seconds or a live spell of 10 seconds confined within 0.5 m of its starting point.
  Flag half those durations for review.
  These are engineering screens for deadlocks, not calibrated human movement limits.

## Football evidence

Count positive swing requests as episodes per player and action, so holding a command over several ticks does not multiply attempts.
Count episodes that produce a strike and record compliant touches separately.
An attempted pass requires an actual pass strike.
Close it on the first control, another strike, a stoppage or the clock ending.
A direct completion requires another teammate's control within 2 seconds of the kick and at least 2 m from kick to first reception contact.
Only that receiver may touch the ball in between.
Count other teammate controls as recoveries, the passer's control as retention and opponent control as interception.
Keep unresolved attempts visible.
The two-second screen addresses [late, indirect receptions](../../intelligence/experiment-003/audit/README.md).
It can miss legitimate slow passes and first-time combinations.
A turnover requires a change of settled-control side in open play.
Neither a deflection nor a restart awards one.

Report live time, longest stoppage and stall, runner and ball travel, contact and strike counts, control, shots, goals and restarts.
Flag long fixed ball-to-boot offsets during motion, concentrated contacts, repeated paths and large side or kickoff-side skews for inspection.
For side shares use more than 75 percent of at least 20 events across at least eight matches.
Show both opening sides separately.
No goal, turnover or completion quota selects a policy.
This panel cannot establish tactical quality, fairness or human realism.
Recorded positions only approximate substep geometry.
The contract exposes reasons and requested actions, but cannot prove what a player saw, independent ball dynamics or the absence of hidden scripting.

## Contact clarification before integration

The engine and motor owners confirmed that a live swing can unwind after cancellation.
The event action names the current decision and event speed is the resulting ball speed.
Keep the original driving-interval failure count as `offRequest`.
Report `windDown` separately and exempt it from failure only in live play when a request from the same player ended at most 0.20 seconds earlier, with positive sampled boot swing from cancellation through the driving frame.
A new restart ends that evidence.
The bound follows from losing 3 m/s per observation from at most 12 m/s.
A stopped ball at a restart still needs a positive current request from its taker.
This exception cannot establish the exact plant or swing between observations.
