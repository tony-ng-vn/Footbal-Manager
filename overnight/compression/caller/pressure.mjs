import assert from 'node:assert/strict'
import {v,ball,sha,DT} from '../lab.mjs'
import {D,variant,hashes,plain,tapped,trace} from './trace.mjs'
import {setup,f} from './controls.mjs'
const rows=[],detail={}
for(const style of ['two','third'])for(const ratio of [1.5,2,2.5])for(const speed of [2,4,6,8])for(const gapMM of [12,22,30,45,60]){
  const b=ball(v(-ratio*speed))
  b.position.z=.005
  const feet=[f(-D,0,0,speed),f(D+gapMM/1000,0,0,-speed,0,Math.PI,'B')]
  if(style==='third')feet.push(f(0,-D-5*DT*.8,0,0,5,Math.PI/2,'C'))
  const args=setup(b,feet,1,false)
  let solution,fault,readback,readFault
  try {solution=plain(...structuredClone(args))}catch(e){fault=e.message}
  const t=trace(0,{subdivisions:8})
  try {readback=t.trace.run(0,tapped,...structuredClone(args))}catch(e){readFault=e.message}
  assert.equal(fault,readFault)
  if(fault)assert.equal(fault,'Boot contact did not converge within the physics step')
  else assert.deepEqual(readback,solution)
  const s=t.summary(),h=s.support
  const row={style,speed,gapMM,ratio,entry:sha(args),fault,groups:s.groups,raw:s.all.raw,returns:h.sameStepAfterGap,
    open:h.open,noRoot:h.noPhysicalRoot,dupes:h.duplicates,hash:solution&&sha(solution),end:t.groups.at(-1).u,
    gapMax:h.maxChordGap,depthMax:h.maxDepthAtEntry,err:Math.max(0,...Object.values(s.errors))}
  rows.push(row)
  if(!detail[style]||(!detail[style].fault&&fault)||(!detail[style].fault&&s.groups>detail[style].groups)){
    detail[style]={...row,args,trace:t.groups.map(g=>({u:g.u,b:g.b.velocity,h:g.loads.map(h=>({
      id:h.id,J:h.J,jn:h.Jn,gap:h.gap,trigger:h.trigger,u0:h.u0,u1:h.u1,event:h.event}))}))}
  }
}
const n=f=>rows.filter(f).length
const result={variant,hashes,attempts:rows.length,finite:n(r=>!r.fault),guard:n(r=>!!r.fault),max:Math.max(...rows.map(x=>x.groups)),
  by:['two','third'].map(style=>[style,n(r=>r.style===style&&r.fault)]),
  noRoot:n(r=>r.noRoot),open:n(r=>r.open),dupes:n(r=>r.dupes),errors:n(r=>r.err>1e-5)}
console.log(JSON.stringify({...result,rows,detail},(k,x)=>x instanceof Set?[...x]:x))
console.error(JSON.stringify(result))
if(result.guard)process.exitCode=1
