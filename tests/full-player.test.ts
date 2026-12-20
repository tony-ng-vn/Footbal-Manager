import test from 'node:test'
import assert from 'node:assert/strict'
import { makeBrain } from '../src/small-match/player.ts'
import type { Belief, Runner, Sight } from '../src/small-match/model.ts'

const pitch = { length: 105, width: 68, goalWidth: 7.32, goalHeight: 2.44 }
const runner: Runner = { id: 'a', number: 8, team: 0, keeper: false, x: -33, y: 0, vx: 0, vy: 0, facing: Math.PI }
const sight: Sight = { tick: 0, self: runner, others: [], justTouched: false, ball: { x: -36, y: 0, vx: 0, vy: 0 } }
const unexpected = () => { throw new Error('Expected to be first to the ball') }

test('a player can intercept outside the drill and shoot toward either configured goal', () => {
  for (const homeDirection of [1,-1] as const) {
    const decide = makeBrain(unexpected, { pitch, homeDirection })()
    const self = { ...runner, x: -runner.x * homeDirection, facing: homeDirection === 1 ? 0 : Math.PI }
    const chase = decide({ ...sight, self, ball: { ...sight.ball, x: 36 * homeDirection } })
    assert(chase.target.x * homeDirection > 34)
    // A second independent opening, without an impossible 13 m jump between sightings.
    const shot = makeBrain(unexpected, { pitch, homeDirection })()({ ...sight, self: { ...self, x: 48 * homeDirection },
      ball: { ...sight.ball, x: 49 * homeDirection } })
    assert.equal(shot.aim?.x, homeDirection * pitch.length / 2)
  }
})

test('the same opening can expose a marginal outlet to only one peripheral profile', () => {
  const receivers: string[][] = []
  for (const peripheral of [-.15, .15]) {
    const observe = (b: Belief) => receivers.push(b.others.map(p => p.id))
    const decide = makeBrain(unexpected, { pitch, observe, peripheral })()
    decide({ ...sight, others: [{ ...runner, id: 'b', x: -29, y: 10 }] })
  }
  assert.deepEqual(receivers, [['b'], []])
})
