import assert from 'node:assert/strict'
import test from 'node:test'
import { mix, samples, type Rival } from './tracks.ts'

const estimate = { id: 'a', number: 3, team: 0 as const, keeper: false, age: .45,
  x: 2, y: 4, vx: 1, vy: 3, facing: .5 }
const rival: Rival = { id: 'a', early: estimate,
  late: { ...estimate, x: 2.1, y: 4.15, age: .3, vx: 2, vy: -2, facing: 1 } }

test('change the age without moving the opponent or overwriting the recorded heading', () => {
  const other = { ...estimate, id: 'b', team: 1 as const }
  const before = structuredClone(rival)
  const choose = (fields: Parameters<typeof mix>[2]) => mix([other], [rival], fields)
  assert.deepEqual(choose([]), [estimate, other])
  assert.deepEqual(choose(['age']), [{ ...estimate, age: .3 }, other])
  assert.deepEqual(choose(['position', 'velocity']), [{ ...rival.late, age: .45, facing: .5 }, other])
  assert.deepEqual(choose(['position', 'age', 'velocity', 'facing']), [rival.late, other])
  assert.deepEqual(rival, before)
  assert.equal(samples([rival]).length, 8)
})

test('an expired track can only be exchanged whole and can replace an existing record', () => {
  const missing = { ...rival, early: null }
  assert.deepEqual(mix([estimate], [missing], ['age', 'velocity', 'position']), [])
  assert.deepEqual(mix([], [missing], ['presence']), [rival.late])
  assert.deepEqual(mix([estimate], [{ ...rival, late: null }], ['presence']), [])
  const another = { id: 'b', early: { ...estimate, id: 'b' }, late: { ...estimate, id: 'b' } }
  assert.equal(samples([missing, another]).length, 16)
  assert.throws(() => mix([], [rival, rival], []))
})
