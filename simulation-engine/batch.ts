// Offline CPU runner. Workers use the same simulator as the viewer. Each
// cache entry holds a fixed range of openings, independent of worker count.
import { createHash, hash } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { parseArgs } from 'node:util'
import { Worker, isMainThread, threadId, workerData } from 'node:worker_threads'
import { defenseFor, trainingRuns, timingInput } from '../src/stopping.ts'
import { outcome } from '../src/timing-traces.ts'
import { decisionTicks, finishPossession } from '../src/possession.ts'
import { passOptions, passStart } from '../src/pass-scenarios.ts'
import { TICK_HZ } from '../src/types.ts'

export type Row = { seed: number, runTicks: number, x: number[][], y: number[] }
type Block = { rows: Row[], kicks: number }
type Job = { first: number, count: number, extra: boolean, file: string }
type Options = { workers: number, refresh: boolean }

export function options() {
  const { values } = parseArgs({ args: process.argv.slice(2), options: {
    workers: { type: 'string' }, refresh: { type: 'boolean' },
    pilot: { type: 'boolean' }, matched: { type: 'boolean' },
  } })
  const workers = Number(values.workers ?? Math.min(4, availableParallelism()))
  if (!Number.isSafeInteger(workers) || workers < 1 || workers > availableParallelism()) {
    throw new RangeError('Expected --workers between 1 and ' + availableParallelism())
  }
  if (values.pilot && values.matched) throw new Error('Choose either --pilot or --matched')
  return { workers, refresh: !!values.refresh, pilot: !!values.pilot, matched: !!values.matched }
}

export function publish(file: string, data: string) {
  const tmp = file + '.' + process.pid + '.' + threadId + '.tmp'
  writeFileSync(tmp, data)
  renameSync(tmp, file)
}

// Fingerprint the simulation and label producers, including local edits.
// Fitting a different policy or changing the UI leaves these trials valid.
function cacheDir() {
  const key = createHash('sha256').update([process.version, process.platform, process.arch].join('/'))
  key.update(readFileSync(import.meta.filename))
  for (const name of ['timing-traces', 'stopping', 'possession', 'pass-model', 'pass-scenarios',
    'random', 'types', 'physics/types', 'physics/shot', 'physics/strike', 'physics/motion']) {
    key.update(readFileSync(new URL('../src/' + name + '.ts', import.meta.url)))
  }
  return 'artifacts/stopping/cache/' + key.digest('hex')
}

function cached({file}: Job): Block | undefined {
  let content: string
  try { content = readFileSync(file, 'utf8') }
  catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return
    throw e
  }
  const data = content.slice(65)
  if (hash('sha256', file + data) !== content.slice(0,64)) return
  return JSON.parse(data)
}

// At the last possible start, the sighting is taken before any movement.
// That one attempt also supplies the entire common waiting prefix.
function scanStarts(seed: number, runTicks: number) {
  const start = passStart(seed)
  const x: number[][] = []
  const latest = finishPossession(start, {
    ...passOptions(0, runTicks),
    shouldStart(seen) {
      x.push(timingInput(seen))
      return x.length === decisionTicks.length
    },
  })
  // A row is useful only if every option shares the same waiting prefix.
  if (x.length !== decisionTicks.length || !x.every(v => v.length === 6 && v.every(Number.isFinite))
      || latest.touches[0]?.time < decisionTicks.at(-1)! / TICK_HZ) {
    throw new Error('Invalid waiting trace for seed ' + seed)
  }
  const outcomes = decisionTicks.map(tick => outcome(
    tick === decisionTicks.at(-1) ? latest : finishPossession(start, passOptions(tick, runTicks))
  ))
  return { x, y: outcomes.map(o => Number(o.received)), outcomes }
}

function simulate({ first, count, extra, file }: Job) {
  const block: Block = { rows: [], kicks: 0 }
  for (let seed = first; seed < first + count; seed++) {
    const original = defenseFor(seed)
    // The original trial already belongs to the single-opponent dataset.
    const runs = extra ? trainingRuns.filter(r => r !== original) : [original]
    for (const runTicks of runs) {
      const { x, y, outcomes } = scanStarts(seed, runTicks)
      block.kicks += outcomes.filter(o => o.kickTime !== null).length
      block.rows.push({ seed, runTicks, x, y })
    }
  }
  const data = JSON.stringify(block)
  publish(file, hash('sha256', file + data) + '\n' + data)
}

if (!isMainThread && workerData?.timingJobs) {
  if (workerData.dir !== cacheDir()) throw new Error('Simulator changed before worker startup')
  workerData.timingJobs.forEach(simulate)
}

export async function batch(first: number, count: number, extra: boolean, opts: Options) {
  const dir = cacheDir()
  mkdirSync(dir, { recursive: true })
  const jobs: Job[] = []
  for (let i = 0; i < count; i += 100) {
    const size = Math.min(100, count - i)
    const file = dir + '/' + (first + i) + '-' + size + (extra ? '-extra' : '') + '.block'
    jobs.push({ first: first + i, count: size, extra, file })
  }
  const hits = jobs.map(job => opts.refresh ? undefined : cached(job))
  const pending = jobs.filter((_, i) => !hits[i])
  const workers = Math.min(opts.workers, pending.length)
  if (workers <= 1) pending.forEach(simulate)
  else {
    // A worker writes each completed block atomically. Only the coordinator
    // assembles the final dataset, always in seed order.
    await Promise.all(Array.from({ length: workers }, (_, n) => new Promise<void>((resolve, reject) => {
      const timingJobs = pending.filter((_, i) => i % workers === n)
      const worker = new Worker(new URL(import.meta.url), { workerData: { timingJobs, dir } })
      worker.once('error', reject)
      worker.once('exit', code => code ? reject(new Error('Timing worker exited ' + code)) : resolve())
    })))
  }
  const blocks = jobs.map((job, i) => {
    const data = hits[i] ?? cached(job)
    if (!data) throw new Error('Unreadable timing batch ' + job.file)
    return data
  })
  return { rows: blocks.flatMap(b => b.rows), kicks: blocks.reduce((n,b) => n + b.kicks, 0),
    reused: hits.reduce((n, b) => n + (b?.rows.length ?? 0), 0), workers }
}
