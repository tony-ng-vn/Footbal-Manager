import { TICK_HZ } from '../types.ts'
import { arrival, danger, meetingPoint, gradedPassSwing, spaceNear } from '../small-match/perception/reach.ts'
import { distance, type Belief, type Direction, type Point } from '../small-match/model.ts'
import type { Ground } from './formation.ts'

type Offer = Point & { until: number }

export function opening(view: Belief, anchor: Point, sign: Direction, pitch: Ground,
  line: number | undefined, previous?: Offer): Offer | undefined {
  const { ball, self, others, tick } = view
  if (!ball || ball.age > .45) return
  const drift = previous ? distance(previous, anchor) : Infinity
  if (previous && tick < previous.until && drift <= 8) return previous
  if (distance(self, ball) > 27 || distance(anchor, ball) > 28) return
  const rivals = others.filter(p => p.team !== self.team)
  const ready = { ...self, vx: 0, vy: 0 }
  function cost(point: Point) {
    const length = distance(ball!, point)
    if (length < 5 || Math.abs(point.x) > pitch.length / 2 - 1 || Math.abs(point.y) > pitch.width / 2 - 1 ||
        (line !== undefined && point.x * sign > line - 1)) return Infinity
    // Balance travel time against the cost of leaving the assigned role.
    ready.x = point.x
    ready.y = point.y
    const swing = gradedPassSwing(length)
    const end = meetingPoint(ball!, point, swing, ready)
    // A nearby teammate can draw a marker into the receiving space.
    const space = spaceNear(others, self.team, point, 8)
    return (1 - space / 8) + danger(rivals, ball!, end, 7, swing) +
      distance(anchor, point) / 16 + .1 * arrival(self, point)
  }

  let best = anchor
  let value = cost(anchor)
  if (previous && drift < 8) {
    const keep = cost(previous)
    if (keep < value + .15) { best = previous; value = keep - .15 }
  }
  if (value > .3) for (const dx of [-4, 0, 4]) for (const dy of [-5, 0, 5]) {
    if (!dx && !dy) continue
    const point = { x: anchor.x + sign * dx, y: anchor.y + sign * dy }
    const score = cost(point)
    if (score + .05 < value) { best = point; value = score }
  }
  if (best !== anchor) return { x: best.x, y: best.y, until: tick + .4 * TICK_HZ }
}
