// The candidate list comes only from the unmodified continuation of each carry.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { load, windowEvents } from './audit.mjs'
import controls from './controls.json' with { type: 'json' }
import { baseline, fork, key, originalTrace, replay } from './replay.mjs'
import { inventory } from './inventory.mjs'
import { describe, follow } from './options.mjs'

const [source, out] = process.argv.slice(2)
const { primary } = load(source)
mkdirSync(out)
const persisted = x => JSON.parse(JSON.stringify(x))

function opportunities(row, views) {
  const first = windowEvents(row, 4).find(e => e.kind === 'strike')
  if (first?.action !== 'carry' || first.player !== row.self.id) return []
  const { own, beforeSecond } = follow(row, views, 4)
  return own.slice(0, beforeSecond)
}

function study(base, d, alt) {
  const opening = base.control.opening
  const id = key(d)
  const pair = primary.filter(r => r.opening === opening && r.id === id)
  const carry = pair.find(r => r.branch.plan.kick.action === 'carry')
  const pass = pair.find(r => r.branch.plan.kick.action === 'pass')
  const views = []
  const held = fork(base, d, carry.branch.index, (menu, facts) => {
    if (menu.belief.self.id === carry.self.id) views.push(structuredClone({ d: menu, ...facts }))
  })
  assert.deepEqual(persisted(held.branch), carry.branch)
  const direct = pass.original ? originalTrace(base, d) : replay(base, d, alt)
  assert.deepEqual(persisted(direct), pass.branch)

  const menus = opportunities(carry, views)
  const routes = []
  for (const view of menus) {
    const { screened, tick, forward } = describe(view)
    for (const target of screened) {
      if (routes.some(r => r.target === target)) continue
      const toTarget = c => c.kick.route?.id === target
      const index = view.d.candidates.findIndex(toTarget)
      const early = d.candidates.findIndex(toTarget)
      const now = early < 0 ? null : early === direct.index ? direct : replay(base, d, early)
      const later = fork(held, view.d, index)
      routes.push({ target, tick, forward: forward.includes(target), selected: index === view.d.win,
        initialStatus: d.candidates[early]?.status, now, later })
    }
  }
  return { id, rankings: menus.length, routes }
}

for (const control of controls) {
  const base = baseline(control)
  const rows = inventory(base).selected.map(({ d, alt }) => study(base, d, alt))
  writeFileSync(join(out, control.opening + '.json'), JSON.stringify(rows))
  console.log(control.opening, rows.length, 'starts', rows.flatMap(x => x.routes).length, 'routes')
}
