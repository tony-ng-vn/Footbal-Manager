import assert from 'node:assert/strict'
import test from 'node:test'
import { errors, exposure } from './summary.ts'

const actual = { x: 2, y: 3, vx: 1, vy: 0 }
const other = { x: 5, y: 7, vx: 1, vy: -2 }

test('a missing track cannot count as perfect or dilute a paired error', () => {
  const result = errors([{ actual, early: other, late: actual }, { actual, early: null, late: other }])
  assert.deepEqual(result, { records: 2, paired: 1, missingEarly: 1, missingLate: 0,
    early: { metres: 5, velocityError: 2 }, late: { metres: 0, velocityError: 0 } })
  assert.equal(errors([]).early.metres, null)
})

test('equal totals can hide unequal counts for the same rivals', () => {
  const a = { id: 'a', keep: [1], received: [1] }
  const b = { id: 'b', keep: [1], received: [] }
  const late = [{ id: 'a', keep: [3], received: [] }, { id: 'b', keep: [4], received: [4] }]
  assert.deepEqual(exposure([a, b], late), { slots: 2, missedEarly: 1, missedLate: 1, unequal: 2 })
  assert.deepEqual(exposure([a, b], [a, b]), { slots: 2, missedEarly: 1, missedLate: 1, unequal: 0 })
  assert.throws(() => exposure([a, b], [late[1], late[0]]))
})
