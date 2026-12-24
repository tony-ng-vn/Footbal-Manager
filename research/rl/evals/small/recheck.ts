// Determinism check across an upstream change: replay games stored under an
// older source fingerprint with today's code and require identical records.
//   node research/rl/evals/small/recheck.ts <old-fingerprint> [count]
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { playGame } from './game.ts'
import { jobKey } from './pool.ts'
import { armJobs, heldOut, range } from './lib.ts'
import { policies } from './policies.ts'

const [old, n = '3'] = process.argv.slice(2)
const stored = new Map<string, unknown>()
for (const line of readFileSync(resolve(import.meta.dirname, '../../../../artifacts/rl-evals/evals-small/store', old + '.jsonl'), 'utf8').split('\n'))
  if (line) { const { k, r } = JSON.parse(line); stored.set(k, r) }
const seeds = range(1_122_000_000, Number(n))
let games = 0, same = 0
for (const p of policies) for (const { job } of armJobs(p.spec, seeds, [...heldOut], 60, true)) {
  const before = stored.get(jobKey(job)) as { score: number[], teams: unknown } | undefined
  if (!before) continue
  const now = await playGame(job)
  games++
  if (JSON.stringify(now.score) === JSON.stringify(before.score) && JSON.stringify(now.teams) === JSON.stringify(before.teams)) same++
  else console.log('DIFFERS', p.id, job.seed)
}
console.log(JSON.stringify({ old, games, identical: same }))
if (same !== games) process.exit(1)
