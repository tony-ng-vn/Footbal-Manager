# <Experiment title as a question>

**<One-sentence answer with the headline number, its interval and the opponent it was measured against.>**
<One sentence on whether this changes the game or stays in research.>

## Expectation

Write and commit this section before any final score.

- **Question.** <What should improve, for whom, in which situation?>
- **Hypothesis.** <What you expect and why, in football terms.>
- **Change.** <The one decision being learned, its inputs from the private belief and its outputs.>
- **Baseline.** <The hand-written behaviour it replaces or corrects.>
- **Primary metric.** <One number, with its unit and the direction that counts as better.>
- **Opponents.** <Familiar opponents for training. Held-out opponents for validation and final.>
- **Seeds.** <Exact train, selection, validation and final ranges.>
- **Decision rule.** <What counts as a win, a null and a loss. What you will do in each case.>
- **Budget.** <Workers, wall-clock and the number of games you plan to run.>

## Results

| Panel | Games | Baseline | Learned | Paired difference | 95% interval | Gained / equal / lost |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| <held-out opponent> | | | | | | |
| Pooled held-out | | | | | | |
| Head to head | | | | | | |
| Transfer: <where> | | | | | | |

<Two or three sentences reading the table. Name one opening that improved and one that got worse, with seed and time.>

### Exploit audit

| Arm | Contact bursts | Repeat strikes | Concentrated contacts | Furthest outside (m) |
| --- | ---: | ---: | ---: | ---: |
| Baseline | | | | |
| Learned | | | | |

<What you watched and whether the gain is football.>

### Ladder

<One sentence on how the checkpoints rank. Link `ladder.json`.>

## Improvements

One entry per iteration, written before the next run.

| # | Expected | Observed | Change made |
| --- | --- | --- | --- |
| 1 | | | |
| 2 | | | |

## Limits

- <What this result does not show: opponents, situations, laws, physics caveats.>
- <Anything in the simulator that could flatter the number.>

## Simulations

<Games, simulated minutes, decisions and CPU hours, split by training and evaluation.>

## Reproduce

```bash
# Exact commands from the repository root, with the commit they were run at.
```

## Shared changes

<Any edit outside this folder, with the identity evidence. Write "None" if there are none.>
