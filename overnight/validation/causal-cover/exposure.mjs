import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const {P,K,V}=process.env
const {record,reference}=await import(K+'/game.ts')
const {opportunities,outlet,heading}=await import(K+'/opportunity.ts')
const original=JSON.parse(readFileSync(V+'/development.json'))
const rows=[]
for (const prev of original.rows){
 const game=record(reference(prev.seed))
 assert.equal(game.digest,prev.digest)
 const cases=opportunities(game)
 assert.deepEqual(cases.filter(c=>c.rank===1).map(c=>c.old),prev.responses)
 for(const {old,rank,reading,id,initial,winner,cue,early,roll,missing,reason,end,pass,sign} of cases){
  const v=cue!==null?reading.beliefs[cue]:null
  const lane=v&&outlet(v,winner,sign)
  const h=v&&heading(v.self,v.ball)
  rows.push({seed:prev.seed,rank,id,winner,loss:old.tick,status:old.status,initial,cue,early,missing,end,reason,
    pass:pass?.time??null,roll,lane:lane?.id??null,prior:v&&reading.intents[cue-1].action,
    request:v&&reading.intents[cue].action,heading:h})
 }
}
const group=list=>({n:list.length,seen:list.filter(c=>c.cue!==null).length,early:list.filter(c=>c.early!==null).length,
  lane:list.filter(c=>c.lane).length,pass:list.filter(c=>c.pass!==null).length,roll:list.filter(c=>c.roll!==null).length,
  facing:list.filter(c=>c.heading?.facingThreat).length,travelling:list.filter(c=>c.heading?.travellingToward).length,
  complete:list.filter(c=>c.cue!==null&&c.cue+10<=c.end).length})
console.log(JSON.stringify({primary:group(rows.filter(r=>r.rank===1)),secondary:group(rows.filter(r=>r.rank===2)),rows},null,2))
