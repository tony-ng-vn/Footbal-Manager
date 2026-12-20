import assert from 'node:assert/strict'
import test from 'node:test'
import { passOptions, passStart } from '../../../../src/pass-scenarios.ts'
import { finishPossession, observe } from '../../../../src/possession.ts'
import { outcome } from '../../../../src/timing-traces.ts'
import checkpoints from '../competition/checkpoints.json' with { type: 'json' }
import defenders from '../competition/ablation-defenders.json' with { type: 'json' }
import { decide } from '../competition/policy.ts'
import { forecastOptions } from '../reference.ts'
import { collect, type Trial } from './replay.ts'
import { contrast, practical, report } from './confirm.ts'

test('frozen decisions reproduce stock play and reuse only equal action pairs within an opening', () => {
  const { plays, replays } = collect('primary', 3100000, 5)
  const cells = Object.values(plays).flatMap(row => Object.values(row))
  assert.equal(cells.length, 11 * 15 + 10 * 11)
  let unique = 0
  for (let i = 0; i < 5; i++) {
    const world = passStart(3100000 + i)
    const wait = decide(checkpoints.fixed.attacker, observe(world, world.players[0], false))
    const run = decide(checkpoints.fixed.defender, observe(world, world.players[2], false))
    const { direct, denied, ...actual } = plays.fixed.fixed[i]
    const end = finishPossession(world, passOptions(wait, run))
    assert.deepEqual(actual, { ...outcome(end), wait, run })
    assert.equal(denied, !actual.received)
    assert.equal(direct, actual.kickTime !== null && end.touches[1]?.player === 'away-3')
    const pairs = cells.map(c => [c[i].wait, c[i].run].join('/'))
    unique += new Set(pairs).size
    assert.equal(plays.A0.uniform[i], plays.A0.D0[i])
    if (i) assert.notEqual(plays.A0.D0[i], plays.A0.D0[i - 1])
  }
  assert.equal(replays, unique)
})

test('odd waits and off-grid runs survive replay without rounding', () => {
  const { plays } = collect('transfer', 3100001, 2)
  for (const run of [2, 6, 10, 14]) {
    const { wait, ...result } = plays.latest4['D' + run][0]
    assert.equal(result.run, run)
    const direct = outcome(finishPossession(passStart(3100001), passOptions(wait, run)))
    assert.equal(result.kickTime, direct.kickTime)
    assert.equal(result.received, direct.received)
  }
  for (let wait = 1; wait < 20; wait += 2) {
    const trial = plays['A' + wait].history4[0]
    assert.equal(trial.wait, wait)
    assert.equal(trial.kickTime, outcome(finishPossession(passStart(3100001), passOptions(wait, trial.run))).kickTime)
  }
})

test('the live reader starts fresh per run and both reward policies use their own frozen table', () => {
  const data = collect('reward', 3121000, 50)
  const { plays } = data
  let changed = 0
  for (let i = 0; i < 50; i++) {
    const world = passStart(3121000 + i)
    for (const name of ['denial', 'signed'] as const) {
      const run = decide(defenders[name], observe(world, world.players[2], false))
      const live = forecastOptions(run)
      const end = finishPossession(world, live.options)
      const { direct, denied, ...actual } = plays.live002[name][i]
      assert.deepEqual(actual, { ...outcome(end), wait: live.plan().selected, run })
      if (actual.wait >= 0) assert.deepEqual(outcome(end), outcome(finishPossession(world, passOptions(actual.wait, run))))
    }
    if (plays.A0.signed[i].run !== plays.A0.denial[i].run) changed++
  }
  assert.ok(changed > 0)
  const { analysis } = report('reward', data)
  assert.ok('againstA0' in analysis)
  assert.equal(analysis.runs.changed, changed)
  const diff = analysis.signedVsDenial.A0.intercepted
  assert.equal(analysis.againstA0.gained.total, diff.wins)
  assert.equal(analysis.againstA0.lost.total, diff.losses)
})

const column = (received: boolean[]): Trial[] => received.map(value => ({
  wait: 0, run: 0, received: value, denied: !value, clean: value, direct: false, intercepted: false,
  retained: value, loose: !value, kickTime: 1,
}))

test('repeated opponents share one opening and practical gains must clear both strict limits', () => {
  const fixed = column([true, false]), now = column([false, false])
  const plays = { fixed: { D2: fixed, D6: fixed }, A0: { D2: now, D6: now } }
  const diff = contrast(plays, 'attacker', 'fixed', 'A0', ['D2', 'D6'], 'received')
  assert.deepEqual(diff, { wins: 2, losses: 0, delta: .5, ci95: [-.48, 1.48] })
  assert.equal(practical(diff), false)
  assert.equal(practical({ ...diff, delta: .01, ci95: [.001, .019] }), false)
  assert.equal(practical({ ...diff, delta: .02, ci95: [0, .04] }), false)
  assert.equal(practical({ ...diff, delta: .02, ci95: [.001, .039] }), true)
})

test('a decline against a future rival cannot count as forgetting', () => {
  const data = collect('primary', 3100000, 2)
  const { plays } = data
  for (const row of Object.values(plays)) for (const d of Object.keys(row)) row[d] = column([false, false])
  // Attack practises against latest2 only in round three.
  plays.latest2.latest2 = column([true, true])
  plays.latest1.fixed = column([true, false])
  const { analysis } = report('primary', data)
  assert.ok('rounds' in analysis)
  const { worst } = analysis.rounds.latest.attacker
  assert.equal(worst?.against, 'fixed')
  assert.equal(worst?.from, 'latest1')
  assert.equal(worst?.to, 'latest2')
  assert.equal(worst?.change.delta, -.5)
  assert.equal(analysis.rounds.history.attacker.worst, null)
})

test('identical checkpoints and immediate-equivalent defenders are not independent rivals', () => {
  const { alternating, history } = checkpoints.rounds
  assert.deepEqual(alternating[0], alternating[2])
  assert.deepEqual(alternating[1], alternating[3])
  assert.deepEqual(alternating[1].defender, checkpoints.fixed.defender)
  for (const pair of [checkpoints.uniform, alternating[0], ...history]) {
    assert.ok(pair.defender.ticks.every(t => t === 0))
  }
  for (const policy of [checkpoints.fixed.defender, defenders.signed, defenders.denial]) {
    assert.deepEqual(new Set(policy.ticks), new Set([0, 16]))
  }
  const different = defenders.denial.ticks.flatMap((t, i) => t !== defenders.signed.ticks[i] ? [i] : [])
  assert.deepEqual(different, [21, 22])
})
