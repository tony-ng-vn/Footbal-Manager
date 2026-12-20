// Exploratory sensitivity to the physical response. Do not fit on this panel.
import { mkdirSync } from 'node:fs'
import { publish } from '../../simulation-engine/batch.ts'
import { fixed, track } from './attention.ts'
import { play, opening } from './drill.ts'
import { learned } from './frozen.ts'
import { paired, summary } from './stats.ts'

const first = 48_000_000, n = 4000
const results = [0, .0125, .025, .05].map(offset => {
  const simulate = (make: typeof learned) => Array.from({ length: n }, (_, i) =>
    play(opening(first + i), make(), { response: { offset } }).outcome)
  const a = simulate(() => track), b = simulate(() => fixed), c = simulate(learned)
  return { offset, track: summary(a).retained, fixed: summary(b).retained, learned: summary(c).retained,
    vsTrack: paired(c, a), vsFixed: paired(c, b) }
})
mkdirSync('artifacts/scanning', { recursive: true })
publish('artifacts/scanning/technique.json', JSON.stringify({ first, n, results }, null, 2) + '\n')
console.table(results.map(r => [r.offset, r.track, r.fixed, r.learned, r.vsTrack.pp]))
