import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const load=p=>import(pathToFileURL(resolve(p)))
const {reference}=await load('src/eleven/match.ts')
const {opening}=await load('research/phase1/integration/recording.ts')
const {passages}=await load('research/phase1/integration/passage.ts')
const {timeline}=await load('src/match-view/timeline.ts')
const {TICK_HZ:hz}=await load('src/types.ts')
const {follow}=await load('research/phase1/integration/screen.ts')
const {Vector3}=await load('node_modules/three/build/three.module.js')
const a=opening(reference(2201)),reel=timeline(a)
const [one,two]=passages(a)
const r=v=>Math.round(v*100)/100
for(const play of [one,two]){
 const id=play.player
 console.log(id)
 for(const hit of [play.contact, play.strike,play.other,play.control].filter(Boolean)){
  const {players,ball}=reel.pose(hit.time*hz)
  const p=players.find(p=>p.id===id),q=players.find(p=>p.id===(play.loss?.take.player??play.defender))
  const x=q.x-p.x,y=q.y-p.y
  const angle=Math.atan2(y,x),near=x*(ball.y-p.y)-y*(ball.x-p.x)
  console.log(hit.kind,hit.time, 'body,m',r(p.x),r(p.y),'other',q.id,r(q.x),r(q.y),'ball',r(ball.x),r(ball.y),'azimuth and near',r(angle),r(near),'view',r(angle+(near<0?Math.PI:0)))
 }
}
