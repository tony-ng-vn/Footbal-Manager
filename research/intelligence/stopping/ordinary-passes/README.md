# Can a passer learn from ordinary attempts?

**Yes, against an opponent with a stable habit.**
On fresh openings, watching earlier attempts improved the same forecast in both unfamiliar groups.
Continuing to watch after contact gave a smaller additional gain.
Starting immediately still beat both memory strategies in the primary group.
Keep the existing game controller.

## What changed

The [earlier study](../opponent-history/README.md) gave the passer a separate play to learn from before every decision.
Here all sixteen passes against an opponent count.
Each player starts with no history and learns only from its own attempts.
Nobody receives a label for the opponent's strategy or the outcome of an unchosen action.

- Neutral gives the defender a 50% chance of reacting before 400 ms.
- Before compares the defender's velocity at the start and at 400 ms if nobody has touched the ball.
- Through can also take the second sighting after contact.

A change above 0.1 m/s suggests a fast reaction.
The two observers remember the last four attempts, including missing observations.
All three players choose at the opening among the same eleven approach times, 100 ms apart.
They share the [frozen forecast](../results/policy.json) and the observers reuse the [earlier calibration](../opponent-history/results/frozen.json).

## When did earlier observations help?

Each row counts passes that #7 controlled within six seconds, out of 192,000.
The last two columns show changes in percentage points with paired 95% intervals.

| Opponent | Neutral | Before | Through | Before minus Neutral | Through minus Before |
| --- | ---: | ---: | ---: | ---: | ---: |
| Primary persistent | 139,196 | 140,029 | 140,122 | +0.434 [+0.364, +0.504] | +0.048 [+0.014, +0.083] |
| Second persistent | 140,783 | 141,676 | 141,827 | +0.465 [+0.396, +0.534] | +0.079 [+0.043, +0.114] |
| Primary switching | 138,971 | 139,432 | 139,518 | +0.240 [+0.172, +0.308] | +0.045 [+0.008, +0.082] |
| Second switching | 140,582 | 141,047 | 141,123 | +0.242 [+0.174, +0.310] | +0.040 [+0.002, +0.077] |
| Primary independent | 139,148 | 138,927 | 138,895 | -0.115 [-0.179, -0.052] | -0.017 [-0.060, +0.027] |
| Second independent | 140,695 | 140,301 | 140,272 | -0.205 [-0.268, -0.142] | -0.015 [-0.059, +0.029] |

Both groups use defender reaction times absent from practice.
Persistent opponents have either an 80% or a 20% chance of reacting early.
Switching opponents reverse that preference once.
Independent opponents have even odds on every pass.
All six rows reuse the same openings and random draws.
The intervals keep each of the 12,000 independent episodes together.

Against persistent opponents, Before rescued 2,738 and lost 1,905 receptions in the primary group.
It rescued 2,729 and lost 1,836 in the second.
Through rescued another 626 and lost 533 in the first group, then rescued 675 and lost 524 in the second.
Both comparisons passed the six checks in the [protocol](protocol.md).
In each group reception gains were positive, exceeded the paired gains against independent opponents and came with better predictions.
In the primary group, mean squared prediction error fell from 0.2500 to 0.2004 to 0.1898.

Before had 135,823 usable observations against primary persistent opponents.
Through had 192,000, including 55,807 after contact on its own attempts.
The difference includes changes to later actions and observations.
It cannot isolate the value of a single look after contact.

At the unannounced switch, Before lost 104 and 142 receptions against Neutral in 12,000 attempts per group.
Over the next four attempts the losses were three and 48 out of 48,000.
This short disruption is easy to miss in the full switching totals.

## Should the player use it?

| Persistent opponent | Immediate | Wait 100 ms | Live forecast | Before | Through |
| --- | ---: | ---: | ---: | ---: | ---: |
| Primary | 140,462 | 125,016 | 138,763 | 140,029 | 140,122 |
| Second | 140,549 | 124,818 | 140,760 | 141,676 | 141,827 |

Immediate play beat Through by 340 receptions in the first group and trailed by 1,278 in the second.
The live forecast can reconsider every 100 ms.
These comparisons are descriptive.
A habit helps explain a reaction, but a better prediction can still produce a worse start.

On seed 77100067, Before waited 300 ms and rescued the pass.
On seed 77100056, waiting 200 ms lost a reception.
The report shows both decisions and the earlier evidence available at each one.

This 2v1 drill assumes exact velocities, repeated encounters and only two possible habits.
It gives no evidence of an advantage in an 11v11 match.
A useful next test would let the observer account for the possibility that an opponent has no stable habit.

## Inspect a decision or reproduce the study

Run from the repository root with Node 24 and Python 3.12.
In Codex Cloud, source `cloud/env.sh` in Bash first.

```bash
lab=research/intelligence/stopping/ordinary-passes
py=python3.12
"$py" -B "$lab/visual.py" --with-plays
nice -n 10 "$py" -B "$lab/study.py" replay
```

Open `artifacts/stopping/ordinary-passes/report.html`.
The first command checks the histories and replays the first rescue and loss for each comparison.
Omit `--with-plays` to read only the saved measurements with Python.
The second command uses no training packages or cached episodes.
It repeats validation and rebuilds all final actions and scores, checking them against the [published record](results/summary.json).
The result includes the digest of all six conditions in episode order.

We published the [protocol](protocol.md) before the pilot and fixed the method before validation.
The original run used the intelligence environment with the phases `freeze`, `validate` and `evaluate`, in that order.
We verified the development replay at different batch sizes and recorded the [method](results/frozen.json).
We checked and published [validation](results/validation.json) before reserving the whole confirmation range.
Evaluation repeats validation before opening that range and can resume from verified blocks of 200 complete episodes.
Use fresh splits and a new study ID for any changed method.

The original evaluation took 390.71 seconds including validation on one low-priority CPU worker.
Reading and checking all 60 cached blocks and recomputing the final statistics took 9.50 seconds without simulating or repeating validation.
Those timings cover different amounts of work.
