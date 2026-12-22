// SI units, right-handed coordinates with Z up. In the pitch view +Y is
// towards the near sideline. Position.z is bottom-of-ball clearance.
export type Vec = { x: number; y: number; z: number }
export type Ball = { position: Vec; velocity: Vec; spin: Vec } // spin in rad/s
export type Environment = { wind: Vec; surface: 'dry' | 'slick' | 'slow' }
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
export const RADIUS = 0.11
export const GRAVITY = 9.81
