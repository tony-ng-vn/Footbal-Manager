# Local policy study 1

Freeze before collection on 47ec894a (engine 591e3b7f). Use Node 26.15.0 in the tactical assistant worktree with at most six low-priority simulation workers in the shared compute slot. No network, no Fireworks, no paid work. This study uses development data only. Leave the low block and all final ranges untouched.

## Openings and labels

Attempt 64 training seeds from 1100010000, 16 familiar validation seeds from 1160010000 and 16 changed validation seeds from 1160020000. These consecutive ranges exclude the pilot. Every branch of an opening belongs to one split. Keep kickoff parity. In each four seeds coach the possession team twice then intensity twice by exchanging whole team configs. In the changed panel exchange peripheral and lead for the opponent's numbers 7 and 11 after choosing sides. Exclude no losses. Record missing proposals by the 120-second deadline without replacement.

Use the pilot's first real proposal and menu. The small menu can accept that support or line suggestion or hold. The wider menu adds the same bounded positive and negative press, directness and width changes. Keep the setting for seven minutes. Verify every pre-action prefix. Store the shared pre-action state and all eight outcomes separately. Use the pilot's five-minute proxy for training and evaluation. Retain one minute, three minutes and the separate following two minutes as diagnostics. Track actual goals separately. See protocol.md for scoring.

## Frozen comparison

For each menu train a greedy policy tree of depth at most two. Choose splits that maximize the sum of five-minute scores attainable with one fixed action per child. Require at least ten training openings per child and positive gain. Break ties by feature, ascending threshold and menu order. No parameter tuning. Use only numeric fields of the compact state, encoding possession as ours or theirs and missing age as 30. Exclude run identifiers, prefix, seed, split, opponent identity and all outcomes from features. Train each leaf on all counterfactual outcomes within it, never on validation data.

Compare to hold, accept, accepting with five agreeing readings, best training constant and best training action per phase. Select the strongest rule by training mean per menu before reading validation results. Compare each tree to its selected rule and the wide tree to the small tree on identical seeds. Report each panel separately with paired seed bootstrap and normal 95 percent intervals, wins, losses, ties, realized goal difference and hindsight ceilings. Require both intervals above zero in both panels and no aggregate goal regression per panel to call a repeatable gain. These are exploratory comparisons, not tests of full games. Do not choose a new model after opening validation.

## Coverage extension before fitting or scoring

Only 13 of the first 47 completed training attempts contained a proposal. A worker and main-process replay matched on two misses and the pilot control. A depth-two tree needs at least 40 eligible rows for four leaves. Before fitting either tree or opening any validation outcomes, add a fixed 128 training attempts and 48 more per validation group, immediately following the original ranges. Do not replace missing cases. Keep both the original fixed comparison and this larger comparison, using identical learning and scoring code. Collectors may finish in any order. Sort by seed before fitting. No other changes to the choices, evaluation or criteria. Combined totals are 192, 64 and 64 attempts.
