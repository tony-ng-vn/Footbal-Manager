#!/bin/bash
set -eu
W=$(cat "$G/watch-path.txt")
exec node --single-threaded --max-old-space-size=240 --max-semi-space-size=4 node_modules/typescript/bin/tsc --noEmit --target es2023 --module esnext --moduleResolution bundler --strict --allowImportingTsExtensions --erasableSyntaxOnly --skipLibCheck --types node,vite/client tests/eleven-preparation.test.ts tests/eleven-recording.test.ts src/body/meshopt.d.ts src/eleven/worker.ts "$W/research/phase1/integration/screen.ts"
