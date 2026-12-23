import { advance } from './motion.ts'
import { strike } from './strike.ts'
import { DT, type Ball, type Environment, type Swing, type Vec } from './types.ts'

export const presets = {
  'Ground pass': { speed: 9, azimuth: 0, elevation: 0, side: 0, height: 0 },
  'Driven': { speed: 22, azimuth: 0, elevation: 6, side: 0, height: 0 },
  'Lofted': { speed: 18, azimuth: 0, elevation: 15, side: 0, height: -.045 },
  'Bending': { speed: 23, azimuth: 26, elevation: 10, side: .05, height: -.03 },
} satisfies Record<string, Swing>

export function magnitude(v: Vec) {
  return Math.hypot(v.x, v.y, v.z)
}

export interface Shot {
  frames: Ball[]
  bounces: number[]
  peak: number
  range: number
  end: 'Miss' | 'Pitch edge' | 'At rest' | 'Time limit'
}

/** Tick zero is immediately after the attempted strike. Stop at the first
 * sample at or beyond a boundary, retaining the regular 120 Hz sample grid. */
export function record(swing: Swing, env: Environment): Shot {
  const ball: Ball = {
    position: { x: -30, y: 0, z: 0 },
    velocity: { x: 0, y: 0, z: 0 },
    spin: { x: 0, y: 0, z: 0 },
  }
  const hit = strike(ball, swing)
  const shot: Shot = { frames: [ball], bounces: [], peak: 0, range: 0, end: 'Miss' }
  if (!hit) return shot
  shot.end = 'Time limit'
  for (let tick = 1; tick <= 20 / DT; tick++) {
    const last = shot.frames[tick - 1]
    const next = { position: { ...last.position }, velocity: { ...last.velocity }, spin: { ...last.spin } }
    const impact = advance(next, env)
    const { x, y, z } = next.position
    shot.frames.push(next)
    shot.peak = Math.max(shot.peak, z)
    shot.range = Math.hypot(x - ball.position.x, y - ball.position.y)
    if (Math.abs(x) >= 52.5 || Math.abs(y) >= 34) {
      shot.end = 'Pitch edge'
      break
    }
    // The last settling contact has no upward rebound.
    if (impact && next.velocity.z > 0) shot.bounces.push(tick)
    if (z === 0 && !magnitude(next.velocity) && !magnitude(next.spin)) {
      shot.end = 'At rest'
      break
    }
  }
  return shot
}
