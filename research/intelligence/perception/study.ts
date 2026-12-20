// Run from the repository root with node research/intelligence/perception/study.ts.
import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { defenseFor } from '../../../src/stopping.ts'
import { intermediateFor } from '../stopping/comparison.ts'
import { compare } from '../stopping/paired.ts'
import { play } from './attention.ts'

const first = 250000, count = 4000
type Row = ReturnType<typeof play>
const policies = ['now', 'wait', 'opening', 'full', 'sparse', 'stale'] as const
type Policy = typeof policies[number]

function summarize(rows: Row[]) {
  const hits = (key: Policy) => rows.map(r => r[key].result.received)
  const contrast = (a: Policy, b: Policy) => ({
    changedStarts: rows.filter(r => r[a].slot !== r[b].slot).length,
    ...compare(hits(a), hits(b), 1),
  })
  const scores = Object.fromEntries(policies.map(key => {
    const { wins, losses } = contrast(key, 'now')
    return [key, {
      received: hits(key).filter(Boolean).length,
      clean: rows.filter(r => r[key].result.clean).length,
      delayed: rows.filter(r => r[key].slot > 0).length,
      looks: rows.reduce((sum, r) => sum + r[key].looks, 0),
      rescued: wins, lost: losses,
    }]
  }))
  return { n: rows.length, scores, sparseVsFull: contrast('sparse', 'full'),
    cleanSparseVsFull: compare(rows.map(r => r.sparse.result.clean), rows.map(r => r.full.result.clean), 1),
    sparseVsStale: contrast('sparse', 'stale'), fullVsOpening: contrast('full', 'opening') }
}

function group(rows: Row[]) {
  function example(win: boolean) {
    const row = rows.find(r => r.sparse.result.received === win && r.full.result.received !== win)
    return row && { seed: row.seed, runTicks: row.runTicks, opening: row.opening.slot,
      full: row.full.slot, sparse: row.sparse.slot, stale: row.stale.slot }
  }
  return { ...summarize(rows), plannedDelay: summarize(rows.filter(r => r.opening.slot > 0)),
    firstRescueVsFull: example(true), firstLossVsFull: example(false),
    rowsSHA256: hash('sha256', JSON.stringify(rows)) }
}

const run = (defender: (seed: number) => number) =>
  Array.from({ length: count }, (_, i) => play(first + i, defender(first + i)))
const familiar = run(defenseFor)
const unfamiliar = run(intermediateFor)
for (const [i, row] of familiar.entries()) {
  // The response schedule is hidden until the defender's motion changes.
  assert.equal(row.opening.slot, unfamiliar[i].opening.slot)
}
console.log(JSON.stringify({ first, familiar: group(familiar), unfamiliar: group(unfamiliar) }, null, 2))
