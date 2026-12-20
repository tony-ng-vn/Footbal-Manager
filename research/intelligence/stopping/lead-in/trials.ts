import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readPass, type Forecast } from '../../../../src/pass-forecast.ts'
import { passOptions } from '../../../../src/pass-scenarios.ts'
import { compareApproaches, decisionTicks, finishPossession, type Sample, type World } from '../../../../src/possession.ts'
import { defenseFor, trainingRuns } from '../../../../src/stopping.ts'
import { outcome } from '../../../../src/timing-traces.ts'
import { TICK_HZ } from '../../../../src/types.ts'
import policy from '../results/policy.json' with { type: 'json' }
import { opening } from './opening.ts'
import { responses } from './panels.ts'

const methods = ['position', 'early', 'recent', 'velocity']
type Query = { phase: string, first: number, n: number, brake?: boolean, choices?: Record<string, number[]> }

function score(end: Sample, slot: number) {
  const { received, clean, kickTime } = outcome(end)
  const quick = received && kickTime !== null && end.frame.tick / TICK_HZ <= kickTime + 2
  return [slot, received, clean, quick] as const
}

function play(world: World, ticks: number, selected: number[]) {
  // A negative value describes a screen already in progress at release.
  const options = passOptions(0, Math.max(0, ticks))
  const reader = readPass(policy as Forecast)
  let index = -1
  const live = finishPossession(world, { ...options, shouldStart(seen) {
    index++
    return reader.shouldStart(seen)
  } })
  const forecast = score(live, index)
  const slots = [...new Set([0, 1, ...selected])].sort((a, b) => a - b)
  const { ends } = compareApproaches(world, options, slots.map(i => decisionTicks[i]))
  assert.equal(ends.length, slots.length)
  const results = new Map(slots.map((slot, i) => [slot, score(ends[i], slot)]))
  if (results.has(index)) assert.deepEqual(forecast, results.get(index))
  return { ticks, immediate: results.get(0), wait: results.get(1), forecast,
    ...Object.fromEntries(methods.map((name, i) => [name, results.get(selected[i])])) }
}

export function block(query: Query & { phase: 'score' }): Record<string, ReturnType<typeof play>>[]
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
    const selected = methods.map(k => choices![k][i])
    if (brake) return { braking: play(world, prior - 4, selected) }
    return Object.fromEntries(Object.entries(responses).map(([name, run]) =>
      [name, play(world, run(seed), selected)]))
  })
}

if (import.meta.main) console.log(JSON.stringify(block(JSON.parse(readFileSync(0, 'utf8')))))
