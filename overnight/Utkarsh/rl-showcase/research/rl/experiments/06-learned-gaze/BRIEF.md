# 06 · Can a player learn where to look?

Branch `utkarsh/learned-gaze`. Game: 3v3 first, then wherever vision matters. Workers: 1.

## Question

Gaze can move independently of the torso.
A gaze model trained in the 2v1 drill did nothing for the 3v3 team.
Does training gaze inside the game, on team results, help?

## What we know

- The `attention(view, action)` option in [player.ts](../../../../src/small-match/player.ts) returns a world bearing. [gaze.ts](../../../../src/small-match/perception/gaze.ts) limits reach to 105 degrees from the torso and 400 degrees per second.
- [The 3v3 integration](../../../receiver-scanning/integration/results.md): 2,816 matched games, learned gaze 1.262 direct receptions per minute against 1.260 for torso vision and 1.256 for ball tracking. It turned 8.7 times per player-minute for no clear gain.
- [The anticipation follow-up](../../../receiver-scanning/anticipation/README.md): most of a large 2v1 gain came from movement, not from gaze.
- The 11v11 side already uses hand-written looks: over the shoulder when receiving, infield when dribbling, at the cover when pressing.
- The 3v3 pitch is 32 by 22 m. Most things are visible most of the time.

## Measure the ceiling first

Give one team perfect all-round vision in a research-only sensor and compare it with torso vision on paired seeds.
If perfect vision does not move goal difference or receptions in 3v3, no gaze policy can, and the experiment moves to a setting where sight is scarce: the full pitch, or a larger small-sided pitch.
Report this ceiling whatever it shows.

## Method to start from

1. A discrete choice of what to look at: straight ahead, the ball, the stalest opponent, the stalest teammate, the nearest opponent, over either shoulder. The motor of the gaze stays as it is.
2. Observation: sighting ages, the current action, distance to the ball, time since each option was last looked at.
3. Shared policy trained on team results in full games with PPO, and an evolution strategy control on a small rule.
4. Reward: goals for and against. A small turning cost may be registered. Do not reward looking.

## Evaluation

- Primary: goal difference per minute and direct receptions against torso vision and against ball tracking, final seeds, sides swapped.
- Report turns per player-minute and the share of decisions made on a stale ball.
- Held-out opponents.
- In 11v11, replace the hand-written looks with the learned policy on fifteen-minute openings in both orders, and compare with the hand-written looks and with torso only.

## Ladder and media

Ladder over updates with torso, ball tracking and perfect vision as fixed rungs.
Clips: the receiver's view cone on the same seed, glancing over the shoulder and turning away from pressure, beside the baseline receiving blind.

## If the first result is null

That is a likely and useful answer if the ceiling is low.
Then show where sight does matter and how much, and train there.
