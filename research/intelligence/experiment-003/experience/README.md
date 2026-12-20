# Can the passer learn from one outcome per opening?

Yes, against the defender it practiced with.
When that defender kept running for 600 ms (D12), the passer gained 4.74 percentage points over an equally practiced constant timing and 4.01 over going immediately.
The paired 95 percent intervals were [3.97, 5.52] and [3.00, 5.02].
The advantage over immediate play reversed at every tested duration of 450 ms or less.

## What the passer experienced

Immediate play completed 362 of 400 [pilot](pilot.json) passes against D12.
Only the pilot geometry set the 20 clearance bins.
The [bandit](bandit.ts) chose one of eleven waits from the opening sighting and learned only whether the pass was received.
Each learner played 16,000 different openings against D12.
The [timing game](../competition/protocol.md) tried all 55 action pairs on each opening.
Here the contextual learner grouped similar projected clearances and the control kept one set of counts across all openings.
During exploration the contextual learner completed 80.57 percent of passes and the control completed 83.29 percent.
On 2,000 validation openings the frozen contextual policies gained 4.95 points over the control and 3.48 over immediate play, clearing the [gate](protocol.md) with gains in all three streams.

We then gave each contextual learner two practice schedules.
The latest branch played 8,000 times against a 200 ms defender (D4) and 8,000 against immediate defense (D0).
The history branch sampled uniformly from all opponents introduced so far at each stage.
Both branches kept their previous counts and used fresh openings.

## Receptions on 4,000 new openings

| Defender | Go now | One timing | D12 learner | Latest only | History |
| --- | ---: | ---: | ---: | ---: | ---: |
| D12 | 87.38% | 86.64% | 91.38% | 91.10% | 91.33% |
| D4 | 58.38% | 48.39% | 49.23% | 52.13% | 51.56% |
| D0 | 41.00% | 32.80% | 36.32% | 38.19% | 37.79% |
| Eight unseen durations | 72.94% | 67.47% | 69.98% | 71.26% | 71.13% |

Against D12 the three learners gained 204, 164 and 201 receptions over their controls and 160, 164 and 157 over going immediately.
Their one-timing controls chose 100, 0 and 100 ms respectively.
Against D12 the learners increased clean receptions by 2.99 points and attacking retention by 2.86 points over immediate play.
Against D0 the learners lost 4.68 points [-5.34, -4.03] relative to immediate play and gave the defender control 7.37 points more often.
Across the eight unseen durations they lost 2.97 points [-3.35, -2.58], with gains only at 550, 650 and 750 ms.

The latest and history branches lost 0.28 and 0.05 points respectively against D12 from the original fit.
Both paired intervals included zero.
History gained 0.23 points [0.02, 0.45] over latest against D12 and lost 0.40 [-0.54, -0.26] against D0.
Neither difference reached the one point threshold.
The worst decline from an earlier checkpoint was at 750 ms, down 3.35 points for latest and 2.49 for history.
Both declines came from two of the three streams.

The [frozen policies and validation](frozen.json) and [confirmation counts](results.json) include every exploration stream.
Each panel counts three matched choices per opening per defender.
Intervals average paired differences within each opening and condition on the frozen policies.
The results include clean receptions, defender control, loose balls, retention, failed kicks and wait frequencies.

## Reproduce

Run from the repository root in Bash with Node 24 or newer.
These commands compare bytes with the saved files.
The fit command repeats the full practice budget.

```bash
source cloud/env.sh
study=research/intelligence/experiment-003/experience
nice -n 16 node --test --test-concurrency=1 "$study/experience.test.ts"
~/.local/bin/agent-process run --name fm003-exp-pilot --ttl 900 -- nice -n 16 node "$study/run.ts" pilot
~/.local/bin/agent-process run --name fm003-exp-fit --ttl 900 -- nice -n 16 node "$study/run.ts" fit
digest=32213b5da5c36da51fd3ae153cb29bd1c1db320eb935b6c9d91de32cc2449f4f
~/.local/bin/agent-process run --name fm003-exp-confirm --ttl 900 -- nice -n 16 node "$study/run.ts" confirm "$digest"
```

One low priority Node 26.15.0 process on an Apple M4 Pro took 0.06 seconds for 400 pilot plays, 23.35 seconds for 192,000 practice and 4,707 validation plays, and 12.93 seconds for 107,833 confirmation plays.
Frozen evaluation reused identical choices within each opening.
Peak memory was 199.3 MiB.
Separate verification replays are excluded from those costs.
