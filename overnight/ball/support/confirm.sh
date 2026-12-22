set -eu
node --single-threaded "$OUT/export.mjs" review minimal
mkdir -p "$OUT/isolated/tests"
test -L "$OUT/isolated/src" || ln -s "$PWD/src" "$OUT/isolated/src"
cp "$OUT/test-sources/minimal.test.ts" "$OUT/isolated/tests/boot-contact.test.ts"
MODEL=minimal NO_COLOR=1 node --single-threaded --import "$OUT/use.mjs" --test --test-concurrency=1 "$OUT/isolated/tests/boot-contact.test.ts" > "$OUT/minimal-tests.txt"
node --single-threaded "$OUT/evaluate.mjs" selected review minimal
node --single-threaded "$OUT/controls.mjs" selected review minimal
node --single-threaded "$OUT/support-cases.mjs" selected review minimal
node --single-threaded "$OUT/stress.mjs" selected 9855600 review minimal
SAMPLES=256 DETAIL=0 node --single-threaded "$OUT/evaluate.mjs" dense stock r9 review
