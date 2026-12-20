import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { rng } from '../../../src/random.ts'
import { publish } from '../../../simulation-engine/batch.ts'
import { pairs } from '../pairs.ts'
import { play } from '../drill.ts'
import { anticipate } from './receive.ts'
import { columns, evidence } from './policy.ts'
import { out, practice, scenario, seeds } from './scenarios.ts'

const gate = JSON.parse(readFileSync(new URL('results/gate.json', import.meta.url), 'utf8'))
assert.equal(gate.pass, true)
mkdirSync(out, { recursive: true })
const n = 10000

for (const [index, run] of seeds.entries()) {
  if (process.argv[2] && run !== Number(process.argv[2])) continue
  const first = 55_100_000 + index * 100_000
  const start = performance.now(), draw = rng(run), rows: number[][] = []
  let trials = 0
  for (let i = 0; i < n; i++) {
    const seed = first + i
    const condition = practice[Math.floor(practice.length * rng(seed + 200_000_000)())]
    const s = scenario(seed, condition)
    trials += pairs(actor => play(s, actor, { plan: anticipate() }), evidence, draw, rows, i < 16)
  }
  console.log({ first, run, trials, actions: rows.length, seconds: (performance.now() - start) / 1000 })
  publish(out + '/practice-' + run + '.json', JSON.stringify({ first, n, run, trials, columns, rows }) + '\n')
}
