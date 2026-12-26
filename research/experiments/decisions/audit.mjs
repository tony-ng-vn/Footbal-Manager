// Check the recorded requests independently of the replay process. The first
// powered action describes execution. It is not a grade for the delivery.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import controls from './controls.json' with { type: 'json' }

// Time base of the frozen recordings. No current game modules are imported.
const hz = 20
const dir = process.argv[2]
const read = name => JSON.parse(readFileSync(join(dir, name + '.json')))
const scout = read('scout')
const primary = [], challenges = []
for (const { opening, scout: ids } of controls) {
  const rows = read('pairs-' + opening)
  assert.deepEqual(rows.map(r => r.id), ids)
  const menus = scout.filter(x => x.opening === opening)
  for (const [i, row] of rows.entries()) {
    const { d, alt } = menus[i]
    const { tick, self } = d.belief
    assert.equal(row.id, self.id + '@' + tick)
    assert.equal(row.original.index, d.win)
    assert.equal(row.alternative.index, alt)
    if (row.lowerPass) {
      assert.equal(row.lowerPass.plan.kick.action, 'pass')
      assert.equal(row.alternative.plan.kick.action, 'pass')
      assert.notEqual(row.lowerPass.index, alt)
      assert(d.candidates[row.lowerPass.index].utility <= d.candidates[alt].utility)
    }
    for (const branch of [row.original, row.alternative, row.lowerPass].filter(Boolean)) {
      assert.deepEqual(branch.plan.kick, d.candidates[branch.index].kick)
      const group = branch === row.lowerPass ? challenges : primary
      group.push({ branch, self, tick })
    }
  }
}
assert.equal(primary.length, 96)
assert.equal(challenges.length, 8)

function execution({ branch, self, tick }, seconds) {
  const request = branch.plan.kick
  const end = tick + seconds * hz
  const events = branch.events.filter(e => e.time <= end / hz &&
    (e.decisionTick === undefined || e.decisionTick < end))
  for (const e of events) {
    if (!['strike', 'control', 'touch'].includes(e.kind)) return 'stoppage'
    if (e.player === self.id && e.kind !== 'strike') continue
    if (events.some(other => other.time === e.time &&
      (other.player !== e.player || !['strike', 'control', 'touch'].includes(other.kind)))) return 'review'
    if (e.player !== self.id) return 'interrupted'
    if (e.action !== request.action) return 'otherAction'
    if (e.action === 'pass') {
      if (!e.intendedReceiver) return 'review'
      if (e.intendedReceiver !== request.route.id) return 'otherRecipient'
    }
    if (e.aimTick === undefined) return 'review'
    return e.aimTick === tick ? 'originalAim' : 'reselectedAim'
  }
  return 'pending'
}

for (const [name, group] of [['primary', primary], ['lowerPass', challenges]]) {
  for (const seconds of [4, 6]) {
    for (const [action, rows] of Object.entries(Object.groupBy(group, r => r.branch.plan.kick.action))) {
      const counts = Object.groupBy(rows, r => execution(r, seconds))
      console.log(name, seconds, action, Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, v.length])))
    }
  }
}
