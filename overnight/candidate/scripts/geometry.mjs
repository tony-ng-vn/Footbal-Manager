// Node only. Observe the real rig at recorded clock values with no WebGL
// context. Compare with Watch on this same engine. Never supply a pose.
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { unpainted } from './rig.mjs'
import { Animator } from '../../../src/body/animation.ts'
import { displayRadius } from '../../../src/match-view/stage.ts'
import { timeline } from '../../../src/match-view/timeline.ts'
import { substeps } from '../../../src/small-match/engine.ts'
import { gaps } from '../../contact/surface.ts'
import { opening } from '../integration/recording.ts'
import { impulse } from '../integration/passage.ts'
import { session } from './record.ts'
import { fixtureAt } from './fixtures.ts'
import { chapters, cueAt, timeAt } from './cues.ts'
import { lens } from './lens.ts'
import { hash } from './evidence.mjs'

const lab=session(), r=lab.replay
const before=hash(r)
const watch=opening(fixtureAt(0)), originalTimeline=timeline(watch)
const episodes=chapters(lab)
const cameras=episodes.map(c=>lens(lab,c,c.player,844,480,'follow'))
const probes=[]
for (const [event,e] of r.events.entries()) if (impulse(e)) {
  const at=timeAt(e)
  const c=episodes.findIndex(c=>c.marks.some(m=>m.event===event))
  probes.push({kind:'contact',at,event,id:e.player,c:Math.max(0,c)})
}
for (const [c,{miss}] of episodes.entries()) if (miss) {
  for (let k=substeps*miss.start;k<substeps*(miss.end+1);k++)
    probes.push({kind:'empty',at:k/substeps,id:miss.player,c})
}
for (const [c,at] of [[0,61],[0,121],[0,121.5],[1,204],[1,213.5],[1,218],[1,222],[1,229]])
  probes.push({kind:'observation',at,c,id:episodes[c].player})
probes.sort((a,b)=>a.at-b.at)
assert.ok(probes.every(x=>x.at<watch.end))

const {cast,restore}=await unpainted()
const pose=Animator.prototype.pose
const gaze=[]
let checked=0, maxError=0
Animator.prototype.pose=function(...args) {
  gaze.push(args[0].gaze)
  return pose.apply(this,args)
}

function sample(picture,reel,probe) {
  const {at,c,id,event}=probe
  const frame=reel.pose(at), tick=Math.floor(at)
  assert.equal(frame.tick,at)
  const fraction=at-tick
  gaze.length=0
  cast.update(frame,cameras[c](at),480)
  cast.group.updateMatrixWorld(true)
  assert.equal(gaze.length,22)
  const bones=createHash('sha256')
  const matrices=[]
  for (const [i,mesh] of cast.group.children.entries()) {
    const a=picture.frames[tick].beliefs[i].gaze
    const b=picture.frames[tick+1].beliefs[i].gaze
    const expected=a+fraction*Math.atan2(Math.sin(b-a),Math.cos(b-a))
    const error=Math.abs(gaze[i]-expected)
    assert.ok(error<1e-12)
    maxError=Math.max(maxError,error)
    checked++
    assert.deepEqual([mesh.position.x,mesh.position.z],[frame.players[i].x,frame.players[i].y])
    for (const joint of mesh.skeleton.bones) {
      const m=new Float64Array(joint.matrixWorld.elements)
      matrices.push(m)
      bones.update(Buffer.from(m.buffer))
    }
  }
  const i=r.roster.findIndex(p=>p.id===id)
  const cue=cueAt(r,id,at,event)
  assert.equal(cue.gaze,r.frames[cue.tick].beliefs[i].gaze)
  const mesh=cast.group.children[i]
  const clearances=gaps(mesh,frame.ball).map(g=>g.visible)
  assert.ok(clearances.every(Number.isFinite))
  return {bones:bones.digest('hex'),matrices,gapM:Math.min(...clearances),gaze:gaze[i],
    tick:cue.tick,privateGaze:cue.gaze,sight:cue.sight.kind,age:cue.sight.age,request:cue.request.action}
}

function run(picture,reel,order) {
  cast.prepare(picture.frames,false,{events:picture.events,radius:displayRadius})
  return order.map(p=>sample(picture,reel,p))
}
// Compare matched recording lengths at both endpoints independently.
const short={...r,frames:r.frames.slice(0,watch.frames.length),end:watch.end,
  events:r.events.filter(e=>timeAt(e)<=watch.end)}
const long={...watch,frames:[...watch.frames,r.frames.at(-1)],end:r.end}
assert.deepEqual(short.events,watch.events)
assert.deepEqual(long.events,r.events)
let forward, reverse, shortForward, longReverse
try {
  forward=run(r,lab.reel,probes)
  reverse=run(watch,originalTimeline,probes.toReversed()).reverse()
  shortForward=run(short,timeline(short),probes)
  longReverse=run(long,timeline(long),probes.toReversed()).reverse()
} finally {
  Animator.prototype.pose=pose
  restore()
}
assert.equal(hash(r),before)
const mismatches=[], contacts=[], empty={}, decisions=[]
const equal=(x,y)=>x.bones===y.bones && x.gapM===y.gapM && x.gaze===y.gaze
const matched400=shortForward.filter((row,i)=>equal(row,reverse[i])).length
const matched401=longReverse.filter((row,i)=>equal(row,forward[i])).length
for (const [index,p] of probes.entries()) {
  const row=forward[index], other=reverse[index]
  if (!equal(row,other)) {
    const differences=[]
    let k=0
    for (const [i,mesh] of cast.group.children.entries()) for (const bone of mesh.skeleton.bones) {
      const a=row.matrices[k], b=other.matrices[k++]
      if (a.some((v,j)=>v!==b[j])) differences.push({player:r.roster[i].id,joint:bone.name,
        displacementM:Math.hypot(a[12]-b[12],a[13]-b[13],a[14]-b[14])})
    }
    mismatches.push({index,...p,lab:row.bones,watch:other.bones,
      gapChangeM:row.gapM-other.gapM,actorGazeChangeRad:row.gaze-other.gaze,differences})
  }
  if (p.kind==='contact') contacts.push({event:p.event,at:p.at,id:p.id,gapM:row.gapM})
  if (p.kind==='empty') {
    const key=[p.id,episodes[p.c].miss.start].join('/')
    const s=empty[key]??={samples:0,overlaps:0,minGapM:Infinity}
    s.samples++
    if (row.gapM<0) s.overlaps++
    if (row.gapM<s.minGapM) {
      s.minGapM=row.gapM
      s.at=p.at
    }
  }
  if (p.kind==='observation') {
    const {bones,gapM,matrices,...fields}=row
    decisions.push({id:p.id,at:p.at,...fields})
  }
}
console.log(JSON.stringify({seed:r.seed,units:'metres, ticks, radians',view:'844 by 480 Follow',
  method:'Minimum unsigned distance to either skinned boot surface minus display radius. Negative values indicate overlap. Poses are sampled, not continuous.',
  probes:probes.length,players:r.roster.length,bonesPerPose:cast.group.children.reduce((n,m)=>n+m.skeleton.bones.length,0),
  gazeChecksFourRuns:checked,maxErrorRad:maxError,matched400,matched401,
  lab401:hash(forward.map(v=>v.bones)),watch401:hash(longReverse.map(v=>v.bones)),
  lab400:hash(shortForward.map(v=>v.bones)),watch400:hash(reverse.map(v=>v.bones)),
  unequalLengthDifferences:mismatches,contacts,empty,decisions},null,2))
assert.equal(matched400,probes.length)
assert.equal(matched401,probes.length)
for (const pair of mismatches) {
  assert.equal(pair.actorGazeChangeRad,0)
  assert.equal(pair.gapChangeM,0)
  assert.ok(!pair.differences.some(d=>d.player===pair.id))
}
if (process.argv.includes('--compare-unequal')) assert.equal(mismatches.length,0)
