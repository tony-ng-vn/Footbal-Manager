# Experiment 002 · When should #8 start the pass?

On 8,000 new starts the [forecast controller](../../../src/pass-forecast.ts) completed **5,830** passes. Beginning immediately completed **5,707**. The controller rescued 234 of 624 recoverable mistakes and lost 111 previously successful passes. The net gain was **1.54 percentage points** (approximate paired 95% interval +1.08 to +1.99). This is one two-against-one drill with one teammate and one kind of pass.

| Fresh starts | Immediate | Forecast | Rescued | Lost |
|---|---:|---:|---:|---:|
| [Main comparison](results/confirmation/primary.json) | 5,707 / 8,000 | 5,830 | 234 | 111 |
| [Longer passes](results/confirmation/long.json) | 1,461 / 2,000 | 1,481 | 44 | 24 |
| [Unfamiliar reaction times](results/confirmation/intermediate.json) | 1,493 / 2,000 | 1,475 | 37 | 55 |
| [800 openings × five responses](results/confirmation/matched.json) | 2,873 / 4,000 | 2,912 | 102 | 63 |

The first plan alone scored 5,825. Looking again changed 203 start times, rescuing eight passes and costing three compared with sticking to that plan. These data do not establish an advantage for extra sightings. The result against unfamiliar reaction times is a warning about transfer.

[Protocol, decisions and splits](protocol.md) · [Anticipation](anticipation.md) · [Original training audit](results/audit.json) · [Locked model](results/policy.json)

## Why more looks helped so little

We replayed the same 800 new openings against five different defender responses each. Even with the outcome table in hand, choosing a single start per opening can reach 3,004 of 4,000 receptions. Perfect use of each new visible change raises that ceiling by just **14** to 3,018. Knowing the hidden response in advance would allow 3,162. For clean passes the first two ceilings tie at 2,612. These are [hindsight bounds](ceiling.ts) for this drill. They measure the value of new information for a perfect planner. A learned planner can still improve on its own imperfect first decision.

## Does broader practice help?

We froze another model trained on nine possible response times and tested both on the same 6,000 new openings per row. The three rows share openings. Compare within each row.

| Defender timing | Go now | Five responses | Nine responses | Nine minus five, paired 95% interval in percentage points |
|---|---:|---:|---:|---:|
| [Original five](results/transfer/original.json) | 4,314 | 4,385 | 4,364 | −0.35 [−0.78, +0.08] |
| [Four added](results/transfer/added.json) | 4,373 | 4,333 | 4,432 | +1.65 [+1.19, +2.11] |
| [Eight unseen by either](results/transfer/unseen.json) | 4,372 | 4,404 | 4,427 | +0.38 [−0.07, +0.84] |

The nine-response fit beat going immediately in all three groups. It reversed the loss against the four added timings. Its advantage over the five-response fit on wholly new timings remains uncertain, and it gave up 21 completions on the original mix. The [predefined replacement criterion](protocol.md#transfer-check-after-the-timing-stress-test) failed. Match Lab keeps the five-response fit.

## Does remembering the previous look help?

We trained two versions of #8 and tested the same 8,000 new plays. Both could start between 0.2 and 1 second. One could see where #3 was and how fast he was moving at 0.2 seconds. The other also remembered the start. Both used the same training examples and had the same amount of time to act.

* Remembering improved the estimate of how far #3 would be from the passing lane 0.4 seconds later if #8 held. The average error went from 11.14 to 10.47 centimetres.
* The extra look changed 741 plans. It saved 29 passes and spoiled 27. That is 4,606 completions against 4,604 with one look. The paired 95% interval for the change spans −0.16 to +0.21 percentage points. The experiment found no clear advantage for passing.
* Starting at the first available moment completed 4,593. We deliberately removed the first two start times for **both** players here. Do not compare these counts with the 8,000 earlier starts where the player could go immediately.

[Measurements](results/early.json) · [Data collection](early.ts) · [Training code](early.py)
