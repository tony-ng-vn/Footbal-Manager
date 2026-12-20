import assert from 'node:assert/strict'
import test from 'node:test'
import { readPass, type Forecast } from '../../../../src/pass-forecast.ts'
import { passOptions, passStart } from '../../../../src/pass-scenarios.ts'
import { decisionTicks, finishPossession, recordPossession } from '../../../../src/possession.ts'
import { defenseFor, timingInput, trainingRuns } from '../../../../src/stopping.ts'
import { outcome } from '../../../../src/timing-traces.ts'
import { TICK_HZ } from '../../../../src/types.ts'
import policy from '../results/policy.json' with { type: 'json' }
import { block } from './trials.ts'

const first = 75000012
const choices = { fine: [1, 19, 20], masked: [0, 2, 20], coarse: [2, 20, 8] }

test('one reflected opening view precedes all 105 practice choices', () => {
  const world = passStart(first)
  const seen = recordPossession(world, passOptions(0, 0))[0].decisions.find(d => d.seen.self.id === 'home-8')!.seen
  const sights = timingInput(seen)
  assert.deepEqual(block({ first, n: 1, phase: 'views' }), [sights])
  const labels = trainingRuns.map(run => Array.from({ length: 21 }, (_, tick) =>
    Number(outcome(finishPossession(world, passOptions(tick, run))).received)))
  assert.deepEqual(block({ first, n: 1, phase: 'practice' }), [{ sights, labels }])
})

test('all three groups replay the chosen physical ticks and the live forecast independently', () => {
  const groups = { intermediate: [2, 6, 10, 14], odd: [1, 3, 5, 7, 9, 11, 13, 15], familiar: trainingRuns }
  const rows = block({ first, n: 3, phase: 'score', choices })
  assert.equal(rows.length, 3)
  for (const [i, row] of rows.entries()) {
    const world = passStart(first + i)
    assert.deepEqual(Object.keys(row).sort(), Object.keys(groups).sort())
    for (const [name, runs] of Object.entries(groups)) {
      const ticks = defenseFor(first + i, runs)
      const expected = (tick: number) => {
        const end = finishPossession(world, passOptions(tick, ticks))
        const { received, clean, kickTime } = outcome(end)
        return [tick, received, clean, received && end.frame.tick / TICK_HZ <= kickTime! + 2]
      }
      const reader = readPass(policy as Forecast)
      let index = -1
      finishPossession(world, { ...passOptions(0, ticks), shouldStart(seen) {
        index++
        return reader.shouldStart(seen)
      } })
      assert.deepEqual(row[name], {
        ticks, immediate: expected(0), wait: expected(2), forecast: expected(decisionTicks[index]),
        fine: expected(choices.fine[i]), masked: expected(choices.masked[i]), coarse: expected(choices.coarse[i]),
      })
    }
  }
})

test('reject incomplete requests, unknown methods and illegal start grids', () => {
  const request = { first, n: 3, phase: 'score', choices }
  for (const bad of [{ n: 0 }, { first: -1 }, { phase: 'views' }, { phase: 'practice' },
    { choices: undefined }, { choices: { ...choices, other: [0, 0, 0] } }, { n: 2 }, { phase: 'other' }]) {
    assert.throws(() => block({ ...request, ...bad }))
  }
  for (const bad of [{ fine: [-1, 0, 0] }, { fine: [1, 21, 2] }, { fine: [0, .5, 0] },
    { masked: [0, 9, 0] }, { coarse: [1, 2, 0] }]) {
    assert.throws(() => block({ ...request, choices: { ...choices, ...bad } }))
  }
})
