#!/bin/bash
# Single Node test runner, followed by a separate type check without writes.
set -euo pipefail
L=research/phase1/shoe
R=research/phase1/encounter
LIB="$HOME/Desktop/Footbal-Manager/node_modules"
node --single-threaded --import "$E/local.mjs" --test --test-concurrency=1 --test-isolation=none "$L"/*.test.mjs "$R/encounter.test.mjs" "$R/replay.test.mjs" research/phase1/timing/timing.test.mjs research/phase1/feet/feet.test.mjs research/phase1/feet/export.test.mjs tests/body.test.ts tests/small-movement.test.ts tests/motion.test.ts tests/strike.test.ts tests/footballer.test.ts tests/ball-replay.test.ts
node --single-threaded --import "$E/local.mjs" "$LIB/typescript/bin/tsc" --noEmit --skipLibCheck --strict --allowImportingTsExtensions --moduleResolution bundler --module esnext --target es2023 --erasableSyntaxOnly --types node --typeRoots "$LIB/@types" src/body/controller.ts
echo "Controller type check passed."
