# Can two teams keep the ball moving?

At [e26c3ea](https://github.com/tony-ng-vn/Footbal-Manager/commit/e26c3ea), the six players can already play a minute. Each uses a separate view and memory with the same hand-written decisions. No neural network controls this match. The [engine](../../../src/small-match/engine.ts) owns contacts, restarts and scores. The viewer can replay the resulting positions independently of the Body Lab's rig and animation work.

## What we can build on

| Drill | What happened | Implication for six players |
| --- | --- | --- |
| [001 · When to start](../../intelligence/README.md) | Waiting helped by 72 receptions in 1,200 starts against a committed defender and cost 101 against an immediately reactive one. | Vary the opponent and check how the decision fails. |
| [002 · Looking again](../../intelligence/stopping/README.md) | 5,830 receptions in 8,000 starts versus 5,707 going immediately. The opening plan alone got 5,825. [Choosing strength](../../intelligence/power/README.md) added 161 in a separate matched comparison with limits on the swing. | Check what the body actually did and what time the receiver had to react. |
| [003 · Revising the run](../../intelligence/experiment-003/adaptation/README.md) | 76 extra receptions in 8,000 starts included **46 fewer clean passes**. [Competitive training](../../intelligence/experiment-003/crossplay/README.md) was sensitive to the opponent. | Separate intended football from deflections and loose-ball recoveries. |

## First minute and next comparison

The [audit](../evaluation/protocol.md) reproduced seeds 1–12 exactly. There were 126 passes, 27 direct completions, 61 shots, 15 goals and 84 changes of settled control in open play. A direct completion requires a teammate to take control within two seconds, with no other player touching it and at least two metres to the first touch. It can miss good slow passes or first-time play. It does not check that the teammate was the intended target.

Two issues are visible already. After the goal in game 8, play restarts at 38.91 s with a player still over eight metres into the opposing half. In game 2 at 32.90 s, yellow #8 sees two options and chooses #9, who is much closer to an opponent. Blue gets the ball. We don't know whether turning to #7 would have helped.

1. Get restart positions right without moving players by hand. Check dead time and freedom of play.
2. Trace pass choices, physical contact and the next player's touch. Try one change at a time on the same starts with unchanged body limits. Compare against the original opponent on **both** sides. Count direct deliveries per minute as well as per attempt, losses, shots, time in play and any stuck matches. Avoid picking a controller by score alone.
3. Watch actual minutes. Test a frozen change on unused development openings. Leave the [coordinator's confirmation](../confirmation/protocol.md) separate. Keep research code out of gameplay.

The management UI, full match, long-term player growth and training method are still open.

## What is worth borrowing?

- [Google Research Football](https://github.com/google-research/football/blob/3d9e754720a95621bba6475c4d3b0d56fe919014/gfootball/scenarios/academy_pass_and_shoot_with_keeper.py#L23-L39) isolates a short drill. Use small situations to diagnose failures, then keep playing after the turnover in the match.
- [Inkling](https://github.com/alishobeiri/inkling-football/blob/0b8b9009aa49054d430f9682730e39ef40bcc025/training/counterfactual_teacher.py#L37-L100) replays alternatives from the same state and checks the original branch. Keep [fresh comparisons](https://github.com/alishobeiri/inkling-football/blob/0b8b9009aa49054d430f9682730e39ef40bcc025/docs/HARD_EVALS.md#L5-L32) separate from interesting examples.
- [MAPPO](https://github.com/marlbenchmark/on-policy/blob/de66d7a4b23fac2513f56f96f73b3f5cb96695ac/onpolicy/config.py#L190-L194) separates a shared policy from a training-time value estimate. Players could share a network while seeing different things. [VMAS football](https://github.com/proroklab/VectorizedMultiAgentSimulator/blob/9658bc56e886f96e4b62033e5df009eccb92122b/vmas/scenarios/football.py#L29-L106) can reward chasing the ball and advancing it. Check the actual game against unfamiliar opposition before drawing conclusions about teamwork.
- Compare simple rules, selection among variants and learning from self-play on the same physical task. [Nick Baumann's post](https://x.com/nickbaumann_/status/2131796222448894131) returned HTTP 403 during review. Specific training details remain unverified.
- [Seven real matches](../../intelligence/experiment-003/evidence/README.md) support testing forecasts from recent movement. Tracking alone cannot say what the player saw or which alternative pass would have worked.
