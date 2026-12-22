#!/bin/bash
set -euo pipefail
exec "$NODE_BIN" --single-threaded --test --test-concurrency=1 --test-isolation=none research/phase1/heading/history.test.mjs tests/eleven-shape.test.ts tests/small-gaze.test.ts tests/small-movement.test.ts
