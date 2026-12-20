# Does the swept foot itself do the work?

Baseline [18d3067](https://github.com/tony-ng-vn/Footbal-Manager/tree/18d3067) has the same default game as [the trace](trace.md). Keep all work offline on one low-priority CPU process. Compare three conditions on identical starts and requests.

1. Original effective disc and prepared swing response.
2. Use the actual disc travel for both passive and powered responses. Keep the original geometry. This tests whether a velocity change alone can work.
3. Keep that response and give the same effective disc an independent, bounded fore-and-aft stroke. Use only the runner's own motion, preparation and requested destination. Test whether launching from preparation alone works before testing anticipation from body motion. No access to ball geometry, outcome, visual reach, opponent plans or future commands in this actuator.

The reference fitted Kick forefoot reaches 8.89 m/s horizontally below 120 mm and up to about 3.3 m/s backwards. Its sagittal acceleration peaks around 110 m/s² on the approach to the ball, braking around 130 m/s². These are calibration scales from one fitted clip. They are neither population limits nor joint loads. Keep the match's original 12 m/s swing ceiling. Limit forward leverage using the reach check in [the trace](trace.md). Displacement from the ordinary 0.40 m boot must be smooth, bounded and reversible. Body translation and yaw remain subject to the unchanged motor. Never apply a second kick after the ball has moved.

## Compare

- Reuse the pass, offset and distant misses, soft receipt, lateral defender and simultaneous contest first. Compare one, two, three, six and 22 bodies where applicable. Swap actor order, mirror the approach and vary the timing. Check the same commands in an unfamiliar approach after freezing a candidate. The historical 2v1 remains a separate engine.
- Use the same 20 Hz commands for both arms of a short branch from the original state. Preserve all 120 Hz physics and score the first actual contact including a different player, passive interception or no contact. A played-back command after diverging trajectories cannot predict a changed tactical choice. Test autonomous runs separately.
- Count **both** lost and gained powered contacts. Measure centre travel versus impulse, signed clearance, unplanned power, passive and simultaneous impulses, velocity limits, changes in ankle and root travel, braking and recovery. Check unchanged no-swing exercises. Never substitute the outcome or outgoing speed for execution quality.
- Reject a change that grants contact from outside reach, changes passive-only cases, introduces extra powered hits or breaks deterministic order. Reject a candidate for gameplay if the power, movement, contact load or restart behavior collapses, even with perfect agreement of velocities. Preserve failures. A promising research result needs a separate review by the integration owner before any shared edit.
- Use 42 and 1002 for the first diagnosis. Freeze before opening 1003 and a new deterministic set of offset, speed and angle drills. Retire inspected starts to development. Keep 1064–1127 and 3100–3291 unused until a successful candidate earns them. No generation on the integration reservations or AI validation panels.

## Follow-through check

On the exploratory minute with seed 42 the extended boot changed velocity by 6.230 m/s in one 8.33 ms interval. At tick 948 the runner had changed from passing to covering, and yaw reversed while reach was still 0.515 m. Compare one change to the approach estimate. Allow the foot direction beyond ordinary reach to follow the root with the time it takes to retract the extra length at 3.3 m/s. Keep root movement and radial speed unchanged. Use consecutive sweeps only. A whistle can suppress an entire interval.

Keep this change for the next diagnostic only if it reduces that peak, adds no reach or speed violations and preserves the original no-swing drills and the two intentional misses. Check both unmodified request streams and independent play before judging contact load. Reject any outcome-based correction. Cap this comparison at the two development minutes and the controlled exercises, serial on one CPU.

## Development results and frozen comparison

Run from this research checkout on Node 24. The motor, contacts and ball at [9eee3e2](https://github.com/tony-ng-vn/Footbal-Manager/tree/9eee3e2) match the baseline. Each condition loads the same solver in a fresh process. [One guarded substitution](comparison.mjs) changes the powered point velocity to the exact swept displacement divided by the step duration. No second impact. The original arm takes the unmodified path. Only the original arm writes the starting states. Do not reuse these files across revisions.

```bash
source cloud/env.sh
for mode in original travel stroke arrival reach damped; do
  nice -n 15 node research/contact/trial.mjs "$mode"
  nice -n 15 node research/contact/windows.mjs "$mode" 42 1002
done
```

The original requests start 113 times, 35 while a previous action is still in progress. The remaining 78 have a common physical starting point and no in-flight stroke. Repeat at most one second of recorded commands, stopping at the next request by the same runner. The first legal contact before the whistle determines the category. Simultaneous contacts retain their solver order. A strike is the requesting runner reaching the first group with power. Gained and lost count paired changes against the original. Exit speed is the median over the strikes in each row, so the sets differ.

| Motor | Strikes / 78 | Gained | Lost | Restart strikes / 13 | Ball exit m/s |
|---|---:|---:|---:|---:|---:|
| Original | 35 | 0 | 0 | 11 | 8.56 |
| Actual travel on old path | 35 | 0 | 0 | 11 | 0.75 |
| Begin after preparation | 32 | 6 | 9 | 11 | 6.60 |
| Wait for braking into stance | 6 | 0 | 29 | 0 | 10.09 |
| Estimate arrival from current motion | 39 | 9 | 5 | 11 | 7.35 |
| Same with slower redirection during extension | 39 | 9 | 5 | 11 | 7.35 |

Matching the old path alone destroyed power. Waiting for the final stance lost every tested restart. The last two conditions recovered more of the requests but four carries and one pass lost their first powered contact. The last condition reduced the peak consecutive change in velocity from 6.23 to 4.87 m/s in the separate minute with seed 42. The existing instantaneous root turn still permits abrupt changes.

The moving pass left at 7.277 m/s instead of 9.531. Its direction changed enough for the lateral defender to miss. The 0.25 and 1.50 m offsets still missed. Soft receipt, stationary receipt and simultaneous contest retained identical ordered impulse records and ball paths. Padding up to 22 runners did not change any of those paths.

Freeze the last condition (`damped`) for development seed **1003** and a separate angle check. Pair it with `original` before any further adjustment. Use the existing oblique approach at ±20°, ±50° and ±85°, 1.2 and 3.8 m/s starts, requests from 0.25 and 0.55 s and ball offsets 0, +0.28 and +1.5 m. Reflect the whole setup, including the offset, on the other side. Test ordinary and crowded runs separately. Record all misses, extra and lost strikes, departure errors and contact loads. Keep the same solver and speed limits. A clearer cause for the mismatch alone does not qualify the change for gameplay.

## Why the frozen stroke failed

On [297bb42](https://github.com/tony-ng-vn/Footbal-Manager/tree/297bb42) the new start 1003 produced 47 comparable requests out of 72. There were 24 exclusions for ongoing actions and one for the end of the recording. The independent ball met the requester first with power in 20 cases versus 18, gaining six and losing four. Both executed all three restarts. Across 14 paired strikes the median exit speed **fell from 8.389 to 6.115 m/s**. The worst travel mismatch fell from 11.524 to 0 m/s. All the paired strike gaps lay between −0.009 and +0.018 mm.

* In the pass starting at tick 65 the original disc moved at 0.587 m/s and the solver used 5.842. The independent stroke moved at 4.845 and the solver used 4.845. Impact shifted from 3.3926 to 3.4592 s. Ball exit went from 8.490 to 7.214 m/s.
* In the shot starting at tick 881, 0.539 versus 12.000 became 5.509 versus 5.509. Exit speed dropped from 16.536 to 7.546 m/s. At tick 1071 the original short pass became a complete miss.

The separate mirrored drills had 24 central attempts and 48 offset attempts per roster. At both one and 22 players the first contact was powered 14 times versus 16, gaining two and losing four. Every offset stayed clear. Maximum absolute angle error on the powered subset rose from 20.36° to 25.05°. Total impulses fell from 32 to 24 per roster. No defender reached those passes, so that comparison tests scale and ordering only.

In the **unassisted** regression game, the audit found an unrequested strike at 43.721216528 s. Away 8 had asked for a pass on ticks 871–873 and then for a receipt at 874. The swing state reported to the decision maker at cancellation was zero. The experimental motor had prepared internally and started driving after the cancellation. It used 2.903 m/s of actual boot travel at event 82. The original minute passed the audit. Preserve the error and keep this candidate out of gameplay.

Run the following on [e163d6b](https://github.com/tony-ng-vn/Footbal-Manager/tree/e163d6b4c55edc44b7edf26f580d196047f07165), the revision introducing these two probes. The last command reproduces the failed audit and exits 1.

```bash
source cloud/env.sh
for mode in original damped; do
  nice -n 15 node research/contact/windows.mjs "$mode" 1003
  nice -n 16 node research/contact/angles.mjs "$mode"
done
nice -n 16 node research/contact/minute.mjs original 1003
nice -n 16 node research/contact/minute.mjs damped 1003
```

Next isolate the cancellation. Stop adding drive when the request is withdrawn and brake the actual velocity. A foot already in motion can still reach the ball. Test continued and cancelled requests, then the three inspected regression starts. Keep the audit and gameplay solver unchanged. Reuse 1003 for diagnosis only.

## Braking when a request is cancelled

On this revision the foot brakes as soon as the request ends. The shared solver can spend forward momentum that already exists. A drawn foot can no longer start driving on hidden preparation alone. Check this change using the same commands above with `damped` on this revision, including all three development starts. The previous result remains reproducible at the linked commit.

With a stationary root and the ball 0.64 m away, holding the request gave a strike at 0.2249 s. Withdrawing at 0.15 or 0.20 s left the ball untouched. Rolling the ball in at 0.55 m/s instead and withdrawing at 0.20 s gave a strike at 0.21687 s. The foot was still moving at 2.25 m/s. Each drill matched at one, two, three, six and 22 bodies.

On the 125 comparable fixed requests across 42, 1002 and 1003, first powered contacts changed from 53 to 58, with 15 gains and 10 losses. On 1003 alone, 18 became 19. The tick 65 pass now met the ball at 3.46057 s with 3.613 m/s in both motion and response. Exit was 5.499 m/s. The large power loss on the tick 881 shot remained. The angle results repeated exactly. Each of the three unassisted minutes now passed the audit and repeated exactly. All three still had contact-burst warnings. On 1002 at step 3983, a boot beside the post changed velocity by 7.62 m/s in one step. The obstacle kept the boot clear, but this deflection is abrupt.

**Full-size transfer.** Repeat the [period export](eleven.md#repeat-with-the-full-pitch-engine) with `8ddd9dfe9b14daa071fa9efefbfdc6d5411514d6`. Copy `research/contact/{comparison.mjs,stroke.mjs,drills.ts,trial.mjs,cases.mjs,recorder.mjs,goal.mjs}` to its `research/contact/`. From that export run the two modes below. Each of nine marked six-second approaches compared two and 22 runners and a reversed roster through the first exit.

```bash
nice -n 16 node research/contact/trial.mjs original --goals
nice -n 16 node research/contact/trial.mjs damped --goals
```

The straight attempt changed from a boot travelling 0.449 m/s with 9 m/s response to 4.532 m/s for both. Ball exit fell from 12.671 to 6.380 m/s. Both previous keeper blocks disappeared as the later ball missed the moving defender. Three attempts failed to cross the line in six seconds. All rosters agreed within each controller. Original signed gaps across 17 impulses were −0.205 to +0.036 mm. The nine experimental impulses had absolute gaps below 0.001 mm. **Keep this experiment out of gameplay.** The point velocity is consistent but power and direction need work. These are exercises with fixed commands, separate from autonomous 11v11.

**Cost.** From the research checkout run `nice -n 16 node --single-threaded research/contact/cost.mjs`. Node 24.22.3 x86-64, one worker, four warmups then 20 alternating batches. Median CPU ms per simulated second, original → experiment, were 0.047 → 0.055 with one runner, 0.126 → 0.145 with three, 0.238 → 0.266 with six and 0.899 → 1.002 with 22. The 22-player 95th percentiles were 1.135 and 1.301. This times only movement with one runner requesting a kick. It excludes the ball, decisions and rendering. Resuming after saving the original motor memory and the extra experimental state during a stroke reproduced every remaining boot sample.

## Five more centimetres to brake

**Rejected for gameplay.** The [comparison planned at 6eefe15](support.md#next-controlled-comparison) changed only the far end of the stroke, from 0.54 m (`damped`) to 0.59 m (`follow`). It recovered some ball speed. Both versions still lost the two moving blocks in the full-size drills.

The first run of `nice -n 16 node research/contact/minute.mjs follow 42 1002 1003` exited 1 on 42. This was 6eefe15 with the local end-limit change, before correcting the power gate. At 25.361239 s, Home 8 and Away 9 hit in that order at events 106 and 107. Away 9 had finished the stroke and asked to hold. When the stroke state disappeared, the underlying leg's remaining 4.878 m/s of preparation became available again.

**Control.** Start still, swing at empty space for one second and let a ball roll in from 4.12 m at 4 m/s. At 1.03035 s the original disc is stationary but the solver uses 5 m/s and the ball leaves at 8.259 m/s. With no request the ball leaves at 0.418 m/s. Both research motors now expose power only during forward drive or braking. Both give identical passive impacts in the two late arrivals. Cancelling while the foot is moving still lets it strike at 0.21687 s. In the failed minute, 107 became a touch at the same instant, still after 106. The audit now passes on both arms. No changes to the live motor.

| Frozen commands, 42 + 1002 + 1003 | Original | 0.54 m | 0.59 m |
|---|---:|---:|---:|
| Requester powered first, out of 125 | 53 | 58 | 59 |
| Requester touched first without power | 16 | 14 | 14 |
| Other first / no contact | 21 / 35 | 19 / 34 | 18 / 34 |
| Gained / lost powered first vs original | — | 15 / 10 | 16 / 10 |
| Signed gap on powered first, mm | −0.009 to +0.046 | −0.008 to +0.047 | −0.008 to +0.047 |
| Median ball exit on 43 common strikes, m/s | 8.652 | 7.320 | 8.520 |
| Worst disc velocity discrepancy on those 43, m/s | 11.524 | 0 | 0 |

Gaps are physical separation, negative for penetration. The changing point on the disc rim can still move tangentially. The comparison uses the centre's material velocity. The flat shoe and either-hip estimate at 0.821 m did not rule out any powered first contact. The tightest height ceiling was 0.863 m with the longer stroke. This estimate does not establish joint speed, support force or anatomical side.

- On 42 at tick 905, both experiments hit 14.04 ms later than event 95. The disc and solver both used 8.000 m/s. Exit rose from 10.990 to 11.688 m/s.
- On 1003 at tick 881 the original disc moved at 0.539 m/s with 12.000 m/s response. Travel and response together reached 5.509 and then 6.401 m/s. Exit changed from 16.536 to 7.546 to 8.755 m/s. This start is now a regression, no longer independent validation.
- The mirrored approaches still gave 16, 14 and 14 powered first contacts out of 24 central attempts. All 48 offsets per roster missed. Worst absolute departure errors were 20.36°, 25.05° and 24.98°. On the full pitch the straight exits were 12.671, 6.380 and 7.637 m/s. All nine longer-stroke attempts crossed a line within six seconds. Their nine signed gaps were within ±0.001 mm. Both roster orders and two versus 22 runners agreed on `bcc76d1f40c90e6bb37319b6fc80f9ac664a796a`.
- Letting players decide again changes the whole game. Across the three small minutes, total impulses were 374, 256 and 518. Peak contacts in 100 ms on 42 alone were 10, 8 and 25. Scores there were 1–1, 1–0 and 0–0. Each minute repeated exactly. These loads need diagnosis before any further transfer.

Run once per mode in order. Use the full-size export above for the separate `--goals` exercise. No model training or reserved starts. On 22 runners the cost command measured median 0.987 → 1.066 ms of CPU per simulated second and p95 1.141 → 1.398 ms for the longer stroke. Mid-stroke restores matched at all four sizes.

```bash
source cloud/env.sh
for mode in original damped follow; do
  nice -n 16 node research/contact/trial.mjs "$mode"
  nice -n 16 node research/contact/angles.mjs "$mode"
  nice -n 16 node research/contact/windows.mjs "$mode" 42 1002 1003
  nice -n 16 node research/contact/minute.mjs "$mode" 42 1002 1003
done
nice -n 16 node --single-threaded research/contact/cost.mjs follow
```
