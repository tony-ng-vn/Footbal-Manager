set -eu
node --single-threaded "$M/native.mjs"
node --single-threaded "$T/run.mjs" "$M/initial-sweep.json" focus
