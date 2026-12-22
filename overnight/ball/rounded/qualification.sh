set -eu
node --single-threaded "$OUT/build-four.mjs" cylinder precise unified
for m in cylinder precise unified; do
 set -- "$OUT/cases/tests/finite-boot.test.ts"
 if [ "$m" = unified ]; then set -- "$@" "$OUT/cases/tests/passive-catch.test.ts"; fi
 sh "$OUT/cases.sh" "$m" "$@" > "$OUT/$m-tests.txt" 2>&1 || grep -E '^..a resting|fail [0-9]' "$OUT/$m-tests.txt"
 sh "$OUT/cases.sh" "$m" "$OUT/cases/tests/boot-contact.test.ts" > "$OUT/$m-legacy.txt" 2>&1 || :
done
node --single-threaded "$OUT/transfer.mjs" qualify 9871270 9871277 cylinder precise unified
node --single-threaded "$OUT/support.mjs" qualify 9871260 9871267 cylinder precise unified
