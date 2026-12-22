// A runner with momentum and a foot that can be placed.
// The body accelerates, brakes and turns within limits measured on real
// players. A leg can reach the ball beside or across the body, so a touch
// or pass no longer needs the whole body lined up behind the ball.
import { atan2, cos, sin } from './angles.ts'
import { DT, MASS, RADIUS } from '../physics/types.ts'
import { OFFSET } from '../possession.ts'
import { bootRadius, contactDistance, running, type Intent, type Point, type Runner } from './model.ts'
import { passive } from './rules/compression.ts'

export const continuous = { on: false }
// Shared by the motor and every estimate of reach.
export function setContinuous(on: boolean) {
  continuous.on = on
  running.acceleration = on ? 4.5 : 9
}

const wrap = (a: number) => atan2(sin(a), cos(a))
const clamp = (x: number, limit: number) => Math.max(-limit, Math.min(limit, x))

// Provisional limits, m/s^2. A runner pushes hardest from a standing start
// and has little left near top speed. Braking and cutting share the grip.
const drive = 5.6, brake = 6.2, grip = 6
const jerk = 60 // m/s^3, a new push takes about a tenth of a second
const spin = 45 // rad/s^2
export type Momentum = { ax: number, ay: number, turning: number, foot: Point }
export const still = (): Momentum => ({ ax: 0, ay: 0, turning: 0, foot: { x: OFFSET, y: 0 } })

export function run(p: Runner, intent: Intent, m: Momentum) {
  const { speed: top, turn } = running
  const dx = intent.target.x - p.x, dy = intent.target.y - p.y
  const d = Math.hypot(dx, dy)
  const exit = intent.exit ?? { x: 0, y: 0 }
  const leaving = Math.hypot(exit.x, exit.y)
  let ux = d ? dx / d : 0, uy = d ? dy / d : 0
  if (leaving > .1 && d > .05) {
    // Curve into the point so the runner leaves it already travelling
    // along the next line, instead of arriving, stopping and turning.
    const lead = Math.min(.45 * d, .3 * leaving) / leaving
    const x = dx - exit.x * lead, y = dy - exit.y * lead
    const length = Math.hypot(x, y) || 1
    ux = x / length
    uy = y / length
  }
  const forward = ux * cos(p.facing) + uy * sin(p.facing)
  const pace = Math.min(intent.pace ?? top, top * (.52 + .48 * Math.max(0, forward)))
  const through = Math.max(0, exit.x * ux + exit.y * uy)
  const want = Math.min(pace, Math.sqrt(through * through + 1.3 * brake * d * .75), through + d / .34)
  let vx = ux * want, vy = uy * want
  if (leaving > .1) {
    const blend = Math.max(0, 1 - d / .35)
    vx += (exit.x - vx) * blend
    vy += (exit.y - vy) * blend
  }
  let ax = (vx - p.vx) / .17, ay = (vy - p.vy) / .17
  const v = Math.hypot(p.vx, p.vy)
  // Compare the request with the current direction of travel.
  const tx = v > .3 ? p.vx / v : cos(p.facing), ty = v > .3 ? p.vy / v : sin(p.facing)
  let along = ax * tx + ay * ty, across = ay * tx - ax * ty
  const push = v > .3 ? drive * (1 - .8 * v / top) : drive * (.7 + .3 * Math.max(0, forward))
  const limit = along > 0 ? push : brake
  const load = Math.hypot(along / limit, across / grip)
  if (load > 1) { along /= load; across /= load }
  ax = along * tx - across * ty
  ay = along * ty + across * tx
  const cx = ax - m.ax, cy = ay - m.ay
  const change = Math.min(1, jerk * DT / (Math.hypot(cx, cy) || 1))
  m.ax += cx * change
  m.ay += cy * change
  p.vx += m.ax * DT
  p.vy += m.ay * DT
  const rate = clamp(wrap(intent.facing - p.facing) / .13, turn * (1 - .25 * v / top))
  m.turning += clamp(rate - m.turning, spin * DT)
  p.facing += m.turning * DT
}

// Comfortable reach of the playing foot around the hips.
const near = .16, far = .6, behind = 2.1
export function placeFoot(p: Runner, intent: Intent, m: Momentum) {
  let x = OFFSET, y = 0
  if (intent.foot) {
    const dx = intent.foot.x - p.x, dy = intent.foot.y - p.y
    const bearing = clamp(wrap(atan2(dy, dx) - p.facing), behind)
    const reach = Math.max(near, Math.min(far, Math.hypot(dx, dy)))
    x = reach * cos(bearing)
    y = reach * sin(bearing)
  }
  const cx = x - m.foot.x, cy = y - m.foot.y
  const step = Math.min(1, (intent.foot ? 6.5 : 3) * DT / (Math.hypot(cx, cy) || 1))
  m.foot.x += cx * step
  m.foot.y += cy * step
  const c = cos(p.facing), s = sin(p.facing)
  return { x: p.x + m.foot.x * c - m.foot.y * s, y: p.y + m.foot.x * s + m.foot.y * c }
}

export function reachable(p: Runner, point: Point) {
  const d = Math.hypot(point.x - p.x, point.y - p.y)
  return d < far && (d < near || Math.abs(wrap(atan2(point.y - p.y, point.x - p.x) - p.facing)) < behind)
}

const footMass = 2.5 // as in physics/strike.ts
const transfer = (1 + passive.rebound) / (1 + MASS / footMass)

// The surface and speed of the foot that would send a seen ball away at
// the wanted velocity. The player only knows the ball they observed.
// The collision itself still decides what the real ball does.
export function cushion(ball: Point & { vx: number, vy: number }, want: Point): NonNullable<Intent['surface']> | undefined {
  const x = want.x - ball.vx, y = want.y - ball.vy
  const change = Math.hypot(x, y)
  if (change < .25) return
  const nx = x / change, ny = y / change
  const closing = change / transfer
  return { nx, ny, vx: ball.vx + nx * closing, vy: ball.vy + ny * closing }
}

// The leg can turn a surface outward or draw back with the ball, but
// not swing faster than a controlled touch relative to the moving hips.
const touchSpeed = 5
export function present(p: Runner, surface: NonNullable<Intent['surface']>, side: Point) {
  const turn = wrap(atan2(surface.ny, surface.nx) - p.facing)
  // The ankle can angle the shoe, but it stays on its own side of the ball.
  const from = atan2(side.y, side.x)
  const angle = from + clamp(wrap(p.facing + clamp(turn, behind) - from), 1.2)
  const x = surface.vx - p.vx, y = surface.vy - p.vy
  const scale = Math.min(1, touchSpeed / (Math.hypot(x, y) || 1))
  return { normal: { x: cos(angle), y: sin(angle), z: 0 },
    foot: { x: p.vx + x * scale, y: p.vy + y * scale, z: 0 } }
}

// A moving ball keeps part of its own travel through a strike. Angle the
// swing so that the sum of the two goes where the player is aiming.
export function strikeLine(ball: Point & { vx: number, vy: number }, direction: number, swing: number) {
  let line = direction
  for (let i = 0; i < 4; i++) {
    const c = cos(line), s = sin(line)
    const along = ball.vx * c + ball.vy * s, across = (ball.vy * c - ball.vx * s) * .6
    const out = along + 1.41 * (swing - along)
    line -= wrap(line + atan2(across, out) - direction)
  }
  return direction + clamp(wrap(line - direction), .7)
}

export const strikeReach = 1.2 // radians either side of the hips
export const behindBall = (ball: Point, direction: number, gap = 0): Point =>
  ({ x: ball.x - (contactDistance + gap) * cos(direction), y: ball.y - (contactDistance + gap) * sin(direction) })
export { bootRadius, RADIUS }
