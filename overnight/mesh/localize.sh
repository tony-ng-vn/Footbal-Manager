set -eu
node --single-threaded --test --test-isolation=none --test-concurrency=1 "$T/cover.test.mjs"
node --single-threaded "$M/localize.mjs"
