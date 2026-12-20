// Runs only inside the pinned export. Both alternatives use the original
// off-ball decision, role, public team plan and the observer's private view.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { attacks } from '../../../src/small-match/rules/boundary.ts'
import { support } from '../../../src/eleven/inspect-support.ts'
import { image } from './sightings.ts'
import { eyes, load, width } from './recording.ts'
import { makeSensor } from '../../../src/small-match/perception/sight.ts'

const data = load(process.argv[2])
const { pitch, teams, homeDirection, halfSeconds } = data.config
assert.ok(!data.offset && data.frames.length < halfSeconds * data.hz)
const known = JSON.parse(readFileSync(process.argv[3], 'utf8')).minute.first

function* requests(compare) {
  const readers = eyes(data)
  const plans = teams.map(t => structuredClone(t.plan))
  const roles = plans.map(plan => new Map(plan.roles.map(role => [role.number, role])))
  let applied = 0
  for (const frame of data.frames) {
    // Match the original coach clock. No later instruction is available.
    while (data.changes[applied]?.tick === frame.tick) {
      const { team, key, before, after } = data.changes[applied++]
      assert.equal(plans[team][key], before)
      plans[team][key] = after
    }
    for (const [i, self] of frame.players.entries()) {
      const { view, gaps } = readers[i](image(frame, self), compare)
      const original = frame.intents[i]
      if (frame.restart || !['support', 'cover', 'press'].includes(original.action)) continue
      const plan = plans[self.team], role = roles[self.team].get(self.number)
      const evaluate = belief => support(belief, role, plan, attacks(self.team, homeDirection), pitch)
      yield { frame, view, gaps, evaluate, original }
    }
  }
  assert.equal(applied, data.changes.length)
}

// Pass one is a gate. Every original request must match before testing a change.
let verified = 0
for (const { view, evaluate, original } of requests(false)) {
  assert.deepEqual(JSON.parse(JSON.stringify(evaluate(view))), original, 'Request mismatch at ' + view.tick + ' for ' + view.self.id)
  verified++
}
assert.ok(verified > 0)
console.error('Matched', verified, 'unmodified off-ball requests.')

// A separate diagnostic, after scoring. If the runner would be visible alone,
// a physical occluder blocked the line. No controller receives this result.
function cause(tick, observer, id) {
  const f = data.frames[tick], self = f.players.find(p => p.id === observer)
  const raw = image(f, self)
  const visible = others => makeSensor(undefined, width(data, self))({ ...raw, others }).others.some(p => p.id === id)
  assert.ok(!visible(raw.others))
  const target = raw.others.find(p => p.id === id)
  if (!visible([target])) return { outsideCone: true }
  return { blockers: raw.others.filter(p => p !== target && !visible([target, p])).map(p => p.id) }
}

const all = new Set(), moved = new Set(), metre = new Set(), switched = new Set()
let pairs = 0, changes = 0, atLeastMetre = 0
let reference, first, largest
for (const { view, gaps, evaluate, original } of requests(true)) {
  const { self, tick } = view
  for (const { kept, missed } of gaps) {
    const change = track => evaluate({ ...view, others: track
      ? view.others.map(p => p.id === kept.id ? track : p)
      : view.others.filter(p => p.id !== kept.id) })
    const altered = change(missed)
    const removed = tick - Math.round(kept.age * data.hz)
    const key = JSON.stringify([self.id, kept.id, removed])
    pairs++
    all.add(key)
    const metres = Math.hypot(original.target.x - altered.target.x, original.target.y - altered.target.y)
    const changed = metres > 0 || original.facing !== altered.facing || original.swing !== altered.swing
    if (changed) { moved.add(key); changes++ }
    if (metres >= 1) { metre.add(key); atLeastMetre++ }
    if (original.action !== altered.action) switched.add(key)
    // Follow the largest separation through the next decision if eligible.
    if (largest && largest.tick + 1 === tick && largest.observer === self.id &&
        largest.runner === kept.id && largest.removed === removed) {
      largest.next = { tick, original: original.action, altered: altered.action, metres,
        identical: isDeepStrictEqual(original, altered), hiddenAt: cause(tick, self.id, kept.id) }
    }
    const snapshot = () => ({ tick, seconds: tick / data.hz, observer: self.id, runner: kept.id,
      removed, keptSeconds: kept.age, missedSeconds: missed?.age ?? null, metres,
      original, altered, lostAt: cause(removed + 1, self.id, kept.id), hiddenAt: cause(tick, self.id, kept.id),
      // Exploratory check on the examples only. Keep all measured positions
      // and velocities fixed and exchange only the age, in both directions.
      ageAloneReverses: changed && missed ? isDeepStrictEqual(change({ ...kept, age: missed.age }), altered) &&
        isDeepStrictEqual(change({ ...missed, age: kept.age }), original) : undefined })
    if (tick === known.tick && self.id === known.observer && kept.id === known.runner) reference = snapshot()
    if (changed && !first) first = snapshot()
    if (!largest || metres > largest.metres) largest = snapshot()
  }
}
assert.ok(reference)
console.log(JSON.stringify({ verified, ticks: { pairs, changes, atLeastMetre },
  gaps: { total: all.size, changed: moved.size, atLeastMetre: metre.size, changedAction: switched.size },
  reference, first, largest }, null, 2))
