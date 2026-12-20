// Check the existing forecast on its original development starts before
// considering any change to the decision after 100 or 200 ms.
import { readPass, type Forecast } from '../../../../src/pass-forecast.ts'
import { decisionTicks } from '../../../../src/possession.ts'
import { timingInput } from '../../../../src/stopping.ts'
import { pairedTrial } from '../comparison.ts'
import policy from '../results/policy.json' with { type: 'json' }
import { responses } from './panels.ts'

export function opportunities(seed: number, run: number) {
  const trial = pairedTrial(seed, run)
  const reader = readPass(policy as Forecast)
  const views: number[][] = []
  trial.live(seen => {
    const x = timingInput(seen)
    views.push(x)
    return views.length === 3 || reader.look(x).go
  })
  return [1, 2].map(slot => {
    const pending = slot < views.length
    const motion = pending && [4, 5].some(k => views[slot][k] !== views[0][k])
    const left = motion ? decisionTicks.slice(slot).map((_, i) => trial.fixed(i + slot).result) : []
    return {
      pending, motion,
      reception: left.some(r => r.received !== left[0].received),
      clean: left.some(r => r.clean !== left[0].clean),
    }
  })
}

if (import.meta.main) {
  const first = 110000, n = 800
  for (const [name, response] of Object.entries(responses)) {
    const rows = Array.from({ length: n }, (_, i) => opportunities(first + i, response(first + i)))
    for (const i of [0, 1]) {
      const count = (key: keyof typeof rows[number][number]) => rows.filter(row => row[i][key]).length
      console.log(JSON.stringify({ name, first, n, ms: 100 * (i + 1), pending: count('pending'),
        motion: count('motion'), reception: count('reception'), clean: count('clean') }))
    }
  }
}
