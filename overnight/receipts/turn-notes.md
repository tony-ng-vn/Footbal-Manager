# What the receiver is trying to do

A player often faces the arriving pass and then wants to carry the ball almost back past himself.
The match has one nominal contact point 40 cm in front of the body.
When that point is on the wrong side, the player first tries to get around the ball.
A useful change would let the player approach with a chosen foot already near a safe exit and still meet the ball.
Rotating the character alone can move the current contact point too far to receive.

## Actual requests

The [original 128 arrivals](after-notes.md) include 98 complete sequences without an early intervening event under the original definition.
The remaining 30 include one short tail.
I retained all 128, then used the 98 to check what happens when the receiver gets a chance to act.
That restriction removes successful early passes too.
It is an outcome-conditioned investigation and cannot measure how often the game completes a pass.

In the 98 cases there were 2,352 decisions in the following 1.2 seconds.
All had a ball estimate and 402 had no assigned aim.
In 1,221 decisions the instruction was to get behind the ball to carry.
Those were 85 receptions across 18 named positions and 66 seed and player combinations.
The calculations below count the first such instruction per reception.

- 79 used the run-around branch, four missed the angle check, two missed the lateral offset check.
  The exact angle, distance and lateral tests reproduced every observed request studied here, including the later valid carry and pass preparations.
  See src/small-match/player.ts lines 289-310.
- The first setup decision came a median 0.069 s after contact.
  The ball was 0.658 m from the player and the player's speed was 0.055 m/s.
  The median direction change from the ray to the ball to the exit was 120.8 degrees.
  Body heading differed from the intended exit by 117.6 degrees.
  This is a combination of receiving and choice, not by itself a slow turning motor.
- The requested waypoint initially lay against the exit in 82 of 85 cases.
  Its median projection was -0.647 m.
  In the next 0.2 s the player's median displacement along that exit was -0.157 m.
  At 6 rad/s, 70 would need more than 0.2 s just to face within 0.2 radians of that exit, ignoring all other restrictions.
  Initial speed and physical pressure still matter.
  The median actual closest opponent was 3.95 m away and the nearest remembered one in the saved readings was 5.25 m away.
- 63 reached a carry request after a median 0.60 s, two next asked to pass and 20 made neither request in the cut.
  Six of the 65 next requests changed the aim point.
  A later carry strike occurred in eight of these 85 before the cut, four as the next contact.
  This does not require the player to keep the ball.
  Counting the separate first actual carry request instead gives 66 episodes, including 11 with a carry strike.
  Do not add these overlapping groups.
- A counterexample exists in 83167.
  At 207.75248 s Home 2 received, then reduced the angle to the intended exit from 57.39 to 0.31 degrees in 0.2 s after the setup request.
  A carry request followed at 0.30 s and a strike was recorded.
  The turn is possible for some angles.
  Across all 128 deliveries the run-around count was 91 of 99 first carry setups.

## Geometry checked independently

For an ideal unloaded boot, let f be the heading relative to the desired exit and n the contact normal relative to that heading.
A level first tangency in the nominal model has ball offset 0.40 times the unit vector at f plus 0.21 times the unit vector at f+n.
The powered alignment bounds in src/small-match/rules/contact.ts lines 118-120 and 166-167 give |f| <= 0.20 and |n| <= 0.60 when the exit is requested.
The [analytic calculation](turn-geometry.py) covers boundary arcs, the straight configuration and exact interior solutions.
The mirrored, dense and 5,000 constructed tests passed.
The maximum gap between the dense upper bound and the analytic values on 144 points was 0.0271 mm.

No first carry setup was within 5 cm of this static exit shape.
The median gap was 0.957 m.
Allowing only the contact normal to swivel freely still gave 0 of 85 within 5 cm and a median gap of 0.688 m.
Allowing the whole heading to face elsewhere put 48 of 85 within 5 cm, while the actual requested setup heading put 45 there.
These are different questions from whether a later kick would succeed.
There was no initial overlap or boot deflection above 1 mm in this group.
The sensed horizontal location cannot tell us the full motion of a leg.
The [protocol](turn-plan.md), [complete records](turn-frames.json.gz), [code](turn-score.py) and [summary](turn-summary.json) retain failed trials and the other actions.

## A check against using hindsight

The [early test](early-plan.md) supplied the guessing functions with the present private state, existing request and known attacking end only.
All 85 players saw the ball afresh and were trying to receive 0.60 s before the last decision preceding contact.
None had yet committed to the measured carry setup.
A crude guess toward the opposing goal came within 45 degrees of the later exit 79 times.
The existing requested heading did that twice.
This says a lot about the game's small menu of goal-relative carries in src/small-match/player.ts lines 215-240.
The player does not need foresight to guess that many future carries will go forward.

The same rule missed a later intended pass direction by over 90 degrees in four of 44 cases.
At 258.76023 s in 2201, Home 9's error would have been 137.8 degrees.
A future direction and whether the player will choose to pass are different pieces of information.
The groups can overlap when a carry attempt becomes a pass.

Given an optimistic in-place turn toward that field direction, 83 of 85 first carry approaches would face closer to the eventual exit and two would face farther away.
But it would shift the nominal boot by a median 0.625 m from the original, over one ball radius in all 85.
The median ball-centre to boot-centre distance at the last pre-touch sample increases from 0.385 to 0.955 m.
These are fixed-location calculations at one sampled instant.
They do not run the counterfactual, change the gaze, or prove that any particular ball would be missed.
The [early data](turn-early.json) and [check](turn-early.py) include shorter lookbacks, mirrored measurements, current commands, the motion guess and the outcome of each original play.
Use the [scanning and transfer sources](../SOURCES.md) as motivation for comparing body preparation and sight, not for an accuracy bonus.
A live test must give the player a physically reachable contact with an independently moving ball, including cases where the opponent wins it.
