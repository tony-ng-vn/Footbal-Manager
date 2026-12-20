# Learning from ordinary passes

The [earlier study](../opponent-history/README.md) gave every player the same immediate pass before each decision.
That isolated the value of the observation, but also gave the player experience without letting its choices affect what it could see.
Can #8 learn a stable opponent's tendency when every attempt counts and earlier decisions can cut short later observations?

## One change at a time

Each episode contains sixteen scored passes against one opponent.
Begin with no memory.
Choose a start, play through the physical simulator and update memory only from the observations on that action.
There is no dedicated first pass or access to how a different action would have ended.
All sixteen openings count, including the first and any with missing evidence.
Reset the physical world between passes and reset each player's memory between episodes.

Reuse the [same forecast](../../../../src/pass-forecast.ts), [frozen likelihoods](../opponent-history/results/frozen.json) and [four-play inference rule](../opponent-history/belief.ts).
Do not fit or calibrate on this study.
At each opening choose the earliest maximum among eleven starts, 100 ms apart, weighted by the estimated probability of a fast response.
A fast opponent reaction ends the prior run before 400 ms.

* Neutral always assigns a 50% probability.
* Before can remember a change in defender velocity from the opening to 400 ms on its own past passes.
  Record the change only if nobody has touched the ball by the second sighting.
  An earlier contact leaves the signal unknown.
* Through uses the same two sightings and the same estimate.
  It can also take the second sighting after a touch if the possession is still visible at 400 ms.
  This additional evidence can reflect a response to the ball.

Both observers use #8's actual view of #3 in world coordinates.
The signal is whether the velocity difference exceeds 0.1 m/s.
Keep the last four attempts in order, counting unavailable sightings as attempts.
Never pass a hidden duration, player instruction, future sighting, seed or outcome into the timing rule.
Report immediate play, a 100 ms delay and the original live forecast as practical references.

## Opponents and evaluation

Reuse the [paired schedule](../opponent-history/schedule.ts) in chronological order on fresh seeds.
Every player gets the same openings and hidden reactions within a condition.
Use a separate memory for each player in each condition.
Reuse an outcome only for the same opening, response and start.

* The primary group uses 100, 300, 500 and 700 ms runs.
  The second uses 50 to 750 ms at 100 ms intervals.
  Neither group was used for training.
* A persistent opponent has an equal chance of favoring either fast or slow reactions.
  The favored family occurs with probability 0.8.
  A switching opponent reverses that preference without warning before attempt eight, ten or twelve.
  An independent opponent chooses a family with equal probability every time.
* Use the same random draws and openings across all six conditions.
  Never count those conditions as independent experiments.
  Count a reception only when #7 controls #8's pass within six seconds.
  Count clean receptions with no defender touch and quick receptions within two seconds of the kick.

## Locked comparisons

The primary comparison is Before minus Neutral on the fraction of passes received against a persistent opponent.
Use the mean of the sixteen paired differences within each episode.
For every interval take the mean across episodes plus or minus 1.96 sample standard errors of those episode means.

Repeat the earlier decision rule on these ordinary attempts.
Require positive lower 95% bounds in the primary group and again in the second group for all three comparisons.

1. Before gains receptions over Neutral against persistent opponents.
2. That gain exceeds the paired gain against independent opponents.
3. Before lowers mean squared error in predicting the current fast reaction from the preceding history, relative to Neutral on persistent opponents.

Only if that test passes, test whether the extra post-contact sightings help.
Use the same three comparisons for Through against Before.
This measures the effect of enabling the sighting throughout an episode, including any resulting changes to later experience.
Do not condition comparisons on which passes revealed a cue.

Report starts changed, rescues, losses, cue availability, reception, clean and quick counts, and the immediate and live baselines.
Report reception changes at the switch and over the following four attempts separately.
These other comparisons are descriptive.
If immediate play remains stronger or learning hurts when there is no tendency, keep the approach in research.

## Splits and resources

| Stage | Inclusive opening seeds | Purpose |
| --- | --- | --- |
| Pilot | 77000000-77000199 | Verify choices, observation boundaries and action replay |
| Development | 77020000-77024095 | Repeat 256 episodes across different batch boundaries |
| Validation | 77030000-77038191 | Check 512 episodes with the frozen method |
| Confirmation | 77100000-77291999 | Score 12,000 independent episodes |

Use one low-priority local CPU worker with a 30-minute limit per phase.
Lock the method, calibration, forecast and simulator before validation.
Stop before confirmation if physical replay differs, the first actions differ across the three matched players, a cue appears early, the evidence windows mix players, or a choice is illegal.
Validation must change a primary persistent reception for Before against Neutral and expose an additional post-contact sighting for Through.
Review and reproduce validation before reserving all 192,000 confirmation openings together.
Do not tune on these two protected sets.
