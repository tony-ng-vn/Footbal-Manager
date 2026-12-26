# Did the passer track the closest defender?

The extra look gave a smaller and less consistent gain once all eleven opponents counted.
With the player's full memory, the mean absolute gap error changed from **30.58 to 29.62 cm**.
It fell on 45 strikes, rose on 46 and tied on 25.
Removing opening 78600002 reversed the gain at both initial pressing instructions.
This fails our [criterion](coverage-plan.md) for a larger test.
Keep the controller unchanged.

## What the passer could know

For each [previously scored strike](README.md), we froze the ball and aim at the request.
We projected the known players for the estimated preparation time and scored against the closest of all 11 opponents at contact.
An opponent could be entirely absent from the forecast and still determine the correct gap.

| Initial press | Seen at all three times | Visible without both earlier readings | Remembered only | Missing | Tied |
|---|---:|---:|---:|---:|---:|
| 0.64 | 50 | 5 | 10 | 1 | 0 |
| 0.86 | 38 | 4 | 8 | 0 | 0 |

For players with three sightings we compared movement over the latest 50 ms with a forecast that also used a 200 ms observation.
Visible adds other opponents in sight.
Memory also adds opponents still remembered by the passer.
Every added opponent has the same forecast in both versions.
The [native projection](https://github.com/tony-ng-vn/Footbal-Manager/blob/356cf8e22269e303346fb2deef01e34242e87a97/src/small-match/perception/sight.ts#L29-L32) limits further extrapolation by time already out of sight.

Mean absolute error is in centimetres.
Better, tied and worse compare both observations with the recent observation alone on the same request.
The three-sighting forecast here is also scored against all eleven opponents.
Short under pressure uses [the same rule](https://github.com/tony-ng-vn/Footbal-Manager/blob/bf0c97a3dd3973a97a81ff9147a65a680b9a9cfb/research/intelligence/stopping/release-time/score.ts) as the original timing pilot.

| Initial press | Group | Included | Strikes | Recent | Both | Better | Tied | Worse |
|---|---|---|---:|---:|---:|---:|---:|---:|
| 0.64 | All | Three sightings | 66 | 147.21 | 146.92 | 30 | 0 | 36 |
| 0.64 | All | Visible | 66 | 64.88 | 64.48 | 26 | 6 | 34 |
| 0.64 | All | Memory | 66 | 31.04 | 29.96 | 23 | 14 | 29 |
| 0.64 | Short under pressure | Memory | 20 | 18.82 | 17.70 | 8 | 5 | 7 |
| 0.86 | All | Three sightings | 50 | 89.77 | 89.02 | 28 | 0 | 22 |
| 0.86 | All | Visible | 50 | 52.47 | 52.20 | 25 | 4 | 21 |
| 0.86 | All | Memory | 50 | 29.98 | 29.18 | 22 | 11 | 17 |
| 0.86 | Short under pressure | Memory | 16 | 13.58 | 10.45 | 9 | 2 | 5 |

Only three openings at 0.64 and five at 0.86 had smaller average errors with the extra observation and full memory.
Excluding 78600002 increased the error by 0.25 cm at 0.64 and 0.20 cm at 0.86.
Excluding 78600006 also reversed the gain at 0.86.
Among short pressured passes the gain survived every single-opening exclusion only at 0.86.

## Why the original comparison looked stronger

The earlier study measured the closest opponent among the players with three sightings.
That opponent was also closest on the pitch in 88 of 116 cases.
The other 28 changed the answer to the question the forecast had to predict.

Using both readings, the error against all opponents was 121.96 cm with just the three-sighting group.
Including the other visible players cut it to 59.18 cm.
Including the remaining remembered players cut it to 29.62 cm.
That is a bigger difference on these plays than the extra reading alone provided.

As a follow-up check, the 18 plays with a remembered but currently unseen opponent closest accounted for 51.93% of total absolute error with both readings and full memory.
On ten of those plays that opponent was last seen at least 500 ms before the request.
Those ten accounted for 44.73% of the total.
These are related observations from just eight openings.
They identify a problem with stale information, without establishing that projecting movement for longer would improve the result.

In the report, start at press 0.64 with full memory.
On opening 78600000 at tick 77, Home 11 had last seen Away 7 a second earlier.
The closest defender at the strike was Away 7, just 1.79 m from the lane.
Memory predicted 3.92 m.
Both estimates missed by the same amount because the extra reading applied to other players.
Switch to visible opponents to see what leaving Away 7 out does.

## Reproduce

Use Bash, Git, Node 24.13.0 and Python 3.12.
Run from the repository root.
Fetch only the revisions missing locally.

```sh
git fetch --no-tags --no-write-fetch-head --refmap= origin 356cf8e22269e303346fb2deef01e34242e87a97
git fetch --no-tags --no-write-fetch-head --refmap= origin 21151ff2c5650a4a9c4a79ebe9af4867ed6825e7
bash research/intelligence/stopping/release-time/reproduce.sh --coverage
```

Open `report.html` in the printed folder.
Compare memory, visible opponents and the original three sightings without changing the strike.
The [summary](coverage.json) includes each opening, the comparison excluding that opening and the digest of the full opponent records.
The 310 request records, 116 strikes and original forecasts must still match [the earlier replay](results.json).
The [plan](coverage-plan.md) predates the comparisons with all opponents.

One low-priority CPU worker replayed 32 one-minute fixtures with adaptive coaches against one unfamiliar squad.
Both presses and side assignments reuse development openings 78600000 through 78600007.
The first opening took 5.26 s wall and 5.26 CPU seconds on macOS arm64.
The full comparison took 43.71 s wall and 39.08 CPU seconds.
A clean replay with tests and report took 51.74 s wall and 45.13 CPU seconds.
All four JSON files and the report matched byte for byte.
An initial check stopped after 1.79 CPU seconds because JSON writes negative zero as zero.
After accounting for signed zero, the separate check against the stock game took 12.32 s wall and 12.09 CPU seconds.
It matched all 38,432 frames and confirmed the 668 paired records and 554 other observed tracks on the scored strikes.
The original choices, contacts and outcomes were fixed.
This test did not train a controller or use new evaluation openings.
