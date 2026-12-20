# Can an earlier sighting help a passer read the lane?

**Two sightings plus the current position improved the forecast under both pressing instructions.**
The proposed start changed for 142 of 20,779 pass requests (0.68%).
The matches continued under their original controls, so we cannot tell whether any of these changes would help a teammate receive the ball.
Keep the current controller.

## What did the passer predict?

The passer saw the same defender now, 50 ms ago and 200 ms ago.
Short uses the most recent 50 ms of movement.
Long replaces it with the 200 ms average.
Combined keeps the recent estimate and uses the earlier observation to estimate acceleration.
Still holds the defender in place.

For each request we kept the line segment from the observed ball to the proposed aim fixed.
We measured the nearest of the paired rivals to that segment 250 ms later.
That defender could have moved out of sight.
Only scoring had access to the later positions.
The estimates use the passer's existing private observations, with no change to gaze or attention.

| Initial press | Requests | Scored | Short | Long | Combined | Still |
|---|---:|---:|---:|---:|---:|---:|
| 0.64 | 10,330 | 10,312 | 12.07 cm | 16.44 cm | 9.93 cm | 26.41 cm |
| 0.86 | 10,449 | 10,425 | 12.07 cm | 16.24 cm | 10.33 cm | 26.50 cm |

These are mean absolute errors in the predicted gap.
Without a paired rival, 39 requests contributed only to the timing comparison.
Three further forecasts ended at a stoppage.
Both pressing instructions contributed scored forecasts in all 512 openings.
Each opening kept the two side assignments and both pressing instructions together.

| Press | Change in error from Short | 98.75% interval | 98.75% bootstrap | Changed starts | Openings with a change |
|---|---|---:|---:|---:|---:|
| 0.64 | Combined, -2.14 cm | -2.44 to -1.84 | -2.45 to -1.83 | 79 | 73 |
| 0.86 | Combined, -1.73 cm | -2.05 to -1.41 | -2.06 to -1.41 | 63 | 61 |
| 0.64 | Long, +4.37 cm | +4.21 to +4.52 | +4.21 to +4.52 | 35 | 33 |
| 0.86 | Long, +4.17 cm | +4.01 to +4.34 | +4.01 to +4.34 | 43 | 42 |

The intervals are in centimetres.
Both the opening-level calculation and 4,000 resamples of whole openings meet the [predeclared decision rule](forecast.md#measure-before-deciding).
The [full results](results/summary.json) include the 4 m cap and cases where a paired rival was already within 4 m.
In those closer cases the Combined advantage was smaller, at 1.14 and 0.75 cm.

## What can still go wrong?

In development opening 78501000 at 22.45 seconds, the nearest paired rival ended up 82.2 cm from the lane.
Short predicted 101.0 cm and Combined predicted 84.7 cm.
At 30.85 seconds the same player overestimated how quickly the lane would close.
The gap was 48.9 cm, against 32.8 cm with Short and 26.1 cm with Combined.
All four estimates suggested starting immediately in both examples.
The interactive report shows the first improvement and first setback within 4 m for each pressing instruction.

These are two initial settings of one unfamiliar opposing squad, with adaptive coaches and the same physical constraints.
The [go and delay scores](../last-seen/sight.ts) were fitted for 3v3.
Here 20,698 of 20,779 requests tracked more than three rivals.
A more accurate forecast can leave the ranking of starting and waiting unchanged.
Even a different swing request can [produce an identical strike](../last-seen/README.md#what-reached-the-ball).
The next question is when the boot actually makes contact relative to the player's own forecast.

## Reproduce

Use Node 24.13.0, Python 3.12, Git and Bash from the repository root.
The engine in this study predates later changes to pass preparation.
If either commit is missing, fetch it without switching branches.

```sh
git fetch --no-tags --no-write-fetch-head --refmap= origin 8667a19e28fb907eed5966f78d9a73d415ee8819
git fetch --no-tags --no-write-fetch-head --refmap= origin cf6742761e6e89079afed4e284eaadd7efcfd8ad
```

For the interactive report, read the published scores and run just the development examples.

```sh
bash research/intelligence/stopping/motion-window/reproduce.sh --report
```

For the full check, replay validation and confirmation without any cached matches, new reservations or training.
The script compares the result byte for byte and prints the path to the standalone HTML file.

```sh
bash research/intelligence/stopping/motion-window/reproduce.sh
```

| Step | Inclusive seeds | Elapsed | Child CPU |
|---|---|---:|---:|
| [Pilot](pilot.md) | 78500000-78500007 | 21.24 s | 21.24 s total |
| [Development](results/frozen.json), two batch sizes | 78501000-78501031 | 174.26 s | 171.36 s |
| [Validation](validation.md) | 78510000-78510063 | 90.50 s | 84.76 s |
| Validation replay and confirmation | 78520000-78520511 plus validation | 789.33 s | 741.69 s |
| Uncached replay of both phases | Same as above | 727.44 s | 694.21 s |

All runs used one low-priority CPU worker on macOS arm64.
For the pilot, total CPU includes the wrapper (20.94 s user and 0.30 s system).
Batch sizes 16 and 9 gave identical development results.
The observed matches also matched every frame, event and coaching change with the observer removed.
Evaluation used one exclusive reservation and peaked at 360 MiB in the worker.
Checking all 32 recorded blocks with the simulator disabled reproduced the same result in 0.76 s (0.72 CPU seconds).
That check reads a local cache and skips validation.

The clean run reproduced the [full result](results/summary.json) byte for byte.
It took 729.34 seconds including tests and report generation.
The score file's SHA-256 was `a33118c8ad7342dde3f425b2a9b98f1d69d91c2d71cf2d2fadaa9a6cf6483eb1`.
After correcting a report heading, the quick command reproduced the same example data in 1.63 seconds.
Both archives have identical scoring code and [method digest](results/frozen.json).
