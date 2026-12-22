# Corrections and retained failing evidence

The first reservation search found a second match besides the assignment.
The [original log](reservations-initial.txt) is retained.
Reading the timing reservation script showed that the match was the exclusive upper bound for timing.
The wider check over text and JSON Lines then passed and the full patch was applied once.

The [initial test](red.txt) failed because the two-player module did not yet exist.
The [development step replay](round9.txt) later exposed a real missed recording detail.
On 9868002 Right fixed step 115 the free chord reaches B's left toe but the actual state at the predicted instant is separating.
The original shared code advances flight to that instant and through the remainder without applying an impulse.
Treating this as one unsplit flight changed the last few decimals.
The [independent reproduction](rejected-sweeps.txt) and [focused failure](separating-red.txt) led to logging the rejected split and verifying the false return of impact.
The [regression test](separating-green.txt) and [replay](round9b.txt) passed.
The change does not add a force, change an endpoint or restore validity.
The same trajectory already became invalid at step 98.

The full sight opening makes a stride contact in the first interval.
The original rig checker declined the whole test without three previous samples.
The optional measurement on validation and exports now checks the same two endpoints in this case and leaves the longer screen unknown.
The original development records and single-player scorer retain the old missing value.

The first arm intersection probe gave a path ending in .ts.mjs.
It was corrected in the local probe and run again.
The [triangle witness](mesh-witness.txt) invalidates the illustrated side-by-side exchange before either foot meets the ball.
The initial nine rounds are retained as raw development diagnostics.
Subsequent work explicitly labels the articulated screen and keeps these earlier measurements separate.

The pilot in round 12 predates the non-boot ball veto.
The round 13 inspection found 13 previously plausible paths with ball and limb uncertainty in its smaller sample.
The final [pilot retest](round18.txt) supersedes that tally, removing 47 clean paths across 512 without changing any of the 763 impulses.
The initial stress and close-development counts stay labeled as preliminary.
Use only the sealed groups for inference about the registered question.

The round 15 console print of zero missed B entries checked only the outer reason.
The independent refinement was a fraction of a microsecond earlier than the chord witness on seven such paths.
The [regression failure](residual-red.txt) shows the overwritten witness.
The final record keeps the exact chord, the subdivision, its physical cause and the earlier cutoff independently.
It tests inward returns even on the same marker after impact.
The [matched repeat](round16-compare.txt) shows the seven, including one that never reaches a 2 mm depth.
The full 126-case comparison had no clean gains or losses.
The 0.412 mm example develops a later deep failure.
The separate 1.156 mm example never does.
Neither second touch is admissible.

The initial 25 replay clips expanded to 33 with the additional paired offsets.
The only revised field on the original trajectories is measure, which now preserves the two diagnostic times and the pre-veto flags.
The [version-one metadata](replay-v1.json.gz) holds those prior fields and prior references.
The [archive check](archive.txt) recovered the initial compressed archive hash before replacing the files with the expanded version.
The earlier check used the same recovered trajectory data.
The [deadline diagnostic](deadline.json) is separate from this change and from the registered trial.

The initial replay test also failed before the reader existed.
Its [first pass](replay-1.txt) followed the archive implementation.
The first CSV generation used side twice when joining the draw mirror and the anatomical striking leg.
The [failed run](totals.txt) is retained.
The [corrected run](totals-2.txt) exports side for the mirror and contactLeg for the actual striking foot.
No simulation ran in the reporting script.

The earlier 49-clip checks cover 33 development and 16 selected held-out examples.
The [final readback](independent-all.txt) and [reverse checks](replay-proof-all.txt) add nine archived arms of the same held-out failure.
The seven omitted A-to-B entries in the development offset challenge are a directed subset.
Including reverse order yields ten opponent entries there.
The six held-out opponent entries are separately identified in [the residual list](residuals.csv).
Those are all controls or mirrors of a single draw.
The earliest-boundary census is unchanged.
