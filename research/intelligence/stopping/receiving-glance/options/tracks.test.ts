import assert from 'node:assert/strict'
import test from 'node:test'
import { attribute, mix } from './tracks.ts'
import type { Belief, Team } from '../../../../../src/small-match/model.ts'

test('the same new candidate can require a teammate update, a defender update, both or either', () => {
  const parent: string[] = []
  const newMates = ['mate', 'either'], newRivals = ['rival', 'either']
  const glance = ['mate', 'rival', 'both', 'either']
  const gained = attribute(parent, newMates, newRivals, glance)
  assert.deepEqual(gained.gained, { teammate: ['mate'], defender: ['rival'], both: ['both'], either: ['either'] })
  // If both updates were needed to gain an outlet, undoing either loses it.
  const lost = attribute(glance, newRivals, newMates, parent)
  assert.deepEqual(lost.lost, { teammate: ['mate'], defender: ['rival'], both: ['either'], either: ['both'] })
})

test('two updates can cancel even if one alone would have changed eligibility', () => {
  const effect = attribute(['a'], ['b'], ['a'], ['a'])
  assert.deepEqual(effect.offset.sort(), ['a', 'b'])
  assert.deepEqual(Object.values(effect.gained).flat(), [])
  assert.deepEqual(Object.values(effect.lost).flat(), [])
})

test('swap only one group in a private view, rejecting a different observer or ball position', () => {
  const self = { id: 'p', team: 0 as const, number: 4, x: 0, y: 0, keeper: false, vx: 0, vy: 0, facing: 0 }
  const player = (id: string, team: Team, age: number) => ({ ...self, team, id, age })
  const a: Belief = { tick: 10, self, ball: { x: 4, y: 0, vx: -2, vy: 0, age: 0 },
    others: [player('a', 0, .2), player('c', 1, 0)], justTouched: false }
  const b: Belief = { ...a, gaze: .7, others: [player('b', 0, 0), player('c', 1, .2)] }
  const before = structuredClone([a, b])
  assert.deepEqual(mix(a, b, 'teammate'), { ...a, others: [b.others[0], a.others[1]] })
  assert.deepEqual(mix(a, b, 'defender'), { ...a, others: [a.others[0], b.others[1]] })
  assert.throws(() => mix(a, { ...b, self: { ...self, id: 'r' } }, 'teammate'))
  assert.throws(() => mix(a, { ...b, ball: { ...b.ball!, x: 5 } }, 'defender'))
  assert.deepEqual([a, b], before)
})
