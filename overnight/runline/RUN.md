# Reproduction and accounting

This local run used the assigned worktree on fa0d8af952a83b95c6d4e3617247448be6d6aa90.
It began at 08:44:52 UTC on December 22, 2026.
The original plan was recorded at 08:48 UTC and the diagnostic selection was locked at 09:07 UTC.
The experiments, tests and patch checks took about 39 minutes through 09:23:44 UTC.
Final writing and file verification brought the total to about 43 minutes, inside 108 minutes.
The role had one shared low-priority slot, no workers, no GPU, no installations and no persistent jobs.
Admission used the supplied slot.py through agent-process and the [go](go) wrapper.
The [meter](meter.py) imposes a 37 second timeout, a CPU limit at most 36 seconds and an overall admission ceiling of 219 charged seconds.
The [ledger](cpu.jsonl) includes failures and charges process CPU rounded up plus 0.10 s for every admitted command.
The final ledger at 09:28:09 UTC records 206.964 s of measured CPU across 102 admitted commands and a 217.216 s total charge including per-command surcharges.
The file check validated all 12 feedback records, the 39 distinct passing test names, both patch digests, the local evidence links and the original timing table.
No further experiment is authorized by this budget.

## Files

[The research README]($EXPERIMENT_CHECKOUT/research/phase1/runline/README.md) in [runline.patch](runline.patch) contains the complete portable sequence and clip schema.
[The smaller target patch](target.patch) is a subset.
Both patches keep all generated files, absolute paths and launcher scripts out of game source.
The two patches were checked in this checkout with a private temporary index and object directory.
The real working index and checkout were not reset.
[The script](patch.py) read the base tree, staged only the permitted files in that index, applied each patch, compared it to the working files, reversed it and verified the base tree.
The source edits remain local and uncommitted.

## Commands used

Commands ran from the assigned checkout.
The following uses the original directory names to identify the exact records.
For a future authorized reproduction, use a fresh metered allocation and empty output directory, with the original receipts mounted read-only.
Many data commands refuse to overwrite prior evidence.
The original meter cannot fund another panel.
The portable tests contain golden hashes even without the external archives.

```sh
root=$PHASE1
out="$root/runline"
lab=research/phase1/runline
deps=$REPO/node_modules
runline_node() {
  "$out/go" node --single-threaded --v8-pool-size=1 "$@"
}
runline_tests() {
  runline_node --test --test-isolation=none --test-concurrency=1 --test-reporter=tap "$@"
}
"$out/go" python3 -B "$out/archive.py"
runline_node "$lab/audit.ts" "$root/receipts"
runline_node "$lab/study.ts" anchors restore "$out"
runline_node "$lab/study.ts" example step "$out" 9886200 7 32 base
runline_tests "$lab"/*.test.ts tests/eleven-outlets.test.ts tests/small-player.test.ts
runline_node "$deps/typescript/bin/tsc" --noEmit --strict --target ES2023 --module ESNext --moduleResolution Bundler --allowImportingTsExtensions --erasableSyntaxOnly --skipLibCheck --types node --typeRoots "$deps/@types" "$lab"/*.ts
```

The receipts audit ran both before and after adding the hook.
The one-play example command is the short reproduction of the selection failure.
Its saved paired film was generated during the full step recheck.
The tests ran in stages as recorded in the ledger.
The first complete test run contained 36 tests.
The independent stop test then passed and the two expanded pressure and outcome files passed all six tests, including two additional pressure regressions.
There were 39 distinct tests, including 22 existing checks.
No claim of a release or a complete project test run follows.

To repeat only the record checks on the existing completed directory with a fresh allocation, run the following from the same worktree.
These read prior results without simulating another opening.

```sh
"$out/go" python3 -B "$lab/verify.py" "$out"
"$out/go" python3 -B "$lab/plays.py" "$out"
"$out/go" python3 -B "$out/confirm.py"
```

## Corrections preserved separately from original evidence

- The initial hook, continuation, lane and step negative tests remain in the red TAP files.
  A 0.62 m lateral offset originally expected to intercept was a real near miss.
  It remains in the test as a negative alongside the 0.52 m interception.
- The first paired trace audit lacked the preceding ball state when contact fell in substep zero.
  [The difference record](difference.txt) showed which field was missing.
  Retaining that boundary fixed the observation.
  The incomplete job did not write a panel.
- The original clock, boot and both anchor reports predate the separation of observer annotations from gameplay hashes.
  [The file audit](file-check.json) checked all raw film hashes and release proofs.
  Away 6's clock and both raw films differ from stock exclusively because of the pressure refusal at tick 96.
  Removing just that diagnostic field gives identical frames, choices and events.
  Current comparisons omit the proposal annotation only for the gameplay hash and leave it in the actual traces.
- The first replay check compared the raw choice to the engine's copied intent with an explicit undefined aim.
  Replay now uses the engine's copyIntent representation on both sides and checks the full observation history.
  A masked opponent can uncover a different track.
  The isolated flag is required for single-opponent interpretation.
- The final score added releaseRoom for the locked descriptive comparison after selection.
  Earlier rows lack that field and the earliest anchor pre field is scalar.
  No older record was replaced.
  The frozen file digests, per-release histories, 584 comparisons, all 244 unique paired launches and 16 activated restorations passed the final checks.

## Reading the data

Each paired compressed file contains the opening, its original event and read hashes and all named launch rows.
The prefix covers all original delivered beliefs and intents through the release tick, the prior event stream and state through the next decision boundary, including the receiver's first post-release observation.
The new delivery cannot be chosen by the variant.
Post-split agreement is checked on the film, events and full score when the original is restored.
Only the selected runner is switched on paired runs.
A local contact or restart ends its option.
Rivals always have the original sensor and unrestricted access to the same ball.

The scorer uses the actual motor at 120 Hz and the receiver body interpolated to the impact fraction.
The incoming axis is fixed after the release substep.
After a failed receipt, travel still describes the runner at the first other touch and earns no progress.
The earliest physical teammate and opponent contacts are both present, even when they occur after another contact.
The next deliberate action needs a real pass, carry or shot strike with a live swing and aim.
A referee stoppage censors the window.
A simultaneous event cannot receive clean credit.
The earliest control diagnostic is kept separate.
A gift means team first contact by a player other than the original passer followed by an opponent deliberate play.
A forward gain is at least 1 m on a named first hit and is useful only if the team then plays next.
The approach is evaluated on the fixed axis 0.60 to 0.20 s before first contact.
All windows end four seconds after the original release, including slow contacts and missed swings.

The CSV keeps each assigned runner and arm, not a pool of completed passes.
Attempts is a count of receive decision ticks on the way to first contact.
Swing attempts are separate continuous nonzero swing episodes over the entire window.
The compressed rows also preserve raw strikes, post-substep ball velocity, actual instantaneous speed, initial motion, free paths, uncertainty flags, marker sightings and pursuit responses.
The [clip index](clips/index.json) links to compact display records only.
No display value entered a decision.
