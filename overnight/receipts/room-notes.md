# A player asked to wait keeps walking toward the passer

The clearest example is Home 7 in seed 83167.
Home 2 picked him at 43.35 s and kicked at 43.62122 s.
The chosen destination was 0.838 m ahead of Home 7 along the actual pass line at release.
Home 7 touched at 45.52159 s, 4.115 m behind his starting mark along that line.
His body had moved back 3.508 m before that touch.

This is the first qualifying pass to a named player running with the ball direction in the six opening traces, beginning with seed 83167.
He was already braking.
His mean forward speed in the preceding 0.4 seconds was 1.47 m/s.
It was down to 0.14 m/s at tick 872.
The example cannot prove that the pass caused his initial braking.

## The request

| Decision tick | Decision | Metres requested along the ball from the current body | Body travel along the release line since tick 872 |
| --- | --- | ---: | ---: |
| 872 | Support | 0 | 0 |
| 873 | Race | -8.023 | 0.001 |
| 874 | Wait for it | -1.552 | -0.012 |
| 880 | Wait for it | -1.370 | -0.387 |
| 890 | Wait for it | -0.913 | -1.965 |
| 900 | Wait for it | -0.328 | -3.161 |
| 908 | Wait for it | -0.121 | -3.479 |
| 910 | Race | +0.735 | -3.508 |

The first two requests after the ball left Home 2 used fresh sightings.
See [the recorded requests](run-results-base.json) and [the formula check](room-proof.json).
Distances are projections, not necessarily the full length of the requested movement.
A request is never evidence by itself that the body arrived.

## Why it happens even without an imminent challenge

The estimate in [receptionTime]($REPO/src/small-match/perception/reach.ts:10) predicts contact with the effective front boot at constant speed.
The [settle calculation]($REPO/src/small-match/player.ts:154) uses a stationary version of the receiver and feeds this time to [roll]($REPO/src/small-match/perception/sight.ts:18).
That forecast slows the ball by 1.5 m/s per second.
The [receive request]($REPO/src/small-match/player.ts:396) moves the body destination another 0.5 m down the pass.
The boot and ball first meet at a nominal centre separation of 0.4 + 0.21 = 0.61 m.

For a ball still approaching the boot plane and still rolling at the forecast time t, along an unclipped path, the requested displacement is given by the following expression.

    requested metres = 0.5 - 0.61 - 0.75 * t * t

So a player who asks to let the ball arrive in one second asks to move 86 cm towards it.
This is recalculated from his new location every 50 ms.
It may be sensible to step toward a delivery.
The issue is that the calculation cannot choose to meet the ball ahead in this regime, even with open space.
The race branch is separate.

An observer rechecked 15,680 receive requests in the six actual five-minute starts and verified every event prefix.
Of 4,690 requests to wait, 4,678 meet these conditions.
Every one pointed back along the arrival direction.
The largest reconstructed two-dimensional target error over all 4,690 was below 8e-15 m.
The 12 exceptions were already beyond the nominal meeting plane.
The separate race branch occurred on 10,990 decisions, of which 6,800 requested movement back.
Successive decisions in one play are dependent.

Among the 230 qualifying completed deliveries, 198 used both branches, 31 used only the race branch and one used neither.
189 included at least two regular waiting decisions.
There is no evidence yet that removing the effect is safe.
It might cost first contacts against an opponent.
The role of racing, off-ball decisions, the original aim, strike execution and the ball's speed still needs separation.

## A reference independent of the nominal boot radius

For each arrival project the receiving player's centre onto the line from the actual passer contact to the receiving contact.
Count the player gaining a metre along that line or moving back at least a metre.
The middle is a real outcome.
Restrict the table to 8 to 16 m deliveries averaging 6 to 14 m/s, lasting 0.8 to 4.5 s.
Require complete reference tracking and a maximum 2 m disagreement with the ball's marked endpoints.
The engine uses the frame at or just before the two impacts.

| Source | Eligible | Player gains at least 1 m | Player comes back at least 1 m | Comes back at least 2 m |
| --- | ---: | ---: | ---: | ---: |
| [Metrica Sports 1](run-check-game1.json) | 229 | 66 | 71 | 41 |
| [Metrica Sports 2](run-check-game2.json) | 270 | 83 | 84 | 49 |
| [Original openings](run-results-base.json) | 128 | 3 | 101 | 37 |
| [Ends reversed](run-results-flip.json) | 133 | 7 | 94 | 39 |
| [Tactics exchanged](run-results-swap.json) | 115 | 5 | 83 | 28 |

The human comparison is 155 of 499 coming back, versus 101 of 128 in our original six openings.
One real frame earlier the count is 146 of 499.
Rebuilding the full comparison with tracked ball endpoints gives 157 of 500 versus 102 of 128.
Some passes enter or leave the length filter when the endpoints change.
These are two [public Metrica Sports games](https://github.com/metrica-sports/sample-data/tree/e706dd506b360d69d9d123d5b8026e7294b13996) and six reused starts.
No league-wide or significance claim follows.
First teammate contact can include a deflection.
The simulation sample also excludes failures to reach a teammate.

On all eligible passes in the original openings, 215 of 230 reached the teammate named in the pass reason.
All 215 earlier choices and destinations were recovered.
On 19 of these the actual aim projected at least 1 m ahead at release.
The named runner still moved back at least 1 m on 11 of those and advanced at least 1 m on one.
An aim ahead need not produce a reception ahead.
Of 28 named runners initially moving with the pass, 20 moved back a metre and none gained a metre.
Among the 203 initially moving with the ball in the tracked sample, one came back a metre and 181 advanced at least a metre.

## Next test

Split a matched opening just after the exact release.
Try a single different time estimate in the waiting branch with the same runner, held delivery, private sight and unmodified opponent.
Leave the estimate used for scanning and posture intact.
A slower arrival implies a later opponent opportunity too.
Keep all failures, including running past the ball and interception by the defender.
Contrast one extra step to protect the ball with deliberately letting a pass travel to the runner.
The comparison must count both the body's progress and the next actual action.

## Reproduction

See [the predeclared checks](run-direction-plan.md) and the [arrival files and sources](arrival-notes.md).
Within the shared local limiter, use Python with bytecode writes disabled for run-tests.py, run-track.py 1 and 2, then repeat both with the check argument.
From the original reviewed checkout use run-match.py with 83167 and 2201 through 2205, each with base, flip and swap.
This calls [run-cues.mjs](run-cues.mjs) on the real matches.
[run-score.py](run-score.py) combines the saved observations and verifies hashes against the earlier prefixes.
Use Node 24 with one thread for [room-test.mjs](room-test.mjs) followed by [room-observe.mjs](room-observe.mjs) with each original seed.
Then run [room-total.py](room-total.py).
Use a new output directory for reruns.
The [analytic reconstruction](room-geometry.mjs) is independent of the game and used for measurement only.
The synthetic checks cover direction, a stopped ball, a ball already past the expected point, rotated pitches and a clipped target.
The original engine was not edited.

## A stationary receiver is a bad fix

A free ball could usually get downfield.
It would often pass the receiver to one side.
On the 199 receipts at least 1 m back toward the passer, 196 balls would have reached a line through the player's original location perpendicular to the delivery.
Only 65 of 199 would pass within a nominal 0.61 m of the original centre.
Even within 1 m it was 90 of 199.
The extra time for 196 balls to reach that line had a median of 0.393 s after the real touch.
Waiting gives the opposition time too.

On the Home 7 pass, the ball would cross at 46.19005 s, 0.66846 s later and 1.906 m to the side.
The actual ball missed the intended line even though the kick was aimed in front of him.
He needed lateral movement to reach it.
On 2201, Away 8 at 67.76058 s, the pass would stop 2.529 m short of the line.
On 2204, Home 8 at 7.31545 s, the pass would stop 2.274 m short.
One further ball went out before reaching that line.

The [reader](room-flight.mjs) observes a copy of the original ball including spin through a read-only in-memory hook in the match loop.
No game source on disk changed.
It starts at the first decision frame after release and calls the real stepBall with no bodies, retaining the pitch boundaries, posts and surface.
The event prefix was identical in every seed.
The reconstruction matched all 6,493 pre-touch two-dimensional sample positions exactly.
The largest discrepancy at the original fractional touch was less than 3e-13 m.
The [summary](room-flight-count.json) follows each player-free trajectory to the support line, field edge, stop or censor.
Closest lateral distance uses each substep chord through that point and up to 1 m past it, or earlier termination.
The 0.61 m check is a generous geometric reach reference, not an oriented boot or safety guarantee.
Do not label later actions, misses or interceptions from this extension.

In a fresh copy of the evidence layout, run Node 24 in single-threaded mode on room-flight.mjs for the same six seed arguments, then run [room-flight-count.py](room-flight-count.py).
The [first run](room-flight-83167.json) includes all 22 real match positions and the separate uninterrupted ball path for the witness.
Every player position ends before first impact.
