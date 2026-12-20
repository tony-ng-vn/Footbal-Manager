// #7 has no reference to the opening, other players' actions or the clock.
import { TICK_HZ } from '../../../src/types.ts'
import { RADIUS } from '../../../src/physics/types.ts'
import { OFFSET } from '../../../src/possession.ts'
import { cos, sin } from '../../../src/small-match/angles.ts'
import { contactDistance, type Point } from '../../../src/small-match/model.ts'
import { bearing, gap, wrap, type Mind, type Track } from '../perception.ts'
import { receive, shift, type Lane } from '../players.ts'

export type Skills = {
  run?: boolean, flight?: boolean, brake?: boolean, follow?: boolean, offset?: number, rebound?: number,
}
const reach = OFFSET + .1 + RADIUS

// A prior over approach and travel speeds. A player with complete information
// also has to estimate how hard #8 will kick. No kick time or power is read.
// Solve 2 sqrt(d/a) + d/v = T for d, reserving time to decelerate.
export function meetingDepth(range: number, runUp: number) {
  const approachTime = .1 + Math.max(0, runUp - reach) / 2
  const T = approachTime + Math.max(0, range - reach) / 10
  const root = T / (Math.sqrt(1 / 7 + T / 10) + Math.sqrt(1 / 7))
  return Math.max(0, Math.min(root * root, 5, range - 1.7))
}

// First infer an approach line from simultaneous sightings. Replace that
// guess with the observed displacement of the travelling ball. A coarse
// peripheral fix cannot override a focused measurement of the flight.
export function readLine({ run = true, flight = true }: Skills = {}) {
  let lane: Lane | undefined, precise = false
  return ({ ball, passer }: Mind, home: Point) => {
    if (!ball) return
    if (!lane) {
      const origin = { x: ball.seen.x, y: ball.seen.y }
      const direct = bearing(origin, home)
      const cue = run && passer && passer.age === ball.age ? bearing(passer.seen, origin) : direct
      lane = { origin, course: Math.abs(wrap(cue - direct)) <= .5 ? cue : direct }
    }
    const travelled = gap(ball.seen, lane.origin)
    if (travelled > .3) {
      if (!flight) return
      const sharp = ball.seen.zone !== 'edge'
      if (sharp || (!precise && travelled > 2)) {
        lane = { origin: lane.origin, course: bearing(lane.origin, ball.seen) }
        precise ||= sharp
      }
    }
    return lane
  }
}

// Approximate the sideways component of the deflection from the remembered
// line and our own boot. Contact is felt, its normal and impulse are unknown.
function predictSide({ self }: Mind, lane: Lane, approaching: number) {
  const x = cos(lane.course), y = sin(lane.course)
  const boot = shift(self, self.facing, OFFSET)
  const miss = (boot.y - lane.origin.y) * x - (boot.x - lane.origin.x) * y
  if (Math.abs(miss) >= contactDistance) return 0
  const closing = approaching - self.vx * x - self.vy * y
  return -Math.max(0, closing) * miss / contactDistance
}

// Carry the ball after contact. A delayed image may still be of the incoming
// pass. Use the player's own touch and momentum until new motion is available.
function follow({ self }: Mind, ball: Track, lane: Lane, sinceTouch: number, side: number) {
  const speed = Math.hypot(ball.vx, ball.vy)
  const approaching = ball.vx * cos(lane.course) + ball.vy * sin(lane.course)
  if (sinceTouch <= ball.age && approaching > 1.8) {
    const pace = Math.hypot(self.vx, self.vy) + .06 * Math.min(12, speed)
    const forward = shift(self, self.facing, pace / 4)
    const target = side ? shift(forward, lane.course + Math.PI / 2, side / 4) : forward
    return { action: 'chase' as const, target, facing: self.facing,
      reason: 'Follow through while the last image still shows the incoming pass.', swing: 0 }
  }
  // Invert the walk and braking limits used by the existing motor to
  // request the observed pace. Keep the front of the boot near the ball.
  const lead = Math.max(.25, speed / 14.4)
  const aim = { x: ball.x + lead * ball.vx, y: ball.y + lead * ball.vy }
  const facing = bearing(self, ball)
  return { action: 'chase' as const, target: shift(aim, facing, -OFFSET - .1), facing,
    reason: 'Match the rolling ball.', swing: 0 }
}

export function anticipate(skills: Skills = {}): typeof receive {
  const estimate = readLine(skills)
  let step: number | undefined, last: Lane | undefined, after = 0
  let incoming = 0, side = 0
  return (mind, home, touched, response) => {
    const { ball, passer } = mind
    let lane: Lane | undefined
    if (!touched) {
      if (skills.brake !== false && ball && passer && step === undefined) {
        step = meetingDepth(gap(ball.seen, home), gap(ball.seen, passer.seen))
      }
      lane = estimate(mind, home)
      if (lane) last = lane
      if (skills.rebound && lane && ball) incoming = ball.vx * cos(lane.course) + ball.vy * sin(lane.course)
    } else if (skills.follow !== false && last) {
      const elapsed = after++ / TICK_HZ
      if (elapsed === 0 && skills.rebound) side = skills.rebound * predictSide(mind, last, incoming)
      if (ball) return follow(mind, ball, last, elapsed, side)
    }
    return receive(mind, home, touched, { step, offset: skills.offset ?? .045, ...response }, lane)
  }
}
