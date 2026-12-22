# Earliest predicted rolling strike

Keep this in Body Lab research.
Timing alone added four clean strikes to six immediate successes.
Movement added three more on balls the stationary player never touched.
Both policies delayed a playable fresh diagonal strike by about 37 ms, failing the rule for preserving earlier opportunities.

## How the player chooses

The [earlier wait comparison](../timing/README.md) borrowed another policy's measured kick onset.
Here the player makes one decision from the opening ball position and velocity in the pitch plane.
It assumes pure rolling on dry turf and forecasts 175 samples using the existing free ball motion.
It receives no crossing time, spin measurement, fixture label, future deflection or trial result.

The reusable reach samples come from the unmodified [Body Lab controller](../../../../src/body/controller.ts) with the ball placed out of reach.
The library covers standing and strafing in each direction for 12, 16 or 20 ticks at a requested 2 m/s.
Each sample records the front surface of a low right toe or heel moving forward faster than 3 m/s during the fitted CMU 10_01 strike window.
The predictor considers request ticks from each motion's earliest measured kick onset through tick 96.
It picks the earliest forecast rolling point within 9 cm laterally and 4 cm longitudinally of a sample, preferring standing on ties.
No candidate means an immediate attempt.
Timing alone uses only the standing samples.
The planner never calls the impact solver to choose an action.

The first contact must be right-footed, within eight ticks of swing tick 65.782, with incoming horizontal speed at least 0.5 m/s immediately before impact.
It must add at least 3 m/s forward versus free motion and leave forward speed at least as large as absolute lateral speed.
The decision required timing gains and additional verified off-lane strikes on both splits, no lost or delayed viable immediate strikes, no lost timing successes, clean controls and exact repeats.
The Cloud run used one CPU with a budget of eight 20-second commands and 300 ticks per trial.
The policy and fixtures were frozen before the fresh run.

## Paired evidence

| Policy | Validation | Fresh | Gains / losses vs immediate | True misses | Poor contacts |
| --- | ---: | ---: | ---: | ---: | ---: |
| Immediate | 2/8 | 4/12 | 0 / 0 | 7 | 7 |
| Timing alone | 4/8 | 6/12 | 4 / 0 | 6 | 4 |
| Timing with movement | 5/8 | 8/12 | 7 / 0 | 0 | 7 |

The fifth fresh start crossed the nominal lane at tick 79 with opening velocity (+1.90, +0.38) m/s.
Immediate contact at tick 66.50 became tick 70.89 for both policies, about 554 versus 591 ms from the same start.
Incoming speed fell from 1.35 to 1.31 m/s.
Five other viable immediate strikes retained their times at the recorded precision.

For each of six offset paths, the audit separately requested a stationary kick at every integer tick from 0 to 155, allowing recovery by tick 300.
The three paths offset by -0.30 m produced zero touches in 468 stationary trials.
Movement achieved clean strikes on all three with incoming speeds of 0.59, 0.56 and 0.67 m/s.
At +0.32 m the stationary boot made 131, 135 and 121 incidental first touches outside the intended window.
Movement made three poor contacts there.
The offsets differ in magnitude, so this does not isolate a side preference.

Two unreachable balls and two surprise deflections at tick 54 missed in all arms.
The surprise plans matched their clean twins.
The controls test already selected plans under a large change, without replanning.
Across all 24 starts no first touch was wrong-footed, early or unsupported.
Movement produced six left support releases and at most 0.496 mm horizontal toe or heel drift during continuous plants.
Both stationary arms recorded zero releases and drift.
Maximum readiness was tick 145 immediate, 179 timing and 200 with movement, adding up to 283 and 458 ms respectively.
Plant flags are geometric and cannot validate balance or physical human transfer.

## Replay and inspect

Use the repository root at f56db29e41e7d2e93ba1e8ee148b4a4e4e6d5989 with Node v24.22.3 and TypeScript 5.9.3 in Cloud.

```bash
source cloud/env.sh
lab=research/human-motion/boot-window/earliest
timeout 20 taskset -c 0 node "$lab/earliest.ts" --validation
timeout 20 taskset -c 0 node "$lab/earliest.ts" | cmp - "$lab/metrics.json"
timeout 20 taskset -c 0 node "$lab/earliest.ts" --rows
timeout 20 taskset -c 0 node node_modules/typescript/bin/tsc --noEmit --strict --skipLibCheck --target es2022 --module nodenext --allowImportingTsExtensions "$lab/earliest.ts"
```

The [metrics](metrics.json) follow the fixture order in [earliest.ts](earliest.ts) and the policy order in the table.
Validation pairs cross at ticks 63, 93, 87 diagonal and 116 offset.
Fresh pairs cross at 68, 101, 79 diagonal, 109 diagonal, 112 offset and 126 offset.
Positive X velocity comes first for crossings, and the negative offset comes first for longitudinal rolls.
Divide both numbers in each field by 100 for contact tick from the common start and incoming speed in m/s.
A dash means no touch, an exclamation mark marks poor contact and an s marks a slow strike.
The checks arrays count stationary touches, right touches and in-window right touches.
Cost arrays give releases, peak drift in mm, latest readiness tick and counts of wrong, early, late, weak, wide and unsupported contacts.
The rows flag adds plans, actual start times, first contacts and ball states.

Cloud reported strict type checking, exact repeats of all 24 paired records and passing swept geometry, fractional position and untouched free-motion assertions.
The full run including repeats, 936 stationary diagnostics and detailed output took 1.911 s wall time and 1.821 s user CPU.
Policy-only runtime was not measured.
Local review verified both hashes and recounted gains, losses, delays, misses and controls from the returned rows without running the simulation.
These are deterministic cases with exact observations, one fitted swing and no opponent.
No gameplay change is justified.

```text
4e6a34fc72fbe825aaee3d84f3333d3a080d3135af61358bac458f1d855a4fb5  earliest.ts
0245864ab46df37eb8255c8ac1d60bbf3e8e7f463b1581b4ae84edf1d0b8a609  metrics.json
```
