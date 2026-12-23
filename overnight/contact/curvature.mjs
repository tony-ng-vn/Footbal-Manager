import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {from,physics} from './lib.mjs'
const {gap}=await from('contact/sweep'), {advance}=await physics('motion')
const {records}=JSON.parse(gunzipSync(readFileSync(process.argv[2])))
for(const x of records){
 const q=x.events.find(e=>e.contacts.some(c=>c.bearing))
 if(!q?.outgoing) continue
 const b=q.outgoing, c=q.contacts[0], m=c.velocity, n=c.normal
 const p={x:b.position.x-.165*n.x,y:b.position.y-.165*n.y,z:.11+b.position.z-.165*n.z}
 console.log(x.id,'extra J',c.extra,'v',b.velocity,'q',m)
 const end=(1-q.fraction)/120
 for(const h of [1e-6,1e-5,1e-4,end/16,end/4,end/2,end]){
  const copy=structuredClone(b)
  advance(copy,{surface:x.surface,wind:{x:0,y:0,z:0}},h)
  const g=gap(copy,{x:p.x+h*m.x,y:p.y+h*m.y,z:p.z+h*m.z})
  console.log(h*1e6,'us',g*1e6,'um',2*g/h**2,'m/s^2')
 }
}
