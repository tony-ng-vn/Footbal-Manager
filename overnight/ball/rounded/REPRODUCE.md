# Replay and verification

Run from the existing [isolated worktree]($EXPERIMENT_CHECKOUT) at fa0d8af952a83b95c6d4e3617247448be6d6aa90.
The worktree already contains the uncommitted combined prototype.
No branch change, installation or checkout creation is necessary.
The wrapper uses the existing [shared low-load slot]($PHASE1/slot.py), agent-process, a 600 second job ceiling and one worker.
Respect [the resource instructions]($PHASE1/LOW-LOAD.md) and stop a deferred batch if admission is denied.
The original four cycles and all confirmation runs have finished.
The following commands are optional reproductions for a future authorized review.

## Fastest independent check

```sh
cd '$EXPERIMENT_CHECKOUT'
export BASE='$PHASE1'
export OUT="$BASE/ball/rounded"
export PRE="$BASE/ball/support"
sh "$OUT/run.sh" verify-frozen python3 "$OUT/freeze.py" verify
sh "$OUT/run.sh" verify-tree python3 "$OUT/materialize.py" verify
sh "$OUT/run.sh" verify-witnesses node --single-threaded "$OUT/reproduce.mjs"
sh "$OUT/run.sh" reconstruct-gaps node --single-threaded "$OUT/public-check.mjs"
sh "$OUT/run.sh" verify-receipts python3 "$OUT/verify.py"
```

The [public reconstruction]($PHASE1/ball/rounded/public-check.mjs) uses public game state and the first isolated impact.
It recomputes the foot's trajectory after recoil before reading the recorded gap.
The [six individual input records]($PHASE1/ball/rounded/witnesses.json) can be used without the replay framework.
For each entry, restore inputs[3].spent as a Set and inputs[3].ankles as a Map.
Restore null optional arguments starting at index five to undefined.
Spread inputs into stepBall and then run yieldToBall on the original end array, as in [the standalone check]($PHASE1/ball/rounded/reproduce.mjs).
The raw solver contributions are in shots for every compared source pair.

## Patches and tests

[The patch manifest]($PHASE1/ball/rounded/patches.json) includes the full base, SHA256 digest of each patch, file list and per-file digests.
Every patch is independent against the same base.
Applying one over another or over the current worktree would combine incompatible versions.
The packaging check uses the unchanged index and temporary fixtures containing only the affected files.
Git checks both directions and the script compares every resulting byte before executing the included tests.
TypeScript 5.9.3 and Node 26.15.0 were used with the existing dependencies.

```sh
sh "$OUT/run.sh" verify-patches python3 "$OUT/pack.py"
sh "$OUT/run.sh" narrow-tests node --single-threaded --test --test-concurrency=1 tests/finite-boot.test.ts tests/passive-catch.test.ts
sh "$OUT/run.sh" compare-old sh "$OUT/historical.sh"
sh "$OUT/run.sh" combined-adjacent sh "$OUT/adjacent.sh" unified
sh "$OUT/run.sh" geometry-adjacent sh "$OUT/adjacent.sh" precise
sh "$OUT/run.sh" passive-adjacent sh "$OUT/adjacent.sh" catch
sh "$OUT/run.sh" combined-types sh "$OUT/type.sh"
sh "$OUT/run.sh" geometry-types sh "$OUT/../with-deps.sh" node --single-threaded "$OUT/check-types.mjs" precise
sh "$OUT/run.sh" passive-types sh "$OUT/../with-deps.sh" node --single-threaded "$OUT/check-types.mjs" catch
```

The [historical runner]($PHASE1/ball/rounded/historical.sh) creates and removes only its own temporary source link.
It compares the historical file byte-for-byte before the two runs.
It checks the expected difference of 10 passing on flat and 4 passing with 6 failing on the new geometry.
It never edits the historical expectations.
The [ordinary adjacent suite]($PHASE1/ball/rounded/adjacent.sh) covers the shared strike, turf, small engine, frame, referee, restarts, eleven-player feedback, match and pitch checks.
The combined run directly imports the worktree.
For the alternatives [a source loader]($PHASE1/ball/rounded/use.mjs) selects only the two intended TypeScript inputs and does not instrument impulses.
The [alternative typechecker]($PHASE1/ball/rounded/check-types.mjs) asks the same TypeScript compiler to read the patch contents in memory, verifies their hashes and includes only that patch's new tests.

## Key experiments

The following short commands use fresh names for their outputs.
The [frozen source pairs]($PHASE1/ball/rounded/FREEZE.sha256), [variant generator]($PHASE1/ball/rounded/build.mjs) and [fourth revision]($PHASE1/ball/rounded/build-four.mjs) retain every comparison.
The run labels identify alternative versions.
The game does not include any version switch.

```sh
sh "$OUT/run.sh" falling node --single-threaded "$OUT/forensics.mjs" rerun stock flat r7 cylinder precise catch unified
sh "$OUT/run.sh" external sh "$OUT/oracle.sh" rerun
sh "$OUT/run.sh" anchors node --single-threaded "$OUT/anchors.mjs" rerun stock r7 flat precise catch unified
sh "$OUT/run.sh" windows node --single-threaded "$OUT/burst.mjs" rerun stock r7 r9 flat cylinder precise catch unified
sh "$OUT/run.sh" direct-turn node --single-threaded "$OUT/direct.mjs" rerun unified fresh-l0 fresh-l1 fresh-l2
sh "$OUT/run.sh" held-physical sh "$OUT/fresh-physics.sh" check-held
sh "$OUT/run.sh" held-pressure sh "$OUT/fresh-contacts.sh" check-held-p1 pressure1
sh "$OUT/run.sh" held-motor sh "$OUT/fresh-contacts.sh" check-held-m2 motor2
sh "$OUT/run.sh" held-match sh "$OUT/fresh-tape.sh" check-held-l1 9871901
sh "$OUT/run.sh" cost node --single-threaded "$OUT/cost.mjs" check-cost stock flat cylinder precise catch unified
```

The shared MuJoCo environment is used only by the external geometry checks.
The [independent reference]($PHASE1/ball/rounded/reference.mjs) works with the game and Node alone.
The [measurement harness]($PHASE1/ball/rounded/probe.mjs) substitutes source text through a Node loader for local experiments.
It records incident and outgoing ball states, individual impulses and private recoil paths before the game restores the retained feet.
It reads original files using git show at the pinned base.
Raw evidence files ending in .json.gz are ordinary gzip-compressed JSON.

[The frozen assignment]($PHASE1/ball/rounded/FREEZE.md) identifies each seed interval.
[The held physical runner]($PHASE1/ball/rounded/fresh-physics.sh) supplies all physical families.
[The pressure and motor runner]($PHASE1/ball/rounded/fresh-contacts.sh) accepts pressure1, pressure2, motor1, motor2, geometry1 and geometry2.
Each pair of motor and geometry batches contains an identical stock control verified before aggregation.
[The live runner]($PHASE1/ball/rounded/fresh-tape.sh) accepts a final bare argument to turn off instrumentation.
[The direct replay]($PHASE1/ball/rounded/direct.mjs) imports the current game without any loader.
Its three complete sample hashes and event hashes match the instrumented runs.

The [repeat digests]($PHASE1/ball/rounded/reproduced.json) were made only after two independent executions.
All 48 output pairs matched byte for byte.
The duplicate copies were then removed, retaining the first runs and their hashes.
[The job ledger]($PHASE1/ball/rounded/jobs.log) and [CPU ledger]($PHASE1/ball/rounded/usage.tsv) also include failed probes and corrections.
The [final audit]($PHASE1/ball/rounded/audit.txt) verifies the preserved historical checksums, sealed sources, patches, key counts and replay receipts.
