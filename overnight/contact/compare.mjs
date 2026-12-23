import {from,physics,dir,dist,hash} from './lib.mjs'
import {screen,held} from './live.mjs'
import assert from 'node:assert/strict'
import {isDeepStrictEqual as same} from 'node:util'
const {duel,lane,interval:standard}=await from('encounter/duel')
const {A,B}=await from('encounter/design')
const {conditions,certify}=await from('encounter/study')
const {solver}=await from('contact/step')
const {describe}=await from('encounter/metrics')
const {turf,substeps}=await from('feet/feet')
const {RADIUS}=await physics('types')
export function play(start,actors,original=false,parts=1,env=turf) {
 const {interval,events}=solver(env,parts)
 const physical=original?standard:interval
 // The original timing controls supply a lateral change just before the
 // indicated observation. It has an explicit external source in those inputs.
 function step(k,...rest){
  const x=physical(k,...rest)
  if(!x.stop&&k+1===start.changeAt*substeps) {
    const b=x.ball=structuredClone(x.ball)
    const dv=start.side==='Right'?3.6:-3.6
    b.velocity.y+=dv
    b.spin.x-=dv/RADIUS
  }
  return x
 }
 const r=duel(start,actors,screen,start.changeAt?step:physical)
 const m=original?certify(r,screen):describe(r,true)
 if(r.stop&&!original){
   assert.ok(!m.clean && !m.A?.credit && !m.B?.credit)
   assert.ok(r.hits.every(h=>h.time<=r.stop.time+1e-14))
   assert.ok(Object.values(r.people).every(p=>p.observations.every(o=>o.time<r.stop.time+1e-14)))
 }
 return {r,m,events}
}
export function summary(m,events=[]) {
 const actor=p=>p&&({status:p.status,tick:p.tick,why:p.reason,go:p.go,launch:!!p.launch,miss:p.miss,credit:p.credit,long:p.long,
   unsupported:p.unsupported,unknown:p.unknownSupport,brake:p.exitBrake,speed:p.maxSpeed,post:p.postMm,min:p.minMm,
   later:p.laterAction,seen:p.firstDelivery})
 const hits=m.events.map(h=>({who:h.who,side:h.side,part:h.part,k:h.k,time:h.time,frac:h.fraction,gap:h.gapMm,
    exit:h.exit,foot:h.foot,anchor:h.anchor,material:h.through,sustain:h.sustained,active:h.active,
    travel:h.progress,reason:h.failures,credit:h.credit,forward:!h.failures.includes('weak or wide')}))
 const shoes=events.flatMap(e=>e.contacts.filter(c=>c.name!=='pitch').map(c=>({e,c})))
 const valid=shoes.filter(({e})=>e.outgoing)
 const max=f=>Math.max(0,...valid.map(({c,e})=>Math.abs(f(c,e))))
 const firstFault=events.find(e=>e.fault)
 return {clean:m.clean,invalid:m.invalid,stop:m.stop,first:m.first,hits,seq:m.seq,root:m.root,clears:m.clears,
    A:actor(m.A),B:actor(m.B), repeated:m.repeated,
    ...(events.length?{ledger:{shoes:valid.length,pitch:events.filter(e=>e.contacts[0]?.name==='pitch').length,
      press:valid.filter(({c})=>c.pressure>1e-9).length,extra:max(c=>c.extra),required:max(c=>c.required),
      maxMotor:max(c=>c.reset+c.extra),minMotor:Math.min(0,...valid.map(({c})=>c.reset+c.extra)),
      residual:Math.max(0,...events.map(e=>Math.abs(e.residual??0))),
      maxGap:Math.max(0,...hits.map(h=>Math.abs(h.gap)/1e3)),minRate:Math.min(0,...valid.map(({c})=>c.prescribed)),
      energy:Math.max(0,...events.map(e=>e.work??0)),fault:firstFault,
      at:events.map(e=>[e.k,e.fraction,e.contacts.map(c=>c.name),e.fault??null])}}:{})}
}
export const key=h=>h?[h.who,h.side,h.part].join('/'):null
export function diff(o,n){
 const a=o.hits[0],b=n.hits[0],matched=!!a&&key(a)===key(b)
 const deltas=[]
 for(let i=0;i<Math.min(o.hits.length,n.hits.length);i++){
   const x=o.hits[i],y=n.hits[i]
   if(key(x)!==key(y))break
   deltas.push({us:1e6*(y.time-x.time),deg:dir(x.exit,y.exit),speed:dist(x.exit,y.exit),
     forwardChange:x.forward!==y.forward,loss:x.forward&&!y.forward})
 }
 return {matched,switch:key(a)!==key(b),changed:o.hits.map(key).join('|')!==n.hits.map(key).join('|'),
   deltas,decision:['A','B'].some(k=>o[k]?.tick!==n[k]?.tick||o[k]?.status!==n[k]?.status||o[k]?.why!==n[k]?.why)}
}
export function comparison(o,a,baseline){
 const old=summary(o.m),now=summary(a.m,a.events)
 if(baseline){
   const archived=summary(baseline)
   assert.deepEqual(JSON.parse(JSON.stringify(old)),JSON.parse(JSON.stringify(archived)))
 }
 const check=held(o.r,a.r)
 return {old,now,d:diff(old,now),check}
}
export function lanes(group,spec){
 const {a,b}=spec
 if(group==='return')return {
    active:[a,b], aloneB:[b], stride:[a,{ ...b,arm:'stride' }], fixedB:[a,{ ...b,arm:'fixed' }],
    clear:[a,{ ...b,openAt:0 }], earlier:[a,{ ...b,openAt:11 }], later:[a,{ ...b,openAt:13 }],
    lag:[a,{ ...b,delay:1 }], blind:[a,{ ...b,hideFrom:0 }], solo:[a],
 }
 if(group==='open')return {active:[a,b],aloneB:[b],stride:[a,{...b,arm:'stride'}],blind:[a,{...b,hideFrom:0}],solo:[a]}
 if(group==='solo')return Object.fromEntries(['stride','fixed','chosen'].map(arm=>[arm,[lane(A,spec.start,{},arm)]]))
 return conditions(spec)
}
export function identity(a,b){
 const p=(r,id)=>r.people[id]
 const equalMotion=(a,b,id)=>{
  const x=p(a,id),y=p(b,id)
  const t=Math.min(x.poses.length,y.poses.length)
  return same(x.poses.slice(0,t),y.poses.slice(0,t))
 }
 const one=(r,s)=>r.hits.length===s.hits.length&&r.hits.every((h,i)=>same(h,s.hits[i]))
 return {ball:same(a.balls,b.balls),poses:Object.keys(a.people).every(id=>equalMotion(a,b,id)),
    hits:one(a,b),decisions:Object.keys(a.people).every(id=>same(p(a,id).decisions,p(b,id).decisions)),
    stop:same(a.stop,b.stop)}
}
export function eligibility(map){
 const {active,aloneB:alone,solo,stride,fixed,fixedSolo}=map
 if(!active)return {}
 const entry=(p,unopposed)=>{
   const same=(x,y)=>x.launch===y.launch&&(!x.launch||x.tick===y.tick)
   const opportunity=!!(alone.clean&&alone.first==='B'&&same(p.B,alone.B))
   const both=!!(opportunity&&same(p.A,unopposed.A)&&unopposed.clean&&unopposed.first==='A')
   const clear=!!(opportunity&&p.clears&&p.first==='A'&&p.A.credit)
   return {opportunity,both,clear,long:clear&&p.A.long}
 }
 if(fixed&&fixedSolo)return {active:entry(active,solo),fixed:entry(fixed,fixedSolo)}
 if(!map.blind)return {}
 const fresh=!!(active.B.later&& !alone.B.go&&stride.clean&&alone.clean)
 const distinct=active.seq!==stride.seq||active.hits[1]?.time!==stride.hits[1]?.time
 if(map.lag){
   const responds=!!(fresh&&active.B.go&&distinct)
   const both=responds&&active.A.credit&&active.B.credit
   return {responds,both,long:both&&active.A.long&&active.B.long}
 }
 const causal=!!(fresh&&active.B.seen!=null&&active.B.seen<active.hits[0]?.time&&!map.blind.B.go&&active.hits[1]?.time!==stride.hits[1]?.time)
 return {causal,credit:causal&&active.B.credit,long:causal&&active.B.long}
}
