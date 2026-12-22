set -eu
node --single-threaded "$OUT/export.mjs" freeHigh
MODEL=freeHigh NO_COLOR=1 node --single-threaded --import "$OUT/use.mjs" --test --test-concurrency=1 tests/boot-contact.test.ts > "$OUT/freeHigh-tests.txt"
node --single-threaded "$OUT/vertical.mjs" spring 9855600 freeHigh
node --single-threaded "$OUT/squeeze.mjs" spring 9855600 stock review freeHigh
