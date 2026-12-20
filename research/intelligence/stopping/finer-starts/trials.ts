import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readPass, type Forecast } from '../../../../src/pass-forecast.ts'
import { passInput, reflect } from '../../../../src/pass-model.ts'
import { passOptions, passStart } from '../../../../src/pass-scenarios.ts'
import { compareApproaches, decisionTicks, finishPossession, type Sample, type World } from '../../../../src/possession.ts'
import { timingInput, trainingRuns } from '../../../../src/stopping.ts'
import { outcome } from '../../../../src/timing-traces.ts'
import { TICK_HZ } from '../../../../src/types.ts'
import { trace } from '../cadence/cadence.ts'
import { responses } from '../lead-in/panels.ts'
import policy from '../results/policy.json' with { type: 'json' }

const methods = ['fine', 'masked', 'coarse']
type Query = { phase: string, first: number, n: number, choices?: Record<string, number[]> }

// Use physical ticks for every method, including the live reader's 100 ms choices.
function score(end: Sample, tick: number) {
  const { received, clean, kickTime } = outcome(end)
  const quick = received && kickTime !== null && end.frame.tick / TICK_HZ <= kickTime + 2
  return [tick, received, clean, quick] as const
}

function play(world: World, ticks: number, selected: number[]) {
  const options = passOptions(0, ticks)
  const reader = readPass(policy as Forecast)
  let start: number | undefined
  const live = finishPossession(world, { ...options, shouldStart(seen) {
    const { index, go } = reader.look(timingInput(seen))
    if (go) start = decisionTicks[index]
    return go
  } })
  assert(start !== undefined, 'The live reader did not choose a start')
  const starts = [...new Set([0, 2, ...selected])].sort((a, b) => a - b)
  const { ends } = compareApproaches(world, options, starts)
  assert.equal(ends.length, starts.length)
  if (starts.includes(start)) assert.deepEqual(live, ends[starts.indexOf(start)])
  const results = new Map(starts.map((tick, i) => [tick, score(ends[i], tick)]))
  return { ticks, immediate: results.get(0), wait: results.get(2), forecast: score(live, start),
    ...Object.fromEntries(methods.map((name, i) => [name, results.get(selected[i])])) }
}

export function block(query: Query & { phase: 'score' }): Record<string, ReturnType<typeof play>>[]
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
      const selected = methods.map(name => choices[name][i])
      return Object.fromEntries(Object.entries(responses).map(([name, run]) =>
        [name, play(world, run(seed), selected)]))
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
