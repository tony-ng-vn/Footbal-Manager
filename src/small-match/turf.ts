import { advance as flight, spinDecay } from '../physics/motion.ts'
import { DT, GRAVITY, MASS, RADIUS, type Ball, type Environment } from '../physics/types.ts'

// Same thin shell and provisional turf settings as the frozen 2v1 experiments.
const K = 2 / 3
const SHARE = K / (1 + K)
const DRAG = .5 * 1.225 * Math.PI * RADIUS ** 2 * .24 / MASS
const turf = {
  dry:   { friction: .55, rolling: 1.05 },
  slick: { friction: .32, rolling: .70 },
  slow:  { friction: .68, rolling: 1.55 },
}

// A free interval within a match physics step. Flight still resolves its own landing.
export function advance(ball: Ball, env: Environment, h = DT): boolean {
  const { position: p, velocity: v, spin: w } = ball
  if (p.z > 0 || v.z !== 0) return flight(ball, env, h)
  if (h <= 0) return false
  const { friction, rolling } = turf[env.surface]
  const limit = friction * GRAVITY * h
  const sx = v.x - RADIUS * w.y, sy = v.y + RADIUS * w.x
  const slip = Math.sqrt(sx * sx + sy * sy)

  // Estimate drag at mid-slide. Compare the impulse needed to remove slip
  // after drag with the available grip. Both are impulses per unit mass.
  const half = Math.min(SHARE, .5 * limit / (slip || 1))
  const x = v.x - half * sx, y = v.y - half * sy
  const d = DRAG * Math.sqrt(x * x + y * y) * h
  const dx = x * d / (1 + d), dy = y * d / (1 + d)
  const need = SHARE * Math.sqrt((sx - dx) ** 2 + (sy - dy) ** 2)
  const sliding = need > limit
  // Interpolate to the first zero of (required impulse minus grip).
  // Static friction opposing drag on a rolling ball consumes no sliding time.
  const f = sliding ? 1 : slip ? SHARE * slip / (SHARE * slip + (limit - need)) : 0
  const scale = sliding ? SHARE * limit / need : SHARE
  const ix = scale * (sx - f * dx), iy = scale * (sy - f * dy)
  const vx = v.x - f * dx - ix, vy = v.y - f * dy - iy
  p.x += (v.x + vx) * f * h / 2
  p.y += (v.y + vy) * f * h / 2
  if (sliding) {
    v.x = vx
    v.y = vy
    w.x -= iy / (K * RADIUS)
    w.y += ix / (K * RADIUS)
  } else {
    // Roll for the entire remaining time or until stopped. Split rolling
    // resistance around quadratic drag with both mass and spin inertia.
    const speed = Math.sqrt(vx * vx + vy * vy)
    const t = Math.min(h * (1 - f), speed / rolling)
    const loss = .5 * rolling * t
    const mid = speed - loss
    const end = t >= speed / rolling ? 0 : Math.max(0, mid / (1 + DRAG * mid * t / (1 + K)) - loss)
    const ratio = speed ? end / speed : 0
    v.x = vx * ratio
    v.y = vy * ratio
    w.x = v.y ? -v.y / RADIUS : 0
    w.y = v.x / RADIUS
    p.x += (vx + v.x) * t / 2
    p.y += (vy + v.y) * t / 2
  }
  w.z *= spinDecay(2.4, h)
  if (Math.abs(w.z) < 1e-3) w.z = 0
  return false
}
