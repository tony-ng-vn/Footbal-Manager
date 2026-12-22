import {from,save,load,dist,dir} from './lib.mjs'
import {archive,replay} from './replay.mjs'
import {play,lanes,comparison} from './compare.mjs'
const {starts}=await from('encounter/starts')
const {starts:timings}=await from('timing/starts')
const {resolve,shoe,pitch,zero,add,scale,norm}=await from('contact/impulse')
const {solver}=await from('contact/step')
const {DT}=await import(process.cwd()+'/src/physics/types.ts')
const records=[],trials=[],swings=[]
for(const row of archive()){
 const r=replay(row)
 const {track,...data}=r
 records.push(data)
 if(r.stop||r.id.startsWith('near')||r.id.startsWith('9867857'))
  console.log(r.id,'status',r.stop?.reason??'ok',r.stop?.time,'hits',r.hits.length,'opening',r.events.filter(e=>e.contacts[0].name!=='pitch').map(e=>e.contacts[0].prescribed))
}
for(const [group,key,arm] of [['solo',9867832,'chosen'],['validation',9868524,'lateA'],['return',9868602,'earlier'],['return',9868602,'active']]){
 for(const side of ['Right','Left']){
  const spec=group==='solo'?{start:{...[...timings('broad')].find(x=>x.key===key).start,side}}:[...starts(group)].find(x=>x.key===key&&x.side===side).spec
  const people=lanes(group,spec)[arm]
  const before=play(spec.start,people,true),after=play(spec.start,people)
  const c=comparison(before,after)
  console.log(key,arm,side,c.old.seq,c.now.seq,c.old.A?.credit,c.now.A?.credit,c.old.B?.credit,c.now.B?.credit,c.d.deltas[0]?.deg,c.check.motion,c.d.decision)
  trials.push({group,key,arm,side,...c})
 }
}
// Locate discontinuities vs changing normal height on fixed spinning releases.
for(const [velocity,spin,heading] of [[zero,zero,0],[{x:-3,y:1,z:0},{x:-1/.11,y:-3/.11,z:0},0],[{x:-3,y:1,z:0},{x:0,y:0,z:21},.9]]){
 const ball={position:zero,velocity,spin}
 const v={x:6*Math.cos(heading),y:6*Math.sin(heading),z:-1.5}
 let last=null,max={dv:0}, transitions=[],faults=0
 const trial=(z)=>{
   const n={x:Math.sqrt(1-z*z),y:0,z}
   const r=resolve(ball,[shoe('toe',n,v),pitch('dry',0)])
   return {z,r,induced:!!r.contacts[1]?.induced,fault:r.fault}
 }
 for(let k=0;k<=900;k++){
  const e=trial(-k/1000)
  if(e.fault)faults++
  if(last&&!last.fault&&!e.fault){
    let a=last,b=e
    if(a.induced!==b.induced){
      for(let j=0;j<32;j++){
       const mid=trial((a.z+b.z)/2)
       if(mid.fault)break
       if(mid.induced===a.induced)a=mid
       else b=mid
      }
      transitions.push({from:a.z,to:b.z,dv:dist(a.r.outgoing.velocity,b.r.outgoing.velocity),a:a.induced,b:b.induced})
    }
    const dv=dist(a.r.outgoing.velocity,b.r.outgoing.velocity)
    if(dv>max.dv)max={dv,a,b}
  }
  last=e
 }
 console.log('scan',faults,'max dv',max.dv,'at',max.a?.z,'transitions',transitions.map(x=>[x.from,x.dv]))
 swings.push({velocity,spin,heading,faults,max,transitions})
}
save(process.argv[2],{records,trials,swings})
