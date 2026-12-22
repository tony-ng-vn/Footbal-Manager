set -eu
export FEET="$F"
node --single-threaded --test --test-isolation=none --test-concurrency=1 "$A/stance.test.mjs"
