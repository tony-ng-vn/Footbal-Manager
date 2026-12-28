import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { hash } from 'node:crypto'
import { appendFileSync, cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { defenseFor, trainingRuns } from '../src/stopping.ts'
import { scanTimings } from '../src/timing-traces.ts'
import { batch, simulationFingerprint } from './batch.ts'

async function inScratch(run: () => Promise<void>) {
  const cwd = process.cwd()
  const scratch = mkdtempSync(join(tmpdir(), 'pass-timing-'))
  try {
    process.chdir(scratch)
    await run()
  } finally {
    process.chdir(cwd)
    rmSync(scratch, { recursive: true, force: true })
  }
}

test('parallel collection matches physical replays and repairs only a damaged block', () =>
  inScratch(async () => {
    // Two unequal blocks. The last seed can lose the ball before the late strike.
    const read = (workers: number) => batch(102086, 101, false, { workers, refresh: false })
    const cold = await read(2)
    assert.equal(cold.reused, 0)
    assert.equal(cold.rows.length, 101)
    for (const [i, row] of cold.rows.entries()) {
      const seed = 102086 + i
      const runTicks = defenseFor(seed)
      const { x, y } = scanTimings(seed, runTicks)
      assert.deepEqual(row, { seed, runTicks, x, y })
    }
    const cache = 'artifacts/stopping/cache'
    const directory = join(cache, simulationFingerprint())
    const tail = readdirSync(directory).find(file => file.startsWith('102186-'))!
    writeFileSync(join(directory, tail), 'incomplete')
    const repaired = await read(1)
    assert.equal(repaired.reused, 100)
    assert.deepEqual(repaired.rows, cold.rows)
    const warm = await read(2)
    assert.equal(warm.workers, 0)
    assert.equal(warm.reused, 101)
    assert.deepEqual(warm.rows, cold.rows)
  }))

test('shifted batches reuse only overlapping openings and preserve per-opening kick counts', () =>
  inScratch(async () => {
    const opts = { workers: 1, refresh: false }
    // A wrapping range would repeat the opening for seed zero.
    await assert.rejects(batch(2**32 - 1, 2, false, opts), RangeError)
    await batch(102184, 3, false, opts)
    const extended = await batch(102185, 3, false, opts)
    assert.equal(extended.reused, 2)
    assert.deepEqual(extended.rows.map(r => r.seed), [102185, 102186, 102187])
    const middle = await batch(102186, 1, false, opts)
    assert.equal(middle.workers, 0)
    assert.equal(middle.kicks, scanTimings(102186).outcomes.filter(o => o.kickTime !== null).length)
    const fresh = await batch(102185, 3, false, { ...opts, refresh: true })
    assert.equal(fresh.reused, 0)
    assert.deepEqual(extended.rows, fresh.rows)
    assert.equal(extended.kicks, fresh.kicks)

    const extra = await batch(102185, 3, true, opts)
    assert.equal(extra.reused, 0)
    const matched = await batch(102186, 1, true, opts)
    const runs = trainingRuns.filter(t => t !== defenseFor(102186))
    assert.equal(matched.reused, runs.length)
    assert.deepEqual(matched.rows, runs.map(runTicks => {
      const { x, y } = scanTimings(102186, runTicks)
      return { seed: 102186, runTicks, x, y }
    }))
  }))

test('a queued batch honors one slot and matches the published cache', () =>
  inScratch(async () => {
    const old = process.env.FM_COMPUTE_SLOT
    process.env.FM_COMPUTE_SLOT = '1'
    try {
      const load = () => batch(103100, 103, false, { workers: 3, refresh: false })
      const fresh = await load()
      const hit = await load()
      assert.equal(fresh.workers, 1)
      assert.equal(hit.workers, 0)
      assert.equal(hit.reused, 103)
      assert.equal(hit.kicks, fresh.kicks)
      assert.deepEqual(hit.rows, fresh.rows)
    } finally {
      if (old === undefined) delete process.env.FM_COMPUTE_SLOT
      else process.env.FM_COMPUTE_SLOT = old
    }
  }))

test('linked roots share verified blocks, while local controls and archives stay isolated', {
  skip: !process.getuid,
}, t => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'pass blocks-')))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const a = join(root, 'main'), b = join(root, 'linked')
  const common = join(a, '.git'), admin = join(common, 'worktrees/b')
  mkdirSync(admin, { recursive: true, mode: 0o700 })
  mkdirSync(join(common, 'objects'))
  writeFileSync(join(common, 'HEAD'), 'ref: refs/heads/main\n')
  writeFileSync(join(admin, 'commondir'), '../..\n')
  writeFileSync(join(admin, 'gitdir'), join(b, '.git') + '\n')
  for (const cwd of [a, b]) {
    cpSync(join(import.meta.dirname, '../src'), join(cwd, 'src'), { recursive: true })
    mkdirSync(join(cwd, 'simulation-engine'))
    cpSync(join(import.meta.dirname, 'batch.ts'), join(cwd, 'simulation-engine/batch.ts'))
    writeFileSync(join(cwd, 'probe.mjs'), `
      import { batch } from './simulation-engine/batch.ts'
      const [first, count, extra, refresh] = JSON.parse(process.argv[2])
      console.log(JSON.stringify(await batch(first, count, extra, { workers: 1, refresh })))
    `)
  }
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(GIT_|NODE_|FM_PASS_)/.test(k)))
  function run(cwd: string, first: number, extra = false, refresh = false, local = '') {
    const args = ['probe.mjs', JSON.stringify([first, 3, extra, refresh])]
    return JSON.parse(execFileSync(process.execPath, args, {
      cwd, env: { ...env, FM_PASS_LOCAL_ONLY: local }, encoding: 'utf8',
    }))
  }
  const clear = () => rmSync(join(b, 'artifacts'), { recursive: true, force: true })
  const fresh = run(a, 102185)
  assert.equal(fresh.reused, 0)
  assert.equal(run(b, 102185).reused, 0) // An archive nested inside another repository.
  clear()
  writeFileSync(join(b, '.git'), 'gitdir: ' + admin + '\n')
  assert.equal(run(b, 102185, false, false, '1').reused, 0)
  clear()
  const shifted = run(b, 102186)
  assert.equal(shifted.reused, 2)
  assert.deepEqual(shifted.rows.slice(0, 2), fresh.rows.slice(1))
  assert.deepEqual(run(b, 102185, false, false, '1'), { ...fresh, reused: 3, workers: 0 })
  assert.deepEqual(run(b, 102185, false, true), fresh)
  const extra = run(b, 102185, true)
  assert.equal(extra.reused, 0)
  assert.deepEqual(run(a, 102185, true), { ...extra, reused: 12, workers: 0 })

  const key = simulationFingerprint(), name = '102185-3.block'
  const block = join(common, 'football-pass-blocks', key, name)
  const valid = readFileSync(block, 'utf8')
  const wrong = JSON.stringify(JSON.parse(valid.slice(65)).reverse())
  for (const damaged of [valid.slice(0, -1), hash('sha256', 'artifacts/stopping/cache/' + key + '/' + name + wrong) + '\n' + wrong]) {
    clear()
    writeFileSync(block, damaged)
    assert.deepEqual(run(b, 102185), fresh)
    assert.equal(readFileSync(block, 'utf8'), valid)
  }
  clear()
  appendFileSync(join(b, 'src/small-match/model.ts'), '\n')
  assert.equal(run(b, 102185).reused, 0)
})
