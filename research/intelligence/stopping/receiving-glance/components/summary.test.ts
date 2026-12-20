import assert from 'node:assert/strict'
import test from 'node:test'
import type { Bid } from '../values/measure.ts'
import type { Pick } from '../windows/timeline.ts'
import { difference, explanation, prices } from './summary.ts'
import type { Field } from './tracks.ts'

const carry: Pick = { action: 'carry', receiver: null, aim: { x: 1, y: 0 }, swing: 3, candidates: ['a'] }
const pass: Pick = { ...carry, action: 'pass', receiver: 'a' }

test('distinguish a changed outlet list, a target switch and a new direction', () => {
  const extra = { ...pass, candidates: ['a', 'b'] }
  assert.deepEqual(difference(pass, extra), { action: false, target: false, kick: false, menu: true })
  assert.deepEqual(difference(carry, pass), { action: true, target: false, kick: true, menu: false })
  assert.deepEqual(difference(extra, { ...extra, receiver: 'b' }),
    { action: false, target: true, kick: true, menu: false })
  assert(difference(carry, { ...carry, swing: 4 }).kick)
})

test('two separate changes can each suffice but neither can undo the switch alone', () => {
  const variant = (fields: Field[], pick: Pick) => ({ fields, pick })
  const both = [variant([], carry), variant(['age'], pass), variant(['velocity'], pass),
    variant(['age', 'velocity'], pass)]
  assert.deepEqual(explanation(both), { forward: ['age', 'velocity'], reverse: [] })
  both[1].pick = both[2].pick = carry
  assert.deepEqual(explanation(both), { forward: [], reverse: ['age', 'velocity'] })
})

function bid({ action, swing, aim, receiver }: Pick, benefit: number): Bid {
  return { kick: { action, aim, swing, reason: '' }, receiver, benefit, utility: benefit,
    risk: 0, pressure: 0, delay: 0, cost: 0 }
}

test('keep a missing pass unpriced and identify when the original carry disappears', () => {
  const a = bid(carry, 4), b = bid({ ...carry, swing: 4 }, 5), c = bid(pass, 4.5)
  const other = bid({ ...pass, receiver: 'b' }, 3)
  const result = prices([a, other], [b, c, other], 'a')
  assert.equal(result.early.margin, null)
  assert.equal(result.early.bestPass, 'b')
  assert.equal(result.late.margin, -.5)
  assert.equal(result.late.original, null)
  assert.equal(result.change, null)
  const retry = prices([a, c], [b, a, c], 'a')
  assert.equal(retry.late.original, 4)
  assert.equal(retry.change?.margin, -1)
})
