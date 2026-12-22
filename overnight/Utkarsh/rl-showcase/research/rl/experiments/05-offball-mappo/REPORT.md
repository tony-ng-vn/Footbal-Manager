# Can three players learn where to stand?

**Yes. Three players sharing one small network, trained by multi-agent PPO from goals alone, finished +0.217 goals per game ahead of the hand-written support policy (95% interval +0.174 to +0.260) on 320 final openings against five held-out opponents, and +0.153 (+0.108 to +0.197) ahead of the best two-number profile.**
It stays in research: the gain is a higher line in 3v3, it costs about 10% more running, and the 11v11 check is too small to show anything.

## Expectation

Registered before any final score.

- **Question.** In the 3v3 minute, can the three players of one team learn off-ball positions together, with one shared network, so the team finishes ahead of the hand-written support policy against opponents it never trained on?
- **Hypothesis.** Positions drive outcomes here: every matched ball path changed when the two support numbers changed. The two-number search in this folder ([profiles.json](profiles.json)) found that a higher screen (depth 0.25 instead of 0.42) gains +0.23 ± 0.05 goals per game against the baseline on 160 selection openings, mostly by winning the ball earlier and shooting more (2.96 against 2.38 shots per game). A learned offset of a few metres can express that step and can also depend on the situation. I expect the learned team to gain **+0.15 to +0.30 goals per game** over the baseline, pooled across the held-out panel. I expect the margin over the best two-number profile to be small, **0 to +0.10**, and I think a null there is the most likely outcome.
- **Change.** One decision: where an off-ball player stands in open play. [offball.ts](offball.ts) wraps the `support` hook. The hand-written policy still picks the target. A shared network reads 36 numbers from that player's private belief (own position and velocity, the ball with its sighting age, the hand-written target and whether it is a support or a cover target, the two remembered teammates and three remembered opponents with ages) and adds a bounded offset (at most 3 m forward or back and 3 m sideways), held for 8 observations (0.4 s). The offset is off at restarts, where the laws place the players. The policy is exactly mirror-symmetric across the long axis.
- **Training.** Multi-agent PPO with shared weights. **The critic is centralized and sees the true state** (clock, true ball, all six true positions and velocities, who has the ball). It is used only to estimate advantages in training. **The actor never sees it.** Reward: +1 for a goal scored and -1 for a goal conceded, to every teammate, with the episode ending at the goal. No shaping unless a later round registers it in the Improvements table before running.
- **Baseline.** The hand-written support policy with the default profile (range 7 m, depth 0.42). The first policy has a zero last layer and replays the baseline frame for frame.
- **Controls.** (1) The best two-number profile from [profiles.py](profiles.py), chosen on selection seeds. The learned team must beat it, not only the default. (2) Evolution strategies on the same actor network ([es_control.py](es_control.py)).
- **Primary metric.** Paired goal difference per 60 s game, learned minus baseline, same openings from both sides, pooled over the five held-out opponents and clustered by opening. Higher is better.
- **Secondary, also registered.** The same paired difference with the best two-number profile in the baseline arm. Head to head against the baseline and against the best profile. Shots, direct receptions, turnovers and distance covered per player. Exploit flags per arm.
- **Opponents.** Training: the baseline. Later rounds may add the learner itself and two-number profiles found by my own search. Never the held-out panel. Held out, for validation and final: compact (5.5, 0.64), stretched (10, 0.24), intermediate (8, 0.5), unfamiliar (9, 0.62) and the ball-tracking team.
- **Seeds.** Experiment 5 owns 500,000,000 to 599,999,999.
  - Train 500,000,000 to 549,999,999: PPO rounds from offsets 0, 1,000,000, 2,000,000 and so on, ES from 30,000,000, the profile grid at 40,000,000 to 40,000,031 (refinement from 41,000,000), the development monitor at 45,000,000 to 45,000,095.
  - Selection 550,000,000 on: profile pick 550,000,000 to 550,000,159 (refinement pick 550,000,160 to 550,000,319), checkpoint ladders from 550,001,000.
  - Validation 560,000,000 on: checks of chosen checkpoints and the heat map.
  - Final 570,000,000 to 570,000,319: 320 openings, scored once after freezing.
  - Demo 580,000,000 on: clips only.
- **Decision rule.** A **win** needs the normal and the bootstrap 95% interval of the primary metric to clear zero on the final seeds. "Beats the best two-number profile" is claimed only if the same holds with that profile in the baseline arm. A win against the baseline that does not beat the profile is reported as exactly that: the two numbers explain the gain. Anything else is a null or a loss. In every case the frozen policy stays in research unless it also passes the transfer check and the exploit audit.
- **Budget.** 2 workers, about 3.5 hours, 60,000 to 90,000 games. At least two improvement rounds before accepting a null.

## Results

Final seeds 570,000,000 to 570,000,319, scored once after freezing. Every number is goal difference per 60 s game from the listed team's side. Each opening is played from both sides.

**Against the hand-written team (the primary metric).**

| Panel | Games | Baseline arm | Learned | Paired difference | 95% interval | Gained / equal / lost |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| compact | 1,280 | +0.136 | +0.370 | +0.234 | +0.136 to +0.333 | 163 / 62 / 95 |
| stretched | 1,280 | -0.156 | +0.048 | +0.205 | +0.108 to +0.302 | 151 / 72 / 97 |
| intermediate | 1,280 | +0.087 | +0.269 | +0.181 | +0.090 to +0.272 | 152 / 65 / 103 |
| unfamiliar | 1,280 | +0.164 | +0.392 | +0.228 | +0.140 to +0.316 | 163 / 68 / 89 |
| track-ball | 1,280 | -0.031 | +0.206 | +0.237 | +0.147 to +0.328 | 161 / 73 / 86 |
| **Pooled held-out** | 6,400 | +0.040 | +0.257 | **+0.217** | **+0.174 to +0.260** | 214 / 17 / 89 |
| Head to head | 640 | | 225 wins, 321 draws, 94 losses | +0.244 | +0.186 to +0.301 | 157 / 111 / 52 |

**Against the best two-number profile (range 6.5 m, depth 0.18) in the baseline arm.**

| Panel | Games | Baseline arm | Learned | Paired difference | 95% interval | Gained / equal / lost |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| compact | 1,280 | +0.189 | +0.370 | +0.181 | +0.084 to +0.278 | 160 / 69 / 91 |
| stretched | 1,280 | +0.000 | +0.048 | +0.048 | -0.049 to +0.146 | 126 / 86 / 108 |
| intermediate | 1,280 | +0.136 | +0.269 | +0.133 | +0.035 to +0.230 | 148 / 70 / 102 |
| unfamiliar | 1,280 | +0.145 | +0.392 | +0.247 | +0.147 to +0.346 | 169 / 61 / 90 |
| track-ball | 1,280 | +0.053 | +0.206 | +0.153 | +0.064 to +0.243 | 146 / 79 / 95 |
| **Pooled held-out** | 6,400 | +0.105 | +0.257 | **+0.153** | **+0.108 to +0.197** | 199 / 23 / 98 |
| Head to head | 640 | | 198 wins, 311 draws, 131 losses | +0.128 | +0.061 to +0.196 | 131 / 107 / 82 |

**Transfer.**

| Check | Games | Baseline arm | Learned | Paired difference | 95% interval | Gained / equal / lost |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| 11v11, five-minute openings, possession plan against the held-out low block | 40 | 2 goals for, 0 against | 2 goals for, 0 against | +0.000 | -0.253 to +0.253 | 2 / 7 / 1 |

The learned team beats the hand-written team against all five held-out opponents, each interval clear of zero, and wins 225 of 640 direct games while losing 94.
It also beats the best two-number profile, pooled and against four of the five opponents. Against the stretched opponent the margin over the profile is +0.048 with an interval that includes zero.
The gain is mostly defence. Against the hand-written arm the learned team concedes 0.32 goals per game instead of 0.46 (-0.137 (-0.165 to -0.109)), faces 1.78 shots instead of 2.33, and scores 0.58 instead of 0.50 (+0.080 (+0.048 to +0.112)).
Against the profile arm the scoring is the same (+0.009 (-0.025 to +0.043)) and the whole margin is goals not conceded (-0.144 (-0.171 to -0.116)).
Direct receptions fall (-0.138 (-0.202 to -0.074) per game against the hand-written arm) while passes rise (+0.583 (+0.467 to +0.699)): the team passes more and receives cleanly a little less often. Turnovers and recoveries both rise by about 0.17 per game. Territory rises by 0.07 on a scale from -1 to +1.

One opening that improved: demo seed 580,000,067. The hand-written team is facing a shot at 10.8 s. The learned #8 steps in at 6.7 s, #7 is five metres higher, and #9 scores at 10.7 s.
One that got worse: demo seed 580,000,039. The learned #7 is high, the opponents carry through, and the learned team concedes at 10.9 s while the hand-written team is shooting at the other end.
In the audited validation sample the largest gain was seed 560,000,034 against the stretched opponent (+2.0 goals over both sides) and the largest loss seed 560,000,035 against the same opponent (-1.5).

The 11v11 check moves only the learned module across, with no retraining. Goals were level. Shots (54 against 44) and territory (0.26 against 0.19) lean toward the learned side and contact bursts fell (81 against 97). Ten openings cannot support a claim either way. It shows the module does not break the full game.

### What the players do differently

Read from the frozen policy with exploration off ([evidence/offsets.json](evidence/offsets.json), 11,875 decisions):

| Phase | Forward offset | Toward the ball's side | Size |
| --- | ---: | ---: | ---: |
| Supporting (a teammate has the ball) | +0.82 m | +0.38 m | 1.02 m |
| Covering (they have the ball) | +1.17 m | +0.27 m | 1.27 m |

The learned offset is small and steady: about a metre up the pitch and a little toward the ball, more when covering and more the higher the ball is.
It never uses the 3 m it is allowed. Over a match the small step compounds: in [heatmap.json](heatmap.json) (96 games per arm against the hand-written team) the three players' average positions sit 1.3 to 3.4 m further up the pitch, and each covers 117 m per minute instead of 106 m.
The two-number profile reaches for the same idea in defence only (a screen nearer the ball). It cannot say "stand higher when we have the ball", which is one place the learned margin over it can come from.

### Exploit audit

Final games, 3,200 per arm, each arm's own team only:

| Arm | Contact bursts | Repeat strikes | Concentrated contacts | Furthest outside (m) |
| --- | ---: | ---: | ---: | ---: |
| Baseline | 21,311 | 2 | 306 | 1.42 |
| Best two-number profile | 23,323 | 2 | 256 | 1.43 |
| Learned | 22,282 | 2 | 273 | 1.51 |

The learned team has 4.6% more contact bursts than the hand-written team and 4.5% fewer than the best two-number profile, a purely hand-written change that also defends nearer the ball. More duels come with a higher line, with or without learning.
The shared replay audit on 160 games per arm ([evidence/audit.json](evidence/audit.json)) found no errors in any arm and similar warnings (contact-burst warnings 1,801, 1,858 and 1,838 for baseline, profile and learned). Bursts per 100 ball contacts were 8.76, 8.87 and 9.39, so the learned team's rate per contact is about 7% above the baseline's. That is a real, small increase and is reported as such.
**Leaving the pitch.** The learned team's runners stray slightly further ([evidence/outside.json](evidence/outside.json)). The mean of each game's furthest excursion is 0.50 m against 0.47 m for the hand-written team. 40 of the 3,200 final games exceed 1 m against 28. One game exceeds the audit's 1.5 m limit: seed 570,000,121 against the intermediate opponent, learned team away, 1.508 m. The shared replay audit fails that game with two `runner-bounds` errors, and it fails none of the hand-written team's three worst games. The game ended 0-0, so no goal in the result comes from it. The module never requests a position off the pitch (its targets keep the hand-written one-metre margin), so this is not a requested position. I did not trace which action produced it. It is one audit failure in 3,200 games that the baseline does not have.
I did not watch video. I read the event sequences of three gained demo openings (580,000,067, 580,000,018, 580,000,002) and three lost ones (580,000,039, 580,000,001, 580,000,020). The goals in them come from an interception or a pass followed by a shot, not from a ball pinned between boots. The four clips in [media.json](media.json) are there to be watched, including the loss.

### Ladder

[ladder.json](ladder.json) uses 96 fresh selection openings (550,002,000 to 550,002,095) that played no part in choosing the checkpoint. The hand-written team is the anchor at 1000.
Round 1 climbs 1003, 1018, 1041, 1054, 1067, 1056 and ends at **1077** (1058 to 1097) for the frozen policy after 11,520 training games. The best two-number profile sits at 1035 (1018 to 1049). Round 2, which continued from the frozen policy, stays level at 1076, 1072, 1060 and 1073.
The selection ladder that chose the checkpoint ([evidence/selection-ladder.json](evidence/selection-ladder.json), 64 openings) also holds round 3 (1057, 1066, 1082, 1059) and the ES control (1007, 1014, 1027, 1039).

## Improvements

One entry per iteration, written before the next run.

| # | Expected | Observed | Change made |
| --- | --- | --- | --- |
| 0 | The two support numbers are near a local optimum and a search finds at most a small gain. | 36 profiles on 32 training openings, then the best six on 160 selection openings. Depth 0.25 helped at every range. Best: range 7, depth 0.25, +0.228 ± 0.047 goals per game against the baseline (goals 0.56 against 0.45, conceded 0.33 against 0.45, shots 2.96 against 2.38). The grid stopped at depth 0.25, the edge of what it tried. | Refine the search below depth 0.25 before naming the best profile. Use that profile as the bar for the learned policy. `profiles.py`, 4,544 games. **Refinement (`--refine`, 4,160 games):** 20 profiles around the winner on 64 training openings, then the best four with the first winner on 160 fresh selection openings. The first winner fell back to +0.078 ± 0.047, as a chosen maximum does. The best is now range 6.5 m, depth 0.18: +0.178 ± 0.050 goals per game against the baseline. That is the best two-number profile for the rest of this report. |
| 1 | Round 1, MAPPO from goals alone against the baseline (offset up to 3 m, held 0.4 s, noise 0.4, 192 games per update). Sparse goals give a weak gradient: I estimated a signal-to-noise ratio near 0.5 per update for a simple step forward in defence, so a gain of about +0.1 after 40 to 60 updates and nothing visible in the first ten. | Written at update 22, before round 2 was queued. Training goal difference with noise on: +0.01 over updates 1 to 10, +0.07 over 11 to 20. With noise off on 96 development openings: +0.04 at update 10 and +0.21 at update 20 (standard error about 0.09). The critic explains 45 to 50% of the return variance. The largest TypeScript against torch log-probability disagreement is below 1e-5. The laptop slept with its lid closed, and I first cut round 1 to 40 updates. The budget is awake compute, not wall-clock, so that cut was undone before round 2 started: round 1 resumes from its saved state and runs its 60 updates. With noise off it scored +0.19 at update 30. **At the end (60 updates, 12,672 games):** noise-off development score +0.04, +0.21, +0.19, +0.20, +0.24, +0.29 at updates 10 to 60, and training goal difference with noise on rose from +0.01 to +0.19 per game. On the selection ladder (64 openings, 550,001,000 to 550,001,063) the checkpoints sit at Elo 1023, 1036, 1050, 1071, 1059 and 1083, against 1000 for the hand-written team and 1033 for the best two-number profile. The expectation of +0.1 was too low. | Two weaknesses to remove. (a) One opponent: earlier studies here won against the familiar team and lost against others, so round 2 continues from round 1's last weights against a mix of the baseline, the high-screen profile (7 m, 0.25) and itself. (b) Exploration noise costs goals while training, so it drops from 0.3 to 0.2. `train.py --name r1`, then `--name r2 --init r1/it-060 --iterations 40 --opponents baseline,7:0.25,self --std 0.3 --std-end 0.2`. |
| 2 | Round 2 (the change above). Expect the mix to cost a little against the baseline and to hold up better on the selection ladder against the two-number profiles: within ±0.05 of round 1 against the baseline and ahead of it against the profiles. | 40 updates, 8,448 games. No gain over where it started: selection Elo 1080, 1062, 1071 and 1067 at updates 10 to 40 against 1083 for round 1's last checkpoint, all inside each other's intervals. Against the two-number profiles it did not hold up better either (for example 47 wins and 27 losses against the high screen at update 10, where round 1's last checkpoint had 51 and 17). The expectation of a more robust policy was not met. | The opponent mix and the lower noise bought nothing measurable at this budget, so round 2's weights are not carried forward. The frozen policy comes from round 1. |
| 3 | Round 3, registered with round 2 because the laptop may sleep between runs: the same learned offset on top of the best two-number profile instead of the default, starting from zero so its first policy is that profile exactly, against the baseline, that profile and itself. This is the direct attempt at the bar in the brief. Expect at most +0.05 over the profile after 40 updates, most likely inside the noise. | 40 updates, 8,448 games, on the refined best profile (6.5 m, 0.18). Selection Elo 1057, 1066, 1082 and 1059 against 1033 for that profile alone, so the learned offset adds to the profile (about +30 Elo, intervals mostly clear of the profile's). It ends level with round 1, not above it: the offset learned on the default profile already contains the profile's gain. | Three checkpoints tie at the top of the selection ladder: round 1 update 60 (1083.0), round 3 update 30 (1082.4) and round 2 update 10 (1079.6). I froze **round 1, update 60**: highest Elo, the end of a steady climb instead of a single peak between lower neighbours, and built on the default profile so the comparison with the best two-number profile is clean. `freeze.py r1:60`. |
| 4 | Control: evolution strategies on the same 2,306-weight network, 16 candidates per generation on 6 shared openings from both sides, 40 generations. Expect no climb: the fitness noise (about 0.4 goals per candidate) is larger than any step in that many dimensions. | 40 generations, 8,160 games. It did climb, slowly: selection Elo 1007, 1014, 1027 and 1039, reaching the level of the best two-number profile and well short of MAPPO at the same number of games (round 1 was at 1071 after 7,680 games). The expectation of no climb was wrong. | Kept as the control. Gradient-free search works here but needs several times the games. Next: validate the frozen policy on validation seeds against the held-out panel, then score it once. |
| 5 | Validation of the frozen policy on 96 validation openings (560,000,000 to 560,000,095) against the held-out panel. Expect about +0.2 against the baseline arm and a small, uncertain margin against the best profile. | Against the baseline arm: +0.250 goals per game, 95% interval +0.173 to +0.327, 72 openings gained, 7 equal, 17 lost. Against the best two-number profile arm: +0.162, interval +0.084 to +0.239, 57 gained, 9 equal, 30 lost. Fewer goals conceded in both (-0.16 and -0.15 per game). Contact bursts are about 11% higher than the baseline's and equal to the best profile's (6,814 against 6,158 and 6,820). | Validation passes, so the policy stays frozen and goes to the final seeds once. The burst count goes to the exploit audit (`audit.py`) with the best profile as a second reference. `validate.sh`, 4,224 games. |
| 6 | Final, once, on 320 final openings (570,000,000 to 570,000,319). Registered expectation: +0.15 to +0.30 against the baseline arm and 0 to +0.10 over the best two-number profile, with a null there the most likely outcome. | +0.217 (interval +0.174 to +0.260) against the baseline arm and +0.153 (+0.108 to +0.197) against the best profile arm. Both are wins by the registered rule. The margin over the profile is larger than I expected, and it is almost all goals not conceded. | None. The policy was frozen before validation and is reported as scored. `final.sh`, 10,880 games. |

## Limits

- **One brain on both sides.** Every opponent, held out or not, runs the same hand-written player logic with different support numbers or gaze. Nothing here shows the policy holds against a different way of playing, and no opponent was built to punish a high line.
- **3v3 only.** A 32 by 22 m pitch, no goalkeeper, one-minute games. The 11v11 check is ten openings and shows no change in goals.
- **Running is free.** The learned team covers about 10% more ground and the simulator has no fatigue.
- **One training run.** The frozen policy is a single seed. Rounds 2 and 3 reached the same level by other routes, which is some reassurance and not a replication.
- **A tie at selection.** Three checkpoints were level on the selection ladder and I chose one with reasons, not a rule written in advance. The fresh-seed ladder and the validation agree with the choice.
- **The profile bar is the best of 56 two-number profiles tried against the baseline only.** A wider or adversarial search could set a higher bar.
- **The critic saw the true state** during training. The actor did not, in training or in any match scored here.
- **Contact physics.** Every arm triggers the rapid-contact warning in every audited game, as the earlier pilot found. The learned arm adds a few percent to it. One of its 3,200 final games fails the shared replay audit on runner bounds, by 8 mm.
- **CPU hours are an estimate.** The laptop slept with its lid closed for long stretches and the workers' timers kept counting. Results are unaffected: every match is deterministic in its seed.

## Simulations

93,952 games, 94,112 simulated minutes, about 681 million player observations, about 5.0 CPU hours (estimated from awake throughput), on 2 workers.

| Purpose | Games |
| --- | ---: |
| Two-number profile search and refinement | 8,704 |
| MAPPO round 1 (frozen policy comes from here; includes 1,152 development games) | 12,672 |
| MAPPO round 2 | 8,448 |
| MAPPO round 3 | 8,448 |
| ES control | 8,160 |
| Trainer and module checks | 122 |
| Selection ladder | 13,440 |
| Validation | 3,264 |
| Final, both baseline arms | 10,880 |
| Published ladder | 12,480 |
| Heat map, offsets, audit, pitch-excursion replays, clip search | 7,294 |
| 11v11 transfer (five-minute openings) | 40 |

About 6.7 million learned off-ball decisions were recorded for training.

## Reproduce

From the repository root, on the commit that holds this report. `py` is the shared environment (`research/intelligence/.venv/bin/python`; in a git worktree it lives in the main checkout). Set `RL_WORKERS=2 OMP_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1`.

```bash
e=research/rl/experiments/05-offball-mappo
"$py" $e/profiles.py && "$py" $e/profiles.py --refine          # control: the two support numbers
bash $e/pipeline.sh                                             # rounds 1 to 3, ES control, selection ladder
"$py" $e/freeze.py r1:60                                        # specs/final.json, weights/final.json
bash $e/validate.sh                                             # validation seeds, both baseline arms
bash $e/final.sh "r1:0,10,20,30,40,50,60 r2:10,20,30,40" r1:60  # final once, heat map, offsets, ladder, 11v11
"$py" $e/audit.py && "$py" $e/outside.py learned && "$py" $e/outside.py baseline
"$py" $e/build_results.py                                       # results.json from evidence/ and results.extra.json
node research/rl/core/cli.ts record --media $e/media.json --out artifacts/rl-showcase/05-offball-mappo/replays
# The frozen policy alone, without retraining:
node research/rl/core/cli.ts paired --candidate $e/specs/final.json --baseline $e/specs/baseline.json --opponents heldout \
  --experiment 05-offball-mappo --split final --count 320 --head-to-head
```

Training reads its checkpoints from the ignored `artifacts/rl/05-offball-mappo/`. Every tenth checkpoint of each run is committed under [checkpoints/](checkpoints) and the training logs under [logs/](logs).

## Shared changes

None. Nothing outside this folder was edited, so default replays are untouched. With no network, or with a zero last layer, the module replays the hand-written 3v3 game frame for frame, and the 11v11 fixture with the module and no network is identical too.
