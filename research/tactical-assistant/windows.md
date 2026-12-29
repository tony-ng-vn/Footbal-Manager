# Can an early tactical change beat a simple rule?

**Pause for D3 speed calibration.** Neither shallow tree reliably beat its training-selected rule or the tree using the original observations. The wider menu sometimes helped, but its tree lost to a simple rule on average in both held-out groups. The comparison did not meet the [decision threshold](windows-protocol.md). No Fireworks training, inference, or evaluation was run. The study used the local engine at 591e3b7f and cost $0 in service charges.

## What changed on the pitch

The earlier [local study](baseline.md) only branched when the coach wanted to change something in the first two minutes. That yielded nine defensive decisions in 320 attempts. For this [predefined comparison](windows-protocol.md), a coverage check on twelve new training seeds came first. All three line threats occurred after that old cutoff, at 3:55, 5:00 and 6:58.

The new sampler assigns one of four situations to each seed. It waits for the first eligible reading in our half between 2:01 and 8:00. Both coaches run normally until that moment. A proactive window has no immediate threat for that phase. A threatened line can mean a run is available even if nobody has received the ball behind it. This is a deliberately balanced sample of opportunities. It cannot estimate their natural frequency.

The narrow menu can hold or apply the relevant instruction, bringing support 3 m closer in build-up or dropping the line 4 m when defending. The wide menu also lets the coach raise or lower pressing or directness by 0.12, or width by 0.08. Each choice lasts seven minutes and the opposition can react. A press increase during build-up can matter when possession changes.

## Coverage

| Group | Seeds | Usable | Threat behind | Under pressure | Proactive defence | Proactive build-up |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Training | 64 | 63 | 15 | 16 | 16 | 16 |
| Familiar opponent | 24 | 22 | 4 | 6 | 6 | 6 |
| Changed opponent | 24 | 23 | 5 | 6 | 6 | 6 |

All four misses were assigned threats that never qualified. They remain in the [dataset](study2) without replacement. The 108 decisions produced 864 branches, including 360 branches on 45 held-out seeds. The shipped coach would have held at every sampled tick. Its one-decision reference and the five-reading reference therefore coincide with holding. We did not compare seven minutes of normal coaching against a model that can keep adapting.

On the 45 held-out decisions, short options were known in 36 and a press had resolved in 28. Only four had a recent controlled breach, even though nine had a current line threat. Changing the opponent exchanged two players' peripheral and lead abilities. Seeds also differ across groups, so the effect of that exchange alone cannot be identified.

## What the trees learned

The [frozen model](study2/model.json) was trained on 63 decisions. All policies saw identical match prefixes. The state included three new observations.

- The latest count of accessible short passes was known in 51 training decisions. Zero and unknown were stored separately.
- There was a resolved press in 40 decisions. An escape required controlled progress of at least 5 m and relief from pressure within eight seconds.
- In nine decisions, opponents had recently controlled the ball beyond the line. A split isolating those cases would violate the ten-example minimum per leaf.

Both depth-two trees first asked whether any recent pressure episode had a known outcome. The actual fraction escaped, number of outlets and breach count never became splits. That first split could reflect how much recent build-up we saw. There is no evidence here that either tree learned to distinguish good escapes from poor ones.

The narrow tree then used elapsed time or the age of the oldest of up to six recent build-up readings. With no resolved press, the wide tree took the phase instruction for a recent build-up history of at most six seconds and increased pressing otherwise. With a resolved press it added width deep in our half and increased directness elsewhere. A missing build-up history was coded as 30 seconds.

For each menu the strongest training rule chose a fixed action by possession. The narrow rule brought support closer with our ball and held with theirs. The wider rule increased pressing with our ball and increased directness with theirs. The other references include always holding, taking the phase action, the actual shipped trigger at the decision, requiring five agreeing readings, the best constant, and a hand-written pressure and space rule. A separate comparison uses the prior study's fixed pressing rule.

## How to read the results

The main score is mean live ball progress plus net shots per minute and half the net controlled box entries per minute over five minutes. An extra shot adds 0.2. Goals are counted separately. Each row compares two policies on the same seeds. Positive differences favor the first policy. Intervals use 2,000 bootstrap samples of whole seeds. The [complete results](study2/results.json) also give normal intervals, one- and three-minute scores, the separate final two minutes and every decision.

| Five-minute comparison | Opponent | Mean | 95% interval | Better / tied / worse | Net goal change |
| --- | --- | ---: | --- | ---: | ---: |
| Two-toggle tree vs phase rule | Familiar | +0.036 | -0.139 to +0.216 | 5 / 12 / 5 | -1 |
| Two-toggle tree vs phase rule | Changed | -0.048 | -0.159 to +0.059 | 3 / 14 / 6 | -1 |
| Wider tree vs phase rule | Familiar | -0.151 | -0.381 to +0.092 | 2 / 8 / 12 | +2 |
| Wider tree vs phase rule | Changed | -0.025 | -0.235 to +0.181 | 7 / 8 / 8 | 0 |
| New vs original inputs, two toggles | Familiar | +0.051 | -0.050 to +0.185 | 3 / 17 / 2 | 0 |
| New vs original inputs, two toggles | Changed | -0.064 | -0.161 to +0.014 | 2 / 16 / 5 | 0 |
| New vs original inputs, wider menu | Familiar | -0.013 | -0.198 to +0.185 | 7 / 7 / 8 | +2 |
| New vs original inputs, wider menu | Changed | +0.041 | -0.152 to +0.229 | 8 / 11 / 4 | +2 |
| Wider vs two-toggle tree | Familiar | -0.071 | -0.356 to +0.205 | 8 / 3 / 11 | +1 |
| Wider vs two-toggle tree | Changed | +0.095 | -0.129 to +0.304 | 12 / 2 / 9 | +1 |
| Wider vs two-toggle phase rule | Familiar | +0.115 | -0.200 to +0.412 | 13 / 0 / 9 | -2 |
| Wider vs two-toggle phase rule | Changed | +0.073 | -0.195 to +0.353 | 10 / 0 / 13 | 0 |

The wider tree gained 0.127 over its rule in training. In validation even the direction depended on the horizon. Against the changed opponent, it led by 0.188 at one minute and 0.102 at three, then trailed by 0.025 at five. All the held-out intervals above include zero, as do the normal intervals. The wider tree's goal difference improved by two in each group against the original inputs. With limited goals and no consistent five-minute gain, that is worth recording but insufficient to clear the threshold.

## Where the decisions helped or hurt

Mean five-minute tree advantage over its own phase rule by situation follows. Each cell has only four to six independent decisions.

| Situation | Two toggles, familiar | Two toggles, changed | Wider, familiar | Wider, changed |
| --- | ---: | ---: | ---: | ---: |
| Threat behind | -0.103 | +0.207 | -0.079 | -0.008 |
| Under pressure | -0.099 | -0.167 | +0.163 | +0.283 |
| Proactive defence | -0.054 | -0.033 | -0.058 | -0.472 |
| Proactive build-up | +0.353 | -0.156 | -0.605 | +0.100 |

Under pressure the wider tree had positive averages in both groups. Proactive defence went the other way. These small groups are descriptive. No new rule was selected from them.

On familiar seed 1160030004, more direct play yielded two shots and a goal while pressing led to two opposition shots and a goal conceded. That one reversal accounts for the entire net goal advantage of the wider tree over its phase rule in that group. On 1160030012, widening instead of pressing allowed three shots instead of none. On changed seed 1160040008, pressing produced no shots for us and one against, while more direct play produced five for us and none against. Both branches stayed scoreless.

This was a single sustained decision per match on the pre-calibration engine. Running speed affects the projected races to short passes and the space runners can reach behind a defence. Revisit the evidence after calibration before treating the patterns as gameplay advice. The final holdout is untouched.

[Reproduce the comparison locally](windows-replay.md).
