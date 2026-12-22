// Three failures this experiment cannot afford: a "zero" policy that is not
// the ordinary player, a limit that leaks, and a chance that is not repeatable.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { budget, chance, episode } from './drill.ts'
import { ACT, BODY, OBS } from './forward.ts'

const zero = { layers: [{ w: Array.from({ length: ACT }, () => new Array(OBS).fill(0)), b: new Array(ACT).fill(0) }] }
const seeds = Array.from({ length: 40 }, (_, i) => 745_100_000 + i)

test('the trial leg allows 7.557 m/s relative to the runner', () => {
  assert.equal(budget.toFixed(3), '7.557')
})

test('a zero correction is exactly the ordinary player', () => {
  for (const limit of [false, true]) for (const seed of seeds) {
    const a = episode(seed, { kind: 'ordinary' }, { limit, frames: true })
    const b = episode(seed, { kind: 'learned', policy: { net: zero } }, { limit, frames: true })
    assert.deepEqual(b, a)
  }
})

test('own-body inputs with zero weight change nothing, and with weight they are used', () => {
  // A fixed small policy, then the same policy widened by three unused inputs.
  let state = 7
  const next = () => (state = (state * 16807) % 2147483647) / 2147483647 - .5
  const narrow = { layers: [{ w: Array.from({ length: ACT }, () => Array.from({ length: OBS }, () => .2 * next())), b: new Array(ACT).fill(0) }] }
  const wide = (weight: number) => ({ layers: [{ w: narrow.layers[0].w.map(row => [...row, ...new Array(BODY).fill(weight)]), b: narrow.layers[0].b }] })
  let moved = 0
  for (const seed of seeds.slice(0, 12)) {
    const a = episode(seed, { kind: 'learned', policy: { net: narrow } }, { limit: true, frames: true })
    assert.deepEqual(episode(seed, { kind: 'learned', policy: { net: wide(0) } }, { limit: true, frames: true }), a)
    const c = episode(seed, { kind: 'learned', policy: { net: wide(.5) } }, { limit: true })
    if (c.seconds !== a.seconds || c.touches !== a.touches || c.shotSpeed !== a.shotSpeed) moved++
  }
  assert(moved > 0, 'a policy that weighs its own body should play differently somewhere')
})

test('under the limit no strike exceeds the budget, and the same seed repeats', () => {
  let strikes = 0, outside = 0
  for (const seed of seeds) {
    const free = episode(seed, { kind: 'ordinary' }, { limit: false })
    const legal = episode(seed, { kind: 'ordinary' }, { limit: true })
    assert.equal(legal.inBudget, legal.strikes)
    assert(legal.relative <= budget + 1e-9)
    assert.deepEqual(episode(seed, { kind: 'ordinary' }, { limit: true }), legal)
    strikes += free.strikes
    outside += free.strikes - free.inBudget
  }
  assert(strikes > 20 && outside > 0, 'the unlimited leg should exceed the budget somewhere')
})

test('a held-out condition moves only the player it names', () => {
  const a = chance(seeds[0]), b = chance(seeds[0], { keeper: [.1, .4], defender: 'mixed', gap: [4, 8] })
  assert.deepEqual(a.ball, b.ball)
  assert.deepEqual(a.players[0], b.players[0])
  assert.notDeepEqual(a.players[1], b.players[1])
})
