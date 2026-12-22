// Descriptive audit only, no new fixtures or acceptance criteria.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const C=fileURLToPath(new URL('.',import.meta.url))
const {compare}=await import(C+'scorer/research/phase1/validation/causal-cover/compare.ts')
const read=f=>JSON.parse(readFileSync(C+f+'.json'))
assert.throws(()=>compare(read('development'),read('verified/development')),/Instrument changed/)
const result={scoreVersionsCannotMix:true}
for(const split of ['development','compact','advanced']){
 const report=read(split)
 const all=report.rows.flatMap(row=>row.responses.flatMap((r,n)=>{
  if(r.rank!==1||r.initial<=5||r.initial>23)return []
  const o=row.old.responses[n>>1],v=r.confirmed
  const gap=!v?r.missing:!v.complete?'cut at '+r.reason:v.interaction?'interaction':!v.isolated?'unmatched sight':'complete and isolated'
  return [{key:row.key,runner:r.id,threat:r.winner,tick:r.tick,initial:r.initial,seen:v?.start??null,gap,
   status:o.status,entered:o.entered,gain:o.gainMetres,request:v?.pairedRequest??null,revision:v?.revision??null,physical:v?.body??null,
   held:v?.entries.held??null,closing:v?.closing??false,benefit:v?.cueClosing??false,required:r.required}]
 }))
 assert.equal(all.length,report.summary.chances)
 const count=f=>all.filter(f).length
 const byGap=Object.fromEntries([...new Set(all.map(r=>r.gap))].map(g=>[g,count(r=>r.gap===g)]))
 const totals={atRisk:all.length,seen:count(r=>r.seen!==null),byGap,issued:count(r=>r.request!==null),
  closing:count(r=>r.closing),benefit:count(r=>r.benefit),required:count(r=>r.required)}
 assert.equal(totals.required,report.required)
 result[split]={totals,all}
 console.error(split,JSON.stringify(totals))
}
console.log(JSON.stringify(result,null,2))
