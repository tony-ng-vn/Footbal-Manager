import {resolve} from 'node:path'
const load=p=>import(resolve(p))
const {session}=await load('research/phase1/candidate/record.ts')
const {follow}=await load('research/phase1/integration/screen.ts')
const {Vector3}=await load('node_modules/three/build/three.module.js')
const lab=session(),{replay,reel,config}=lab
for(const [w,h] of [[1160,500],[840,500],[360,290]]) for(const p of lab.plays.slice(0,3)){
 const cam=follow(replay.frames,config,w/h,reel.cuts,p.player,p)
 const start=Math.max(0,Math.min(p.contact.decisionTick-60,p.pass.decisionTick)),end=p.endTick
 let lost=0,gone=0,total=0
 for(let at=start;at<=end;at+=.25){
   const pose=reel.pose(at), c=cam(at)
   const point=(p,y)=>new Vector3(p.x,y,p.y).project(c)
   const b=point(pose.ball,pose.ball.z+.11),d=point(pose.players.find(q=>q.id===p.defender),1)
   if(Math.abs(b.x)>.96||Math.abs(b.y)>.94)lost++
   if(Math.abs(d.x)>.96||Math.abs(d.y)>.94)gone++
   total++
 }
 console.log(JSON.stringify({w,h,id:p.player,total,lost,gone}))
}
