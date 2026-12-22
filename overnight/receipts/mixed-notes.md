# Two sightings of the same pass

Home 7 saw a ball moving at 8.52 m/s, then at 14.49 m/s 50 ms later.
The pass left the boot at 14.93 m/s.
The ball was slowing.
The player estimated velocity by comparing the latest two visible positions.
His first estimate covered 21.22 ms when the ball was still and 28.78 ms when it was travelling.
He asked to race 8.02 m back toward the passer, then to wait 1.55 m behind his current position.
See [the original action at 43.62122 s](<../The pass to 7.html>), [the identical-input comparisons](../runline/clips/83167-home-7.json) and [the velocity calculation]($REPO/src/small-match/perception/sight.ts:8).

A worse estimate still worked in the [pass to Away 8](../runline/clips/9886000-27.json).
The strike was 49.30 ms into the 50 ms interval.
He read just 0.093 m/s on a 6.94 m/s pass and kept running to support.
His second reading was 6.79 m/s.
He eventually met the pass moving at 2.60 m/s, having gained 5.51 m, then passed it on.
Those numbers are from the original simulation, independent of the attempted waiting correction.
This example was chosen to challenge the interpretation, outside the count below.

## Same definition across three match configurations

For each fresh first receipt, compare the first two velocity estimates after the pass to the horizontal velocity directly after the strike.
Measure the length of the error vector in m/s.
The last column counts the late kicks in the last quarter of the interval that generated any receive request by this player on the very next decision tick.

| Setup | Eligible / recorded | First error median | Second error median | Closer on second | Late immediate requests |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original | 227 / 230 | 5.09 | 0.40 | 218 | 0 / 47 |
| Ends reversed | 237 / 244 | 5.01 | 0.38 | 229 | 0 / 63 |
| Plans exchanged | 204 / 209 | 4.68 | 0.39 | 189 | 0 / 43 |

Three, seven and three passes respectively lacked the sequence of consecutive fresh sightings.
Two more in the exchanged setup had another touch in the same interval before the pass.
The same six seeds recur, so keep the rows separate.
All are from the first five minutes per match.
This sample requires a later touch by an unambiguous teammate and cannot establish a turnover rate.
Of the 227 original, 213 were the named player.

The first error was 1.30 m/s for an early strike, 5.48 for the middle half, and 11.03 for a late strike, using medians across 61, 119 and 47 passes.
On all 47 late strikes the player first continued to support or cover.
In the early group 58 of 61 initially asked to receive the ball.
The first error is therefore largest in a group where the player made no immediate race request.
The claim that the biggest measurement errors always cause the biggest retreats fails.

A weighted average of the velocities immediately before and after impact, weighted by each part of the sampling interval, came within 0.50 m/s of the recorded first reading on 225 of 227 original launches.
The median discrepancy was only 0.053 m/s.
Using the exact segment displacements reduced it below 0.000001 m/s as required by the identity.
A typical change between the second and third readings with no other impact was 0.36 m/s on the 225 visible triplets.
The remaining second error against launch speed includes genuine ball deceleration.

## What this supports

A fresh sighting can still contain a mixed speed estimate.
The first race and the repeated waiting requests are separate decisions.
Changing one does not fix the other.
Do not reveal impact time, the intended pass or true velocity to the player.
Use a matched replay to test whether a decision robust to the first ambiguous reading helps while preserving a real interception opportunity.

## Checks

[Plan](mixed-plan.md), [full tables and digests](mixed.json), [recording hook](mixed-read.mjs), [paired measurement](mixed.py), [independent reconstruction](mixed-check.mjs).
A run of the original match with the hook copied ball velocities at impact.
The entire recorded event prefix matched the original digest on all 18 runs.
All 681 consecutive visible position pairs in the original six matched the sensor calculation.
All 542 of those with an existing receive decision matched the older private readings exactly.
The check using older saved positions independently recovered group counts, errors and target medians.

To recheck the saved evidence from this folder, run the following under the local job limit.

```sh
python3 -B mixed.py --check
node --single-threaded mixed-check.mjs
```

To repeat from scratch, copy the read script, run-cues archives and run-sim receipts into a separate empty folder.
From the reviewed checkout run Node 24 on the path to mixed-read.mjs followed by base, flip or swap and the seed numbers 83167 and 2201 through 2205.
The script refuses to overwrite an earlier copy, and will reject any changed event stream.
