# What survived a change of opponent?

The attacker learned a useful delay against one defender.
Against immediate defense that delay cost passes, and neither form of competitive practice preserved the original gain.
Rewarding the defender for winning the ball helped compared with training only to deny a reception.
Immediate defense still won more balls against all ten odd delays and the live Experiment 002 attacker.

The [protocol](protocol.md) and [evaluator](confirm.ts) were committed before testing 10,000 fresh openings.
All comparisons change one player at a time unless both rivals are explicitly paired.
A0 means the passer starts approaching immediately.
D0 resumes normal defense immediately, while D12 keeps running for 12 ticks (600 ms).
The numbers after A and D are delays in ticks of 50 ms.

## Fixed opponents

Each row compares fixed practice with acting immediately on the same 4,000 openings.
Gains and losses count openings where the event changed.
Differences and approximate paired 95% intervals are in percentage points.

| Event | Immediate | Fixed | Gains | Losses | Difference | Interval |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Reception against D12 | 3490 | 3607 | 234 | 117 | +2.925 | +2.01 to +3.84 |
| Reception against D0 | 1628 | 1524 | 4 | 108 | -2.600 | -3.11 to -2.09 |
| Denial against A0 | 2372 | 2440 | 112 | 44 | +1.700 | +1.09 to +2.31 |
| Defender control against A0 | 1999 | 1973 | 78 | 104 | -0.650 | -1.31 to +0.01 |

The reception gain against D12 and the denial gain against A0 both exceeded one point with a positive lower limit.
Clean receptions rose by 116 against D12 and fell by 15 against D0.
Against A0, the fixed defender left 81 more balls loose and the attack retained 55 fewer.
Denying a reception includes loose balls and recoveries by the passer.

## Cross-play and forgetting

Latest practice uses only the most recent rival.
History keeps every previous rival and uniform practice gives equal weight to each constant timing.
The ten learned defenders in the [primary results](primary.json) implement only two different rules.
Uniform practice, all four history rounds and latest rounds 1 and 3 give D0 in every bin.
Latest rounds 2 and 4 use exactly the fixed defender table.
It continued running for 800 ms on 328 openings and chose D0 elsewhere.
Latest rounds 1 and 3 also have identical attackers, as do rounds 2 and 4.
The [checks](crossplay.test.ts) compare the tables themselves.
These equivalent policies add no independent evidence.

The three middle columns show receptions against every distinct learned defense and the original trainer.
The final column changes the defender with the attacker.

| Attacker | Delayed starts | D12 | D0 | Fixed defense | Paired defender | Paired receptions |
| --- | ---: | ---: | ---: | ---: | --- | ---: |
| Immediate | 0 | 3490 | 1628 | 1560 | D0 | 1628 |
| Fixed | 1175 | 3607 | 1524 | 1456 | Fixed | 1456 |
| Uniform | 337 | 3560 | 1604 | 1536 | D0 | 1604 |
| Latest 1 | 823 | 3502 | 1513 | 1803 | D0 | 1513 |
| Latest 2 | 495 | 3483 | 1627 | 1559 | Fixed | 1559 |
| Latest 3 | 823 | 3502 | 1513 | 1803 | D0 | 1513 |
| Latest 4 | 495 | 3483 | 1627 | 1559 | Fixed | 1559 |
| History 1 | 1353 | 3588 | 1473 | 1764 | D0 | 1473 |
| History 2 | 1427 | 3574 | 1474 | 1765 | D0 | 1474 |
| History 3 | 919 | 3513 | 1581 | 1633 | D0 | 1581 |
| History 4 | 695 | 3494 | 1623 | 1555 | D0 | 1623 |

Against the same D12 trainer, round four lost 124 receptions with latest-only practice and 113 with history compared with fixed practice.
The paired declines were 3.10 points (2.18 to 4.02) and 2.825 points (1.96 to 3.69).
The latest-only pair gained 46 receptions from round 1 to 2, yet its attacker lost 244 against the same fixed defense.
Both players switched actions on 328 openings per round after round 1.
Rounds 3 and 4 repeated rounds 1 and 2 exactly.

| Practice | Attacker lost receptions | Defender lost denials |
| --- | --- | --- |
| Latest | 244 against fixed defense from round 1 to 2 | 290 against the round 1 attacker from round 1 to 2 |
| History | 210 against fixed defense from round 2 to 4 | 68 against A0 from fixed practice to round 1 |

These are the largest declines against previously practiced opponents.
They are descriptive and round four remains the endpoint.

## Transfer to unfamiliar timings

Each entry below is the change in receptions from A0 on the same 2,000 new openings.
All attackers lost against at least one timing.
Even uniform practice, up 0.15 points on average, lost 19 passes against D2.

| Attacker | D2 | D6 | D10 | D14 |
| --- | ---: | ---: | ---: | ---: |
| Fixed | -75 | -101 | -22 | +59 |
| Uniform | -19 | -4 | +9 | +26 |
| Latest 1 and 3 | -80 | -163 | -57 | +96 |
| Latest 2 and 4 | +2 | -42 | -16 | 0 |
| History 1 | -105 | -166 | -25 | +134 |
| History 2 | -103 | -180 | -40 | +132 |
| History 3 | -30 | -81 | -2 | +51 |
| History 4 | -2 | -60 | -10 | +9 |

The fixed attacker's average change was -1.74 points (-2.33 to -1.15).
For the fixed defender, denial fell by 6.92 points (5.91 to 7.93) and control by 7.225 points (6.19 to 8.26) across the ten odd timings.
The [transfer results](transfer.json) average within an opening before estimating uncertainty and report each rival separately.
The live Experiment 002 attacker can watch the defender while waiting and is scored separately throughout.

## Does rewarding control help?

The [reward test](reward.json) uses a separate 4,000 openings and two defenders trained on identical data.
The signed score rewards winning control as well as stopping the reception.
Both defenders chose only 0 and 800 ms actions.
The signed reward switched 166 choices from 800 ms to immediate in two adjacent bins.
Those bins cover projected distances of about 15 to 27 cm from the passing lane, estimated before either player moved.
The denial-only defender here trained on different openings from the primary fixed defender.

| Defense against A0 | Defender control | Receptions | Clean | Attacking retention | Loose |
| --- | ---: | ---: | ---: | ---: | ---: |
| D0 | 1921 | 1710 | 1448 | 1798 | 281 |
| Denial-only | 1869 | 1664 | 1424 | 1756 | 375 |
| Signed | 1936 | 1673 | 1428 | 1767 | 297 |

Signed gained control 74 times and lost it seven times against denial-only, up 1.675 points (1.24 to 2.11).
In all 81 changes of control, the successful defender made the first logged touch after the pass.
The 74 gains replaced 38 receptions and 36 loose balls.
The seven losses became five receptions and two loose balls.
Across all starts, signed allowed nine more receptions (+0.225 points, -0.27 to +0.72) and left 78 fewer balls loose.
Against D0 the control gain was only 15 balls (+0.375 points, -0.18 to +0.93).

The table keeps both samples separate and reports changes in counts.
The first two columns compare fixed defense with D0 on the transfer sample.
The last two compare signed control with each baseline on the reward sample.

| Attacker | Denials vs D0 / 2000 | Controls vs D0 / 2000 | Signed vs denial / 4000 | Signed vs D0 / 4000 |
| --- | ---: | ---: | ---: | ---: |
| A1 | -80 | -90 | +24 | -105 |
| A3 | -143 | -152 | +119 | -165 |
| A5 | -168 | -171 | +136 | -190 |
| A7 | -165 | -169 | +140 | -186 |
| A9 | -158 | -154 | +132 | -178 |
| A11 | -157 | -156 | +124 | -172 |
| A13 | -144 | -146 | +120 | -165 |
| A15 | -134 | -142 | +113 | -164 |
| A17 | -120 | -138 | +106 | -152 |
| A19 | -115 | -127 | +103 | -144 |
| Live 002 | -41 | -66 | +73 | -58 |

Signed gained 2.79 points of control (2.34 to 3.24) over denial-only across odd timings.
The gain against A1 was only 0.60 points.
Against live 002 the gain was 1.825 points (1.38 to 2.27), while the loss to D0 was 1.45 points (0.87 to 2.03).
Against the learned attackers, signed won 67 or 116 more balls than denial-only depending on the checkpoint.
The scores and paired changes for each are in the reward report.

## Limits and reproduction

All results concern a single pass with exact sightings, one effective boot and a six-second deadline.
They give no evidence about full matches or physical realism.
Intervals are pointwise for frozen policies.
Every opening counted and every trial began with a pass by #8.
In each JSON report, scores are indexed by attacker then defender.
`intercepted` means sustained defender control.
`retained` includes receptions and `clean` excludes any defender touch.
Deltas are fractions and a null interval means zero observed variance.

Run from the repository root with Node 24 or newer.
The default run compares all three reports byte for byte.
Only an explicit `--save` replaces the reports.

```bash
source cloud/env.sh
study=research/intelligence/experiment-003/crossplay
node --test --test-concurrency=1 "$study/crossplay.test.ts"
~/.local/bin/agent-process run --name fm003-cross-verify --ttl 1200 -- nice -n 14 node "$study/confirm.ts"
```

One low-priority Node 26.15.0 process on an Apple M4 Pro scored 1,694,000 policy pairings with 158,206 physical replays.
It reused identical action pairs only within the same opening.
The primary, transfer and reward runs took 8.68, 4.80 and 6.61 seconds.
The full rerun matched in 18.94 seconds and peak memory across both runs was about 195 MiB.
