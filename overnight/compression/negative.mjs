import {trace,traceData,natural,watched,isolated,D,travel} from './trace.mjs'
import {version,sha,read,DT,impact,material,length,v,add,sub,dot} from './lab.mjs'
import assert from 'node:assert/strict'
const cut=1158,target=1176
const tape=new Map(traceData('height-free-r9-83167').groups.filter(g=>g.step<cut).map(g=>[g.step,g]))
const meter=trace(cut,{tape,inspect:[target],subdivisions:128})
const run=meter.trace.run
let inputs
meter.trace.run=(k,solve,...args)=>{
  if(k===target)inputs=structuredClone(args.slice(0,8))
  return run(k,solve,...args)
}
const samples=[...watched.match(natural.reference(83167),{seconds:10.25})]
const expected=JSON.parse(read('h-rw.json'))
assert.equal(sha(samples),expected.sampleHash)
assert.equal(sha(inputs),meter.summary().starts[target])
assert.deepEqual(meter.summary().all,expected.summary.all)
const first=isolated(inputs,target)
const g=first.groups.at(-1)
assert.equal(g.loads.length,2)
const a=g.loads.find(h=>h.gap>1e-6&&h.u0>0),b=g.loads.find(h=>h!==a)
assert(a&&!a.strike&&a.id==='home-10'&&b.id==='away-8')
const q=structuredClone(g.incident),{mu,e}=material(b.strike)
assert(impact(q,b.foot,b.normal,e,mu))
for(const d of [q.velocity,q.spin])for(const k of ['x','y','z'])d[k]=Math.fround(d[k])
const p=add(g.incident.position,a.normal,-(a.gap+D))
const remaining=(1-g.u)*DT
let min=Infinity,last
for(let i=0;i<=1024;i++) {
  const t=remaining*i/1024,u=travel(q,t).position,ctr=add(p,a.foot,t)
  last=Math.hypot(u.x-ctr.x,u.y-ctr.y)-D
  min=Math.min(min,last)
}
const relativeSpeed=Math.hypot(q.velocity.x-a.foot.x,q.velocity.y-a.foot.y)
const report={version,history:'r9',seed:83167,step:target,cut,hash:sha(inputs),sampleHash:sha(samples),inputs,
  stepHash:first.hash,loads:g.loads,incident:g.incident,solo:q,remaining,relativeSpeed,
  radialApproach:dot(sub(a.foot,q.velocity),a.normal),minGap:min,endGap:last,subintervals:1024}
assert(min>0&&a.Jn>0)
console.error('entry',report.hash,'gap',a.gap,'load',a.Jn,'pre-sep',a.u0,'post-single closing',report.radialApproach,'remaining',remaining,'min',min,'final',last)
console.log(JSON.stringify(report,(_,x)=>x instanceof Map||x instanceof Set?[...x]:x,2))
