set -eu
export FEET="$S/inputs"
node --single-threaded --test --test-isolation=none --test-concurrency=1 "$A"/*.test.mjs
