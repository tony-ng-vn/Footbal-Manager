import test from 'node:test'
import assert from 'node:assert/strict'
import { fitHistory, rememberBins } from './history.ts'

test('identical latest motion can support different beliefs when earlier looks differ', () => {
  const data = [{ rows:[{evidence:[0,2]},{evidence:[1,2]}] }]
  const table = fitHistory(data)
  const left = rememberBins(table), right = rememberBins(table)
  assert.deepEqual(left(0),[2,1])
  assert.deepEqual(right(1),[1,2])
  assert.deepEqual(left(2),[2,1])
  assert.deepEqual(right(2),[1,2])
  assert.deepEqual(left(7),[2,1])
  assert.equal(rememberBins(table)(9),undefined)
})
