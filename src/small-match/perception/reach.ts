import { copyBall, dryPitch, DT, type Ball } from '../../physics/types.ts'
import { advance } from '../turf.ts'
import { sprintTime } from './sprint.ts'
import { atan2, cos, sin } from '../angles.ts'
import { OFFSET, between, contactDistance, distance, limits, outfield, type Belief, type Runner, type Point } from '../model.ts'

type Seen = Belief['others'][number]

// Discount stale tracks by walking distance in space estimates and half their age in races.
export const observedGap = (p: Seen, point: Point) => distance(p, point) + 2 * p.age
export const observedArrival = (p: Seen, point: Point) => arrival(p, point) + .5 * p.age

export function spaceNear(others: Seen[], team: Runner['team'], point: Point, radius: number) {
  for (const p of others) if (p.team === team) radius = Math.min(radius, observedGap(p, point))
  return radius
}

// Time to the front boot at the observed closing speed, with a floor for near-parallel motion.
export function receptionTime(self: Runner, ball: NonNullable<Belief['ball']>, speed: number) {
  const ux = ball.vx / speed, uy = ball.vy / speed
  const gap = (self.x - ball.x) * ux + (self.y - ball.y) * uy - (OFFSET + contactDistance)
  const closing = speed - self.vx * ux - self.vy * uy
  return Math.max(0, gap) / Math.max(.5, closing)
}

// Metres for a controlled touch with a partly extended boot.
const controlReach = .55

// Even for fast inferred motion the capped arrival time is run / limit
// plus (limit - speed)^2 / (2 * acceleration * limit). Leave a rounding margin.
export function beyondReach(p: Runner, target: Point, seconds: number) {
  const radius = controlReach + (p.race ?? limits(p)).speed * seconds + 1e-9
  const dx = target.x - p.x, dy = target.y - p.y
  return dx * dx + dy * dy > radius * radius
}

export function arrival(p: Runner, target: Point, reach = controlReach) {
  // Use zero reach when estimating travel of the body to a plant.
  const d = distance(p, target)
  if (d <= reach) return 0
  const speed = ((target.x - p.x) * p.vx + (target.y - p.y) * p.vy) / d
  const run = d - reach
  if (p.race) return sprintTime(p.race, speed, run)
  const { acceleration, speed: limit } = limits(p)
  const accelerate = (Math.sqrt(speed * speed + 2 * acceleration * run) - speed) / acceleration
  const toLimit = (limit - speed) / acceleration
  return accelerate <= toLimit ? accelerate : toLimit + (run - (limit + speed) * toLimit / 2) / limit
}

// Requested boot speed in m/s for a ground pass.
export function passSwing(metres: number) {
  return Math.min(11, 3.2 + .43 * metres)
}

// D3.2 square strikes on dry turf, sampled at 1 m. Shorten the baseline
// travel time progressively up to 25 m, then keep the 6 / 8.91 time ratio.
// The uncapped original request is a floor until the pass limit binds.
const graded = [
  0, 3.667, 4.126, 4.605, 5.091, 5.586, 6.09, 6.603, 7.128, 7.663,
  8.21, 8.77, 9.342, 9.927, 10.525, 11.138, 11.765, 12.408, 13.066, 13.296,
  13.454, 13.613, 13.77, 13.927, 14.082, 14.234
]
function requestAt(m: number) {
  return graded[m] ?? Math.min(outfield.passSpeed, 3.2 + .43 * m)
}

export function gradedPassSwing(metres: number) {
  const i = Math.floor(metres), low = requestAt(i)
  return low + (metres - i) * (requestAt(i + 1) - low)
}

// Dry turf estimate from square strikes. The quadratic term accounts for slowing over distance.
export function passTime(metres: number, swing: number) {
  return metres / swing * (.7 + 2.8 * metres / (swing * swing))
}

// One lazy flight per candidate, shared by the receiver, defenders and scorer.
// Keep the analytic fallback for distances beyond the predicted roll.
export function passClock(launch: Ball, swing: number) {
  const ball = copyBall(launch)
  const distances = [0]
  let stopped = false
  return (metres: number) => {
    if (metres <= 0) return 0
    while (distances.at(-1)! < metres) {
      if (stopped || distances.length > 18 / DT) return passTime(metres, swing)
      advance(ball, dryPitch)
      const d = distance(launch.position, ball.position)
      if (d <= distances.at(-1)!) stopped = true
      else distances.push(d)
    }
    let lo = 0, hi = distances.length - 1
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1
      if (distances[mid] < metres) lo = mid
      else hi = mid
    }
    return (lo + (metres - distances[lo]) / (distances[hi] - distances[lo])) * DT
  }
}

type Clock = (metres: number) => number

// Estimated departure angle from the boot-to-ball normal for an oblique strike on dry turf.
export function deflection(ball: { vx: number, vy: number }, line: number, direction: number, swing: number) {
  const across = ball.vy * cos(line) - ball.vx * sin(line), along = ball.vx * cos(line) + ball.vy * sin(line)
  return atan2(.37 * swing * sin(direction - line) + .63 * across, 1.4 * swing * cos(direction - line) - .4 * along)
}

// Allow a step to react or recover before meeting a pass in the second half of its path.
export function meetingPoint(from: Point, aim: Point, swing: number, receiver: Runner, clock?: Clock) {
  const length = distance(from, aim)
  for (let part = .5; part < 1; part += .125) {
    const point = between(from, aim, part)
    if (.2 + arrival(receiver, point) <= (clock?.(part * length) ?? passTime(part * length, swing))) return point
  }
  return aim
}

export function danger(rivals: Seen[], from: Point, to: Point, pace: number, swing?: number, checkReceiver = false, clock?: Clock) {
  const dx = to.x - from.x, dy = to.y - from.y
  const length = Math.hypot(dx, dy) || 1
  let risk = 0
  for (const p of rivals) {
    const along = Math.max(0, Math.min(length, ((p.x - from.x) * dx + (p.y - from.y) * dy) / length))
    if (swing) {
      const crossing = { x: from.x + dx * along / length, y: from.y + dy * along / length }
      const lane = (clock?.(along) ?? passTime(along, swing)) - arrival(p, crossing)
      // A defender late at the nearest crossing can still race the receiver.
      const margin = checkReceiver ? Math.max(lane, (clock?.(length) ?? passTime(length, swing)) - arrival(p, to)) : lane
      // Arrival already accounts for motion. Discount stale sightings separately.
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

// Calibrate the strongest race once using the paired pass experiment's equal-alert odds.
export function passDanger(rivals: Seen[], from: Point, to: Point, swing: number, clock?: Clock) {
  const risk = danger(rivals, from, to, 7, swing, true, clock)
  const anchor = .8006613417516653
  return risk / (risk + (1 - risk) * anchor / (1 - anchor))
}
