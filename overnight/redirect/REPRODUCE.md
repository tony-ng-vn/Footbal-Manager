# Reproduce the saved decision

Use the checkout at `$EXPERIMENT_CHECKOUT`.
Its reviewed HEAD is `fa0d8af952a83b95c6d4e3617247448be6d6aa90`.
The experiment is already present as untracked files under `research/phase1/redirect`.
[redirect.patch](redirect.patch) contains exactly that directory, including new files.
Do not apply it over the existing files.
On a clean matching base the forward check is `git apply --check /path/to/redirect.patch` before `git apply /path/to/redirect.patch`.
Here the forward check ran against an isolated temporary index populated from the original commit.
The reverse check used the actual files.
No live index, game source, installed library or other checkout was modified.
See [patch-check.txt](patch-check.txt).

## Run conditions

The commands below are a reproduction recipe.
They already ran here.
Use them only with a separate compute allowance and a new empty destination.
Use Bash in the repository root.
Node 26.15.0 ran the native TypeScript and module hooks with a single execution thread.
No installation, server, learning package or browser is needed.
Use the existing local limiter on this machine.
Keep jobs serial and stop on a refused admission.
One execution includes only one short group.
A clean run on another machine needs an equivalent local low-load wrapper and does not need the archive except for the historical contact comparison.

```bash
set -eu
B=$PHASE1
S="$B/redirect"
R=research/phase1/redirect
D="$(mktemp -d "$S/reproduction.XXXXXX")"
redirect_slot() {
  "$HOME/.local/bin/agent-process" run --name phase1-redirect --ttl 42 -- \
    python3 "$B/slot.py" "$@"
}
redirect_node() {
  redirect_slot node --single-threaded --v8-pool-size=1 "$@"
}
redirect_panel() {
  local stage="$1" size="$2" opponent="$3" mode="$4"
  shift 4
  local IFS=,
  redirect_node "$R/study.mjs" "$D/$stage-$opponent-$mode.json" "$size" 25 "$*" "$opponent" "$mode"
}
redirect_slot shasum -a 256 -c "$S/freeze.sha256"
redirect_node --test --test-concurrency=1 --test-reporter=tap "$R/redirect.test.mjs" \
  tests/{small-player,small-movement,small-team,small-gaze,live-rules,eleven-feedback}.test.ts
redirect_node $REPO/node_modules/typescript/bin/tsc \
  --noEmit --target es2023 --module esnext --moduleResolution bundler --strict \
  --allowImportingTsExtensions --erasableSyntaxOnly --skipLibCheck "$R/prepare.ts"
```

The project test run was deliberately focused.
It is not a full shipping suite.
[focused-final.tap](focused-final.tap) includes seven research tests plus 51 existing cases.
[red-behavior.txt](red-behavior.txt) and [red-reselection.txt](red-reselection.txt) retain the initial negative results.
The type check used only the allowed read-only compiler.

## Native, historical and disjoint cases

```bash
redirect_node "$R/native.mjs" > "$D/native.json"
redirect_node "$R/baseline.mjs" "$D/native.json" "$B/receipts" > "$D/baseline-final.json"
redirect_node "$R/study.mjs" "$D/archive.json" 11 25 2201,2202,2203,2204,2205,83167 stock skid
for opponent in stock low
do
  redirect_panel select 11 "$opponent" load {9880200..9880207}
  redirect_panel select 11 "$opponent" skid {9880200..9880207}
done
for opponent in stock low
do
  redirect_panel validate 11 "$opponent" load {9880400..9880407}
  redirect_panel confirm 11 "$opponent" load {9880600..9880615}
  redirect_panel small 3 "$opponent" load {9880700..9880711}
done
redirect_slot cmp "$D/validate-stock-load.json" "$S/validate-stock-load.json"
```

Run `native.mjs` in a separate Node process without hooks.
Without the local receipt archive, omit the last argument of `baseline.mjs` to keep the native digest checks and skip the 21 contact comparisons.
The historical check runs 32 s, with 65 s on 2203.
It uses the saved event and original contact command.
The scored panels observe every strike up to 25 s and allow seven more seconds.
The observer sees valid unchanged base requests and captures the private receive decision.
It reruns one episode per original named release.
Dynamic hooks verify single literal insertion points in the pinned player and engine modules.
They deregister after loading, and callback state clears after every game.
A changed source anchor or an earlier import of the engine is an error.

## Offline reconciliation and animation

```bash
redirect_node "$R/limits.mjs" "$D/limits.json" "$D"/{archive,validate-stock-load,validate-low-load,confirm-stock-load,confirm-low-load}.json
redirect_node "$R/audit.mjs" "$D"
redirect_node "$R/trace.mjs" "$D" "$D/archive.json" "$D/confirm-stock-load.json"
redirect_slot cmp "$D/counts.csv" "$S/counts.csv"
redirect_slot cmp "$D/audit.json" "$S/audit.json"
redirect_slot cmp "$D/feasibility.csv" "$S/feasibility.csv"
redirect_slot cmp "$D/traces.json" "$S/traces.json"
```

The audit uses no simulator imports.
It checks control equality between the forecasts, counts gains and losses independently, verifies the declared player and command onset for all credited attempts, and applies the recorded rule.
Each paired metric is `[ordinary, option, newly present, removed]`.
A new loss is bad and a removed loss may still be unresolved.
The detailed branch is absent when no action changes.
Use the ordinary outcome for those rows.
Raw files retain kick time, sender, receiver, target, power onset, elapsed outcome times, movement, control, opponent and seven-second sensitivity.
Only the event export stores exact impact fractions and vectors.
The observer and saved rows are the authority for the four animation examples.
[TRACES.md](TRACES.md) describes how to use them.

## Controlled challenges

```bash
redirect_node "$R/isolate.mjs" "$D/isolate.json"
redirect_node "$R/cues.mjs" "$D/cues-final.json" skid
redirect_node "$R/cues.mjs" "$D/cues-load.json" load
redirect_node "$R/history.mjs" "$D/history-mask.json" "$D"/{validate-stock-load,validate-low-load,confirm-stock-load,confirm-low-load}.json
redirect_node "$R/history.mjs" "$D/every-sight.json" --all-open "$D"/{confirm-stock-load,confirm-low-load}.json
redirect_node "$R/rolling.mjs" "$D/rolling-final.json" near skid
redirect_node "$R/rolling.mjs" "$D/rolling-wide.json" wide skid
for layout in near wide
do
  redirect_node "$R/rolling.mjs" "$D/rolling-$layout-load.json" "$layout" load
  for distance in 5 7.5
  do
    redirect_node "$R/rolling.mjs" "$D/matched-$layout-$distance.json" "$layout" load "$distance"
  done
done
```

The explicit distance argument selects the extra matched-jitter development cases.
In the rolling files, `active` is a moving powered first pass and `onward` is the intended third foot after an impact turn.
They have no incoming release event.
They cannot be pooled with the match samples.

[feedback.json](feedback.json) records the original runs and corrections.
`history/r1.ts` through `history/r11.ts` are intermediate development snapshots, with earlier measurement code in `history/harness`.
They are retained for provenance.
Early measurements used the velocity after the remainder of a substep.
The frozen match driver recovers and checks the immediate exit itself and requires choice continuity.
Use `archive.json` and the frozen panels for the final definition.
The r14 historical comparison was reproduced with identical outcomes after the stricter attribution check.
No intermediate snapshot is required by the patch.

## Verification records

[parity.txt](parity.txt) and [native-final.json](native-final.json) establish the clean control replay.
[reproduced.txt](reproduced.txt) contains matching SHA-256 pairs for the fresh repetition of all eight reference validation games, the audit and the counts.
[freeze.sha256](freeze.sha256) fingerprints both forecasts, the hooks, the paired runner, scorer and panel driver.
[protocol.sha256](protocol.sha256) covers the design before opening the selection cases.
[feedback.json](feedback.json) preserves meaningful changes and failures.
[cpu.log](cpu.log) is the unfiltered run ledger, including early assertion failures, negative tests and diagnostic checks.
[checks.txt](checks.txt) summarizes the final verification.
