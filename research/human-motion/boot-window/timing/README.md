# Can a player meet a rolling ball without giving up earlier strikes?

Keep the existing controller.
The short approach succeeded on the exact same starts as waiting in place for the same kick onset.
Both delayed one earlier viable validation strike.
The [original pilot](../README.md) remains separate and unpromoted.

## Frozen comparison

Use the same 120 Hz controller, independent ball, fitted right kick and first-touch quality checks as the original.
A rolling success also requires at least 0.5 m/s horizontal speed immediately before impact.
The speed comes from free motion through the fractional contact tick.
The decision required a rolling rescue on each split, no lost or delayed viable immediate strikes, clean controls and exact repeats.
Cloud used a single CPU with a budget of six 20-second Node runs including the type check.
Each attempt lasted 300 ticks.

Incoming starts are new lateral rolls in both directions.
With no contact, they would cross the nominal ball location at ticks 52, 66, 84 or 110 at 2.2 m/s initial speed for validation.
The frozen fresh cases used ticks 44, 60, 72, 92, 104 and 124 at 2.4 m/s initial speed.
The player sees initial state only.
The test harness uses the crossing labels to construct fixtures and never passes them to the planner.

An isolated clear-lane probe measured kick onset and displacement after 0, 4, 8, 12 and 16 strafe ticks.
The short policy keeps the immediate kick for predicted lateral error at most 16 cm.
Otherwise it takes the shortest tested strafe predicted to leave at most 9 cm error at its own contact time, defaulting to immediate if none qualifies.
Matched waits remove movement and request the kick at the measured onset for that arm.
They diagnose timing without changing the controller.

| Policy | Validation | Fresh | Rescues / losses vs immediate | Successful contact from start |
| --- | ---: | ---: | ---: | ---: |
| Immediate | 3/8 | 4/12 | 0 / 0 | 548-577 ms |
| Original 56 ticks | 2/8 | 4/12 | 6 / 7 | 1015-1016 ms |
| Short approach | 6/8 | 10/12 | 9 / 0 | 548-932 ms |
| Wait for original onset | 2/8 | 2/12 | 4 / 7 | 1015-1023 ms |
| Wait for short onset | 6/8 | 10/12 | 9 / 0 | 548-940 ms |

The negative-velocity validation crossing at tick 84 was already playable at 577 ms.
Short preparation delayed the strike to 766 ms and its matched wait to 769 ms.
All four fresh immediate successes retained their timing with the short policy.
The fixed approach beat its matched wait twice on fresh starts but lost every immediate success.
Successful short strikes met balls moving at 1.28-1.80 m/s.
The four slow probes produced 0.33 m/s or settled strikes and scored zero rolling successes.

Across both splits the immediate policy had six misses and seven late, weak, wide touches.
The short approach missed four times and the fixed approach missed 14 times.
All contacts were right-footed with left support planted at the contact step.
Support released zero times for immediate or stationary waits, twice for short and 18 times for fixed.
Peak planted endpoint drift was 0.152 mm for short and 0.279 mm for fixed.
Latest readiness was tick 145 immediate, 191 short and 201 fixed.
Two unreachable balls and two hidden changes of lateral velocity at tick 54 missed in every arm.
The hidden changes preserved the clean plans.

## Why the kick starts late

The [controller](../../../../src/body/controller.ts) queues a kick until speed is below 0.03 m/s and Idle weight exceeds 0.975.
For 16 strafe ticks, braking met the speed condition at tick 32 but kick onset was tick 46.
The extra 14 ticks cost about 117 ms.
This puts the opening of the nominal strike window at tick 103.782 instead of 57.782.
The constraint is real in both directions.
The probe cannot establish it as the sole cause of missed opportunities.
No gate was bypassed and no animation or physics changed.
The evidence applies to one fitted swing with exact observations and dry ground.

## Replay and audit

Run from the repository root in Cloud with Node v24.22.3 and TypeScript 5.9.3 on f56db29e41e7d2e93ba1e8ee148b4a4e4e6d5989.

```bash
source cloud/env.sh
lab=research/human-motion/boot-window/timing
timeout 20 taskset -c 0 node "$lab/timing.ts" | cmp - "$lab/metrics.json"
timeout 20 taskset -c 0 node "$lab/timing.ts" --rows
timeout 20 taskset -c 0 node node_modules/typescript/bin/tsc --noEmit --strict --skipLibCheck --target es2022 --module nodenext --allowImportingTsExtensions "$lab/timing.ts"
```

The summary uses the table arm order.
Gate rows give strafe ticks, speed and idle weight at request, speed-ready tick, actual onset, queued duration, nominal window opening and absolute lateral displacement in metres.
Totals give quality strikes, rolling successes, rescues, losses, delayed retained strikes, misses, support releases, maximum drift in mm, latest readiness tick, wrong side, early, late, weak, wide and unsupported touches.
Each times string follows source order with positive velocity first for each crossing.
Divide the two integers in each field by 100 for common-start tick and incoming m/s.
A leading exclamation mark means a real contact failed quality and a dash means a true miss.

Cloud reported a passing strict type check, exact repeats of all 28 paired records and successful swept endpoint and free-motion checks.
One missing field in the initial CLI transcript was recovered by reading the saved fresh rows from the same Cloud thread.
Local verification matched both Cloud hashes and independently recomputed success, rescue, loss, delay and miss counts from the returned rows without running the simulation.

```text
7ea09ba2d460a07a394ea7ecbfefe277cd5e4a0a0ffa95ba8d249e5cd7a06764  timing.ts
b77a094204776729226287b257221668adac69ffe31325147b60952b740f897c  metrics.json
```
