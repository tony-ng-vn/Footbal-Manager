import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TICK_HZ } from '../../../src/types.ts'
import { forecast, score, ratio } from './match-cues.ts'

const ball = { x: 0, y: 0, age: 0 }
const self = { id: 'a', team: 0 as const }
const first = { id: 'b', team: self.team, x: -1, y: 0, facing: Math.PI / 2, age: 0 }
const other = { ...first, id: 'c', x: 0, y: -2 }

test('pass cues require simultaneous sightings and anticipate every visible teammate', () => {
  const sight = { self, ball, others: [first, other, { ...other, team: 1 as const, id: 'd' }] }
  const cues = forecast(sight).cues
  assert.deepEqual([...cues.keys()], ['b', 'c'])
  assert.equal(cues.get('b')!.line, 0)
  assert.ok(Math.abs(cues.get('c')!.line - Math.PI / 2) < .0001)
  assert.equal(forecast({ ...sight, ball: { ...ball, age: .05 } }).cues.size, 0)
  assert.equal(forecast({ ...sight, others: [{ ...first, age: .05 }] }).cues.size, 0)
})

test('the scorer counts both observers, ignores late sightings and rejects interrupted flight', () => {
  const strike = { time: .6, player: first.id, team: self.team, position: ball, kind: 'strike' as const, action: 'pass' as const }
  const frames = Array.from({ length: TICK_HZ }, (_, i) => ({
    ball: { x: i / TICK_HZ > strike.time ? .4 : 0, y: 0 },
    beliefs: [self, first, other].map(p => ({ self: p, ball, others: p === self || i > 8 ? [first] : [] })),
  }))
  const one = score({ frames, events: [strike] }, 200)
  assert.equal(one.live.passes, 1)
  assert.equal(one.live.seen, 1)
  assert.equal(one.live.line, 1)
  assert.equal(one.live.body, 0)
  const two = score({ frames, events: [strike, { ...strike, time: .69, kind: 'touch' }] }, 200)
  assert.equal(two.live.passes, 0)
  assert.equal(two.excluded.interrupted, 1)
  const deflected = { frames, events: [strike], frameHits: [{ time: .65 }] }
  assert.equal(score(deflected, 200).excluded.interrupted, 1)
  const simultaneous = { ...strike, kind: 'touch' as const, player: 'c' }
  assert.equal(score({ frames, events: [simultaneous, strike] }, 200).excluded.interrupted, 1)
})

test('cluster intervals weight observer opportunities and keep both observers in one match', () => {
  const pooled = ratio([[1, 2], [8, 8], [0, 0]])
  assert.equal(pooled!.n, 3)
  assert.ok(Math.abs(pooled!.pp - 90) < 1e-8)
  assert.equal(ratio([[0, 0], [0, 0]]), null)
})
