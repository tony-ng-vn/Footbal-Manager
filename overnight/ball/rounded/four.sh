set -eu
node --single-threaded "$OUT/build-four.mjs" rim finite catch both
for model in rim finite catch both; do
 rc=0
 sh "$OUT/cases.sh" "$model" "$OUT/cases/tests/finite-boot.test.ts" "$OUT/cases/tests/passive-catch.test.ts" > "$OUT/$model-new.txt" 2>&1 || rc=$?
 printf '%s %s\n' "$model" "$rc"
 grep -E 'pass [0-9]+|fail [0-9]+|^..a separating' "$OUT/$model-new.txt" | head -4
done
node --single-threaded "$OUT/anchors.mjs" four stock rim finite catch both > "$OUT/four-anchors.log"
node --single-threaded "$OUT/reversal.mjs" four rim finite both > "$OUT/four-reversal.log"
