import assert from 'node:assert/strict'
import test from 'node:test'
import { forecastTrial } from '../../../../src/forecast-trial.ts'
import { passOptions, passStart } from '../../../../src/pass-scenarios.ts'
import { recordPossession } from '../../../../src/possession.ts'
import { defenseFor } from '../../../../src/stopping.ts'
import { checkHistory, inspect, pilot } from './audit.ts'

test('a hidden response cannot change plans while the visible history is identical', () => {
  const check = checkHistory()
  const trace = [[1, 2], [3, 4]]
  check(trace, 3)
  check([[1, 2], [3, 5]], 2)
  check([[0, 2], [3, 4]], 2)
  assert.throws(() => check(structuredClone(trace), 2), /history/)
})

test('the matched panel agrees with the public replay on the sampled defender', () => {
  const seed = 3400080
  const group = pilot(seed)
  assert.equal(group.length, 13)
  assert.equal(new Set(group.map(r => r.plan)).size, 1)
  assert.equal(new Set(group.map(r => r.run)).size, 13)
  const row = group.find(r => r.run === defenseFor(seed))!
  assert.deepEqual(row.now, inspect(forecastTrial(seed, 'Go now').samples))
  assert.deepEqual(row.opening, inspect(forecastTrial(seed, 'One look').samples))
  assert.deepEqual(row.live, inspect(forecastTrial(seed, 'Watch #3').samples))
})

test('a close crossing between frames stays a clean reception under the official outcome', () => {
  const samples = recordPossession(passStart(3400050), passOptions(4, 12))
  const result = inspect(samples)
  assert.ok(result.received && result.clean)
  for (const { frame } of samples) {
    const p = frame.players.find(p => p.id === 'away-3')!
    assert.ok(Math.hypot(frame.ball.x - p.x, frame.ball.y - p.y) > .32)
  }
  assert.ok(result.gap !== null && result.gap < .32)
})
