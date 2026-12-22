# Repeated impacts under pressure

**Hold the full patch.**
The candidate completes all 120 original pinches without the old gap shortcut.
The previous touching-only caller tripped the guard in 41 of those inputs.
The 24-group guard still catches a genuine failure when a boot has exhausted its recoil travel.
Nothing was promoted to gameplay.

## Smallest failure

One passive boot and a ball are already touching and moving together at 1 m/s on dry turf.
The ball starts with no spin and the ankle is at its 0.29 m rear travel limit.
There is no incident hit and no measured opening.
The free-ankle pressure solve assumes recoil that the motor cannot deliver.
The one-part run reports zero hits yet leaves 27.557 micrometres of overlap.
With subdivisions every reported hit is exactly on an artificial cut.
Giving just 2 mm of recoil travel leaves zero hits at every split.

The hard-stop reference for a prescribed carrier needs 2.32565 N continuously to hold 1 m/s against turf and drag.
The driver supplies 0.01938044 J in the step.
The candidate delivers only 0.01653444 N s of the required 0.01938044 N s and ends at 0.993386 m/s.
The [one-boot diagnostic]($PHASE1/persistent/bearing-repro.mjs) and [independent work calculation]($PHASE1/persistent/bearing-bound.json) isolate the failure before restitution or a second player can matter.

The related two-boot control starts a 0.43 kg ball 5 mm above the pitch between two touching passive boots, with no spin and no overlap.
A moves at 0.2 m/s, B is stationary and A's ankle is at its rear travel limit.
The solver assumes a free 2.5 kg recoil and predicts 0.062 m/s separation.
The ankle clips that recoil after the solve, leaving 0.079374 m/s of actual closing speed.
Giving only A another 2 mm of travel removes the failure.

| Equal-time subdivisions | 1 | 2 | 4 | 8 | 16 | 32 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| One co-moving boot at stop | 0 | 1 | 3 | 7 | 15 | Guard |
| One boot with 2 mm spare | 0 | 0 | 0 | 0 | 0 | 0 |
| Two boots, A at stop | 1 | 3 | 6 | 14 | Guard | Guard |
| Two boots, 2 mm spare | 1 | 1 | 1 | 1 | 1 | 1 |
| Recorded 9871301 step 47 | 1 | 2 | 3 | 8 | 18 | Guard |

These are the caller's reported groups with one shared guard, including the invalid cut-triggered groups.
The recorded failure survives removal of the other 20 players.
Its two-way final velocity differs by 0.223926 m/s and the ankle still closes at 0.200407 m/s.
The clip leaves 8.582 mm penetration even after end-step yield.
[The portable run]($PHASE1/persistent/portable-plus.log) exercises the first four rows.
[The full reduction]($PHASE1/persistent/minimal.json) includes the external input and impulse history.
A separate post case, 9873724, produces an extra touch exactly on a cut without a resolved opening even at 4096 observer samples.
No events were hidden to pass the checks.

## What is reusable

The standalone solver keeps the game's effective masses, grip and impact laws.
It can project a unilateral normal load without applying grip twice.
The caller separately tests physical crossings, weakens only the recoverable part of a repeated impact, and integrates continuing compression without charging numerical passes as touches.
The 9 ms scale is an uncalibrated hypothesis from instep measurements.
The stock horizontal boot and frame shapes remain unchanged.
No rounded or added floor model was used.

- The ideal 4 m/s, 30 mm squeeze settles in eight groups at 6.690149 ms, 0.676414 ms earlier than the 7.366563 ms analytic limit.
  Its final speed differs by 3.65e-9 m/s and its signed momentum by 1.98e-8 kg m/s.
  A finite 106-event example also reduces to eight groups, so this is not an exact collapse detector.
- The original 0.658495 mm false support is gone at 1176.
  A genuine 0.900577 ms return survives.
  Both post-freeze gap examples wait for real contact another 19.947 and 1.900 microseconds later.
- All 9,840 core, 4,800 irregular development and 1,536 fresh paired calls avoided exceptions with no sign or order discrepancy.
  Eight starts changed their counts across partitions and one development start used all 24 groups.
  Ordinary pressure cost rose from about 39 to 350 microseconds per step in this low-priority measurement.
- The solver passed 15 related tests and the full patch passed 105.
  Both had zero TypeScript diagnostics.
  The separate 900 impact, 2700 stage and 600 angle checks passed.
  Opposite sliding still stops at +/-0.791896869245 m/s.
  The [measured results]($PHASE1/persistent/RESULTS.md) include both 1158 histories and the two fresh 11v11 continuations.

## Next decision

Test a moving ankle stop inside the joint contact and pressure solve, with a signed carrier-work ledger.
First require one co-moving boot to carry pressure with zero impact credits under subdivision.
Use the current bound immediately only if it is loaded.
When recoil still has room, race its future stop against the next ball crossing and release.
With 0.1 mm reserve the independent dry reference gives an internal stop at 0.707344 ms and a real second ball hit at 1.259861 ms.
With 1 mm reserve the stop engages but no second ball hit occurs in the step.
Two derivations agree on 144 signed subdivided paths under that hard-stop assumption.
[The mechanics and literature]($PHASE1/persistent/PHYSICS.md) explain the assumptions and the boundary between those cases.
The motor must either supply measured work or be allowed to yield.
Keep the guard and reject a persistent contact that creates a new reported hit at an integration cut.
Repeat the counterexamples and reserve new starts before evaluating a successor.

## Artifacts and commands

The checkout is `$EXPERIMENT_CHECKOUT`.
The head and untouched review base are `fa0d8af952a83b95c6d4e3617247448be6d6aa90`.
The [standalone solver]($PHASE1/persistent/solver.patch) and [full candidate]($PHASE1/persistent/full.patch) each apply directly to that base.
The [incremental patch]($PHASE1/persistent/after-both.patch) requires exactly the earlier combined compression patch.
[File hashes]($PHASE1/persistent/FREEZE.json), [reproduction instructions]($PHASE1/persistent/RUN.md), [decision data]($PHASE1/persistent/decision.json), [feedback]($PHASE1/persistent/feedback.json), [corrections]($PHASE1/persistent/CORRECTIONS.md), and [the verification readout]($PHASE1/persistent/verified-checks.log) are included.
The one-slot commands below run from the checkout root.

~~~bash
O=$PHASE1/persistent
"$O/run" check-receipts python3 -B "$O/verify.py"
"$O/run" standalone python3 -B "$O/portable.py"
~~~

The second command checks both patches and deliberately reproduces both failed guard controls.
It completed 11 and 24 patch-file tests without the prior experiment harness.
[A separate rerun]($PHASE1/persistent/closed-witnesses.log) reproduced all five witness, reduction and force records byte for byte in a fresh output directory.
[The full runbook]($PHASE1/persistent/RUN.md) explains the larger test sets and caller replays.

The local run began at 07:43:26 UTC on 2026-12-22 with a stop time of 09:28:26 UTC.
Through the [pre-seal check]($PHASE1/persistent/integrity.log) at 09:10 UTC, 200 batches used 153.70 seconds of child CPU and 174.2447 seconds of conservative allowance.
The longest admitted batch took 9.1501 seconds.
The final [checksums]($PHASE1/persistent/MANIFEST.sha256) cover the evidence except for the append-only meter and the checksum file itself.
Writing and verifying the checksums were also metered.
The [meter]($PHASE1/persistent/cpu.jsonl) records child CPU, admitted wall time, failed checks and a conservative charge for every batch.
The single low-priority slot, 45 s batch timeout and 185 CPU second ceiling were retained.
The only experimental files in the checkout are ignored scratch files under `artifacts/phase1/persistent`.
The pre-existing untracked directory was untouched.
The final read-only [coordination check]($PHASE1/persistent/coord-final.log) saw commit `38e33b92d94c68ce96c3c90715a6892daf056bcf`.
No installation, browser, rendering, commit, branch change, remote write or publication occurred.
