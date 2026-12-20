import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { decisionTicks, finishPossession, observe } from '../../../../src/possession.ts'
import { passOptions, passStart } from '../../../../src/pass-scenarios.ts'
import { trainingRuns, timingInput } from '../../../../src/stopping.ts'
import { outcome } from '../../../../src/timing-traces.ts'
import { table } from './table.ts'
import { decide, features } from './policy.ts'
import { fit, group, type Game } from './learn.ts'
import defenders from './ablation-defenders.json' with { type: 'json' }
import audit from './ablation.json' with { type: 'json' }

test('both views encode only the same visible opening, regardless of player order or side', () => {
  const input = (mirror: boolean) => {
    const start = passStart(3100000, mirror)
    const [passer, , defender] = start.players
    const seen = observe(start, passer, false)
    start.players.reverse()
    const other = observe(start, defender, false)
    const x = features(seen)
    assert.deepEqual(x, timingInput(seen))
    assert.deepEqual(features(other), x)
    return x
  }
  assert.deepEqual(input(false), input(true))
})

test('the payoff matrix matches direct simulation and preserves all outcomes', () => {
  const seed = 3100001
  const row = table(seed)
  for (const [a, wait] of decisionTicks.entries()) {
    for (const [d, run] of trainingRuns.entries()) {
      assert.deepEqual(row.y[a][d], outcome(finishPossession(passStart(seed), passOptions(wait, run))))
    }
  }
})

test('each learner responds to the opponent pool, with opposite objectives and earliest tie breaks', () => {
  // Only the second row scores against column 0 and only the first scores against column 1.
  const game: Game = { cuts: [], cells: [[[0, 1], [1, 0]]] }
  const fixed = (tick: number) => ({ cuts: [], ticks: [tick] })
  const initial = passStart(3100000)
  const [passer, , defender] = initial.players
  const a = observe(initial, passer, false), d = observe(initial, defender, false)
  assert.equal(decide(fit(game, 'attacker', [fixed(0)]), a), 2)
  assert.equal(decide(fit(game, 'defender', [fixed(2)]), d), 4)
  assert.equal(decide(fit(game, 'attacker', [fixed(0), fixed(4)]), a), 0)
  assert.equal(decide(fit(game, 'defender', [fixed(2), fixed(0)]), d), 0)
})

test('the control objective distinguishes a loose ball from a won ball', () => {
  const row = table(3100002)
  const visits = row.y.flat().filter(o => o.intercepted)
  assert.ok(visits.length)
  const binary = group([row], 1).cells[0].flat()
  const signed = group([row], 1, true).cells[0].flat()
  assert.deepEqual(binary.map((v, i) => v - signed[i]), row.y.flat().map(o => Number(o.intercepted)))
})

test('the saved defenders reproduce validation control from their own live sightings', () => {
  assert.deepEqual(defenders.denial.cuts, defenders.signed.cuts)
  for (const [policy, report] of [[defenders.denial, audit.reception], [defenders.signed, audit.signed]] as const) {
    let controlled = 0, received = 0
    for (let i = 0; i < audit.openings; i++) {
      const start = passStart(3121000 + i)
      const run = decide(policy, observe(start, start.players[2], false))
      const o = outcome(finishPossession(start, passOptions(0, run)))
      controlled += Number(o.intercepted)
      received += Number(o.received)
    }
    assert.equal(controlled, report.fixed.defending.intercepted)
    assert.equal(received, report.fixed.defending.received)
  }
})
