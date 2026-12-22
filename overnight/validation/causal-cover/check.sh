set -eu
node -v
shasum -a 256 -c "$V/freeze.sha256"
shasum -a 256 "$V/validation.patch" "$V/HANDOFF.md" "$V/feedback.json" "$D/intent/run-review/audit.json" "$D/intent/run-review/stock-dev-cover.json"
git status --porcelain -- research/phase1/validation src
git rev-parse HEAD
git ls-remote origin refs/heads/coordination
git grep -nE '"(all|review|validation)"' origin/coordination -- orders | cut -c 1-100
node --input-type=module <<'NODE'
import {readFileSync as read} from 'node:fs'
import {execFileSync as run} from 'node:child_process'
import assert from 'node:assert/strict'
const {D,V} = process.env
const j = p => JSON.parse(read(p))
const log=run('git',['rev-parse','--git-common-dir'],{encoding:'utf8'}).trim()+'/football-research/holdouts.json'
const prior=j(log)
const registered=prior.filter(r=>r.first<9858220 && r.end>9858200)
console.log({registered, prior:prior.length})
assert(!registered.length)
for(const f of ['validation','development']) console.log(f,[...new Set(j(V+'/'+f+'.json').rows.map(r=>r.seed))])
for(const r of j(V+'/feedback.json')) console.log(r.round, r.decision.slice(0,120))
const source=D+'/intent/run-review/'
const {negative,losses}=j(source+'audit.json')
const cover=j(source+'stock-dev-cover.json')
for(const [name,n] of Object.entries(negative)) {
 console.log(name,n.prefix,n.firstView,n.entry,n.data.length)
 assert.equal(n.cue,cover.info.cue)
 assert.equal(n.data.length,cover.info.end-cover.info.cue+3)
}
console.log('reviewed losses',losses.map(l=>l.key),'cover',cover.data.length,'private cue ticks',cover.data.filter(p=>p.clearCue).map(p=>p.tick))
NODE
rg -j1 -l '(^|[^0-9.])9_?858_?2[01][0-9]([^0-9]|$)' -g '*.md' -g '*lock*.json' -g '*plan*.json' -g '*protocol*.json' -g '*.ts' -g '*.mjs' -g '*.py' -g '!**/causal-cover/*' -g '!**/*guard*.json' "$D" research ../*/research/phase1 2>/dev/null || test $? -le 2
