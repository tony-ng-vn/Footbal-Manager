#!/bin/bash
set -eu
# No 300 s recording test, full minutes, browsers or external runners.
flags=(--single-threaded --test --test-concurrency=1)
case "${1:-solver}" in
  solver) tests=(tests/compression.test.ts);;
  baseline) export REFERENCE=1 CALLER=original; flags+=(--import "$O/caller/mount.mjs"); tests=();;
  combined) exec bash "$O/caller/regression.sh" both;;
  *) exit 2;;
esac
node "${flags[@]}" "${tests[@]}" tests/strike.test.ts tests/motion.test.ts tests/small-frame.test.ts tests/small-engine.test.ts tests/eleven-feedback.test.ts tests/turf.test.ts tests/small-match.test.ts tests/live-rules.test.ts tests/restart-play.test.ts tests/eleven-restart.test.ts tests/pitch.test.ts tests/eleven.test.ts tests/stream.test.ts tests/offside.test.ts tests/small-movement.test.ts
