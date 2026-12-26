import assert from 'node:assert/strict'
import { test } from 'node:test'
import { seeds } from '../../core/seeds.ts'
import { branch, forceChase, forceCover, forcedOutcome, horizon, outcome, source, TICK_HZ, turnovers } from './lab.ts'

test('score-only continuations match complete replays for both interventions', () => {
  const [seed] = seeds('04-press-or-cover', 'demo', 1)
  const game = source(seed, [{ label: 'home' }, { label: 'away' }])
  const starts = turnovers(game).starts
  assert.ok(starts.length)
  for (const loss of starts) {
    for (const choose of [forceCover, forceChase]) {
      const force = choose(loss.team, loss.tick, TICK_HZ)
      const full = branch(game, loss.tick, force)
      assert.equal(full.frames.length, horizon * TICK_HZ + 1)
      assert.deepEqual(forcedOutcome(game, loss, force), outcome(game, loss, full))
    }
  }
})
