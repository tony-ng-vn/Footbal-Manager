#!/bin/bash
set -eu
dest=${OUT:-$O/results}
lab=research/phase1
lib=$REPO/node_modules
node --single-threaded --import "$O/local.mjs" --test --test-concurrency=1 --test-isolation=none "$lab/contact/contact.test.mjs" "$lab/encounter/encounter.test.mjs" "$lab/encounter/replay.test.mjs" "$lab/timing/timing.test.mjs" "$lab/feet/feet.test.mjs" "$lab/feet/export.test.mjs" tests/body.test.ts tests/small-movement.test.ts tests/motion.test.ts tests/strike.test.ts tests/footballer.test.ts tests/ball-replay.test.ts > "$dest/tests.txt"
node --single-threaded "$lib/typescript/bin/tsc" --noEmit --skipLibCheck --strict --allowImportingTsExtensions --moduleResolution bundler --module esnext --target es2023 --erasableSyntaxOnly --types node --typeRoots "$lib/@types" src/body/controller.ts src/physics/motion.ts src/physics/strike.ts > "$dest/typecheck.txt"
git -c core.fsmonitor=false diff --check
python3 -B "$O/inputs.py"
node --version
node --single-threaded "$lib/typescript/bin/tsc" --version
python3 --version
git rev-parse HEAD
git -c core.fsmonitor=false status --short --untracked-files=normal
