import assert from 'node:assert/strict'
import { test } from 'node:test'
import { seeds } from '../../core/seeds.ts'
import { source, TICK_HZ, horizon } from './lab.ts'
import { collect } from './states.ts'

test('sparse checkpoints preserve first and periodic decisions in learner order', () => {
  for (const seed of seeds('04-press-or-cover', 'demo', 2)) {
    const choose = seed % 2 ? () => false : undefined
    const { log } = source(seed, [{ label: 'home' }, { label: 'away' }])
    const sampled = collect(seed, choose, [])
    const expected = []
    for (const team of choose ? [1] : [0, 1]) {
      let previous = -Infinity, start = -Infinity
      for (const d of log) {
        if (d.team !== team || d.tick === previous) continue
        if (d.tick - previous > 10) start = d.tick
        previous = d.tick
        if ((d.tick - start) % 10 === 0 && d.tick <= (60 - horizon) * TICK_HZ)
          expected.push([team, d.tick, d.player, (d.tick - start) / 10])
      }
    }
    assert.ok(expected.length)
    assert.deepEqual(sampled.rows.map(p => [p.team, p.tick, p.player, p.step]), expected)
    assert.equal(sampled.replayed, 0)
  }
})
