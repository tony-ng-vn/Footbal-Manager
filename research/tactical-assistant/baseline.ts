import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { mean, summarize } from '../rl/core/stats.ts'
import type { Opening } from './collect.ts'
import { read } from './data.ts'
import { choose, fit, type Tree } from './policy.ts'
import { menu } from './replay.ts'
import { net, score } from './scoring.ts'

const [, , mode, folder, requested, path] = process.argv
assert(requested === 'initial' || requested === 'all')
const scope = requested
const target = 2 // five minutes, chosen before collection
const actions = (r: Opening) => r.outcomes.map(w => score(w[target]))

function train() {
  const { openings, missing } = read(folder, 'train', scope)
  const data = openings.map(r => ({ state: r.state, values: actions(r) }))
  return { scope, menu, missing, narrow: fit(data, 2), wide: fit(data, menu.length) }
}
type Model = ReturnType<typeof train>

function panel(rows: Opening[], model: Model) {
  const policies: Record<string, Tree> = {}
  for (const id of ['narrow', 'wide'] as const) {
    const m = model[id]
    for (const [name, tree] of Object.entries(m.rules)) policies[id + '.' + name] = tree
    policies[id] = m.tree
  }
  const decisions = Object.fromEntries(Object.entries(policies).map(([name, tree]) =>
    [name, rows.map(row => choose(tree, row.state))]))
  function metrics(name: string) {
    const picks = decisions[name]
    const outcomes = rows.map((r, i) => r.outcomes[picks[i]])
    const totals = (field: 'goals' | 'shots' | 'entries') =>
      outcomes.reduce((n, w) => n + net(w[target][field]), 0)
    return {
      score: mean(outcomes.map(w => score(w[target]))),
      goals: totals('goals'), shots: totals('shots'), entries: totals('entries'),
      choices: Object.fromEntries(menu.map((a, j) => [a, picks.filter(i => i === j).length]))
    }
  }
  function pair(a: string, b: string) {
    const changes = rows.map((r, i) => {
      const first = r.outcomes[decisions[a][i]], second = r.outcomes[decisions[b][i]]
      return { deltas: first.map((w, j) => score(w) - score(second[j])),
        goals: net(first[target].goals) - net(second[target].goals) }
    })
    const summary = summarize(changes.map(c => c.deltas[target]))
    const goalDelta = changes.reduce((n, c) => n + c.goals, 0)
    return { against: b, ...summary, goalDelta,
      pass: summary.ci95[0] > 0 && summary.boot95[0] > 0 && goalDelta >= 0,
      otherWindows: [0, 1, 3].map(j => mean(changes.map(c => c.deltas[j]))) }
  }
  return {
    n: rows.length, buildUp: rows.filter(r => r.state.now.possession === 'us').length,
    results: Object.fromEntries(Object.keys(policies).map(k => [k, metrics(k)])),
    comparisons: {
      narrow: pair('narrow', 'narrow.' + model.narrow.reference),
      wide: pair('wide', 'wide.' + model.wide.reference),
      expansion: pair('wide', 'narrow')
    },
    hindsight: [2, menu.length].map(n => mean(rows.map(r => Math.max(...actions(r).slice(0, n))))),
    choices: rows.map((r, i) => ({ seed: r.seed,
      narrow: menu[decisions.narrow[i]], wide: menu[decisions.wide[i]] }))
  }
}

assert.equal(process.permission.has('net'), false)
if (mode === 'train') {
  console.log(JSON.stringify(train(), null, 2))
} else {
  assert.equal(mode, 'evaluate')
  const model: Model = JSON.parse(readFileSync(path, 'utf8'))
  // A result requires the exact frozen model reproducible from training alone.
  assert.deepEqual(model, train())
  const seen = new Set<string>()
  const report = Object.fromEntries((['train', 'familiar', 'changed'] as const).map(split => {
    const { openings, missing } = read(folder, split, scope)
    for (const r of openings) {
      assert(!seen.has(r.prefix))
      seen.add(r.prefix)
    }
    return [split, { missing, ...panel(openings, model) }]
  }))
  console.log(JSON.stringify(report, null, 2))
}
