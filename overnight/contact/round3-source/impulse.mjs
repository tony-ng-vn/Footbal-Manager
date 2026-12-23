// An instantaneous impact has two impulse phases and one timestamp.
// A marker is a translating effective mass. The immobile plane has inverse
// mass zero. All velocities and impulses below are in the same world frame.
import { INERTIA, FOOT_MASS, FRICTION, RESTITUTION } from '../../../src/physics/strike.ts'
import { MASS, RADIUS } from '../../../src/physics/types.ts'
import { TURF, SETTLE_SPEED } from '../../../src/physics/motion.ts'

export const zero = { x:0, y:0, z:0 }
export const add = (a,b,s=1) => ({ x:a.x+s*b.x, y:a.y+s*b.y, z:a.z+s*b.z })
export const scale = (v,s) => ({ x:v.x*s, y:v.y*s, z:v.z*s })
export const dot = (a,b) => a.x*b.x+a.y*b.y+a.z*b.z
export const norm = v => Math.hypot(v.x,v.y,v.z)
const cross = (a,b) => ({ x:a.y*b.z-a.z*b.y, y:a.z*b.x-a.x*b.z, z:a.x*b.y-a.y*b.x })
export const energy = b => (MASS*dot(b.velocity,b.velocity)+INERTIA*dot(b.spin,b.spin))/2
const tol = 1e-9

export function pitch(surface, vz) {
  const { restitution:e, friction } = TURF[surface]
  return { name:'pitch', velocity:zero, normal:{ x:0,y:0,z:1 }, inverse:0,
    friction, restitution:-vz*e < SETTLE_SPEED ? 0 : e }
}

export function shoe(name, normal, velocity) {
  return { name, velocity, normal, inverse:1/FOOT_MASS, friction:FRICTION, restitution:RESTITUTION }
}

// Bound the accumulated load, so an earlier iterate can give back impulse.
// Grip opposes slip at the start of THIS phase, up to its isolated stopping
// impulse. New slip caused by compression can load the return phase.
// This shear approximation is deliberately tested separately from dry grip.
function solvePhase(b, contacts, restoring) {
  const relative = c => add(add(b.velocity,cross(b.spin,c.arm)),c.free,-1)
  const rows = contacts.map(c => {
    const before = relative(c), speed = dot(before,c.normal)
    const slip = add(before,c.normal,-speed), length = norm(slip)
    const axis = length ? scale(slip,-1/length) : zero
    const inv = 1/MASS+c.inverse, tangent = inv+RADIUS**2/INERTIA
    const minimum = restoring && c.approach > 0 ? c.restitution*c.compression.load : 0
    return { c, axis, before, inv, tangent, limit:length/tangent, minimum, load:0, grip:0 }
  })
  for (let i=1; i<=256; i++) {
    let change = 0
    for (const r of rows) {
      const { c, axis, minimum } = r, u = relative(c)
      const load = Math.max(minimum,r.load-dot(u,c.normal)/r.inv)
      const grip = Math.max(0,Math.min(c.friction*load,r.limit,r.grip-dot(u,axis)/r.tangent))
      const d = add(scale(c.normal,load-r.load),axis,grip-r.grip)
      r.load = load
      r.grip = grip
      change = Math.max(change,norm(d))
      b.velocity = add(b.velocity,d,1/MASS)
      b.spin = add(b.spin,cross(c.arm,d),1/INERTIA)
      c.free = add(c.free,d,-c.inverse)
    }
    if (change > 1e-13) continue
    for (const { c, axis, before, minimum, load, grip } of rows) {
      const after = relative(c), mean = scale(add(before,after),.5)
      const speed = dot(after,c.normal)
      const normalWork = load*dot(mean,c.normal), frictionWork = grip*dot(mean,axis)
      const impulse = add(scale(c.normal,load),axis,grip)
      c[restoring ? 'release' : 'compression'] = { load, grip, impulse, minimum, normalWork,
        frictionWork, before:dot(before,c.normal), after:speed, slipAfter:dot(axis,after) }
      if (speed < -tol || (load > minimum+tol && Math.abs(speed) > tol)) return 'unresolved normal'
      if (frictionWork > tol || (grip > tol && dot(axis,after) > tol)) return 'active grip'
      const available = restoring ? -c.compression.normalWork*c.restitution**2 : 0
      if (normalWork > available+tol) return 'excess normal work'
    }
    return i
  }
  return 'impulse iteration limit'
}

// Input bodies are untouched. A failed solve exposes its trial loads only.
// Reinstating the measured path requires an explicit external impulse +J
// after the finite mass has received -J. Reject if that path would close.
export function resolve(incident, surfaces) {
  const b = { ...incident }
  const contacts = surfaces.map(s => ({ ...s, arm:scale(s.normal,-RADIUS), free:s.velocity,
    approach:dot(add(s.velocity,b.velocity,-1),s.normal) }))
  const iterations = []
  for (const restoring of [false,true]) {
    const result = solvePhase(b,contacts,restoring)
    if (typeof result === 'string') return { fault:result, contacts, iterations }
    iterations.push(result)
  }
  let motorWork = 0, boundaryWork = 0, work = 0, fault = null
  let roundoff = 0
  for (const c of contacts) {
    const { compression:a, release:d, inverse } = c
    const j = add(a.impulse,d.impulse)
    const driver = dot(j,c.velocity)
    const reset = driver-inverse*dot(j,j)/2
    const prescribed = dot(add(b.velocity,c.velocity,-1),c.normal)
    const freeRate = dot(add(b.velocity,c.free,-1),c.normal)
    Object.assign(c,{ impulse:j, driver, reset, prescribed, freeRate })
    work += a.normalWork+a.frictionWork+d.normalWork+d.frictionWork
    motorWork += reset
    boundaryWork += driver
    if (prescribed < -tol) fault = 'prescribed surface closes'
    if (!inverse && Math.abs(b.velocity.z) < 1e-12 && d.load > d.minimum) {
      roundoff = b.velocity.z
      b.velocity = { ...b.velocity, z:0 }
    }
  }
  const ballGain = energy(b)-energy(incident)
  const residual = ballGain-motorWork-work
  if (![work,ballGain,motorWork,residual].every(Number.isFinite) ||
      Math.abs(residual)>tol || work>tol) fault = 'work balance'
  if (b.position.z === 0 && b.velocity.z < 0) fault = 'inward pitch'
  return { fault, contacts, iterations, work, motorWork, boundaryWork, ballGain,
    residual, roundoff, outgoing:fault ? null : b }
}
