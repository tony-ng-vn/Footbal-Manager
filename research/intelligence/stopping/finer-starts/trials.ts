import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { passInput, reflect } from '../../../../src/pass-model.ts'
import { passStart } from '../../../../src/pass-scenarios.ts'
import { decisionTicks } from '../../../../src/possession.ts'
import { trainingRuns } from '../../../../src/stopping.ts'
import { TICK_HZ } from '../../../../src/types.ts'
import { trace } from '../cadence/cadence.ts'
import { responses } from '../lead-in/panels.ts'
import { playOpening } from '../opening_trials.ts'

const methods = ['fine', 'masked', 'coarse']
type Query = { phase: string, first: number, n: number, choices?: Record<string, number[]> }

export function block(query: Query & { phase: 'score' }): Record<string, ReturnType<typeof playOpening>>[]
export function block(query: Query): unknown[]
export function block({ first, n, phase, choices }: Query) {
  assert(Number.isInteger(first) && first >= 0 && Number.isInteger(n) && n > 0 && first + n <= 2**32)
  if (phase === 'score') {
    assert(choices && Object.keys(choices).length === methods.length)
    for (const name of methods) {
      const starts = choices[name]
      assert(Array.isArray(starts) && starts.length === n && starts.every(t =>
        Number.isInteger(t) && t >= 0 && t <= TICK_HZ && (name === 'fine' || decisionTicks.includes(t))),
      'Invalid start for ' + name)
    }
  } else {
    assert(choices === undefined && (phase === 'views' || phase === 'practice'))
  }
  return Array.from({ length: n }, (_, i) => {
    const seed = first + i, world = passStart(seed)
    if (choices) {
      const selected = Object.fromEntries(methods.map(name => [name, choices[name][i]]))
      return Object.fromEntries(Object.entries(responses).map(([name, run]) =>
        [name, playOpening(world, run(seed), selected, 50)]))
    }
    const sights = reflect(passInput(world))
    if (phase === 'views') return sights
    const labels = trainingRuns.map(run => {
      const row = trace(world, run)
      assert.deepEqual(row.x[0], sights)
      return row.received
    })
    return { sights, labels }
  })
}

if (import.meta.main) console.log(JSON.stringify(block(JSON.parse(readFileSync(0, 'utf8')))))
