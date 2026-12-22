# Which part of the plan moved the chances?

Exchanging the five numerical instructions switched the shot leader on all 24 matched comparisons.
Exchanging only the starting formation or only the role instructions never switched it.
The same result holds for open-play strikes inside the opponent's box and distinct visits by attackers.
These 24 comparisons are four combinations in **six** known seeds, not 24 independent seeds.
They describe this particular pair of plans.

The [protocol](formation-plan.md) came before the 48 complete matches were assembled.
The [eight-way results](factor-report.json) include every seed.
Here 0 leaves the original assignment alone, and 1 exchanges that component between the sides.
K sets the numbered positions at kickoffs.
R sets duties and the attack and defence positions.
V sets width, line, pressure, directness and support.
The ordinary coaches remain active.
Each row aggregates seeds 83167 and 2201 to 2205 with the same squads and starting ends.
The first number always refers to the home side.

| K R V | Shots | Goals | Open pass contacts by a teammate inside the final third | Open pass contacts by a teammate in the box | Box visits |
| --- | ---: | ---: | ---: | ---: | ---: |
| 0 0 0 | 7 / 77 | 2 / 15 | 87 / 718 | 3 / 62 | 9 / 157 |
| 0 0 1 | 78 / 4 | 12 / 1 | 589 / 109 | 47 / 1 | 162 / 5 |
| 0 1 0 | 1 / 86 | 0 / 6 | 115 / 612 | 0 / 60 | 10 / 165 |
| 0 1 1 | 49 / 5 | 6 / 0 | 647 / 130 | 42 / 2 | 106 / 18 |
| 1 0 0 | 7 / 46 | 0 / 4 | 146 / 618 | 2 / 31 | 19 / 128 |
| 1 0 1 | 83 / 9 | 8 / 1 | 579 / 126 | 52 / 3 | 163 / 7 |
| 1 1 0 | 2 / 60 | 1 / 10 | 134 / 562 | 8 / 42 | 6 / 140 |
| 1 1 1 | 61 / 1 | 4 / 0 | 614 / 141 | 33 / 2 | 103 / 17 |

## What changed within a seed

For each game subtract away shots from home shots.
Then subtract the original margin from the exchanged margin, holding both other inputs fixed.
The V exchange added 7 to 41 shots to that margin over the 24 comparisons.
It added 22 to 64 distinct attacking visits to the box by the same definition.
Open-play strikes inside the box changed by 33 to 221 in the same direction.
Even the slowest-changing seed, 2201, gained 14 shots on average across its four comparisons.
The observed result begins well before the final kick.

The other changes matter to the size of the imbalance.
Exchanging K moved the shot margin by -9 to +23, and R by -15 to +15.
R reduced the average box-strike margin on all six seeds, but four of the 24 individual comparisons moved it the other way.
The winning team, the shot leader and the side making the most passes need not coincide.
For example, after changing only V on 2203 the home side had 15 shots and the away side had none.
In 2204 the same change produced 9 and 0 despite a score of 1-0.

First contact counts use the first physical arrival within four seconds.
A visit ends at the next physical touch outside the area, a break in play or four seconds without contact.
The ball can change teams while still in the area.
See [the pass definition](retention.py) and [how visits were counted](factor-score.py).

## Repetition and limits

[Renaming role labels](factor/000n/83167/passed.json) and [reconstructing the full swap](factor/111/83167/passed.json) reproduced their earlier 83167 matches with matching frame, event, path, coaching and final hashes.
The other 36 games used the same [recorder](match-check.mjs) and [input changes](factors.mjs) on the frozen Joint build.
The first direct reload of the saved score failed because Python pairs are tuples in memory and JSON stores them as arrays.
The [strict reload check](factor-audit.py) recomputed the results and allowed exactly those 180 list-versus-tuple differences in the field named pairs.
No value changed.

[The next comparison](values-plan.md) uses new seeds to try one numerical exchange at a time.
The present result cannot pick out a single setting or establish the right value for real football.
