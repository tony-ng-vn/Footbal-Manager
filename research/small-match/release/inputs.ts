import { createInterface } from 'node:readline'
import { actions, features } from './policy.ts'

for await (const line of createInterface({ input: process.stdin })) {
  const { seed, choices, rows } = JSON.parse(line)
  if (JSON.stringify(choices) !== JSON.stringify(actions)) throw Error('Mismatched actions')
  const entries = []
  for (const row of rows) {
    const { view, plan, outcomes } = row
    const { body, context } = features(view, plan)
    if (seed !== row.seed || ![...body, ...context].every(Number.isFinite)) throw Error('Invalid training record')
    entries.push({ tick: view.tick, player: view.self.id, body, context, outcomes })
  }
  console.log(JSON.stringify({ seed, entries }))
}
