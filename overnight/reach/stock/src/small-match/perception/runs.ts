import { TICK_HZ } from '../../types.ts'
import type { Belief, Runner } from '../model.ts'

// Learn how far a teammate typically continues along an observed run.
// Use pairs of actual sightings half a second apart, never extrapolated positions,
// contact labels or outcomes. Each observer keeps a separate estimate per runner.
export function runMemory() {
  const samples = new Map<string, { tick: number, start: Runner }>()
  const continuation = new Map<string, number>()
  return { samples, continuation }
}

export function makeRunReader({ samples, continuation } = runMemory()) {
  const horizon = .5
  return ({ self, tick, others, restart }: Belief): ReadonlyMap<string, number> => {
    if (restart) samples.clear()
    else for (const p of others) {
      if (p.team !== self.team || p.age) continue
      const sample = samples.get(p.id)
      if (sample) {
        const elapsed = (tick - sample.tick) / TICK_HZ
        if (elapsed < horizon) continue
        if (elapsed === horizon) {
          const { x, y, vx, vy } = sample.start
          const progress = ((p.x - x) * vx + (p.y - y) * vy) / (horizon * (vx * vx + vy * vy))
          const prior = continuation.get(p.id) ?? 1
          continuation.set(p.id, .75 * prior + .25 * Math.max(0, Math.min(1, progress)))
        }
        samples.delete(p.id)
      }
      if (Math.hypot(p.vx, p.vy) > 1) samples.set(p.id, { tick, start: { ...p } })
    }
    return continuation
  }
}
