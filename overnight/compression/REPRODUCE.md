# Reproduce or inspect the held trial

All paths below are local.
The reviewed base is fa0d8af952a83b95c6d4e3617247448be6d6aa90.
Tests used Node 26.15.0 and the installed TypeScript 5.9.3.
The harness uses synchronous Node module hooks and native TypeScript support.
No package installation, service, browser or external model is required.
The worktree contains the solver change and its test.
The original caller remains on disk.
Both versions of the caller were tested by loading the chosen file in process.
The ignored copy is under artifacts/phase1/compression/caller.
No other contact candidate is loaded.

## Recheck the saved worktree

Run these commands from the assigned worktree.
The run script uses agent-process, the shared slot, low priority and the CPU meter.
Each command is a separate short serial admission.
If the machine declines admission, defer the check.
The script counts prior experiments too and conservatively reserves CPU time.
The original experiment's allowance was 120 CPU seconds.
All repeat commands below were exercised before handoff.
They do not overwrite any frozen result.

    cd $EXPERIMENT_CHECKOUT
    O=$PHASE1/compression
    "$O/run" replay-receipts bash "$O/recheck" receipts
    "$O/run" replay-demo bash "$O/recheck" demo
    "$O/run" replay-paths bash "$O/recheck" paths
    "$O/run" replay-physics bash "$O/recheck" physics
    "$O/run" replay-pressure bash "$O/recheck" pressure
    "$O/run" replay-panel bash "$O/recheck" panel
    "$O/run" replay-stock bash "$O/recheck" stock
    "$O/run" replay-alternate bash "$O/recheck" r9

The receipts pass rebuilds the independent calculations and summary from the saved records.
The demo pass expects the two admission experiments to throw.
The pressure pass checks the exact failing cases and complete incident files, including the real exceptions and partial work before their guards.
Matching a negative result means it was reproduced.
It does not mean the change passed.
The paths pass replays all 576 substeps from archived inputs through stepBall without the match observer.
The stock and r9 passes separately rerun the controlled matches and compare every saved group and frame digest.

Run the targeted regressions one arm at a time.
The caller-only run uses the original compression module.
The combined run adds both sets of tests.
The type check reads the existing dependency tree through a temporary link when necessary.
It uses a TypeScript compiler host that verifies both scratch sources at their repository paths in memory.
The link is removed on exit.
These checks do not fetch or modify packages.

    "$O/run" replay-solver-tests bash "$O/regression.sh" solver
    "$O/run" replay-caller-tests bash "$O/caller/regression.sh" caller
    "$O/run" replay-combined-tests bash "$O/caller/regression.sh" both
    "$O/run" replay-solver-types bash "$O/check-types.sh"
    "$O/run" replay-combined-types bash "$O/caller/types.sh"

The 81 existing tests are in 15 files listed in [the serial regression driver](caller/regression.sh).
The 300 s recording suite, long games and browser checks were outside the agreed resource window.
The [command receipt](cpu.jsonl) gives the original invocations, including the original 81-test pass.
The solver driver also accepts baseline to load the reviewed solver on this worktree.
Use the caller driver for the two runs that need the ignored caller or its test.

## Run only the two public examples

In a checkout already containing the intended implementation, the following two files call public game functions directly.
They do not apply a patch.
In this experiment's checkout the default source is the isolated solver trial.
The second pair of commands also mounts the ignored changed caller.
The final command should fail at the unchanged guard.

    "$O/run" demo-current node --single-threaded "$O/demo.mjs"
    "$O/run" pressure-current node --single-threaded "$O/minimal-throw.mjs"
    CALLER=new "$O/run" demo-both node --single-threaded --import "$O/caller/mount.mjs" "$O/demo.mjs"
    CALLER=new "$O/run" pressure-both node --single-threaded --import "$O/caller/mount.mjs" "$O/minimal-throw.mjs"

To select the reviewed solver with either caller, also set REFERENCE=1.
The on-disk caller is selected with CALLER=original.
All commands assume the local shared limiter still exists.
For separate future integration use the direct examples on that study's source without this mount.

## Inspect the patches and rebuild the experiment layout

[PATCHES.json](PATCHES.json) records the SHA-256 of each exact diff and each set of affected files, including the empty reference diff.
The four-file [compression.patch](compression.patch) is the cumulative held result.
It includes both tests.
The standalone [compression-only.patch](compression-only.patch) and [caller-only.patch](caller-only.patch) each apply independently to the reviewed tree.
[caller-after-compression.patch](caller-after-compression.patch) is the incremental caller delta and is byte-identical to caller-only.patch because the two changes touch disjoint files.
There is no need to apply both copies.
The reverse incremental solver delta equals compression-only.patch.

The export script checks the clean index and the exact reviewed source.
It checks whitespace, applies and reverses each patch in temporary ignored files and compares all four file contents, including the two orders of application.
It does not write the index.
[patch-check.txt](patch-check.txt) gives the verified hashes.
The combined patch needs a clean reviewed index for this read-only check.

    git apply --cached --check --whitespace=error-all "$O/compression.patch"

For an independent reconstruction in an authorized disposable experiment checkout only, start with the exact reviewed commit, an empty diff and no other candidate.
Apply only compression-only.patch to that checkout to reproduce this harness layout.
Create the ignored caller layout from the two saved source files.
These setup commands are unnecessary in the existing assigned checkout.
Do not run them over existing changes.

    git apply --check "$O/compression-only.patch"
    git apply "$O/compression-only.patch"
    S=artifacts/phase1/compression/caller
    mkdir -p "$S/src/small-match/rules" "$S/tests"
    cp "$O/caller/contact.ts" "$S/src/small-match/rules/contact.ts"
    cp "$O/caller/support-reentry.test.ts" "$S/tests/support-reentry.test.ts"

The isolated 83167 records originated in the sibling ball/support folder.
The four original input files are also preserved in [caller/tapes](caller/tapes).
The historical comparison harness expects their original relative paths.
The archived paths and the standalone examples can be inspected without that sibling folder.
The hooks that inspect the original compression solve and the archived caller use exact source text and deliberately fail if the expected text changes.
The historical repository study research/contact/rebound.mjs similarly depends on a literal line of the old compression code.
Run its historical support comparisons only on the original pin, never silently on the new solver.
No prior research or acceptance range was modified.

## What is in each archive

Each [path file](caller/paths) is ordinary gzip JSON, with its sample, group and uncompressed content hashes in the adjacent meta file.
The eight files cover two starting histories times four arms.
Each contains the full inputs and outputs for steps 1158 through 1229, the 13 sampled match frames from 9.65 through 10.25 s, and timestamped contact groups.
The command [replay.mjs](caller/replay.mjs) restores spent and ankles as Set and Map, restores undefined optional arguments and checks the public function output hashes.
All 576 outputs matched without a referee callback in the interval.

[incidents-both.json](caller/incidents-both.json) and its reference, solver and caller counterparts contain two and third.
Each includes the complete input, 24 or fewer accepted groups, the attempted event if any, four orientation and ordering partners and the ordinary function outcome.
The failed arm's nextHit is an observation before the throw.
It is never processed.
Times are seconds from the start of this single step and u is the fraction of the step.
The group records include the incident ball, before and after boot trajectories, trigger and support data, unrounded and committed output, separate reactions, effective foot velocities and work.
The pressure harness compares normal execution, the observer and the public callback on the same incident.
No event budget, motion equation or acceptance condition is changed by tracing.

The solver freeze and validation manifests are relative to this output directory.
The caller freeze contains the experiment code, input tapes, paths, hashes and development failures, and predates the caller confirmation.
[summary.json](summary.json) is generated by [verify.py](verify.py).
It deliberately asserts the reproducibility of the blockers.
The top-level final manifest excludes the mutable CPU log and itself.
