// Run many jobs across child processes. Results come back in request order
// whatever the completion order. Children run under `nice` so the machine
// stays usable. With `cache`, finished jobs are stored under the ignored
// artifacts/rl/cache and an interrupted batch resumes where it stopped.
import { spawn, type ChildProcess } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { claim } from '../../../tools/cache-claim.ts'
import { localImporters } from '../../../tools/local-imports.ts'
import type { Job, JobResult } from './jobs.ts'
import { root } from './spec.ts'

export const defaultWorkers = () => {
  const n = Number(process.env.RL_WORKERS ?? 2)
  if (!Number.isSafeInteger(n) || n < 1 || n > 16) throw new RangeError('RL_WORKERS must be 1..16')
  return n
}

const serve = fileURLToPath(new URL('./serve.ts', import.meta.url))

export function fingerprint(entry = serve) {
  const hash = createHash('sha256').update(process.version)
  localImporters([resolve(root, entry)], (file, source) => {
    hash.update(relative(root, file)).update('\0').update(source).update('\0')
  })
  return hash.digest('hex')
}

function cachePath(key: string, verified: boolean) {
  const shared = process.env.FM_RL_CACHE_DIR
  if (shared && !isAbsolute(shared)) throw new Error('FM_RL_CACHE_DIR must be an absolute path')
  const dir = shared ? join(shared, process.platform + '-' + process.arch) : resolve(root, 'artifacts/rl/cache')
  return join(dir, verified ? 'verified' : '', key.slice(0, 2), key + '.json')
}

// Bind the complete record to its job key, including across trusted worktrees.
function checksum(path: string, result: JobResult) {
  return createHash('sha256').update(basename(path)).update(JSON.stringify(result)).digest('hex')
}

type Options = { workers?: number, cache?: boolean | 'verified', progress?: (done: number, total: number) => void }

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

  // Workers keep their imported modules for the lifetime of this pool.
  #sources = new Map<string, string>()

  sourcesCurrent() {
    for (const [file, digest] of this.#sources) {
      if (fingerprint(file) !== digest) return false
    }
    return true
  }

  #key(job: Job) {
    const hash = createHash('sha256').update(JSON.stringify(job))
    const modules = [job.home, job.away].flatMap(t => (t.modules ?? []).map(m => m.module))
    for (const file of [serve, job.reward, ...modules]) {
      if (!file) continue
      if (!this.#sources.has(file)) this.#sources.set(file, fingerprint(file))
      hash.update(this.#sources.get(file)!)
    }
    return hash.digest('hex')
  }

  #startWorker() {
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
      this.#children = this.#children.filter(c => c !== child)
      this.#idle = this.#idle.filter(c => c !== child)
      waiting?.reject(new Error('A simulation worker exited with code ' + code))
      this.#next()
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
    const verified = cache === 'verified'
    const cached = (path: string): JobResult | undefined => {
      try {
        const entry = JSON.parse(readFileSync(path, 'utf8'))
        if (verified && entry.checksum !== checksum(path, entry.result)) return
        const hit = verified ? entry.result : entry
        if (hit) return { ...hit, ms: 0 }
      } catch { /* Missing or incomplete cache entry. */ }
    }
    const load = async (job: Job, path: string) => {
      const result = await this.one(job)
      mkdirSync(dirname(path), { recursive: true })
      const partial = path + '.' + randomUUID() + '.tmp'
      writeFileSync(partial, JSON.stringify(verified ? { checksum: checksum(path, result), result } : result))
      renameSync(partial, path)
      return result
    }
    const shared = cache && !!process.env.FM_RL_CACHE_DIR && process.platform !== 'win32'
    const share = async (job: Job, path: string) => {
      let pause = 10
      while (!this.#closed) {
        const release = claim(path)
        if (release) {
          try {
            // A previous owner can finish between the read and the claim.
            return cached(path) ?? await load(job, path)
          } finally { release() }
        }
        await delay(pause)
        const hit = cached(path)
        if (hit) return hit
        pause = Math.min(250, pause * 2)
      }
      throw new Error('Simulation pool is closed')
    }
    const resolveJob = (job: Job) => {
      if (!cache || job.frames) return this.one(job)
      const path = cachePath(this.#key(job), verified)
      const running = pending.get(path)
      // Only the request that ran the simulation pays its CPU cost.
      if (running) return running.then(result => structuredClone({ ...result, ms: 0 }))
      const hit = cached(path)
      const work = hit ? Promise.resolve(hit) : shared ? share(job, path) : load(job, path)
      pending.set(path, work)
      return work
    }
    let done = 0
    const run = async (job: Job) => {
      const result = await resolveJob(job)
      progress?.(++done, jobs.length)
      return result
    }
    if (!shared) return Promise.all(jobs.map(run))

    // Claim only jobs we have capacity to run, never a whole ladder in advance.
    const results: JobResult[] = []
    let next = 0
    const worker = async () => {
      while (next < jobs.length) {
        const i = next++
        results[i] = await run(jobs[i])
      }
    }
    try {
      await Promise.all(Array.from({ length: Math.min(this.workers, jobs.length) }, worker))
      return results
    } finally { next = jobs.length }
  }

  close() {
    this.#closed = true
    const error = new Error('Simulation pool is closed')
    for (const item of this.#waiting.values()) item.reject(error)
    this.#waiting.clear()
    for (const item of this.#queue.slice(this.#head)) item.reject(error)
    this.#queue = []
    this.#head = 0
    for (const child of this.#children) { child.stdin!.end(); child.kill() }
  }
}

export async function runJobs(jobs: readonly Job[], options: Options = {}) {
  const pool = new Pool(options.workers)
  try { return await pool.run(jobs, options) }
  finally { pool.close() }
}
