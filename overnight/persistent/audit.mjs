import {ledge} from './ledger.mjs'
import {tap,lab,challenges,grid} from './cases.mjs'
import {partitioned} from './split.mjs'
import {writeFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {pathToFileURL} from 'node:url'
const {sha,DT}=lab
const {D}=tap
const count=(list,k,n=1)=>list[k]=(list[k]??0)+n
export const development=()=>[...Object.entries(challenges()).map(([name,args])=>({name,args})),...['pressure','ceiling','oblique'].flatMap(grid)]
export async function report(rows,n,save,extras=false){
 const fn=await partitioned(n,{meter:true}),tally={},max={},at={},cases={},notes=[],lines=[],drift=[]
 const high=(key,x,who)=>{
   if(!Number.isFinite(x))throw Error(key+' of '+who)
   if(!(key in max)||max[key]<x){max[key]=x;at[key]=who}
 }
 for(const {name,args} of rows){
   const q=ledge(fn,args,extras||n===1,n===1),r=q.result,emitted=r?.contacts??[]
   count(tally,'rows');if(q.fault){count(tally,'guard');notes.push([name,q.fault])}
   const seq=emitted.map(c=>[args[1][c.index].id,c.kind,c.fraction*DT])
   const base={input:sha(args),exit:r?.exit?.kind,raw:emitted.length,groups:q.events.length,pressure:q.forces.length,sequence:seq,output:r&&sha(r)}
   cases[name]=base
   const real=q.events.filter(t=>t.active)
   const firsts=new Set(),lastSeen=new Map()
   count(tally,'group',real.length);count(tally,'reported',emitted.length);count(tally,'forceIntervals',q.forces.length)
   const check=(t,prefix)=>{
    high(prefix+'MaxK',t.dK,name);high(prefix+'MaxWork',t.work,name)
    for(const [k,x] of Object.entries(t.errors))high(prefix+k,x,name)
   }
   for(const t of q.events) {
     count(tally,t.kind)
     check(t,'event-')
     for(const a of t.loads){
       if(a.J<1e-12){count(tally,'unloaded');continue}
       const key=a.who
       const who=name+'#'+key+'@'+t.t
       const label=key==='wall'?(t.active?'wallSupport':'frame'):a.trigger?(a.strike?'swing':firsts.has(key)?'return':'arrival'):'support'
       if(key!=='wall')firsts.add(key)
       count(tally,'impulse-'+label)
       if(key!=='wall'&&!a.trigger&&a.u0>1e-7)count(tally,'inducedAfterOpening')
       if(lastSeen.has(key)){
         const since=t.t-lastSeen.get(key)
         if(!since)count(tally,'sameTimeSameActor')
         if(since>0)high('negativeMinReturn',-since,who)
       }
       lastSeen.set(key,t.t)
       high('gap',a.gap,who);high('depth',-a.gap,who);high('normalLoad',a.J,who)
       if(a.trigger)high('leastClosing',a.u0,who)
       if(!a.trigger)high('withoutReaction',a.without,who)
       if(a.trigger&&a.gap< -1e-9 && t.t>0)high('lateEntry',-a.gap,who)
       if(a.u0>1e-7)high('opening',a.u0,who)
       const x=t.recoil?.find(p=>p.id===key)
       if(x&&!a.strike)high('physicalPostClosing',-x.rate,who)
       if(x&&a.strike)high('motorVsVirtual',Math.abs(x.rate-a.u1),who)
       if(save)lines.push([name,t.t,0,t.kind,label,key,a.gap,a.u0,a.without,a.J,a.u1,t.dK,t.work,x?.rate,t.active?.join('+')])
     }
   }
   for(const f of q.forces){
     check(f,'force-')
     for(const a of f.loads){
       if(a.J<1e-12)continue
       const who=name+'#'+a.who+'@'+f.t
       count(tally,'force-bearing')
       high('forceGap',a.gap,who);high('forceDepth',-a.gap,who);high('forceImpulse',a.J,who);high('forceOpening',a.rate,who)
       high('forceEndGap',a.corrected,who); high('forceEndDepth',-a.corrected,who);high('forceWithout',a.without,who)
       if(a.centre===0||a.centre===1)count(tally,'momentEndpoint')
       if(save)lines.push([name,f.t,f.h,'support','continuous',a.who,a.gap,a.rate,a.without,a.J,'',f.dK,f.work,'','',a.corrected,a.centre])
     }
   }
   for(const note of q.notes){count(tally,note[0]);if(notes.length<60)notes.push([name,...note])}
   if(extras&&q.steps.length){
     const s=q.steps.at(-1)
     if(r&&!r.exit&&q.steps.length&&r.ball.position.z<=.12){
       const lastForce=q.forces.find(f=>Math.abs(f.t-s.lo)<1e-15&&Math.abs(f.h+s.lo-s.hi)<1e-15)
       for(const [actor,gap] of s.gaps) {
        const f=lastForce?.loads.find(a=>a.who===actor)
        const end=f?.corrected??gap
        high('finalPrivateDepth',-end,name+'#'+actor)
        if(end< -1e-8)drift.push([name,actor,end])
       }
     }
   }
 }
 if(save){
   const header='case,start_s,duration_s,stage,role,actor,gap_m,relative_mps,if_removed_mps,Jnormal_Ns,after_mps,group_dK_J,group_work_J,translated_after_mps,credit_order,support_end_gap_m,centre'
   writeFileSync(save+'.csv.gz',gzipSync(header+'\n'+lines.map(l=>l.join(',')).join('\n')+'\n'))
 }
 return {n,tally,max,at,notes,drift,cases}
}
if(import.meta.url===pathToFileURL(process.argv[1]).href) {
 const [tag,...ns]=process.argv.slice(2)
 const rows=development()
 for(const n of ns.map(Number)){
  const name=process.env.O+'/'+tag+'-audit-'+n
  const data=await report(rows,n,name,true)
  writeFileSync(name+'.json',JSON.stringify(data))
  const {tally,max,notes,drift}=data
  console.log(n,tally,max,notes.slice(0,3),'drift count',drift.length,drift.slice(0,4))
 }
}
