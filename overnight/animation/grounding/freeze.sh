#!/bin/bash
set -eu
test "$(git rev-parse HEAD)" = fa0d8af952a83b95c6d4e3617247448be6d6aa90
shasum -a 256 src/body/{animation,contacts,match,preparation}.ts src/eleven/recording.ts tests/eleven-preparation.test.ts "$R"/{geometry,lab,passages,playback,rig,screen}.mjs public/motion/actions.bin "$G/protocol.md" "$G/watch-adapter.patch"
