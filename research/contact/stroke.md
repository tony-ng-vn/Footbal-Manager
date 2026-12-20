# Does the swept foot itself do the work?

**Freeze before testing.** Baseline [18d3067](https://github.com/tony-ng-vn/Footbal-Manager/tree/18d3067) has the same default game as [the trace](trace.md). Keep all work offline on one low-priority CPU process. Compare three conditions on identical starts and requests.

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
