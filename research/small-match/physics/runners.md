# Players and goalposts

Watch 888 just after the goal at 28.016 s. Previously home #7 kept moving through the upright. The runner now meets it at 28.042 s and slides along it while returning for kickoff. Both games finish 1–0. In 941, away #8 meets a post at 19.667 s. The two versions first show different player positions at 19.70 s and finish 0–0 and 2–0. The complete 1–1 replay in 42 is unchanged.

The upright already deflects the ball. The movement solver now uses the same shape to remove only excess closing velocity, including when other runners are pushing. The reaching foot checks the leg and the path from the previous boot against the actual rectangle. It can fold under the hip under pressure against a rigid post. Nothing blocks the goal mouth. No controller, restart rule or viewer contract changed.

## Evidence

Compare [the earlier game with the observer](https://github.com/tony-ng-vn/Footbal-Manager/commit/3ba9a4c) and [the constraint](https://github.com/tony-ng-vn/Footbal-Manager/commit/29c1689) under the [predefined checks](protocol.md). Two low-priority workers ran paired one-minute openings. Counts below are samples, so a single obstruction can account for many.

| Measure | Development 800–991 | Independent 2800–3055 |
|---|---:|---:|
| Body inside post at 120 Hz | 699 → 0 | 1,351 → 0 |
| Boot inside post at 20 Hz | 18 → 0 | 27 → 0 |
| Entire replay identical | 176 of 192 | 227 of 256 |
| Direct open-play controls / passes | 492/2,143 → 484/2,151 | 687/2,809 → 689/2,818 |
| Goals | 196 → 198 | 241 → 244 |
| Longest restart | 6.55 s both | 6.75 s both |
| Audit errors | 0 both | 0 both |

Of 29 changed independent matches, 27 had a body overlap before the fix. In 2830 and 2974 only the boot entered the post. Both sets of player events stayed identical. The runners stayed within 6 m/s and at least 64 cm apart to within a micrometre. The largest excursion beyond a line stayed at 1.22 m. Goal and pass totals describe the runs and were never selection targets.

The two independent audit jobs took 48 and 52 seconds elapsed (55 and 59 CPU seconds including fingerprinting). Separately alternating the two simulations on one worker for 800–847 after four warm-ups each yielded mean CPU times of 211.5 and 212.9 ms per minute of play. This single shared-cloud measurement is approximate.

## Failure cases and limits

- Constraining just the body increased development boot intersections from 18 to 35. Testing just the boot sweep still left six. A hip-to-toe constraint also needs to check the actual corner. An infinite face would block clear paths in 981 and 990. Their boots now agree with the body-only version. Only folding against a nearby post avoids the unrelated open-play changes of a global reach increase.
- In 4,500 one-to-six-runner pressure cases, the worst residual post overlap was under a nanometre. In 2,000 artificial approaches including turns and trapped balls, no sampled boot path crossed a post or gained speed from projection, and no swing fired twice. The artificial approaches still had eight samples of foot and **ball** compression over 2 cm, worst 2.38 cm. One return ended within 90 cm of a post in both versions. That runner was already moving away at 3.60 m/s. Collision response does not plan a route around an obstacle.
- The moving body is still a disc and the foot an effective contact point with a radius. The net has no collision surface. The visual rig has its own proportions.

Run on each revision from the repository root. The observer is separate from gameplay.

```bash
source cloud/env.sh
mkdir -p artifacts/physics
nice -n 8 node research/small-match/physics/clearance.ts 2800 256 > "artifacts/physics/clearance-$(git rev-parse --short HEAD).jsonl"
node --test tests/small-movement.test.ts tests/small-frame.test.ts tests/small-engine.test.ts
node tests/small-runtime.mjs 42 888 941 981 990 2830 2842 2901 2937 2971 2974
```
