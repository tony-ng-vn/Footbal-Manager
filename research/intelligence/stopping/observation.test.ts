import assert from 'node:assert/strict'
import test from 'node:test'
import { readPass, type Forecast } from '../../../src/pass-forecast.ts'
import { defenseFor } from '../../../src/stopping.ts'
import { scanTimings } from '../../../src/timing-traces.ts'
import { intermediateFor } from './comparison.ts'
import { observation } from './observation.ts'
import policy from './results/policy.json' with { type: 'json' }

// The forecast changes its opening plan on 110017. The next start separates clean and contested receipts.
const request = { first: 110017, n: 2, panel: 'intermediate' }
const choices = { current: [2, 10], early: [10, 3], recent: [7, 6], backcast: [2, 9] }

test('each panel reveals just the first three held sightings and scores the same physical starts', () => {
  for (const panel of ['intermediate', 'odd', 'familiar']) {
    const input = { ...request, panel }
    const views = observation({ ...input, phase: 'views' })
    const scores = observation({ ...input, phase: 'score', choices })
    assert.equal(views.length, input.n)
    assert.equal(scores.length, input.n)
    for (let i = 0; i < input.n; i++) {
      const seed = input.first + i
      const run = panel === 'intermediate' ? intermediateFor(seed)
        : panel === 'odd' ? defenseFor(seed, [1, 3, 5, 7, 9, 11, 13, 15]) : defenseFor(seed)
      const { x, outcomes } = scanTimings(seed, run)
      assert.deepEqual(views[i], x.slice(0, 3))
      const reader = readPass(policy as Forecast)
      const expected = (slot: number) => [slot, outcomes[slot].received, outcomes[slot].clean]
      assert.deepEqual(scores[i], {
        run, current: expected(choices.current[i]), early: expected(choices.early[i]),
        recent: expected(choices.recent[i]), backcast: expected(choices.backcast[i]),
        now: expected(0), first: expected(2), forecast: expected(x.findIndex(view => reader.look(view).go)),
      })
    }
  }
})

test('invalid panels, mismatched choices and starts before the decision are rejected', () => {
  const input = { ...request, phase: 'score', choices }
  assert.throws(() => observation({ ...input, panel: 'constructor' }))
  assert.throws(() => observation({ ...input, n: 0 }))
  assert.throws(() => observation({ ...input, phase: 'unknown' }))
  assert.throws(() => observation({ ...input, phase: 'views' }))
  assert.throws(() => observation({ ...input, choices: { current: [2, 2] } }))
  assert.throws(() => observation({ ...input, choices: undefined }))
  assert.throws(() => observation({ ...input, choices: { ...choices, now: [2, 2] } }))
  for (const early of [[2], [2, 1], [2, 11], [2, 3.5]]) {
    assert.throws(() => observation({ ...input, choices: { ...choices, early } }))
  }
})
