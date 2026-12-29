import assert from 'node:assert/strict'
import test from 'node:test'
import fit from '../research/intelligence/stopping/results/policy.json' with { type: 'json' }
import { forecast, frozenOpening, readPass, type Forecast } from '../src/pass-forecast.ts'
import { passInput, reflect } from '../src/pass-model.ts'
import { passStart } from '../src/pass-scenarios.ts'

const policy = fit as Forecast
const sight = reflect(passInput(passStart(3400080)))

test('only an exact copy of the first sighting shares a forecast within one opening', () => {
  let calls = 0
  const frozen = { ...policy, get pace() { calls++; return policy.pace } }
  const opening = frozenOpening(frozen)
  const x = [...sight]
  x[4] = 0
  const original = [...x]
  const values = opening.forecast(x)
  values[1].fill(NaN)
  x[4] = -0
  assert.deepEqual(opening.reader().look(original), readPass(policy).look(original))
  assert.deepEqual(opening.forecast(original), forecast(policy, original))
  assert.equal(calls, 1)
  for (const changed of [x, [...original, 0], sight, reflect(passInput(passStart(3400081)))]) {
    assert.deepEqual(opening.reader().look(changed), readPass(policy).look(changed))
  }
  assert.equal(calls, 5)
  frozenOpening(frozen).reader().look(original)
  assert.equal(calls, 6)
  const other = { ...policy, base: policy.base + 1 }
  assert.deepEqual(frozenOpening(other).forecast(original), forecast(other, original))
  assert.deepEqual(opening.forecast(original), forecast(policy, original))
  assert.equal(calls, 6)
})

test('matched readers keep separate clocks, speed changes and decision arrays', () => {
  const opening = frozenOpening(policy)
  const live = opening.reader(), stale = opening.reader()
  const expected = readPass(policy), repeated = readPass(policy)
  const first = live.look(sight)
  const baseline = expected.look(sight)
  assert.deepEqual(first, baseline)
  assert.notEqual(first.weights, baseline.weights)
  first.weights.fill(NaN)
  first.scores.fill(NaN)
  const changed = sight.with(5, sight[5] + 1)
  assert.deepEqual(live.look(changed), expected.look(changed))
  const second = stale.look(sight)
  assert.deepEqual(second, repeated.look(sight))
  assert.notEqual(first.scores, second.scores)
  assert.deepEqual(stale.look(sight), repeated.look(sight))
  const late = live.look(sight)
  const blind = stale.look(sight)
  assert.deepEqual(late, expected.look(sight))
  assert.deepEqual(blind, repeated.look(sight))
  assert.notDeepEqual(late.weights, blind.weights)
})
