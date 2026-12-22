// Counterexample without a preceding strike or closing impact.
// A supported ball slows under turf resistance while the ankle cannot yield.
import {tap,lab,control,turn} from './cases.mjs'
import {partitioned,parts} from './split.mjs'
import {ledge} from './ledger.mjs'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const {DT,v,ball,m,M,r,sha}=lab,{D}=tap
const out=[]
const cuts=new Map()
for(const n of [...parts,64])cuts.set(n,await partitioned(n,{meter:true}))
const dry=await partitioned(32,{ideal:true,meter:true})
for(const [U,delta,gap,roll] of [[.05,0,0,false],[.05,-.05,0,false],[.05,0,.001,false],[.05,0,0,true],[0,0,0,false],[.2,0,0,false],[1,0,0,false],[4,0,0,false]])for(const reserve of [0,.002]){
 const args=control.setup(ball(v(U),v(0,roll?U/r:0)),[control.f(-D-gap,0,0,U+delta)],1,false)
 args[3].ankles=new Map([[0,{x:reserve-.29,y:0}]])
 const row={U,delta,gap,roll,reserve,input:sha(args),trials:[]}
 const noDrag=ledge(dry,args,true,false)
 assert.equal(noDrag.events.length,0);assert(!noDrag.fault)
 for(const [n,fn] of cuts){
   const a=ledge(fn,args,true,n===1,64)
   const rev=ledge(fn,turn(args,-1,true),true,false)
   assert.equal(a.fault,rev.fault)
   assert.deepEqual(a.events.map(e=>[e.t,e.active,e.loads[0].J]),rev.events.map(e=>[e.t,e.active,e.loads[0].J]))
   if(!a.fault)assert(Math.abs(a.result.ball.velocity.x+rev.result.ball.velocity.x)<1e-14)
   const loads=a.events.map(e=>({t:e.t,J:e.loads[0].J,gap:e.loads[0].gap,relative:e.loads[0].u0,predicted:e.loads[0].u1,achieved:e.recoil[0].rate}))
   const first=a.forces.find(s=>s.loads.some(c=>c.J>1e-12))
   const peak=Math.max(...a.steps.map(x=>x.maximum[0][1]))
   const actual=a.steps.at(-1)?.privateEnd?.[0][1]
   row.trials.push({n,groups:loads.length,guard:a.fault,loads,peak,actual,firstPressure:first?.loads[0],pressureIntervals:a.forces.length,
     vx:a.result?.ball.velocity.x,x:a.result?.ball.position.x})
 }
 console.log(U,delta,gap,roll?'rolling':'sliding',reserve,row.trials.map(q=>q.guard?'X':q.groups).join('/'),'peak',Math.max(...row.trials.map(q=>q.peak)),'one actual',row.trials[0].actual,'first trigger',row.trials[1].loads[0]?.t)
 out.push(row)
}
writeFileSync(process.env.O+'/bearing.json',JSON.stringify(out))
