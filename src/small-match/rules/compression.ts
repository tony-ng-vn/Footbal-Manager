import { frameImpulse } from './frame.ts'
import { impact } from '../../physics/strike.ts'
import { RADIUS, type Ball, type Vec } from '../../physics/types.ts'

export type Constraint = { index: number, strike: boolean, foot: Vec, normal: Vec }
export const passive = { rebound: .31, friction: .08 }
// The powered contact uses the same coefficients as physics/strike.ts.
const powered = { rebound: .65, friction: .45 }
const zero = { x: 0, y: 0, z: 0 }
const add = (a: Vec, b: Vec, s = 1): Vec => ({ x: a.x + s*b.x, y: a.y + s*b.y, z: a.z + s*b.z })
const size = (v: Vec) => Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z))

type Response = { c?: Constraint, normal: Vec, v: Vec, w: Vec }

// Addition rounds after every term. A near tie can change last touch.
// Sum impulses before applying them to the incident motion. For larger
// groups pair the extremes on each axis. Reordering leaves the pairs
// intact and reversing an axis only reverses their signs.
function sum(list: Response[], field: 'v' | 'w') {
  if (list.length === 2) return add(list[0][field], list[1][field])
  function axis(key: keyof Vec) {
    const values = list.map(p => p[field][key]).sort((a, b) => a - b)
    let result = 0, lo = 0, hi = values.length - 1
    while (lo < hi) result += values[lo++] + values[hi--]
    return lo === hi ? result + values[lo] : result
  }
  return { x: axis('x'), y: axis('y'), z: axis('z') }
}

// Resolve a cluster of contacts at one instant. Each boot sees the incident
// ball plus all OTHER impulses. Update from the same previous velocities
// so opposite kicks can cancel without either side getting the last word.
export function coupled(initial: Ball, constraints: Constraint[], fixed: Vec[] = []) {
  const boots = constraints.map(c => ({ c, normal: c.normal, v: zero, w: zero }))
  const walls = fixed.map(normal => ({ normal, v: zero, w: zero }))
  const list: Response[] = [...boots, ...walls]
  let v = initial.velocity, w = initial.spin
  // Relax the simultaneous proposals. This slow path only runs when at
  // least two feet touch. Bound its work even for coincident boot centres.
  const weight = 1.8 / list.length
  for (let i = 0; i < 192 * list.length; i++) {
    let residual = 0
    for (const p of list) {
      const trial = { position: initial.position, velocity: add(v, p.v, -1), spin: add(w, p.w, -1) }
      if (p.c) impact(trial, p.c.foot, p.normal, 0, p.c.strike ? powered.friction : passive.friction)
      else frameImpulse(trial, p.normal, 0)
      const dv = add(trial.velocity, v, -1), dw = add(trial.spin, w, -1)
      residual = Math.max(residual, size(dv), RADIUS * size(dw))
      p.v = add(p.v, dv, weight)
      p.w = add(p.w, dw, weight)
    }
    v = add(initial.velocity, sum(list, 'v'))
    w = add(initial.spin, sum(list, 'w'))
    if (residual < 1e-7) break
  }
  // Compress first, then return a common fraction of those impulses.
  // Independent restitution targets can create energy in a trapped ball.
  // A second elastic return against an already loaded wall would drive
  // the ball straight back into it. Sustain the compression instead.
  const loaded = walls.some(p => size(p.v) > 1e-7)
  const e = loaded ? 0 : constraints.every(c => c.strike) ? powered.rebound : passive.rebound
  const velocity = add(v, add(v, initial.velocity, -1), e)
  const spin = add(w, add(w, initial.spin, -1), e)
  const changes = boots.map(({ c, v }) => ({ ...c, change: add(v, v, e) }))
  return { ball: { position: initial.position, velocity, spin }, changes }
}
