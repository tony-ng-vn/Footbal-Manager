import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const {V,C,K}=process.env
const {compare}=await import(K+'/compare.ts')
const {legacy}=await import(K+'/study.ts')
const read=p=>JSON.parse(readFileSync(p,'utf8'))
const data=read(C+'/development.json'),[stock,held,renamed,stand,missed]=read(C+'/controls.json')
const {summaries,...baseline}=read(V+'/development.json')
assert.deepEqual(legacy(data.rows,data.split),baseline)
assert.deepEqual(data.summary,summaries.reference)
assert.equal(data.required,1)
const output={sameFixturesAndOriginalScores:6,required:data.required}
function tryArm(name,change,improve=true){
 const copy=structuredClone(data)
 if(improve)for(const row of copy.rows)row.old.starts.returns=0
 const row=copy.rows.find(r=>r.responses.some(x=>x.required))
 const item=row.responses.find(o=>o.required)
 assert.equal(item.confirmed.key,stock.effect.key)
 const n=row.old.responses.findIndex(p=>p.loss===item.loss)
 change(item,row,n)
 const answer=compare(data,copy), paired=answer.phases[1]
 output[name]={oldAggregate:answer.diagnostic.passed,oldTiming:answer.diagnostic.checks.sharedResponse,
   safety:answer.safety,matched:paired.matched,missingBefore:paired.unmatchedBefore.length,missingAfter:paired.unmatchedAfter.length,
   unpaired:paired.noPair,protect:paired.required,lost:paired.lost.map(x=>x.field)}
}
tryArm('identical',()=>{},false)
tryArm('syntheticQuietOnly',()=>{})
for(const arm of [held,renamed,stand,missed])tryArm(arm.arm,(i,row,n)=>{
 i.required=arm.required
 i.confirmed=arm.effect
 row.old.responses[n]=arm.entry
})
tryArm('differentTime',i=>{i.confirmed.start++})
tryArm('differentMotion',i=>{i.confirmed.runner.vx+=.01})
tryArm('differentGait',i=>{i.confirmed.gait.phase+=.01})
tryArm('differentThreat',i=>{i.confirmed.rival.y+=.01})
tryArm('censored',i=>{i.confirmed.complete=false;i.confirmed.status='censored';i.required=false})
tryArm('missing',i=>{i.confirmed=null;i.missing='no fresh ball';i.required=false})
for(const ticks of [4,5])tryArm('plus'+ticks,i=>{i.confirmed.entries.actual+=ticks})
tryArm('lostEntry',i=>{i.confirmed.entries.actual=null;i.required=false})
const invalid=structuredClone(data)
invalid.rows.pop()
assert.throws(()=>compare(data,invalid),/missing opening/)
console.log(JSON.stringify(output,null,2))
assert(!output.identical.oldAggregate&&output.identical.safety==='retained')
assert(output.syntheticQuietOnly.oldAggregate&&output.syntheticQuietOnly.safety==='retained')
assert(output.hold.oldAggregate&&output.renamed.oldAggregate)
for(const n of ['hold','renamed','stand','plus5','lostEntry'])assert.equal(output[n].safety,'reject')
for(const n of ['miss','differentTime','differentMotion','differentGait','differentThreat','censored','missing'])
 assert.equal(output[n].safety,'inconclusive')
assert.equal(output.plus4.safety,'retained')
