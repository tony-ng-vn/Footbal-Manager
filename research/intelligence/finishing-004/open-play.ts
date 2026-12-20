// One in-memory library of actual player states. Only the motor receives
// observations. This file owns the outer experiment and its outcome counts.
import { createInterface } from 'node:readline'
import { trial } from './arena.ts'
import { finishAt, type Actor } from './policy.ts'
import { moments, directGoal, replayShot, type Moment, type Policy } from './transfer.ts'

type Load = { name: string, from: number, count: number, reset: boolean }
type Batch = { name: string, indices?: number[], actors: Actor[], detail?: boolean }
type Drill = { drills: Parameters<typeof trial>[0][], actors: Actor[] }
const cache = new Map<string, Moment[]>()
const report = (r: Moment['game']) => [r.first, r.strike, r.direct, r.goal].map(Number)

function handle(q: Load | Batch | Drill) {
  if ('drills' in q) {
    return q.actors.map(actor => q.drills.reduce((n, x) =>
      n + trial(x, 'net', actor, 4.8, { interval: 2, stopAtChallenge: true }).play()[0], 0))
  }
  if ('from' in q) {
    const rows = q.reset ? [] : cache.get(q.name) ?? []
    const descriptors = []
    for (let seed = q.from; seed < q.from + q.count; seed++) {
      const shots = moments(seed)
      for (const [i, shot] of shots.entries()) {
        rows.push(shot)
        descriptors.push([seed, shot.point.tick, Number(i === 0), ...report(shot.game)])
      }
    }
    cache.set(q.name, rows)
    return descriptors
  }
  const pool = cache.get(q.name)
  if (!pool) throw Error('Missing match panel')
  const rows = q.indices ? q.indices.map(i => pool[i]) : pool
  return q.actors.map(actor => {
    const execute: Policy = (view, aim) => finishAt(view, actor, aim)
    if (!q.detail) return rows.reduce((n, row) => n + Number(directGoal(row, execute)), 0)
    return rows.map(row => {
      const result = replayShot(row, execute)
      if (result.direct !== directGoal(row, execute)) throw Error('Shortcut changed direct outcome')
      return report(result)
    })
  })
}

for await (const line of createInterface({ input: process.stdin })) {
  console.log(JSON.stringify(handle(JSON.parse(line))))
}
