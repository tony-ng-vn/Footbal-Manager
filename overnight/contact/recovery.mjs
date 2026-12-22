import './pressure.mjs'
import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'
const {O}=process.env
registerHooks({
 load(url,c,next){
   const r=next(url,c)
   if(!url.endsWith('phase1/contact/impulse.mjs'))return r
   let s=r.source.toString()
   s=s.replace("const budget = restoring ?",`const stored=-(c.bearing?.normalWork??0)-(c.bearingInduced?.normalWork??0)
    const budget = phase==='recovery' ? Math.max(0,stored*c.restitution**2) : restoring ?`)
   s=s.replace('  let motorWork = 0',`  if(driven.some(c=>c.bearing||c.bearingInduced)){
    const loaded=driven.filter(c=>dot(add(b.velocity,c.free,-1),c.normal)<=tol)
    const result=solvePhase(b,loaded,'recovery')
    if(typeof result==='string')return {fault:'pressure '+result,contacts,driven,iterations,outgoing:null}
    iterations.push(result)
  }
  let motorWork = 0`).replace('const applied=[bearing,bearingInduced]',`c.recovery=driven[i].recovery
    const applied=[bearing,bearingInduced,c.recovery]`).replace('Math.max(0,extra)','applied.reduce((a,p)=>a+Math.max(0,dot(p.impulse,c.velocity)),0)')
   if(!s.includes('const loaded=')||!s.includes('c.recovery=')||!s.includes('const stored='))throw Error('unapplied recovery')
   return {...r,source:s}
 }
})
