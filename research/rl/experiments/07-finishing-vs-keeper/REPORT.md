# Can a forward learn to finish against a keeper with a leg that obeys its limits?

**Yes. On 4,000 fresh chances against the game's goalkeeper, with every leg held to 7.557 m/s relative to the runner, the learned forward scored 618 direct goals and the ordinary player 210: 15.5% of chances against 5.3%, a paired difference of +10.2 points (95% interval +9.0 to +11.4, 531 chances gained and 123 lost).**
It stays in research: the leg limit is a trial rule in the research arena and not in the game, so nothing here is ready to ship.

The first trained striker beat physics, not the keeper. Four results stand behind that sentence.

- **The archived striker is level with the ordinary player once a keeper is in goal.** 224 direct goals against 223 on 2,000 chances. Nine in ten shots by either of them need a swing the trial leg cannot make.
- **A forward trained here with no leg limit scores 1,110 of the same 4,000 chances, and 2,002 of its 2,186 shots are outside the limit.** Put the same weights on the legal leg and it scores 618. The 492 goals in between belong to the leg, not the player.
- **The legal forward's gain survives.** Pooled over three held-out conditions it is +7.3 points (+6.6 to +8.0, 839 chances gained and 179 lost). With every chance that contains a contact burst thrown out for both players it is still +8.0 points (+6.9 to +9.1). In whole 3v3 minutes, where it never trained, a side with the learned finish beats the ordinary side by 0.08 goals a game (+0.05 to +0.12).
- **What it learned is where to put the ball.** The ordinary player's shot starts on a line that passes 0.6 m from the keeper. The learned forward's passes 1.5 m from him.

*Correction, 24 December 2026 (RL code audit, [AUDIT.md](../../evals/audit/AUDIT.md)): the strict count is computed per arm. A chance with a burst scores nothing for the arm whose own episode had the burst, and the other arm keeps its goal. It does not throw the chance out for both players, as this report says in three places. The numbers below are the per-arm count and reproduce exactly. Throwing a chance out for both arms when either has a burst gives +7.0 points on the familiar final starts (+6.0 to +8.0) and +5.0 pooled over the held-out conditions (+4.4 to +5.5). Both are still clear gains, and the verdict does not use this count. One sentence does change: with the same chances dropped for both, the legal forward and the unlimited forward on the legal leg are level (legal minus unlimited +0.5 points, -0.5 to +1.5), so the unlimited forward is ahead by 1.5 points only on the per-arm count. See [Correction](#correction-24-december-2026).*

## Expectation

Written and committed before any final score.

- **Question.** One forward, a moving ball 8 to 20 m from a full-size goal, the 11v11 goalkeeper and sometimes a chasing defender. When every leg on the pitch can add at most 7.557 m/s to the runner's own speed, can a learned forward score more than the ordinary player? And how much of an unlimited learned forward's gain is the unlimited leg?
- **Hypothesis.** The limit takes about 3.6 m/s off a standing shot, so the ordinary player's shots reach the keeper too slowly. A forward that arrives at the ball still running can supply the missing speed from the run, and can shoot before the keeper and the defender close. I expect the legal learned forward to lift direct goals from about 5% to at least 8% of chances (+3 points or more). I expect the unlimited learned forward to score more than the legal one. The gap between them is the size of the old exploit.
- **Change.** A learned correction to the request the hand-written forward already makes, every 200 ms: up to 1.5 m of body target along and across the pitch, up to 0.5 rad of facing, and the swing speed moved towards full or towards none. Inputs are 34 numbers from the forward's private belief (own motion, the ball, the keeper and nearest defender as last seen) and its own hand-written request. A zero correction is exactly the ordinary player, and training starts there.
- **Baseline.** The ordinary player: the game's 11v11 forward ([`squadBrain`](../../../../src/eleven/decisions.ts), shirt 9) with the same leg limit, on the same chances.
- **Primary metric.** Direct goals per chance: the ball crosses the goal line after the forward made every touch. Higher is better. All goals, first contacts, powered strikes, shot speed and the share of strikes inside the leg budget are reported beside it.
- **Opponents.** The game's 11v11 goalkeeper and defender, unchanged. Training and selection use the familiar condition: keeper starting at 0.6 to 1.2 times his own preferred step off the line, a chasing defender on half the chances starting 4 to 8 m from the ball. Held out, never trained or selected on: keeper starting on his line (0.1 to 0.4), keeper starting far out (1.5 to 2.0), and a defender always present starting 2.5 to 4 m from the ball.
- **Seeds.** Experiment 7's block only. Train 700,000,000 to 749,999,999: run `k` uses the million starting at `k` × 1,000,000, the audit used 740,000,000 to 740,001,999 and the plumbing test 745,000,000 to 745,001,023. Selection and ladder 750,000,000 to 750,000,999. Validation 760,000,000 to 760,001,999, reused between rounds. Final 770,000,000 to 770,003,999, scored once after freezing. Demo 780,000,000 onward for clips.
- **Decision rule.** A win needs the paired difference in direct goals per chance, legal learned forward minus ordinary player under the same limit, to have both its normal and its bootstrap 95% interval above zero twice: on the fresh final starts in the familiar condition, and pooled over the three held-out conditions (one chance per seed). If either interval includes zero it is a null. If both are below zero it is a loss. The unlimited forward is an ablation and cannot win anything. Whatever the verdict, at least two improvement rounds are run and logged first.
- **Budget.** One simulation worker, about three hours, up to about 500,000 chances (roughly 30,000 simulated minutes).

## Before training: what does the current engine already limit?

Nothing in the current motor limits the swing relative to the runner. The prepared boot speed is an absolute 12 m/s along the facing, whatever the body is doing. So the audit asked how often a strike needs more than the trial leg from [the feasibility test](../../../contact/feasibility.md) can supply: 7.557 m/s relative to the runner.

2,000 development chances (740,000,000 to 740,001,999), keeper present, familiar condition, no training involved. [`audit.json`](audit.json) has every number.

| Forward | Leg | Direct goals | All goals | Shots | Shots inside the budget | Ball speed off the boot |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Ordinary player | unlimited | 223 | 284 | 1,100 | 99 (9%) | 15.4 m/s |
| Archived 004 forward | unlimited | 224 | 267 | 939 | 87 (9%) | 15.3 m/s |
| Ordinary player | trial limit | 97 | 148 | 1,093 | all | 11.8 m/s |
| Archived 004 forward | trial limit | 108 | 158 | 942 | all | 11.8 m/s |

- **Nine in ten shots were outside the budget**, for the ordinary player as much as for the archived forward. The runner is moving at about 1.2 m/s at the strike, so a 12 m/s boot asks the leg for more than 10 m/s.
- **The archived forward's advantage did not survive the keeper.** With a goalkeeper on a full-size goal it scored 224 direct goals against the ordinary player's 223 (paired difference +0.05 points, 95% interval −1.7 to +1.8). It was trained on a 4 m goal with nobody in it, so this is a transfer test it was never built for.
- **The limit costs the ordinary player more than half its goals**: 223 to 97 (−6.3 points, −7.4 to −5.2, 0 gained and 126 lost). The game's own finishing leans on the same swing.

The limit used from here on is one rule in the research motor: the boot speed a player can publish is capped at 7.557 m/s plus the runner's own speed along the swing. It applies to the forward, the keeper and the defender alike. There is no accuracy or scoring penalty anywhere.

## Results

Final starts 770,000,000 to 770,003,999, scored once, after the forwards were frozen and committed at `cca6c63`. A direct goal is a ball that crosses the goal line after only the forward touched it. Both players in this table have the leg limit. Differences are in points (direct goals per 100 chances), paired by chance. Every number is in [`results.json`](results.json).

| Panel | Chances | Ordinary player | Legal learned forward | Paired difference | 95% interval | Gained / equal / lost |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| Familiar keeper and defender | 4,000 | 210 | 618 | +10.2 | +9.0 to +11.4 | 531 / 3,346 / 123 |
| Held out: keeper starts on his line | 4,000 | 222 | 688 | +11.7 | +10.4 to +12.9 | 590 / 3,286 / 124 |
| Held out: keeper starts far out | 4,000 | 191 | 572 | +9.5 | +8.3 to +10.7 | 497 / 3,387 / 116 |
| Held out: defender starts close | 4,000 | 20 | 48 | +0.7 | +0.3 to +1.1 | 43 / 3,942 / 15 |
| Pooled held-out | 12,000 on 4,000 starts | 433 | 1,308 | +7.3 | +6.6 to +8.0 | 839 / 2,982 / 179 |
| Transfer: whole 3v3 minutes, goal difference per game | 1,000 openings, 3,000 games | 0.00 | +0.08 | +0.08 | +0.05 to +0.12 | 380 / 342 / 278 |

There is no head-to-head row in the drill: the forward plays the keeper, not the ordinary player. The transfer row is head to head. A side whose players use the learned finish scored 0.44 goals a game and conceded 0.35 against an ordinary side, from both ends of each opening. Two ordinary sides on the same openings scored 0.35 each. Both sides have the legal leg. The correction is active only while a player's own plan is a shot at goal ([`transfer.ts`](transfer.ts), [`logs/transfer.json`](logs/transfer.json)).

By the registered rule this is a win. The normal and the bootstrap interval are both above zero on the familiar final starts (bootstrap +9.0 to +11.5) and pooled over the held-out conditions (bootstrap +6.7 to +8.0). Where the keeper starts barely matters. A close defender does: with a defender starting 2.5 to 4 m from the ball, neither player scores more than about once in a hundred chances, and the gain is 0.7 points.

- **A chance that improved:** start 770,000,001. The ordinary player shoots at 1.46 s at 11.8 m/s and the keeper gets to it. The learned forward shoots at 1.28 s at 14.3 m/s, running at 2.8 m/s, and scores at 2.31 s.
- **A chance that got worse:** start 770,000,086. The ordinary player carries, shoots at 1.71 s and scores at 3.25 s. The learned forward shoots at 0.79 s from two metres further out with no run-up, at 7.7 m/s, and the keeper takes it.

### The three arms

The same 4,000 final starts, familiar condition ([`logs/final-familiar.json`](logs/final-familiar.json)). A shot is a strike with the boot moving at 6 m/s or more.

| Forward | Leg | Direct goals | All goals | Shots | Shots the trial leg could make | Ball speed off the boot | Run at the shot |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Ordinary player | legal | 210 | 309 | 2,234 | all | 11.8 m/s | 1.2 m/s |
| Legal learned forward | legal | 618 | 692 | 2,027 | all | 12.8 m/s | 2.4 m/s |
| Unlimited learned forward | unlimited | 1,110 | 1,166 | 2,186 | 184 (8%) | 15.9 m/s | 1.5 m/s |
| Ordinary player | unlimited | 493 | 598 | 2,252 | 189 (8%) | 15.5 m/s | 1.2 m/s |
| Unlimited learned forward, made to play on the legal leg | legal | 618 | 688 | 2,178 | all | 12.2 m/s | 1.4 m/s |

| Comparison | Paired difference | 95% interval | Gained / lost |
| --- | ---: | --- | --- |
| Unlimited learned forward minus legal learned forward | +12.3 | +10.9 to +13.7 | 697 / 205 |
| Unlimited learned forward minus ordinary player, both unlimited | +15.4 | +14.0 to +16.9 | 808 / 191 |
| What the limit costs the ordinary player | −7.1 | −7.9 to −6.3 | 3 / 286 |
| Legal learned forward minus ordinary player with the unlimited leg | +3.1 | +1.8 to +4.5 | 436 / 311 |
| Unlimited learned forward on the legal leg minus ordinary player | +10.2 | +9.0 to +11.4 | 531 / 123 |
| Legal learned forward minus unlimited learned forward on the legal leg | 0.0 | −1.2 to +1.2 | 311 / 311 |

- **The unlimited forward's lead is the leg.** It scores 1,110, and 92% of its shots ask for a swing the trial leg cannot make. Give the same weights the legal leg and it scores 618. That gap, 12.3 points, is the size of the exploit.
- **Training under the limit is not what made the legal forward.** The forward trained with no limit scores exactly as many on the legal leg. The equal totals are a coincidence: the two score on different chances, 311 each way. On 2,000 validation chances, checked afterwards, they scored 340 and 352 (−0.6 points, −2.4 to +1.2, [`logs/validation-legs.json`](logs/validation-legs.json)). What both learned carries over between legs.
- **The legal forward beats the ordinary player even when that player keeps the unlimited leg**: 618 against 493. On the strict count in the exploit audit that lead is not clear (+1.1 points, −0.2 to +2.3).

### What the forward does differently

600 demo chances, familiar condition, nothing scored ([`logs/look.json`](logs/look.json), written by [`look.ts`](look.ts)). The path is the straight line the ball starts on. The posts are 3.66 m from the centre of the goal.

| Forward | Leg | Shots | Direct goals per shot | Keeper's distance from the path, median | Shots on target | Where on-target shots cross, from the centre | Run at the shot | Ball speed |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Ordinary player | legal | 336 | 9% | 0.6 m | 96% | 1.5 m | 1.2 m/s | 11.8 m/s |
| Legal learned forward | legal | 296 | 26% | 1.5 m | 73% | 2.4 m | 2.3 m/s | 12.5 m/s |
| Unlimited learned forward on the legal leg | legal | 316 | 29% | 1.3 m | 93% | 2.5 m | 1.4 m/s | 12.2 m/s |
| Unlimited learned forward | unlimited | 320 | 46% | 1.4 m | 93% | 2.6 m | 1.5 m/s | 15.9 m/s |

- **The ordinary player shoots at the keeper. The learned forwards shoot past him.** The ordinary player's ball starts on a line that passes 0.6 m from where the keeper stands. The learned forwards' lines pass 1.3 to 1.5 m from him, and their shots on target cross a metre nearer a post.
- **The registered hypothesis is half right.** The legal forward does arrive running, at 2.3 m/s against 1.2, and its ball is 0.7 m/s faster. But the forward trained with no limit gets the same goals on the legal leg arriving at 1.4 m/s. The goals depend on placement, not on the run-up.
- **It does not shoot earlier.** On the 168 chances where the legal forward and the ordinary player both got a shot away, the legal forward's came 0.17 s later on average: earlier on 83 chances, later on 85.
- **The legal forward is the least accurate of the four.** 73% of its shots are on target, against 93% for the forward trained with no limit. On the final starts 396 of its chances ended with the ball out of play, against 259 and the ordinary player's 196.

### Exploit audit

Final starts, familiar condition, 4,000 chances per arm. The template's "concentrated contacts" column means nothing in this drill, because the forward is its side's only player. It is replaced by the count of chances with a burst and by the leg check.

| Arm | Contact bursts | Chances with a burst | Repeat strikes | Furthest outside (m) | Strikes the trial leg could make |
| --- | ---: | ---: | ---: | ---: | --- |
| Ordinary player, legal leg | 733 | 629 | 0 | 0.61 | all 7,570 |
| Legal learned forward | 5,187 | 1,229 | 0 | 0.74 | all 5,364 |
| Unlimited learned forward | 1,210 | 573 | 0 | 0.45 | 2,675 of 4,861 (55%) |
| Unlimited learned forward on the legal leg | 1,209 | 601 | 0 | 0.45 | all 4,893 |
| Ordinary player, unlimited leg | 641 | 550 | 0 | 0.61 | 5,221 of 7,540 (69%) |

- **The legal forward's contact bursts are seven times the ordinary player's.** A burst is four contacts inside a tenth of a second. They grew every round. Per 1,000 selection chances the ordinary player has 160, and the forward had 329 after round 1, 746 after round 2 and 1,220 after round 3.
- **The bursts are in the dribble, not in the shot.** On the 600 demo chances, 4,192 of the legal forward's 4,376 contacts inside bursts came while it was carrying or chasing the ball. None of its 77 direct goals had a burst in the half second before the shot. On the final starts, goals from chances with a burst left the boot at 13.5 m/s and the others at 13.4 m/s.
- **The win does not need those chances.** Counting every chance with a burst as no goal for either player, the legal forward is still +8.0 points on the familiar final starts (+6.9 to +9.1) and +6.0 pooled over the held-out conditions (+5.4 to +6.7).
- **It is still a worse dribble.** The forward trained with no limit has a quarter of the bursts on the legal leg and the same goals. On the strict count it is ahead of the legal forward by 1.5 points (0.3 to 2.7).
- **In the 3v3 transfer check the learned side is no dirtier than the ordinary side**: 6.7 bursts per side per game against 7.5, 2 repeat strikes against 1 in 2,000 side-games each, furthest outside 1.32 m against 1.46 m. No game with a learned side had an audit error. One of the 1,000 games between two ordinary sides had one.

I did not watch rendered video. Another session renders it. I read the event timelines of the recorded clips and the diagnostics above. On that evidence the gain is football: it comes from where the shot is aimed, inside the leg limit, with no repeat strikes. The dribble before the shot is uglier than the ordinary player's.

### Ladder

[`ladder.json`](ladder.json) is a conversion ladder, not Elo: direct goals per 1,000 chances on the 1,000 selection chances, keeper present. The ordinary player is at 47. The legal forward ends round 1 at 118, round 2 at 130 and round 3 at 167, where it was frozen. It passes the ordinary player with the unlimited leg (107) at the end of round 1. The unlimited learned forward is a fixed rung at 260, and its own climb is in the file's `ablation` list: 107, 162, 201, 260.

The climb is not smooth. The frozen rung is known to about ±23 per 1,000, and round 2 opens with a dip, 118 to 99. The top rung flatters the forward, because it was chosen on these chances: 167 per 1,000 here, 155 on the final starts.

## Improvements

One entry per round. Selection is 500 familiar chances (750,000,000 to 750,000,499) scored during training. Validation is 600 chances per condition (760,000,000 to 760,000,599). No final start was scored before the forwards were frozen.

| # | Expected | Observed | Change made |
| --- | --- | --- | --- |
| 1 | The registered hypothesis: at least +3 points of direct goals, mostly from arriving at the ball still running. | Selection: 30 to 62 direct goals of 500. Validation, familiar: 78 against 45 of 600 (+5.5 points, 2.5 to 8.5, 59 gained and 26 lost). Pooled held-out: 178 against 92 of 1,800 (+4.8 points, 3.1 to 6.4, 96 gained and 36 lost). With the defender starting close it is a null: 4 against 6. The run at the shot rose from 1.18 to 1.91 m/s and the ball from 11.7 to 12.3 m/s. The keeper touched 263 chances instead of 328. Shots wide rose from 24 to 55. | Start: PPO from a zero correction, 120 updates of 256 chances (40 with no defender, then 80 familiar), noise 0.2 falling to 0.08 and halved on facing and swing. For round 2: continue from update 120, double the batch to 512, and put 1.5 times the noise on the step towards goal, which is the run-up. |
| 2 | No number was written down before this run: it was queued in the same chain as the unlimited ablation. The intent of the settings was more run-up, so a faster shot and more goals than round 1. | Selection: 62 to 66 of 500 after a dip to 47 when the noise went back up. Validation, familiar: 98 against round 1's 78 (+3.3 points, 0.1 to 6.5, 58 gained and 38 lost). Pooled held-out: 182 against 178 of 1,800 (+0.2 points, −1.2 to +1.7), a null. The run at the shot rose again, 1.91 to 2.23 m/s, and the ball to 12.7 m/s. Powered strikes fell from 1,050 to 895 and contact bursts rose from 161 to 355: the forward walks the ball forward with soft touches more often. | 100 more updates of 512 chances on new chances (702,000,000 onward), noise 0.15 falling to 0.06. Round 3 is chosen from a probe, below. |
| 3 | The probe below says the round 2 forward is at a local best for what it can sense, and that arriving faster does not make the boot faster: the swing is not wound up in time and the forward cannot feel how much swing is on its boot. With its own boot and stride as inputs I expect the boot speed at the shot to rise above 9.6 m/s (from 9.3) and selection to pass 72 direct goals of 500 (from 66). If the boot speed does not rise, the idea is wrong. | Selection: 66 to 85 direct goals of 500, with no dip at the restart. Validation, familiar: 106 against round 2's 98 of 600 (+1.3 points, −1.8 to +4.5), a null. Pooled held-out: 216 against 182 of 1,800 (+1.9 points, 0.4 to 3.4, 82 gained and 55 lost). The prediction about the boot failed: 9.27 m/s in both rounds, and the ball left at 12.7 m/s in both. The run at the shot rose from 2.23 to 2.45 m/s. What changed is where the shots end: the keeper touched 227 chances instead of 253 and shots wide fell from 67 to 51. So the extra goals did not come from a faster boot. This round cannot say whether they came from the new inputs, the steadier restart or more practice, because all three changed together. Contact bursts more than doubled again, 355 to 856. Counting any chance with a burst as no goal, round 3 is level with round 2 on familiar chances (−0.5 points, −3.4 to +2.4) and 7.3 points above the ordinary player (4.2 to 10.5). | Three own-body inputs: the swing speed already on the boot, and the stride phase as two numbers. They are added with zero weights, so the forward starts as exactly the round 2 player. Round 2 lost ground at its restart (62 to 47 by update 10), so this time the value estimate learns alone for the first 10 updates and the noise carries on from where round 2 ended (0.08 falling to 0.05) instead of jumping back up. 110 updates of 512 on new chances (703,000,000 onward). |

Commands, from the repository root, with `lab=research/rl/experiments/07-finishing-vs-keeper/lab.py`:

```bash
# Round 1 and its validation
"$py" "$lab" train --name legal-r1 --limit 1 --stages alone:40,familiar:80 --batch 256 --epochs 8 --select 500 --std0 0.2 --std1 0.08 --offset 0 --seed 1
"$py" "$lab" evaluate --arms '{"ordinary":{"limit":true},"legal":{"weights":"weights/legal-r1/u0120.json","limit":true}}' --pairs "legal>ordinary" --split validation --count 600 --conditions familiar,keeper-on-line,keeper-far-out,defender-close --label r1 --list 6 --out logs/validation-r1.json
# Round 2 and its validation
"$py" "$lab" train --name legal-r2 --limit 1 --init research/rl/experiments/07-finishing-vs-keeper/weights/legal-r1/u0120.json --stages familiar:100 --batch 512 --epochs 8 --select 500 --std0 0.15 --std1 0.06 --shape 1.5,1,.5,.5 --offset 2000000 --seed 2
"$py" "$lab" evaluate --arms '{"ordinary":{"limit":true},"r1":{"weights":"weights/legal-r1/u0120.json","limit":true},"r2":{"weights":"weights/legal-r2/u0100.json","limit":true}}' --pairs "r2>ordinary,r2>r1,r1>ordinary" --split validation --count 600 --conditions familiar,keeper-on-line,keeper-far-out,defender-close --label r2 --list 6 --out logs/validation-r2.json
# Round 3, after the probe
"$py" "$lab" probe --weights weights/legal-r2/u0100.json --limit 1 --label "r2 again" --out logs/probe-r2.json
"$py" "$lab" probe --weights weights/legal-r1/u0000.json --limit 1 --label "ordinary again" --out logs/probe-ordinary.json
"$py" "$lab" train --name legal-r3 --limit 1 --init research/rl/experiments/07-finishing-vs-keeper/weights/legal-r2/u0100.json --body 1 --warm 10 --stages familiar:110 --batch 512 --epochs 8 --select 500 --std0 0.08 --std1 0.05 --shape 1.5,1,.5,.5 --offset 3000000 --seed 3
# The unlimited ablation: each round again with --limit 0, same chances, same noise seed
"$py" "$lab" train --name unlimited --limit 0 --stages alone:40,familiar:80 --batch 256 --epochs 8 --select 500 --std0 0.2 --std1 0.08 --offset 0 --seed 1
"$py" "$lab" train --name unlimited-r2 --limit 0 --init research/rl/experiments/07-finishing-vs-keeper/weights/unlimited/u0120.json --stages familiar:100 --batch 512 --epochs 8 --select 500 --std0 0.15 --std1 0.06 --shape 1.5,1,.5,.5 --offset 2000000 --seed 2
"$py" "$lab" train --name unlimited-r3 --limit 0 --init research/rl/experiments/07-finishing-vs-keeper/weights/unlimited-r2/u0100.json --body 1 --warm 10 --stages familiar:110 --batch 512 --epochs 8 --select 500 --std0 0.08 --std1 0.05 --shape 1.5,1,.5,.5 --offset 3000000 --seed 3
```

### The probe before round 3

600 validation chances, familiar condition, leg limit on ([`logs/probe-r2.json`](logs/probe-r2.json), [`logs/probe-ordinary.json`](logs/probe-ordinary.json)). A constant lean is added to one of the forward's corrections before it is squashed. 0.1 is about 15 cm of body target, or a tenth of the way to a full swing.

| Lean | Direct goals of 600 | Shots | Run at the shot | Boot speed | Ball speed |
| --- | ---: | ---: | ---: | ---: | ---: |
| Round 2 forward, none | 98 | 351 | 2.23 m/s | 9.27 m/s | 12.7 m/s |
| Step towards goal −0.10 | 63 | 295 | 1.83 | 9.13 | 12.5 |
| Step towards goal +0.10 | 83 | 302 | 2.34 | 8.98 | 12.3 |
| Step towards goal +0.25 | 31 | 124 | 2.56 | 8.67 | 11.8 |
| Step towards goal +0.50 | 8 | 32 | 3.69 | 8.79 | 11.8 |
| Swing −0.10 | 85 | 358 | 2.18 | 9.08 | 12.4 |
| Swing +0.10 | 91 | 301 | 2.13 | 9.23 | 12.7 |
| Ordinary player, none | 45 | 338 | 1.18 | 8.56 | 11.7 |
| Ordinary player, step towards goal +0.10 | 29 | 206 | 1.87 | 8.22 | 11.1 |
| Ordinary player, step towards goal −0.10 | 11 | 156 | 0.42 | 7.96 | 11.2 |

- **No constant lean helps, around either player.** What the forward learned is not "lean into the run". It is a correction that depends on the moment.
- **Arriving faster does not make the boot faster.** At +0.50 the forward meets the ball at 3.7 m/s, where the leg limit allows 11.2 m/s of boot. It gets 8.8 m/s and misses nine shots in ten. The motor only winds a swing up while a foot is planted and the body is aligned, and that takes a quarter of a second for a full swing.
- The first run of this probe had a bug: it never played the forward with no lean and compared every row with the first one. Its 12,000 chances are in the usage log. The table is from the corrected run.

### The plan fixed before round 3

Fixed before round 3 runs. Round 3 is the last round. The unlimited forward gets the same round (`unlimited-r3`), so both forwards have had the same three rounds on the same chances. Then every checkpoint of both is scored on the 1,000 selection chances, both are frozen by the rule below, the frozen pair is validated on 2,000 chances per condition, the frozen files are committed, and the final starts are scored once. The 3v3 transfer check uses 1,000 openings (770,100,000 to 770,100,999), not the 100 first planned and noted below: a test showed a whole minute costs a quarter of a second.

Three things differ from the plan registered above, all decided before any final score:

- **The unlimited ablation reuses each legal round's training chances and noise seed** instead of taking its own million. The leg is then the only difference between the two forwards.
- **Round 1 used 256 chances per update, not 512.** The machine was asleep for most of that hour and the run was sized down. Round 2 went back to 512.
- **Two additions for the final.** A strict count for the exploit audit, where a chance with any contact burst scores nothing for either arm. And the 3v3 transfer check on openings 770,100,000 to 770,100,099, which the drill never uses.

### How the frozen forwards are chosen

Fixed before any final score. Every saved checkpoint of both forwards is scored on all 1,000 registered selection chances (`lab.py select`, which also checks that each saved file reproduces the score logged in training). The frozen forward is the checkpoint with the most direct goals, then the most goals, then the latest (`lab.py freeze`). The frozen files are committed before the final starts are scored (`finish.sh final` refuses otherwise).

### Freezing and validation

Frozen at 13:05 on 22 December, before any final start was scored. By the rule, both forwards are the last checkpoint of round 3, update 330 of 330. On the 1,000 selection chances the legal forward scored 167 direct goals and the unlimited forward 260. The ordinary player scored 47 with the leg limit and 107 without it. Every saved checkpoint reproduced the score logged in training ([`logs/selection.json`](logs/selection.json), [`weights/frozen.json`](weights/frozen.json)).

Validation of the frozen pair, 2,000 chances per condition, 760,000,000 to 760,001,999 ([`logs/validation-frozen.json`](logs/validation-frozen.json)). Direct goals:

| Condition | Ordinary player | Legal forward | Unlimited forward | Legal minus ordinary | Gained / lost |
| --- | ---: | ---: | ---: | --- | --- |
| Familiar | 113 | 340 | 564 | +11.4 points (9.6 to 13.1) | 289 / 62 |
| Keeper starts on his line | 123 | 328 | 608 | +10.3 points (8.5 to 12.0) | 270 / 65 |
| Keeper starts far out | 121 | 300 | 511 | +9.0 points (7.2 to 10.7) | 252 / 73 |
| Defender starts close | 9 | 19 | 105 | +0.5 points (0.0 to 1.0) | 18 / 8 |
| Pooled held-out, of 6,000 | 253 | 647 | 1,224 | +6.6 points (5.6 to 7.5) | 410 / 108 |

The frozen files were committed at `cca6c63`. `finish.sh final` then scored the final starts once.

## Limits

- **The leg limit is a trial rule, and it lives in the research arena.** 7.557 m/s relative to the runner comes from the trial leg in [the feasibility test](../../../contact/feasibility.md). The game's motor has no such limit. In the game as it is, the ordinary player with the unlimited leg is what plays, and it scores 493 of these 4,000 chances.
- **A close defender almost erases the gain.** 48 against 20 of 4,000. The defender takes the ball on 2,801 of those chances from the learned forward and on 3,037 from the ordinary player.
- **It is a drill.** One forward, the keeper, at most one defender, eight seconds, no team-mates and no offside. The 3v3 transfer check is positive, but 3v3 has a 4 m goal and no keeper, so it does not test the thing the drill is about.
- **The keeper never learned.** He is the game's hand-written keeper, and he narrows the angle along the line between the ball and the middle of the goal. The forward learned to shoot around that. A keeper who adapted could take the gain back.
- **The cause was found after the fact.** The registered hypothesis was the run-up. The run-up happened, and the goals turned out not to depend on it. Round 3's prediction that the boot would get faster failed. Round 3 also changed three things at once, so its gain cannot be assigned to the new inputs. The placement explanation comes from a diagnostic on demo chances that was written after the final score.
- **The forward trained under the limit is not the better legal forward.** The one trained with no limit scores the same on the legal leg, shoots on target more often and has a quarter of the contact bursts. This experiment froze the legal one by its registered rule and reports the other as an ablation.
- **Contact bursts rose sevenfold.** The strict count shows the win does not depend on them. They are still a dribble the ordinary player does not have.
- **Round 3's own-body inputs come from the research motor.** The swing speed on the boot is something the engine already gives each player. The stride phase is not in the game's belief, so the research motor wrapper supplies it. It is the player's own body, which the protocol allows, but the game would need that hook.
- **Selection and validation chances were reused between rounds.** Only the final starts and the transfer openings were untouched. The ladder's top rung is optimistic for that reason.
- **The policy is mirror-symmetric by construction**, so it cannot prefer one foot or one side of the goal.
- **The budget was exceeded.** The plan was about 500,000 chances and 30,000 simulated minutes in about three hours. The total is below.

## Simulations

| | Chances or games | Simulated minutes | Decisions |
| --- | ---: | ---: | ---: |
| Training: six runs (two forwards, three rounds each, with a checkpoint scored on 500 selection chances every 10 updates) and a 2-update timing run | 313,704 | 23,168 | 68.5 million |
| Evaluation in the drill: audit, probes, validation, scoring every checkpoint, the final starts, clips, the closer look | 221,000 | 15,544 | 47.3 million |
| Transfer check: whole 3v3 minutes | 3,000 | 3,000 | 21.6 million |
| Total | 537,704 | 41,711 | 137.4 million |

- A chance is at most 8 s. A decision is one player's request on one 20 Hz tick. [`results.json`](results.json) lists every run under `simulations.byLabel`, as logged in [`logs/usage.jsonl`](logs/usage.jsonl).
- **Final starts:** 56,000 chances on 4,000 starts (five arms on the familiar condition, three arms on each of three held-out conditions) and 3,000 transfer games on 1,000 openings. Each was scored once.
- **Not in the table:** about 30,000 chances of plumbing tests and timing runs from before the usage log existed, which is an estimate, and 1,800 demo chances of a first burst check.
- **Processor time: about 0.6 CPU hours.** Simulation workers 0.47 hours, the transfer check 0.08, the trainer 0.05. Two of those are estimates. The first nine usage lines logged wall time inside the worker, which a sleeping laptop inflates, so they are re-estimated at the 3.2 ms per chance measured on every later line. The trainer was not timed during the rounds, so its figure is every training step times the per-step cost of one timed update ([`logs/trainer-timing.json`](logs/trainer-timing.json)).
- **Wall time:** 9.9 hours inside workers, on one worker, most of it with the laptop asleep.
- **Against the budget:** 534,704 logged chances against a plan of about 500,000, and 38,711 drill minutes against about 30,000. The extra went on scoring all 46 and then all 68 checkpoints on the full 1,000 selection chances (70,000 chances), on the corrected probe, and on the transfer check, which was added before the final.

## Reproduce

From the repository root. The final starts were scored at `cca6c63`. Every command below runs at the commit that holds this report.

```bash
export RL_WORKERS=1 OMP_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1
exp=research/rl/experiments/07-finishing-vs-keeper
py=research/intelligence/.venv/bin/python   # in a git worktree: the main checkout's copy
lab=$exp/lab.py

node --no-warnings --test $exp/drill.test.ts   # 5 tests, a few seconds
"$py" "$lab" audit                             # audit.json: 2,000 development chances, no training

# The six training runs, the three validations and the two probes: the commands under Improvements, in that order.

# Score every checkpoint on the selection chances, freeze by the rule, validate the frozen pair.
bash $exp/finish.sh freeze
git add $exp && git commit -m "freeze"         # finish.sh final refuses until the frozen weights are committed
# The final starts once, the ladder, the clips, the transfer check, the closer look, results.json.
bash $exp/finish.sh final

# Re-score only the headline from the committed weights (210 against 618). Appends one line to logs/usage.jsonl.
"$py" "$lab" evaluate --split final --count 4000 --conditions familiar --pairs "legal>ordinary" \
  --arms '{"ordinary":{"limit":true},"legal":{"weights":"weights/final-legal.json","limit":true}}' \
  --label recheck --out "$PWD/artifacts/rl/07-finishing-vs-keeper/recheck.json"
```

`finish.sh` skips a step whose output file exists, so delete a file to run its step again. `lab.py media` writes the recordings to `artifacts/rl-showcase/07-finishing-vs-keeper/replays` in the main checkout, which git ignores. The same weights and start always give the same recording.

## Shared changes

None. Nothing outside this folder was changed.

## Correction, 24 December 2026

The RL code audit ([AUDIT.md](../../evals/audit/AUDIT.md)) found that the strict count of the exploit audit and its description disagree. [`lab.py`](lab.py) sets `clean = 0 if bursts else direct` for each arm's own episode. So an arm loses only goals from its own chances with a burst, and the other arm keeps its goal on the same chance. The summary, the exploit audit and the deviation note call it "thrown out for both players", "no goal for either player" and "scores nothing for either arm". The published figures are the per-arm count. [`research/rl/evals/audit/drills.ts`](../../evals/audit/drills.ts) re-scores the final chances at the audited checkout and reproduces them exactly. It also gives the count as the report words it, with a chance voided for both arms when either arm's episode has a burst. Same final chances, limit on:

| Comparison | Per arm (published) | Voided for both arms |
| --- | --- | --- |
| Legal minus ordinary, familiar | +8.0 (+6.9 to +9.1), 443 gained, 123 lost | +7.0 (+6.0 to +8.0), 357 gained, 79 lost |
| Legal minus ordinary, held-out pooled | +6.0 (+5.4 to +6.7) | +5.0 (+4.4 to +5.5) |
| Legal minus unlimited on the legal leg, familiar | -1.5 (-2.7 to -0.3), a loss | +0.5 (-0.5 to +1.5), a null |

On 201 chances with a goal for either arm, only one of the two episodes had a burst. The verdict and the headline do not use this count. The gain survives either way. The sentence that the unlimited forward on the legal leg is ahead of the legal forward on the strict count holds only per arm. When both drop the same chances they are level, so the per-arm gap comes from the legal forward's own extra bursts, as the burst counts already show. The original text above is left as it was.
