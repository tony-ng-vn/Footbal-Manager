set -eu
label=$1
key=9855800
models='stock chosen minimal early r9'
node --single-threaded "$OUT/stress.mjs" "$label" "$key" chosen minimal early r9
node --single-threaded "$OUT/vertical.mjs" "$label" "$key" $models
node --single-threaded "$OUT/squeeze.mjs" "$label" "$key" stock chosen minimal
node --single-threaded "$OUT/motor.mjs" "$label" "$key" stock chosen early r9
node --single-threaded "$OUT/live-fresh.mjs" "$label" "$key" $models
