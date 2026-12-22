set -eu
node --single-threaded "$OUT/air.mjs" four 9871000 9871207 stock rim finite both > "$OUT/four-air.log"
node --single-threaded "$OUT/weak.mjs" four 9871208 9871231 stock rim finite catch both > "$OUT/four-weak.log"
node --single-threaded "$OUT/pressure.mjs" four 9871400 9871407 rim finite both > "$OUT/four-pressure.log"
