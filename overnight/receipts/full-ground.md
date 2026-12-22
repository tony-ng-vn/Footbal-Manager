# What happens in a full 11v11 match after sharing the ground model?

Keep the correction as a separate physics version and continue testing it.
The result meets the numerical and repeat requirements.
It supplies no evidence of more realistic football.
The change is at the end of a small bounce, according to the previous ablation in ../turf/validation/HANDOFF.md.
Both versions already use the same ordinary match roll.
The archived game still needs its original source if it is regenerated.

## Matched full fixtures

I checked all six complete historical games on Node 24 against the recorded events, final state and coaching changes.
The independent full sampler additionally matched the archived 83167 event bytes, player and ball positions sampled each second, and every recorded summary field other than elapsed time.
The shared ground version completed six matches and a full 83167 repeat.
All seven runs had 22 consistent identities across 108001 frame samples, including the initial sample, with one half-time switch and valid scores.
The repeated run matched the entire published frame sequence including boots, requests, half-time transition and goal frame hits, along with event, coach, final state and one-second trajectory hashes.
That is evidence on this machine and build only.
The aggregate checks never changed the working tree.

| Development seed | Original score | Revised score | Original shots | Revised shots | First different event type, player or action | First sampled ball gap over 1 m |
| --- | --- | --- | --- | --- | --- | --- |
| 83167 | 2-1 | 0-2 | 3-5 | 0-6 | 11.74 s / 11.57 s | 12 s |
| 2201 | 0-0 | 0-2 | 0-10 | 3-7 | 14.17 s / 14.34 s | 14 s |
| 2202 | 1-0 | 0-2 | 2-6 | 0-6 | 7.11 s / 6.86 s | 7 s |
| 2203 | 0-5 | 1-3 | 0-15 | 1-8 | 13.18 s / 15.20 s | 14 s |
| 2204 | 0-2 | 0-0 | 1-8 | 0-5 | 6.82 s / 7.12 s | 8 s |
| 2205 | 0-2 | 0-1 | 0-12 | 0-7 | 16.14 s / 16.73 s | 18 s |

At 3.3416667 seconds in 83167, the first differing recorded event was the same player and time with a coordinate difference of about 0.000000041 m.
At 9 s the largest player disagreement already exceeded a metre.
At 13 s it exceeded five metres.
Do not present video beyond that separation as the same player trying a slightly different technique.

## Adverse evidence

The revised games had 43 shots compared with 62 before, and 11 goals compared with 13.
The possession side still trailed heavily, taking four shots to the opposing 39.
On the original it had six to 56.
Pass strikes went from 6466 to 6404.
The counts for the opponent being next to establish control or strike within four seconds went from 1399 to 1434.
The isolated return rate on one-second entries stayed high at 5693/37958 against 5809/39167.
With two-second entries it was 3835/14867 against 3917/15160.
The mean live distance for outfielders was 14.21 km compared with 14.27 km before.

Overlapping windows containing five or more physical boot contacts in 100 ms were grouped into episodes.
Episodes increased from 746 to 827 across these games, while the busiest 100 ms still contained 29 contacts.
Ball heights at decision samples stayed below 0.23 m with the new ground path.
The sample had insufficient evidence for a football-quality decision.
None of the predeclared individual bound flags fired, which does not cover all the adverse signals above.
A direct test of each mechanism needs an identical incident ball, pose and motor command.
An integrated challenge needs new games and another opponent.

## How to check

See full-check.md for the rules, full-reference.json and full-ground.json for source pins.
The command per game from the reviewed checkout is python3 -B match-check.py ground 83167 with the absolute path to match-check.py and the shared CPU limiter.
Use a fresh output directory structure with no earlier receipts, matching archive layout and Node 24.13.0.
Run reference 83167 first, then the six ground starts and ground 83167 repeat.
Use full-score.py reference ground in the existing research Python environment.
The summaries are full/reference/screen.json and full/ground/screen.json.
They contain per-seed outcomes, bounds, bursts and movement counts.
Each passed.json also records the earliest differing event, data digests and CPU cost.
The presence of a passed.json file records structural validity and repeat checks where applicable.
It is not a decision to ship.
