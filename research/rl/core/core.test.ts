import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { play as game } from '../../../src/small-match/index.ts'
import { match, reference } from '../../../src/eleven/match.ts'
import { play11, play3 } from './arena.ts'
import { runJob, type Job } from './jobs.ts'
import { fitElo } from './ladder.ts'
import { categorical, check, forward, gaussian } from './mlp.ts'
import { fingerprint, Pool, runJobs } from './pool.ts'
import { makeRng } from './rng.ts'
import { assertOwned, experiments, owner, range, seeds, seedRecord } from './seeds.ts'
import type { TeamSpec } from './spec.ts'
import { summarize, summarizeColumns, verdict } from './stats.ts'

const gate = 'research/rl/experiments/00-smoke/gate.ts'
const net = { layers: [{ w: [[.4, -.3, .2, .1], [-.2, .5, .1, -.1]], b: [0, .05] }] }
const idle: TeamSpec = { label: 'idle', modules: [{ hook: 'release', module: gate }] }
const learner: TeamSpec = { label: 'gate', modules: [{ hook: 'release', module: gate, params: { net } }] }
const seed = seeds('00-smoke', 'train', 1, 9000)[0]

test('an empty spec and a pass-through module replay the 3v3 game exactly', async () => {
  const reference3 = game(seed, 20)
  for (const spec of [{ label: 'baseline' }, idle]) {
    const mine = await play3(spec, spec, seed, { seconds: 20, frames: true })
    assert.deepEqual(mine.events, reference3.events)
    assert.deepEqual(mine.frames, reference3.frames)
    assert.deepEqual(mine.score, reference3.frames.at(-1)!.score)
    assert.equal(mine.metrics[0].goals, mine.score[0])
    assert.ok(Math.abs(mine.metrics[0].possession + mine.metrics[1].possession - 1) < 1e-12)
  }
})

test('named plans and a pass-through module replay the 11v11 fixture exactly', async () => {
  const events = []
  let last
  for (const s of match(reference(seed), { seconds: 8 })) { events.push(...s.events); last = s.frame }
  for (const modules of [undefined, idle.modules]) {
    const mine = await play11({ label: 'a', plan: 'possession', modules }, { label: 'b', plan: 'intensity', modules }, seed,
      { seconds: 8, frames: [8, 8] })
    assert.deepEqual(mine.events, events)
    assert.deepEqual(mine.frames!.at(-1), last)
  }
  const low = await play11({ label: 'low', plan: 'lowBlock', planValues: { press: .4 } }, { label: 'b', plan: 'intensity' }, seed, { seconds: 4 })
  assert.equal(low.labels[0], 'low')
})

test('a stochastic rollout depends only on weights, match seed and noise seed', async () => {
  const job = (noise: number, explore = true): Job => ({ env: '3v3', home: learner, away: { label: 'baseline' }, seed, seconds: 30,
    collect: [true, false], noise, explore, reward: 'research/rl/experiments/00-smoke/reward.ts' })
  const [a, b, c, calm] = [await runJob(job(5)), await runJob(job(5)), await runJob(job(6)), await runJob(job(5, false))]
  assert.ok(a.steps!.obs.length > 5)
  assert.deepEqual(a, { ...b, ms: a.ms })
  assert.notDeepEqual(a.steps!.act, c.steps!.act)
  assert.ok(a.steps!.team.every(t => t === 0) && a.steps!.logp.every(l => l <= 0))
  assert.equal(a.steps!.done.reduce((x, y) => x + y, 0), new Set(a.steps!.agent).size)
  // Evaluation takes the most likely choice every time.
  assert.ok(calm.steps!.obs.every((obs, i) => {
    const logits = forward(net, obs)
    return calm.steps!.act[i][0] === (logits[1] > logits[0] ? 1 : 0)
  }))
})

test('both arenas charge user and system CPU in milliseconds', async t => {
  const start = { user: 5000, system: 2000 }
  t.mock.method(process, 'cpuUsage', (previous?: NodeJS.CpuUsage) => {
    if (!previous) return start
    assert.equal(previous, start)
    return { user: 1750, system: 500 }
  })
  const team = { label: 'baseline' }
  assert.equal((await play3(team, team, seed, { seconds: 1 })).ms, 2.25)
  assert.equal((await play11(team, team, seed, { seconds: 1 })).ms, 2.25)
})

test('the pool returns results in request order and matches a direct run', async () => {
  const jobs: Job[] = [3, 1, 2, 0].map(k => ({ env: '3v3', home: { label: 'baseline' }, away: { label: 'baseline' }, seed: seed + k, seconds: 10 }))
  const pooled = await runJobs(jobs, { workers: 2 })
  for (const [i, job] of jobs.entries()) {
    const direct = await runJob(job)
    assert.equal(pooled[i].seed, job.seed)
    assert.deepEqual({ ...pooled[i], ms: 0 }, { ...direct, ms: 0 })
  }
})

test('a policy fingerprint follows external helpers and imported data, ignoring unrelated files', t => {
  const dir = mkdtempSync(join(tmpdir(), 'rl-policy-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  mkdirSync(join(dir, 'team'))
  const policy = join(dir, 'team/policy.ts'), helper = join(dir, 'features.ts'), data = join(dir, 'genes.json')
  writeFileSync(policy, "export { score } from '../features.ts'")
  writeFileSync(helper, "import table from './genes.json' with { type: 'json' }; export const score = table.x")
  writeFileSync(data, '{"x":1}')
  const original = fingerprint(policy)
  writeFileSync(join(dir, 'team/report.ts'), 'export const report = true')
  assert.equal(fingerprint(policy), original)
  writeFileSync(data, '{"x":2}')
  const updated = fingerprint(policy)
  assert.notEqual(updated, original)
  writeFileSync(helper, 'export const score = 3')
  assert.notEqual(fingerprint(policy), updated)
})

test('only identical local cache requests share a failure and a new batch can retry', async t => {
  // This test counts eager submissions. Shared caches claim work only as
  // workers become free, so a failed first job may prevent later submissions.
  const shared = process.env.FM_RL_CACHE_DIR
  if (shared !== undefined) {
    delete process.env.FM_RL_CACHE_DIR
    t.after(() => { process.env.FM_RL_CACHE_DIR = shared })
  }
  const pool = new Pool(1)
  t.after(() => pool.close())
  const worker = t.mock.method(pool, 'one', async () => { throw new Error('test worker failed') })
  const job: Job = { env: '3v3', home: { label: 'failure-test' }, away: idle, seed, seconds: 1 }
  const pair = [job, { ...job }]
  await assert.rejects(pool.run([...pair, { ...job, seed: seed + 1 }], { cache: true }), /test worker failed/)
  assert.equal(worker.mock.callCount(), 2)
  await assert.rejects(pool.run(pair, { cache: true }), /test worker failed/)
  assert.equal(worker.mock.callCount(), 3)
  await assert.rejects(pool.run(pair), /test worker failed/)
  await assert.rejects(pool.run(pair.map(j => ({ ...j, frames: true })), { cache: true }), /test worker failed/)
  assert.equal(worker.mock.callCount(), 7)
})

test('network checks preserve sparse weights but visit every bias and recheck edits', () => {
  const layer = { w: [[-0], new Array<number>(1)], b: [0, -0] }
  const model = { layers: [layer] }
  assert.equal(check(model, 1, 2), model)
  assert.ok(Object.is(layer.w[0][0], -0) && Object.is(layer.b[1], -0))
  layer.w[1][0] = Infinity
  assert.throws(() => check(model), /Non-finite weight/)
  delete layer.w[1]
  assert.equal(check(model), model)
  delete layer.b[1]
  assert.throws(() => check(model), /Non-finite weight/)
})

test('network checks preserve error order for bad shapes, rows and matrices', () => {
  const layer = { w: [[NaN], [1, 2]], b: [0, 0] }
  assert.throws(() => check({ layers: [layer] }), /Inconsistent layer shape/)
  const row = { length: 1, 0: 42 } as unknown as number[]
  assert.throws(() => check({ layers: [{ w: [row], b: [0] }] }, 1, 2), /Non-finite weight/)
  const matrix = new Float64Array([1]) as unknown as number[][]
  assert.throws(() => check({ layers: [{ w: matrix, b: [0] }] }), TypeError)
})

test('sampling heads report the log-probability of what they drew', () => {
  const rng = makeRng(1, 'heads')
  const g = gaussian([1, -1], [.5, 2], rng, true)
  const expected = g.act.reduce((sum, a, i) => {
    const s = [.5, 2][i], z = (a - [1, -1][i]) / s
    return sum - .5 * z * z - Math.log(s) - .5 * Math.log(2 * Math.PI)
  }, 0)
  assert.ok(Math.abs(g.logp - expected) < 1e-12)
  assert.deepEqual(gaussian([1, -1], .5, rng, false).act, [1, -1])
  const counts = [0, 0, 0]
  for (let i = 0; i < 4000; i++) counts[categorical([0, Math.log(3), 5], rng, true, [1, 1, 0]).choice]++
  assert.equal(counts[2], 0)
  assert.ok(Math.abs(counts[1] / 4000 - .75) < .03)
  assert.equal(categorical([0, 2, 5], rng, false, [1, 1, 0]).choice, 1)
  assert.deepEqual([makeRng(7, 'x').next(), makeRng(7, 'x').fork(1).next()], [makeRng(7, 'x').next(), makeRng(7, 'x').fork(1).next()])
})

test('Elo keeps the anchor at 1000 and orders the teams', () => {
  // B wins three in four against A, C wins three in four against B.
  const elo = fitElo(3, [{ a: 1, b: 0, wins: 300, draws: 0, losses: 100 }, { a: 2, b: 1, wins: 300, draws: 0, losses: 100 }])
  assert.equal(elo[0], 1000)
  assert.ok(Math.abs(elo[1] - 1000 - 400 * Math.log10(3)) < 3, String(elo))
  assert.ok(elo[2] > elo[1] + 150)
  const draws = fitElo(2, [{ a: 0, b: 1, wins: 0, draws: 50, losses: 0 }])
  assert.ok(Math.abs(draws[1] - 1000) < 1e-6)
  assert.ok(Number.isFinite(fitElo(2, [{ a: 1, b: 0, wins: 20, draws: 0, losses: 0 }])[1]))
})

test('paired summaries count gains and losses and need both intervals to clear zero', () => {
  const s = summarize([1, 1, 1, 0, 0, -1, 2, 1, 1, 1])
  assert.deepEqual([s.n, s.gained, s.equal, s.lost], [10, 7, 2, 1])
  assert.ok(Math.abs(s.mean - .7) < 1e-12 && s.ci95[0] < s.mean && s.boot95[0] <= s.mean)
  assert.ok(Math.abs(s.signP - 2 * 9 / 256) < 1e-12)
  assert.equal(verdict(s), 'win')
  assert.equal(verdict(summarize([1, -1, 1, -1, 0, 0])), 'null')
  assert.equal(verdict(summarize([-1, -1, -2, -1, 0, -1])), 'loss')
})

test('shared bootstrap draws match independent seeded draws for every measure', () => {
  const n = 37, count = 157
  const columns = [Array(n).fill(0), Array.from({ length: n }, (_, i) => (i % 5 - 2) / 3),
    Array(n).fill(.1), Array.from({ length: n }, (_, i) => i % 2 ? 1 : -1)]
  const reports = summarizeColumns(columns, count)
  columns.forEach((values, j) => {
    const rng = makeRng('bootstrap', n)
    const means = Array.from({ length: count }, () => {
      let sum = 0
      for (let i = 0; i < n; i++) sum += values[Math.floor(rng.next() * n)]
      return sum / n
    }).sort((a, b) => a - b)
    assert.deepEqual(reports[j].boot95, [means[Math.floor(.025 * count)], means[Math.ceil(.975 * count) - 1]])
    assert.deepEqual(reports[j], summarize(values, count))
  })
  assert.throws(() => summarizeColumns([[1, 2], [1]]), /paired openings/)
})

test('seed ranges are disjoint, owned and unsigned 32-bit', () => {
  const all = [...experiments, 'showcase' as const].flatMap(e =>
    (['train', 'selection', 'validation', 'final', 'demo'] as const).map(s => range(e, s))).sort((a, b) => a[0] - b[0])
  for (let i = 1; i < all.length; i++) assert.ok(all[i][0] > all[i - 1][1])
  assert.ok(all.at(-1)![1] <= 0xffffffff)
  const record = seedRecord([770200000, 670010000, 770300000])
  assert.deepEqual(record.reservations, ['09-shot-placement', '10-scan-rule'])
  assert.deepEqual(seedRecord([645000008, 740009999]).reservations, [])
  assert.throws(() => seedRecord([2, 2]), /distinct/)
  for (const bad of [0.1, NaN, -1, 2 ** 32]) assert.throws(() => seedRecord([bad]), /unsigned/)
  assert.deepEqual(owner(370_000_005), { experiment: '03-release-timing-ppo', split: 'final' })
  assert.deepEqual(seeds('08-selfplay-league', 'selection', 2, 3), [850_000_003, 850_000_004])
  assert.throws(() => assertOwned([100_000_000], '02-pass-choice-value', 'train'))
  assert.throws(() => seeds('01-coach-plan-es', 'final', 10, 9_999_995))
})

test('warm duplicates have independent values and charge no CPU', async t => {
  const pool = new Pool(1)
  t.after(() => pool.close())
  const job: Job = { env: '3v3', home: { label: 'warm-test' }, away: idle, seed, seconds: 1 }
  await pool.run([job], { cache: true })
  const worker = t.mock.method(pool, 'one', async () => { throw new Error('unexpected simulation') })
  const [a, b] = await pool.run([job, { ...job }], { cache: true })
  assert.equal(worker.mock.callCount(), 0)
  assert.deepEqual(a, b)
  assert.equal(a.ms, 0)
  a.score[0]++
  assert.notEqual(a.score[0], b.score[0])
})

test('an untimed 3v3 study rejects an inactive contact placement treatment', async () => {
  const placed = { label: 'placed', brain: { placeContact: true } }
  await assert.rejects(play3(placed, idle, seed, { seconds: 1 }), /placeContact requires timedRoutes/)
})

test('a shared cache survives pool restarts and never serves a different job', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'shared-rl-'))
  const prior = process.env.FM_RL_CACHE_DIR
  t.after(() => {
    if (prior === undefined) delete process.env.FM_RL_CACHE_DIR
    else process.env.FM_RL_CACHE_DIR = prior
    rmSync(dir, { recursive: true, force: true })
  })
  const job: Job = { env: '3v3', home: { label: 'shared' }, away: idle, seed, seconds: 1 }
  process.env.FM_RL_CACHE_DIR = dir
  const [first] = await runJobs([job], { cache: true })
  const pool = new Pool(1)
  t.after(() => pool.close())
  t.mock.method(pool, 'one', async () => { throw new Error('fresh') })
  assert.deepEqual(await pool.run([job], { cache: true }), [{ ...first, ms: 0 }])
  await assert.rejects(pool.run([{ ...job, seed: seed + 1 }], { cache: true }), /fresh/)
  await assert.rejects(pool.run([job], { cache: false }), /fresh/)
  await assert.rejects(pool.run([{ ...job, frames: true }], { cache: true }), /fresh/)
  process.env.FM_RL_CACHE_DIR = 'relative'
  await assert.rejects(pool.run([job], { cache: true }), /absolute path/)
})
