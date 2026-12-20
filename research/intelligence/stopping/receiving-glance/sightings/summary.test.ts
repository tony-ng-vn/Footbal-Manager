import assert from 'node:assert/strict'
import test from 'node:test'
import { counts, differences } from './summary.ts'
import type { Track } from './clock.ts'

test('two earlier opponents in one approach contribute one case and two tracks', () => {
  const a: Track = { id: 'a', mate: false, initial: null, full: [1], restricted: [2],
    order: 'earlier', difference: 'sight' }
  const b = { ...a, id: 'b' }
  const c: Track = { ...a, id: 'c', full: [], order: 'restrictedOnly' }
  const summary = counts([[a, b, c], [a], []])
  assert.equal(summary.n, 4)
  assert.equal(summary.cases.earlier, 2)
  assert.equal(summary.tracks.earlier, 3)
  assert.equal(summary.tracks.restrictedOnly, 1)
  assert.equal(summary.tracks.later, 0)
})

test('distinguish an action change, a new recipient and a change of aim', () => {
  const waiting = { action: 'pass' as const, receiver: 'm', aim: { x: 2, y: 2 }, swing: 5, candidates: ['m', 'n'] }
  const selected = { ...waiting, receiver: 'n', aim: { x: 2, y: 4 } }
  const rest = { ...waiting, aim: { x: 2, y: 8 } }
  const all = { ...waiting, action: 'carry' as const, receiver: null }
  const choices = [{ waiting, selected, rest, all, immediate: waiting }]
  assert.deepEqual(differences(choices, 'selected'), { action: 0, toPass: 0, fromPass: 0, teammate: 1, kick: 1 })
  assert.deepEqual(differences(choices, 'rest'), { action: 0, toPass: 0, fromPass: 0, teammate: 0, kick: 1 })
  assert.deepEqual(differences(choices, 'all'), { action: 1, toPass: 0, fromPass: 1, teammate: 0, kick: 1 })
})
