// Post-freeze reduction. Remove B only, lower the ball only, then scale
// the single prescribed translation. Pair every input with extra travel.
import {tap,lab,control,turn} from './cases.mjs'
import {partitioned,attempt,parts} from './split.mjs'
import {ledge} from './ledger.mjs'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const {DT,v,ball,m,M,sha}=lab,{D}=tap
const out=[]
const cuts=new Map()
for(const n of [...parts,64])cuts.set(n,await partitioned(n,{meter:true}))
const flights=await partitioned(32,{ideal:true,meter:true})
for(const [z,U] of [[.005,.2],[0,.2],[0,.1],[0,.05],[0,.025]])for(const reserve of [0,.002]){
 const q=ball();q.position.z=z
 const args=control.setup(q,[control.f(-D,0,0,U)],1,false)
 args[3].ankles=new Map([[0,{x:reserve-.29,y:0}]])
 const row={z,U,reserve,input:sha(args),trials:[]}
 const noDrag=ledge(flights,args,true,false)
 row.straight=noDrag.events.length
 assert(row.straight===1&&!noDrag.fault)
 for(const [n,fn] of cuts){
   const trial=ledge(fn,args,true,n===1,32)
   const rev=ledge(fn,turn(args,-1,true),true,false)
   assert.equal(trial.fault,rev.fault)
   assert.deepEqual(trial.events.map(e=>[e.t,e.active,e.loads[0].J]),rev.events.map(e=>[e.t,e.active,e.loads[0].J]))
   if(!trial.fault)assert(Math.abs(trial.result.ball.velocity.x+rev.result.ball.velocity.x)<1e-14)
   let peak=-Infinity
   const events=[]
   for(const step of trial.steps){
     peak=Math.max(peak,step.maximum[0][1])
     if(step.event!=='boot')continue
     const e=trial.events[events.length]
     if(!e)continue
     const a=e.loads[0]
     assert(a.trigger&&a.u0<0)
     events.push({t:e.t,J:a.J,gap:a.gap,peak,relative:a.u0,predicted:a.u1,achieved:e.recoil[0].rate})
     peak=a.gap
   }
   assert.equal(events.length,trial.events.length)
   const entry={n,groups:events.length,events,guard:trial.fault,finalV:trial.result?.ball.velocity.x,force:trial.forces.length,
    noRelease:events.slice(1).filter(e=>e.peak<=8*Number.EPSILON).length}
   row.trials.push(entry)
 }
 console.log(z,U,reserve,'groups',row.trials.map(q=>q.guard?'X':q.groups).join('/'),'no-opening',row.trials.map(q=>q.noRelease).join('/'),
   'trial1',row.trials[0].events.slice(1,2))
 out.push(row)
}
writeFileSync(process.env.O+'/sole.json',JSON.stringify(out))
