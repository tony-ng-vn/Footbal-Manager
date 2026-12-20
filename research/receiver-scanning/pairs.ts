import assert from 'node:assert/strict'
import { track, type Attention } from './attention.ts'
import type { Outcome } from './drill.ts'
import type { Look, Mind } from './perception.ts'

// One exploratory trajectory per start. At each decision reset to the same
// prefix, try all three commands, then track. Use only actual final returns.
// The return for the chosen branch is also the next prefix's centre return.
export function pairs(run: (actor: Attention) => { outcome: Outcome },
  features: () => (mind: Mind) => number[][], draw: () => number, rows: number[][], check: boolean) {
  const prefix: Look[] = [], inputs: number[][][] = []
  const observe = features()
  const explore = [0, .35, 1][Math.floor(draw() * 3)]
  run({ decide(mind) {
    inputs.push(observe(mind))
    const action = draw() < explore ? Math.floor(draw() * 3) - 1 as Look : 0
    prefix.push(action)
    return action
  } })
  let base = Number(run(track).outcome.retained)
  let trials = 2
  for (let t = 0; t < inputs.length; t++) {
    let next = base
    for (const direction of [-1, 1] as const) {
      const verify = check ? features() : undefined
      let reached = false
      const result = run({ decide(mind, i) {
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
  return trials
}
