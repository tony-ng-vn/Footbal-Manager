set -eu
node --single-threaded --test --test-isolation=none --test-concurrency=1 "$T/cover.test.mjs"
node --single-threaded "$T/run.mjs" "$M/columns.json" focus
