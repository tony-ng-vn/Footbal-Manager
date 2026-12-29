# Why 11 shots won without a release forecast

Historical experiment. See the [current integration notes](../README.md) for scope and later changes.

The planner ranks a shot even if it cannot find a strike. The rolling ball then takes the opportunity away while the player is still trying to get behind it. The best next experiment is to check whether any kick can be executed while the player would still pursue the same plan.

## Where the score comes from

In the archived game source, src/small-match/player.ts lines 169-200 forecast one player against the moving ball for 30 decisions (1.5 s at 20 Hz, with 120 Hz physics). A powered strike must occur under a positive swing command. Every one of the 11 selected targets finished all 30 steps without that event. None returned early due to a boundary or a spent strike. Four of the 11 private forecasts included passive contact. They still lacked a usable release.

Lines 220-241 reject a resolved shot if its projected launch would stop short. If no strike is forecast, that test is skipped. The scorer substitutes a delay of 1.5 s, projects a rolling ball and the rivals, and subtracts three points for delay. The usual shooting benefit remains, including the 11v11 adjustment in src/eleven/decisions.ts:511. The fixed-pace lane risk still applies. The previous offline reach experiment adds pre-contact danger only when there is a predicted release point. With no release it adds nothing. All legal candidates compete for highest utility. There is no minimum score or explicit action to defer ranking. A negative score can win. Five of these 11 did.

The fallback is documented in the time-and-position ranking change cdafb4a7. The later short-shot filter ba1d53af tests known launches. These commits establish the behavior, not that anyone intended to favor an unknown shot. Neither the score nor the timing rule comes from the MuJoCo lab.

## Which alternatives lost

Every menu contained five shot targets. Across them, 45 had no release forecast, two were rejected for insufficient range and eight had a usable forecast under the original checks. Eight of the 11 menus contained at least one scored pass, carry or shot with a release forecast. Three contained none. Forecasted contact does not establish that the action would survive later decisions.

At 2519401-0, tick 6133, the player was 6.07 m from goal. The shooting benefit was 8.03, the time cost was 3 and lane risk was zero. The unresolved shot scored 5.03. A carry with contact forecast at 209 ms scored 0.22. Two other shot targets had actual forecast strikes but failed the range check. This choice was the only one to request a swing. The observed boot reached 2 m/s at a decision sample, and the ball moved beyond the allowed distance after 350 ms.

At tick 6160 in that same possession a different target had a strike forecast at 1.353 s. It scored 4.87 before the experimental reach adjustment and 1.81 after. The unresolved target kept 3.64. The adjustment therefore changed the winning aim. This happened twice, here and at 2519705-1 tick 3085. The other nine winners were unchanged when rescored without the extra reach term on the exact same observations. This comparison holds the history fixed.

## What the players actually did

Ten decisions never requested a shooting swing. Seven plans were dropped because the ball moved more than 0.70 m, two were replaced by pressing, one expired and one was still chasing when possession ended. That final plan started from a 350 ms old sighting. The median live commitment lasted 350 ms. A canceled decision can be followed immediately by another attempt, so the 11 choices represent seven possessions.

Continuing only the isolated forecast to three seconds gave ten strikes at 1.517 to 2.657 seconds. The remaining stale-sighting case never produced one. All ten came after both the initial deadline and the observed lifetime. This diagnostic gives the player uninterrupted pursuit. It is not evidence those shots could be completed in the game.

## Comparing the same timing rules across all 39 choices

Apply the existing plant-based deadline, first-swing extension and 0.70 m check to the saved private forecast at decision boundaries. Stop at the first strike, expiry or excessive ball displacement. No live opponent or future observation is fed back into this calculation. In real play higher-priority support, pursuit, pressing and reception logic may precede the displacement check. The calculation is a diagnostic approximation of that one rule, not an exact simulation of the full brain.

| First event in forecast | Aborted live | Clean strike | Coupled strike |
|---|---:|---:|---:|
| Ball moved over 0.70 m | 21 | 0 | 1 |
| Release | 6 | 11 | 0 |

All 11 original misses crossed the displacement threshold first, as did ten of the 16 aborted choices that had a release forecast. The sole flagged strike was 2519402-0 tick 1736, a 1.06 m/s joint impulse with the goalkeeper. No clean strike was flagged. This is a retrospective split on the same 39 decisions, not a validation set. The separate continuous records also had zero strikes for 25 unresolved reach choices and 21 unresolved capacity-only choices, but those windows overlap.

Among the 11 target menus, only two had any scored alternative that forecast a release before both checks. They were a carry at tick 6133 and a pass at tick 3116. A general rule that filters every unresolved action therefore needs a sensible way to continue approaching or receiving the ball and look again.

## Sensitivity to rejecting all unresolved shots

From the same seven starts, replay the full attacking possession with only unresolved shots excluded, leaving every other action eligible. The first replacement was a carry five times and a pass twice. Shot choices dropped from 19 to 7, aborted choices from 13 to 2, strikes from 6 to 5 and goal-bound keeper contacts from 1 to 0. There was one goal in each arm. The original goal in 2519401-0 disappeared and another possession, 2631505-0, scored off the frame. The keeper opportunity lost was 2631504-1. These totals include all later decisions in selected possessions. They cannot establish a population benefit or a dependable scoring cost.

## Recommendation

Test a shared check for whether a kick can be made before the current plan needs reconsideration. Compare the original score with that check on new paired possessions. Allow the player to keep approaching, receiving or looking for the next touch when no candidate is executable. Measure actual clean releases, blocks, keeper opportunities and possession outcomes alongside fewer aborted choices. Keep the current limits, turf, impact, scoring weights and single effort unchanged for that test.

## Evidence

The source and saved result files are from ab46828c, the exact study revision. The later main revision 24153903 still has the same relevant timing fallback, shot range guard, maximum-score selection and 0.70 m rule. Counts are from the archived revision. No live source was changed.
