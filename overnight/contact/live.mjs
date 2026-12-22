import assert from 'node:assert/strict'
import {isDeepStrictEqual} from 'node:util'
import {from,save,lines,load,dir,dist,hash,vec} from './lib.mjs'
const {solver}=await from('contact/step')
const {duel,lane}=await from('encounter/duel')
const {A,B,design}=await from('encounter/design')
const {limbScreen}=await from('encounter/limbs')
const {describe}=await from('encounter/metrics')
const {conditions,certify}=await from('encounter/study')
const {label}=await from('encounter/geometry')
const {location,lateArms}=await from('encounter/late')
const {starts}=await from('encounter/starts')
const {starts:timings}=await from('timing/starts')
const {turf}=await from('feet/feet')
export const screen=limbScreen()
export function play(start,actors,original=false,env=turf,parts=1) {
 const {interval,events}=solver(env,parts)
 const r=duel(start,actors,screen,original?undefined:interval)
 const m=original?certify(r,screen):describe(r,true)
 return {r,m,events}
}
export function held(a,b) {
 const n=Math.min(a.balls.length,b.balls.length)
 // The final stored ball of a censored run is at the fractional stop.
 // The adjacent pose is a bracket, never a simultaneous observation.
 const common=Math.min(n-1,a.stop?.k??Infinity,b.stop?.k??Infinity,
   a.hits[0]?.k??Infinity,b.hits[0]?.k??Infinity)
 const ids=Object.keys(a.people)
 const prefix=Math.max(0,common+1)
 const same=(u,v)=>u===v||isDeepStrictEqual(u,v)
 const sameThru=(u,v,n)=>same(u.slice(0,n),v.slice(0,n))
 const pose=(r,id)=>r.people[id].poses
 const command=p=>[p.exit?.tick,p.exit?.choice,p.exit?.reason]
 const observations=p=>p.observations.filter(o=>o.tick*6<=common)
 const changed=k=>ids.some(id=>!same(k(a.people[id]),k(b.people[id])))
 const motion=ids.every(id=>sameThru(pose(a,id),pose(b,id),n))
 const decision=changed(command)
 return {motion,decision,preMotion:ids.every(id=>sameThru(pose(a,id),pose(b,id),prefix)),preDecision:changed(observations),preBall:sameThru(a.balls,b.balls,prefix)}
}
export function short(result) {
 const {r,m,events}=result
 const v=r.hits[0]
 const person=(id,p)=>p&&({status:p.status,tick:p.tick,credit:p.credit,long:p.long,miss:p.miss,
   brake:p.exitBrake,speed:p.maxSpeed,first:m.events.find(x=>x.who===id)?.failures,through:m.events.find(x=>x.who===id)?.through,
   anchor:m.events.find(x=>x.who===id)?.anchor,travel:m.events.find(x=>x.who===id)?.progress,post:p.postMm})
 return {A:person('A',m.A),B:person('B',m.B),clean:m.clean,invalid:m.invalid,stop:m.stop,seq:m.seq,
   first:v&&label(v),times:r.hits.map(h=>h.time),out:v?.outgoing.velocity,clear:m.clears,root:m.root,
   bearing:events.filter(e=>e.contacts.some(c=>c.bearing)).length,
   maxGap:Math.max(0,...r.hits.map(h=>Math.abs(h.gap))),maxWork:Math.max(0,...events.map(e=>Math.abs(e.residual??0)))}
}
export function pair(spec,actors,compare=true,env=turf) {
 const a=play(spec.start,actors,true), b=play(spec.start,actors,false,env)
 const old=short(a), next=short(b)
 const same=old.first&&old.first===next.first
 const check=compare?held(a.r,b.r):null
 return {old,next,check,dt:same?(next.times[0]-old.times[0])*1e6:null,angle:same?dir(next.out,old.out):null}
}
if(import.meta.main){
 const rows=[]
 const named=[['controls','reference','chosen'],['controls','wide','fixed'],['controls','near','fixed'],['broad',9867857,'chosen'],['broad',9867859,'chosen'],['broad',9867866,'chosen']]
 for(const [group,key,arm] of named)for(const side of ['Right','Left']){
   const start={...[...timings(group)].find(x=>x.key===key).start,side}
   rows.push({id:[key,side,arm],...pair({start},[lane(A,start,{},arm)])})
 }
 for(const {key,side,spec} of [...starts('broad'),...starts('validation')].filter(r=>[9868816,9868503].includes(r.key))){
   for(const arm of ['active','fixed','outward','solo','aloneB','stride']){
    rows.push({id:[key,side,arm],...pair(spec,conditions(spec)[arm])})
   }
 }
 for(const [i,j] of [[-4,-6],[0,-5],[-3,-5]])for(const side of ['Left','Right']){
   const spec=location(side,i,j)
   rows.push({id:[9868102,side,i,j],...pair(spec,lateArms(spec).stride)})
 }
 for(const row of rows){
  const {id,old:o,next:n,check}=row
  console.log(id.join('/'),o.seq||'-',o.clean?'clean':o.invalid?.reason??o.stop?.reason,'->',n.seq||'-',n.clean?'clean':n.stop?.reason, n.A?.status,n.A?.credit,n.A?.long,n.bearing,check.motion,check.decision)
 }
 save(process.argv[2],rows)
}
