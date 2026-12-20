import { choose, predict, type Network } from '../../../src/pass-model.ts'
import { timingScores } from '../../../src/stopping.ts'
import { decisionTicks } from '../../../src/possession.ts'

export type Mode = 'direct' | 'snapshot' | 'repeated' | 'curve' | 'opening'
export type Model = { mode: Mode, seed: number, epoch: number, weights: Network, pace?: number[][] }
export type Frozen = { fixed: number, models: Record<string, Model> }

// Same unopposed calibration and current-velocity projection as followup.py.
function offset(x: number[], pace: number[][]) {
  const d = x[1] * 3
  const ix = Math.max(1, pace.findIndex(row => row[0] >= d))
  const [d0, t0] = pace[ix-1], [d1, t1, speed] = pace[ix]
  const kick = d >= pace.at(-1)![0] ? pace.at(-1)![1] : t0 + Math.max(0, (d-d0)/(d1-d0))*(t1-t0)
  const vx = 6 * x[4]
  const arrival = kick + Math.max(0, 20 * x[2] + vx * kick) / (speed - vx)
  return 8 * x[3] + arrival * 6 * x[5]
}

export function delay({ weights, mode, pace }: Model, sight: number[], i: number) {
  const curve = mode === 'curve' || mode === 'opening'
  if (!curve && mode !== 'direct') return choose(timingScores(weights, sight, i))
  const x = curve ? [...sight, 1-i/(decisionTicks.length-1)] : sight
  if (pace) x.push(offset(sight, pace))
  const scores = predict(weights, x).slice(0, decisionTicks.length-i)
  return scores.indexOf(Math.max(...scores))
}

// Only the current sighting is available to a fresh decision. Once an
// approach starts the scores at later times have no effect.
export function decide(model: Model, x: number[][]) {
  if (model.mode === 'direct' || model.mode === 'opening') return delay(model, x[0], 0)
  for (let i = 0; i < x.length; i++) {
    if (delay(model, x[model.mode === 'snapshot' ? 0 : i], i) === 0) return i
  }
  return x.length
}
