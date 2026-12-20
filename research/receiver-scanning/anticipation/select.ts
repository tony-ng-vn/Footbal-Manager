// This is the only split that can choose a model family or a training run.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { publish } from '../../../simulation-engine/batch.ts'
import { play } from '../drill.ts'
import { score, type Model } from '../policy.ts'
import { attention, columns } from './policy.ts'
import { anticipate } from './receive.ts'
import { out, practice, save, scenario, seeds } from './scenarios.ts'

const first = 55_400_000, n = 1200
const methods = ['tree4', 'tree6', 'forest']
const pool = new Map<number, Record<string, Model>>()
function evaluate(model: Model) {
  const kept = practice.map((condition, index) => {
    let count = 0
    for (let i = 0; i < n; i++) {
      const s = scenario(first + index * 10_000 + i, condition)
      count += Number(play(s, attention(model), { plan: anticipate() }).outcome.retained)
    }
    return count
  })
  return { nodes: model.trees.flat().length, kept, total: kept.reduce((a, b) => a + b, 0) }
}

const fits = seeds.map((seed, index) => {
  const { run, first: from, n: count, trials, changes, columns: names, check, predictions, models } =
    JSON.parse(readFileSync(out + '/fits-' + seed + '.json', 'utf8'))
  assert.deepEqual([run, from, count, names], [seed, 55_100_000 + index * 100_000, 10_000, columns])
  pool.set(seed, models)
  const results = Object.fromEntries(methods.map(name => {
    for (const [i, x] of check.entries()) assert.ok(Math.abs(score(models[name], x) - predictions[name][i]) < 1e-12)
    const result = evaluate(models[name])
    console.log(seed, name, result)
    return [name, result] as const
  }))
  return { seed, from, count, trials, changes, parityRows: check.length, results }
})
const totals = methods.map(m => fits.reduce((sum, f) => sum + f.results[m].total, 0))
const best = Math.max(...totals)
const allowance = .002 * n * seeds.length * practice.length
const chosen = methods[totals.findIndex(total => best - total <= allowance)]
const selected = fits.reduce((a, b) => b.results[chosen].total > a.results[chosen].total ? b : a).seed
const models = Object.fromEntries(seeds.map(seed => [seed, pool.get(seed)![chosen]]))
save('selection', { first, n, conditions: practice, fits, methods, totals, allowance, chosen, selected })
publish(out + '/model.json', JSON.stringify({ columns, chosen, selected, models }) + '\n')
console.log({ methods, totals, allowance, chosen, selected })
