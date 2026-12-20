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
