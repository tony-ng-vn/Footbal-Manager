import {pathToFileURL} from 'node:url'
const load=file=>import(pathToFileURL(process.cwd()+'/'+file).href)
const {reference}=await load('src/eleven/match.ts')
const {opening}=await load('research/phase1/integration/recording.ts')
const {passages}=await load('research/phase1/integration/passage.ts')
const {follow}=await load('research/phase1/integration/screen.ts')
const {timeline}=await load('src/match-view/timeline.ts')
const {Vector3}=await load('node_modules/three/build/three.module.js')
const {TICK_HZ:hz}=await load('src/types.ts')
const pt=(cam,p,h)=>new Vector3(p.x,h,p.y).project(cam)
const inside=p=>Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<=1
const body=(c,p)=>inside(pt(c,p,0))&&inside(pt(c,p,1.9))
const rows=[]
for(const seed of [83167,2201]){
 const cfg=reference(seed),a=opening(cfg),reel=timeline(a)
 for(const play of passages(a).filter(p=>p.pressure)){
   const {player,defender,contact,support}=play
   const at=contact.time*hz, pose=reel.pose(at)
   const actor=pose.players.find(p=>p.id===player)
   const opponent=pose.players.find(p=>p.id===defender)
   for (const [width,height] of [[876,464],[362,252]]){
     const row={seed,player,width,height}
     for(const name of ['follow','duel']){
       const cam=follow(a.frames,cfg,width/height,reel.cuts,player,name==='duel'?play:undefined)
       const c=cam(at)
       const gap=Math.abs(pt(c,actor,.9).x-pt(c,opponent,.9).x)*width/2
       const both=body(c,actor)&&body(c,opponent)
       const ball=inside(pt(c,pose.ball,pose.ball.z+.11))
       let count=0,visible=0,ballVisible=0
       for(let t=support;t<=contact.decisionTick;t++){
         const f=a.frames[t],d=cam(t)
         if(body(d,f.players.find(p=>p.id===player))) visible++
         if(inside(pt(d,f.ball,f.ball.z+.11))) ballVisible++
         count++
       }
       row[name]={gapPx:Math.round(gap),both,ball,count,visible,ballVisible}
     }
     rows.push(row)
   }
 }
}
console.log(JSON.stringify(rows,null,2))
