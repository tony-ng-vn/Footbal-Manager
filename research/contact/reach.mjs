// A kinematic screen only. The planar motor has no measured hip height,
// ankle joint or anatomical contact side. Never send these estimates back.
import { readFileSync } from 'node:fs'
import { rest } from '../../src/body/rig.ts'
import { footWidth, parseMovements } from '../../src/body/movement.ts'
import { DT } from '../../src/physics/types.ts'

const length = (a,b) => Math.hypot(...a.map((x,i)=>x-b[i]))
const thigh = length(rest.LeftUpLeg,rest.LeftLeg)
const shin = length(rest.LeftLeg,rest.LeftFoot)
const leg = thigh+shin, hipHeight = rest.LeftUpLeg[1], ankleHeight = rest.LeftFoot[1]
const hip = (p,sign) => ({
  x:p.x - sign*rest.LeftUpLeg[0]*Math.sin(p.facing),
  y:p.y + sign*rest.LeftUpLeg[0]*Math.cos(p.facing),
})
const separation = (p,q) => Math.hypot(p.x-q.x,p.y-q.y)
const maxHeight = (radius,z) => radius<=leg ? z+Math.sqrt(leg*leg-radius*radius) : null
const toe = .204, toeHeight = (.038+.049)/2

export function supportSpan(start,end) {
  return [-1,1].map(sign=>{
    const chord = separation(hip(start,sign),hip(end,sign))
    return { offsetSign:sign,chord,hipCeiling:maxHeight(chord/2,ankleHeight) }
  })
}

// Horizontal lever to a flat toe on the midline. A straighter knee could
// not increase this distance at the same ankle and pelvis heights.
export function forwardLimit(height,contactHeight) {
  const z = contactHeight+ankleHeight-toeHeight
  const remaining = leg**2-(height-z)**2-rest.LeftUpLeg[0]**2
  return remaining<0 ? null : Math.sqrt(remaining)+toe
}

// Use the same anatomical scale as the fitted motions. Values for the
// nominal front centre are from the last section in src/body/boots.ts.
export function screen(rows,hit) {
  const { index:i,step,fraction,plant,point,response } = hit
  const j = rows.findIndex(r=>r.step===step), row = rows[j]
  const a = row.before[i], b = row.players[i]
  const root = { x:a.x+(b.x-a.x)*fraction, y:a.y+(b.y-a.y)*fraction, facing:b.facing }
  const ankle = { x:point.x-toe*Math.cos(b.facing),y:point.y-toe*Math.sin(b.facing),
    z:point.z+ankleHeight-toeHeight }
  // Assume a horizontal, fixed-yaw shoe for the last DT of run-up, with
  // constant root velocity. Test both possible hip offsets independently.
  const ux = response.x-b.vx, uy = response.y-b.vy
  const strike = [-1,1].map(sign=>{
    const origin = hip(root,sign)
    const x = ankle.x-origin.x, y = ankle.y-origin.y
    const r = Math.hypot(x,y)
    const prior = Math.hypot(x-ux*DT,y-uy*DT)
    return { offsetSign:sign, lateral:y*Math.cos(b.facing)-x*Math.sin(b.facing),
      ankleReachAtNeutral:Math.hypot(r,ankle.z-hipHeight),
      hipCeiling:maxHeight(Math.max(r,prior),ankle.z) }
  })
  const result = { root,leg,ankle,strike,relativeSpeed:Math.hypot(ux,uy),
    segmentAngularSpeedLowerBound:Math.hypot(ux,uy)/leg }
  if (!plant) return result
  let first = j, last = j
  while (first>0 && rows[first-1].raw[i].plant===plant) first--
  while (last+1<rows.length && rows[last+1].raw[i].plant===plant) last++
  // The ankle must be at least half the endpoints' separation away from
  // one of them. Even an ideal choice of anchor cannot beat this bound.
  const start = rows[first].players[i], end = rows[last].players[i]
  const support = supportSpan(start,end)
  return { ...result,support,first:(rows[first].step+1)*DT,last:(rows[last].step+1)*DT,
    clipped:first===0||last===rows.length-1 }
}

// Reference speeds are measured relative to the clip origin. They provide
// a scale check, never a physiological speed limit or proof of transfer.
export function fittedMotion() {
  const data = readFileSync('public/motion/actions.bin')
  return parseMovements(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength))
}

export function fitted() {
  const m = fittedMotion()
  const track = m.tracks.Kick
  const { count,hz,samples } = track
  const hipY = [], lowToeSpeeds = []
  for (let k=0;k<count;k++) {
    hipY.push(samples[k*m.width+1])
    if (!k) continue
    const toe = (k+1)*m.width-footWidth+6
    if (samples[toe+1] > .12) continue
    lowToeSpeeds.push(hz*Math.hypot(samples[toe]-samples[toe-m.width],
      samples[toe+2]-samples[toe+2-m.width]))
  }
  return { leg,hipHeight,ankleHeight,lowHip:Math.min(...hipY),
    peakSampledLowForefoot:Math.max(...lowToeSpeeds),lowSamples:lowToeSpeeds.length,hz }
}
