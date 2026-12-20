// Closed-loop transfer check. Only the simulator knows the actual reaction time.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { readPass, type Forecast } from '../../../src/pass-forecast.ts'
import { passOptions, passStart } from '../../../src/pass-scenarios.ts'
import { decisionTicks, finishPossession } from '../../../src/possession.ts'
import { rng } from '../../../src/random.ts'
import { timingInput, trainingRuns } from '../../../src/stopping.ts'
import { outcome } from '../../../src/timing-traces.ts'
import { compare } from './paired.ts'

function frozen(path:string, digest:string): Forecast {
  const raw = readFileSync(path)
  assert.equal(createHash('sha256').update(raw).digest('hex'),digest)
  return JSON.parse(raw.toString())
}
const five = frozen('research/intelligence/stopping/results/policy.json',
  '875f3013cd166998fd623bf66b8a07d9d384e2f7d0dea57f5859124ebdfe1125')
const nine = frozen('artifacts/stopping/wide/policy.json',
  'd8c1161e40d1119331e2384c4410396338bb4938f8a5ce2baa388e06e1c13225')

function play(seed:number, runs:readonly number[]) {
  const run = runs[Math.floor(rng(seed ^ 0xbf486821)()*runs.length)]
  const start = passStart(seed)
  const fixed = (slot:number) => outcome(finishPossession(start,passOptions(decisionTicks[slot],run)))
  const now = fixed(0)
  function test(policy:Forecast) {
    const reader = readPass(policy)
    let plan = -1, selected = -1
    const end = finishPossession(start,{
      ...passOptions(0,run),
      shouldStart(seen) {
        const decision = reader.look(timingInput(seen))
        if (decision.index === 0) plan = decision.start
        if (decision.go) selected = decision.index
        return decision.go
      },
    })
    assert.ok(plan >= 0 && selected >= 0)
    const result = outcome(end)
    if (selected === 0) assert.deepEqual(result,now)
    const opening = plan === selected ? result : plan === 0 ? now : fixed(plan)
    return { ...result, opening:opening.received, revised:plan !== selected, delayed:selected>0 }
  }
  return {now, five:test(five), nine:test(nine)}
}

const conditions: Record<string,readonly number[]> = {
  original:trainingRuns, added:[2,6,10,14], unseen:[1,3,5,7,9,11,13,15],
}
const group = process.argv[2]
assert.ok(Object.hasOwn(conditions,group), 'Choose original, added, or unseen')
const runs = conditions[group]
const first = 240000, n = 6000
const rows = Array.from({length:n},(_,i)=>play(first+i,runs))
const count = (v:boolean[]) => v.filter(Boolean).length
const hit = (key:keyof typeof rows[number]) => rows.map(r=>r[key].received)
function summarize(key:'five'|'nine') {
  const received = hit(key)
  return {
    received:count(received), clean:count(rows.map(r=>r[key].clean)),
    delayed:count(rows.map(r=>r[key].delayed)), revised:count(rows.map(r=>r[key].revised)),
    vsNow:compare(received,hit('now'),1), vsOpening:compare(received,rows.map(r=>r[key].opening),1),
  }
}
const result = {
  first,n,runs,now:{received:count(hit('now')),clean:count(rows.map(r=>r.now.clean))},
  five:summarize('five'), nine:summarize('nine'), nineVsFive:compare(hit('nine'),hit('five'),1),
}
writeFileSync('artifacts/stopping/transfer-'+group+'.json',JSON.stringify(result,null,2)+'\n')
console.log(group,result.now.received,result.five.received,result.nine.received,result.nineVsFive)
