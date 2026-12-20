# Can a learned opening plan exploit finer pass timing?

On [800 development openings](../cadence/README.md), a planner with hindsight gained receptions when it could start every 50 ms.
Can a player make use of those extra starts against unfamiliar responses using only the opening view?

## Change the available starts

Use the original [2v1 opening](../../../../src/pass-scenarios.ts) and six-second clock.
Choose the approach once from the passer's six visible [timing inputs](../../../../src/stopping.ts) and the immediate crossing gap from [forecast.features](../forecast.py).
The learned plans get no further sightings, seed, defender instructions or outcomes.

For each practice opening, try all 21 starts from 0 through 1,000 ms against all five familiar runs.
For each start, subtract reception at once on the same run and average the five differences.
Fit these 21 targets together using the [existing Extra Trees recipe](../early.py) with 128 trees, minimum leaf size eight and seeds 17, 41 and 73.
Average the three predictions and take the earliest maximum.

- Fine allows every 50 ms tick.
- Masked uses the same predictions but allows only even ticks, every 100 ms.
- Coarse fits the same recipe on the eleven even targets alone.

Fine versus Masked isolates the value of acting between the original starts.
Coarse checks whether learning extra targets matters.
Also compare starting immediately, waiting 100 ms and the [live forecast](../../../../src/pass-forecast.ts) with its normal 100 ms revisions.
All methods use the same contact physics.

## Splits and checks

| Use | Inclusive seeds | Openings |
| --- | --- | ---: |
| Pilot checks | 75000000-75000199 | 200 |
| Practice | 75010000-75013999 | 4,000 |
| Development checks | 75020000-75020799 | 800 |
| Validation | 75030000-75031999 | 2,000 |
| Confirmation | 75040000-75059999 | 20,000 |

Check branched results against independent physical replays on pilot openings.
Freeze the source, inputs, fits and rule before validation.
Proceed to confirmation only if physical checks pass, all choices are legal and Fine changes at least one primary validation reception versus Masked in either direction.
Do not tune on validation or confirmation.
Use one low-priority CPU worker and at most 30 minutes per phase.

## Matched comparisons

Choose one run per group per opening from the same seeded defender quantile.
Keep the opening, response and clock identical for every method within a group.

| Group | Initial run duration in ms |
| --- | --- |
| Primary unfamiliar | 100, 300, 500, 700 |
| Secondary unfamiliar | 50, 150, 250, 350, 450, 550, 650, 750 |
| Familiar reference | 0, 200, 400, 600, 800 |

Count [control by number 7 after number 8's first pass](../../../../src/timing-traces.ts) on every opening, including missed kicks and plays where all starts fail.
Report rescues and losses versus Masked and immediate play, changed starts and delays.
Also count clean receptions without a defender touch and control within two seconds of the kick.

For Fine minus Masked reception use a [paired 95% interval](../early_transfer.py) of 1.96 sample standard errors and a two-sided exact sign test on disagreements.
Require a positive lower bound and p below 0.05 in the primary group, then both again in the secondary group to claim a consistent gain.
Report all groups separately because they share openings.
All other comparisons are descriptive.
The extra starts remain offline.
