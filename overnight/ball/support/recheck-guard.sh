set -eu
node --single-threaded "$OUT/motor.mjs" guard2 9855600 stock review blocked airBlock centreBlock
node --single-threaded "$OUT/evaluate.mjs" guard2 blocked airBlock centreBlock
