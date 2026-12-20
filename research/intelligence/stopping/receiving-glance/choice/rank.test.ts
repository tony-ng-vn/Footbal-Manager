import assert from 'node:assert/strict'
import test from 'node:test'
import type { Belief } from '../../../../../src/small-match/model.ts'
import { playerMemory } from '../../../../../src/small-match/player.ts'
import { compare, makeBrain, picked, type Choose, type Picked } from './rank.ts'

const kick: Picked['kick'] = { action: 'pass', aim: { x: 5, y: -1 }, swing: 3, reason: 'First' }
const options: Picked['options'] = { value: (v, _, facts) => {
  assert.equal(facts.receiver?.x, 5)
  assert.equal(v.ball?.vx, -1)
  return v.others.find(p => p.team === 1)!.x
} }
const self = { id: 's', team: 0 as const, number: 6, x: 0, y: 0, vx: 0, vy: 0, keeper: false, facing: 0 }
const a: Belief = { self, tick: 42, ball: { x: 1, y: 1, vx: -1, vy: 0, age: 0 }, justTouched: false,
  others: [{ ...self, id: 'm', x: 5, age: 0 }, { ...self, id: 'r', x: 4, age: .4, team: 1 }] }
const b: Belief = { ...a, ball: { ...a.ball!, vx: -3 }, others: [{ ...a.others[0], x: 6 },
  { ...a.others[1], x: 2, age: 0 }] }

test('a swing or expiry update is not a fresh choice and later run observations cannot leak back', () => {
  const memory = playerMemory()
  memory.commitment = { kick: structuredClone(kick), from: { x: 0, y: 0 }, end: 50, restart: false, swinging: false }
  memory.runs.continuation.set('m', .7)
  const first = picked(undefined, memory, options)!
  const old = memory.commitment.kick
  memory.commitment.swinging = true
  memory.commitment.end++
  memory.runs.continuation.set('m', .9)
  assert(!picked(old, memory, options))
  memory.commitment.kick = structuredClone(old)
  assert(picked(old, memory, options))
  assert.equal(first.runs?.get('m'), .7)
  assert.notEqual(first.kick, old)
})

test('the original scorer sees the changed opponents but keeps the original teammates, ball and run memory', () => {
  const choose: Choose = (view, ball, priority, runs) => {
    assert.equal(view.ball, ball)
    assert.equal(runs?.get('m'), .7)
    const pass = structuredClone(kick)
    const value = priority.value(view, pass, { base: 10, arrival: pass.aim, metres: 4,
      seconds: .5, receiver: view.others.find(p => p.team === 0) })
    return value > 3 ? pass : { ...kick, action: 'carry' }
  }
  const entry = { kick, options, runs: new Map([['m', .7]]) }
  const result = compare(choose, entry, a, b)
  assert.deepEqual(result.before.candidates, ['m'])
  assert.deepEqual(result.after?.candidates, ['m'])
  assert.equal(result.before.receiver, 'm')
  assert.equal(result.after?.receiver, null)
  assert(result.newAction && result.newTarget && result.newKick)
  assert.equal(compare(choose, entry, a, { ...b, ball: undefined }).after, null)
  assert.throws(() => compare(choose, { ...entry, kick: { ...kick, swing: 8 } }, a, b))
})

test('a choice observer uses only its supplied native memory', () => {
  const memory = playerMemory()
  const config = { offside: true, timedRoutes: true, value: () => 0, adapt: true }
  const brain = makeBrain(() => ({ action: 'hold', swing: 0, target: self, facing: 0, reason: 'test' }),
    config)
  const input = { ...a, ball: a.ball! }
  const ordinary = brain()(input)
  assert.equal(memory.sensor.runners.size, 0)
  assert.deepEqual(brain(memory)(input), ordinary)
  assert.equal(memory.sensor.runners.get('r')?.tick, 42)
  assert.equal(memory.sensor.runners.has('m'), false)
})
