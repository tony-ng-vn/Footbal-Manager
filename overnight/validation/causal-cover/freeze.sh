set -eu
test "$(git rev-parse HEAD)" = fa0d8af952a83b95c6d4e3617247448be6d6aa90
test -z "$(git status --porcelain -- src)"
test "$(git ls-remote origin refs/heads/coordination | cut -f1)" = "$(git rev-parse origin/coordination)"
git rev-parse origin/coordination
shasum -a 256 -c "$V/freeze.sha256"
test ! -e "$C/compact.json" && test ! -e "$C/advanced.json"
if rg -j 1 -l '(^|[^0-9.])9_?858_?20[0123]([^0-9]|$)' -g '*.md' -g '*plan*.json' -g '*protocol*.json' -g '*lock*.json' -g '*.mjs' -g '*.ts' -g '*.py' -g '!**/causal-cover/**' "$D" research ../*/research/phase1; then
 echo 'Check for a reservation collision' >&2
 exit 1
else
 test $? -eq 1
fi
node --input-type=module <<'NODE'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
const folder=execFileSync('git',['rev-parse','--git-common-dir'],{encoding:'utf8'}).trim()
const prior=JSON.parse(readFileSync(folder+'/football-research/holdouts.json'))
assert(!prior.some(r=>r.first<9858204&&r.end>9858200))
const {K,C}=process.env
const {fixtures,original,version}=await import(K+'/study.ts')
const data=JSON.parse(readFileSync(C+'/development.json'))
assert.equal(data.version,version)
const inputs=['compact','advanced'].flatMap(name=>fixtures(name).map(({f,...id})=>id))
assert.equal(inputs.length,16)
console.log(JSON.stringify({time:new Date().toISOString(),priorReservations:prior.length,original,version,inputs},null,2))
NODE
shasum -a 256 research/phase1/validation/*.ts research/phase1/validation/README.md research/phase1/validation/causal-cover/*.ts research/phase1/validation/causal-cover/README.md > "$C/freeze.sha256"
(cd "$C" && shasum -a 256 protocol.md challenge.md round*.md scoring-notes.md freeze.sha256 development.json controls.json stress.json > plans.sha256)
date -u
