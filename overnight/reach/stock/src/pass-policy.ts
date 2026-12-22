import { recordPossession } from './possession.ts'
import { passStart, passOptions } from './pass-scenarios.ts'
import { choices, choose, passInput, predict, reflect, timings } from './pass-model.ts'
import Untrained from '../research/intelligence/checkpoints/untrained.json' with { type: 'json' }
import Early from '../research/intelligence/checkpoints/early.json' with { type: 'json' }
import Best from '../research/intelligence/checkpoints/best.json' with { type: 'json' }

const models = { Untrained, Early, Best }
export const stages = ['Rule', 'Untrained', 'Early', 'Best'] as const

export function passTrial(seed: number, stage: typeof stages[number]) {
  const start = passStart(seed)
  const scores = stage === 'Rule' ? null : predict(models[stage], reflect(passInput(start)))
  const selected = scores ? choose(scores) : 0
  const samples = recordPossession(start, passOptions(timings[selected]))
  return { samples, choices, scores, selected }
}
