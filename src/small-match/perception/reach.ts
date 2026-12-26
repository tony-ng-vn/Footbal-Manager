import { OFFSET } from '../../possession.ts'
import { atan2, cos, sin } from '../angles.ts'
import { contactDistance, running, type Belief, type Runner, type Point } from '../model.ts'

type Seen = Belief['others'][number]
const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y)

// Estimate time for the incoming ball to close the gap to the front
// boot at the current relative speed. Used for posture and attention.
// The half-metre per second floor treats a slow approach as far away.
export function receptionTime(self: Runner, ball: NonNullable<Belief['ball']>, speed: number) {
  const ux = ball.vx / speed, uy = ball.vy / speed
  const gap = (self.x - ball.x) * ux + (self.y - ball.y) * uy - (OFFSET + contactDistance)
  const closing = speed - self.vx * ux - self.vy * uy
  return Math.max(0, gap) / Math.max(.5, closing)
}

// Metres for a controlled touch with a partly extended boot.
const controlReach = .55

// Even a full sprint from the first instant cannot cover more ground.
// Leave a nanometre for rounding so arrival decides close calls.
export function beyondReach(p: Point, target: Point, seconds: number) {
  const radius = controlReach + running.speed * seconds + 1e-9
  const dx = target.x - p.x, dy = target.y - p.y
  return dx * dx + dy * dy > radius * radius
}

// Estimate the earliest reachable point using the motor's speed and acceleration
// limits. A runner already moving down the passing lane needs less of a head start.
export function arrival(p: Runner, target: Point, reach = controlReach) {
  // Use zero reach when estimating travel of the body to a plant.
  const d = distance(p, target)
  if (d <= reach) return 0
  const speed = ((target.x - p.x) * p.vx + (target.y - p.y) * p.vy) / d
  const run = d - reach
  const { acceleration, speed: limit } = running
  const accelerate = (Math.sqrt(speed * speed + 2 * acceleration * run) - speed) / acceleration
  const toLimit = (limit - speed) / acceleration
  return accelerate <= toLimit ? accelerate : toLimit + (run - (limit + speed) * toLimit / 2) / limit
}

// Requested boot speed (m/s) for a ground pass. Add power with range
// up to a firm ordinary strike. Receivers use the same expectation.
export function passSwing(metres: number) {
  return Math.min(11, 3.2 + .43 * metres)
}

// A player's estimate from square strikes on dry turf, not a ball update.
// Swing in m/s. Initial travel is about 1.4 times that speed. The second
// term (2.8 m/s^2) approximates slowing over an ordinary ground pass.
// A firm 11 m/s swing takes about 1.8 s for 18 m, almost 4 s for 30 m.
export function passTime(metres: number, swing: number) {
  return metres / swing * (.7 + 2.8 * metres / (swing * swing))
}

// A player's estimate of an oblique strike on dry turf, not a ball update.
// Returns the angle (radians) from the line of contact, boot centre to ball
// centre, to the departing ball. Square on, the ball leaves along that line
// at about 1.4 times the swing (m/s). A swing across the line drags the ball
// with about .37 of its sideways speed. A rolling ball keeps about .63 of
// its own speed across the line and gives up about .4 of it along.
export function deflection(ball: { vx: number, vy: number }, line: number, direction: number, swing: number) {
  const across = ball.vy * cos(line) - ball.vx * sin(line), along = ball.vx * cos(line) + ball.vy * sin(line)
  return atan2(.37 * swing * sin(direction - line) + .63 * across, 1.4 * swing * cos(direction - line) - .4 * along)
}

// A receiver can come towards a ground pass. Find the first part of
// the lane they can meet after a step to recognise the delivery or
// recover from their own touch. Search the latter half in eighths.
// Use this only to assess a route. The receiver makes their own decision.
export function meetingPoint(from: Point, aim: Point, swing: number, receiver: Runner) {
  const length = distance(from, aim)
  for (let part = .5; part < 1; part += .125) {
    const point = { x: from.x + part * (aim.x - from.x), y: from.y + part * (aim.y - from.y) }
    if (.2 + arrival(receiver, point) <= passTime(part * length, swing)) return point
  }
  return aim
}

// Project nearby opposition onto each proposed ball path. Allow a player
// further down the lane more time to step across it.
export function danger(rivals: Seen[], from: Point, to: Point, pace: number, swing?: number, checkReceiver = false) {
  const dx = to.x - from.x, dy = to.y - from.y
  const length = Math.hypot(dx, dy) || 1
  let risk = 0
  for (const p of rivals) {
    const along = Math.max(0, Math.min(length, ((p.x - from.x) * dx + (p.y - from.y) * dy) / length))
    if (swing) {
      const crossing = { x: from.x + dx * along / length, y: from.y + dy * along / length }
      const lane = passTime(along, swing) - arrival(p, crossing)
      // A defender late at the nearest crossing can still race the receiver.
      const margin = checkReceiver ? Math.max(lane, passTime(length, swing) - arrival(p, to)) : lane
      // A race within about a stride either way is uncertain. Use the
      // observed motion once, in arrival, and discount old sightings.
      risk = Math.max(risk, Math.min(1, .5 + 1.6 * margin) / (1 + p.age))
      continue
    }
    const time = along / pace
    const lead = Math.min(.35, time)
    const gap = Math.hypot(p.x + p.vx * lead - from.x - dx * along / length,
      p.y + p.vy * lead - from.y - dy * along / length)
    risk = Math.max(risk, (1 - gap / (1.4 + 1.5 * time)) / (1 + p.age))
  }
  return risk
}

// The equal-alert point from the paired pass experiment. Rescale odds
// once after taking the strongest race, preserving impossible and certain risks.
export function passDanger(rivals: Seen[], from: Point, to: Point, swing: number) {
  const risk = danger(rivals, from, to, 7, swing, true)
  const anchor = .8006613417516653
  return risk / (risk + (1 - risk) * anchor / (1 - anchor))
}
