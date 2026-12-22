set -eu
node --single-threaded "$OUT/export.mjs" stock height r9
MODEL=height NO_COLOR=1 node --single-threaded --import "$OUT/use.mjs" --test --test-concurrency=1 tests/boot-height.test.ts > "$OUT/height-green.txt"
node --single-threaded "$OUT/controls.mjs" height stock height r9
