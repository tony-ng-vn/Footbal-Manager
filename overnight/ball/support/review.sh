set -eu
export NO_COLOR=1
node --single-threaded --test --test-concurrency=1 tests/boot-contact.test.ts tests/strike.test.ts tests/turf.test.ts tests/small-engine.test.ts tests/small-frame.test.ts tests/live-rules.test.ts tests/restart-play.test.ts tests/eleven-feedback.test.ts tests/eleven-restart.test.ts tests/small-match.test.ts tests/pitch.test.ts tests/eleven.test.ts > "$OUT/$1-tests.txt"
sh "$OUT/../with-deps.sh" node --single-threaded node_modules/typescript/bin/tsc --noEmit --pretty false > "$OUT/$1-typecheck.txt"
