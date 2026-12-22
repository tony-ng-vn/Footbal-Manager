# Reproduce the decision

## Scope and receipts

The only candidate for delivery from this study is [delivery.patch](delivery.patch).
Its SHA-256 is 52b1193f9b0272ecda77bb695a5cd175a0189dd8db0c70a77f615618be2f0099.
It adds 20 research, test and instruction files under research/phase1/delivery.
There are no engine edits, bundled candidates, generated data, installations, commits, remote writes, browser tests or changes to the original checkout.
The assignment uses branch t3/football-15-does-a-more-accurate-pass in $EXPERIMENT_CHECKOUT.
HEAD is fa0d8af952a83b95c6d4e3617247448be6d6aa90.
Read-only [coordination](coordination.txt) was unchanged at 38e33b92d94c68ce96c3c90715a6892daf056bcf.
No delivery instruction there superseded the local assignment.
The pre-existing untracked .entire directory was left alone.

The [turf handoff](../turf/validation/HANDOFF.md) supplies turf.patch, SHA-256 bc002bea0cf22eda06ab6b48827e6e9075fa8df6b5faaa755cc6d5b799bc44d4.
The [forecast handoff](../reach/interpolation/HANDOFF.md) supplies reach.patch, SHA-256 5d16dc217f8f1e22fdd3a076ff1470bf8b86cdcbb273ba922a2a77329a7eac1f.
The [original interaction plan](../receipts/ground-reach-plan.md), [comparison script](../receipts/compare_ground_reach.py), [sequence rule](../receipts/sequence-selection.md) and [earlier totals](../receipts/ground-reach-01/summary.json) were read-only replication inputs.
The independent exporter checks both patch bytes before extraction and checks reverse application.
The four independent trees under artifacts/delivery/arms come from the same pinned Git archive.
Its SHA-256 is bcfb6abec6a64fa002f7329713a109fbbc1a9b55a9072d3bf1dcb1465ad48971.
It contains the original src, package.json and tests/turf.test.ts needed for the patch.
[Freeze v2](freeze-v2.json) includes the four different source-tree hashes, the decision files and the full research source inventory.

The [source brief](../SOURCES.md) led to two concrete measurement choices.
[Spearman's pitch control model](https://static.hudl.com/craft/downloads/SSAC2018_Beyond_Expected_Goals.pdf?mtime=20180327111214) motivated separating arrival, the 0.2 s control diagnostic and the next commanded action.
[Accessible space](https://github.com/jonas-bischofberger/accessible-space) motivated measuring attacking progress as well as completion.
No external estimates, data or model are used by the simulation.
Open metres use a simple observed distance cutoff.

## Fast inspection

Use the assigned checkout root and the existing exchange.
The saved CSV and the gzip JSON tapes need no private dependencies.
The independent recount verifies the release denominator and first-contact, first-control and next-action times, then loss, completion and signed progress.
The report separately verifies stored row digests, identical initial states, complete pairs and the absence of censored primary actions.
The index in a case command is a zero-based event index.
The first two commands below only read recorded passages.
The last two use the complete saved confirmation without simulating anything.

```sh
P=$PHASE1
D="$P/delivery"
R=research/phase1/delivery
S=artifacts/delivery
"$D/node" "$R/case.mjs" "$D/openings/2204-stock-plus-both.json.gz" 13
"$D/node" "$R/case.mjs" "$D/challenge-1/9865201-low-minus-both.json.gz" fork
"$D/run" python3 "$R/recount.py" --manifest "$D/confirmation.json" "$D"/final-[0-3]
"$D/node" "$R/report.mjs" "$D"/final-[0-3] | cmp - "$D/confirmation-result.json"
```

Append the arms directory as the last argument to a case command to rerun the simulation and verify its exact sequence.
The same report command on final-1 through final-3 gives strict-result.json.
The [reading tables](EVIDENCE.md) and [interception analysis](AFTER.md) explain the names and denominators.
The [raw CSV](passes.csv) joins back to the original tapes through file and event.
The raw recordings include control events and physical contacts from the 120 Hz engine at their original times, with the 20 Hz command in force at impact.
Ball positions include the actual first frame after every release and samples every five ticks on the still untouched segment.
When another impulse intervened before that frame, 41 releases have an empty uninterrupted path.
Their recorded impact times, positions, outgoing speeds, subsequent impulses and post-impact frames remain available.

## Rebuild from a clean application

[The packaging log](package-v2.log) records a clean index check, reverse check, application in empty ignored scratch, file comparison, focused tests and both minimal examples.
The [packaging script](package-v2.sh) is the historical one-time builder.
It refuses to overwrite its existing output.
For a new check, set a fresh unused scratch path under artifacts within this checkout.
The following checks do not apply either candidate to the checkout.
The README in the applied patch contains the complete serial commands for independent engine exports, 18 tests, historical screens, matched replays, validation and confirmation.
Regenerating matches requires its own authorized resource allowance.
Replicating the manifest does not create fresh confirmation.
The original budget is nearly spent and its wrapper stops issuing work at the working cap.

```sh
test "$(git rev-parse HEAD)" = fa0d8af952a83b95c6d4e3617247448be6d6aa90
"$D/run" git apply --check --cached --whitespace=error-all "$D/delivery.patch"
ceiling="$PWD/artifacts"
copy="$ceiling/delivery-reproduction"
mkdir "$copy"
(cd "$copy" && GIT_CEILING_DIRECTORIES="$ceiling" "$D/run" git apply --whitespace=error-all "$D/delivery.patch")
cat "$copy/$R/README.md"
```

Run the README commands at the checkout root with R set to the applied research directory.
Use a different unused directory for the exported arms and generated observations.
Each run uses Node 24.13.0 single-threaded with one V8 pool slot or standard-library Python 3.
The shared [limiter](../slot.py) and [launcher](run) serialize admission at low priority, including the tests.
Never run a full suite or repeat a denied admission under this low-load assignment.

## What failed and what was checked

- The first export omitted a pinned test file required by turf.patch.
  The [setup note](setup-failures.txt) records the failed extraction and correction.
- The first replication incorrectly mixed the historical opening cutoff with a four-second action clock.
  A pass at 25.565 s reached its next foot 4.158 s later.
  [The retry](openings-v2.log) preserved both definitions.
  All 24 prior 15 s event digests and both anchors' additional state and coach digests in all four arms matched.
  Eight A/A repetitions matched the full 36 s observations.
- Twelve observer-on versus observer-off historical captures matched, eight including every frame digest.
  Changing an unseen opponent preserved both private selector outputs.
  The first [short replay check](forks.time) incorrectly included future samples after its end.
  [The correction](forks-v2.log) verifies the full common prefix and retains every in-range event.
- Red tests caught coincident touches, one-touch continuation, opposing power at the same time, and ordering of an earlier shared impulse.
  Only the historical 2203 six-second net total changed after correction, by +0.500606 m.
  Use [examples-v2.json](examples-v2.json) for corrected sensitivities.
  The 4 s historical results and all previously measured minute results were unchanged.
- The original [freeze](freeze.json) at 06:46:33 UTC preceded the first confirmation run.
  [The stopped batch](batch-0.log) found one selection at tick 857 with strikes at 858 and 869.
  The old script incorrectly required a one-to-one link.
  The [link test](red-links.log) reproduced it.
  [The correction plan](REPAIR.md) was written before resuming.
  [The new freeze](freeze-v2.json) at 06:48:47 UTC captures only the linking, recovery and related instruction and test changes.
  The 27 previous files passed [checksum verification](preserved.log).
  No earlier tape was overwritten.
  The two physical strikes are events 76 and 78 on 9865503, low press, minus, both.
  The first 27 files are part of the final 128.
  The alternative patch in pre-repair is a retained failure record and must not be used for new analysis.
- All 18 focused tests passed from the applied patch.
  The independently applied code reproduced both example recordings, earlier reports and the independent development recount.
  The frozen Python recount verified [788 earlier passes](recount-dev.json) and [1,578 prospective passes](recount.json).
  A [separate calculation](audit.log) matched 96 point estimates, confidence intervals and omission ranges from the pass index.
  All [eight native full-minute replays](native-replay.log) without hooks also matched the observed runs, including the double release.
  The first seven were captured before the repair and the eighth was the previously blocked fixture.
  Repeats and the 1,175 releases in the strict subset add zero new independent starts.
  No full integration suite, deployment, cross-platform verification or 90-minute test was attempted.

## Output map and cost

The [report runner](readout.sh) reads the checked patch and writes the two reports and the independent recount.
The [audit script](verify-results.py) generates passes.csv and audit.json.
The [tables](tables.py), [gate checks](decision.py) and [chart](intervals.py) read those summaries without calling a player.
The [extra recovery count](later.mjs) only reads tapes.
The [single-choice sensitivity](pass-to-pass.mjs) and [native replay check](replay-check.mjs) are auxiliary checks outside the patch.
Use a copy of the evidence folder when regenerating derived files.
Under a separate allowance, the auxiliary invocations from the checkout root are as follows.

```sh
"$D/node" "$D/pass-to-pass.mjs" "$S/arms" "$S/repeat-pairs" "$R"
"$D/node" "$D/replay-check.mjs" "$S/arms" "$R"
"$D/node" "$D/later.mjs" "$R"
"$D/run" python3 "$D/verify-results.py"
"$D/run" python3 "$D/decision.py"
"$D/run" python3 "$D/tables.py"
"$D/run" python3 "$D/intervals.py"
```

Work began at 06:19:13 UTC on 2026-12-22.
The final verification time appears in [check.log](check.log), within the 75-minute allowance.
The [CPU ledger](cpu.jsonl) records approximately 148 CPU seconds including failed attempts, all simulations, tests, analysis and final checks, against the 160-second limit.
The longest metered command ran for about 15.6 seconds.
Launcher overhead, queue time, text editing and the T3 display of the static result are outside child-process CPU accounting.
The [final verification](check.log) and [checksums](checksums.sha256) cover the result packet.
The checksums exclude the checksum list itself and the append-only CPU ledger.
Run the following from the checkout root to verify the saved files under the same limiter.

```sh
(cd "$D" && "$D/run" shasum -a 256 -c checksums.sha256)
```
