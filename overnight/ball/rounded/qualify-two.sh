set -eu
python3 "$OUT/seven.py"
node --single-threaded "$OUT/forensics.mjs" qualified r7 cylinder precise catch unified > "$OUT/qualified-paths.log"
sh "$OUT/oracle.sh" qualified
node --single-threaded "$OUT/anchors.mjs" qualified stock r7 r9 flat cylinder precise catch unified > "$OUT/qualified-anchors.log"
node --single-threaded "$OUT/old-diff.mjs" qualified flat cylinder precise unified > "$OUT/qualified-diff.log"
node --single-threaded "$OUT/air.mjs" qualified 9871000 9871207 stock r7 cylinder precise unified > "$OUT/qualified-air.log"
node --single-threaded "$OUT/weak.mjs" qualified 9871208 9871231 stock r7 cylinder precise catch unified > "$OUT/qualified-weak.log"
node --single-threaded "$OUT/reversal.mjs" qualified cylinder precise unified > "$OUT/qualified-reversal.log"
