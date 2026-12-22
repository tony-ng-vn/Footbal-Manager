set -eu
owned=
link="$OUT/cases/src"
if [ ! -e "$link" ] && [ ! -L "$link" ]; then
 ln -s "$PWD/src" "$link"
 owned=yes
fi
test "$(readlink "$link")" = "$PWD/src"
cleanup() {
 if [ "$owned" = yes ] && [ -L "$link" ] && [ "$(readlink "$link")" = "$PWD/src" ]; then unlink "$link"; fi
}
trap cleanup EXIT
cmp "$OUT/cases/tests/boot-contact.test.ts" "$OUT/inherited/checkout/boot-contact.test.ts"
for model in flat unified; do
 rc=0
 log="$OUT/check-$model-historical.txt"
 sh "$OUT/cases.sh" "$model" "$OUT/cases/tests/boot-contact.test.ts" > "$log" 2>&1 || rc=$?
 printf '%s\n' "$model"
 grep -E ' (tests|pass|fail) [0-9]+$' "$log" | tail -3
 if [ "$model" = flat ]; then
  test "$rc" = 0
  grep -q 'pass 10$' "$log"
 else
  test "$rc" = 1
  grep -q 'fail 6$' "$log"
  grep -q 'pass 4$' "$log"
 fi
done
