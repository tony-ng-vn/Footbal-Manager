set -eu
python3 "$T/test_proof.py"
node --single-threaded --test --test-reporter=tap --test-isolation=none --test-concurrency=1 "$T/cover.test.mjs"
python3 "$M/package.py"
