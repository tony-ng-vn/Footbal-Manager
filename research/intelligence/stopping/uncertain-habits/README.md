# How much should a passer trust a defender's past reactions?

**Giving recent observations less weight helped against unpredictable defenders.**
It still cost receptions compared with ignoring history in both groups.
Against stable opponents, the cautious passer kept most of the original benefit.
Keep the gameplay controller unchanged.

## What changed

The [ordinary pass study](../ordinary-passes/README.md) assumed a defender had either a 20% or an 80% chance of reacting early.
Before uses that rule.
Mixed also allows for even odds on every pass, assigning this possibility half the initial weight.
Neutral always assumes even odds.
Half uses Before on its own observations and moves the estimate halfway back toward 50%.

Each passer can remember its own last four attempts.
It checks the defender's change in velocity from the opening to 400 ms.
A missing sighting or a touch by then leaves that slot empty.
Only earlier attempts inform the choice of when to start the approach on the current play.

## Four planned comparisons

Each row covers 256,000 decisions in 16,000 episodes of sixteen attempts.
The primary and second groups share openings and use two different sets of reaction times absent from training.
Both duration sets appeared in earlier studies.
Each interval uses paired differences by episode.
A rescue means only Mixed succeeded.
A loss means only the reference succeeded.

| Opponent | Group | Reference | Rescues | Losses | Net receptions | Change in percentage points [95% interval] |
|---|---|---|---:|---:|---:|---:|
| Independent | Primary | Before | 1,286 | 1,144 | +142 | +0.055 [+0.018, +0.093] |
| Independent | Second | Before | 1,388 | 1,042 | +346 | +0.135 [+0.097, +0.173] |
| Persistent | Primary | Neutral | 2,293 | 1,472 | +821 | +0.321 [+0.273, +0.368] |
| Persistent | Second | Neutral | 2,272 | 1,495 | +777 | +0.304 [+0.256, +0.351] |

All four lower bounds exceeded zero.
An independent check of the saved episodes reproduced the trace and counts.
As a sensitivity check, we drew 1,000 samples of 16,000 whole episodes with replacement using NumPy PCG64 seed 59012357.
Each sample used the same episode indices for all four comparisons.
The 95% bootstrap intervals between the 2.5th and 97.5th percentiles all had positive lower bounds.

## What the four checks leave open

These additional comparisons are descriptive.
Each difference is Mixed minus the named alternative.

| Opponent | Group | Mixed received | vs Neutral | vs Before | vs Half | vs starting immediately |
|---|---|---:|---:|---:|---:|---:|
| Independent | Primary | 185,780 | -89 | +142 | -47 | -1,744 |
| Independent | Second | 187,489 | -123 | +346 | -24 | +386 |
| Persistent | Primary | 186,857 | +821 | -233 | +51 | -754 |
| Persistent | Second | 188,458 | +777 | -226 | +79 | +1,181 |

Half did better against independent reactions, and Mixed did better against persistent opponents.
Neither rule had a consistent advantage across opponents.
The results do not establish that the player can recognize the type of opponent.
For instance, against independent reactions the Mixed prediction error was 0.2606 in both groups, compared with 0.2588 and 0.2587 for Half and 0.2500 for Neutral.

When a tendency reversed without warning, Mixed rescued a net 70 and 90 more passes than Before on the switch attempt.
It still lost 70 and 101 compared with Neutral on those 16,000 attempts.
Across the next four attempts it gained 33 and 42 over Before, with both intervals including zero.
The [complete results](results/summary.json) include clean and quick receptions, missed observations and changes against each reference.

The original 2v1 drill provides exact observed velocities and repeats the same opponent.
A useful next test is whether the passer can exploit a recent rival sighting after losing sight in a moving match.
Keep the current pass proposal fixed when testing a change to release timing.

## Reproduce

From the repository root with Node 24.13 and Python 3.12, use Bash.

```bash
source cloud/env.sh
lab=research/intelligence/stopping/uncertain-habits
python3.12 -B -S "$lab/visual.py" --with-plays
nice -n 10 python3.12 -B -S "$lab/runner.py" replay
```

Open `artifacts/stopping/uncertain-habits/report.html`.
The first command verifies the earliest rescue and loss for each planned comparison in the primary group.
Omit `--with-plays` to read the saved measurements without running Node.
Replay checks validation and rebuilds every final decision without training packages or cached episodes.

We published the [protocol](protocol.md) before the pilot.
The original intelligence environment ran `freeze`, `validate` and `evaluate` in order.
We replayed development at two batch sizes, [froze the method](results/frozen.json) and [reviewed validation](results/validation.json) before reserving 78100000 through 78355999.
Use a new study ID and fresh ranges to change the method.

Evaluation took 588.12 seconds including validation with one low-priority worker on Apple M4 Pro.
The child processes used 580.64 CPU seconds.
Checking all 80 cached blocks and recomputing the final comparison took 19.57 seconds without another simulation or validation run.
