# Reproducing the clock comparison

The working copy already contains the lab.
Do not apply either patch on top of the existing edits.
Use [the complete patch](clock.patch) on fa0d8af952a83b95c6d4e3617247448be6d6aa90 or [the increment](clock-increment.patch) on the published encounter source tree 6cef705e027b27eab79203602bf224c6e27845b3.
The two routes produce tree 917ace2ea001256cc008cbc22ba7974e69342f0e.
The [package proof](package.txt) used a private index and private object directory for both applications, checked the working copy in reverse and compared all 73 files byte for byte.
No new checkout, remote changes or commits were needed.
Only the inherited full prerequisite changes a file outside research.

## Source and input pinning

The [seal](freeze.json) is identical to research/phase1/encounter-clock/seal.json in both patch routes.
Its 116 source hashes and 20 evidence hashes were recorded before the first fresh case.
The packed protocol is identical to [the selection](selection.md).
All input paths in the source hash list are relative to the project root.
The optional evidence hashes are relative to this evidence directory.
[The original manifest](original.json) protects the earlier encounter source and results.
[The shoe extraction check](shoe-modules.txt) verifies the import prefixes against the original patch and shoe freeze.
The command without an extraction argument verifies the three copies.
The freeze command without a seal argument verifies the recorded selections.
Never regenerate a seal on observed results.

## Commands

Run from the repository root in an authorized isolated environment.
The following examples use the original local paths so another session can find the saved inputs.
The same fresh study runs without those paths using the self-contained patch instructions in the new research README.
The local [job wrapper](job) applies the shared one-slot limiter through agent-process.
[The Node wrapper](run) also uses the original read-only three resolver.
They append the live resource ledger and enforce the original hard budget.
Do not use that ledger for a new allocation.
Use a separate authorized ledger and new folder for any independent repeat.
Each line is a separate admission.

```sh
P=$PHASE1
E="$P/encounter"
C="$E/clock"
R=research/phase1/encounter
D=research/phase1/encounter-clock
"$C/job" python3 "$C/preflight.py"
"$C/job" python3 "$C/shoe.py"
"$C/job" python3 "$C/freeze.py"
"$C/job" python3 "$C/package.py" --verify
"$C/run" --test --test-concurrency=1 --test-isolation=none "$D/clock.test.mjs" "$R/encounter.test.mjs" research/phase1/timing/timing.test.mjs
"$C/run" "$D/archive.mjs" "$E/frozen"
"$C/run" "$D/develop.mjs" "$E/frozen" retry
"$C/run" "$D/develop.mjs" "$E/frozen" once5
"$C/run" "$D/develop.mjs" "$E/frozen" retry5 jitter
"$C/run" "$D/challenge.mjs" "$E/frozen"
"$C/run" "$D/limits.mjs" "$E/frozen"
CLOCK_NEED=8 "$C/run" "$D/fresh.mjs" "$C/freeze.json" OUT ordinary 0
"$C/job" python3 "$D/report.py" OUT REPORT
```

In the fresh command substitute each of ordinary, wide, response and responseWide and each of 0, 1 and 2 before running the report.
The original final two admissions and repeats used CLOCK_NEED=6 within the same outer TTL.
Stop on a failed admission.
A repeated job after a pre-start queue limit must use exactly the same arguments and preserve the denial log.
Files are exclusive-create.
Use the existing [fresh records](fresh) as OUT and a new REPORT location to recompute the aggregate without running physics.

The [independent readback](independent.py) checks all 12 raw byte hashes, deadlines, episode limits, participant support, motor requests, unaffected controls and paired tables.
[The motor replay](admissions.mjs) never calls the admission predicate.
It requests each distinct attempted tick on the real uncommitted single-use motor from the same initial gait.
Neither program reassigns a primary score.
The other files in the [report directory](report) preserve first cutoffs, per-draw indicators, contrasts and full summaries.
[The post-study witness selector](explain.py) takes the first qualifying case in key order for each diagnostic and lists every difference, including losses.
It has no effect on the hold rule.

## Verification receipts

The [final byte proof](proof.txt) runs [prove.py](prove.py) from the repository root with the described job wrapper.
It checks original pins, source and dependency seals, both source patch routes, reconstructed totals, the independent comparisons and the two repeated batches.
The [numerical stress checks](recheck.mjs) and [tie check](tie.mjs) use the Node wrapper.
The [complete regression suite](tests-all.txt) adds research/phase1/encounter/replay.test.mjs, research/phase1/feet/feet.test.mjs, research/phase1/feet/export.test.mjs, tests/body.test.ts, tests/small-movement.test.ts, tests/motion.test.ts, tests/strike.test.ts, tests/footballer.test.ts and tests/ball-replay.test.ts to the three tests above.
The [accounting method](COMPUTE.md) covers every numerical job, including failures and retries.
The SHA256 list covers the completed evidence, excluding the checksum file itself, the live append-only ledger and the final checksum verification log.
