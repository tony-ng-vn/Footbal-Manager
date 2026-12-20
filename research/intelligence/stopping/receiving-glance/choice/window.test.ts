import assert from 'node:assert/strict'
import test from 'node:test'
import type { Event } from '../../release-time/timing.ts'
import { firstChoice } from './window.ts'

const touch: Event = { time: 1, kind: 'touch', player: 'p', team: 0, action: 'receive', position: { x: 0, y: 0 } }

test('a received event closes the window before the decision at that tick', () => {
  for (const event of [{ ...touch, kind: 'out' }, { ...touch, player: 'r' },
    { ...touch, player: 'r', kind: 'control' }, { ...touch, kind: 'strike' }] as Event[]) {
    const next = firstChoice('p', 20)
    assert.equal(next(21, [event], true, true), undefined)
    assert.equal(next(22, [], true, true), undefined)
  }
  const next = firstChoice('p', 20)
  assert.deepEqual(next(21, [touch], true, false), { delay: 1, agreedBefore: true })
  assert.equal(next(22, [], true, true), undefined)
})

test('only intentions before the first choice count for agreement, even on the deadline', () => {
  const next = firstChoice('p', 20)
  for (let i = 1; i < 60; i++) assert.equal(next(20 + i, [], false, i !== 17), undefined)
  assert.deepEqual(next(80, [], true, true), { delay: 60, agreedBefore: false })
  const late = firstChoice('p', 20)
  for (let i = 1; i <= 60; i++) assert.equal(late(20 + i, [], false, true), undefined)
  assert.equal(late(81, [], true, true), undefined)
})
