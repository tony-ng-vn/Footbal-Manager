set -eu
node --version
python3 --version
node --single-threaded --import "$O/three.mjs" --test --test-reporter=tap --test-isolation=none --test-concurrency=1 "$T/cover.test.mjs" "$L/later.test.mjs" "$P/transfer.test.mjs" tests/body.test.ts tests/turf.test.ts tests/small-movement.test.ts
python3 "$M/test-proof.py"
