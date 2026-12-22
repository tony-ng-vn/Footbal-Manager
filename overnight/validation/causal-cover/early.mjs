import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const {K}=process.env
const {record,reference}=await import(K+'/game.ts')
const {opportunities}=await import(K+'/opportunity.ts')
const {checkpoints}=await import(K+'/motor.ts')
const {prefixes}=await import(K+'/free.ts')
const {probe}=await import(K+'/response.ts')
const data=JSON.parse(readFileSync(process.env.C+'/first-dev.json'))
const out=[]
for (const rank of [1,2]){
 const {id,early:e,loss,tick}=data.rows.flatMap(r=>r.responses).find(x=>x.rank===rank&&x.early?.closing)
 const seed=data.rows.find(row=>row.responses.some(x=>x.id===id&&x.loss===loss)).seed
 const tape=record(reference(seed),tick+1)
 const o=opportunities(tape).find(o=>o.id===id&&o.old.loss===loss)
 const ticks=new Set([e.start])
 const q=probe(tape,o,'early',e.start,tick-1,checkpoints(tape,ticks).get(e.start),prefixes(tape,ticks).get(e.start))
 assert.equal(q.key,e.key)
 assert.deepEqual(q.closed,e.closed)
 out.push({seed,id,rank,tick,loss,ended:q.end/20,ongoing:o.ongoing,start:e.start,
   status:q.status,change:q.revision,body:q.priorBody,initial:q.initial,closed:q.closed,affiliation:q.affiliation})
}
console.log(JSON.stringify(out,null,2))
