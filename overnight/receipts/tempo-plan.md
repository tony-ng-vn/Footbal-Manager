# Can a receiving player move the ball on immediately?

The earlier audit covered pass counts and lateral switches, while the contact audit showed that a first touch, a control label and an actual release are different.
The question here is whether the rhythm and geometry of consecutive passes resemble a sample of elite football.
I expect too few rapid redirects on the first touch for short passes.
It is also possible that mode switching or accidental taps count as too many immediate passes.
I have seen a few individual traces on 2201 and 83167 and the existing aggregate counts.
This is a diagnostic comparison of old starts, not a blind acceptance test.

## Pairing and source checks

Use recorded base, swapped and end-reversed six-seed match events already stored in the review archive.
Add the six independent runs of the shared turf build as a sensitivity check.
Verify their event digests and pass counts.
Use the matching list and original published match counts for all 60 already downloaded StatsBomb open 2015/16 English league files.
Do not download footage or retain event rows in the new evidence.
Require a pass explicitly completed to another teammate during regular play with no special pass type and a ground label, a single linked successful receipt by that teammate in the same period and an end location.
Check its timestamp against the logged duration and expose disagreements.
Use the next pass or shot event only if the receiver is the actor, it is still the same possession and it happens within 5 s of receipt.
A dribble or a carry by the same player can occur in between.
For the simulation, take actual pass strikes after the first contact following each restart.
Require the very next player touch or strike to involve a single teammate, then find that same player's next pass or shot, possibly at that very contact.
Stop on a different touch, a restart, stoppage, period boundary or expiry.
Group simultaneous impulses and list ambiguous cases separately.
Do not use the mere diagnostic for settled control.
Neither definition measures all possession.
Keep a funnel of all attempts and rejections.

## What to compare

1. Compare the interval from the previous kick to the reception, then receipt to pass or shot for eligible placements.
The primary band is 8 to under 16 m with a later pass rather than a shot.
Show zero, <=0.10 s, <=0.25 s, <=0.50 s and <=1 s, median and 90th percentile with explicit denominators.
Use standard event coordinates converted to an approximate 105 by 68 m field.
Use actual game coordinates and physical chronology.
Retain all eligible teammate receptions as another denominator, including unresolved cases.
Report per-match ranges and the effect of the two different game plans.
2. Challenge the comparison with 4-8, 16-24 and 24-32 m passes, the exchanged and reversed games and the alternate turf.
Allow for different pitch sizes and timing resolution.
Move time using the recorded pass duration in place of the linked timestamp and compare.
Check for pass chains that begin at exactly the preceding receipt location by construction.
Identify genuine game-generated strikes separately from rebound or rapid same-pair chatter.
3. To check harm from conditioning on success, quantify real and simulated all pass-to-next-pass intervals from release to release on the same team and receiver.
Break out incoming travel, outgoing travel to a teammate, approximate directional change and useful distance of the next kick where possible.
Use 0.25 s or less as a timing bin only, never as proof that a play was a one-touch action.
4. Reconstruct at least one actual game chain and a counterexample with independent arithmetic.
The same player should be able to prepare an action before arrival if information allowed it.
If a gap appears, check the 20 Hz request lifecycle, physical strike, incoming geometry and label bias before attributing a cause.
The results must not become outcome quotas.

## Follow-up chosen after the counts

The previous definition yielded 46 fast passes among 2478 teammate receptions in the primary distance band.
All four that also reached another teammate at least 4 m away with a change of 45 to under 135 degrees arrived at mean speeds below 4 m/s.
Test the first three minutes of each complete match (90 cases) plus those four counterexamples, the first instant pass on 83167 and the first delayed but still fast pass on 2203.
Deduplicate by seed and release.
The four counterexamples and two examples selected by time cannot estimate frequency.
Use the source's own observe callback to read the last 0.6 s of private estimates and achieved requests before contact and the first 0.3 s after.
Preserve every event from kickoff and require exact equality with the entire archived event prefix through the first post-contact period.
Check that logged tick, requested action and contact match, that a fast incoming belief is actually treated differently from a slow one, and whether the player had minutes or milliseconds to prepare a new kick.
Read the preparation and strike path, including wind-down contacts.
Do not infer that a removed gate alone would enable useful early passes.
