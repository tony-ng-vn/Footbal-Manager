import {traceTo,load,live,save,read,digest,pin,at,DT,vecAt,v,minus,scale,mag} from './probe.mjs'
import {sample,flight,trialMeter} from './reference.mjs'
import {play,saveRaw} from './controls.mjs'
import assert from 'node:assert/strict'
const [,,label,seeds,seconds,...names]=process.argv
const observed=process.env.BARE!=='1'
const api=await load(['stock',...names],observed)
const chosen=JSON.parse(read('../support/chosen-dev.json'))[0]
const results=[],raw=[]
for(const seed of seeds.split(',').map(Number)){
 const flip=seed>=9871000
 let baseline
 for(const name of names){
   const info=api.info[name],m=trialMeter(),hashes=[],sameTape=[],crit=[],near=[]
   const observer=(k,args)=>{
     if(!observed)return
     const tr=m.observe(k,args)
     let input
     if(k===0||k===1158||k===1160||k===1176||k===1331||k===1280)crit.push([k,digest(args)])
     const possible=args[3].start.some(b=>Math.abs(b.x-args[0].position.x)<.60&&Math.abs(b.y-args[0].position.y)<.60)
     if(possible){
       const q=structuredClone(args)
       traceTo()
       const old=api.info.stock.solve(...q)
       const snap=structuredClone(args),original=digest(old)
       const before=tr.finish
       tr.finish=r=>{
         before(r)
         const serial=p=>p.contacts.map(c=>[args[1][c.index].id,c.kind,c.fraction,c.incident.position,c.incident.velocity,c.prepared])
         if(digest(r)!==original){
           const record={k,input:digest(snap),old:serial(old),current:serial(r),oldExit:old.exit,exit:r.exit}
           sameTape.push(record)
           near.push({...record,inputs:snap})
         }
       }
     }
     return tr
   }
   let run
   try{run=live(api,name,name,0,observer,+seconds,seed,flip)}catch(e){
     raw.push({seed,name,err:e.message,groups:m.groups,near})
     results.push({seed,name,err:e.message})
     console.log('ERROR',seed,name,e.message);continue
   }
   if(observed)assert.equal(m.loads.length,run.hits.length)
   if(!flip&&name==='stock'&&+seconds===12)assert.equal(run.sampleHash,chosen.free.find(r=>r.seed===seed).hash)
   if(name==='stock')baseline=run
   const s=m.summary()
   const h=x=>x.map(e=>[e.kind,e.time,e.player??e.id])
   const removeTime=x=>x.map(e=>[e.kind,e.player??e.id])
   const first=baseline?.events.findIndex((e,i)=>digest(e)!==digest(run.events[i]??{}))
   const firstKind=baseline?.events.findIndex((e,i)=>digest(removeTime([e]))!==digest(removeTime([run.events[i]??{}])))
   const delta=[first,firstKind].map(i=>i>=0?{i,original:baseline.events[i],now:run.events[i]}:null)
   const eventClasses=Object.fromEntries([...new Set(run.events.map(e=>e.kind))].map(k=>[k,run.events.filter(e=>e.kind===k).length]))
   const changeKinds=sameTape.filter(t=>digest(t.old.map(c=>c.slice(0,2)))!==digest(t.current.map(c=>c.slice(0,2))))
   const row={name,seed,flip,seconds:+seconds,sampleHash:run.sampleHash,eventHash:run.eventHash,stored:crit,summary:s,
      eventClasses,historyLen:run.events.length,matchToStock:run.sampleHash===baseline?.sampleHash,
      sameOrder:baseline&&digest(removeTime(baseline.events))===digest(removeTime(run.events)),delta,sameTape,changeKinds,
      high:m.loads.filter(h=>h.z>.01),prior:m.loads.filter(h=>h.prior&&h.gap>1e-6),
      bad:m.loads.filter(h=>h.gap>(h.prior?.002000001:.000001)||h.actual<=0&&!h.simultaneous),
      passiveMismatch:m.loads.filter(h=>h.kind==='touch'&&Math.abs(h.mismatch)>1e-8).length,
      maxSpin:Math.max(0,...m.groups.map(g=>mag(g.out.spin)))}
   raw.push({seed,name,groups:m.groups,events:run.events,whistles:m.whistles,near})
   results.push(row)
   console.log(seed,name,'loads/strikes/peak/high/early/prior/pull/repeat/changedLabels/sameSeq',s.raw,s.powered,s.peak.peak,s.high,s.early,s.preload,s.pulls,s.repeat,changeKinds.length,row.sameOrder,'events',run.events.length,'dK-W',s.maxExcess.toFixed(6))
 }
}
save(label+'-live.json',results)
saveRaw(label+'-live-raw',raw)
