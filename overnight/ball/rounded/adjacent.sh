set -eu
model=$1
export MODEL=$model NO_COLOR=1
set -- tests/strike.test.ts tests/turf.test.ts tests/small-engine.test.ts tests/small-frame.test.ts tests/live-rules.test.ts tests/restart-play.test.ts tests/eleven-feedback.test.ts tests/eleven-restart.test.ts tests/small-match.test.ts tests/pitch.test.ts tests/eleven.test.ts
case "$model" in
 unified) set -- tests/finite-boot.test.ts tests/passive-catch.test.ts "$@";;
 catch) set -- tests/passive-catch.test.ts "$@";;
 precise) set -- tests/finite-boot.test.ts "$@";;
 flat) set -- "$OUT/cases/tests/boot-contact.test.ts" "$@";;
esac
if [ "$model" = unified ]; then
 set -- node --single-threaded --test --test-concurrency=1 "$@"
else
 set -- node --single-threaded --import "$OUT/use.mjs" --test --test-concurrency=1 "$@"
fi
rc=0
sh "$OUT/../with-deps.sh" "$@" > "$OUT/$model-adjacent.txt" 2>&1 || rc=$?
grep -E '^. (pass|fail|tests) |^..[a-zA-Z].*ms\)$' "$OUT/$model-adjacent.txt" | tail -4
if [ "$rc" -ne 0 ]; then grep -E '^(.[[:space:]]|not ok|Error)' "$OUT/$model-adjacent.txt" | head -6; fi
exit "$rc"
