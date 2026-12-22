set -eu
sh "$OUT/cases.sh" both "$OUT/cases/tests/finite-boot.test.ts" > "$OUT/both-red-cull.txt" 2>&1 || grep -E '^..a ground sweep|fail [0-9]' "$OUT/both-red-cull.txt" | head -2
