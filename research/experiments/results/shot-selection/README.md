# Shooting calibration and decision evidence

## What is already in the game

At b6d432ef, [PR #301](https://github.com/tony-ng-vn/Footbal-Manager/pull/301) is on main. The [reference roster](../../../../src/eleven/match.ts) assigns outfielders synthetic shot capacities of 16, 19 or 21 m/s. They describe boot speed. The [decision code](../../../../src/small-match/player.ts) requires a forecast strike for timed outfield shots with a shot profile and prices an outfielder reaching the contact point before release. The [motor limits](../../../../src/small-match/model.ts) distinguish pass and shot speeds. These findings predate the subsequent speed and goalkeeper changes. The tables describe the pinned experiments and should not be used as current scoring rates.

For a gameplay change, keep the distinction between a plan, a positive swing request, a physical strike and later control. The stricter shot deadline reduced abandoned plans but also removed opportunities to strike after reconsidering. Extending this restriction to every kick substantially reduced completed passing. Do not infer a balance penalty from launch speed. See the [recovery closeout](../kick-recovery-16j-a/README.md). For visible turns, start with the [independent replay check](../replay-turn/README.md).

## Historical studies in order

| Question | Main result | Evidence |
|---|---|---|
| What happens when capacity increases? | Preparation and achieved speed depend on the approach. | [Drills](01-drills/REPORT.md), [grouped measurements](01-drills/summary.csv) |
| How do pressure and effort affect contact? | Waiting for power can lose the chance. | [Defended shots](02-defended/REPORT.md), [continued plays](02-defended/continued-summary.csv) |
| Does a defender arrive before release? | The reach estimate reduced abandoned decisions, with mixed block results. | [Possessions](03-possession/REPORT.md), [paired outcomes](03-possession/paired.csv) |
| Why select a shot without predicted contact? | The old scorer charged the horizon but still ranked the shot. | [Forecast audit](04-forecast/REPORT.md), [eleven cases](04-forecast/cases.csv) |
| Should all kicks face the same veto? | Clean passes fell from 1,100 to 444 in 24 matched openings. | [A, B and C](05-commitment/REPORT.md), [pressure comparison](05-commitment/pressure.csv) |
| Should a strike also have to beat the existing commitment limits? | B produced 15 shots and 11 aborts. D produced 11 shots and four aborts. | [Deadline comparison](06-deadline/REPORT.md), [per fixture](06-deadline/by-fixture.csv), [individual shots](06-deadline/shots.csv), [goals](06-deadline/goals.csv) |

## How to check the final comparison

A includes defender reach. B also requires a predicted strike. C tested the full commitment check across new open-play rankings. D restricts that check to shots. Neither C nor D should be inferred from the ordinary live timeout. The two studies reuse the same 12 seeds in both roster orders. Never add the paired counts to the continuous totals or treat repeated A and B as fresh seeds.

In the [final summary](06-deadline/summary.csv) use the match rows for 24 continuous openings per arm. Filter the [shot records](06-deadline/shots.csv) to panel match. Count decisions, then sum aborted and hit per arm. Use the [fixture rows](06-deadline/by-fixture.csv) to check the 41 extra B changes. The four affected fixtures are 2668105-0, 2668106-0 and both orders of 2668111. The [first differences](06-deadline/first.csv) and [next events](06-deadline/paths.csv) distinguish lost goals downstream from a rejected scoring shot. Neither scoring strike was directly filtered.

Each directory contains the study report, protocol and selected measurements. Historical recommendations reflect what was known at that point. The original local runners, raw simulation packets, model files and machine-specific logs are outside this evidence archive. This is a record for checking the findings, not a full training distribution.
