// Temporary observation and receiver retention on the pinned C2 engine only.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { load } from './audit.mjs'
import controls from './controls.json' with { type: 'json' }
import { baseline, fork, key } from './replay.mjs'
import { inventory } from './inventory.mjs'
import { probe } from './switch-probe.mjs'

const persisted = x => JSON.parse(JSON.stringify(x))
const [source, timings, out, previous] = process.argv.slice(2)
const { primary } = load(source)
mkdirSync(out)
for (const control of controls) {
  const { opening } = control
  const file = opening + '.json'
  const saved = JSON.parse(readFileSync(join(timings, file)))
  const prior = previous && JSON.parse(readFileSync(join(previous, file)))
  const base = baseline(control)
  const rows = []
  for (const { d } of inventory(base).selected) {
    const id = key(d)
    const { routes } = saved.find(s => s.id === id)
    if (!routes.length) continue
    const carry = primary.find(r => r.opening === opening && r.id === id && r.branch.plan.kick.action === 'carry')
    const menus = new Map()
    const held = fork(base, d, carry.branch.index, row => {
      if (row.belief.self.id === carry.self.id) menus.set(row.belief.tick, structuredClone(row))
    })
    assert.deepEqual(persisted(held.branch), carry.branch)
    for (const route of routes) {
      const { tick, target, selected, forward, later } = route
      const menu = menus.get(tick)
      const index = later.branch.index
      const original = menu.candidates[index].kick
      assert.equal(original.route.id, target)
      const ordinary = probe(carry.self.id, route, original)
      const checks = []
      if (prior) ordinary.sample = x => checks.push(structuredClone(x))
      const replay = fork(held, menu, index, undefined, ordinary)
      assert.deepEqual(persisted(replay), later)
      const change = ordinary.rankings.find(r => r.winner !== target)
      if (prior) {
        const saved = prior[rows.length]
        assert.deepEqual([id, tick, target], [saved.id, saved.tick, saved.target])
        assert.deepEqual(persisted(ordinary.rankings), saved.rankings)
        const { riskReplay } = await import('./risk-replay.mjs')
        const result = riskReplay({ carry, held, menu, index, ordinary, change, checks })
        rows.push({ id, tick, target, selected, forward, ...result })
        continue
      }
      const test = probe(carry.self.id, route, original, ordinary.frames)
      const retained = change && change.prior === target && change.risk !== undefined
        ? fork(held, menu, index, undefined, test) : undefined
      if (retained) {
        assert.equal(test.changedAt, change.at)
        assert.deepEqual(test.rankings.slice(0, ordinary.rankings.length), ordinary.rankings)
      }
      rows.push({ id, tick, target, selected, forward, risk: original.route.risk,
        delay: ordinary.delay, rankings: ordinary.rankings, retried: test.rankings, retained })
    }
  }
  if (prior) assert.equal(rows.length, prior.length)
  writeFileSync(join(out, file), JSON.stringify(rows))
  console.log(opening, rows.length, 'reproduced', rows.filter(r => r.retained || r.skipped).length, 'paired')
}
