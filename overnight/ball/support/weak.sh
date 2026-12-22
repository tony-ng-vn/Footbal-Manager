set -eu
node --single-threaded "$OUT/export.mjs" flightClosing early
node --single-threaded "$OUT/evaluate.mjs" weak flightClosing early
node --single-threaded "$OUT/controls.mjs" weak flightClosing early
node --single-threaded "$OUT/stress.mjs" weak 9855600 flightClosing early
MODEL=early NO_COLOR=1 node --single-threaded --import "$OUT/use.mjs" --test --test-concurrency=1 tests/boot-contact.test.ts tests/boot-height.test.ts tests/boot-top.test.ts tests/boot-graze.test.ts tests/small-engine.test.ts tests/small-frame.test.ts tests/live-rules.test.ts tests/eleven-feedback.test.ts > "$OUT/early-tests.txt"
