# How long does it take to get a pass away?

The passer's preparation estimate was closer than a fixed 250 ms when timed from the original choice.
At the swing request, the fixed 250 ms was closer than a fresh estimate.
Both results held under both initial pressing instructions in this eight-opening development pilot.
Keep the controller unchanged.

## From choice to strike

The [player](https://github.com/tony-ng-vn/Footbal-Manager/blob/356cf8e22269e303346fb2deef01e34242e87a97/src/small-match/player.ts#L107-L114) allows overlap between reaching the plant and turning to build boot speed.
The pass can still take longer while the player approaches the moving ball, adjusts their stance or loses support.
The ball can also leave on a partial swing.
The estimate therefore cannot guarantee the earliest possible contact time.

The [protocol](protocol.md) compares two clocks on the same plays.
All times below are means in milliseconds.
Short means an aim within 13 m of the observed ball.
Pressure uses the existing [release features](../../../small-match/release/policy.ts) for a nearby, recently seen rival.
We classify each request when the player asks for a swing.

| Initial press | Request group | Clean from choice | To request | Request to plant | Request to strike | Predicted total | Observed total |
|---|---|---:|---:|---:|---:|---:|---:|
| 0.64 | All | 62 | 399.2 | 1.1 | 305.5 | 369.2 | 704.7 |
| 0.86 | All | 44 | 410.2 | 1.7 | 280.2 | 379.0 | 690.5 |
| 0.64 | Short under pressure | 19 | 444.7 | 0.0 | 306.9 | 381.5 | 751.6 |
| 0.86 | Short under pressure | 15 | 413.3 | 1.1 | 292.0 | 389.8 | 705.3 |

The wait for the plant is part of the wait for the strike.
We measure it to the start of the first aligned step with support while the request is held.
This need not be the first time the foot touched the ground or the start of uninterrupted acceleration.

| Initial press | Group | At choice, estimated / fixed error | Clean from request | At request, estimated / fixed error |
|---|---|---:|---:|---:|
| 0.64 | All | 336.8 / 458.6 | 66 | 107.6 / 89.0 |
| 0.86 | All | 331.8 / 455.0 | 50 | 102.0 / 79.4 |
| 0.64 | Short under pressure | 370.1 / 514.2 | 20 | 111.6 / 89.2 |
| 0.86 | Short under pressure | 344.5 / 479.2 | 16 | 124.2 / 88.4 |

Errors are mean absolute errors on the same strikes within each clock.
The choice clock excludes ten more strikes because of interruptions on the approach.
On 100 of 106 clean choices the ball left later than predicted.
All six earlier releases had a slower boot than requested.
So did 13 later releases.
These counts cannot establish the reason for the delay.

## What happened to the misses?

Of 785 open-play choices through second 57, 422 had no swing request within a second.
Of the 363 first requests in time relative to their choice, 70 failed eligibility, including two after the match cutoff.
The request sample includes the remaining 293 starts and 17 repeat starts.
Distance and pressure can change during the approach.
The [pilot record](results/pilot.json) separates choice and request counts, signed errors, partial swings and timing by group.

| Initial press | Request group | Requests | With pass | Misses | Misses with plant | Miss approach (ms) | Miss wait for plant (ms) |
|---|---|---:|---:|---:|---:|---:|---:|
| 0.64 | All | 159 | 75 | 84 | 82 | 186.9 | 8.0 |
| 0.86 | All | 151 | 59 | 92 | 89 | 223.9 | 9.6 |
| 0.64 | Short | 98 | 49 | 49 | 48 | 164.3 | 9.0 |
| 0.86 | Short | 84 | 30 | 54 | 51 | 213.9 | 11.1 |
| 0.64 | Pressured | 110 | 41 | 69 | 67 | 176.1 | 9.1 |
| 0.86 | Pressured | 133 | 43 | 90 | 87 | 220.6 | 9.8 |
| 0.64 | Short under pressure | 63 | 25 | 38 | 37 | 136.8 | 10.8 |
| 0.86 | Short under pressure | 73 | 20 | 53 | 50 | 215.1 | 11.3 |

Groups overlap.
Plant delays include only observed plants.
A miss means no qualifying pass strike within one second.
There were 81 timeouts, 47 other players taking control, 44 other players striking first and four different kicks by the passer.
A passive touch alone does not end this window.
We assign no release time to a miss.

The 134 windows with a pass covered 128 distinct strikes, including 42 distinct strikes in 45 short pressured windows.
In 11 of these windows the original request ended before a later strike.
That strike's boot speed can come from a different choice.
No clean comparison counted a strike twice.
Both clocks covered at least seven of eight openings per group and press, above the six-opening minimum.
Each opening contributes four fixtures against the same unfamiliar squad.
One pair followed identical trajectories across press settings.
The 32 fixtures are related and provide no estimate of a change in pass completion.
The [earlier sighting study](../motion-window/README.md) used an earlier engine and a fixed horizon from the request.
The [strike comparison](clearance/README.md) scores the same movement estimates at the actual contact time on this pilot's 116 uninterrupted requests.

## Reproduce the pilot

The replay script extracts the original probes and tests from the Git revisions for each stage.
Run `bash research/intelligence/stopping/release-time/reproduce.sh --test` to check all stages without running the matches.
To inspect the last checkout copies separately, run this from the root of a full clone.

```sh
snapshot=$(mktemp -d)
git archive bf0c97a3dd3973a97a81ff9147a65a680b9a9cfb -- research/intelligence/stopping/release-time | tar -xf - -C "$snapshot"
echo "$snapshot/research/intelligence/stopping/release-time"
```

Use Bash, Git, Node 24.13.0 and Python 3.12 from the repository root.
Fetch missing source commits without changing the checked-out branch.
The source archives use the engine before the receiving glance and the corrected observer.

```sh
git fetch --no-tags --no-write-fetch-head --refmap= origin 356cf8e22269e303346fb2deef01e34242e87a97
git fetch --no-tags --no-write-fetch-head --refmap= origin 4eeb573832402a9cfa46106d6fe82f7f53062977
bash research/intelligence/stopping/release-time/reproduce.sh
```

Open `report.html` in the printed output folder to inspect any request.
The script checks the private probe copies, runs the observer tests, replays the original adaptive coaches' instructions and compares the summary against the published record.
All 38,432 frames, player observations, intentions and event batches matched.
All 890 powered strikes across both teams matched the solver's spent swings.
The observer reads decisions after they are made.
The recomputed estimate never enters gameplay.

Seeds 78600000 through 78600007 used one low-priority CPU worker on macOS arm64.
Collection took 26.69 s (26.84 CPU seconds).
A fresh replay with tests and report took 28.25 s (28.33 CPU seconds).
The trace, summary and report matched byte for byte.
The trace SHA-256 is `896c625fb2ec14597394131be40988b498a8a9fc93c512437e34613aff7bffd6`.
No training, validation, confirmation starts or reserved integration matches were used.
