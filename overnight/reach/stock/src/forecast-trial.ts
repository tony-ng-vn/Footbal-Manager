import policy from '../research/intelligence/stopping/results/policy.json' with { type:'json' }
import { readPass, type Forecast } from './pass-forecast.ts'
import { passOptions, passStart } from './pass-scenarios.ts'
import { decisionTicks, recordPossession } from './possession.ts'
import { defenseFor, timingInput } from './stopping.ts'
import { TICK_HZ } from './types.ts'

export const variants = ['Watch #3', 'One look', 'Go now'] as const

export function forecastTrial(seed:number, mode:typeof variants[number]) {
  const reader = readPass(policy as Forecast)
  const looks:ReturnType<typeof reader.look>[] = []
  let index = 0, selected = 0
  const samples = recordPossession(passStart(seed), {
    ...passOptions(0,defenseFor(seed)),
    shouldStart(seen) {
      if (mode === 'Watch #3' || (mode === 'One look' && index === 0)) {
        const view = reader.look(timingInput(seen))
        looks.push(view)
        selected = view.start
      }
      return index++ === selected
    },
  })
  const choices = decisionTicks.map(tick => (tick/TICK_HZ).toFixed(2)+' s')
  return { samples, looks, choices, scores:null, selected }
}
