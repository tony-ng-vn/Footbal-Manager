# Could the player stay planted?

At [42/95](trace.md) the match keeps the same support flag for 342 ms. The hip travels at least 0.938 m between the first and last flagged samples under a simple rig estimate. A fixed ankle would require the hip to drop to 0.776 m or lower. **Foot roll changes the answer.** Body Lab's ankle can lift and move even when the support point stays fixed. A generous allowance for that motion no longer excludes this stance. Neither a stable stance nor a particular kicking side can be inferred from the match flag.

## What the two motors actually do

Use [a132fca](https://github.com/tony-ng-vn/Footbal-Manager/tree/a132fca) for both motors. Give both a clear straight route at the same measured speed. Measure eight seconds after two seconds of warm-up. Compare distance travelled by the body between first and last samples of complete support intervals at 120 Hz. Body Lab preserves the same anchor on a particular foot. The match uses a signed gait phase to allow changes of speed and preparation of a strike. It has no ankle anchor.

| Pace | Body Lab median, count | Match median, count | Peak Body Lab ankle travel within one anchor |
|---|---:|---:|---:|
| 1.35 m/s | 0.866 m, 14 | 0.720 m, 13 | 144 mm |
| 2.8 m/s | 0.747 m, 19 | 0.980 m, 21 | 144 mm |
| 4 m/s | 0.600 m, 24 | 1.133 m, 24 | 57 mm |
| 6 m/s | 0.700 m, 29 | 1.300 m, 27 | 119 mm |

Ankle travel here means horizontal displacement. It does not measure slipping at the sole. The match grants a long interval of steering and preparation at high speeds. Reducing it could also impair braking or interrupt a wind-up. Neither controller measures forces through the planted foot.

**Same ball location, different task.** Freeze the ball at its location relative to the moving runner at 42/95. That is 0.60994 m ahead and 0.00474 m left. In Body Lab only, start the existing stationary kick from rest. This removes approach momentum and incoming ball speed. The lab sweeps two 55 mm spheres per shoe against the physical 110 mm ball. No mesh or viewer is involved.

| Initial forward, left (m) | First physical result | Forefoot forward velocity | Ball exit | Peak bottom clearance |
|---|---|---:|---:|---:|
| 0.60994, +0.00474 | Miss, 9.15 mm nearest during recovery | — | — | 0 |
| 0.60994, −0.250 | Contact at 0.56871 s | 5.820 m/s | 8.640 m/s | 179 mm |
| 0.460, −0.250 | Contact at 0.54818 s | 8.412 m/s | 11.157 m/s | 328 mm |
| 0.460, +0.250 | Miss, 169 mm | — | — | 0 |
| 1.500, −0.250 | Miss, 608 mm | — | — | 0 |

Both contacts used the lab clip's right forefoot with the opposite anchor present. Its upward speed in the second row was 2.508 m/s. It could travel quickly enough in the forward direction at that depth on the offset attempt. It did not reach the original lane or deliver a ground pass. The match needed about 4.96 m/s of additional normal speed relative to the travelling disc. The different support, lateral position and height prevent direct substitution.

## Check ordinary movement and strikes separately

For leg length L, minimum hip height H and maximum ankle height Z, horizontal reach is at most √(L² − (H − Z)²) when H exceeds Z. Double it for two endpoints and add any horizontal travel of the ankle. Compare the shorter endpoint distance from two possible hip offsets (±0.10 m) using the runner's orientation. This deliberately allows the better side for every interval. Turns, knee limits, hip motion relative to the root and load are unmeasured. A short distance cannot prove the intermediate poses work.

Use the reference leg length 0.83125 m and 0.82065 m minimum hip height from the fitted kick. The 90 mm resting ankle gives about 0.793 m of span. As a sensitivity check allow 0.760 m hips. Finally combine the **largest** ankle height and horizontal motion observed across all nine Body Lab paces, 180.7 and 144.3 mm, even though they came from different intervals. This generous span is 1.20535 m at the original hip height. All three checks are estimates.

| Evidence | Complete intervals | Too long, fixed ankle | Fixed, lower hip | With ankle travel | Longest minimum chord |
|---|---:|---:|---:|---:|---:|
| 42, 1002, 1003 at 120 Hz | 2,269 | 1,454 | 858 | 213 | 1.363 m |
| Recorded 11v11 minute at 20 Hz | 2,856 | 1,656 | 435 | 12 | 1.330 m |

Excluded 36 and 44 intervals cut by the recording edges. At 120 Hz, the fixed test excluded 603 of 604 intervals reaching 4 m/s but only four of 75 powered contacts. None of the 75 fell outside the generous bound. The longest interval by distance was Home 7 in 1002, 25.992–26.225 s. On the archived minute, Away 7 at 45.40–45.65 s had the longest sampled distance. The archive can miss an intervening change of support. Its counts are descriptive. Do not infer 120 Hz strike support from those frames.

## Reproduce

One low-priority CPU worker, no training. Keep [the supplied opening](eleven.md) as data only. JSON outputs are under `artifacts/contact`. The headless full minutes are checked against the ordinary simulator.

```bash
source cloud/env.sh
nice -n 16 node research/contact/trace.mjs 42 95
nice -n 16 node research/contact/lab.mjs artifacts/contact/trace-42-95.json
git fetch --no-tags origin evidence/eleven-minute
git show 95fe0836eb9194ff941a1879139892b937703212:minute.json.gz >artifacts/contact/opening.json.gz
nice -n 16 node research/contact/support.mjs 42 1002 1003 artifacts/contact/opening.json.gz
```

## Next controlled comparison

The rejected [bounded stroke](stroke.md) brakes before reaching its 0.54 m forward limit. For the same horizontal shoe and contact height as the trace, the straight-leg upper bound for a centre-line strike is 0.59377 m to the disc centre. Test 0.59 m as a **mechanical stress case**. Keep the launch calculation, root, timing inputs, collision law and velocity limits unchanged. No grip, stance or rendering change in this comparison. Require consistent contact velocity, no new misses on formerly reached requests, no added reach violations, preserved cancellations and misses, no worse maximum departure error, better power and preserved moving blocks before considering transfer. Keep 1005 unexamined until a candidate earns it. Study the duration of support separately.
