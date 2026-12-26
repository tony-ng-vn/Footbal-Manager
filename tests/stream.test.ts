import assert from 'node:assert/strict'
import test from 'node:test'
import { formation } from '../src/eleven/formation.ts'
import { reference } from '../src/eleven/match.ts'
import { stream } from '../src/small-match/engine.ts'
import { play } from '../src/small-match/index.ts'
import type { Brain, MatchOptions, Sight } from '../src/small-match/model.ts'
import { makeBrain } from '../src/small-match/player.ts'
import { support } from '../src/small-match/team.ts'
import { motor } from '../src/small-match/movement.ts'
import { TICK_HZ } from '../src/types.ts'

test('custom brains own their raw snapshots even with a full match roster and motor', async () => {
  const { seed, pitch, teams, homeDirection, opening } = reference(83167)
  const squad = (i: number) => ({ roles: teams[i].plan.roles, starter: teams[i].starter })
  const period = formation(seed, pitch, [squad(0), squad(1)], homeDirection, opening)
  const held: Sight[] = []
  const brain: Brain = () => sight => {
    held.push(sight)
    const { x, y, facing } = sight.self
    return { action: 'hold', target: { x, y }, facing, swing: 0, reason: 'Wait.' }
  }
  const options: MatchOptions = { seed, period, seconds: 1 / TICK_HZ, motor, brains: [brain, brain] }
  const expected = [...stream(options)]
  held.length = 0
  const game = stream(options)
  assert.deepEqual(game.next().value, expected[0])
  assert.equal(held.length, 22)
  assert.equal(new Set(held.flatMap(s => [s.self, ...s.others])).size, 22 * 22)
  const retained = structuredClone(held[1])
  await Promise.resolve()
  held[0].self.x = Infinity
  held[0].others[0].vx = Infinity
  held[0].others.length = 0
  assert.deepEqual(game.next().value, expected[1])
  assert.deepEqual(held[1], retained)
})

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
