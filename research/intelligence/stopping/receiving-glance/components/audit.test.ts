import assert from 'node:assert/strict'
import test from 'node:test'
import type { Belief } from '../../../../../src/small-match/model.ts'
import type { Reading } from '../execution/trace.ts'
import type { Recorded } from '../values/measure.ts'
import { price } from './audit.ts'

const self = { id: 'us', team: 1 as const, number: 6, keeper: false, x: 0, y: 2, vx: 0, vy: 0, facing: 0 }
const ball = { x: 0, y: 0, vx: 0, vy: 0, age: 0 }
const rival = { ...self, id: 'them', team: 0 as const, age: .4 }
const view = { self, ball, tick: 1, justTouched: false, others: [rival] }
const kick = { action: 'carry' as const, aim: { x: 1, y: 0 }, swing: 3, reason: '' }
const entry = { kick, options: { value: (v: Belief) => v.others[0].age } }

function recorder(offset: number): Recorded {
  return (v, _, options) => {
    const expected = options.value(v, kick, { base: 0, metres: 1, seconds: 0, arrival: kick.aim })
    const benefit = expected + (v.others[0].age === rival.age ? 0 : offset)
    options.measure?.({ kick, receiver: null, pressure: 0, delay: 0, benefit, cost: 0, risk: 0, utility: benefit })
    return kick
  }
}

test('record the substituted view and reject a changed price even with the same winner', () => {
  const reading: Reading = { view, entry, choose: (v, b, options, runs) => recorder(0)(v, b, { ...options, measure() {} }, runs) }
  const others = [{ ...rival, age: .1 }]
  const result = price(reading, recorder(0), others)
  assert.equal(result.bids[0].benefit, .1)
  assert.equal(result.pick.action, 'carry')
  assert.throws(() => price(reading, recorder(1), others))
  assert.equal(view.others[0].age, .4)
})
