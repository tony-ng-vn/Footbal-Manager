# Reproduction on the reviewed branch

The only working directory used is `$EXPERIMENT_CHECKOUT`.
The branch is `t3/football-21-resolve-sustained-pressure`.
HEAD is `fa0d8af952a83b95c6d4e3617247448be6d6aa90`.
Source changes live in ignored `artifacts/phase1/persistent/stop` only.
There is no tracked edit to the game, no new checkout and no commit.
The pre-existing untracked directory `.entire/` is unrelated.
The public Node tests used v26.15.0 and TypeScript checks used the existing 5.9.3 compiler read-only.
No package installation, browser, GPU, external session, score tuning or remote write is involved.

## Smallest independent check

Use the reviewed repository as the current directory.
This is the portable check for a future admitted run.
It reads the sealed files and creates only a temporary directory under ignored scratch.
The helper verifies the base and each standalone SHA, applies one patch at a time to its reviewed files, verifies the new files, links unchanged siblings from the same checkout, and runs all tests supplied in that patch.
It uses no research imports, old experiment code or active worktree edits.
The full patch contains the solver.
Never stack the solver patch on the full patch.

```sh
P=$PHASE1
O="$P/persistent/stop"
"$HOME/.local/bin/agent-process" run --name phase1-stop-portable --ttl 150 -- python3 "$P/slot.py" python3 -B "$O/portable.py"
```

The saved [successful run](portable.log) has 15 solver and 35 full tests.
The separate [regression](regression.log) includes 15 relevant stock test files and has one explicit failure in restart-play.test.ts at line 125.
The very first archive attempt emitted invalid diff prefixes.
They were corrected before freeze.
The first portable harness also failed because its temporary physics directory omitted unchanged sibling modules after adding motion.ts.
Only that link setup changed to obtain the passing rerun.
[The failure log](portable-missing-siblings.log) is retained.
The final verification rechecked both standalone patches against the index and the incremental patch in reverse.
[The records](archive.log) and [frozen digests](FREEZE.json) document these checks.

## Which patch to review

| File | Exact starting point | Scope |
| --- | --- | --- |
| [solver.patch](solver.patch) | fa0d8af952a83b95c6d4e3617247448be6d6aa90 | Independently tested response and prior standalone support law, with an optional unilateral row and driver tests |
| [full.patch](full.patch) | Same reviewed commit | All nine source files and six test files, including the rejected caller |
| [incremental.patch](incremental.patch) | Reviewed commit plus [the frozen parent](../full.patch) with SHA256 2fae8736f28a48b1692120b1f0c9f2f67228480394f589c2a895d001ba8f63c7 | Only this cycle's delta to the same full bytes |

[package.py](package.py) generates all three and checks exact forward, reverse and composition results.
The generator uses the unchanged parent and its two verified scratch sets.
The portable check needs only the reviewed checkout and the standalone artifacts.
The parent solver includes its own minimal caller and frame compatibility edits.
The new solver adds the existing ankle mass export, the response implementation and the driver tests to those bytes.
The travel guide, automatic binding, immediate ground transfer, pressure predictor and event changes belong only to the composite.
It is intentional that a stock caller never engages the optional constraint automatically in the isolated solver result.
The original parent, other experiments and reviewed sources are untouched.

## Reproducing the measured checks

The lab scripts require the saved reference tapes.
[inputs.json](inputs.json) lists the hashes relative to the phase folder.
The [source manifest](FREEZE.json) also pins the lab scripts that were used for selection and validation.
The final checks include three extra post-freeze diagnostic modules, recheck.mjs, restart-check.mjs and dense.mjs.
They add observation only.
The [full checksum list](SHA256SUMS) covers these files too.
The historical [CPU ledger](cpu.jsonl) records each admitted command and its exit status.
The launch names in [feedback.json](feedback.json) identify the matching ledger rows.
Statuses for deliberate failing controls are preserved.
The original wrapper writes a meter entry, so do not point it at the sealed report for a repeat.

For a separately budgeted future replay in this same reviewed checkout, these commands place new evidence in a fresh ignored directory.
The saved mounts `artifacts/phase1/persistent/verified`, `artifacts/phase1/persistent/stop/solver-only` and `artifacts/phase1/persistent/stop/candidate` hold only changed modules.
Mounts are used by the extensive empirical checks only.
The runner redirects module reads, never the reviewed files.
One job at a time goes through the shared admission and load checks.
Do not launch subsequent batches if admission is refused.

```sh
export P=$PHASE1
export F="$P/persistent" C="$P/compression" R="$P/receipts"
export A=artifacts/phase1/persistent
export L="$A/stop" UV_THREADPOOL_SIZE=1
saved="$F/stop"
export O="$(mktemp -d "$PWD/$L/repeat.XXXXXXXX")"
cp "$saved"/*.mjs "$saved"/batch.sh "$saved"/regression.sh "$saved"/meter.py "$saved"/limit.py "$saved"/FREEZE.json "$saved"/stop.json "$O/"
run_pressure_batch() {
  local name="$1"
  shift
  "$HOME/.local/bin/agent-process" run --name phase1-stop-recheck --ttl 150 -- python3 "$P/slot.py" python3 -B "$O/meter.py" "$name" "$@"
}
run_pressure_batch local bash "$O/batch.sh" local
run_pressure_batch direct bash "$O/batch.sh" direct
run_pressure_batch analytic bash "$O/batch.sh" analytic
run_pressure_batch development bash "$O/batch.sh" development
run_pressure_batch holdout bash "$O/batch.sh" holdout
run_pressure_batch motor bash "$O/batch.sh" motor
run_pressure_batch match bash "$O/batch.sh" match
run_pressure_batch timing bash "$O/batch.sh" timing
export ARM=candidate
run_pressure_batch audit node --single-threaded --import "$O/mount.mjs" "$O/recheck.mjs"
run_pressure_batch dense node --single-threaded --import "$O/mount.mjs" "$O/dense.mjs"
run_pressure_batch restart node --single-threaded --import "$O/mount.mjs" "$O/restart-check.mjs"
run_pressure_batch checks bash "$O/batch.sh" checks
```

The last job is expected to exit nonzero on the recorded post constraint.
For the paired restart replay set ARM to verified for the restart command.
The [earlier 1176](../../compression/negative-1176.json) and the [archived motor inputs](../../ball/rounded/witnesses.json) are fixed data.
The rounded collision engine is not loaded.
The exact 1158 continuations use the stock solver through that boundary and recorded r9 overrides only in the r9 prefix.
Reusing the tapes after that point would invalidate the controller test.
A focused type check in this checkout uses `node --single-threaded "$saved/types.cjs" candidate focused` through the same limiter.
The no-emit project check was run before the last regression test addition.
The final focused no-emit run includes all 15 frozen files and skips checking library declarations.

## Evidence map

- [Trial archive](trials.tar.gz) contains the 119 compacted early logs and intermediate observations under their original names.
  [Trial sources](trial-sources.json.gz) stores r1 through r23 as path-to-hash maps with a deduplicated hash-to-text table.
  The test additions made at freeze are in full.patch.
  [compact.py](compact.py) checks byte equality before removing any duplicated loose trial files.
- [axial.py](axial.py) accounts for driver work at internal stops and [energy.py](energy.py) separates landing, mechanical reaction and circular motion.
  [compare.py](compare.py) reads the frozen histories to produce [comparison.json](comparison.json).
  These summaries read data relative to this report and its frozen parent.
  The raw single-block mixed console log prints NaN for the absent private end-gap field when the post branch terminates early.
  The field is missing in the observer.
  The public ball state remains finite.
- Each validation JSON summary has a matching gzipped raw history.
  The raw player list retains the contact kind, time and speed, and the per-group lists retain measured impulse, spin and reaction.
  Identical signed and reversed paths are represented by an empty difference list.
  Differing ones would be stored separately.
  The saved failed path contains the entire ordered callback prefix.
- [audited.json](audited.json) and [the corrected ledger](ledger-corrected.json.gz) supersede only the two raw observer errors described in [RESULTS.md](RESULTS.md).
  The early screen used observer-only overflow diagnostics on an experimental pressure onset loop.
  It did not change the public physics guard.
- [dense.json](dense.json) reports increasing impulse between open prefixes.
  [The full samples](dense-traces.json.gz) retain the two coordinate evaluations and time differences.
  [The witness archive](witness.json.gz) retains actual starts and complete group and segment histories.
- [Direct check](direct-blind.json), [motor histories](motor-candidate.json.gz), [stock-prefix continuation](live-candidate-stock-32.json.gz), [r9-prefix continuation](live-candidate-r9-32.json.gz), [first fresh opening](live-candidate-9887900-32.json.gz) and [second fresh opening](live-candidate-9887901-32.json.gz) are separate validation layers.
  The two archived controls also have 128-sample instrumentation repeats.
