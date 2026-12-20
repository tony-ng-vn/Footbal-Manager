import { decisionTicks, type Observation } from '../../../../src/possession.ts'
import { features, projection, type Policy } from '../competition/policy.ts'

export function bandit(cuts: number[]) {
  const rows = Array.from({ length: cuts.length + 1 }, () =>
    decisionTicks.map(() => ({ plays: 0, wins: 0 })))
  return { cuts, rows }
}

export type Bandit = ReturnType<typeof bandit>

// UCB1 explores waits within the visible context. The simulator answers once.
export function play(learner: Bandit, seen: Observation, draw: number, attempt: (wait: number) => boolean) {
  const gap = projection(features(seen))
  const bin = learner.cuts.findIndex(cut => gap <= cut)
  const row = learner.rows[bin < 0 ? learner.cuts.length : bin]
  const total = row.reduce((n, action) => n + action.plays, 0)
  const scores = row.map(({ plays, wins }) =>
    plays ? wins / plays + Math.sqrt(2 * Math.log(total) / plays) : Infinity)
  const best = Math.max(...scores)
  const ties = scores.flatMap((score, i) => score === best ? [i] : [])
  const i = ties[Math.floor(draw * ties.length)]
  const received = attempt(decisionTicks[i])
  row[i].plays++
  row[i].wins += Number(received)
}

// Keep only the opening policy. No bonus, counts, random draws or rival at inference.
export function freeze({ cuts, rows }: Bandit): Policy {
  const ticks = rows.map(row => {
    const rates = row.map(({ plays, wins }) => plays ? wins / plays : -1)
    return decisionTicks[rates.indexOf(Math.max(...rates))]
  })
  return { cuts: [...cuts], ticks }
}
