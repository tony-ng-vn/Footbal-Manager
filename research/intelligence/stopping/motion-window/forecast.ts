import assert from 'node:assert/strict'
import type { Point, Runner } from '../../../../src/small-match/model.ts'

type Rival = Pick<Runner, 'id' | 'x' | 'y' | 'vx' | 'vy'>
export const seconds = .25
export const recent = .05, earlier = .20
// Frozen in the protocol. Check these against the archived motor before play.
export const limits = Object.freeze({ speed: 6, acceleration: 9 })
type Velocity = Pick<Rival, 'vx' | 'vy'>

function limit(vx: number, vy: number, maximum: number) {
  const speed = Math.hypot(vx, vy)
  const scale = speed > maximum ? maximum / speed : 1
  return { vx: vx * scale, vy: vy * scale }
}

// An interval's mean velocity is at its midpoint under constant acceleration.
// Return a mean for the next interval, without altering the player's tracks.
export function combined(short: Velocity, long: Velocity, horizon = seconds) {
  assert(Number.isFinite(horizon) && horizon >= 0)
  const { vx, vy } = short
  if (Math.hypot(vx, vy) > limits.speed) return { vx, vy }
  const separation = (earlier - recent) / 2
  const dt = (horizon + recent) / 2
  const a = limit((vx - long.vx) / separation, (vy - long.vy) / separation, limits.acceleration)
  return limit(vx + dt * a.vx, vy + dt * a.vy, limits.speed)
}

// Use the whole segment, including both endpoints. Keep the gap in metres
// before applying any of the score's clipping or normalization.
export function clearance(a: Point, b: Point, players: Point[]) {
  const dx = b.x - a.x, dy = b.y - a.y
  const length2 = dx * dx + dy * dy
  return Math.min(...players.map(p => {
    const u = length2 ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / length2 : 0
    const t = Math.max(0, Math.min(1, u))
    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy))
  }))
}

export function projectLane(a: Point, b: Point, late: Rival[], early: Rival[], horizon = seconds) {
  const point = ({ x, y }: Point) => ({ x, y })
  const project = (p: Rival) => ({ x: p.x + horizon * p.vx, y: p.y + horizon * p.vy })
  const ids = late.map(p => p.id)
  assert.ok(ids.length && new Set(ids).size === ids.length)
  assert.deepEqual(early.map(p => p.id), ids)
  assert.deepEqual(early.map(point), late.map(point))
  const both = late.map((p, i) => project({ ...p, ...combined(p, early[i], horizon) }))
  const points = { combined: both, early: early.map(project), late: late.map(project) }
  const prediction = { a: point(a), b: point(b), ids, combined: clearance(a, b, points.combined),
    early: clearance(a, b, points.early), late: clearance(a, b, points.late), still: clearance(a, b, late) }
  return { prediction, points }
}

export function forecast(a: Point, b: Point, late: Rival[], early: Rival[], horizon = seconds) {
  return projectLane(a, b, late, early, horizon).prediction
}

// The later frame is never a decision input.
export function score(prediction: ReturnType<typeof forecast>, players: (Point & { id: string })[]) {
  const { a, b, ids, early, late, still, combined } = prediction
  const future = players.filter(p => ids.includes(p.id))
  assert.equal(new Set(future.map(p => p.id)).size, ids.length, 'Missing paired rival')
  return { early, late, still, combined, actual: clearance(a, b, future) }
}
