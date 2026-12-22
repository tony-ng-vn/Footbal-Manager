import assert from 'node:assert/strict'
import {v,ball,sha,DT} from '../lab.mjs'
import {D,variant,hashes,plain,tapped,trace} from './trace.mjs'
import {setup,f} from './controls.mjs'
const rows=[],detail={}
for(const style of ['centred','moving'])for(const angle of [0,.03,.08,.14])for(const speed of [2,4,6,8])for(const gapMM of [2,6,12,22]){
  const b=ball(v(style==='moving'?-1.5*speed:0))
  b.position.z=.005
  const axial=D+gapMM/1000,c=Math.cos(angle),sn=Math.sin(angle)
  const feet=[f(-D,0,0,speed),f(axial*c,axial*sn,0,-speed*c,-speed*sn,Math.PI+angle,'B')]
  const args=setup(b,feet,1,false)
  let solution,fault,readback,readFault
  try {solution=plain(...structuredClone(args))}catch(e){fault=e.message}
  const t=trace(0,{subdivisions:8})
  try {readback=t.trace.run(0,tapped,...structuredClone(args))}catch(e){readFault=e.message}
  assert.equal(fault,readFault)
  if(fault)assert.equal(fault,'Boot contact did not converge within the physics step')
  else assert.deepEqual(readback,solution)
  const s=t.summary(),h=s.support
  const row={style,speed,gapMM,angle,entry:sha(args),fault,groups:s.groups,raw:s.all.raw,returns:h.sameStepAfterGap,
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
  by:['centred','moving'].map(style=>[style,n(r=>r.style===style&&r.fault)]),
  noRoot:n(r=>r.noRoot),open:n(r=>r.open),dupes:n(r=>r.dupes),errors:n(r=>r.err>1e-5)}
console.log(JSON.stringify({...result,rows,detail},(k,x)=>x instanceof Set?[...x]:x))
console.error(JSON.stringify(result))
if(result.guard)process.exitCode=1
