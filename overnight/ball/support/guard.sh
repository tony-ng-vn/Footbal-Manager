set -eu
models='blocked airBlock centreBlock'
node --single-threaded "$OUT/export.mjs" $models
for m in $models; do
 MODEL=$m NO_COLOR=1 node --single-threaded --import "$OUT/use.mjs" --test --test-concurrency=1 tests/boot-contact.test.ts > "$OUT/$m-tests.txt"
done
node --single-threaded "$OUT/vertical.mjs" guard 9855600 $models
node --single-threaded "$OUT/squeeze.mjs" guard 9855600 $models
node --single-threaded "$OUT/motor.mjs" guard 9855600 stock $models
node --single-threaded "$OUT/evaluate.mjs" guard $models
