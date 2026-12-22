#!/bin/bash
set -euo pipefail
test "$(git rev-parse HEAD)" = fa0d8af952a83b95c6d4e3617247448be6d6aa90
git status --short --untracked-files=normal
git diff --quiet HEAD -- src public assets package.json package-lock.json
git diff --cached --quiet
git ls-remote origin refs/heads/coordination
git grep -ilE 'player.lab|watch.relay|first.time.*watch' 38e33b92d94c68ce96c3c90715a6892daf056bcf -- orders || test "$?" = 1
node --version
/opt/homebrew/bin/node --version
node --input-type=module - <<'JS'
import {readFileSync} from 'node:fs'
import {checked,hashes,sha,base} from './research/phase1/relay/inputs.mjs'
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
const input = {base,redirect:{},project:{},runtime:{}}
for (const file in hashes) input.redirect[file] = sha(checked(process.env.A,file))
for (const file of ['public/motion/actions.bin','research/phase1/integration/screen.ts','research/phase1/integration/recording.ts','research/phase1/watch/hardware.mjs','package-lock.json']) input.project[file]=sha(readFileSync(file))
for (const name of ['typescript','vite','playwright-core','three']) input.runtime[name]=JSON.parse(readFileSync(join('node_modules',name,'package.json'))).version
input.watch=sha(readFileSync(join(process.env.W,'watch.patch')))
input.replay=sha(readFileSync(join(process.env.R,'replay.json.gz')))
assert.equal(input.replay,JSON.parse(readFileSync(join(process.env.R,'decoded-map.json'))).recording)
console.log(JSON.stringify(input.runtime))
const {writeFileSync}=await import('node:fs')
writeFileSync(join(process.env.R,'inputs.json'),JSON.stringify(input,null,2)+'\n')
JS
for file in "$L"/*.mjs; do node --check "$file"; done
node node_modules/typescript/bin/tsc --noEmit --target es2023 --module esnext --moduleResolution bundler --strict --erasableSyntaxOnly --allowImportingTsExtensions --skipLibCheck --types node,vite/client "$L"/*.ts research/phase1/integration/*.ts src/body/meshopt.d.ts
echo 'TypeScript and module checks passed.'
node --test --test-concurrency=1 research/phase1/integration/lab.test.ts > "$R/lab-tests.log"
tail -8 "$R/lab-tests.log"
python3 -B "$U/relay-check.py"
node "$L/recount.mjs" "$A" | cmp - "$R/tally.json"
node "$L/project.mjs" "$R/replay.json.gz" | cmp - "$R/lens3.json"
echo 'Recount and projection matched.'
(cd "$W" && shasum -a 256 -c SHA256SUMS)
