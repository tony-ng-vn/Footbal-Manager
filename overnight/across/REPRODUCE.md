# Reproduction and provenance

## Check the input first

The reviewed branch was review/physical-player at fa0d8af952a83b95c6d4e3617247448be6d6aa90.
The assigned worktree is $EXPERIMENT_CHECKOUT.
This worktree already contains the two experiments.
Do not apply a patch over it.
The original checkout, installed packages and other studies are read-only inputs.
There are no changes to the remote repository or global holdout registry.

[Initial preflight](start.txt) checked the clean tracked tree, pre-existing .entire exception, timing archive, five timing evidence dependencies, 35 frozen source and input files, forward applicability and then reverse applicability.
The SHA-256 of [timing.patch](../timing/timing.patch) is 6a28e7e15f0442739ab2045f69dd2e1db761077e0ca553ed3493a3d6dd2be547.
Only that complete dependency was applied.
The [range scan](range.txt) checked the assigned 9883000-9883999 block against ten existing reservations, the project and local studies.
The unrelated one-touch experiment was excluded.
Use none of the inspected groups as a fresh holdout in future work.

| Group | Seeds | Input |
| --- | --- | --- |
| development | 9883000-9883023 | Perpendicular |
| parallel | 9883100-9883123 | Same direction |
| slant | 9883200-9883223 | 135 degrees |
| validation | 9883400-9883415 | Perpendicular |
| cross | 9883500-9883531 | New perpendicular |
| follow | 9883600-9883631 | New same direction |
| unseen | 9883700-9883731 | 60 degrees, withheld through freeze |
| head | 9883800-9883815 | Faster incoming head-on |
| slowFollow | Same as follow | Paired 2.7 m/s sensitivity |

The remaining numbers in the assigned block were not required.
A discarded unplayed draft of the fixed controls included a 60 degree rotation.
The registered controls excluded it before any trial, as documented in [corrections](CORRECTIONS.md) and [the input check](draws.txt).
The [frozen manifest](freeze.json) covers 47 source and data files and 34 evidence inputs.
It was written at 10:16:29.881 UTC on 22 December 2026 before validation.
Later scripts only read, compare or deterministically reproduce the recordings.
No held-out result changed the controller, thresholds, initial states or frozen program.

## Two equivalent patch routes

On a clean copy of the specified base, use the [complete patch](across.patch) alone.
If the exact timing patch has already been applied, use only the [increment](across-increment.patch).
The increment contains nine files in research/phase1/across and has no gameplay diff.
The complete version also contains the existing timing and feet code including the inherited pure sweep extraction in src/body/controller.ts.
Neither patch includes a dependency installation, generated evidence, tracking data or paths to this Mac.

    git apply --check --whitespace=error "$A/across.patch"
    git apply --whitespace=error "$A/across.patch"

For the second route on the exact timing tree use the following commands instead.

    git apply --check --whitespace=error "$A/across-increment.patch"
    git apply --whitespace=error "$A/across-increment.patch"

[The recorded checks](patch-check.txt) used a temporary private index and object directory in the exchange folder.
Both routes matched all 29 changed files and reversed to the same reviewed base tree.
No second checkout was created.
[The patch manifest](patches.json) gives full hashes and path lists.

## Repeat on this Mac

The following commands are payloads for a separately budgeted future check in the assigned worktree.
Use the current shared admission rule for every job and run them one at a time.
Do not start a browser.
The commands use installed Three.js read-only, an existing Node loader and no package installation.
The original run used Node v26.15.0 and Python 3.
Use the same Node and zlib versions for byte equality.

    cd $EXPERIMENT_CHECKOUT
    export D=$PHASE1
    export A="$D/across"
    export O="$A" GIT_OPTIONAL_LOCKS=0 PYTHONDONTWRITEBYTECODE=1 UV_THREADPOOL_SIZE=1
    across_check() {
      "$HOME/.local/bin/agent-process" run --name phase1-across-verify --ttl 35 -- python3 "$D/slot.py" "$@"
    }
    across_node() {
      across_check node --single-threaded --import "$D/timing/local.mjs" "$@"
    }

During the actual study [job](job) and [run](run) also recorded the measured cost and enforced a smaller remaining payload allowance.
Use the functions above for future read-only checks so that this run's closed [cost ledger](compute.jsonl) is not extended.
They still require the shared slot and a new budget.
If admission is declined, stop the affected check and retain the prior evidence.

The smallest check of the new cross exercises the actual policy, passive control, clocks, both feet, reference, missing sightings and second-contact examples.

    across_check python3 "$A/freeze.py" --check
    across_node --test --test-concurrency=1 --test-isolation=none research/phase1/across/across.test.mjs
    across_node "$A/frozen.mjs" cross --verify
    across_node "$A/replay-check.mjs"

For the full local checks use the following payloads in the same shell.
The 55 movement and timing tests and five separate strike tests are recorded in [tests](tests.txt) and [strike checks](strike.txt).

    across_node --test --test-reporter=tap --test-concurrency=1 --test-isolation=none research/phase1/across/across.test.mjs research/phase1/timing/timing.test.mjs research/phase1/feet/feet.test.mjs research/phase1/feet/export.test.mjs tests/body.test.ts tests/small-movement.test.ts
    across_node --test --test-reporter=tap --test-concurrency=1 --test-isolation=none tests/strike.test.ts
    across_node --input-type=module -e 'process.env.O=process.env.D+"/timing";process.argv[2]="port";await import(process.env.O+"/verify.mjs")'
    across_node --input-type=module -e 'process.env.O=process.env.D+"/timing";process.argv[2]="edges";await import(process.env.O+"/verify.mjs")'
    across_check python3 "$A/match.py"
    across_node "$A/draw.mjs" --check
    across_node "$A/repeat.mjs"
    across_node "$A/envelope.mjs" --verify
    across_node "$A/slow.mjs" --verify
    across_node "$A/phase.mjs" --verify
    across_node "$A/nearby.mjs" --verify
    across_node "$A/vision.mjs" --verify
    across_node "$A/frozen.mjs" validation cross follow unseen head slowFollow --verify
    across_check python3 "$A/report.py" --verify
    across_node "$A/clips.mjs" --verify
    across_node "$A/material.mjs" --verify
    across_node "$A/whole.mjs" --verify
    across_node "$A/matched.mjs" --verify
    across_node "$A/lift.mjs" --verify
    across_node "$A/pose.mjs" --verify
    across_check python3 "$A/tables.py" --verify
    across_check python3 "$A/package.py" --verify

The [portable source guide]($EXPERIMENT_CHECKOUT/research/phase1/across/README.md) describes running without this archived evidence.
The four main controller variants are available through study.mjs.
The [reproduction driver](repeat.mjs) regenerates each policy on each shared start once and projects the recorded arm order for all nested development comparisons.
Each of the summary and compressed raw files must match exactly.
The other drivers handle the launch-time scan, slower deliveries, phase and position perturbations, observation transport and the frozen panels.
The [ledger builder](report.py) independently recounts paired gains and losses, all warnings and the [primary gate](gate.json) from raw data.

## What the tracking example means

The event data and the existing local game 1 Away track were verified against both the recorded Git blobs and the earlier arrival SHA-256 receipts.
The existing track is at /tmp/fmreview/real/met_1_Away.csv.
The [input](match.json) is sufficient for replay if that optional source cache is subsequently cleared.
Its origin is the [Metrica sample](https://github.com/metrica-sports/sample-data/tree/e706dd506b360d69d9d123d5b8026e7294b13996).
The [extractor](match.py) picked the first ordinary pass after frame 10, excluding an exact set-piece restart.
At frame 45 it chose the non-passer with usable prior movement nearest a point 6.75 m along the initial direction from frames 45 to 48.
The reference heading comes from that player's displacement from frame 35 to 45.
The event end, recipient identity, later player positions, success and simulated contact never select the start.
Only relative geometry is transferred.
There is no claim about actual aim, foot, face direction, ball height, velocity, control or human play rates.
The lab assumes a dry roll at 9 m/s, prescribed pace 2.8 m/s, phase 0.15 and a 100 ms delivery delay.
The lab converts the release using the nominal initial runner position of -0.56 m.
The achieved position was -0.575987 m.
The 16 mm difference remains in the trial, without moving the launch to follow the body.

## Scope of the checks

[Port](baseline-main.txt) and [edge](baseline-edges.txt) checks reproduced the archived timing data before the new work.
[Both patch checks](patch-check.txt) use a disposable index and leave the user's index unchanged.
[The replay test](replay-check.txt) reads the reviewed encounter time reader directly from its checked archive without applying that patch.
The [sole bound](../receipts/sole-bound.mjs) is a read-only numerical input to the later audit.
Only these optional evidence checks need sibling archives.
There is no integration with the separate match one-touch study.
The game build, live gameplay, opponents, visual presentation, network play and field performance were outside this local experiment.

## Check the handoff

The checksum file covers fixed evidence, source patches and helper programs.
It excludes itself and the append-only resource ledger.
The result receipt includes the digest and size of the ledger prefix at handoff assembly.
The final assembly and verification themselves are also charged in that ledger.
To verify the file set and receipt without changing the archive, use the same admitted shell and run the following command.

    across_check python3 "$A/receipt.py" --verify
