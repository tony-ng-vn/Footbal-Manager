# An external check on short movement history

## Fixed before reading the sampled tracks

Does a second position 200 ms earlier improve a runner's 480 ms forecast over holding the last position?
The [simulation study](../memory/protocol.md) uses a 500 ms forecast horizon.
At 25 Hz the nearer earlier real frame is 480 ms, so use that frame directly.
The distance error of a perfect forecast is zero.
Treat 0.05 m lower mean Euclidean error with the same direction in at least six of seven matches as a descriptive reason to try a larger sample.
Also compare a 40 ms history to distinguish access to movement from observation spacing.
No training, fit selection, confidence test or extrapolation to pass success is planned.

Use [Bassek, Rein, Weber and Memmert (2025)](https://doi.org/10.1038/s41597-025-04505-y), Deutsche Fussball Liga (DFL), [dataset version 1](https://doi.org/10.6084/m9.figshare.28196177.v1), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
The derived analysis samples and aggregates the published coordinates.
No raw data is redistributed.
Read 65,536 bytes starting at the integer part of 25, 50 and 75 percent of each of the seven position file sizes.
Require HTTP 206 and an exact range and file size.
The maximum sample is 1,376,256 bytes in 21 ranges.
Fixed file offsets can overrepresent particular players and phases of play.

Keep complete non-ball frames in each range.
Split on a track boundary or any break in frame sequence or 40 ms timestamps.
Starting from the first complete frame of each run, take nonoverlapping groups of 18 frames and discard any short tail.
Use zero-based frame 5 as the last sighting and 17 as the target.
Predict from position 5 alone or project the velocity between 0 and 5 or 4 and 5.
Never use supplied velocity, team, ball labels, future positions or outcome in a prediction.
Include every valid window regardless of movement or match state and never replace an empty sample.
Average over windows within each match and weight matches equally.
Report how often the 200 ms prediction was worse, plus descriptive errors split at 2 m/s of past 200 ms motion.

The [collection methods](https://www.nature.com/articles/s41597-025-04505-y.pdf#page=2) describe prior filtering and smoothing.
Those steps could leak information from later frames even when our calculation uses only earlier coordinates.
No observation in this check establishes what a player saw, how long they remembered it, who was defending or whether the ball was in play.
The sampled matches are now for development only.

## What happened

The 200 ms estimate improved on holding in all seven matches, clearing the descriptive threshold.
It still made 68 of 661 predictions worse.
Using two positions only 40 ms apart produced lower error than the 200 ms pair in five matches.
Both forecasts use two sightings separated by different intervals.

| Match | Windows at each offset | Hold (m) | 40 ms (m) | 200 ms (m) |
| --- | --- | ---: | ---: | ---: |
| J03WMX | 33, 33, 33 | 0.713 | 0.150 | 0.147 |
| J03WN1 | 34, 33, 33 | 1.061 | 0.178 | 0.172 |
| J03WOH | 33, 0, 33 | 1.788 | 0.226 | 0.267 |
| J03WOY | 34, 33, 33 | 0.732 | 0.155 | 0.159 |
| J03WPY | 33, 33, 33 | 1.082 | 0.172 | 0.185 |
| J03WQQ | 33, 33, 32 | 0.971 | 0.187 | 0.204 |
| J03WR9 | 33, 33, 33 | 0.462 | 0.138 | 0.141 |
| Equal match weight | 661 total | 0.9727 | 0.1722 | 0.1821 |

The middle J03WOH range began in the ball track and yielded no player windows.
Across 434 windows below 2 m/s, the 40 and 200 ms errors were 0.1390 and 0.1348 m.
Across 227 faster windows they were 0.2277 and 0.2602 m.
These subgroup means weight windows equally and the grouping uses the same two observations as the 200 ms forecast.
Adjacent windows on one track are correlated.
The numbers support measuring motion in this sample and leave optimal spacing, human perception and simulation transfer unresolved.

## Reproduce the optional network check

From the repository root, use Python 3.9 or later with the standard library.
The [script](field.py) streams only the specified ranges into memory and prints an aggregate checksum over their concatenation in table order.
The run took 47.85 s elapsed and 0.54 s of CPU time including the process wrapper.

```bash
source cloud/env.sh
python3 -B research/intelligence/experiment-003/evidence/field.py
```

Expected SHA-256 is `5081f877d6553860630a11218dfba0e09c77ed3921353a88b27df13e3fe560c4`.
If the hash changes, treat the sample as a different dataset.
