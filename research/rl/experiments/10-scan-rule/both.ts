// Two whole-match arms on the same openings, from both sides. Arm A plays
// `--a` against each of `--a-opponents`, arm B plays `--b` against the
// matching `--b-opponents`. Use it when both teams change at once, which
// `paired` cannot express. Jobs have the shape `paired` uses, so games that
// command already played are read from its cache.
//
//   node research/rl/experiments/10-scan-rule/both.ts --a specs/around.json --a-opponents specs/intensity-around.json,specs/low-block-around.json \
//     --b specs/looks.json --b-opponents specs/intensity.json,specs/low-block.json --first 670010000 --count 16 --seconds 900 --out results/both.json
import { parseArgs } from 'node:util'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import type { Job, JobResult } from '../../core/jobs.ts'
import { Pool, defaultWorkers } from '../../core/pool.ts'
import { readSpec, type TeamSpec } from '../../core/spec.ts'
import { summarize } from '../../core/stats.ts'

const { values: v } = parseArgs({ options: {
  a: { type: 'string' }, 'a-opponents': { type: 'string' }, b: { type: 'string' }, 'b-opponents': { type: 'string' },
  first: { type: 'string' }, count: { type: 'string' }, seconds: { type: 'string' }, out: { type: 'string' },
} })
const here = dirname(new URL(import.meta.url).pathname)
const spec = (path: string) => readSpec(path, here)
const a = spec(v.a!), b = spec(v.b!)
const aOpp = v['a-opponents']!.split(',').map(spec), bOpp = v['b-opponents']!.split(',').map(spec)
if (aOpp.length !== bOpp.length) throw new RangeError('Give one B opponent for each A opponent')
const seeds = Array.from({ length: Number(v.count) }, (_, i) => Number(v.first) + i)
const seconds = Number(v.seconds)

const jobs: Job[] = [], index: { arm: 0 | 1, panel: number, seed: number, side: 0 | 1 }[] = []
const add = (arm: 0 | 1, panel: number, us: TeamSpec, them: TeamSpec, seed: number, side: 0 | 1) => {
  jobs.push({ env: '11v11', seed, seconds, halfSeconds: undefined, home: side ? them : us, away: side ? us : them })
  index.push({ arm, panel, seed, side })
}
aOpp.forEach((_, panel) => {
  for (const seed of seeds) for (const side of [0, 1] as const) {
    add(0, panel, a, aOpp[panel], seed, side)
    add(1, panel, b, bOpp[panel], seed, side)
  }
})

const pool = new Pool(defaultWorkers())
let results: JobResult[]
let done = 0
try {
  results = await pool.run(jobs, { cache: true, progress: (n, total) => { if (n - done >= 8 || n === total) { done = n; console.error(`both ${n}/${total}`) } } })
} finally { pool.close() }

// Measures for the named team (`us`) and for the match as a whole.
const measures = ['gd', 'goals', 'conceded', 'shots', 'shotsAgainst', 'direct', 'passes', 'possession',
  'matchGoals', 'matchShots', 'matchDirect', 'matchPasses', 'matchBursts', 'bursts'] as const
type Row = Record<typeof measures[number], number>
function row(r: JobResult, side: 0 | 1): Row {
  const m = r.metrics[side], t = r.metrics[1 - side]
  return { gd: r.score[side] - r.score[1 - side], goals: m.goals, conceded: t.goals, shots: m.shots, shotsAgainst: t.shots,
    direct: m.direct, passes: m.passes, possession: m.possession,
    matchGoals: m.goals + t.goals, matchShots: m.shots + t.shots, matchDirect: m.direct + t.direct, matchPasses: m.passes + t.passes,
    matchBursts: r.flags[0].contactBursts + r.flags[1].contactBursts, bursts: r.flags[side].contactBursts }
}
const zero = () => Object.fromEntries(measures.map(k => [k, 0])) as Row
const perSeed = new Map<number, Row>(), totals = [zero(), zero()]
const key = (x: typeof index[number]) => `${x.panel}:${x.seed}:${x.side}`
const base = new Map(index.map((x, i) => [x, i] as const).filter(([x]) => x.arm === 1).map(([x, i]) => [key(x), row(results[i], x.side)]))
const share = 1 / (2 * aOpp.length)
index.forEach((x, i) => {
  const r = row(results[i], x.side)
  for (const k of measures) totals[x.arm][k] += r[k] / (aOpp.length * seeds.length * 2)
  if (x.arm) return
  const d = perSeed.get(x.seed) ?? zero(), other = base.get(key(x))!
  for (const k of measures) d[k] += (r[k] - other[k]) * share
  perSeed.set(x.seed, d)
})
const out = {
  a: a.label, aOpponents: aOpp.map(o => o.label), b: b.label, bOpponents: bOpp.map(o => o.label), seconds,
  seeds: { first: seeds[0], last: seeds.at(-1), count: seeds.length }, games: jobs.length,
  cpuSeconds: results!.reduce((s, r) => s + r.ms, 0) / 1000,
  perGame: { a: totals[0], b: totals[1] },
  diff: Object.fromEntries(measures.map(k => [k, summarize([...perSeed.values()].map(d => d[k]))])),
}
const text = JSON.stringify(out, null, 1) + '\n'
if (v.out) {
  const path = resolve(here, v.out)
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, text)
  console.error('wrote ' + path)
} else console.log(text)
