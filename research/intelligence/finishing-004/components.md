# What did match practice change in the player?

**Where the player moved and where they expected the ball to be mattered most.** On 899 fresh opportunities the selected player scored 120 direct goals. Restoring the older movement outputs dropped the count to 64. Keeping the new movement but removing the 169 ms ball forecast also dropped the count to 64. The two changes lost different chances. This player had already inherited the forecast before practicing in matches.

These are 128 games on `5eaa8dd` with the updated boots, turf, posts and crossbar. Each variant uses the same match moments as the selected player (fit 425, step 96). A rescue is a goal only the selected player scored. A loss is a goal only the row's alternative scored.

| Alternative | Direct goals | Rescued | Lost | Player gain in percentage points | Paired 95% interval |
| --- | ---: | ---: | ---: | ---: | ---: |
| Ordinary game | 47 | 89 | 16 | +8.12 | +6.01 to +10.23 |
| Inherited player | 66 | 71 | 17 | +6.01 | +3.94 to +8.07 |
| Equal extra drill practice | 67 | 66 | 13 | +5.90 | +3.92 to +7.87 |
| Restore old steps | 64 | 71 | 15 | +6.23 | +4.31 to +8.14 |
| Restore old facing | 116 | 14 | 10 | +0.44 | −0.62 to +1.51 |
| Restore old swing | 121 | 0 | 1 | −0.11 | −0.33 to +0.11 |
| Remove the forecast | 64 | 74 | 18 | +6.23 | +4.10 to +8.36 |
| Always request 12 m/s | 121 | 0 | 1 | −0.11 | −0.33 to +0.11 |

The gain held on the newer build. The learned player reached the ball first 489 times, made 368 powered strikes and saw 186 team goals. Ordinary play produced 333, 223 and 101 respectively. First plans alone yielded nine direct goals against two for ordinary play, with seven rescued and no loss. Restoring the old swing or always asking for maximum speed each gained one direct goal over the chosen actor at seed 6044108, tick 251. There is no clear evidence that learning swing power helped these shots. That says little about cushioning a reception or choosing pass speed.

The check took 163.0 s elapsed and 172.1 CPU seconds. All shortened direct outcomes agreed with their full continuations. No candidate was fitted or selected on this panel.

## Plan before testing

The same kick can work because the runner reaches the right spot, turns to line up the boot, or requests a useful amount of power. Measure these separately before spending another round of training. Use the [open-play study](open-play.md) winner selected on 6041200–6041263. The player continues to see only a belief and the intended aim.

- Freeze the new player. On the same openings, put back only the inherited movement outputs, only the inherited facing output, or only the inherited swing output. The hidden layer and short forecast must match exactly in both players. Compare with a second pair of checks that remove the forecast or replace the power request with a constant maximum. This last request still needs an aligned, planted boot, finite preparation and a real collision.
- Keep the ordinary game, the inherited player with no further training and the equal-budget extra drill winner as baselines. Evaluate every eligible 4.8 s window from simulated 3v3 games. Use the same shot targets and apply the same early-stop parity check as the training study.
- Reserve 6044000–6044127 for a fresh check on the then-current recorded physics build. Use one low-priority worker, no new fits. Check both teams, opening plans and later plans together. Report the first plans separately. These seeds cannot select a new checkpoint.
- The first question is whether the advantage survives the newer build. Require a positive lower paired 95% limit on direct goals against both ordinary play and the inherited player. Keep the match-level [individual test](individual.md) separate. The component comparisons are diagnostic. Count rescues and losses against each alternative with errors clustered by game. A component with a positive lower limit is worth investigating independently. Do not add the differences together, since turning and movement may rely on one another. No difference alone establishes equivalence.
- If the historical validation fails, keep this new panel closed and diagnose only on the 24 development openings, 1450–1473. Do not tune on any evaluation here.

## Run

Use a full Git commit ID from the recorded engine. The loader reads that version of the game and the checkpoint helper in memory.

```bash
source cloud/env.sh
lab=research/intelligence/finishing-004
py=research/intelligence/.venv/bin/python
"$py" -B "$lab/components.py" --revision 5eaa8dd248a6cc3ec783e3d6083de517d840c8ab
```
