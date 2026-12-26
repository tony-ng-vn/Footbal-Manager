// Candidate against baseline on the same openings, from both sides, against
// each opponent. One seed is one independent unit: sides (and, for the
// pooled row, opponents) sharing a seed are averaged before any interval.
import type { Job, JobResult } from './jobs.ts'
import { seedRecord } from './seeds.ts'
import { Pool } from './pool.ts'
import type { Env, TeamSpec } from './spec.ts'
import { summarize, summarizeColumns, verdict, type Summary } from './stats.ts'

export type PanelGame = { panel: number, arm: 0 | 1, seed: number, side: 0 | 1 }

export type PairedRequest = {
  env: Env, candidate: TeamSpec, baseline: TeamSpec, opponents: TeamSpec[], seeds: number[]
  seconds?: number, halfSeconds?: number
  panelShots?: boolean
  fixtures?: boolean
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
  const openings = seedRecord(seeds)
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

  function summaries(diffs: Record<Measure, number>[]) {
    const stats = summarizeColumns(measures.map(m => diffs.map(d => d[m])))
    return Object.fromEntries(measures.map((m, i) => [m, stats[i]])) as Record<Measure, Summary>
  }

  // Each panel is contiguous, with candidate then baseline for each side.
  // Keep the rows only for this panel and pool differences in opponent order.
  const sides = seeds.flatMap(() => [0, 1] as const)
  const empty = () => Object.fromEntries(measures.map(m => [m, 0])) as Record<Measure, number>
  const pooledDiffs = opponents.length > 1 ? seeds.map(empty) : undefined
  const panels = opponents.map((opponent, panel) => {
    const start = panel * sides.length * 2
    const arm = (offset: number) => {
      const games = sides.map((_, i) => results[start + 2 * i + offset])
      const rows = games.map((r, i) => row(r, sides[i]))
      return { rows, totals: totals(rows), flags: flags(games, sides) }
    }
    const candidate = arm(0), baseline = arm(1)
    const diffs = seeds.map((_, i) => {
      const d = empty()
      for (const j of [2 * i, 2 * i + 1]) {
        for (const m of measures) d[m] += (candidate.rows[j][m] - baseline.rows[j][m]) / 2
      }
      if (pooledDiffs) for (const m of measures) pooledDiffs[i][m] += d[m] / opponents.length
      return d
    })
    return {
      opponent: opponent.label, games: 2 * sides.length,
      candidate: candidate.totals, baseline: baseline.totals, diff: summaries(diffs),
      flags: { candidate: candidate.flags, baseline: baseline.flags },
    }
  })
  // One panel has exactly the pooled observations. Keep its output independent.
  const pooled = pooledDiffs ? summaries(pooledDiffs) : panels.length ? structuredClone(panels[0].diff) : undefined

  let headToHead
  if (request.headToHead) {
    const games = results.slice(opponents.length * sides.length * 2)
    const rows = games.map((r, i) => row(r, sides[i]))
    const gd = seeds.map((_, i) => rows[2 * i].gd / 2 + rows[2 * i + 1].gd / 2)
    headToHead = { games: games.length, wins: rows.filter(r => r.gd > 0).length, draws: rows.filter(r => r.gd === 0).length,
      losses: rows.filter(r => r.gd < 0).length, candidate: totals(rows), gd: summarize(gd),
      flags: { candidate: flags(games, sides), baseline: flags(games, sides.map(side => side ? 0 : 1)) } }
  }
  // Reuse the scored matches in request order for experiment-specific reports.
  // A direct head-to-head has no opponent panel.
  if (request.onPanelGame) for (const [i, game] of index.entries()) {
    if (game.panel >= 0) request.onPanelGame(game, results[i])
  }
  const metricVerdicts: Record<string, ReturnType<typeof verdict>> = pooled ? Object.fromEntries(measures.map(m => [m, verdict(pooled[m])]))
    : { gd: verdict(headToHead!.gd) }
  const length = results[0]?.seconds ?? 0
  return {
    env, seconds: length, candidate: candidate.label, baseline: baseline.label,
    seeds: openings,
    ...(request.fixtures && { fixtures: {
      candidate, baseline, opponents,
      games: index.map((game, i) => ({ ...game, score: results[i].score, flags: results[i].flags })),
    } }),
    games: jobs.length, simulatedMinutes: jobs.length * length / 60,
    cpuSeconds: results.reduce((a, r) => a + r.ms, 0) / 1000,
    measures, flagKeys, panels, pooled, headToHead,
    metricVerdicts, verdict: metricVerdicts.gd,
  }
}
