set -eu
node --single-threaded --test --test-reporter=tap --test-concurrency=1 --test-isolation=none "$L"/*.test.mjs > "$D/tests-green.log"
node --single-threaded --test --test-reporter=tap --test-concurrency=1 --test-isolation=none "$L/../reading.test.ts" > "$D/prior-tests.log"
node --single-threaded "$L/rebound.mjs" > "$D/rebound.json"
node --single-threaded "$L/causal.mjs" stock memory defer endpoint > "$D/controls.json" 2> "$D/controls.log"
python3 -B "$D/read.py" late > "$D/late-corrected.log"
