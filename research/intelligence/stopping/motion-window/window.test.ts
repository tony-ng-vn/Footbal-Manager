import assert from 'node:assert/strict'
import test from 'node:test'
import type { Belief, Intent, Runner } from '../../../../src/small-match/model.ts'
import { features } from '../../../small-match/release/policy.ts'
import { history } from './window.ts'

const self: Runner = { team: 0, id: 'a', number: 7, keeper: false, x: -1.6, y: 0, vx: 3, vy: 0, facing: 0 }
const plan: Intent = { action: 'pass', facing: 0, target: { x: -.5, y: 0 }, swing: 7, aim: { x: 9, y: 0 },
  reason: 'Lead a teammate.' }

function sample(tick: number, y: number, age = 0): Belief {
  return { tick, self, justTouched: false, ball: { x: 0, y: 0, vx: 0, vy: 0, age: 0 },
    others: [
      { ...self, id: 'b', number: 8, x: 9, age: 0 },
      { ...self, team: 1, id: 'c', x: 2, y, vx: 0, vy: 5, age },
    ] }
}

test('only the observed motion changes when a passer can pair both earlier positions', () => {
  const observe = history()
  for (const [i, y] of [1.25, 1, .75, .75].entries()) observe(sample(i, y))
  const view = sample(4, 1), pristine = structuredClone(view)
  const { early, late, still, paired, both } = observe(view, plan)!
  assert.equal(paired, 1)
  assert.deepEqual(late, features(view, plan))
  const replace = (vy: number) => features({ ...view, others: [view.others[0], { ...view.others[1], vy }] }, plan)
  assert.deepEqual(early, replace(-1.25))
  assert.deepEqual(still, replace(0))
  assert.deepEqual(both, replace(6))
  assert.notDeepEqual(early, late)
  assert.deepEqual(view, pristine)
})

test('stale tracks, whistles and missing private frames cannot supply a paired sighting', () => {
  for (const missing of [0, 3, 4, 'gap', 'whistle']) {
    const observe = history()
    for (let tick = 0; tick < 5; tick++) {
      if (missing === 'gap' && tick === 2) continue
      const view = sample(tick, tick / 4, missing === tick ? .05 : 0)
      if (missing === 'whistle' && tick === 1)
        view.restart = { kind: 'kickoff', team: 0, spot: { x: 0, y: 0 }, taker: 'a' }
      const result = observe(view, tick === 4 ? plan : undefined)
      if (tick !== 4) continue
      assert.equal(result!.paired, 0)
      assert.deepEqual(result!.early, features(view, plan))
      assert.deepEqual(result!.still, result!.late)
      assert.deepEqual(result!.both, result!.late)
      assert.equal(result!.lane, null)
    }
  }
})

test('a stationary rival is observed and a private history belongs to one passer', () => {
  const observe = history()
  for (let i = 0; i < 5; i++) {
    const view = sample(i, 1)
    view.others[1].vy = 0
    const output = observe(view, i === 4 ? plan : undefined)
    if (output) {
      assert.equal(output.paired, 1)
      assert.deepEqual(output.early, output.late)
      assert.deepEqual(output.early, output.still)
    }
  }
  const other = sample(5, 1)
  other.self = { ...self, id: 'x' }
  assert.throws(() => observe(other), /player/)
})
