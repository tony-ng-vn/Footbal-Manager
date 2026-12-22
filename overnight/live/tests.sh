#!/bin/bash
set -euo pipefail
ROOT=research/phase1
if test "${1:-}" = "--physics"; then
  exec node --single-threaded --test --test-isolation=none --test-concurrency=1 tests/{motion,strike,footballer,ball-replay}.test.ts
fi
node --single-threaded --test --test-isolation=none --test-concurrency=1 "$ROOT"/encounter/{encounter,replay}.test.mjs "$ROOT/timing/timing.test.mjs" "$ROOT"/feet/{feet,export}.test.mjs tests/body.test.ts tests/small-movement.test.ts "$ROOT"/duel/{replay,skin}.test.mjs "$F"/{live,session}.test.mjs
