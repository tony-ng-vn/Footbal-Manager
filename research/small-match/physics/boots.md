# When two feet meet the ball

The rigid path let a boot pass through a ball that another foot blocked. In a centred squeeze, swapping the order of the same two approaching feet reversed the ball's velocity (±1.47 m/s). The new version resolves the forces together. The ball stays still in a balanced squeeze and can escape sideways when hit off-centre. A blocked foot can give way and recover.

## What changed in real play

On [the comparison fixed before validation](protocol.md), two low-priority CPU workers ran the same 128 openings, 2000–2127, for a minute each. The old and new paths used about 40 and 33 CPU seconds respectively. Wall time for the pair was 36 seconds. Both replay audits passed. This run includes diagnostics and is not a speed benchmark.

| Measurement over 128 minutes | [Before](https://github.com/tony-ng-vn/Footbal-Manager/commit/bc7beb2) | [With yielding and joint impact](https://github.com/tony-ng-vn/Footbal-Manager/commit/75f453e) |
|---|---:|---:|
| Games with a boot centre inside the ball | 26 | 0 |
| Instances at 120 Hz / visible samples at 20 Hz | 653 / 104 | 0 / 0 |
| Worst overlap | 205.7 mm | 2.0 mm |
| Longest overlap above 1 mm | 5.94 s | 0.69 s |
| Total depth integrated over time above 1 mm | 1.733 m·s | 0.043 m·s |
| Peak impulses per 100 ms, median / maximum | 13 / 39 | 13 / 46 |
| Games with more than 26 impulses in 100 ms | 2 | 21 |
| Highest ball / effective boot speed | 19.81 / 7.59 m/s | 19.35 / 7.56 m/s |
| Mean seconds in play | 49.21 | 49.28 |
| Direct open-play controls / attempted passes | 338 / 1,446 | 329 / 1,407 |
| Shots / goals | 618 / 118 | 628 / 116 |

**Tradeoff.** More small impulses are visible in crowded challenges. At 38.202 s in opening 2044, the peak of 46 consists of three feet at 20 distinct times, zero powered kicks and speeds below 3.88 m/s. Counting these as 46 football actions would be misleading. No physical impulses were removed from the replay to improve this number. Some visible jitter under sustained pressure remains possible.

**Same match.** In 42, the goal remains at 46.449 s and the score stays 1–0. At 57.562 s away #8 still touches the ball when home #9 kicks. The immediate exit speed falls from 16.78 to 12.97 m/s. The first changed frame is at 57.60 s. In 34 the first change at 11.48 s alters later decisions and the final score changes from 0–0 to 1–1. Compare outcomes only on the same revision.

## Evidence behind the choice

- On openings 1–64, eight games had deep overlaps. In short windows starting a quarter-second before their worst incidents, replaying the original commands with the selected solver removed all eight. The same commands can still produce different kicks if the ball moves out of reach or returns after a new wind-up. The live comparisons above let decisions change.
- An early attempt at independent rebound targets could add energy to a compressed ball. We rejected it. A common rebound after compression passed the same 50,000 two- and three-foot probes in both orders. Another 50,000 two- and three-foot sweeps (seed 9778153) showed no repeated powered kick, guard trip or order difference over 0.000001 m/s in ball speed. These are synthetic checks.
- A variant carrying all recoil into the next step produced 123 impulses in 100 ms. The chosen version uses transient recoil to resolve a return within the same step. Only deflection required to clear the ball persists. On selection starts 101–196 this eliminated all 97 severe samples, with a 13.2 mm worst overlap. The simpler yielding variant left one severe sample and a 106.5 mm worst overlap.
- In the original game away #8 ran more than 1.5 m beyond the line in 138 at 45.45 s. The new ball path avoids the incident. Investigate braking separately. This result does not establish a fix for running out of bounds.
- The foot is still a horizontal effective contact point. Its recovery, contact stiffness and rebound are provisional. The 29 cm displacement bound comes from two facing 64 cm bodies each reaching 40 cm toward a 21 cm contact radius. A 6 m/s run plus a 6 rad/s turn gives an 8.4 m/s deflection budget. Real gait and joint forces need separate measurements.

## Reproduce

Use separate checkouts at the linked revisions. Run the same commands in each. Each output row is one seeded minute. The tool counts boot–ball pairs at complete live 120 Hz steps and excludes whistle placements. In 3v3, the original match is independently replayable with `node simulation-engine/three.ts 42`.

```bash
source cloud/env.sh
mkdir -p artifacts/physics
nice -n 8 node research/small-match/physics/measure.ts 2000 128 > artifacts/physics/validation.jsonl
node --test tests/small-engine.test.ts
node tests/small-runtime.mjs 1 34 42 77 79 117 138 151 319 2041 2056 2065
```

The integrated check 6100–6163 remains reserved. These are 3v3 starts, separate from the frozen 2v1 experiments.
