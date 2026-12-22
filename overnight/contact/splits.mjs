import {archive,path,replay} from './replay.mjs'
import {from,save,dist,dir} from './lib.mjs'
const {label}=await from('encounter/geometry')
const {solver}=await from('contact/step')
const {turf}=await from('feet/feet')
function difference(a,b) {
 const matched=a.hits.length===b.hits.length&&a.hits.every((h,i)=>label(h)===label(b.hits[i]))
 const max=f=>matched?Math.max(0,...a.hits.map((h,i)=>Math.abs(f(h,b.hits[i])))):null
 return {matched,dt:max((h,k)=>(h.time-k.time)*1e6),angle:max((h,k)=>dir(h.outgoing.velocity,k.outgoing.velocity)),
   dx:1e3*dist(a.ball.position,b.ball.position),dv:dist(a.ball.velocity,b.ball.velocity),dw:dist(a.ball.spin,b.ball.spin)}
}
const parts=[2,4,8,16], rows=[], local=[]
for(const r of archive()){
 const ref=replay(r)
 for(const n of parts){
   const later=replay(r,n)
   const compare=difference(ref,later)
   const max=k=>Math.max(...later.track.map((b,i)=>dist(b[k],ref.track[i][k])))
   rows.push({id:ref.id,n,...compare,stop:later.stop,peakMm:max('position')*1e3,peakV:max('velocity'),peakW:max('spin')})
   for(const k of new Set(ref.events.map(e=>e.k))){
     const inputs=path(r,k)
     const run=parts=>{
       const hits=[], {interval,events}=solver(turf,parts)
       const {ball,stop}=interval(k,k?ref.track[k-1]:r.frames[0].ball,inputs,hits)
       return {ball,stop,hits,events}
     }
     const a=run(1),b=run(n)
     const sequence=v=>v.events.map(e=>e.contacts.map(c=>c.name).join('+')).join('/')
     local.push({id:ref.id,k,n,sequence:sequence(a),same:sequence(a)===sequence(b),stop:b.stop,...difference(a,b)})
   }
 }
}
function summarize(a,b){
 const max=k=>Math.max(0,...a.map(x=>x[k]??0))
 const fail=x=>x.stop||x.matched===false||x.same===false||x.dv>.01||x.dx>.1||x.dt>100||x.angle>1
 const failed=a.filter(fail)
 console.log(b,a.length,'changes',a.filter(x=>!x.matched||x.same===false).length,'stops',a.filter(x=>x.stop).length,'flags',failed.length,'dt us',max('dt'),'angle',max('angle'),'dx mm',max('dx'),'dv',max('dv'),'dw',max('dw'),'peak mm',max('peakMm'))
 if(failed.length) console.log('first',JSON.stringify(failed[0]))
}
for(const n of parts)for(const [k,r] of Object.entries({local,whole:rows}))summarize(r.filter(x=>x.n===n),k+' '+n)
save(process.argv[2],{rows,local})
