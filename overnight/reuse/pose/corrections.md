# Review corrections and scope

The initial command named baseline and the one named r0 expired waiting in the low-load queue.
The admitted baseline is base.json.
The queue now has its own launcher allowance.
Each admitted job has a separate 30-second wall alarm and a 26-second CPU cap.
The limiter and pressure checks are unchanged.
A short initial red test lacked the as-yet-unwritten geometry module.
Later the test for refusing raw fields failed before its serializer was added.
No private row was passed to the file writer in either red test.
These are setup records outside the measured passes.

The exposure sensitivity in r12.json counted all selected tracks when constructing its leave-one-out groups.
One brief game track had no retained shoulder pair and therefore removing it could not affect the estimate.
The final tool counts only tracks that actually contributed a usable shoulder comparison.
This does not change the primary selection, score or thresholds.
The final files also report median speed mismatch on the surviving pairs of each metric.
They check all 29 source joints per detected pose, protect the aggregate serializer against raw identifiers and coordinates, and exercise the 5 m off-ball exclusion.
Use the final files for counting support.
The earlier feedback and files remain available to audit these changes.

In stock.json the sensitivity has 16 contributing brief game tracks, compared with the 17 selected tracks before the mask.
Its min and max leave-one-game-track-out medians remain 37.757694 and 51.276562 degrees.
The original posed game hash and the eight-window result agree with the earlier measurements.

The validation-exchanged decision in the running log is about retaining the stock animator in the game.
Only the experimental suppression of its glance is rejected.
The follow-up on request timing is exploratory and does not reopen either reserved input for tuning.

The exploratory request check began with the missing requests module and a later failing test for a missing destination projection.
The final 22 focused checks include both and passed together.
The additional files remain separate from the original 12 frozen files.
Use pose-complete.patch as the sole current patch.
The observer versions with and without the destination statistic agree exactly on all shared fields.
The 23 entries reported by audit-complete.log preceded the final verification entry itself.
