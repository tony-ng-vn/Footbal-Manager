import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { defenseFor } from '../src/stopping.ts'
import { scanTimings } from '../src/timing-traces.ts'
import { batch } from './batch.ts'

test('parallel collection matches physical replays and repairs only a damaged block', async () => {
  const cwd = process.cwd()
  const scratch = mkdtempSync(join(tmpdir(), 'pass-timing-'))
  try {
    process.chdir(scratch)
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
    const directory = join(cache, readdirSync(cache)[0])
    const tail = readdirSync(directory).find(file => file.startsWith('102186-'))!
    writeFileSync(join(directory, tail), 'incomplete')
    const repaired = await read(1)
    assert.equal(repaired.reused, 100)
    assert.deepEqual(repaired.rows, cold.rows)
    const warm = await read(2)
    assert.equal(warm.workers, 0)
    assert.equal(warm.reused, 101)
    assert.deepEqual(warm.rows, cold.rows)
  } finally {
    process.chdir(cwd)
    rmSync(scratch, { recursive: true, force: true })
  }
})
