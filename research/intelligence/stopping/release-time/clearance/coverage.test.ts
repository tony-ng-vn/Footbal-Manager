import assert from 'node:assert/strict'
import test from 'node:test'
import { evaluate, type Rival } from './coverage.ts'

const from = { x: 0, y: 0 }, to = { x: 8, y: 0 }
const point = (id: string, y: number) => ({ id, x: 4, y })
const paired = { ids: ['a'], late: 4, combined: 3, from, to }
const visible = { id: 'b', age: 0, projected: point('b', 2) }
const stale = { id: 'c', age: .3, projected: point('c', .5) }
const rival = (id: string, y: number): Rival => point(id, y)

test('use the same extra tracks in both forecasts and keep an unseen closest opponent in the score', () => {
  const truth = [rival('a', 2), rival('b', 2.5), rival('c', 1), rival('d', .1)]
  const result = evaluate(paired, [visible, stale], truth)
  assert.equal(result.source, 'missing')
  assert.deepEqual(result.nearest, ['d'])
  assert.deepEqual(result.paired, { late: 4, combined: 3, actual: .1 })
  assert.deepEqual(result.visible, { late: 2, combined: 2, actual: .1 })
  assert.deepEqual(result.memory, { late: .5, combined: .5, actual: .1 })
  assert.equal(evaluate(paired, [visible, stale], truth.slice(0, 3)).source, 'remembered')
  assert.equal(evaluate(paired, [visible], truth.slice(0, 2)).source, 'paired')
  assert.throws(() => evaluate(paired, [visible], truth.slice(1)))
  assert.throws(() => evaluate(paired, [visible, visible], truth))
})

test('count a tie separately even when one defender was never observed', () => {
  const truth = [rival('a', 1), rival('b', -1)]
  assert.equal(evaluate(paired, [], truth).source, 'tie')
  assert.deepEqual(evaluate(paired, [], truth).memory, { late: 4, combined: 3, actual: 1 })
  assert.equal(evaluate(paired, [visible], [truth[0], rival('b', .9)]).source, 'visible')
})
