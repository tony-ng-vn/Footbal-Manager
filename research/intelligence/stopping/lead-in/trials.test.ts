import assert from 'node:assert/strict'
import test from 'node:test'
import { readPass, type Forecast } from '../../../../src/pass-forecast.ts'
import { passOptions } from '../../../../src/pass-scenarios.ts'
import { decisionTicks, finishPossession } from '../../../../src/possession.ts'
import { defenseFor, trainingRuns } from '../../../../src/stopping.ts'
import { outcome } from '../../../../src/timing-traces.ts'
import { TICK_HZ } from '../../../../src/types.ts'
import policy from '../results/policy.json' with { type: 'json' }
import { playOpening } from '../opening_trials.ts'
import { opening } from './opening.ts'
import { responses } from './panels.ts'
import { block } from './trials.ts'

// The live forecast waits here. The groups include both slow and deflected receptions.
const first = 74000035
const choices = { position: [0], early: [4], recent: [4], velocity: [10] }

test('an opening presents only three sights and the five complete practice response rows', () => {
  const { world, sights } = opening(first)
  const views = block({ first, n: 1, phase: 'views' })
  assert.deepEqual(views, [sights])
  const labels = trainingRuns.map(run => decisionTicks.map(tick =>
    Number(outcome(finishPossession(world, passOptions(tick, run))).received)))
  assert.deepEqual(block({ first, n: 1, phase: 'practice' }), [{ sights, labels }])
})

test('all recorded starts and the live reader match independent physical trials', () => {
  for (const brake of [false, true]) {
    const prior = brake ? defenseFor(first, [0, 1, 2, 3]) : 4
    const { world, sights } = opening(first, prior)
    assert.deepEqual(block({ first, n: 1, phase: 'views', brake }), [sights])
    const rows = block({ first, n: 1, phase: 'score', choices, brake })
    const groups = brake ? { braking: 0 } : { intermediate: responses.intermediate(first),
      odd: responses.odd(first), familiar: responses.familiar(first) }
    for (const [name, run] of Object.entries(groups)) {
      const reader = readPass(policy as Forecast)
      let forecast = -1
      finishPossession(world, { ...passOptions(0, run), shouldStart(seen) {
        forecast++
        return reader.shouldStart(seen)
      } })
      const fixed = (tick: number, slot = tick) => {
        const end = finishPossession(world, passOptions(tick, run))
        const { received, clean, kickTime } = outcome(end)
        return [slot, received, clean, received && end.frame.tick / TICK_HZ <= kickTime! + 2]
      }
      const ticks = brake ? prior - 4 : run
      const slot = (i: number) => fixed(decisionTicks[i], i)
      assert.deepEqual(rows[0][name], {
        ticks, immediate: slot(0), wait: slot(1), forecast: slot(forecast),
        position: slot(0), early: slot(4), recent: slot(4), velocity: slot(10),
      })
      assert.deepEqual(playOpening(world, ticks, { soon: 1, late: 19 }, 50), {
        ticks, immediate: fixed(0), wait: fixed(2), forecast: fixed(decisionTicks[forecast]),
        soon: fixed(1), late: fixed(19),
      })
    }
  }
})

test('invalid choices and requests cannot enter simulation', () => {
  const request = { first, n: 1, phase: 'score', choices }
  for (const bad of [{ n: 0 }, { first: -1 }, { phase: 'views' }, { phase: 'practice' },
    { choices: { ...choices, early: [11] } }, { choices: { ...choices, velocity: [-1] } },
    { choices: { ...choices, other: [2] } }, { n: 2 }, { phase: 'other' }]) {
    assert.throws(() => block({ ...request, ...bad }))
  }
})
