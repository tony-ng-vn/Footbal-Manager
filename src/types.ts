// Provisional observation format. Tick rate refers to snapshots, not contact substeps.
export const TICK_HZ = 20

export interface Scenario {
  id: string
  name: string
  description: string
  /** Horizontal framing target, metres. */
  viewWidth: number
}

// The pitch centre is (0, 0), +x attacks right, +y points toward the near touchline.
export interface Player {
  id: string
  team: 0 | 1
  number: number
  keeper: boolean
  x: number
  y: number
  /** Radians from +x toward +y. */
  facing: number
  /** Ground speed in m/s when available, for cosmetic gait only. */
  speed?: number
}

export interface Frame {
  tick: number
  players: Player[]
  /** z is the clearance between the ball and the turf in metres. */
  ball: { x: number; y: number; z: number }
}
