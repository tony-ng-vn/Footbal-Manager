set -eu
export FEET="$F"
node --single-threaded --test --test-isolation=none --test-concurrency=1 tests/body.test.ts research/phase1/feet/export.test.mjs "$L"/*.test.mjs "$A"/*.test.mjs "$B"/*.test.mjs
node --single-threaded node_modules/typescript/bin/tsc --noEmit --project tsconfig.json
printf 'Project TypeScript passed.\n'
node --single-threaded --check "$B/capture.mjs"
node --single-threaded --input-type=module -e "import {preflight} from './research/phase1/release/film.mjs'; preflight(); console.log('Native encoder hardware-only flags present')"
