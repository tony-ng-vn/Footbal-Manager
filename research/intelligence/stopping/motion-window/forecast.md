# Can an extra sighting improve the forecast at release?

The [initial eight openings](pilot.md) suggest a limitation of replacing a recent estimate with an older average.
A player turning into the passing lane may have been moving away from it 200 ms ago.
Use a separate set of openings to test the same estimates and one way to retain both observations.
The comparison measures lane accuracy at a pass request.
It does not change the receiver, offside check, controller, boot or match.

## Keep the same observations

Use the [pilot's](protocol.md) full-pitch engine, eligibility, two press settings, side swaps, private histories and 250 ms evaluation.
At each request, keep the current position of each rival visible now, 50 ms ago and 200 ms ago.
Leave unpaired rivals unchanged in the release inputs and outside the lane accuracy comparison.
Use the recent 50 ms estimate as the comparator for both tests.

1. Long replaces the 50 ms displacement estimate with the one from 200 ms ago.
2. Combined retains the 50 ms estimate and uses the earlier sighting to estimate a change in velocity.

For constant acceleration, the two observed velocities are the velocities at the midpoints of their intervals.
Those midpoints are 75 ms apart.
Let s be the recent velocity in m/s and l the longer average.
Estimate acceleration as (s - l) / 0.075 in m/s squared.
Limit its magnitude to the motor's running acceleration of 9 m/s squared.
The midpoint of the next 250 ms lies 150 ms after the midpoint of the recent interval.
Use s plus 0.150 seconds times this acceleration as the mean predicted velocity.
Limit that velocity to the running speed of 6 m/s.
Both limits cap the length of the vector without changing its direction.
If the recent observation already exceeds that speed, retain s unchanged for Combined.
A collision can move a player differently from a running step.
Use no position from an unseen interval, tuning, fitted correction or future label.

For each estimate project a rival from the common current position at the corresponding mean velocity.
The projected gap is the minimum distance from those rivals to the original ball-to-aim segment at 250 ms.
Measure it against the same set of rivals in the real match five ticks later.
Keep interrupted requests in the timing counts and exclude them from the forecast errors.
Retain the unchanged Still estimate as a descriptive reference.
Count how often the frozen 3v3 go-or-delay score would give a different answer with each estimate.
Do not act on any of these scores.

## Measure before deciding

The primary outcome is absolute gap error in metres per paired, uninterrupted request.
Report each pressing instruction separately.
Within an opening pool both side assignments.
For each candidate let d be the sum of its errors minus the sum of Short's errors.
Let n count paired forecasts.
Include openings with n equal to zero.
With G openings, N total paired forecasts and r equal to total d divided by N, use

```text
SE = sqrt(G / (G - 1) * sum((d - r * n)^2)) / N
```

Use two-sided 98.75% intervals for the four contrasts, a Bonferroni correction for two candidates and two pressing instructions.
Use r plus or minus 2.498 SE.
Also draw 4,000 bootstrap samples of G whole openings with replacement using Python Random seeded with 59172000.
Sort openings by ascending seed and call `rng.choices(range(G), k=G)` once per sample.
Share the sampled opening indices across all four contrasts and recompute each ratio.
Use the values at zero-based positions 24 and 3975 after sorting each list of estimates.
An improvement requires negative upper bounds from both methods against both pressing instructions for the same candidate.
Positive lower bounds from both methods against both instructions indicate a worse forecast.
Treat a zero denominator, a constant difference with zero estimated variance, or mixed results as unresolved.

Report the same errors with each gap capped at 4 m and separately for lanes currently within 4 m of a paired rival.
The current gap is the Still estimate.
Report changes in timing and the number of distinct openings with a disagreement, including decisions with no paired rival in the denominator.
Retain the pilot counts of requests with more than three rival tracks and aims farther than 13 m.
Keep all these breakdowns descriptive.
A change to a forecast or a proposed start cannot establish a gain in direct receptions.

## Fixed splits

| Phase | Inclusive seeds | Check |
|---|---|---|
| Development | 78501000-78501031 | Compare batch sizes and verify the unmodified match. |
| Validation | 78510000-78510063 | Reproduce the fixed method on fresh matches. |
| Confirmation | 78520000-78520511 | Evaluate once after validation and an exclusive range claim. |

Use one low-priority CPU worker for at most two hours per phase.
All four matches sharing a seed stay together.
Before validation, publish the method and the development trace.
Require complete fixtures, exact agreement without a paired observation, and at least one paired, uninterrupted request in at least 48 of 64 validation openings per instruction.
Require each candidate forecast to differ from Short on at least one uninterrupted, paired request per instruction.
This checks coverage only.
Review and publish validation, reproduce it and reserve the full confirmation range before evaluating either opponent.
Repeat the published evaluation from an uncached source archive without claiming new seeds.
