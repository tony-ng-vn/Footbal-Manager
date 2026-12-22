set -eu
node --single-threaded "$OUT/unobserved.mjs" chosen
MODEL=stock node --single-threaded --import "$OUT/use.mjs" "$OUT/unobserved.mjs" stock
MODEL=r9 node --single-threaded --import "$OUT/use.mjs" "$OUT/unobserved.mjs" r9
