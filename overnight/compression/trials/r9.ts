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
const dot = (a: Vec, b: Vec) => a.x*b.x + a.y*b.y + a.z*b.z

type Response = { c?: Constraint, normal: Vec, v: Vec, w: Vec, minimum: number }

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
  const boots = constraints.map(c => ({ c, normal: c.normal, v: zero, w: zero, minimum: 0 }))
  const walls = fixed.map(normal => ({ normal, v: zero, w: zero, minimum: 0 }))
  const list: Response[] = [...boots, ...walls]
  let v = initial.velocity, w = initial.spin
  const weight = Math.min(1, 1.8 / list.length)
  // A fixed face cannot recoil, so opposing impulses converge more slowly.
  const limit = 192 * list.length * (walls.length ? 2 : 1)
  function solve() {
    let tolerance = 0
    for (let i = 0; i < limit; i++) {
      let residual = 0
      for (const p of list) {
        const trial = { position: initial.position, velocity: add(v, p.v, -1), spin: add(w, p.w, -1) }
        if (p.c) {
          // Normal impulse is proportional to closing speed. Impose its
          // lower bound in speed units so impact still owns mass and grip.
          const foot = p.c.foot
          const extra = p.minimum ? Math.max(0, p.minimum - dot(add(foot, trial.velocity, -1), p.normal)) : 0
          impact(trial, extra ? add(foot, p.normal, extra) : foot, p.normal, 0,
            p.c.strike ? powered.friction : passive.friction)
        } else frameImpulse(trial, p.normal, 0)
        const dv = add(trial.velocity, v, -1), dw = add(trial.spin, w, -1)
        residual = Math.max(residual, size(dv), RADIUS * size(dw))
        p.v = add(p.v, dv, weight)
        p.w = add(p.w, dw, weight)
      }
      v = add(initial.velocity, sum(list, 'v'))
      w = add(initial.spin, sum(list, 'w'))
      if (!i) tolerance = 1e-10 * Math.min(1, residual)
      if (residual <= tolerance) break
    }
  }
  solve()
  // A loaded frame sustains compression. Otherwise return a common
  // fraction of the normal loads and let friction solve for total slip.
  // A boot unloaded at compression may still have to catch the rebound.
  if (!walls.some(p => size(p.v) > 1e-7)) {
    for (const p of boots) {
      const other = add(v, p.v, -1)
      p.minimum = Math.max(0, dot(add(p.c.foot, other, -1), p.normal))
    }
    // Share the total normal return in proportion to compression.
    // A vanishing support then has vanishing influence on the rebound.
    const load = (strike: boolean) => boots.filter(p => p.c.strike === strike)
      .map(p => p.minimum).sort((a, b) => a - b).reduce((a, b) => a + b, 0)
    const kick = load(true), touch = load(false)
    if (kick + touch > 0) {
      const e = (powered.rebound * kick + passive.rebound * touch) / (kick + touch)
      for (const p of boots) p.minimum *= 1 + e
      solve()
    }
  }
  const changes = boots.map(({ c, v }) => ({ ...c, change: v }))
  return { ball: { position: initial.position, velocity: v, spin: w }, changes }
}
