import assert from 'node:assert/strict'
import test from 'node:test'
import type { Belief, Intent } from '../../../../src/small-match/model.ts'
import { TICK_HZ } from '../../../../src/types.ts'
import { eligible } from './observe.ts'

test('one new swing includes the last complete window and excludes power still in flight', () => {
  const view: Belief = { self: { id: 'p', facing: 0, number: 1, team: 0, keeper: false,
    x: 0, y: 0, vx: 0, vy: 0 }, tick: 57 * TICK_HZ, others: [], justTouched: false }
  const plan: Intent = { action: 'pass', target: { x: 1, y: 0 }, facing: 0, swing: 4, reason: 'Pass.' }
  assert(eligible(view, plan, false, 0))
  assert(!eligible(view, plan, true, 0))
  assert(!eligible(view, plan, false, .1))
  assert(!eligible({ ...view, recovering: true }, plan, false, 0))
  assert(!eligible({ ...view, tick: view.tick + 1 }, plan, false, 0))
  assert(!eligible({ ...view, restart: { taker: 'p', team: 0, spot: { x: 0, y: 0 }, kind: 'kickoff' } }, plan, false, 0))
  assert(!eligible(view, { ...plan, swing: 0 }, false, 0))
  assert(!eligible(view, { ...plan, action: 'shoot' }, false, 0))
})
