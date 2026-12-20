import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { publish } from '../../simulation-engine/batch.ts'
import { fixed, track, type Attention } from './attention.ts'
import { play, opening } from './drill.ts'
import { columns, controller, score, type Model } from './policy.ts'
import { paired, summary } from './stats.ts'

const first = 47_200_000, n = 3000, out = 'artifacts/scanning'
const start = performance.now()
const run = (make: () => Attention) => Array.from({ length: n }, (_, i) => play(opening(first + i), make()).outcome)
const baseline = run(() => track), schedule = run(() => fixed)
const inspect = (x: typeof baseline) => ({ ...summary(x), vsTrack: paired(x, baseline), vsFixed: paired(x, schedule) })

const seeds = process.argv[2] ? [Number(process.argv[2])] : [17, 41, 73]
const fits = seeds.map(seed => {
  const { run: id, first: from, n: count, trials, changes, columns: names, check, predictions, models } =
    JSON.parse(readFileSync(out + '/fits-' + seed + '.json', 'utf8'))
  assert.equal(id, seed)
  assert.deepEqual(names, columns)
  const results = Object.entries(models as Record<string, Model>).map(([name, model]) => {
    for (const [i, x] of check.entries()) assert.ok(Math.abs(score(model, x) - predictions[name][i]) < 1e-12)
    const observations = run(() => controller(model))
    const metrics = inspect(observations)
    console.log(seed, name, metrics.retained, 'of', n, 'turns', metrics.turns,
      'difference', metrics.vsTrack.pp.toFixed(2), metrics.vsFixed.pp.toFixed(2))
    return [name, { nodes: model.trees.flat().length, ...metrics }]
  })
  return { seed, from, count, trials, changes, parityRows: check.length, results: Object.fromEntries(results) }
})
const methods = Object.keys(fits[0].results)
const totals = methods.map(m => fits.reduce((sum, f) => sum + f.results[m].retained, 0))
const best = Math.max(...totals)
const chosen = methods[totals.findIndex(s => best - s <= .0025 * n * seeds.length)]
const selected = fits.reduce((a, b) => b.results[chosen].retained > a.results[chosen].retained ? b : a).seed
const result = { first, n, track: summary(baseline), fixed: inspect(schedule), fits, methods, totals, chosen, selected }
if (seeds.length === 3) {
  const models = Object.fromEntries(seeds.map(seed => [seed,
    JSON.parse(readFileSync(out + '/fits-' + seed + '.json', 'utf8')).models[chosen]]))
  publish(out + '/model.json', JSON.stringify({ columns, chosen, selected, models }) + '\n')
}
if (seeds.length === 3) publish(out + '/validation.json', JSON.stringify(result, null, 2) + '\n')
console.log('Selection', chosen, totals, 'seconds', (performance.now() - start) / 1000)
