set -eu
node --single-threaded "$OUT/export.mjs" low tight
node --single-threaded "$OUT/support-cases.mjs" compliance low tight
node --single-threaded "$OUT/controls.mjs" compliance low tight
node --single-threaded "$OUT/evaluate.mjs" compliance low tight
