// Regenerate a saved episode and draw the two actual decisions at the same scale.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { passOptions, passStart } from '../../../../src/pass-scenarios.ts'
import { decisionTicks, recordPossession } from '../../../../src/possession.ts'
import { outcome } from '../../../../src/timing-traces.ts'
import { diagrams } from '../../../experiments/plays.ts'
import { series } from './series.ts'

const result = JSON.parse(readFileSync(0, 'utf8'))
const drawings: Record<string, string> = {}
for (const [name, ref] of [['before', 'neutral'], ['through', 'before']] as const) {
  for (const key of ['rescue', 'loss']) {
    const example = result.examples[name][key]
    if (!example) continue
    const { first, attempt, history } = example
    const index = (first - result.first) / 16
    assert(Number.isInteger(index) && index >= 0 && index < result.episodes)
    assert(Number.isInteger(attempt) && attempt >= 1 && attempt <= 16)
    const played = series(first, 1)[0].intermediate.persistent
    assert.deepEqual(history, played.slice(0, attempt), 'The recorded observations did not reproduce')
    const row = played[attempt - 1]
    const world = passStart(first + attempt - 1)
    function replay(slot: number, expected: boolean) {
      const frames = recordPossession(world, passOptions(decisionTicks[slot], row.ticks))
      assert.equal(outcome(frames.at(-1)!).received, expected)
      return frames
    }
    const baseline = replay(row[ref][0], key === 'loss')
    const observer = replay(row[name][0], key === 'rescue')
    const label = (policy: typeof ref | typeof name) =>
      policy[0].toUpperCase() + policy.slice(1) + ' / ' + row[policy][0] * 100 + ' ms'
    drawings[name + '-' + key] = diagrams(baseline, observer, [label(ref), label(name)])
  }
}
console.log(JSON.stringify(drawings))
