# Can a single player learn to execute a shot from a real approach?

**A player who practiced at real 3v3 decisions finished more of the same chances.** At the frozen match build `bc7beb2`, the match-trained player scored 135 direct goals in 898 opportunities. Equal extra drill practice scored 72. The player who practiced in matches reached the ball first 17 fewer times and made just one more powered strike. The gain cannot be explained by a higher contact count alone.

## Independent validation

The 128 unseen games covered seeds 6041300–6041427. A direct goal means the chosen player touched the ball and their team scored within 4.8 s before another player touched it or play stopped. A player can make several contacts. The wider team-goal count allows interventions by other players. Each opening starts with the same original game state for every player tested.

| Player | First contact | Powered strike | Direct goals | Team goals | Direct goals on first plan only |
| --- | ---: | ---: | ---: | ---: | ---: |
| Practice in 3v3 | 500 | 379 | 135 | 198 | 7/128 |
| Equal extra drill practice | 517 | 378 | 72 | 127 | 2/128 |
| Inherited 1v1 player | 519 | 356 | 66 | 127 | 1/128 |
| Ordinary game | 361 | 257 | 35 | 98 | 3/128 |

| Against | Goals gained | Goals lost | Difference in percentage points | Paired 95% interval |
| --- | ---: | ---: | ---: | ---: |
| Equal drill practice | 82 | 19 | +7.02 | +4.98 to +9.05 |
| Inherited 1v1 player | 83 | 14 | +7.68 | +5.69 to +9.68 |
| Ordinary game | 111 | 11 | +11.14 | +9.10 to +13.18 |

All three match fits beat their paired drill controls (125 vs 66, 133 vs 66, and 135 vs 72). First plans alone were uncertain in this sample against ordinary play (five rescued, one lost, interval −0.60 to +6.85 points). In game 6041300 at tick 1081 the match-trained player gained a direct goal against ordinary play. At 6041309 tick 1066 they lost one.

## Confirmation on another 512 matches

The same selection winners played the 3,667 opportunities in 6041500–6042011. The new player scored **519 direct goals** (14.15%). The equal-budget drill player scored 294 (8.02%), despite getting to the ball first more often (2,022 vs 1,929). The number of powered strikes was nearly identical (1,446 vs 1,450). The interval describes uncertainty across games given these fixed weights.

| Against | Other direct goals | Rescued | Lost | Difference in percentage points | Paired 95% interval |
| --- | ---: | ---: | ---: | ---: | ---: |
| Equal drill practice | 294 | 286 | 61 | +6.14 | +5.17 to +7.10 |
| Inherited 1v1 player | 284 | 290 | 55 | +6.41 | +5.44 to +7.37 |
| Ordinary game | 166 | 416 | 63 | +9.63 | +8.44 to +10.81 |

All three pairs improved again (457 vs 284, 489 vs 284 and 519 vs 294). Team goals in the same windows totaled 715, 492, 473 and 367 for match, drill, inherited and ordinary play. On first plans alone the counts of direct goals were 35, 8, 8 and 6. The difference on first plans against the game was +5.66 points (32 rescued, three lost, interval +3.45 to +7.88). Game 6041500 at tick 56 is a first-plan rescue against the game. Game 6041542 at tick 91 is a loss.

Confirmation took 412.5 seconds elapsed, 432.4 seconds of CPU time including the simulator. The player was trained for the local pitch and ground shots. This result says nothing about match wins, 11v11 decisions, different opponents or how a goalkeeper would respond.

## Frozen players

The [record](open-play.json) contains the weights and selection histories for all six runs. The opening actor was `movement.json` pressure seed 422 at step 165. Both selected actors came from seed 425 at step 96, with 77 and 44 direct goals on 466 selection shots. In two of the three drill runs, step zero remained best. Selection used none of the validation games. The trainer at `2c514f5` used 1,383 practice moments from 192 games, 1,327,104 attempted training rollouts across both arms, and about 53 minutes including validation on one low-priority simulation worker. The Python side used single-threaded numerical work. Node used about 1.1 CPU cores including its runtime threads.

The training record and its method signature were frozen in `6280356`. The research policy now caps its requested swing at the motor's existing 12 m/s limit. This changes the logged request for saturated commands. It leaves the motor's effective speed unchanged. For exact recovery of a partial run use the same source revision that started it.

## Reproduce

Run from the repository root using the [existing environment](README.md). This study loads match build `bc7beb2` internally. On an interruption add `--resume` to the same training command. Completed fits are cached under `artifacts/finishing-004/`. In-progress fits restart from their original seed. Match states live in memory. Training stops after independent validation. Only a passing model may run `confirm`.

```bash
source cloud/env.sh
lab=research/intelligence/finishing-004
py=research/intelligence/.venv/bin/python
"$py" -B "$lab/open_play.py" verify
"$py" -B "$lab/open_play.py" confirm
# Optional fresh rerun of the training study
"$py" -B "$lab/open_play.py" train --file "$lab/repeat-open-play.json"
```

The [first decision test](transfer.md) showed a mismatch between a stationary finishing drill and shots that the regular 3v3 controller chooses at speed. This study changes the practice situation. It makes no change to the running game.

The [component check](components.md) restores individual movement, turning and power outputs to see which changes matter. The [full-minute check](individual.md) tests whether changing a single player helps their team.

## Plan before training

**Player.** Start every run with the same pressure-trained actor from [movement.json](movement.json), seed 422. Keep the observation limits, learned forecast, hidden layers and 10 Hz command rate. Center the player's lateral coordinates on the match controller's intended shot target, including corners. This translation is identical for every learned controller. The original controller still decides whether to shoot, change the plan or pass. Only a single player's requested direction, destination and swing can change.

**Openings.** Use the first eligible open-play shot intention, then the next eligible one after a 4.8 s window until less than 4.8 s remains. A shot intention aims at the opposing goal, even if the player is still lining up. Include every qualifying opening, even if no contact ever occurs. Generate snapshots from the ordinary match. Copy every player's memory, the world and both sides' motor state. First confirm that the original continuation reproduces every frame. All other players keep reacting. The actor receives only its own current belief and the current tactical aim. Stop the substitution on the first new touch signal, loss of sight and memory, change of plan or restart. The player's own physical follow-through still applies.

**Single intervention.** One group practices with these 3v3 snapshots. The control group practices in additional one-on-one situations from the prior balanced drill. Both update the same output parameters by augmented random search with the same noise, budget and selection set. The objective is a direct goal after the selected player's contact before anyone else's touch or an exit. No positional or arrival reward. In practice an irreversible failure may stop early. Check that the shortcut matches complete continuations.

**Budget.** One low-priority simulation worker. Three seeds (423–425) per group, 192 iterations, eight mirrored pairs and 72 openings per iteration. The direction scale decreases linearly from 0.027 towards 0.005. Check every 16 iterations including the unmodified actor. Highest total direct goals on selection wins. Break ties by earlier iteration within each run then lower training seed within each group. Keep both groups frozen before independent validation.

**Splits.** Use match build `bc7beb2`. The pilot's 24 matches (1450–1473) are development only. Practice on games 6041000–6041191. Select using 6041200–6041263. Independently validate using 6041300–6041427. Reserve games 6041500–6042011 for confirmation after a positive validation. No neighboring windows are split between sets. These are 3v3 seed numbers, independent of the 2v1 experiment runner.

**Decisions.** Report direct goals, rescues and losses, counts of first contacts and powered strikes, all goals for the attacking side before an exit, and the first window separately. Estimate a paired 95% interval over the original game clusters. Require the player trained in match moments to improve direct goal rate over both ordinary play and the inherited motor with lower limits above zero to confirm. To attribute an advantage specifically to the kind of practice, also require a positive lower limit over equal additional drill practice and a gain in at least two training pairs. Report first-window losses separately. One changed shot cannot establish that a full team will play better.
