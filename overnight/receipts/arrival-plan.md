# Is the two-foot encounter an ordinary arrival?

Before transferring the strike to a match, ask how often a teammate runs straight against the travel of a slowly approaching pass.
The development runner has no option to check, curve, cut or side-step.
A good result there could bear on very few actual receptions.
First test the conditions of the action, separately from either controller's ability to execute it.

## Locked before calculating the motion counts

- Check the published [Metrica Sports event and tracking samples](https://github.com/metrica-sports/sample-data/tree/e706dd506b360d69d9d123d5b8026e7294b13996), games 1 and 2.
  Check all six original blobs including the four tracking files already on disk.
  Names are anonymized in the source.
  Record only aggregate reference measures and checksums.
  The pitch is 105 by 68 m.
  Do not infer foot, face direction, surface, height or clean control from a two-dimensional track.
- Use open, labelled passes to a different teammate on the same side.
  Exclude exact set-piece starts and labels containing head, goal kick or clearance.
  For the simulation use the same first physical recipient as tempo.py.
  Match the first 300 seconds for each of the six original games and check the exact original event prefix.
  The small exercise is the previous moving-strike experiment, using its archived left or right motion once per distinct input with an actual hit.
  Confirm the count on the other side if present.
  Initial checks use real game 1 and simulated 83167.
  Keep the definitions for game 2 and seeds 2201 through 2205.
- Require uninterrupted delivery of 0.8 to 4.5 seconds, same half and reliable positions.
  Flag a receipt where tracked player and tracked ball are over 2 m apart on the labelled receiving frame.
  Retain a stricter 1 m cut and a sensitivity without the 2 m cut.
  Also report counts after excluding passes outside 8-16 m.
  The simulated contact is exact and the closest sampled frame can have moved since.
  Require player displacement speed no more than 11 m/s and ball speed from 0.5 to 35 m/s.
  Report failed screens and sample sizes.
- In the two-dimensional plane use the displacements between 0.60 and 0.20 s before arrival.
  These are native intervals at 20 and 25 Hz.
  Allow the simulated anchor the earlier 20 Hz frame rather than use information after a hit.
  For both sources repeat at about 0.72 to 0.32 and 0.48 to 0.08 s, each rounded to the closest native frame.
  For archived lab starts where time is insufficient, report the exclusion and compare only windows within the tape.
- Report the runner under 1 m/s separately.
  For a moving player call it head-on when runner and ball travel within 30 degrees of opposite directions.
  Call travel in the same direction within 30 degrees following.
  Otherwise call the directions oblique.
  This concerns the direction of travel only.
  For a deliberately forgiving comparison, combine head-on motion with a runner moving 2 to 4 m/s and a ball carrying 1 to 5 m/s over that same span.
  Also report each condition marginally, plus an even broader challenge within 45 degrees, runner 1 to 5 and ball 0.5 to 7.
  Keep the exact margins descriptive.
  The training sample varied initial ball speed 2.2 to 4.2 m/s and running pace 2.25 to 3.35 m/s.
  A ball slows on grass.
- Check player speed bins, arrival distance, timing anomalies, ball displacement against the event chord, one-step changes of direction, and whether consecutive ball coordinates support a measurement of independent pace.
  A tracked ball may have been interpolated between events.
  Include a chord-only challenge for that reason.
  Keep human and simulator sample counts separate.
  Never infer a success probability from the number of similar situations.

## What would change our plan

If the forgiving runner, pace and direction combination covers under one tenth of eligible passes in BOTH real games and remains uncommon on a broader challenge, prioritize slower receivers, a crossing delivery or a ball running alongside them, according to the largest measured mismatch.
If the typical arrival overlaps the lab range, test the same action in a match snapshot with real direction and phase.
A lab outside the observed range can still test physical contact.
This check only ranks the next context.
The controls include a stationary player, translation, rotation, missing samples, switching the receiver direction, timing shifts and a second denominator.
Limit a run to one low-priority local job with no new heavyweight downloads.
Use the high-level structure in the [Metrica documentation](https://github.com/metrica-sports/sample-data/tree/e706dd506b360d69d9d123d5b8026e7294b13996/documentation).
Keep this work outside the repository.

## Challenge the first comparison

The first two game sample and six original five-minute prefixes yielded one and four qualifying receipts, respectively.
But many Metrica ball positions are nearly uniform between events.
A second pass should keep every duration filter while deriving labels independently from the raw tracking.
Use a vector dot product, read from frame numbers without using the original window reader, and test a missing player, both candidate team selections and a fixed time origin.
Check both five-minute opening prefixes and the whole two games.
Move the clock back and forward as planned.
Show case counts in the tighter 8 to 16 m comparison.
Check the same pace and angle marginally without requiring the estimated instantaneous speed of the ball.
The first exercise cannot be used to estimate the incidence of any soccer action in general.
Also challenge the six opening matches with their two existing variants to see whether the direction finding belongs only to one alignment.
Each may use at most 20 CPU seconds in total.
Only use verified event prefixes.
No player changes and no new forecast yet.
