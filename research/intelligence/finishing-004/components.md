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

## Where did the extra goals come from?

On the same 899 shots, **39 of the 53 extra direct goals came from opportunities where both players struck the ball first**. The [paired replay check](launch.ts) groups the original outcomes by whether each player's first contact in play was a powered strike during its active shot plan. A later goal can follow a soft touch or a return to ordinary control. Keep the original 4.8 s result in every group.

| Who struck first during their plan | Chances | Goals after match practice | Goals after equal drill practice | Net |
| --- | ---: | ---: | ---: | ---: |
| Both players in their respective replays | 245 | 98 | 59 | +39 |
| Only the match player | 49 | 16 | 2 | +14 |
| Only the drill player | 33 | 0 | 2 | −2 |
| Neither | 572 | 6 | 4 | +2 |
| All | 899 | 120 | 67 | +53 |

**Was the ball closer to the chosen target direction? Inconclusive.** Another event interrupted 57 of the 245 paired measurements. That left 188 (76.7%) below the 80% coverage required before drawing a conclusion. Of those interruptions, 32 occurred in both replays, 21 in the match replay only and four in the drill replay only. Uneven missing data could bias the comparison in either direction.

| Measurable pairs only | Pairs | Games | Match | Drill | Match minus drill, paired 95% interval |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mean absolute direction error | 188 | 99 | 8.73° | 13.88° | −5.15° [−6.30, −4.00] |
| Same intended target in both | 175 | 95 | 8.91° | 13.82° | −4.91° [−6.09, −3.72] |
| Mean ball speed at the strike | 188 | 99 | 15.25 m/s | 13.91 m/s | +1.35 m/s [+0.96, +1.73] |

Use the ball centre at the strike and its first 20 Hz sample at least one 120 Hz physics step later (8.33–58.33 ms). Compare this short horizontal path with the direction from impact to the player's actual aim at the strike. Omit both directions if either replay has an ambiguous tick boundary, another physical event before or at the sample, a frame impact, no sample or under 1 mm of travel. Measure speed from the strike event. No projected goal or arrival time enters the score.

The rule set before this diagnostic required 80% coverage, at least 50 measured pairs from 20 games, a paired upper limit below zero for direction error and the same sign for matching targets. Cluster by game, retaining empty games in the variance calculation. The groups are determined after the players act. The comparison cannot establish that direction or speed caused the goal difference.

One low-priority CPU used 77.2 CPU seconds (77.6 elapsed). All 899 archived match-player IDs and first-contact, powered, first-in-window and direct-goal flags matched. The two players reproduced 66 gains and 13 losses. Independent Python calculations agreed using differences in bearings. No new starts, policy change or training. This stops at the coverage check.

```bash
source cloud/env.sh
lab=research/intelligence/finishing-004
FINISHING_REV=5eaa8dd248a6cc3ec783e3d6083de517d840c8ab \
  nice -n 19 node --import "./$lab/snapshot.mjs" "$lab/launch.ts"
```

Add `--rows` for individual strike positions relative to the aim, observed displacements and exclusion reasons.

## Can the leg supply the recorded strike?

**62 of the match player's 66 exclusive goals began with a strike outside the experimental leg's entire travel budget.** The same issue affected 10 of the drill player's 13 exclusive goals. This is a transfer risk for both players. Neither the count of goals that would remain under new physics nor the real limits of a human kick can be inferred from this check.

Use the [physics team's one-axis test](../../contact/feasibility.md) from `3684468`. The trial leg starts from rest, travels from 0.11 to 0.59 m in front of the runner, accelerates at up to 110 m/s² and brakes at up to 130 m/s². It must have room to stop even on a miss. In 120 Hz steps this allows at most 7.557 m/s **relative to the moving runner**, even with ideal contact timing. These are trial assumptions from one fitted movement and a reach estimate.

| First contact during the active plan | Match starts | Match goals | Only match scored | Drill starts | Drill goals | Only drill scored |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Required too much travel at any position | 246 | 111 | 62 | 179 | 54 | 10 |
| Enough total travel, insufficient at this position | 8 | 0 | 0 | 11 | 0 | 0 |
| Within both margins at recorded position | 35 | 3 | 1 | 83 | 6 | 1 |
| Reverse motion outside the forward test | 5 | 0 | 0 | 5 | 1 | 0 |
| No powered first contact by that player during the plan | 605 | 6 | 3 | 621 | 6 | 2 |
| All | 899 | 120 | 66 | 899 | 67 | 13 |

The [replay check](leg.mjs) subtracts the runner's own movement along the achieved heading from the velocity the impact solver used for the boot. It measures the first powered contact only when the shooter beat everyone to the first touch under the plan. No score changes and no alternative strikes are simulated. Even a strike within both margins may lack time to prepare, turn or find support.

- At 6044002, tick 852, home 8 struck at 42.758 s. The boot supplied 12 m/s with only 1.557 m/s from the runner. The remaining 10.443 m/s required 0.437 m more travel than available.
- At 6044038, tick 827, away 7 struck at 41.912 s. The corresponding speeds were 8.500, 1.894 and 6.606 m/s. It had 0.092 m of drive room and 0.021 m of braking room left. Both examples were goals unique to the match player.

**Scope.** Reuse the two frozen players on the same 899 openings in 6044000–6044127. The question set before measuring was whether any scoring contact exceeded the full span, and whether that applied to a majority of 66 match-only goals. Keep all original results. A positive finding calls for retesting both players after a reviewed physics change, before relying on the advantage. The separate [full-minute audit](individual.md) remains blocked.

All 572 powered first contacts reproduced their frames and events through impact when replaying the original commands. The [recorder](../../contact/recorder.mjs) supplied the substep data. All 899 identities and both players' contact and goal flags matched the prior comparison. Independent step sums agreed with the travel margins. The main run used 79.1 CPU seconds on one low-priority worker (79.3 elapsed). No fitting or new openings.

```bash
source cloud/env.sh
lab=research/intelligence/finishing-004
export FINISHING_REV=5eaa8dd248a6cc3ec783e3d6083de517d840c8ab
nice -n 19 node --import "./$lab/snapshot.mjs" "$lab/leg.mjs" --development
nice -n 19 node --import "./$lab/snapshot.mjs" "$lab/leg.mjs"
```

Development uses seed 1450. Add `--rows` for every original time, contact and travel margin measured.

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
