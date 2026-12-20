import assert from 'node:assert/strict'
import type { Point, Runner } from '../../../../src/small-match/model.ts'

type Rival = Pick<Runner, 'id' | 'x' | 'y' | 'vx' | 'vy'>
export const seconds = .25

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

export function forecast(a: Point, b: Point, late: Rival[], early: Rival[]) {
  const point = ({ x, y }: Point) => ({ x, y })
  const project = (p: Rival) => ({ x: p.x + seconds * p.vx, y: p.y + seconds * p.vy })
  const ids = late.map(p => p.id)
  assert.ok(ids.length && new Set(ids).size === ids.length)
  assert.deepEqual(early.map(p => p.id), ids)
  assert.deepEqual(early.map(point), late.map(point))
  return { a: point(a), b: point(b), ids, early: clearance(a, b, early.map(project)),
    late: clearance(a, b, late.map(project)), still: clearance(a, b, late) }
}

// The later frame is never a decision input.
export function score(prediction: ReturnType<typeof forecast>, players: (Point & { id: string })[]) {
  const { a, b, ids, early, late, still } = prediction
  const future = players.filter(p => ids.includes(p.id))
  assert.equal(new Set(future.map(p => p.id)).size, ids.length, 'Missing paired rival')
  return { early, late, still, actual: clearance(a, b, future) }
}
