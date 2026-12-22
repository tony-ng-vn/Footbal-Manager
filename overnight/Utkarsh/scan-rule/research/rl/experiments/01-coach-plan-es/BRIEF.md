# 01 · Can evolution teach the possession side to create chances?

Branch `utkarsh/coach-plan-es`. Game: 11v11. Workers: 3.

## Question

The reference possession side keeps the ball and almost never shoots.
Can a search over the coach's plan fix that against the frozen pressing side, and does a league of evolving plans climb a ladder?

## What we know

- On main at `f56db29`, 36 fifteen-minute openings (seeds 101–118, each with the two sides listed in both orders) gave the possession side 3 shots and the pressing side 67. Pass strikes were 3,562 and 3,095.
- Eight full matches (seeds 1–8) ended 0–2, 0–0, 0–2, 0–3, 0–1, 0–0, 0–0, 0–0. The possession side scored no goals.
- These seeds are development evidence now. Use your own block for anything scored.
- A plan is five numbers (`width`, `line`, `press`, `direct`, `support`) plus role anchors in [coaching.ts](../../../../src/eleven/coaching.ts). The in-game coach also moves `support` by 3 m and `line` by 4 m on touchline evidence.
- `direct` enters the pass value in [decisions.ts](../../../../src/eleven/decisions.ts): room is weighted `1.75 − 1.2·direct` and progress `0.09 + 0.15·direct`. A shot is worth `base + 0.18·min(metres, 20)` with `base = 10.8 − 0.6·range − 5·(1 − opening)` from [player.ts](../../../../src/small-match/player.ts).
- A full match runs at roughly 16–29 times real time per core. Goals are rare, so shots carry most of the signal.

## Trace the cause first

Before any search, find where the possession side's attacks end.
Swap one ingredient at a time between the two reference plans: the five numbers, the in-possession anchors, the out-of-possession anchors, the duties.
Log, for the player on the ball in the final third, whether a shot was considered, its utility and the utility of the chosen option.
If the drought comes from the decision rule and no plan number can reach it, report that, propose the smallest general fix as a separate candidate and keep the search for what the numbers do control.

## Method to start from

1. Evolution strategy or cross-entropy search over the five numbers for the possession side against the frozen pressing side. Common seeds for every candidate, both orders of the sides.
2. Fitness from actual events: shot difference per fifteen minutes plus goals. Pre-register the weights. Do not reward passes, possession or positions.
3. Widen the space only if the numbers saturate: the coach's two response offsets and thresholds, then anchors for the front five. TeamSpec exposes `planValues` and `roles`. The response constants would need one small optional parameter.
4. Plan league: alternate best responses for the two sides for a few rounds. Every accepted plan enters the ladder. Pre-register how a short match with no goals is scored.

## Evaluation

- Final: at least 24 fresh seeds in both orders, fifteen minutes or longer, against the frozen pressing side and against the research-only `lowBlock` plan from the foundation panel. That plan has only had short runs, so check it over a full half first.
- Report shots, shots conceded, goals, pass strikes and possession share for both sides, plus coach adjustments.
- Decision rule to register: shot difference improves with an interval clear of zero and shots conceded do not rise.
- Run two or more full ninety-minute matches with the frozen winner as the transfer check.

## Ladder and media

Ladder over plan generations in 11v11.
Clips: the same seed with the reference plan and the tuned plan, on a window of at most sixty seconds that ends in a shot or goal for the possession side.
A before and after shot map makes a strong card.

## If the first result is null

Check whether fitness noise drowns the signal and add seeds before generations.
Try one-number sweeps to find the lever, then search locally.
Consider that the pressing side's plan, not the possession side's, sets the shot count.

## Promotion

A winning plan is a configuration change to the reference side.
Put it in its own commit and list any test that pins the old fixture.
