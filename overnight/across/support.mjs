import {source,load} from './record.mjs'
import assert from 'node:assert/strict'
import {bound} from '../receipts/sole-bound.mjs'
const {bootSurface}=await source('body')
const {index}=await load('research/phase1/feet/feet.mjs')
const surfaces=['Left','Right'].map(bootSurface)
export function scan(trial,h,trackFloor=false){
 const {input,frames}=trial
 const i=1-index(h.side),support=i?'Right':'Left',surface=surfaces[i]
 const id=k=>frames[k]?.boots[i].plant
 const anchor=id(h.k)
 if (!anchor||anchor!==id(h.k+1)) return null
 let lo=h.k,hi=h.k+1
 while(id(lo-1)===anchor)lo--
 while(id(hi+1)===anchor)hi++
 const step=[]
 let prior=surface.points(frames[lo],input.side)
 const low=points=>1000*Math.min(...points.map(p=>p.y))
 const floor=trackFloor?[low(prior)]:[]
 for(let k=lo;k<hi;k++){
  const next=surface.points(frames[k+1],input.side)
  const boot=bound(prior,next,surface.edges,Infinity)
  const band=bound(prior,next,surface.edges,.003)
  if(trackFloor)floor.push(low(next))
  assert.ok(boot.count && (!band.count || boot.bound<=band.bound+1e-10))
  step.push({k,mm:band.count?1000*band.bound:null,shoeMm:1000*boot.bound,candidates:band.count,axis:band.axis})
  prior=next
 }
 const sum=(f,key='mm')=>step.filter(f).reduce((a,b)=>a===null||b[key]===null?null:a+b[key],0)
 const missing=step.filter(t=>!t.candidates).map(t=>t.k)
 if(missing.length)assert.ok(trackFloor)
 return {support,lo,hi,...(trackFloor?{floor,missing}:{}),totalMs:(hi-lo)*1000/120,preMm:sum(u=>u.k<h.k),hitMm:sum(u=>u.k===h.k),
  postMm:sum(u=>u.k>h.k),fullMm:sum(()=>true),shoeMm:sum(()=>true,'shoeMm'),step}
}
