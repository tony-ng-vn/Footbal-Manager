// Offline CPU runner. Workers use the same simulator as the viewer. Each
// cache entry holds a fixed range of openings, independent of worker count.
import { createHash, hash } from 'node:crypto'
import { lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { Worker, isMainThread, threadId, workerData } from 'node:worker_threads'
import { defenseFor, trainingRuns, timingInput } from '../src/stopping.ts'
import { outcome } from '../src/timing-traces.ts'
import { compareApproaches, decisionTicks } from '../src/possession.ts'
import { passOptions, passStart } from '../src/pass-scenarios.ts'
import { TICK_HZ } from '../src/types.ts'

export type Row = { seed: number, runTicks: number, x: number[][], y: number[] }
type Opening = { rows: Row[], kicks: number }
type Job = { first: number, count: number, extra: boolean, file: string, shared?: string }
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
  const key = createHash('sha256').update([process.version, process.versions.v8, process.platform, process.arch].join('/'))
  // Possession also imports the running and contact model. Keep the published
  // study identifier above separate from the full local cache key.
  key.update(readFileSync(new URL('../src/small-match/model.ts', import.meta.url)))
  return key.update(readFileSync(import.meta.filename)).update(physicsFingerprint()).digest('hex')
}

// A long-lived collector can still have the previous module graph in memory.
const loadedFingerprint = simulationFingerprint()

// As in tools/test-reuse.mjs, require a conventional checkout or matching
// worktree backlink. Never search parents (archives can be inside a checkout).
function sharedDirectory(fingerprint: string) {
  if (process.cwd() !== resolve(import.meta.dirname, '..') || !process.getuid ||
      process.env.FM_PASS_LOCAL_ONLY || process.execArgv.length || process.env.NODE_OPTIONS ||
      process.env.NODE_V8_COVERAGE || process.env.NODE_TEST_CONTEXT ||
      process.env.GIT_DIR || process.env.GIT_WORK_TREE || process.env.GIT_COMMON_DIR) return
  const uid = process.getuid()
  function owned(path: string) {
    const stat = lstatSync(path)
    return stat.isDirectory() && stat.uid === uid && !(stat.mode & 0o022) && realpathSync.native(path) === path
  }
  try {
    const here = resolve('.git')
    let common = here
    if (lstatSync(here).isFile()) {
      const marker = readFileSync(here, 'utf8').trimEnd()
      if (!marker.startsWith('gitdir: ')) return
      const dir = resolve(marker.slice(8))
      if (!owned(dir) || !owned(dirname(dir))) return
      const pointer = (name: string) => resolve(dir, readFileSync(join(dir, name), 'utf8').trimEnd())
      common = pointer('commondir')
      if (dirname(dir) !== join(common, 'worktrees') || pointer('gitdir') !== here) return
    }
    if (!owned(common) || !lstatSync(join(common, 'HEAD')).isFile() || !lstatSync(join(common, 'objects')).isDirectory()) return
    let dir = common
    for (const part of ['football-pass-blocks', fingerprint]) {
      dir = join(dir, part)
      mkdirSync(dir, { recursive: true, mode: 0o700 })
      if (!owned(dir)) return
    }
    return dir
  } catch { /* Missing, unfamiliar or unwritable Git metadata. Stay local. */ }
}

function responses(seed: number, extra: boolean) {
  const original = defenseFor(seed)
  return extra ? trainingRuns.filter(r => r !== original) : [original]
}

function validOpening(opening: Opening, seed: number, extra: boolean) {
  const runs = responses(seed, extra)
  return Number.isInteger(opening.kicks) && opening.kicks >= 0 && opening.kicks <= runs.length * decisionTicks.length &&
    Array.isArray(opening.rows) && opening.rows.length === runs.length &&
    opening.rows.every((row, j) => row.seed === seed && row.runTicks === runs[j] &&
      Array.isArray(row.x) && row.x.length === decisionTicks.length &&
      row.x.every(v => Array.isArray(v) && v.length === 6 && v.every(Number.isFinite)) &&
      Array.isArray(row.y) && row.y.length === decisionTicks.length && row.y.every(y => y === 0 || y === 1))
}

function cached(file: string, first: number, count: number, extra: boolean, shared?: string) {
  try {
    // Bind the checksum to the canonical relative path, never the storage root.
    const path = shared ?? file
    const stat = lstatSync(path)
    if (!stat.isFile() || stat.size > 5_000_000) return
    if (shared && (stat.uid !== process.getuid?.() || stat.mode & 0o022)) return
    const content = readFileSync(path, 'utf8')
    const data = content.slice(65)
    if (content[64] !== '\n' || hash('sha256', file + data) !== content.slice(0,64)) return
    const block: Opening[] = JSON.parse(data)
    if (!Array.isArray(block) || block.length !== count) return
    if (shared && !block.every((opening, i) => validOpening(opening, first + i, extra))) return
    return { block, content }
  } catch { /* A missing or damaged block is a miss. */ }
}

// Keep blocks immutable when a pilot grows or a batch boundary moves.
// Include only the requested seeds, with each opening's own kick count.
function reuse(hits: Map<number, Opening>, dir: string, first: number, end: number, extra: boolean, shared?: string) {
  let names: string[]
  try { names = readdirSync(shared ?? dir) }
  catch (error) {
    if (shared) return
    throw error
  }
  for (const name of names) {
    const match = /^(\d+)-(\d+)(-extra)?\.block$/.exec(name)
    if (!match || !!match[3] !== extra) continue
    const start = Number(match[1]), count = Number(match[2])
    if (count < 1 || count > 100 || start + count > 2**32) continue
    const from = Math.max(start, first), to = Math.min(start + count, end)
    if (from >= to) continue
    // A larger cached batch may already cover this entire overlap.
    let missing = from
    while (missing < to && hits.has(missing)) missing++
    if (missing === to) continue
    const file = dir + '/' + name
    const hit = cached(file, start, count, extra, shared && join(shared, name))
    if (!hit) continue
    if (shared) publish(file, hit.content)
    for (let seed = missing; seed < to; seed++) {
      if (!hits.has(seed)) hits.set(seed, hit.block[seed - start])
    }
    if (hits.size === end - first) break
  }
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

function simulate({ first, count, extra, file, shared }: Job) {
  const block: Opening[] = []
  for (let seed = first; seed < first + count; seed++) {
    const opening: Opening = { rows: [], kicks: 0 }
    for (const runTicks of responses(seed, extra)) {
      const { x, y, outcomes } = scanStarts(seed, runTicks)
      opening.kicks += outcomes.filter(o => o.kickTime !== null).length
      opening.rows.push({ seed, runTicks, x, y })
    }
    block.push(opening)
  }
  const data = JSON.stringify(block)
  const content = hash('sha256', file + data) + '\n' + data
  publish(file, content)
  if (shared) {
    try { publish(shared, content) } catch { /* Sharing is optional. */ }
  }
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
  if (fingerprint !== loadedFingerprint) throw new Error('Simulator changed since import')
  const dir = 'artifacts/stopping/cache/' + fingerprint
  mkdirSync(dir, { recursive: true })
  const openings = new Map<number, Opening>()
  if (!opts.refresh) reuse(openings, dir, first, end, extra)
  const shared = openings.size < count ? sharedDirectory(fingerprint) : undefined
  if (shared && !opts.refresh) reuse(openings, dir, first, end, extra, shared)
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
    const name = start + '-' + size + (extra ? '-extra' : '') + '.block'
    pending.push({ first: start, count: size, extra, file: dir + '/' + name, shared: shared && join(shared, name) })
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
    const data = workers > 1 ? cached(job.file, job.first, job.count, extra)?.block : simulate(job)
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
