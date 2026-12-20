// Compare the pilot on an empty cache and a full cache without touching study files.
import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { cpus, tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { decisionTicks } from '../src/possession.ts'
import { batch, simulationFingerprint } from './batch.ts'

const { values } = parseArgs({ options: {
  save: { type: 'string' }, baseline: { type: 'string' }, 'max-slowdown': { type: 'string' },
} })
if (values.save !== undefined && values.baseline !== undefined) throw new Error('Choose --save or --baseline')
const limit = values['max-slowdown'] === undefined ? undefined : Number(values['max-slowdown'])
if (limit !== undefined && (!values.baseline || !Number.isFinite(limit) || limit < 0)) {
  throw new Error('Use --max-slowdown with a nonnegative percentage and --baseline FILE')
}

const first = 100000, count = 400, samples = 5, workers = 1
const workload = { first, count, samples, workers, trials: count * decisionTicks.length }
const runtime = { node: process.version, platform: process.platform, arch: process.arch, cpu: cpus()[0]?.model ?? '' }
const simulator = simulationFingerprint()
const phases = ['fresh', 'cached'] as const
const times = { fresh: [] as number[], cached: [] as number[] }
const baseline = values.baseline === undefined ? undefined : JSON.parse(readFileSync(values.baseline, 'utf8'))
if (baseline !== undefined) {
  assert.deepEqual(baseline.workload, workload, 'Different pilot workload')
  if (limit !== undefined) assert.deepEqual(baseline.runtime, runtime, 'Different runtime for timing comparison')
  for (const phase of phases) {
    const ms = baseline[phase].medianMs
    assert.ok(Number.isFinite(ms) && ms > 0, 'Invalid baseline duration')
  }
}

const cwd = process.cwd()
let output: { kicks: number, sha256: string } | undefined
for (let i = 0; i < samples; i++) {
  const scratch = mkdtempSync(join(tmpdir(), 'timing-bench-'))
  try {
    process.chdir(scratch)
    for (const phase of phases) {
      const start = performance.now()
      const result = await batch(first, count, false, { workers, refresh: false })
      times[phase].push(performance.now() - start)
      const { rows, kicks, reused } = result
      assert.equal(reused, phase === 'fresh' ? 0 : count)
      assert.equal(result.workers, phase === 'fresh' ? workers : 0)
      assert.equal(rows.length, count)
      assert.ok(rows.every((r, j) => r.seed === first + j && r.y.length === decisionTicks.length))
      const current = { kicks, sha256: hash('sha256', JSON.stringify(rows)) }
      output ??= current
      assert.deepEqual(current, output, 'Changed rows or kick count between batches')
    }
  } finally {
    process.chdir(cwd)
    rmSync(scratch, { recursive: true, force: true })
  }
}
assert.equal(simulationFingerprint(), simulator, 'Simulator changed during benchmark')

function stats(ms: number[]) {
  const sorted = ms.toSorted((a, b) => a - b)
  return { minMs: sorted[0], medianMs: sorted[Math.floor(ms.length / 2)], maxMs: sorted.at(-1)! }
}
const report = { workload, runtime, simulator, output, fresh: stats(times.fresh), cached: stats(times.cached) }
const json = JSON.stringify(report)
if (values.save !== undefined) writeFileSync(values.save, json + '\n', { flag: 'wx' })
console.log(json)
if (baseline) {
  assert.deepEqual(output, baseline.output, 'Changed ordered rows or kick count against baseline')
  for (const phase of phases) {
    const change = 100 * (report[phase].medianMs / baseline[phase].medianMs - 1)
    const slow = limit !== undefined && change > limit
    console.error(phase, 'median time change', change.toFixed(2) + '%' + (slow ? ' exceeds limit' : ''))
    if (slow) process.exitCode = 1
  }
}
