import assert from 'node:assert/strict'
import test from 'node:test'
import { stream } from '../src/small-match/engine.ts'
import { play } from '../src/small-match/index.ts'
import { makeBrain } from '../src/small-match/player.ts'
import { support } from '../src/small-match/team.ts'
import { motor } from '../src/small-match/movement.ts'
import { TICK_HZ } from '../src/types.ts'

test('pausing between arbitrary samples keeps controller and physical state and event ordering', () => {
  const seed = 42, seconds = 5
  const expected = play(seed, seconds)
  const brain = makeBrain(support)
  const game = stream({ seed, seconds, brains: [brain, brain], motor })
  let events = 0
  for (let tick = 0; tick <= seconds * TICK_HZ; tick++) {
    const sample = game.next()
    assert(!sample.done)
    const next = sample.value
    assert.deepEqual(next.frame, expected.frames[tick])
    assert.deepEqual(next.events, expected.events.slice(events, events + next.events.length))
    events += next.events.length
    // A viewer can release or modify its own copies, even on contact ticks.
    next.frame.players[0].x = Infinity
    next.frame.ball.x = -Infinity
    for (const e of next.events) e.player = 'observer'
  }
  assert(events > 1)
  assert.equal(events, expected.events.length)
  assert(game.next().done)
})
