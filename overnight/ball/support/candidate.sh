set -eu
model=$1
shift
sh "$OUT/panel.sh" "$model" "$@"
node --single-threaded "$OUT/support-cases.mjs" "$model" "$model"
