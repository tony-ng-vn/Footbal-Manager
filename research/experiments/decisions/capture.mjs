// Capture only full menus, without changing the C2 replay or the starting inputs.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { load } from './audit.mjs'
import { baseline, horizon, hz, key, originalTrace, replay } from './replay.mjs'
import { inventory } from './inventory.mjs'
import controls from './controls.json' with { type: 'json' }

const [source, out] = process.argv.slice(2)
assert(source && out, 'Supply the C2 directory and a new local output directory.')
const { primary } = load(source)
mkdirSync(dirname(out), { recursive: true })
mkdirSync(out)
const record = list => (d, facts) => { list.push(structuredClone({ d, ...facts })) }
const persisted = x => JSON.parse(JSON.stringify(x))

for (const control of controls) {
  const menus = []
  const base = baseline(control, record(menus))
  const { selected } = inventory(base)
  const cases = []
  for (const { d, alt } of selected) {
    const { self, tick } = d.belief
    const id = key(d)
    for (const index of [d.win, alt]) {
      const original = index === d.win
      const log = original ? menus : []
      const trace = original ? originalTrace(base, d) : replay(base, d, index, record(log))
      const prior = primary.find(r => r.opening === control.opening && r.id === id && r.original === original)
      assert.deepEqual(persisted(trace), prior.branch, 'C2 trace ' + id)
      const views = log.filter(v => v.d.belief.self.team === self.team &&
        v.d.belief.tick >= tick && v.d.belief.tick <= tick + hz * horizon)
      const start = views.filter(v => key(v.d) === id)
      assert.equal(start.length, 1)
      assert.deepEqual(start[0].d, d)
      cases.push({ id, index, views })
    }
  }
  writeFileSync(join(out, control.opening + '.json'), JSON.stringify(cases))
  console.log(control.opening, cases.length, 'verified branches')
}
