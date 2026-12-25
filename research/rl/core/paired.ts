// Candidate against baseline on the same openings, from both sides, against
// each opponent. One seed is one independent unit: sides (and, for the
// pooled row, opponents) sharing a seed are averaged before any interval.
import type { Job, JobResult } from './jobs.ts'
import { Pool } from './pool.ts'
import type { Env, TeamSpec } from './spec.ts'
import { summarize, summarizeColumns, verdict, type Summary } from './stats.ts'

export type PanelGame = { panel: number, arm: 0 | 1, seed: number, side: 0 | 1 }

export type PairedRequest = {
  env: Env, candidate: TeamSpec, baseline: TeamSpec, opponents: TeamSpec[], seeds: number[]
  seconds?: number, halfSeconds?: number
  panelShots?: boolean
  onPanelGame?: (game: PanelGame, result: JobResult) => void
  headToHead?: boolean // also play candidate against baseline directly
  workers?: number, cache?: boolean, progress?: (done: number, total: number) => void
}

const measures = ['gd', 'points', 'goals', 'conceded', 'shots', 'shotsAgainst', 'passes', 'direct', 'completed',
  'turnovers', 'recoveries', 'possession', 'territory', 'finalThird'] as const
type Measure = typeof measures[number]
const flagKeys = ['contactBursts', 'repeatStrikes', 'concentrated', 'outside'] as const

function row(r: JobResult, side: 0 | 1): Record<Measure, number> {
  const mine = r.metrics[side], theirs = r.metrics[1 - side]
  const gd = r.score[side] - r.score[1 - side]
  return { gd, points: gd > 0 ? 3 : gd === 0 ? 1 : 0, goals: mine.goals, conceded: theirs.goals, shots: mine.shots,
    shotsAgainst: theirs.shots, passes: mine.passes, direct: mine.direct, completed: mine.completed,
    turnovers: mine.turnovers, recoveries: mine.recoveries, possession: mine.possession, territory: mine.territory,
    finalThird: mine.finalThird }
}

function flags(results: JobResult[], sides: (0 | 1)[]) {
  const out = { contactBursts: 0, repeatStrikes: 0, concentrated: 0, outside: 0 }
  results.forEach((r, i) => {
    const f = r.flags[sides[i]]
    out.contactBursts += f.contactBursts
    out.repeatStrikes += f.repeatStrikes
    out.concentrated += f.concentrated.length
    out.outside = Math.max(out.outside, f.outside)
  })
  return out
}

const totals = (rows: Record<Measure, number>[]) => Object.fromEntries(measures.map(m =>
  [m, ['possession', 'territory', 'finalThird'].includes(m) ? rows.reduce((a, r) => a + r[m], 0) / rows.length
    : rows.reduce((a, r) => a + r[m], 0)])) as Record<Measure, number>

export async function paired(request: PairedRequest) {
  const { env, candidate, baseline, opponents, seeds, seconds, halfSeconds } = request
  if (!seeds.length || new Set(seeds).size !== seeds.length) throw new RangeError('Supply distinct seeds')
  if (!opponents.length && !request.headToHead) throw new RangeError('Supply opponents or headToHead')
  const jobs: Job[] = [], index: PanelGame[] = []
  const add = (panel: number, arm: 0 | 1, us: TeamSpec, them: TeamSpec, seed: number, side: 0 | 1) => {
    jobs.push({ env, seed, seconds, halfSeconds, home: side ? them : us, away: side ? us : them,
      ...(panel >= 0 && request.panelShots ? { shotsOnly: true } : {}) })
    index.push({ panel, arm, seed, side })
  }
  opponents.forEach((opponent, panel) => {
    for (const seed of seeds) for (const side of [0, 1] as const) {
      add(panel, 0, candidate, opponent, seed, side)
      add(panel, 1, baseline, opponent, seed, side)
    }
  })
  if (request.headToHead) for (const seed of seeds) for (const side of [0, 1] as const) add(-1, 0, candidate, baseline, seed, side)

  const pool = new Pool(request.workers)
  let results: JobResult[]
  try { results = await pool.run(jobs, { cache: request.cache ?? true, progress: request.progress }) }
  finally { pool.close() }

  const pick = (panel: number, arm: 0 | 1) => index.map((x, i) => ({ ...x, i })).filter(x => x.panel === panel && x.arm === arm)
  // Per seed: mean over sides of (candidate - baseline) for each measure.
  const perSeed = (panel: number) => {
    const out = new Map<number, Record<Measure, number>>()
    const base = new Map(pick(panel, 1).map(x => [x.seed + ':' + x.side, row(results[x.i], x.side)]))
    for (const x of pick(panel, 0)) {
      const mine = row(results[x.i], x.side), theirs = base.get(x.seed + ':' + x.side)!
      const d = out.get(x.seed) ?? Object.fromEntries(measures.map(m => [m, 0])) as Record<Measure, number>
      for (const m of measures) d[m] += (mine[m] - theirs[m]) / 2
      out.set(x.seed, d)
    }
    return out
  }
  function summaries(diffs: Record<Measure, number>[]) {
    const stats = summarizeColumns(measures.map(m => diffs.map(d => d[m])))
    return Object.fromEntries(measures.map((m, i) => [m, stats[i]])) as Record<Measure, Summary>
  }

  const bySeed = opponents.map((_, panel) => perSeed(panel))
  const panels = opponents.map((opponent, panel) => {
    const arms = ([0, 1] as const).map(arm => pick(panel, arm))
    return {
      opponent: opponent.label, games: arms[0].length + arms[1].length,
      candidate: totals(arms[0].map(x => row(results[x.i], x.side))),
      baseline: totals(arms[1].map(x => row(results[x.i], x.side))),
      diff: summaries([...bySeed[panel].values()]),
      flags: { candidate: flags(arms[0].map(x => results[x.i]), arms[0].map(x => x.side)),
        baseline: flags(arms[1].map(x => results[x.i]), arms[1].map(x => x.side)) },
    }
  })
  const pooled = opponents.length ? summaries(seeds.map(seed => {
    const d = Object.fromEntries(measures.map(m => [m, 0])) as Record<Measure, number>
    for (const map of bySeed) for (const m of measures) d[m] += map.get(seed)![m] / bySeed.length
    return d
  })) : undefined

  let headToHead
  if (request.headToHead) {
    const games = pick(-1, 0)
    const rows = games.map(x => row(results[x.i], x.side))
    const gd = new Map<number, number>()
    games.forEach((x, k) => gd.set(x.seed, (gd.get(x.seed) ?? 0) + rows[k].gd / 2))
    headToHead = { games: games.length, wins: rows.filter(r => r.gd > 0).length, draws: rows.filter(r => r.gd === 0).length,
      losses: rows.filter(r => r.gd < 0).length, candidate: totals(rows), gd: summarize([...gd.values()]),
      flags: { candidate: flags(games.map(x => results[x.i]), games.map(x => x.side)),
        baseline: flags(games.map(x => results[x.i]), games.map(x => (1 - x.side) as 0 | 1)) } }
  }
  // Reuse the scored matches in request order for experiment-specific reports.
  // A direct head-to-head has no opponent panel.
  if (request.onPanelGame) for (const [i, game] of index.entries()) {
    if (game.panel >= 0) request.onPanelGame(game, results[i])
  }
  const length = results[0]?.seconds ?? 0
  return {
    env, seconds: length, candidate: candidate.label, baseline: baseline.label,
    seeds: { first: Math.min(...seeds), last: Math.max(...seeds), count: seeds.length },
    games: jobs.length, simulatedMinutes: jobs.length * length / 60,
    cpuSeconds: results.reduce((a, r) => a + r.ms, 0) / 1000,
    measures, flagKeys, panels, pooled, headToHead,
    verdict: pooled ? verdict(pooled.gd) : headToHead ? verdict(headToHead.gd) : 'null',
  }
}
