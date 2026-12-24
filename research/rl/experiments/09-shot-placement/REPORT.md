# Why does the hand-written forward shoot so close to the keeper?

**A win in the drill, a null in 11v11 matches.** The hand-written forward already picks the aim furthest from the keeper. It shoots close to him because its strike drags the ball back inside that aim, 0.08 rad at the median and 1.1 m at the goal line. One option of the hand-written brain, `placeContact`, makes the player place its contact for that deflection. Nothing was trained.

- On 4,000 final chances with the leg limit it scores 331 direct goals against the hand-written forward's 198 and the learned forward's 579. That is 8.3 against 5.0 per 100 chances, +3.3 (95% interval 2.5 to 4.1), about a third of what the learned forward gains (35%, 27% to 44%).
- Without the leg limit, which is how the game plays, it scores 682 against 433, level with the learned forward's 685.
- In 48 paired 11v11 openings nothing moved. The team took 7 shots with the option and 8 without in 96 team-games each, too few to say anything about finishing. Passes leave on their aim there, but were not received more often.
- The option is off by default, and default play is byte-identical, in every commit but the last. The last commit switches it on for the 11v11 team, as asked. I would not keep that commit yet: see [Limits](#limits).

## Expectation

Written and committed before any validation or final score.

- **Question.** Experiment 07's learned forward scores three times as often as the hand-written forward against the game's goalkeeper, and its shots start on a line 1.5 m from the keeper against 0.6 m. Why does the hand-written forward shoot so close to him, what is the smallest general change to the hand-written decision that fixes the cause, and how much of the learned forward's gain does that change recover?
- **Hypothesis.** The trace below says the choice is sound and the strike is not. The forward picks the aim furthest from the keeper, then swings its boot along the line its body came in on while setting the contact square to the aim. The ball leaves between the two, 0.08 rad inside the aim, back towards the keeper. A forward that places the contact for that deflection should put the ball where it already aims. On the final chances with the leg limit I expect at least +2.5 direct goals per 100 chances over the hand-written forward (about 5 to at least 7.5), which is a quarter to a third of the learned forward's gain. Without the leg limit, which is how the game plays, I expect at least +4 per 100 (about 12 to at least 16), more than half of what the same learned forward gains on that leg.
- **Change.** One option of the hand-written brain, `placeContact`, off by default. When a player meets a live ball for a pass or a shot, it already steers the centre of its boot to the point just behind the ball on the intended line. With the option on, it turns that point away by the deflection it expects from its own oblique swing and from the ball's roll across the kick ([`deflection`](../../../../src/small-match/perception/reach.ts)), so the ball, not the contact, leaves along the aim. Inputs are the player's own position, facing and requested swing and the ball it believes in. Nothing in the motor, the contact solver or the route risk changes. A planned second iteration re-measures the accuracy margin that keeps aims inside the post, by the rule already written beside it (the 95th percentile of the directional error), once the strike is accurate.
- **Baseline.** The hand-written forward: the game's 11v11 forward ([`squadBrain`](../../../../src/eleven/decisions.ts), shirt 9) on the same chances.
- **Primary metric.** Direct goals per 100 chances in experiment 07's drill, with the trial leg limit on every player and the keeper present: the ball crosses the goal line after only the forward touched it. Higher is better. The same three arms are also scored without the leg limit, because the game has none.
- **Opponents.** The game's 11v11 goalkeeper and defender, unchanged, in the drill's four conditions: `familiar`, and the held-out `keeper-on-line`, `keeper-far-out` and `defender-close`. The third arm is experiment 07's frozen learned forward ([`weights/final-legal.json`](../07-finishing-vs-keeper/weights/final-legal.json)), as a reference for the gain there is to recover.
- **Seeds.** Experiment 07's block at offsets nobody has used. Development: train split, 740,010,000 to 740,012,999 for the trace and 740,020,000 to 740,020,199 for a plumbing test (07's audit used 740,000,000 to 740,001,999, so development starts above it). Validation: 765,000,000 to 765,001,999, reused between iterations. Final: 770,200,000 to 770,203,999, scored once after the mechanism is frozen and committed. Clips: demo split from 785,000,000. Match checks: 766,000,000 onward while iterating, 770,300,000 onward once.
- **Decision rule.** A win needs the normal and the bootstrap 95% interval of the paired difference in direct goals per chance, forward with the option minus hand-written forward, both above zero on the final chances in the familiar condition with the leg limit. If either interval includes zero it is a null. If both are below zero it is a loss. The held-out conditions, the leg without a limit and the share of the learned forward's gain are reported beside it and cannot change the verdict. Whatever the verdict, at least two iterations are run and logged, and the 11v11 and 3v3 match checks are reported as they come out. A null in the matches is not tuned away.
- **Budget.** Two simulation workers under `nice`. About 250,000 drill chances (roughly 15,000 simulated minutes) and about 300 five-minute 11v11 openings and 3v3 minutes for the match checks.

## The cause, traced before any change

3,000 development chances (740,010,000 to 740,012,999), familiar condition, leg limit on, nothing changed in the game ([`trace.ts`](trace.ts), [`logs/trace-hand-written.json`](logs/trace-hand-written.json), [`logs/trace-learned.json`](logs/trace-learned.json)). The hand-written forward scored 143 direct goals and the learned forward 470. The trace records every choice the forward's brain made through the game's own `value` hook, prices each option with the sums `consider` uses, and checks that this replica picks the kick the player picked. It did on all 1,672 shots.

Five explanations were on the table. The keeper's distance from a line is measured at right angles to it.

| Explanation | What the trace measured | Verdict |
| --- | --- | --- |
| (a) The risk term does not see the keeper, or sees him too weakly | He is in the forward's belief at every one of 1,672 shot choices, seen within the last 0.2 s in 91% of them, with a position error of 0.00 m (median). The chosen aim carries a risk of 0.41 (median) and the five aims differ by 0.15, which is 0.75 of utility. | No. He is seen and priced. |
| (b) The turn cost makes the nearest aim win | The chosen aim is the lowest-risk aim in 77% of choices. In the rest it gives up 0.012 of risk (median), 0.06 of utility. The keeper stands 1.22 m from the chosen line against 1.41 m from the widest of the five candidates. | No. The choice is close to the best on offer. |
| (c) The aim is fine but the ball does not go there | The ball leaves 0.08 rad from the aimed line (median), 1.1 m at the goal line. The aim is 2.22 m from the centre of the goal and the ball crosses 1.25 m from it. The keeper is 1.19 m from the aimed line at the strike and 0.67 m from the line the ball takes. | **Yes.** |
| (d) The commitment keeps a stale aim | The shot follows the choice by 0.25 s (median). The keeper moves 0.46 m in that time and his distance from the chosen line goes from 1.22 m to 1.02 m. | A small part. |
| (e) Placement is fine and the loss is timing or range | The learned forward shoots at 2.3 s from 11.7 m, the hand-written forward at 2.5 s from 11.4 m. Its ball is faster, 13.2 m/s against 11.6 m/s, because it arrives running at 2.4 m/s and the trial leg adds the run. | Not timing or range. Speed is real under the leg rule and is not a decision. |

So the keeper's distance from the ball's path is lost in three steps. Over all 1,672 shots he is 1.41 m from the widest candidate, 1.22 m from the aim chosen and 1.02 m from it by the time of the strike. Over the 1,360 shots whose path could be measured he is 1.19 m from the aimed line at the strike and 0.67 m from the line the ball takes. The last step is the largest and it is the strike.

### Why the ball leaves inside the aim

The forward usually reaches the ball from behind it, on the line from the ball towards the middle of the goal, which is also where the keeper stands. It then aims at a corner, 0.17 rad to one side (median). [`approach`](../../../../src/small-match/player.ts) calls the body lined up when it is within 0.2 m of the aimed line and starts the swing. It steers the boot's centre to the point just behind the ball on the aimed line, which turns the body by up to 0.3 rad towards the side it came from. At the strike the forward faces 0.19 rad away from its aim (median).

The contact solver swings the boot along the body's facing. A boot that swings across the line of contact drags the ball with it: off a square contact the ball leaves at 1.41 times the boot speed, and a sideways swing adds 0.37 of its sideways speed. So the ball leaves about a quarter of the way from the contact line towards the swing, and a ball rolling across the kick keeps 0.63 of that roll as well. Both figures follow from the masses, restitution and friction in [`strike.ts`](../../../../src/physics/strike.ts). They match the contact solver to 0.01 rad for swings of 8 and 12 m/s at a ball moving up to 3 m/s in any direction ([`placed.test.ts`](placed.test.ts)). A soft touch at a ball rolling away from the boot slips, and the estimate is off there.

The trace agrees. The aim error grows by 0.46 rad for each radian the body faces off the aim (correlation 0.87), and seven shots in ten miss on the side of the goal's centre. The existing accuracy margin beside the aim says "about .10 radians of directional error (95th percentile)". Measured here towards the nearer post, the 95th percentile is 0.098 rad. Most of that error is this deflection, which the player could have predicted from its own request.

### What the learned forward does about it

It cannot change the aim. It corrects the request, and its ball leaves 0.044 rad outside the hand-written aim (median) where the hand-written ball leaves 0.065 rad inside it. It faces 0.09 rad off the aim at the strike instead of 0.19 rad. Its shots cross 2.8 m from the centre of the goal, and a quarter of them miss the goal altogether. The keeper is 1.39 m from its path. Of shots on target with the keeper 1 to 1.5 m from the path, the hand-written forward scores 23 of 177 and the learned forward 178 of 296, so distance from the keeper is not the whole story: the learned shots are also faster.

### What a fix can and cannot recover

Three probes on the same development chances, before any registration. They are not scores.

| Forward | Leg limit | Direct goals of 3,000 |
| --- | --- | ---: |
| Hand-written | on | 143 |
| Hand-written, contact placed for the deflection | on | 236 |
| Learned | on | 470 |
| Hand-written | off | 361 |
| Hand-written, contact placed for the deflection | off | 466 |
| Learned (trained with the limit) | off | 574 |

With the contact placed, the aim error falls from 0.08 to 0.018 rad (median) and the 95th percentile of the error towards the post from 0.098 to 0.033 rad with the leg limit (0.087 to 0.017 without). The ball crosses 1.93 m from the centre instead of 1.25 m, and the keeper is 0.91 m from its path instead of 0.67 m ([`logs/trace-placed.json`](logs/trace-placed.json) and `logs/trace-placed-unlimited.json`, both written at commit `e9d4e2a`, when the option was iteration 1).

The cause is something a small decision change can fix, so the work goes on. It will not recover the whole gain. The learned forward's extra ball speed comes from running onto the ball under the trial leg rule, which the game does not have, and its wider shots accept misses that the hand-written margin does not allow.

### Added after iteration 1: what a keeper is in this engine

This section was written after iteration 1 was validated and before iteration 2 was validated or anything was scored on the final chances. The coordinator's audit of experiment 07 pointed out an engine fact that changes how the numbers above should be read. The registered metric and decision rule stand. One count is added beside them.

**The fact, checked in the code.** A ball meets boots only, and only below boot height (0.12 m): the contact loop in [`rules/contact.ts`](../../../../src/small-match/rules/contact.ts) walks each player's one boot and skips a ball above `bootHeight` ([`ankle.ts`](../../../../src/small-match/ankle.ts)). A player's body radius (0.32 m) is used between runners in `movement.ts` and never against the ball. There are no hands and no dive. This is the same for every controller. So a keeper saves with his boot, and "how far the shot passes from the keeper" really means "does the ball get past the reach of his boot before he moves it there". It also means a ball can roll through the disc his body stands on, beside his boot, and score. A keeper with a body would stop those.

**How many goals do that.** [`trace.ts`](trace.ts) now follows each shot to its closest approach to the keeper's centre, between 20 Hz frames, and counts a direct goal as through the keeper when the untouched ball came within 0.43 m of his centre (body radius plus ball radius). Same 3,000 development chances, familiar condition:

| Forward | Leg limit | Direct goals | Through the keeper's body disc | Clear of him |
| --- | --- | ---: | ---: | ---: |
| Hand-written | on | 143 | 47 | 96 |
| Hand-written, contact placed (iteration 2 as built) | on | 261 | 31 | 230 |
| Learned | on | 470 | 28 | 439 (and 1 above boot height) |
| Hand-written | off | 361 | 67 | 293 (and 2 above boot height) |
| Hand-written, contact placed (iteration 2 as built) | off | 557 | 43 | 514 |
| Learned (trained with the limit) | off | 574 | 33 | 537 (and 1 above boot height) |

A third of the hand-written forward's direct goals pass through the keeper, because its ball leaves towards him. Placing the contact does not score that way: it has fewer such goals than the hand-written forward (31 against 47) and more than twice the clear ones (230 against 96). From here on every arm's direct goals are reported with and without the goals through the keeper, and the paired difference is given on both counts. The mechanism was not changed for this and is not tuned on it.

### Speed and timing against placement (explanation e, tested with interventions)

The table above called speed "real under the leg rule". The same development chances give three interventions that separate it from where the ball goes, without a model. Direct goals of 3,000, with goals clear of the keeper in brackets.

| Intervention | Ball speed (median) | Direct goals | Change |
| --- | ---: | ---: | ---: |
| Hand-written, leg limit on | 11.6 m/s | 143 (96) | |
| Speed only: the same forward with no leg limit | 16.2 m/s | 361 (293) | +218 (+197) |
| Placement only: contact placed, leg limit on (iteration 1, then 2) | 11.4 m/s | 236, then 261 (230) | +93, then +118 (+134) |
| Learned forward, leg limit on | 13.2 m/s | 470 (439) | +327 (+343) |
| Learned forward, no leg limit | 15.8 m/s | 574 (537) | |

- Speed is the strongest single lever against this keeper. Taking the leg limit off adds 4.6 m/s and 218 goals to an unchanged hand-written forward, more than placement adds.
- It is not what separates the two forwards, though. With no leg limit their balls are equally fast (16.2 and 15.8 m/s) and the learned forward still leads by 213 goals (244 clear of the keeper). Under the limit it leads by 327 (343). So at most a third of its lead under the leg rule is its faster ball, and at least two thirds is where and when the ball leaves.
- Timing and range are not the difference between those two: the hand-written forward shoots at 2.5 s from 11.4 m with the keeper 5.6 m away, the learned forward at 2.3 s from 11.7 m with the keeper 6.4 m away.
- The speed third is not open to a decision in the game. The learned forward gets it by arriving at 2.4 m/s under the trial leg rule, which adds the run to the swing. The game has no such rule: a 12 m/s swing is 12 m/s at any run.

So the placement mechanism stands, with a smaller claim than "the whole gap": it addresses the two thirds that is where the ball goes, and of that only the part the hand-written forward already intended.

One thing iteration 2 changes beyond the aim: with corner aims that are really open, the shot wins the choice earlier. The forward with the placed contact shoots at 2.3 s from 12.4 m with the keeper 7.7 m away and 3.2 m off his line, against 2.5 s, 11.4 m, 5.6 m and 5.2 m for the hand-written forward ([`logs/trace-placed-i2.json`](logs/trace-placed-i2.json)). That is the existing utility at work on a wider aim, not a new rule.

## Results

Scored once on the final chances 770,200,000 to 770,203,999, 4,000 per condition, with the mechanism frozen at `834d434` ([`logs/final.json`](logs/final.json)). The first run of the scoring crashed in its summary step after printing two of the eight panels, on a missing value in a descriptive field. Only the summary was fixed (`ac3d53a`) and the same chances were replayed, which reproduced those two panels exactly ([`logs/final-first-run-crashed.txt`](logs/final-first-run-crashed.txt)).

**Verdict: win**, by the registered rule. In the familiar condition with the leg limit the forward with the option scores 331 direct goals against 198, which is 8.3 against 5.0 per 100 chances. The paired difference is +3.3 per 100 (normal 95% interval 2.5 to 4.1, bootstrap 2.6 to 4.1), with 202 chances gained and 69 lost of 4,000. The hypothesis asked for at least +2.5. "Hits its aim" below is the hand-written forward with the option on.

Direct goals of 4,000 chances per condition. The difference is Hits its aim minus Hand-written, per 100 chances, with the normal 95% interval. The share is how much of the learned forward's gain over the hand-written forward the option recovers, with a bootstrap interval.

| Leg limit | Condition | Hand-written | Hits its aim | Learned finisher | Difference per 100 | Share of the learned gain |
| --- | --- | ---: | ---: | ---: | --- | --- |
| On | Familiar | 198 | 331 | 579 | +3.3 (2.5 to 4.1) | 35% (27% to 44%) |
| On | Held out: keeper on his line | 223 | 386 | 639 | +4.1 (3.2 to 4.9) | 39% (32% to 47%) |
| On | Held out: keeper far out | 177 | 298 | 516 | +3.0 (2.3 to 3.7) | 36% (27% to 45%) |
| On | Held out: defender close | 22 | 30 | 46 | +0.2 (0.0 to 0.4) | 33% (6% to 91%) |
| On | Pooled held-out, of 12,000 | 422 | 714 | 1,201 | +2.4 (2.0 to 2.9) | 37% |
| Off | Familiar | 433 | 682 | 685 | +6.2 (5.1 to 7.3) | 99% (78% to 126%) |
| Off | Held out: keeper on his line | 492 | 778 | 767 | +7.2 (6.0 to 8.3) | 104% (84% to 129%) |
| Off | Held out: keeper far out | 382 | 611 | 621 | +5.7 (4.7 to 6.8) | 96% (76% to 123%) |
| Off | Held out: defender close | 91 | 145 | 87 | +1.4 (0.8 to 1.9) | The learned forward is below the hand-written one |
| Off | Pooled held-out, of 12,000 | 965 | 1,534 | 1,475 | +4.7 (4.1 to 5.4) | 112% |

Every row is a win by the same rule. With a defender starting close and the leg limit on, the gain is 8 goals in 4,000 chances. Without the leg limit the hypothesis asked for at least +4 per 100 and more than half of the learned gain, and the final gave +6.2 and all of it. The learned forward here was trained with the leg limit. Experiment 07's forward trained without one scored 1,110 of 4,000 on that experiment's own final chances, so "level with the learned forward" holds for this learned forward and not for the best one that leg allows.

**With and without goals through the keeper.** Familiar condition. A goal is through the keeper when the untouched ball passed within 0.43 m of his centre.

| Leg limit | Count | Hand-written | Hits its aim | Learned finisher |
| --- | --- | ---: | ---: | ---: |
| On | Direct goals | 198 | 331 | 579 |
| On | Through the keeper's body disc | 60 | 49 | 45 |
| On | Clear of him | 138 | 282 | 534 |
| Off | Direct goals | 433 | 682 | 685 |
| Off | Through the keeper's body disc | 77 | 58 | 46 |
| Off | Clear of him | 356 | 624 | 637 |

Counting only goals clear of the keeper, the difference with the leg limit is +3.6 per 100 (2.85 to 4.35) and the share of the learned gain 36% (29% to 44%). Without the limit it is +6.7 (5.6 to 7.8) and 95% (78% to 118%). In the three conditions where such goals occur, with and without the leg limit, the option scores fewer of them than the hand-written forward, so none of its gain comes from that. With the defender close there are none, or one. One learned goal with the limit, inside the disc, and two without, outside it, passed him above boot height. None of the three is counted as clear, which is why 685 less 46 is not 637.

**Exploit flags.** Familiar condition with the leg limit, for the hand-written forward, the option and the learned forward in that order: chances with a contact burst 588, 467 and 1,207, direct goals scored in such chances 12, 9 and 93. Dropping every chance with a burst leaves the difference at +3.4 per 100 (2.6 to 4.2). No arm struck twice within 0.1 s. Nobody went further than 0.9 m outside the pitch. Every powered strike was inside the leg budget.

The forward with the option shoots in more chances (2,406 against 2,208 of 4,000) and its ball is a little slower (11.4 against 11.8 m/s), as a more oblique contact should give.

### 11v11 matches: a null

The same 11v11 team with the option on and off, on the same five-minute openings from both sides, against the unchanged team (option off). 48 final openings, 770,300,000 to 770,300,047, played once: 144 games and 96 team-games per arm ([`logs/matches-11v11-final.json`](logs/matches-11v11-final.json)). One opening is one unit, so the two sides are averaged before any interval.

| Measure | Option on | Option off | Difference per team-game (95%) |
| --- | ---: | ---: | --- |
| Goals | 1 | 0 | +0.01 (-0.01 to 0.03) |
| Conceded | 3 | 0 | +0.03 (-0.00 to 0.07) |
| Shots | 7 | 8 | -0.01 (-0.09 to 0.07) |
| Shots on target | 6 | 4 | +0.02 (-0.04 to 0.09) |
| Shots against | 22 | 8 | +0.15 (-0.00 to 0.29) |
| Shots on target against | 14 | 4 | +0.10 (0.00 to 0.21) |
| Passes struck | 2,939 | 2,994 | -0.6 (-2.0 to 0.9) |
| Passes received directly | 1,267 | 1,329 | -0.6 (-1.6 to 0.3) |
| Passes completed | 1,986 | 2,025 | -0.4 (-1.5 to 0.7) |
| Turnovers | 1,175 | 1,148 | +0.3 (-0.7 to 1.3) |
| Contact bursts | 525 | 463 | +0.6 (-0.1 to 1.4) |
| Repeat strikes | 0 | 0 | 0 |

Every row is a null by the rule. For shots on target against, the normal interval is just above zero (0.003 to 0.205) and the bootstrap interval touches it (0 to 0.208). For shots against it is the other way round: the bootstrap interval is above zero (0.010 to 0.302) and the normal one is not (-0.003 to 0.295). Both lean against the option. Nobody went further than 0.94 m outside the pitch and no player took over three quarters of a team's contacts.

- **Finishing cannot be seen here.** The possession team mirrored against itself shoots about once in twelve team-games. Fifteen shots across both arms cannot carry a difference of three goals per hundred chances.
- **The second situation.** An open-play pass goes through the same branch as a shot, so the option should put passes on their aim as well, and it does: the pass leaves 0.006 rad from its aim at the median against 0.046 rad (90th percentile 0.089 against 0.130, 2,813 and 2,874 passes). The few shots follow: 0.009 rad over 6 shots against 0.069 rad over 4.
- **That did not make passing better.** Passes received directly lean down, here and on the 18 validation openings (454 of 1,110 against 522 of 1,161, -1.9 per team-game, -3.8 to 0.0, [`logs/matches-11v11-validation.json`](logs/matches-11v11-validation.json)). Both are nulls. I did not trace why, and did not tune.

*Correction, 24 December 2026 (RL code audit, [AUDIT.md](../../evals/audit/AUDIT.md)): the pass aim errors above include restart kicks. [`matches.ts`](matches.ts) meant to skip them with `!e.restart`, but strike events never carry that field. The audit fixed the filter and re-ran the 48 final openings. All 144 games reproduce, and every count and paired difference in the table is unchanged. Without restart kicks, the pass leaves 0.0057 rad from its aim at the median against 0.0451 (90th percentile 0.094 against 0.132, 2,713 and 2,785 passes), instead of 0.006 against 0.046 (0.089 against 0.130, 2,813 and 2,874). The conclusion stands ([re-run](../../evals/audit/matches-09-11v11-final.json)). Also, at the audited checkout of `utkarsh/rl-foundation`, `placeContact` is off by default in 11v11 too. The default-on commit this report describes as the last one (6f31a3ea) is not in that branch's history.*
- `node research/rl/core/cli.ts paired` on the first 24 of these openings gives the same totals as this table's script for goals, shots, passes, direct receptions, turnovers and bursts ([`logs/paired-11v11-final.json`](logs/paired-11v11-final.json)). Shots on target and aim error need frames, which is why [`matches.ts`](matches.ts) exists.

### 3v3: nothing changes

24 final openings, 770,301,000 to 770,301,023, one minute each, against the five held-out 3v3 opponents and head to head, 528 games ([`logs/paired-3v3-final.json`](logs/paired-3v3-final.json)). Every count is identical with the option on and off, to the last goal, pass and contact burst. Head to head it is 14 wins, 20 draws and 14 losses with a goal difference of 0. The 3v3 player has no timed routes, so it never reaches the branch the option changes and keeps its own fixed corner aim.

### What switching the default on does

The last commit on the branch sets the option for the 11v11 team in [`squadBrain`](../../../../src/eleven/decisions.ts) and does nothing else. A TeamSpec can still switch it off for one team.

| Check | Option off by default (every earlier commit) | Option on by default (the last commit) |
| --- | --- | --- |
| `npm test` | 215 of 215 pass | 214 of 215 pass |
| Default replay, `node tools/play-match.ts --seed 83167 --seconds 180` | Same three hashes as the base branch `cc82eb3` | All three hashes change. 319 events against 382, still 0-0 |
| Three longer default replays (seed 83167 for 900 s, 12345 and 4242 for 600 s) | Same hashes as the base branch | All change. Seed 83167 over 900 s goes from 1-0 to 0-1, with 1 shot against 2. The other two stay 0-0 |

The hashes and the test output are in [`logs/default-on-checks.txt`](logs/default-on-checks.txt), where `base` is the base branch and `branch` is the last commit. One default match changing its score says nothing about which is better. The one failing test is `an angled approach tracks a lateral roll before the foot can start a swing` in `tests/eleven-feedback.test.ts`. Its fixture puts a runner 0.6 m off the line to a ball 10 m from goal and expects no swing yet. With the option the corner aim is 3.05 m from the centre of the goal instead of 2.55 m, the runner is already lined up for that aim, and it starts its swing. It still tracks the roll, and with the runner 0.8 m off the line the test's premise holds again. I left the test as it is, because changing a project test to fit a default is the owner's call.

The drill was not scored again with the default on. At that commit the keeper and the defender in the drill place their contacts too, so the drill numbers above belong to the commits before it.

## Improvements

One entry per iteration, written before the next run.

| # | Expected | Observed | Change made |
| --- | --- | --- | --- |
| 1 | Placing the contact for the deflection puts the ball on the aimed line. On 2,000 validation chances, familiar condition: about +3 direct goals per 100 with the leg limit and about +3.5 without it, as on the development chances (143 to 236 and 361 to 466 of 3,000). No change with the defender starting close, where the forward rarely gets a clean strike. | Validation, 2,000 chances per condition (765,000,000 to 765,001,999, [`logs/validation-i1.json`](logs/validation-i1.json), commit `e9d4e2a`). With the leg limit, familiar: 164 direct goals against 107 (+2.9 per 100, 1.9 to 3.8), and the learned forward 327, so 26% of its gain (17% to 35%). Keeper on his line 176 against 119, keeper far out 151 against 93, defender close 13 against 7 (+0.3 per 100, 0.1 to 0.5). Pooled held-out: 340 against 219 of 6,000 (+2.0 per 100, 1.5 to 2.5, 111 chances gained and 29 lost). Without the leg limit, familiar: 302 against 221 (+4.1 per 100, 2.9 to 5.2), and the learned forward 388, so 49% of its gain (34% to 67%). Defender close 39 against 38, a null. Both expectations held. | The option `placeContact` in `approach`, with the player's estimate `deflection` in `perception/reach.ts`. The accuracy margin is untouched at 0.10 rad. |
| 2 | The margin that keeps an aim inside the post is the 95th percentile of the directional error, 0.10 rad for the old strike. Iteration 1 cut that error to 0.033 rad with the leg limit and 0.017 rad without it on the development chances, so the same rule now gives a smaller margin and the corner aims move out towards the posts. A wider aim asks for a bigger turn, so the error has to be measured again at the new margin: a development probe at 0.05 rad gave 0.046 rad with the leg limit and 0.029 rad without, which is the smallest round margin that still covers its own error on both legs. On the same 2,000 validation chances, familiar condition, I expect about +0.5 direct goals per 100 over iteration 1 with the leg limit (the probe went from 236 to 254 of 3,000), and about +3 per 100 over iteration 1 without it (466 to 561), because the faster ball beats the keeper to the wider line more often. Shots on target should stay above 95%. | Development (3,000 chances): 261 with the leg limit and 557 without, 95.8% and 96.5% of shots on target, error towards the post 0.035 and 0.025 rad at the 95th percentile, so the margin covers its own error. Validation, the same 2,000 chances per condition ([`logs/validation-i2.json`](logs/validation-i2.json), commit `88a597e`). With the leg limit, familiar: 190 direct goals against the hand-written 107 and iteration 1's 164 (+4.2 per 100 over hand-written, 2.9 to 5.4, and +1.3 over iteration 1, more than expected), learned forward 327, so 38% of its gain (27% to 49%). Keeper on his line 199 against 119, keeper far out 152 against 93, defender close 9 against 7 (a null). Pooled held-out 360 against 219 of 6,000 (+2.4 per 100, 1.7 to 3.0). Without the leg limit, familiar: 381 against 221 and iteration 1's 302 (+8.0 per 100 over hand-written, 6.4 to 9.6, and +4.0 over iteration 1), learned forward 388, so 96% of its gain (75% to 126%). Defender close 69 against 38 (+1.6 per 100, 0.8 to 2.3), where the learned forward scores 45. Goals through the keeper's body disc, familiar with the leg limit: 31 of the hand-written forward's 107, 26 of 190 with the option, 17 of the learned forward's 327. Without them the gain is +4.4 per 100 (3.3 to 5.5). | With `placeContact` on, the accuracy margin in `chooseKick` is 0.05 rad instead of 0.10 rad. One option, no new setting. |

The mechanism was frozen there, at two iterations.

## Limits

- **It is a drill result.** One forward, one keeper, sometimes one defender, at most 8 s. The 11v11 check is a null, and five-minute openings of this team hold too few shots to test finishing at all. A match check that could see it needs many more shots, for example a chance-creating opponent or whole halves.
- **I would not keep the default on yet.** In 11v11 the option makes passes accurate without making them arrive more often, and both samples lean slightly the wrong way on direct receptions and on shots conceded. They are nulls, and the cause is not traced. A pass aim may have been set with the old deflection in it.
- **The keeper saves with his boot only.** That is the engine, and it is the same for every arm. A third of the hand-written forward's direct goals pass through the disc his body stands on. The result is given with and without them, and the registered rule uses the count with them.
- **The leg limit is a trial rule of the research drill, not of the game.** The headline is scored under it because experiment 07's learned forward was. The game's own leg is the "off" rows.
- **A third of the gain, not all of it.** With the leg limit the learned forward still scores 579 against 331. At most a third of its lead is a faster ball from running onto it under the leg rule, which no decision in the game can buy. The rest is that it shoots wider than the hand-written aim and accepts missing: a quarter of its shots were off target on the development chances.
- **With a defender close and the leg limit on, the gain is 8 goals in 4,000 chances.**
- **Two measured numbers live in the code.** The 0.05 rad margin is the 95th percentile of the error towards the post on development drill shots (0.035 rad with the leg limit, 0.025 without). It was not measured on the stationary and rolling shot trials the old 0.10 came from. The estimate `deflection` restates what the contact physics does on dry turf (1.4, 0.37, 0.63 and 0.4). If `strike.ts` changes, the estimate drifts. [`placed.test.ts`](placed.test.ts) pins the two together to 0.01 rad for firm kicks.
- **The estimate is wrong for a soft touch at a ball rolling away**, where the boot slips. Shots and passes are firm enough. A carry does not use it.
- **What error is left.** The player turns its requested facing by at most 0.3 rad a decision, and 38% of iteration 1's development shots were at that limit. Those are the shots that still leave inside the aim.
- **Order of events.** The sections on the keeper's body and on speed were written after iteration 1 was validated, when the coordinator's audit raised them. The count clear of the keeper was added then, beside the registered metric.
- **Budget.** The registration said about 250,000 chances. The total is about 405,000, because the final was replayed after the summary crash (96,000) and the traces were run again with the keeper measure.
- **Not checked.** The browser tests (`npm run test:browser`, `test:eleven`) were not run. `tsc --noEmit` passes on `src` and `tests` with the option on by default. The research files are outside the project's tsconfig, so nothing type-checks them.

## Simulations

Nothing was trained. A game is one chance of at most 8 s in the drill, or one opening in a match check. A decision is one player's request on one 20 Hz tick.

| What | Games | Simulated minutes | Decisions | CPU seconds |
| --- | ---: | ---: | ---: | ---: |
| Drill chances in [`logs/usage.jsonl`](logs/usage.jsonl) | 344,400 | 22,820 | 71,669,106 | 1,114 |
| Drill chances before that log existed (an estimate) | 60,000 | 4,267 | 13,800,000 | 300 |
| 11v11 and 3v3 match checks | 798 | 1,878 | 39,445,956 | 1,100 |
| **Total** | **405,198** | **28,965** | **124,915,062** | **2,514** |

That is 20 days of simulated football in 0.7 CPU hours.

- CPU is processor time measured inside the simulation workers. The laptop was shared with seven other experiments and clock time ran several times longer. `cli.ts paired` times a game by the clock, so its 11v11 games are counted at the rate `matches.ts` measured.
- The logged drill figure counts the final's 96,000 chances twice: the scoring that crashed in its summary and the replay.
- The estimate is about twenty 3,000-chance development traces and probes run before the usage log was started.
- Not counted: three rounds of the default replay hash check (38 simulated minutes of 11v11 on each of two checkouts per round), three runs of `npm test`, and the few dozen scratch recordings used to choose clips.

## Reproduce

Every number above was made with the option off by default, so check out the commit before the last one. From the repository root, with Node 22:

```sh
py=research/intelligence/.venv/bin/python
E=research/rl/experiments/09-shot-placement
W=research/rl/experiments/07-finishing-vs-keeper/weights/final-legal.json
export RL_WORKERS=2

# The cause trace, development chances. Add --limit 0 for the leg without a limit.
node --no-warnings $E/trace.ts --label "trace hand-written" --out $E/logs/trace-hand-written.json
node --no-warnings $E/trace.ts --label "trace learned" --weights $W --out $E/logs/trace-learned.json
node --no-warnings $E/trace.ts --label "trace placed, iteration 2" --brain '{"placeContact":true}' --out $E/logs/trace-placed-i2.json

# Validation, then the final.
"$py" $E/lab.py evaluate --split validation --offset 5000000 --count 2000 --label i2 --out logs/validation-i2.json
"$py" $E/lab.py evaluate --split final --offset 200000 --count 4000 --label final --out logs/final.json

# 11v11 with shots on target and aim error, two shards, then the shared paired command on the first 24 openings.
node --no-warnings $E/matches.ts play --env 11v11 --split final --offset 300000 --count 48 --seconds 300 --shard 0/2 --rows rows-0.jsonl
node --no-warnings $E/matches.ts play --env 11v11 --split final --offset 300000 --count 48 --seconds 300 --shard 1/2 --rows rows-1.jsonl
node --no-warnings $E/matches.ts summarize --env 11v11 --rows rows-0.jsonl,rows-1.jsonl --out $E/logs/matches-11v11-final.json
node research/rl/core/cli.ts paired --env 11v11 --candidate $E/specs/placed-11v11.json --baseline $E/specs/hand-written-11v11.json \
  --opponents $E/specs/hand-written-11v11.json --experiment 07-finishing-vs-keeper --split final --offset 300000 --count 24 --seconds 300 \
  --out $E/logs/paired-11v11-final.json

# 3v3.
node research/rl/core/cli.ts paired --env 3v3 --candidate $E/specs/placed-3v3.json --baseline $E/specs/hand-written-3v3.json \
  --opponents heldout --head-to-head --experiment 07-finishing-vs-keeper --split final --offset 301000 --count 24 --out $E/logs/paired-3v3-final.json

# Clips, then results.json and ladder.json from the logs.
"$py" $E/lab.py media
"$py" $E/lab.py results

# Checks.
npm test
node --no-warnings --test $E/placed.test.ts
node tools/play-match.ts --seed 83167 --seconds 180
```

- The validation 11v11 openings are the same `matches.ts` commands with `--split validation --offset 6000000 --count 18`.
- Iteration 1 is commit `e9d4e2a`. [`logs/validation-i1.json`](logs/validation-i1.json), `logs/trace-placed.json` and `logs/trace-placed-unlimited.json` were made there, where the option placed the contact and kept the 0.10 rad margin. Its `lab.py` did not yet count goals through the keeper.
- [`results.extra.json`](results.extra.json) holds the written parts of `results.json`: the question, the iterations, the match tables and the usage that no log records.
- The clip recordings are in `artifacts/rl-showcase/09-shot-placement/replays/` under the main checkout, a git-ignored folder. No video was rendered.

Seeds, all from experiment 07's block at offsets nobody had used:

| Use | Seeds |
| --- | --- |
| Development: trace and probes | 740,010,000 to 740,012,999 |
| Development: plumbing tests and `placed.test.ts` | 740,020,000 to 740,020,199 |
| Validation chances, both iterations | 765,000,000 to 765,001,999 |
| Validation 11v11 openings | 766,000,000 to 766,000,017 |
| Final chances | 770,200,000 to 770,203,999 |
| Final 11v11 openings | 770,300,000 to 770,300,047 |
| Final 3v3 openings | 770,301,000 to 770,301,023 |
| Clips | 785,000,000 to 785,000,599 |

The replay hash checks used match seeds 83167, 12345 and 4242, which are outside the block.

## Shared changes

Every file changed outside this folder.

| File | Change | Why |
| --- | --- | --- |
| `src/small-match/player.ts` | The brain option `placeContact`. With it, `approach` turns the contact away by the expected deflection before a moving-ball pass or shot, and `chooseKick` uses a 0.05 rad accuracy margin instead of 0.10. | The mechanism. Off unless set. |
| `src/small-match/perception/reach.ts` | `deflection`: a player's estimate of where an oblique strike sends a rolling ball. | The estimate the option uses. Nothing calls it otherwise. |
| `src/eleven/decisions.ts` | `placeContact: true` in the 11v11 brain options. | The default flip. Last commit only. |
| `research/rl/core/spec.ts`, `research/rl/core/arena.ts` | A TeamSpec field `brain`, holding `placeContact`, applied to that team's hand-written brain in 3v3 and 11v11. | So one team can have the option on while the other has it off. |
| `research/rl/experiments/07-finishing-vs-keeper/drill.ts` | `brain` and `tune` in the drill's options, applied to the forward only, and an optional experiment name on a recording. | To run the same drill with a setting of the forward's own brain and to trace its choices. Experiment 07's own runs do not pass them and are unchanged. |

Not changed: the motor, the contact solver, the route risk, the keeper, and any project test. The experiments table in `research/rl/README.md` has no row for this study, to avoid a conflict with the other branches.
