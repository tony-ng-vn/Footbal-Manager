// Secondary, non-tuning diagnoses, after freeze. No rounded module is imported.
import {rows} from './pairs.mjs'
import {lab,tap,orig} from './cases.mjs'
import {partitioned,parts,funcs,attempt,sweep} from './split.mjs'
import {ledge} from './ledger.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const O=process.env.O,{sha,DT,url}=lab
const {yieldToBall}=await import(url('src/small-match/ankle.ts'))
const r=p=>JSON.parse(readFileSync(p))
const raw=r(process.env.P+'/ball/rounded/witnesses.json')
const by=rows('external')
const show=[]
for(const entry of by) {
 const {name,args}=entry,[b,players,,feet]=args,step=raw.find(d=>d.key+'-'+d.step===name)
 const id=i=>players[i].id
 const input=sha(args)
 const q=ledge(await partitioned(1,{meter:true}),args,true)
 const privateEnd=q.steps.at(-1)
 const copy=structuredClone(args)
 const out=tap.plain(...copy)
 assert.equal(sha(out),sha(q.result))
 yieldToBall(copy[3].ankles,copy[3].end,out.ball,args[6])
 const retained=copy[3].end.map((p,i)=>[id(i),Math.hypot(out.ball.position.x-p.x,out.ball.position.y-p.y)-tap.D]).filter(a=>a[1]<.025)
 const contact=q.events.map(t=>({time:t.t,fraction:t.t/DT,order:t.active,stage:t.kind,loads:t.loads.map(l=>({id:l.who,gap:l.gap,Jn:l.J,u0:l.u0,u1:l.u1,without:l.without,translated:t.recoil.find(p=>p.id===l.who)?.rate})),near:t.gaps.filter(a=>a[1]<.01)}))
 const index=players.findIndex(p=>p.id==='home-8')
 const offsets=[...feet.ankles].map(([i,p])=>[id(i),p.x,p.y,Math.hypot(p.x,p.y)])
 const earlier=step.shots.filter(s=>['stock','unified'].includes(s.name)).map(s=>({name:s.name,open:s.open,retained:s.minRetained}))
 const log={name,input,offsets,earlier,contact,retained,privateEnd:privateEnd.gaps.filter(p=>p[1]<.025),checks:q.notes}
 if(name.endsWith('-47')) {
   const a=feet.ankles.get(index),radius=Math.hypot(a.x,a.y),variants=[]
   for(const extra of [0,.0001,.0005,.001,.0014,.0015,.0016,.0017,.002,.005,.01,.1,radius]){
    const p=structuredClone(args)
    if(extra)p[3].ankles.set(index,{x:a.x*(1-extra/radius),y:a.y*(1-extra/radius)})
    const m=ledge(await partitioned(1,{meter:true}),p,true)
    const first=m.events[0].loads.find(l=>l.who==='home-8')
    const tr=m.events[0].recoil.find(x=>x.id==='home-8')
    const d=sweep([{name,args:p}],false)
    const s={extra,pre:sha([p[0],p[1],p[2],p[3].start,p[3].end]),firstVelocity:first.u1,translated:tr.rate,firstJ:first.J,firstT:m.events[0].t,summary:d.names[0],faults:d.bad.filter(e=>e.fault).map(q=>q.n)}
    variants.push(s)
   }
   assert.equal(new Set(variants.map(x=>x.pre)).size,1)
   log.capacity=variants
   console.error('same-input reserve probe',variants.map(x=>[x.extra,x.translated.toPrecision(3),x.summary[1].join('/'),x.summary[4]]))
 }
 console.error(name,'retain',retained,'contacts',contact.map(q=>q.order.join('+')+'@'+(q.time*1e6).toFixed(3)).join(' '))
 show.push(log)
}
writeFileSync(O+'/witnesses.json',JSON.stringify(show,null,2))
