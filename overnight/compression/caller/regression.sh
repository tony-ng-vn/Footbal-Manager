#!/bin/bash
set -eu
export CALLER=new
S=artifacts/phase1/compression/caller
tests=("$S/tests/support-reentry.test.ts")
case "$1" in
  caller) export REFERENCE=1;;
  both) export REFERENCE=0; tests+=(tests/compression.test.ts);;
  *) exit 2;;
esac
node --single-threaded --import "$O/caller/mount.mjs" --test --test-concurrency=1 "${tests[@]}" tests/strike.test.ts tests/motion.test.ts tests/small-frame.test.ts tests/small-engine.test.ts tests/eleven-feedback.test.ts tests/turf.test.ts tests/small-match.test.ts tests/live-rules.test.ts tests/restart-play.test.ts tests/eleven-restart.test.ts tests/pitch.test.ts tests/eleven.test.ts tests/stream.test.ts tests/offside.test.ts tests/small-movement.test.ts
