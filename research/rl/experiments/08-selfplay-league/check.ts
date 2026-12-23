// Checks for the DNA module. Run from the repository root:
//   node --test research/rl/experiments/08-selfplay-league/check.ts
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { play11, play3 } from '../../core/arena.ts'
import { seeds } from '../../core/seeds.ts'
import type { TeamSpec } from '../../core/spec.ts'
import { defaults, featureNames, genes } from './dna.ts'

const module = 'research/rl/experiments/08-selfplay-league/dna.ts'
const hook = ['support', 'value', 'release', 'contest', 'attention'] as const
const team = (label: string, params: unknown): TeamSpec => ({ label, modules: [{ hook: [...hook], module, params }] })
const demo = seeds('08-selfplay-league', 'demo', 3, 9000)

test('default DNA, alone or as every style of a switching team, replays the hand-written team exactly', async () => {
  const plain: TeamSpec = { label: 'baseline' }
  const same = [team('dna', { dna: defaults }), team('empty', { dna: {} }),
    team('switch', { styles: [defaults, defaults], switchAt: 20 }),
    team('coach', { styles: [defaults, defaults], names: ['a', 'b'], picker: { weights: [[0, 0, 0, 0, 0, 0], [1, 0, 0, 0, 0, 0]] } })]
  for (const seed of demo) {
    const want = await play3(plain, plain, seed, { seconds: 45, frames: true })
    for (const spec of same) {
      const got = await play3(spec, spec, seed, { seconds: 45, frames: true })
      assert.deepEqual(got.events, want.events)
      // Only the coach's style label in the stated reason may differ.
      const strip = (frames: typeof want.frames) => frames!.map(f => ({ ...f, intents: f.intents.map(i => ({ ...i, reason: i.reason.replace(/^\[\w+\] /, '') })) }))
      assert.deepEqual(strip(got.frames), strip(want.frames))
    }
  }
})

test('every gene changes play when moved, and the same DNA and seed replay identically', async () => {
  const plain: TeamSpec = { label: 'baseline' }
  const want = await play3(plain, plain, demo[0], { seconds: 60, events: true })
  for (const g of genes) {
    // `space` only matters while a team waits.
    const moved = { ...defaults, ...(g.name === 'space' ? { wait: 1, space: .4 } : { [g.name]: g.default === g.hi ? g.lo + .25 * (g.hi - g.lo) : g.hi }) }
    const reference = g.name === 'space' ? await play3(team('wait', { dna: { ...defaults, wait: 1 } }), plain, demo[0], { seconds: 60, events: true }) : want
    const a = await play3(team(g.name, { dna: moved }), plain, demo[0], { seconds: 60, events: true })
    const b = await play3(team(g.name, { dna: moved }), plain, demo[0], { seconds: 60, events: true })
    assert.deepEqual(a.events, b.events)
    assert.notDeepEqual(a.events, reference.events, g.name + ' changed nothing')
  }
})

test('a switching team is its first style before the switch and differs after it', async () => {
  const deep = { ...defaults, press: 4, line: -4 }
  const first = await play3(team('a', { dna: defaults }), { label: 'baseline' }, demo[1], { seconds: 40, events: true })
  const both = await play3(team('ab', { styles: [defaults, deep], switchAt: 20 }), { label: 'baseline' }, demo[1], { seconds: 40, events: true })
  const until = (events: typeof first.events, t: number) => events!.filter(e => e.time < t)
  assert.deepEqual(until(both.events, 20), until(first.events, 20))
  assert.notDeepEqual(both.events, first.events)
})

test('the coach reads only the touchline sample and all three players follow one coach', async () => {
  // Style b whenever the opponent has had the ball more than we have. The same
  // sample reaches all three players, so they change together.
  const weights = [[0, 0, 0, 0, 0, 0], [0, -4, 4, 0, 0, 0]]
  assert.equal(weights[0].length, featureNames.length)
  const spec = team('coach', { styles: [defaults, { ...defaults, press: 4, line: -4 }], names: ['a', 'b'], picker: { weights, dwell: 2, margin: .1 } })
  const got = await play3(spec, { label: 'baseline' }, demo[2], { seconds: 60, frames: true })
  const tags = got.frames!.map(f => f.intents.slice(0, 3).map(i => /^\[(\w+)\]/.exec(i.reason)?.[1]).filter(Boolean))
  const mixed = tags.filter(t => new Set(t).size > 1).length
  const seen = new Set(tags.flat())
  assert.equal(mixed, 0)
  assert.deepEqual([...seen].sort(), ['a', 'b'])
})

test('in 11v11 default DNA replays the plan exactly and only the on-ball genes change play', async () => {
  const plain: TeamSpec = { label: 'a', plan: 'possession' }, other: TeamSpec = { label: 'b', plan: 'intensity' }
  const withDna = (dna: Record<string, number>): TeamSpec => ({ ...plain, modules: team('x', { dna }).modules })
  const want = await play11(plain, other, demo[0], { seconds: 12, frames: [12, 12], events: true })
  const same = await play11(withDna(defaults), other, demo[0], { seconds: 12, frames: [12, 12], events: true })
  assert.deepEqual(same.events, want.events)
  assert.deepEqual(same.frames, want.frames)
  // Off-ball genes have no 11v11 counterpart and must leave the match alone.
  const offBall = await play11(withDna({ ...defaults, range: 10, line: 4, push: 3, press: 6, wait: 1 }), other, demo[0], { seconds: 12, events: true })
  assert.deepEqual(offBall.events, want.events)
  const onBall = await play11(withDna({ ...defaults, shoot: 20, pass: -3, direct: 1 }), other, demo[0], { seconds: 40, events: true })
  const longer = await play11(plain, other, demo[0], { seconds: 40, events: true })
  assert.notDeepEqual(onBall.events, longer.events)
})
