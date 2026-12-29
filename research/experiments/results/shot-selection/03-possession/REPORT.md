# Does a defender beat the shooter to the ball?

Historical experiment. See the [current integration notes](../README.md) for scope and later changes.

**Keep the reach score experimental.** It filtered out repeated, unfinished shooting decisions. It did not consistently reduce goal-bound blocks. Letting both teams use it created more clean goalkeeper examples, with most concentrated in one roster order. Use those examples to inspect the keeper before changing gameplay or keeper parameters.

## What changed

The study used a read-only export of main ab46828c40a9f2a18d94a3b1f72f608f2f6af00d, still the remote tip at verification. Main now has per-player limits. Assign 16, 19 or 21 m/s to each player's roster swingSpeed, rotated by seed and shirt number, in both conditions. These are synthetic, not fitted ratings. Both teams always use their normal approach and the existing single shot request. The comparison isolates the reach term and cannot establish the independent benefit of lifting default 12 m/s capacities.

Before rating each forecastable shot, estimate when each privately observed opposing outfielder can get a boot to the predicted contact point. Use main's arrival function on the current private track, including closing speed and acceleration. Compare that arrival with forecast time to strike. Use the existing race scale (0.5 at a tie, plus 1.6 per second of defender advantage, clipped to zero through one and divided by one plus track age in seconds). Take the larger of this risk and existing lane risk, using the existing utility weight. Keep the full preparation cost, 12 m/s post-contact lane estimate, aim options, ball model, keeper and other actions fixed. No extra effort option. The reach term is a heuristic. It assumes a defender can run to the point and does not predict willingness, collisions or the whole approaching ball path. The keeper is excluded from this new term. If no strike is forecast, leave the score alone.

## Paired possessions

Across 24 seeds with both team orders, compare 1,612 complete spells starting in the first six minutes, following the final one through its natural end. No truncations. Of these, 132 reached within 26 m and contained all recorded attacking-side shot decisions. Only 17 spells across 12 seeds had a first changed choice. Unchanged choices shared identical paths. Changed spells were independently restored, parity checked and played until established opponent control, stoppage or goal. Opponents retained standard decisions and could react. The next comparison started from main's original state.

| Measure | Capacity only | With reach |
|---|---:|---:|
| Possessions with a shot choice | 27 | 20 |
| Decisions to shoot | 54 | 39 |
| Never requested a swing | 29 | 19 |
| Requested without a strike | 13 | 8 |
| Aborted in either way | 42 | 27 |
| Actual strikes | 12 | 12 |
| Strikes before any intervention | 11 | 11 |
| Goal-bound before further touches | 8 | 8 |
| Goal-bound outfielder blocks | 6 | 5 |
| Clean keeper contacts | 1 | 1 |
| Direct goals | 1 | 2 |

Abort counts fell on both the previous seeds (19 to 16) and fresh seeds (23 to 11). Per 100 spells the change was -0.93, with a descriptive 95 percent paired seed bootstrap interval of -1.96 to -0.19. Per shot choice the rate moved from 77.8% to 69.2%, a difference of -8.5 percentage points with an interval from -20.5 to +3.1. Fewer bad commitments is the stronger claim. Three strikes were lost in some possessions and three gained elsewhere. Strikes came from 11 possessions before and 10 after.

Of the first 17 changed decisions, 16 original shots never released and one went out. Eleven switched to carrying, four to passing and two to another shot target. Only three immediate replacement choices made a powered contact, all carries. Most of the avoided attempts were re-evaluated or interrupted. Only three of the original 16 aborts had an outfielder as the observed first intervention before the next recorded choice or end. This is evidence for selection, not proof a defender physically caused every abort. Eleven of the remaining 39 reach choices had no resolved release forecast and all eleven aborted.

The block result reversed across groups. On prior seeds the count went from five to two. On fresh seeds it rose from one to three. The one extra clean test was a direct goal on a previous seed. In 2519401-0 at tick 6069 the forecast needed 701 ms. A rival could arrive 265 ms earlier. The player switched to carrying and the original shot was never struck. Several new choices followed, culminating in a 15.88 m/s goal around tick 6182. This entire possession accounts for the net increase in paired clean tests.

## Both sides live from kickoff

The possession label can lag a turnover or loose ball. The stock six-minute event streams contained 27 shooting strikes, 12 by the side without the last control or restart. The supplementary comparison enables reach for both teams from kickoff, preserving every earlier divergence. Count choices through 356 seconds with observations through 360 seconds. This captures more game situations, but later chances no longer have identical starting states. The panels overlap and must not be added.

| Measure | Capacity only | With reach |
|---|---:|---:|
| Shot choices | 103 | 93 |
| No swing request | 57 | 37 |
| Swing requested without striking | 19 | 21 |
| Aborted | 76 | 58 |
| Struck | 27 | 35 |
| Clean releases | 22 | 31 |
| Goal-bound launches | 18 | 27 |
| Goal-bound blocks | 9 | 14 |
| Keeper first contacts, all trajectories | 5 | 9 |
| Clean goal-bound tests including direct goals | 7 | 12 |
| Clean goal-bound keeper contacts | 1 | 6 |
| Direct shooting goals | 6 | 6 |
| All actual goals in the six-minute windows | 9 | 6 |

The reduction came before swing requests. Once a swing began, more attempts failed in absolute numbers. Both seed groups had fewer overall aborts and more blocks. Among goal-bound strikes 50.0% were blocked before and 51.9% after. Across both orders resampled together by seed, the descriptive 95 percent count intervals were -41 to +3 for aborts, -3 to +14 for blocks and -2 to +12 for clean tests. These are sparse paired fixture outcomes. No claim about scoring or goalkeeper tuning follows.

The six clean keeper contacts spanned five seeds. Five came with the rosters reversed. Launch speeds were 9.42, 16.30, 19.28, 24.24, 25.63 and 27.94 m/s. Two were powerful, one was below the placed band. Main with capacities alone supplied one 19.27 m/s example. A clean test requires a strike before interference, an isolated trajectory headed inside the goal, then the keeper as first contact or an actual direct goal. A contact does not establish a save. A simultaneous 1.06 m/s strike against the keeper was classified separately as contested.

Continuous launch counts below 11, placed (11 to below 18), regular (18 to below 25) and powerful (25 through 30) moved from 6/8/9/4 to 5/9/13/8. The maximum was 29.54 m/s. No paired attacking-side release reached 25 m/s in either condition. This discrepancy is another reason to keep the loose-ball comparison. Do not read the speed mix as proof that the score increases a particular player's kicking power.

## Recommendation for D1

Keep the roster mechanism separate from the choice rule. Use the six clean keeper examples as replay fixtures and the simultaneous contact as a negative control. Inspect the 11 unresolved shot forecasts and compare against fresh complete possessions across both roster orders before considering this scoring change. Require the abort reduction to repeat without losing clean releases, check blocks per goal-bound launch, and verify keeper opportunities across more than one team ordering. No adjustment to keeper reach, effort, turf or restitution is supported here.

## Evidence and checks

- 356,278 baseline frame signatures matched the unmodified capacity-configured engine through the included possessions. All 17 changed starts reproduced their complete baseline record. All 27 continuous baseline shooting strikes reconciled with the original event streams. The exported physics directory, turf and movement code compare byte for byte with the laboratory copy.
