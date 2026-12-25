import { GRAVITY, RADIUS, type Ball } from '../../physics/types.ts'
import { TICK_HZ } from '../../types.ts'
import { substeps } from '../engine.ts'
import { advance } from '../turf.ts'
import type { Belief } from '../model.ts'

export type Sample = Ball['position'] & { tick: number }
const spin = (x: number, y: number) => ({ x: -y / RADIUS, y: x / RADIUS, z: 0 })

// Infer motion only across uninterrupted sightings. The sensor gives us the
// average horizontal velocity since the previous look, not instantaneous speed.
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
      advance(trial, { surface: 'dry', wind: { x: 0, y: 0, z: 0 } })
    return { ...trial, error: Math.hypot(trial.velocity.x - x, trial.velocity.y - y) }
  }
  const roll = predict(true), skid = predict(false)
  const best = roll.error <= skid.error ? roll : skid
  // Advance half a tick of modeled deceleration. Extrapolating the measured
  // difference directly could apply a recent kick twice.
  const vx = x + (best.velocity.x - u) / 2, vy = y + (best.velocity.y - v) / 2
  return { position, velocity: { x: vx, y: vy, z: 0 }, spin: best === roll ? spin(vx, vy) : best.spin }
}
