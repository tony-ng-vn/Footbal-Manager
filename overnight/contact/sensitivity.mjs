import {archive,replay} from './replay.mjs'
import {from,physics,save,load,dist,dir} from './lib.mjs'
import assert from 'node:assert/strict'
const {label}=await from('encounter/geometry')
const {shoe,pitch,resolve,add,norm,scale}=await from('contact/impulse')
const {centre,gap}=await from('contact/sweep')
const {DT,RADIUS:R}=await physics('types')
const {advance}=await physics('motion')
const {turf}=await from('feet/feet')
const old=load('receipts/floor-findings.json').rows
const probe=load('receipts/floor-probe.json').rows
const pinned=[], changed=[]
const count=(xs,f)=>xs.filter(f).length
const max=(xs,f)=>Math.max(0,...xs.map(x=>Math.abs(f(x)??0)))
for(const surface of ['dry','slow','slick']) {
 const data=[]
 for(const [i,{id,c,pos}] of probe.entries()){
  const {incident:b,velocity:q}=c
  const p={x:pos[0],y:pos[1],z:pos[2]}
  const d=add(centre(b.position),p,-1)
  const n=scale(d,1/norm(d))
  assert.deepEqual(id,old[i].id)
  const held=[]
  // Force-only counterfactual, not a valid event if original gap is nonzero.
  for(const axis of [n,c.normal]){
   const contacts=[shoe(label(c),axis,q)]
   if(!b.position.z)contacts.push(pitch(surface,b.velocity.z))
   const s=resolve(b,contacts),rev=resolve(b,contacts.toReversed())
   const a=s.contacts[0]
   const rates=[]
   if(s.outgoing)for(const f of [0,1/16,1/8,1/4,1/2,1]){
    const h=f?(1-c.fraction)*DT*f:1e-9
    const x=structuredClone(s.outgoing)
    advance(x,{...turf,surface},h)
    const g=gap(x,add(p,q,h))
    rates.push({h,g,rate:(g-gap(b,p))/h})
   }
   const difference=(!s.fault&&!rev.fault)?dist(s.outgoing.velocity,rev.outgoing.velocity):null
   held.push({s,rates,difference,reverseFault:rev.fault})
  }
  data.push({id,originalGap:gap(b,p),old:old[i].speed[surface],free:old[i].free,originalGround:old[i].instant_floor,held})
 }
 const cases=data.map(x=>x.held[0])
 console.log('fixed',surface,data.length,'original inward',count(data,x=>x.old<0),'stop',count(cases,x=>x.s.fault),
   'nonopening',count(cases,x=>x.s.contacts[0].prescribed<=0),
   'reverse stops',count(cases,x=>x.reverseFault),'reverse dv',max(cases,x=>x.difference),
   'ns error',max(cases,x=>x.s.fault?0:x.rates[0].rate-x.s.contacts[0].prescribed),
   'remaining inward',count(cases,x=>x.rates.some(r=>r.rate<0)),'old radial gap',max(data,x=>x.originalGap))
 pinned.push({surface,data})
}
function test(row,surface,dv){
 const original=replay(row)
 const f=row.frames[0],b=structuredClone(f.ball)
 b.velocity.y+=dv
 b.spin.x-=dv/R
 const r={...row,frames:[{...f,ball:b},...row.frames.slice(1)]}
 const next=replay(r,1,surface)
 const v=original.hits[0],w=next.hits[0]
 const same=v&&w&&label(v)===label(w)
 return {id:original.id,surface,dv,old:original.seq,next:next.seq,times:next.hits.map(h=>h.time),stop:next.stop,
    dt:same?(w.time-v.time)*1e3:null,angle:same?dir(v.outgoing.velocity,w.outgoing.velocity):null,
    maxGap:max(next.hits,h=>h.gap),maxWork:max(next.events,e=>e.residual),
    bearing:count(next.events,e=>e.contacts.some(c=>c.pressure>1e-9)),events:next.events.map(e=>[e.time,...e.contacts.map(c=>c.name)]),
    failure:next.events.find(e=>e.fault)}
}
for(const [surface,scale] of [['dry',0],['slow',0],['slick',0],['dry',.15],['dry',-.15]]){
 const rows=archive().map(r=>test(r,surface,scale*((r.side??r.players[0].config.side)==='Right'?1:-1)))
 changed.push(...rows)
 for(const part of [rows.slice(0,42),rows.slice(42)]){
 const n=f=>count(part,f)
 console.log('path',surface,scale,part.length,'stops',n(x=>x.stop),'hits',n(x=>x.next.length),'oldMissNewHit',n(x=>!x.old.length&&x.next.length),'lost',n(x=>x.old.length&&!x.next.length),
    'changedSeq',n(x=>String(x.old)!==String(x.next)),'angle>1',n(x=>x.angle>1),'time>0.1',n(x=>Math.abs(x.dt)>.1),'maxGap',max(part,x=>x.maxGap),'workError',max(part,x=>x.maxWork))
 for(const x of part.filter(x=>x.stop))console.log('stop',x.id,x.stop.reason,x.stop.time)
 }
}
save(process.argv[2],{pinned,changed})
