# 02 · Can a player learn which pass is worth playing?

Branch `utkarsh/pass-choice-value`. Game: 3v3 to train, 11v11 to check. Workers: 1.

## Question

The player on the ball ranks shots, carries and passes with hand-written scores.
Can a learned correction to those scores win more, judged on what happens to the team afterwards and not on whether one pass arrives?

## What we know

- `chooseKick` in [player.ts](../../../../src/small-match/player.ts) scores each option as `benefit − cost − 5·risk`. The optional `value(belief, option, facts)` hook replaces `benefit`. Facts carry the base score, distance, arrival point, travel time and the receiver's sighting.
- The 3v3 game uses no `value` hook. The 11v11 side supplies a hand-written one in [decisions.ts](../../../../src/eleven/decisions.ts).
- In 64 one-minute games only 146 of 688 open-play passes were direct receptions ([confirmation](../../../small-match/confirmation/README.md)). There is room.
- Earlier small models that judged one decision at a time matched immediate play or lost on unfamiliar opponents ([history](../../../experiments/README.md)).
- 3v3 yields about 1.2 goals per minute, enough to train on match results.

## Method to start from

1. Residual value: `base + f(features)`, zero at the start so the first policy is the baseline.
2. Features from the private belief only: option kind, distance, travel time, progress to goal, receiver sighting age, space at the arrival point, pressure on the ball carrier, field zone.
3. Start linear. The learned weights are the explanation and make a good chart. Add a small hidden layer only if the linear model saturates.
4. Train with an evolution strategy on paired goal difference per minute with sides swapped. Then try a policy-gradient variant that samples among options and is rewarded by the team outcome over the next ten seconds. Keep whichever wins on selection seeds.

## Evaluation

- Primary: goal difference per 3v3 minute against the baseline on final seeds, sides swapped.
- Also direct receptions, turnovers, shots, and the same against the held-out support profiles.
- Mixed games: learned team against baseline team in both colours, and learned against learned.
- Transfer: wrap the built-in 11v11 hook with the frozen correction and compare shots, goals and receptions on fifteen-minute openings in both orders. Expect the features to need the pitch size and attack direction.
- Exploit audit on every arm.

## Ladder and media

Ladder over training generations in 3v3.
Clips: same seed, same opponent, the first decision where the learned player picks a different option and what followed.
Chart: learned weights against zero.

## If the first result is null

Measure the ceiling: on recorded decisions, branch the top three options and see how often another choice changes the next ten seconds.
If the ceiling is small, the ranking is not the bottleneck. Say so and look at which options are offered.
