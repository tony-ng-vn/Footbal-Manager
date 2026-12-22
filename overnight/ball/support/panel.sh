set -eu
export NO_COLOR=1
model=$1
shift
node --single-threaded "$OUT/export.mjs" "$model"
node --single-threaded "$OUT/evaluate.mjs" "$model" "$model"
node --single-threaded "$OUT/controls.mjs" "$model" "$model"
if test "$#" -gt 0; then
  MODEL="$model" node --single-threaded --import "$OUT/use.mjs" --test --test-concurrency=1 "$@" > "$OUT/$model-tests.txt"
fi
