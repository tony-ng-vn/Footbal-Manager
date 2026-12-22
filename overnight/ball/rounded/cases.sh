set -eu
export NO_COLOR=1
export MODEL=$1
shift
exec node --single-threaded --import "$OUT/use.mjs" --test --test-concurrency=1 "$@"
