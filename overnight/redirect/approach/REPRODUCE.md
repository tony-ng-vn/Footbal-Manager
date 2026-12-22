# Reproduction

Use the existing isolated checkout at `$EXPERIMENT_CHECKOUT`.
It already has the optional source files.
Its HEAD is `fa0d8af952a83b95c6d4e3617247448be6d6aa90`.
Do not apply a second copy over those files.
The patch is standalone for that reviewed base.
[full.patch](full.patch) includes the original experiment plus this follow-up.
[increment.patch](increment.patch) contains only `research/phase1/redirect/approach` for a tree with the original [redirect.patch](../redirect.patch) applied.
Either route was checked in a private temporary index and object directory, reversed and compared byte-for-byte to every source file.
The identical resulting tree was `c0a32de5bc49aacc349ec7cd3b476505a72d3be9`.
See [the check](patch-check.txt) and [local verification script](check-patch.sh).
The real Git index, source game and shared installation did not change.

On a clean matching base, check and apply just the full patch.
Use only an authorized research checkout.
The commands are a recipe, and have already been tested here.
Use a fresh output directory and separate compute allowance for any repeat.
Node 26.15.0 handled native TypeScript and the existing observation hooks.
No dependency installation is needed.
For research on this Mac, use Bash from the repository root with this wrapper.
Run one invocation at a time and stop on refused admission.
The wrapper puts the time and memory check before all computation.
The included [meter](meter.py) was added inside that wrapper for this cycle and logs the greater of elapsed and child CPU time for each group.

```bash
set -eu
B=$PHASE1
P="$B/redirect"
O="$P/approach"
R=research/phase1/redirect
A="$R/approach"
D="$(mktemp -d "$O/reproduction.XXXXXX")"
export B P O R A D
run_one() {
  "$HOME/.local/bin/agent-process" run --name phase1-approach --ttl 38 -- \
    python3 "$B/slot.py" env UV_THREADPOOL_SIZE=1 "$@"
}
node_one() {
  run_one node --single-threaded --v8-pool-size=1 "$@"
}
```

## Pilot

These are the only fresh starts used.
There are no further validation runs after the locked minimum-coverage stop.
The native comparison starts in a separate Node process with no observation hooks.

```bash
node_one "$A/panel.mjs" cover "$D/pilot-a.json" 9889000 4 both
node_one "$A/panel.mjs" cover "$D/pilot-b.json" 9889004 4 both
node_one "$A/report.mjs" "$D/pilot" "$D/pilot-a.json" "$D/pilot-b.json"
node_one "$A/native-check.mjs" "$D/pilot-a.json"
node_one "$A/check.mjs" "$D"
run_one cmp "$D/pilot-a.json" "$O/pilot-a.json"
run_one cmp "$D/pilot-b.json" "$O/pilot-b.json"
```

Expect 8 starts, 16 opening passages, 76 open feeds and a coverage stop.
See [the two identical repeat hashes](repeat.txt), [native comparison](native.txt), [independent counts](audit.json) and [summary](pilot-summary.txt).

## Inspected development and exact replay

The historical controls served as development examples only.
The first diagnostic checks can optionally take `"$P"` as the last parameter to compare to old panel rows.
The following steps run without any original archive.
The portable test checked all five live examples, prior path hashes, private approach rows and disabled-power outcomes.
The original four full recordings are unnecessary.
The earlier development tables have fewer diagnostics than the final pilot schema, so compare common observations and counts when reproducing them.

```bash
node_one "$A/diagnose.mjs" "$D/diagnose.json"
node_one "$A/pivots.mjs" "$D/pivots.json"
node_one "$A/attention.mjs" "$D/pivots.json"
node_one "$A/probe.mjs" late "$D/late.json"
node_one "$A/probe.mjs" face "$D/face.json"
node_one "$A/probe.mjs" blind "$D/blind.json"
node_one "$A/probe.mjs" provisional "$D/provisional.json"
node_one "$A/probe.mjs" brake "$D/brake.json"
node_one "$A/probe.mjs" extra "$D/extra.json"
node_one "$A/panel.mjs" late "$D/inspect-late.json" 9880400 8 both
node_one "$A/recheck.mjs" "$D/inspect-late.json" "$D/inspect-blind.json" blind
node_one "$A/recheck.mjs" "$D/inspect-late.json" "$D/inspect-brake.json" brake
node_one "$A/recheck.mjs" "$D/inspect-late.json" "$D/inspect-extra.json" extra
node_one "$A/witness.mjs" "$D" "$D/pilot-a.json" "$D/pilot-b.json"
```

The witness uses the final development comparison only to verify the fallback gain.
For direct replay from existing measured evidence without rerunning development, copy `inspect-extra.json` into a fresh destination and point `witness.mjs` at the two saved pilot files.
The input path is used only by the audit and never enters a decision.
[The four brief case reports](CASES.md) explain the time and event fields.

## Focused checks

The existing shared compiler was used read-only.

```bash
node_one --test --test-concurrency=1 --test-reporter=tap "$A/approach.test.mjs" \
  tests/{small-player,small-movement,small-gaze,small-team,live-rules,eleven-feedback}.test.ts
node_one $REPO/node_modules/typescript/bin/tsc \
  --noEmit --target es2023 --module esnext --moduleResolution bundler --strict \
  --allowImportingTsExtensions --erasableSyntaxOnly --skipLibCheck "$A/cover.ts"
run_one shasum -a 256 -c "$O/frozen.sha256"
```

[The focused suite](tests.tap) passed 56 tests.
The new tests catch constant refusal, a lost original receipt, a late re-kick, a false assumed next sight and a meaningful delayed abort.
[The initial failure](red.tap) used the old optional controller in place of the revision.
[The compiler](typecheck.txt) and [pre-lock tests](prelock.txt) passed.
The full shipping suite and prolonged games were outside this local experiment.
No GPU, browser, remote writes, installation or publication was used.
