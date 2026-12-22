// Explore the two frame returns whose clearances never exceeded coordinate
// roundoff at the first measurement. Only the number of observer samples changes.
import {lab,tap} from './cases.mjs'
import {rows} from './pairs.mjs'
import {partitioned} from './split.mjs'
import {ledge} from './ledger.mjs'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const table=[]
for(const [family,key,n] of [['fresh','post-9873724-0',2],['dev','post-9873036-0',8]]){
 const {args}=rows(family).find(q=>q.name===key)
 const fn=await partitioned(n,{meter:true})
 let out
 for(const k of [64,256,1024,4096]){
   const q=ledge(fn,args,true,false,k)
   const resultHash=lab.sha(q.result)
   if(out)assert.equal(resultHash,out)
   out=resultHash
   const last=q.events.filter(e=>e.active).at(-1)
   const s=q.steps.filter(p=>p.event==='boot').at(-1)
   const lo=q.steps.findLastIndex(p=>p.hi<last.t-1e-14&&p.event==='boot')
   const a=q.steps.slice(lo+1,q.steps.indexOf(s)+1)
   const max=Math.max(...a.map(t=>t.maximum[0][1]))
   const tol=8*Number.EPSILON*Math.max(1,Math.abs(s.p.x),Math.abs(s.p.y))
   table.push({family,key,n,k,resultHash,t:last.t,lastNormal:last.loads[0].J,before:last.loads[0].u0,after:last.loads[0].u1,
     start:s.start[0][1],max,tol,sampleDt:Math.max(...a.map(t=>t.hi-t.lo))/k,stop:s.privateEnd[0][1]})
   console.log(key,n,k,max,tol,s.start[0][1],last.t,last.loads[0].J)
 }
}
writeFileSync(process.env.O+'/peaks.json',JSON.stringify(table,null,2))
