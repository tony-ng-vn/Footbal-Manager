import assert from 'node:assert/strict'
import test from 'node:test'
import type { Intent, MatchEvent } from '../../../../src/small-match/model.ts'
import { classify, intentions, loadAt, type Stroke } from './timing.ts'

const pass: Intent = { action: 'pass', aim: { x: 6, y: 0 }, facing: 0, target: { x: -.48, y: 0 },
  swing: 9, reason: 'A lateral pass.' }
const contact: MatchEvent = { time: 1.1, player: 'p', team: 1, kind: 'strike',
  action: 'pass', position: { x: 0, y: 0 }, speed: 4 }
const stroke: Stroke = { player: 'p', end: 132, swing: 3, plant: -1, inspected: true }

test('an approach and its request share one aim, even when the next choice has the same coordinates', () => {
  const see = intentions<number>()
  const chase: Intent = { ...pass, action: 'chase', swing: 0 }
  assert.equal(see(chase, 16), 16)
  assert.equal(see(pass, 20), 16)
  assert.equal(see(structuredClone(pass), 21), 21)
  assert.equal(see({ ...chase, aim: undefined }, 22), undefined)
})

test('a powered event must match one spent transition within its own reporting batch', () => {
  assert.equal(loadAt(contact, [stroke]), stroke)
  assert.equal(loadAt(contact, [{ ...stroke, end: 133 }])?.end, 133)
  assert.equal(loadAt(contact, [{ ...stroke, end: 131 }]), null)
  assert.equal(loadAt(contact, [{ ...stroke, player: 'q' }]), null)
  assert.equal(loadAt(contact, [stroke, { ...stroke, end: 133 }]), null)
  assert.equal(loadAt({ ...contact, kind: 'touch' }, [stroke]), null)
})

test('use delivery order at the request boundary and keep a first touch distinct from a pass', () => {
  const incoming = { ...contact, time: 1, player: 'r' }
  const touch: MatchEvent = { ...contact, time: 1, kind: 'touch' }
  const events = [{ tick: 20, events: [incoming] }, { tick: 21, events: [touch] }, { tick: 22, events: [contact] }]
  const result = classify(20, 'p', events)
  assert.equal(result.first, touch)
  assert.equal(result.pass, contact)
  assert.equal(result.batch, 22)
  assert.equal(classify(20, 'p', [{ tick: 21, events: [incoming] }, ...events]).pass, null)
})

test('a whistle or another player taking control closes the chance before a later strike', () => {
  for (const kind of ['offside', 'second-touch', 'out', 'restart', 'goal', 'control'] as const) {
    const stop = { ...contact, time: 1.05, kind, player: 'r' }
    const result = classify(20, 'p', [{ tick: 21, events: [stop] }, { tick: 22, events: [contact] }])
    assert.equal(result.pass, null)
    assert.equal(result.stop, kind)
  }
  const tooLate = { ...contact, time: 2.0001 }
  assert.equal(classify(20, 'p', [{ tick: 41, events: [tooLate] }]).pass, null)
  assert.equal(classify(20, 'p', [{ tick: 41, events: [{ ...tooLate, time: 2 }] }]).pass?.time, 2)
})
