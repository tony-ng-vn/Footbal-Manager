import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { record } from '../transfer/observe.mjs'
import { examples } from '../transfer/challenges.mjs'
import { unpack } from '../transfer/receipt.mjs'
import { select } from '../transfer/selection.mjs'
import { redact } from '../later/cuts.mjs'
import { inspect } from './audit.mjs'

const [output,arm='focus',n='1',mm='0',...flags]=process.argv.slice(2)
assert(output && flags.every(x=>['native','verify','fine-ball'].includes(x)))
async function input() {
  const cuts=['focus','negative','pressure']
  if(cuts.includes(arm)) {
    const t=process.env.MESH_RECEIPT?unpack(readFileSync(process.env.MESH_RECEIPT)):await record(2201,'base',11)
    assert(t.seed===2201 && t.variant==='base')
    return redact(t,examples(t)[cuts.indexOf(arm)])
  }
  assert(arm==='plans'||arm==='base')
  const t=await record(9894601,arm,34)
  const entry=select(t).find(e=>['open','middle','closing'].includes(e.r.label))
  assert(entry?.q && !entry.q.reason)
  return redact(t,entry.q)
}
const x=await input()
const r=await inspect(x,{parts:Number(n),pad:Number(mm)/1000,native:flags.includes('native'),
  verify:flags.includes('verify'),refineBall:flags.includes('fine-ball')})
writeFileSync(output,JSON.stringify(r)+'\n',{flag:'wx'})
const {counts,total,bridges,leastRoot,poses,near}=r.coverage
console.log(JSON.stringify({arm,release:x.release,broad:r.broad?.time,conditional:[r.conditional.outcome,r.conditional.end.at],
  strict:[r.strict.outcome,r.strict.time,r.strict.risk?.ids,r.strict.risk?.to],total,bridges,counts,leastRoot,poses,near}))
