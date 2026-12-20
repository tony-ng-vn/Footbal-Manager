# Ground travel and recovering the kicking foot

A rolling ball was travelling too far under our own resistance settings. At 8 m/s on dry turf, starting in pure roll, it went **25.501 m**. The equation predicts **24.934 m**. The new solver gives **24.934 m**. These are numerical checks against the model. We still need measured football trajectories to calibrate the surface.

## Ground motion

The old step subtracted grip used to balance drag from time available for rolling. Static friction can act while the ball continues to roll. The 3v3 step now estimates drag at mid-slide, caps the opposing impulse by available grip, then integrates rolling resistance until the end of the interval or the instant of rest. For a thin shell with inertia factor 2/3, pure rolling obeys `dv/dt = -a - b v²`, where `a` is surface deceleration and `b` is the air-drag constant divided by 1 + 2/3. Its stopping distance is `log(1 + b v²/a) / (2b)`.

- In the initial isolated comparison, the typical 9 m/s boot strike travelled about 34 cm too far at rest. At 5 m the arrival time changed only 0.063 ms. On 108 additional straight trajectories the largest dry error after two seconds fell from 723 mm to 0.077 mm. Splitting a step 37/63 changed stopping distance by up to 1.71 mm across the three surfaces. No finite-state or energy failures appeared in 600,000 sampled ground steps per implementation. Off-axis motion remains approximate.
- Flight and any remaining time in the landing step use the original solver. Surface settings match the 2v1 version at this revision. Its archived source and experiment fingerprints are untouched.
- In seed 42, the opening kick still leaves at 3.191690 s and 8.7275 m/s. The first receiver meets it 0.067 ms later. Eventually other contacts and decisions change. The score moves from 1–0 to 1–1. There is no score target.

## Match transfer

Compare [3b386ee](https://github.com/tony-ng-vn/Footbal-Manager/commit/3b386ee) with the ground change at [5cf132e](https://github.com/tony-ng-vn/Footbal-Manager/commit/5cf132e). In development on 201–248 and validation on 2400–2527, both audits passed. Two low-priority CPU workers took 36 seconds elapsed for validation, about 35 and 42 CPU seconds. Of 753,915 live substeps on the new solver, 444,053 were rolling, 243,389 sliding and 30,825 airborne. Direct controls were 347/1,401 before and 344/1,417 after. Goals were 122 and 134. These are observations, not evidence that either team became more skilful.

## Two warnings isolated from turf

We saved pre-decision states from the new match and continued each with both ground models. Both reproduced the faults. The [follow-up](https://github.com/tony-ng-vn/Footbal-Manager/commit/ede1bed) changes each cause separately.

| Incoming state | Observation | Response |
|---|---|---|
| 2460 at tick 1135 | Away #9 kicked at 56.83886 s and 56.86667 s. The swing momentarily reached zero while the command stayed powered. | Require both a released request and a resting foot to rearm. Only the first kick remains. The existing engine check also verifies a legitimate later swing. |
| 2522 at tick 812 | Away #7 walked through the kick-in spot. At release the boot was 12 cm from the ball centre. | Apply the same yielding foot while the ball is stationary. Release stays at 41.02410 s, with the boot 20.8 cm away. |

Four conditions on 700–763 isolated release, dead-ball contact and their combination. The full correction leaves all events of the new seed 42 intact. A boot position first differs at 1.55 s while preparing the kickoff.

On **2600–2727** the combined correction reduced other players' deep boot overlaps at dead-ball observation ticks from 95 to 5. Two remaining samples occur on placement and three while running across a stationary ball. No live boot centre entered the ball in either version. The worst overlap at release fell from 53.1 to 0.41 mm. Neither group contained a repeated strike within 100 ms, so the evidence for rearming comes from the controlled case. Longest restart was 6.55 s in both. Direct controls were 289/1,397 and 281/1,379. Both audits passed. Two low-priority workers, 27.4 seconds elapsed, about 32 and 27 CPU seconds. All 25 continuations from five games (42, 34, 707, 2460, 2522) matched every later frame and event.

Reproduce from the repository root on the indicated revisions. For the added dead-ball columns use the same `measure.ts` from ede1bed on both. The [protocol](protocol.md) lists the used and reserved openings.

```bash
source cloud/env.sh
node --test tests/turf.test.ts tests/small-engine.test.ts
nice -n 8 node research/small-match/physics/measure.ts 2400 128
nice -n 8 node research/small-match/physics/measure.ts 2600 128
node tests/small-runtime.mjs 1 34 42 77 79 138 707 2460 2522 2600 2662 2727
```
