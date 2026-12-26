import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import controls from './controls.json' with { type: 'json' }
import { baseline, key, replay, originalTrace } from './replay.mjs'
import { inventory, opposite } from './inventory.mjs'
import { pairs } from './pairs.mjs'

const dir = process.argv[2]
const collect = process.argv[3] === '--pairs'
assert(dir && process.argv.length === (collect ? 4 : 3), 'Supply a new output directory and optionally --pairs.')
mkdirSync(dirname(dir), { recursive: true })
mkdirSync(dir)
const save = (name, data) => writeFileSync(join(dir, name + '.json'), JSON.stringify(data, null, 2) + '\n')
const summaries = [], scout = []
for (const control of controls) {
  const base = baseline(control)
  const { summary, selected } = inventory(base)
  summaries.push(summary)
  for (const row of selected) scout.push({ opening: control.opening, ...row })
  console.log(summary.opening, summary.eligible, summary.groups)
  if (control.opening === 44) {
    const smoke = []
    for (const id of ['away-11@62', 'away-3@215']) {
      const d = base.decisions.find(d => key(d) === id)
      const { alt } = opposite(d)
      const original = replay(base, d, d.win), alternative = replay(base, d, alt)
      assert.deepEqual(original, originalTrace(base, d))
      if (id === 'away-3@215') {
        const e = alternative.events.find(e => e.kind === 'strike')
        assert.deepEqual([e.aimTick, e.decisionTick, e.intendedReceiver], [258, 259, 'away-11'])
        assert.equal(alternative.events.find(e => e.kind === 'touch' && e.player !== 'away-3').player, 'away-10')
      }
      smoke.push({ d, original, alternative })
    }
    save('smoke', smoke)
  }
  if (collect) save('pairs-' + control.opening, pairs(base, selected))
}
const sums = Object.fromEntries(['rankings', 'eligible', 'groups', 'runs'].map(k =>
  [k, summaries.reduce((n, s) => n + s[k], 0)]))
assert.deepEqual(sums, { rankings: 1983, eligible: 1857, groups: 1178, runs: 699 })
assert.equal(scout.filter(x => x.d.active).length, 9)
save('scout', scout)
save('inventory', { sums, summaries })
console.log(sums)
