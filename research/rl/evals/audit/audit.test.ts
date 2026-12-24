// Regression checks for the bugs the audit fixed. Run from the repository root:
//   node --test research/rl/evals/audit/audit.test.ts
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dependencies } from '../../core/pool.ts'
import { root } from '../../core/spec.ts'

const relative = (file: string) => dependencies(file).map(path => path.slice(root.length))

test('the result cache key covers what a module reads outside its own .ts files', () => {
  // 08 reads its gene table at import time; 03 imports the release study's features from another folder.
  assert.ok(relative('research/rl/experiments/08-selfplay-league/dna.ts').includes('research/rl/experiments/08-selfplay-league/genes.json'))
  assert.ok(relative('research/rl/experiments/03-release-timing-ppo/release.ts').includes('research/small-match/release/policy.ts'))
  // Shared sources are in the fingerprint already and are not listed again.
  assert.ok(relative('research/rl/experiments/05-offball-mappo/offball.ts').every(path => !path.startsWith('src/') && !path.startsWith('research/rl/core/')))
})

test('05: a goal is credited only to decisions made since the previous goal', async () => {
  const { reward } = await import('../../experiments/05-offball-mappo/reward.ts')
  const runner = (id: string, team: 0 | 1) => ({ id, team, number: 1, keeper: false, x: 0, y: 0, vx: 0, vy: 0, facing: 0 })
  const frame = (tick: number) => ({ tick, score: [0, 0], ball: { x: 0, y: 0, z: 0 }, players: [runner('a', 0), runner('b', 1)],
    intents: [], boots: [] })
  const frames = Array.from({ length: 300 }, (_, t) => frame(t))
  // Agent a decides at ticks 10 and 50 only, then holds the ball through two goals at ticks 100 and 200.
  const steps = [10, 50].map(tick => ({ agent: 'a', team: 0 as const, tick, tag: 'offball', obs: [], act: [], logp: 0 }))
  const goal = (tick: number) => ({ time: tick / 20, kind: 'goal' as const, team: 0 as const, position: { x: 16, y: 0 } })
  const out = reward({ steps, events: [goal(100), goal(200)], frames, seconds: 15, hz: 20, params: undefined,
    score: [2, 0], env: '3v3', result: { pitch: { length: 32, width: 22 } } } as never)
  assert.deepEqual(out.rew, [0, 1])
  assert.deepEqual(out.done, [0, 1])
})

test('media: a recording is not reused once the clip names other specs or weights', async () => {
  const { mkdtempSync, writeFileSync, rmSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const { replaysFor } = await import('../../media/lib/pipeline.mjs' as string) // untyped .mjs
  const dir = mkdtempSync(join(tmpdir(), 'rl-audit-media-')), out = join(dir, 'out')
  try {
    const team = (label: string) => JSON.stringify({ label, profile: { range: 8, depth: .5 } })
    writeFileSync(join(dir, 'team.json'), team('v1'))
    const media = { experiment: 'audit', clips: [{ id: 'c', kind: 'single', env: '3v3', seed: 1_140_500_000, from: 0, to: 1,
      left: { home: 'team.json', away: 'team.json', label: 'team' } }] }
    writeFileSync(join(dir, 'media.json'), JSON.stringify(media))
    const quiet = { out, log: () => {} }
    assert.equal(replaysFor(dir, media, quiet).warnings.length, 0) // recorded here, with its inputs beside it
    writeFileSync(join(dir, 'team.json'), team('v2')) // a retrained or edited team, same clip id, seed and window
    assert.throws(() => replaysFor(dir, media, { ...quiet, record: false }), /recorded from other specs/)
    writeFileSync(join(dir, 'team.json'), team('v1'))
    assert.equal(replaysFor(dir, media, { ...quiet, record: false }).warnings.length, 0)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('media: the verdict check uses both intervals, as the protocol does', async () => {
  const { verdictCheck } = await import('../../media/lib/specs.mjs' as string) // untyped .mjs
  const headline = (verdict: string, boot95: number[]) => ({ headline: { verdict, ci95: [.01, .1], boot95 } })
  assert.equal(verdictCheck(headline('null', [-.01, .1])), undefined)
  assert.match(verdictCheck(headline('win', [-.01, .1])) ?? '', /includes zero/)
  assert.equal(verdictCheck(headline('win', [.005, .1])), undefined)
})
