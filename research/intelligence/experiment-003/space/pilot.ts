import assert from 'node:assert/strict'
import { trainingRuns } from '../../../../src/stopping.ts'
import { outcome, play } from './trials.ts'

export function pilot() {
  const groups: number[][][] = []
  for (let seed = 3300000; seed < 3300200; seed++) {
    const matches = new Map<string, number[][]>()
    for (const ticks of trainingRuns) {
      const opening = play(seed, ticks)
      const { position, velocity, others } = opening.seen
      const key = JSON.stringify([position, velocity, others.map(p => [p.x, p.y, p.vx, p.vy, p.facing])])
      if (!matches.has(key)) matches.set(key, [])
      matches.get(key)!.push(outcome(opening).y)
    }
    groups.push(...matches.values())
  }
  const n = groups.flat().length
  function measure(column: number) {
    const count = (rows: number[][]) => rows.reduce((s, y) => s + y[column], 0)
    const hits = count(groups.flat()), rate = hits / n
    const ambiguous = groups.filter(g => count(g) > 0 && count(g) < g.length)
    const floor = ambiguous.reduce((s, g) => s + count(g) * (1 - count(g) / g.length), 0) / n
    const constant = rate * (1 - rate)
    return { hits, ambiguousViews: ambiguous.length, constant, floor, room: constant - floor }
  }
  const next = measure(0), control = measure(2)
  assert.ok(next.room >= .010 && control.hits > 0 && control.hits < n)
  return { openings: 200, runs: n, views: groups.length, next, control }
}
