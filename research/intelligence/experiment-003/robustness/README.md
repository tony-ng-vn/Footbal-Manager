# Small shifts change which passes work

The frozen opening plan beat the best constant by 35 receptions per 1,000 original starts.
The extra observation at 250 ms added eight more, with 22 wins and 14 losses against that plan.
Its gain of 0.80 percentage points had a paired 95 percent interval of [-0.38, 1.98].
It missed both parts of the [registered screen](protocol.md).
Only three of the 22 wins still beat the plan after shifting the defender 10 cm in both directions.

## Original openings

The [fresh check](fresh.txt) kept every opening from 3610000 through 3610999 with the original hidden run from defenseFor.
All four policies started immediately and every opening produced a pass.
The constant used pair 12, which requests a turn away from the defender twice.
The plan and update shared the initial choice, cue time and 100 ms motor delay.
The update reached its cue 919 times and changed the second request 290 times.
Clean receptions exclude all defender touches.
Direct receptions also require the receiver as the next contact and at least 32 cm estimated horizontal clearance from the defender's centre.

| Policy | Received | Clean | Direct | Defender control | Loose | Attack retained |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Immediate | 731 | 650 | 531 | 180 | 72 | 748 |
| Best constant | 800 | 679 | 548 | 94 | 91 | 815 |
| Opening plan | 835 | 687 | 568 | 81 | 77 | 842 |
| One update | 843 | 683 | 576 | 70 | 80 | 850 |

The constant beat immediate play by 6.90 points [4.39, 9.41].
The plan beat the constant by 3.50 points [1.71, 5.29] with 60 wins and 25 losses.
The update beat immediate play by 11.20 points [8.52, 13.88] with 156 wins and 44 losses.
Of those 156 wins, 122 followed defender contact and 51 involved a stopped ball at the receiver's first touch.

## What survived?

Each row compares update with plan after fresh inference on that position.
Minus and plus move only the defender along the signed normal to the pass line, preserving facing, velocity and prior run.
Near and far move only the passer along the line as a proxy for footing.
The simulator has no plant foot.
The crossed panel reuses the same 1,000 openings against all five runs, including the sampled run.
Intervals use [paired differences](../../stopping/paired.ts) averaged within each opening separately for each row and panel.

| Position | Main wins / losses | Points [95 percent interval] | Crossed wins / losses | Points [95 percent interval] |
| --- | ---: | ---: | ---: | ---: |
| Original | 22 / 14 | +0.80 [-0.38, 1.98] | 104 / 71 | +0.66 [0.13, 1.19] |
| Defender -10 cm | 21 / 16 | +0.50 [-0.69, 1.69] | 110 / 79 | +0.62 [0.09, 1.15] |
| Defender +10 cm | 23 / 16 | +0.70 [-0.52, 1.92] | 108 / 71 | +0.74 [0.22, 1.26] |
| Passer 5 cm nearer | 24 / 10 | +1.40 [0.26, 2.54] | 91 / 58 | +0.66 [0.20, 1.12] |
| Passer 5 cm farther | 32 / 15 | +1.70 [0.36, 3.04] | 131 / 85 | +0.92 [0.35, 1.49] |

Across both defender shifts, the update still received on five of its 22 original wins and still won on three.
Seven turned into a loss under at least one shift, five even with unchanged command pairs.
Compared with the original, the update changed its opening or final pair on 257 starts at -10 cm and 251 at +10 cm.
Across both passer shifts, nine still received and five still won.
In the crossed panel only 11 of 104 original wins survived both defender shifts and 18 survived both passer shifts.
The plan's advantage over the constant stayed positive on average under every shift, but just 17 of its 60 main wins survived both defender shifts.
The shifted comparisons share openings and are diagnostic.

## What counted as a gain?

On the main comparison the defender touched the ball next on 19 of 22 wins and 10 of 14 losses.
The other three wins and four losses were clean but passed within 32 cm of the defender's centre by the [audit estimate](../audit/audit.ts).
No newly gained or lost reception was direct.
Across all 1,000 starts the update lost four clean receptions and added eight direct receptions.
All 11 direct gains and three direct losses came from plays where both policies already received the ball.
The direction also split in the crossed panel, with 17 fewer clean receptions and 30 more direct ones.
These results do not establish deception or realistic body clearance.

Two sampled openings illustrate the contact model.

- On 3610017 with a 16-tick run, the plan kept pair 12 and the update chose 13 in both positions.
  Each policy reproduced its own kick exactly after the -10 cm shift.
  After the defender's first touch, the update's ball speed fell from 4.48 m/s in the original play to 0.62 m/s in the shifted play.
  Control switched from the receiver to the defender, while the plan switched the other way.
- On 3610112 with a 12-tick run, both policies kept pair 17 and recorded a clean reception.
  At 0.60 seconds the ground ball was 3.70 cm from the defender's centre and 40.94 cm from the effective boot centre.
  The [solver](../../../../src/possession.ts) separates player bodies but checks ball contact against one boot with a combined contact distance of 21 cm.
  The audit's interpolated minimum of 3.55 cm is distinct from this sampled frame.

## Reproduction

The separate [pilot](pilot.txt) had four wins and six losses against the plan on 100 original openings.
It prompted the stopped-ball count before the fresh check.
All 20,000 fresh mirror comparisons matched on commands, touch order, finish and scores, with no touch differences above 1e-9 after reflection.
The runner verified the frozen checkpoint and checked opening plans across hidden runs.
One low-priority Node 26.15.0 process took 3.59 seconds for the pilot and 32.54 seconds for the fresh check.

Run from the repository root in Bash with the local agent-process launcher.
The wrapper sources cloud/env.sh and confines the arena's generated module to temporary storage here.

```bash
set -o pipefail
dir=research/intelligence/experiment-003/robustness
bash "$dir/run.sh" test
bash "$dir/run.sh" pilot | cmp "$dir/pilot.txt" -
bash "$dir/run.sh" fresh | cmp "$dir/fresh.txt" -
```

The text files give integer counts and express paired differences as fractions, with NA for zero observed variance.
The paired differences are rounded to six decimals, so a signed zero is zero.
The four contact categories partition gains or losses.
The last two counts within each group are nested subsets for defender contact next and zero speed before the receiver's first touch.
The bothWin count requires the same strict advantage under both shifts, while bothReceive allows ties.
The fixedReversal count requires a loss with both policies' command pairs unchanged from the original.
The allClean and allDirect counts require a strict win at all three positions with that quality on each.
Reversal traces give the position, policy, opening and final pairs, control, finish tick and logged touches with time and speeds before and after impact.
