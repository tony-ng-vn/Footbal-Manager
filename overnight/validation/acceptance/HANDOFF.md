# Keep Joint as a separate mechanical revision

The seven frozen files passed the independent mechanical checks.
Both movement screens failed.
Leave gameplay and historical results on their original versions.
There is no evidence here for more realistic football, accepted movement or safer receiving.

I opened 12 starts, 9841000 through 9841011, after locking the tests and thresholds.
The other 88 remain sealed.
All 48 paired one-minute contexts completed with the two prespecified opposing plans and reversed ends.
All four paired uninstrumented repeats reproduced the recorded outputs exactly.
There were no missing or replacement trials.
The [reserve record](RESERVE.md) supersedes the unopened status in the older handoff for these 12 starts only.

## The smallest failure and its consequence

For home-9, use a 2 m private line, -3 m plan shift, 0.38 m forward ball coordinate, slide 0.7 and front depth 0.39875 on a 105 m pitch.
The role exactly reaches its one-metre cushion.
Rounding puts the old value 3.55e-15 m past it and moves the request from x = -1 m to x = 0.4 m.
Joint removes the spurious 1.4 m shift and retains genuine checks beyond the line.
The [exact examples](r3-minimal.json) include an unchanged failure behind the origin.

On the original paths, Joint corrected 16,224 false comparisons in 266,162 eligible observations and kept all 3,050 genuine checks.
Of the 10,375 changed commands, eight ended at the recording boundary and 4,158 moved the body at least 1 cm differently in the next 50 ms.
None of the 10,367 measured substitutions changed an immediate contact.
No substituted player registered a touch during the tested interval, so receiving safety remains untested.
On the joint paths the independent reverse comparison found 15,783 false old checks and zero incorrect new ones.
These are the same 12 starts.

The ground checks preserved all 75 original match calls and corrected all 54 analytic settling splits.
The private forecast removed 36 residual velocities while retaining every position and all 132 earlier velocities in 276 queries.
The existing negative-depth branch still missed 12 of 126 additional synthetic cases in both versions.
The old 2v1 witness at 9860124 still loses receiver control on the new trajectory.
See [the independent probes and failures](MECHANICS.md).

## A better number can hide worse football

Against compact, quiet returns fell from 122/1,045 to 112/1,090, yet assisted cover fell from 19/63 to 16/55.
Neither plan halved median returns.
Quiet turn rates rose against both.
Zero settled losses matched on the same preceding state, leaving the paired 0.20 s delay unknown.
All 48 pass strikes from identical opening sequences retained the same next-contact category.
Later event sequences diverged in every context.
The old away-9 goal at 58.695 s in the reversed advanced 9841009 opening disappeared after an early trajectory split.
Attributing that goal to any single check would exceed the evidence.

Supersede direction counts as the test for this repair with the exact same-view comparison, then report the delivered command, achieved step and actual contacts.
Retain the old movement measures as separate checks.
Next, use fresh development deliveries with a defender closing on the corrected runner and require actual first-touch exposure and a matched recovery.
Keep the remaining reserve sealed.

[Detailed results](PANEL-RESULTS.md) include all plans and directions, contacts, adverse outcomes and limits.
The [48-row ledger](contexts.csv), [frozen report](panel.json), [Python cross-check](fractions.json), [raw records](data), [protocol](panel.md) and [feedback](feedback.json) support that reading.

## Local delivery

The checkout is $EXPERIMENT_CHECKOUT on t3/phase-1-independent-movement-benchmarks at fa0d8af952a83b95c6d4e3617247448be6d6aa90.
The new source lives under research/phase1/validation/acceptance.
No gameplay edits, commits, pushes, subagents, browser, new installations or 90-minute runs were made in this cycle.
The exact [frozen input](../../Joint.patch) has SHA-256 9807311a9cdc2d7d9c83647897669b70e5308f266b6550cdf909970b3ba1bad7.

| Starting point | Choose one patch |
| --- | --- |
| Clean fa0d8af with the candidate and validation wanted | [Full patch](full.patch) |
| Clean fa0d8af with independent validation only | [Standalone validation](validation.patch) |
| Joint.patch already applied | [Increment after Joint](after-Joint.patch) |
| Original validation files already present | [Only the new validation files](only-new-tests.patch) |

Standalone validation and the increment after Joint are byte-identical because they touch only research files.
The full patch starts with the original intact Joint.patch.
Both application routes produced tree a56c8476809f16c3a2dbc0ff795b015d85373ce6 and reversed exactly in a private index.
The [package receipt](pack.json) lists every file and digest.

Run the following from the repository root to verify the stored evidence without opening any start.

~~~sh
bash $PHASE1/validation/acceptance/verify.sh
~~~

[The clean-state verification](final-offline.json) reconstructed all 34 validation files and both 155-file snapshots and reproduced both reports byte for byte.
The supplied tests failed four times on the old source and passed 34/34 on the candidate.
The first adjacent test run lacked three original checkpoints.
After restoring only those fixtures in the private exports, 40/40 passed.
The [source checkpoint](checkpoint.log) reverified the frozen files and the original shared registration.
The work began at 11:30:33 UTC on December 22, 2026.
The clean-state check finished at 12:13:53 UTC with 124.72 metered CPU seconds used.
See [the serial resource ledger](cpu.jsonl) for the final accounting including packaging checks.
