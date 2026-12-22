import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const {C,K}=process.env
const {check,compare}=await import(K+'/compare.ts')
const {counts,legacy}=await import(K+'/study.ts')
const {summary}=await import(process.env.P+'/bench.ts')
const json=f=>JSON.parse(readFileSync(C+'/'+f+'.json'))
const round=x=>x==null?null:Math.round(1000*x)/1000
const frequency=values=>Object.fromEntries([...new Set(values)].map(k=>[k,values.filter(v=>v===k).length]))
const locked=JSON.parse(readFileSync(C+'/freeze.log','utf8').split('witnesses.ts: OK\n')[1].split('\nTue ')[0])
const report={}
for(const split of ['development','compact','advanced']){
 const data=json(split)
 check(data)
 assert.equal(data.version,locked.version)
 assert.deepEqual(summary(legacy(data.rows,split).rows),data.summary)
 const rows=data.rows
 const details=split==='development'?[]:json(split+'-free')
 const out=report[split]={original:data.summary,selfComparison:compare(data,data).safety,required:data.required,
   stats:data.stats,assisted:[],firstOpportunities:[],free:[],positive:[],negative:[],screens:[],missing:[],groups:[]}
 for(const rank of data.stats)for(const phase of ['early','confirmed','pass'])assert.deepEqual(counts(rows,rank.rank,phase),rank[phase])
 for(const [n,row] of rows.entries()){
   const first=row.responses.find(r=>r.rank===1&&r.initial>5&&r.initial<=23&&r.confirmed?.start<r.end&&r.confirmed.incoming.swing===0)
   out.groups.push({key:row.key,losses:row.old.responses.length,atRisk:row.old.responses.filter(r=>r.initial>5&&r.initial<=23).length,
     assisted:row.old.responses.filter(r=>r.gainMetres>0).length,clear:row.responses.filter(r=>r.rank===1&&r.confirmed).length,
     required:row.responses.filter(r=>r.required).length})
   for(const [i,r] of row.responses.entries()){
     const e=row.old.responses[i>>1],v=r.confirmed
     if(!v)out.missing.push({key:row.key,rank:r.rank,id:r.id,tick:r.tick,reason:r.missing,cut:r.reason})
     if(r.rank===1&&e.gainMetres>0){
       const reason=!v?'no joint cue':e.entered<=v.start?'entered before or at cue':e.entered>r.end?'after changed threat':
         !v.complete?'short window':v.interaction?'interaction':!v.closing?'no clean advantage':
         v.revision===null||v.priorBody===null||v.priorBody<=v.revision||v.priorBody>e.entered?'late divergence':
         v.entries.held!==null&&v.entries.held<=e.entered?'held on time':r.required?'protected':'other'
       out.assisted.push({key:row.key,runner:r.id,t:r.tick,entry:e.entered,cue:v?.start??null,cut:r.end,
         status:v?.status??null,held:v?.entries.held??null,required:r.required,reason})
     }
     for(const phase of ['early','confirmed','pass']){
       const v=r[phase]
       if(!v)continue
       const witness={key:row.key,id:r.id,rank:r.rank,phase,t:r.tick,at:v.start,ongoing:r.earlyOngoing,
         winner:r.winner,action:v.request.action,old:v.incoming.action,asked:v.pairedRequest,body:v.body,
         distance:round(v.closed.distance),initial:round(v.initial),held:round(v.closed.held),missed:round(v.closed.omitted),
         shirt:round(v.affiliation?.distanceGain),entry:v.entries.actual,touch:r.runnerTouch,screen:v.cueScreening}
       if(v.cueClosing||v.cueScreening)out.positive.push(witness)
       if(v.complete&&v.issued&&!v.interaction&&v.closed.omitted<=-.02)out.negative.push(witness)
       if(v.screening)out.screens.push(witness)
     }
   }
   if(!details.length)continue
   assert(locked.inputs.some(e=>e.key===row.key&&e.input===row.input))
   const f=details[n]
   assert.equal(f.key,row.key)
   assert.equal(f.input,row.input)
   assert.equal(f.digest,row.digest)
   assert.equal(!!first,!!f.details)
   if(!first){out.free.push({key:row.key,none:true});continue}
   const c=first.confirmed
   out.firstOpportunities.push({key:row.key,id:first.id,winner:first.winner,loss:first.loss,cue:c.start,
     requested:c.pairedRequest,achieved:c.body,old:c.incoming.action,actual:c.request.action,status:c.status,stop:first.end,reason:first.reason})
   const actual=row.old.responses.find(r=>r.loss===first.loss)
   for(const x of f.details){
     assert.equal(x.tick,c.start)
     assert.equal(x.id,first.id)
     assert.equal(x.prefix,c.prefix)
     assert.equal(x.view,c.view)
     if(x.arm==='hold')assert.deepEqual(x.delivered,c.incoming)
     assert.equal(x.actual.entry.entered,actual.entered)
     const p=x.actual,q=x.alternative
     const oldPass=p.entry.gainMetres>0&&q.entry.gainMetres>0&&x.withinTime
     out.free.push({key:row.key,id:x.id,winner:first.winner,cue:x.tick,arm:x.arm,first:x.first,
       oldStatus:actual.status,baseline:p.entry.status,branch:q.entry.status,entry:p.entry.entered,other:q.entry.entered,oldPass,
       stop:p.stop?.kind??null,otherStop:q.stop?.kind??null,ballGap:round(p.minBallGap),otherGap:round(q.minBallGap),
       carrier:round(p.maxCarrierAdvance),otherCarrier:round(q.maxCarrierAdvance),last:x.last,through:x.commonEnd,
       touch:p.runnerTouch?.time??null,otherTouch:q.runnerTouch?.time??null,
       pass:p.pass?.time??null,otherPass:q.pass?.time??null,age:x.ballAge})
   }
 }
 out.reasons=frequency(out.assisted.map(a=>a.reason))
 out.feedback=['hold','miss'].map(arm=>{
   const list=out.free.filter(x=>x.arm===arm),count=f=>list.filter(f).length
   return {arm,available:list.length,requests:count(x=>x.first.request!=null),body:count(x=>x.first.body!=null),
     ball:count(x=>x.first.ball!=null),events:count(x=>x.first.events!=null),
     entries:count(x=>x.entry!=null),other:count(x=>x.other!=null),
     gained:count(x=>x.entry==null&&x.other!=null),lost:count(x=>x.entry!=null&&x.other==null),
     runnerTouches:count(x=>x.touch!=null),otherTouches:count(x=>x.otherTouch!=null),
     regain:count(x=>x.stop==='control'),otherRegain:count(x=>x.otherStop==='control'),
     differentFullClip:count(x=>x.stop!==x.otherStop),oldPasses:count(x=>x.oldPass)}
 })
}
console.log(JSON.stringify(report,null,2))
for(const [name,r] of Object.entries(report)){
 console.error(name,JSON.stringify({reasons:r.reasons,feedback:r.feedback,positive:r.positive.length,negative:r.negative.length,newScreens:r.screens.length}))
 for(const row of r.free)if(row.none||row.arm==='hold') console.error(JSON.stringify([row.key,row.id,row.cue,row.oldStatus,row.baseline,row.branch,row.entry,row.other,row.ballGap,row.otherGap,row.stop,row.otherStop,row.first]))
}
