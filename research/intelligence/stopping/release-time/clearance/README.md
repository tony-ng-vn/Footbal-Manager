# Forecasting the gap when the ball leaves the boot

The extra reading helped predict the gap on these plays.
The passer saw the same opponents at the request, 50 ms earlier and 200 ms earlier.
Adding the 200 ms reading reduced mean absolute error from **18.87 to 14.90 cm** across 116 pass strikes.
Using the older interval alone raised the error to 23.16 cm.

The [protocol](protocol.md) required improvement under both pressing instructions and at least six contributing openings per instruction.
All eight contributed, with lower mean error on seven at each press.
The [follow-up against all opponents](coverage.md) found that the smaller gain with full memory depended on a single opening.
That result failed the follow-up criterion for testing more squads.
It gives no reason to change when players pass.
We measured the same movement and strike in every comparison.

## Where it helped

We measured how close the nearest tracked opponent came to the original pass segment at the recorded strike.
The segment runs from the ball position seen at the request to the passer's aim.
An opponent outside the tracked set could have been closer.
These are absolute errors in centimetres using the preparation estimate recalculated at the request.
Better and worse count the change from the recent reading to both readings.

| Initial press | Group | Strikes | Recent | Both | Better | Worse |
|---|---|---:|---:|---:|---:|---:|
| 0.64 | All | 66 | 19.17 | 15.31 | 35 | 31 |
| 0.86 | All | 50 | 18.47 | 14.37 | 33 | 17 |
| 0.64 | Under pressure | 36 | 22.73 | 19.89 | 22 | 14 |
| 0.86 | Under pressure | 35 | 10.57 | 9.62 | 21 | 14 |
| 0.64 | Short under pressure | 20 | 18.15 | 17.27 | 11 | 9 |
| 0.86 | Short under pressure | 16 | 13.96 | 10.65 | 11 | 5 |
| 0.64 | Within 4 m of lane | 54 | 17.22 | 14.92 | 25 | 29 |
| 0.86 | Within 4 m of lane | 38 | 13.76 | 11.68 | 23 | 15 |
| 0.64 | Uninterrupted from choice | 62 | 19.66 | 15.61 | 33 | 29 |
| 0.86 | Uninterrupted from choice | 44 | 17.14 | 14.29 | 27 | 17 |

Groups overlap and there were no ties.
Short means at most 13 m to the aim.
[Pressure](https://github.com/tony-ng-vn/Footbal-Manager/blob/bf0c97a3dd3973a97a81ff9147a65a680b9a9cfb/research/intelligence/stopping/release-time/score.ts) and the distance of the nearest tracked opponent to the lane are measured at the request.
Of [310 requests](../README.md), 176 had no qualifying pass within one second.
Another 18 did not meet the uninterrupted first-request rule.
All remaining 116 had comparable sightings and distinct strikes.

As a sensitivity check, the overall gain at each press survived removing any one opening.
The small benefit on short passes under pressure at 0.64 depended on opening 78600002.
Without it, the extra reading increased mean error by 1.35 cm in that group.
Only three of eight openings improved there, compared with six of eight at 0.86.
The two pressing instructions use the same openings.
One scored play was identical across both presses.

## The preparation estimate matters

The player estimated 209 ms on average at the request.
The ball actually left after 292 ms on average.
Projecting 250 ms on every play gave errors of 20.38 cm with the recent look and 14.94 cm with both.
These predictions are still scored at the actual strike, unlike the [fixed-horizon study](../../motion-window/README.md).
Giving the calculation the real time until contact in hindsight gave 18.60 and 10.79 cm.

In the offline report, select 0.86 and **Largest setback** with estimated preparation.
On opening 78600007, Away 3 asked to pass at tick 542.
The estimate was 255 ms but the foot hit the ball after only 71 ms.
Both readings together missed by 29.95 cm, against 1.74 cm with the recent look alone.
Switch to **Time to strike** to see the two-reading error fall to 0.37 cm.
The player's decision had no access to that future time.

## Reproduce

Use Bash, Git, Node 24.13.0 and Python 3.12 from the repository root.
Fetch the exact source commits if missing.
The comparison uses the [archived game](https://github.com/tony-ng-vn/Footbal-Manager/commit/356cf8e22269e303346fb2deef01e34242e87a97) and [observer](https://github.com/tony-ng-vn/Footbal-Manager/commit/ccdc482b2e0a7a8dc4aa560801f54ea8da220e8c).

```sh
git fetch --no-tags --no-write-fetch-head --refmap= origin 356cf8e22269e303346fb2deef01e34242e87a97
git fetch --no-tags --no-write-fetch-head --refmap= origin ccdc482b2e0a7a8dc4aa560801f54ea8da220e8c
bash research/intelligence/stopping/release-time/reproduce.sh --clearance
```

Open `report.html` in the printed folder.
The [summary](results.json) includes each opening, subset, clock and error comparison.
The script checks the original timing records and the full summary including the digest of `lanes.json`.
The original command without arguments still reproduces the timing pilot.

One low-priority CPU worker on macOS arm64 replayed development openings 78600000 through 78600007.
There were 32 one-minute fixtures with adaptive coaches, two side assignments and one unfamiliar squad.
The first opening took 5.36 s wall and 5.37 CPU seconds.
The full run took 34.26 s wall and 33.82 CPU seconds.
An independent command run with tests and report took 34.78 s wall and 34.96 CPU seconds.
Both full outputs matched, including the final report regenerated from each dataset.
The first 45 requests also matched the single-opening run.
No training, new evaluation seeds, controller selection or gameplay changes.
