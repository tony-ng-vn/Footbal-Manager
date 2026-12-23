// Same seed, same game, whatever runs it. Each experiment's frozen spec plays
// the same audit openings from both ends five ways: the pool with 1 worker,
// the pool with 2 workers, the pool with 1 worker again, `arena.ts` in this
// process and `cli.ts play` in a fresh process. The drills (07, 09) play
// through `drill.ts` in this process and through its JSON-lines server.
// Every way must give the same hash of score, metrics, flags and labels.
// Research only. Run from the repository root:
//   node research/rl/evals/audit/determinism.ts [--n3 4] [--n11 1] [--seconds11 120] [--drill 20] [--out file]
import { execFileSync, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { createInterface } from 'node:readline'
import { parseArgs } from 'node:util'
import { play } from '../../core/arena.ts'
import type { Job, JobResult } from '../../core/jobs.ts'
import { runJobs } from '../../core/pool.ts'
import { readSpec, type Env, type TeamSpec } from '../../core/spec.ts'
import { episode, type Arm } from '../../experiments/07-finishing-vs-keeper/drill.ts'

const { values: v } = parseArgs({ options: {
  n3: { type: 'string', default: '4' }, n11: { type: 'string', default: '1' }, seconds11: { type: 'string', default: '120' },
  drill: { type: 'string', default: '20' }, out: { type: 'string' },
} })
// Audit seed sub-block: determinism checks use these offsets.
const SEED = 1_140_200_000, SEED_DRILL = 1_140_210_000
const X = 'research/rl/experiments/'

export const canonical = (r: Pick<JobResult, 'score' | 'metrics' | 'flags' | 'labels' | 'seconds' | 'seed'> & { coach?: unknown }) =>
  JSON.stringify({ seed: r.seed, seconds: r.seconds, labels: r.labels, score: r.score, metrics: r.metrics, flags: r.flags, coach: r.coach })
const hash = (rows: string[]) => createHash('sha256').update(rows.join('\n')).digest('hex').slice(0, 16)

const low: TeamSpec = { label: 'low-block', plan: 'lowBlock' }, compact: TeamSpec = { label: 'compact', profile: { range: 5.5, depth: .64 } }
const cases: { id: string, env: Env, spec: string, opponent: TeamSpec }[] = [
  { id: '01', env: '11v11', spec: X + '01-coach-plan-es/specs/final.json', opponent: low },
  { id: '02', env: '3v3', spec: X + '02-pass-choice-value/specs/final.json', opponent: compact },
  { id: '03', env: '3v3', spec: X + '03-release-timing-ppo/specs/final.json', opponent: compact },
  { id: '04', env: '3v3', spec: X + '04-press-or-cover/specs/final.json', opponent: compact },
  { id: '05', env: '3v3', spec: X + '05-offball-mappo/specs/final.json', opponent: compact },
  { id: '06', env: '3v3', spec: X + '06-learned-gaze/specs/final.json', opponent: compact },
  { id: '06-11v11', env: '11v11', spec: X + '06-learned-gaze/specs/final11.json', opponent: low },
  { id: '08', env: '3v3', spec: X + '08-selfplay-league/specs/final.json', opponent: compact },
  { id: '09-11v11', env: '11v11', spec: X + '09-shot-placement/specs/placed-11v11.json', opponent: low },
  { id: '10', env: '11v11', spec: X + '10-scan-rule/specs/around.json', opponent: low },
]

function cli(env: Env, home: TeamSpec, away: TeamSpec, seed: number, seconds: number, dir: string) {
  const write = (name: string, s: TeamSpec) => { const f = join(dir, name); writeFileSync(f, JSON.stringify(s)); return f }
  const text = execFileSync(process.execPath, ['--no-warnings', 'research/rl/core/cli.ts', 'play', '--env', env, '--home', write('home.json', home),
    '--away', write('away.json', away), '--seed', String(seed), '--seconds', String(seconds)], { encoding: 'utf8', maxBuffer: 1 << 28 })
  return JSON.parse(text) as JobResult
}

// The drill's own server, as lab.py drives it: one process, JSON lines.
async function drillServer(seeds: number[], arm: Arm, options: object) {
  const child = spawn(process.execPath, ['--no-warnings', X + '07-finishing-vs-keeper/drill.ts'], { stdio: ['pipe', 'pipe', 'inherit'] })
  const lines = createInterface({ input: child.stdout! })[Symbol.asyncIterator]()
  child.stdin!.write(JSON.stringify({ id: 1, op: 'run', seeds, arm, options }) + '\n')
  const reply = JSON.parse((await lines.next()).value ?? "{\"error\":\"drill server closed\"}")
  child.stdin!.end(); child.kill()
  if (reply.error) throw new Error(reply.error)
  return reply.result as ReturnType<typeof episode>[]
}
const drillRow = (r: ReturnType<typeof episode>) => JSON.stringify({ ...r, replay: undefined, steps: undefined })

async function main() {
  const n3 = Number(v.n3), n11 = Number(v.n11), s11 = Number(v.seconds11), nd = Number(v.drill)
  const dir = mkdtempSync(join(tmpdir(), 'rl-audit-'))
  const rows = []
  for (const c of cases) {
    const spec = readSpec(c.spec), n = c.env === '3v3' ? n3 : n11, seconds = c.env === '3v3' ? 60 : s11
    const jobs: Job[] = []
    for (let i = 0; i < n; i++) for (const side of [0, 1]) {
      const seed = SEED + i
      jobs.push({ env: c.env, seed, seconds, home: side ? c.opponent : spec, away: side ? spec : c.opponent })
    }
    const one = (await runJobs(jobs, { workers: 1, cache: false })).map(canonical)
    const two = (await runJobs(jobs, { workers: 2, cache: false })).map(canonical)
    const again = (await runJobs(jobs, { workers: 1, cache: false })).map(canonical)
    const arena: string[] = [], viaCli: string[] = []
    for (const j of jobs) {
      arena.push(canonical(await play(j.env, j.home, j.away, j.seed, { seconds: j.seconds })))
      viaCli.push(canonical(cli(j.env, j.home, j.away, j.seed, j.seconds!, dir)))
    }
    const hashes = { pool1: hash(one), pool2: hash(two), pool1again: hash(again), arena: hash(arena), cli: hash(viaCli) }
    const agree = jobs.map((_, i) => one[i] === two[i] && one[i] === again[i] && one[i] === arena[i] && one[i] === viaCli[i]).filter(Boolean).length
    console.error(`${c.id}: ${agree}/${jobs.length} games agree across all five ways ${JSON.stringify(hashes)}`)
    rows.push({ id: c.id, env: c.env, spec: c.spec, opponent: c.opponent.label, games: jobs.length, seconds, seeds: [SEED, SEED + n - 1],
      hashes, gamesIdentical: agree, identical: new Set(Object.values(hashes)).size === 1 })
  }
  // 07 and 09: the drill in this process twice, and through its server.
  const legal = JSON.parse(readFileSync(X + '07-finishing-vs-keeper/weights/final-legal.json', 'utf8'))
  const drills: [string, Arm, object][] = [
    ['07 hand-written forward', { kind: 'ordinary' }, { limit: true }],
    ['07 learned forward', { kind: 'learned', policy: { net: legal.net } }, { limit: true }],
    ['09 placed contact', { kind: 'ordinary' }, { limit: true, brain: { placeContact: true } }],
  ]
  const seeds = Array.from({ length: nd }, (_, i) => SEED_DRILL + i)
  for (const [id, arm, options] of drills) {
    const a = seeds.map(s => drillRow(episode(s, arm, options as never)))
    const b = seeds.map(s => drillRow(episode(s, arm, options as never)))
    const c = (await drillServer(seeds, arm, options)).map(drillRow)
    const hashes = { inProcess: hash(a), inProcessAgain: hash(b), server: hash(c) }
    const agree = seeds.filter((_, i) => a[i] === b[i] && a[i] === c[i]).length
    console.error(`${id}: ${agree}/${nd} chances agree ${JSON.stringify(hashes)}`)
    rows.push({ id, env: 'drill', games: nd, seeds: [seeds[0], seeds.at(-1)], hashes, gamesIdentical: agree,
      identical: new Set(Object.values(hashes)).size === 1 })
  }
  const out = { node: process.version, rows, allIdentical: rows.every(r => r.identical) }
  const text = JSON.stringify(out, null, 1)
  if (v.out) { mkdirSync(dirname(v.out), { recursive: true }); writeFileSync(v.out, text + '\n'); console.error('wrote ' + v.out) }
  else console.log(text)
}

if (process.argv[1]?.endsWith('determinism.ts')) await main()
