import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { passOptions } from '../../../../src/pass-scenarios.ts'
import { compareApproaches, decisionTicks } from '../../../../src/possession.ts'
import { defenseFor, trainingRuns } from '../../../../src/stopping.ts'
import { outcome } from '../../../../src/timing-traces.ts'
import { playOpening } from '../opening_trials.ts'
import { opening } from './opening.ts'
import { responses } from './panels.ts'

const methods = ['position', 'early', 'recent', 'velocity']
type Query = { phase: string, first: number, n: number, brake?: boolean, choices?: Record<string, number[]> }

export function block(query: Query & { phase: 'score' }): Record<string, ReturnType<typeof playOpening>>[]
export function block(query: Query): unknown[]
export function block({ first, n, phase, brake = false, choices }: Query) {
  assert(Number.isInteger(first) && first >= 0 && Number.isInteger(n) && n > 0 && first + n <= 2**32)
  assert(typeof brake === 'boolean')
  if (phase === 'score') {
    assert(choices && Object.keys(choices).length === methods.length)
    for (const key of methods) {
      const slots = choices[key]
      assert(Array.isArray(slots) && slots.length === n &&
        slots.every(i => Number.isInteger(i) && i >= 0 && i < decisionTicks.length), 'Invalid start for ' + key)
    }
  } else {
    assert(!choices && (phase === 'views' || (phase === 'practice' && !brake)))
  }
  return Array.from({ length: n }, (_, i) => {
    const seed = first + i
    const prior = brake ? defenseFor(seed, [0, 1, 2, 3]) : 4
    const { world, sights } = opening(seed, prior)
    if (phase === 'views') return sights
    if (phase === 'practice') {
      const labels = trainingRuns.map(run => {
        const { ends } = compareApproaches(world, passOptions(0, run))
        assert.equal(ends.length, decisionTicks.length)
        return ends.map(end => Number(outcome(end).received))
      })
      return { sights, labels }
    }
    const selected = Object.fromEntries(methods.map(k => [k, choices![k][i]]))
    if (brake) return { braking: playOpening(world, prior - 4, selected, 100) }
    return Object.fromEntries(Object.entries(responses).map(([name, run]) =>
      [name, playOpening(world, run(seed), selected, 100)]))
  })
}

if (import.meta.main) console.log(JSON.stringify(block(JSON.parse(readFileSync(0, 'utf8')))))
