# Did the ball actually leave the foot?

**In the worst 0.59 m stroke burst, two players made 25 contacts in 100 ms.** At 20 of those, the same boot had been against the ball with no observed clearance since its previous contact. This is a physical observation. It cannot decide whether someone deliberately played the ball twice.

At [d85d8c3](https://github.com/tony-ng-vn/Footbal-Manager/tree/d85d8c3), test the idea that most extra impulses in the [longer stroke](stroke.md#five-more-centimetres-to-brake) come from sustained pressure. Keep the original event order. Check the physical position at the end of each 120 Hz step after the ankle yields, and at each intervening collision using the **current** boot trajectory after recoil. Treat simultaneous impacts as a group. The replay, motor and solver are unchanged.

- **Separated** means at least one sample shows a centre distance over 212 mm (110 mm ball + 100 mm effective boot + 2 mm compliance) or a ball bottom above 120 mm.
- **Loaded** means at least one sample and none showing separation. The word describes measured proximity. It cannot exclude a briefer excursion between samples.
- **First** starts a player's history at the beginning or after a break in play. **Unsampled** means no intervening state to decide. Keep these cases.

| Three development minutes, 42, 1002, 1003 | Impulses | First | Separated | Loaded | Unsampled |
|---|---:|---:|---:|---:|---:|
| Original | 374 | 58 | 145 | 166 | 5 |
| 0.54 m | 256 | 56 | 117 | 82 | 1 |
| 0.59 m | 518 | 43 | 180 | 285 | 10 |

The last row has 262 more impulses than the middle one. Of that difference 203 are in the loaded column. The plays diverged so these totals cannot identify individual causes. At 25.022–25.117 s in the last row on 42, events 46–70 had four observed separations and one unmeasured interval along with the 20 repeats. The sum of impulse magnitudes was 91.30 N s. Their vector sum was only (−0.056, 0.046, 0.018) N s. The forces oppose one another. Cumulative magnitude is neither energy nor ball momentum.

## Where speed returns

The [solver](../../src/small-match/rules/contact.ts) lets each boot recoil on its own trajectory until the step ends. The next motion uses the motor target and a saved ankle offset. After [the boot yields](../../src/small-match/ankle.ts) it retains no measured recoil velocity.

Compare consecutive passive contacts of the same boot when loaded, in adjacent steps, with positive time remaining after the first impulse. Compare the private continuation to the **actual** next sweep. The median speed of the vector change was 0.121 m/s in 113 original pairs. The largest was **6.334 m/s**. On 1002 Home 9, events 109 → 111 at 49.748624 → 49.750000 s, velocity changed from (−5.672, 1.314) to (+0.528, 0.020) m/s. Endpoint discrepancy was only 0.865 mm. The largest position difference across all 113 was 9.47 mm. On 0.59 m the worst speed discontinuity was 4.010 m/s, at 42 events 50 → 51. These are effective boot velocities. The motor does not measure joint accelerations.

**Controlled test.** Start 1.5 m behind a stationary ball and run straight through, without a swing. At 0.45 s keep running or ask to stop. The first touch at 0.446154 s is identical. One runner gives 87 impulses continuing and one braking. With a second runner mirrored at the ball, asking both to brake instead changes 18 impulses into 22. Both produce 241.69 N s summed magnitudes, zero ball speed, and maximum recoil jumps of 5.77 and 5.03 m/s. A low impulse count alone would give the wrong answer. The passive soft incoming ball, fast receipt and contest register 8, 22 and 8 impulses. The same physical starts, including the prior touch, agree at two and 22 players in both roster orders.

## Full pitch

Controlled kickoffs on `8667a19e28fb907eed5966f78d9a73d415ee8819` use the real movement solver and referee. The player runs from 1.5 m back toward a point 6 m beyond the ball. Keep the request through 0.50 s. At 0.5 m/s all 91 repeats follow a loaded foot. At 3 m/s the ball clears by 3.579 mm for just three steps and returns after 43.86 ms. At 4 m/s it clears by 101.098 mm. Both rosters and orders agree.

At a defensive indirect beside the post, 15 mm of starting room gives a strike at 0.451261 s, a post at 0.452329 and a second contact at 0.453218. At the post the gap is +11.720 mm but by the end of that step it is −2 mm. With just 1 mm of starting room the post gap is only +0.781 mm. Neither a timer, a frame hit alone nor looking only at step endpoints distinguishes all these cases.

**Separate autonomous evidence.** In the [published opening](eleven.md#autonomous-recording-separate-evidence), 142 physical events include 50 same-player repeats with no 20 Hz frame strictly between them. Among the other 82 repeats, 54 have a sampled clearance and 28 do not. The other ten events are first contacts for their players. No 120 Hz path or impulse is inferred from the archive.

### Referee check

Repeat the export below at `8703b3fdff142dc7f76e0ab2bf77378af75411bc` to include the referee update. Each of the eight restart exercises now matches the earlier physical stream exactly through the whistle. A 3 m/s request has two official impulses instead of 90. At 0.5 m/s all 92 still count. The camera can group those touches. Preserve all of them in the simulation.

On this revision the earlier `c66547b` probe failed the regulation command below. Extra players can legitimately change the nearest eligible taker **after** a second-touch whistle. Check that choice independently in each roster, keeping all other event fields and the whole ordered impulse comparison. The second failure was two official hits versus three solver calculations. In the 15 mm example a post at 0.455170 s and a touch at 0.457232 s would have followed the whistle at 0.453218 s within the same step. Neither is part of the official replay. The probe now records the extra boot calculation under `provisional` with its time, fraction and preceding whistle. It has no published event index. Only a verified whistle after the matching player's impact permits this distinction. The recorder still checks every official event, incoming order and outgoing speed.

## Repeat

Use Node 24, one low-priority CPU, no training. Each instrumented run compares its whole replay with ordinary execution. Results in `artifacts/contact/load-*.json` give zero-based event indices, pitch metres, seconds, velocities in m/s and signed impulse vectors in N s. For coupled impacts each individual change comes from the solver before rounding. In a single impact the ball's rounded momentum change is available.

```bash
source cloud/env.sh
for mode in original damped follow; do
  nice -n 16 node research/contact/load.mjs "$mode" 42 1002 1003
done
d=$(mktemp -d artifacts/contact/load-XXXXXX)
git archive 8667a19e28fb907eed5966f78d9a73d415ee8819 src package.json | tar x -C "$d"
mkdir -p "$d/research/contact"
cp research/contact/{drills.ts,cases.mjs,goal.mjs,trial.mjs,load.mjs,recorder.mjs,comparison.mjs,stroke.mjs,recoil.mjs,rebound.mjs,squeeze.mjs,cost.mjs} "$d/research/contact"
(cd "$d" && nice -n 16 node research/contact/load.mjs original --regulation)
```

## Next comparison

Carry the post-contact boot velocity into the next movement update on the passive arm only. Compare with the unchanged solver and motor using identical commands. Limit recovery acceleration using the fitted foot's 130 m/s² braking scale. Do not change the ball, the support test, the impulse law, the passive restitution or the strike response. Compare the drive and brake cases, passive controls, offset misses, two and 22 with swapped roster, then the existing minutes. Require unchanged first contact, no new hit in a miss, lower peak discontinuity and cumulative squeeze without deeper penetration, plausible ankle travel and no hidden second hit. Check a new asymmetric approach with different initial speeds after freezing the candidate. Reject if it compromises reach or ordering. Do not spend selection or confirmation seeds on an unqualified motor.

### Freeze the passive recovery experiment

The `recoil` arm keeps the original motor target and impulse law. After a passive impact, save the solver's last outgoing boot velocity in the offline ankle map. On the next step ease that velocity towards the original proposed sweep, using the existing deflection limit. Stop carrying it when the movement is within one step of the target or a powered strike overrides it. Post and player constraints still apply. The fitted acceleration is a scale from one clip. It is not a human strength measurement. No shared code, checkpoint format or viewer change.

In the central squeeze the largest successive velocity jump fell from 5.77 to 1.08 m/s. Across the 125 frozen request windows first contacts repeated exactly, but the impulse total rose from 298 to 307. On 1003 tick 403 a later wind-down gave Away 7 a powered contact 38 ms into a hold. Keep the candidate offline. Use `--load` to preserve every impact, including non-requesters. Add `eventBase` to a window's local event index to locate it in the original stream up to divergence.

```bash
for mode in original recoil; do
  nice -n 16 node research/contact/trial.mjs "$mode"
  nice -n 16 node research/contact/angles.mjs "$mode"
  nice -n 16 node research/contact/windows.mjs "$mode" --load 42 1002 1003
  nice -n 16 node research/contact/load.mjs "$mode" 42 1002 1003
  nice -n 16 node research/contact/minute.mjs "$mode" 42 1002 1003
done
```

Freeze before changing one initial speed in the squeeze to 1.5 or 3 m/s, alternating which runner moves first. Keep the other at rest. Move the ball 80 mm to each side and repeat the central case. Also test 250 mm offset misses. Use both roster orders with two and 22 runners. Keep both run-through and braking commands. Compare all impulses, minimum physical gap, peak ankle deflection and reversal. Keep the original and experimental trajectories distinct. Check restoration during actual recoil and measure full 22-runner CPU work separately. No new autonomous seeds.

### A faster runner pins the ball

On `522c3c5`, the previously untested 3 m/s approach exposes a real penetration problem. At 0.224471 s the running boot touches the ball. By 0.383333 s the two roots are 640 mm apart. They then move together at 1.35 m/s while the ball travels at about 1.30 m/s. One ankle has used its entire 290 mm allowance. The centre gap keeps shrinking. At 1.60 s the physical discs overlap by **80.50 mm**. The same occurs on the regulation pitch at `42c83755e3cc318e809d6b1b4d4b8fdee59902bf`. This is a controlled pressure drill with a 110 mm ball and 100 mm effective boots.

| 40 starts with 16 misses each | Impulses | Sum of magnitudes (N s) | Worst gap (mm) | Steps beyond 2 mm | Largest jump (m/s) |
|---|---:|---:|---:|---:|---:|
| Original | 1548 | 2126.66 | −80.50 | 1102 | 6.06 |
| Retain passive recoil | 1504 | 651.80 | −15.69 | 1020 | 2.75 |
| Original with more room to fold | 1550 | 2125.25 | −2.00 | 0 | 6.06 |

Each row counts one copy of each start. A step counts once if either boot exceeds the 2 mm band at the endpoint. All first hits and misses match. **Reject both variants.** At 1.5 m/s with braking, overlap grew from 2.14 to 14.52 mm with recoil. More room to fold consumes up to 369 mm of a 400 mm reach and adds one impulse on each mirrored 1.5 m/s drive. It leaves the velocity jump and the repeated pressure. Extending the drill could use up the extra room too.

```bash
nice -n 16 node research/contact/squeeze.mjs original
nice -n 16 node research/contact/squeeze.mjs recoil
```

Repeat both with `--regulation` in the isolated full-pitch export above. All 40 summaries matched at both pitch sizes for each of the first two rows. Each run checks two and 22 runners in both orders. All 32 checkpoints containing retained velocity per pitch resumed exactly. The later size checks add four more successful restores with three or six runners. For the third row, in a disposable copy only, change the last argument of `deflect(ankles, feet, i, x * k, y * k, blocked)` inside `yieldToBall` to `true`. Rerun the original. This borrows the existing post limit only when the foot yields to the ball. The ball receives no additional impulse or position correction.

The first `original` run failed an exact comparison. Reversing the array changed some simultaneous impulse components **before rounding** by up to 3.56 × 10⁻¹⁵ N s. Passing a copy of the constraints sorted by player ID into `coupled` removed those differences in an isolated run. The probe reports that raw delta and fails above 10⁻¹² N s. It requires exact ordered events, ball, boot and root paths at 120 Hz, player and ball frames at 20 Hz, single impulses and all other contact fields. The first `recoil` comparison also failed because saved JSON omits an undefined previous contact. Compare saved first hits in the same representation.

### CPU cost with 22 runners

On `37616b362b845f2ce2cbb926a9a3033e4ca927e9` all 35 full-pitch result files from the earlier pressure, restart and block drills were identical to `42c8375`. In a disposable export with the same probes, include `cost.mjs` and run the following. Omit `--regulation` to measure the smaller pitch. Select one available CPU in place of 0 if necessary.

```bash
for mode in original recoil recoil original; do
  nice -n 16 taskset -c 0 node --single-threaded research/contact/cost.mjs "$mode" --regulation
done
```

On an Intel Xeon Platinum 8573C, Node 24.22.3, each process warmed up for four batches then measured 20. Each batch plays four copies. Pool both runs of each arm and use nearest ranks. The engine dispatches the drill requests, moves all 22 players, solves collisions and creates replay frames. Setup and checks are outside the clock. This excludes team decisions, learned inference and graphics.

| CPU ms per simulated second | Median | p95 | Worst batch | Mean allocation per player per step at median (µs) |
|---|---:|---:|---:|---:|
| Moving pass | 3.90 | 12.21 | 16.56 | 1.48 |
| Same pass with recoil | 3.08 | 8.01 | 10.97 | 1.17 |
| 3 m/s squeeze | 7.64 | 14.83 | 17.12 | 2.89 |
| Same squeeze with recoil | 7.09 | 15.99 | 17.77 | 2.69 |

The first pass touches at 2.539353 s, with the entire replay identical between arms. Pressure changes the work from 328 impulses to 317. A first timing with the same replay hashes put the original medians at 3.63 and 6.50. Treat these as cost estimates. Process variation and different amounts of contact work prevent a speedup claim.

### Rebound into another boot

In step 46 of the original 3 m/s drive, the ball starts at 1.3064 m/s between two boots moving at 1.35. The first solve sends it forward at 1.3551, immediately closing on the other boot. The second sends it back at 1.3494 **at the same time**. These are two successive solves. One solve with two real impulses is a simultaneous challenge and still counts as one group.

[The comparison](rebound.mjs) keeps compression, event ordering and the 120 Hz motor. After compression, normal separation speed at a support is `u + e × slope`, where `e` is the shared rebound fraction. When the slope is negative, limit `e` to the available speed divided by the opposing slope. Include the equal and opposite reaction on each 2.5 kg effective boot. The result at step 46 is 1.3500 m/s after one solve. No second impulse or ball placement.

- **All supports** changed all three free minutes. At 42 event 51 the historical support was already +0.450 mm clear. At 1002 and 1003 event 109 the gaps were +0.269 and +0.031 mm. Drop this variant.
- **Touching only** retains the existing history in compression but limits return against touching surfaces only. The complete replays for 42 and 1002 are byte-identical, including event 95. At 1003 event 123 (27.308333 s), two boots at −2 mm pressed together. The original result was still closing at 0.08271 m/s after recoil. The new normal speed was zero to five decimals. The minute changed from 189 impulses to 167, with the score still 0–0. All 125 frozen request outcomes and their first-hit summaries repeated. Just one later sequence changed, 1003 tick 540.

| Paired starts | Misses | Additional same-time solves | Physical impulses | Worst endpoint gap (mm) |
|---|---:|---:|---:|---:|
| Earlier 40 | 16 | 594 → 0 | 1548 → 918 | −80.503 → −46.243 |
| New 100 | 24 | 900 → 0 | 2806 → 1866 | −76.773 → −47.883 |

The new starts use 0.85, 2.25 and 4.5 m/s, offsets up to ±260 mm and an earlier brake. Only 12 straight-on cases changed. The 16 oblique cases were unchanged. At 4.5 m/s continuing forward, overlap fell from 76.773 to 47.883 mm. **Reject for gameplay.** Braking at 2.25 m/s and its mirror worsened from 2.188 to 2.198 mm. The ball still presses through a boot at maximum fold. Every first impact and every miss repeated. The momentum residual across groups was at most 1.23 × 10⁻⁷ N s. The ideal ball and effective masses gained no kinetic energy in any measured impact. This check excludes later motor work and ankle clamping.

```bash
for mode in original touching; do
  nice -n 16 node --single-threaded research/contact/squeeze.mjs "$mode"
  nice -n 16 node --single-threaded research/contact/squeeze.mjs "$mode" --varied
done
for mode in original supports touching; do
  nice -n 16 node --single-threaded research/contact/windows.mjs "$mode" --load 42 1002 1003
  nice -n 16 node --single-threaded research/contact/minute.mjs "$mode" 42 1002 1003
done
```

The same 140 starts on `2f72a246c983e853028a2c8569c39237b0178819` repeated on a marked pitch. Use the export above with the current research folder. Run the two squeeze commands with `--regulation` and the two probe commands `trial.mjs "$mode" --goals` and `load.mjs "$mode" --regulation` for original and touching. Nine goal attempts and eight restarts were unchanged. Check both orders with two and 22 runners on every pressure start, plus three and six runners on every seventh start. Keep the collision results, including multiple hits with equal times, separate from render measurements and predictions.

**Cost check.** Repeat the CPU command above with `original touching touching original` in the export of `94fb652bc6a09291f74505decb717783a9355f40`. Median CPU ms per simulated second changed from 3.36 to 3.50 on the unchanged pass and 6.76 to 5.45 on the pressure exercise. The corresponding p95 values were 11.71 to 9.80 and 16.46 to 8.35. The worst pressure batch changed from 25.79 to 19.07. The experimental press did less work (188 instead of 328 impulses). Timings include no learned policy or rendering.
