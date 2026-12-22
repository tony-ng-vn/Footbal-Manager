# A baked shoe can match the first visible touch

Keep the complete near-detail boot for offline first-contact comparisons.
Hold gameplay integration until earlier body contacts and a simultaneous pitch reaction can be ordered independently.
The old toe and heel spheres called the wrong first actor twice and missed two entries across 256 saved runs.
The baked shoe found the first actor and foot on all 218 actual arrivals within 2 mm and left all 38 clear passes alone.
These four corrections represent two underlying starts with their left and right versions.
No new animation, targeting rule, foot or hip adjustment, change to impact physics, or renderer feedback was used.

## A visible check

On the recorded right-hand route 9868503, red commits and its left boot arrives at 0.692673396 s.
The old marker called it 1.197 ms early with 11.345 mm of air still visible.
The baked shoe predicts 0.692673483 s.
For the half-cycle shift red declines, and blue's right boot arrives at 0.777089288 s.
The old marker was 0.696 ms late with 6.003 mm of penetration.
The baked shoe predicts 0.777089290 s.
Both first arrivals survive the independent surface check with the same 241 blue poses.
The [two incoming comparisons](final/live.json) use the saved live page and receipts headlessly.
These results say who gets there first and do not establish possession or a winner.

## Where the result holds

Each line compares the original encounter sweep and the frozen candidate against an independent measurement.
The distance column counts predictions within 2 mm of the actual displayed boot at the respective predicted time.
Its denominators are each detector's predicted hits among supported rows.
A classification error is a false touch, a missed touch, or a wrong first player or foot.
Unsupported rows count for neither detector.

| Inputs | Rows | Actual first hits | Clear | Unsupported | Old to new errors | Old to new within 2 mm |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Saved validation and broad | 256 | 218 | 38 | 0 | 4 to 0 | 12/216 to 218/218 |
| Previously credited subset | 44 | 44 | 0 | 0 | 0 to 0 | 4/44 to 44/44 |
| New two-player encounters | 200 | 125 | 58 | 17 | 0 to 0 | 21/125 to 125/125 |
| New movement and approach angles | 100 | 35 | 44 | 21 | 0 to 0 | 6/35 to 35/35 |
| Same movements displayed at middle detail | 100 | 35 | 44 | 21 | 0 to 0 | 7/35 to 32/35 |
| Separate reserve stress test | 300 | 164 | 133 | 3 | 8 to 0 | 41/163 to 164/164 |
| Development selection set | 332 | 246 | 84 | 2 | 21 to 0 | 71/239 to 246/246 |

Do not add these rows together.
The 256 saved runs come from 64 starts with two sides and two conditions.
Some development clips, the credited subset, and the visible check overlap those starts.
The 300 primary new rows use 100 paired releases and 100 independent movement cases.
Both detectors agreed on every one of their 262 supported labels, leaving no baseline mistakes to repair there.
Of 160 actual arrivals, 51 were airborne and 8 involved a heel.
The old detector put 27 within 2 mm and the new one put all 160 there.
The separate [reserve](RESERVE.md) was designed after finding zero primary label errors and sealed before opening its 100 draws with three releases each.
It repaired three false touches, four misses and one wrong foot on eight distinct draws.
The evidence supports improved timing and fewer mistakes on difficult geometry.
It gives no population rate of corrected decisions.

## How close is first contact?

For a fair comparison the following errors use only the 214 saved runs where both methods chose the correct first player and boot.
All 214 improved on each quantity shown.
The largest visible gap magnitude over all 218 saved predictions was 0.187 mm.

| Absolute error | Old median | Baked median | Old 90th percentile | Baked 90th percentile |
| --- | ---: | ---: | ---: | ---: |
| Arrival time in ms | 0.9892 | 0.000151 | 1.4585 | 0.000559 |
| Contact normal in degrees | 12.7573 | 0.000249 | 17.4922 | 0.000983 |
| Visible separation in mm | 7.6944 | 0.00148 | 14.2794 | 0.00554 |
| Closing speed in m/s | 0.5323 | 0.000033 | 1.5533 | 0.000165 |
| Initial outgoing direction in degrees | 11.7867 | 0.000301 | 16.0487 | 0.000782 |

On the 44 credited entries alone, signed separation moved from -6.813 to +16.277 mm into the range -0.005632 to -0.000056 mm.
Median absolute time error fell from 0.9071 to 0.000342 ms and the normal error from 14.7133 to 0.000529 degrees.
The [cause breakdown](METHOD.md) points to boot shape as the dominant error on these entries.
These small residuals measure numerical agreement with the project's own rig.
They are not measurement accuracy for a real player.
All arrivals were measured on an independently advanced ball from release.
Of the 214 paired saved contacts, 130 actual arrivals came after the old impulse time and 84 before it.
Later arrivals are counterfactual on the same committed motion.
The already-deflected ball is never extended as an incoming pass.

## Limits and next decision

- Of the 38 unsupported primary rows, another body surface arrived first in 28, a limb envelope stopped seven, a root conflict stopped two and the estimated speed was unstable in one.
  The boot detector by itself would propose 15 later hits behind those 28 earlier surfaces.
- The ordinary single impact points into the pitch on 37 saved and 24 new grounded arrivals.
  The displayed gap does not validate subsequent ground impulse, spin, a second contact or control.
- The middle-detail mesh has three errors above 2 mm and five worse normals.
  The other stance convention produces a 29.41 mm wrong-foot gap if support rotation is omitted.
  The [case ledger](FAILURES.md) keeps those losses and the single small near-detail material-speed regression.
- The nonlinear trajectory allowance is empirical.
  Finer partitions confirmed every historical first label and all 102 new clear passes.
  The [movement recheck](motion-recheck.json) reproduced all three middle-detail losses and a 0.486 mm genuine miss.
  The [two-player recheck](clear-recheck.json) confirmed 58 clear duels over 116 actor paths.
  A discontinuous pose can still invalidate a velocity estimate.

Use this as a candidate in an offline ordering test with the unmodified free release, both players, earliest other surface, both boots and pitch state.
Start with the 15 vetoes, 9881544, 9881572 and the two 9868503 routes.
Require the body vetoes to survive, keep unstable events unresolved, and check the time and direction of first exit separately from what the ground does next.
Keep the same contact geometry across cameras.
If a different support convention is selected, propagate its two joint rotations and recheck both otherLane sides.
A dense multi-player time budget remains unverified.

## Cost and scope

The shared topology and both weighted boots cost 41,920 bytes of numeric data.
The measured one-time bake took 8.336 ms CPU.
On an Apple M4 Pro with Node 26.15.0 the warm median costs below are CPU ms per simulated player-second over five batches.
They cover detection on supplied pose and ball paths.
They exclude gameplay decisions, trajectory preparation, the display and the offline reference.

| Workload | Old spheres | Full sweep | With joint bounds |
| --- | ---: | ---: | ---: |
| Moving close to the pass | 0.0175 | 1.8376 | 0.5498 |
| Two players | 0.0121 | 0.3139 | 0.1479 |
| Wide pass | 0.0178 | 0.0094 | 0.0095 |
| One near and 21 far | 0.0123 | 0.0197 | 0.0175 |

The moving cost is 4.582 microseconds per player-step, about 31 times the sphere sweep.
The offline reader took 100.359 ms CPU for ten benchmark inputs.
The [benchmark](final/benchmark.json) includes every sample, normalization, host and input.
The joint bounds skipped 5,091 of 7,305 intervals with bit-identical events on all 332 development rows.

## Delivery

The assigned worktree was $EXPERIMENT_CHECKOUT at fa0d8af952a83b95c6d4e3617247448be6d6aa90.
The local experiment began at 10:13:31 UTC on 2026-12-22.
Through the [final verification](checks/verified.txt) at 11:26:40 UTC it used 133.995 seconds of measured child CPU across 128 single-slot batches, including eight failed attempts.
The [accounting snapshot](account.json) charges 146.342 seconds including conservative overhead, with a maximum batch of 7.237 CPU seconds.
Later documentation and checksum work remains in the live ledger.
The [reproduction guide](REPRODUCE.md) gives exact commands, time accounting, input checks, source layout and failed attempts.
Use [shoe.patch](shoe.patch) on the reviewed base or [shoe-increment.patch](shoe-increment.patch) on the exact encounter tree.
The increment adds only 30 files in research/phase1/shoe.
The full patch includes the encounter prerequisite and its controller change.
The [patch check](checks/patch.txt) verified both routes, reversal, paths, whitespace and identical final tree.
All [92 targeted tests and the controller type check](checks/project-tests.txt) passed.
The entire recorded fresh run reproduced byte for byte.
Nothing was installed, committed, pushed, published or changed in the primary checkout.

- [RESULT.json](RESULT.json) contains the compact decision and checks, with full distributions in [totals.json](totals.json).
- [events.csv](events.csv) lists every comparison, with [exceptions.csv](exceptions.csv), [misses.csv](misses.csv) and [mechanisms.csv](mechanisms.csv) for inspection.
- [feedback.json](feedback.json) records the baseline and 37 rounds through the final replay and clearance checks.
  The original failed runs and the frozen [raw rows](final) are retained separately.
- [Sources and reuse](SOURCES.md), [selection](SELECTION.md), [freeze](freeze.json), [reserve seal](reserve-seal.json), [compute log](compute.jsonl) and [evidence hashes](SHA256SUMS) document the boundaries.
