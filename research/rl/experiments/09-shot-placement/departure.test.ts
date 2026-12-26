import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TICK_HZ } from '../../../../src/types.ts'
import { play } from '../../core/arena.ts'
import { seeds } from '../../core/seeds.ts'
import { departureFrames } from './departure.ts'

test('sparse departure samples preserve strike decisions and both following frames', async () => {
  const [seed] = seeds('07-finishing-vs-keeper', 'demo', 1)
  for (const env of ['3v3', '11v11'] as const) {
    const team = { label: 'base' }
    const tape = departureFrames()
    const game = await play(env, team, team, seed, { seconds: 20, halfSeconds: 10, frames: true, onSample: tape.observe })
    const full = game.frames!
    assert.equal(tape.count, full.length)
    assert.ok(tape.frames.filter(Boolean).length < full.length)
    const strikes = game.events!.filter(e => e.kind === 'strike' && (e.action === 'pass' || e.action === 'shoot'))
    assert.ok(strikes.length)
    for (const e of strikes) {
      const tick = Math.floor(e.time * TICK_HZ + 1e-9)
      for (let i = tick; i <= tick + 2; i++) assert.deepEqual(tape.frames[i], full[i])
    }
  }
})
