# Pass now or wait: can a release policy trained over whole games beat always starting the kick?

**No. On 96 final openings against the five held-out opponents, the best learned release policy changed goal difference by -0.045 goals per game (95% interval -0.093 to +0.004; 35 openings gained, 14 equal, 47 lost), while an oracle that sees the next ten seconds gains +0.74 (+0.60 to +0.88).**
The game keeps always going: the room at the release is real, but it is foresight, and none of the 39 private inputs predicts which wait pays.

## Expectation

Registered on 22 December 2026 after the ceiling test and before any training result or any validation or final score.

- **Question.** At the first request to swing, a 3v3 player can start the kick, hold the swing for one observation (delay) or hold it and choose a new kick at the next look (reconsider). A model trained one decision at a time found five of 143 rescuable passes. Does a policy that lives with its own earlier waits over whole one-minute games do better than always going?
- **What the ceiling test showed (development openings 340,000,000 to 340,000,047, both sides, 96 games per arm).** An oracle that branches the match at every opportunity and keeps the choice with the better next ten seconds wins by **+0.74 goals per game** (95% interval +0.60 to +0.88; 38 openings gained, 10 equal, 0 lost), with direct receptions up from 2.27 to 3.26 per team-minute and turnovers down from 4.0 to 1.5. On the hand-written team's own path, though, a single deferral is as often worse as better (a reconsidered pass: better in 30.1% and worse in 30.4% of 1,121 cases over ten seconds) and its mean effect is zero within one standard error for every kick and choice. A fit of the outcome difference on the 39 private inputs, cross-validated by opening on 2,557 branched decisions, has a held-out correlation of -0.02 to -0.06 and a realized gain of zero or less at every margin. The ceiling is foresight of a chaotic future, not a cue the player can see.
- **Hypothesis.** A learned policy will capture almost none of the ceiling. I expect a pooled paired difference of about **+0.02 goals per game** against the held-out panel, with an interval that includes zero: a null. If training finds a real cue, it should show as fewer turnovers after a wait under pressure.
- **Change.** The `release` hook only. Three choices (go, delay, reconsider) for passes, shots and carries, from 39 numbers: the 28 body and context features of the earlier release study, the kind of kick, where the ball is along the attack, time already waited, seconds until the nearest sighted opponent can arrive, and how that arrival time and the lane clearance changed since this player's previous look. A wait of one second must end with a swing. One network shared by the three teammates, first policy biased to go.
- **Baseline.** The hand-written game: always go. A module without weights replays it exactly.
- **Primary metric.** Goal difference per one-minute game, learned minus hand-written on the same openings from both sides, pooled over the five held-out opponents. Higher is better. Reported beside it: direct receptions per team-minute, turnovers, shots, number and length of waits, the pressure subset and the exploit flags.
- **Reward (training only).** +1 goal, -1 goal conceded, +0.05 direct reception, -0.1 settled control lost. Discount 0.9 per second. A goal ends the episode. Waiting is never rewarded. The same weights value the ten-second outcome in the branching harness.
- **Opponents.** Training: the baseline, two support profiles of my own that are not in the held-out panel (tight: range 6.2 m, depth 0.55; wide: range 9.4 m, depth 0.33) and the learner itself. The brief suggested mixing the held-out profiles into training. The protocol forbids that, so they stay held out. Validation and final: compact, stretched, intermediate, unfamiliar and track-ball from `core/plans.ts`.
- **Seeds (experiment 3 block).** Train 300,000,000 to 349,999,999: PPO from offset 0, branch logs for fitting from 30,000,000, ceiling and development 340,000,000 to 340,000,063, identity checks from 349,000,000. Selection 350,000,000 to 350,000,015. Validation 360,000,000 to 360,000,015. Final 370,000,000 to 370,000,047, scored once. Demo 380,000,000 onward.
- **Decision rule.** Win: the normal and the bootstrap 95% interval of the pooled held-out goal difference both clear zero on the final openings, then check 11v11 transfer. Null: the interval includes zero. Report the ceiling, the predictability check and the cause, and do not propose a gameplay change. Loss: the interval is below zero. Report it and keep the hand-written release.
- **Rounds planned.** (1) PPO over whole games. (2) A fit to branch outcomes on a path that includes the policy's own waits, which is the only place the "what changed since my last look" cue exists, with a threshold rule on lane clearance and opponent arrival as the low-dimensional control. Select on selection openings, validate on the held-out panel, then the final once.
- **Budget.** One simulation worker for about three hours. Eight other sessions drove the machine to a load average above 200, which cut throughput from about 9 to about 0.8 plain games per second, so the plan is roughly 2,500 whole games plus the 224 branched games of the ceiling test. Evolution on match fitness for the threshold rule does not fit: twelve games per candidate measure goal difference to within 0.4, far above any effect here. The rule is fitted on branch outcomes instead and tested in closed loop.
- **Amendment, committed before any selection, validation or final score.** The slowdown was the laptop sleeping, not machine load, so the budget is awake compute time and nothing is cut. The plan is restored and enlarged, and one thing is fixed in advance:
  - PPO runs 60 iterations of 48 games (2,880 games) on train openings from offset 0.
  - The threshold rule is evolved on match fitness as the brief asks: 10 generations, 8 candidates plus the centre, 36 games each (3,240 games), train openings from offset 20,000,000, the centre starting at "never wait". The rule fitted on branch outcomes stays as a second control.
  - Round 2 logs branch outcomes on 48 train openings from offset 30,000,000 while the PPO policy plays with 30% random choices, so its own waits and second looks are in the data.
  - Selection uses 32 openings (350,000,000 to 350,000,031), validation 32 (360,000,000 to 360,000,031), the final 96 (370,000,000 to 370,000,095), and the 11v11 transfer check six five-minute openings (360,005,000 to 360,005,005) against the held-out low block.
  - **Selection rule.** Among the candidates that ever defer (PPO's last checkpoint, the two fits, the two rules), the one with the highest pooled goal difference against baseline, tight and wide on the selection openings is frozen as `specs/final.json`. A policy that never defers is the baseline and would not test anything.

## Results

Final openings 370,000,000 to 370,000,095, scored once after freezing `specs/final.json`. One-minute 3v3 games, both sides, learned and hand-written on the same openings. Goal difference is per game.

| Panel | Games | Baseline | Learned | Paired difference | 95% interval | Gained / equal / lost |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| compact | 384 | +0.104 | +0.042 | -0.062 | -0.160 to +0.035 | 18 / 51 / 27 |
| stretched | 384 | -0.156 | -0.146 | +0.010 | -0.102 to +0.123 | 29 / 36 / 31 |
| intermediate | 384 | +0.026 | +0.026 | +0.000 | -0.110 to +0.110 | 26 / 45 / 25 |
| unfamiliar | 384 | +0.109 | -0.005 | -0.115 | -0.224 to -0.006 | 19 / 42 / 35 |
| track-ball | 384 | -0.031 | -0.089 | -0.057 | -0.161 to +0.046 | 24 / 49 / 23 |
| **Pooled held-out** | 1920 | +0.010 | -0.034 | **-0.045** | -0.093 to +0.004 (bootstrap -0.095 to +0.004) | 35 / 14 / 47 |
| Head to head against the baseline | 192 | 0 | -0.062 | -0.062 | -0.142 to +0.017 | 17 / 52 / 27 (games won 46, drawn 93, lost 53) |
| Transfer: 11v11 five-minute openings against the low block | 36 | +0.333 | +0.333 | +0.000 | -0.253 to +0.253 | 1 / 4 / 1 |

By the registered rule this is a **null**: both intervals include zero. I expected about +0.02 and got -0.045. It leans negative, and the secondary measures say the wait has a cost.

| Per team-minute, pooled held-out | Baseline | Learned | Paired difference | 95% interval | Openings up / equal / down |
| --- | ---: | ---: | ---: | --- | --- |
| Direct receptions | 2.033 | 2.027 | -0.006 | -0.076 to +0.064 | 44 / 9 / 43 |
| Turnovers | 3.798 | 3.910 | +0.113 | +0.028 to +0.197 | 55 / 10 / 31 |
| Shots | 2.610 | 2.557 | -0.053 | -0.172 to +0.066 | 43 / 9 / 44 |
| Passes | 7.392 | 7.321 | -0.071 | -0.214 to +0.072 | 41 / 5 / 50 |
| Goals | 0.498 | 0.493 | -0.005 | -0.037 to +0.026 | 34 / 27 / 35 |
| Goals conceded | 0.487 | 0.527 | +0.040 | +0.005 to +0.074 | 49 / 17 / 30 |
| Possession share | 0.494 | 0.505 | +0.011 | +0.002 to +0.020 | 59 / 0 / 37 |

Direct receptions, the brief's first measure, did not move. Turnovers rose by 0.11 per team-minute and goals conceded by 0.04, and both of those intervals clear zero. The only panel whose interval clears zero is a loss, against the unfamiliar profile.

What the frozen policy does (`evidence/waits.json`, final openings against the baseline, 192 team-minutes): it holds 1,831 of 6,505 free decisions (28%), always as a reconsider, on 35% of passes, 26% of shots and 19% of carries. Deferrals come in runs: 295 runs, 1.5 per team-minute, six looks or 0.37 s on average. One wait cannot exceed a second. The longest run, counted across a forced swing, was 2.15 s. Pressure does not separate anything in 3v3: 96% of decisions have an opponent within three metres, and the policy holds 28% of those and 23% of the rest.

One opening each way, from the demo openings ([`media.json`](media.json)). In both, the two sides are the same match until the learned team's first wait.

- **Improved: opening 380,000,018 at 15.1 s** (`wait-then-pass`). The learned #7 holds a pass for a look and chooses again. In the next ten seconds the learned side completes a direct pass and keeps the ball. The hand-written side, swinging at once, loses it.
- **Worse: opening 380,000,238 at 8.7 s** (`wait-costs-the-ball`). The learned #8 holds a pass. In the next ten seconds the learned side loses the ball twice and completes nothing. The hand-written side completes two direct passes and keeps the ball.
- Also recorded: `wait-then-goal` (380,000,111 at 36.6 s, a goal follows the wait) and `wait-from-kickoff` (380,000,769 at 7.7 s, shown from the kickoff).

These are picked, not typical. Across 800 demo openings (`evidence/demo-scan.json`) the learned home team waited at least once in 581. The ten seconds after its first wait were better in 176, the same in 211 and worse in 194. The picture the brief asked for occurs in 2 of them: a held pass, then a direct reception and no turnover in the next ten seconds, where going at once brought a turnover and no reception. Its mirror image, where the wait loses the ball and going at once completes the pass, occurs in 16.

Over those 800 whole matches, played from one side against the hand-written team, the learned team's goal difference was 0.054 lower than the hand-written team's own on the same opening (interval -0.102 to -0.005; 108 openings gained, 546 equal, 146 lost). That comparison was not registered and does not change the verdict. It agrees with the validation (-0.069), the final (-0.045) and the final head to head (-0.062): the wait probably costs about 0.05 goals a game.

### Why: the ceiling is foresight

The closed-loop ceiling test named in the brief, on 48 development openings from both sides (`evidence/ceiling.json`). At each of the watched team's release opportunities the harness copies the whole match, plays go, delay and reconsider forward for ten seconds with the hand-written players in charge, keeps the best, and plays on.

| 96 games per arm | Always go | Foresight oracle | Paired difference | 95% interval | Openings up / equal / down |
| --- | ---: | ---: | ---: | --- | --- |
| Goal difference per game | 0.00 | +0.74 | +0.74 | +0.60 to +0.88 | 38 / 10 / 0 |
| Goals | 0.48 | 0.97 | +0.49 | +0.32 to +0.66 | 34 / 9 / 5 |
| Goals conceded | 0.48 | 0.23 | -0.25 | -0.37 to -0.13 | 6 / 18 / 24 |
| Direct receptions per team-minute | 2.27 | 3.26 | +0.99 | +0.58 to +1.40 | 34 / 4 / 10 |
| Turnovers per team-minute | 4.00 | 1.50 | -2.50 | -2.93 to -2.07 | 2 / 1 / 45 |
| Shots per team-minute | 2.72 | 2.54 | -0.18 | -0.64 to +0.29 | 18 / 9 / 21 |

The oracle leaves the hand-written choice at 476 of 2,646 opportunities (18%), 393 times to reconsider and 83 times to delay, and never waits longer than four looks. So timing at the release could be worth three quarters of a goal a minute. The question is whether a player can know when.

It cannot, from what it sees. On a path played without foresight, each choice from the same moment is as often worse as better, and a fit of the ten-second outcome difference on the 39 private inputs predicts nothing on openings it has not seen:

| Branched decisions | Decisions | Openings | Gain per decision with foresight | Held-out correlation, delay and reconsider | Cross-validated gain per decision |
| --- | ---: | ---: | ---: | --- | ---: |
| The hand-written team's own path | 2,557 | 48 | 0.085 | -0.016 and -0.043 | -0.003 ± 0.003 |
| The policy's own path, with waits and second looks | 2,938 | 48 | 0.100 | +0.025 and +0.037 | +0.005 ± 0.007 |
| Both | 5,495 | 96 | 0.093 | +0.015 and +0.022 | +0.002 ± 0.003 |

Gain is in the registered value units (a goal is 1). The fit is a 24-unit network, cross-validated by opening, deferring where the predicted difference clears 0.02. The ± is one standard error clustered by opening. A linear fit gives the same picture (`evidence/cv-*.json`).

- A reconsidered pass on the baseline's path is better over ten seconds in 30.1% of 1,121 cases and worse in 30.4%. No kick and no choice has a mean effect beyond about one standard error (`evidence/room-baseline-path.txt`).
- Most of the ceiling is the far future. The same oracle judging only the next three seconds wins by +0.25 goals per game (+0.07 to +0.43; 24 openings gained, 14 equal, 10 lost; `evidence/ceiling-3s.json`), a third of the ten-second figure. It leaves the hand-written choice at 255 of 2,704 opportunities (9%) and cuts turnovers from 4.0 to 2.6 per team-minute. The other two thirds need a view of seconds four to ten, where one held swing has changed every contact after it and the oracle simply keeps the luckier future.
- The near third is not visible either. On the three-second window the fit has a held-out correlation of -0.01 and -0.03 and a cross-validated gain of -0.001 ± 0.001 per decision, against 0.019 with foresight (`evidence/cv-round0-early.json`). My reading, not tested: what decides the next three seconds is what the nearest defender is about to do, and the inputs carry where he is and how fast he can arrive, not his intent.

### Exploit audit

Final openings, held-out panel, 960 games per arm.

| Arm | Contact bursts | Repeat strikes | Concentrated contacts | Furthest outside (m) |
| --- | ---: | ---: | ---: | ---: |
| Baseline | 6470 | 0 | 105 | 1.519 |
| Learned | 6891 | 0 | 106 | 1.383 |

Contact bursts are 6.5% more frequent in the learned arm, and 5.6% more in the head-to-head games (1,410 against 1,335). The brief warned that waiting near the ball can pin it, and this is that effect. It comes with no gain, so there is no exploit to explain away, but it is one more cost of the wait. The oracle, for comparison, had fewer bursts than the baseline (5.9 against 6.8 per team-minute).
I did not watch video in this session. The clips above were picked by comparing event counts in the two real matches, and the media agent renders them.

### Ladder

There is no climb. [`ladder.json`](ladder.json) rates every entry against the hand-written team and the two training opponents on the 32 selection openings (192 games each).

| Entry | Elo | 95% interval |
| --- | ---: | --- |
| Hand-written: always go | 1000 | anchor |
| PPO iterations 10, 20, 30, 40, 50 and 60 | 1002 | 991 to 1014 |
| Round 2 fit, margin 0.02 | 936 | 896 to 984 |
| Round 2 fit, margin 0.05 (frozen final) | 1007 | 983 to 1029 |
| Threshold rule from branch outcomes | 980 | 943 to 1015 |
| Threshold rule from evolution | 1002 | 991 to 1014 |
| Foresight oracle (reference, not a player) | 1204 | 1165 to 1248 |

The six PPO checkpoints and the evolved rule never defer when playing greedily, so they are the hand-written team game for game. The two points above 1000 come from the rating fit, not from play. The oracle is kept in `ladder.json` under `reference`, from its 128 development games against always going (77 won, 42 drawn, 9 lost).

## Improvements

| # | Expected | Observed | Change made |
| --- | --- | --- | --- |
| 0 | The oracle gains a lot if timing at the release matters at all. | +0.74 goals per game with foresight, but zero mean effect and zero held-out predictability of a single deferral on the baseline's path. `oracle.ts --mode oracle` and `--mode go` on 340,000,000+, `analyze.py`, `distill.py cv`. Commit `03a7934`. | Registered a null as the expectation. Kept the planned rounds to test it properly. |
| 1 | PPO over whole games finds a cue if living with its own earlier waits is what the one-decision study lacked. Otherwise it drifts back to go. | 60 iterations, 2,880 games, 86,892 recorded decisions. The exploring policy's share of held swings fell from 21% in the first ten iterations to 12% in the last ten, its goal difference against the training opponents stayed at zero, and the greedy policy never defers at any checkpoint: identical to the baseline on all 32 selection and all 32 validation openings. The control, evolution on the three-threshold rule (10 generations, 3,240 games), ended on a rule that never triggers. Its fitness wandered between -0.17 and +0.14 goals with no trend. `pipeline.py ppo rule_es`. Commit `df3d984`. | Whole-game returns cannot tell two futures apart when they differ by luck. Moved to branch outcomes on the policy's own path: every choice compared from the same moment, with the "what changed since my last look" inputs populated, which is the cue the brief said might be missing. |
| 2 | With waits and second looks in the data, a fit to branch outcomes predicts which waits help, and a threshold rule on lane clearance and opponent arrival gives a simple control. | 2,938 branched decisions on the policy's own path: held-out correlation +0.025 and +0.037, and a cross-validated gain of +0.005 ± 0.007 per decision against 0.100 with foresight. In closed loop on the selection openings the looser fit (margin 0.02) lost 0.22 goals per game (-0.39 to -0.06) with 0.47 more turnovers per team-minute, the stricter fit (0.05) was level (0.00, -0.09 to +0.09) and the best of 120 threshold rules on the logs lost 0.07 (-0.22 to +0.07). `pipeline.py explore fit select`. Commit `df3d984`. | Froze the stricter fit by the rule set in advance. It is the best of three deferring candidates on 32 openings, so some regression was due. |
| 3 | Validation and the final confirm a null. | Validation, 32 openings: -0.069 (-0.157 to +0.019), 13 gained, 4 equal, 15 lost. Final, 96 openings: -0.045 (-0.093 to +0.004) with more turnovers and more goals conceded. 11v11 transfer, 6 openings: 0.000 (-0.253 to +0.253). `pipeline.py validate final transfer`. Commit `df3d984`. | No gameplay change. Reported as a null with its cause. |
| 4 | If the ceiling is mostly far-future luck, an oracle that judges only three seconds gains much less. | Run after the final was scored, on the same 48 development openings, so it changed no choice: +0.25 goals per game (+0.07 to +0.43) against +0.74 for ten seconds. A third of the ceiling is near-term, and the three-second outcome is no more predictable from the inputs than the ten-second one. `oracle.ts --mode oracle --horizon 3 --early 1`. | Points the next study at the defender's intent in the next second or two, not at more training on these inputs. |

One thing the closed loop adds to the one-decision picture: a single deferral is neutral on average, but a policy that defers once is then in a state where it defers again, six looks in a row on average, and the turnovers come from those runs. The earlier study guessed this. Here it is measured.

## Limits

- 3v3 only. The 11v11 check is 36 games and cannot say anything about goals. In those six openings direct receptions rose by 2.3 per five minutes (interval +0.8 to +3.8, five of six openings) and turnovers by 1.1 (interval includes zero). That is one of several measures on six openings, so it is a lead for a proper 11v11 study and not a result.
- The policy sees 39 hand-built numbers from one look plus the change since its previous look. A longer memory of the defender, or the raw positions of all six players, was not tried. The predictability check bounds what these inputs hold, not what any input could hold.
- The oracle is a one-step lookahead with the hand-written players in charge afterwards, on a deterministic simulator. It reads the true future, so its gain should never be quoted as achievable.
- The reward weights for a direct reception (0.05) and a turnover (0.1) were set by judgment before training and never tuned.
- The fit was trained on short random waits and then waited six looks at a time. Refitting on its own long waits is the obvious next iteration. I expect it to converge on never waiting, which is the baseline, and did not spend the final openings it would need.
- PPO ran 2,880 games. A much larger run could still find a small effect, but it would have to be smaller than the cross-validated bound above.
- A wait is what the engine's hook makes it: the player keeps walking to the plant without powering the boot, and an unpowered foot can still touch the ball. A wait limit of one second was imposed, not learned.
- Contact bursts rose 6.5% with the learned policy. Any future policy that waits near the ball should be audited for pinning before its score is believed.

## Simulations

14,108 games, 19,149 simulated minutes and 141 million player decisions at 20 Hz, on one worker. About 1.1 CPU-hours, estimated from match-minutes because the laptop slept during the runs and every timer includes the sleep.
Training and development took 6,536 games (11,433 minutes), evaluation 5,796 games (5,940 minutes), and clip search and checks 1,776 games.

| Stage | Games | Simulated minutes | Decisions |
| --- | ---: | ---: | ---: |
| ceiling: foresight oracle, ten seconds | 128 | 1,872.0 | 13,478,400 |
| ceiling: foresight oracle, three seconds | 96 | 501.6 | 3,611,520 |
| ceiling: branches on the baseline's path | 96 | 1,374.5 | 9,896,400 |
| round 2: branches on the policy's own path | 96 | 1,565.0 | 11,268,000 |
| waits of the frozen policy | 192 | 192.0 | 1,382,400 |
| round 1: PPO rollouts | 2,880 | 2,880.0 | 20,736,000 |
| control: rule evolution | 3,240 | 3,240.0 | 23,328,000 |
| selection | 1,152 | 1,152.0 | 8,294,400 |
| validation | 1,088 | 1,088.0 | 7,833,600 |
| final | 2,112 | 2,112.0 | 15,206,400 |
| ladder (beyond selection games) | 1,216 | 1,216.0 | 8,755,200 |
| clip search and checks | 1,776 | 1,776.0 | 12,787,200 |
| transfer: 11v11 openings | 36 | 180.0 | 4,752,000 |
| **Total** | **14,108** | **19,149.1** | **141,329,520** |

The four branching stages include 35,061 branch rollouts of up to ten seconds (three for the short oracle), counted at their full horizon, so their minutes are an upper bound. A decision is one player's 20 Hz tick. The release policy itself was asked about 34 times per team-minute.

## Reproduce

```bash
# From the repository root. The pipeline evidence was produced at df3d984, the three-second oracle and the 800-opening
# clip scan at the head of utkarsh/release-timing-ppo. Node 22.21.1, the shared CPU Python environment.
export RL_WORKERS=1 OMP_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1
py=research/intelligence/.venv/bin/python
x=research/rl/experiments/03-release-timing-ppo
a=artifacts/rl/03-release-timing-ppo
node --test $x/release.test.ts                      # the module replays the game, the harness plays the arena's match
# Ceiling and the room on the hand-written team's own path (development openings).
node $x/oracle.ts --mode oracle --split train --offset 40000000 --count 64 --out $a/oracle/ceiling-all.jsonl
node $x/oracle.ts --mode go --split train --offset 40000000 --count 48 --out $a/oracle/go-all.jsonl
node $x/oracle.ts --mode oracle --horizon 3 --early 1 --split train --offset 40000000 --count 48 --out $a/oracle/ceiling-h3.jsonl
"$py" $x/analyze.py ceiling $a/oracle/ceiling-all.jsonl $a/oracle/go-all.jsonl
"$py" $x/analyze.py ceiling $a/oracle/ceiling-h3.jsonl $a/oracle/go-all.jsonl
# Everything else, resumable and in order: PPO, rule evolution, round-2 logs, fits and cross-validation, selection,
# validation, the final (once), waits, clips and recordings, ladder, 11v11 transfer.
"$py" $x/pipeline.py
"$py" $x/build_results.py && "$py" $x/tables.py
```

The cached `paired` and `ladder` commands replay the same matches for the same specs and seeds. `evidence/final.json` is the single final score and the pipeline will not overwrite it.

## Shared changes

None. Nothing outside `research/rl/experiments/03-release-timing-ppo/` was edited. The module, the branching harness and the reward all use the game's existing `release` hook and `stream()` continuation.
