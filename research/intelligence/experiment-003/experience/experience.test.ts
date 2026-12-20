import assert from 'node:assert/strict'
import test from 'node:test'
import { passStart } from '../../../../src/pass-scenarios.ts'
import { decisionTicks, observe } from '../../../../src/possession.ts'
import { rng } from '../../../../src/random.ts'
import { trainers } from '../competition/learn.ts'
import { decide, features, projection } from '../competition/policy.ts'
import { bandit, freeze, play } from './bandit.ts'
import { clears, difference, evaluate } from './score.ts'
import pilot from './pilot.json' with { type: 'json' }

const world = passStart(3700000)
const seen = observe(world, world.players[0], false)

test('each play reveals one reward and changes only the chosen wait in the observed bin', () => {
  const learner = bandit([projection(features(seen))])
  const draw = rng(3779991)
  const tried: number[] = []
  const before = freeze(learner)
  for (let i = 0; i < decisionTicks.length; i++) {
    play(learner, seen, draw(), wait => {
      tried.push(wait)
      return wait === 6
    })
    assert.equal(tried.length, i + 1)
    assert.deepEqual(learner.rows[0], decisionTicks.map(wait => ({
      plays: Number(tried.includes(wait)), wins: Number(wait === 6 && tried.includes(wait)),
    })))
  }
  assert.deepEqual(tried.toSorted((a, b) => a - b), decisionTicks)
  assert.deepEqual(learner.rows[1], bandit([]).rows[0])
  assert.equal(decide(before, seen), 0)
  assert.equal(decide(freeze(learner), seen), 6)
  play(learner, seen, draw(), wait => {
    assert.equal(wait, 6)
    return false
  })
  assert.deepEqual(learner.rows[0][3], { plays: 2, wins: 1 })
})

test('exploration is seeded and the frozen policy breaks equal rates toward the earliest wait', () => {
  function trace(seed: number) {
    const learner = bandit([]), draw = rng(seed)
    const waits: number[] = []
    for (let i = 0; i < 100; i++) play(learner, seen, draw(), wait => {
      waits.push(wait)
      return wait === 4 || wait === 8
    })
    assert.deepEqual(freeze(learner), { cuts: [], ticks: [4] })
    assert.ok(learner.rows[0][2].plays > learner.rows[0][0].plays)
    return waits
  }
  assert.deepEqual(trace(3779991), trace(3779991))
  assert.notDeepEqual(trace(3779991), trace(3779992))
})

test('repeated plays keep the same interval and a losing stream blocks the curriculum', () => {
  const a = [true, true, false, false], b = [false, false, true, true]
  const repeat = (values: boolean[]) => values.flatMap(hit => Array(6).fill(hit))
  assert.deepEqual(difference(repeat(a), repeat(b), 3, 2).ci95, difference(a, b, 1, 1).ci95)
  const gain = { delta: .02, ci95: [.01, .03], netByStream: [10, 10, 10] }
  assert.ok(clears(gain))
  assert.ok(!clears({ ...gain, delta: .01 }))
  assert.ok(!clears({ ...gain, ci95: [-.01, .05] }))
  assert.ok(!clears({ ...gain, netByStream: [20, 11, -1] }))
})

test('identical frozen choices reproduce the pilot with just one simulation per opening', () => {
  const now = Array(3).fill(trainers.attacker)
  const scores = evaluate({ now, control: now, fixed: now }, 3700000, pilot.trials, [12])
  assert.equal(scores.trials, pilot.trials)
  assert.equal(scores.panels.D12.totals.fixed.received, 3 * pilot.received)
  assert.deepEqual(scores.panels.D12.paired['fixed-control'].netByStream, [0, 0, 0])
  assert.ok(!clears(scores.panels.D12.paired['fixed-now']))
})
