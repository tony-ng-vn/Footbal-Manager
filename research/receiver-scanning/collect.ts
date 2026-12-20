import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { publish } from '../../simulation-engine/batch.ts'
import { rng } from '../../src/random.ts'
import { pairs } from './pairs.ts'
import { opening, play } from './drill.ts'
import { columns, features } from './policy.ts'

const runs = [17, 41, 73]
const gate = JSON.parse(readFileSync(new URL('results/gate.json', import.meta.url), 'utf8'))
assert.equal(gate.pass, true)
const out = 'artifacts/scanning'
mkdirSync(out, { recursive: true })

function collect(run: number) {
  const first = 47_100_000 + runs.indexOf(run) * 20_000, n = 6000
  const draw = rng(run), rows: number[][] = []
  const start = performance.now()
  let trials = 0
  for (let seed = first; seed < first + n; seed++) {
    const world = opening(seed)
    trials += pairs(actor => play(world, actor), features, draw, rows, seed < first + 10)
  }
  publish(out + '/practice-' + run + '.json', JSON.stringify({ first, n, run, trials, columns, rows }) + '\n')
  console.log({ first, n, run, trials, actions: rows.length, seconds: (performance.now() - start) / 1000 })
}

const selected = process.argv[2] ? [Number(process.argv[2])] : runs
for (const run of selected) {
  assert.ok(runs.includes(run))
  collect(run)
}
