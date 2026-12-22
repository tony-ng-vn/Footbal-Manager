# What the five tactical instructions did

[Open the interactive map](<../Shot map.html>) and choose One setting.
Changing how directly the teams pass had a repeatable effect on which team reached shooting positions.
Both teams changed at once.
The test cannot tell a manager what the best setting would be for just one squad.
The plans update during play, so this includes the effects of later coaching.

## Four new seeds before selecting a candidate

In [the first panel](values-result.json), each row uses the same four seeds, 9898100 to 9898103, on Joint.
Each of the five single exchanges holds the kickoff places, role duties and all four other numbers constant.
The home value is exchanged with the away value at kickoff.
There are nine configurations on each seed, counting the two reversed controls.
Counts below are team totals, with home first.
The last column counts seeds in which both the shot margin and open-play box-strike margin moved towards home.
A margin is the home count less the away count.
An improved margin need not take the lead.

| Exchange | Shots | Box strikes | Goals | Home led on shots | Both margins improved |
| --- | ---: | ---: | ---: | ---: | ---: |
| Nothing | 4 / 33 | 70 / 237 | 1 / 5 | 0 | - |
| Width, 1.04 and 1 | 3 / 30 | 55 / 259 | 1 / 5 | 0 | 1 / 4 |
| Defensive line, 1 and 3 m | 5 / 31 | 31 / 299 | 0 / 6 | 0 | 1 / 4 |
| Pressure, 0.64 and 0.86 | 10 / 13 | 228 / 102 | 3 / 1 | 1 | 4 / 4 |
| Directness, 0.32 and 0.65 | 11 / 3 | 161 / 40 | 5 / 1 | 2 | 4 / 4 |
| Support, 1 and 0 m | 2 / 24 | 54 / 174 | 0 / 2 | 1 | 2 / 4 |
| All five | 41 / 0 | 323 / 5 | 3 / 0 | 4 | 4 / 4 |

With starting positions and roles already exchanged, swapping all five values changed shots from 4 / 60 to 37 / 3.
Both margins moved towards home in all four repeats under each arrangement.
The [selection rule](values-plan.md) broke the tie between pressure and directness by the median change in shot margin.
The two values were +5.5 and +9 respectively.
Only the latter was selected for a fresh test.
This design cannot establish that pressure is less important.
The no-change 83167 control matched the full event, position, frame, coaching and final-state digests.

## Four different seeds after selection

The [retest](values-confirm.json) used 9898104 to 9898107 under exchanged kickoff positions and roles.
The last pair changes directness when the other four numerical settings have already been exchanged.
Both comparisons use the same four starts.
They are eight paired comparisons, with only four new seeds.
Open-play box strikes include passes and carries as well as shots.

| Other four | Shots before | Shots after | Box strikes before | Box strikes after | Both margins improved |
| --- | ---: | ---: | ---: | ---: | ---: |
| Unchanged | 0 / 40 | 16 / 7 | 26 / 321 | 140 / 66 | 3 / 4 |
| Exchanged | 2 / 13 | 47 / 3 | 28 / 146 | 310 / 31 | 4 / 4 |

| Seed | Change in shot margin alone | Change in box margin alone | Shot change with other four | Box change with other four |
| --- | ---: | ---: | ---: | ---: |
| 9898104 | +14 | +112 | +11 | +73 |
| 9898105 | 0 | +24 | +15 | +178 |
| 9898106 | +14 | +93 | +13 | +81 |
| 9898107 | +21 | +140 | +16 | +65 |

The direction met the three-of-four rule in both contexts.
At 9898105 directness alone left the shot score at 0 / 4.
On 9898104 and 9898107 exchanging the other four without directness produced no shots by either team over 90 minutes.
There were 1063 and 1077 pass attempts respectively.
These results do not establish improved football, a universal tactic, or a direct effect on finishing.

## Mechanism

In [the pass evaluation](https://github.com/tony-ng-vn/Footbal-Manager/blob/fa0d8af952a83b95c6d4e3617247448be6d6aa90/src/eleven/decisions.ts#L618-L635) changing directness from 0.32 to 0.65 increases the weight on progress from 0.138 to 0.1875.
It reduces the value of open space beyond the receiver from 1.366 to 0.970.
The calculation can prefer another target, even when the same player sees the same scene.
That new pass competes with a carry and a shot after [preparation and risk costs](https://github.com/tony-ng-vn/Footbal-Manager/blob/fa0d8af952a83b95c6d4e3617247448be6d6aa90/src/small-match/player.ts#L193-L211).
The directness term never adds a goal or modifies the flight of a released ball.
The [one-tick controls](crossover-notes.md) demonstrate the first change on a recorded player.
The [territory analysis](territory-notes.md) tests which passages of play changed.
It cannot isolate the cause of every subsequent touch.

## Recheck

The [scorer](value-score.py) validates the frozen inputs, fixture differences, file digests, events and 108001 frame samples.
Run it without --save for the first panel, then with --confirm to recheck the second.
The two saved reports matched repeat calculations.
The [independent map check](shot-audit.mjs) also re-read all 100 event streams and validated the entries and shots they display.
Each setting code is defined in the [map notes](shot-map-notes.md).
