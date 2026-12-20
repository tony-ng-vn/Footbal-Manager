import assert from 'node:assert/strict'
import test from 'node:test'
import { TICK_HZ } from '../src/types.ts'
import { match, reference } from '../src/eleven/match.ts'

test('two independent elevens play through a change of ends with one continuous clock', () => {
  const setup = reference(20261220)
  setup.halfSeconds = 6
  const memories = new Set<string>()
  let strikes = 0, previous = -1
  for (const {frame, events, period} of match(setup, { observe(view) {
    if (view.others.length < 21) memories.add(view.self.id)
  }})) {
    const { tick, players } = frame
    assert.equal(tick, ++previous)
    assert.equal(players.length, 22)
    assert.equal(new Set(players.map(p => p.id)).size, 22)
    assert.equal(players.filter(p => p.keeper).length, 2)
    assert.equal(frame.intents.length, 22)
    assert(frame.intents.every(p => p.reason && Number.isFinite(p.facing)))
    if (tick === 0 || tick === 6 * TICK_HZ) {
      assert.equal(frame.restart?.kind, 'kickoff')
      assert.equal(frame.restart.team, period - 1)
      assert(players.filter(p => p.keeper).every(p => (p.x > 0) === (p.team !== period - 1)))
    }
    strikes += events.filter(e => e.kind === 'strike').length
  }
  assert.equal(previous, 12 * TICK_HZ)
  assert.equal(memories.size, 22)
  assert(strikes > 0)
})
