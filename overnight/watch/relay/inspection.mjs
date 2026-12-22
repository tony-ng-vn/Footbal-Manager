import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {resolve} from 'node:path'
const src=f=>import(resolve(f))
const {follow}=await src('research/phase1/integration/screen.ts')
const {digest}=await src('research/phase1/relay/inputs.mjs')
const {timeline}=await src('src/match-view/timeline.ts')
const {reference}=await src('src/eleven/match.ts')
const {Vector3}=await src('node_modules/three/build/three.module.js')
const raw=JSON.parse(gunzipSync(readFileSync(process.argv[2])))
console.log('raw',digest(raw))
for (const {meta:m,sides} of raw.examples) {
 for(const [n,a] of sides.entries()) {
  const reel=timeline(a),cam=follow(a.frames,reference(a.seed),1200/540,reel.cuts,m.receiver)
  const f=x=>Math.round(100*x)/100
  const state=(t)=>{
    const c=cam(t),pose=reel.pose(t),p=pose.players.find(p=>p.id===m.receiver)
    const xy=(a,height=0)=>{let v=new Vector3(a.x,height,a.y).project(c);return [Math.round(600*(1+v.x)),Math.round(270*(1-v.y)),v.z<1]}
    const ball=xy(pose.ball,.11),tag=xy(p,2)
    return {ball,tag,p,pose}
  }
  let lost=0,total=0,head=0
  for(let t=m.start;t<=m.end;t+=1/4){
   const {ball:[x,y,z],tag:[a,b]}=state(t)
   if(!z || x<12||x>1188||y<12||y>528)lost++
   if(a<42||a>1158||b<32||b>508)head++
   total++
  }
  console.log(m.label,n,'total',total,'lost ball',lost,'tag',head)
  for(const s of [m.start/20,m.changedSeconds,m.ordinaryFirst.at,m.first.at,m.following.at,m.seed===9880600?14.6:6.66]){
   const {p,pose,ball}=state(s*20)
   const near=pose.players.filter(q=>q.id!==p.id&&Math.hypot(q.x-p.x,q.y-p.y)<4).map(q=>[q.id,f(q.x),f(q.y)])
   console.log(f(s),p.id, f(p.x),f(p.y),f(p.facing), 'ball',f(pose.ball.x),f(pose.ball.y), 'screen',ball.join(' '),JSON.stringify(near))
  }
 }
}
