import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { Quaternion, Vector3 } from 'three'
import { checked, dir } from './prepare.mjs'
import { actor, apply, between, capture, foot } from './pose.ts'
import { fit, floor, pixelsPerMetre } from './fit.ts'
import { jointNames, sides } from '../../src/body/rig.ts'
import { DT } from '../../src/physics/types.ts'
const { reach } = await import('../../artifacts/motion-engine/ik.ts')
const id = '8f0fdb0d5bd2b9272c61ce5bbcf2eb68af33e0cfa509440fbc625721642ac477'
const [frames, points] = JSON.parse(checked(dir+'source/adjust.json', id))
const balls = JSON.parse(checked(dir+'source/balls.json','706b16bcf508a28a7aae6c724c742127d54b6176b2e8b105fa9560b83bd6fa4b'))
checked('public/models/footballer.glb','e9bf33d0f9fdf9191bbd4d6318510cb8ca380ec15cfe08c00d735927af20720e')
assert.equal(frames.length,120)
assert.equal(points.length,frames.length)
assert.equal(balls.length,frames.length)
const keys = points.map((p,i) => {
  assert.ok(frames[i] > (frames[i-1] ?? -1))
  return { frame:frames[i], time:frames[i]/60, ...fit(p), ballPixels:balls[i] }
})
const feet = a => Object.fromEntries(sides.map(side => [side,foot(a,side)]))
const source = actor(), game = actor()
for (const [i,key] of keys.entries()) {
  apply(source,key.reference)
  apply(game,key.fixed)
  key.feet = feet(game)
  for (const [j,side] of sides.entries()) {
    // The viewer places the ankle directly at the adjusted landmark.
    const ankle = foot(source,side).ankle, [x,y,z] = points[i][27+j]
    assert.ok(Math.hypot(ankle.x*pixelsPerMetre+640-x, floor-ankle.z*pixelsPerMetre-y,
      ankle.y*pixelsPerMetre-z) < 1e-6)
    for (const part of ['heel','toe']) {
      const now = key.feet[side][part], prior = keys[i-1]
      key.feet[side][part+'Velocity'] = prior ? Object.fromEntries(['x','y','z'].map(k =>
        [k,(now[k]-prior.feet[side][part][k])/(key.time-prior.time)])) : null
    }
  }
}
const metadata = { version:1, id, use:'Local research only', fps:60, pixelsPerMetre, floor,
  confidence:'Single view. Floor and lateral scale estimated. Forward root travel unknown and set to zero.',
  pose:'Three.js metres, Y up, +Z forward, local xyzw. Foot samples in pitch XYZ, Z up.',
  jointNames, intervals:[
    [2.4,2.6,'approach'],[2.6,2.8,'possible right inside touch'],[2.8,3,'support exchange'],
    [3,3.15,'exit']
  ].map(([start,end,label]) => ({start,end,label,confidence:'visual hypothesis'})) }
writeFileSync(dir+'take.json',JSON.stringify({metadata,keys}))

const traces = [], locks = new Map(), prior = {}, rows = []
const angles = (a,b) => jointNames.map((_,i) => new Quaternion().fromArray(a.q,i*4)
  .angleTo(new Quaternion().fromArray(b.q,i*4))*180/Math.PI)
let index = 0
for (let tick=0;tick<Math.round(5/DT);tick++) {
  const time = tick*DT
  while (keys[index+1]?.time <= time) index++
  const key = keys[index], next = keys[index+1]
  const raw = next ? between(key.fixed,next.fixed,(time-key.time)/(next.time-key.time)) : key.fixed
  apply(game,raw)
  const low = Math.min(...sides.map(side => foot(game,side).low))
  // A separate manual contact fit assumes one supporting boot throughout the cut.
  const grounded = { ...raw, hip:[raw.hip[0],raw.hip[1]-low,raw.hip[2]] }
  apply(game,grounded)
  const lifted = game.joints.RightFoot.getWorldPosition(new Vector3())
  lifted.y += .35
  reach(game.joints,'Right',lifted,0,0,0)
  const row = { time,index,raw,grounded,raised:capture(game) }
  rows.push(row)
  if (tick%2) continue
  // Diagnostic intervention only. Rotate about the start of the cut.
  const yaw = Math.min(1,Math.max(0,(time-2.4)/.6))*Math.PI/12
  const pivot = rows[288]?.raw.root[0] ?? raw.root[0]
  const dx = raw.root[0]-pivot
  const steer = { ...raw, yaw, root:[pivot+dx*Math.cos(yaw),0,-dx*Math.sin(yaw)] }
  const blend = prior.blend ? { ...between(prior.blend,steer,.5),root:steer.root,yaw } : steer
  apply(game,blend)
  if (prior.limit) jointNames.forEach((k,i) => {
    const q = game.joints[k].quaternion
    q.copy(new Quaternion().fromArray(prior.limit.q,4*i).rotateTowards(q,.42))
  })
  game.root.updateMatrixWorld(true)
  const limit = capture(game), targets = {}
  for (const side of sides) {
    const { low } = foot(game,side)
    const v = game.joints[side+'Foot'].getWorldPosition(new Vector3())
    if (low<.026 && !locks.has(side)) locks.set(side,v.clone())
    if (low>.046) locks.delete(side)
    const lock = locks.get(side), target = v.clone()
    if (lock) {
      const d = lock.distanceTo(v)
      if (d>.135) lock.lerp(v,1-.135/d)
      target.lerp(lock,.95*Math.max(0,Math.min(1,(.046-low)/.022)))
    }
    target.y = v.y-Math.min(lock ? .008 : 0,low)
    targets[side] = { held:!!lock, target, correction:v.distanceTo(target) }
    reach(game.joints,side,target,0,0,0)
  }
  const solve = capture(game)
  const stages = { reference:key.reference, fixed:key.fixed, raw, steer, blend, limit, solve, grounded }
  const trace = { time, index, targets, stages:{} }
  for (const [name,p] of Object.entries(stages)) {
    const a = name==='reference' ? source : game
    apply(a,p)
    const degrees = prior[name] ? angles(prior[name],p) : []
    trace.stages[name] = { degrees, feet:feet(a) }
    prior[name] = p
  }
  traces.push(trace)
  Object.assign(row,{ steer,blend,limit,solve })
}
writeFileSync(dir+'poses.json',JSON.stringify(rows))
writeFileSync(dir+'stages.json',JSON.stringify(traces))
for (const name of Object.keys(prior)) {
  const samples = traces.slice(1).map(({time,stages}) => {
    const {degrees,feet} = stages[name], peak = Math.max(...degrees)
    return { time, peak, joint:jointNames[degrees.indexOf(peak)], low:Math.min(feet.Left.low,feet.Right.low) }
  }).sort((a,b)=>b.peak-a.peak)
  console.log(name,samples[0].joint,samples[0].time,samples[0].peak.toFixed(2),
    'p95',samples[Math.floor(samples.length*.05)].peak.toFixed(2),
    'min sole',Math.min(...samples.map(s=>s.low)).toFixed(3))
}
