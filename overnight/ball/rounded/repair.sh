set -eu
node --single-threaded "$OUT/build-four.mjs" sphere sweep
sh "$OUT/cases.sh" sweep "$OUT/cases/tests/finite-boot.test.ts" "$OUT/cases/tests/passive-catch.test.ts" > "$OUT/sweep-new.txt" 2>&1
sh "$OUT/cases.sh" sphere "$OUT/cases/tests/finite-boot.test.ts" > "$OUT/sphere-new.txt" 2>&1
sh "$OUT/cases.sh" catch "$OUT/cases/tests/passive-catch.test.ts" > "$OUT/catch-only-new.txt" 2>&1
node --single-threaded "$OUT/reversal.mjs" corrected sphere sweep
node --single-threaded "$OUT/air.mjs" corrected 9871000 9871207 stock flat sphere sweep > "$OUT/corrected-air.log"
node --single-threaded "$OUT/weak.mjs" corrected 9871208 9871231 stock sphere catch sweep > "$OUT/corrected-weak.log"
node --single-threaded "$OUT/pressure.mjs" corrected 9871400 9871407 sphere sweep > "$OUT/corrected-pressure.log"
node --single-threaded "$OUT/anchors.mjs" corrected stock flat r9 sphere catch sweep > "$OUT/corrected-anchors.log"
node --single-threaded "$OUT/old-diff.mjs" corrected flat sphere sweep > "$OUT/corrected-diff.log"
