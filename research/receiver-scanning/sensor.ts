// Post-confirmation sensitivity to visual assumptions. Same openings throughout.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { publish } from '../../simulation-engine/batch.ts'
import { track, fixed, type Attention } from './attention.ts'
import { opening, play } from './drill.ts'
import { learned } from './frozen.ts'
import { normal, deg } from './perception.ts'
import { paired, summary } from './stats.ts'

const first = 48_200_000, n = 4000
const narrow = { edge: 55 * deg }, coarse = { detail: .02 }, delayed = { delayTicks: 2 }
const changes = { standard: {}, narrow, coarse, delayed, combined: { ...narrow, ...coarse, ...delayed } }
const kicks: (number | null)[] = []
const reports = Object.entries(changes).map(([key, change]) => {
  const lens = { ...normal, ...change }
  const run = (make: () => Attention) => Array.from({ length: n }, (_, i) => {
    const start = { ...opening(first + i), lens }
    const o = play(start, make()).outcome
    if (kicks.length === i) kicks.push(o.kick)
    else assert.equal(o.kick, kicks[i])
    return o
  })
  const a = run(() => track), b = run(() => fixed), c = run(learned)
  const summarize = (data: typeof a) => {
    const { received, retained, turns, blindSeconds, firstSpeed, observedDefender } = summary(data)
    return { received, retained, turns, blindSeconds, firstSpeed, observedDefender }
  }
  const result = { key, lens, track: summarize(a), fixed: summarize(b), learned: summarize(c),
    vsTrack: paired(c, a), vsFixed: paired(c, b) }
  console.log(key, result.learned.retained, result.vsTrack.pp, result.vsFixed.pp)
  return result
})
mkdirSync('artifacts/scanning', { recursive: true })
publish('artifacts/scanning/sensor.json', JSON.stringify({ first, n, reports }, null, 2) + '\n')
