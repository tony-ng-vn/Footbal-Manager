// Replay every changed action on the original ball and actual motor sweep.
// This separates a label change from a later decision on a different history.
import {load,live,read,save,traceTo,digest,DT,at,vecAt,mag,dot,minus,scale,v,url} from './probe.mjs'
import {play,saveRaw,oracle,one,mirror} from './controls.mjs'
import {sample,flight,trialMeter} from './reference.mjs'
import assert from 'node:assert/strict'
const [,,label,src,seeds,...names]=process.argv
const api=await load(Array.from(new Set(['stock',src,...names])))
const {cos,sin}=await import(url('src/small-match/angles.ts'))
const {impact}=await import(url('src/physics/strike.ts'))
const {passive}=await import(url('src/small-match/rules/compression.ts'))
const detailed=[],summaries=[]
for(const seed of seeds.split(',').map(Number)){
 const flip=seed>=9871000
 const stored=[]
 const run=live(api,src,src,0,(k,args)=>{
  const p=args[0].position
  if(args[3].start.some(b=>Math.hypot(b.x-p.x,b.y-p.y)<.56))stored.push({k,args:structuredClone(args)})
 },12,seed,flip)
 const rows=[]
 for(const {k,args} of stored){
   const candidates=[],result={}
   const [q,players,orders,feet]=args
   for(let i=0;i<feet.start.length;i++){
    const a=feet.start[i],b=feet.end[i]
    const d=Math.hypot(q.position.x-a.x,q.position.y-a.y)
    if(d>.24+(mag(q.velocity)+1)*DT+mag(minus(b,a)))continue
    const {ref,hit,speed,opening}=oracle(q,a,b,128)
    const f=ref.first
    const p=players[i],swing=Math.min(b.swing,12)
    let expected,virtual,atImpact
    if(f!==null){
     const u=at(q,f*DT),n=ref.firstSample.n
     virtual=dot(minus(v(cos(p.facing)*swing,sin(p.facing)*swing),u.velocity),n)
     const manual=structuredClone(u)
     const ok=impact(manual,speed,n,passive.rebound,passive.friction)
     if(ok)for(const vec of [manual.velocity,manual.spin])for(const key in vec)vec[key]=Math.fround(vec[key])
     atImpact={u,normal:n,manual,ok:!!ok}
    }
    candidates.push({id:p.id,i,a,b,opening,ref,speed,hit,virtual,atImpact})
   }
   if(!candidates.length)continue
   let worth=false
   for(const name of names){
    const input=structuredClone(args),m=trialMeter(),{out}=play(api.info[name],input,k,m)
    const hits=m.loads.map(h=>{
      const candidate=candidates.find(c=>c.id===h.id)
      const first=m.groups[0].u===h.u
      const legit=first&&!!candidate?.hit
      const dt=legit?(h.u-candidate.ref.first)*DT:null
      const error=legit&&!h.simultaneous&&h.kind==='touch'&&candidate.atImpact.ok?
        mag(minus(m.groups[0].out.velocity,candidate.atImpact.manual.velocity)):null
      const spinError=error!==null?mag(minus(m.groups[0].out.spin,candidate.atImpact.manual.spin)):null
      return {id:h.id,kind:h.kind,u:h.u,actual:h.actual,gap:h.gap,prior:h.prior,closing:h.closing,spent:input[3].spent.has(h.index),first,legit,dt,error,spinError}
    })
    result[name]={hits,groups:m.groups,hash:digest(out),exit:out.exit,frames:out.frameHits}
    if(hits.length)worth=true
   }
   const active=candidates.filter(x=>x.hit)
   if(worth||active.length){
     const compact=Object.fromEntries(Object.entries(result).map(([n,r])=>[n,r.hits]))
     rows.push({k,stepHash:digest(args),restart:!!args[5],active:active.map(h=>h.id),high:q.position.z>.01,compact})
     detailed.push({seed,src,k,args,candidates,result})
   }
 }
 const classifications=(r,n)=>r.compact[n].map(h=>h.id+'/'+h.kind)
 for(const name of names){
  const changes=rows.filter(r=>digest(classifications(r,names[0]))!==digest(classifications(r,name))).map(r=>({k:r.k,from:classifications(r,names[0]),to:classifications(r,name)}))
  const list=rows.map(r=>[r.k,r.compact[name]]).flatMap(([k,l])=>l.map(h=>({k,...h})))
  const either=rows.filter(r=>r.active.length&&!r.compact[name].length&&!r.restart)
  const out={name,seed,source:src,hash:run.sampleHash,total:stored.length,activeSteps:rows.length,raw:list.length,strikes:list.filter(h=>h.kind==='strike').length,changes,
    freshEarly:list.filter(h=>h.first&&h.gap>1e-6),nearMiss:either.map(r=>[r.k,r.active]),
    frameStart:list.filter(h=>!h.legit&&h.first),tags:list.filter(h=>[1280,1281,1331,1332].includes(h.k))}
  summaries.push(out)
  console.log(seed,src,name,'contacts',out.raw,'strikes',out.strikes,'changes',JSON.stringify(changes.slice(0,3)),'miss',JSON.stringify(out.nearMiss.slice(0,4)))
 }
}
save(label+'-history.json',summaries);saveRaw(label+'-history-raw',detailed)
