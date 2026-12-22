# Was the player already coming back before the pass?

The arrival comparison showed only five of 230 players running with the ball in six original openings.
One explanation assumes the receiver changed direction after the pass.
A second explanation is that the pass was already aimed behind the run by the time it left the boot.
A third is a selection effect, because only passes with a specific next touch survive.

## Before looking at the earlier window

Take the same eligible deliveries as [the arrival screen](arrival-plan.md).
Retain the event chord as a constant reference direction so the velocity estimate of the ball cannot rotate the comparison.
For the same participant and the same pass, classify the 0.4 s just before release and the established 0.60 to 0.20 s interval before receipt.
Use the same slow, following, opposite and oblique bins.
Project the receiver's release location relative to the actual first contact onto the pass line.
Positive means the player would need to gain ground along the pass to arrive at the observed touch point.
It is a retrospective distance and says nothing on its own about the passer's intent.
Use at least 1 m to count a material gain or return, with 2 m as a challenge.
Also show 8 to 16 m separately.
Use the first whole frame at or before release for the match.
Do not credit observations during a dead ball as deliberate decisions.

Start with game 1 and seed 83167.
Reapply unchanged to game 2 and the other five opening seeds.
Use the original game seed prefixes first and register any follow-ups separately.
Check all event bytes again.
For Metrica passers the provider's event chord can be rounded.
Repeat with the tracking endpoints instead.
Take no new tracking downloads and keep no identifiable tracking excerpts.
Show the nearest samples, speed, actor and ball agreement checks.

## Separate intention and body in the simulation

At the earlier decision, note the receiver named by the request if present.
Record any disagreement between the first physical recipient and the named player.
Report the request's most recent choice, its intended aim and how far that aim is ahead or behind at actual release.
At the release and every decision until the touch, record the requested and achieved travel directions, the age of remembered positions and the target of the receiver.
Do not infer the strategic quality of a play from a large positive lead.
Using observers must exactly preserve the original event stream.

Count how often a person was already moving the same way at release and actually reached a forward touch.
If the simulation starts with many such runs but few continue, identify the first decision and physical inflection in at least one case.
Trace whether it happened before or after any fresh sighting.
A separate intervention would be needed to call any observed association a cause.
If initial situations barely overlap, prefer a future matching study or changing the invitation to run over a patch to the last reception step.

Use one low-priority CPU under the shared limiter, no browser, at most 30 seconds of compute for the opening test.
No writes to a game checkout.

## Challenge the return to the passer

On 8 to 16 m passes the measured receipt was over a metre behind the player's release position along the pass in 121 of 135 baseline cases against 186 of 608 labelled Metrica receipts.
Could a boot offset, a shift of frame, a pass to another player, set plays or a more advanced aim explain the gap?

Replace the event endpoints with coordinates taken only from tracking and separately compare the signed travel of the receiver's own centre.
For the engine use the final 20 Hz pose at or before the first touch, so the result is conservative within one frame but can miss an acceleration.
For Metrica use the labelled receipt frame and one frame earlier.
In both use the same delivery line for the basic body test.
Eliminate any real pass whose labelled and tracked ball endpoints differ by over 2 m on either end and whose receiving body was not tracked in the complete window.
Check matching pace and matching length together, including a 6 to 14 m/s average speed stratum.
Test the same six prefixes with tactics exchanged and then ends reversed in a separate sample.
Preserve the 1 and 2 m thresholds, both definitions and all exclusions.
Read the first private request on the baseline for which the receiver was actually named and initially running with the pass.
Record whether a new cue preceded the request, and whether the body later changed direction.
Show the distribution from all named passes, not only the trace.
Reserve at most 25 CPU seconds in each alternative with one job at a time.

## Can a request to wait itself ask for movement back?

The first labelled baseline case is home-7 at 43.62 s in seed 83167.
The last eight ticks before release contain braking, so we cannot call the turn an instantaneous response to seeing the pass.
Tick 873 asks for a position 8 m towards the passer.
The next request comes back by nearly 6.5 m.
Follow-up requests stay behind the player for most of the pass.

Audit each receive request through the live read-only observer.
Examine the first 300 s on the same six stock starts after reproducing the exact prefixes.
Separate the room-to-settle fallback from racing for a ball and reject unknown branches.
On the stock room branch, the contact gap is the ball's projected distance to the body less boot offset and contact distance.
A constant-speed clock t uses gap divided by ball speed.
The rolling forecast subtracts 0.75 t squared in metres until the stop, and the target then moves half a metre forward.
For positive untruncated gaps before stopping, the requested displacement along the incoming ball direction should therefore be -0.11 m minus 0.75 t squared.
This implies that even when unopposed the runner may be asked to come towards the ball each time they try to let it approach.
Test all positive-gap, pre-stop, unclipped requests to within 1e-8 m using only beliefs and actual emitted requests.
Evaluate the stopped, clipped and past-foot exceptions separately.
Keep the original diagnostic reason, but also independently reconstruct the actual goal from the full hook.
Use an analytic case, rotations, zero and positive shifts and an example that should fail a naive assertion.
Cover ordinary matches, all such decisions on the opening clocks, and the role of the requested player.
Avoid treating successive decisions as independent observations.
If confirmed ask a separate experiment to change one cause and challenge it under real defensive pressure.
No game changes in this diagnostic.
Limit to 25 CPU seconds for the six existing starts.

## Is a later meeting even physically available?

At 43.621 s the pass to Home 7 also travels to one side of its initial aim.
An aim along the pitch cannot establish that a later contact was feasible.
Take each of the same 230 stock deliveries.
Read the actual 3D state before the first whole decision tick after each release, including the ball's spin.
Use an in-memory read-only observer with a byte check against all game events, with no edits to any module on disk.
Reconstruct the ball alone with the original stepBall without player surfaces.
First require agreement up to the actual teammate touch to 0.1 mm and the same 20 Hz positions before it.
Fail closed if another contact, boundary or goal frame was needed.
Extend the uninterrupted ball path until it passes the cross-pitch plane through the receiving player's initial location, or stops, exits, meets metal or has travelled for 10 s.
This plane is perpendicular to the pass chord.
Retain the earlier 20 Hz receiver position and actual fractional release position of the ball to match the prior measurements.
Use a half-metre corridor only as an optional description, not a physical contact rule.

Record the later time and lateral displacement at the plane and closest approach to the original receiver position.
Separate a ball that stops short, one beyond the plane, a wide pass the player had to adjust to and a new interception opportunity.
The no-players extension is not a counterfactual success.
It deliberately ignores every other player and gives the ball the best chance of getting there.
Mark nominal reach at 0.61 m, with a second check at 1 m.
Inspect 83167 first and never use these results to choose a successful case.
Use at most 25 additional CPU seconds for the six prefixes in short serial checks.
Keep exact sample frames and nearest opponents for the original example as a replay.
Simulation and replay remain unchanged.
