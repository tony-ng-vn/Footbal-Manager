// Compression, restitution and any induced reactions share one timestamp.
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
    friction, bounce:e, restitution:-vz*e < SETTLE_SPEED ? 0 : e }
}

export function shoe(name, normal, velocity) {
  return { name, velocity, normal, inverse:1/FOOT_MASS, friction:FRICTION, restitution:RESTITUTION }
}

// Compression cancels closure. Restitution uses the positive root of
// J (u_before + u_without_J + inv*J) = 2 * recoverable normal work.
function load(r, other, inv = r.inv) {
  if (!r.budget) return Math.max(0,-other/inv)
  const x = other+dot(r.before,r.c.normal)
  const root = Math.sqrt(x*x+8*inv*r.budget)
  return x > 0 ? 4*r.budget/(root+x) : (root-x)/(2*inv)
}

// With one passive support, eliminate its normal row analytically.
// A vertically downward strike leaves just the inverse shoe mass. With two
// prescribed surfaces it can instead leave no feasible velocity.
function normals(rows,relative) {
  const [a,b] = rows
  const base = r => dot(relative(r.c),r.c.normal)-r.load*r.inv
  if (!b) return [load(a,base(a))]
  const k = dot(a.c.normal,b.c.normal)/MASS
  const x = base(a)-k*b.load, y = base(b)-k*a.load
  let u = load(a,x)
  if (b.budget) {
    u = load(a,x+k*b.load)
    return [u,load(b,y+k*u)]
  }
  if (y+k*u >= 0) return [u,0]
  const inv = a.inv-k*k/b.inv
  if (inv <= 1e-12) return null
  u = load(a,x-k*y/b.inv,inv)
  return [u,Math.max(0,-(y+k*u)/b.inv)]
}

// Each compressive phase has its own incoming speed and work. A weak
// reloading of the pitch cannot inherit a previous bounce coefficient.
function available(c,phase) {
  const terms = phase === 'release' ? [c.compression] :
    phase === 'recovery' ? [c.bearing,c.bearingInduced] : []
  let result = 0
  for (const p of terms) {
    if (!p || p.before>=0) continue
    const e = c.bounce ?? c.restitution
    if (c.bounce !== undefined && -p.before*e < SETTLE_SPEED) continue
    result += Math.max(0,-p.normalWork)*e**2
  }
  return result
}

// Bound the accumulated load, so an earlier iterate can give back impulse.
// Grip opposes slip at the start of each phase, up to its isolated stopping
// impulse. New slip caused by compression can load the return phase.
// This shear approximation is deliberately tested separately from dry grip.
function solvePhase(b, contacts, phase) {
  const relative = c => add(add(b.velocity,cross(b.spin,c.arm)),c.free,-1)
  const rows = contacts.map(c => {
    const before = relative(c), speed = dot(before,c.normal)
    const slip = add(before,c.normal,-speed), length = norm(slip)
    const axis = length ? scale(slip,-1/length) : zero
    const inv = 1/MASS+c.inverse, tangent = inv+RADIUS**2/INERTIA
    const budget = available(c,phase)
    return { c, axis, before, inv, tangent, limit:length/tangent, budget, load:0, grip:0 }
  })
  if (!rows.length) return 0
  if (rows.length>2) return 'unsupported contact set'
  if (rows[1]?.budget && !rows[0].budget) rows.reverse()
  for (let i=1; i<=256; i++) {
    let change = 0
    const next = normals(rows,relative)
    if (!next) return 'incompatible normals'
    function apply(c,d) {
      change = Math.max(change,norm(d))
      b.velocity = add(b.velocity,d,1/MASS)
      b.spin = add(b.spin,cross(c.arm,d),1/INERTIA)
      c.free = add(c.free,d,-c.inverse)
    }
    for (const [j,r] of rows.entries()) {
      apply(r.c,scale(r.c.normal,next[j]-r.load))
      r.load = next[j]
    }
    for (const r of rows) {
      const trial = r.grip-dot(relative(r.c),r.axis)/r.tangent
      const grip = Math.max(0,Math.min(r.c.friction*r.load,r.limit,trial))
      apply(r.c,scale(r.axis,grip-r.grip))
      r.grip = grip
    }
    if (change > 1e-13) continue
    for (const { c, axis, before, budget, load, grip } of rows) {
      const after = relative(c), mean = scale(add(before,after),.5)
      const speed = dot(after,c.normal)
      const normalWork = load*dot(mean,c.normal), frictionWork = grip*dot(mean,axis)
      const impulse = add(scale(c.normal,load),axis,grip)
      c[phase] = { load, grip, impulse, budget, normalWork,
        frictionWork, before:dot(before,c.normal), after:speed, slipAfter:dot(axis,after) }
      if (speed < -tol || (!budget && load > tol && Math.abs(speed)>tol)) return 'unresolved normal'
      if (frictionWork > tol || (grip > tol && dot(axis,after) > tol)) return 'active grip'
      if (normalWork > budget+tol || (budget && Math.abs(normalWork-budget)>tol)) return 'normal work'
    }
    return i
  }
  return 'impulse iteration limit'
}

const speed = (b,c) => dot(add(b.velocity,c.free,-1),c.normal)
function state(b,s) {
  return { ...s, arm:scale(s.normal,-RADIUS), free:s.velocity,
    approach:dot(add(s.velocity,b.velocity,-1),s.normal) }
}

function apply(b,set,phase,iterations) {
  const result = solvePhase(b,set,phase)
  if (typeof result === 'string') return result
  iterations.push(result)
  return null
}

// A separating neighbour cannot supply pressure. If the first projection
// closes it, solve the newly active set together, with no new strike.
function project(b,contacts,iterations,phases) {
  const closing = () => contacts.some(c=>speed(b,c)<-1e-11)
  for (const phase of phases) {
    if (!closing()) return null
    const error = apply(b,contacts.filter(c=>speed(b,c)<=tol),phase,iterations)
    if (error) return error
  }
  return closing() ? 'unsupported sustained compression' : null
}

// One simultaneously loaded set. This free response also supplies the
// frictionless joint-compression control. Never advance a recoiled pose.
export function recoil(incident, surfaces) {
  const b = { ...incident }, iterations = []
  const contacts = surfaces.map(s=>state(b,s))
  const fault = apply(b,contacts,'compression',iterations) ||
    apply(b,contacts.filter(c=>speed(b,c)<=tol),'release',iterations) ||
    project(b,contacts,iterations,['support','supportInduced'])
  return { fault, contacts, iterations, outgoing:fault ? null : b }
}

// At zero elapsed time, only approaching surfaces initiate compression.
// A resting neighbour can be loaded by their impulse. It earns a return
// only from that induced compression. Recheck both constraints afterwards.
function transmit(incident,surfaces) {
  if (surfaces.length>2) return { fault:'unsupported contact set',contacts:[],outgoing:null }
  const closing = c=>dot(add(incident.velocity,c.velocity,-1),c.normal)<0
  const incoming = surfaces.filter(closing)
  if (surfaces.length<2 || incoming.length!==1) return recoil(incident,surfaces)
  const first = recoil(incident,incoming)
  if (first.fault) return first
  const other = surfaces.find(c=>!closing(c))
  const second = state(first.outgoing,other)
  if (second.bounce!==undefined)
    second.restitution = second.approach*second.bounce<SETTLE_SPEED ? 0 : second.bounce
  second.induced = second.approach>0
  const { outgoing:b,iterations } = first
  const contacts = surfaces.map(c=>c===other ? second : first.contacts[0])
  const fault = second.induced && (apply(b,[second],'compression',iterations) ||
    apply(b,[second],'release',iterations) ||
    project(b,contacts,iterations,['support','supportInduced']))
  return { fault:fault || null, contacts,iterations,outgoing:fault ? null : b }
}

// Reinstating the measured path requires an explicit external impulse +J
// after the finite mass has received -J. A closing driver can exert an
// additional load. A single recovery can spend only the stored normal
// work of that load. Charge all pressure and its return to the driver.
export function resolve(incident, surfaces) {
  const solution = transmit(incident,surfaces)
  if (solution.fault) return solution
  const { contacts, iterations, outgoing:b } = solution
  const free = b.velocity
  const driven = contacts.map(c=>({ ...c, free:c.velocity, inverse:0 }))
  const error = project(b,driven,iterations,['bearing','bearingInduced']) ||
    (driven.some(c=>c.bearing || c.bearingInduced) &&
      apply(b,driven.filter(c=>speed(b,c)<=tol),'recovery',iterations))
  if (error) return { fault:'driver '+error, contacts, driven, iterations, outgoing:null }
  let motorWork = 0, boundaryWork = 0, work = 0, fault = null
  let roundoff = 0
  for (const [i,c] of contacts.entries()) {
    const { inverse } = c
    const phases = [c.compression,c.release,c.support,c.supportInduced].filter(Boolean)
    const j = phases.reduce((v,p)=>add(v,p.impulse),zero)
    const driver = dot(j,c.velocity)
    const reset = driver-inverse*dot(j,j)/2
    const resetRate = dot(add(free,c.velocity,-1),c.normal)
    const freeRate = dot(add(free,c.free,-1),c.normal)
    const prescribed = dot(add(b.velocity,c.velocity,-1),c.normal)
    const { bearing,bearingInduced,recovery } = driven[i]
    const loads = [bearing,bearingInduced,recovery].filter(Boolean)
    const extra = loads.reduce((a,p)=>a+dot(c.velocity,p.impulse),0)
    // An explicit lab acceptance bound, not a measured actuator capacity.
    // Do not finance new pressure from energy dissipated earlier.
    const allowance = inverse ? dot(c.velocity,c.velocity)/(2*inverse) : 0
    const required = Math.max(0,reset)+loads.reduce((a,p)=>a+Math.max(0,dot(c.velocity,p.impulse)),0)
    const pressure = loads.reduce((a,p)=>a+norm(p.impulse),0)
    const momentum = inverse ? norm(c.velocity)/inverse : 0
    Object.assign(c,{ impulse:j, driver, reset, prescribed, freeRate, resetRate, bearing,
      bearingInduced, recovery, extra, allowance, required, pressure, momentum })
    phases.push(...loads)
    for (const p of phases) work += p.normalWork+p.frictionWork
    motorWork += reset+extra
    boundaryWork += driver+extra
    if (prescribed < -tol) fault = 'prescribed surface closes'
    if (inverse && pressure > momentum+tol) fault = 'driver impulse budget'
    if (required > allowance+tol) fault = 'driver work budget'
    if (!inverse && Math.abs(b.velocity.z) < 1e-12 && phases.some(p=>p.load>0)) {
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
