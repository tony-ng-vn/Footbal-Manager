set -eu
node --single-threaded "$OUT/export.mjs" chosen minimal stock r9 early
node --single-threaded "$OUT/evaluate.mjs" chosen-dev chosen
node --single-threaded "$OUT/controls.mjs" chosen-dev chosen
node --single-threaded "$OUT/support-cases.mjs" chosen-dev chosen
node --single-threaded "$OUT/stress.mjs" chosen-dev 9855600 chosen
node --single-threaded "$OUT/vertical.mjs" chosen-dev 9855600 chosen
node --single-threaded "$OUT/squeeze.mjs" chosen-dev 9855600 chosen
