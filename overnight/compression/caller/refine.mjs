// Instrument the observer only, never the sweep. Locate the entry of each missed bracket.
import {registerHooks} from 'node:module'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {crossing} from './crossing.mjs'
const probes=[]
function inspect(z,i,travel,D,DT) {
  const x=crossing(z,i,travel,D,DT)
  if(!x.unreached)return x
  const {q,lo,hi,start,end}=z,a=start[i],b=end[i]
  function gap(t){
    const p=travel(q,(t-lo)*DT).position
    return Math.hypot(p.x-a.x-t*(b.x-a.x),p.y-a.y-t*(b.y-a.y))-D
  }
  const n=65536,step=(1-lo)/n
  let low=lo,value=gap(lo),first=null,touched=0
  for(let j=1;j<=n;j++) {
    const t=lo+j*step,g=gap(t)
    if(g<=0){first??=t;touched++}
    if(g<value){low=t;value=g}
  }
  // Check the local minimum on the fine interval independently.
  let l=Math.max(lo,low-step),h=Math.min(1,low+step)
  for(let j=0;j<50;j++){
    const p=(2*l+h)/3,r=(l+2*h)/3
    if(gap(p)<gap(r))h=r;else l=p
  }
  const tMin=(l+h)/2,min=Math.min(value,gap(tMin))
  let dt
  if(min<=0) {
    let l=lo,h=first??tMin
    for(let j=0;j<50;j++){
      const t=(l+h)/2
      if(gap(t)<=0)h=t;else l=t
    }
    dt=(hi-h)*DT
  }
  const p={x,lo,hi,tMin,min,n,step:step*DT,touched,dt,unreached:min>0,q,a,b,i,D,DT}
  probes.push(p)
  console.error(JSON.stringify({...p,q:undefined,a:undefined,b:undefined}))
  return x
}
globalThis.refiner=inspect
registerHooks({load(id,ctx,next){
 if(id===new URL('./crossing.mjs?fine',import.meta.url).href)return {shortCircuit:true,format:'module',source:'export const crossing=globalThis.refiner'}
 if(id===new URL('./trace.mjs',import.meta.url).href){
   const s=next(id,ctx)
   return {...s,source:s.source.toString().replace("'./crossing.mjs'","'./crossing.mjs?fine'")}
 }
 return next(id,ctx)
}})
await import('./limit.mjs')
assert.equal(probes.length,2)
writeFileSync(new URL('./refine.json',import.meta.url),JSON.stringify(probes,null,2)+'\n')
