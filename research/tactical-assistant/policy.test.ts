import test from 'node:test'
import assert from 'node:assert/strict'
import { makeCoach, type CoachView } from '../../src/eleven/coaching.ts'
import { TICK_HZ } from '../../src/types.ts'
import { fixture, summary } from './replay.ts'
import { fit, choose } from './policy.ts'
import { seeds } from './splits.ts'
import { validate } from './data.ts'

function example() {
  const game = fixture(1100010000, false)
  const coach = makeCoach(game.teams[0].plan)
  const views: CoachView[] = [0, 25, 26, 27, 28, 29, 30].map(t => ({
    tick: t * TICK_HZ, possession: t === 26 ? 'them' : 'us',
    progress: t === 27 ? .2 : -.2, pressure: t === 0 ? 1 : 2, behind: 0
  }))
  const changes = views.map(v => coach.observe(v))
  assert(changes.slice(0, -1).every(v => !v))
  return summary(game, [1, 0], views, changes.at(-1)!)
}

test('summary uses the prior plan and eligible evidence, without match identifiers', () => {
  const s = example()
  assert.equal(s.plan.support, 1)
  assert.equal(s.goalDiff, 1)
  assert.deepEqual(s.buildUp, { seen: 4, risk: 4, oldestAgeS: 5 })
  assert.deepEqual(s.defence, { seen: 1, risk: 0, oldestAgeS: 4 })
  assert(!('seed' in s || 'tick' in s.now || 'roles' in s.plan))
})

test('learned actions respect the menu, minimum leaf size and unseen inputs', () => {
  const state = example()
  const rows = Array.from({ length: 20 }, (_, i) => ({
    state: { ...state, now: { ...state.now, pressure: i < 10 ? 2 : 4 } },
    values: i < 10 ? [1, 0, 0] : [0, 1, 2]
  }))
  const tight = fit(rows, 2), wider = fit(rows, 3)
  const unseen = { ...state, now: { ...state.now, pressure: 5 } }
  assert.equal(choose(tight.tree, unseen), 1)
  assert.equal(choose(wider.tree, unseen), 2)
  assert.equal(choose(wider.tree, state), 0)
  assert.deepEqual(fit(rows.slice(1), 3).tree, { action: 2 })
})

test('an incomplete, repeated or foreign opening cannot enter a split', () => {
  const rows = seeds('train').map(seed => ({ seed, split: 'train' as const, missing: true as const }))
  for (const input of [rows.slice(1), [rows[1], ...rows.slice(1)], [{...rows[0], seed: seeds('changed')[0]}, ...rows.slice(1)]])
    assert.throws(() => validate(input, 'train'), /deep-equal/)
})

test('only the expanded tree can split on observed exits and neither can learn from the trigger flag', () => {
  const s = example()
  const rows = Array.from({ length: 20 }, (_, i) => ({
    state: { ...s, triggered: i < 10, signals: { shortOptions: 2, escapeRate: i < 10 ? null : 0, breaches: 0 } },
    values: i < 10 ? [1, 0] : [0, 1]
  }))
  assert.deepEqual(fit(rows, 2).tree, { action: 0 })
  const { rules, tree } = fit(rows, 2, true)
  assert('feature' in tree && tree.feature === 'escapeRate')
  assert.equal(choose(rules.pressureSpace, rows[0].state), 0)
  assert.equal(choose(rules.pressureSpace, rows[10].state), 1)
  assert.equal(choose(rules.shipped, rows[0].state), 1)
})
