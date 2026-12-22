// Checks that keep this experiment honest:
//   node --test research/rl/experiments/03-release-timing-ppo/release.test.ts
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { play3 } from '../../core/arena.ts'
import { runJob } from '../../core/jobs.ts'
import { seeds } from '../../core/seeds.ts'
import type { TeamSpec } from '../../core/spec.ts'
import { size } from './features.ts'
import { game, type Options } from './oracle.ts'

const here = 'research/rl/experiments/03-release-timing-ppo'
const baseline: TeamSpec = { label: 'baseline' }
const idle: TeamSpec = { label: 'idle', modules: [{ hook: 'release', module: here + '/release.ts' }] }
const rule = { rule: { lane: 2, arrival: .2, wait: .2, defer: 'reconsider' as const }, kicks: ['pass', 'carry'], maxWait: 1 }
const waiting: TeamSpec = { label: 'rule', modules: [{ hook: 'release', module: here + '/release.ts', params: rule }] }
const [seed] = seeds('03-release-timing-ppo', 'train', 1, 49_500_000)
const options: Options = { mode: 'go', choices: ['go'], horizon: 10, early: 3, weights: { goal: 1, direct: .05, turnover: .1 },
  policy: { kicks: ['pass', 'shoot', 'carry'], maxWait: 1 }, branch: false, epsilon: 0, noise: 0 }

test('the module without weights replays the hand-written game exactly', async () => {
  const a = await play3(baseline, baseline, seed, { seconds: 30, frames: true })
  const b = await play3(idle, idle, seed, { seconds: 30, frames: true })
  assert.deepEqual(b.frames, a.frames)
  assert.deepEqual(b.events, a.events)
})

test('the branching harness plays the same match as the arena', async () => {
  for (const team of [0, 1] as const) {
    const specs: [TeamSpec, TeamSpec] = team ? [baseline, waiting] : [waiting, baseline]
    const arena = await play3(specs[0], specs[1], seed)
    // Always going equals the baseline. Following the rule equals the module in a real match.
    const plain = game(seed, [baseline, baseline], team, options)
    const base = await play3(baseline, baseline, seed)
    assert.deepEqual([plain.score, plain.metrics], [base.score, base.metrics])
    const ruled = game(seed, [baseline, baseline], team, { ...options, mode: 'policy', policy: rule })
    assert.deepEqual([ruled.score, ruled.metrics, ruled.flags], [arena.score, arena.metrics, arena.flags])
    assert.ok(ruled.rows.some(r => r.chosen !== 'go'))
  }
})

test('a collecting match records one observation of the right size per free decision', async () => {
  const result = await runJob({ env: '3v3', home: waiting, away: baseline, seed, seconds: 30, collect: [true, false],
    reward: here + '/reward.ts' })
  assert.ok(result.steps!.obs.length > 3)
  assert.ok(result.steps!.obs.every(o => o.length === size))
  assert.ok(result.steps!.rew.every(Number.isFinite))
})
