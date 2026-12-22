# Reproduce the shoe study

Run from $EXPERIMENT_CHECKOUT.
This assigned checkout already contains the exact tested source.
The real index is unchanged.
The pre-existing .entire directory is outside the patch.
The only tracked change is the controller change already present in the supplied encounter prerequisite.
The shoe source is under research/phase1/shoe.
Do not apply another patch over it.

## Two source routes

- [shoe.patch](shoe.patch) starts from commit fa0d8af952a83b95c6d4e3617247448be6d6aa90 and includes the entire encounter prerequisite.
  Its SHA-256 is bded6b8b030a0d5597ca3491b8685976b35fac7e15131a49fa5af9b06e51078c.
- [shoe-increment.patch](shoe-increment.patch) starts from the exact encounter source tree 6cef705e027b27eab79203602bf224c6e27845b3.
  Its SHA-256 is c9bde4371c626f519eaa732ade96c7a2bf2b2778b0a35a36ca0c9e8e3bc8e2ca.
  The [encounter patch](../encounter/encounter.patch) has SHA-256 357bec288d28b65dfb182bb9627c88d5f65ba22cf145baa1908faffcddc92750.

Both paths produced Git tree fef7775345d7a5e0b66d98a6d8240faa50a1226e.
The [package verifier](package.py) builds a private disposable index and object database, reads the reviewed objects as alternates, checks whitespace, forward and reverse applies, then compares all 51 prerequisite and 30 added source blobs.
It does not create a commit, another checkout or a shared index entry.
The patches contain no results, generated binaries, local installation paths or site configuration.
The supplemental drivers, raw evidence and report readers live alongside this guide.
The recorded inputs remain external and unchanged.

## Environment and limits

The measured machine used Node 26.15.0 on macOS arm64, Apple M4 Pro, existing Three r187, the installed TypeScript tool and Python 3 standard library.
The [ephemeral resolver](../encounter/local.mjs) only redirects imports of Three and its subpaths to the existing project installation at $REPO.
No local installation, link, dependency change, download, GPU or browser was required.
The six-case headless check in bare.mjs deliberately runs without the resolver.
The alternate stance reader imports only the exact peer code in memory and deregisters its hooks.
All reference geometry comes from the project and its recorded pose conventions.

The [job wrapper](job) runs agent-process with name phase1-shoe, no port, 40 second TTL and the shared [single-slot limiter](../slot.py).
The limiter sets low priority and single-threaded library settings and checks system pressure.
The [run wrapper](run) adds Node's single-threaded mode and the resolver.
The [accountant](charge.py) limits each payload to 36 seconds or the remaining internal allowance, whichever is smaller.
It charges the greater of child CPU and elapsed time plus 55 ms for every admitted job including failures, stopping short of the 165 second allocation at 151 charged seconds.
Launcher CPU and static reading and editing are not separately metered by this child counter.
Queue time is outside the child payload but inside the outer TTL.

The [accounting snapshot](account.json) covers 10:13:31 to 11:26:40 UTC on 2026-12-22 through the successful final source and data verification.
It records 128 admitted batches across 73 minutes and 9.48 seconds, 133.995 child CPU seconds, 146.342 charged seconds and a maximum of 7.237 CPU seconds per batch.
Eight nonzero returns are retained in the [snapshot ledger](compute-through-verification.jsonl).
They are the first missing reference module, the expected old red failure, the first missing triangle module, the live field mismatch, the signed-zero comparison, the two recording assertions in one run, the chord comparison and the zero-count receipt assertion.
See [the failures and corrections](FAILURES.md).
The [live ledger](compute.jsonl) includes subsequent small bookkeeping jobs.
The elapsed limit for this project was 11:58:31 UTC.
No long-running worker or background service remains.

## Check the retained result

These commands document the verification as run.
The [finished proof](checks/verified.txt) includes the final source freeze, both patch reconstructions, all compressed row hashes, the independent arithmetic checks, CSVs, the compact receipt and empty real index.
The [coordination check](checks/coordination-final.txt) found no shoe or broadcast instruction.
Only the original empty-tree preflight used the starting mode.
Do not re-run that mode or reseal the selection.

~~~sh
D=$PHASE1
S="$D/shoe"
E="$D/encounter"
L=research/phase1/shoe
export D S E L

"$S/job" /bin/bash "$S/verify.sh"
"$S/job" python3 "$S/seal-evidence.py" --check
~~~

The full project release suite was outside this local study.
[tests.sh](tests.sh) ran 16 shoe tests and 76 targeted encounter, timing, feet, body, movement, ball, strike and footballer tests.
It used a single test process with --test-isolation=none and --test-concurrency=1, followed by a strict no-emit check of the controller.
[All 92 passed](checks/project-tests.txt).
The [baseline red check](old-red.mjs) intentionally exits nonzero after exactly reproducing the saved 44 under the old detector.
The [fresh repeat](repeat.py) compared the complete gzip and full summary to a private rerun, retaining any mismatch.
Both matched.

## Replay commands for a separately budgeted reproduction

This is the recorded procedure, not a request for more compute against the completed allocation.
Keep the original logs and inputs read-only and use a fresh output directory for any independent replication.
Use the shared single-slot wrappers and an available allowance for each batch.
Do not launch these calls concurrently or reset the original ledger.
The functions below reproduce the wrapper settings for a future independently budgeted replay.
They keep its accounting in the new output and preserve the original ledger.
The completed allocation cannot fund another full run.
Only the original [job](job) and [Node](run) wrappers were used in this study.

~~~sh
OUT="$(mktemp -d)"
mkdir "$OUT/final"
F="$OUT/final"
cp "$S/charge.py" "$OUT/charge.py"
export UV_THREADPOOL_SIZE=1 PYTHONDONTWRITEBYTECODE=1 GIT_OPTIONAL_LOCKS=0 LAB="$L"
run_shoe_batch() {
  "$HOME/.local/bin/agent-process" run --name phase1-shoe --ttl 40 -- python3 "$D/slot.py" python3 "$OUT/charge.py" "$@"
}
run_shoe_node() {
  run_shoe_batch node --single-threaded --import "$E/local.mjs" "$@"
}
run_shoe_batch /bin/bash "$S/tests.sh"
run_shoe_node "$L/run.mjs" material boxed "$F/material"
run_shoe_node "$L/run.mjs" validation boxed "$F/validation"
run_shoe_node "$L/run.mjs" broad boxed "$F/broad"
run_shoe_node "$L/run.mjs" fresh boxed "$F/fresh"
run_shoe_node "$L/run.mjs" transfer boxed "$F/transfer"
run_shoe_node "$L/run.mjs" middle boxed "$F/middle"
run_shoe_node "$S/reserve.mjs" "$F/reserve"
run_shoe_batch /bin/bash "$S/core-checks.sh" "$F"
~~~

The [core checks](core-checks.sh) regenerate the bake, perform the plain Node comparison, compare the prior face witnesses and reflections, write the original, stance, ordinary-track and supplied-rotation controls and live results, compare accelerated and full events, and measure the warm benchmark.
The benchmark timing is machine dependent and excluded from byte-repeat assertions.
Its raw input names, pose and interval counts, per-batch costs and medians are in [final/benchmark.json](final/benchmark.json).
For a targeted headless reproduction the exact call after material and the bake exist is below.

~~~sh
run_shoe_batch node --single-threaded "$L/bare.mjs" "$F/bake.json.gz" "$D/feet/follow-through/traces.json.gz" "$F/material.json.gz"
~~~

The following replays read the fresh raw directory where needed.
The auxiliary marker check reads the retained archive and its pinned independent contact ledger.
The report reader is copied into the scratch output so it resolves the new files without touching the originals.
For the identical environment the final commands should find no differences.

~~~sh
run_shoe_batch env S="$OUT" node --single-threaded --import "$E/local.mjs" "$S/kinematics.mjs" "$OUT/kinematics.json"
cp "$S/report.py" "$OUT/report.py"
run_shoe_batch python3 "$OUT/report.py"
run_shoe_batch env S="$OUT" node --single-threaded --import "$E/local.mjs" "$S/recheck.mjs" validation "$OUT/validation-recheck.json"
run_shoe_batch env S="$OUT" node --single-threaded --import "$E/local.mjs" "$S/recheck.mjs" broad "$OUT/broad-recheck.json"
run_shoe_batch env S="$OUT" node --single-threaded --import "$E/local.mjs" "$S/motion-recheck.mjs" "$OUT/motion-recheck.json"
run_shoe_batch env S="$OUT" node --single-threaded --import "$E/local.mjs" "$S/clear-recheck.mjs" "$OUT/clear-recheck.json"
run_shoe_batch env S="$OUT" node --single-threaded --import "$E/local.mjs" "$S/limits.mjs" "$OUT/limits.json"
run_shoe_batch env S="$OUT" node --single-threaded --import "$E/local.mjs" "$S/ik-limit.mjs" "$OUT/ik-limit.json"
run_shoe_node "$S/markers.mjs" "$OUT/markers.json"
run_shoe_batch cmp "$S/events.csv" "$OUT/events.csv"
run_shoe_batch cmp "$S/totals.json" "$OUT/totals.json"
~~~

The optional clearance recheck has a 5.4 second process CPU guard.
Its summary explicitly reports the number finished if a slower machine reaches it.
All 58 finished here.
The source patches reproduce the primary experiment directly.
Only the post-selection reserve and supplementary challenges need the external drivers shown above.
They import the same frozen laboratory.

## Audit trail

The [selection seal](freeze.json) at 10:58:49 UTC through round 24 pins 125 source files and 27 evidence inputs.
This includes existing project code, the prior encounter tree, motion source, saved starts and clips, original feet traces, stance sources, live artifacts and prior first-marker evidence.
The [additional reserve seal](reserve-seal.json) at 11:02:49 UTC pins its independent grid generator, prior selection and primary results.
The overlap scan in [preflight](checks/preflight.txt) found the named project reservation only and no overlap in the ten other declared ranges.

| Inputs | Role |
| --- | --- |
| Saved 98685xx and 98688xx active and fixed | Historical validation and broad blocks, replayed from the original start with their exact recorded fingerprints |
| Prior 12 feet recordings, six timing anchors, 58 archived clips | Development and prior wrong-foot controls |
| 9881000-9881031 | Initial edge, passive and lifted trials |
| 9881040-9881103 and 9881120-9881159 | Fixed front and rear release grids on the moving leg |
| 9881160-9881199 | Staggered interior approach grid |
| 9881200-9881279 | Cross-field releases across phases |
| 9881500-9881599 | Frozen primary two-player pairs |
| 9881800-9881899 | Frozen primary motion and separate changed-display test |
| 9881900-9881999 | Independently sealed supplementary edge and two grids |

Older revision outputs use the r-number of the corresponding [feedback entry](feedback.json).
The array records arguments, observations, losses and decisions.
The ledger preserves the exact invocation paths and time, including failures.
Intermediate reports predate later numerical and diagnostic changes and are retained as measured.
The selected source retains the comparison variants under run.mjs.
The final aggregate uses only the selected [raw records](final) and verifies their input counts, unique names, time brackets, radii, signs, velocities, statuses and exit vectors.
The [checks through round 35](checks/RESULT-through-35.json) remain independently recorded.
The final [compact receipt](RESULT.json) includes the two further falsification checks and verifies unchanged metrics against that earlier result.
Use [SHA256SUMS](SHA256SUMS) to check the evidence excluding the append-only live ledger and sealing output.
