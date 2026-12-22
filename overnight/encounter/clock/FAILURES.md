# Failures and limits

## The original comparison

Every [archived gain](round0b.json) over fixed used tick 5 after rejection of tick 4.
The four keys are 9868500, 9868508, 9868524 and 9868818.
On their right-hand private paths the ball was still 5.279, 6.968, 11.365 and 14.614 mm from the corresponding skinned boot when the marker responded.
None of these original gains supports an independently verified clearance.
The [48-branch challenge](round4.json) deliberately concentrates on problematic cases.
Its failure rate cannot be generalized to the new starts.

The original fixed path for 9868800 Right chose A's right toe near 0.743799 s.
At that point there was still about 9.529 mm of space.
On the independently advanced incoming path B's left boot arrives near 0.793293 s.
The marker response at the earlier instant terminates the physical claim.
The later projected contact cannot replace it.
On 9868824 Right fixed there is no marker contact, but A's boot enters near 0.845240 s.
The left mirror reproduces both categories.
Each category is one underlying draw.

## The missed second touch

On 9868816 Right the original free-flight shoe reader locates B's boot near step 86.052878.
The observed old marker impulse at 0.717415212 s is already about 3.006 mm inside that boot.
This is the first physical discrepancy, so no player can earn credit from what follows.
The marker model independently misses the next inward entry in its own residual interval.
Its exact chord gives 0.717466138329 s, 50.925864 microseconds after the single B response.
The 16-piece integration gives 0.717466226225 s.
Either precedes the next recorded impulse at a marker penetration of 29.280 mm.
The [original one-step witness](../solver-witness.json), [independent arithmetic](../solver-witness.txt), [new raw evidence](round4.json) and [regressions](tests2.txt) preserve both cutoffs.
A positive response in the first part of a 120 Hz step cannot clear a second occupied foot.
A future solver would need to order the next entry over the remaining fraction and address simultaneous surfaces before the continuation can be credited.
No corrective impulse was attempted here.

## Two millimetres do not guarantee a release

A numerical first-arrival tolerance and a verified outward path are separate questions.
On 9868525 Right chosen the skin overlaps by 1.600 mm at the marker impulse.
The stricter test stops at the earlier bracket because there is no independent outside witness at handover.
On 9868801 Right retry the separation is about 0.409 mm and the remaining fraction and subsequent actual path pass the outgoing scan for B.
The [24-row refinement](round6.json) used two half-steps, twice the padding and depth 23 for the first incoming scan.
Both signs of the discrepancy matter.
A small positive gap within the agreement threshold is still an approximate response, and the negative side is conservatively censored.
This asymmetry is recorded separately from the symmetric compatibility check.
Neither test measures tissue deformation, support forces or possession.
Full material skating over a plant can exceed the short contact window.

## Harness corrections

- The first [archive check](round0.log) failed on a missing JSON key for an unset camera field.
  Serializing both configurations identically fixed that comparison.
  All [256 original hashes](round0b.json), recorded states and cutoffs then agreed.
- The first [regression run](tests1.txt) used literal equality between division by 120 and multiplication by its reciprocal.
  One left-side result differed by 1.11e-16 seconds.
  A 1e-14 second assertion tolerance now covers that comparison only.
  The simulation, scan and contact tolerances did not change.
- Launch attempts for [ordinary batch zero](fresh-ordinary-0.txt), [wide response batch one](fresh-responseWide-1.txt) and [its next admission](fresh-responseWide-1b.txt) spent their available outer time waiting in the shared queue.
  Each exited before the payload began.
  The accountant records exit 75 for that case.
  In a [separate queued attempt](fresh-responseWide-1c.txt) the 39 second outer launcher expired before a child accounting record or batch appeared.
  The slot was still occupied by another job and none of its processes were touched.
  A [fourth wide queue attempt](fresh-responseWide-1d.txt) had 5.49 seconds available and skipped its payload under the initial eight-second admission margin.
  The first ten batches had taken under five seconds each.
  For the final two batches, the minimum remaining allowance was six seconds with the same 39 second outer limit.
  Both [the delayed batch](fresh-responseWide-1e.txt) and [the final batch](fresh-responseWide-2.txt) completed with the identical seal and arguments.
  The [first repeat attempt](repeat-response-0.txt) also waited out its admission margin.
  The [completed repeat](repeat-response-0b.txt) reproduced the original bytes.
  These are scheduling receipts, not additional trials.
- The [first final table check](evidence-first.txt) found a missing zero in the slower release row.
  The recorded comparison had zero joint successes and 24 joint failures.
  The Markdown row now contains both cells.
  No recorded score or source file changed.

The [sealed protocol](selection.md) fixes the distinction between marker-only output, compatible first response and the stricter continued path.
Every conditional event after a cutoff is diagnostic only.
The [cutoff table](report/cutoffs.csv.gz) retains the first incompatible boundary and its distinct component witnesses, in seconds and fractional physical steps.
