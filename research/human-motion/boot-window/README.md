# Can a short sidestep rescue a strike?

Keep this as a Body Lab experiment.
The approach rescued two of 14 held-out strikes and lost none, but every successful immediate strike came earlier.
Four of seven rolling starts had already stopped by the approach contact step.
The other three had slowed below 0.05 m/s.
This does not establish interception of a fast ball, transfer to a physical human controller or a match improvement.

## Frozen Cloud comparison

The sole change was the controller input policy.
The user suggested the idea of annotating a contact and adjusting movement to a loose ball.
This independent test uses the fitted CMU 10_01 right kick from [capture.ts](../../../assets/footballer/capture.ts) and the existing [120 Hz controller](../../../src/body/controller.ts).
A nominal stationary kick gave first contact at tick 65.782.
The approach forecasts the opening ball state to tick 122 on known dry turf.
It strafes laterally for at most 16 ticks at a requested 2 m/s, brakes under the existing motor and requests the kick at tick 56.
The baseline requests it at tick zero.
The forecast has no access to the group, outcomes or future deflection.

The first real touch must be right-footed within eight swing ticks of nominal, add at least 3 m/s forward versus free motion and leave forward speed at least as large as absolute lateral speed.
The decision rule required more rescues than losses on both held-out groups, no control successes and exact repeatability.
The budget was one CPU, up to three 20-second Node runs and 300 ticks per attempt.
Four development pairs preceded the frozen validation and fresh starts.
The wait column is a separate local diagnostic added after the Cloud result.
It requests the kick at the same tick as the approach with no sidestep.

| Starts | Immediate | Approach | Wait only |
| --- | ---: | ---: | ---: |
| Development | 3/4 | 4/4 | 3/4 |
| Validation | 5/6 | 6/6 | 3/6 |
| Fresh | 7/8 | 8/8 | 5/8 |
| Unreachable, 1 m lateral offset | 0/2 | 0/2 | 0/2 |
| Hidden deflection at tick 54 | 0/2 | 0/2 | 0/2 |

The validation rescue started at -0.62 m lateral offset with +1 m/s roll.
The fresh rescue started at -0.18 m at rest.
Both were genuine immediate misses and right toe strikes after repositioning.
Forward velocity went from zero to 10.88 and 10.79 m/s respectively across those steps.
All 14 approach strikes were right toe contacts with left support planted.
A separate swept endpoint check matched first touch time and side within 1e-8 ticks.
Every untouched step before first contact matched free motion exactly.
Both surprise starts retained the same plans as their clean twins and missed after an external lateral velocity change of +/-5 m/s.
Neither policy touched any control ball.

Across the 14 held-out pairs, waiting alone lost four successes and gained none versus immediate.
It yielded four true misses and two weak touches.
On the seven moving starts the counts were 6 immediate, 2 waiting and 7 repositioned.
From a common start, actual contacts occurred at 548-584 ms immediate, 1015-1047 ms waiting and 1015-1020 ms repositioned.
Across the 12 shared successes, repositioning added a median 461 ms to contact.
A hypothetical one-second deadline would lose all 12 earlier opportunities.
There was no such deadline in the original score.
Readiness returned at tick 145 versus 201 for both delayed arms, an extra 467 ms with unchanged recovery duration from kick onset.
Left support broke 12 times during approach trials versus zero immediate or waiting.
Peak horizontal toe or heel drift during uninterrupted left plants was 0.2 mm rounded.
These are geometric plant flags, not force measurements.

## Reproduce

Use the repository root with Node 24 or newer.
In Cloud, first run `source cloud/env.sh` in Bash.

```sh
lab=research/human-motion/boot-window
node "$lab/pilot.ts" | cmp - "$lab/metrics.json"
node "$lab/pilot.ts" --rows
node "$lab/pilot.ts" --timing
```

The summary stores rescues, losses, baseline and approach in that order.
The columns field names each arm metric.
The rows option appends per-pair sweeps and ball states before the step, without contact and after contact.
The timing option appends all three arms including the equal-delay diagnostic.
Inputs are lateral offset in metres, lateral speed in m/s and optional hidden velocity change in m/s.
Control and development starts remain separate from the 14 held-out pairs.

Cloud used Node v24.22.3 on f56db29e41e7d2e93ba1e8ee148b4a4e4e6d5989.
The CLI transfer matched all seven source hashes and both returned file hashes.
Local Node v26.15.0 reproduced the summary byte for byte.
After adding the optional wait diagnostic, all 44 original local arm records and the summary were byte-identical to the unmodified replay.
Every arm including wait was repeated with exact equality.
These small deterministic fixtures share one clip and ideal opening observations.
The rule passed for further investigation only.

```text
b87edbaad1e4c44dde540a185e4a224772dd29e6dd478dee3172c309a8f5338c  original Cloud pilot.ts
de6e7636e2146806aa81e3b3d1dd0648ab0e12cd2414793f82357ec6e549c2d1  pilot.ts with local timing diagnostic
9d0d5b094f7c68d643c06b1337e357b26a2e993aa091c37834381539df7a993a  metrics.json
487f0f8edeac780e084d9cbee33186f9f301765539ddfce1937a8079e57e6a08  public/motion/actions.bin
2a16980101916fba41e48477877d93a2afebd815169cd4913f6b059c383d3ce8  src/body/controller.ts
4753d0acdce11d9623de0f4ed8e483c239c50f4b088c5331c66d34d3f5f39d39  src/body/movement.ts
162d3105596b74791b4e88edec321b4a8f25182727a85d1154d6a68b85d5d5f4  src/physics/types.ts
f91727c4c7b7fd56696004c7c20aaced168a19bb42004a29ef72cad9c0bdcc1f  src/physics/motion.ts
db6e6eaf6384ad303bca99299186a66bbcf063da2aa55b068b2a69b479da1771  src/physics/strike.ts
52259397fc366034db68d1247a76d9dc41d5e59288b6329c0679d34971fd3c8a  src/small-match/angles.ts
```
