import assert from 'node:assert/strict'
import test from 'node:test'
import type { Belief, Intent } from '../../../../src/small-match/model.ts'
import { approaches, outlet } from './choices.ts'

const plan: Intent = { action: 'pass', aim: { x: 13, y: 0 }, swing: 8, facing: 0,
  target: { x: -.6, y: 0 }, reason: 'Short pass.' }
function view(tick: number, age = 0): Belief {
  const self = { id: 'a', team: 0, number: 8, keeper: false, x: -1, y: 0, vx: 0, vy: 0, facing: 0 } as const
  return { self, tick, justTouched: false, ball: { x: 0, y: 0, vx: 0, vy: 0, age: 0 },
    others: [{ ...self, id: 'b', team: 1, x: 1.5, age }] }
}

test('measure distance and pressure from the private view including age at that instant', () => {
  assert.deepEqual(outlet(view(3), plan), { metres: 13, pressure: .5 })
  assert.deepEqual(outlet(view(5, .5), plan), { metres: 13, pressure: 0 })
})

test('count abandoned choices, an immediate swing and a late swing separately', () => {
  const record = approaches()
  record.see(view(1), plan, false, false)
  record.see(view(2), plan, false, false)
  record.see(view(3), structuredClone(plan), true, true)
  const next = structuredClone(plan)
  record.see(view(6), next, false, false)
  record.see(view(27), next, true, true)
  assert.deepEqual(record.rows.map(r => [r.tick, r.request]), [[1, null], [3, 3], [6, null]])
})

test('keep the first power request up to the deadline even if it was ineligible', () => {
  const record = approaches()
  record.see(view(1140), plan, false, false)
  record.see(view(1141), structuredClone(plan), true, false)
  record.see(view(1160), plan, true, false)
  record.see(view(1161), plan, true, false)
  assert.equal(record.rows.length, 1)
  assert.equal(record.rows[0].request, 1160)
  assert.equal(record.rows[0].eligible, false)
})
