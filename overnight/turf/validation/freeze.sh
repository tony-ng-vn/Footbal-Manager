#!/bin/sh
set -eu
V=$(dirname "$0")
test "$(git rev-parse HEAD)" = fa0d8af952a83b95c6d4e3617247448be6d6aa90
git diff --cached --quiet
git apply --check --cached "$V/turf.patch"
git apply --check --reverse "$V/turf.patch"
git diff --check
cmp "$V/turf.patch" "$V/../turf.patch"
shasum -a 256 src/physics/motion.ts src/small-match/turf.ts tests/turf.test.ts research/phase1/turf/*.mjs
(cd "$V" && shasum -a 256 turf.patch PROTOCOL.md ../original.mjs ../prefixes-before.jsonl ../possession-before.jsonl)
