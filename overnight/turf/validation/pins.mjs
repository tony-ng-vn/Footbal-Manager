// Audit only. Use the source lists from the pinned readers, without invoking
// training, claim ledgers, report writers, or any held-out study command.
import { execFileSync } from 'node:child_process'
import { hash,createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { normalize } from 'node:path'
import assert from 'node:assert/strict'
const root=pathToFileURL(process.cwd()+'/').href
const { physicsFingerprint }=await import(root+'simulation-engine/batch.ts')
const git=(...args)=>execFileSync('git',args)
const motion='src/physics/motion.ts'
assert.deepEqual(git('diff','--name-only','HEAD','--','src','simulation-engine','research').toString().trim().split('\n'),
 [motion,'src/small-match/turf.ts'])
const prior=git('show','HEAD:'+motion)
const read=p=>readFileSync(p,'utf8')
const parse=p=>JSON.parse(read(p))
const exp='research/intelligence/experiment-003/'
const sources=['timing-traces','stopping','possession','pass-model','pass-scenarios','random',
  'types','physics/types','physics/shot','physics/strike','physics/motion']
function compute(before) {
  const bytes=p=>normalize(p)===motion && before ? prior : readFileSync(p)
  const key=createHash('sha256')
  for (const name of sources) key.update(name).update(hash('sha256',bytes('src/'+name+'.ts')))
  const space=createHash('sha256'),memory=createHash('sha256')
  for(const name of ['protocol.md','experiment.ts','space.ts','trials.ts','pilot.ts','calibration.ts',
    ...['pass-scenarios','possession','random','stopping','types','physics/motion','physics/shot',
      'physics/strike','physics/types'].map(n=>'../../../../src/'+n+'.ts')]) space.update(name).update(bytes(exp+'space/'+name))
  for(const name of ['protocol.md','run.ts','memory.ts','trial.ts',...sources.map(n=>'../../../../src/'+n+'.ts')])
    memory.update(bytes(exp+'memory/'+name))
  return {batch:key.digest('hex'),space:space.digest('hex'),memory:memory.digest('hex'),
    possession:hash('sha256',bytes('src/possession.ts')),motion:hash('sha256',bytes(motion))}
}
const baseline=compute(true), candidate=compute(false)
assert.equal(candidate.batch,physicsFingerprint())
assert.equal(baseline.batch,read(new URL('../fingerprint-before.txt',import.meta.url)).trim())
const timing=id=>parse('research/experiments/results/'+id+'/summary.json').data.physics
const saved={batch:timing('timing-pilot'),space:parse(exp+'space/frozen.json').source,
  memory:parse(exp+'memory/frozen.json').fingerprint,
  possession:read(exp+'arena.ts').match(/'([a-f0-9]{64})'/)[1],
  motion:read('research/human-motion/boot-window/README.md').match(/([a-f0-9]{64})  src\/physics\/motion.ts/)[1]}
assert.equal(saved.batch,timing('project-distance'))
for (const k of Object.keys(saved)) {
  console.log(JSON.stringify({key:k,saved:saved[k],baseline:baseline[k],candidate:candidate[k],
    compatibleBefore:saved[k]===baseline[k],compatibleAfter:saved[k]===candidate[k]}))
}
