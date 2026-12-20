import assert from 'node:assert/strict'
import test from 'node:test'
import type { Belief } from '../../../../../src/small-match/model.ts'
import type { Choose, Picked } from '../choice/rank.ts'
import { decision } from './decision.ts'

test('swap whole opponent records by identity without changing teammates, the ball or learned runs', () => {
  const self = { id: 's', team: 0 as const, number: 1, x: 0, y: 0, vx: 0, vy: 0, facing: 0, keeper: false }
  const runner = (id: string, x: number) => ({ ...self, id, x, team: id === 'm' ? 0 as const : 1 as const, age: 0 })
  const a: Belief = { self, justTouched: false, tick: 20, ball: { x: 0, y: 0, vx: 1, vy: 0, age: 0 },
    others: [runner('a', 1), runner('b', 2), runner('m', 5)] }
  const b: Belief = { ...a, ball: { ...a.ball!, vx: 2 }, others: [runner('a', 5), runner('c', 4), runner('m', 6)] }
  const carry = (x: number): Picked['kick'] => ({ action: 'carry', swing: 1, aim: { x, y: 0 }, reason: 'forward' })
  const choose: Choose = (view, ball, _, runs) => {
    const last = view.others.at(-1)!
    assert.equal(last.id, 'm')
    assert.equal(last.x, 4 + ball.vx)
    assert.equal(runs?.get('m'), ball.vx)
    return carry(view.others.reduce((sum, p) => sum + p.x, 0))
  }
  const reading = (view: Belief, x: number) => ({ view, choose,
    entry: { kick: carry(x), options: { value: () => 0 }, runs: new Map([['m', view.ball!.vx]]) } })
  const wait = reading(a, 8), now = reading(b, 15)
  const result = decision(wait, now, new Set(['a', 'b']))!
  assert.equal(result.selected.aim.x, 10) // refresh a, drop b, retain m
  assert.equal(result.rest.aim.x, 12) // add c, keeping the waiting estimates of a and b
  assert.equal(result.all.aim.x, 14)
  assert.equal(result.immediate.aim.x, 15)
  assert.equal(decision(wait, { ...now, entry: undefined }, new Set()), null)
  assert.equal(decision({ ...wait, view: { ...a, ball: undefined } }, now, new Set()), null)
})
