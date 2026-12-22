import { TICK_HZ } from '../types.ts'
import { arrival, danger, meetingPoint, passSwing } from '../small-match/perception/reach.ts'
import type { Belief, Direction, Point } from '../small-match/model.ts'
import type { Ground } from './formation.ts'

type Offer = Point & { until: number }
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

// Compare a few positions around the assigned role, using only what this
// runner can see. A distant outlet keeps the width or pins the last line.
export function opening(view: Belief, anchor: Point, sign: Direction, pitch: Ground,
  line: number | undefined, previous?: Offer): Offer | undefined {
  const { ball, self, others, tick } = view
  if (!ball || ball.age > .45 || distance(self, ball) > 27 || distance(anchor, ball) > 28) return
  const rivals = others.filter(p => p.team !== self.team)
  const ready = { ...self, vx: 0, vy: 0 }
  function cost(point: Point) {
    const length = distance(ball!, point)
    if (length < 5 || Math.abs(point.x) > pitch.length / 2 - 1 || Math.abs(point.y) > pitch.width / 2 - 1 ||
        (line !== undefined && point.x * sign > line - 1)) return Infinity
    // Estimate the lane if I settle here and can step towards the pass.
    // Travel to the pocket costs time, and leaving the role costs shape.
    ready.x = point.x
    ready.y = point.y
    const swing = passSwing(length)
    const end = meetingPoint(ball!, point, swing, ready)
    if (!end) return Infinity
    // Leave enough room for a receiving stride and a turn. A teammate
    // closer than a short passing distance also draws a marker here.
    let space = 8
    for (const p of others) if (p.team === self.team)
      space = Math.min(space, distance(p, point) + 2 * p.age)
    return (1 - space / 8) + danger(rivals, ball!, end, 7, swing) +
      distance(anchor, point) / 16 + .1 * arrival(self, point)
  }

  let best = anchor
  let value = cost(anchor)
  if (previous && distance(previous, anchor) < 8) {
    const keep = cost(previous)
    // Give the current run a small advantage over an equally open lane.
    if (keep < value + .15) { best = previous; value = keep - .15 }
  }
  // Stay within a short run of the role, with more freedom across the lane.
  if (value > .3) for (const dx of [-4, 0, 4]) for (const dy of [-5, 0, 5]) {
    if (!dx && !dy) continue
    const point = { x: anchor.x + sign * dx, y: anchor.y + sign * dy }
    const score = cost(point)
    if (score + .05 < value) { best = point; value = score }
  }
  if (best !== anchor) return { x: best.x, y: best.y, until: tick + .4 * TICK_HZ }
}
