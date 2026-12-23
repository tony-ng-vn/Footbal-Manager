// Shared pieces of the small-format evals: job lists, paired summaries per
// opening (core/stats.ts) and ratio comparisons with a bootstrap over openings.
// Research only.
import { panel3 } from '../../core/plans.ts'
import { makeRng } from '../../core/rng.ts'
import { mean, sd, summarize, verdict, type Summary } from '../../core/stats.ts'
import type { GameJob, GameResult, SmallSpec, TeamRecord } from './game.ts'
import { runGames } from './pool.ts'

export const heldOut = panel3.heldOut as SmallSpec[]
export type Side = { mine: TeamRecord, theirs: TeamRecord, gd: number, seconds: number }
// Games of one arm: per opening, every game it played (all opponents, both sides).
export type Arm = Map<number, Side[]>

export const range = (first: number, count: number) => Array.from({ length: count }, (_, i) => first + i)

// One arm against a list of opponents, or against opponent i mod n for opening i, from both sides.
export function armJobs(spec: SmallSpec, seeds: number[], opponents: SmallSpec[], seconds = 60, rotate = false, legLimit = false) {
  const jobs: { job: GameJob, seed: number, side: 0 | 1 }[] = []
  seeds.forEach((seed, i) => {
    for (const opponent of rotate ? [opponents[i % opponents.length]] : opponents)
      for (const side of [0, 1] as const)
        jobs.push({ seed, side, job: { home: side ? opponent : spec, away: side ? spec : opponent, seed, seconds, ...(legLimit ? { legLimit } : {}) } })
  })
  return jobs
}

export async function playArm(spec: SmallSpec, seeds: number[], opponents: SmallSpec[], options: { seconds?: number, rotate?: boolean, legLimit?: boolean, label?: string } = {}): Promise<Arm> {
  const jobs = armJobs(spec, seeds, opponents, options.seconds, options.rotate, options.legLimit)
  const results = await runGames(jobs.map(j => j.job), options.label ?? spec.label)
  return toArm(jobs, results)
}

export function toArm(jobs: { seed: number, side: 0 | 1 }[], results: GameResult[]): Arm {
  const arm: Arm = new Map()
  jobs.forEach(({ seed, side }, i) => {
    const r = results[i]
    const list = arm.get(seed) ?? []
    list.push({ mine: r.teams[side], theirs: r.teams[1 - side], gd: r.score[side] - r.score[1 - side], seconds: r.seconds })
    arm.set(seed, list)
  })
  return arm
}

export type Metric = (s: Side) => number
export const perSeed = (arm: Arm, f: Metric) => new Map([...arm].map(([seed, list]) => [seed, mean(list.map(f))]))

export function paired(a: Arm, b: Arm, f: Metric) {
  const x = perSeed(a, f), y = perSeed(b, f)
  const diffs = [...x.keys()].map(seed => x.get(seed)! - y.get(seed)!)
  const s = summarize(diffs)
  return { ...round(s), verdict: verdict(s), candidate: r4(mean([...x.values()])), baseline: r4(mean([...y.values()])) }
}

// A pooled ratio per arm (sum of numerators over sum of denominators), compared with a bootstrap over openings.
export function ratio(a: Arm, b: Arm, num: Metric, den: Metric, resamples = 2000) {
  const seeds = [...a.keys()]
  const sums = (arm: Arm) => seeds.map(s => arm.get(s)!.reduce((acc, x) => [acc[0] + num(x), acc[1] + den(x)], [0, 0]))
  const sa = sums(a), sb = sums(b)
  const value = (idx: number[]) => {
    let na = 0, da = 0, nb = 0, db = 0
    for (const i of idx) { na += sa[i][0]; da += sa[i][1]; nb += sb[i][0]; db += sb[i][1] }
    return [da ? na / da : 0, db ? nb / db : 0]
  }
  const all = value(seeds.map((_, i) => i))
  const rng = makeRng('ratio', seeds.length)
  const boots = Array.from({ length: resamples }, () => {
    const v = value(seeds.map(() => Math.floor(rng.next() * seeds.length)))
    return v[0] - v[1]
  }).sort((x, y) => x - y)
  const d = all[0] - all[1], se = sd(boots)
  const s: Summary = { n: seeds.length, mean: d, se, ci95: [d - 1.96 * se, d + 1.96 * se],
    boot95: [boots[Math.floor(.025 * resamples)], boots[Math.ceil(.975 * resamples) - 1]], gained: 0, equal: 0, lost: 0, signP: 1 }
  return { mean: r4(d), se: r4(se), ci95: s.ci95.map(r4), boot95: s.boot95.map(r4), verdict: verdict(s),
    candidate: r4(all[0]), baseline: r4(all[1]), n: seeds.length }
}

export const r4 = (x: number) => Math.round(x * 10000) / 10000
function round(s: Summary) {
  return { n: s.n, mean: r4(s.mean), se: r4(s.se), ci95: s.ci95.map(r4) as [number, number], boot95: s.boot95.map(r4) as [number, number],
    gained: s.gained, equal: s.equal, lost: s.lost, signP: r4(s.signP) }
}

// Per-team measures used across evaluations. Rates are per game unless named otherwise.
export const m = {
  gd: (s: Side) => s.gd,
  goals: (s: Side) => s.mine.goals, conceded: (s: Side) => s.theirs.goals,
  shots: (s: Side) => s.mine.shots, shotsAgainst: (s: Side) => s.theirs.shots, passes: (s: Side) => s.mine.passes,
  direct: (s: Side) => s.mine.direct, turnovers: (s: Side) => s.mine.turnovers, possession: (s: Side) => s.mine.possession,
  bursts: (s: Side) => s.mine.bursts, concentrated: (s: Side) => s.mine.concentrated, repeats: (s: Side) => s.mine.repeats,
  centroid: (s: Side) => s.mine.centroid, rearmost: (s: Side) => s.mine.rearmost,
  shotRange: (s: Side) => s.mine.shotRange.length ? mean(s.mine.shotRange) : NaN,
}
export const points = (s: Side) => s.gd > 0 ? 3 : s.gd === 0 ? 1 : 0

// Per-opening mean shot distance ignores openings where either arm took no shot.
export function pairedFinite(a: Arm, b: Arm, f: Metric) {
  const x = perSeed(a, f), y = perSeed(b, f)
  const keys = [...x.keys()].filter(k => Number.isFinite(x.get(k)) && Number.isFinite(y.get(k)))
  if (keys.length < 2) return { n: keys.length, mean: NaN, se: NaN, ci95: [NaN, NaN], boot95: [NaN, NaN], gained: 0, equal: 0, lost: 0,
    signP: 1, verdict: 'null' as const, candidate: NaN, baseline: NaN }
  const s = summarize(keys.map(k => x.get(k)! - y.get(k)!))
  return { ...round(s), verdict: verdict(s), candidate: r4(mean(keys.map(k => x.get(k)!))), baseline: r4(mean(keys.map(k => y.get(k)!))) }
}

export function quantiles(values: number[], qs = [.1, .25, .5, .75, .9]) {
  const v = [...values].sort((a, b) => a - b)
  return Object.fromEntries(qs.map(q => [`p${Math.round(q * 100)}`, v.length ? v[Math.min(v.length - 1, Math.floor(q * v.length))] : NaN]))
}
