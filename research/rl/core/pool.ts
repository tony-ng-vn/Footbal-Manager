// Run many jobs across child processes. Results come back in request order
// whatever the completion order. Children run under `nice` so the machine
// stays usable. With `cache`, finished jobs are stored under the ignored
// artifacts/rl/cache and an interrupted batch resumes where it stopped.
import { spawn, type ChildProcess } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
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
  for (const name of readdirSync(dir).sort()) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) walk(path, out)
    else if (name.endsWith('.ts') && !name.endsWith('.test.ts')) out.push(path)
  }
  return out
}

const sources = ['src', 'research/rl/core', 'research/small-match/evaluation']
let shared: string | undefined
// Every source file a match depends on. A change to the simulator or to
// this core invalidates all cached results.
export function fingerprint() {
  if (shared) return shared
  const hash = createHash('sha256')
  for (const dir of sources)
    for (const file of walk(resolve(root, dir))) hash.update(file.slice(root.length)).update(readFileSync(file))
  hash.update(process.version)
  return shared = hash.digest('hex')
}

const fingerprinted = sources.map(dir => resolve(root, dir) + '/')
// Files a module reaches through relative imports, side-effect imports and
// `new URL('./file', import.meta.url)`, followed through helpers in other
// folders. Data files count too. Shared sources are already in the fingerprint.
export function dependencies(file: string, seen = new Set<string>()): string[] {
  const path = resolve(root, file)
  if (seen.has(path) || fingerprinted.some(dir => path.startsWith(dir)) || !existsSync(path) || statSync(path).isDirectory()) return [...seen].sort()
  seen.add(path)
  if (/\.m?[jt]s$/.test(path))
    for (const m of readFileSync(path, 'utf8').matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*|\bnew URL\s*\(\s*)['"](\.{1,2}\/[^'"]+)['"]/g))
      dependencies(resolve(dirname(path), m[1]), seen)
  return [...seen].sort()
}

const folders = new Map<string, string>()
// A module may import helpers beside it, so hash every .ts file in its
// folder, and every file it reaches from there, wherever it lives.
function folder(file: string) {
  let digest = folders.get(file)
  if (!digest) {
    const hash = createHash('sha256'), done = new Set<string>()
    for (const path of [...walk(dirname(resolve(root, file))), ...dependencies(file)]) {
      if (done.has(path)) continue
      done.add(path)
      hash.update(path.slice(root.length)).update(readFileSync(path))
    }
    folders.set(file, digest = hash.digest('hex'))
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
  #closed = false
  readonly workers: number

  constructor(workers = defaultWorkers()) {
    this.workers = workers
    const serve = fileURLToPath(new URL('./serve.ts', import.meta.url))
    for (let i = 0; i < workers; i++) {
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
  }

  #next() {
    while (this.#idle.length && this.#queue.length) {
      const child = this.#idle.pop()!, item = this.#queue.shift()!
      this.#waiting.set(child, item)
      child.stdin!.write(JSON.stringify({ id: 0, job: item.job }) + '\n')
    }
  }

  one(job: Job) {
    return new Promise<JobResult>((resolve, reject) => {
      this.#queue.push({ job, resolve, reject })
      this.#next()
    })
  }

  async run(jobs: readonly Job[], { cache = false, progress }: Omit<Options, 'workers'> = {}): Promise<JobResult[]> {
    let done = 0
    return Promise.all(jobs.map(async job => {
      // Frames are large and cheap to regenerate from the seed. Do not cache them.
      const path = cache && !job.frames ? cachePath(key(job)) : undefined
      let result: JobResult | undefined
      if (path) try { result = JSON.parse(readFileSync(path, 'utf8')) } catch {}
      if (!result) {
        result = await this.one(job)
        if (path) {
          mkdirSync(join(path, '..'), { recursive: true })
          const partial = path + '.' + process.pid + '.tmp'
          writeFileSync(partial, JSON.stringify(result))
          renameSync(partial, path)
        }
      }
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
