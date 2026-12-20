# Can a passer under pressure reach a teammate over 13 m away?

The [small pitch support search](../../../src/small-match/team.ts) limits attacking destinations to 13 m.
That limit says little about the distance of a pass after contact.
Separate the length of a proposed pass from a strike, first touch and controlled reception.
Keep all measurements outside gameplay.

## Recorded requests

The [published minute](https://github.com/tony-ng-vn/Footbal-Manager/tree/95fe0836eb9194ff941a1879139892b937703212) is development evidence.
Read the recording as data.
Do not regenerate the fixture.
The [source](https://github.com/tony-ng-vn/Footbal-Manager/tree/7000c8cee0df4ffcf4a0e5bb551359f63cfd5d9e) uses body-facing vision and an individual peripheral offset.
There is no offside in this version.

Use one independent [sensor](../../../src/small-match/perception/sight.ts) per player.
Supply each observation in order from kickoff.
Count an open-play pass request at the first positive swing request after zero requested swing, with no remaining boot swing.
Exclude restarts and continuous requests.
The ball must be visible to the passer.
Use the passer's own ball position and proposed aim.
The distance must exceed 13 m and [perceived pressure](../../small-match/release/policy.ts) must be positive.
Keep the measured age of each rival sighting in seconds.

Record whether the player actually strikes a pass within one second.
Another player's control or strike, a different first strike or a stoppage closes the opportunity.
Use the [existing release outcome](../../small-match/release/trials.ts).
For a long direct reception, additionally require more than 13 m of displacement from strike to first teammate touch.
That teammate must establish control within two seconds of the strike without an intervening touch by anyone else.
Keep short and late arrivals separate.
Include misses and flag incomplete observation windows.
These are opportunities and can refer to the same passage of play.
A teammate who receives the ball need not be the intended target.

## Paired feasibility check

Can a single extra 50 ms observation change actual contact?
The baseline permits the player's proposed swing.
The comparison defers just the first eligible request by one tick through the existing release hook.
Keep all private observations, bodies, boots and the ball identical up to that choice.
Use the original controller thereafter.
Check the first qualifying request without selecting on its outcome.
Do not alter the match recorder, pass chooser, contact code or support policy.

Use the four separate 11v11 development openings 783100 through 783103 for up to 60 s each.
Check the reconstructed private inputs against the live observer before using the recording analysis.
If there is no qualifying request, report it.
If a release hook is unavailable, report the interface gap and keep the complete-match comparison pending.
Use controlled full-pitch openings separately to check more than one geometry.
The exploratory three-player probe used aims of 15, 17, 16 and 21 m and a defender 2.4 m from the ball.
Treat those cases as development only.

Record the proposed length, pressure, strike timing, travelled distance, direct control, rescues and losses in matched pairs.
A later request can still reach the ball at the same instant.
A successful long direct reception establishes feasibility in that situation only.
An unchanged strike or a failure to reach a teammate also belongs in the result.
This small diagnostic cannot select a gameplay policy.

Use one low-priority CPU worker, with a five-minute limit on each diagnostic run.
Use no training, no reserved integration seeds and no new confirmation set.

## Controlled openings

These are development cases defined after inspecting the four opening minutes.
They isolate approach and contact in the [same engine](https://github.com/tony-ng-vn/Footbal-Manager/tree/7000c8cee0df4ffcf4a0e5bb551359f63cfd5d9e).
Use a live continuation of the [contact drill](../../contact/drills.ts) on a 105 by 68 m pitch.
Set the continuation seed field to zero.
No random formation is drawn.
Start with a stationary ball at (-8, -3) m, three outfield players, resting boots and fresh private memories.
Both teams use the existing individual controller and motor.
A player who defers to a closer teammate holds position facing the observed ball.
This removes squad positioning from the comparison.

Cross all these settings for 1,536 starts.

| Quantity | Values |
|---|---|
| Receiver distance down the lane in metres | 14, 18, 22, 26 |
| Bearing of the lane in radians | -0.55, 0, 0.45 |
| Passer distance behind the ball in metres | 0.78, 1.05, 1.45, 1.90 |
| Passer approach speed in m/s | 0, 1.5, 3.5, 5.5 |
| Defender signed distance across the lane in metres | -2.65, -1.25, 1.25, 2.65 |
| Defender speed towards the ball in m/s | 0, 2 |

The stationary receiver and closing defender face the ball.
The passer faces along the lane.
Check both team assignments by exchanging shirt numbers and teams and reversing the home attack direction together.
Treat reassigned starts as a robustness check on the same situations.
They do not increase the sample size.

At tick zero, compare the first eligible private request with a one-tick delay in starting the swing.
If none qualifies, count the exclusion and do not substitute a later attempt.
Check every original release against an unmodified run without the release callback.
Ensure both sides of each pair have the same initial players, ball, boots, private views and proposed kick.
Verify the change in the initial requested swing before following all bodies and the ball for three seconds.
Report first strikes within one second, changes in strike time, long direct receptions, rescues and losses.
Report late controls only when observed inside the available recording.
Do not infer a strategy or a population rate from this constructed grid.
