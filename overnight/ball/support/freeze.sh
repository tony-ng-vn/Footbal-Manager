set -eu
test ! -e "$OUT/freeze.sha256"
cmp src/small-match/rules/contact.ts "$OUT/versions/chosen/contact.ts"
cmp src/small-match/ankle.ts "$OUT/versions/chosen/ankle.ts"
cmp tests/boot-contact.test.ts "$OUT/chosen/boot-contact.test.ts"
git diff --exit-code fa0d8af -- src/small-match/rules/compression.ts
date -u '+%FT%TZ' > "$OUT/freeze.time"
shasum -a 256 src/small-match/rules/contact.ts src/small-match/ankle.ts tests/boot-contact.test.ts src/small-match/rules/compression.ts \
  "$OUT"/FREEZE.md "$OUT"/chosen/*.ts "$OUT"/r9/*.ts "$OUT"/r9/*.mjs "$OUT"/versions/*/*.ts "$OUT"/test-sources/minimal.test.ts \
  "$OUT"/probe.mjs "$OUT"/metrics.mjs "$OUT"/release.mjs "$OUT"/evaluate.mjs "$OUT"/stress.mjs "$OUT"/controls.mjs "$OUT"/support-cases.mjs \
  "$OUT"/variants.mjs "$OUT"/live-fresh.mjs "$OUT"/squeeze.mjs "$OUT"/vertical.mjs "$OUT"/motor.mjs "$OUT"/cost.mjs "$OUT"/fresh.sh "$OUT"/confirm-repeat.sh > "$OUT/freeze.sha256"
head -4 "$OUT/freeze.sha256"
