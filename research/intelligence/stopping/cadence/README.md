# Does seeing the defender sooner help?

**Extra sightings added no receptions when starts stayed 100 ms apart.**
Making starts available every 50 ms raised the best possible reception count in all three groups.
Even a planner committing to one start from the opening gained 82 receptions against original responses, 70 against intermediate responses and 73 against odd responses.
Test a wider choice of start times with an opening-only controller before changing how often the player looks.

## What changed

We replayed the same 800 [development openings](../../../experiments/protocol.md#does-a-single-delay-help-and-hurt-on-the-same-opening) against 17 possible defender responses.
Every condition allowed an immediate start.
The [hindsight planner](../ceiling.ts) knows the outcomes but must act identically on responses with the same visible history.
It optimizes each opening and group separately.
These counts bound what a perfect planner could achieve in this drill.
They cannot establish a trained player's performance on new plays.

Both intervals are 100 ms in the baseline.
Each change shortens the named interval to 50 ms.
The clean rows optimize receptions without a defender touch independently.

| Goal | Responses | Plays | Immediate | Baseline | More sightings | More starts | Both |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Received | Original five | 4,000 | 2,896 | 3,020 | 3,020 | 3,104 | 3,131 |
| Received | Intermediate four | 3,200 | 2,409 | 2,522 | 2,522 | 2,593 | 2,595 |
| Received | Odd eight | 6,400 | 4,779 | 4,968 | 4,968 | 5,049 | 5,049 |
| Clean | Original five | 4,000 | 2,556 | 2,646 | 2,646 | 2,648 | 2,651 |
| Clean | Intermediate four | 3,200 | 2,101 | 2,165 | 2,165 | 2,169 | 2,169 |
| Clean | Odd eight | 6,400 | 4,184 | 4,306 | 4,306 | 4,311 | 4,311 |

Extra start times alone added 84 receptions on 79 openings, 71 on 70 and 81 on 67.
With these starts available, extra sightings added another 27 on 27 openings, two on two and none in the odd group.
With both changes the reception plans rescued 261, 200 and 325 immediate misses but lost 26, 14 and 55 immediate successes.
Ties preserve the most immediate successes.
The [full counts](summary.json) include each comparison and the upper limit if the response were known in advance.
The groups share openings and cannot be pooled as independent evidence.

## Why a sighting can come too late

In all 35,200 within-group response pairs, the first visible difference appeared one 50 ms tick after the shorter run ended.
For the odd group this always fell on an existing 100 ms sighting.
In each other group, extra sightings distinguished responses earlier on all 800 openings, but only an extra start time could exploit that difference before the next ordinary sighting.

On opening 110012 an immediate defender reaction required a start at 50 ms.
A 200 ms run required starting at 150 ms.
The 50 ms sighting separated the first reaction from the others.
Starting then for that reaction and at 150 ms for the rest succeeded against all five original responses.
With only the original sightings, even the finer start grid allowed at most four.

## Reproduce the offline comparison

From the repository root with Node 24.13.0, run the [planned comparison](protocol.md).

```sh
lab=research/intelligence/stopping/cadence
nice -n 12 node --test --test-isolation=none "$lab/cadence.test.ts"
nice -n 12 node "$lab/sweep.ts"
cmp "$lab/summary.json" artifacts/stopping/cadence/summary.json
```

One low-priority process on an Apple M4 Pro took 31.55 seconds with 266 MiB peak resident memory.
This single measurement includes scoring and writing the local traces.
The sweep called the simulator's branch comparison 13,600 times and recorded 285,600 distinct start trials, all with kicks.
Each response used one physical sweep for both measures and all four schedules.
Only the offline comparison permits 50 ms starts.
No training, final evaluation or gameplay changes were involved.
