import assert from 'node:assert/strict'
import test from 'node:test'
import type { Belief, Sight, Team } from '../../../../../src/small-match/model.ts'
import { probe } from './probe.ts'

const self = { id: 'p', team: 0 as const, number: 8, x: 1, y: 0, keeper: false, vx: 0, vy: 0, facing: 0 }
const player = (id: string, team: Team, x: number, age = 0) => ({ ...self, id, team, x, age })
const a = player('a', 0, 6), b = player('b', 0, 7), c = player('c', 0, 5)
const parent: Belief = { tick: 19, self, justTouched: false, ball: { x: 0, y: 0, vx: 4, vy: 0, age: 0 },
  others: [a, { ...c, age: .3 }, player('x', 1, 5, .3)] }
const glance: Belief = { ...parent, gaze: .6, others: [a, b, player('x', 1, 9)] }
const sight: Sight = { ...parent, ball: parent.ball!, others: [a, b, { ...c, x: 1 }, player('x', 1, 6.5)] }
const saved = { parent: ['c'], glance: ['a', 'b'] }

// Use a stand-in for each native check to make the four lists explicit.
const line = (v: Belief) => v.others.find(p => p.id === 'x')!.x
const choices = (v: Belief) => v.others.filter(p => p.team === 0 && p.x >= 2)
const eligible = (v: Belief) => choices(v).filter(p => p.x <= line(v)).map(p => p.id)
const distance = (v: Belief) => choices(v).map(p => p.id)
const checks = { eligible, distance, line, direction: 1 as const }

test('a gained option can be beyond the real line and a lost one too close to pass to', () => {
  const before = structuredClone([parent, glance, sight])
  const result = probe(parent, glance, sight, saved, checks)
  assert.deepEqual(result.gained, [
    { id: 'a', update: 'defender', sighting: 'both', position: 'eligible', metres: 6, forward: 6 },
    { id: 'b', update: 'both', sighting: 'exclusive', position: 'beyond', metres: 7, forward: 7 },
  ])
  assert.deepEqual(result.lost, [
    { id: 'c', update: 'teammate', sighting: 'memory', position: 'close', metres: 1, forward: 1 },
  ])
  assert.deepEqual(result.line, { parent: 5, glance: 9, actual: 6.5 })
  assert.deepEqual([parent, glance, sight], before)
})

test('reject the wrong instant, endpoint or an opponent effect with the line test off', () => {
  assert.throws(() => probe(parent, glance, { ...sight, tick: 20 }, saved, checks))
  assert.throws(() => probe(parent, glance, sight, { ...saved, glance: ['a'] }, checks))
  assert.throws(() => probe(parent, glance, sight, saved, { ...checks, distance: eligible }))
  assert.throws(() => probe(parent, glance, sight, saved, { ...checks, line: () => 5 }))
})

test('losing the line estimate removes the filter even with the teammate still visible', () => {
  const unknown = { ...parent, others: [a, { ...c, age: .3 }] }
  const missing = (v: Belief) => v.others.find(p => p.id === 'x')?.x
  const filter = (v: Belief) => missing(v) === undefined ? distance(v) : eligible(v)
  const result = probe(parent, unknown, sight, { parent: ['c'], glance: ['a', 'c'] },
    { eligible: filter, distance, line: missing, direction: 1 })
  assert.equal(result.line.glance, null)
  assert.deepEqual(result.gained, [
    { id: 'a', update: 'defender', sighting: 'both', position: 'eligible', metres: 6, forward: 6 },
  ])
})
