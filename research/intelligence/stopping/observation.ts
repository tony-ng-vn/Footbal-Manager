import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readPass, type Forecast } from '../../../src/pass-forecast.ts'
import { decisionTicks } from '../../../src/possession.ts'
import { defenseFor, timingInput, trainingRuns } from '../../../src/stopping.ts'
import { intermediateFor, pairedTrial } from './comparison.ts'
import policy from './results/policy.json' with { type: 'json' }

type Request = { phase: string, first: number, n: number, panel: string, choices?: Record<string, number[]> }
type Trial = ReturnType<typeof pairedTrial>
const firstSlot = 2
const arms = ['current', 'early', 'recent', 'backcast']
const panels = new Map<string, (seed: number) => number>([
  ['intermediate', intermediateFor],
  ['odd', seed => defenseFor(seed, [1, 3, 5, 7, 9, 11, 13, 15])],
  ['familiar', seed => defenseFor(seed, trainingRuns)],
])

// Commit on the third sighting to stop observations at 200 ms. Discard the outcome.
function views(trial: Trial) {
  const x: number[][] = []
  trial.live((seen, i) => {
    x.push(timingInput(seen))
    return i === firstSlot
  })
  assert(x.length === firstSlot + 1 && x.every(v => v.length === 6 && v.every(Number.isFinite)),
    'Expected three complete sightings')
  return x
}

function score({ slot, result }: ReturnType<Trial['fixed']>) {
  return [slot, result.received, result.clean] as const
}

export function observation({ phase, first, n, panel, choices }: Request) {
  const runFor = panels.get(panel)
  assert(runFor, 'Expected a known opponent panel')
  assert(Number.isInteger(first) && first >= 0 && Number.isInteger(n) && n > 0 && first + n <= 2**32,
    'Expected a nonempty range of unsigned 32-bit seeds')
  if (phase === 'views') assert.equal(choices, undefined)
  else {
    assert(phase === 'score' && choices && Object.keys(choices).length === arms.length,
      'Expected choices for all four policies')
    for (const name of arms) {
      const slots = choices[name]
      assert(Array.isArray(slots) && slots.length === n && slots.every(slot =>
        Number.isInteger(slot) && slot >= firstSlot && slot < decisionTicks.length),
        'Expected one legal start per opening for ' + name)
    }
  }

  return Array.from({ length: n }, (_, i) => {
    const seed = first + i, run = runFor(seed)
    const trial = pairedTrial(seed, run)
    if (!choices) return views(trial)
    const selected = Object.fromEntries(arms.map(name => [name, score(trial.fixed(choices[name][i]))]))
    return { run, ...selected, now: score(trial.fixed(0)), first: score(trial.fixed(firstSlot)),
      forecast: score(trial.live(readPass(policy as Forecast).shouldStart)) }
  })
}

if (import.meta.main) console.log(JSON.stringify(observation(JSON.parse(readFileSync(0, 'utf8')))))
