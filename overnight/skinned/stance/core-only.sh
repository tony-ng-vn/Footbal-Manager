set -eu
export FEET="$S/inputs"
node --single-threaded --import "$S/core-only.mjs" --test --test-isolation=none --test-concurrency=1 "$A/core.test.mjs"
