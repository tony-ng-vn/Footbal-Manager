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
