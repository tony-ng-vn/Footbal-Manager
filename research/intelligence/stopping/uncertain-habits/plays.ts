import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { passOptions, passStart } from '../../../../src/pass-scenarios.ts'
import { decisionTicks, recordPossession } from '../../../../src/possession.ts'
import { outcome } from '../../../../src/timing-traces.ts'
import { diagrams } from '../../../experiments/plays.ts'
import { series } from './series.ts'

// Read examples chosen in episode order. Recheck the remembered observations
// as well as the two physical outcomes before drawing either path.
const result = JSON.parse(readFileSync(0, 'utf8'))
const html: Record<string, string> = {}
for (const [setting, ref] of [['persistent', 'neutral'], ['independent', 'before']] as const) {
  for (const kind of ['rescue', 'loss']) {
    const saved = result.examples[setting][kind]
    if (!saved) continue
    const { first, attempt, history } = saved
    const index = (first - result.first) / 16
    assert(Number.isInteger(index) && index >= 0 && index < result.episodes)
    assert(Number.isInteger(attempt) && attempt > 0 && attempt <= 16)
    const rows = series(first, 1)[0].intermediate[setting]
    assert.deepEqual(history, rows.slice(0, attempt), 'The recorded decisions did not reproduce')
    const decision = rows[attempt - 1]
    const opening = passStart(first + attempt - 1)
    function show(name: typeof ref | 'mixed', received: boolean) {
      const slot = decision[name][0]
      const samples = recordPossession(opening, passOptions(decisionTicks[slot], decision.ticks))
      assert.equal(outcome(samples.at(-1)!).received, received)
      return samples
    }
    const label = (key: typeof ref | 'mixed') =>
      key[0].toUpperCase() + key.slice(1) + ' / ' + decision[key][0] * 100 + ' ms'
    html[setting + '-' + kind] = diagrams(show(ref, kind === 'loss'), show('mixed', kind === 'rescue'),
      [label(ref), label('mixed')])
  }
}
console.log(JSON.stringify(html))
