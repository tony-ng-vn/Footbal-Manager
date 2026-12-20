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

## Does an earlier view help against unfamiliar opponents?

The [paired test and replay commands](results/early-transfer/README.md) cover two unfamiliar reaction schedules on the same 10,000 new openings.
Remembering the opening rescued 43 receptions and lost 60 in the primary group, then rescued 37 and lost 55 in the second.
Neither comparison established a gain.
In both groups the real and reconstructed earlier views produced identical choices whenever the defender was still coasting.

In a separate [position-only comparison](lead-in/README.md), the passer could start immediately and had to estimate velocity.
The earlier position gained 15 receptions in one unfamiliar group of 20,000 and lost eight in the other.
The [timing comparison](cadence/README.md) separates the most a player could gain from more sightings and more opportunities to start.
In the [learned comparison](finer-starts/README.md), allowing starts every 50 ms cost ten receptions in the primary group and gained 31 in the second.
Neither group met both tests for an improvement.

Remembering [earlier plays](opponent-history/README.md) helped when an unfamiliar opponent had a stable tendency.
Against the same forecast with neutral odds, motion memory gained 423 and 326 receptions in two groups of 96,000 decisions.
It lost 133 and 205 when the opponent reacted independently.
Starting immediately still beat memory in the first persistent group.

The [ordinary pass study](ordinary-passes/README.md) counted every attempt and gave each player only its own observations.
Watching before contact gained 833 and 893 receptions per 192,000 passes against persistent opponents.
Watching through contact added 93 and 151.
Both memory strategies lost to neutral forecasts against independent reactions.
Keep the current player.

## Reproduce the results

The [standalone report](../../../results.html) works without a server. It uses physical replays for the example and measured training updates for the charts. The newer [kick strength experiment](../power/README.md) gives #8 one more choice at the same instant. Match Lab still uses the timing model on its own.

Run from the repository root in Bash with Node 24 and Python 3.12. For training, prepare the isolated Python environment **during online setup** or from a populated uv cache. Keep `research/intelligence/.venv` and the uv cache in the snapshot. The browser does not need these packages.

```bash
source cloud/env.sh
lab=research/intelligence/stopping
py=research/intelligence/.venv/bin/python
data=artifacts/stopping
./research/setup.sh --intelligence
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1
```

The [simulation runner](../../../simulation-engine/README.md) writes the practice and validation data. A clean run here took 84 seconds. A repeat from its local cache took 1.73 seconds and returned identical inputs and labels. Those times cover collection only. Hardware and competing jobs matter.

```bash
node simulation-engine/run.ts --matched
node "$lab/calibrate.ts"
"$py" "$lab/train.py" --data "$data/data.json" --out "$data/repeated-17" --live --interval 0
"$py" "$lab/audit.py" --reference "$lab/results/audit.json"
```

The `--live` flag records every weight update for the audit.
Setting the interval to zero removes the viewing delay.
This replaces the local run in `repeated-17`.
Keep a separate directory for other training runs.
The [800 validation replays](results/scores-validation.json) are separate from the primary tests.
The reference check requires identical counts and checkpoint history.
Each numerical audit error must remain below 1e-6 because the exact rounding can vary across CPUs.
Use `cmp "$data/audit.json" "$lab/results/audit.json"` for a byte comparison on the original runtime.

The forecast also needs measurements of the gap between the boot and ball. These use full physical traces and are **additional** to the runner's cached inputs. Collect once and reuse while physics, observations and labels remain unchanged. To fit on cached measurements, start with the three seed commands.

```bash
printf '%s\n' 101000 102000 103000 104000 | xargs -P 4 -I{} node "$lab/clearance.ts" {} 1000
printf '%s\n' 17 41 73 | xargs -P 3 -n 1 "$py" "$lab/forecast.py" --seed
"$py" "$lab/fit_choice.py"
cmp "$data/policy.json" "$lab/results/policy.json"
```

Recheck the frozen model against the same official starts. The comparison script also verifies every sighting and the final reception against the physical replay.

```bash
printf '%s\n' 200000 202000 204000 206000 210000 220000 230000 | xargs -P 4 -n 1 node "$lab/confirm-worlds.ts"
for group in primary long intermediate matched; do
  node "$lab/confirm.ts" "$group"
  cmp "$data/confirmation/$group.json" "$lab/results/confirmation/$group.json"
done
```

The two optional follow-ups test transfer to other timings and the value of an earlier observation.

```bash
printf '%s\n' 101000 102000 103000 104000 | xargs -P 4 -I{} node "$lab/clearance.ts" {} 1000 --intermediate
printf '%s\n' 17 41 73 | xargs -P 3 -n 1 "$py" "$lab/forecast.py" --wide --seed
"$py" "$lab/fit_choice.py" --wide
printf '%s\n' original added unseen | xargs -P 3 -n 1 node "$lab/transfer.ts"
node "$lab/early.ts"
"$py" "$lab/early.py"
```

To regenerate the embedded numbers in the tracked report after recording the original training run, use `node research/intelligence/stopping/report.ts`. It also reads the checked-in power comparison. Changing a model, a data source or the physics requires new evaluation openings.
