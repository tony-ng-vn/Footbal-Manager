set -eu
id=$1
node --single-threaded "$OUT/air.mjs" "$id" 9871700 9871777 stock r7 flat cylinder precise catch unified > "$OUT/$id-air.log"
node --single-threaded "$OUT/weak.mjs" "$id" 9871780 9871803 stock r7 flat cylinder precise catch unified > "$OUT/$id-weak.log"
node --single-threaded "$OUT/support.mjs" "$id" 9871824 9871827 stock flat cylinder unified > "$OUT/$id-support.log"
node --single-threaded "$OUT/transfer.mjs" "$id" 9871828 9871831 stock flat cylinder unified > "$OUT/$id-transfer.log"
node --single-threaded "$OUT/edges.mjs" "$id" 9871832 9871847 stock flat cylinder unified > "$OUT/$id-edges.log"
node --single-threaded "$OUT/signals.mjs" "$id" 9871852 9871867 stock flat unified > "$OUT/$id-signals.log"
