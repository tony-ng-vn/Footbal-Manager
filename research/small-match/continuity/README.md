# Can two teams keep the ball moving?

Start with [the 64-game check](../confirmation/README.md) and [what helped players meet a moving ball](touch.md). The notes below describe the earlier versions.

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

## Kickoff eligibility

The [portable runtime](https://github.com/tony-ng-vn/Footbal-Manager/commit/2084252) changed the baseline before this comparison. Using it on 1–24, 18 of 20 post-goal kickoffs had at least one non-taker still across halfway even after allowing for 6 m/s travel since the previous frame. All 44 kickoffs began with a carry.

The referee now checks positions during the approach and the strike. The taker hears only that the restart must wait. Everyone runs back under the usual movement constraints. A player can try to kick early without moving the ball. This addresses positioning only. It does not implement all laws of the game.

| Starts | Controller | Early kickoffs / all kickoffs | Live seconds per minute | Longest restart | Audit errors |
| --- | --- | ---: | ---: | ---: | ---: |
| 1–24 | Original | 18 / 44 | 50.7 | 5.60 s | 0 |
| 1–24 | Wait for halfway | 0 / 42 | 49.6 | 5.40 s | 0 |
| 57–104 | Wait for halfway | 0 / 86 | 49.4 | 5.15 s | 0 |

Scores affect the number of restarts. The minute includes time spent returning to position. Node and Chromium also agreed on the full replay including each player's observations for seeds 1, 42 and 77.

## Giving the next touch to another player

In the first 24 development games, all 42 kickoffs at `3c03a44` were carries. Simply removing carries led to shots on 80 of 99 kickoffs. This is a small pitch with no keeper. A teammate behind the taker may also be out of view.

A restart now gives the player time to turn, look for an outlet and consider a pass backwards. The same movement, sight and contact limits still apply. Once the ball moves, the taker offers support and other players ignore that person in the race to the ball. The referee makes the restriction public until somebody else touches it. This is an explicit simplification. An accidental deflection remains possible. There is no automatic foul or guaranteed pass.

On 80 further openings (105–184) both sides used each version in turn. Each row covers all 80 minutes with the same motor. These are development measurements.

| Per version | Before | With the change |
| --- | ---: | ---: |
| Kickoff decisions, carry / pass / shoot | 157 / 0 / 0 | 0 / 147 / 13 |
| Restarts where the taker made the next contact | 39 | 0 |
| Direct from restarts | 56 / 136 | 156 / 366 |
| Direct in open play | 114 / 636 | 119 / 646 |
| Mean live time per minute | 49.16 s | 47.63 s |
| Shots / goals | 341 / 80 | 369 / 82 |
| Audit errors | 0 | 0 |

The extra 105 direct passes include **100 from restarts**. Open-play improvement is unproven. The ball is live about 1.5 seconds less each minute. Ten goals came directly from a restart, a limitation to watch on this keeperless pitch. At this revision, seed 42 begins with #8 checking behind him and eventually passing to #9. The score changed from 1–1 to 0–0. The entire recording, including the six views, agreed between Chromium and Node on 1, 42, 77 and 79.
