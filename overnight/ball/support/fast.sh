set -eu
node --single-threaded "$OUT/export.mjs" quicker
MODEL=quicker NO_COLOR=1 node --single-threaded --import "$OUT/use.mjs" --test --test-concurrency=1 tests/boot-contact.test.ts > "$OUT/quicker-tests.txt"
node --single-threaded "$OUT/cost.mjs" quicker stock chosen quicker minimal r9
node --single-threaded "$OUT/vertical.mjs" quicker 9855600 quicker
node --single-threaded "$OUT/stress.mjs" quicker 9855600 quicker
