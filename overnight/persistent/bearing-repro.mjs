// The import also runs the two-boot diagnostic and provides its unchanged
// same-clock partition function. No other experiment code is required.
import {cuts,D,DT,stepBall,zero} from './reproduce.mjs'
import assert from 'node:assert/strict'
function run(fn,reserve){
 const r={id:'A',team:0,x:-D,y:0,vx:1,vy:0,number:8,keeper:false,facing:0}
 const command={action:'hold',target:r,facing:0,swing:0,reason:'Co-moving boot'}
 const boot=t=>({x:t-D,y:0,plant:1,swing:0,phase:0})
 const b={position:zero(),velocity:{...zero(),x:1},spin:zero()}
 const feet={start:[boot(0)],end:[boot(DT)],spent:new Set(),ankles:new Map([[0,{x:-.29+reserve,y:0}]])}
 const times=[]
 try{
   const result=fn(b,[r],[command],feet,0,undefined,undefined,1,
       hits=>{times.push(hits[0].fraction);return false})
   assert.equal(times.length,result.contacts.length)
   return {times,x:result.ball.position.x,vx:result.ball.velocity.x}
 }catch(error){
   if(error.message!=='Boot contact did not converge within the physics step')throw error
   return {times,guard:true}
 }
}
console.log('Single co-moving grounded boot and ball at 1 m/s, full extension versus 2 mm spare')
for(const n of [1,2,4,8,16,32,64]){
 const fn=await cuts(n),a=run(fn,0),b=run(fn,.002)
 if(n===1){
   assert.deepEqual(a,run(stepBall,0))
   assert.deepEqual(b,run(stepBall,.002))
   assert(a.x<DT-.000027&&a.vx<.995)
 }
 assert.equal(Boolean(a.guard),n>=32)
 assert.equal(a.times.length,Math.min(24,n-1))
 assert(a.times.every((t,i)=>t===(i+1)/n))
 assert(!b.guard&&b.times.length===0)
 console.log(n,a.guard?'guard after '+a.times.length:a.times.length,'v',a.vx,'paired',b.times.length,'v',b.vx)
}
console.log('Every reported impact fell exactly on an artificial cut. Negative result confirmed.')
