import { TICK_HZ } from '../types.ts'
import { DT, RADIUS, magnitude, type Ball } from '../physics/types.ts'
import { angle, wrap } from './angles.ts'
import { distance, limit, type Belief, type Direction, type Intent, type MarkedPitch, type Point, type Runner } from './model.ts'
import { danger } from './perception/reach.ts'

export const holdLimit = 8
const pace = (metres: number) => Math.min(17, 6 + .4 * metres)

// Select from fresh sightings. A covered lane can open again while the keeper
// has the ball. At the deadline clear upfield if no teammate is available.
export function distribute(view: Belief, sign: Direction, seconds: number): Intent {
  const { self, others } = view
  const target = { x: self.x, y: self.y }
  const opponents = others.filter(p => p.team !== self.team)
  let aim: Point | undefined, best = Infinity
  for (const p of others) {
    if (p.team !== self.team || p.age || (p.x - self.x) * sign <= 0) continue
    const metres = distance(self, p)
    if (metres > 32) continue
    const risk = danger(opponents, self, p, pace(metres))
    if (risk >= .5 || risk + metres / 100 >= best) continue
    best = risk + metres / 100
    aim = { x: p.x, y: p.y }
  }
  const facing = aim ? angle(self, aim) : sign === 1 ? 0 : Math.PI
  const ready = aim && Math.abs(wrap(facing - self.facing)) < .2 && Math.hypot(self.vx, self.vy) < 1
  const send = ready || seconds >= holdLimit - 1 / TICK_HZ
  return { action: send ? 'pass' : 'hold', swing: 0, facing, target, aim,
    reason: ready ? 'Throw to the open teammate.' : send ? 'Clear upfield before time expires.' : 'Secure the ball and look for an outlet.' }
}

// Gather at finite arm speed, keeping the grip inside the penalty area.
export function hold(ball: Ball, p: Runner, sign: Direction, pitch: MarkedPitch) {
  const end = pitch.length / 2
  const x = sign * Math.max(RADIUS - end, Math.min(p.x * sign + .35, pitch.boxDepth - end - RADIUS))
  const y = limit(p.y, pitch.boxWidth / 2 - RADIUS)
  const dx = x - ball.position.x, dy = y - ball.position.y, dz = .95 - ball.position.z
  const distanceToGrip = Math.hypot(dx, dy, dz)
  const fraction = distanceToGrip <= 5.4 * DT ? 1 : 5.4 * DT / distanceToGrip
  ball.position.x += dx * fraction
  ball.position.y += dy * fraction
  ball.position.z += dz * fraction
  ball.velocity = { x: dx * fraction / DT, y: dy * fraction / DT, z: dz * fraction / DT }
  return fraction === 1
}

export function release(ball: Ball, aim: Point | undefined, sign: Direction) {
  const dx = aim ? aim.x - ball.position.x : sign * 32, dy = aim ? aim.y - ball.position.y : 0
  const d = Math.hypot(dx, dy) || 1
  const speed = pace(d)
  ball.velocity = { x: speed * dx / d, y: speed * dy / d, z: Math.max(0, (d - 8) * .21) }
  return magnitude(ball.velocity)
}
