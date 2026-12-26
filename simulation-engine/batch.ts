// Offline CPU runner. Workers use the same simulator as the viewer. Each
// cache entry holds a fixed range of openings, independent of worker count.
import { createHash, hash } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { parseArgs } from 'node:util'
import { Worker, isMainThread, threadId, workerData } from 'node:worker_threads'
import { defenseFor, trainingRuns, timingInput } from '../src/stopping.ts'
import { outcome } from '../src/timing-traces.ts'
import { compareApproaches, decisionTicks } from '../src/possession.ts'
import { passOptions, passStart } from '../src/pass-scenarios.ts'
import { TICK_HZ } from '../src/types.ts'

export type Row = { seed: number, runTicks: number, x: number[][], y: number[] }
type Opening = { rows: Row[], kicks: number }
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

// A study can identify the same physical inputs and labels across hosts.
export function physicsFingerprint() {
  const key = createHash('sha256')
  for (const name of ['timing-traces', 'stopping', 'possession', 'pass-model', 'pass-scenarios',
    'random', 'types', 'physics/types', 'physics/shot', 'physics/strike', 'physics/motion']) {
    const source = readFileSync(new URL('../src/' + name + '.ts', import.meta.url))
    key.update(name).update(hash('sha256', source))
  }
  return key.digest('hex')
}

// Cached bytes also depend on the runner implementation and the local runtime.
export function simulationFingerprint() {
  const key = createHash('sha256').update([process.version, process.platform, process.arch].join('/'))
  return key.update(readFileSync(import.meta.filename)).update(physicsFingerprint()).digest('hex')
}

function cached(file: string): Opening[] | undefined {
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

// Keep blocks immutable when a pilot grows or a batch boundary moves.
// Include only the requested seeds, with each opening's own kick count.
function reuse(dir: string, first: number, end: number, extra: boolean) {
  const hits = new Map<number, Opening>()
  for (const name of readdirSync(dir)) {
    const match = /^(\d+)-(\d+)(-extra)?\.block$/.exec(name)
    if (!match || !!match[3] !== extra) continue
    const start = Number(match[1])
    const from = Math.max(start, first), to = Math.min(start + Number(match[2]), end)
    if (from >= to) continue
    // A larger cached batch may already cover this entire overlap.
    let missing = from
    while (missing < to && hits.has(missing)) missing++
    if (missing === to) continue
    const block = cached(dir + '/' + name)
    if (!block) continue
    for (let seed = from; seed < to; seed++) hits.set(seed, block[seed - start])
    if (hits.size === end - first) break
  }
  return hits
}

function scanStarts(seed: number, runTicks: number) {
  const { views, ends } = compareApproaches(passStart(seed), passOptions(0, runTicks))
  const x = views.map(timingInput)
  // A row is useful only if every option shares the same waiting prefix.
  if (x.length !== decisionTicks.length || !x.every(v => v.length === 6 && v.every(Number.isFinite))
      || ends.at(-1)!.touches[0]?.time < decisionTicks.at(-1)! / TICK_HZ) {
    throw new Error('Invalid waiting trace for seed ' + seed)
  }
  const outcomes = ends.map(outcome)
  return { x, y: outcomes.map(o => Number(o.received)), outcomes }
}

function simulate({ first, count, extra, file }: Job) {
  const block: Opening[] = []
  for (let seed = first; seed < first + count; seed++) {
    const opening: Opening = { rows: [], kicks: 0 }
    const original = defenseFor(seed)
    // The original trial already belongs to the single-opponent dataset.
    const runs = extra ? trainingRuns.filter(r => r !== original) : [original]
    for (const runTicks of runs) {
      const { x, y, outcomes } = scanStarts(seed, runTicks)
      opening.kicks += outcomes.filter(o => o.kickTime !== null).length
      opening.rows.push({ seed, runTicks, x, y })
    }
    block.push(opening)
  }
  const data = JSON.stringify(block)
  publish(file, hash('sha256', file + data) + '\n' + data)
  return block
}

if (!isMainThread && workerData?.timingJobs) {
  if (workerData.fingerprint !== simulationFingerprint()) throw new Error('Simulator changed before worker startup')
  workerData.timingJobs.forEach(simulate)
}

export async function batch(first: number, count: number, extra: boolean, opts: Options) {
  const end = first + count
  if (!Number.isInteger(first) || !Number.isInteger(count) || first < 0 || count < 0 || end > 2**32) {
    throw new RangeError('Expected a range of unsigned 32-bit seeds')
  }
  const fingerprint = simulationFingerprint()
  const dir = 'artifacts/stopping/cache/' + fingerprint
  mkdirSync(dir, { recursive: true })
  const openings = opts.refresh ? new Map<number, Opening>() : reuse(dir, first, end, extra)
  const reused = Array.from(openings.values()).reduce((n, o) => n + o.rows.length, 0)
  const pending: Job[] = []
  for (let seed = first; seed < end;) {
    if (openings.has(seed)) {
      seed++
      continue
    }
    const start = seed
    while (seed < end && seed - start < 100 && !openings.has(seed)) seed++
    const size = seed - start
    const file = dir + '/' + start + '-' + size + (extra ? '-extra' : '') + '.block'
    pending.push({ first: start, count: size, extra, file })
  }
  const capacity = process.env.FM_COMPUTE_SLOT ? 1 : opts.workers
  const workers = Math.min(capacity, pending.length)
  if (workers > 1) {
    // A worker writes each completed block atomically. Only the coordinator
    // assembles the final dataset, always in seed order.
    await Promise.all(Array.from({ length: workers }, (_, n) => new Promise<void>((resolve, reject) => {
      const timingJobs = pending.filter((_, i) => i % workers === n)
      const worker = new Worker(new URL(import.meta.url), { workerData: { timingJobs, fingerprint } })
      worker.once('error', reject)
      worker.once('exit', code => code ? reject(new Error('Timing worker exited ' + code)) : resolve())
    })))
  }
  for (const job of pending) {
    // The coordinator already owns a serial block. Only other threads
    // need to transfer results through the atomic on-disk format.
    const data = workers > 1 ? cached(job.file) : simulate(job)
    if (!data) throw new Error('Unreadable timing batch ' + job.file)
    data.forEach((opening, i) => openings.set(job.first + i, opening))
  }
  const rows: Row[] = []
  let kicks = 0
  for (let seed = first; seed < end; seed++) {
    const opening = openings.get(seed)!
    rows.push(...opening.rows)
    kicks += opening.kicks
  }
  return { rows, kicks, reused, workers }
}
