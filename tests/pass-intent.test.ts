import test from 'node:test'
import assert from 'node:assert/strict'
import { makeBrain } from '../src/small-match/player.ts'
import type { Runner } from '../src/small-match/model.ts'

const self: Runner = { id: 'a', team: 0, number: 8, keeper: false, x: -1, y: 0, vx: 0, vy: 0, facing: 0 }
const mate = { ...self, id: 'b', number: 9, x: 8 }
const defender = { ...mate, team: 1 as const, id: 'c', x: 4 }

function sequence() {
  const decide = makeBrain(() => { throw Error('Unexpected support') }, {
    timedRoutes: true, lead: 0,
    value: (_view, kick) => kick.action === 'pass' ? 4 : kick.action === 'carry' ? 2 : -10
  })()
  return (tick: number, others: Runner[]) => decide({ tick, self, others, justTouched: false,
    ball: { x: 0, y: 0, vx: 0, vy: 0 } })
}

test('a receiver moving into space changes the aim and records the new sighting', () => {
  const see = sequence()
  assert.equal(see(0, [mate]).aim?.y, 0)
  const revised = see(1, [{ ...mate, y: 1 }])
  assert.equal(revised.aim?.y, 1)
  assert.equal(revised.chosenAt, 1)
})

test('a newly blocked route can lose to a carry before the commitment expires', () => {
  const see = sequence()
  assert.equal(see(0, [mate]).aim?.x, 8)
  const revised = see(1, [mate, defender])
  assert.equal(revised.chosenAt, 1)
  assert.ok(revised.aim && revised.aim.x < 8)
})

test('minor movement keeps the existing aim and choice time', () => {
  const see = sequence()
  const first = see(0, [mate])
  const next = see(1, [{ ...mate, y: .001 }])
  assert.deepEqual(next.aim, first.aim)
  assert.equal(next.chosenAt, 0)
})
