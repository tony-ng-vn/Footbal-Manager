# After losing the ball, can a learned choice between pressing and covering win it back more often?

**No. Against the usual opponent the learned choice won the ball back in 3,151 of 5,785 turnover windows and the hand-written chase in 3,150: +0.02 percentage points (95% interval -0.25 to +0.28, 34 windows gained, 33 lost, 800 fresh openings). Null, as registered.**
Nothing here changes the game. The hand-written chase stays.

The useful finding is the cause. Covering for a single 50 ms decision and then chasing as before changes the outcome of one turnover window in seven.
The "better choice in 4.7% of windows" that motivated this experiment is that noise, not room for a rule.

## Expectation

Registered before any selection, validation or final score. Only development (train) seeds had been inspected.

- **Question.** After a turnover, the side's first pursuer can keep running at the ball or take the team's existing cover instruction. Can a choice learned from that pursuer's private belief win the ball back more often in the next five seconds without conceding more danger?
- **Hypothesis.** Covering helps when the run cannot arrive before the rival plays, and hurts when the pursuer was about to win it. If that is readable from distances, sighting ages and speeds, a small model finds it. The development check below says it is mostly not readable, so the expected result is a null: a recovery change between -0.6 and +0.6 percentage points with an interval that spans zero. A point estimate above +0.3 points would surprise me.
- **Change.** One decision. At the brain's `closeDown` hook, when the pursuer's plan is an uncommitted run at a ball that a rival within 1.5 m already has, both in current sight, and the team's own support policy offers cover, the module may return that cover instruction instead. Inputs are 39 numbers from the pursuer's belief: distances, speeds and sighting ages of the ball, the rival on it, two teammates and two other opponents, the pursuer's own motion and position relative to the own goal, and the offered cover position. Output is chase or cover. Nothing else changes. See [choice.ts](choice.ts).
- **Baseline.** The hand-written team, which always keeps the chase. An empty module is byte-identical to it.
- **Primary metric.** Settled recovery by the side that lost the ball, within five seconds of the turnover, in percentage points of all turnover windows. Higher is better. The learned choice and the hand-written chase are played from the same copied instant, so each window is its own control. The policy decides for the whole five seconds, as an always-on module would. The one-second version of the earlier study is reported beside it.
- **Danger.** Opponent shot, easy forward pass, dangerous progress, opponent goal and any of them, per window, as defined in the [earlier protocol](../../../small-match/pressing/protocol.md) and scored by its [window.ts](../../../small-match/pressing/window.ts).
- **Training reward.** Per decision, over the next five seconds: +1 for a recovery, -1 for any danger, -1 more for a conceded goal. The choice itself earns nothing. The target is that reward under cover minus the reward under chase from the same instant.
- **Opponents.** Training: the hand-written team only. Usual panel: the hand-written team. Unfamiliar panel: the five held-out teams of [plans.ts](../../core/plans.ts) (compact, stretched, intermediate, unfamiliar, ball-tracking), one per opening by seed modulo five, with the learner on each side in turn.
- **Seeds.** Experiment 4's block only.
  Train 400,000,000 to 400,001,499 (oracle and noise check), 400,002,000 onward (decision data).
  Selection 450,000,000 onward. Validation 460,000,000 onward (usual) and 460,001,000 onward (unfamiliar).
  Final 470,000,000 onward (usual) and 470,001,000 onward (unfamiliar), scored once after the policy is frozen.
  Whole-minute check 470,002,000 onward. 11v11 check 470,003,000 onward. Clips from demo 480,000,000 onward.
- **Decision rule.** Win: on the usual panel the recovery change has both its seed-clustered normal interval and its seed bootstrap interval above zero, and on both panels the change in windows with any danger is not positive and no danger component has an interval wholly above zero. Loss: the recovery interval is wholly below zero, or a danger interval is wholly above zero. Anything else is a null. A win goes on to the whole-minute and 11v11 checks before any promotion is proposed. A null or a loss keeps the hand-written chase and the report explains the cause.
- **Budget.** One simulation process. About 60 minutes of simulation: roughly 5,000 source minutes of 3v3 plus their five-second continuations, a small whole-minute comparison and a few short 11v11 openings.

## Development log before registration

Seeds 400,000,000 to 400,001,499, hand-written team on both sides, 1,495 openings with at least one window, 10,406 turnover windows.

| Forced on the losing side | Recoveries | Change | 95% interval | Gained / lost windows | Any danger |
| --- | ---: | ---: | --- | --- | ---: |
| Chase (hand-written) | 5,516 | | | | 2,423 |
| Cover for the first second | 5,501 | -0.14 | -0.74 to +0.45 | 485 / 500 | 2,418 |
| Cover for all five seconds | 5,354 | -1.56 | -2.28 to -0.83 | 685 / 847 | 2,507 |

- **Oracle ceiling.** Picking the better of chase and one-second cover in every window would add 485 recoveries, +4.66 points. With five-second cover it would add 685, +6.58 points. So a better choice exists in 4.7 to 6.6 percent of windows.
- **Readability.** A ridge model and a boosted-tree model were fitted to the registered reward difference from the pursuer's features at the first eligible decision, scored on openings they had not seen. Their correlation with the true difference was -0.03 and -0.02 for one second (3,506 windows) and -0.01 and +0.01 for five seconds (6,145 windows). Covering where they predicted a gain lost reward at every threshold.
- **Reading.** The ceiling counts windows whose outcome flips. It does not say the flips can be foreseen. Gains and losses are nearly equal in number, which is what a chaotic contact simulation gives for any perturbation.

## Selection rule

Added before any selection, validation or final result existed. It is coded in [freeze.py](freeze.py).

Every checkpoint is played on 400 selection openings against the usual opponent, with the policy on for five seconds.
Among checkpoints whose choice changes the outcome of at least 0.5% of windows, the one with the highest change in the registered reward is frozen.
If none acts that often, the highest overall is frozen. Ties go to the earlier round.
The frozen checkpoint is then checked on validation openings against both panels, and scored once on final openings.

## Results

Final openings, scored once after the checkpoint was frozen and committed at `013d675`.
Each row compares the learned choice with the hand-written chase from the same copied instant, with the policy on for five seconds.
Baseline and Learned are windows with a settled recovery. The difference is in percentage points of all windows.
A game is one source minute. The unfamiliar panel plays each opening twice, with the learner on each side.

| Panel | Games | Windows | Baseline | Learned | Paired difference | 95% interval | Gained / equal / lost |
| --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| **Usual: hand-written team** | 800 | 5,785 | 3,150 | 3,151 | **+0.02** | -0.25 to +0.28 | 34 / 5,718 / 33 |
| Compact | 160 | 564 | 305 | 306 | +0.18 | -0.75 to +1.10 | |
| Stretched | 160 | 535 | 281 | 281 | 0.00 | -0.74 to +0.74 | |
| Intermediate | 160 | 557 | 283 | 283 | 0.00 | -0.71 to +0.71 | |
| Unfamiliar | 160 | 557 | 296 | 300 | +0.72 | -0.26 to +1.70 | |
| Ball-tracking | 160 | 540 | 309 | 304 | -0.93 | -1.87 to +0.02 | |
| **Pooled unfamiliar** | 800 | 2,753 | 1,474 | 1,474 | **0.00** | -0.39 to +0.39 | 15 / 2,723 / 15 |
| Whole minutes against the five unfamiliar teams, goal difference per game | 640 | | -0.013 | -0.019 | -0.006 | -0.08 to +0.07 | 13 / 7 / 12 openings |
| Head to head, whole minutes, goal difference per game | 64 | | | 17 wins, 26 draws, 21 losses | -0.03 | -0.17 to +0.11 | 8 / 15 / 9 openings |
| Transfer: 11v11 five-minute openings against the low block, goal difference | 16 | | 2 | 2 | 0.00 | -0.40 to +0.40 | 1 / 2 / 1 openings |

The learned choice changed the outcome of 80 of 5,785 usual windows and gained as many recoveries as it lost.
By the registered rule this is a null: the recovery interval spans zero and no danger interval lies above zero.
It improved seed 470,000,060 at 18.9 s, where the chasing away side never settled the ball and the covering side did, while conceding a shot.
It got worse in seed 470,000,046 at 10.9 s, where the chase won the ball back and the cover did not.

Danger, as windows with the event, hand-written then learned:

| Panel | Shot | Easy forward pass | Dangerous progress | Goal | Any danger | Change in any danger | 95% interval |
| --- | --- | --- | --- | --- | --- | ---: | --- |
| Usual | 795, 796 | 397, 397 | 278, 280 | 106, 106 | 1,231, 1,234 | +0.05 | -0.13 to +0.23 |
| Pooled unfamiliar | 371, 373 | 165, 164 | 128, 128 | 67, 65 | 556, 558 | +0.07 | -0.19 to +0.34 |

With the policy on for the first second only, as in the earlier study, the usual panel gives +0.10 points (-0.10 to +0.31, 24 gained, 18 lost) and the unfamiliar panel -0.07 (-0.38 to +0.23, 8 gained, 10 lost).

Whole minutes scatter by opponent around a pooled zero, over 32 openings each: goal difference per game +0.14 against the compact team (0.01 to 0.27) and -0.19 against the ball-tracking team (-0.35 to -0.03), with the other three inside ±0.05.
Two unadjusted intervals out of five exclude zero, in opposite directions. The ball-tracking team is also the lowest row of the window table, so if the choice does anything it may be slightly worse against that opponent.

### The same final openings under every arm

These rows were not used to choose anything. They show the lever and the noise on fresh openings.

| Arm on the losing side, usual panel | Windows with a changed outcome | Recovery change | 95% interval | Gained / lost | Any danger |
| --- | ---: | ---: | --- | --- | ---: |
| Round 1 | 82 | -0.10 | -0.37 to +0.16 | 29 / 35 | +0.09 |
| Round 2 (never covers) | 0 | 0.00 | | 0 / 0 | 0.00 |
| Round 3, frozen | 80 | +0.02 | -0.25 to +0.28 | 34 / 33 | +0.05 |
| Round 4 | 147 | +0.12 | -0.24 to +0.48 | 62 / 55 | -0.03 |
| Cover for one 50 ms decision | 801 | -0.17 | -1.06 to +0.71 | 314 / 324 | +0.29 |
| Always cover for one second | 689 | +0.03 | -0.72 to +0.79 | 269 / 267 | +0.21 |
| Always cover for five seconds | 1,075 | -1.66 | -2.60 to -0.72 | 348 / 444 | +1.31 (0.66 to 1.97) |

Two things are real. Always covering for five seconds costs recoveries and raises danger on both panels (unfamiliar: -2.69 recoveries, -4.13 to -1.25, and +1.60 any danger, 0.67 to 2.52).
And any interruption of the chase reshuffles outcomes: the 50 ms blip changed 801 windows here and 389 of 2,753 on the unfamiliar panel.
The blip is not free either. On the unfamiliar panel it cost 1.0 point of recoveries (-2.28 to +0.25) and raised any danger by 0.84 points (0.06 to 1.61).
So leaving the chase costs a little even for one decision, costs clearly when it lasts, and nothing in the pursuer's view marks the moments that repay it.

In 11v11 the learned side had 18 shots to 8 and 87 recoveries to 70 over the eight openings per arm, with intervals that span zero and twice the contact bursts.
Four openings cannot carry that. It is not evidence of transfer.

*Correction, 24 December 2026 (RL code audit, [AUDIT.md](../../evals/audit/AUDIT.md)): part of this 11v11 difference is not the choice to cover. In 11v11 the module asks the squad's support shape whenever its nets choose cover, and that question writes the shape's private memory ([`src/eleven/decisions.ts`](../../../../src/eleven/decisions.ts), `support`) even when the answer is not cover and the player chases anyway. The hand-written side never asks on those ticks. An audit control that asks on exactly the same ticks and always chases took 13 shots to the hand-written side's 8, with 75 recoveries to 70 and 28 contact bursts to 20, on the same openings. So about half of the extra shots and a third of the extra bursts come from asking the shape. The cover choices add the rest. Every comparison is a null on four openings. 3v3 is unaffected: its support policy keeps no memory, and every 3v3 number in this report stands. See [Correction](#correction-24-december-2026).*

### Exploit audit

Whole minutes against the five unfamiliar teams, 320 games per arm.

| Arm | Contact bursts | Repeat strikes | Concentrated contacts | Furthest outside (m) |
| --- | ---: | ---: | ---: | ---: |
| Baseline | 2,084 | 0 | 38 | 1.17 |
| Learned | 2,111 | 0 | 33 | 1.17 |

Flags are level, and there is no gain for them to explain.
The 11v11 openings are different: 44 contact bursts for the learned side against 20, which is one more reason not to read its extra shots as football.
I could not watch video. I read the event traces of six gained and four lost demo windows instead.
They show timing, not tactics: in seed 480,000,045 the rival settles the ball at 18.19 s under the chase and at 18.34 s under cover, and that 0.15 s decides who gets the next touch.

### Clips

[media.json](media.json) holds four comparisons from demo openings, each one turnover played both ways from kickoff. The recordings were checked against their event lists, not watched.

| Clip | Opening | Turnover | Right side | What the events show |
| --- | --- | --- | --- | --- |
| `cover-wins-it-back` | 480,000,053 | 6.7 s | Always cover | Chasing, the ball runs out of play off away-8 at 9.9 s. Covering, away-8 controls it at 10.0 s. |
| `chase-wins-it-back` | 480,000,108 | 3.5 s | Always cover | Chasing, home-7 controls it at 6.8 s. Covering, the rival keeps it. |
| `learned-cover-wins-it-back` | 480,000,045 | 15.9 s | Learned | Chasing, home-9 keeps it. Covering, away-7 controls it at 19.6 s. |
| `learned-cover-loses-it` | 480,000,109 | 3.8 s | Learned | Chasing, home-9 controls it at 8.1 s. Covering, the rival keeps it. |

Across 110 demo openings the search found 77 turnover windows in which a match's first cover choice fell: 6 gained a recovery, 4 lost one and 67 split the match without changing the recovery.

### Ladder

[ladder.json](ladder.json) does not climb. Each round met the hand-written team and the always-cover control on the same 32 selection openings, 576 games in all.
Round 1 sits at 982 (956 to 1,005), round 2 at 1,001 (992 to 1,011) because it never covers, the frozen round 3 at 993 (964 to 1,025) and round 4 at 969 (930 to 1,007). Every interval reaches 1,000.
Only the always-cover control is clearly placed, at 937 (887 to 983): covering every time loses matches. Against it the hand-written team took 22 wins, 32 draws and 10 losses, and the frozen round 24, 30 and 10.

The control is a fixed opponent, not a training step, so it is not on the learner's curve.
The first version of this file entered it as a checkpoint, and the rounds then met only the hand-written team (320 games): 995, 1,000, 973 and 979, with the control at 935. The pairs played then are unchanged in the new file.

## Improvements

One entry per round, written before the next run. Rewards are per decision, on openings the nets never trained on.

| # | Expected | Observed | Change made |
| --- | --- | --- | --- |
| 0 | The brief says the decision matters and the old rule chose badly, so an oracle gain of several points and some of it readable from the pursuer's view. | Ceiling +4.66 points for one-second cover and +6.58 for five seconds, on 10,406 windows. Forced cover changes recoveries by -0.14 and -1.56 points. Two standard models read nothing from the first decision: correlations -0.03 to +0.01. | Registered a null expectation. Trained anyway, starting from the unit the earlier study used: the first eligible decision of a turnover window. |
| 1 | A small net on 3,506 one-second window labels finds a subset where covering gains at least +0.02 reward per decision. | Correlation -0.009. The best threshold covers 7.6% of first decisions for +0.0006 per decision (-0.006 to +0.007). Nothing. | The brief's fallback: extend the decision. Label cover held for the whole five seconds, where the ceiling is larger. |
| 2 | The larger five-second ceiling leaves more to find in 6,145 windows. | Correlation +0.014. Every threshold that covers anything loses, from -0.0002 to -0.024 per decision. The best policy is never to cover, which is the hand-written team. | Change the unit. Play both choices from every eligible decision, inside and outside turnover windows, each held for one second and for three: 300 openings, about 8,000 decisions. That is the data for round 3. |
| 3 | With both choices played from every eligible decision (7,612 decisions, 300 openings) the gain is readable where a window's first decision was not. Hoped for a correlation of at least +0.05. | Correlation -0.003. The best threshold covers 7.5% of decisions for +0.0018 per decision (-0.0037 to +0.0072). A one-second cover changes the reward of 36% of decisions: 17.4% up, 19.0% down. | Close the loop. Play the round-3 policy on the learner's side, sample its own decisions (2,847 from 250 openings), add them and refit. |
| 4 | Decisions that follow an earlier cover are a different distribution. Adding them removes compounding error and may sharpen the fit. | Correlation +0.019 on 10,459 decisions. The best threshold covers 12.4% for +0.0021 (-0.0033 to +0.0076). On 400 fresh selection openings every checkpoint is inside its noise: round 1 -0.25, round 2 0.00 (it never covers), round 3 -0.14, round 4 -0.28 reward per 100 windows. The rule froze round 3. | Stop fitting and measure the noise floor: cover for one 50 ms decision, then play on as before. See below. |

### The noise floor

On the 400 selection openings (2,853 windows, hand-written team on both sides):

| Change on the losing side | Windows with a changed outcome | Recoveries gained / lost | "Oracle ceiling" |
| --- | ---: | --- | ---: |
| Cover for one 50 ms decision, then chase as before | 407 | 160 / 163 | +5.61 points |
| Cover for the first second | 346 | 127 / 137 | +4.45 points |
| Cover for all five seconds | 538 | 171 / 228 | +5.99 points |

A blip that is not a football choice flips as many windows as a full second of covering, and its "ceiling" is as high.
The ceiling in the brief counts windows that a contact simulation flips under any disturbance. It is not room that a better choice can claim.

### Validation of the frozen checkpoint

Round 3, policy on for five seconds, 300 usual and 150 unfamiliar validation openings.

| Panel | Windows | Recovery change | 95% interval | Gained / lost | Any danger |
| --- | ---: | ---: | --- | --- | ---: |
| Usual | 2,177 | -0.05 | -0.53 to +0.44 | 14 / 15 | +0.09 |
| Unfamiliar | 1,075 | +0.28 | -0.43 to +0.99 | 8 / 5 | -0.09 |

No gain to confirm and no harm. Four rounds and the noise floor point the same way, so the final is scored as registered and no fifth policy is selected.

### Run notes

- The laptop slept on battery from about 01:51, so wall-clock times in the logs are not compute times. The collectors print their own CPU seconds.
- A first attempt to collect decision data was stopped at 59 of 300 openings when the stall was mistaken for load. The same command later resumed and completed all 300.
- Round 3 training failed to start once: a script named `select.py` shadowed Python's standard `select` module. It was renamed `freeze.py`. No simulation result was affected.
- Before the shared-folder notice, four scratch files were written at the top level of the shared scratch folder: `t1.ts`, `quick.py`, `partial.jsonl` and `s3.jsonl`. Nothing of this experiment runs from there.
- After the final, one more fit was run for the record and never selected: both choices held for three seconds, on the same 7,612 decisions. Correlation +0.041, best threshold +0.0014 per decision (-0.0053 to +0.0081).
- After the handover the ladder was regenerated on the same openings with the always-cover control as a fixed opponent, which added 256 games, and the headline unit in `results.json` was shortened. No final seed was scored again.
- The coordinating session reports its own check, not run here: final openings 470,000,000 to 470,000,039 replayed to the same rows, and 200 more final openings, 470,005,000 to 470,005,199, gave 780 recoveries against 780 (+0.00 points, -0.57 to +0.58, 9 gained and 9 lost). Those 200 openings are used now.
- The pool's per-game timers measure elapsed time. With the laptop asleep they report 5,371 s for 704 whole minutes. CPU totals below charge those runs at measured throughput.

## Limits

- **One game.** 3v3 on a small pitch with no keepers and frequent close contacts. A 50 ms disturbance flips 14% of turnover windows here. A calmer simulation might leave room that this one does not.
- **Two options.** The choice was between the existing chase and the existing cover instruction, by the first pursuer only. A third action, such as holding a distance, or a choice for the second-nearest player, was not tried.
- **What a null of this size excludes.** For this policy, a recovery gain above +0.28 points against the usual opponent and above +0.39 against unfamiliar ones. A readable signal with a correlation below about 0.02 could still exist and would be worth less than a quarter of a point.
- **Inputs.** 39 hand-chosen numbers from one observation. Anything carried in a sequence of observations is not in them.
- **Small checks.** Whole minutes used 32 openings, the ladder 32 and 11v11 four. The 11v11 mapping is approximate: the cover position is a stand-in until the choice is to cover, and the inputs are outside their 3v3 range on a full pitch.
- **Audit.** Exploit flags were compared on whole minutes. The shared replay audit was not run on the continuations.
- **Many comparisons.** Intervals are unadjusted across measures and arms.
- **Clips.** They come from demo seeds and show single windows. Covering wins the ball back in one and loses it in another for the same reason: the outcome flips either way.

## Simulations

| Stage | Source minutes | Five-second branches |
| --- | ---: | ---: |
| Oracle and noise check, train seeds | 1,500 | 9,651 |
| Decision data, hand-written source | 300 | 15,224 |
| Decision data, round-3 source | 250 | 3,040 |
| Selection | 400 | 4,469 |
| Validation, both panels | 600 | 5,333 |
| Final, both panels | 1,600 | 13,617 |
| Clip search, 110 demo openings and a script check run twice | 114 | |

Plus 704 whole 3v3 minutes for the whole-minute check, 576 for the ladder and 16 five-minute 11v11 openings.
In total 6,060 games, 10,402 simulated minutes, about 76.4 million player decisions and about 0.70 CPU hours on one process.
Training used 3,506, 6,145, 7,612 and 10,459 labelled decisions for rounds 1 to 4 and a few CPU seconds each.

The totals leave out the tool checks and the eight short recordings, a few simulated minutes in all.

Seeds used: train 400,000,000 to 400,001,499, 400,001,990 to 400,001,992 (collector check), 400,002,000 to 400,002,299 and 400,003,000 to 400,003,249. Selection 450,000,000 to 450,000,399 and 450,001,000 to 450,001,031.
Validation 460,000,000 to 460,000,299 and 460,001,000 to 460,001,149. Final 470,000,000 to 470,000,799, 470,001,000 to 470,001,399, 470,002,000 to 470,002,031 and 470,003,000 to 470,003,003.
Demo 480,000,000 to 480,000,109 and 480,000,500 to 480,000,501 (script check).

## Reproduce

From the repository root, on Node 22.21.1 with the shared Python environment. The frozen checkpoint is commit `013d675`. The runs below are the head of `utkarsh/press-or-cover`.

```bash
export RL_WORKERS=1 OMP_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1
E=research/rl/experiments/04-press-or-cover; A=artifacts/rl/04; mkdir -p $A
py=research/intelligence/.venv/bin/python

# Oracle and the first two rounds: forced cover from every turnover on development seeds.
node $E/windows.ts --panel usual --split train --offset 0 --count 1500 --out $A/oracle-usual.jsonl
$py $E/analyze.py $A/oracle-usual.jsonl --json $A/oracle-usual.json
$py $E/train.py --data $A/oracle-usual.jsonl --span 1 --hidden 16 --epochs 15 --out $E/specs/round-1.json --label "Round 1"
$py $E/train.py --data $A/oracle-usual.jsonl --span 5 --hidden 16 --epochs 15 --out $E/specs/round-2.json --label "Round 2"

# Decision data, rounds 3 and 4, selection, freeze, validation. Each step resumes.
PY=$py bash $E/chain1.sh
# The final score, whole minutes, ladder, 11v11, clips, recordings and results.json.
PY=$py SHOWCASE=artifacts/rl-showcase/04-press-or-cover/replays bash $E/chain2.sh
# One more clip search for a lost recovery, then record again.
node $E/clips.ts --offset 80 --count 240 --append --kinds loss --policy $E/specs/final.json --out $A/candidates.jsonl --media $E/media.json
node research/rl/core/cli.ts record --media $E/media.json --out artifacts/rl-showcase/04-press-or-cover/replays

# Read any set of window rows.
$py $E/analyze.py $A/final-usual.jsonl --arms final@5,final@1,blip,cover@1,cover@5
$py $E/report.py $A
```

`specs/final.json` already exists in this branch, so `chain1.sh` keeps it. Delete it to let [freeze.py](freeze.py) choose again.
The recorded run's step log, training log, selection table, clip candidates and the oracle, validation, whole-minute and 11v11 summaries are in [logs](logs).
The raw window and decision rows are not in git. A copy is in the ignored `artifacts/rl-showcase/04-press-or-cover/rows.tar.gz` of the main checkout.

## Shared changes

None. Nothing outside this folder was edited. With no weights the module returns no hook and the match is the game's own, frame for frame.

## Correction, 24 December 2026

The RL code audit ([AUDIT.md](../../evals/audit/AUDIT.md)) found a side effect in the 11v11 branch of [`choice.ts`](choice.ts). When the nets choose cover, the module calls the squad's `support` to get the cover position, then chases if the shape does not offer cover. The 11v11 `support` writes the player's private phase memory (offer, offset, marking and the control estimate) on every call. So on those ticks the learned side's memory changes where the hand-written side's never would, whether or not it covers. The comment in the code says the shape is asked only once the choice is to cover. That is true, but asking already changes later play.

The audit re-played the logged 11v11 transfer and it reproduced exactly: 16 games, the same totals and intervals as [`logs/transfer-11v11.json`](logs/transfer-11v11.json). It then added a control, [`research/rl/evals/audit/query-only.ts`](../../evals/audit/query-only.ts). The control asks the shape on exactly the ticks the module does and always chases. Same four final openings against the low block, both sides, 300 s ([`ablation-04.json`](../../evals/audit/ablation-04.json)):

| Arm | Shots | Recoveries | Turnovers | Direct receptions | Contact bursts | Goals |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Hand-written | 8 | 70 | 68 | 111 | 20 | 2 |
| Asks the shape, always chases | 13 | 75 | 77 | 103 | 28 | 3 |
| Learned press (published) | 18 | 87 | 82 | 125 | 44 | 2 |

Every paired difference is a null with four openings. Asking alone accounts for 5 of the 10 extra shots and 8 of the 24 extra contact bursts. So the 11v11 lines above mix two things, and "not evidence of transfer" holds even more strongly. The frozen module is left as it was, because changing it would change the 3v3 player the final scored. A fix for a future run is to give the cover proxy to the module and call the shape only on ticks where the result is used. The game's port, [`src/learned/modules/press-or-cover.ts`](../../../../src/learned/modules/press-or-cover.ts), copies this branch for parity, so its 11v11 preset has the same side effect.
