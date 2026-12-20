import { TICK_HZ } from '../../src/types.ts'
import { motor } from '../../src/small-match/movement.ts'

// Diagnostic only. Run an isolated copy of this step with the same gait,
// intent and posts. A difference measures the effect of the other bodies.
export function unopposed(p,legs,command,...pitch) {
  const self = { ...p }, leg = legs.get(p.id)
  motor(leg && new Map([[p.id,{ ...leg }]]))([self],[command],...pitch)
  return self
}

// Estimates for the controller in metres and m/s², using the scale of the
// existing motor. The motor still owns the actual acceleration and contact.
const width = .64, braking = 9

// Only the actor's own movement and visible tracks enter this calculation.
// No velocity is known at a new sighting, so the sensor reports zero.
export function hazard({ self:p,others }) {
  let first
  for (const q of others) {
    if (q.age!==0) continue
    const x = q.x-p.x, y = q.y-p.y
    if (x*p.vx+y*p.vy<=0) continue
    const vx = p.vx-q.vx, vy = p.vy-q.vy
    const closing = x*vx+y*vy
    if (closing<=0) continue
    const speed = Math.hypot(vx,vy)
    const side = (x*vy-y*vx)/speed
    if (Math.abs(side)>=width) continue
    const along = closing/speed-Math.sqrt(width*width-side*side)
    const time = Math.max(0,along/speed)
    if (time>1/TICK_HZ+.5*speed/braking || (first && time>=first.time)) continue
    const d = Math.hypot(x,y)
    first = { time,side,nx:x/d,ny:y/d,closest:closing/(speed*speed) }
  }
  return first
}

export function avoid(view,plan,mode) {
  if (mode==='original') return plan
  const risk = hazard(view)
  if (!risk) return plan
  const { self:p } = view
  const { nx,ny,side } = risk
  // At exact alignment use the same local side for both runners, which
  // gives opposite world directions as they face each other.
  const uncertainty = mode==='margin' ? .5*braking/TICK_HZ*risk.closest : 0
  const shift = mode==='brake' ? 0 : side < -uncertainty ? -width : width
  return { ...plan,target:{ x:p.x-shift*ny,y:p.y+shift*nx } }
}
