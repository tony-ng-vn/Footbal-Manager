# Can watching one play help time the next pass?

**Yes, when the opponent has a stable tendency.**
Remembering visible changes in the defender's velocity improved the same forecast in both unfamiliar groups.
Assuming a habit when reactions were independent cost receptions.
An immediate approach also beat the memory player in the primary group.
Keep this result in the 2v1 research drill.

## What the player could see

Each of 12,000 independent episodes contained eight pairs of fresh openings.
The first pass always started immediately.
On the second pass, Motion and Neutral chose among the same eleven approach times using the [same frozen forecast](../../../../src/pass-forecast.ts).
Motion used up to four recent observations to estimate the chance of an early reaction.
Neutral used 50% every time.
Neither player knew the defender's hidden instructions.

Motion compared velocity at the opening and 400 ms later if nobody had touched the ball.
That second look was possible on 62,299 of 96,000 first plays in each group.
A missing look aged the history without adding evidence.
All decisions counted, including those with no history.

## When memory helped

A persistent opponent had an 80% or 20% chance of reacting before 400 ms.
The switching opponent flipped between those tendencies once, without warning.
The independent opponent had a 50% chance on every play.
Both unfamiliar groups used durations absent from practice.

| Group and opponent | Motion | Neutral | Rescued | Lost | Change in percentage points and paired 95% interval |
| --- | ---: | ---: | ---: | ---: | ---: |
| Primary persistent | 70,251 | 69,828 | 1,343 | 920 | +0.441 [+0.343, +0.538] |
| Second persistent | 70,792 | 70,466 | 1,282 | 956 | +0.340 [+0.243, +0.436] |
| Primary switching | 69,845 | 69,813 | 1,059 | 1,027 | +0.033 [-0.060, +0.127] |
| Second switching | 70,486 | 70,520 | 1,048 | 1,082 | -0.035 [-0.128, +0.058] |
| Primary independent | 69,776 | 69,909 | 872 | 1,005 | -0.139 [-0.227, -0.050] |
| Second independent | 70,424 | 70,629 | 881 | 1,086 | -0.214 [-0.304, -0.123] |

Each row counts controlled receptions by #7 on 96,000 second plays.
The six rows share openings and random draws.
The intervals compare whole episodes, keeping the eight related choices together.
Never pool the rows as independent trials.

All six predeclared lower bounds exceeded zero.
The reception gain against persistent opponents exceeded the change against independent opponents by 0.579 and 0.553 percentage points.
Mean squared error in predicting the next fast response fell from 0.2500 to 0.2050 and 0.2049 against persistent opponents.
It rose to 0.2851 in both independent groups.

At the unannounced switch Motion lost 0.992 and 1.042 percentage points to Neutral.
Relative to the same round without a switch, that cost 1.608 and 1.600 points of advantage.
Over subsequent rounds the cost averaged 0.571 and 0.492 points.

## Why keep testing?

| Persistent opponent | Start immediately | Wait 100 ms | Live forecast | Remember outcomes | Remember motion |
| --- | ---: | ---: | ---: | ---: | ---: |
| Primary | 70,452 | 62,354 | 69,626 | 69,874 | 70,251 |
| Second | 70,340 | 62,397 | 70,358 | 70,525 | 70,792 |

Motion gained 413 and 428 clean receptions over Neutral.
It gained 388 and 399 receptions within two seconds of the kick.
Including the common first passes, Motion completed 140,536 and 141,077 of 192,000 passes.
These other comparisons are descriptive.

On seed 76100043 Motion estimated a 21% chance of reacting early.
It waited 200 ms and rescued a clean pass.
On seed 76100191 it correctly favored an early reaction, but starting at 200 ms instead of 100 ms still lost the reception.
A better prediction need not produce a better start.

The drill assumes exact velocities, repeat encounters, known possible tendencies and a common first action.
Test whether a passer can learn from its own ordinary attempts without the dedicated first pass.
Compare with starting immediately, and keep opponents that change habits or have none.

## Reproduce the comparison

Run from the repository root with Node 24 and Python 3.12.
In Codex Cloud, source `cloud/env.sh` in Bash first.
The replay uses the Python standard library.
It recalibrates the signals, repeats validation and regenerates every scored episode without reading the block cache.
If you already ran the intelligence setup, you can set `py=research/intelligence/.venv/bin/python` instead.

```bash
lab=research/intelligence/stopping/opponent-history
py=python3.12
nice -n 10 "$py" -B "$lab/study.py" replay
"$py" -B "$lab/visual.py" --with-plays
```

Open `artifacts/stopping/opponent-history/report.html`.
Omit `--with-plays` to read the saved numbers and histories without Node.
The diagrams recompute each example from its opening seed and check the full history before drawing both trajectories.

The [protocol](protocol.md) fixes the observation, timing rule, splits and decision before scoring.
The original run used `freeze`, then `validate`, then `evaluate` with the intelligence environment.
Each phase writes to `artifacts/stopping/opponent-history`.
We reviewed and saved the [calibration](results/frozen.json) before validation and the [validation result](results/validation.json) before confirmation.
Evaluation repeats both checks before reserving all 192,000 final openings together.
An interrupted evaluation can reuse verified blocks of 200 complete episodes with the same runtime and inputs.
The [summary](results/summary.json) records the reservation and a digest of all ordered observations, estimates, decisions and scores.
Use fresh seeds for any change to the method.
