import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { session } from './record.ts'
import { chapters, timeAt } from './cues.ts'
import { subjects, lens } from './lens.ts'
import { hash } from './evidence.mjs'
import { displayRadius } from '../../../src/match-view/stage.ts'

const lab=session(), before=hash(lab.replay)
const results=[]
for (const [w,h] of [[1160,500],[840,500],[360,290]]) for (const high of ['follow','high','close']) {
  for (const c of chapters(lab)) {
    const {player,rival}=subjects(lab,c)
    const camera=lens(lab,c,player,w,h,high)
    let total=0,lost=0,clippedBodies=0,clippedTag=0,smallest=Infinity,zoomRate=0
    const separated=[]
    const samples=[]
    for(let at=c.start;at<=c.end;at+=.25) samples.push(at)
    const landmarks=c.marks.map(m=>m.at)
    const full=lab.replay.events.map(timeAt).filter(at=>at>=c.start&&at<=c.end)
    let prev
    for (const at of [...samples,...full,...full.toReversed()]) {
      const pose=lab.reel.pose(at), cam=camera(at)
      const point=(p,y)=> {
        const v=new Vector3(p.x,y,p.y).project(cam)
        return { x:w*(v.x+1)/2, y:h*(1-v.y)/2, z:v.z }
      }
      const clipped=(v,margin)=>v.x<margin || v.x>w-margin || v.y<margin || v.y>h-margin || Math.abs(v.z)>1
      if(clipped(point(pose.ball,pose.ball.z+displayRadius),10)) lost++
      const [p,q]=[player,rival].map(id=>pose.players.find(p=>p.id===id))
      for (const body of [p,q]) {
        if (clipped(point(body,1.95),10) || clipped(point(body,0),10)) clippedBodies++
        const label=point(body,2.04)
        if(label.y<33||label.x<48||label.x>w-48)clippedTag++
        const size=point(body,0).y-point(body,1.85).y
        smallest=Math.min(smallest,size)
        if(body===p && total<samples.length) {
          if(prev)zoomRate=Math.max(zoomRate,Math.abs(size-prev))
          prev=size
        }
      }
      if(landmarks.includes(at)&&separated.every(row=>row[0]!==at))
        separated.push([at,Math.round(Math.abs(point(p,.9).x-point(q,.9).x))])
      total++
    }
    results.push({w,h,high,player,rival,title:c.title,total,lost,clippedBodies,clippedTag,minHeight:Math.floor(smallest),
      largestHeightStep:Math.round(zoomRate*10)/10,separated})
  }
}
assert.equal(before,hash(lab.replay))
console.log(JSON.stringify(results,null,2))
assert.ok(results.every(r=>!(r.lost+r.clippedBodies+r.clippedTag)),'A subject is outside the picture')
