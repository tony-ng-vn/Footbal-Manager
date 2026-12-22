// Compare with the earlier 110-digit independent free collinear calculation.
// Only translate during a free flight. Contacts, guard, precision and recoil
// are the full candidate caller; there is no convergence shortcut here.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {partitioned,parts} from './split.mjs'
import {tap,lab,pressure,turn} from './cases.mjs'
import {ledge} from './ledger.mjs'
const {DT,m,M,sha,v,sub,scale,dot}=lab
const truth=JSON.parse(readFileSync(process.env.R+'/pinch-ideal.json'))
const env=process.env
const law={e:+(env.LAB_E??.31),halfPeriod:+(env.LAB_T??.009),give:+(env.LAB_G??.002)}
const main=!env.LAB_E&&!env.LAB_T&&!env.LAB_G
const funcs=new Map()
for(const n of main?parts:[1])funcs.set(n,await partitioned(n,{meter:true,ideal:true}))
const actual=await partitioned(1,{meter:true})
function compare(fn,speed,ratio,gapMM,sign=1,reverse=false,air=false,detail=false){
 const args=turn(pressure(speed,ratio,gapMM),sign,reverse)
 const q=ledge(fn,args,true,air),hits=[]
 const initial=-m*speed*ratio,cm=initial/(m+2*M),feet={A:speed,B:-speed}
 const energy=(vx)=>.5*m*vx*vx+.5*M*(feet.A**2+feet.B**2)
 const E0=energy(-speed*ratio)
 const impulse={A:0,B:0}
 let maxStep=0,firstLoss=null
 for(const [i,e] of q.events.entries()){
   const loads=e.loads.filter(p=>p.J>1e-12)
   for(const c of loads){
     const J=c.vector.x*sign
     impulse[c.who]+=J
     feet[c.who]-=J/M
   }
   const speedX=sign*e.after.velocity.x
   const expected=truth.trace[i]?.predicted_ms
   const momentum=m*speedX+M*(feet.A+feet.B)
   maxStep=Math.max(maxStep,Math.abs(momentum-initial))
   const h=loads[0],ret=-h.u1/h.u0
   if(firstLoss===null&&Math.abs(ret-law.e)>1e-7)firstLoss=i+1
   if(detail)hits.push({i:i+1,ms:e.t*1000,rigidMs:expected,deltaUs:1e3*(1e3*e.t-expected),kind:e.kind,actors:e.active,normalJ:loads.map(c=>c.J),before:-h.u0,after:h.u1,e:ret,v:speedX,feet:{...feet},momentum})
 }
 if(q.fault)return {fault:q.fault,n:q.events.length,hits}
 for(const t of q.forces)for(const h of t.loads)feet[h.who]-=h.J*(h.who==='A'?1:-1)/M
 const last=q.events.at(-1),vx=sign*q.result.ball.velocity.x
 const end=m*vx+M*(feet.A+feet.B)
 return {n:q.events.length,bootLoads:q.result.contacts.length,firstLoss,ms:last?.t*1e3,
  joint:last?.active.length>1,cm,vx,err:vx-cm,feet,impulse,deltaP:end-initial,maxStepP:maxStep,
  momentum:end,initial,E0,axialE:energy(vx),lostAxial:E0-energy(vx),...detail?{hits}:{}}
}
const label=env.LAB_E?'e'+law.e:env.LAB_T?'t'+law.halfPeriod:env.LAB_G?'g'+law.give:'default'
const result={law,rigid:truth.example,controls:truth.controls,critical:truth.critical_restitution}
result.example=compare(funcs.get(1),4,1.5,30,1,false,false,true)
result.actual=compare(actual,4,1.5,30,1,false,true,true)
const rows=[]
let worstV=0,maxP=0,mirror=0,count=0,faults=0,maxEnergy=-Infinity,finiteDifferent=0
for(const {speed,ratio,gapMM,ideal,collapse} of truth.grid){
 const input=[speed,ratio,gapMM],baseline=compare(funcs.get(1),...input)
 const trials=[]
 for(const [n,fn] of funcs){
  const a=n===1?baseline:compare(fn,...input)
  const b=main?compare(fn,...input,-1,true):a
  if(a.fault||b.fault){faults++;trials.push({n,fault:a.fault??b.fault});continue}
  if(main){
   mirror=Math.max(mirror,Math.abs(a.vx-b.vx),Math.abs(a.ms-b.ms)/1000)
   assert.equal(a.n,b.n)
  }
  if(collapse){worstV=Math.max(worstV,Math.abs(a.err));count++}
  if(!collapse&&a.n!==ideal.inside)finiteDifferent++
  maxP=Math.max(maxP,Math.abs(a.deltaP),a.maxStepP)
  maxEnergy=Math.max(maxEnergy,-a.lostAxial)
  trials.push({n,groups:a.n,ms:a.ms,vx:a.vx,dv:a.vx-baseline.vx,deltaP:a.deltaP})
 }
 rows.push({input,collapse,rigid:ideal,baseline,trials})
}
const limits=rows.filter(r=>r.collapse&&r.baseline.joint)
const times=limits.map(r=>r.baseline.ms-r.rigid.limit_ms)
result.panel={rigidE:.31,rows:rows.length,count,finishedJoint:limits.length,earliestDeltaMs:Math.min(...times),latestDeltaMs:Math.max(...times),worstV,maxP,mirror,faults,finiteDifferent,maxEnergy,rowsData:rows}
writeFileSync(env.O+'/ideal-'+label+'.json',JSON.stringify(result))
const {example:q,actual:a}=result
console.log(label,'loss',q.firstLoss,'n',q.n,'ms',q.ms,'ideal',q.vx,q.deltaP,'air',a.vx,'grid guards',faults,'collapsedV',worstV,'maxP',maxP,'mirror',mirror,'finished',limits.length,'finiteDiff',finiteDifferent)
