// Ask for the chosen swing only when the approach begins. Compare the motion
// controller with the same player's ordinary swing. Read labels after play.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { publish } from '../../../simulation-engine/batch.ts'
import { passOptions, passStart } from '../../../src/pass-scenarios.ts'
import { finishPossession, recordPossession } from '../../../src/possession.ts'
import { outcome } from '../../../src/timing-traces.ts'
import { TICK_HZ } from '../../../src/types.ts'
import { inspect } from '../experiment-003/audit/audit.ts'
import { compare } from '../stopping/paired.ts'
import { attemptPower } from './attempt.ts'

type Row = {seed:number, run:number, delay:number, results:number[][]}
const read = (name:string) => JSON.parse(readFileSync('artifacts/power/'+name+'.json','utf8'))
const group = Number(process.argv[2])
assert.ok([110000,260000,270000,280000].includes(group))
const starts = group===260000 ? [260000,262000,264000,266000] : [group]
const blocks = starts.map(i=>read(String(i)))
const rows:Row[] = blocks.flatMap(b=>b.rows)
const choices:number[] = read('choices-'+group)
assert.equal(rows.length,choices.length)
assert.ok(rows.every((row,i)=>row.seed===group+i))
const direct = (o:ReturnType<typeof inspect>)=>o.gap!==null && o.gap>=.32
const flags = (o:ReturnType<typeof inspect>)=>[o.received,o.clean,o.intercepted,o.retained,o.loose].map(Number)
function check(row:Row) {
  const world = passStart(row.seed,false,group===280000)
  const {reader, trace, end, executed, tick} = attemptPower(world,row.run)
  const i = reader.selected
  assert.ok(i!==undefined)
  assert.equal(i,choices[row.seed-group])
  assert.equal(tick/TICK_HZ,row.delay)
  const base = recordPossession(world,passOptions(tick,row.run))
  const now = inspect(base), actual = inspect(trace)
  assert.deepEqual(flags(now),row.results[0])
  assert.equal(actual.kickTime,now.kickTime)
  assert.deepEqual(end.touches[0]?.position,base.at(-1)!.touches[0]?.position)
  const limited = actual.kickTime!==null && executed!==reader.swing
  if (!limited) assert.deepEqual(flags(actual),row.results[i])
  const immediate = tick===0 ? now : outcome(finishPossession(world,passOptions(0,row.run)))
  return {normal:now.received, immediate:immediate.received, hits:actual.received, requested:!!row.results[i][0],
    changed:i!==0, limited, clean:actual.clean, beforeClean:now.clean, direct:direct(actual),
    beforeDirect:direct(now), defender:actual.intercepted, retained:actual.retained, loose:actual.loose,
    kick:actual.kickTime!==null}
}
const result = rows.map(check)
const keys = Object.keys(result[0]) as (keyof ReturnType<typeof check>)[]
const values = (key:keyof ReturnType<typeof check>)=>result.map(r=>r[key])
const counts = Object.fromEntries(keys.map(key=>[key,values(key).filter(Boolean).length]))
const report = {first:group,n:rows.length,counts,vsNormal:compare(values('hits'),values('normal'),1),
  vsImmediate:compare(values('hits'),values('immediate'),1),
  vsRequested:compare(values('hits'),values('requested'),1)}
publish('artifacts/power/body-'+group+'.json',JSON.stringify(report,null,2)+'\n')
console.log(group,counts.immediate,counts.normal,counts.hits,counts.limited)
