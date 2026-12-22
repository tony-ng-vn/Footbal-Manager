# A tiny change in a pass should not force several players to turn around

The seven-file [Joint patch](../Joint.patch) is a candidate for a new replay version.
Three fixes share an ordinary simulation but have distinct causes.
None adds a second foot to a match player.

- [Ball and turf](../turf/validation/HANDOFF.md) use the same ground step in the match and the lab, including the piece of a step after the last bounce.
  The old match already had a different roll from the old lab.
  Static grip does not consume sliding time.
- [Support on a line](line-check-notes.md) stops rounding at equality from silently tightening a runner's permitted error from 2 m to 0.6 m.
  This leaves the referee's offside rule alone.
- [A stopped forecast](../roll/HANDOFF.md) returns zero velocity exactly for a rolling estimate at or past its stop.
  The true ball velocity remains independent.
  Changing only Home 8's forecast in one opening changed Home 7's task from chasing to covering.
  See seed 9896823 at 25.65 seconds.
  This one example moved the requested target by 5.048 m.
  All 96 shorter replays stayed unchanged.

## Challenge

I followed the [protocol](combine-plan.md) on two sets of twelve seeds each.
The original group is 9877000-9877011.
The fresh group is 9897000-9897011.
Each kickoff had the normal plans, reversed ends and exchanged plans.
The test waits for a struck pass in live play at least 1 m free of every boot and moving at least 2 m/s.
It changes only the ball's sideways position once, measures the change, then follows every controller for twelve seconds.
This is an intervention in the test harness.
No replay or player in a real game gets this offset.
The selected starting incident, player, position, spin and velocity were identical between versions in all 36 configurations in each panel.

Each row below is 108 comparisons within a build, from 36 starts with +41 nm, -41 nm or +10 micrometres.
The denominator is not 108 independent matches.
A single player crossing a threshold once is enough to flag that comparison.

| Set and source | Requested target differs by over 1 cm | Any action label changes | Any body over 1 m apart | Ball over 1 m apart | Same contact sequence |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original set, reviewed | 108 | 107 | 104 | 65 | 41 |
| Original set, line only | 18 | 15 | 10 | 3 | 105 |
| Original set, line and forecast | 15 | 12 | 7 | 0 | 108 |
| Original set, all three | 12 | 9 | 4 | 1 | 107 |
| Fresh set, reviewed | 108 | 106 | 102 | 68 | 39 |
| Fresh set, all three | 24 | 9 | 4 | 4 | 104 |

Contact sequence compares the ordered kind, actor and action of physical touches and strikes.
It ignores timing, position and speed, so a match here does not imply equal trajectories.
The unchanged column excludes four old and three fresh comparisons with the last event clipped on the reviewed build.
The corrected sets have no clipped comparisons.
Repeated unchanged inputs and an observer-only control check determinism separately.

## Where the claim fails

- With only the two 41 nm changes, all 72 fresh corrected sequences retained contact order and no body or ball separated by over 1 m.
  Three still changed a target by over 1 cm.
- At 10 micrometres there are four changed contact sequences on the fresh set.
  Seed 9897000 loses Away 7's pass at 11.678 seconds after the small change, once with each end assignment.
  Seed 9897009 changes Home 8's touch label from carry to chase at 10.844 seconds, again in both directions.
  Both mirrored pairs count as two underlying examples.
- The three-patch result is worse on one original case than the two-patch result.
  On 9877010 with exchanged plans, Away 7 passes in one replay and carries in the other after 10.176 seconds.
  A new ball separation over 1 m appears.
  Do not claim that each extra patch made every trajectory steadier.
- The 1 mm control still changed a target by more than 1 cm in all 36 fresh starts and moved a body by more than 1 m in all 36, on both builds.
  Smaller sensitivity to noise is not immunity to instability.
  A meaningful change of angle, possession or interception should still change play.
  A target moving after a change is not automatically an error.

For raw timings, every first difference, the matched counts and script inputs, see [the results](paired/results.json), [recorder](combine-sample.py) and [recount](combine-score.py).
Run the recount from the receipts directory with `python3 -B combine-score.py`.
The test cannot establish whether a coach would pick the better move or whether a human would look convincing doing it.
