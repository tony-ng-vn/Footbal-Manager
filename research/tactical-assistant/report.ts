// Read completed local records only. Never select an arm on the transfer group.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { menu, type branch } from './replay.ts'

type Row = NonNullable<ReturnType<typeof branch>> & { seed: number, swap: boolean }
type Window = Row['windows'][number]
const net = (pair: number[]) => pair[0] - pair[1]
const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length
const score = (w: Window) => w.territory + (net(w.shots) + .5 * net(w.entries)) * 60 / w.seconds
const best = (values: number[]) => values.indexOf(Math.max(...values))

const records: (Row | { seed: number, swap: boolean, missing: true })[] =
  readFileSync(process.argv[2], 'utf8').trim().split('\n').map(line => JSON.parse(line))
const games: Row[][] = []
const missing = []
for (let i = 0; i < 8; i++) {
  const seed = 1100000000 + i
  const group = records.filter(r => r.seed === seed)
  assert(group.length && group.every(r => r.swap === (i >= 4)))
  if ('missing' in group[0]) {
    assert.equal(group.length, 1)
    missing.push(seed)
    continue
  }
  const rows = group as Row[]
  assert.deepEqual(rows.map(r => r.arm), menu)
  assert.match(rows[0].prefix, /^[0-9a-f]{64}$/)
  for (const row of rows) {
    assert.equal(row.prefix, rows[0].prefix)
    assert.deepEqual(row.proposal, rows[0].proposal)
    assert.deepEqual(row.windows.map(w => w.seconds), [60, 180, 300, 120])
    assert(row.windows.every(w => Number.isFinite(score(w)) && Number.isFinite(net(w.goals))))
  }
  games.push(rows)
}
assert.equal(records.length, games.length * menu.length + missing.length)
const select = games.filter(g => !g[0].swap), check = games.filter(g => g[0].swap)
assert(select.length && check.length, 'Need eligible openings in both groups')
const values = (g: Row[]) => g.map(r => score(r.windows[2]))
const means = (group: Row[][]) => menu.map((_, a) => mean(group.map(g => score(g[a].windows[2]))))
const training = means(select)
const narrow = best(training.slice(0, 2)), wide = best(training)

function summarize(group: Row[][]) {
  const direction = (g: Row[], a: number, w: number) =>
    Math.sign(score(g[a].windows[w]) - score(g[0].windows[w]))
  const agreement = (g: Row[], a: number, w: number) =>
    (1 + direction(g, a, w) * direction(g, a, 3)) / 2
  const perSeed = group.map(g => {
    const scores = values(g)
    return { seed: g[0].seed, key: g[0].proposal.key, best: menu[best(scores)],
      delta: scores[wide] - scores[narrow],
      goalDelta: net(g[wide].windows[2].goals) - net(g[narrow].windows[2].goals),
      hindsight: Math.max(...scores) - Math.max(...scores.slice(0, 2)) }
  })
  const averages = means(group)
  return {
    horizons: [0, 1, 2].map(w => ({
      seconds: group[0][0].windows[w].seconds,
      agreement: mean(group.map(g => mean(g.slice(1).map((_, i) => agreement(g, i + 1, w))))),
      toggleAgreement: mean(group.map(g => agreement(g, 1, w))),
      reversalsVsMinute: group.reduce((n, g) => n + g.slice(1).filter((_, i) =>
        direction(g, i + 1, w) * direction(g, i + 1, 0) < 0).length, 0),
      noShots: group.flat().filter(r => r.windows[w].shots.every(n => n === 0)).length,
      noEntries: group.flat().filter(r => r.windows[w].entries.every(n => n === 0)).length
    })),
    fiveMinuteMeans: Object.fromEntries(menu.map((arm, i) => [arm, averages[i]])),
    meanDelta: mean(perSeed.map(s => s.delta)),
    goalDelta: perSeed.reduce((n, s) => n + s.goalDelta, 0),
    hindsight: mean(perSeed.map(s => s.hindsight)),
    perSeed
  }
}
console.log(JSON.stringify({ missing, narrow: menu[narrow], wide: menu[wide],
  selection: summarize(select), transfer: summarize(check) }, null, 2))
