set -eu
sh "$OUT/cases.sh" whole "$OUT/cases/tests/finite-boot.test.ts" > "$OUT/whole-red-reversal.txt" 2>&1 || grep -E 'pass |fail |^..a separating' "$OUT/whole-red-reversal.txt" | head -4
node --single-threaded "$OUT/weak.mjs" dev 9871208 9871231 stock closing early whole
