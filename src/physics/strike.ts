import { add, cross, magnitude, dot, scaled, inertiaFactor, MASS, RADIUS, type Ball, type Swing, type Vec } from './types.ts'

// Provisional rig parameters. Effective striking mass translates without rotating.
// Spin is angular velocity in rad/s. The ball is a thin spherical shell.
const FOOT_MASS = 2.5
export { FOOT_MASS as footMass }
export const powered = Object.freeze({ rebound: .65, friction: .45 })
export const passive = Object.freeze({ rebound: .31, friction: .08 })
const INERTIA = inertiaFactor * MASS * RADIUS ** 2
const INV_MASS = 1 / FOOT_MASS + 1 / MASS

// Sweep the ball relative to a closing boot. Ground contacts omit height.
// The smaller root includes a grazing touch and avoids cancellation near zero.
export function bootCrossing(radius: number, x: number, y: number, dx: number, dy: number, z = 0, dz = 0) {
  const b = x*dx + y*dy + z*dz
  if (b >= 0) return Infinity
  const c = x*x + y*y + z*z - radius*radius
  if (c <= 0) return 0
  const disc = b*b - (dx*dx + dy*dy + dz*dz)*c
  return disc < 0 ? Infinity : c / (Math.sqrt(disc) - b)
}

function geometry(swing: Swing) {
  const { side, height } = swing
  const offset = Math.hypot(side, height)
  if (offset >= RADIUS) return null
  const az = swing.azimuth * Math.PI / 180
  const el = swing.elevation * Math.PI / 180
  const forward = { x: Math.cos(az)*Math.cos(el), y: Math.sin(az)*Math.cos(el), z: Math.sin(el) }
  const lateral = { x: -Math.sin(az), y: Math.cos(az), z: 0 }
  const up = cross(forward, lateral)
  // First intersection of the foot's line with the sphere, relative to its centre.
  const depth = Math.sqrt(RADIUS ** 2 - offset ** 2)
  const arm = add(scaled(forward, -depth), add(scaled(lateral, side), up, height))
  return { forward, normal: scaled(arm, -1 / RADIUS) }
}

/** Unit vector from first contact toward the centre, independent of relative speed. */
export function contactNormal(swing: Swing): Vec | null {
  return geometry(swing)?.normal ?? null
}

/** Instantaneous impact. Ground response belongs to the following motion step. */
export function strike(ball: Ball, swing: Swing): boolean {
  const hit = geometry(swing)
  if (!hit) return false
  return impact(ball, scaled(hit.forward, swing.speed), hit.normal)
}

/** Unit normal points from the boot into the ball at the instant of contact. */
export function impact(ball: Ball, footVelocity: Vec, normal: Vec, restitution: number = powered.rebound, friction: number = powered.friction) {
  const arm = scaled(normal, -RADIUS)
  const surface = add(ball.velocity, cross(ball.spin, arm))
  const relative = add(footVelocity, surface, -1)
  const closing = dot(relative, normal)
  if (closing <= 0) return false

  const normalImpulse = (1 + restitution) * closing / INV_MASS
  const slip = add(relative, normal, -closing)
  const slipSpeed = magnitude(slip)
  // Cancel slip if possible, capping the combined tangential impulse by Coulomb friction.
  const tangentMass = 1 / (INV_MASS + RADIUS ** 2 / INERTIA)
  const scale = slipSpeed ? Math.min(tangentMass, friction * normalImpulse / slipSpeed) : 0
  const impulse = add(scaled(normal, normalImpulse), slip, scale)
  ball.velocity = add(ball.velocity, impulse, 1 / MASS)
  ball.spin = add(ball.spin, cross(arm, impulse), 1 / INERTIA)
  return true
}
