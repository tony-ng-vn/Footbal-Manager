import { OFFSET } from '../../possession.ts'
import { impact } from '../../physics/strike.ts'
import { DT } from '../../physics/types.ts'
import { contactDistance, running, type Belief, type Runner, type Point } from '../model.ts'
import { advance } from '../turf.ts'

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

// Estimate the earliest reachable point using the motor's speed and acceleration
// limits. A runner already moving down the passing lane needs less of a head start.
export function arrival(p: Runner, target: Point, reach = .55) {
  // Allow 55 cm for a controlled touch with a partly extended boot.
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

// Sample the swing every 0.1 m/s, on demand, with the match strike and
// dry turf. A stationary square hit has the same range in any direction.
const tracks: number[][] = []
const dry = { surface: 'dry', wind: { x: 0, y: 0, z: 0 } } as const
function track(index: number) {
  if (tracks[index]) return tracks[index]
  const zero = { x: 0, y: 0, z: 0 }
  const ball = { position: { ...zero }, velocity: { ...zero }, spin: { ...zero } }
  impact(ball, { ...zero, x: index / 10 }, { ...zero, x: 1 })
  const path = [0]
  while (ball.velocity.x > 0) {
    advance(ball, dry)
    path.push(ball.position.x)
  }
  tracks[index] = path
  return path
}

// Only model powered swings up to the motor's 12 m/s limit. This bounds
// the cache even when callers supply a continuous range of requests.
function delivery(swing: number) {
  if (!(swing > 0 && swing <= 12)) return
  const speed = 10 * swing, i = Math.floor(speed), mix = speed - i
  const slow = track(i), fast = mix ? track(i + 1) : slow
  const a = slow[slow.length - 1], b = fast[fast.length - 1]
  // Range varies nonlinearly with speed. Joining two measured stops
  // can overshoot. Use a third stop for the local second difference.
  let range = a
  if (mix) {
    const other = track(i ? i - 1 : i + 2)
    const curvature = other[other.length - 1] + (i ? b - 2 * a : a - 2 * b)
    range += mix * (b - a) - .5 * mix * (1 - mix) * curvature
  }
  // A fractional first step and impact rounding shift the stop slightly.
  // Reserve an empirical 5 ppm, at least 5 micrometres (research/phase1/reach).
  const limit = Math.max(0, range - 5e-6 * Math.max(1, range))
  return { slow, fast, mix, limit }
}

// Invert the measured distance at equal times. Hold the slower ball at
// rest if it stopped first. Only search within the estimated range.
function crossing({ slow, fast, mix }: NonNullable<ReturnType<typeof delivery>>, metres: number) {
  let lo = 0, hi = fast.length - 1
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    const x = slow[Math.min(mid, slow.length - 1)]
    if (x + mix * (fast[mid] - x) < metres) lo = mid + 1
    else hi = mid
  }
  return lo * DT
}

// Seconds from impact. A ball that stops short has no arrival time.
export function passTime(metres: number, swing: number) {
  const path = delivery(swing)
  if (path && metres >= 0 && metres <= path.limit) return crossing(path, metres)
}

// A receiver can come towards a ground pass. Find the first part of
// the lane they can meet after a step to recognise the delivery or
// recover from their own touch. Search the latter half in eighths.
// Use this only to assess a route. The receiver makes their own decision.
export function meetingPoint(from: Point, aim: Point, swing: number, receiver: Runner) {
  const path = delivery(swing)
  if (!path) return
  const length = distance(from, aim)
  if (!Number.isFinite(length)) return
  if (length === 0) return aim
  // If the aim is beyond range, also test the last moving part of the
  // lane. Leave room for rounding when converting back to world points.
  const direct = length <= path.limit
  const end = direct ? length : Math.max(0, path.limit - 1e-9)
  for (let part = .5; part <= 1; part += .125) {
    if (direct && part === 1) return aim
    const metres = part * end
    const f = direct ? part : metres / length
    const point = { x: from.x + f * (aim.x - from.x), y: from.y + f * (aim.y - from.y) }
    if (.2 + arrival(receiver, point) <= crossing(path, metres)) return point
  }
}

// Project nearby opposition onto each proposed ball path. Allow a player
// further down the lane more time to step across it.
export function danger(rivals: Seen[], from: Point, to: Point, pace: number, swing?: number) {
  const dx = to.x - from.x, dy = to.y - from.y
  const length = Math.hypot(dx, dy) || 1
  const path = swing === undefined ? undefined : delivery(swing)
  if (swing !== undefined && !path) return 1
  const limit = path ? Math.min(length, path.limit) : length
  let risk = 0
  for (const p of rivals) {
    const along = Math.max(0, Math.min(limit, ((p.x - from.x) * dx + (p.y - from.y) * dy) / length))
    if (path) {
      const point = { x: from.x + dx * along / length, y: from.y + dy * along / length }
      const margin = crossing(path, along) - arrival(p, point)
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
