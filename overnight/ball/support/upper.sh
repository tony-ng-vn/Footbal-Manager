set -eu
sh "$OUT/candidate.sh" upperSide tests/boot-height.test.ts tests/small-engine.test.ts tests/small-frame.test.ts tests/live-rules.test.ts
sh "$OUT/candidate.sh" upper tests/boot-height.test.ts tests/boot-top.test.ts tests/small-engine.test.ts tests/small-frame.test.ts tests/live-rules.test.ts
node --single-threaded "$OUT/stress.mjs" upper 9855600 upperSide upper
