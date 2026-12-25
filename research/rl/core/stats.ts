// Paired summaries for per-seed differences. Each number is one independent
// opening, already averaged over sides and anything else sharing that seed.
import { makeRng } from './rng.ts'

export const mean = (x: readonly number[]) => x.reduce((a, b) => a + b, 0) / (x.length || 1)
export function sd(x: readonly number[]) {
  if (x.length < 2) return 0
  const m = mean(x)
  return Math.sqrt(x.reduce((a, b) => a + (b - m) ** 2, 0) / (x.length - 1))
}

function binomialTail(n: number, k: number) {
  // P(X <= k) for X ~ Binomial(n, 1/2), in log space for large n.
  let total = 0, logC = 0
  for (let i = 0; i <= k; i++) {
    if (i) logC += Math.log(n - i + 1) - Math.log(i)
    total += Math.exp(logC - n * Math.LN2)
  }
  return Math.min(1, total)
}

export type Summary = {
  n: number, mean: number, se: number
  ci95: [number, number] // normal approximation
  boot95: [number, number] // percentile bootstrap over seeds
  gained: number, equal: number, lost: number
  signP: number // exact two-sided sign test, ties dropped
}

export function summarize(diffs: readonly number[], resamples = 2000): Summary {
  return summarizeColumns([diffs], resamples)[0]
}

// Each column has the same openings in the same order. The old per-metric
// RNG was seeded by n alone, so every column already saw identical draws.
export function summarizeColumns(columns: readonly (readonly number[])[], resamples = 2000): Summary[] {
  const n = columns[0]?.length
  if (!n) throw new RangeError('No differences to summarize')
  if (columns.some(c => c.length !== n)) throw new RangeError('Expected paired openings')
  // With a constant column every resample has exactly the original mean.
  const means = columns.map(c => c.every(x => x === c[0]) ? undefined : new Float64Array(resamples))
  const varying = means.flatMap((samples, i) => samples ? [{ samples, values: columns[i] }] : [])
  if (varying.length) {
    const rng = makeRng('bootstrap', n)
    const draw = new Uint32Array(n)
    for (let r = 0; r < resamples; r++) {
      for (let i = 0; i < n; i++) draw[i] = Math.floor(rng.next() * n)
      for (const { samples, values } of varying) {
        let sum = 0
        for (let i = 0; i < n; i++) sum += values[draw[i]]
        samples[r] = sum / n
      }
    }
  }
  return columns.map((diffs, j) => {
    const m = mean(diffs)
    const sorted = means[j]?.sort()
    const interval: [number, number] = sorted
      ? [sorted[Math.floor(.025 * resamples)], sorted[Math.min(resamples - 1, Math.ceil(.975 * resamples) - 1)]]
      : [m, m]
    return summary(diffs, m, interval)
  })
}

function summary(diffs: readonly number[], m: number, boot95: [number, number]): Summary {
  const n = diffs.length, se = sd(diffs) / Math.sqrt(n)
  const gained = diffs.filter(d => d > 0).length, lost = diffs.filter(d => d < 0).length
  const decided = gained + lost
  return {
    n, mean: m, se, ci95: [m - 1.96 * se, m + 1.96 * se],
    boot95,
    gained, equal: n - decided, lost,
    signP: decided ? Math.min(1, 2 * binomialTail(decided, Math.min(gained, lost))) : 1,
  }
}

export function verdict(s: Summary): 'win' | 'null' | 'loss' {
  return s.ci95[0] > 0 && s.boot95[0] > 0 ? 'win' : s.ci95[1] < 0 && s.boot95[1] < 0 ? 'loss' : 'null'
}
