# Evidence and reproduction

The [handoff](HANDOFF.md) gives the decision.
The [protocol](protocol.md) recorded the controls, negative and four further tests before the focal measurements.
The [selection](selection.md) and [freeze](freeze.json) fixed the controller and grading at 13:13:53 UTC, before evaluating the other passages.
The [feedback log](feedback.json) contains rounds 0 through 19, including failures.
The [command ledger](cpu.jsonl) ends with the historical route repeat at 13:22:44 UTC.
The individual log names are the job names in that ledger.

## Scope

The assigned worktree was $EXPERIMENT_CHECKOUT on t3/football-52-can-a-deliberate-step-reach.
HEAD stayed at fa0d8af952a83b95c6d4e3617247448be6d6aa90.
The coordination ref matched 38e33b92d94c68ce96c3c90715a6892daf056bcf at freeze and handoff.
No existing tracked files, main checkout files, dependency installations or game behaviour changed.
The only added checkout files are the 15 uncommitted research files under research/phase1/step.
No match beyond the selected prefixes, new seed, browser, GPU, remote job, push, publication or full shipping suite was used.

The [patch proof](patch-proof.json) verifies a clean application and reversal with a temporary Git index and object store.
It checks whitespace, every added path and all extracted bytes.
The [patch](step.patch) has SHA256 a79a578766205cf4ab2b997a25d3d1db536ac5b1a9c761e6891ce6cc526aba22.
The applied tree is 9b6a1d5d66f0c4261ad66678a117bb51e434fa9c.
Reversal returns ef7f01f3cab20abdf0a924141ab701ee23ce8f15.
Keep the evidence folder with the patch.
The archived inputs, run wrappers, local verification scripts and logs intentionally stay outside the checkout.

## What was reused

- [The source loader](source/research/phase1/step/archive.mjs) checks the pinned [predecessor patch](inputs/later/later-full.patch) and all 41 [source hashes](inputs/later/freeze.json) before resolving those research modules in memory.
  It restores the original mirrored fitted action and interpolates its own clock.
  There is no ball target for the animator.
- [Feet](../feet/follow-through/HANDOFF.md) supplies the physical gate, fitted movement and material support criteria.
  [Timing](../timing/HANDOFF.md) motivated the additional previous-phase veto.
  [Encounter](../encounter/HANDOFF.md) motivated another fresh request after refusal and the independent limb screen.
  [Shoe](../shoe/HANDOFF.md) motivated testing actual material separately from the marker and vetoing competing surfaces.
  [Receive](../receive/HANDOFF.md) motivated checking velocity from prior sightings and withdrawing delivered inputs.
- The [controller](source/research/phase1/step/control.mjs) only reopens the rejected request latch.
  The actual support check remains mandatory for credit.
  The [observer](source/research/phase1/step/study.mjs) uses the original motion, including the 2 mm plant threshold and recovery above 124 mm translation or 1.05 rad rotation.
  The material comparison keeps the 2 microsecond ambiguity and 0.05 mm competing-surface checks.
  A disposable copy of the contact state tests the existing impact law for a closing entry.
  No output of that test changes the incoming path.
- The archived 2201 receipt is sufficient for both 2201 incidents.
  The original table lacks the other substeps.
  The reader compares stock and instrumented 7, 4 and 4 second prefixes for 2203, 2204 and 2205, including spin and exact historical event order.
  Only the pre-impact decision prefix and original flight reach the observer.
  [Independent route coverage](results/route.json) is deliberately null where the older route archive lacks the two source samples.
- The [support check](source/research/phase1/step/support.mjs) compares identities of retained anchors and common low vertices.
  The [supplement](stance.mjs) inspects the actual fraction and 50 ms before entry.
  The longer centered test is unavailable at a stop.
  Whole-chord speed and braking use the two endpoints already prescribed by the current command.
  They cannot establish physical feasibility after contact.

## Checks and retained failures

The [initial missing-module failure](checks/red.txt) preceded the implementation.
All [seven focused tests](checks/focal-tests.txt) and [their extracted-source repeat](checks/repeat-tests.txt) passed.
The [cross-check](checks/repeat-verify.txt) independently checked all 25 arm records.
Each of the five panels matched its saved JSON byte for byte from the [extracted patch](source/research/phase1/step/README.md).
The observation masks, three stance checks, finer sweep, movement audit, mesh witness, release-pair refinement, route coverage and patch verification also repeated.
The raw reports remain unchanged where the [motor count correction](CORRECTIONS.md) applies.
The [comparison](results/corrections.json) allows only those four changes and verifies every other field.

1. The [first release assertion](checks/arm-crossing.txt) required all whole-player boxes to separate.
   The two number 9 boxes overlapped.
   [All 1,286,416 candidate face-box products](results/release-pair.json) separate over the first clipped affine interval.
   The separate later arm intersection remains.
2. The [first fresh prefix](checks/grade-approach.txt) stopped before simulation because Node tried to resolve two late observer imports after the in-memory loader closed.
   A [pinned resolver](loader.json) supplies only the URL of the already cached module to those two imports.
   It changes no source, decision or threshold.
   The original frozen source and the earlier focal and short results passed again with that resolver.
3. The [initial package check](checks/package.txt) counted text inside the loader as a patch header.
   Counting only line starts fixed the check.
   The [second patch proof](checks/repeat-patch.txt) matches the first successful proof.
4. The first repeat's outer display command used a read-only shell variable.
   The underlying seven tests had already completed successfully, as shown by the saved TAP results and zero exit in the ledger.

## Reproduction

Use this checkout root at the reviewed base and the supplied step directory, Node 24.13.0 and the existing Three 0.187.0 installation.
The repeat wrapper uses the extracted source and verifies the saved reports without replacing them.
The shared limiter and agent-process must already be available.
Use a single check at a time under a valid local authorization and the remaining budget.

```sh
S=$PHASE1/step
bash "$S/repeat.sh" verify
```

For a specific repeat replace verify with one name from this table.

| Names | Scope |
| --- | --- |
| tests, patch | Seven focal tests or private-index patch checks. |
| focal, short, approach, home, away | Five arms from one selected incident. |
| sight-focal, sight-approach | Remove actual delivered readings while keeping the motor fixed. |
| corrections, audit-focal, refinement | Original reports and timing bound, fitted motion, or all-player finer sweep. |
| arm-crossing, release-pair, route | Native hand and arm witness, clipped release or earlier archived sighting checks. |
| stance-focal, stance-home, stance-away | Finer material check, actor-only delivery and causal pre-entry support. |

[The runner](run.sh) sets one worker, low priority through the shared slot, a 125 second outer queue limit and the existing dependency location.
The payload [meter](meter.py) admits at most 13 seconds per job and charges the greater of elapsed and CPU time plus 0.20 seconds.
The 75 second assignment includes a reserve above the meter's 72 second ceiling.
The original trials and repeats charged 59.689756 seconds.
After the interruption the user requested completion.
Only documentation, packaging and integrity checks resumed.
The final seal runs through the same slot with a separate two-second hard limit and an additional 0.20 second allowance.
[Resource accounting](resources.json) records both amounts.
[The manifest](SHA256SUMS) covers every delivered file except itself, including this guide, the handoff, the patch, the frozen copies, original failures, logs and inputs.
A later authorized repeat appends only to a separate repeat-cpu.jsonl outside the sealed evidence.
