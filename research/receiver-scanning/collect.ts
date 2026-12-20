import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { publish } from '../../simulation-engine/batch.ts'
import { rng } from '../../src/random.ts'
import { track } from './attention.ts'
import { opening, play } from './drill.ts'
import { columns, features } from './policy.ts'
import type { Look } from './perception.ts'

const runs = [17, 41, 73]
const gate = JSON.parse(readFileSync(new URL('results/gate.json', import.meta.url), 'utf8'))
assert.equal(gate.pass, true)
const out = 'artifacts/scanning'
mkdirSync(out, { recursive: true })

// One exploratory trajectory per start. At each decision reset to the same
// prefix, try all three commands, then track. Use only actual final returns.
// The return for the chosen branch is also the next prefix's centre return.
function collect(run: number) {
  const first = 47_100_000 + runs.indexOf(run) * 20_000, n = 6000
  const draw = rng(run), rows: number[][] = []
  const start = performance.now()
  let trials = 0
  for (let seed = first; seed < first + n; seed++) {
    const world = opening(seed)
    const prefix: Look[] = [], inputs: number[][][] = []
    const observe = features()
    const explore = [0, .35, 1][Math.floor(draw() * 3)]
    play(world, { decide(mind) {
      inputs.push(observe(mind))
      const action = draw() < explore ? Math.floor(draw() * 3) - 1 as Look : 0
      prefix.push(action)
      return action
    } })
    let base = Number(play(world, track).outcome.retained)
    trials += 2
    for (let t = 0; t < inputs.length; t++) {
      let next = base
      for (const direction of [-1, 1] as const) {
        const verify = seed < first + 10 ? features() : undefined
        let reached = false
        const result = play(world, { decide(mind, i) {
          const x = verify?.(mind)
          if (i < t) return prefix[i]
          if (i === t) {
            if (x) assert.deepEqual(x, inputs[t])
            reached = true
            return direction
          }
          return 0
        } })
        assert.ok(reached)
        trials++
        const reward = Number(result.outcome.retained)
        rows.push([...inputs[t][direction === -1 ? 0 : 1], reward - base])
        if (direction === prefix[t]) next = reward
      }
      base = next
    }
  }
  publish(out + '/practice-' + run + '.json', JSON.stringify({ first, n, run, trials, columns, rows }) + '\n')
  console.log({ first, n, run, trials, actions: rows.length, seconds: (performance.now() - start) / 1000 })
}

const selected = process.argv[2] ? [Number(process.argv[2])] : runs
for (const run of selected) {
  assert.ok(runs.includes(run))
  collect(run)
}
