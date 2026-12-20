# Can practice change a later pass?

This isolated [Experiment 002](../intelligence/stopping/README.md) extension tests whether personal experience changes a choice on an unseen opening.
It leaves gameplay unchanged.

## Protocol before evaluation

We expect local experience to help against a familiar defender and sometimes hurt after a switch.
Two copies of #8 practise on the same 3,000 openings from 260100 to 263099.
One faces a defender continuing a prior run for 800 ms (slow reaction), the other a defender reacting immediately (fast reaction).
For every two openings, a separate seeded stream (260000) assigns one immediate approach and one 100 ms delay in random order.
Only the attempted pass runs.
Success means #8 passes first and #7 gains control.

Each player saves counts of successes and failures by action and opening context.
The context is the [estimated time to cross the passing line](../intelligence/stopping/anticipation.md) at the current velocity in 100 ms bands.
The final band covers one second or later and motion away.
Each action starts with a uniform prior.
The higher estimated success rate wins, with ties going to the first action.
A pooled control learns the same outcomes without distinguishing openings.

Practice produced `practice.json` with SHA-256 `5bcc6c4c24cb2294ba1b996a1c5c872915dda891091f01b6ec5e91ef1a3d5b0d`.
The pooled control chose to delay after slow-reaction practice (1,346 versus 1,340 receptions in 1,500 tries per action).
After fast-reaction practice it chose to start immediately (610 versus 438).

Restore the histories in a new process and freeze them before scoring.
For each of 1,600 seeds from 264000 to 265599, pick from the opening sighting before replaying either action against either reaction.
Compare each history with empty memory (immediate), the fixed delay and its own pooled control.
The primary comparison is slow-reaction practice against its pooled control on the same type of defender.
Report paired gains and losses, including both switched opponents.
Both rows use the same openings and cannot be counted as independent evidence.
These openings also occur in a separate [kick strength study](../intelligence/power/protocol.md).
Do not pool the results.
Show the first seed where histories disagree and the outcome depends on the action against either opponent.

Run from the repository root with Node 24 or newer.
The two commands use ignored files in `artifacts/experience/`.
The separate benchmark measures synthetic choices and updates without football simulation.

```sh
node research/experience/trial.ts practice
node research/experience/trial.ts evaluate
node --expose-gc research/experience/bench.ts
node --test research/experience/history.test.ts
```

## Observed results

After practice against the slow defender, using the opening context gained **28 receptions** over the learned fixed delay against another slow defender.
It rescued 66 and lost 38, a net 1.75 percentage points (approximate paired 95% interval +0.50 to +3.00).
After a switch to a fast reaction, the same history cost **101 receptions** compared with starting immediately.

| Practice | Test defender | Received / 1,600 | Rescued / lost vs immediate | Rescued / lost vs pooled |
| --- | --- | ---: | ---: | ---: |
| Slow | Slow | 1,455 | 98 / 52 | 66 / 38 |
| Slow | Fast | 531 | 6 / 107 | 118 / 4 |
| Fast | Fast | 631 | 0 / 1 | 0 / 1 |
| Fast | Slow | 1,409 | 0 / 0 | 0 / 0 |

Immediate and delayed starts respectively gave 1,409 and 1,427 receptions against the slow defender and 632 and 417 against the fast defender.
The two histories changed 902 decisions.
Slow practice led to 863 delays and fast practice to 39.

On seed 264046 the projected crossing was between 500 and 600 ms.
In that band the slow history had seen 198/203 delayed passes reach #7 versus 191/207 immediate passes, so #8 waited.
The fast history had seen 12/203 versus 32/207, so #8 started immediately.
Both worked against the slow defender.
Against the fast defender only the immediate pass reached #7, after a deflection.

A second run reproduced both files byte for byte.
A separate check inside the live possession loop matched the fixed starts on all 68 replays across 17 openings, two histories and both defenders.
On Node 26.15.0 and an Apple M4 Pro, 10,000 separate histories added about 4 MiB of heap and array buffers after garbage collection.
One million synthetic choices with updates took 20.3 ms (median of five runs, excluding allocation and simulation).

These intervals describe new openings with fixed practice histories.
One practice order and two extreme defenders give little evidence for transferring a habit to a new opponent.
Keep this out of gameplay.
Next, vary the practice order and test how quickly recent outcomes can correct a stale preference.
