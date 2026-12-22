# Who gets close enough to shoot?

The shot advantage follows the plan.
Moving a squad to the other end leaves the imbalance intact.
Swapping both game plans reverses it on all six seeds, both on the reviewed code and with [Joint](../Joint.patch).
This rejects a purely fixed shirt, side or starting-end explanation for these fixtures.
Teams can still have smaller side and order effects.
The same six seeds are reused throughout.

## Six 90-minute games in each row

All numbers list the home side first.
"Box touches" counts open passes whose first physical contact within four seconds is by a different teammate inside the attacking box.
A pass can start inside the box.
There is no requirement to secure the ball.
"Box strikes" includes non-shot open play strikes.
See [predeclared questions](crossover-plan.md), [counting code](cross-score.py) and [per-seed evidence](crossover.json).

| Version | Intervention | Shots | Goals | Passes | Box touches | Box strikes |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Original | None | 6 / 56 | 3 / 10 | 3564 / 2902 | 5 / 55 | 115 / 326 |
| Original | Reverse ends | 3 / 50 | 1 / 3 | 3514 / 2968 | 3 / 46 | 76 / 307 |
| Original | Exchange plans | 59 / 1 | 7 / 0 | 2858 / 3565 | 52 / 2 | 308 / 24 |
| Joint | None | 7 / 77 | 2 / 15 | 3603 / 2953 | 3 / 62 | 41 / 455 |
| Joint | Reverse ends | 9 / 65 | 0 / 8 | 3404 / 2984 | 5 / 53 | 79 / 429 |
| Joint | Exchange plans | 61 / 1 | 4 / 0 | 2996 / 3513 | 33 / 2 | 319 / 50 |

The ordinary home plan can generate many passes without generating proximity to goal.
In the default Joint games only 87 home and 718 away open passes were first met by teammates in the final third.
Swapping plans moved the respective counts to 614 and 141.
The difference is visible upstream of the shooting calculation.
This comparison changes starting positions, role instructions and several manager values at once.
[The next test](formation-plan.md) separates those changes.

## What does one instruction change?

The [single-setting runs](one-score.json) use seeds 9898000 through 9898031 with Joint and identical roles on both arms.
Each comparison changes one side only.
The pressure settings are 0.64 and 0.86.
Directness uses 0.32 and 0.65.
The baseline side starts at its reference value and switches to the other value for the alternative.
For the first 20 seconds, compare the first different requested target, facing or swing.
Allow four seconds to observe the next physical contact.
See [the sampler](one-setting.mjs), [observations](one-score.py) and [the individual intervention protocol](request-plan.md).

| Side and setting | Physical request changed | Same moment, action label changed | Different team touched next | No early request change but different 24 s digest |
| --- | ---: | ---: | ---: | ---: |
| Home pressure | 29 / 32 | 2 | 0 | 2 |
| Home directness | 20 / 32 | 5 | 0 | 5 |
| Away pressure | 29 / 32 | 1 | 1 | 2 |
| Away directness | 20 / 32 | 9 | 2 | 1 |

One different request occurred in 98 of the 128 comparisons.
At that first difference there was one affected player, identical prior body and ball paths and no earlier change of action label.
Only three of those 98 comparisons had a different side make the next physical contact.
One comparison had no such contact within four seconds on either arm.
These are repeated comparisons within 32 starts.
They cannot estimate an effect on winning over a season.
The digest includes decisions and other recorded state as well as motion.

## A choice can precede its first visible effect

In [9898021](touch-branches-early.json) at 18.45 s, Home 11 chooses to get behind the ball for a pass to Home 8 or for a carry.
Both are labelled chase.
The motor requests first diverge at 19.25 s.
Changing directness for decision 369 alone reproduces the alternative 24 s output digest.
Changing it at every decision except 369 reproduces the original.
Changing it at 385 alone is too late.
This case was selected after looking at the 32 starts.
It tests a possible mechanism, not how often a manager will see it.

In [83167](touch-branches-pilot.json) at 10.75 s, Home 10 asks to pass to Home 2 under the original plan.
Raising directness makes him wait for a pass to Home 8.
In the first case Home 10 strikes at 10.90385 s and Away 8 touches at 11.525 s.
In the second, Away 8 touches at 11.07242 s and Home 10 next touches at 11.33086 s.
Changing decision 215 alone reproduces this reversal, though subsequent output differs from both full-length settings.
At 3.05 s [a pressure change](touch-branches-hold.json) moves Home 7's target by 0.33 m without changing who reaches the ball next.
[9898001](touch-branches-awaypress.json) and [9898022](touch-branches-awaydirect.json) are counterexamples to any claim that only the home side can change the next touch.

The [one-tick intervention](touch-branches.mjs) changes a coaching input inside a disposable export only.
The baseline with a sham hook and the all-times alternate with its hook reproduce the original two digests in every case.
This is evidence of timing and carried intent inside the current engine.
A live manager control still requires game integration.
Source locations on fa0d8af include src/eleven/decisions.ts lines 207, 515 and 633-634, and src/small-match/player.ts lines 416-438.
