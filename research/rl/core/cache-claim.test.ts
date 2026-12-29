import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test, { type TestContext } from 'node:test'
import { claim } from '../../../tools/cache-claim.ts'
import { Pool } from './pool.ts'
import type { Job, JobResult } from './jobs.ts'

const options = { skip: process.platform === 'win32', timeout: 30000 }
function fixture(t: TestContext) {
  const dir = mkdtempSync(join(tmpdir(), 'rl-claim-'))
  const prior = process.env.FM_RL_CACHE_DIR
  process.env.FM_RL_CACHE_DIR = dir
  t.after(() => {
    if (prior === undefined) delete process.env.FM_RL_CACHE_DIR
    else process.env.FM_RL_CACHE_DIR = prior
    rmSync(dir, { recursive: true, force: true })
  })
  return dir
}

test('a live process owns a key until exit, then exactly one caller can recover it', options, async t => {
  const path = join(fixture(t), 'result')
  const child = spawn(process.execPath, ['--input-type=module', '-e', `
    import { claim } from '${new URL('../../../tools/cache-claim.ts', import.meta.url).href}'
    if (!claim(process.argv[1])) throw Error('missing claim')
    console.log('ready')
    process.stdin.resume()
  `, path])
  t.after(() => { if (child.exitCode === null && !child.signalCode) child.kill() })
  await once(child.stdout, 'data')
  assert.equal(claim(path), undefined)
  const releaseOther = claim(path + '-other')
  assert(releaseOther)
  releaseOther()
  const exit = once(child, 'exit')
  child.kill('SIGKILL')
  await exit
  const release = claim(path)
  assert(release)
  assert.equal(claim(path), undefined)
  release()
})

const team = { label: 'claim-test' }
const job: Job = { env: '3v3', home: team, away: team, seed: 900091321, seconds: 1 }

test('two pools share one cold match, preserve independent values and retry failures', options, async t => {
  fixture(t)
  const a = new Pool(1), b = new Pool(1)
  t.after(() => { a.close(); b.close() })
  const earned = { seed: job.seed, score: [1, 0], ms: 12 } as JobResult
  const first = t.mock.method(a, 'one', async () => structuredClone(earned))
  const second = t.mock.method(b, 'one', async () => structuredClone(earned))
  const run = (pool: Pool) => pool.run([job, job], { cache: true })
  const [x, y] = await Promise.all([run(a), run(b)])
  assert.equal(first.mock.callCount() + second.mock.callCount(), 1)
  assert.deepEqual([...x, ...y].map(r => r.ms), [12, 0, 0, 0])
  x[0].score[0]++
  assert.equal(y[0].score[0], 1)
  assert.equal(x[1].score[0], 1)
  first.mock.mockImplementation(async () => { throw Error('simulation failed') })
  const retry = { ...job, seed: job.seed + 1 }
  const failed = a.run([retry], { cache: true })
  const waiting = b.run([retry], { cache: true })
  await assert.rejects(failed, /simulation failed/)
  assert.equal((await waiting)[0].ms, 12)
  assert.equal(second.mock.callCount(), 1)
})

test('closing a pool rejects in-flight work and releases its claim', options, async t => {
  fixture(t)
  const pool = new Pool(1)
  const active = pool.run([job], { cache: true })
  pool.close()
  await assert.rejects(active, /pool is closed/)
  const other = new Pool(1)
  t.after(() => other.close())
  t.mock.method(other, 'one', async () => { throw Error('new owner') })
  await assert.rejects(other.run([job], { cache: true }), /new owner/)
})
