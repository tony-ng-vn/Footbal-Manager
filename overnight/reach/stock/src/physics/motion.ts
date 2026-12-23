import { DT, GRAVITY, MASS, RADIUS, type Ball, type Environment } from './types.ts'

// SI units. Approximate an inflated ball as a thin spherical shell (I = k m R²).
// These are initial tuning values for a flat pitch, not measured turf data.
const K = 2 / 3
const AIR = 0.5 * 1.225 * Math.PI * RADIUS ** 2 / MASS
const DRAG = AIR * 0.24
const TURF = {
  dry:   { restitution: 0.60, friction: 0.55, rolling: 1.05 },
  slick: { restitution: 0.63, friction: 0.32, rolling: 0.70 },
  slow:  { restitution: 0.49, friction: 0.68, rolling: 1.55 },
}

// Native exp can differ in the last bit on a partial flight. That spin
// feeds the grip impulse on landing. At 120 Hz the largest exponent in
// a match is 2.4/s * DT = .02. For that interval the neglected term
// is at most .02^8 / 8! < 7e-19. Keep long lab steps on the full curve.
export function spinDecay(rate: number, seconds: number) {
  const x = -rate * seconds
  if (Math.abs(x) > .02) return Math.exp(x)
  // Carry the rounding error from 1+x into the smaller terms. This
  // matters for near-halfway results at short landing intervals.
  const first = 1 + x
  const residual = x - (first - 1)
  const rest = 1/2 + x * (1/6 + x * (1/24 + x * (1/120 + x * (1/720 + x/5040))))
  return first + (residual + x*x * rest)
}

// Coulomb impulse per kg at the bottom of the ball. Cap at zero slip so that
// friction cannot reverse the contact velocity. Return unused impulse capacity.
function grip({ velocity: v, spin: w }: Ball, limit: number): number {
  const sx = v.x - RADIUS * w.y
  const sy = v.y + RADIUS * w.x
  const slip = Math.hypot(sx, sy)
  if (!slip) return limit
  const impulse = Math.min(limit, slip * K / (1 + K))
  const dx = -impulse * sx / slip
  const dy = -impulse * sy / slip
  v.x += dx
  v.y += dy
  w.x += dy / (K * RADIUS)
  w.y -= dx / (K * RADIUS)
  return limit - impulse
}

function ground(ball: Ball, env: Environment, h: number) {
  const { position: p, velocity: v, spin: w } = ball
  const turf = TURF[env.surface]
  const x = v.x, y = v.y
  // Neglect ground-level wind and lift. Apply still-air drag before grip.
  const drag = 1 + DRAG * Math.hypot(x, y) * h
  v.x /= drag
  v.y /= drag
  const friction = turf.friction * GRAVITY
  const rollingTime = grip(ball, friction * h) / friction
  if (rollingTime > 0) {
    const speed = Math.hypot(v.x, v.y)
    const factor = speed ? Math.max(0, 1 - turf.rolling * rollingTime / speed) : 0
    v.x *= factor
    v.y *= factor
    w.x = v.y ? -v.y / RADIUS : 0
    w.y = v.x / RADIUS
  }
  w.z *= spinDecay(2.4, h)
  if (Math.abs(w.z) < 1e-3) w.z = 0
  p.x += (x + v.x) * h / 2
  p.y += (y + v.y) * h / 2
}

// Constant acceleration within each flight substep. Resolve the descending
// plane crossing analytically, then integrate the unused fraction of this tick.
export function advance(ball: Ball, env: Environment, duration = DT): boolean {
  const { position: p, velocity: v, spin: w } = ball
  const { wind } = env
  let bounced = false
  let remaining = duration
  while (remaining > 0) {
    if (p.z <= 0 && v.z === 0) {
      ground(ball, env, remaining)
      break
    }
    const x = v.x - wind.x, y = v.y - wind.y, z = v.z - wind.z
    const speed = Math.hypot(x, y, z)
    const mx = w.y * z - w.z * y
    const my = w.z * x - w.x * z
    const mz = w.x * y - w.y * x
    // Lift coefficient = 0.8 × transverse spin ratio, capped at 0.28.
    const lift = AIR * Math.min(0.8 * RADIUS, 0.28 * speed ** 2 / (Math.hypot(mx, my, mz) || 1))
    const ax = lift * mx - DRAG * speed * x
    const ay = lift * my - DRAG * speed * y
    const az = lift * mz - DRAG * speed * z - GRAVITY
    let h = remaining
    // Strong lift can turn a descent into a climb before the step ends.
    const probe = az > 0 && v.z < 0 ? Math.min(h, -v.z / az) : h
    const hit = p.z + (v.z + az * probe / 2) * probe <= 0
    if (hit) {
      const down = Math.sqrt(Math.max(0, v.z ** 2 - 2 * az * p.z))
      h = Math.min(h, v.z < 0 ? 2 * p.z / (down - v.z) : (down + v.z) / -az)
    }
    p.x += (v.x + ax * h / 2) * h
    p.y += (v.y + ay * h / 2) * h
    p.z += (v.z + az * h / 2) * h
    v.x += ax * h
    v.y += ay * h
    v.z += az * h
    const fade = spinDecay(.12, h)
    w.x *= fade
    w.y *= fade
    w.z *= fade
    remaining -= h
    if (hit) {
      bounced = true
      p.z = 0
      const turf = TURF[env.surface]
      const rebound = -v.z * turf.restitution
      // Treat roughly one centimetre of rebound or less as a settling impact.
      const next = rebound < 0.45 ? 0 : rebound
      grip(ball, turf.friction * (next - v.z))
      v.z = next
    }
  }
  return bounced
}
