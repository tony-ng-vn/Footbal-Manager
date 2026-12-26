# Why did five carries become passes?

**The best carry lost value in all five switches to passing.**
The pass that won held its score four times and lost ground once.
In the reverse switch the pass improved, yet the best carry improved more.
A receiver can see more reasons to give up the ball without seeing a better pass.

## What changed?

We repeated the [first kick comparison](../choice/README.md) after each fixture ended.
Only the observations of opponents changed.
All 90 situations remain in the record, including 40 with no new decision and one with different earlier intentions.
Both views offered at least one pass and one carry in each of the 49 matched decisions.

| Press | Action | Higher best score | Same | Lower | Matched |
|---|---|---:|---:|---:|---:|
| 0.64 | Pass | 1 | 22 | 3 | 26 |
| 0.64 | Carry | 2 | 15 | 9 | 26 |
| 0.86 | Pass | 3 | 19 | 1 | 23 |
| 0.86 | Carry | 3 | 14 | 6 | 23 |

The best passing target changed three times.
At 78700006, press 0.64, home 9 newly qualified and became home 10's best pass.
Carrying still won.
The best carry changed aim in 15 cases.
Eleven changed direction in the candidate list, nine changed requested swing speed and five changed both.

## Hold one pass fixed

For each switch we followed the target of the pass that won in one view and found the same target in the other view.
All six were already eligible.
Each had identical aim, swing, preparation estimate and pass benefit across the two views.
The best available carry can change.
Positive margins favour passing.
Scores below use the player's own units and are rounded after selection.

| Opening | Press | Player | Pass target | Pass change | Best carry change | Old margin | New margin |
|---|---:|---|---|---:|---:|---:|---:|
| 78700000 | 0.64 | Away 7 | Away 8 | 0.000 | -1.130 | -0.066 | +1.064 |
| 78700003 | 0.64 | Away 6 | Away 5 | -1.144 | -1.663 | -0.423 | +0.096 |
| 78700004 | 0.86 | Home 8 | Home 6 | 0.000 | -2.212 | -1.180 | +1.032 |
| 78700005 | 0.64 | Away 4 | Away 9 | 0.000 | -0.483 | -0.379 | +0.103 |
| 78700005 | 0.64 | Away 6 | Away 10 | 0.000 | -0.854 | -0.047 | +0.808 |
| 78700007 | 0.86 | Away 8 | Away 7 | +1.249 | +1.694 | +0.184 | -0.261 |

* In the first four rows the best carry changed direction.
  For home 8 it also shortened, with requested boot speed falling from 4.0 to 2.7 m/s.
  At 78700003, away 4 was initially the best pass.
  The row tracks away 5 in both views so a change of recipient cannot explain the difference.
* The cleanest comparison is **away 6 at 78700005**.
  At 700 ms the best carry kept the same aim and swing.
  Its route cost rose from zero to 0.854 while its preparation cost, benefit and the pass score stayed fixed.
  That alone reversed the ranking.
  In the separate live replays the first pass request came 750 ms earlier, followed by an 80.236 ms longer wait for the strike.
  The private comparison cannot tell us what caused that timing difference.
* In the reverse switch, away 8 kept the best carry direction and went from a short touch to a longer one, requesting 4.0 instead of 2.7 m/s.
  Route cost fell for both actions.

## What the scores mean

The [ordinary chooser](https://github.com/tony-ng-vn/Footbal-Manager/blob/356cf8e22269e303346fb2deef01e34242e87a97/src/small-match/player.ts#L116-L194) subtracts two costs from the benefit.

* Preparation costs two units per estimated second before striking.
  This estimate can differ from [physical release time](../../release-time/README.md).
* Route cost is five times the [estimated danger along the path](https://github.com/tony-ng-vn/Footbal-Manager/blob/356cf8e22269e303346fb2deef01e34242e87a97/src/small-match/perception/reach.ts#L48-L63).
  The player projects remembered opponents to the estimated release time and considers who can reach the path.
  A higher cost expresses concern about that route.

Pressure reduces carry benefit.
The [squad's pass calculation](https://github.com/tony-ng-vn/Footbal-Manager/blob/356cf8e22269e303346fb2deef01e34242e87a97/src/eleven/decisions.ts#L401-L420) replaces the generic pass benefit.
It considers progress, travel time, distance, the age of the receiver sighting and room beyond reception.
Adding a separate pressure bonus would misrepresent this scorer.

This is an explanation of known choices against one unfamiliar squad on eight development openings.
It cannot isolate one defender or establish a gain in pass timing.
The newer defensive line estimate in cf35382 is outside this study.
Keep the controller unchanged.

## Reproduce and inspect

First generate the original [pilot trace](../README.md).
Use the fetch below only if the diagnostic commit is missing, then replace PATH/TO with the pilot folder.

```sh
git fetch --no-tags --no-write-fetch-head --refmap= origin 01448a57e7ed118082b22ce4f6356c5481dd98f4
bash research/intelligence/stopping/receiving-glance/reproduce.sh --scores PATH/TO/openings.jsonl
```

Open `report.html` and select any pass target in a matched situation.
Compare the two score tables before inspecting the actual strikes.
Read `bids.json` for all 1,641 scored candidates across 100 rankings, including the earlier split.
Of these, the 98 matched rankings contain 725 passes, 588 carries and 294 shots.
The [saved summary](results.json) includes all 16 opening and press groups and the six fixed-target comparisons.

The [recorder](https://github.com/tony-ng-vn/Footbal-Manager/blob/bf0c97a3dd3973a97a81ff9147a65a680b9a9cfb/research/intelligence/stopping/receiving-glance/values/record.awk) adds two lines in a temporary copy of the archived chooser.
We verify the first maximum, all candidates in order, their benefits and both winners against the untouched chooser.
The [diagnostic protocol](protocol.md) keeps all comparisons on the same 32 reference paths from 78700000 through 78700007.
The original observations and decisions matched byte for byte.
The SHA-256 of `bids.json` is `4218d9bdf1366846f0bb5b0f46851a304e8b01b87b3f4113f2cc0c50d085177e`.

One low-priority CPU worker on macOS arm64 with Node 24.13.0 took 63.95 s (63.42 CPU seconds).
The clean command took 67.97 s (65.49 CPU seconds).
The integrated command with the score viewer took 69.35 s (67.38 CPU seconds).
All three produced the same six data files.
