# Review before confirmation

The [frozen method](results/frozen.json) reproduced the same 1,472 decisions across 32 development openings using batches of 16 and 9.
Using a single V8 thread changed the cost but preserved the decisions and scores.
The final development check took 38.17 s and 38.10 child CPU seconds.

The [validation](results/validation.json) covered 64 new openings and 256 minutes in 36.52 s with 36.40 child CPU seconds.
Both opponents met the [coverage requirement](protocol.md).
The runner must reproduce this result before reserving any more openings.

| Opponent | Decisions | Old rival present | Different inputs | Changed start | Changed direct outcome |
|---|---:|---:|---:|---:|---:|
| Higher | 1,570 | 777 | 276 | 6 | 0 |
| Deeper | 1,424 | 690 | 200 | 2 | 0 |

The difference in receptions remains unresolved.
The choices are infrequent, so the final study could also be inconclusive.
The planned comparisons, model and thresholds remain unchanged.

## Extra descriptive check

On the two pilot decisions with different start requests, the boot changed for two frames, but both requests led to the same strike time.
This suggests the leg can finish preparing before the player reaches the ball.
For every confirmation decision where Remember and Current differ, check the actual first pass strike under the same one-second rule.
Count both, only Remember, only Current and neither.
For paired strikes compare the original times, before rounding to milliseconds, and the ball speed at the strike.
Compare the recorded ball positions at 20 Hz over the three seconds.
Inspect the first rescue and loss for each screen where available, or the first different request when neither occurs.
This diagnostic was added after validation and before confirmation.
It has no role in selection, coverage or the test for a gain.
