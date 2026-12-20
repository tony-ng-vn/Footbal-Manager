# Can the receiver adjust to a slower turn?

**Yes, usually. Keep the slower turn in research.** Eight of nine lost passes came back when the receiver alone could react. The exact outgoing pass stayed the same in each pair. But on rolling balls, the foot pushed the ball many more times and one clean reception disappeared.

## What changed

An effective boot 40 cm in front of a runner can change speed by nearly 4.8 m/s in one 8.33 ms step if the body switches from +6 to −6 rad/s. The [existing turn experiment](turning.mjs) caps the change in turn rate at 1 rad/s per step. It takes one decision interval to reach full rate from rest. This setting has no human calibration.

The paired comparison changes **only** this turn response. Both start from the [moving stroke](runup.md#a-second-request-during-recovery), which uses the actual swept velocity for contact. The unchanged game is a separate reference. These are seed 2 drills with up to three active players on a regulation pitch. Other players remain clear but can influence decisions. No autonomous match, learning, rig or video is involved.

## What the team did

[80ae915f609a6de6c58993fd8e5a1a7ef9986944](https://github.com/tony-ng-vn/Footbal-Manager/tree/80ae915f609a6de6c58993fd8e5a1a7ef9986944), one direction, 22 runners. Use the [existing definitions](receiving.md#what-changed). An arrival needs a pass as the first player contact and the designated teammate next, or the receiver first on a rolling ball. Count clean control before another touch. Count extra touches for half a second after arrival, even after control, up to the first stoppage. The last column is the largest step-to-step change in that receiver's sweep velocity over the same window. It excludes changes within a step.

| Opening | Motor | Passes | Arrivals | Control | Clean | Extra touches | Peak change (m/s) |
|---|---|---:|---:|---:|---:|---:|---:|
| 79 approaches | Unchanged | 27 | 26 | 26 | 26 | 12 | 2.474 |
| | Moving stroke | 30 | 30 | 24 | 21 | 14 | 3.472 |
| | Stroke + slower turn | 30 | 30 | 27 | 23 | 16 | 0.643 |
| 36 rolling | Unchanged | — | 32 | 20 | 15 | 22 | 2.475 |
| | Moving stroke | — | 32 | 20 | 15 | 22 | 2.488 |
| | Stroke + slower turn | — | 32 | 20 | 14 | 46 | 1.346 |

The two trial motors reached the **same** 30 passes and 32 rolling balls. Every one had a lower peak velocity change with the slower turn. Rolling 20 went from one extra touch before control to twelve. Rolling 7 lost clean control. Across rolling arrivals, extra touches before control, interruption or the end of the window increased from 15 to 33. The three-player test alone would have been misleading. Across the 79 starts its extra touches fell from 32 to 18.

### Separate movement from decisions

`--react` records the moving stroke's original 22-player requests, verifies an exact replay, then changes the turn response. Reuse every request or let any combination of passer, marker and receiver decide from their own observations. Held requests come from the original clock even if the ball has moved. This tests sensitivity to stale commands. It does not measure a player's skill.

| Who can adapt? | Powered first hits reaching the teammate | Arrivals under a pass request | Control on those passes |
|---|---:|---:|---:|
| Original motor for this comparison | 33 | 30 | 24 |
| Nobody | 23 | 21 | 12 |
| Passer only | 22 | 20 | 12 |
| Marker only | 23 | 21 | 12 |
| Receiver only | 33 | 29 | 25 |
| Passer and receiver | 33 | 30 | 27 |
| Everyone | 33 | 30 | 27 |

- **Initial 7.** Same release at 0.301494 s, 10.142 m/s. With old requests the receiver missed by 279 mm at the nearest sampled endpoint. Releasing only the receiver yielded contact at 1.780527 s and control at 1.983333 s.
- **Challenge 20.** At tick 29 the stored request changed to hold. The leg still struck at 1.459391 s while slowing down. A reacting receiver touched that ball at 2.915273 s. With both teammates reacting it was a pass at 1.457572 s, received at 2.617541 s. This explains why `reached` includes deliveries with a different command at impact. It also includes some carries. The action itself is recorded separately.
- **Varied 15.** With live decisions, both trials reached the receiver. The slower turn lost control. Letting the passer alone react also spoiled a different arrival in challenge 1.

The decision code matters too. On `b1fd455`, the passer alone restored challenge 20. On `0622883` and `80ae915`, after the leading shoulder change, both teammates needed to adjust for a recorded pass arrival.

## Physical checks

For the same 115 starts with 22 runners, count every published player impulse up to the first stop. A positive gap is separation, negative is overlap, using the 110 mm ball and 100 mm effective disc. Tiny negative gaps include roundoff. The last column counts gaps below −0.01 mm. Simultaneous contacts retain their recorded order.

| Motor | Impulses | Response differs from travel | Largest difference (m/s) | Gap range (mm) | Negative | Below −0.01 mm |
|---|---:|---:|---:|---:|---:|---:|
| Unchanged | 457 | 255 | 10.874 | −2.000 to +0.048 | 174 | 78 |
| Moving stroke | 441 | 0 | 0 | −2.000 to +1.726 | 177 | 80 |
| Stroke + slower turn | 550 | 0 | 0 | −2.000 to +0.864 | 245 | 145 |

Using the same velocity for motion and response removes the mismatch by construction. It does not prove that the motion is feasible, that the ball arrives at the intended time or that a shoe reaches the ball. No striking side is available.

**New approach.** Fix the running target. After 0.4 s request a ±14° turn on a diagonal run. Vary run speed, heading and start of preparation. On all 24 central approaches every motor made passive first contact. Even the best normal alignment in the slower trial was 35.58° from forward, outside the 0.6 rad (34.38°) gate. The 9.75 m/s request alone cannot guarantee a powered pass. The unchanged motor accumulated up to 104 impulses in one run. Each trial made only one in each central run. On ±33 cm offsets the unchanged motor missed 48 of 48, the moving stroke missed 24, the slower turn missed 32. Its closest missed endpoint was just +0.724 mm clear. All 24 distant offsets missed in every condition. With the earlier ±6° and straight controls both trials still made all 36 and 54 central strikes respectively.

## Repeat

Node 24, one low-priority CPU, no new match seeds. Use a CPU available on your machine if pinning. Export the exact revision and copy these probes without changing branches. The five reception panels took 46.4, 48.0 and 98.0 CPU seconds respectively for the three modes including repetitions, command checks and trace output.

```bash
source cloud/env.sh
rev=80ae915f609a6de6c58993fd8e5a1a7ef9986944
mkdir -p artifacts/contact
d=$(mktemp -d "$PWD/artifacts/contact/turn-XXXXXX")
git archive "$rev" src package.json | tar x -C "$d"
mkdir -p "$d/research"
cp -R research/contact "$d/research/"
(
  set -e
  cd "$d"
  for panel in initial varied challenge moving rolling; do
    nice -n 16 node --single-threaded research/contact/receipt.mjs "$panel" control --save
    nice -n 16 node --single-threaded research/contact/receipt.mjs "$panel" run-rearm --save
    nice -n 16 node --single-threaded research/contact/receipt.mjs "$panel" run-body --react --save
  done
  for m in original run-rearm run-body; do
    nice -n 16 node --single-threaded research/contact/approaches.mjs "$m" cut
  done
  for m in original run-rearm run-body run-body run-rearm original; do
    nice -n 16 node --single-threaded research/contact/cost.mjs "$m" --regulation
  done
)
```

Open `$d/artifacts/contact/receiving/initial/run-body.json` and find `sign=1, j=7`. Compare `react.held.release` with `react.receiver.release`, then `at` and `controlTime`. The hash covers the entire first impulse record including incoming and outgoing velocity. `--save` writes the ordinary 3 and 22 player streams. Only summaries of the extra combinations are kept. Reversing the three-player array, replaying its commands with 22 and checking the uninstrumented frames and events are part of the probe. The cut panel checks 2, 22 and reversed 22. All 96 mid-turn continuations matched when the leg and stroke maps were restored alongside physical state. A pose alone lacks that information.

All three cut summaries and all five `run-body --react` summaries were byte-identical in clean exports of the pinned version and [19a95b9](https://github.com/tony-ng-vn/Footbal-Manager/tree/19a95b952b7aeb29822e75104fb48a34111c80bd), omitting `--save`. In an early check I reused a mutated start. That produced an invalid second run with already advanced runners. The probe now clones the start before either playback.

**Cost.** Median CPU ms per simulated second on one cloud core for 22 runners, fixed commands, including movement, contact and frame recording. Two passes in reverse order, 40 batches per cell. The unchanged motor, stroke and slower turn took 2.37 / 3.03 / 2.84 ms for a pass, 5.80 / 5.44 / 6.14 under pressure and 2.15 / 2.38 / 3.04 at high power. Pressure produced 328 impulses for all three. These timings exclude graphics and full-team decisions. No production change or model recommendation.

## What if we limit only sharp reversals?

**Keep this in research.** A smaller correction smoothed a real change of direction and preserved the pass. It also created sustained pressure on the ball in a separate reception test.

At 120 Hz the current motor can turn 0.05 rad per step. Limit the **change** in that increment to 0.05 rad. An ordinary start or stop stays identical. A full reversal needs at least two steps. This is still 720 rad/s², a numerical bound without human calibration. The trial saves the previous increment in its private gait state. Only the runner and the requested turn affect the limit.

In [moving 21](receiving.md#did-the-pass-miss-or-did-we-stop-watching) on `5cf9781`, the original receiver went from +6 to −6 rad/s at step 474. The trial went through zero. The change in boot velocity at 3.950 s dropped from 4.725 to 2.325 m/s. The next step changed by 2.325 m/s too. The receiver's requests, ball path, ordered impulses and control time were identical. The same ball path held when all three original decision streams were frozen. The peak during the receiver's half second dropped from 4.725 to 2.417 m/s. That peak includes recovery after control.

On all 24 moving starts, 22 runners, seed 2, each motor preserved its first contacts and all seven arrivals. Six stayed clean. The largest velocity change across arrivals went from 4.725 to 2.469 m/s with the match motor, and from 4.371 to 2.472 with the moving stroke. One ball path changed with the match motor (20). None changed in the stroke comparison. On 36 rolling starts both trials retained 32 arrivals, 20 controls and 15 clean controls. Five match paths and seven stroke paths changed. For this comparison all touches get a complete 0.5 s follow-up.

### Force a change of request, leave the outcome open

The ordinary 59 fixed commands produced identical results with the new limit. To exercise a reversal, use the original rolling-ball reception. Ask to face one way for one decision, then the other. Vary the initial pace, lateral offset, direction and request time. Each panel has 48 starts including mirrors. The second changes pace, time, angle and near offsets. Use two and 22 players in every case, three, six and reversed order on a subset. Restoring each limited motor mid-turn reproduced all 96 continuations per motor including event order. Every contact was passive.

| Panel | Ramp | Touched / missed | Gained / lost | Further impulses | Largest velocity change (m/s) | Worst signed gap (mm) |
|---|---|---:|---:|---:|---:|---:|
| First | Match | 28 / 20 | — | 4 | 4.820 | +0.114 |
| | One step | 30 / 18 | 2 / 0 | 78 | 2.421 | −2.000 |
| | Six steps | 30 / 18 | 4 / 2 | 6 | 0.428 | +0.205 |
| Different starts | Match | 34 / 14 | — | 4 | 4.820 | +0.975 |
| | One step | 34 / 14 | 0 / 0 | 2 | 2.421 | +1.024 |
| | Six steps | 34 / 14 | 2 / 2 | 2 | 0.428 | +0.169 |

Gaps are endpoint samples, positive for separation. Hits use the full sweep. In the second panel, with the one-step limit, the nearest sampled miss was +33.37 mm. The largest passive impulse **rose** from 4.759 to 4.898 N·s.

**Why 78 extra impulses?** In zero-based start 13 and its mirror 37, the same runner accelerated through the ball toward a fixed target. The first touch at 0.406729 s occurred facing straight ahead instead of 0.05 rad off line. The runner caught up twice after gaps of 192.80 and 5.40 mm. Another 34 impulses followed between 0.870912 and 1.141667 s, all with zero swing. Their largest sampled gap was +0.162 mm, inside the [2 mm compliance](load.md). The largest of the 34 was 0.0190 N·s. Count three separated encounters in each 37-impulse sequence. No equal-time duplicate. This does not establish how often that pressure occurs in autonomous play.

**Cost and transfer.** On 5cf9781, 22 runners with fixed commands, two passes in opposite order, 40 batches per cell. Median CPU ms per simulated second for match → one-step were 3.51 → 2.83 (pass), 7.90 → 6.81 (pressure) and 1.93 → 2.41 (power). Corresponding p95 values were 11.43 → 7.47, 20.84 → 15.75 and 2.10 → 3.92. These controls have identical replay hashes and include no reversals. They check overhead only. The variation is too large to infer a speedup. No renderer or learned controller.

On `d396831e7455b91166f191b24d1244648f6c64ca`, repeating moving, rolling and challenge with `control` and `turn-step` preserved arrival, control and repeat counts. **The worst rolling velocity change rose** from 3.073 to 3.085 m/s with 22 players (3.134 to 3.146 with three). The newer race priorities in `9b14066956abca7fd44d944b45182fd8845f6e9a` reached 34 of the 36 rolling balls in both arms, with 21 controls and 17 clean. The same peak regression remained. These are controlled drills throughout.

### Repeat the comparison

Use the export above with `rev=5cf9781e9efea760fa21871a15942418fc6f9e54` and the current research folder. Inside the export run

```bash
for flag in '' --step; do
  nice -n 16 node --single-threaded research/contact/turns.mjs --regulation $flag
  nice -n 16 node --single-threaded research/contact/turns.mjs --regulation --reverse $flag --save
  nice -n 16 node --single-threaded research/contact/turns.mjs --regulation --reverse $flag --varied
done
for set in moving rolling; do
  for arm in control turn-step run-rearm run-step; do
    nice -n 16 node --single-threaded research/contact/receipt.mjs "$set" "$arm" --finish
  done
done
nice -n 16 node --single-threaded research/contact/receipt.mjs moving turn-step --finish --save --react
for arm in original turn-step run-rearm run-step run-step run-rearm turn-step original; do
  nice -n 16 node --single-threaded research/contact/cost.mjs "$arm" --regulation
done
```

Inspect `artifacts/contact/turns-reverse-step-initial-full/13.json` or the adjacent `summary.json`. For the matched reception inspect `receiving/moving/extended/turn-step.json` under the same artifact root. Compare `free`, `react.original` and `react.held` for `j=21, sign=1`.

The verification runs of the new probes on the three builds used about 247 CPU seconds on one low-priority worker including timing runs. Compare the last two builds with `control` and `turn-step` on `moving` and `rolling`, each with `--finish`. No new autonomous match, training or checkpoint format.
