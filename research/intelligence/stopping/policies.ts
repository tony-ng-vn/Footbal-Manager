import { choose, predict, type Network } from '../../../src/pass-model.ts'
import { timingScores } from '../../../src/stopping.ts'

export type Mode = 'direct' | 'snapshot' | 'repeated'
export type Model = { mode: Mode, seed: number, epoch: number, weights: Network }
export type Frozen = {
  fixed: number
  models: Record<string, Model>
}

// Choose an approach slot from sightings only. The direct plan and snapshot
// never inspect a later sighting. No controller can revise a committed start.
export function decide({ mode, weights }: Model, x: number[][]) {
  if (mode === 'direct') {
    const scores = predict(weights, x[0])
    return scores.indexOf(Math.max(...scores))
  }
  for (let i = 0; i < x.length; i++) {
    if (choose(timingScores(weights, x[mode === 'snapshot' ? 0 : i], i)) === 0) return i
  }
  return x.length
}
