# 03 · Pass now or wait, learned over whole possessions

Branch `utkarsh/release-timing-ppo`. Game: 3v3. Workers: 1.

## Question

At the start of a swing a player can go, delay, or reconsider.
A model trained one decision at a time did not help.
Does training on whole games, where the player lives with its earlier waits, do better?

## What we know

- The `release(view, plan)` hook in [player.ts](../../../../src/small-match/player.ts) returns `go`, `delay` or `reconsider`.
- [The release study](../../../small-match/release/README.md) trained on 9,760 replayed opportunities. On 4,309 new decisions it rescued five direct receptions and spoiled nine. Always going scored 453, the best model 454.
- Only 749 of 9,760 opportunities had a different outcome across actions. In the test 143 situations could have been rescued and the model found five.
- The longest repeated deferral was 1.5 seconds. That study's own conclusion: practice should include the consequences of previous decisions.
- Its features and trials are in [policy.ts](../../../small-match/release/policy.ts) and [trials.ts](../../../small-match/release/trials.ts). Reuse them where they fit.
- In the 2v1 drill, waiting helped against one defender habit and lost against immediate reactions.

## Method to start from

1. Proximal policy optimization over full one-minute games. One shared policy for the three teammates. Bias the first policy heavily to `go` so it starts as the baseline.
2. Observation: the earlier study's body and context features plus time already waited and time until the nearest sighted opponent can arrive.
3. Reward from actual events: direct reception, turnover, goals for and against. Pre-register the weights. Never reward waiting.
4. Opponents: the baseline, then the held-out support profiles mixed in.
5. A low-dimensional control: an evolution strategy on a two or three threshold rule (wait when the lane risk is high and pressure is far). If this beats the network, prefer it.

## Evaluation

- Primary: direct receptions per team-minute and goal difference against always going, on final seeds with sides swapped.
- Report the pressure subset, the count and length of deferrals, turnovers and shots.
- Held-out support profiles, and trained against trained.
- Exploit audit, with rapid contacts watched closely because waiting near the ball can pin it.

## Ladder and media

Ladder over policy updates.
Clips: same seed, the learned player holds the swing for a beat and the lane opens, beside the baseline striking into the defender.
Include one clip where waiting costs the ball.

## If the first result is null

Measure the ceiling in closed loop: an oracle that branches go and delay at each opportunity and takes the better ten-second outcome.
If the oracle gains little, timing at the release is not the bottleneck in 3v3 and the honest result is that the lever is small.
If the oracle gains a lot and the policy does not, the features are missing the cue. Add the defender's change of velocity and try again.
