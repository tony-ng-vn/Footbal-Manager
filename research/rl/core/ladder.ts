// A ladder places teams on one Elo scale from matches on fixed openings.
// Ratings are a Bradley-Terry style fit with a draw as half a win, the
// baseline anchored at 1000 and intervals from resampling openings.
import { seedRecord } from './seeds.ts'
import type { Job, JobResult } from './jobs.ts'
import { Pool } from './pool.ts'
import { makeRng } from './rng.ts'
import type { Env, TeamSpec } from './spec.ts'

export type Tally = { a: number, b: number, wins: number, draws: number, losses: number } // from a's side
const K = Math.LN10 / 400

// Maximum likelihood ratings. One virtual draw against the anchor keeps an
// unbeaten or winless entry finite.
export function fitElo(n: number, tallies: readonly Tally[], anchor = 0, iterations = 300): number[] {
  const r = new Array<number>(n).fill(0)
  const games = [...tallies]
  for (let i = 0; i < n; i++) if (i !== anchor) games.push({ a: i, b: anchor, wins: 0, draws: 1, losses: 0 })
  const g = new Array<number>(n), h = new Array<number>(n)
  for (let it = 0; it < iterations; it++) {
    g.fill(0)
    h.fill(0)
    for (const { a, b, wins, draws, losses } of games) {
      const total = wins + draws + losses
      if (!total) continue
      const e = 1 / (1 + Math.exp(-K * (r[a] - r[b])))
      const d = wins + .5 * draws - total * e
      g[a] += d; g[b] -= d
      h[a] += total * e * (1 - e); h[b] += total * e * (1 - e)
    }
    let moved = 0
    for (let i = 0; i < n; i++) {
      if (i === anchor || !h[i]) continue
      const step = Math.max(-200, Math.min(200, g[i] / (K * h[i])))
      r[i] += .7 * step
      moved = Math.max(moved, Math.abs(step))
    }
    if (moved < 1e-4) break
  }
  return r.map(x => 1000 + x - r[anchor])
}

export type Entry = { id: string, label: string, kind: 'baseline' | 'checkpoint' | 'final' | 'opponent', step: number,
  spec: TeamSpec, specPath?: string }
export type LadderRequest = {
  experiment: string, title: string, env: Env, xLabel?: string, sample?: boolean
  entries: Entry[], seeds: number[], seconds?: number, halfSeconds?: number
  mode?: 'roundrobin' | 'anchored' // anchored: every entry meets only the baseline and opponent entries
  workers?: number, cache?: boolean, progress?: (done: number, total: number) => void
}

export async function ladder(request: LadderRequest) {
  const { entries, seeds, env, seconds, halfSeconds, mode = 'roundrobin' } = request
  const openings = seedRecord(seeds)
  if (new Set(entries.map(e => e.id)).size !== entries.length) throw new RangeError('Entry ids must be distinct')
  const anchor = entries.findIndex(e => e.kind === 'baseline')
  if (anchor < 0) throw new RangeError('A ladder needs one baseline entry as its anchor')
  const fixed = (e: Entry) => e.kind === 'baseline' || e.kind === 'opponent'
  const pairs: [number, number][] = []
  for (let a = 0; a < entries.length; a++) for (let b = a + 1; b < entries.length; b++)
    if (mode === 'roundrobin' || fixed(entries[a]) || fixed(entries[b])) pairs.push([a, b])
  const jobs: Job[] = [], index: { pair: number, seed: number, side: 0 | 1 }[] = []
  pairs.forEach(([a, b], pair) => {
    for (let s = 0; s < seeds.length; s++) for (const side of [0, 1] as const) {
      jobs.push({ env, seed: seeds[s], seconds, halfSeconds, home: entries[side ? b : a].spec, away: entries[side ? a : b].spec })
      index.push({ pair, seed: s, side })
    }
  })
  const pool = new Pool(request.workers)
  let results: JobResult[]
  try { results = await pool.run(jobs, { cache: request.cache ?? true, progress: request.progress }) }
  finally { pool.close() }

  // Tallies per opening, so the bootstrap can resample openings.
  const blank = () => pairs.map(([a, b]) => ({ a, b, wins: 0, draws: 0, losses: 0 }))
  const bySeed = seeds.map(blank)
  const record = entries.map(() => ({ games: 0, wins: 0, draws: 0, losses: 0, gf: 0, ga: 0 }))
  results.forEach((r, i) => {
    const { pair, seed, side } = index[i], [a, b] = pairs[pair]
    const forA = r.score[side], forB = r.score[1 - side], t = bySeed[seed][pair]
    if (forA > forB) t.wins++; else if (forA === forB) t.draws++; else t.losses++
    for (const [who, gf, ga] of [[a, forA, forB], [b, forB, forA]]) {
      const x = record[who]
      x.games++; x.gf += gf; x.ga += ga
      if (gf > ga) x.wins++; else if (gf === ga) x.draws++; else x.losses++
    }
  })
  const sum = (picks: number[]) => {
    const total = blank()
    for (const s of picks) {
      const row = bySeed[s]
      for (let p = 0; p < row.length; p++) {
        total[p].wins += row[p].wins
        total[p].draws += row[p].draws
        total[p].losses += row[p].losses
      }
    }
    return total
  }
  const all = sum(seeds.map((_, s) => s))
  const elo = fitElo(entries.length, all, anchor)
  // Each opening contributes exactly two games per pair. Elo depends
  // only on points, so pairs with constant points cannot vary on resampling.
  const constant = bySeed.every(row => row.every((t, i) =>
    2 * t.wins + t.draws === 2 * bySeed[0][i].wins + bySeed[0][i].draws))
  const rng = makeRng('ladder', seeds.length, entries.length)
  const draws = 300
  const boots = constant ? [elo] : Array.from({ length: draws }, () =>
    fitElo(entries.length, sum(seeds.map(() => Math.floor(rng.next() * seeds.length))), anchor))
  const bounds = (i: number) => {
    const ratings = boots.map(b => b[i]).sort((x, y) => x - y)
    return { lo: round(ratings[Math.floor(.025 * ratings.length)]), hi: round(ratings[Math.floor(.975 * ratings.length)]) }
  }
  const round = (x: number) => Math.round(x * 10) / 10
  const length = results[0]?.seconds ?? 0
  return {
    experiment: request.experiment, title: request.title, env, ...(request.sample ? { sample: true } : {}),
    xLabel: request.xLabel ?? 'Training step', anchor: { id: entries[anchor].id, elo: 1000 },
    mode, seconds: length, seeds: openings,
    games: jobs.length, simulatedMinutes: jobs.length * length / 60,
    entries: entries.map((e, i) => ({ id: e.id, label: e.label, kind: e.kind, step: e.step, elo: round(elo[i]),
      ...bounds(i), ...record[i], spec: e.specPath ?? e.spec })),
    pairs: all.map(t => ({ a: entries[t.a].id, b: entries[t.b].id, wins: t.wins, draws: t.draws, losses: t.losses })),
  }
}
