set -eu
sh "$OUT/cases.sh" sweep "$OUT/cases/tests/finite-boot.test.ts" > "$OUT/sweep-red-transfer.txt" 2>&1 || grep -E '^..a resting|fail [0-9]' "$OUT/sweep-red-transfer.txt" | head -2
