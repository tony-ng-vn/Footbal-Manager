import assert from 'node:assert/strict'
import test from 'node:test'
import { errors } from './summary.ts'

test('use errors on the same attempts, count ties and leave empty rows unmeasured', () => {
  const values = [
    { late: .5, combined: 1, actual: 1, early: 1, still: 1 },
    { late: 1, combined: 1.25, actual: 1, early: 1, still: 1 },
    { late: .75, combined: 1.25, actual: 1, early: 1, still: 1 },
  ]
  const result = errors(values)
  assert.deepEqual([result.smaller, result.tied, result.larger], [1, 1, 1])
  assert.equal(result.recent, 25)
  assert.equal(result.change, -25 / 3)
  assert.equal(errors([]).change, null)
})
