# When could the original player know?

Time is in simulation seconds.
There is one ordinary physical flight per branch.
A release in decision k affects the next private sample at k+1 only if the player actually sees the ball.
A displacement measured over the preceding 50 ms can span two distinct movements.
It is evidence that the old trajectory failed, with no unique identification of the cause, timing or endpoint velocity.

## Physical occasions and repeated measurements

The [earlier loss audit](../evidence/losses.json) reproduced exactly in [two independently sensing observers per player](cluster.json).
The 15,406 eligible 250 ms forecast pairs reduced to 901 distinct clock instants in 48 segments separated by boot contacts or restarts across four starts.
A greedy choice of nonoverlapping windows from two decisions before to five after the reading retained 132 windows.
A segment can still contain a rebound.
Neither a different observer, a disjoint window nor a second pass from the same opening implies statistical independence.
Count the four openings as the largest independent units in that audit.

All 17 adverse changes belong to two physical occasions.
On 9859200, 16 observers shared the same bad reading at tick 181.
There was one [vertical velocity reversal](rebound.json) between physical endpoints 1081 and 1082, from -1.7195 to +0.9808 m/s, with no boot impact in the interval.
The previous reader worsened the forecast from 0.1022 to 0.4023 m.
On 9859203 at 184, Away 5 lacked a track of Home 7, who had struck at 9.183131 s.
The miss grew from 2.0033 to 3.0759 m.
Height, vertical velocity and contact data were read only after the decision for diagnosis.
No player received a bounce flag.

## A genuinely new trajectory

In [the hidden deflection](controls.json), a screened defender changed his requested facing after five decisions and his foot deflected the approaching ball at 0.334073 s.
The unturned control continued through the same approach.
The receiver had identical history through tick 6 and no private track of that defender.
At tick 7 the only new difference was a ball displacement of 0.13495 m.
Here is the stock response in one direction.
The reverse direction gave the same decision timings.

| Available post-contact images through tick 11 | First different observation and destination | Time from touch | First different body position | First different action |
| --- | --- | --- | --- | --- |
| All | 7 at 0.350 s | 15.93 ms | Step 43 at 0.35833 s | 8 |
| All except 7 | 8 at 0.400 s | 65.93 ms | Step 49 at 0.40833 s | 9 |
| 9 only | 9 at 0.450 s | 115.93 ms | Step 55 at 0.45833 s | 9 |
| None | None | Unavailable | None | None |

The original destination moved 1.053 m at the first visible difference.
With one informative late image it differed by 4.102 m between trajectories.
Comparing that single view to continued blindness on the same deflected flight changed the destination by 4.103 m.
On the straight control the same reveal changed it by 0.0053 m and left the action unchanged.
With no view, even the diverged flights yielded identical private observations, requests and movement through tick 11.
The age had reached 250 ms since the last sighting, without any evidence that identified the changed future.
The 8.33 ms onset after the first affected decision is the first sampled physical endpoint.
This is a property of two simulation clocks, with no inference about human reaction.

[The separate runner test](runner.json) changed the hidden route while keeping the ball fixed across branches.
The defender was last directly seen at tick 1, became hidden at 2 and took different actual paths from 7.
Every private view and request still matched through 8.
Reappearance on one route at 9 shifted the target by 4.513 m.
The first measurable body difference was step 78.
A different hidden intention alone, or a different raw velocity supplied only to the input of the ordinary sensor, changed no private response.
Both signs, unchanged and experimental readers passed these checks.

In the two expected passes between two stationary defenders, the ball physically crossed the gap and the named receiver got the touch and made the next strike.
The sensor's later one-step residuals stayed below 0.016 m.
The half-interval extrapolator changed tick 8 in one case and 9 in the other after releases in tick 7.
In the second case its next one-step miss rose to 0.263 m, against 0.015 m for the original and 0.485 m for deferral.
The reader suppresses a consecutive edit, so absence of another alarm alone cannot establish accuracy.

## Where a second reading was too late

[The controlled witness](bounded.json) is seed 9878458 with the short setup and an initially still opponent who then acts freely.
The passer requests a kick and the motor determines contact.
The observations through the kick are identical.
Every branch shares the incoming flight until the earlier next impact.

- At t=0.400 s, tick 8, Home 9 saw the new position with age zero.
  The measured speed was 7.7633 m/s and the true instantaneous speed at that observation was 8.3665 m/s.
  The ordinary player requested a race.
  Holding only the old predicted velocity for this decision gave the very same position age zero and speed zero.
  He requested support and the destination changed by 28.305 m.
  That distance is between requested destinations.
- At step 49, t=0.40833 s, body, boot and orientation began to differ.
  At 0.450 s both had the same ordinary 8.2095 m/s estimate again and requested pressure.
  They already differed in body position and velocity.
  Waiting cost exactly one private velocity estimate in the isolated replay.
- The ordinary touch came at 0.71039 s, followed by Home 9's powered carry at 2.69639 s.
  With the delay, Away 4 touched at 0.72361 s and carried at 2.34597 s.
  Dropping the image entirely also lost both.
  Supplying only the actual image at 8 among ticks 8-14 rescued the meeting, whereas each single later view failed.
- With ordinary sensing, transplanting just the first delayed destination lost the first touch.
  The original player recovered the next carry in that branch.
  Facing alone retained the touch.
  Both together lost both.
  Restoring just the original destination while retaining the bad estimate recovered the touch.
  This isolates an early choice and its physical consequences without rewriting later choices.
- By tick 14, 23.61 ms remained to the opponent's contact.
  Allowing three complete physical steps, the initial speed plus the maximum acceleration permitted at most 0.00655 m of body travel.
  Even the nearest longitudinal projection of the ordinary free ball sweeps was 0.65849 m from the player's starting centre.
  Subtracting that travel, the entire 0.40 m boot offset and 0.21 m contact radius left a positive 0.04194 m gap.
  The body collision margin was also positive at 0.10176 m.
  No earlier swing was loaded.
  A fresh request at that final tick could not have corrected the earlier motion before the rival arrived.

The diagnosis is a fresh but wrong retained estimate, a different immediate destination and finally too little physical reach.
It does not establish the earliest irrevocable moment.
On 9878461 with a closing opponent the same early destination intervention changed who got there first, but the reach bound was inconclusive and the opponent made the next play in both cases.
