// This follows the film clock on the actual match rig. It measures world
// space rather than pixels. The separate decoder verifies the encoded frames.
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { TICK_HZ as hz } from '../../../src/types.ts'
import { displayRadius } from '../../../src/match-view/stage.ts'
import { prefix, sides } from '../../../src/body/rig.ts'
import { gaps } from '../../contact/surface.ts'
import { shots } from '../watch/film.mjs'
import { impulse } from '../integration/passage.ts'
import { hash } from './evidence.mjs'
import { session } from './record.ts'
import { chapters, cueAt, timeAt } from './cues.ts'
import { lens, subjects } from './lens.ts'
import { unpainted } from './rig.mjs'

const map=JSON.parse(readFileSync(process.argv[2]))
const lab=session(), r=lab.replay, before=hash(r)
assert.equal(hash(r.events),map.eventHash)
const list=chapters(lab)
const decisions=[]
function inspect(id,at,event) {
  const p=cueAt(r,id,at,event)
  const {action,swing,chosenAt}=p.request
  decisions.push({id,seconds:at/hz,tick:p.tick,atEvent:event,request:{action,swing,chosenAt},
    private:{gaze:p.gaze,facing:p.self.facing,sight:p.sight},
    replay:{nearest:p.nearest,latest:p.latest,next:p.next}})
}
for (const c of list.slice(0,2)) {
  const {player,rival}=subjects(lab,c)
  for (const m of c.marks) {
    inspect(player,m.at,m.event)
    inspect(rival,m.at,m.event)
  }
}
for (const {miss} of list) if (miss) {
  inspect(miss.player,miss.start)
  inspect(miss.player,miss.end)
  inspect(miss.player,miss.end+1)
}
const lost=lab.plays.find(p=>p.loss)
const firstUnknown=r.frames.find(f=>f.tick>timeAt(lost.loss.control) &&
  cueAt(r,lost.player,f.tick).sight.kind==='unknown')
inspect(lost.player,firstUnknown.tick-1)
inspect(lost.player,firstUnknown.tick)
const widest=lab.plays.toSorted((a,b)=>b.gap-a.gap)[0]
inspect(widest.player,timeAt(widest.contact),r.events.indexOf(widest.contact))

const {cast,restore}=await unpainted()
const sections=[]
let total=0
const lower=(was,now)=>!was || was.m>now.m ? now : was
const higher=(was,now)=>!was || was.m<now.m ? now : was
try {
  cast.prepare(r.frames,false,{events:r.events,radius:displayRadius})
  for (const [n,s] of shots(lab.plays).entries()) {
    const c=list[s.passage], {player,rival}=subjects(lab,c)
    const view=lens(lab,c,player,n ? 845 : 1145,480,n===2?'close':'follow')
    const visitors=[player,rival].map(id=>r.roster.findIndex(p=>p.id===id))
    const previous=new Map(), lengths=new Map()
    const metrics={frames:s.frames,rate:s.rate,player,rival,bootSurfaces:0,belowGround5mm:0,
      overlapMoreThan5mm:0,overlapAwayFromImpulse:0,maxLengthChangeM:0}
    for (let k=1;k<=s.frames;k++) {
      const at=s.start+k*hz*s.rate/map.fps
      const [frame, ,seconds]=map.samples[total++]
      assert.equal(seconds,at/hz)
      const pose=lab.reel.pose(at)
      cast.update(pose,view(at),480)
      cast.group.updateMatrixWorld(true)
      for (const index of visitors) {
        const mesh=cast.group.children[index], id=pose.players[index].id
        const context={frame,seconds,id}
        const joint=name=>new Vector3().setFromMatrixPosition(mesh.skeleton.getBoneByName(prefix+name).matrixWorld)
        const gap=gaps(mesh,pose.ball)
        for (const [i,side] of sides.entries()) {
          const {visible,low}=gap[i]
          assert.ok(Number.isFinite(low+visible))
          metrics.bootSurfaces++
          metrics.lowest=lower(metrics.lowest,{...context,side,m:low})
          metrics.minGap=lower(metrics.minGap,{...context,side,m:visible})
          if (low<-.005) metrics.belowGround5mm++
          if (visible<-.005) {
            metrics.overlapMoreThan5mm++
            const near=r.events.some(e=>impulse(e) && e.player===id && Math.abs(e.time-seconds)<=1/hz)
            if (!near) metrics.overlapAwayFromImpulse++
          }
          let prior
          for (const part of ['UpLeg','Leg','Foot','ToeBase']) {
            const name=side+part, key=id+'/'+name, point=joint(name)
            const last=previous.get(key)
            if (last) {
              const d=point.distanceTo(last)
              assert.ok(Number.isFinite(d))
              metrics.largestStep=higher(metrics.largestStep,{...context,name,m:d})
            }
            if (prior) {
              const length=point.distanceTo(prior)
              if (!lengths.has(key)) lengths.set(key,length)
              metrics.maxLengthChangeM=Math.max(metrics.maxLengthChangeM,Math.abs(length-lengths.get(key)))
            }
            previous.set(key,point)
            prior=point
          }
        }
      }
    }
    sections.push(metrics)
  }
} finally {restore()}
assert.equal(hash(r),before)
assert.equal(total,map.frames)
console.log(JSON.stringify({seed:r.seed,eventHash:map.eventHash,
  units:'metres, seconds, radians. Steps compare adjacent movie frames inside each shot. The slow repeat counts again.',
  scope:'Skinned boot triangles and leg joints of the two named players. An overlap is geometry only. The 5 mm and 50 ms bins describe the samples and do not define a contact.',
  samples:total,sections,widestReception:r.events.indexOf(widest.contact),decisions},null,2))
