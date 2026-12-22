# Reproduction and source proof

## Source routes

The current isolated worktree already contains all tested source.
Do not apply another patch there.
The reviewed unmodified base is fa0d8af952a83b95c6d4e3617247448be6d6aa90.
The source routes below describe how to reconstruct the same result for an independent review.
Neither route requires another checkout for verification.
The [package script](package.py) uses a temporary private Git index and private object database and reads the repository's objects as alternates.
It checks clean application, whitespace, file membership, reverse applicability and exact blob bytes in both directions.
It never stages a user file.

| Input | Apply after | SHA-256 |
| --- | --- | --- |
| [encounter.patch](encounter.patch) | Reviewed base alone | 357bec288d28b65dfb182bb9627c88d5f65ba22cf145baa1908faffcddc92750 |
| [timing.patch](../timing/timing.patch) | Reviewed base only when using the incremental route | 6a28e7e15f0442739ab2045f69dd2e1db761077e0ca553ed3493a3d6dd2be547 |
| [encounter-increment.patch](encounter-increment.patch) | Exact timing tree cc6cdd4e6bae43f1d85d0c3fe48793afa2efde32 | b059f8bdb6217241766073ed432c9ebe0e73bbc2ef2f57a0d2e439d9ac35468c |

The original working copy received the supplied complete timing patch once.
The two encounter files are alternatives.
The expected final tree is 6cef705e027b27eab79203602bf224c6e27845b3.
The only earlier code touched by the incremental route is in the research folder.
In feet/feet.mjs it exposes the original paused motion generator and single crossing step.
In feet/measure.mjs it exposes the original transfer and motion measurements.
In feet/rig.mjs an optional two-sample support result allows an early event with too little history to record the longer test.
In timing/trial.mjs it shares the same local sensor, allows other roots for occlusion and moves camera availability outside the choice.
The exact timing/policy.mjs is unchanged.
The original defaults reproduce [all 42 timing segments](parity-final.txt).

## Commands as run

The run used [Node 26.15.0 and the existing Three r187](environment.txt) on macOS arm64.
The repository requires Node 24 or newer.
The [local resolution hook](local.mjs) resolves the installed dependency read-only without creating a local node_modules folder.
All command examples below are from the isolated worktree root.
The [Node wrapper](run) uses --single-threaded.
The [job wrapper](job) invokes agent-process with a 44 s TTL and no port, then the shared slot and the [accounting wrapper](measure.py).
The slot admits one low-priority process with single-thread library limits.
The measurement wrapper caps each payload at 38 s, charges unsuccessful checks too and preserves a margin inside 155 CPU seconds.
The receipts include the original calls.
They are not instructions to start more work against an exhausted allowance.
Use new output locations for any later replication and preserve the original sealed evidence.

```sh
P=$PHASE1
E="$P/encounter"
R=research/phase1/encounter
LIB=$REPO/node_modules
export P E R
```

### Read and verify

The following commands use the existing checkout with the finished source already present.
The optional starting mode of check.py was used only for the original prerequisite and must not be repeated.
The earlier --pre flag on baseline.mjs was likewise used only before any lab edits.

```sh
"$E/job" python3 "$E/check.py"
"$E/job" python3 "$E/freeze.py"
"$E/run" "$E/baseline.mjs"
"$E/run" --test --test-concurrency=1 --test-isolation=none "$R/encounter.test.mjs" "$R/replay.test.mjs" research/phase1/timing/timing.test.mjs research/phase1/feet/feet.test.mjs research/phase1/feet/export.test.mjs tests/body.test.ts tests/small-movement.test.ts tests/motion.test.ts tests/strike.test.ts tests/footballer.test.ts tests/ball-replay.test.ts
"$E/run" "$LIB/typescript/bin/tsc" --noEmit --skipLibCheck --strict --allowImportingTsExtensions --moduleResolution bundler --module esnext --target es2023 --erasableSyntaxOnly --types node --typeRoots "$LIB/@types" src/body/controller.ts
"$E/job" python3 "$E/package.py" --verify
```

The [selection receipt](seal.txt) predates the first invocation on an independent group.
The seal SHA-256 is c264f6b80e67aab5602c48c0b8ae60aea302d3946694aa83a3239345654cb93c.
It pins all lab source, relevant original dependencies, the binary motion data, controller and planning evidence.
The [calculation log](compute.jsonl) records the invoked argument vectors and UTC starts.

### Evaluation

Run one group per admitted job.
For an independent replication set OUT to a fresh empty destination.
The original OUT was the frozen subdirectory in this exchange.
The repeat command reads an existing group and compares a new in-memory evaluation, as well as retallying all saved records.
Omit --repeat for the lighter integrity check.
The four group names are validation, broad, return and open.

```sh
"$E/run" "$R/study.mjs" validation "$OUT"
"$E/run" "$R/verify-data.mjs" validation "$OUT" --repeat
"$E/run" "$R/study.mjs" broad "$OUT"
"$E/run" "$R/verify-data.mjs" broad "$OUT" --repeat
"$E/run" "$R/study.mjs" return "$OUT"
"$E/run" "$R/verify-data.mjs" return "$OUT" --repeat
"$E/run" "$R/study.mjs" open "$OUT"
"$E/run" "$R/verify-data.mjs" open "$OUT" --repeat
```

The original measurement order ran the four study jobs first and the four repeats afterwards.
See the raw [validation](validation.txt), [broad](broad.txt), [return](return.txt) and [open](open.txt) logs.
Each group.json gives counts, aggregate distributions, row and gap hashes, and repeat checks.
Each group.jsonl.gz contains one object per starting draw and side, with spec and the named results.
Each group-gaps.jsonl.gz has one row per condition with its player IDs and a signed minimum in micrometres for every completed or truncated interval.
The full records in replay retain per-marker double precision and the split fractions.
The all-run gap arrays are compressed to the nearest micrometre for storage and never decide validity.
The [independent table generator](report.py) and [presentation script](measurements.py) read these frozen files.
The --check mode reproduces the existing output bytes without modifying them.

### Targeted diagnosis and exact replay

Set CLIPS to a fresh local destination when generating the full set, and SINGLE to a different destination when selecting a single condition.
The code only reads the recorded player policy and actual ball trajectory in the observer or audit appropriate to that task.
The single-condition exporter uses the same generator and inputs, with no solved trajectory passed to a player.

```sh
"$E/run" "$R/audit.mjs" "$P/timing/frozen" "$OUT/historical.json"
"$E/run" "$R/late.mjs" "$OUT/offsets.json.gz"
"$E/run" "$R/export.mjs" "$CLIPS"
"$E/run" "$R/export.mjs" "$SINGLE" 9868816 Right active
"$E/run" "$R/deadline.mjs" "$OUT/deadline.json" "$CLIPS/clips.jsonl.gz"
"$E/job" python3 "$E/independent.py"
"$E/run" "$E/replay-proof.mjs"
"$E/job" python3 "$E/solver-witness.py" --check
"$E/job" python3 "$E/report.py" --check
"$E/job" python3 "$E/fault-map.py" --check
"$E/job" python3 "$E/measurements.py" --check
```

The first two checks in the reporting section read the finished exchange archives.
The extra [held-out export script](examples.mjs) reproduces the selected examples, with --residual for the 9868816 controls.
It checks stored hashes and raw facts before copying the corresponding paired measurement labels.
The [skin audit](skin-audit.mjs) separately samples the active striking boot and conservatively bounds the other player's real boot throughout the path.
These last two exchange scripts write to the named evidence directory and are already complete.
The [source notes](research-notes.md), [feedback history](feedback.json) and [corrections](CORRECTIONS.md) document earlier investigative jobs.
The earlier narrow sweeps are preliminary probes and should never be substituted for study.mjs.

### Saved handoff

The [handoff checker](check-handoff.py) verifies the paired differences, clocks, masks, reports, archival readbacks, source fingerprints and project state in the assigned worktree.
The delivery's CHECKSUMS.sha256 covers the settled evidence and local scripts, excluding the changing compute log, the check's own output and the manifest itself.
The checker validates those hashes when the file is present.
Run it without --save to leave the signed-off results untouched.
