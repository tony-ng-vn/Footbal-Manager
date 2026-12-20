import assert from 'node:assert/strict'
import test from 'node:test'
import type { MatchFrame, Sight, Simulate, Support } from '../../../src/small-match/model.ts'
import { defaultProfile } from '../../../src/small-match/team.ts'
import { compete } from './competition.ts'
import { study } from './study.ts'

const panel = {
  seeds: [31, 32], candidates: { usual: defaultProfile }, opponents: { long: { range: 10, depth: .5 } }
}

test('both profiles face the same starts on both sides and results follow the candidate', () => {
  // Exercise the real support functions through a tiny simulator adapter.
  const sight: Sight = {
    tick: 0, others: [], justTouched: false,
    self: { x: 1, y: 0, vx: 0, vy: 0, team: 0, id: 'me', number: 9, keeper: false, facing: 0 },
    ball: { x: 0, y: 0, vx: 0, vy: 0 }
  }
  sight.others.push({ ...sight.self, x: -.5, id: 'other', number: 8 })
  const calls: number[][] = []
  const simulate: Simulate = ({ brains, seed, seconds }) => {
    assert.equal(seconds, 60)
    calls.push([seed, ...brains.map(create => create()(sight).target.x)])
    const frame: MatchFrame = { tick: 1200, score: [2, 1], players: [], ball: { x: 0, y: 0, z: 0 },
      intents: [], boots: [] }
    return { seed, frames: [frame], events: [] }
  }
  const lab = {
    simulate, motor: () => () => [],
    makeBrain: (support: Support) => () => (s: Sight) => support({
      ...s, ball: { ...s.ball, age: 0 }, others: s.others.map(p => ({ ...p, age: 0 }))
    }),
    audit: () => ({ teams: [{ goals: 2, passes: 6, direct: 2 }, { goals: 1, passes: 1, direct: 0 }],
      errors: [], warnings: [] })
  }
  const [pair] = compete(lab, panel)
  assert.deepEqual(calls, [[31, 7, 10], [31, 10, 7], [32, 7, 10], [32, 10, 7]])
  assert.deepEqual(pair.games.map(g => [g.scored, g.conceded]), [[2, 1], [1, 2], [2, 1], [1, 2]])
  assert.equal(pair.difference, 0)
  assert.equal(pair.passes, 14)
  assert.equal(pair.direct, 4)
  assert.throws(() => compete(lab, { ...panel, opponents: { copy: { ...defaultProfile } } }), /held out/)
  assert.throws(() => compete(lab, { ...panel, seeds: [31, 31] }), /seeds/)
  const audit = () => ({ ...lab.audit(), errors: [{ code: 'clock' }] })
  assert.throws(() => compete({ ...lab, audit }, panel), /31.*clock/)
  const mismatch: Simulate = options => ({ ...simulate(options), seed: options.seed + 1 })
  assert.throws(() => compete({ ...lab, simulate: mismatch }, panel), /inconsistent seed/)
})

test('training and development ties freeze a challenger before scoring any held-out games', () => {
  const seeds: number[] = []
  // Tie through selection, then give the home opponent one goal on each
  // held-out opening. No controller runs in this schedule test.
  const report = study({
    makeBrain: () => () => () => { throw new Error('unexpected decision') },
    motor: () => () => [],
    simulate({ seed }) {
      const home = seed >= 1801 && seeds.filter(s => s === seed).length === 1 ? 1 : 0
      seeds.push(seed)
      return { seed, events: [], frames: [{ tick: 1200, score: [home, 0], players: [], intents: [],
        boots: [], ball: { x: 0, y: 0, z: 0 } }] }
    },
    audit: r => ({ teams: r.frames[0].score.map(goals => ({ goals, passes: 0, direct: 0 })),
      errors: [], warnings: [] })
  })
  assert.equal(report.selected, 'shorter')
  assert.equal(seeds.length, 120)
  const collect = (rows: typeof report.training) => new Set(rows.flatMap(r => r.games.map(g => g.seed)))
  const seen = new Set([...collect(report.training), ...collect(report.development)])
  assert.equal(seen.size, 8)
  assert.equal(collect(report.heldOut).size, 8)
  assert(report.heldOut.every(row => row.games.every(g => !seen.has(g.seed))))
  assert.deepEqual(report.bySeed.map(row => row.delta), Array(8).fill(-1))
})
