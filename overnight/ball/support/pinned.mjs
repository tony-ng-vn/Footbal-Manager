import {load,save,digest,v,url,DT,traceTo,mag,D,H,BR,minus} from './probe.mjs'
import {meter} from './metrics.mjs'
import {separationObserver} from './release.mjs'
const [, ,label,seed,...models]=process.argv
const api=await load(models)
const {rng}=await import(url('src/random.ts'))
const {runner,request}=await import(url('research/contact/drills.ts'))
const cases=[]
for(let k=+seed;k<+seed+4;k++){
  const r=rng(k+190000)
  for(const s of [1,-1])for(const z of [0,.06,.12,.124]){
    const offset=s*(.0004+.002*r()),pace=.4+1.2*r(),down=z===0?0:z===.124?-1.2:-.05
    for(const type of ['solo','pinned','recede'])cases.push({k,s,z,offset,pace,down,type})
  }
}
const rows=[],raw=[]
for(const model of models){
  const info=api.info[model]
  for(const c of cases.filter(c=>c.k===+seed&&c.s===-1&&c.type==='pinned'&&c.z===.124)){
    const {k,s,z,offset,pace,down,type}=c
    const feet=type==='solo'?[1]:[1,-1]
    const ps=feet.map((dir,i)=>runner(-dir*(.4+D+.002),0,dir<0?Math.PI:0,0,i))
    const command=ps.map(p=>request(p,p.facing,0))
    const ankles=new Map(),spent=new Set(),m=meter(24),paths=separationObserver(m.observe,24)
    const path=t=>feet.map(dir=>({x:dir*(-D-.002+pace*(t<=.1?t:.1-1.5*(t-.1)))*(type==='recede'&&dir<0?-1:1),y:0,swing:0,plant:1,phase:0}))
    // In the receding control the opposite foot starts across the ball and moves away.
    const actual=t=>path(t).map((b,i)=>type==='recede'&&i===1?{...b,x:D+.002+pace*t}:b)
    let start=actual(0),ball={position:v(0,offset,z),velocity:v(0,0,down),spin:v(0,0,s*3)}
    for(let step=0;step<42;step++){
      const end=actual((step+1)*DT)
      info.recover(ankles,end,ball,start)
      const args=[ball,ps,command,{start,end,spent,ankles},0]
      const tr=paths.observe(step,args)
      traceTo(tr)
      const result=info.solve(...args);tr.finish(result);traceTo()
      ball=result.ball
      info.yieldToBall(ankles,end,ball,undefined,result.contacts)
      tr.retained(ball,end,ankles)
      start=end
    }
    const summary=m.summary(),episodes=paths.summary(summary.peak)
    rows.push({model,c,...summary,episodes,hash:digest(m.groups),endHash:digest(m.steps),
      worst:Math.max(0,...m.steps.flatMap(s=>s.near.map(([,d])=>-d))),lastPress:m.steps.filter(s=>s.pressed).at(-1)?.t??0,
      after:m.hits.filter(h=>h.time>.1000001).length})
    raw.push({model,c,groups:m.groups,steps:m.steps,records:paths.records,jumps:paths.jumps})
  }
  for(const z of [0,.06,.12,.124]){
    const a=rows.filter(r=>r.model===model&&r.c.z===z)
    const sum=fn=>a.reduce((s,r)=>s+fn(r),0)
    const max=fn=>Math.max(...a.map(fn))
    console.log(model,z,'raw',sum(r=>r.impulses),'episodes',sum(r=>r.episodes.all.distinct),'max load count',max(r=>r.peak.peak),'overlap',max(r=>r.worst).toFixed(6),'after',sum(r=>r.after),'last',max(r=>r.lastPress).toFixed(4),'W',sum(r=>r.W).toFixed(4),'dK',sum(r=>r.dK).toFixed(5),'residual',sum(r=>r.excess))
  }
}
save(label+'-squeeze.json',rows)
save(label+'-squeeze-raw.json',raw)
