// SI units, right-handed coordinates with Z up. In the pitch view +Y is
// towards the near sideline. Position.z is bottom-of-ball clearance.
export type Vec = { x: number; y: number; z: number }
export const axes = Object.freeze(['x', 'y', 'z'] as const)
export const magnitude = (v: Vec) => Math.hypot(v.x, v.y, v.z)
export const dot = (a: Vec, b: Vec) => a.x*b.x + a.y*b.y + a.z*b.z
export const scaled = (v: Vec, s: number): Vec => ({ x: s*v.x, y: s*v.y, z: s*v.z })
export const add = (a: Vec, b: Vec, s = 1): Vec => ({ x: a.x + s*b.x, y: a.y + s*b.y, z: a.z + s*b.z })
export const cross = (a: Vec, b: Vec): Vec =>
  ({ x: a.y*b.z - a.z*b.y, y: a.z*b.x - a.x*b.z, z: a.x*b.y - a.y*b.x })

export type Ball = { position: Vec; velocity: Vec; spin: Vec } // spin in rad/s
export function stationary({ x, y }: Pick<Vec, 'x' | 'y'>): Ball {
  return { position: { x, y, z: 0 }, velocity: { x: 0, y: 0, z: 0 }, spin: { x: 0, y: 0, z: 0 } }
}

export function copyBall(ball: Ball): Ball {
  return { position: { ...ball.position }, velocity: { ...ball.velocity }, spin: { ...ball.spin } }
}

export type Environment = { wind: Vec; surface: 'dry' | 'slick' | 'slow' }
export const dryPitch: Environment = Object.freeze({ surface: 'dry', wind: Object.freeze({ x: 0, y: 0, z: 0 }) })
// Speed in m/s, angles in degrees, transverse offsets in metres.
export type Swing = {
  speed: number
  azimuth: number
  elevation: number
  side: number
  height: number
}
export const DT = 1 / 120
export const MASS = 0.43
export const inertiaFactor = 2 / 3 // thin shell, I = k m R^2
export const RADIUS = 0.11
export const GRAVITY = 9.81
