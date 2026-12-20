# Learning against a changing opponent

The attacker learned when to approach against one familiar defender.
Its advantage reversed when that defender reacted immediately.
Four rounds of competition exposed a cycle and a reward problem.
Keep these policies out of gameplay.

## What changed on 1,000 validation openings?

Each column holds the opponent fixed.
The first two count completed passes by the row's attacker.
The last two show how often its defender allowed a reception or gained control against an immediate attacker.
All rows share the same physical trials.

| Practice opponent | Attack vs 600 ms | Attack vs immediate | Allowed | Defender control |
| --- | ---: | ---: | ---: | ---: |
| Always act immediately | 863 | 412 | 412 | 489 |
| One fixed opponent | 895 | 379 | 404 | 482 |
| Every fixed duration equally | 873 | 408 | 412 | 489 |
| Latest rival, round 4 | 858 | 411 | 404 | 482 |
| All past rivals, round 4 | 859 | 408 | 412 | 489 |

The fixed attacker rescued 62 and lost 30 against a defender who ran for another 600 ms.
The paired gain was 3.2 percentage points, with an approximate 95% interval from 1.33 to 5.07.
Clean receptions rose from 782 to 818.
Against the immediate defender it completed 33 fewer passes than acting immediately.
The fixed defender denied eight more receptions against the immediate attacker, a gain of 0.8 points with an interval from -0.44 to 2.04.
It won seven fewer balls and left seven more loose while attacking retention stayed at 429.
Denial alone was a poor measure of recovery.

Latest-only learning produced 385, 403, 385 and 403 receptions as both players changed.
After the first round the same three neighboring bins switched back and forth, covering 91 validation openings.
The history defender reverted to the immediate rule on every validation opening.
The history attacker lost 36 completions against its original trainer.
An increase against a changing rival can therefore hide a lost skill.

## How the experiment works

Each player makes one simultaneous choice using their own observation.
The context is a constant-velocity prediction of the defender's signed lateral distance from the pass line.
Training groups similar contexts and compares average returns for legal actions against a given opponent pool.
The brief [protocol](protocol.md) records the opportunity bounds, fit, and separate follow-up.
The [learned tables](checkpoints.json) contain only training bin boundaries and chosen durations in ticks.
Pass one of these tables and the relevant player's observation to [decide](policy.ts).
The decision returns the number of ticks before the passer starts or the defender resumes the normal controller.

This is full-information learning from repeated physical trials of a small simultaneous game.
Neither policy can see an opponent's current choice.
The six input measurements are exact and the response options are narrow.
The method cannot establish deception, adaptation during the run, or a benefit from deep reinforcement learning.
All results here are development data.
Inspect [all validation counts and paired comparisons](validation.json) before interpreting the changes.

## Can a different reward fix the problem?

The [separate development experiment](ablation.json) retrained both defenders on the same 4,000 new openings and used a separate validation group.
Against an immediate attacker the original fixed defender won 485 balls in 1,000 trials.
The [defender trained to value its own control](ablation-defenders.json) won 505, compared with 493 for immediate defense.
It gained control on 21 occasions and gave up one relative to the original fit, a paired gain of 2.0 points with an approximate 95% interval from 1.09 to 2.91.
It also allowed seven fewer receptions and left 14 fewer loose balls than the original fit.
This comparison changes training rewards while leaving the clock and contact rules untouched.
Only 41 of 1,000 validation decisions changed.
In two neighboring bins with projected gaps of roughly 15 to 27 cm, the new defender resumed the normal controller immediately instead of continuing to run for 800 ms.
This offset is an estimate from the opening and cannot establish physical contact.

Under the original score, keeping half the practice weight on the original trainer improved performance against that trainer by 37 receptions compared with equal weights across history.
The change cost 20 receptions against immediate defense.
Under the new score the corresponding differences were one and zero.
A larger share of old opponents did not provide a reliable general solution.
Before using the new reward, verify the fixed defender against unfamiliar attackers and inspect the physical contacts behind any gain.

## Reproduce

Run from the repository root in Bash with Node 24 or newer.
Every command below leaves saved results unchanged.
Each training command refits from the simulator and compares the saved bytes.
Use the explicit `--save` option only when intentionally replacing that run's research snapshots.

```bash
source cloud/env.sh
team=research/intelligence/experiment-003/competition
node --test "$team/competition.test.ts"
node "$team/pilot.ts"
node "$team/train.ts"
node "$team/train.ts" --ablation
```

One Apple M4 Pro CPU thread with Node 26.15.0 took 2.66 seconds for the 22,000 pilot trials.
The primary replay took 33.61 seconds and peaked at 166 MiB for 275,000 trials including validation and all fits.
The separate 275,000-trial ablation took 33.35 seconds and peaked at 153 MiB.
Only the local CPU was used.
