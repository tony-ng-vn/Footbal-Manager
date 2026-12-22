# Reject the integrated caller and retain the instantaneous solver for review

The bound ankle can share a real impulse with the ball and carry dry-turf load without inventing a rebound.
The integrated experiment still applies increasing pressure as an angled boot opens away from the ball.
It also stops an existing restart when two prescribed speeds become incompatible.
Keep the current game unchanged.

## What is worth keeping

The [independent solver patch](solver.patch) passes 15 tests from the reviewed base.
On 384 previously unused contact solves the largest normal return error is 1.50e-11 m/s, with no tensile reaction or excess energy.
It retains sideways recoil, grip, spin and signed external work, and releases immediately if the reaction would pull.
It requires a caller to supply the binding limit and does not enable the experimental integration by itself.

The [full experimental patch](full.patch) solves the 1 m/s zero-impact control.
The original counts at 1 through 64 equal cuts were 0, 1, 3, 7, 15, guard and guard.
The new counts are all zero.
The foot supplies 0.0193804413 N s and the drive supplies 0.0193804413 J.
Spin reaches 0.613125 rad/s.
Free and 2 mm partners both end at 0.993385620 m/s without motor work.
All nine dry two-boot schedules agree with the independent stop calculation, with worst speed error 3.94e-11 m/s and position error 3.29e-13 m.
The 0.1 mm case reaches the mechanical stop at 0.707344 ms and returns to the ball at 1.259861 ms.
Only the second instant is a ball collision.
An initial landing can transmit an extra reaction without another touch.
The 0.900577 ms pursuit return, real post impacts and whole-ball boundary order are retained.

## What prevents adoption

1. The fresh angled start 9887016 is the most useful failure.
   A is touching at 2.058103155 ms.
   Its cumulative impulse grows to 0.00607854 N s as the predicted gap reaches 19.966615 nm.
   All 255 adjacent open sample pairs in the 256-point check gain impulse.
   The last sample implies another 0.99810 N despite opening.
   The group sequence at 1, 2, 4, 8, 16 and 32 equal cuts is 6, 8, 9, 12, 18 and guard after 24.
   Adding 2 mm of travel removes the exception but leaves 10, 9, 9, 10, 12 and 16 groups.
   The [dense trace](dense.json) and [original callback histories](validation-candidate-fresh.json.gz) retain the later returns.
2. At recorded 9871301 step 47 the original fine-cut guard becomes one group at every split.
   The immediate turf transfer reduces x-speed spread from 0.001298 to 5.51e-8 m/s.
   The actual post-yield foot still overlaps by 7.01009 mm.
   The recorded post 9873724 now has 12 groups including five posts through all cuts.
   Five other development pinches and one other recorded start still change contact counts.
3. All 35 patch tests pass independently.
   The [broader check](regression.log) passes 115 of 116.
   At 52.339 m the stock restart still gets its initial strike and return, but step 67 demands both motion into a post at 2.0975 m/s and no inward motion.
   Both signs throw the explicit infeasibility error.
   The [captured velocities](restart-candidate.json) rule out a solution with both prescribed paths fixed.
4. The sprint into a player at 9887500 improves the worst end-step intersection from 9.73946 to 2.01147 mm.
   It still gives 88 unfiltered touch records in 0.65 s.
   The paired bypass gives nine.
   With 96 fresh starts across two arms, completed maximum speed drift falls from 0.190417 to 0.000466 m/s and maximum position drift falls from 1.40713 mm to 0.002205 mm.
   Guarded starts fall from four to one.
   However, the number of starts with any changed sequence or fault increases from 13 to 16.
   No signed or roster-order comparison differs within either arm.
5. The 4 m/s collinear reference collapses at 7.366563 ms.
   The model reaches joint pressure at 6.690149 ms with the correct final speed to 3.66e-9 m/s.
   It also shortens a finite 106-encounter sequence.
   It is not an exact collapse detector.

## Next decision

Review only the isolated unilateral response.
First require an integrated reaction to satisfy signed separation and terminal speed on the same actual curved ankle path.
Release it at the first force sign change.
Retain the 24-group guard, the real grazing return, the airborne 1.891 ns return, the 9887016 pair and all failed prefixes.
Separately test a carrier or body that can decelerate when the travel stop and a rigid post demand incompatible speeds.
Require measured power, momentum and no extra touches before reconnecting it to the match caller.
The reviewed shape and controller assumptions were held fixed here.
Do not tune on the starts just opened.

## Files and provenance

- [Detailed measurements](RESULTS.md), [derivation and sources](PHYSICS.md), [predeclared checks](PROTOCOL.md), [holdout split](VALIDATION.md) and [chronological feedback](feedback.json) distinguish measured results from modelling assumptions.
- [The standalone solver](solver.patch) and [the full failed caller](full.patch) each start at `fa0d8af952a83b95c6d4e3617247448be6d6aa90`.
  [The incremental patch](incremental.patch) starts at that commit plus [the original full patch](../full.patch) with SHA256 `2fae8736f28a48b1692120b1f0c9f2f67228480394f589c2a895d001ba8f63c7`.
  Forward, reverse and stacked bytes were checked.
  No old research files are needed to apply or test the standalone patches.
- [The frozen hashes](FREEZE.json) include the unchanged guard statements, which were compared to the reviewed source.
  [Portable tests](portable.log), [final focused type check](types-final.log), [regression failure](regression.log), [energy ledger](energy.json), [axial balances](axial.json), [paired comparisons](comparison.json) and [corrected audit](audited.json) are separate receipts.
  The original raw audit omitted vertical grip on single-boot pivot records and used a later normal for some entry rates.
  [The correction](RESULTS.md#observer-correction) leaves the original flags in place.
- [RUN.md](RUN.md) supplies commands and exact dependencies.
  The only checkout is `$EXPERIMENT_CHECKOUT`.
  The scratch code is in `artifacts/phase1/persistent/stop` under it.
  No tracked files, shared installs, other worktrees or older reports were changed.
  No browser, GPU, new session, push or publication was used.
- At the final checkpoint the [coordination head and checkout](archive.log) matched preflight.
  Work started at 12:06:51 UTC on 2026-12-22.
  [The batch ledger](cpu.jsonl) charges the larger of admitted wall and child CPU time plus per-batch reserve.
  Its charge before final verification was 97.9687 seconds.
  [The closing receipt](CHECKS.json) records the final cumulative charge, largest admitted batch and elapsed wall time.
  The shared single slot, memory and load tests were used throughout active computations.
  The first launcher expired in the queue before admission.
  The longer launcher TTL covers the queue only, with at most 26 CPU seconds and a 27 second admitted timeout per job.
  [SHA256SUMS](SHA256SUMS) covers all local deliverables except itself.
