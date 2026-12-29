# Commitment-aware shooting and the cost of filtering every kick

Historical experiment. See the [current integration notes](../README.md) for scope and later changes.

Keep B as the narrow D3 candidate. Hold C out of gameplay. In this simulation the players using C got to their next strike faster under pressure, but they frequently carried the ball where a pass could develop. The reduction in clean passing is much larger and more consistent than the evidence for any improvement in turnovers.

## What was held fixed

This is an offline comparison on a read-only export of main 2415390362c2bfd3074b52d6b675bd4bf6266bab. A later check against 897f7a06 found only body presentation and watch changes in src. The synthetic 16, 19 and 21 m/s player limits were rotated by shirt number and seed across all arms. No effort menu, motor, keeper, turf, impact, restart or post-release pricing change. No shared files edited. The teams are the two reference rosters, with 12 fresh seeds and both orders. Only the first six minutes from kickoff were studied. Total continuous exposure was 144 minutes per arm.

- A reproduces the prior reach heuristic on top of the varied-capacity roster. It accounts for private outfielder arrival at projected shot contact. It is an experimental baseline.
- B adds one exclusion. If the existing 1.5 s forecast cannot produce a strike, the shot is unavailable. A predicted strike after commitment expiry can still be selected.
- C checks shots, passes and carries at each new open-play ranking. The predicted strike must occur before the observed ball would move beyond 0.70 m from the commitment point or the existing time limit would expire, including the first-swing extension. If the list is empty, the player makes the existing ball approach with zero requested swing and no new commitment. The next observation can change that. No new receiving state or wait timer. Keeper play and receiver-only rechecks of a live pass stay intact.

## Continuous matches

| Measure | A | B | C |
|---|---:|---:|---:|
| New shot decisions | 32 | 26 | 79 |
| No positive swing request | 17 | 8 | 24 |
| Requested without a matching strike | 4 | 3 | 6 |
| Total aborted | 21 (65.6%) | 11 (42.3%) | 30 (38.0%) |
| Actual shot strikes | 11 | 15 | 49 |
| Goal-bound before further contacts | 8 | 9 | 35 |
| Goal-bound blocks | 2 | 3 | 22 |
| First keeper contacts on any shot path | 3 | 4 | 9 |
| Uninterrupted goal-bound tests reaching keeper or goal | 4 | 4 | 11 |
| All goals in the window | 3 | 1 | 7 |
| Clean passes / powered open-play passes | 1100/1622 | 1082/1609 | 444/804 |
| Clean carries / powered open-play carries | 3288/3970 | 3336/4033 | 5403/6315 |
| Changes of established possession in play | 719 | 760 | 773 |
| Restart starts including kickoff | 90 | 86 | 218 |

A and B had identical open-play decision and contact records over the scoring window in 17 of 24 fixtures. B saved ten aborts in aggregate, all net improvement coming in the original roster order. Only two seed groups contributed the four additional strikes. B had 18 fewer clean passes and 48 more clean carries. The 41 additional live changes of possession were concentrated in four fixtures, 2668105-0 (+11), 2668106-0 (+6), 2668111-0 (+18) and 2668111-1 (+6). These deserve inspection before shipping. B had no continuation mode. In A all eight unresolved shots failed, as did eight drift and one time-limit case. B still had seven drift and one time-limit abort, plus three whose forecasts cleared the limits. No conclusion on finishing quality or scoring. The sample of strikes is too small.

C cut the abort fraction but increased absolute aborts. Of its 35 goal-bound strikes, 22 met a defender first. All twelve seed groups showed more actual shots, fewer clean passes and more clean carries than A. Clean pass volume fell 59.6%, with pass success falling from 67.8% to 55.2%. Restart time does not explain the change. Approximate clean passes per live minute were 7.86, 7.71 and 3.35. The keeper test counts reflect different chances, not changed keeper ability.

## Full paired possessions

All 809 A starts finished naturally, including the last spell in each fixture. Replay only the attacking side from an identical saved state, with the opponent free to react. Reuse paths when no ranking can differ. The panels share starts with continuous A and cannot be added to it.

| Attacking side | A | B | C |
|---|---:|---:|---:|
| Spells eligible to diverge from A | 0 | 4 | 674 |
| Shot decisions | 12 | 7 | 30 |
| Aborted | 7 | 2 | 5 |
| Strikes from those decisions | 5 | 5 | 25 |
| All shot strikes including two inherited | 7 | 7 | 27 |
| Goal-bound blocks | 1 | 1 | 17 |
| First keeper contacts | 3 | 3 | 5 |
| Spells reaching 26 m | 74 | 74 | 86 |
| Ended with opposing control | 736 | 736 | 708 |

The 74 starts that reached 26 m under A produced 7, 7 and 9 actual strikes. C reached that zone on only 48 of these starts. Most of its extra shots came from different attacks. B removed five decisions without losing a strike on this panel.

Of 674 first C disagreements, A wanted a pass 418 times, a carry 255 times and a shot once. For the 418 passes, C chose 214 carries, 163 approaches and 38 passes. Three same-tick choices lacked a new commitment record. In 349 of 418 cases the forecast had tripped the drift rule. When the next team strike occurred within one second, 74 of the original 418 situations led to a clean pass under A versus 26 under C. Only one of those 74 A passes kept both the original player and decision tick. A pass can still develop after a new aim or a fresh decision. A strict veto changes the movement and what options become available next.

## Does approaching the ball cause hesitation?

In the 237 paired first disagreements with no C alternative and a real opposing outfielder within 3 m, A and B produced a team strike within half a second 16 times versus 51 for C. Within one second the counts were 62 and 129. The original player struck 60 versus 127 times. Opposing control occurred 36 versus 29 times. In the subset of 51 starts with the actor already in control, team strikes were 18 versus 33 and losses 5 versus 1. The 237 decisions were all passes or carries under A. They test the cost of C across play and cannot settle shot-specific behavior.

For continuous C, 23,993 fallback ticks formed 4,424 player streaks. Of these, 1,563 started in the opponent's possession and are excluded from losses. In the 2,861 attacking streaks, 28 losses occurred during approach. Including the next second, 339 streaks overlapped 289 distinct losses. One attacking streak reached the window boundary. Under pressure there were 2,459 attacking streaks. Median length was 0.30 s, 90th percentile 0.50 s, and 47 lasted at least a second. All 28 immediate losses occurred under pressure. The 337 pressure streaks associated with a loss through one second after approach represented 287 distinct losses. Only 321 pressure streaks began with the actor already in control. None lost control to the opposition during continuation and seven windows overlapped five later losses. One fallback tick registered a physical strike despite zero requested swing. All fallback commands passed the chase, zero-swing and no-new-commitment assertions. No existing motion was forcibly reset.

## Decision and limits

The seed-paired bootstrap range for C minus A was +50 to +83 team strikes in the first second under pressure, and -19 to +2 losses. The latter includes no difference. C changed play before and after the fallback. The comparison cannot isolate the movement alone. B minus A was -19 to -3 shot aborts, 0 to +10 shot strikes and -37 to 0 clean passes. These ranges resample only twelve seed groups. They cannot establish equivalence or predict other tactics.

Before D3 ships, compare B with a shot-only expiry check while retaining existing pass and carry rankings. Inspect the B fixtures with extra turnovers and test another opponent. Avoid importing the all-action veto, changing goalkeeper physics or inferring a real scoring rate from these openings.
