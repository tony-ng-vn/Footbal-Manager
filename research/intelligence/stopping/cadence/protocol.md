# Can a faster look help before a pass?

The [earlier sighting study](../results/early-transfer/README.md) required waiting 200 ms.
Here every condition permits an immediate start.
The primary comparison is the change in the maximum number of controlled receptions when sightings move from 100 to 50 ms and starts stay 100 ms apart.
Also halve the interval between legal starts, first alone and then with faster sightings.

## One physical sweep

Use all 800 exposed selection openings from 110000 through 110799.
On each, vary only the number of 50 ms ticks for which the defender continues the prior run.
Evaluate each group separately with equal weight per response.

| Group | Run ticks |
| --- | --- |
| Original | 0, 4, 8, 12, 16 |
| Intermediate | 2, 6, 10, 14 |
| Odd | 1, 3, 5, 7, 9, 11, 13, 15 |

For each opening and response use one [physical comparison](../../../../src/possession.ts) with starts at ticks 0 through 20.
Keep the six-second deadline and every outcome, including failed kicks.
Reuse these 285,600 starts across all four conditions and both measures.
Run once with Node 24.13.0 on one low-priority CPU worker with a 30-minute limit.
Record actual starts, elapsed time and peak resident memory.

## What the bound permits

Use the [existing hindsight bound](../ceiling.ts) independently on each opening and group.
Responses with identical histories of the six visible pass features must make the same decision.
At a legal start, include precisely the sightings since the previous decision, including any current sighting.
When no new sighting is due, waiting gives no new evidence.
Count openings where faster sightings can separate any pair of responses at an earlier legal decision.

Score number 7 controlling number 8's first pass, then optimize clean receptions separately using the [same criteria](../../../../src/timing-traces.ts).
Compare with starting now, the best single start for the opening and knowing the hidden response.
Among tied maxima retain as many immediate successes as possible before counting rescues and losses.
Report differences from the original schedule, the marginal sighting gain with finer starts and how many openings improve.

A positive difference identifies an opportunity for a perfect planner on these openings.
If faster sightings give no gain at fixed action times, prioritize testing a wider choice of actions before changing perception.
These linked development cases cannot establish a learned policy's benefit or transfer.
The 50 ms choices are offline only.
Do not fit a model, use final starts or change gameplay.
