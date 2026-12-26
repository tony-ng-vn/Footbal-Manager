// Run many jobs across child processes. Results come back in request order
// whatever the completion order. Children run under `nice` so the machine
// stays usable. With `cache`, finished jobs are stored under the ignored
// artifacts/rl/cache and an interrupted batch resumes where it stopped.
import { spawn, type ChildProcess } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Job, JobResult } from './jobs.ts'
import { root } from './spec.ts'

export const defaultWorkers = () => {
  const n = Number(process.env.RL_WORKERS ?? 2)
  if (!Number.isSafeInteger(n) || n < 1 || n > 16) throw new RangeError('RL_WORKERS must be 1..16')
  return n
}

function walk(dir: string, out: string[] = []) {
  const entries = readdirSync(dir, { withFileTypes: true })
  for (const entry of entries.sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)) {
    const { name } = entry
    const path = join(dir, name)
    if (entry.isDirectory() || (entry.isSymbolicLink() && statSync(path).isDirectory())) walk(path, out)
    else if (name.endsWith('.ts') && !name.endsWith('.test.ts')) out.push(path)
  }
  return out
}

let shared: string | undefined
// Every source file a match depends on. A change to the simulator or to
// this core invalidates all cached results.
export function fingerprint() {
  if (shared) return shared
  const hash = createHash('sha256')
  for (const dir of ['src', 'research/rl/core', 'research/small-match/evaluation'])
    for (const file of walk(resolve(root, dir))) hash.update(file.slice(root.length)).update(readFileSync(file))
  hash.update(process.version)
  return shared = hash.digest('hex')
}

const folders = new Map<string, string>()
// A module may import helpers beside it, so hash every .ts file in its folder.
function folder(file: string) {
  const dir = dirname(resolve(root, file))
  let digest = folders.get(dir)
  if (!digest) {
    const hash = createHash('sha256')
    for (const path of walk(dir)) hash.update(path.slice(root.length)).update(readFileSync(path))
    folders.set(dir, digest = hash.digest('hex'))
  }
  return digest
}

function key(job: Job) {
  const hash = createHash('sha256').update(fingerprint()).update(JSON.stringify(job))
  const files = [job.reward, ...[job.home, job.away].flatMap(t => (t.modules ?? []).map(m => m.module))]
  for (const file of files) if (file) hash.update(file).update(folder(file))
  return hash.digest('hex')
}

const cacheDir = resolve(root, 'artifacts/rl/cache')
const cachePath = (k: string) => join(cacheDir, k.slice(0, 2), k + '.json')

type Options = { workers?: number, cache?: boolean, progress?: (done: number, total: number) => void }

export class Pool {
  #children: ChildProcess[] = []
  #idle: ChildProcess[] = []
  #waiting = new Map<ChildProcess, { resolve: (r: JobResult) => void, reject: (e: Error) => void }>()
  #queue: { job: Job, resolve: (r: JobResult) => void, reject: (e: Error) => void }[] = []
  #head = 0
  #closed = false
  readonly workers: number

  constructor(workers = defaultWorkers()) {
    if (!Number.isSafeInteger(workers) || workers < 1) throw new RangeError('Expected a positive worker count')
    this.workers = process.env.FM_COMPUTE_SLOT ? 1 : workers
  }

  #startWorker() {
    const serve = fileURLToPath(new URL('./serve.ts', import.meta.url))
    const child = spawn('nice', ['-n', '10', process.execPath, '--no-warnings', serve],
      { cwd: root, stdio: ['pipe', 'pipe', 'inherit'] })
    createInterface({ input: child.stdout! }).on('line', line => {
      const waiting = this.#waiting.get(child)
      if (!waiting) return
      this.#waiting.delete(child)
      this.#idle.push(child)
      try {
        const reply = JSON.parse(line)
        if (reply.error) waiting.reject(new Error(reply.error))
        else waiting.resolve(reply.result)
      } catch (error) { waiting.reject(error as Error) }
      this.#next()
    })
    child.on('exit', code => {
      const waiting = this.#waiting.get(child)
      this.#waiting.delete(child)
      if (!this.#closed) waiting?.reject(new Error('A simulation worker exited with code ' + code))
    })
    this.#children.push(child)
    this.#idle.push(child)
  }

  #next() {
    while (this.#queue.length && !this.#closed) {
      if (!this.#idle.length) {
        if (this.#children.length >= this.workers) return
        this.#startWorker()
      }
      const child = this.#idle.pop()!, item = this.#queue[this.#head++]
      // Compact geometrically rather than moving every queued item on dispatch.
      if (this.#head * 2 >= this.#queue.length) {
        if (this.#head === this.#queue.length) this.#queue.length = 0
        else this.#queue = this.#queue.slice(this.#head)
        this.#head = 0
      }
      this.#waiting.set(child, item)
      child.stdin!.write(JSON.stringify({ id: 0, job: item.job }) + '\n')
    }
  }

  one(job: Job) {
    if (this.#closed) return Promise.reject(new Error('Simulation pool is closed'))
    return new Promise<JobResult>((resolve, reject) => {
      this.#queue.push({ job, resolve, reject })
      this.#next()
    })
  }

  async run(jobs: readonly Job[], { cache = false, progress }: Omit<Options, 'workers'> = {}): Promise<JobResult[]> {
    // Lookups for a batch happen before its first match can finish. Share a
    // lookup by the exact disk key, but give callers independent results.
    const pending = new Map<string, Promise<JobResult>>()
    const load = async (job: Job, path: string) => {
      const result = await this.one(job)
      mkdirSync(dirname(path), { recursive: true })
      const partial = path + '.' + process.pid + '.tmp'
      writeFileSync(partial, JSON.stringify(result))
      renameSync(partial, path)
      return result
    }
    const resolveJob = (job: Job) => {
      if (!cache || job.frames) return this.one(job)
      const path = cachePath(key(job))
      const running = pending.get(path)
      // Only the request that ran the simulation pays its CPU cost.
      if (running) return running.then(result => structuredClone({ ...result, ms: 0 }))
      try {
        const hit = JSON.parse(readFileSync(path, 'utf8')) as JobResult
        if (hit) {
          const result = { ...hit, ms: 0 }
          pending.set(path, Promise.resolve(result))
          return result
        }
      } catch { /* Missing or incomplete cache entry. */ }
      const work = load(job, path)
      pending.set(path, work)
      return work
    }
    let done = 0
    return Promise.all(jobs.map(async job => {
      const result = await resolveJob(job)
      progress?.(++done, jobs.length)
      return result
    }))
  }

  close() {
    this.#closed = true
    for (const child of this.#children) { child.stdin!.end(); child.kill() }
  }
}

export async function runJobs(jobs: readonly Job[], options: Options = {}) {
  const pool = new Pool(options.workers)
  try { return await pool.run(jobs, options) }
  finally { pool.close() }
}
