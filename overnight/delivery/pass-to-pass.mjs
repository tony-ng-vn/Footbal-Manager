// Ancillary audit only. No change to the pinned fork logic or to the tapes.
import assert from 'node:assert/strict'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { join, resolve } from 'node:path'
import { readdirSync, mkdirSync } from 'node:fs'
const dir = fileURLToPath(new URL('.', import.meta.url))
const [root, output, harness='research/phase1/delivery'] = process.argv.slice(2)
const local = name => import(pathToFileURL(resolve(harness, name + '.mjs')).href)
const { read, save, sha } = await local('tape')
const { load } = await local('choices')
const { eligible } = await local('matched')
const { fork } = await local('fork')
const api = await load(root)
const list = []
let fixtures=0, changed=0, eligiblePasses=0, duplicate=0
for (const index of [0,1]) {
  const folder=join(dir,'challenge-'+index)
  for (const file of readdirSync(folder).filter(f=>f.endsWith('.json.gz')).sort()) {
    const tape=read(join(folder,file))
    assert.equal(tape.seed,9865200+index)
    fixtures++
    for (const c of tape.choices) {
      if (!c.changed || c.before.action!=='pass' || c.after.action!=='pass') continue
      changed++
      if (!eligible(c,tape.seconds)) continue
      eligiblePasses++
      if (c.strike===undefined) continue
      list.push({tape,file,c})
    }
  }
}
assert.equal(fixtures,32)
assert.equal(list.length,5)
mkdirSync(output)
console.log(JSON.stringify({fixtures,changed,eligiblePasses,selected:list.length}))
for (const {tape,file,c} of list) {
  const result=fork(api,{...tape,choices:[c]})
  assert.equal(result.choice.digest,c.digest)
  const prior=tape.fork
  const repeated=prior.choice?.digest===c.digest
  if (repeated) {
    duplicate++
    assert.equal(sha({...result,eligible:prior.eligible}),sha(prior))
  }
  const name=file.replace('.json.gz','-tick-'+c.tick+'.json.gz')
  save(join(output,name),result)
  const brief=b=>({to:b.plan.to,length:b.plan.length,first:b.first?.player,time:b.first?.time,
    intent:b.first?.action,strikeChoice:b.first?.chosenAt,executed:b.executed,speed:b.first?.speed,
    next:b.next,loss:b.loss,completed:b.completedPass,metres:b.metres})
  console.log(JSON.stringify({name,player:c.player,repeated,old:brief(result.before),revised:brief(result.after)}))
}
assert.equal(duplicate,1)
