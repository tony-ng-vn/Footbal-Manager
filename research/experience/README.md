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
