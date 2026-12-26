import assert from 'node:assert/strict'
import test from 'node:test'
import { makeCoach, possession } from '../../src/eleven/coaching.ts'
import { TICK_HZ } from '../../src/types.ts'
import { regulation } from '../../src/eleven/formation.ts'
import { fixture, intervene, menu, parity, visits } from './replay.ts'

test('research interception passes through the stock match including a change of ends', () => {
  parity({ ...fixture(1100000000, false), halfSeconds: 60 })
  parity({ ...fixture(1100000004, true), halfSeconds: 20 })
})

test('each alternative replaces the proposal without stacking', () => {
  for (const arm of menu) {
    const coach = makeCoach(possession)
    const proposals = [0, 1, 2, 3].map(t => coach.observe({
      tick: t * TICK_HZ, possession: 'them', progress: -.2, behind: 1, pressure: 1
    }))
    const change = proposals[3]!
    assert.equal(change.key, 'line')
    intervene(coach.plan, change, arm)
    const expected = structuredClone(possession)
    if (arm === 'accept') expected.line -= 4
    else if (arm !== 'hold') {
      const k = arm.slice(0, -1) as 'width' | 'direct' | 'press'
      expected[k] += (arm.endsWith('+') ? 1 : -1) * (k === 'width' ? .08 : .12)
    }
    assert.deepEqual(coach.plan, expected)
    assert.throws(() => intervene(coach.plan, change, 'shoot'))
  }
})

test('box visits require attacking control and persist through loose ticks until exit', () => {
  const players = [
    { id: 'home-9', team: 0 as const }, { id: 'home-8', team: 0 as const }, { id: 'away-9', team: 1 as const }
  ]
  const box = visits(regulation)
  const read = (x: number, control?: string, y = 0) => box.read({
    players, ball: { x, y, z: .11 }, control
  }, 1)
  read(40)
  read(40, 'away-9')
  read(40, 'home-9', 25)
  assert.deepEqual(box.entries, [0, 0])
  read(40, 'home-9')
  read(40)
  read(41, 'home-8')
  read(20, 'home-8')
  read(36, 'home-8')
  read(-41, 'away-9')
  assert.deepEqual(box.entries, [2, 1])
})
