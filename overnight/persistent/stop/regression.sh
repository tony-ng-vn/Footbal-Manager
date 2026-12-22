#!/bin/bash
set -eu
export ARM=$1
S=artifacts/phase1/persistent/stop/$ARM
node --single-threaded --import "$O/mount.mjs" --test --test-concurrency=1 "$S"/tests/*.test.ts tests/strike.test.ts tests/motion.test.ts tests/small-frame.test.ts tests/small-engine.test.ts tests/eleven-feedback.test.ts tests/turf.test.ts tests/small-match.test.ts tests/live-rules.test.ts tests/restart-play.test.ts tests/eleven-restart.test.ts tests/pitch.test.ts tests/eleven.test.ts tests/stream.test.ts tests/offside.test.ts tests/small-movement.test.ts
