// Non-tuning secondary check. Remove distant actors and then the obliquity,
// spin, and initial overlap. Vary only available physical ankle displacement.
import {rows} from './pairs.mjs'
import {tap,lab,control,turn} from './cases.mjs'
import {partitioned,funcs,attempt,sweep,parts} from './split.mjs'
import {ledge} from './ledger.mjs'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const {ball,v,DT,m,M,sha,dot,scale,sub,add,length}=lab,{D}=tap
const original=rows('external').find(r=>r.name.endsWith('false-47')).args
const [b,p,c,f,last,rs,field,home]=structuredClone(original)
const ids=p.map((x,i)=>i).filter(i=>['away-4','home-8'].includes(p[i].id))
assert.equal(ids.length,2)
const select=ar=>ids.map(i=>ar[i])
const subFeet={start:select(f.start),end:select(f.end),spent:new Set([...f.spent].map(i=>ids.indexOf(i)).filter(i=>i>=0)),
 ankles:new Map([...f.ankles].filter(([i])=>ids.includes(i)).map(([i,a])=>[ids.indexOf(i),a]))}
const reduced=[b,select(p),select(c),subFeet,last,rs,field,home]
const axial=(offset,speed=.2,high=.005)=>{
 const q=ball();q.position.z=high
 const a=control.setup(q,[control.f(-D,0,0,speed),control.f(D,0,0,0,0,Math.PI,'B')],1,false)
 a[3].ankles=new Map([[0,{x:-offset,y:0}]])
 return a
}
const simple=[{name:'asRecorded',args:original},{name:'nearOnly',args:reduced}]
for(const offset of [.29,.2899,.289,.288,.0]){
 simple.push({name:'axial-'+offset,args:axial(offset)})
}
const measured=[]
for(const {name,args} of simple){
 const trials=[]
 for(const n of parts){
  const q=ledge(await partitioned(n,{meter:true}),args,true,n===1)
  const event=q.events[0],start=args[3],ps=args[1]
  const moments=event.loads.map(row=>{
    const i=row.index,u=event.t/DT
    const after=event.recoil.find(c=>c.id===row.who)
    const old=start.ankles.get(i)??v(),h=DT*(1-u)
    const wish=v(old.x-h*row.vector.x/M,old.y-h*row.vector.y/M)
    const ratio=Math.min(1,.29/Math.hypot(wish.x,wish.y))
    const delivered=v((wish.x*ratio-old.x)/h,(wish.y*ratio-old.y)/h)
    const external=add(row.vector,delivered,M)
    const actual=add(row.foot,delivered)
    const normalResidual=dot(external,row.normal)
    const lostV=dot(sub(actual,row.after),row.normal)
    const loss=.5*M*(dot(actual,actual)-dot(row.after,row.after))
    return {id:ps[i].id,gap:row.gap,u0:row.u0,desired:row.u1,actual:after.rate,J:row.vector,
     initialRadius:Math.hypot(old.x,old.y),desiredRadius:length(wish),ratio,external,normalResidual,lostV,loss}
  })
  const triggeredWithoutOpening=q.events.filter(e=>e.t>0&&e.loads.some(h=>h.trigger&&h.gap< -1e-7))
  const raw=attempt(funcs.get(n),args)
  if(name==='nearOnly')assert.equal(raw.hash,measured[0].trials.find(t=>t.n===n).hash)
  trials.push({n,hash:raw.hash,firstT:event.t,moments,instantDK:event.dK,realizedHorizontalDK:event.dK+moments.reduce((s,t)=>s+t.loss,0),
   repeatsWithoutOpening:triggeredWithoutOpening.length,fault:q.fault,groups:q.events.length,steps:q.events.map(e=>[e.t,e.active,e.loads.map(h=>[h.who,h.J,h.gap,h.u0,h.u1])]),end:raw.b})
 }
 const paired=sweep([{name,args}],true)
 const record={name,hash:sha(args),failures:paired.bad.length,mirrorChanges:paired.symmetries.length,trials}
 measured.push(record)
 console.log(name,trials.map(t=>t.fault?'X':t.groups).join('/'),'v1',trials[0].end?.velocity.x,'v2',trials[1].end?.velocity.x,'recoil',trials[0].moments.map(t=>[t.id,t.desired,t.actual]),'max dV',paired.names[0][4])
}
writeFileSync(process.env.O+'/minimal.json',JSON.stringify(measured))
