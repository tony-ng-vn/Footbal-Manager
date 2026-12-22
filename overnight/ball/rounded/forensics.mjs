import assert from 'node:assert/strict'
import {load,save,digest,v,url,DT,traceTo,mag,D,H,BR,minus,read,at,vecAt} from './probe.mjs'
import {sample,flight,trialMeter} from './reference.mjs'
const [, ,label,...models]=process.argv
const api=await load(models)
const {runner,request}=await import(url('research/contact/drills.ts'))
const geom=JSON.parse(read('../../receipts/geometry.json')),old=JSON.parse(read('../support/overlap-squeeze-raw.json'))
assert.equal(digest(read('../support/overlap-check.json')),geom.source)
const all=[]
for(const model of models)for(const endpoint of geom.failed_endpoints){
  const info=api.info[model]
  const c=endpoint.input,{k,s,offset,pace,down,z}=c
  const feet=[1,-1],ps=feet.map((dir,i)=>runner(-dir*(.4+D+.002),0,dir<0?Math.PI:0,0,i))
  const command=ps.map(p=>request(p,p.facing,0))
  const ankles=new Map(),spent=new Set(),m=trialMeter(128)
  const path=t=>feet.map(dir=>({x:dir*(-D-.002+pace*(t<=.1?t:.1-1.5*(t-.1))),y:0,swing:0,plant:1,phase:0}))
  let start=path(0),ball={position:v(0,offset,z),velocity:v(0,0,down),spin:v(0,0,s*3)}
  const first=structuredClone(ball),unobstructed=[]
  let qFree=first
  for(let step=0;step<42;step++){
    const end=path((step+1)*DT)
    if(step<15)for(let i=0;i<2;i++){
      const a=path(step*DT)[i],b=end[i]
      const f=flight(qFree,a,b,0,1,at,'cylinder',128)
      unobstructed.push({step,i,...f})
    }
    qFree=at(qFree,DT)
    info.recover(ankles,end,ball,start)
    const args=[ball,ps,command,{start,end,spent,ankles},0]
    const tr=m.observe(step,args)
    traceTo(tr)
    const result=info.solve(...args);tr.finish(result);traceTo()
    ball=result.ball
    info.yieldToBall(ankles,end,ball)
    tr.retained(ball,end,ankles)
    start=end
  }
  const archive=old.find(r=>r.model===(model==='flat'?'chosen':model)&&r.c.k===k)
  if(archive){
    assert.equal(m.groups.length,archive.groups.length)
    for(const [i,g] of m.groups.entries()){
      const o=archive.groups[i]
      assert.equal(o.time,g.time);assert.deepEqual(o.position,g.q.position);assert.deepEqual(o.incoming,g.q.velocity);assert.deepEqual(o.outgoing,g.out.velocity)
      assert.deepEqual(o.loads.map(l=>[l.id,l.J]),g.loads.map(l=>[l.id,l.J]))
    }
    assert.deepEqual(archive.steps.map(t=>t.ball),m.steps.map(t=>t.q))
  }
  const atEnd=m.steps[8].gaps.sort((a,b)=>a.d-b.d)[0]
  if(model==='flat'){
    assert(Math.abs(atEnd.d-endpoint.d)<1e-14);assert.equal(atEnd.z,endpoint.z)
    assert(Math.abs(endpoint.oracle-atEnd.gap)<1e-13)
  }
  const raw=m.summary()
  const onset=unobstructed.find(r=>r.first!=null)
  const firstTouch=onset?(onset.step+onset.first)*DT:null
  const times=m.groups.map(g=>[g.time*1000,Math.min(...g.loads.map(h=>h.gap))*1000])
  const row={model,c,firstTouch,atEnd,raw,times,steps:m.steps,groups:m.groups,segments:m.segments,unobstructed}
  all.push(row)
  console.log(model,k,'first free ms',firstTouch*1000,'at75',atEnd.gap*1000,'raw',raw.raw,'early',raw.early,'minimum sweep',raw.minSweepGap*1000,'retained',raw.minRetained*1000,'loads t/gap mm',JSON.stringify(times.map(xs=>xs.map(x=>+x.toFixed(5)))))
}
save(label+'-paths.json',all)
