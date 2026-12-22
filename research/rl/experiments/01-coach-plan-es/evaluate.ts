// Paired evaluation with the registered measure of this experiment.
//
// The shared `paired` command reports shots and shots conceded separately.
// The registered metric here is their difference per fifteen-minute opening,
// so this script runs the shared `paired` first and then reads the same
// cached matches again to add, per opening and clustered by seed:
//   shotDiff = shots for - shots against,
//   fitness  = shotDiff + 2 x goal difference (the training fitness),
//   coach adjustments, and the list of gained and lost openings.
//
//   node research/rl/experiments/01-coach-plan-es/evaluate.ts --candidate specs/final.json \
//     --baseline specs/baseline.json --opponents specs/intensity.json,specs/low-block.json \
//     --split validation --count 24 [--offset 0] [--seconds 900] [--head-to-head] --out results/validation.json
import { parseArgs } from 'node:util'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import type { Job, JobResult } from '../../core/jobs.ts'
import { paired } from '../../core/paired.ts'
import { Pool } from '../../core/pool.ts'
import { seeds as owned, type Split } from '../../core/seeds.ts'
import { readSpec, type TeamSpec } from '../../core/spec.ts'
import { summarize, verdict } from '../../core/stats.ts'

const { values: v } = parseArgs({ options: {
  candidate: { type: 'string' }, baseline: { type: 'string' }, opponents: { type: 'string' }, split: { type: 'string' },
  count: { type: 'string' }, offset: { type: 'string', default: '0' }, seconds: { type: 'string', default: '900' },
  'head-to-head': { type: 'boolean' }, out: { type: 'string' },
} })
const candidate = readSpec(v.candidate!), baseline = readSpec(v.baseline!)
const opponents = v.opponents!.split(',').map(path => readSpec(path))
const seeds = owned('01-coach-plan-es', v.split as Split, Number(v.count), Number(v.offset))
const seconds = Number(v.seconds), env = '11v11' as const
let last = 0
const progress = (done: number, total: number) => {
  if (done === total || Date.now() - last > 15000) { last = Date.now(); console.error(`paired ${done}/${total}`) }
}

const standard = await paired({ env, candidate, baseline, opponents, seeds, seconds, headToHead: v['head-to-head'], progress })

// The same jobs again, now answered from the cache, to keep per-opening rows.
const jobs: Job[] = [], index: { panel: number, arm: 0 | 1, seed: number, side: 0 | 1 }[] = []
const add = (panel: number, arm: 0 | 1, us: TeamSpec, them: TeamSpec, seed: number, side: 0 | 1) => {
  jobs.push({ env, seed, seconds, halfSeconds: undefined, home: side ? them : us, away: side ? us : them })
  index.push({ panel, arm, seed, side })
}
opponents.forEach((opponent, panel) => {
  for (const seed of seeds) for (const side of [0, 1] as const) {
    add(panel, 0, candidate, opponent, seed, side)
    add(panel, 1, baseline, opponent, seed, side)
  }
})
const pool = new Pool()
let results: JobResult[]
try { results = await pool.run(jobs, { cache: true }) } finally { pool.close() }

const extra = ['shotDiff', 'fitness', 'coach'] as const
type Extra = Record<typeof extra[number], number>
const view = (r: JobResult, side: 0 | 1): Extra => {
  const shotDiff = r.metrics[side].shots - r.metrics[1 - side].shots
  return { shotDiff, fitness: shotDiff + 2 * (r.score[side] - r.score[1 - side]), coach: r.coach?.[side] ?? 0 }
}
const blank = (): Extra => ({ shotDiff: 0, fitness: 0, coach: 0 })
// Per panel and seed: mean over the two ends of candidate minus baseline.
const diffs = opponents.map(() => new Map<number, Extra>())
const arms = opponents.map(() => [blank(), blank()])
const games = opponents.map(() => [] as { seed: number, side: number, arm: string, score: number[], shots: number[], coach: number[] }[])
index.forEach((x, i) => {
  const mine = view(results[i], x.side), d = diffs[x.panel].get(x.seed) ?? blank()
  for (const k of extra) {
    d[k] += (x.arm ? -1 : 1) * mine[k] / 2
    arms[x.panel][x.arm][k] += mine[k]
  }
  diffs[x.panel].set(x.seed, d)
  const r = results[i]
  games[x.panel].push({ seed: x.seed, side: x.side, arm: x.arm ? 'baseline' : 'candidate', score: [r.score[x.side], r.score[1 - x.side]],
    shots: [r.metrics[x.side].shots, r.metrics[1 - x.side].shots], coach: r.coach ?? [0, 0] })
})
const perGame = seeds.length * 2
const panels = opponents.map((opponent, p) => ({
  opponent: opponent.label,
  candidate: Object.fromEntries(extra.map(k => [k, arms[p][0][k] / perGame])),
  baseline: Object.fromEntries(extra.map(k => [k, arms[p][1][k] / perGame])),
  diff: Object.fromEntries(extra.map(k => [k, summarize([...diffs[p].values()].map(d => d[k]))])),
  gainedSeeds: [...diffs[p]].filter(([, d]) => d.shotDiff > 0).map(([seed, d]) => ({ seed, shotDiff: d.shotDiff })),
  lostSeeds: [...diffs[p]].filter(([, d]) => d.shotDiff < 0).map(([seed, d]) => ({ seed, shotDiff: d.shotDiff })),
  games: games[p],
}))
const pooledDiffs = seeds.map(seed => {
  const d = blank()
  for (const map of diffs) for (const k of extra) d[k] += map.get(seed)![k] / diffs.length
  return d
})
const pooled = Object.fromEntries(extra.map(k => [k, summarize(pooledDiffs.map(d => d[k]))]))
const out = { ...standard, registered: { measure: 'shotDiff', unit: 'shots per fifteen-minute opening', verdict: verdict(pooled.shotDiff as ReturnType<typeof summarize>),
  pooled, panels } }
const text = JSON.stringify(out, null, 1) + '\n'
if (v.out) { mkdirSync(dirname(resolve(v.out)), { recursive: true }); writeFileSync(v.out, text); console.error('wrote ' + v.out) }
const s = pooled.shotDiff as ReturnType<typeof summarize>
console.log(`shotDiff pooled ${s.mean.toFixed(3)} ci95 [${s.ci95.map(x => x.toFixed(3))}] boot [${s.boot95.map(x => x.toFixed(3))}] gained/equal/lost ${s.gained}/${s.equal}/${s.lost} verdict ${out.registered.verdict}`)
for (const p of panels) {
  const d = p.diff.shotDiff as ReturnType<typeof summarize>
  console.log(`  vs ${p.opponent}: candidate ${p.candidate.shotDiff.toFixed(2)} baseline ${p.baseline.shotDiff.toFixed(2)} diff ${d.mean.toFixed(3)} [${d.ci95.map(x => x.toFixed(3))}] ${d.gained}/${d.equal}/${d.lost}`)
}
for (const p of standard.panels) console.log(`  vs ${p.opponent}: shots ${p.candidate.shots} vs ${p.baseline.shots}, conceded shots ${p.candidate.shotsAgainst} vs ${p.baseline.shotsAgainst}, goals ${p.candidate.goals}-${p.candidate.conceded} vs ${p.baseline.goals}-${p.baseline.conceded}`)
