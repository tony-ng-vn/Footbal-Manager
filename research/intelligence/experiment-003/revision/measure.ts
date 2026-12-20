import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { publish } from '../../../../simulation-engine/batch.ts'
import { passStart, passOptions } from '../../../../src/pass-scenarios.ts'
import { rng } from '../../../../src/random.ts'
import { defenseFor } from '../../../../src/stopping.ts'
import { outcome } from '../../../../src/timing-traces.ts'
import { compare } from '../../stopping/paired.ts'
import { play } from '../arena.ts'
import { commands, cue } from '../adaptation/commands.ts'
import { reader, type Checkpoint } from '../adaptation/policy.ts'
import { attempt } from '../adaptation/trial.ts'
import { fitHistory, rememberBins, type Counts } from './history.ts'

const dir = 'artifacts/experiment-003/'
const fit:Checkpoint = JSON.parse(readFileSync(new URL('../adaptation/checkpoint.json',import.meta.url),'utf8'))
const name = process.argv[2]
const file = dir+'history.json'
assert.ok(name==='fit' || name==='confirm')
if (name === 'fit') {
  const train = JSON.parse(readFileSync(dir+'train.json','utf8'))
  assert.deepEqual(train.map((r:{seed:number})=>r.seed),Array.from({length:4000},(_,i)=>3510000+i))
  const table = fitHistory(train)
  for (const [bin,counts] of Object.entries(fit.evidence[0])) assert.deepEqual(table[bin],counts)
  publish(file,JSON.stringify(table)+'\n')
}
const bytes = readFileSync(name === 'fit' ? file : new URL('./history.json',import.meta.url))
const digest = hash('sha256',bytes)
if (name === 'confirm') assert.equal(digest,process.argv[3],'Use the frozen history counts')
const table:Counts = JSON.parse(bytes.toString())

function measure(first:number,n:number,odd=false) {
  let different=0, changes=0
  const rows = Array.from({length:n},(_,i) => {
    const seed = first+i
    const world = passStart(seed)
    const run = odd ? 1+2*Math.floor(8*rng(seed ^ 0xbf486821)()) : defenseFor(seed)
    const once=attempt('update',world,run), latest=attempt('continuous',world,run)
    const sequence=reader(fit.received,rememberBins(table),'continuous')
    const requests:number[] = []
    const end = play(world,passOptions(0,run),commands((s,t)=>{
      const a=sequence.read(s,t)
      requests.push(a)
      return a
    }))
    assert.deepEqual(requests.slice(0,cue+1),latest.request.slice(0,cue+1))
    different += +(requests.join(',') !== latest.request.join(','))
    const x=end.touches[0], y=latest.kick
    changes += +(Math.abs(x.time-y.time)+Math.abs(x.after-y.after)+Math.hypot(x.foot.x-y.foot.x,x.foot.y-y.foot.y)>1e-9)
    return {once,latest,memory:outcome(end)}
  })
  function scores(k:'received'|'clean'|'intercepted'|'loose') {
    const a=rows.map(r=>r.once[k]), b=rows.map(r=>r.latest[k]), c=rows.map(r=>r.memory[k])
    return {totals:[a,b,c].map(col=>col.filter(Boolean).length), vsLatest:compare(c,b,1),vsOnce:compare(c,a,1)}
  }
  return {first,n,different,changes,received:scores('received'),clean:scores('clean'),
    defender:scores('intercepted'),loose:scores('loose')}
}
const result = name === 'fit' ? {validation:measure(3520000,1000)} :
  {original:measure(3810000,4000),odd:measure(3820000,2000,true)}
console.log(JSON.stringify({digest,...result},null,2))
