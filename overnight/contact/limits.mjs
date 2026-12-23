// Post-freeze diagnostics only. No new draws, physical overrides or clipping
// of any archived result. The dry replay and the ideal controls are separate.
import {from,physics,lines,load,save,O,dist,dir} from './lib.mjs'
import {lanes} from './compare.mjs'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const {resolve,recoil,shoe,pitch,scale,add,norm,dot,zero}=await from('contact/impulse')
const {centre}=await from('contact/sweep')
const {run}=await from('timing/trial')
const {duel}=await from('encounter/duel')
const {advance}=await physics('motion')
const {turf}=await from('feet/feet')
const {MASS}=await physics('types')
const unpack=path=>JSON.parse(gunzipSync(readFileSync(O+'/'+path+'.json.gz')))
const v=a=>({x:a[0],y:a[1],z:a[2]})
const max=(a,f)=>Math.max(0,...a.map(x=>Math.abs(f(x)??0)))
const count=(a,f)=>a.filter(f).length
const data=load('receipts/floor-probe.json').rows
const reference=load('receipts/floor-reference.json').cases
const limits=[]
for(const [i,{c:b,pos,id}] of data.entries()){
 const state=b.incident,expected=reference[i]
 assert.deepEqual(expected.id,id)
 const r=add(centre(state.position),v(pos),-1)
 const c={...shoe('toe',scale(r,1/norm(r)),b.velocity),friction:0}
 const p={...pitch('dry',0),bounce:0,friction:0,restitution:0}
 const simultaneous=recoil(state,[c,p])
 const actual=resolve(state,[c,p])
 const [a,f]=actual.contacts
 const j=simultaneous.contacts[0]
 const joint=dist(simultaneous.outgoing.velocity,v(expected.ball))
 const free=a?.impulse&&f.impulse?add(state.velocity,add(a.impulse,f.impulse),1/MASS):null
 limits.push({id,n:c.normal.z,joint,accepted:!actual.fault,fault:actual.fault,
   jointNormal:j.compression.load+(j.release?.load??0),freeDifference:free?dist(free,v(expected.ball)):null,
   actualDifference:actual.outgoing?dist(actual.outgoing.velocity,v(expected.ball)):null})
}
console.log('frictionless joint vs ordered',limits.length,'joint',max(limits,x=>x.joint),'free differing',count(limits,x=>x.freeDifference>1e-8),'max difference',max(limits,x=>x.freeDifference),'driven stops',count(limits,x=>x.fault),'driven differing',count(limits,x=>x.actualDifference>1e-8))
// A descending ball and a closing toe touch the plane at the same time.
// This probes the two-charged-row block and the eligibility of a true jam.
const ties=[]
for(const z of [-.9,-.65,-.3,0,.3,.7])for(const vz of [-.2,-1.5,-6])for(const lateral of [0,3,-3])for(const surface of ['dry','slow','slick']){
 const ball={position:zero,velocity:{x:-2,y:lateral,z:vz},spin:{x:-5,y:10,z:20}}
 const n={x:Math.sqrt(1-z*z),y:0,z}
 const vel=add(add(ball.velocity,n,7),{x:0,y:1,z:0})
 const contacts=[shoe('toe',n,vel),pitch(surface,vz)]
 const q=resolve(ball,contacts),reverse=resolve(ball,contacts.toReversed())
 const ok=!!q.outgoing&&!!reverse.outgoing
 ties.push({z,vz,lateral,surface,ok,fault:q.fault,reverse:reverse.fault,classification:!!q.fault!==!!reverse.fault,
   error:q.residual,reverseError:reverse.residual,delta:ok?dist(q.outgoing.velocity,reverse.outgoing.velocity):null,
   spin:ok?dist(q.outgoing.spin,reverse.outgoing.spin):null})
}
console.log('two simultaneous closing normals',ties.length,'both valid',count(ties,x=>x.ok),'admission discrepancies',count(ties,x=>x.classification),'reason differences',count(ties,x=>x.fault!==x.reverse),'max order dv',max(ties,x=>x.delta),'spin',max(ties,x=>x.spin),'work',max(ties,x=>x.error))
const later=[]
for(const [folder,groups] of [['results',['timing-controls','timing-validation','timing-final','timing-broad','encounter-validation','encounter-broad','encounter-open','encounter-return']],['fresh',['solo-ordinary','solo-wider','pair-ordinary','pair-wider','angle-oblique']]]){
 const part=[]
 for(const name of groups){
  const {rows}=unpack(folder+'/'+name)
  const [kind,g]=name.split('-')
  const prior=folder==='results'?lines(kind+'/frozen/'+g):null
  for(const [i,row] of rows.entries())for(const [arm,m] of Object.entries(row.arms)){
   if(!m.old.clean||!m.now.clean||m.d.deltas.length<2)continue
   const one=kind==='timing'||kind==='solo'||kind==='angle'
   const spec=prior?one?{start:prior[i].input}:prior[i].spec:row.spec
   const old=one?run(spec.start,arm).trial:duel(spec.start,lanes(g,spec)[arm])
   for(let j=1;j<m.d.deltas.length;j++){
     const orig=old.hits[j],now=m.now.hits[j],delta=m.d.deltas[j]
     assert.equal(orig.time,m.old.hits[j].time)
     const b=structuredClone(orig.outgoing)
     if(b.position.z===0&&b.velocity.z<0)advance(b,turf,1e-9)
     part.push({folder,name,key:row.key,side:row.side,arm,j,t:orig.time,dt:delta.us,deg:delta.deg,
       physical:dir(b.velocity,now.exit),vz:now.exit.z-b.velocity.z,velocity:dist(b.velocity,now.exit)})
   }
  }
 }
 const worst=part.toSorted((a,b)=>b.physical-a.physical)[0]
 console.log(folder,'common later',part.length,'raw angle',count(part,x=>x.deg>1),'post angle',count(part,x=>x.physical>1),'dt',count(part,x=>Math.abs(x.dt)>100),'maxdt',max(part,x=>x.dt),'maxdv',max(part,x=>x.velocity),'worst',JSON.stringify(worst))
 later.push(...part)
}
save(process.argv[2],{limits,ties,later})
