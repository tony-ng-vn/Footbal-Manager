# Which evidence to use

The numbered rounds in [feedback.json](feedback.json) are chronological.
Early root-level logs and source snapshots are intentionally retained so that a rejected physical rule or a failed measurement remains inspectable.
Use [results](results) for the selected historical rerun and [fresh](fresh) for the unopened starts.
Use [projected-controls.txt](projected-controls.txt) for the final synthetic grid.
This note corrects descriptions and measurement issues without editing an original record.

## Rejected responses

1. The first projected Newton implementation in [trial1.mjs](trial1.mjs) opened 34 free shoes but only 30 prescribed ones.
   Two trials gained kinetic energy and eight had positive tangential work in at least one phase.
   A Poisson variant reclosed six.
   [Variants](variants.mjs) and [second trial](law2.mjs) retain the comparisons.
2. Joint compression with energetic return, continuous crossing search and a separate driven reaction could solve the first geometry.
   It cost both chosen 9867832 transfers, both lateA 9868524 transfers and four 9868602 responses across active and earlier arms.
   It also changed 20 return decisions and four active movement prefixes after the strike.
   The 2436 paired completions in that trial would have been misleading without measuring those losses.
   See [lost opportunities](loss.txt), [joint source](joint-source), [earlier decision](WAVE.md) and the source snapshots from rounds 3, 4, 6, 8 and 9.
3. Propagating into an initially resting plane retained the transfers.
   A fallback to the full joint rule made jumps of 2.128, 2.856 and 2.435 m/s in the angle sweeps.
   [Wave](wave.txt), [fallback](fallback.txt) and [variant loader](variant.mjs) preserve this comparison.
   The passive correction in [pressure](pressure.txt) then left both 9867857 cases with neutral first derivatives and inward curvature of about -2.32 and -2.25 m/s^2.
   A zero rate alone did not license a continuation.
4. Reapplying the previous pitch bounce setting to a much weaker second compression consumed 94.68 J against a 94.56 J near allowance and failed on another path.
   The new compression approached at 0.594 m/s.
   Applying the existing settling rule to that current rate gives no pitch return.
   The bearing recovery may spend only the loss from its own normal compression.
   The [first recovery log](recovery.txt) loaded the wrong hook order and repeated an earlier response.
   [Recovery 2](recovery2.txt) and [recovery 3](recovery3.txt) contain the effective comparisons.
5. With shear self-amplification, an approach of 1.71e-8 m/s on the later right 9867857 event produced a 0.0564 m/s velocity change.
   The additional shear budget from the normal problem without shear reduced this to 3.00e-8 m/s.
   Compare [unbounded](graze.txt) and [bounded](graze-limit.txt).
   A final narrow failing test exposed five oblique inputs where a recovery compressed the pitch again.
   A terminal passive reaction now absorbs that closure or returns a fault.
   See [grazing failure](graze-red.txt), [terminal failure](projection-red.txt), [terminal result](projection-check.txt) and [final targeted tests](final-check/tests.txt).

## Corrections to readers and reports

- The number-like match in the first plan is a hexadecimal substring, 609770f9879876c803, in the stock and work compression records.
  The relevant block is 9879000-9879999.
  The earlier wording about 979 was a transcription error.
  [Before freeze](coordination-freeze.txt) records the range check.
- [controls-err.txt](controls-err.txt) used an input name without the .json extension.
  The corrected control reader explicitly names the archived input.
  The deliberately failing knot check was followed by [check-green.txt](check-green.txt), whose assertion required an exactly zero fraction.
  The event was within 2.23e-16 of zero.
  [check-knot.txt](check-knot.txt) and the final test check the event count, explicit stop and numerical tolerance.
- The original 9867816 fixed timing records had 11 and 25 raw entries.
  The screened encounter replay reached only three before a simultaneous-contact stop.
  [tail.mjs](tail.mjs) and [tails.txt](tails.txt) verify the raw timing paths separately.
  The earlier invalid boundary still governs credit.
  The old raw miss label included four cases with no complete opportunity.
  The live comparison uses 64 completed misses in both versions and retains the nominal counts in the tally.
- The earlier root offset report counted only sequences exactly equal to AB.
  That omitted three ABA returns.
  The corrected [offset check](results/late.txt) requires the actual A then B prefix and keeps any following A.
  Seven B crossings were restored in the same step.
- [history-run.err](results/history-run.err) came from a weak-input diagnostic attempting to read a rejected null output.
  The history, ledger, splits and sensitivity had already completed.
  [weak.mjs](weak.mjs) now reports the cutoff before any continuation.
  The [weak results](results/weak.txt) and [skin check](results/skin.txt) were then run separately.
  The earlier weak and ordered-control files predate terminal projection.
- [The first package check](package.err) failed an ASCII condition when a moved existing comment retained a multiplication symbol.
  Changed lines in both final patches are ASCII.
  The final verification checks added lines and complete new files, leaving pre-existing text alone.
  The [final suite](final-check/checks.txt) and [proof](package-proof.txt) are for the delivered bytes.
- After the freeze the original [independent reader](independent.py) stopped with [a missing player label](fresh/verify.err).
  The bracket exporter had read person.id instead of the id in the configuration.
  [independent-fixed.py](independent-fixed.py) supplies the missing labels in memory from each frozen arm definition, checks the pose count and any stored IDs, and verifies every marker label and event against the saved states.
  It cannot change the starts, clock, poses, impulses, verdicts or sealed code.
  The exact original reader, failed output, sealed inputs and trial files are retained.
  [The corrected audit](fresh/verified.txt) covers all 768 arms.
- The later-exit comparison, cycle audit and CSV exports follow the freeze.
  They are additional diagnostics on existing records and never feed a decision or change a score.
  The [summary cross-check](receipt.py) reads stored evidence without starting a solver.
  The [control extract](anchors.py) joins original and final records by input, side, arm and version.

The stop cases, timing flags and skin discrepancy are physical or modelling limitations.
They remain present after the reporting corrections.

## Closing check

The [last read-only coordination check](coordination-final.txt) at 10:11:49 UTC still showed ten disjoint reservations and no contact or broadcast instructions.
An additional match now appears in the parent [closing receipt](../receipts/closing-contact.json).
Its [reader](../receipts/closing-contact.py) counts these already saved trials and lists exactly the four recovered draw numbers.
It samples no additional starts and was absent from the pre-freeze range search.
The receipt counts 192 side-specific rows for the 96 new draws.
Neither the parent receipt nor its reader is a frozen input or a prerequisite for running the solver.
