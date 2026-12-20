import assert from 'node:assert/strict'
import test from 'node:test'
import { firstPass, select } from './summary.ts'
import type { Arm } from '../execution/link.ts'

test('a joint removal uses the one applicable branch or the unmodified control', () => {
  const single = { earlier: 1 }
  assert.equal(select(single, 'both', 0), 1)
  assert.equal(select(single, 'exclusive', 0), 0)
  assert.equal(select({ exclusive: 2 }, 'both', 0), 2)
  assert.equal(select({}, 'both', 0), 0)
  assert.equal(select({ earlier: 1, exclusive: 2, both: 3 }, 'both', 0), 3)
  assert.throws(() => select({ earlier: 1, exclusive: 2 }, 'both', 0))
})

test('the first pass request may use a different choice from the strike or predate this window', () => {
  const choice = { tick: 14, receiver: 'm', candidates: ['m'], action: 'pass' as const, swing: 4, aim: { x: 5, y: 0 } }
  const request = { tick: 15, origin: 14, action: 'pass' as const, swing: 4, boot: 0, recovering: false }
  const arm: Arm = { choices: [choice, { ...choice, tick: 18, receiver: 'n', candidates: ['n'] }],
    requests: [{ ...request, tick: 13, origin: 10, action: 'carry' }, request,
      { ...request, tick: 20, origin: 18 }], last: 22, stop: 'other', impact: null }
  assert.equal(firstPass(arm), 'm')
  assert.equal(firstPass({ ...arm, requests: [] }), null)
  assert.equal(firstPass({ ...arm, requests: [{ ...request, origin: 5 }] }), null)
})
