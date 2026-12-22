import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
const load=p=>import(pathToFileURL(resolve(p)))
const {reference}=await load('src/eleven/match.ts')
const {opening}=await load('research/phase1/integration/recording.ts')
const {impulse,passages}=await load('research/phase1/integration/passage.ts')
const {follow}=await load('research/phase1/integration/screen.ts')
const {timeline}=await load('src/match-view/timeline.ts')
const {Vector3}=await load('node_modules/three/build/three.module.js')
const {TICK_HZ:hz}=await load('src/types.ts')
const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex')
const out=[]
for(const seed of [2201,83167]) {
  const cfg=reference(seed), a=opening(cfg), reel=timeline(a)
  const plays=passages(a)
  const loss=plays.find(p=>p.loss)
  const clip=plays.find(p=>p.other && loss && p.other===loss.contact)
  const row={seed,events:hash(a.events),opening:hash(a),clips:plays.map(p=>[p.player,p.support,p.pass.time,p.contact.time,p.other?.time,p.control?.time,p.endTick]),views:[]}
  out.push(row)
  if(seed===83167){
    const i=a.roster.findIndex(p=>p.id==='away-8')
    row.miss=a.requests.slice(216,231).map((r,j)=>[216+j,r[i].action,r[i].swing,a.frames[216+j].boots[i].swing,a.events.filter(e=>impulse(e)&&e.player==='away-8'&&e.decisionTick===216+j).length])
  }
  if (!clip) continue
  for (const [width,height] of [[820,400],[362,252]]){
    for(const play of [clip,loss]) {
      const camera=follow(a.frames,cfg,width/height,reel.cuts,play.player,play)
      const first=play===clip ? play.support : Math.floor(play.pass.time*hz)
      const last=play===clip ? play.other.time*hz : play.loss.control.time*hz+4
      const view={width,height,id:play.player,first,last,total:0,actorInside:0,ballInside:0,landmarks:[]}
      const project=(pt,y,c)=>{const v=new Vector3(pt.x,y,pt.y).project(c)
        return [Math.round((v.x+1)*width/2),Math.round((1-v.y)*height/2)]}
      function stats(t){
        const c=camera(t),p=reel.pose(t)
        const actor=p.players.find(q=>q.id===play.player)
        const rival=p.players.find(q=>q.id===(play.loss?.take.player??play.defender))
        const ball=project(p.ball,p.ball.z+.11,c)
        return {t,ball,actor:project(actor,.9,c),tag:project(actor,2,c),rival:project(rival,.9,c),rivalFoot:project(rival,.1,c)}
      }
      const inside=([x,y],inset)=>x>=inset&&y>=inset&&x<width-inset&&y<height-inset
      for(let t=first;t<=last;t++){
        const s=stats(t)
        view.total++
        if(inside(s.tag,24)&&inside(s.actor,24)) view.actorInside++
        if(inside(s.ball,8)) view.ballInside++
      }
      for(const hit of [play.contact,play.strike,play.other,play.control].filter(Boolean)) view.landmarks.push(stats(hit.time*hz))
      row.views.push(view)
    }
  }
}
console.log(JSON.stringify(out,null,2))
