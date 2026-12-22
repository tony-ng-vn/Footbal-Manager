# Can a player learn where to look?

**On the scoreboard, yes: the frozen policy beat torso vision by +0.149 goals per 3v3 game [+0.093, +0.205] on 192 fresh openings against five held-out opponents (121 openings gained, 15 equal, 56 lost). It did not learn to look better. It learned to see less.**
It stays in research. What could change the game is a hand-set scan rule on the full pitch, proposed below to the perception owner and not promoted here.

Three findings, in the order they were measured:

1. **Sight is worth nothing in 3v3 goals and a lot on the full pitch.** Perfect all-round vision did not move 3v3 goal difference (-0.06 [-0.15, +0.03]) and raised direct receptions by 12%. In 11v11 it raised them by 30% over the hand-written looks.
2. **PPO found the opposite of scanning.** The scored policy holds one look, over the right shoulder, 99% of the time. It sees fewer teammates (67% of observations fresh against 79%), passes 2.0 times less a game, shoots 0.5 times more and concedes 0.5 fewer shots. A fixed look over a shoulder with no learning does the same on selection seeds.
3. **Real scanning helps where sight is scarce.** A second round of training produced a true scanning policy (78 turns per player-minute). In 3v3 it raised direct receptions and left goals within noise. On the full pitch it and a hand-set scan rule both raised direct receptions by 20% to 27% over the hand-written looks.

By the rule first registered (direct receptions) the frozen policy is a **loss**: receptions fell by 0.29 a game [-0.37, -0.21].
By the rule amended before any validation or final seed was read (goal difference) it is a **win**.
Both are stated because the amendment followed selection-seed evidence.

## Expectation

Written and committed before any final score.
The two ceiling tests below used development seeds only.

- **Question.** Does training gaze inside whole games, on team results, help a 3v3 team where a gaze model trained in the 2v1 drill did not? Where does sight matter enough to be worth learning?
- **Ceiling, measured first.** One team was given all-round vision (`peripheral: -10`, a research-only sensor setting that is never a playable policy). Bodies still block the line of sight and memory still fades.
  - *3v3, 96 development openings, five held-out opponents, both sides, 2,112 games.* Goal difference did not move: -0.060 per game [-0.149, +0.028]. Direct receptions rose by +0.253 per game [+0.129, +0.377], from 2.11 to 2.36 (+12%). Passes +0.98, turnovers +0.17, possession +2.6 points.
  - *11v11, 12 development openings of five minutes, two opponents, both sides, 96 games.* Against the hand-written looks, direct receptions rose by +4.04 per five minutes [+2.31, +5.77], from 13.7 to 17.7 (+30%). Passes +7.75, possession +6.9 points, territory +0.089, shots +0.42 [+0.00, +0.83]. Goal difference +0.08 [-0.10, +0.27] on far too few goals to read.
  - *Reading.* In 3v3 no gaze policy can move goals, because seeing everything does not. Sight moves only passing there. On the full pitch it is worth about two and a half times as much and reaches territory and shots.
- **Hypothesis.** A gaze policy that keeps the ball in the view cone while it glances can recover part of the passing ceiling in 3v3: I expect **+0.10 direct receptions per game** (about 40% of the ceiling) and **no change in goal difference** (inside ±0.08). I expect the same policy, moved unchanged to 11v11, to beat torso-only vision on direct receptions and to land near the hand-written looks, not clearly above them.
- **Change.** The `attention` hook only. Four times a second each player picks one of seven things to look at: straight ahead, the ball, the stalest remembered teammate, the stalest remembered opponent, the nearest opponent, the left shoulder, the right shoulder. Inputs are 29 numbers from the private belief: the current action, ball sighting age, distance, bearing and closing speed, own speed and gaze offset, how many teammates and opponents are fresh or remembered and how old, the nearest opponent, the time since each option was last held and the position along the pitch. A look away from the ball stops where the ball would leave the view cone. The game's gaze motor and sensor are unchanged.
- **Baseline.** Torso vision (the 3v3 default). Second control: the hand-written ball tracker. In 11v11: the hand-written looks, and torso only.
- **Primary metric.** Direct receptions per team per 3v3 minute, learned minus torso on the same openings from both sides, pooled over the five held-out opponents. Higher is better. Goal difference per game is reported beside it as the co-primary guardrail: the ceiling says it cannot rise, so it must not fall.
- **Opponents.** Training: the baseline team only. Validation and final: compact, stretched, intermediate, unfamiliar and ball-tracking. 11v11 transfer: the held-out low block.
- **Seeds.** Experiment 6 owns 600,000,000 to 689,999,999.
  - Train: rollouts 600,000,000 upward (PPO round 1 from offset 0, round 2 from 1,000,000, evolution control from 2,000,000). Development: 640,000,000 to 640,000,095 (3v3 ceiling), 641,000,000 to 641,000,011 (11v11 ceiling and rule checks), 642,000,000 upward (3v3 rule checks), 643,000,000 upward (gaze traces).
  - Selection: 650,000,000 to 650,000,095 (checkpoints), 650,001,000 to 650,001,031 (ladder).
  - Validation: 660,000,000 to 660,000,095.
  - Final: 670,000,000 to 670,000,191 against torso vision, the first 96 of them also against ball tracking. 11v11 transfer: 670,001,000 upward, fifteen-minute openings in both orders.
  - Demo: 680,000,000 upward.
- **Decision rule.** *Win*: the normal and the bootstrap 95% interval of the pooled paired difference in direct receptions both clear zero, and the goal-difference interval is not entirely below zero. *Loss*: the direct-reception intervals are entirely below zero, or the goal-difference intervals are. *Null*: anything else. A win on receptions with flat goals is reported in those words and stays in research. Nothing is promoted without the 11v11 check.
- **Budget.** One worker (a second only for 11v11 checks), about three hours. About 5,000 training games and 8,000 evaluation games in 3v3, and about 200 games in 11v11.

### Amendment 1, committed before any validation or final score

Round 1 contradicted the registered hypothesis on selection seeds (650,000,000 to 650,000,095, familiar opponent, 384 games per checkpoint).
Evaluation play of the PPO checkpoints at iterations 4, 8, 12 and 16 raised goal difference by +0.12, +0.18, +0.22 and +0.26 per game ([+0.14, +0.37] at iteration 16) while direct receptions **fell** by 0.30 [-0.54, -0.05] and passes fell by 2.0 per game.
I expected receptions up and goals flat. The policy found the opposite route.
Under the rule registered above this would be scored a loss on receptions, which would hide a goal-difference gain. So, before looking at any validation or final seed:

- **Primary metric, amended.** Goal difference per game, learned minus torso on the same openings from both sides, pooled over the five held-out opponents. This is the brief's first-named primary and the shared `paired` verdict. Direct receptions are reported beside it and are now expected to fall.
- **Decision rule, amended.** *Win*: the normal and the bootstrap 95% interval of the pooled goal difference both clear zero. *Loss*: both entirely below zero. *Null*: anything else.
- **Expectation, amended.** **+0.15 goals per game** against the held-out panel, smaller than the +0.26 against the familiar opponent because earlier studies here lost part of their gain against unfamiliar teams. Direct receptions about -0.2 per game. On the full pitch I expect this 3v3 policy to trail the hand-written looks on direct receptions.
- **Rule control, added.** A hand-set rule (look at the stalest remembered teammate, otherwise glance over each shoulder once a second, never letting the ball leave the view cone) beat the hand-written 11v11 looks on 12 development openings of five minutes: direct receptions +3.1 [+1.8, +4.5], shots +0.9 [+0.4, +1.3]. It is scored on the same final 11v11 openings as a control. I expect about +6 direct receptions and +1.5 shots per fifteen minutes.
- **Seeds.** Round 2 trains from train offset 1,000,000 with goals as the only reward.

### Amendment 2, committed before any validation or final score

An earlier draft of Amendment 1 cut the final to 96 openings because the machine slept for most of the session.
The budget is awake compute, not wall-clock, so that cut is withdrawn and the sizes registered at the top stand:

- Validation: 660,000,000 to 660,000,095 (96 openings) against the held-out panel.
- Final: 670,000,000 to 670,000,191 (192 openings) against torso vision, the first 96 of them also against ball tracking.
- Full pitch: eight fifteen-minute openings in both orders, 670,001,000 to 670,001,007, against the held-out low block. Arms: the frozen learned policy, the rule control, torso only, each paired with the hand-written looks.
- Ladder: 650,001,000 to 650,001,031.

### Amendment 3, committed before any validation or final score: what is frozen

- **Frozen policy (primary).** Round 1, update 16: the highest goal difference on selection seeds, +0.26 [+0.14, +0.37]. Its evaluation play holds the look over the right shoulder 99% of the time. Files: `specs/final.json`, `weights.json`.
- **Declared secondary.** Round 2, update 24 (48 updates in all): selection goal difference +0.14 [+0.01, +0.26], direct receptions +0.28 [+0.01, +0.55]. It is a different kind of policy: stalest teammate 36% of the time, left shoulder 37%, nearest opponent 26%, 78 turns per player-minute, 87% of teammate observations fresh against 79% for torso vision. Files: `specs/second.json`, `weights-second.json`. It is scored once on the same validation and final seeds as the primary. The headline comes from the primary whatever the secondary shows.
- **Expectation for the secondary.** Goal difference about +0.08 per game with an interval that includes zero, direct receptions about +0.15. On the full pitch I expect it to behave like the rule control: more direct receptions than the hand-written looks.

## Results

### Final, 3v3: the frozen policy against torso vision

Scored once on final seeds 670,000,000 to 670,000,191, from both sides, 60-second games.
Goal difference per game. One opening is one unit.

| Panel | Games | Baseline | Learned | Paired difference | 95% interval | Gained / equal / lost |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| compact | 768 | +0.122 | +0.312 | +0.190 | [+0.075, +0.306] | 94 / 39 / 59 |
| stretched | 768 | -0.109 | +0.073 | +0.182 | [+0.047, +0.318] | 89 / 47 / 56 |
| intermediate | 768 | +0.078 | +0.263 | +0.185 | [+0.061, +0.309] | 86 / 46 / 60 |
| unfamiliar | 768 | +0.172 | +0.219 | +0.047 | [-0.075, +0.169] | 75 / 52 / 65 |
| ball tracking | 768 | -0.018 | +0.122 | +0.141 | [+0.019, +0.262] | 91 / 35 / 66 |
| Pooled held-out | 3,840 | +0.049 | +0.198 | **+0.149** | [+0.093, +0.205], bootstrap [+0.093, +0.206] | 121 / 15 / 56 |
| Head to head | 384 | 130 won, 184 drawn, 70 lost | | +0.190 | [+0.104, +0.277] | 83 / 67 / 42 |
| Against ball tracking as the baseline, first 96 openings | 1,920 | +0.004 | +0.182 | +0.178 | [+0.097, +0.259] | 60 / 6 / 30 |

Both intervals clear zero, so the amended rule scores a win.
The gain holds against four of the five held-out opponents and is not distinguishable from zero against the unfamiliar one.
It matches the amended expectation of +0.15 and is smaller than the +0.26 on selection seeds and the +0.21 on validation seeds.

What moved, pooled over the panel, per team per game:

| Measure | Baseline | Learned | Paired difference | 95% interval |
| --- | ---: | ---: | ---: | --- |
| Goals | 0.49 | 0.55 | +0.06 | [+0.02, +0.10] |
| Goals conceded | 0.44 | 0.35 | -0.09 | [-0.13, -0.05] |
| Shots | 2.54 | 3.02 | +0.48 | [+0.33, +0.63] |
| Shots against | 2.41 | 1.89 | -0.52 | [-0.68, -0.35] |
| Passes | 7.34 | 5.29 | -2.05 | [-2.21, -1.89] |
| Direct receptions | 2.01 | 1.73 | -0.29 | [-0.37, -0.21] |
| Turnovers | 3.82 | 3.85 | +0.03 | [-0.07, +0.13] |
| Possession | 48.5% | 51.3% | +2.8 points | [+1.7, +3.9] |
| Territory | +0.01 | +0.09 | +0.08 | [+0.06, +0.10] |

The team passes less, carries and shoots more, and plays further up the pitch. Most of the gain is goals not conceded.

One opening that improved: seed 670,000,012 at home against the intermediate opponent. The learned team scores at 33.7 s and wins 1-0 with 3 passes and 7 carries. The baseline loses 0-2 with 12 passes, conceding at 13.4 s and 33.0 s.
One that got worse: seed 670,000,009 at home against the stretched opponent. The baseline scores at 26.9 s and wins 1-0. The learned team concedes at 48.4 s and loses 0-1.

### What the frozen policy does

Gaze traces on 16 development openings from both sides (643,000,000 to 643,000,015, 32 games per row).
"Stale or missing" is the share of observations made on a remembered ball or none.

| Team | Turns per player-minute | Ball stale or missing | Teammates seen fresh | Opponents seen fresh | Looks held |
| --- | ---: | ---: | ---: | ---: | --- |
| Torso vision | 0.0 | 11.0% | 79.4% | 82.2% | ahead 100% |
| Ball tracking | 1.3 | 10.4% | 79.8% | 81.2% | ball 98% |
| Perfect vision (ceiling) | 0.0 | 9.2% | 96.8% | 95.3% | ahead 100% |
| Scan rule | 73.0 | 10.2% | 91.1% | 85.0% | stalest teammate 38%, ahead 28%, each shoulder 17% |
| **Frozen policy** (round 1, update 16) | 3.2 | 15.3% | 67.1% | 64.4% | right shoulder 99% |
| Fixed look over the left shoulder | 1.8 | 15.3% | 67.4% | 64.4% | left shoulder 100% |
| **Secondary** (round 2, update 24) | 77.5 | 10.9% | 87.4% | 85.3% | left shoulder 37%, stalest teammate 36%, nearest opponent 26% |

The frozen policy is a constant.
The hand-written passer only considers a teammate seen in the last 0.6 seconds, so a team that sees fewer teammates passes less.
Fixed looks with no learning, on the selection seeds against the familiar opponent, did the same: left shoulder +0.26 goals [+0.13, +0.38], right shoulder +0.16 [+0.04, +0.28], both with about 2 fewer passes and 0.9 more shots a game.
So the result says more about the 3v3 team's pass choice than about gaze: it passes more than is good for it, and anything that hides teammates helps.
The ceiling test points the same way: perfect vision added one pass a game and goal difference went to -0.06.

### The declared secondary: a policy that does scan

Same final seeds, same panel, scored once.

| Measure | Paired difference | 95% interval | Gained / equal / lost |
| --- | ---: | --- | --- |
| Goal difference | +0.031 | [-0.025, +0.086] | 99 / 12 / 81 |
| Direct receptions | +0.119 | [+0.039, +0.198] | 106 / 8 / 78 |
| Passes | +0.57 | [+0.41, +0.72] | 135 / 2 / 55 |
| Turnovers | +0.13 | [+0.03, +0.22] | 109 / 8 / 75 |
| Head-to-head goal difference | +0.039 | [-0.046, +0.124] | 73 / 55 / 64 |

A null on goals. Direct receptions rose by 6% (2.01 to 2.13), which is half of what perfect vision gives.
This is the result the first registration predicted: about +0.10 receptions and flat goals.
Its validation score of +0.10 goals [+0.02, +0.18] did not hold on the final seeds.

### Transfer to 11v11

Eight fifteen-minute openings in both orders (670,001,000 to 670,001,007) against the held-out low block.
Each arm replaces the home team's looks and is paired with the hand-written looks. 16 games per arm, per team per fifteen minutes.

| Arm | Goal difference | 95% interval | Gained / equal / lost | Direct receptions (from 41.3) | Passes | Shots | Possession |
| --- | ---: | --- | --- | ---: | ---: | ---: | ---: |
| Scan rule (hand-set control) | +0.69 | [+0.32, +1.06] | 6 / 2 / 0 | +11.3 [+6.0, +16.5] | +14.4 | +3.3 [+1.2, +5.3] | +12.2 points |
| Secondary (learned scan) | +0.19 | [-0.26, +0.64] | 3 / 3 / 2 | +8.4 [+4.0, +12.7] | +14.5 | +2.1 [-0.8, +4.9] | +7.1 points |
| Frozen policy (right shoulder) | +0.50 | [+0.18, +0.82] | 5 / 3 / 0 | -5.1 [-8.8, -1.5] | -17.3 | +6.8 [+2.9, +10.6] | +26.6 points |
| Torso only | -0.31 | [-0.57, -0.05] | 0 / 4 / 4 | -4.6 [-9.6, +0.5] | -7.7 | -2.7 [-4.6, -0.8] | -4.3 points |

- The hand-written looks are worth something: taking them away costs goals, shots and possession.
- Both scanning arms beat the hand-written looks on direct receptions, by 27% (rule) and 20% (learned scan). The rule also wins on goals. The learned scan was trained only in 3v3 and moved to the full pitch unchanged.
- The frozen policy wins on goals the same way as in 3v3: fewer passes, more shots, far more of the ball. It also loses the ball 15 more times and raises contact bursts by 67%. See the audit.
- These are eight openings against one opponent. The intervals are wide and the result needs a larger sample before anyone relies on it.

### Exploit audit

Final games, summed over the panel.

| Arm | Contact bursts | Repeat strikes | Concentrated contacts | Furthest outside (m) |
| --- | ---: | ---: | ---: | ---: |
| 3v3 baseline (torso vision), 1,920 games | 12,515 | 1 | 179 | 1.44 |
| 3v3 frozen policy | 12,570 | 2 | 168 | 1.63 |
| 3v3 secondary | 13,516 | 0 | 192 | 1.46 |
| 11v11 hand-written looks, 16 games | 188 | 0 | 0 | 0.93 |
| 11v11 scan rule | 236 | 0 | 0 | 0.90 |
| 11v11 secondary | 228 | 0 | 0 | 0.93 |
| 11v11 frozen policy | 314 | 0 | 0 | 1.13 |
| 11v11 torso only | 176 | 0 | 0 | 0.88 |

- **3v3, frozen policy.** Contact bursts are level (+0.4%) and concentrated contacts are lower. Runners leave the pitch a little further: the furthest in any game is 1.63 m against 1.44 m. One learned-arm game of 1,920 passes the 1.5 m line the shared audit uses (seed 670,000,160 at home against intermediate), 26 games pass 1.0 m against 16, and the mean of each game's furthest excursion is 0.51 m against 0.45 m. That is the direction to expect from players who look away from play: they observe a stale or missing ball 15% of the time against 11% and follow it over the line. It is a small cost of this policy.
- **3v3, what I inspected.** I cannot watch video here, so I read event timelines of three gained openings (670,000,012 against intermediate, 670,000,003 against stretched, 670,000,019 against ball tracking) and three lost ones (670,000,009 and 670,000,004 against stretched, 670,000,024 against compact), both arms and both sides. Goals in both arms come the same way: a shot within a second or two of winning the ball near the opponent's goal, often after their restart. The learned arm has more carries and shots and fewer passes. The shared replay audit on 12 final openings reported no errors for either arm (contact-burst warnings 134 against 146, concentrated-contact warnings 2 against 4). The 3v3 gain is ordinary football made from a different mix of decisions.
- **3v3, secondary.** Contact bursts are 8% higher for 2.3 points more possession.
- **11v11, frozen policy: a red flag.** Contact bursts rise from 188 to 314 (+67%) while possession rises from 34% to 61%. Per unit of possession the rate is about level (519 against 555 bursts per full share of possession), so more of the ball explains most of it. I did not inspect these games contact by contact, so I cannot rule out a contact route. The full-pitch goal gain of the frozen policy is reported as suspect and is not proposed for promotion.
- **11v11, scan rule and secondary.** Contact bursts are up 26% and 21% with 12 and 7 points more possession. Per unit of possession they are level or lower (511 and 556 against 555).

### Ladder

[ladder.json](ladder.json): 32 selection openings (650,001,000 to 650,001,031), each checkpoint against three fixed rungs from both sides, 2,496 games, torso vision anchored at 1000.

| Rung | Elo | 95% interval |
| --- | ---: | --- |
| Torso vision (anchor) | 1000 | |
| Perfect vision (research ceiling, not playable) | 1008 | [983, 1033] |
| Ball tracking | 1037 | [1017, 1056] |
| Update 4 | 991 | [962, 1022] |
| Update 8 | 1049 | [1013, 1090] |
| Update 12 | 1113 | [1065, 1159] |
| **Update 16 (frozen)** | 1084 | [1046, 1122] |
| Update 20 | 1088 | [1051, 1127] |
| Update 24 | 1086 | [1050, 1123] |
| Updates 28 to 48 (round 2, goals only) | 1009 to 1035 | every interval includes 1000 |

The checkpoints climb for twelve updates and then hold about 85 points above torso vision, which is the stretch where the scored policy settles on the shoulder look.
Round 2 unlearns the shoulder look and falls back to within 35 points of the baseline.
Perfect vision sits level with torso vision, which is the ceiling test again.

## Improvements

| # | Expected | Observed | Change made |
| --- | --- | --- | --- |
| 0 | Perfect vision helps a 3v3 team score. | Ceiling test on 2,112 games: goal difference -0.06 [-0.15, +0.03], direct receptions +0.25 [+0.13, +0.38]. On the full pitch +4.0 direct receptions per five minutes over the hand-written looks, which themselves add +1.1 over torso only. | Registered direct receptions as the 3v3 primary. Added the full-pitch transfer and a rule control. |
| 1 | PPO on goals plus half a point per direct reception (2,304 games, 24 updates) recovers part of the reception ceiling: +0.10 receptions, goals flat. | Selection, familiar opponent: goal difference +0.26 [+0.14, +0.37] at update 16, rising with training. Direct receptions -0.30, passes -2.0, shots +1.0, shots against -0.6, territory +0.11. The sampled training policy looked different: +0.2 receptions and flat goals from the first update. Evaluation takes the most likely choice, so the scored policy is not the one PPO optimised. | Amendment 1. Round 2 continues from update 24 with goals as the only reward, no entropy bonus and half the step size, so the sampled and the scored policy converge. Fixed single-look policies are scored on the same seeds to learn what the policy amounts to. |
| 1b | The round 1 policy is a scanning policy, since its sampled play looked around. Moved to 11v11 it should trail the hand-written looks. | Traces: evaluation play holds one look, over the right shoulder, 99.9% of the time. It sees fewer teammates (67% of observations fresh against 79% for torso vision) and loses the ball more (14.6% stale or missing against 11.0%). Fixed looks on the same selection seeds: left shoulder +0.26 goals [+0.13, +0.38], right shoulder +0.16 [+0.04, +0.28], nearest opponent +0.06 [-0.06, +0.19], stalest teammate +0.07 [-0.03, +0.18]. Both shoulder looks cut passes by about 2 a game and add about 0.9 shots. On 12 development 11v11 openings the right-shoulder policy beat the hand-written looks by +0.25 goals per five minutes [+0.12, +0.38] with 6 fewer passes, 27 points more possession and 56% more contact bursts (347 against 222), which is a red flag. | No change to round 2, already running. The finding is logged as it stands: the gain comes from seeing less, not from looking better. The full-pitch gain is treated as a suspected contact exploit until the final flags are read. |
| 2 | Goals as the only reward, no entropy bonus and half the step size (2,304 more games from update 24) make the sampled and the scored policy converge, and goal difference on selection seeds at least matches round 1. | Goal difference on selection seeds fell: +0.09, -0.04, -0.08, +0.14, +0.05, +0.14 at round 2 updates 4 to 24, against +0.16 to +0.26 for round 1. The scored policy left the shoulder look and passing returned (+0.57 a game at the last update). Traces show a real scanning policy at the last update: stalest teammate 36%, left shoulder 37%, nearest opponent 26%, 87% of teammate observations fresh, the ball no staler than with torso vision, direct receptions +0.28 [+0.01, +0.55]. The round 1 checkpoints at updates 12 and 16 both hold the right-shoulder look 99% of the time, so the +0.26 against +0.16 between updates 16 and 24 is noise between near-identical policies. The critic's explained variance rose from 0.23 to 0.60. | Froze round 1 update 16 by the registered rule and declared round 2 update 24 as a secondary on the same seeds (Amendment 3). The evolution control was paused after 3 generations so validation runs first. It resumes at full size afterwards. |
| 3 | Validation on 96 fresh openings against the five held-out opponents: the frozen right-shoulder policy keeps about +0.15 goals per game, the secondary about +0.08 with an interval that includes zero. | Primary: +0.21 [+0.13, +0.28], 66 gained, 3 equal, 27 lost, positive against all five opponents, passes -2.05, direct receptions -0.19 [-0.32, -0.07], contact bursts 6,301 against 6,249. Secondary: +0.10 [+0.02, +0.18], 49 gained, 9 equal, 38 lost, direct receptions +0.14 [+0.02, +0.26], contact bursts 6,712 against 6,249. Both beat the baseline head to head (+0.23 and +0.21). | None. Both passed, so the final was run once on 192 untouched openings with nothing changed. |
| 4 | Final on 192 untouched openings: the frozen policy keeps about +0.15 goals a game with receptions down by about 0.2. The secondary shows about +0.08 goals with an interval that includes zero and +0.15 receptions. On the full pitch the frozen policy trails the hand-written looks on receptions, the rule control adds about 6 receptions and 1.5 shots per fifteen minutes, and the secondary behaves like the rule. | Frozen policy: +0.149 [+0.093, +0.205], 121 gained, 15 equal, 56 lost, receptions -0.29 [-0.37, -0.21]. Secondary: +0.031 [-0.025, +0.086], receptions +0.12 [+0.04, +0.20]. Full pitch, eight openings: frozen policy +0.50 goals [+0.18, +0.82] with receptions -5.1 and contact bursts +67%. Rule +0.69 goals [+0.32, +1.06], receptions +11.3 [+6.0, +16.5], shots +3.3. Secondary receptions +8.4 [+4.0, +12.7], goals +0.19 [-0.26, +0.64]. The expectations held. The rule did about twice as well as expected. The frozen policy's full-pitch goal gain repeated what the development seeds had shown, with the same contact flag. | None to the policies. The frozen policy stays in research. The scan rule is written up as the promotion candidate for the full pitch. |
| 5 | Control: an evolution strategy on the 49-number rule (12 generations, 108 games each, fitness goals plus half a point per reception, start at always looking ahead) finds either the shoulder look or a scan and gains at least +0.1 goals on selection seeds. | Null. Generations 4, 8 and 12 on the selection seeds: +0.04 [-0.09, +0.16], +0.02 [-0.11, +0.14], -0.10 [-0.23, +0.02] goals, receptions within noise. Inside every generation the best candidate's fitness sat 0.4 to 0.7 above the mean on six openings, which is noise larger than the +0.2 effect the search had to find, so it wandered. | None. Logged as a control. A fair evolution run needs several times more openings a generation. |

## Limits

- **The 3v3 win is not better perception.** The frozen policy is a constant look that hides teammates from the passer. It depends on the hand-written 3v3 team passing more than is good for it. If pass choice improves (experiment 02), this gain should shrink or reverse.
- **The primary metric was amended after selection-seed evidence.** The amendment was committed before any validation or final seed was read, but a reader who holds to the first registration should score the frozen policy a loss on receptions.
- **The scored policy is not the one PPO optimised.** Training plays sampled choices. Scoring plays the most likely choice. In round 1 the sampled play spread over all seven looks (the right shoulder was 26% of samples at the last update) while the most likely choice collapsed onto that one look. The scored behaviour is a by-product of training that checkpoint selection kept, not the behaviour the gradient was improving.
- **Opponents.** Training met only the baseline team. The held-out panel is four support profiles of the same hand-written brain plus ball tracking. Against the unfamiliar profile the gain is +0.05 [-0.08, +0.17].
- **The full pitch is eight openings against one opponent.** Fifteen-minute openings, the low block, both orders. Goals there are rare (0.3 a team per opening for the hand-written looks), so every goal interval is wide. The scan rule's development check used a different opponent mix and agreed on receptions and shots.
- **The scan rule was hand-set on development seeds, not learned.** Its 49 numbers were chosen by me after small development comparisons of three variants. The evolution control did not find it.
- **The ball-safe clamp re-states the sensor.** `gaze.ts` computes the view cone's half-angle from the sensor's threshold with an allowance. If the sensor changes, the clamp is wrong until it follows. A promoted version should ask the sensor.
- **Perfect vision is a research ceiling.** `peripheral: -10` opens the view cone all round. Bodies still block sight and memory still fades. It is never a playable policy and no result here uses it as one.
- **Contact bursts follow possession.** A team with more of the ball makes more contacts. The frozen policy's full-pitch arm has 67% more bursts on 78% more possession. I did not inspect those contacts one by one.
- **Compute is estimated.** The laptop slept through most of the session, in the middle of matches. The raw worker time is 21.3 hours. With each match capped at five times the median time of like matches it is 5.0 hours.
- **Traces use 16 development openings from both sides.** They are not final-seed numbers.

## Simulations

| | Games | Simulated minutes | Player decisions | CPU hours (sleep gaps removed) |
| --- | ---: | ---: | ---: | ---: |
| Training: PPO round 1 | 2,304 | 2,304 | | 0.66 |
| Training: PPO round 2 | 2,304 | 2,304 | | 0.59 |
| Training: evolution control | 1,296 | 1,296 | | 0.04 |
| **Training total** | **5,904** | **5,904** | 42.5 million | **1.29** |
| Evaluation, 3v3: ceiling, selection, ladder, validation, final (distinct cached games) | 19,008 | 19,008 | | |
| Evaluation, 11v11: ceiling, development checks, final arms | 320 | 2,400 | | |
| Evaluation, not cached: traces, clip scans, audit re-plays of final openings | 5,732 | 5,745 | | |
| **Evaluation total** | **25,060** | **27,153** | 242.4 million | **3.70** |
| **All** | **30,964** | **33,057** | **284.9 million** | **4.99** |

One decision is one player observation at 20 Hz. The gaze choice itself is made four times a second.
33,057 simulated minutes is about 551 hours of football. 350 of the games are 11v11.
`results.json` holds the same totals and the method. Raw logged worker time: 21.3 hours, most of it the laptop asleep in the middle of a match.
The registered budget was about 5,000 training games and 8,000 evaluation games. Training came to 5,904. Evaluation ran to three times its budget because a declared secondary, the ladder, the fixed-look controls and the audit re-plays were added.

## Reproduce

From the repository root. Python is the research virtual environment (`research/intelligence/.venv/bin/python`), Node is 22.
The frozen policies were committed at `87c780a`. The final was queued at `f394c1d`. `gaze.ts` has not changed since `194e8c0`. `reward.ts` last changed at `c235094`, after round 1: the critic's mirror for 11v11, which leaves every 3v3 value as it was.

```bash
export RL_WORKERS=1 OMP_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1
E=research/rl/experiments/06-learned-gaze

# Ceiling tests (development seeds).
node research/rl/core/cli.ts paired --candidate $E/specs/perfect.json --baseline $E/specs/baseline.json --opponents heldout \
  --experiment 06-learned-gaze --split train --offset 40000000 --count 96 --seconds 60 --head-to-head --out $E/results/ceiling-3v3-perfect.json
for arm in perfect torso; do
  node research/rl/core/cli.ts paired --env 11v11 --seconds 300 --candidate $E/specs/${arm}11.json --baseline $E/specs/hand11.json \
    --opponents $E/specs/intensity11.json,$E/specs/low-block11.json --experiment 06-learned-gaze --split train --offset 41000000 --count 12 \
    --out $E/results/ceiling-11v11-$arm.json
done

# Round 1, selection and traces.
python $E/train_ppo.py --run r1 --iterations 24 --openings 48 --bias 0.5
python $E/pick.py --run r1 --iterations 4 8 12 16 20 24 --count 96
python $E/diag.py r1-016=specs/r1-016.json r1-012=specs/r1-012.json r2-004=specs/r2-004.json r2-016=specs/r2-016.json \
  r2-024=specs/r2-024.json fixedLeft=specs/fixed-left.json --count 16 --out results/trace-3v3-candidates.json

# Round 2 and the evolution control.
python $E/train_ppo.py --run r2 --init artifacts/rl/06-learned-gaze/r1/iter-024.json --goal-only --entropy 0 --lr 5e-4 \
  --seed-offset 1000000 --iterations 24 --openings 48
python $E/pick.py --run r2 --iterations 4 8 12 16 20 24 --count 96
python $E/train_es.py --run es1 --generations 12 --openings 6
python $E/pick.py --run es1 --kind es --iterations 4 8 12 --count 96

# Freeze, validate, final (once).
python $E/finalize.py freeze --spec specs/r1-016.json
python $E/finalize.py freeze --spec specs/r2-024.json --name second
for spec in final second; do
  out=$([ $spec = final ] && echo "" || echo "-second")
  node research/rl/core/cli.ts paired --candidate $E/specs/$spec.json --baseline $E/specs/baseline.json --opponents heldout \
    --experiment 06-learned-gaze --split validation --count 96 --seconds 60 --head-to-head --out $E/results/validation-3v3$out.json
  node research/rl/core/cli.ts paired --candidate $E/specs/$spec.json --baseline $E/specs/baseline.json --opponents heldout \
    --experiment 06-learned-gaze --split final --count 192 --seconds 60 --head-to-head --out $E/results/final-3v3$out.json
done
node research/rl/core/cli.ts paired --candidate $E/specs/final.json --baseline $E/specs/track-ball.json --opponents heldout \
  --experiment 06-learned-gaze --split final --count 96 --seconds 60 --out $E/results/final-3v3-vs-track-ball.json

# Full pitch, eight fifteen-minute openings. Two workers are allowed here.
for pair in rule-both11:rule-both11 torso11:torso11 final11:learned second11:second; do
  node research/rl/core/cli.ts paired --env 11v11 --seconds 900 --candidate $E/specs/${pair%%:*}.json --baseline $E/specs/hand11.json \
    --opponents $E/specs/low-block11.json --experiment 06-learned-gaze --split final --offset 1000 --count 8 --out $E/results/final-11v11-${pair##*:}.json
done

# Ladder, audit, results and media.
python $E/finalize.py ladder --r1 4 8 12 16 20 24 --r2 4 8 12 16 20 24 --final r1-016
node research/rl/core/cli.ts ladder --config $E/ladder.config.json --out $E/ladder.json
python $E/audit.py openings --spec specs/final.json --count 32
python $E/audit.py watch --spec specs/final.json --seed 670000012 --opponent intermediate
python $E/audit.py replay --spec specs/final.json --count 12
python $E/finalize.py results
node research/rl/core/cli.ts record --media $E/media.json --out artifacts/rl-showcase/06-learned-gaze/replays
```

Matches are deterministic for the same specs and seed: re-playing all 3,840 final panel games for the audit reproduced the final's goal totals and contact-burst counts exactly. PPO uses a fixed seed. I did not re-run training to confirm identical weights.

## Promotion candidate

Nothing is promoted and no file under `src/` is changed.

- **Candidate.** The scan rule for the 11v11 `attention` choice: look at the stalest remembered teammate, otherwise glance over each shoulder about once a second, and never turn so far that the ball leaves the view cone. Spec: [specs/rule-both11.json](specs/rule-both11.json).
- **Evidence.** Final seeds, held-out low block: direct receptions +11.3 per fifteen minutes [+6.0, +16.5], 8 openings gained and none lost. Goals +0.69 [+0.32, +1.06]. Development seeds, two opponents: receptions +3.1 per five minutes [+1.8, +4.5], shots +0.9 [+0.4, +1.3]. Contact bursts level per unit of possession.
- **Owner.** Perception and attention, in the [handoff table](../../../../docs/HANDOFF.md#who-changes-what).
- **Before it ships.** A larger full-pitch sample against more than one opponent, the clamp reading the cone from the sensor instead of re-stating it, and `npm test`.
- **Not a candidate.** The frozen learned policy. It works by hiding teammates and its full-pitch arm carries the contact flag.

## Shared changes

Four files in `research/rl/core`, commit `51e47e0`. All are opt-in and no file under `src/` changed.

- `spec.ts`: `TeamSpec.peripheral?: number`, the cosine offset of the 3v3 view cone (default 0). The 11v11 side already sets it per role through `abilities`. Needed for the perfect-vision ceiling.
- `arena.ts`: `PlayOptions.gaze?: boolean`. With kept frames, every frame gains `gaze`, one bearing per player in player order: the line of sight the sensor used at that tick, or the torso when gaze is not independent. Presentation only. 3v3 passes `peripheral` to the brain when it is set.
- `record.ts`: `RecordRequest.gaze`. `cli.ts`: `--gaze` on `record`, and `"gaze": true` on a `media.json` clip.

**The recorder could not carry gaze before this.** The media renderer already draws a gaze wedge for a clip's `focus` players when frames carry `gaze`, so this was the whole missing piece. All five clips here are recorded with it.

Identity evidence, before the change and after it, and again at the head of this branch:

- Default 3v3 recording, seed 680,000,001, 0 to 20 s: sha256 `2ea9cefd02c552887449501d6200aa8437657d0039668380aa5f39b0bf9662bd` each time.
- Default 11v11 recording, seed 680,000,001, 0 to 10 s: sha256 `f0ef32595d3678a56094bf736125a3acbc195815e657b521060b78f655447b11` each time.
- Default `play` result, 3v3 seed 680,000,002, without the timing field: identical before and after.
- A recording with `--gaze` equals the default recording once `gaze` is removed, in 3v3 and 11v11. A module that always looks ahead replays torso vision frame for frame.
- `node --test research/rl/core/*.test.ts`: 8 pass, 0 fail, before, after and at the head.
- `npm test` was not run. Nothing under `src/` changed.

