# 04 · Press or cover after losing the ball

Branch `utkarsh/press-or-cover`. Game: 3v3, with an 11v11 check. Workers: 1.

## Question

After a turnover the nearest player can chase the ball or drop into cover.
A hand-written rule based on seeing a covering teammate failed its registered test.
Can a learned choice win the ball back more often without conceding more danger?

## What we know

- [The pressing study](../../../small-match/pressing/README.md) let a chasing player switch to the existing cover instruction for one second after a turnover.
- Against the usual opponent: 948 recoveries against 959 for the current controller in 1,793 windows, with 20 more windows containing danger. Against unfamiliar shapes: 996 against 991. It failed the rule on both panels.
- The rule changed 466 windows on the usual panel, gaining 54 recoveries and losing 65. The decision matters. The rule chose badly.
- [choice.ts](../../../small-match/pressing/choice.ts) defines the eligible decision. [match.ts](../../../small-match/pressing/match.ts) restores memories, legs, boots and the ball so both choices can be played from the same instant. [window.ts](../../../small-match/pressing/window.ts) scores the five-second window.
- In 11v11 the same decision lives in `closeDown` and the `press` number of the plan.

## Method to start from

1. Use the matched continuations to play both choices from each eligible decision. That gives the true difference for that state at low cost.
2. Fit a small model of that difference from the chaser's private belief: distances and sighting ages of the ball, the rival on it, teammates and other opponents, own speed and heading, position relative to the own goal.
3. Close the loop. A policy that changes one decision changes the next. Re-collect under the current policy for a few rounds, then fine-tune on whole windows with policy gradient or an evolution strategy.
4. Reward: recovery in five seconds against opponent shot and opponent goal. Pre-register the weights. Do not reward the choice itself.

## Evaluation

- Mirror [the registered protocol](../../../small-match/pressing/protocol.md): recoveries, opponent shot, easy forward pass, dangerous progress, opponent goal and any danger per window, clustered by opening seed.
- Usual and unfamiliar opponents, both sides.
- Decision rule: more recoveries with an interval clear of zero on the usual panel and no increase in any danger on either panel.
- Whole-minute check: goal difference and shots with the policy on for the full game, not only the first second.
- Transfer: map the learned choice onto the 11v11 `closeDown` path for a small paired comparison of recoveries and shots conceded.

## Ladder and media

Ladder over collection rounds.
Clips: the same turnover played both ways, chase beaten by one pass beside cover winning the second ball, and the reverse.

## If the first result is null

Check the oracle: how many windows have a better choice at all, and how much would always picking it gain.
Extend the decision beyond one second or to the second-nearest player if the oracle says the window is too narrow.
