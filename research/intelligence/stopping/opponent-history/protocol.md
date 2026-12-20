# Can the passer learn a defender's habits from earlier plays?

Remembering [one more position](../lead-in/README.md) and offering [more approach times](../finer-starts/README.md) left open a different question.
Does a change in the defender's velocity on a past play tell the passer when to start the next one?
The [experience study](../../../experience/README.md) used success and failure counts from thousands of passes against a fixed reaction.
Here the player gets at most four recent observations and the opponent varies from play to play.
All work stays in the research drill.

## What we already know

These are design checks on 800 exposed openings from 110000 through 110799.
They informed the hypothesis and cannot confirm it.

* On immediate passes, 517 openings allowed a second pre-contact sighting at 400 ms for all 17 defender responses.
  The remaining 283 never did.
  Comparing the velocity vector at those two instants with a threshold of 0.1 m/s detected 4,124 of 4,136 eligible early reactions with no false alarms in 4,653 other cases.
  A defender can turn and return to nearly the original velocity.
* In the saved [cadence sweep](../cadence/README.md), giving the frozen forecast the true opponent mixture in advance gained an expected 4.4 and 5.4 receptions per 800 over a neutral mixture in the two unfamiliar groups.
  Assigning the opposite tendency cost 13.9 and 14.4.
  Even the correct mixture fell short of immediate play in the first group.
  These are weighted development comparisons, with no evidence yet that the player can learn the mixture.

## One episode

Play eight rounds against one defender.
Each round has two fresh 2v1 openings.
In the first, all policies start immediately.
In the second, they commit from the opening sighting.
The first play supplies experience and the second measures the decision.
This common first action prevents the policy's own delay from buying more information.
Reset memory between episodes.

On the first play, number 8 can see the defender's velocity at the opening and at 400 ms if the ball has not been touched.
Use only the recorded observations in that actual possession.
The motion signal is whether the Euclidean velocity change exceeds 0.1 m/s.
Compare both vectors in the same coordinates.
If contact has already happened, leave the signal unknown and make no inference from its absence.
The outcome signal is whether number 7 controlled number 8's pass by six seconds on that same play.
Memory never sees the defender's instructions, the style, the current hidden response, an unplayed action or a future observation.
The second play supplies no memory updates.

## Opponents

A fast response means that the prior run lasts strictly less than 400 ms.
For a given episode, the opponent initially has probability 0.8 or 0.2 of a fast response, with equal odds of either tendency.
The player knows these two possible tendencies but must infer which is more likely.
Draw the response family afresh for every play.
Within the chosen family sample one duration uniformly.

| Group | Fast durations in ms | Other durations in ms |
| --- | --- | --- |
| Practice | 0, 200 | 400, 600, 800 |
| Primary unfamiliar | 100, 300 | 500, 700 |
| Second unfamiliar | 50, 150, 250, 350 | 450, 550, 650, 750 |

Score each unfamiliar group in each of three environments.
For a persistent opponent the tendency stays fixed.
For a switching opponent it flips once, between the first and second play of a uniformly chosen round from four through six.
There is no switch announcement.
For an independent opponent the fast probability is 0.5 on every play.
Reuse opening seeds and the same underlying random quantiles across environments and groups.
Use separate seeded streams for the opponent, the switch, the response family and the within-family duration.
Never pool these groups as independent episodes.

## Belief and action

Measure both signals on all five practiced durations per practice opening.
For each signal and duration estimate the probability of a positive observation as (positive + 1) / (available + 2).
Average those probabilities uniformly within each family.
For an opponent with fast probability p, weight the two family likelihoods by p and 1 - p.
Start with equal odds on the two tendencies.
Multiply by the likelihood of each observed bit in the last four rounds, including the current first play.
Missing bits contribute no evidence and still occupy a round.
Use the posterior mean of the fast probability to plan the next pass.

Use the five columns of the [frozen forecast](../../../../src/pass-forecast.ts) computed once from the current opening.
Average the first two columns and the last three separately at every approach time.
Weight these two averages by the estimated fast probability and its complement.
Choose the earliest maximum among the eleven original starts from 0 through 1,000 ms.

* Motion uses only the previous pre-contact velocity signals.
* Outcomes uses only the earlier passes' recorded success or failure, including short approaches with no second sighting.
* Neutral uses the same calculation with fast probability fixed at 0.5.
* Starting immediately and the original live forecast with its normal revisions are practical references.

## Splits and gates

| Stage | Inclusive opening seeds | Use |
| --- | --- | --- |
| Pilot | 76000000-76000199 | Physical and observation checks |
| Practice | 76010000-76013999 | 4,000 openings and five familiar responses |
| Development | 76020000-76024095 | 256 episodes for replay, resource and integrity checks |
| Validation | 76030000-76038191 | 512 episodes |
| Confirmation | 76100000-76291999 | 12,000 independent episodes |

Lock this plan, the source, the calibration counts and the forecast before validation.
Use one low-priority local CPU worker for at most 30 minutes per phase.
Reuse physical outcomes only for an identical opening, response and action.
Verify that pre-contact cue availability does not vary with the defender response in practice.
Stop before confirmation on an illegal choice, a physical replay mismatch, a differing calibration or no changed primary persistent reception between Motion and Neutral on validation.
Never tune on validation or confirmation.
Reserve all 192,000 final opening seeds together before generating the first final episode.

## Decision

The primary measure is the paired change in the fraction of second plays ending in a controlled reception by number 7, Motion minus Neutral, against persistent unfamiliar opponents.
Include all eight decisions in every episode even if no cue was available.
Use the mean difference across independent episodes and a paired 95% interval of 1.96 sample standard errors of those episode differences.
Use the same episode pairing for two additional checks.

1. Does the reception change exceed the corresponding change under independent responses?
2. Does the estimate predict the next fast response more accurately than 0.5, measured as a reduction in mean squared probability error against persistent opponents?

Require all three lower bounds above zero in the primary group and again in the second unfamiliar group to claim consistent benefit from observing a tendency.
Report the switching cost at the switch and afterward, the independent control, outcome-only learning, immediate and live comparisons, rescues, losses, changed starts, clean reception and control within two seconds of the kick.
Count both plays in a separate overall total.
All comparisons outside the rule are descriptive.
A gain over Neutral alone is insufficient grounds for a gameplay change.
