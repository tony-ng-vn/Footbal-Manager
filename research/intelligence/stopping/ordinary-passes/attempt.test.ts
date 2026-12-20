import assert from 'node:assert/strict'
import test from 'node:test'
import { passOptions, passStart } from '../../../../src/pass-scenarios.ts'
import { recordPossession } from '../../../../src/possession.ts'
import { probe } from '../opponent-history/signal.ts'
import { attempt, readAttempt } from './attempt.ts'

test('an immediate start preserves the earlier cue and still sees motion after contact', () => {
  for (const seed of [77000008, 77000003]) { // Kicks just before and just after 400 ms.
    for (const ticks of [2, 8]) {
      const world = passStart(seed)
      const { before, through, result } = attempt(world, ticks, 0)
      assert.deepEqual({ motion: before, received: result[1] }, probe(world, ticks))
      assert.equal(through, ticks === 2)
      assert.equal(before, seed === 77000008 ? null : through)
    }
  }
})

test('a live start and its fixed replay share the same sightings and score', () => {
  const world = passStart(77000008)
  let slot = 0
  const samples = recordPossession(world, { ...passOptions(0, 8), shouldStart: () => slot++ === 10 })
  const played = readAttempt(samples, 10)
  assert.deepEqual(played, attempt(world, 8, 10))
  assert.deepEqual(played, { before: false, through: false, result: [10, true, true, true] })
  assert.deepEqual(attempt(passStart(77000002), 2, 1),
    { before: true, through: true, result: [1, true, false, false] })
})

test('only the two recorded views from the passer can supply a cue', () => {
  const samples = recordPossession(passStart(77000004), passOptions(0, 2))
  const seen = (tick: number) => samples[tick].decisions.find(d => d.seen.self.id === 'home-8')!.seen
  const defender = (tick: number) => seen(tick).others.find(p => p.id === 'away-3')!
  Object.assign(defender(0), { vx: .1, vy: 0 })
  Object.assign(defender(8), { vx: 0, vy: 0 })
  assert.equal(readAttempt(samples, 0).through, false) // Exactly 0.1 m/s.
  defender(8).vy = .1
  assert.equal(readAttempt(samples, 0).through, true) // Same speed, different direction.

  const unknown = { before: null, through: null, result: [0, true, true, true] }
  assert.deepEqual(readAttempt(samples.toSpliced(8, 1), 0), unknown)
  seen(8).others = []
  assert.deepEqual(readAttempt(samples, 0), unknown)
})

test('both entry points reject starts outside the eleven slots', () => {
  const world = passStart(77000000)
  const samples = recordPossession(world, passOptions(0, 2))
  for (const slot of [-1, .5, 11]) {
    assert.throws(() => attempt(world, 2, slot), RangeError)
    assert.throws(() => readAttempt(samples, slot), RangeError)
  }
})
