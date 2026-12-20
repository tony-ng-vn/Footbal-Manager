import assert from 'node:assert/strict'
import test from 'node:test'
import { secondsAt } from '../timing.ts'
import { atStrike, compare, privateLane } from './lane.ts'

const a = { x: 0, y: 0 }, b = { x: 8, y: 0 }
const rival = { id: 'rival', number: 2, keeper: false, team: 1 as const, x: 4, y: 1, vx: 0, vy: 2, facing: 0 }

test('locate opponents inside the recorded step, including a boundary strike', () => {
  const hit = (time: number) => atStrike([rival], 12, time)
  assert.equal(hit(secondsAt(12))[0].y, 1)
  assert(Math.abs(hit(secondsAt(11.25))[0].y - .9875) < 1e-12)
  assert(Math.abs(hit(secondsAt(11))[0].y - (1 - 2 / 120)) < 1e-12)
  assert.throws(() => hit(secondsAt(10.99)))
  assert.throws(() => hit(secondsAt(12.01)))
  assert.equal(rival.y, 1)
})

test('a fresh rival at the request still needs both earlier observations', () => {
  const self = { ...rival, team: 0 as const, id: 'us' }
  const kick = { action: 'pass' as const, aim: b, swing: 8, target: a, facing: 0, reason: '' }
  for (const missing of [0, 3, 4, -1]) {
    const observe = privateLane()
    for (let tick = 0; tick <= 4; tick++) {
      const p = { ...rival, age: tick === missing ? .1 : 0, y: .25 * tick, vy: 5 }
      const view = { tick, self, ball: { ...a, vx: 1, vy: 0, age: 0 }, justTouched: false, others: [p] }
      const result = observe(view, tick === 4 ? kick : undefined)
      if (tick < 4) assert.equal(result, undefined)
      else if (missing >= 0) assert.equal(result, null)
      else {
        assert.equal(result?.recent[0].id, rival.id)
        assert.equal(result?.older[0].vy, 5)
      }
    }
  }
})

test('a different paired defender can become closest after the request', () => {
  const far = { ...rival, id: 'far', y: 3, vy: -5 }
  const lane = { from: a, to: b, recent: [rival, far], older: [rival, far] }
  const truth = [{ id: 'far', x: 5, y: .15 }, { id: rival.id, x: 4, y: 2 }, { id: 'other', x: 1, y: 0 }]
  const result = compare(lane, .2, .4, truth)
  assert.equal(result.estimate.actual, .15)
  assert.equal(result.estimate.late, 1.4)
  assert.equal(result.hindsight.late, 1)
  assert.deepEqual(result.hindsight.points.late[1], { x: 4, y: 1 })
  assert.equal(result.estimate.points.combined[1].y, 2)
  assert.equal(result.fixed.points.early[1].y, 1.75)
  assert.throws(() => compare(lane, .2, .4, truth.slice(1)))
})
