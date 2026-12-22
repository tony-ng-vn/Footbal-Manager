set -eu
name=$1
node --single-threaded "$OUT/build.mjs" "$name"
rc=0
sh "$OUT/cases.sh" "$name" "$OUT/cases/tests/finite-boot.test.ts" > "$OUT/$name-finite.txt" 2>&1 || rc=$?
printf 'finite %s\n' "$rc"
head -6 "$OUT/$name-finite.txt"
rc=0
sh "$OUT/cases.sh" "$name" "$OUT/cases/tests/boot-contact.test.ts" > "$OUT/$name-legacy.txt" 2>&1 || rc=$?
printf 'legacy %s\n' "$rc"
head -10 "$OUT/$name-legacy.txt"
node --single-threaded "$OUT/forensics.mjs" "$name" "$name"
sh "$OUT/oracle.sh" "$name"
