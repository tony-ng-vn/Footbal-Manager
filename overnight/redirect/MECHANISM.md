# What limited the pass

## Sight and choice

In 218 post-selection open deliveries, the original sender was a reachable private candidate on 21.
A different player in a distinct lane passed the same screen on 70.
Only five had both available in the same observation.
These are opportunities seen before the first choice, not a field-wide census.
Nine plans aimed at the original sender despite the geometric reverse-lane check.
Two made a moving strike and none returned successfully in this open sample.
Sender identity is known only to the evaluator.
In 2204 release 459 the player had both alternatives at tick 465.
Removing the other teammates left an eventual request aimed at the source at 472.
It cannot earn a redirect.
The small-game restart and the separate current-only experiment each contain a real powered return.

In the matched 2203 release at 377, the receiver sees away-4 and chooses at 387.
Hiding away-4 or showing only the sender removes the request.
A snapshot of a measured track sustains nine more requests before it expires at 397.
A single position with no measured velocity leads to the first request at 394 and rejection as unsafe at 396.
In a separate actual sensor test the intervening defender occludes the target.
The resulting view and decision equal the same scene without the hidden target.
Changing only the world's raw ball velocity leaves the chosen action unchanged.
The masking experiments remove information from the additional choice while the ordinary sensor and usual decision keep working.

The recorded winner test in [history-mask.json](history-mask.json) checks the last real sighting for every strict gain.
Six of nine had a current view at choice.
All six still succeeded with current teammates only.
Three used sightings aged 0.10, 0.35 and 0.05 seconds and all disappeared under the current-only mask or hiding just that player's stale track.
At 9880614 home-8 last saw home-2 at 170, chose at 177, began power at 184 and contacted at 190.
Waiting for a new sighting missed the timing check.
This comparison conditions on winners.

In [every-sight.json](every-sight.json) the same mask covers all 141 confirmation feeds.
It removes 11 plans, changes six more first choices and creates no plans in previously unchanged feeds.
The two receipts restored by the mask occur in the two opponent variants of the same seed, 9880601.
Read the metric arrays under `fullToCurrent` as full history versus current-only.
Its extra plan metadata is inapplicable because it compares two already scored outcomes.
The `current` object contains actual masked plan counts against ordinary play.

| Confirmation | Plans | Positive | First receipts | Redirects | Target acted | Losses | Seven-second losses | Unknowns |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Ordinary | 0 | 0 | 85 | 0 | 0 | 39 | 42 | 9 |
| Original private history | 54 | 36 | 80 | 7 | 5 | 46 | 51 | 16 |
| Current teammates only | 43 | 26 | 82 | 5 | 4 | 45 | 48 | 13 |

The mask also increases the number of opposing actions within four seconds from 58 to 61.
It is a post-hoc mechanism test on already inspected inputs.
No later selection was performed.

## Timing, pressure and withdrawal

[The component test](isolate.json) removes one part at a time from the historical 2203 gain.
Withholding the power while preserving the request label gives a 16.86 degree touch and home-11 next.
Preserving the ordinary sideways target causes away-8 to miss and home-3 to strike.
Delaying rotation until the positive request still permits the original strike.
Delaying sight of teammates by four ticks still works at 107.53 degrees.
Eight or twelve ticks leave an identifiable outlet but too little time to prepare.
The successful full arm turns the ball by 112.14 degrees while it is still moving at 6.02 m/s.
This example requires an early step, without proving that all early turns are necessary.

[The selected cue controls](cues-load.json) include zero rerouting despite evaluating the extra decision.
The complete frames, events, coaching changes and posts match the ordinary run.
New pressure at 2201 tick 425 ends a choice before loading.
In 2202 the request starts at 93, loads at 105 and is withdrawn at 108 with 6 m/s still in the leg.
The ordinary touch follows with no remaining swing.
A real sight loss at 2204 tick 372 also ends the attempt.
If ball sight disappears at 389, 401 or 403 in 2203, contact speed in the boot is respectively 0, 0.50 or 6.54 m/s.
The last is a powered strike under a chase command and away-4 acts next.
It scores zero.
The earlier skid version gives different wind-down numbers in [cues-final.json](cues-final.json).
It also scores zero.

In 2201 release 161 and 2203 release 453, the named player saw the incoming ball but supported while away-9 reached it.
A third opportunity in 2202 release 435 remained an ordinary contested reception.
Offering the additional decision on every observation left all three runs identical.
In the original 2203 release at tick 1184, both forecasts reject all 32 evaluated lane offers as unsafe.
Away-3 receives on tick 1211 at 60.592491 s and makes a later pass at 60.811688 s.
The separate plan-swapped 2202 record in [tempo-counter.json](../receipts/tempo-counter.json) has a zero-swing touch at 39265 before another kick 0.18646 s later.
That archive is a negative example, not a new 1967 s simulation.

## What one effective boot can and cannot do

[feasibility.csv](feasibility.csv) gives the exact seed, release, receiver, intended player, requested speed, power bounds, minimum body shift and outcome for each declared open alternative with an ordinary receipt.
[limits.json](limits.json) includes all ordinary receipts, restarts and extra checks.
These use observed stock contact coordinates and time after the experiment.
None enters the decision.

The motor runs at 120 Hz, can turn at most 0.05 rad per step and needs alignment within 0.2 rad.
A cold boot must have six consecutive supported, aligned preparation steps before the first 0.5 m/s of power on step seven.
There are at most six steps left on the contact decision.
Every one of the 131 ordinary open receipts in validation and confirmation had zero residual swing and no positive previous request at that time.

For a fixed initial requested heading, let N be the number of physical updates left including the impact update.
Let A be the first possible aligned step, at least one, from the initial angular difference minus the tolerance divided by the turn per step and rounded up.
The optimistic speed cap is `clamp((N - A + 1 - 6) * 0.5, 0, 12)` m/s.
This assumes full support with no interruption.
The heading can change in a real attempt.
The numbers bound a particular requested stroke at the original deadline.

| Cold start on the ordinary path | Declared matches | Cannot align | Cannot power | Cannot reach requested speed | Cannot translate even at top speed |
| --- | --- | --- | --- | --- | --- |
| First changed decision | 77 | 0 | 0 | 0 | 0 |
| Four ticks before ordinary receipt | 77 | 2 | 13 | 50 | 0 |
| Two ticks before ordinary receipt | 77 | 23 | 39 | 75 | 0 |
| Ordinary contact decision | 77 | 61 | 77 | 77 | 32 |

The single unstrained front boot is 0.40 m from the root and contacts the ball within 0.21 m.
At either endpoint of a permitted aligned sweep the boot offset differs from its nominal requested offset by at most `0.40 * (0.20 + 0.05)` m.
A linear sweep stays in that enlarged disc.
Allow another 0.002 m for rounding.
A greater gap than 0.312 m from the ball to that nominal boot cannot be closed without changing the root, time, heading or ankle state.
At the original pelvis and time, 52 of the 77 proposed headings fail this bound, including seven of the nine eventual gains.
The largest observed error in the nominal root-to-boot length on those stock contacts was under 0.00012 m.
These bounds do not require a new foot model to achieve the observed gains.
A zero lower bound cannot establish feasibility.
The free-acceleration estimate in the detailed file also assumes no push by another body.

The old turn-only development arm lost 18 receipts.
The early reach trial in 2202 at tick 171 had 8.50 m/s of swing but met the ball at 50.88 degrees, outside the 0.6 rad striking cone.
It was a touch under a pass request.
The later combined movement check declines that approach.
Those failures separate a visible player, a selected plan, a prepared leg and a legal powered strike.

## Moving challenge

The controlled starts are independent ground rolls with six live supported players.
They have no measured incoming pass strike.
Their onward count requires an active first contact, moving ball, declared home-9 at least 4 m away as the next foot within 3 s, and a 45 to under 135 degree impact turn.
It is a diagnostic with no incoming pass chord.
The next-action loss here counts opposing strikes only.
Never add these outcomes to the match results.

The 5 m inputs vary the nominal velocity at rest, across at 3.2 m/s or along at 4.5 m/s, two mirrored sides, one marker position or its alternative, and the 7 or 10 m/s launch.
The near and wide starts differ by 1.1 m and originally had separate jitter seeds.
On near starts the first reach model lost 12 of 32 across receipts.
Adding the acceleration budget to the pace budget protected all of them by declining the approach.
This constraint was included before selection.
Both final forecasts leave all 96 near receipts intact and lose six of the 78 wide receipts, all from the faster along inputs.
The selected forecast gains 16 and ten onward contacts respectively.
On wide starts its opponent-next count rises from 32 to 38.
No marked choice was made in these two original sets.

The [additional matched screen](ROLL-EXTENSION.md) uses identical positional jitter across distances and layouts.
There are 96 trials in each row, with mirrors dependent and all failures retained.

| Layout and launch | Plans | Receipts | Active strikes | Onward at 7 m/s | Onward at 10 m/s | Left and right onward | Opponent next |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Near 5 m | 32 | 96 to 96 | 24 | 8 | 2 | 5 and 5 | 42 to 38 |
| Wide 5 m | 40 | 80 to 72 | 24 | 8 | 2 | 5 and 5 | 38 to 38 |
| Near 7.5 m | 32 | 88 to 80 | 16 | 0 | 0 | 0 and 0 | 39 to 23 |
| Wide 7.5 m | 48 | 88 to 88 | 22 | 0 | 5 | 2 and 3 | 44 to 42 |

The running comparison uses displacements over 0.60 to 0.20 s before the 20 Hz frame at or immediately before first foot.
The reference is the frame clock, with less than one observation interval of possible offset from the substep.
At 5 m both wide across-input successes were too early to measure actual displacement over the prescribed window.
At 7.5 m all receipts have that window and no across-velocity input delivered onward.
Of the five longer gains, two mirrored examples on 9880023 ended with the receiver moving 2.04 m/s at 28.62 degrees to the ball.
Both reached home-9 who controlled and played it.
Two began at rest and ended crossing at 98.80 degrees.
Home-9 controlled but away-6 acted next.
One began along the ball and arrived at 36.50 degrees with the opposing side controlling.
The four longer marked attempts all failed to deliver onward.
For the nine fresh strict match gains, seven actual approaches were oblique and two opposite.
Only two of the 131 ordinary open match receipts were following runs.
The evidence for running with the ball in this decision remains particularly thin.
