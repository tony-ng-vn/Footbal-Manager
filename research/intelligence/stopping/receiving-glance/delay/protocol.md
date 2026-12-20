# What happens if the receiver cannot glance inside for the first quarter second?

The [observation study](../windows/README.md) combined observations from two completed histories.
Those combinations need not be reachable by a player's eyes and body.
Here we test whether the first five opportunities to request a glance affect when a pass leaves the foot.
We expect some players to lose the chance to turn at all.
Our hypothesis is that access to the early glance reduces time to a pass without losing a direct reception.
This study cannot establish that observing a particular defender earlier caused the change.

## Change only when the player can ask

Use the [pilot](../protocol.md) and every one of its 90 original approaches.
Keep the same 32 one-minute fixtures on 356cf8e, development seeds 78700000 through 78700007, against one unfamiliar squad with both assignments of sides and press 0.64 or 0.86.
Keep the same 21 other players, motor, ball, referee and fixed plans.
Check the complete usual path and the input to every original trigger.
Reproduce each saved full-glance outcome and the delivered events and requests, including misses, using the archived 4d02730 controller.

Call the receiving decision tick zero.
Compare that full glance to the same receiver with the inside glance unavailable on decisions 0 through 4.
On decision 5, at 250 ms, the regular shoulder check becomes available again.
It can affect sight at 300 ms at the earliest.
Keep ordinary attention during support and cover.
Never replay an old bearing onto a new path or force a new glance.
If the ball is too close, the player has changed plans or the whistle has gone, a later glance may never happen.

Record requests separately from the observed gaze.
Check that the restricted path has the usual player's private views, intentions and physical inputs through decision 5.
The physical inputs and events on decision 6 must still match.
After that use each path's own observations and commands.
Check that the same instrument with zero delay agrees with the full glance, and suppressing all receiving glances agrees with the usual player.
Only the selected receiver may use the instrument.
Use the usual receiver as the reference for changes to gaze and to fresh sightings.
Compare the two moving receivers to this reference only up to and including their first different movement instruction.
Check the fresh rivals, teammates, ball and eligible outlets at 250 ms on the matching inputs.
Count eligibility at decision 5 separately from any later request.
Count a later shoulder check only while the original opportunity is still open.
Separate those before the first new choice from those at or after it.
Do not count a sighting delivered after the end of the opportunity.
Separate a new request, a different observed direction and an actual change to what was seen.
Retain all cases even when no later check was possible.

## Measure a release and a reception

Keep the pilot event ordering, three-second limit and two-second direct reception rule.
The primary measure for each pressing plan is mean time to the first qualifying pass strike since the trigger, counting a miss as three seconds.
Use full minus restricted time so a negative change means the early opportunity reduced that measure.
Separate added and lost strikes from timing on paired strikes.
Report first pass requests, same and changed intended recipients at contact, and direct receptions gained and lost.
Use the usual receiver as a separate reference.
Show all results by opening and pressing level.
Keep every side and approach from one opening together.
Do not use the subset who could still glance as a causal comparison.

This reuses inspected development cases.
Require paired strikes on six of eight openings at each press before interpreting conditional strike timing, as in the pilot.
Only consider an independent follow-up if the capped mean decreases at both presses, neither loses a direct reception and the coverage rule holds.
Do not promote a policy, train a model or use a new evaluation opening.
Run one low-priority worker, beginning with the first opening.
Stop on any mismatch with the original controls or if the full command exceeds 15 minutes.

## Coverage known before the restricted replay

After pinning the method at 5845108, we checked the maximum possible coverage against the [existing strikes](../execution/results.json).
This check preceded the first run with a 250 ms restriction.
At press 0.64 the full glance produced strikes on all eight openings.
At 0.86 the counts in opening order were 2, 0, 0, 1, 1, 0, 1 and 2.
Only five openings at this press can possibly have a paired strike.
The six-opening requirement therefore cannot be met in this sample, regardless of the restricted player.

Keep the rule and all the measurements above.
The replay can describe what happened to these 90 approaches, including when the opportunity to look disappeared.
It cannot decide whether earlier access generally improves timing or justify a change in gameplay.
A failed coverage check is not evidence of no effect.
