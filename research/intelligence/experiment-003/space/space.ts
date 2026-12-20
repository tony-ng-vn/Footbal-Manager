// The query deliberately accepts no seed, role, plan, clock or replay.
import { advance } from '../../../../src/physics/motion.ts'
import { DT, RADIUS, type Environment } from '../../../../src/physics/types.ts'
import { OFFSET, type Observation } from '../../../../src/possession.ts'

type Runner = Pick<Observation['self'], 'x' | 'y' | 'vx' | 'vy' | 'facing'>
type Sighting<T = Runner> = Pick<Observation, 'position' | 'velocity'> & { others: T[] }
const pitch: Environment = { surface: 'dry', wind: { x: 0, y: 0, z: 0 } }
// Estimates in SI units matching the private constants in src/possession.ts.
const speed = 6, acceleration = 9, turn = 6, contact = 0.10 + RADIUS

export function byDepth<T extends Runner>({ position: b, velocity: v, others }: Sighting<T>) {
  const depth = (p: T) => (p.x - b.x) * v.x + (p.y - b.y) * v.y
  return [...others].sort((a, b) => depth(a) - depth(b))
}

function track() {
  return { gap: Infinity, first: Infinity, closest: 0 }
}

function sample(path: ReturnType<typeof track>, gap: number, t: number) {
  if (gap < path.gap) {
    path.gap = gap
    path.closest = t
  }
  if (gap <= 0 && t < path.first) path.first = t
}

function runner(p: Runner) {
  const bx = OFFSET * Math.cos(p.facing), by = OFFSET * Math.sin(p.facing)
  const still = track(), coast = track(), reach = track()
  function update(x: number, y: number, t: number, rival?: Record<'still' | 'coast' | 'reach', ReturnType<typeof track>>) {
    const sx = x - p.x, sy = y - p.y
    const dx = sx - p.vx * t, dy = sy - p.vy * t
    const gap = Math.hypot(dx - bx, dy - by) - contact
    // A later chase beyond the first competing contact is a different race.
    if (!rival || t <= rival.still.first) sample(still, Math.hypot(sx - bx, sy - by) - contact, t)
    if (!rival || t <= rival.coast.first) sample(coast, gap, t)
    if (!rival || t <= rival.reach.first) {
      // With velocity updated first each substep, the sum of possible
      // displacements around coasting is a * dt^2 * n * (n + 1) / 2.
      const change = acceleration * t * (t + DT) / 2
      const rotation = 2 * OFFSET * Math.sin(Math.min(Math.PI, turn * t) / 2)
      sample(reach, Math.max(
        gap - change - rotation,
        Math.hypot(dx, dy) - change - OFFSET - contact,
        Math.hypot(sx, sy) - speed * t - OFFSET - contact,
      ), t)
    }
  }
  return { still, coast, reach, update }
}

export function race(seen: Sighting) {
  const [near, far] = byDepth(seen).map(runner)
  const ball = {
    position: { ...seen.position, z: 0 }, velocity: { ...seen.velocity, z: 0 },
    spin: { x: 0, y: 0, z: 0 },
  }
  for (let step = 0; step <= 2.5 / DT; step++) {
    if (step) advance(ball, pitch)
    const { x, y } = ball.position
    far.update(x, y, step * DT)
    near.update(x, y, step * DT, far)
  }
  function result(key: 'still' | 'coast' | 'reach') {
    const a = near[key], b = far[key]
    const winner = a.first < b.first ? 'near' : b.first < a.first ? 'far' : 'neither'
    return { ...a, farFirst: b.first, farClosest: b.closest, winner }
  }
  return { still: result('still'), coast: result('coast'), reach: result('reach') }
}

export type Race = ReturnType<typeof race>
