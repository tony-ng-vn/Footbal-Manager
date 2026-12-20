# Sparse attention in Experiment 002

Looking every 200 ms instead of every 100 ms saved about one in five observations.
The [preservation test](protocol.md) failed.
The change reversed five receptions on familiar responses and three on unfamiliar responses.
Every reversal involved a defender touch on the successful pass.
No clean reception changed.

## Paired results

The [frozen forecast](../../../src/pass-forecast.ts) still had eleven legal start times.
On blind slots the sparse reader kept its intended start.
The stale control updated its intention from a repeated sighting.
Both kept the same 100 ms clock as the full reader.

| Receptions out of 4,000 | Familiar | Unfamiliar |
| --- | ---: | ---: |
| Start immediately | 2,824 | 2,879 |
| Wait 100 ms | 2,511 | 2,546 |
| Keep the opening plan | 2,877 | 2,864 |
| Full reader | 2,877 | 2,859 |
| Sparse reader | 2,876 | 2,862 |
| Stale control | 2,876 | 2,859 |

The groups share the same openings and should be interpreted separately.
These development openings also overlap the [earlier sighting study](../stopping/protocol.md#a-look-before-the-decision).
Do not count the studies as independent samples.
The table below compares sparse with full.
The intervals are approximate paired 95% intervals in percentage points.
Very few outcomes changed, so these intervals cannot establish equivalence.

| Response | Changed starts | Rescued | Lost | Net change and interval | Full to sparse looks |
| --- | ---: | ---: | ---: | --- | --- |
| Familiar | 82 | 2 | 3 | -0.025 [-0.135, +0.085] | 5,401 to 4,369 (-19.1%) |
| Unfamiliar | 34 | 3 | 0 | +0.075 [-0.010, +0.160] | 5,378 to 4,376 (-18.6%) |

The opening plan called for an immediate start on 3,139 of 4,000 openings.
Those decisions each used one sighting under either schedule.
On the remaining 861, observation counts fell by 45.6% and 44.8% respectively.
Those are counts of actual inputs to the timing decision, with no claim about CPU savings.
The simulator still produced every observation and the reader advanced on every slot.

## Why the same revision helped and hurt

On familiar seeds 251698 and 252227 the opening plan was to start at 100 ms.
At 100 ms unchanged defender speed moved the full reader's forecast weight away from an immediate defender reaction.
Both the full and stale readers moved the start to 200 ms.
The sparse reader kept 100 ms.
On 251698 the earlier pass deflected off #3 and reached #7, while #3 controlled the later pass.
On 252227 the earlier pass went to #3 and the later one deflected to #7.

Keep the current game controller.
The frozen speed evidence was calibrated at 100 ms, so sparse readings can miss reversals.
The unfamiliar deficit was already present on the opening plan.
A more informative next test would change the motion available before commitment, keeping physical control and clean reception separate.

Run from the repository root with Node 24 or newer.
The [results](results.json) include each baseline, the delayed subset and hashes of all ordered outcomes.
On Node 26.15.0 the first run took 5.3 s on an Apple M4 Pro in one process.

```sh
node --test research/intelligence/perception/attention.test.ts
node research/intelligence/perception/study.ts | cmp - research/intelligence/perception/results.json
```
