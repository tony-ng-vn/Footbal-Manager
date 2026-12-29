import { dryPitch, GRAVITY, RADIUS, type Ball } from '../../physics/types.ts'
import { TICK_HZ } from '../../types.ts'
import { advance } from '../turf.ts'
import { substeps, type Belief } from '../model.ts'

export type Sample = Ball['position'] & { tick: number }
const spin = (x: number, y: number) => ({ x: -y / RADIUS, y: x / RADIUS, z: 0 })

export function rollingBall({ x, y, vx, vy }: NonNullable<Belief['ball']>): Ball {
  return { position: { x, y, z: 0 }, velocity: { x: vx, y: vy, z: 0 }, spin: spin(vx, vy) }
}

// Estimate motion from consecutive sightings. The sensor reports average velocity.
export function estimateBall(ball: NonNullable<Belief['ball']>, samples: Sample[]): Ball | undefined {
  const a = samples.at(-3), b = samples.at(-2), c = samples.at(-1)
  if (ball.age || !b || !c || c.tick !== b.tick + 1) return
  const position = { x: c.x, y: c.y, z: c.z }
  const { vx: x, vy: y } = ball
  if (c.z > 0) {
    const z = (c.z - b.z) * TICK_HZ - GRAVITY / (2 * TICK_HZ)
    return { position, velocity: { x, y, z }, spin: spin(0, 0) }
  }
  if (!a || a.tick !== b.tick - 1) return
  const u = (b.x - a.x) * TICK_HZ, v = (b.y - a.y) * TICK_HZ
  function predict(rolling: boolean) {
    const trial = { position: { ...position }, velocity: { x: u, y: v, z: 0 },
      spin: rolling ? spin(u, v) : spin(0, 0) }
    for (let i = 0; i < substeps; i++)
      advance(trial, dryPitch)
    return { ...trial, error: Math.hypot(trial.velocity.x - x, trial.velocity.y - y) }
  }
  const roll = predict(true), skid = predict(false)
  const best = roll.error <= skid.error ? roll : skid
  // Use modeled deceleration for half a tick to avoid counting a recent kick twice.
  const vx = x + (best.velocity.x - u) / 2, vy = y + (best.velocity.y - v) / 2
  return { position, velocity: { x: vx, y: vy, z: 0 }, spin: best === roll ? spin(vx, vy) : best.spin }
}
