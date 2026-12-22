set -eu
for model in stock flat early closing; do
  rc=0
  sh "$OUT/cases.sh" "$model" "$OUT/cases/tests/finite-boot.test.ts" "$OUT/cases/tests/passive-catch.test.ts" > "$OUT/red-$model.txt" 2>&1 || rc=$?
  test "$rc" = 1
  grep -E 'pass [0-9]+$|fail [0-9]+$' "$OUT/red-$model.txt"
done
sh "$OUT/cases.sh" flat "$OUT/cases/tests/boot-contact.test.ts" > "$OUT/legacy-flat.txt" 2>&1
