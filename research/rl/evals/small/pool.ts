// Run many instrumented games on a few worker processes, keeping every
// finished game in an append-only store under ignored artifacts/. A game is
// keyed by its job and a fingerprint of every source file it depends on, so a
// rerun resumes and a code change starts a fresh store.
// Research only.
import { spawn, type ChildProcess } from 'node:child_process'
import { createHash } from 'node:crypto'
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { GameJob, GameResult } from './game.ts'

export const root = resolve(import.meta.dirname, '../../../..')

function walk(dir: string, out: string[] = []) {
  for (const name of readdirSync(dir).sort()) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) walk(path, out)
    else if (name.endsWith('.ts') && !name.endsWith('.test.ts')) out.push(path)
  }
  return out
}

let shared: string | undefined
export function fingerprint() {
  if (shared) return shared
  const hash = createHash('sha256')
  for (const dir of ['src', 'research/rl/core', 'research/small-match/evaluation', 'research/rl/experiments/07-finishing-vs-keeper',
    'research/rl/experiments/02-pass-choice-value', 'research/rl/experiments/03-release-timing-ppo',
    'research/rl/experiments/04-press-or-cover', 'research/rl/experiments/05-offball-mappo',
    'research/rl/experiments/06-learned-gaze', 'research/rl/experiments/08-selfplay-league'])
    for (const file of walk(resolve(root, dir))) hash.update(file.slice(root.length)).update(readFileSync(file))
  hash.update(readFileSync(resolve(import.meta.dirname, 'game.ts')))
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
        const child = spawn('nice', ['-n', '10', process.execPath, '--no-warnings', serve], { cwd: root, stdio: ['pipe', 'pipe', 'inherit'] })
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
