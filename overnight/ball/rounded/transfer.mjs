// Both cylinders are tangent or separated at all times in this independent check.
// At a true tangent the whole top is continuously present. With daylight,
// compare the free fall after the instant of loss, including a real rim catch.
import {load,save,digest,DT,H,RADIUS as R,D,BR,at,vecAt,mag,dot,minus,scale,v,url,energy} from './probe.mjs'
import {play,saveRaw,oracle,one,mirror,ball,player,command,boot,rng} from './controls.mjs'
import {sample,flight,trialMeter} from './reference.mjs'
import assert from 'node:assert/strict'
const [,,label,from,to,...names]=process.argv
const api=await load(names)
const rows=[],details=[]
for(let seed=+from;seed<=+to;seed++)for(const sign of [-1,1])for(const reversed of [true,false])for(const space of [0,.001,.12]){
 const r=rng(seed),delta=.03+.025*r(),phase=.22+.47*r(),edge=phase*delta
 const q=ball(0,0,H),ps=[player(sign),player(-sign,1)],intents=ps.map(p=>command(p))
 const path=t=>[boot(sign*(-BR+edge-delta*t)),boot(sign*(BR+edge+space-delta*t))]
 const start=path(0),end=path(1)
 for(const t of [0,phase,1])assert(Math.abs(mag(minus(...path(t)))-2*BR-space)<1e-14)
 const free=at(q,(1-phase)*DT)
 const test=space?flight(q,start[1],end[1],phase,1,at,'cylinder',512):null
 if(reversed){ps.reverse();intents.reverse();start.reverse();end.reverse()}
 const row={seed,sign,reversed,space,phase,delta,ref:test?.first,free,measures:[]}
 for(const name of names){
  const m=trialMeter(24)
  const {out}=play(api.info[name],[q,ps,intents,{start,end,spent:new Set(),ankles:new Map()},0],0,m)
  const loss=H-out.ball.position.z
  const expected=test?.first
  const dt=m.loads[0]&&expected?(m.loads[0].u-expected)*DT:null
  const noReach=space===.12
  const held=Math.abs(loss)<1e-10&&Math.abs(out.ball.velocity.z)<1e-9&&Math.abs(out.ball.velocity.x)<1e-9
  const valid=space===0?held&&m.loads.length===0:noReach?mag(minus(out.ball.velocity,free.velocity))<1e-8&&!m.loads.length:
    m.loads.length===1&&m.loads[0].id==='p1'&&dt!==null&&Math.abs(dt)<1e-8&&m.loads[0].actual>0
  const entry={name,valid,held,loss,dt,loads:m.loads.length,u:m.loads[0]?.u,after:out.ball,firstGap:m.loads[0]?.gap}
  row.measures.push(entry)
  details.push({seed,sign,reversed,space,phase,delta,name,start,end,test,groups:m.groups,entry})
 }
 rows.push(row)
}
save(label+'-transfer.json',rows);saveRaw(label+'-transfer-raw',details)
for(const name of names)for(const space of [0,.001,.12]){
 const entries=rows.filter(r=>r.space===space).map(r=>r.measures.find(m=>m.name===name))
 console.log(name,space,entries.filter(e=>e.valid).length+'/'+entries.length,'held',entries.filter(e=>e.held).length,'max loss',Math.max(...entries.map(e=>e.loss)).toFixed(8),'raw',entries.reduce((s,e)=>s+e.loads,0))
}
