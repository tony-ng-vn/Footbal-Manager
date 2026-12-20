import assert from 'node:assert/strict'
import test from 'node:test'
import type { Belief } from '../../../../../src/small-match/model.ts'
import { trace, type Forecast } from './route.ts'

const self = { id: 'us', team: 1 as const, number: 2, keeper: false, x: 0, y: 2, vx: 0, vy: 0, facing: 0 }
const ball = { x: 0, y: 0, vx: 0, vy: 0, age: 0 }
const early = { ...self, id: 'them', team: 0 as const, age: .4 }
const late = { ...early, age: .15, x: 3 }
const kick = { action: 'carry' as const, aim: { x: 1, y: 0 }, swing: 3, reason: '' }
const bid = { kick, receiver: null, delay: .25, risk: 0, pressure: 0, utility: 0, benefit: 0, cost: .5 }
const view = { self, ball, tick: 1, justTouched: false, others: [early, { ...self, id: 'mate', age: 0 }] }

// Make the two uses of age distinguishable without duplicating football rules.
const tools: Forecast = {
  roll: () => ball, meetingPoint: (_, aim) => aim,
  projectRun: (p, _, age) => ({ ...p, x: p.x + age }),
  danger: ([p, extra]) => { assert(!extra); return p.x + 2 * p.age },
}

test('the projection and interception age can change independently on the same carry', () => {
  const readings = [{ id: early.id, early, late }]
  const choice = { ...view, others: [{ ...early, age: late.age }, view.others[1]] }
  const run = (risk: number) => trace(tools, choice, readings, { ...bid, risk }, true)
  const route = run(.15 + 2 * .15)
  assert.equal(route.early.early, .4 + 2 * .4)
  assert.equal(route.early.late, .4 + 2 * .15)
  assert.equal(route.late.early, .15 + 2 * .4)
  assert.equal(route.late.late, .15 + 2 * .15)
  assert.equal(route.late.positions[0].x, .15)
  assert.throws(() => run(.55))
})

test('an opponent missing in one view has a single possible age when present', () => {
  const route = trace(tools, view, [{ id: early.id, early, late: null }], { ...bid, risk: .4 + 2 * .4 }, false)
  assert.deepEqual(route.early, route.late)
  assert.equal(route.late.late, .4 + 2 * .4)
})

test('the strongest challenge can come from an opponent whose sighting never moved', () => {
  const other = { ...early, id: 'other', x: .6 }
  const both = { ...view, others: [early, other] }
  const measure = { ...tools, danger: (players: Belief['others']) => Math.max(...players.map(p => p.x)) }
  const rival = { id: early.id, early, late }
  const route = trace(measure, both, [rival], { ...bid, risk: .6 + .4 }, false)
  assert.deepEqual(route.late.leaders.early, ['other'])
  assert.deepEqual(route.early.leaders.late, ['other'])
})
