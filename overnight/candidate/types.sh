#!/bin/bash
set -eu
node --single-threaded node_modules/typescript/bin/tsc --noEmit --target es2023 --module esnext --moduleResolution bundler --strict --erasableSyntaxOnly --allowImportingTsExtensions --skipLibCheck --types node,vite/client "$L"/*.ts research/phase1/integration/*.ts src/body/meshopt.d.ts
