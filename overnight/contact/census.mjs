import assert from 'node:assert/strict'
import {isDeepStrictEqual as same} from 'node:util'
import {from,save,lines,hash} from './lib.mjs'
import {play,comparison,summary,diff,lanes,identity,eligibility} from './compare.mjs'
const {A,B}=await from('encounter/design')
const {starts}=await from('encounter/starts')
const {starts:timings}=await from('timing/starts')
const {run}=await from('timing/trial')
const [kind,group,output,startArg,endArg]=process.argv.slice(2)
const timing=kind==='timing'
const records=lines(kind+'/frozen/'+group)
const inputs=timing?[...timings(group)].flatMap(({key,start})=>['Right','Left'].map(side=>({key,side,input:{...start,side}}))):[...starts(group)]
assert.equal(inputs.length,records.length)
const rows=[]
let runs=0,stock=0
for(const [index,row] of records.entries()){
 if(index<Number(startArg)||index>=Number(endArg))continue
 const {key,side}=row
 const spec=timing?{start:row.input}:row.spec
 const fresh=inputs[index]
 assert.equal(key,fresh.key)
 assert.equal(side,fresh.side)
 assert.equal(hash(timing?fresh.input:fresh.spec),hash(timing?spec.start:spec))
 const options=lanes(timing?'solo':group,spec)
 const arms={}
 const current={},previous={}
 for(const [arm,actors] of Object.entries(options)){
   const old=row[arm]
   const b=play(spec.start,actors)
   runs++
   let record
   // Frozen paired outcomes already contain the complete original eligibility,
   // transfer, launch and event records. Reconstruct active from both solvers.
   if(timing||arm==='active'){
     const a=play(spec.start,actors,true)
     stock++
     record=comparison(a,b,timing?null:old)
     if(timing){
       const exit=a.r.people[A].exit
       assert.equal(exit.tick,old.exit.tick)
       assert.equal(exit.choice,old.exit.choice)
       const count=(old.first?1:0)+old.extra.length
       let raw=a.r.hits
       if(count!==raw.length){
         assert.equal(a.r.stop?.reason,'simultaneous contacts')
         const diagnostic=run(spec.start,arm).trial.hits
         assert.deepEqual(diagnostic.slice(0,raw.length),raw)
         record.truncated={at:a.r.stop.time,kept:raw.length,original:diagnostic.length}
         raw=diagnostic
       }
       assert.equal(raw.length,count)
       for(const [i,h] of raw.entries()){
         const ref=i===0?old.first:old.extra[i-1]
         assert.equal(h.time,ref.time)
         assert.deepEqual(h.outgoing.velocity,ref.outgoing)
       }
       if(arm==='chosen')assert.deepEqual(JSON.parse(JSON.stringify(a.r.people[A].decisions)),row.decisions)
       record.historical={credit:old.credit,long:old.sustained,status:old.status,miss:!!(old.launched&&!old.first),result:old.result,failed:old.failures}
     }
   }else{
     const o=summary(old),n=summary(b.m,b.events)
     record={old:o,now:n,d:diff(o,n)}
   }
   arms[arm]=record
   current[arm]=record.now
   previous[arm]=record.old
 }
 const was=eligibility(previous),now=eligibility(current)
 if(!timing){
   if(was.active){
     for(const k of ['active','fixed']){
       assert.equal(was[k].clear,row[k].clearance)
       assert.equal(was[k].both,row[k].bothReach)
       assert.equal(was[k].opportunity,row[k].opportunity)
       assert.equal(was[k].long,row[k].longer)
     }
   }else for(const k of Object.keys(was))assert.equal(was[k],row[k],k)
 }
 rows.push({key,side,was,now,arms})
}
const all=rows.flatMap(r=>Object.values(r.arms))
const count=f=>all.filter(f).length
console.log(kind,group,'rows',rows.length,'runs',runs,'stock',stock,'old clean',count(x=>x.old.clean),'new',count(x=>x.now.clean),
 'new loss',count(x=>x.old.clean&&!x.now.clean),'credit loss',count(x=>['A','B'].some(k=>x.old[k]?.credit&&!x.now[k]?.credit)),
 'us',count(x=>Math.abs(x.d.deltas[0]?.us)>100),'deg',count(x=>x.d.deltas[0]?.deg>1),'decision',count(x=>x.d.decision),
 'prefix',count(x=>x.check&&(!x.check.preMotion||x.check.preDecision||!x.check.preBall)),'motion',count(x=>x.check&&!x.check.motion))
save(output,{kind,group,rows,runs,stock})
