import {from,save,O,names,load} from './lib.mjs'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
const {resolve,add,scale,norm,dot,zero,shoe,pitch}=await from('contact/impulse')
const {records}=JSON.parse(gunzipSync(readFileSync(O+'/integrated.json.gz')))
const cases=[]
for(const row of records)for(const e of row.events){
 const c=e.contacts[0]
 if(!c.pressure||!c.inverse||e.incident.position.z!==0)continue
 cases.push({id:row.id+'/'+e.k,n:c.normal,u:c.velocity,b:e.incident})
}
for(const z of [-.55,-.65,-.75,-.85]){
 const n={x:Math.sqrt(1-z*z),y:0,z}
 const t={x:-z,y:0,z:n.x}
 cases.push({id:'angled/'+z,n,u:add(n,t,4),b:{position:zero,velocity:zero,spin:{x:0,y:-36,z:0}}})
}
const result=[]
for(const {id,n,u,b} of cases){
 const approach=dot(add(u,b.velocity,-1),n),t=add(u,n,-approach)
 const out=[]
 for(const s of [1,.1,.01,.001,.0001,.00001,.000001,.0000001,0]){
   const q=add(t,n,s*approach)
   const r=resolve(b,[shoe('toe',n,q),pitch('dry',0)])
   const a=r.contacts[0]
   out.push({s,speed:s*approach,fault:r.fault,pressure:a?.pressure,need:a?.required,v:r.outgoing?.velocity,dv:r.outgoing&&norm(add(r.outgoing.velocity,b.velocity,-1)),free:a?.freeRate})
 }
 console.log(id,'n.z',n.z.toFixed(3),'v for descending fractions',out.map(x=>x.fault?'stop':x.dv.toExponential(2)).join(' '))
 result.push({id,n,u,b,out})
}
save(process.argv[2],result)
