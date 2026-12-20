import { choose, forward, type Network } from '../../../src/pass-model.ts'
import { timingPrediction } from '../../../src/stopping.ts'
import { decisionTicks } from '../../../src/possession.ts'

export type Mode = 'direct' | 'snapshot' | 'repeated' | 'curve' | 'opening'
type Cue = 'current' | 'projected'
export type Model = { mode: Mode, seed: number, epoch: number, weights: Network, pace?: number[][], cue?: Cue }
export type Frozen = { fixed: number, models: Record<string, Model> }

// Same unopposed calibration and current-velocity projection as followup.py.
export function offset(x: number[], cue: Cue, pace?: number[][]) {
  if (cue === 'current') return 8 * x[3]
  if (!pace) throw new Error('A projected distance needs a kick calibration')
  const d = x[1] * 3
  const ix = Math.max(1, pace.findIndex(row => row[0] >= d))
  const [d0, t0] = pace[ix-1], [d1, t1, speed] = pace[ix]
  const kick = d >= pace.at(-1)![0] ? pace.at(-1)![1] : t0 + Math.max(0, (d-d0)/(d1-d0))*(t1-t0)
  const vx = 6 * x[4]
  const arrival = kick + Math.max(0, 20 * x[2] + vx * kick) / (speed - vx)
  return 8 * x[3] + arrival * 6 * x[5]
}

export function delay({ weights, mode, pace, cue }: Model, sight: number[], i: number) {
  const curve = mode === 'curve' || mode === 'opening'
  // Rank logits like the trainer. Display probabilities can saturate to a tie.
  if (!curve && mode !== 'direct') return choose(timingPrediction(weights, sight, i).logits)
  const x = curve ? [...sight, 1-i/(decisionTicks.length-1)] : sight
  const inputs = pace || cue ? [...x, offset(sight, cue ?? 'projected', pace)] : x
  const scores = forward(weights, inputs).logits.slice(0, decisionTicks.length-i)
  return scores.indexOf(Math.max(...scores))
}

// Only the current sighting is available to a fresh decision. Once an
// approach starts the scores at later times have no effect.
export function controller(model: Model) {
  let opening: number[]
  let plan: number
  return (x: number[], i: number) => {
    opening ??= x
    if (model.mode === 'direct' || model.mode === 'opening') {
      plan ??= delay(model, opening, 0)
      return i === plan
    }
    return delay(model, model.mode === 'snapshot' ? opening : x, i) === 0
  }
}

export function decide(model: Model, x: number[][]) {
  const slot = x.findIndex(controller(model))
  return slot < 0 ? x.length : slot
}
