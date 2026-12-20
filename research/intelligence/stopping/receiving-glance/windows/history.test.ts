import assert from 'node:assert/strict'
import test from 'node:test'
import { makeSensor } from '../../../../../src/small-match/perception/sight.ts'
import type { Sight } from '../../../../../src/small-match/model.ts'
import { changes, history } from './history.ts'

const self = { id: 'self', team: 0 as const, keeper: false, number: 8, x: 0, y: 0, vx: 0, vy: 0, facing: 0 }
const start = 2
function input(tick: number): Sight {
  const other = { ...self, id: 'rival', team: 1 as const, number: 3, x: 10 + (tick - start) / 10 }
  return { tick, self, others: [other], justTouched: false, ball: { x: 0, y: 5, vx: 0, vy: 0 } }
}

function observer() {
  const gaze = { direction: Math.PI }
  const see = makeSensor(undefined, .03, gaze)
  return (sight: Sight, visible: boolean) => {
    gaze.direction = visible ? 0 : Math.PI
    return see(sight)
  }
}

test('the last sighting time and position alone miss motion from an earlier look', () => {
  const usual = observer(), glance = observer()
  for (let i = 0; i <= start + 10; i++) {
    const r = i - start
    const a = usual(input(i), r === 10), b = glance(input(i), r === 5 || r === 10)
    if (r === 10) {
      const u = a.others[0], v = b.others[0]
      assert.equal(u.x, v.x)
      assert.equal(u.age, v.age)
      assert.deepEqual([u.vx, v.vx], [0, 2])
    }
  }
})

function scenario(end: number, common: number[] = []) {
  const usual = observer(), glance = observer(), samples = history(start, .03)
  for (let tick = 0; tick <= start + end; tick++) {
    const x = input(tick), delay = tick - start
    const a = usual(x, common.includes(delay)), b = glance(x, delay === 5 || common.includes(delay))
    samples.watch(x, a, b)
  }
  assert.equal(samples.duration, end)
  return samples
}

test('keep the fifth observation exactly once and replay later observations in order', () => {
  const samples = scenario(10, [10])
  const expected = samples.at(5)
  assert.deepEqual([expected.early[0].vx, expected.late[0].vx], [2, 0])
  assert.deepEqual(samples.at(10), expected)
  assert.deepEqual(samples.at(4), { early: expected.late, late: expected.early })
  assert.deepEqual(changes(expected.late, expected.early, 0), { sight: [], motion: ['rival'] })
  assert.deepEqual(samples.at(5), expected)
  assert.throws(() => samples.at(11))
})

test('a gap of six ticks or a second shared sighting erases the earlier speed difference', () => {
  const gap = scenario(11, [11]).at(5)
  assert.equal(gap.early[0].vx, 0)
  assert.deepEqual(gap.early, gap.late)
  const second = scenario(11, [10, 11]).at(5)
  assert(second.early[0].vx > 0)
  assert.deepEqual(second.early, second.late)
})

test('resetting velocity after an unseen approach does not turn signed zero into motion', () => {
  const usual = observer(), glance = observer()
  for (let tick = 0; tick <= 6; tick++) {
    const sight = input(tick)
    sight.others[0].x = 12 - tick / 10
    const a = usual(sight, tick === 6), b = glance(sight, tick === 0 || tick === 6)
    if (tick === 6) {
      assert(b.others[0].vx === 0)
      assert.equal(a.others[0].vx, 0)
      assert.deepEqual(changes(a.others, b.others, 0), { sight: [], motion: [] })
    }
  }
})

test('a runner lasts 30 unseen ticks and can leave the comparison at the next tick', () => {
  const old = scenario(35).at(5)
  assert.equal(old.early[0].age, 1.5)
  assert.deepEqual(changes(old.late, old.early, 0), { sight: ['rival'], motion: [] })
  assert.deepEqual(scenario(36).at(5), { early: [], late: [] })
})

test('check every sensor field except the later restart inference', () => {
  const x = input(0), view = observer()(x, false)
  history(0, .03).watch(x, view, { ...view, restrictedPlayer: 'rival' })
  assert.throws(() => history(0, .03).watch(x, view, { ...view, justTouched: true }))
})
