set -eu
node --single-threaded "$M/baseline.mjs"
node --single-threaded --test --test-isolation=none --test-concurrency=1 "$T/cover.test.mjs"
