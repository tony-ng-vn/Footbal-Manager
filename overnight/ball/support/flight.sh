set -eu
sh "$OUT/candidate.sh" flight tests/boot-height.test.ts tests/boot-top.test.ts tests/boot-graze.test.ts tests/small-engine.test.ts tests/small-frame.test.ts tests/live-rules.test.ts
node --single-threaded "$OUT/stress.mjs" flight 9855600 flight
