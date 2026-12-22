import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { pathToFileURL } from 'node:url'
const src=pathToFileURL(process.cwd()+'/src/').href
const { decisionTicks,compareApproaches }=await import(src+'possession.ts')
const { passStart,passOptions }=await import(src+'pass-scenarios.ts')
const { timingInput,defenseFor }=await import(src+'stopping.ts')
const { outcome,scanTimings }=await import(src+'timing-traces.ts')
const digest = o => hash('sha256',JSON.stringify(o))
for (let seed=9860064;seed<9860192;seed++) {
  const challenge=seed>=9860128
  const run=defenseFor(seed,challenge?[2,6,10,14]:undefined)
  const data=scanTimings(seed,run,challenge)
  const start=passStart(seed,false,challenge)
  const branch=compareApproaches(start,passOptions(0,run))
  assert.deepEqual(branch.views.map(timingInput),data.x)
  assert.deepEqual(branch.ends.map(outcome),data.outcomes)
  assert.deepEqual(branch.ends.map(s=>Number(outcome(s).received)),data.y)
  const all=[...data.outcomes,data.expired]
  const fields=['received','clean','intercepted','retained','loose']
  const labels=Object.fromEntries(fields.map(k=>[k,all.map(o=>Number(o[k])).join('')]))
  console.log(JSON.stringify({ seed, challenge, run, sights:digest(data.x), kicks:digest(all.map(o=>o.kickTime)),
    waits:[...decisionTicks,null], ...labels }))
}
