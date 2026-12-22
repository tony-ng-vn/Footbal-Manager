# Reproduce the local two-foot experiment

The assigned checkout already contains the exact tested files.
Do not apply either patch again there.
Both alternatives are proven against Git objects in a temporary private index.
The code does not require a renderer, training, a remote service or modified dependencies.
Keep the immutable inputs, original results and signed-off draw selection unchanged.

## Source

The working directory is $EXPERIMENT_CHECKOUT.
The reviewed commit is fa0d8af952a83b95c6d4e3617247448be6d6aa90 and its tree is ef7f01f3cab20abdf0a924141ab701ee23ce8f15.
The original verified complete encounter patch was applied once in this assigned checkout.
The 95 source and asset fingerprints matched before prototype edits.
The original archive manifest comprises 45 entries.
See [initial application](start.txt), [input check](source.txt), [hashes](inputs.json) and the [encounter instructions](../encounter/REPRODUCE.md).

| Route | Patch | SHA-256 |
| --- | --- | --- |
| A, starting directly at the reviewed base | [contact.patch](contact.patch) | ee0e98c97f18340a03ac030bd69d8b3b5708131638a8ddfe5d0365d1bba2e82d |
| B, first apply the complete prerequisite at the reviewed base | [encounter.patch](../encounter/encounter.patch) | 357bec288d28b65dfb182bb9627c88d5f65ba22cf145baa1908faffcddc92750 |
| B, then apply the incremental change on tree 6cef705e027b27eab79203602bf224c6e27845b3 | [contact-increment.patch](contact-increment.patch) | 38af81c8f6ff7d0861404ab77d79514f5fc2b8f8408e79f39c6dc1e4eb292272 |

Choose exactly one route.
The complete encounter patch contains timing and feet already.
Both routes end at tree 57357f9e145f8e870d1d0c6f3bb416ff81bbed51.
The full patch has 58 changed or added paths and is 294665 bytes.
The increment is 48558 bytes on nine paths.
The independent [package proof](package-proof.txt) checks both directions of both patches, whitespace, exact file membership and bytes.
Its [implementation](package.py) uses private Git objects and an alternate read-only object source and does not change the user's index.
It also checks that generated files, local paths, the installation and unrelated work are absent.

For a later authorized source reconstruction, from the appropriate clean base run git apply --check --whitespace=error-all on each required file, then git apply --whitespace=error-all on the same file, in route order.
No checkout creation or staging is needed to verify the delivered routes here.

## Increment

| Path under the repository root | Responsibility |
| --- | --- |
| research/phase1/contact/impulse.mjs | Finite recoil, compression, work-limited restitution, pressure, passivity and explicit rejection |
| research/phase1/contact/sweep.mjs | Free piece, true entry search and bounded numerical failure |
| research/phase1/contact/step.mjs | Chronological event loop, gravity support, verification fields and first stop |
| research/phase1/contact/contact.test.mjs | Thirteen focused controls and regressions |
| research/phase1/contact/README.md | Minimal invocation and field definitions |
| research/phase1/encounter/duel.mjs | Optional physical interval argument that defaults to the original |
| research/phase1/encounter/limbs.mjs | Existing conservative limb screen evaluated on the outgoing pieces |
| src/physics/motion.ts | Shared motion through the first landing, original defaults and exposed constants |
| src/physics/strike.ts | Exposes existing mass, restitution, grip and inertia constants for reuse |

The increment contains 850 additions and 68 deletions, including tests and documentation.
The three physical modules total 465 lines.
The prerequisite explains src/body/controller.ts in the full diff.
The horizontal one-boot match solver and controllers have no dependency on the new lab.

For a programmatic trial, create a fresh solver() per run.
Call duel(start, actors, limbScreen(), physics.interval) with that solver as physics, then describe(result, true) for the screened measures.
Omit the fourth argument for the baseline.
Read physics.events for every pitch and shoe instant.
A stopped result carries a first invalid boundary and no complete transfer.
Do not send multiple entries in one step to the old certify, seek or export path without updating and testing its one-entry assumption.
The research README includes a complete import example.

## Environment and checks

The measured environment used Node v26.15.0, Three.js 0.187.0, TypeScript 5.9.3 and Python 3.14.7.
The project requires Node 24 or later.
[local.mjs](local.mjs) resolves Three.js from $REPO/node_modules read-only.
The original floor checks use $REPO/research/.venv/bin/python with the existing numeric libraries.
The working checkout has no private installation.
The exchange folder holds all evaluation tools and inputs outside the source patch.

The command forms below document the completed runs or a future separately budgeted replication.
The original work allowance is cumulative.
Do not reset the ledger, rerun the initial application, reseal, start new draws or overwrite an existing record.
Keep the original siblings in place for input hashes and use new empty destinations for replication.
Each line beginning with job, run or bench acquires its own single low-priority slot through [job](job), the shared [limiter](../slot.py) and [meter](meter.py).
The process TTL is 40 seconds and the payload timeout at most 36.
The [run wrapper](run) always selects single-threaded Node.
Run the commands from the worktree root in Bash and stop if admission is refused.

    P=$PHASE1
    O="$P/contact"
    export P O
    "$O/job" python3 -B "$O/inputs.py"
    "$O/job" python3 -B "$O/freeze.py"
    "$O/job" python3 -B "$O/package.py" --verify
    "$O/job" python3 -B "$O/receipt.py"

The last command reads the delivered records only and emits the contents of [RESULT.json](RESULT.json).
[checks.sh](checks.sh) gives the exact single-thread test command and strict TypeScript files and flags.
The final run checked 13 contact tests plus the encounter, replay, timing, feet, export, body, movement, motion, strike, footballer and ball replay tests.
All 89 passed with no skipped test.
It also checked the tracked diff and archive hashes.
The tests and strict check were rerun on the final bytes.
See [test log](final-check/tests.txt), [exit status](final-check/checks.err), [versions and status](final-check/checks.txt) and [typecheck output](final-check/typecheck.txt).

For any later independent run supply a new empty D under that run's own authorized output location.
The following commands use exclusive filenames for the saved results.
The baseline script was run on the encounter prerequisite before this experiment.
It copies the three floor scripts to a temporary sibling layout under the local output, links the original timing directory read-only in use, compares all generated files and removes its own temporary files.
The supplied script never rewrites an original result.

    "$O/job" bash "$O/baseline.sh"
    OUT="$D" "$O/job" bash "$O/checks.sh"
    OUT="$D" "$O/job" bash "$O/history.sh"
    "$O/run" "$O/ordered-controls.mjs" "$D/projected-controls.json.gz"
    "$O/run" "$O/late.mjs" "$D/late.json.gz"

The individual history commands are in [history.sh](history.sh).
The original run reached a null-output diagnostic in its fifth command.
The corrected weak reader and sixth command were run separately, as described in [corrections](CORRECTIONS.md).
The independent arithmetic reader is [ordered-audit.py](ordered-audit.py).
It uses the archived pose brackets and dry free motion and has no JavaScript dependency.

## Live archive comparison

The eight batches below are separate jobs.
The file names within D are fixed by [bench](bench).
The [runner](census.mjs) checks original generated inputs against their frozen records.
The [comparison](compare.mjs) checks common motion, decisions and the unchanged transfer rules.

    OUT="$D" "$O/bench" timing controls
    OUT="$D" "$O/bench" timing validation
    OUT="$D" "$O/bench" timing final
    OUT="$D" "$O/bench" timing broad
    OUT="$D" "$O/bench" encounter validation
    OUT="$D" "$O/bench" encounter broad
    OUT="$D" "$O/bench" encounter return
    OUT="$D" "$O/bench" encounter open
    "$O/job" python3 -B "$O/tally.py" "$D"
    "$O/job" python3 -B "$O/details.py" "$D" timing encounter
    "$O/run" "$O/directions.mjs" "$D" --all-down

## Already frozen draws

The initial generator smoke check used historical inputs only.
The exact draw ranges, angle transform, clock, grouping, reversal and clearance criteria are in [selection](SELECTION.md).
The [seal](freeze.json) is checked by every fresh runner before input generation.
The following examples reproduce only those same inputs in an empty F under a later authorized destination.
The original and selected responses use identical physical and private inputs.
The repeat runs compare the stored contact, ball, motion, decision and stop digests.
The last reader writes its own arithmetic, summary and details files once.

    OUT="$F" "$O/run" "$O/fresh.mjs" solo-ordinary solo-wider angle-oblique
    OUT="$F" "$O/run" "$O/fresh.mjs" pair-ordinary pair-wider
    OUT="$F" "$O/run" "$O/fresh.mjs" --repeat solo-ordinary solo-wider angle-oblique pair-ordinary pair-wider
    "$O/job" python3 -B "$O/independent-fixed.py" "$F"

## Additional checks and rejected models

These diagnostics read the delivered historical and new evidence in place.
They accept new output locations and do not edit the saved records.
Use an empty C for their tables.
The two short CSV writers expose original and revised labels without a rerun.

    "$O/run" "$O/limits.mjs" "$C/limits.json.gz"
    "$O/run" "$O/cycles.mjs" "$C/cycles.json.gz"
    "$O/job" python3 -B "$O/casebook.py" "$C"
    "$O/job" python3 -B "$O/anchors.py" > "$C/anchors.csv"

[Round history](feedback.json) records which observed failure motivated each next comparison.
[compute.jsonl](compute.jsonl) gives actual argument vectors, elapsed time, CPU charge and exit status, including failures.
The commands below show the development mechanisms on the preserved original inputs, using an empty V.
The module hooks load the retained sources in memory.
They are never imported by the delivered solver.

    "$O/run" "$O/trial1.mjs" "$V/trial1.json"
    "$O/run" "$O/variants.mjs" "$V/variants.json"
    "$O/run" "$O/law2.mjs" "$V/law2.json"
    MODE=joint "$O/run" --import "$O/variant.mjs" "$O/probe.mjs" "$V/joint.json.gz"
    MODE=wave "$O/run" --import "$O/variant.mjs" "$O/probe.mjs" "$V/wave.json.gz"
    MODE=fallback "$O/run" --import "$O/variant.mjs" "$O/probe.mjs" "$V/fallback.json.gz"
    "$O/run" --import "$O/pressure.mjs" "$O/probe.mjs" "$V/pressure.json.gz"
    "$O/run" --import "$O/recovery.mjs" "$O/probe.mjs" "$V/recovery2.json.gz"
    "$O/run" --import "$O/settle.mjs" "$O/probe.mjs" "$V/recovery3.json.gz"
    "$O/run" --import "$O/limit.mjs" "$O/graze.mjs" "$V/limited.json.gz"

The verification scope is the bounded research checkout and saved traces.
The existing default paths were exercised by the focused tests and archived reproductions.
A full release suite, visual playback, match deployment and empirical boot calibration were outside this run.

## Final read-only verification

The [verification script](verify.py) reruns the archive and seal checks, regenerates the two patch byte streams in a private index, checks the stored metrics and checks all local links in these handoff notes.
Where the sibling closing receipt is present it also reruns its reader without the save argument and compares the result in memory.
The [SHA-256 list](evidence.sha256) covers fixed evidence and the evaluation tools, excluding the changing meter, final verification log and resource receipt.
The check mode does not rewrite any result.

    "$O/job" python3 -B "$O/verify.py"
