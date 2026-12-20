import assert from 'node:assert/strict'
import test from 'node:test'
import type { Belief, Intent, MatchEvent } from '../../../../src/small-match/model.ts'
import { gauge, measure, type Batch } from './measure.ts'

const view = (tick: number): Belief => ({
  self: { id: 'p', team: 0, number: 8, keeper: false, x: tick, y: 0, vx: 0, vy: 0, facing: 0 },
  others: [], tick, justTouched: false, ball: { age: 0, x: 0, y: 0, vx: 0, vy: 0 },
})
const pass: Intent = { action: 'pass', swing: 9, aim: { x: 6, y: 0 }, target: { x: -.7, y: 0 },
  reason: 'A short pass.', facing: 0 }
const chase: Intent = { ...pass, swing: 0, action: 'chase' }
const kick: MatchEvent = { time: 1.1, player: 'p', team: 0, kind: 'strike', position: { x: 1, y: 0 },
  action: 'pass', speed: 5 }
function batch(tick: number, events: MatchEvent[] = []): Batch {
  return { tick, events, strokes: [], active: new Map() }
}
function sample() {
  const tracker = gauge()
  const batches = Array.from({ length: 42 }, (_, i) => batch(i))
  const see = (tick: number, plan: Intent) => tracker(view(tick), plan, 0, batches[tick].active)
  see(16, chase)
  const first = see(20, pass)!
  assert(first)
  assert(!see(21, pass))
  batches[22].events.push(kick)
  batches[22].strokes.push({ player: 'p', end: 132, inspected: true, plant: 1, swing: 3 })
  return { first, see, batches }
}
const estimates = { releaseTime: (p: { x: number }) => p.x / 100, windup: (s: number) => .05 + s / 60 }

test('keep separate choice, request and full-power clocks, event speed and achieved swing', () => {
  const { first, batches } = sample()
  const row = measure(first, batches, estimates)
  assert.equal(row.choice, 16)
  assert.equal(row.tick, 20)
  assert.equal(row.estimated, .16)
  assert.equal(row.revised, .2)
  assert.equal(row.windup, .2)
  assert.equal(row.contact?.stroke?.swing, 3)
  assert.equal(row.contact?.speed, 5)
  assert.equal(row.contact?.time, 1.1)
  assert(row.clean)
})

test('a later request can describe a physical event without claiming a clean decision', () => {
  const { first, see, batches } = sample()
  see(22, chase)
  const again = see(23, pass)!
  assert(!again.initial)
  see(24, chase)
  assert(see(25, structuredClone(pass))!.initial)
  batches[21].active.clear()
  assert(!measure(first, batches, estimates).clean)
  batches[22].events.length = 0
  assert.equal(measure(first, batches, estimates).contact, null)
})

test('separate interruptions, unobserved power and prior touches from an uninterrupted strike', () => {
  for (const why of ['missing', 'touch', 'whistle']) {
    const { first, batches } = sample()
    if (why === 'missing') batches[22].strokes.length = 0
    if (why === 'touch') batches[21].events.push({ ...kick, kind: 'touch', time: 1.01 })
    if (why === 'whistle') batches[22].events.push({ ...kick, kind: 'offside' })
    const row = measure(first, batches, estimates)
    assert.equal(row.stop, 'pass')
    assert(row.contact && !row.clean)
  }
})

test('do not attribute an interrupted approach to the original estimate', () => {
  for (const tick of [17, 20]) {
    const { first, batches } = sample()
    batches[tick].events.push({ ...kick, time: tick / 20, kind: 'touch', player: 'r' })
    const result = measure(first, batches, estimates)
    assert(!result.clean)
    assert(result.requestClean && result.interrupted)
  }
  const { first, batches } = sample()
  batches[16].events.push({ ...kick, time: .8, kind: 'touch', player: 'r' })
  assert(measure(first, batches, estimates).clean)
})

test('do not credit a joint impulse to one boot just because its event was listed first', () => {
  for (const prior of [true, false]) {
    const { first, batches } = sample()
    batches[22].events.splice(prior ? 0 : 1, 0, { ...kick, kind: 'touch', player: 'r' })
    const result = measure(first, batches, estimates)
    assert(!result.clean)
    assert(result.contact?.joint && !result.requestClean)
  }
})

test('a simultaneous powered challenge is present whichever strike is listed first', () => {
  for (const prior of [true, false]) {
    const { first, batches } = sample()
    batches[22].events.splice(prior ? 0 : 1, 0, { ...kick, action: 'shoot', player: 'r' })
    const result = measure(first, batches, estimates)
    assert.equal(result.stop, 'pass')
    assert(result.contact?.joint && !result.clean)
  }
})

test('the first aligned plant belongs to the current unbroken request, even on a miss', () => {
  const { first, batches } = sample()
  batches[22].events.length = 0
  batches[21].plants = [{ player: 'q', end: 121 }, { player: 'p', end: 124 }]
  const row = measure(first, batches, estimates)
  assert.equal(row.stop, 'timeout')
  assert.equal(row.plant, 123 / 120)
  batches[21].plants = []
  batches[21].active.clear()
  batches[22].plants = [{ player: 'p', end: 128 }]
  assert.equal(measure(first, batches, estimates).plant, null)
})

test('a plant after competing control is not part of the request', () => {
  const { first, batches } = sample()
  batches[21].events.push({ ...kick, kind: 'control', player: 'r', time: 1.01 })
  batches[21].plants = [{ player: 'p', end: 124 }]
  assert.equal(measure(first, batches, estimates).plant, null)
})

test('a step starting with the request must not precede the request by rounding', () => {
  const batches = Array.from({ length: 59 }, (_, i) => batch(i))
  const request = gauge()(view(37), pass, 0, batches[37].active)!
  batches[38].plants = [{ player: 'p', end: 37 * 6 + 1 }]
  assert.equal(measure(request, batches, estimates).plant, 37 / 20)
})
