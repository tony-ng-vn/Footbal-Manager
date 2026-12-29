# Defended shooting in 11v11

Historical experiment. See the [current integration notes](../README.md) for scope and later changes.

The strongest candidate is a personal shot capacity with the normal approach. It preserved every immediate strike in the matched probes and let regular and strong shots emerge. There is no evidence here for changing keeper speed, turf, restitution, passes or finishing accuracy. Leave the effort selector and deliberate wait in the lab.

## Scope

This is an offline replay study on a clean main export at 6c057603c833957b69fde6daef23491620939faa. It used two reference teams in both orders, 12 seeds and the opening 360 seconds of each fixture. All 172,824 instrumented frame signatures matched the original. The 23 windows with qualifying moments contributed 640 decisions. Spacing the same player's decisions at least 1.5 s apart kept 246. These are repeated looks from 12 seed groups, not 246 independent attacks. Only 89 spaced decisions came from the six new seeds.

A player needed a fresh private sighting, a full open-play ranking, range at most 26 m, sufficient opening and a real opposing outfielder close to the ball or in the corridor to goal. No future result was used. Seven spaced rankings had no surviving baseline shot option. A ranking can occur well before a player is close enough to swing. The probes span that difficulty on purpose. They are not expected shot conversion rates.

Each branch replaces one player's choice at one instant, with other players free to react. Capacity is a synthetic 16, 19 or 21 m/s per roster slot, rotated by seed. The shot request, motor ceiling and contact ceiling agree. Normal preparation stays at 50 ms plus swing acceleration at 60 m/s per second on a planted, aligned foot. Quick requests 12. Rush requests personal maximum with the usual approach. Wait aims 3 cm beyond contact while charging, then closes. This is one approach heuristic and cannot guarantee a full strike. Choice ranks quick and wait with the same existing utility. Neither variant grants a speed bonus. No change adds runner velocity to world-space foot speed.

## What the players chose

A clean strike here means a powered impact on the indexed decision before another player touched the ball. It may be weak or off target. An own passive touch can precede it. A new choice ends attribution. The first contact or boundary after a strike determines the outcome. A block requires that the ball would otherwise have crossed inside the goal, traced with the existing turf, frame and whole-ball rules. Keeper contacts are not credited as saves. The two failure columns distinguish never issuing a swing from issuing it and missing the clean release window.

| One ranking per spaced start | Shoot | Wait effort | No request | Requested, missed | Clean strikes | Blocks | Keeper |
|---|---:|---:|---:|---:|---:|---:|---:|
| Main | 20 | 0 | 11 | 7 | 2 | 2 | 0 |
| Quick, predicted pace | 20 | 0 | 12 | 5 | 3 | 3 | 0 |
| Rush, fixed pace | 20 | 0 | 11 | 7 | 2 | 2 | 0 |
| Rush, predicted pace | 20 | 0 | 12 | 5 | 3 | 3 | 0 |
| Wait, fixed pace | 19 | 19 | 11 | 8 | 0 | 0 | 0 |
| Wait, predicted pace | 18 | 18 | 11 | 7 | 0 | 0 | 0 |
| Choice, fixed pace | 20 | 1 | 11 | 7 | 2 | 2 | 0 |
| Choice, predicted pace | 21 | 5 | 12 | 6 | 3 | 3 | 0 |

In choice, using privately forecast outgoing horizontal speed instead of 12 m/s changed the highest-ranked shot's risk in 222/246 cases. Two carries became shots and one shot became a carry. Four continuing shots changed effort and two more changed aim only. The extra clean strike came from changing the aim of an existing quick shot at 2519401-0, tick 6069. Quick alone produced the same three clean strikes. None of the five wait choices released cleanly. Four were replaced and one was interrupted. All three clean strikes came from the original seed group. Neither main nor repriced choice released cleanly in the 89 fresh starts.

Pricing affects decisions but does not establish better finishing. The original lane function compares constant travel time to a projected rival, including the keeper. Predicted launch speed is available per target. It still ignores slowing along the lane and cannot validate availability during windup. The controller retains 12 for unresolved forecasts. The comparison changes only shot risk, leaving other utilities alone.

## Same player, same target, assigned shooting intention

Each row starts from the same 246 situations. Even players who preferred a pass or carry were asked to try, with no guaranteed impact. The chosen target is main's best surviving shot, center if none survived. Times and speeds are medians over strikes. Times start at the decision.

| Effort | No request | Requested, missed | Struck | Full effort | Time (s) | Boot (m/s) | Ball (m/s) | Goal-bound | Blocked | Keeper |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Quick | 156 | 53 | 37 | 23 | 0.630 | 12 | 16.18 | 30 | 26 | 4 |
| Rush | 156 | 53 | 37 | 5 | 0.630 | 14 | 19.51 | 30 | 25 | 5 |
| Wait | 156 | 63 | 27 | 21 | 0.889 | 19 | 26.64 | 23 | 22 | 1 |

| Effort | Below 11 | 11 to below 18 | 18 to below 25 | 25 to 30 | Above 30 |
|---|---:|---:|---:|---:|---:|
| Quick | 7 | 30 | 0 | 0 | 0 |
| Rush | 7 | 9 | 19 | 2 | 0 |
| Wait | 4 | 1 | 8 | 14 | 0 |

Rush reached the same 37 contacts as quick with a median paired gain of 2.79 m/s and no median delay. Only five reached their maximum. One goal-bound ball got past the first outfielder to the keeper. Across all strikes the first outfielder touched 32, 31 and 25 balls respectively. Six, six and three of those would have fallen short. No probe scored directly.

Wait lost ten clean strikes, seven to a new decision and three to another player, with zero rescues. Among the 27 common strikes the median paired delay was 226 ms and gain was 11.84 m/s over quick. Eighteen remained blocked, four more became blocked and none escaped a block. This is why comparing just 22 versus 26 blocks would mislead. The fresh seeds also lost two of 14 strikes with the wait and none with rush.

For a capacity check we repeated the wait at every ceiling for every start. At 16, 19 and 21 m/s the player produced 27, 27 and 26 strikes with median launch speeds of 22.46, 26.70 and 29.53 m/s. Median time was 0.842, 0.889 and 0.950 seconds respectively. No primary launch exceeded 29.57 m/s. This establishes a reachable range under synthetic profiles, not a distribution of human ability.

## Repeat decisions and carry momentum

Across all 640 menus main chose 38 shots, requested 19 swings and struck eight cleanly. Six were blocked, one reached the keeper but would have stopped short, and one crossed directly. Repriced choice chose 41, requested 20 and struck eight cleanly. Six were blocked and two crossed directly. One additional crossing came from a repeat choice at 2519402-0 tick 1707. It cannot be added to a prior counterfactual on that possession as though both paths occurred. No scoring-rate or keeper calibration claim follows.

Exactly one of 38 main shooting decisions (one of 19 swing requests and one of 20 spaced selections) inherited a moving carry boot. At 2519404-0 tick 4951 it was already at 2.7 m/s. An opponent touched first. Main's one direct goal followed an earlier shoot command with the boot at 12 m/s, not a carry. Do not reset all continuing swings. In the forced quick probes 12/246 started on a moving carry, nine requested a swing and three still had continuous motion into the request. One of the 37 strikes came from that continuous motion. It hit at 3.2 m/s and launched at 3.88 m/s even with a higher ceiling.

## Decision

Keep the player-specific ceiling and achieved swing as the next isolated candidate. Validate it on fresh complete attacking sequences, making the policy live throughout the possession and measuring whether clean release, passing choices and later outcomes hold up. Keep the forecast pace behind a separate comparison. A launch-only risk estimate can make power more attractive while defenders win the ball during preparation. Test whether a defender can arrive before the forecast contact before making the slower effort a default. Preserve swing continuity and log its source. These data support no universal reset or special carry penalty.

## What if a defender touches the ball and the same shot still comes off?

I replayed 207 interrupted branches across the main variants and same-aim probes, continuing through other players' touches while still requiring the original shooter, shooting command and decision tick. The reference event log had 11 strikes under shoot commands. Two came from outside the sampled menus. Eight of the remaining nine met the clean window, and the ninth came after an opponent touch at 2519405-0, decision tick 5916. All nine match the saved main events.

The broader accounting yields three strikes from 20 spaced main selections and four from 21 repriced choice selections. All seven across the two conditions were blocked and the five slower choices still produced none. In all 640 menus the counts are nine from 38 on main and ten from 41 on repriced choice. Main had one carry inheritance among 20 actual shot requests here, zero among nine strikes.

The assigned probes now give 43 strikes for quick, the identical 43 for rush, and 31 for wait. Wait still gains none. Strict blocks are 28, 27 and 23 respectively, keeper contacts are five, six and two. The medians for wait shift from 26.64 to 22.89 m/s. The speed estimate depends on who reaches the strike, even when the decision about waiting holds. See continued-summary.csv and continued.csv for this sensitivity.

## Revision checks

The 6,350 original branch results use the pinned 6c057603 export. Replaying all 24 baseline windows independently on 2d7e9757 and again on 9d0b3503 matched every frame signature, including commands and events. The latter's entire src tree is identical to main 1ebb25091728d96bf3e169dd13f3060f063bd010 at closeout. This verifies baseline replay equivalence, not a second run of the experimental branches on newer source. The offline lab's physics directory and turf.ts compare byte for byte with the initial source. No shared checkout edits were made for the study.
