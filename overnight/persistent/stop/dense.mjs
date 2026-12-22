// Post-freeze falsification only. Vary the read-only sampling resolution,
 // never the number of integrator or solver iterations.
import {registerHooks} from 'node:module'
import {gunzipSync,gzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {lab,tap} from './cases.mjs'
import {partitioned,attempt} from './split.mjs'
const {O,ARM}=process.env
assert.equal(ARM,'candidate')
const {v,add,sub,scale,dot,sha,m,DT}=lab
const w=JSON.parse(gunzipSync(readFileSync(O+'/witness.json.gz')))['angled-9887016-0']
const args=w.args
args[3].spent=new Set(args[3].spent);args[3].ankles=new Map(args[3].ankles)
const verified=attempt(tap.plain,args)
assert.equal(verified.hash,w.items[0].obs.a.hash)
const version=readFileSync(O+'/probe.mjs','utf8')
const {relative}=await import(lab.url('src/small-match/ankle.ts'))
const id=new URL('./probe.mjs?dense',import.meta.url).href
const src=version.replace('j<=4','j<=globalThis.points').replace('duration*j/4','duration*j/globalThis.points').replace('j===4?pressure','j===globalThis.points?pressure').replace('path.push({j,k,jn,gap:p.gap',`
       const aa=a[c.index], bb=b[c.index]
       const d=relative(q.ball.position,aa,elapsed+h/DT,bb.x-aa.x,bb.y-aa.y)
       const n=scale(v(d.x,d.y),1/Math.hypot(d.x,d.y))
       const opening=dot(sub(q.ball.velocity,p.v),n)
       path.push({j,k,jn,J,n,opening,normal:c.normal,projectedR:mul(c.driver,m),gap:p.gap`)
const hook=registerHooks({load(u,c,next){if(u===id)return {shortCircuit:true,source:src,format:'module'};return next(u,c)}})
const {observe}=await import(id)
hook.deregister()
const report=[],traces=[]
for(const points of [4,16,64,256]){
 globalThis.points=points
 const fn=await partitioned(1,{probe:true}),obs=observe(fn,args)
 assert.equal(obs.a.hash,verified.hash)
 const q=obs.loads.at(-1)
 const rows=q.list.map((c,i)=>{
   const history=q.path.filter(x=>x.k===i)
   let last={J:v(),gap:c.gap,j:0}
   const tally=[]
   for(const x of history){
     const dh=(x.j-last.j)*q.h/points,force=dot(sub(x.J,last.J),x.n)/dh
     const open=last.gap>0&&x.gap>0
     tally.push({time:q.t+x.j*q.h/points,dh,force,open,gap:x.gap,world:x.world,closing:-x.opening,change:(x.gap-last.gap)/dh,jn:x.jn})
     last=x
   }
   traces.push({points,i,name:c.who,tally,history})
   const both=tally.filter(x=>x.open&&x.force>0)
   return {id:c.who,initial:c.gap,final:last.gap,world:last.world,count:both.length,
      overPm:both.filter(x=>x.gap>1e-12).length,overNm:both.filter(x=>x.gap>1e-9).length,
      first:both[0],last:both.at(-1),min:Math.min(...both.map(x=>x.force)),max:Math.max(...both.map(x=>x.force))}
 })
 report.push({points,hash:obs.a.hash,t:q.t,h:q.h,rows})
 console.log(points,rows.map(z=>[z.id,z.final,z.count,z.overNm,z.min,z.max,z.last?.closing,z.last?.change]))
}
const modes=[]
for(const name of ['angled-9887016-0','angled-9887016-1']){
 const item=JSON.parse(gunzipSync(readFileSync(O+'/witness.json.gz')))[name]
 for(const {n,obs} of item.items){
   const after=obs.events.filter(e=>e.t>.003)
   const tail=after.map(e=>{
    const prior=obs.segs.find(s=>Math.abs(s.t+s.dt-e.t)<1e-15&&s.kind==='hit')
    const bound=Math.floor(e.t/DT*n)*DT/n
    return {t:e.t,cut:e.t-bound,previous:prior?.gaps[0],loads:e.list.map(c=>[c.who,c.jn,c.gap,c.entrySpeed,c.out,c.cause])}
   })
   modes.push({name,n,fault:obs.a.fault,groups:obs.a.groups,tail})
 }
}
const air=JSON.parse(readFileSync(O+'/final-two.json'))[1].trials[0].a
const dry=JSON.parse(readFileSync(O+'/final-two-ideal.json'))[1].trials[0].a
for(const [name,ob] of [['dry',dry],['air',air]]){
 console.log(name,ob.events.map(e=>[e.t,e.list.map(c=>[c.who,c.jn,c.u])]),ob.segs.map(s=>[s.t,s.gaps]))
}
writeFileSync(O+'/dense.json',JSON.stringify({report,modes},null,2))
writeFileSync(O+'/dense-traces.json.gz',gzipSync(JSON.stringify(traces),{level:2}))
