// Run many instrumented games on a few worker processes, keeping every
// finished game in an append-only store under ignored artifacts/. A game is
// keyed by its job and a fingerprint of every source file it depends on, so a
// rerun resumes and a code change starts a fresh store.
// Research only.
import { spawn, type ChildProcess } from 'node:child_process'
import { createHash } from 'node:crypto'
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { GameJob, GameResult } from './game.ts'

export const root = resolve(import.meta.dirname, '../../../..')

// Every source file a game can execute: the static import graph from the
// runner and from each policy module, plus the data files they read. A change
// elsewhere in src/ (the viewer, src/learned/) leaves the store valid.
const modules = ['research/rl/evals/small/game.ts', 'research/rl/experiments/02-pass-choice-value/value.ts',
  'research/rl/experiments/03-release-timing-ppo/release.ts', 'research/rl/experiments/04-press-or-cover/choice.ts',
  'research/rl/experiments/05-offball-mappo/offball.ts', 'research/rl/experiments/06-learned-gaze/gaze.ts',
  'research/rl/experiments/08-selfplay-league/dna.ts']
const data = ['research/rl/experiments/08-selfplay-league/genes.json', 'research/rl/experiments/07-finishing-vs-keeper/weights/final-legal.json']
export function graph() {
  const seen = new Set<string>(), queue = modules.map(m => resolve(root, m))
  while (queue.length) {
    const file = queue.pop()!
    if (seen.has(file)) continue
    seen.add(file)
    const text = readFileSync(file, 'utf8')
    for (const m of text.matchAll(/(?:from\s+|import\s*\(\s*|import\s+)['"](\.{1,2}\/[^'"]+)['"]/g)) {
      const target = resolve(dirname(file), m[1])
      if (target.endsWith('.ts') && existsSync(target)) queue.push(target)
    }
  }
  return [...seen].sort()
}

let shared: string | undefined
export function fingerprint() {
  if (shared) return shared
  const hash = createHash('sha256')
  for (const file of [...graph(), ...data.map(d => resolve(root, d))]) hash.update(file.slice(root.length)).update(readFileSync(file))
  hash.update(process.version)
  return shared = hash.digest('hex').slice(0, 16)
}

export const jobKey = (job: GameJob) => createHash('sha256').update(JSON.stringify(job)).digest('hex').slice(0, 24)

const storeDir = resolve(root, 'artifacts/rl-evals/evals-small/store')
let memo: Map<string, GameResult> | undefined
function storePath() { return join(storeDir, fingerprint() + '.jsonl') }
function store() {
  if (memo) return memo
  memo = new Map()
  const path = storePath()
  if (existsSync(path)) for (const line of readFileSync(path, 'utf8').split('\n')) {
    if (!line) continue
    try { const { k, r } = JSON.parse(line); memo.set(k, r) } catch {}
  }
  return memo
}

export const workers = () => {
  const n = Number(process.env.RL_WORKERS ?? 2)
  if (!Number.isSafeInteger(n) || n < 1 || n > 2) throw new RangeError('evals-small runs at most 2 workers')
  return n
}

export async function runGames(jobs: readonly GameJob[], label = 'games', n = workers()): Promise<GameResult[]> {
  const known = store()
  const keys = jobs.map(jobKey)
  const todo = [...new Set(keys.map((k, i) => known.has(k) ? -1 : i).filter(i => i >= 0).map(i => keys[i]))]
  const byKey = new Map(keys.map((k, i) => [k, jobs[i]]))
  if (todo.length) {
    mkdirSync(storeDir, { recursive: true })
    const path = storePath()
    const serve = fileURLToPath(new URL('./worker.ts', import.meta.url))
    const children: ChildProcess[] = []
    let next = 0, done = 0, last = 0, failed: Error | undefined
    const started = Date.now()
    await new Promise<void>((resolveAll, reject) => {
      let alive = Math.min(n, todo.length)
      const feed = (child: ChildProcess) => {
        if (failed || next >= todo.length) { child.stdin!.end(); return }
        const k = todo[next++]
        child.stdin!.write(JSON.stringify({ k, job: byKey.get(k) }) + '\n')
      }
      for (let i = 0; i < alive; i++) {
        // EVALS_NICE (default 0) adds to the caller's niceness. At 10 on a machine loaded by renders the workers starve.
        const child = spawn('nice', ['-n', String(Number(process.env.EVALS_NICE ?? 0)), process.execPath, '--no-warnings', serve],
          { cwd: root, stdio: ['pipe', 'pipe', 'inherit'] })
        children.push(child)
        createInterface({ input: child.stdout! }).on('line', line => {
          const reply = JSON.parse(line)
          if (reply.error) { failed = new Error(reply.error); child.stdin!.end(); return }
          known.set(reply.k, reply.r)
          appendFileSync(path, JSON.stringify({ k: reply.k, r: reply.r }) + '\n')
          done++
          const now = Date.now()
          if (now - last > 10000 || done === todo.length) {
            last = now
            const rate = done / ((now - started) / 1000)
            console.error(`${label} ${done}/${todo.length} new (${rate.toFixed(1)}/s, ${((todo.length - done) / rate / 60).toFixed(1)} min left)`)
          }
          feed(child)
        })
        child.on('exit', () => { if (--alive === 0) failed ? reject(failed) : resolveAll() })
        feed(child)
      }
    })
  }
  return keys.map(k => {
    const r = known.get(k)
    if (!r) throw new Error('Missing game ' + k)
    return r
  })
}
