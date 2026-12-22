# 07 · Finishing against a keeper with a leg that obeys its limits

Branch `utkarsh/finishing-vs-keeper`. Game: finishing drill, then open play. Workers: 1.

## Question

A trained forward tripled the ordinary player's direct goals, but most of its extra goals needed more leg travel than the trial leg has, and nobody was in goal.
How much of the gain survives a legal swing and a goalkeeper?

## What we know

- [Experiment 004](../../../intelligence/finishing-004/README.md): on 3,667 new 3v3 chances the match-trained forward scored 519 direct goals, equal extra drill practice 294 and the ordinary game 166.
- [The component study](../../../intelligence/finishing-004/components.md): 62 of the 66 goals only the match player scored began with a strike outside the trial leg's travel budget. The trial leg travels 0.11 to 0.59 m ahead of the runner, accelerates at up to 110 m/s² and brakes at up to 130 m/s², which allows at most 7.557 m/s relative to the runner. Those are trial assumptions from [the feasibility test](../../../contact/feasibility.md).
- The drill had no goalkeeper. The whole-minute test was blocked by a collision that pushed a player out of bounds.
- The trainer is PPO in [train.py](../../../intelligence/finishing-004/train.py) driving a Node arena in [arena.ts](../../../intelligence/finishing-004/arena.ts). Open-play practice uses an evolution strategy in [open_play.py](../../../intelligence/finishing-004/open_play.py). That code is pinned to an older engine by [snapshot.mjs](../../../intelligence/finishing-004/snapshot.mjs).
- Main has since gained ankle and heel changes ([ankle.ts](../../../../src/small-match/ankle.ts)). Check what the current engine already limits before adding anything.
- The 11v11 keeper plays with feet from [decisions.ts](../../../../src/eleven/decisions.ts). Full-size goals are 7.32 m.

## Method to start from

1. Audit first. On the current engine, measure what share of strikes by the ordinary player and by the archived forward exceed the trial budget.
2. Make the limit part of the research arena as a constraint on the swing the body can supply. The same limit applies to the ordinary and the learned player. Do not add a second penalty elsewhere.
3. Add the existing keeper brain on a full-size goal. Starts: a moving ball 8 to 20 m out, with and without a chasing defender.
4. Train PPO with a curriculum under the limit, starting from the ordinary player's behaviour. Reward is a goal.
5. Train the same forward without the limit as an ablation. The gap between the two is the size of the old exploit.

## Evaluation

- Primary: direct goals on held-out starts for the ordinary player, the legal learned forward and the unlimited learned forward, with the keeper present.
- Report first contacts, powered strikes, shot speed and the share of strikes inside the budget.
- Vary the keeper's starting depth and the defender's distance as held-out conditions.
- Transfer: open-play chances in 3v3 as in [the earlier test](../../../intelligence/finishing-004/open-play.md), on the current engine, with the audit.

## Ladder and media

Ladder over PPO updates by conversion rate, with the ordinary player and the unlimited forward as fixed rungs.
Clips: the same chance three ways. Ordinary player, unlimited forward, legal forward. A keeper save and a finish into the corner.

## If the first result is null

A legal forward that only matches the ordinary player is a result worth stating.
Then look at what the limit removed: shot speed, or shooting from positions that needed a long swing.
Let the forward learn the approach, not just the strike, so it can supply speed from the run.
