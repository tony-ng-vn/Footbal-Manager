import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { scanTimings } from '../../src/timing-traces.ts'
import { defenseFor, timingTrial } from '../../src/stopping.ts'
import { decisionTicks } from '../../src/possession.ts'
import { readPass } from '../../src/pass-forecast.ts'
import { decide, type Frozen, type Model } from '../intelligence/stopping/policies.ts'
import { compare } from '../intelligence/stopping/paired.ts'
import { intermediateFor, pairedTrial } from '../intelligence/stopping/comparison.ts'
import { play, summarize } from './evaluate.ts'

const load = (name: string) => JSON.parse(readFileSync('research/intelligence/stopping/results/' + name + '.json', 'utf8'))
const { models } = load('frozen') as Frozen
const forecast = load('policy')

test('projected distance uses only opening motion and never alters the sighting', () => {
  const x = [1, 1/3, .3, .25, 0, -.5]
  const views = decisionTicks.map(() => [...x])
  const weights = { w1: [[0,0,0,0,0,0,1]], b1: [0], b2: decisionTicks.map(() => 0),
    w2: decisionTicks.map((_, i) => [i === 0 ? 1 : i === 1 ? -1 : 0]) }
  const current: Model = { ...models.direct, weights, cue: 'current' }
  // Two metres now, minus one after a 400 ms run-up and 600 ms of ball travel.
  const projected: Model = { ...current, cue: 'projected', pace: [[.8,.2,10],[1,.4,10]] }
  assert.equal(decide(current, views), 0)
  assert.equal(decide(projected, views), 1)
  assert.deepEqual(views[0], x)
})

test('decisions use the trainer ranking even when both displayed probabilities round to one', () => {
  const trace = scanTimings(101001)
  const weights = { w1: [Array(6).fill(0)], b1: [0], w2: decisionTicks.map(() => [0]),
    b2: [39, 47, ...Array(9).fill(0)] }
  assert.equal(decide({ ...models.direct, weights }, trace.x), 1)
  const repeated = { w1: [Array(7).fill(0)], b1: [0], w2: [[0], [0]], b2: [39, 47] }
  assert.equal(decide({ ...models.repeated, weights: repeated }, trace.x), decisionTicks.length)
  assert.equal(timingTrial(101001, repeated).stop, decisionTicks.length)
})

test('a reader cannot rewrite a physical outcome shared with a baseline', () => {
  const trial = pairedTrial(102000, 8)
  const { result } = trial.live(() => true)
  const before = result.received
  Reflect.set(result, 'received', !before)
  assert.equal(trial.fixed(0).result.received, before)
})

test('live choices agree with independent counterfactual outcomes including expiry', () => {
  const never: Model = { ...models.repeated, weights: {
    w1: [Array(7).fill(0)], b1: [0], w2: [[0], [0]], b2: [0, 1],
  } }
  for (const seed of [100027, 100199, 102186]) {
    for (const run of [defenseFor(seed), intermediateFor(seed)]) {
      const trace = scanTimings(seed, run)
      const reader = readPass(forecast)
      const slot = trace.x.findIndex(x => reader.look(x).go)
      for (const model of [models.direct, models.snapshot, models.repeated, never]) {
        const row = play(seed, run, model, 3, forecast)
        const chosen = decide(model, trace.x)
        assert.equal(row.selected.slot, chosen)
        assert.deepEqual(row.selected.result, trace.outcomes[chosen] ?? trace.expired)
        assert.equal(row.forecast.slot, slot)
        assert.deepEqual(row.forecast.result, trace.outcomes[slot])
        assert.deepEqual(row.fixed.result, trace.outcomes[3])
        assert.deepEqual(row.immediate.result, trace.outcomes[0])
        assert.deepEqual(row.wait.result, trace.outcomes[1])
        if (model === never) assert.equal(chosen, decisionTicks.length)
      }
    }
  }
})

test('paired benefits and costs survive a tie, including when linked starts cancel', () => {
  const rows = [4, 16].map(run => play(100027, run, models.direct, 1, forecast))
  const scores = summarize(rows).scores
  assert.equal(scores.wait.received, 1)
  assert.equal(scores.wait.won, 1)
  assert.equal(scores.wait.lost, 1)
  assert.equal(scores.wait.delta, 0)
  assert.equal(scores.immediate.ci95, null)
  const paired = compare([true, false, false, true], [false, true, true, false], 2)
  assert.equal(paired.ci95, null)
  assert.equal(paired.p, null)
  assert.throws(() => compare([true, false], [false], 1))
})

test('an additional frozen control gets its own paired comparison', () => {
  function force(index: number): Model {
    return { ...models.direct, weights: {
      w1: [Array(6).fill(0)], b1: [0], w2: decisionTicks.map(() => [0]),
      b2: decisionTicks.map((_, i) => Number(i === index)),
    } }
  }
  const rows = [4, 16].map(run => play(100027, run, force(1), 1, forecast, force(0)))
  const result = summarize(rows)
  assert.deepEqual(result.scores.control, result.scores.immediate)
  assert.equal(result.vsControl?.wins, 1)
  assert.equal(result.vsControl?.losses, 1)
})

test('examples include delays even when the selected model never changes a reception', () => {
  const tie = play(100018, 4, models.direct, 1, forecast)
  const rows = [{ ...tie, selected: tie.wait }, play(100081, 16, models.direct, 1, forecast)]
  const { examples } = summarize(rows)
  assert.ok(examples.some(e => e.forecast && !e.immediate && e.forecastSlot === 1))
  assert.ok(examples.some(e => e.selected && e.immediate && e.slot === 1 && !e.forecast))
})
