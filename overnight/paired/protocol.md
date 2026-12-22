# Which runs can someone compare fairly?

Frozen before measuring or drawing the paired examples, 22 December 2026.
This is a local presentation experiment at fa0d8af952a83b95c6d4e3617247448be6d6aa90.
The earlier after and space notes, including their aggregate result and some named development examples, were already public to this study.
This is an illustration, with no new population test or unseen seed claim.

## Rule for choosing clips

Use the original 300 s of 2201 in release order with the same event digest as the previous study.
Use the original open-play short pass list from space-2201, a retrospective list of completed passes, and verify the physical first different teammate against the replay.
Use both games of the local Metrica Sports sample at e706dd506b360d69d9d123d5b8026e7294b13996.
A real candidate is an annotated PASS to a different teammate with duration 0.8 to 4.5 s.
Exclude matching set-piece starts, heads, goal kicks and clearances as in the arrival study.
The real clock origin is the labelled PASS end frame.
The simulated clock origin is the physical teammate contact, including its fraction of a tick.
These labels identify the situation, not the player's knowledge.
Do not score with the real pass end position, the touch, any later track, tag or outcome.

Measure the straight ball displacement from release to 120 ms before zero and divide by elapsed time to that point.
Use the measured ball track, and the strike position at release for the simulation.
Require 7 to 16 m already covered and 6 to 14 m/s, allowing for the withheld end of the delivery.
Measure the receiver's speed from -0.60 to -0.20 s, the nearest of eleven opponents at release and the unsigned angle of that run to the incoming chord.
Use linear interpolation within adjacent samples as needed.
Reject broken incoming tracks, including missing ball, receiver, clock, period, restart or impossible jumps (14 m/s player, 45 m/s ball).
Never bridge a gap.
Treat both under 1 m/s as slow and omit angle there.
Otherwise both must be moving.
Tolerances are 2.5 m, 2 m/s, 1.25 m/s, 3.5 m and 35 degrees respectively.
These are viewing choices, not football standards.
For each simulated pass take the unused real candidate with minimum sum of squared differences divided by the corresponding squared tolerances, with every difference inside its tolerance.
Resolve ties by game then CSV line.
Take the first two matchable simulated passes in order, then the first slow one if both were moving.
Keep even a small or reversed difference.
If two cannot be matched, try 83167 in the same way.
Freeze the list and distances before preparing any after-touch comparison.
Do not change a pair because of a subsequent break, action or result.
Clip at a break and disclose it.
Check sensitivity to omitting one game and to a narrower tolerance, without switching examples.

## What the display must preserve

Compare displacement of the original receiver between +0.20 and +1.20 s, as in after-notes, and report observable subsequent actions separately.
The intervention is only a paired view of unchanged coordinates.
No possession, body direction, individual intention or boot contact is inferred from proximity.
Show both within the same scale and clock, including approach, native ball and actual players.
Keep real XY sources local and out of the patch.
Keep the baseline and losses.
Check source hashes, frame continuity, transformations, alternative clocks, source fidelity, negative controls and reproducibility.
Use 2201 with game 1 as an initial read, game 2 for a separate challenge, then combine both for the fixed selection.
The two games are not independent validation of any gameplay change.
Challenge the executed viewer in Node with hostile seeks, gaps and broken inputs.
Accept only with verified source identity, honest clock labels, matched controls, no interpolation across interruptions and working offline controls in a lightweight test.
Human legibility remains for the judge.
No browser, installation, cloud work, remote writes, new data, changed action or new start.
Use the one shared limiter, under 12 seconds per admitted batch and 55 CPU seconds total.
Aim to finish by 13:38 UTC, stop by 13:43 UTC.
