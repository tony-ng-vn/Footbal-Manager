# Does allowing for an unpredictable defender improve pass timing?

The [ordinary pass study](../ordinary-passes/README.md) found that early sightings on prior attempts helped against a stable opponent and hurt against a defender whose reaction varied independently.
Both players using memory assumed a persistent bias in one direction or the other.
Will admitting that neither bias exists reduce this cost while preserving a useful gain on predictable opponents?

## One changed belief

Keep the [forecast](../results/policy.json), [signal calibration](../opponent-history/results/frozen.json), decisions, contact model and [schedule](../opponent-history/schedule.ts) fixed.
Compare three passers and a control that discounts all signals equally.

* Neutral always gives a fast reaction probability 0.50.
* Before starts with equal weight on opponents with fast probabilities 0.20 and 0.80.
* Mixed assigns half its prior weight to no habit, with a fast probability of 0.50.
  It splits the other half equally between the same two biased opponents.
* Half computes Before on its own history and moves that estimate halfway back to 0.50.
  This matches the initial effect of Mixed after one usable signal but omits later adjustment of that weight.

Give Before, Mixed and Half the same type of information.
Use the [pre-contact cue](../ordinary-passes/attempt.ts) from each player's own last four attempts in the same episode.
Compare the defender's velocity at the opening with its velocity after 400 ms.
A change of more than 0.1 m/s is a positive signal.
A missing view or any touch by that time leaves the signal unavailable.
Count missing attempts in the four-play window but give them no likelihood.
For Mixed, multiply each prior weight by the chance of each available cue under that hypothesis, normalize and average the three reaction probabilities.
This adds one possible explanation for noisy evidence.
It uses no labels, identities, scores, future sightings, hidden reaction times or outcomes of alternative actions.

Choose the earliest best forecast among the same eleven approach starts from 0 to 1 s at 100 ms intervals.
All sixteen attempts count, including the first.
Create one memory per policy, episode and condition.
Reset the physical world at every attempt.
Use the existing contact simulation for each distinct chosen start on an opening with the same defender response.
Reusing an identical trajectory cannot give another player access to the observation.
Measure starting immediately, waiting 100 ms and the live forecast as additional references.

## Unfamiliar groups

Each episode uses the same sixteen openings and random draws in six conditions.
In the first group, defender reactions take 100, 300, 500 or 700 ms.
In the second, they take 50 to 750 ms in steps of 100 ms.
These durations were absent from practice.
The earlier study used the same duration families, so only the episodes are new here.

* A persistent opponent favors early or late responses with equal initial odds and chooses that family with probability 0.80.
* A switching opponent reverses the bias before attempt 8, 10 or 12 without warning.
* An independent opponent has even odds on each attempt.

## Decision rule

A reception means the teammate controlled the pass within the six-second possession.
Within each group and condition compute the paired difference in reception rate per full episode.
Report the mean and a 95% interval of 1.96 sample standard errors across episodes.
Do not count matched conditions or attempts as additional independent episodes.

Require all four lower bounds above zero.

1. Mixed improves on Before against independent reactions in each unfamiliar group.
2. Mixed improves on Neutral against persistent opponents in each unfamiliar group.

Passing these checks would show a reduction in the cost of assuming a habit and a remaining benefit when a real habit exists.
It would not establish equivalence to Neutral on independent opponents.
Report Mixed versus Neutral on independent opponents and Mixed versus Before on persistent opponents to quantify both sides of the tradeoff.
Compare Mixed with Half separately on both measures.
This describes how much simply giving recent evidence less weight can explain.
The decision rule alone cannot establish that the passer recognizes the kind of opponent.
Report mean squared prediction error, changed starts, rescues and losses, quick and clean receptions, missing sightings and choices against immediate play.
Clean means the teammate received the pass without any defender touch.
Quick means the teammate gained control within two seconds of the strike.
Report the switch and the following four attempts separately.
All other comparisons are descriptive.
Do not promote a timing policy from this 2v1 experiment.

## Splits and cost

| Stage | Inclusive opening seeds | Use |
|---|---|---|
| Pilot | 78000000-78000255 | Compare the original choices and audit information boundaries. |
| Development | 78020000-78024095 | Replay 256 episodes at two batch sizes. |
| Validation | 78030000-78038191 | Check 512 episodes with the frozen method. |
| Confirmation | 78100000-78355999 | Score 16,000 episodes with the reviewed validation and reserved range. |

Use one low-priority CPU worker for at most 30 minutes per phase.
Use the existing weights without training, tuning or fitting any other parameters.
Freeze the protocol, code, calibration, policy and physics before validation.
Require the same first decisions, legal starts, probabilities in range, complete episodes, correct signal timing and replay agreement.
Require at least one change of start between Mixed and Before with an independent opponent in each group.
Check that unavailable evidence occurs and that at least one prior is updated in each group.
Make these checks independent of whether any policy wins.
Publish and review validation before reserving the entire confirmation range.
Replay the signed summary without reusing cached episodes.
